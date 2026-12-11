// tests/scrum1951-puerta-unica-msmax.test.mjs — SCRUM-1951 · UNA SOLA PUERTA Y UN PLAZO QUE SE CUMPLE
//
// Top 3 de la auditoría de IA del 4-dic (AUDITORIA-IA-4DIC.md §top3, hallazgos R3 y R4):
//   ① R3 · El importador elegía cerebro por su cuenta (`crearCerebro()` en la ruta y de reserva en el
//      motor), así que el día que D3 encienda un adaptador en `cerebroDelComercio`,
//      `GET /admin/ia/disponible` diría «sí» y el importador seguiría con «ninguno». Ahora la ruta pide
//      el cerebro DEL COMERCIO de la sesión, y un censo por AST prohíbe llamar a `crearCerebro` fuera
//      de `cerebro.ts` (donde vive) y `delComercio.ts` (la puerta).
//   ② R4 · `presupuesto.msMax` existía y nadie lo imponía. Ahora lo impone `crearCerebro`: carrera con
//      temporizador y `AbortSignal`; la tarea que vence el plazo → `tiempo_agotado`, y el importador
//      se repliega a origen 'codigo'. Un plazo que no es un número válido no deja llamar al adaptador
//      (`presupuesto_agotado`): sin plazo, nunca «sin límite».
//   ③ Rojo primero: el adaptador «falso» acepta en su guion un retraso (`ms`) para simular una tarea
//      lenta. Sin el cambio, la línea lenta contesta en el acto y el plazo se ignora.
//
// EL BANCO: la app REAL de `dist/` (`_banco-camino-real.mjs`, sin base), con `delComercio.js` doblado
// ANTES de requerir la app, como en SCRUM-1925: sin programar, el doble DELEGA en el módulo real.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { montarAppReal, bancoDePrisma } from './_banco-camino-real.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

// El catálogo (SCRUM-1387): cada mutación, sobre el `dist` que ejecuta este test, y la prueba que la
// tumba. Las ejecuta `npm run meta:mutaciones` (las lee por AST, sin importar este fichero).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Sin la carrera: el adaptador lento se espera entero.
    fichero: 'dist/core/cerebro/cerebro.js', de: 'Promise.race([elegido.responder(tarea, entrada, control.signal), plazo])', a: 'elegido.responder(tarea, entrada, control.signal)',
    cae: 'SCRUM-1951 · ② plazo: una tarea más lenta que msMax → tiempo_agotado, a tiempo y sin dejar temporizadores vivos' },
  { // Sin avisar al adaptador: su temporizador sigue vivo después del plazo.
    fichero: 'dist/core/cerebro/cerebro.js', de: 'control.abort();', a: '',
    cae: 'SCRUM-1951 · ② plazo: una tarea más lenta que msMax → tiempo_agotado, a tiempo y sin dejar temporizadores vivos' },
  { // Un plazo inválido se trataría como «sin límite».
    fichero: 'dist/core/cerebro/cerebro.js', de: "if (msMax === null)\n        return fallo('presupuesto_agotado');", a: '',
    cae: 'SCRUM-1951 · ② plazo ausente o inválido → presupuesto_agotado, y el adaptador ni se entera' },
  { // La ruta del importador vuelve a elegir cerebro por su cuenta.
    fichero: 'dist/modules/system/app/routes/customersAdmin.routes.js',
    de: '(0, delComercio_1.cerebroDelComercio)(req.merchantId)', a: 'require("../../../../core/cerebro/cerebro").crearCerebro()',
    cae: 'SCRUM-1951 · ① POST /admin/customers/import/analizar usa el cerebro DEL COMERCIO de la sesión' },
];

const require_ = createRequire(path.join(RAIZ, 'package.json'));
const { crearCerebro } = require_('./dist/core/cerebro/cerebro.js');

const TAREA = 'importador.mapeo_columnas';
const falsoCon = (guion) => crearCerebro({ adaptador: 'falso', guion });
const peticion = (presupuesto = { msMax: 1000, tokensSalidaMax: 100 }) => ({ tarea: TAREA, entrada: {}, esquemaSalida: {}, presupuesto });
const temporizadoresVivos = () => process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length;

// ── El doble de delComercio: delega en el real salvo que el test lo programe ───────────────────
const R_DEL_COMERCIO = require_.resolve('./dist/core/cerebro/delComercio.js');
const real = require_(R_DEL_COMERCIO);
let programado = null;
const pedidosPor = [];
require_.cache[R_DEL_COMERCIO] = {
  id: R_DEL_COMERCIO, filename: R_DEL_COMERCIO, loaded: true,
  exports: {
    cerebroDelComercio(merchantId) {
      pedidosPor.push(merchantId);
      return programado ? programado(merchantId) : real.cerebroDelComercio(merchantId);
    },
  },
};

const SESION = {
  id: 1, merchantId: 81, teamMemberId: null, type: 'session', teamMember: null,
  merchant: { id: 81, name: 'QA 1951', email: 'qa1951@test.local', plan: 'trial', planExpiresAt: null, onboardingCompleted: true, isPlatformOwner: false },
};
const APP = await montarAppReal();
const { leerFichero, analizar } = require_('./dist/modules/system/domain/importadorClientes/motor.js');
test.after(() => APP.cerrar());

