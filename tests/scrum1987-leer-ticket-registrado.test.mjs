// tests/scrum1987-leer-ticket-registrado.test.mjs — SCRUM-1987 ① · LEER EL TICKET, REGISTRADO Y NO SERVIDO
//
// Decisión del fundador (8-dic): el ticket de un gasto se lee con NUESTRO cerebro, no con Gemini. La
// pieza ① es solo el REGISTRO: `gasto.leer_ticket` entra en `REGISTRO_TAREAS` con su versión, su
// métrica, su umbral y su tope de tiempo (`msMax`), y pasa por la única puerta (`cerebroDelComercio`
// → `crearCerebro`). Como no tiene banco aprobado, EL UMBRAL MANDA (SCRUM-1950): no se sirve a nadie y
// `GET /admin/ia/disponible` no la anuncia, así que el botón «Leer ticket» sigue oculto (SCRUM-1925 P5).
//
// Rojo-primero, las dos caras:
//   · con el registro de verdad (sin medida, sin prompt) → `sin_medida`, `no_disponible`, lista vacía;
//   · con un banco FICTICIO aprobado (una copia de `dist/core/cerebro/` fuera del repo, con un prompt y
//     una medida sellada de mentira) → SÍ aparece en `/admin/ia/disponible`; y la misma medida con el
//     umbral de verdad por encima de su cifra → no. Así se sabe que lo que la cierra es el banco, no un
//     tecnicismo del registro.
//   · el tope `msMax` del registro manda sobre el de la petición: pedir más no da más.
//
// Cero textos nuevos para la pantalla (ni un byte de public/), cero Gemini, cero camino de emisión.
// Sin red y sin base.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { montarAppReal, bancoDePrisma } from './_banco-camino-real.mjs';
import { temporal } from './_temporal.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

// El catálogo (SCRUM-1387): cada mutación, sobre el `dist` que ejecuta este test, y la prueba que la
// tumba. Las ejecuta `npm run meta:mutaciones` (las lee por AST, sin importar este fichero).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // El tope del registro decorativo: la petición pide 10 min y se los dan.
    fichero: 'dist/core/cerebro/cerebro.js', de: 'return pedido === null || tope === null ? null : Math.min(pedido, tope);', a: 'return pedido;',
    cae: 'SCRUM-1987 · ④ el tope msMax del registro manda: pedir más plazo no da más' },
  { // La tarea fuera del registro (con otro id): la pantalla nunca encontraría la suya.
    fichero: 'dist/core/cerebro/cerebro.js', de: "'gasto.leer_ticket': {", a: "'gasto.leer_ticket_x': {",
    cae: 'SCRUM-1987 · ① gasto.leer_ticket está REGISTRADA con el id que la pantalla espera, su umbral y su tope' },
  { // Sin la válvula, un modelo serviría la tarea sin banco.
    fichero: 'dist/core/cerebro/cerebro.js', de: 'elegido = conUmbral(elegir(config));', a: 'elegido = elegir(config);',
    cae: 'SCRUM-1987 · ② rojo-primero: sin banco aprobado NO se sirve ni se anuncia, tampoco por la puerta del comercio' },
];

const require_ = createRequire(path.join(RAIZ, 'package.json'));
const TAREA = 'gasto.leer_ticket';
const LECTURA = { fecha: '2026-12-08', total: 12.5 }; // lo que «diría» un modelo: no es texto de pantalla
const peticion = (presupuesto = { msMax: 1000, tokensSalidaMax: 100 }) => ({ tarea: TAREA, entrada: {}, esquemaSalida: { type: 'object' }, presupuesto });

// ── El doble de delComercio: delega en el real salvo que el test lo programe (patrón de SCRUM-1925) ──
const R_DEL_COMERCIO = require_.resolve('./dist/core/cerebro/delComercio.js');
const real = require_(R_DEL_COMERCIO);
let programado = null;
require_.cache[R_DEL_COMERCIO] = {
  id: R_DEL_COMERCIO, filename: R_DEL_COMERCIO, loaded: true,
  exports: { cerebroDelComercio: (merchantId) => (programado ? programado(merchantId) : real.cerebroDelComercio(merchantId)) },
};

