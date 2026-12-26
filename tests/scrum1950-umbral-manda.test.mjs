// tests/scrum1950-umbral-manda.test.mjs — SCRUM-1950 (1.6·IA②, top 2 de AUDITORIA-IA-4DIC)
//
// El registro {version, banco, umbral, ultimaMedida} era decorativo: nadie lo leía (auditoría §R2).
// Aquí se atan las cuatro leyes de la pieza:
//   ① EL UMBRAL MANDA: un adaptador que llama a un modelo NO sirve una tarea cuyo acierto medido no
//      llega a su umbral (ni la anuncia en `disponibles()` ni se la pasa: `no_disponible`), y el
//      importador sigue por su camino sin IA (origen 'codigo'). Solo el «falso» de los tests, que no
//      llama a ningún modelo, está exento; con `comoModelo: true` obedece como uno de verdad.
//   ② LA VÁLVULA falla cerrada: sin medida, sello roto (cifra tocada a mano), otra versión, otro
//      prompt, otra métrica, cifras incoherentes, una fila perdida en silencio → no se sirve.
//   ③ LA MEDIDA LA ESCRIBE EL SCRIPT: `medidas.generado.ts` es, byte a byte, lo que
//      `scripts/cerebro/medir-tarea.mjs` saca de las actas del repo; la medida del registro es esa; y
//      las cifras del acta son las que el banco de la suite (SCRUM-1949) mide HOY sobre el motor real.
//   ④ EL PROMPT VERSIONADO: la medida lleva la huella del prompt; una versión no se mide con dos
//      prompts, y el prompt actual es el de la última acta de su versión (si cambias el prompt, sube
//      la versión).
//
// Sin red, sin Ollama, sin base de datos.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const RAIZ = path.resolve(import.meta.dirname, '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));

// El catálogo (SCRUM-1387): cada mutación, sobre el `dist` que ejecutan estos tests, y el test que la
// tumba. Las ejecuta `npm run meta:mutaciones` (las lee por AST, sin importar este fichero).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Sin la válvula: el cerebro vuelve a servir lo que el banco no aprobó (el estado de antes).
    fichero: 'dist/core/cerebro/cerebro.js', de: 'elegido = conUmbral(elegir(config));', a: 'elegido = elegir(config);',
    cae: 'SCRUM-1950 · ① rojo-primero: un modelo con la tarea BAJO su umbral → no se sirve ni se anuncia' },
  { // `responder` sin la puerta: lo anunciado se apaga, pero lo pedido pasa.
    fichero: 'dist/core/cerebro/cerebro.js', de: '(pasaSuBanco(args[0]) ? a.responder(...args)', a: '(true ? a.responder(...args)',
    cae: 'SCRUM-1950 · ① rojo-primero: un modelo con la tarea BAJO su umbral → no se sirve ni se anuncia' },
  { // Cualquier adaptador se declararía exento: el «comoModelo» dejaría de obedecer.
    fichero: 'dist/core/cerebro/cerebro.js', de: 'if (a.exentoDelUmbral === true)', a: 'if (true)',
    cae: 'SCRUM-1950 · ① rojo-primero: un modelo con la tarea BAJO su umbral → no se sirve ni se anuncia' },
  { // El umbral decorativo: por debajo también pasa.
    fichero: 'dist/core/cerebro/cerebro.js', de: '|| !(acierto >= umbral))', a: ')',
    cae: 'SCRUM-1950 · ② la válvula falla CERRADA: cada defecto de la medida tiene su motivo, y solo la buena sirve' },
  { // Sin sello: una cifra tocada a mano pasaría.
    fichero: 'dist/core/cerebro/cerebro.js', de: "if (typeof sello !== 'string' || sello !== selloDeMedida(m))", a: 'if (false)',
    cae: 'SCRUM-1950 · ② la válvula falla CERRADA: cada defecto de la medida tiene su motivo, y solo la buena sirve' },
  { // Sin la huella del prompt: una medida de otro prompt valdría.
    fichero: 'dist/core/cerebro/cerebro.js', de: "|| propia(m, 'huellaPrompt') !== huellaPromptActual)", a: ')',
    cae: 'SCRUM-1950 · ② la válvula falla CERRADA: cada defecto de la medida tiene su motivo, y solo la buena sirve' },
  { // Sin la métrica: el 0,98 se compararía con una cifra de otra cosa (la discrepancia con D4).
    fichero: 'dist/core/cerebro/cerebro.js', de: "|| propia(m, 'metrica') !== metrica)", a: ')',
    cae: 'SCRUM-1950 · ② la válvula falla CERRADA: cada defecto de la medida tiene su motivo, y solo la buena sirve' },
  { // Una fila perdida en silencio dejaría de vetar.
    fichero: 'dist/core/cerebro/cerebro.js', de: "if (propia(m, 'perdidasEnSilencio') !== 0)", a: 'if (false)',
    cae: 'SCRUM-1950 · ② la válvula falla CERRADA: cada defecto de la medida tiene su motivo, y solo la buena sirve' },
];

