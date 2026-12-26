// SCRUM-1924 · 1.2·P1 — EL CEREBRO COMPLETO: `crearCerebro(config)`, el adaptador «falso» y el
// registro cerrado de tareas. Contrato: CEREBRO-ENCHUFABLE.md (S5, 3-dic; fuera del repo) §2.1-2.5.
//
// Las cuatro leyes que se atan aquí, una por bloque:
//   ① UNA puerta: `crearCerebro` es el ÚNICO sitio que elige adaptador, y lo que no reconoce
//      (ausente, vacío, desconocido, heredado, un getter que revienta) cae a «ninguno».
//   ② «falso» contesta su GUION, por tarea y en orden, sin red: es lo que deja probar en CI los dos
//      caminos (IA sí / IA no) de cada llamador.
//   ③ Registro CERRADO: una tarea que no está en el registro recibe `no_disponible` y el adaptador
//      NI SE ENTERA. Cada tarea lleva {version, banco, umbral, ultimaMedida}.
//   ④ El contrato NUNCA lanza: cualquier cosa que entre acaba en un `Resultado`.
//
// Sin red, sin Ollama, sin base de datos: todo es determinista.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as modulo from '../dist/core/cerebro/cerebro.js';

const { crearCerebro, REGISTRO_TAREAS, definicionDeTarea } = modulo;

// El catálogo (SCRUM-1387): cada mutación, sobre el `dist` que ejecutan estos tests, y el test que la
// tumba. Lo corre `docs/master/evidencias/SCRUM-1924/mutar.mjs` (y el meta-guard del CI).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Sin la puerta del registro, una tarea desconocida llega al adaptador.
    fichero: 'dist/core/cerebro/cerebro.js',
    de: "if (!definicion)\n                    return fallo('no_disponible');",
    a: '',
    cae: 'SCRUM-1924 · ③ tarea fuera del registro → no_disponible, y el adaptador ni se entera',
  },
  { // Un nombre desconocido con guion válido se vuelve «falso».
    fichero: 'dist/core/cerebro/cerebro.js',
    de: "if (adaptador === 'falso') {",
    a: "if (adaptador !== 'ninguno') {",
    cae: 'SCRUM-1924 · ① crearCerebro: ausente, vacío o desconocido → «ninguno» (fail-closed)',
  },
  { // Una config que revienta tumba a quien crea el cerebro.
    fichero: 'dist/core/cerebro/cerebro.js',
    de: 'catch {\n        elegido = adaptadorNinguno();\n    }',
    a: 'catch (e) {\n        throw e;\n    }',
    cae: 'SCRUM-1924 · ① crearCerebro: ausente, vacío o desconocido → «ninguno» (fail-closed)',
  },
  { // `completar` deja escapar la excepción.
    fichero: 'dist/core/cerebro/cerebro.js',
    de: "catch {\n                return fallo('error');",
    a: 'catch (e) {\n                throw e;',
    cae: 'SCRUM-1924 · ④ el contrato NUNCA lanza: peticiones rotas y adaptadores que fallan acaban en un Resultado',
  },
  { // Dos cerebros con el mismo guion se comen la misma cola.
    fichero: 'dist/core/cerebro/cerebro.js',
    de: '{ lista: [...v] }',
    a: '{ lista: v }',
    cae: 'SCRUM-1924 · ② «falso»: dos cerebros con el mismo guion no comparten la cola',
  },
  { // Sin copia: quien toca la salida cambia la siguiente respuesta.
    fichero: 'dist/core/cerebro/cerebro.js',
    de: "salida: structuredClone(propia(linea, 'salida'))",
    a: "salida: propia(linea, 'salida')",
    cae: 'SCRUM-1924 · ② «falso» devuelve su guion por tarea, con la versión del REGISTRO',
  },
  { // La versión la pondría el adaptador, no el registro.
    fichero: 'dist/core/cerebro/cerebro.js',
    de: 'tareaVersion: definicion.version',
    a: 'tareaVersion: r.tareaVersion',
    cae: 'SCRUM-1924 · ② «falso» devuelve su guion por tarea, con la versión del REGISTRO',
  },
  { // El registro leería del prototipo: `toString` pasaría por tarea registrada.
    fichero: 'dist/core/cerebro/cerebro.js',
    de: 'Object.prototype.hasOwnProperty.call(exports.REGISTRO_TAREAS, tarea) ?',
    a: '(tarea in exports.REGISTRO_TAREAS) ?',
    cae: 'SCRUM-1924 · ③ el registro es CERRADO: exactamente sus tareas, congelado hasta el fondo',
  },
  { // Una segunda fábrica exportada: otra puerta para elegir adaptador.
    fichero: 'dist/core/cerebro/cerebro.js',
    de: 'exports.crearCerebro = crearCerebro;',
    a: 'exports.crearCerebro = crearCerebro;\nexports.crearCerebroNinguno = () => crearCerebro();',
    cae: 'SCRUM-1924 · ① UNA puerta: el módulo no exporta otra fábrica de adaptadores',
  },
];