const APP = await montarAppReal();
const cerebro = require_('./dist/core/cerebro/cerebro.js');
const { crearCerebro, REGISTRO_TAREAS, definicionDeTarea, veredictoDelBanco, huellaDelPrompt } = cerebro;

const SESION = {
  id: 1, merchantId: 87, teamMemberId: null, type: 'session', teamMember: null,
  merchant: { id: 87, name: 'QA 1987', email: 'qa1987@test.local', plan: 'trial', planExpiresAt: null, onboardingCompleted: true, isPlatformOwner: false },
};
async function pedirDisponible() {
  bancoDePrisma().programar({
    authSession: { findUnique: async (a) => (a?.where?.token === 'TOKEN-1987' ? { ...SESION, expiresAt: new Date(Date.now() + 3600_000) } : null) },
  });
  return APP.pedir('/admin/ia/disponible', { token: 'TOKEN-1987' });
}

// ── El banco FICTICIO: una copia de dist/core/cerebro/ FUERA del repo (SCRUM-824; `temporal` la borra) ──
test.after(() => APP.cerrar());
const PROMPT_FICTICIO = { sistema: 'prompt ficticio de SCRUM-1987 (solo test)', plantillaUsuario: '{filas}', filasMax: 1 };

/** Carga una copia aislada del cerebro con un prompt y unas medidas inventados para `gasto.leer_ticket`. */
function copiaDelCerebro({ medidas = {}, umbral = null } = {}) {
  const dir = temporal('yaqu-1987-');
  let fuente = fs.readFileSync(path.join(RAIZ, 'dist/core/cerebro/cerebro.js'), 'utf8');
  if (umbral !== null) {
    const i = fuente.indexOf(`'${TAREA}': {`);
    const j = fuente.indexOf('umbral: 0.98,', i);
    assert.ok(i > 0 && j > i, '🔴 CIEGO: no encuentro el umbral de la tarea en el dist');
    fuente = `${fuente.slice(0, j)}umbral: ${umbral},${fuente.slice(j + 'umbral: 0.98,'.length)}`;
  }
  fs.writeFileSync(path.join(dir, 'cerebro.js'), fuente);
  fs.copyFileSync(path.join(RAIZ, 'dist/core/cerebro/ollamaLocal.js'), path.join(dir, 'ollamaLocal.js')); // SCRUM-1930: cerebro.js lo importa
  fs.writeFileSync(path.join(dir, 'prompts.js'),
    `const real = require(${JSON.stringify(path.join(RAIZ, 'dist/core/cerebro/prompts.js'))});\n`
    + `exports.PROMPTS = Object.freeze({ ...real.PROMPTS, ${JSON.stringify(TAREA)}: Object.freeze(${JSON.stringify(PROMPT_FICTICIO)}) });\n`);
  fs.writeFileSync(path.join(dir, 'medidas.generado.js'), `exports.MEDIDAS = ${JSON.stringify(medidas)};\n`);
  return require_(path.join(dir, 'cerebro.js'));
}

/** Una medida de `gasto.leer_ticket` sellada como la sellaría el script, con `aciertos/100`. */
function medidaFicticia(aciertos) {
  const sinMedidas = copiaDelCerebro();
  const m = {
    tarea: TAREA, version: REGISTRO_TAREAS[TAREA].version, huellaPrompt: sinMedidas.huellaDelPrompt(TAREA),
    metrica: 'tickets_leidos_sin_editar', fecha: '2026-12-08', fuente: 'SCRUM-1987 c.0',
    acierto: aciertos / 100, aciertos, de: 100, perdidasEnSilencio: 0, conUnaEdicion: { aciertos: 100, de: 100 },
    nota: 'inventada para el test', resultados: { fichero: 'r.json', sha256: 'b'.repeat(64), modelo: 'm' },
    huellaBanco: 'c'.repeat(64), acta: 'x.json',
  };
  return { ...m, sello: sinMedidas.selloDeMedida(m) };
}