const cerebro = require_('./dist/core/cerebro/cerebro.js');
const { crearCerebro, REGISTRO_TAREAS, definicionDeTarea, veredictoDelBanco, selloDeMedida, huellaDelPrompt } = cerebro;
const { PROMPTS } = require_('./dist/core/cerebro/prompts.js');
const { MEDIDAS } = require_('./dist/core/cerebro/medidas.generado.js');
const { leerFichero, analizar } = require_('./dist/modules/system/domain/importadorClientes/motor.js');
const script = await import(pathToFileURL(path.join(RAIZ, 'scripts/cerebro/medir-tarea.mjs')).href);
const bancoSuite = await import(pathToFileURL(path.join(RAIZ, 'tests/_banco-ia-importador.mjs')).href);
const METRICA = 'puntos_aceptando_sugerencias';

const MAPEO = 'importador.mapeo_columnas';
const GUION = { [MAPEO]: { salida: { columnas: { c0: 'nombre', c1: 'notas' } } } };
const peticion = () => ({ tarea: MAPEO, entrada: {}, esquemaSalida: { type: 'object' }, presupuesto: { msMax: 1000, tokensSalidaMax: 100 } });

// Una columna que el código no sabe decidir obliga a consultar al cerebro (el mismo fichero de SCRUM-1925).
const CSV = ['Nombre;Cosa rara', 'Ana Pérez;zarzamora', 'Luis Gómez;membrillo', 'Eva Ruiz;alcachofa'].join('\n');

// ── ① el umbral manda ───────────────────────────────────────────────────────────────────────
test('SCRUM-1950 · ① rojo-primero: un modelo con la tarea BAJO su umbral → no se sirve ni se anuncia', async () => {
  // La premisa, medida y no supuesta: hoy el mapeo NO pasa su banco (50 % frente a 98 %).
  const def = REGISTRO_TAREAS[MAPEO];
  assert.ok(def.ultimaMedida.acierto < def.umbral, 'premisa: la tarea está por debajo de su umbral');

  const modelo = crearCerebro({ adaptador: 'falso', guion: GUION, comoModelo: true });
  assert.equal(modelo.adaptador, 'falso');
  const r = await modelo.completar(peticion());
  assert.deepEqual(r, { ok: false, motivo: 'no_disponible', modelo: null,
    coste: { msPared: 0, tokensEntrada: null, tokensSalida: null, euros: 0 } },
  'una tarea bajo su umbral NO se sirve: ni llega al adaptador');
  assert.deepEqual(modelo.disponibles(), [], 'y no se anuncia: el botón no se pinta');

  // Control positivo: el MISMO guion, como doble de test (exento), sí contesta y se anuncia.
  const doble = crearCerebro({ adaptador: 'falso', guion: GUION });
  assert.equal((await doble.completar(peticion())).ok, true);
  assert.deepEqual(doble.disponibles(), [{ tarea: MAPEO, tareaVersion: def.version }]);

  // Solo `true` literal convierte al falso en modelo: lo demás lo deja de doble (no abre nada que no lo esté).
  for (const comoModelo of [false, 'true', 1, null]) {
    assert.equal((await crearCerebro({ adaptador: 'falso', guion: GUION, comoModelo }).completar(peticion())).ok, true, String(comoModelo));
  }
});

test('SCRUM-1950 · ① el importador, ante una tarea bajo su umbral, sigue por el código (origen «codigo»)', async () => {
  const t = await leerFichero(Buffer.from(CSV, 'utf8'));
  const plan = await analizar(t, { cerebro: crearCerebro({ adaptador: 'falso', guion: GUION, comoModelo: true }) });
  assert.equal(plan.cerebro.consultado, true, '🔴 CIEGO: el fichero no obligó a consultar al cerebro');
  assert.equal(plan.cerebro.ok, false);
  assert.equal(plan.cerebro.motivo, 'no_disponible');
  assert.equal(plan.cerebro.origen, 'codigo');
  assert.equal(plan.cerebro.tareaVersion, null);
  assert.ok(plan.columnas.every((c) => !c.sugerencia), 'ninguna sugerencia de un modelo que el banco no aprobó');
  // Control positivo: el doble exento sí lleva al importador por la IA.
  const conIA = await analizar(t, { cerebro: crearCerebro({ adaptador: 'falso', guion: GUION }) });
  assert.equal(conIA.cerebro.origen, 'ia');
});