// Una columna que el código no sabe decidir obliga a consultar al cerebro (el mismo fichero que SCRUM-1925).
const CSV = ['Nombre;Cosa rara', 'Ana Pérez;zarzamora', 'Luis Gómez;membrillo', 'Eva Ruiz;alcachofa'].join('\n');
const SUGERENCIA = { columnas: { c0: 'nombre', c1: 'notas' } };

// ── ① una sola puerta ──────────────────────────────────────────────────────────────────────────
test('SCRUM-1951 · ① POST /admin/customers/import/analizar usa el cerebro DEL COMERCIO de la sesión', async () => {
  bancoDePrisma().programar({
    authSession: { findUnique: async (a) => (a?.where?.token === 'TOKEN-1951' ? { ...SESION, expiresAt: new Date(Date.now() + 3600_000) } : null) },
  });
  programado = () => falsoCon({ [TAREA]: { salida: SUGERENCIA } });
  pedidosPor.length = 0;
  try {
    const r = await APP.pedir('/admin/customers/import/analizar', {
      token: 'TOKEN-1951', metodo: 'POST', cuerpo: { fichero: Buffer.from(CSV, 'utf8').toString('base64') },
    });
    assert.equal(r.status, 200, r.texto);
    assert.equal(r.json.cerebro.adaptador, 'falso', '🔴 el importador eligió cerebro por su cuenta: D3 encendería la disponibilidad y no el importador');
    assert.equal(r.json.cerebro.origen, 'ia');
    assert.deepEqual(pedidosPor, [81], 'se pide el cerebro del comercio de la SESIÓN');
  } finally {
    programado = null;
  }
  // Control: sin programar, producción («ninguno»), y por la misma puerta.
  pedidosPor.length = 0;
  const prod = await APP.pedir('/admin/customers/import/analizar', {
    token: 'TOKEN-1951', metodo: 'POST', cuerpo: { fichero: Buffer.from(CSV, 'utf8').toString('base64') },
  });
  assert.equal(prod.status, 200, prod.texto);
  assert.equal(prod.json.cerebro.adaptador, 'ninguno');
  assert.equal(prod.json.cerebro.origen, 'codigo');
  assert.deepEqual(pedidosPor, [81]);
});

/** Las llamadas a `crearCerebro` (y sus importaciones) en un fichero TS, por AST. */
function usosDeCrearCerebro(rel) {
  const texto = fs.readFileSync(path.join(RAIZ, rel), 'utf8');
  const sf = ts.createSourceFile(rel, texto, ts.ScriptTarget.Latest, true);
  const usos = [];
  const linea = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
  (function visitar(n) {
    if (ts.isCallExpression(n)) {
      const c = n.expression;
      const nombre = ts.isIdentifier(c) ? c.text : ts.isPropertyAccessExpression(c) ? c.name.text : null;
      if (nombre === 'crearCerebro') usos.push(`${rel}:${linea(n)} llamada`);
    }
    if (ts.isImportSpecifier(n) && (n.propertyName ?? n.name).text === 'crearCerebro') usos.push(`${rel}:${linea(n)} import`);
    ts.forEachChild(n, visitar);
  })(sf);
  return usos;
}

function ficherosTs(dir) {
  const fuera = [];
  for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) fuera.push(...ficherosTs(rel));
    else if (e.name.endsWith('.ts')) fuera.push(rel);
  }
  return fuera;
}

test('SCRUM-1951 · ① censo por AST: nadie en src/ llama a crearCerebro salvo la puerta (delComercio.ts)', () => {
  const PERMITIDOS = new Set(['src/core/cerebro/cerebro.ts', 'src/core/cerebro/delComercio.ts']);
  const ficheros = ficherosTs('src');
  assert.ok(ficheros.length > 100, `🔴 CIEGO: solo leí ${ficheros.length} ficheros de src/`);
  const saltos = ficheros.filter((f) => !PERMITIDOS.has(f)).flatMap(usosDeCrearCerebro);
  assert.deepEqual(saltos, [], 'una segunda puerta: el cerebro se pide con cerebroDelComercio(merchantId)');
  // Control positivo: el censo VE la llamada de la puerta.
  assert.ok(usosDeCrearCerebro('src/core/cerebro/delComercio.ts').some((u) => u.endsWith('llamada')), '🔴 CIEGO: el censo no ve ni la puerta');
});