// ── ① registrada ───────────────────────────────────────────────────────────────────────────────
test('SCRUM-1987 · ① gasto.leer_ticket está REGISTRADA con el id que la pantalla espera, su umbral y su tope', () => {
  const d = definicionDeTarea(TAREA);
  assert.ok(d, '🔴 la tarea no está en el registro');
  assert.equal(d.version, '1');
  assert.equal(d.metrica, 'tickets_leidos_sin_editar');
  assert.equal(d.umbral, 0.98, 'el listón de la casa (D4 de SCRUM-1950), nunca «sin umbral»');
  assert.equal(d.msMax, 10_000);
  assert.equal(d.ultimaMedida, null, 'sin banco no hay medida');
  assert.equal(huellaDelPrompt(TAREA), null, 'su prompt nace con su banco (pieza ②), no antes');
  // El id es EXACTAMENTE el del botón «Leer ticket» (api.js, SCRUM-1925 P5): leído, no copiado.
  const api = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/api.js'), 'utf8');
  const delBoton = /leerTicketGasto:\s*'([^']+)'/.exec(api)?.[1];
  assert.ok(delBoton, '🔴 CIEGO: no encuentro `leerTicketGasto` en TAREAS_IA_DE_PANTALLA');
  assert.equal(TAREA, delBoton);
});

// ── ② rojo-primero: sin banco aprobado, no se sirve ─────────────────────────────────────────────
test('SCRUM-1987 · ② rojo-primero: sin banco aprobado NO se sirve ni se anuncia, tampoco por la puerta del comercio', async () => {
  assert.deepEqual(veredictoDelBanco(TAREA, definicionDeTarea(TAREA), huellaDelPrompt(TAREA)), { sirve: false, motivo: 'sin_medida' });

  // Un adaptador que se porta como un modelo de verdad (obedece la válvula), con guion para la tarea.
  const modelo = crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: LECTURA } }, comoModelo: true });
  assert.deepEqual(await modelo.completar(peticion()), { ok: false, motivo: 'no_disponible', modelo: null,
    coste: { msPared: 0, tokensEntrada: null, tokensSalida: null, euros: 0 } }, 'ni llega al adaptador');
  assert.deepEqual(modelo.disponibles(), []);

  // La puerta del comercio (producción: «ninguno»).
  const delComercio = real.cerebroDelComercio(87);
  assert.equal(delComercio.adaptador, 'ninguno');
  assert.equal((await delComercio.completar(peticion())).motivo, 'no_disponible');
  assert.deepEqual(delComercio.disponibles(), []);

  // Control positivo: el doble EXENTO (no llama a ningún modelo) sí la contesta y la anuncia, con la
  // versión del registro. Prueba que la cierra el banco, no que el registro la rechace.
  const doble = crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: LECTURA } } });
  const r = await doble.completar(peticion());
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.tareaVersion, '1');
  assert.deepEqual(doble.disponibles(), [{ tarea: TAREA, tareaVersion: '1' }]);
});

test('SCRUM-1987 · ② GET /admin/ia/disponible: hoy NO la anuncia; con un banco ficticio aprobado SÍ', async () => {
  // Producción, por la ruta real.
  programado = null;
  const hoy = await pedirDisponible();
  assert.equal(hoy.status, 200, hoy.texto);
  assert.deepEqual(hoy.json, { adaptador: 'ninguno', tareas: [] });

  // Un modelo de verdad con el registro de verdad: la tarea no sale (umbral manda).
  programado = () => crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: LECTURA } }, comoModelo: true });
  try {
    const sinBanco = await pedirDisponible();
    assert.equal(sinBanco.status, 200, sinBanco.texto);
    assert.deepEqual(sinBanco.json, { adaptador: 'falso', tareas: [] }, '🔴 se anuncia una tarea sin banco aprobado');

    // El MISMO modelo con un banco ficticio APROBADO (99/100 ≥ 0,98) y su prompt: aparece.
    const aprobado = copiaDelCerebro({ medidas: { [TAREA]: medidaFicticia(99) } });
    assert.deepEqual(aprobado.veredictoDelBanco(TAREA, aprobado.definicionDeTarea(TAREA), aprobado.huellaDelPrompt(TAREA)), { sirve: true },
      '🔴 CIEGO: la medida ficticia no está bien hecha, el «sí» de abajo no diría nada');
    programado = () => aprobado.crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: LECTURA } }, comoModelo: true });
    const conBanco = await pedirDisponible();
    assert.equal(conBanco.status, 200, conBanco.texto);
    assert.deepEqual(conBanco.json, { adaptador: 'falso', tareas: [{ tarea: TAREA, tareaVersion: '1' }] });
    assert.equal((await programado().completar(peticion())).ok, true, 'aprobada, también se sirve');
  } finally {
    programado = null;
  }
});