// ── ② la válvula ────────────────────────────────────────────────────────────────────────────
const HUELLA = 'a'.repeat(64);
/** Una medida que PASA, sellada como la sellaría el script. */
function medidaBuena(cambios = {}) {
  const m = {
    tarea: MAPEO, version: '7', huellaPrompt: HUELLA, metrica: METRICA, fecha: '2026-12-04',
    fuente: 'SCRUM-1 c.1', acierto: 99 / 100, aciertos: 99, de: 100, perdidasEnSilencio: 0,
    conUnaEdicion: { aciertos: 100, de: 100 }, nota: 'inventada para el test',
    resultados: { fichero: 'r.json', sha256: 'b'.repeat(64), modelo: 'm' }, huellaBanco: 'c'.repeat(64), acta: 'x.json',
    ...cambios,
  };
  return { ...m, sello: selloDeMedida(m) };
}
const def = (medida, cambios = {}) => ({ version: '7', banco: 'b', metrica: METRICA, umbral: 0.98, ultimaMedida: medida, ...cambios });

test('SCRUM-1950 · ② la válvula falla CERRADA: cada defecto de la medida tiene su motivo, y solo la buena sirve', () => {
  // Control positivo: una medida bien hecha, por encima del umbral, SIRVE.
  assert.deepEqual(veredictoDelBanco(MAPEO, def(medidaBuena()), HUELLA), { sirve: true });
  // Justo en el umbral también (≥).
  assert.deepEqual(veredictoDelBanco(MAPEO, def(medidaBuena({ aciertos: 49, de: 50, acierto: 49 / 50 })), HUELLA), { sirve: true });

  const tocadaAMano = { ...medidaBuena({ acierto: 0.5, aciertos: 50 }) };
  tocadaAMano.acierto = 0.99; tocadaAMano.aciertos = 99; // la cifra se sube a mano y el sello no
  const casos = [
    ['sin_medida', MAPEO, def(null), HUELLA],
    ['sin_medida', MAPEO, null, HUELLA],
    ['sin_medida', MAPEO, 'texto', HUELLA],
    ['sello_roto', MAPEO, def(tocadaAMano), HUELLA],
    ['sello_roto', MAPEO, def({ ...medidaBuena(), sello: undefined }), HUELLA],
    ['otra_tarea', 'otra.tarea', def(medidaBuena()), HUELLA],
    ['otra_version', MAPEO, def(medidaBuena(), { version: '8' }), HUELLA],
    ['otro_prompt', MAPEO, def(medidaBuena()), 'd'.repeat(64)],
    ['otro_prompt', MAPEO, def(medidaBuena()), null],
    // La discrepancia 0,98 frente a D4 era esto: un umbral comparado con una cifra de OTRA métrica.
    ['otra_metrica', MAPEO, def(medidaBuena({ metrica: 'puntos_0_ediciones' })), HUELLA],
    ['cifras_incoherentes', MAPEO, def(medidaBuena({ acierto: 0.99, aciertos: 50 })), HUELLA],
    ['cifras_incoherentes', MAPEO, def(medidaBuena({ acierto: 1, aciertos: 0, de: 0 })), HUELLA],
    ['perdidas_en_silencio', MAPEO, def(medidaBuena({ perdidasEnSilencio: 1 })), HUELLA],
    ['bajo_umbral', MAPEO, def(medidaBuena({ acierto: 0.5, aciertos: 50 })), HUELLA],
    ['bajo_umbral', MAPEO, def(medidaBuena(), { umbral: 0 }), HUELLA], // «sin umbral» no deja pasar: cierra
    ['bajo_umbral', MAPEO, def(medidaBuena(), { umbral: 'x' }), HUELLA],
  ];
  for (const [motivo, tarea, d, huella] of casos) {
    assert.deepEqual(veredictoDelBanco(tarea, d, huella), { sirve: false, motivo }, `${motivo} · ${JSON.stringify(d)?.slice(0, 80)}`);
  }
  // Nunca lanza, entre lo que entre.
  const revienta = { get ultimaMedida() { throw new Error('getter'); } };
  for (const raro of [undefined, 42, [], revienta]) {
    assert.doesNotThrow(() => veredictoDelBanco(MAPEO, raro, HUELLA));
    assert.equal(veredictoDelBanco(MAPEO, raro, HUELLA).sirve, false);
  }
});