const MAPEO = 'importador.mapeo_columnas';
const peticion = (tarea = MAPEO, entrada = { ncol: 2, filas: [['a', 'b']] }) => ({
  tarea,
  entrada,
  esquemaSalida: { type: 'object' },
  presupuesto: { msMax: 1000, tokensSalidaMax: 100 },
});
const MOTIVOS = ['no_disponible', 'esquema_invalido', 'tiempo_agotado', 'presupuesto_agotado', 'error'];

/** Un `Resultado` bien formado: ok con salida y versión, o fallo con un motivo del contrato. */
function esResultado(r) {
  if (!r || typeof r !== 'object' || typeof r.coste !== 'object') return false;
  if (r.ok === true) return 'salida' in r && typeof r.modelo === 'string' && typeof r.tareaVersion === 'string';
  return r.ok === false && MOTIVOS.includes(r.motivo);
}

// ── ① una puerta, y lo desconocido cae a «ninguno» ───────────────────────────
test('SCRUM-1924 · ① crearCerebro: ausente, vacío o desconocido → «ninguno» (fail-closed)', async () => {
  const heredado = Object.create({ adaptador: 'falso', guion: {} });
  const revienta = { get adaptador() { throw new Error('getter que revienta'); } };
  const configs = [
    undefined, null, {}, '', 'falso', 'ninguno', 42, [], ['falso'],
    { adaptador: '' }, { adaptador: 'ollama-local' }, { adaptador: 'gemini' }, { adaptador: 'FALSO' },
    { adaptador: ' falso' }, { adaptador: 'ninguno ' }, { adaptador: null }, { adaptador: ['falso'] },
    { adaptador: 'falso', guion: 'no es un guion' }, { adaptador: 'falso', guion: null }, { adaptador: 'falso', guion: [] },
    // Un guion VÁLIDO no convierte en «falso» un nombre que no es «falso» (lo cazó una mutación).
    { adaptador: 'ollama-local', guion: {} }, { adaptador: 'FALSO', guion: {} }, { adaptador: '', guion: {} }, { guion: {} },
    heredado, revienta,
  ];
  for (const [i, config] of configs.entries()) {
    // La etiqueta es el ÍNDICE: describir la config (JSON.stringify) dispararía el getter que revienta.
    let cerebro;
    assert.doesNotThrow(() => { cerebro = crearCerebro(config); }, `crearCerebro lanzó con la config nº ${i}`);
    assert.equal(cerebro.adaptador, 'ninguno', `config nº ${i}`);
    const r = await cerebro.completar(peticion());
    assert.deepEqual(r, { ok: false, motivo: 'no_disponible', modelo: null,
      coste: { msPared: 0, tokensEntrada: null, tokensSalida: null, euros: 0 } });
  }
  // Control positivo: las dos configs que SÍ existen eligen lo que dicen.
  assert.equal(crearCerebro({ adaptador: 'ninguno' }).adaptador, 'ninguno');
  assert.equal(crearCerebro({ adaptador: 'falso', guion: {} }).adaptador, 'falso');
});