test('SCRUM-1987 · ③ el umbral manda: la misma medida (90/100) no sirve con 0,98 y sí con un umbral mutado a 0,5', async () => {
  const guion = { [TAREA]: { salida: LECTURA } };
  const conUmbralDeVerdad = copiaDelCerebro({ medidas: { [TAREA]: medidaFicticia(90) } });
  assert.deepEqual(conUmbralDeVerdad.veredictoDelBanco(TAREA, conUmbralDeVerdad.definicionDeTarea(TAREA), conUmbralDeVerdad.huellaDelPrompt(TAREA)),
    { sirve: false, motivo: 'bajo_umbral' }, 'si saliera otro motivo, la medida ficticia estaría mal y el «no» no diría nada');
  assert.deepEqual(conUmbralDeVerdad.crearCerebro({ adaptador: 'falso', guion, comoModelo: true }).disponibles(), []);

  const mutado = copiaDelCerebro({ medidas: { [TAREA]: medidaFicticia(90) }, umbral: 0.5 });
  assert.equal(mutado.definicionDeTarea(TAREA).umbral, 0.5, '🔴 CIEGO: la mutación del umbral no llegó');
  assert.deepEqual(mutado.crearCerebro({ adaptador: 'falso', guion, comoModelo: true }).disponibles(), [{ tarea: TAREA, tareaVersion: '1' }]);
  // Y la copia no tocó el registro de verdad.
  assert.equal(definicionDeTarea(TAREA).umbral, 0.98);
  assert.equal(definicionDeTarea(TAREA).ultimaMedida, null);
});

// ── ④ el tope de tiempo del registro ────────────────────────────────────────────────────────────
test('SCRUM-1987 · ④ el tope msMax del registro manda: pedir más plazo no da más', async () => {
  // El doble exento, con una lectura que tardaría 10 min; la petición pide también 10 min.
  const lento = crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: LECTURA, ms: 600_000 } } });
  mock.timers.enable({ apis: ['setTimeout'] });
  let r = null;
  try {
    const p = lento.completar(peticion({ msMax: 600_000, tokensSalidaMax: 100 })).then((x) => { r = x; });
    for (let s = 0; s < 9; s++) { await new Promise((ok) => setImmediate(ok)); mock.timers.tick(1_000); }
    await new Promise((ok) => setImmediate(ok));
    assert.equal(r, null, 'a los 9 s, dentro del tope de 10, todavía espera');
    for (let s = 0; s < 21 && r === null; s++) { await new Promise((ok) => setImmediate(ok)); mock.timers.tick(1_000); }
    await new Promise((ok) => setImmediate(ok));
    assert.ok(r, '🔴 la petición pidió 10 min y se los dieron: el tope del registro no manda');
    await p;
  } finally {
    mock.timers.reset();
  }
  assert.equal(r.ok, false);
  assert.equal(r.motivo, 'tiempo_agotado');
  // Control: pedir MENOS que el tope sí se respeta (50 ms reales).
  const t0 = performance.now();
  const corto = await lento.completar(peticion({ msMax: 50, tokensSalidaMax: 100 }));
  assert.equal(corto.motivo, 'tiempo_agotado');
  assert.ok(performance.now() - t0 < 5_000);
});