// ── ② el plazo se impone en la puerta ─────────────────────────────────────────────────────────
test('SCRUM-1951 · ② plazo: una tarea más lenta que msMax → tiempo_agotado, a tiempo y sin dejar temporizadores vivos', async () => {
  for (const linea of [{ salida: SUGERENCIA, ms: 30_000 }, { fallo: 'error', ms: 30_000 }]) {
    const antes = temporizadoresVivos();
    const t0 = performance.now();
    const r = await falsoCon({ [TAREA]: linea }).completar(peticion({ msMax: 50, tokensSalidaMax: 100 }));
    const ms = performance.now() - t0;
    assert.equal(r.ok, false, `🔴 el plazo se ignoró (${JSON.stringify(linea)})`);
    assert.equal(r.motivo, 'tiempo_agotado');
    assert.equal(r.modelo, 'falso', 'el fallo dice qué adaptador se pasó del plazo');
    assert.ok(ms < 5_000, `tardó ${Math.round(ms)} ms con un plazo de 50`);
    assert.ok(r.coste.msPared >= 0 && r.coste.msPared < 5_000, `msPared=${r.coste.msPared}`);
    assert.equal(temporizadoresVivos(), antes, 'quedó un temporizador vivo: el adaptador no se enteró del aborto');
  }
});

test('SCRUM-1951 · ② plazo: la tarea que contesta a tiempo no cambia (y tampoco deja temporizadores)', async () => {
  const antes = temporizadoresVivos();
  const r = await falsoCon({ [TAREA]: { salida: SUGERENCIA, ms: 5 } }).completar(peticion({ msMax: 2_000, tokensSalidaMax: 100 }));
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.salida, SUGERENCIA);
  assert.equal(temporizadoresVivos(), antes, 'el temporizador del plazo quedó vivo tras contestar');
  // Una línea con un retraso mal escrito es un `error`, como cualquier línea mal escrita (SCRUM-1924).
  for (const ms of [-1, 'diez', NaN, Infinity, null]) {
    const mal = await falsoCon({ [TAREA]: { salida: 1, ms } }).completar(peticion());
    assert.equal(mal.motivo, 'error', `ms=${String(ms)}`);
  }
});

test('SCRUM-1951 · ② plazo ausente o inválido → presupuesto_agotado, y el adaptador ni se entera', async () => {
  const getter = { tokensSalidaMax: 1, get msMax() { throw new Error('getter'); } };
  const malos = [undefined, null, {}, { msMax: 0 }, { msMax: -1 }, { msMax: NaN }, { msMax: Infinity }, { msMax: '1000' }, { msMax: 2 ** 31 }, getter];
  const cerebro = falsoCon({ [TAREA]: [{ salida: 1 }] });
  for (const [i, presupuesto] of malos.entries()) {
    // A mano, no con `peticion(…)`: un `undefined` activaría su valor por defecto.
    const r = await cerebro.completar({ tarea: TAREA, entrada: {}, esquemaSalida: {}, presupuesto });
    assert.equal(r.ok, false, `presupuesto nº ${i}: sin plazo válido no se llama («sin límite» no existe)`);
    assert.equal(r.motivo, i === malos.length - 1 ? 'error' : 'presupuesto_agotado', `presupuesto nº ${i}`);
    assert.equal(r.modelo, null, `presupuesto nº ${i}: no se llamó a ningún modelo`);
  }
  assert.equal(cerebro.disponibles().length, 1, 'el guion no se consumió: el adaptador ni se enteró');
  // Control positivo: con un plazo válido, el mismo cerebro contesta y consume su guion.
  assert.equal((await cerebro.completar(peticion())).ok, true);
  assert.deepEqual(cerebro.disponibles(), []);
});

// ── ② el importador se repliega a 'codigo' ────────────────────────────────────────────────────
test('SCRUM-1951 · ② importador: el cerebro que vence su plazo (10 s) → origen «codigo», mismo plan que sin IA', async () => {
  const tabla = await leerFichero(Buffer.from(CSV, 'utf8'));
  const sinIa = await analizar(tabla, { cerebro: real.cerebroDelComercio(81) });
  mock.timers.enable({ apis: ['setTimeout'] });
  let plan;
  try {
    let listo = false;
    const p = analizar(tabla, { cerebro: falsoCon({ [TAREA]: { salida: SUGERENCIA, ms: 600_000 } }) }).then((x) => { plan = x; listo = true; });
    // 10 s simulados de segundo en segundo; entre tick y tick, la cola real avanza.
    for (let s = 0; s < 30 && !listo; s++) {
      await new Promise((ok) => setImmediate(ok));
      mock.timers.tick(1_000);
    }
    await new Promise((ok) => setImmediate(ok));
    assert.ok(listo, '🔴 la importación sigue colgada tras 30 s simulados con un plazo de 10');
    await p;
  } finally {
    mock.timers.reset();
  }
  assert.equal(plan.cerebro.consultado, true, '🔴 CIEGO: el fichero no obligó a consultar al cerebro');
  assert.equal(plan.cerebro.ok, false);
  assert.equal(plan.cerebro.motivo, 'tiempo_agotado');
  assert.equal(plan.cerebro.origen, 'codigo');
  assert.equal(plan.cerebro.tareaVersion, null);
  assert.deepEqual(plan.mapeo, sinIa.mapeo);
  assert.deepEqual(plan.filas, sinIa.filas);
  assert.ok(plan.columnas.every((c) => c.sugerencia === undefined), 'una respuesta fuera de plazo no deja sugerencias');
});