test('SCRUM-1924 · ① UNA puerta: el módulo no exporta otra fábrica de adaptadores', () => {
  const fabricas = Object.keys(modulo).filter((k) => /^crear/i.test(k)).sort();
  assert.deepEqual(fabricas, ['crearCerebro'],
    'una segunda fábrica exportada (p. ej. crearCerebroNinguno) es una segunda puerta para elegir adaptador');
  // Control positivo del filtro: ve la que sabemos que está.
  assert.ok(Object.keys(modulo).includes('crearCerebro'));
});

// ── ② «falso» contesta su guion ──────────────────────────────────────────────
test('SCRUM-1924 · ② «falso» devuelve su guion por tarea, con la versión del REGISTRO', async () => {
  const salida = { filaCabecera: 1, columnas: { c0: 'nombre', c1: 'telefono' } };
  const cerebro = crearCerebro({ adaptador: 'falso', guion: { [MAPEO]: { salida } } });
  const r = await cerebro.completar(peticion());
  assert.equal(r.ok, true);
  assert.deepEqual(r.salida, salida);
  assert.equal(r.modelo, 'falso');
  assert.equal(r.tareaVersion, REGISTRO_TAREAS[MAPEO].version, 'la versión la pone el registro, no el adaptador');
  assert.deepEqual(r.coste, { msPared: 0, tokensEntrada: null, tokensSalida: null, euros: 0 });
  // Lo que devuelve es una COPIA: quien la toca no cambia la siguiente respuesta.
  r.salida.columnas.c0 = 'pisado';
  const r2 = await cerebro.completar(peticion());
  assert.equal(r2.salida.columnas.c0, 'nombre');
});

test('SCRUM-1924 · ② «falso»: una lista se contesta EN ORDEN, y agotada (o sin guion) → no_disponible', async () => {
  const cerebro = crearCerebro({ adaptador: 'falso', guion: {
    [MAPEO]: [{ salida: { n: 1 } }, { fallo: 'tiempo_agotado' }, { salida: { n: 3 } }],
  } });
  const r = [];
  for (let i = 0; i < 5; i++) r.push(await cerebro.completar(peticion()));
  assert.deepEqual(r.map((x) => (x.ok ? x.salida.n : x.motivo)), [1, 'tiempo_agotado', 3, 'no_disponible', 'no_disponible']);
  assert.equal(r[1].modelo, 'falso', 'un fallo guionizado dice qué adaptador falló');
  // Sin entrada para la tarea en el guion: no_disponible, sin inventar nada.
  const vacio = await crearCerebro({ adaptador: 'falso', guion: {} }).completar(peticion());
  assert.equal(vacio.ok, false);
  assert.equal(vacio.motivo, 'no_disponible');
});

test('SCRUM-1924 · ② «falso»: dos cerebros con el mismo guion no comparten la cola', async () => {
  const guion = { [MAPEO]: [{ salida: 'a' }, { salida: 'b' }] };
  const uno = crearCerebro({ adaptador: 'falso', guion });
  const otro = crearCerebro({ adaptador: 'falso', guion });
  assert.equal((await uno.completar(peticion())).salida, 'a');
  assert.equal((await otro.completar(peticion())).salida, 'a', 'el segundo empieza su guion desde el principio');
  assert.equal((await uno.completar(peticion())).salida, 'b');
  assert.deepEqual(guion[MAPEO], [{ salida: 'a' }, { salida: 'b' }], 'el guion de quien llama no se consume');
});

test('SCRUM-1924 · ② «falso»: una línea de guion mal escrita es un `error`, no una excepción ni un ok', async () => {
  for (const linea of [null, 7, 'texto', {}, { fallo: 'inventado' }, { fallo: 'tiempo_agotado', salida: 1 }]) {
    const cerebro = crearCerebro({ adaptador: 'falso', guion: { [MAPEO]: linea } });
    const r = await cerebro.completar(peticion());
    assert.equal(r.ok, false, JSON.stringify(linea));
    assert.equal(r.motivo, 'error', JSON.stringify(linea));
  }
});