test('SCRUM-1950 · ② la medida REAL del registro no pasa por su cifra, no por un tecnicismo (sello, prompt y métrica casan)', () => {
  const d = definicionDeTarea(MAPEO);
  assert.equal(d.metrica, METRICA);
  assert.equal(d.umbral, 0.98);
  assert.deepEqual(veredictoDelBanco(MAPEO, d, huellaDelPrompt(MAPEO)), { sirve: false, motivo: 'bajo_umbral' },
    'si saliera otro motivo, la medida estaría mal hecha y el «no» no diría nada del banco');
  // Control: la misma medida con un umbral que su cifra alcanza SÍ serviría (la válvula no está cerrada a todo).
  assert.deepEqual(veredictoDelBanco(MAPEO, { ...d, umbral: d.ultimaMedida.acierto }, huellaDelPrompt(MAPEO)), { sirve: true });
});

// ── ③ la medida la escribe el script ─────────────────────────────────────────────────────────
test('SCRUM-1950 · ③ medidas.generado.ts es EXACTAMENTE lo que el script saca de las actas, y es la medida del registro', () => {
  const actas = script.leerActas(RAIZ);
  assert.ok(actas.length >= 1, '🔴 CIEGO: no hay ninguna acta en docs/cerebro/medidas/');
  const esperado = script.ficheroDeMedidas(script.ultimasMedidas(actas, selloDeMedida));
  const real = readFileSync(path.join(RAIZ, script.FICHERO_MEDIDAS), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(real, esperado, 'medidas.generado.ts se ha tocado a mano (o el acta): regenéralo con scripts/cerebro/medir-tarea.mjs');
  // Lo que corre (dist) es lo mismo, y el registro apunta a ello.
  assert.deepEqual(JSON.parse(JSON.stringify(MEDIDAS)), script.ultimasMedidas(actas, selloDeMedida));
  for (const tarea of Object.keys(REGISTRO_TAREAS)) {
    assert.equal(REGISTRO_TAREAS[tarea].ultimaMedida, MEDIDAS[tarea] ?? null, `${tarea}: ultimaMedida sale del generado`);
  }
  // La medida real del mapeo (SCRUM-1950 c.23205): H4 tal cual, aceptando la cinta de Qwen, motor real.
  // SCRUM-1956 c.23372 (10-dic): re-medida con el motor curado (NIF → campo; «NOMBRE PARTICULAR»): 16 → 153.
  // SCRUM-1956g c.23379 (11-dic): la pista que pisaba el fijo de «TELEFONO» en H4b se tira: 153 → 155.
  const m = MEDIDAS[MAPEO];
  assert.deepEqual({ aciertos: m.aciertos, de: m.de, acierto: m.acierto, perdidas: m.perdidasEnSilencio, conUna: m.conUnaEdicion },
    { aciertos: 155, de: 176, acierto: 155 / 176, perdidas: 0, conUna: { aciertos: 155, de: 176 } });
});

test('SCRUM-1950 · ③ las cifras del acta son las que el banco de la suite mide HOY, con las mismas cintas', async () => {
  const hoy = await bancoSuite.medirBanco();
  let vistas = 0;
  for (const { ruta, acta } of script.leerActas(RAIZ)) {
    const d = definicionDeTarea(acta.tarea);
    if (!d || d.version !== acta.version || !script.BANCOS[acta.tarea]) continue;
    vistas++;
    assert.deepEqual(acta.runs, script.runsDelBanco(acta.tarea, hoy, bancoSuite.JUEGOS_DEL_REGISTRO),
      `${ruta}: el banco ya no mide lo que dice el acta (¿se re-ancló SCRUM-1949?). Vuelve a medir con scripts/cerebro/medir-tarea.mjs`);
    const cintas = readFileSync(path.join(RAIZ, acta.cintas.fichero));
    assert.equal(bancoSuite.sha256(cintas), acta.cintas.sha256, `${ruta}: las cintas del modelo cambiaron: la medida es de otras respuestas. Vuelve a medir`);
  }
  assert.ok(vistas >= 1, '🔴 CIEGO: ninguna acta de la versión vigente de una tarea con banco');
});

test('SCRUM-1950 · ③ el acta lleva hashes y SOLO cifras (ni una celda ni un nombre del banco)', () => {
  const hex = /^[0-9a-f]{64}$/;
  for (const { ruta, acta } of script.leerActas(RAIZ)) {
    assert.match(acta.cintas.sha256, hex, ruta);
    assert.match(acta.promptVerificadoEn.sha256, hex, `${ruta}: sin el fichero donde se comprobó el prompt`);
    assert.ok(acta.banco.length > 0, `${ruta}: sin ficheros de banco`);
    for (const f of acta.banco) assert.match(f.sha256, hex, `${ruta} · ${f.ruta}`);
    assert.ok(acta.banco.some((f) => f.ruta.endsWith('motor.ts')), `${ruta}: el acta no dice qué programa se midió`);
    for (const r of acta.runs) {
      assert.deepEqual(Object.keys(r).sort(), ['juego', 'perdidasEnSilencio0', 'puntos0', 'puntos1', 'puntosCinta', 'sobrantesCinta', 'total'], ruta);
      assert.match(r.juego, /^[A-Za-z0-9]{1,8}$/, `${ruta}: un «juego» es una etiqueta corta, no un dato`);
    }
  }
  // Controles negativos del script: un banco sin el juego, o una métrica que no sabe medir, no dan medida.
  assert.throws(() => script.runsDelBanco(MAPEO, { res: { talCual: {} } }, ['H4a']), /no trae el juego H4a/);
  assert.throws(() => script.medidaDeActa({ metrica: 'puntos_0_ediciones', runs: [] }, 'x'), /métrica desconocida/);
});

// ── ④ el prompt versionado ───────────────────────────────────────────────────────────────────
test('SCRUM-1950 · ④ cada tarea tiene su prompt en el repo, congelado; cambiarlo obliga a subir la versión', () => {
  // SCRUM-1987 · Una tarea puede estar REGISTRADA sin prompt (`gasto.leer_ticket`: su prompt nace con su
  // banco). Lo que no puede es tener MEDIDA sin prompt, ni servirse sin él: sin huella, la válvula cierra.
  const sinPrompt = Object.keys(REGISTRO_TAREAS).filter((t) => huellaDelPrompt(t) === null);
  // SCRUM-1996: `parte.ordenar_dictado`, registrada sin banco igual que la del ticket.
  assert.deepEqual(sinPrompt, ['gasto.leer_ticket', 'parte.ordenar_dictado', 'presupuesto.sugerir_lineas', 'albaran.sugerir_lineas'], 'solo las tareas registradas sin banco pueden no tener prompt');
  for (const tarea of sinPrompt) {
    assert.equal(REGISTRO_TAREAS[tarea].ultimaMedida, null, `${tarea}: una medida sin prompt no se sabe de qué prompt es`);
    const conMedidaBuena = def(medidaBuena({ tarea, version: REGISTRO_TAREAS[tarea].version }), { version: REGISTRO_TAREAS[tarea].version });
    assert.equal(veredictoDelBanco(tarea, conMedidaBuena, huellaDelPrompt(tarea)).sirve, false, `${tarea}: sin prompt se serviría`);
  }
  for (const tarea of Object.keys(REGISTRO_TAREAS).filter((t) => !sinPrompt.includes(t))) {
    assert.match(huellaDelPrompt(tarea) ?? '', /^[0-9a-f]{64}$/, `${tarea}: sin prompt en src/core/cerebro/prompts.ts`);
    assert.ok(Object.isFrozen(PROMPTS) && Object.isFrozen(PROMPTS[tarea]), `${tarea}: el prompt se puede tocar en caliente`);
  }
  for (const t of ['toString', '__proto__', 'otra', null, 1]) assert.equal(huellaDelPrompt(t), null, String(t));

  const actas = script.leerActas(RAIZ);
  assert.deepEqual(script.versionesConDosPrompts(actas), [], 'una versión medida con dos prompts distintos');
  // El prompt de hoy es el de la acta de su versión: si no, alguien cambió el prompt sin subir la versión.
  for (const { ruta, acta } of actas) {
    const d = definicionDeTarea(acta.tarea);
    if (d && d.version === acta.version) {
      assert.equal(huellaDelPrompt(acta.tarea), acta.huellaPrompt,
        `${ruta}: el prompt de ${acta.tarea} cambió y su versión sigue en ${d.version}. Sube la versión en el registro y vuelve a medir.`);
    }
  }
  // Control negativo de la comprobación: dos actas de la misma versión con huellas distintas se cazan.
  const a = { tarea: MAPEO, version: '1', huellaPrompt: HUELLA };
  assert.deepEqual(script.versionesConDosPrompts([{ acta: a }, { acta: { ...a, huellaPrompt: 'e'.repeat(64) } }]), [`${MAPEO} v1`]);
});