// ── ③ registro cerrado ───────────────────────────────────────────────────────
test('SCRUM-1924 · ③ tarea fuera del registro → no_disponible, y el adaptador ni se entera', async () => {
  const fuera = ['importador.otra', 'toString', '__proto__', 'constructor', 'hasOwnProperty', '', null, undefined, 42, {}];
  const guion = Object.fromEntries(fuera.filter((t) => typeof t === 'string').map((t) => [t, { salida: 'NO DEBE SALIR' }]));
  // `__proto__` como clave literal se pierde en fromEntries+guion: se define a mano.
  Object.defineProperty(guion, '__proto__', { value: { salida: 'NO DEBE SALIR' }, enumerable: true });
  for (const adaptador of ['ninguno', 'falso']) {
    const cerebro = crearCerebro({ adaptador, guion });
    for (const tarea of fuera) {
      const r = await cerebro.completar(peticion(tarea));
      assert.equal(r.ok, false, `${adaptador} · ${String(tarea)}`);
      assert.equal(r.motivo, 'no_disponible', `${adaptador} · ${String(tarea)}`);
      assert.equal(r.modelo, null, `${adaptador} · ${String(tarea)}: no se llamó a ningún modelo`);
    }
  }
  // Control positivo: la tarea registrada SÍ llega al guion del mismo cerebro.
  const ok = await crearCerebro({ adaptador: 'falso', guion: { [MAPEO]: { salida: 1 } } }).completar(peticion());
  assert.equal(ok.ok, true);
});

test('SCRUM-1924 · ③ el registro es CERRADO: exactamente sus tareas, congelado hasta el fondo', () => {
  // SCRUM-1987 ① añade `gasto.leer_ticket` (registrada, NO servida: sin medida ni prompt).
  // SCRUM-1996 ① añade `parte.ordenar_dictado` (mismo régimen: registrada, NO servida).
  // SCRUM-1926 añade las líneas de presupuesto y de albarán (mismo régimen).
  assert.deepEqual(Object.keys(REGISTRO_TAREAS), [MAPEO, 'gasto.leer_ticket', 'parte.ordenar_dictado', 'presupuesto.sugerir_lineas', 'albaran.sugerir_lineas'], 'una tarea nueva es un cambio revisado: se añade aquí a propósito');
  const congelado = (o) => Object.isFrozen(o) && Object.values(o).every((v) => (v && typeof v === 'object' ? congelado(v) : true));
  assert.ok(congelado(REGISTRO_TAREAS), 'nadie puede colar una tarea ni moverle el umbral en caliente');
  assert.throws(() => { 'use strict'; REGISTRO_TAREAS['otra'] = {}; });
  assert.equal(definicionDeTarea(MAPEO), REGISTRO_TAREAS[MAPEO]);
  for (const t of ['toString', '__proto__', 'constructor', 'otra', null, undefined, 1]) assert.equal(definicionDeTarea(t), null, String(t));
});

test('SCRUM-1924 · ③ cada tarea lleva {version, banco, umbral, ultimaMedida}; la semilla, su medida real', () => {
  // SCRUM-1987 · Sin medir hay UNA, y es la que se registró sin banco a propósito. Una medida que
  // desaparece de otra tarea no se cuela por aquí como «sin medir».
  const sinMedir = Object.entries(REGISTRO_TAREAS).filter(([, d]) => d.ultimaMedida === null).map(([id]) => id);
  // SCRUM-1996: y `parte.ordenar_dictado`, registrada sin banco por el mismo motivo.
  assert.deepEqual(sinMedir, ['gasto.leer_ticket', 'parte.ordenar_dictado', 'presupuesto.sugerir_lineas', 'albaran.sugerir_lineas']);
  for (const [id, d] of Object.entries(REGISTRO_TAREAS)) {
    assert.match(d.version, /^\d+$/, `${id}: version`);
    assert.equal(typeof d.banco, 'string', `${id}: banco`);
    assert.ok(d.banco.length > 0, `${id}: banco`);
    assert.ok(d.umbral > 0 && d.umbral <= 1, `${id}: umbral es una proporción`);
    assert.ok(Number.isInteger(d.msMax) && d.msMax > 0 && d.msMax <= 60_000, `${id}: msMax es un tope en ms (SCRUM-1987)`);
    const m = d.ultimaMedida;
    if (m === null) continue; // la de arriba: no tiene cifras que mirar

    assert.match(m.fecha, /^\d{4}-\d{2}-\d{2}$/, `${id}: fecha`);
    assert.match(m.fuente, /^SCRUM-\d+ c\.\d+$/, `${id}: la medida se puede ir a leer`);
    assert.ok(m.acierto >= 0 && m.acierto <= 1, `${id}: acierto es una proporción`);
  }
  // La semilla: el mapeo de columnas. Un registro que dijera que ya pasa su umbral mentiría.
  // SCRUM-1949 (4-dic): el 0,5 del 3-dic era de la copia v4.mjs; ahora la cifra la mide el banco de
  // la suite sobre el motor real, y ESE test exige que el registro la diga. Aquí queda la foto.
  // SCRUM-1950 ④: la métrica pasa a «aceptando las sugerencias» (16/176) y la escribe el script de medida.
  // SCRUM-1956 (10-dic): el motor deja de tumbar la fila por un NIF que no vale y reconoce «NOMBRE
  // PARTICULAR»: 16 → 153/176, medido y sellado por el script (c.23372). Sigue bajo el umbral.
  // SCRUM-1956d (11-dic, S3): re-sellado (c.23375) porque cambió el CORRECTOR del banco (palabras, no
  // subcadena); en H4 no se mueve nada: 153/176 igual. Cambian solo la fuente y la huella del banco.
  // SCRUM-1956e (11-dic, S1): re-sellado (c.23377) porque cambió el MOTOR (cabecera fuera del diccionario
  // decidida por contenido); en H4 no se mueve nada: 153/176 igual. Cambian la fuente y la huella de motor.ts.
  // SCRUM-1956g (11-dic, S1): re-sellado (c.23379) porque cambió el MOTOR (la pista del modelo no discute lo que
  // el código ya decidió); en H4b deja de pisar el fijo de «TELEFONO»: 153 → 155/176. Sigue bajo el umbral.
  const s = REGISTRO_TAREAS[MAPEO];
  assert.equal(s.umbral, 0.98);
  assert.deepEqual({ fecha: s.ultimaMedida.fecha, fuente: s.ultimaMedida.fuente, acierto: s.ultimaMedida.acierto },
    { fecha: '2026-12-11', fuente: 'SCRUM-1956 c.23379', acierto: 155 / 176 });
  assert.ok(s.ultimaMedida.acierto < s.umbral, 'hoy NO pasa su banco: por eso solo sugiere');
  assert.deepEqual(s.ultimaMedida.pruebaReal, { fuente: 'SCRUM-1879 c.23151', aciertos: 0, de: 192, conUnaEdicion: 192 });
});

// ── ④ nunca lanza ────────────────────────────────────────────────────────────
test('SCRUM-1924 · ④ el contrato NUNCA lanza: peticiones rotas y adaptadores que fallan acaban en un Resultado', async () => {
  const getterQueRevienta = { get tarea() { throw new Error('getter'); } };
  const raras = [undefined, null, 0, 'texto', [], {}, getterQueRevienta, peticion(Symbol('x'))];
  for (const adaptador of ['ninguno', 'falso']) {
    const cerebro = crearCerebro({ adaptador, guion: { [MAPEO]: { salida: 1 } } });
    for (const p of raras) {
      let r;
      await assert.doesNotReject(async () => { r = await cerebro.completar(p); }, `${adaptador} lanzó`);
      assert.ok(esResultado(r), `${adaptador}: no devolvió un Resultado`);
      assert.equal(r.ok, false, adaptador);
    }
  }
  // Una salida que no se puede copiar (una función) no revienta: es un `error`.
  const r = await crearCerebro({ adaptador: 'falso', guion: { [MAPEO]: { salida: () => 1 } } }).completar(peticion());
  assert.ok(esResultado(r));
  assert.equal(r.ok, false);
  assert.equal(r.motivo, 'error');
});
