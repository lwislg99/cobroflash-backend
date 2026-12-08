// tests/scrum1925-ia-disponible.test.mjs — SCRUM-1925 (1.2·P4, tramo SERVIDOR)
//
// Tras SCRUM-1919 quedaron botones de IA pintados y muertos (1919 c.23141). La cura tiene dos
// mitades; ésta es la del servidor:
//   ① `GET /admin/ia/disponible` dice qué tareas sirve el cerebro PARA ESE comercio. Sale del
//      REGISTRO (SCRUM-1924) filtrado por lo que el adaptador contesta. Con «ninguno» —producción
//      hoy— la lista es VACÍA, y eso es lo honesto.
//   ② Toda respuesta que pasa por el cerebro lleva `origen: 'ia' | 'codigo'` y `tareaVersion`. Hoy
//      solo el importador usa el gancho: lo lleva en `plan.cerebro`.
//
// Los tres casos rojo-primero del encargo:
//   · «ninguno» → lista vacía;
//   · «falso» con una tarea → aparece, con la versión del REGISTRO;
//   · comercio con flags o sin ellos → la MISMA respuesta (la disponibilidad es de tareas, no
//     enciende pantallas).
//
// EL BANCO: la app REAL de `dist/` (`_banco-camino-real.mjs`, sin base). Para el caso «falso» por
// la ruta, `dist/core/cerebro/delComercio.js` se dobla ANTES de requerir la app con un doble que,
// sin programar, DELEGA en el módulo real: así el caso por defecto mide el `cerebroDelComercio` de
// producción, no un doble.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { montarAppReal, bancoDePrisma } from './_banco-camino-real.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

// El catálogo (SCRUM-1387): cada mutación, sobre el `dist` que ejecuta este test, y la prueba que la
// tumba. Las ejecuta `npm run meta:mutaciones` (las lee por AST, sin importar este fichero).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // «ninguno» anunciaría tareas que no contesta: botones muertos otra vez.
    // SCRUM-1989 · desde SCRUM-1950 la válvula del banco envuelve a «ninguno» y, con ninguna tarea por
    // encima de su umbral, tapaba esta mutación: el test de abajo salía VERDE (MUDO en el meta-guard).
    // La tumba ahora el caso que abre la válvula en el banco.
    fichero: 'dist/core/cerebro/cerebro.js', de: 'ofrece: () => false', a: 'ofrece: () => true', cae: 'SCRUM-1925 · ① «ninguno» no anuncia nada AUNQUE la tarea pase su banco (la válvula no es su única defensa)' },
  { // La lista saldría del registro sin preguntar al adaptador.
    fichero: 'dist/core/cerebro/cerebro.js', de: 'elegido.ofrece(tarea) === true', a: 'true', cae: 'SCRUM-1925 · ① disponibles(): «ninguno» → vacío; «falso» con la tarea → aparece con la versión del registro' },
  { // Una lista agotada seguiría anunciándose.
    fichero: 'dist/core/cerebro/cerebro.js', de: "return 'lista' in cola ? cola.lista.length > 0 : true;", a: 'return true;', cae: 'SCRUM-1925 · ① disponibles(): una lista agotada deja de anunciarse (lo que se ofrece es lo que contestaría AHORA)' },
  { // La ruta solo para el propietario, en su montaje: el técnico no sabría si pintar los botones que ya puede usar.
    fichero: 'dist/app.js', de: "(0, adminMounts_1.mountAdmin)(exports.app, '/admin/ia', iaAdmin_routes_1.default);",
    a: "(0, adminMounts_1.mountAdmin)(exports.app, '/admin/ia', (0, authMiddleware_1.requireRole)('admin'), iaAdmin_routes_1.default);",
    cae: 'SCRUM-1925 · ① sin sesión → 401 (va detrás de requireAuth); el técnico la lee como las rutas de IA que ya tiene' },
  { // La ruta sin montar.
    fichero: 'dist/app.js', de: "(0, adminMounts_1.mountAdmin)(exports.app, '/admin/ia', iaAdmin_routes_1.default);", a: '', cae: 'SCRUM-1925 · ① GET /admin/ia/disponible en la app real: producción («ninguno») → 200 y lista VACÍA' },
  { // El importador nunca diría que la IA contestó.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js', de: "estado.origen = 'ia';", a: '', cae: 'SCRUM-1925 · ② importador: el cerebro contesta → origen «ia» y la tareaVersion del registro' },
  { // Ni con qué versión de la tarea.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "estado.tareaVersion = typeof r.tareaVersion === 'string' ? r.tareaVersion : null;", a: '', cae: 'SCRUM-1925 · ② importador: el cerebro contesta → origen «ia» y la tareaVersion del registro' },
];
const require_ = createRequire(path.join(RAIZ, 'package.json'));

const { crearCerebro, REGISTRO_TAREAS } = require_('./dist/core/cerebro/cerebro.js');

const TAREA = 'importador.mapeo_columnas';
const VERSION = REGISTRO_TAREAS[TAREA].version;
const falsoCon = (guion) => crearCerebro({ adaptador: 'falso', guion });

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

// ── Sesiones: dos comercios, uno con todo encendido y otro con nada ─────────────────────────────
const dentroDeUnaHora = () => new Date(Date.now() + 3600_000);
const comercio = (id, flags) => ({
  id, name: `QA 1925 ${id}`, email: `qa1925-${id}@test.local`, plan: flags ? 'pro' : 'trial',
  planExpiresAt: null, onboardingCompleted: true, isPlatformOwner: false,
  ...(flags ? { invoicingEsEnabled: true, aiEnabled: true } : {}),
});
const SESIONES = {
  'TOKEN-CON-FLAGS': { id: 1, merchantId: 71, teamMemberId: null, type: 'session', merchant: comercio(71, true), teamMember: null },
  'TOKEN-SIN-FLAGS': { id: 2, merchantId: 72, teamMemberId: null, type: 'session', merchant: comercio(72, false), teamMember: null },
  'TOKEN-TECNICO': { id: 3, merchantId: 71, teamMemberId: 9, type: 'session', merchant: comercio(71, true), teamMember: { id: 9, role: 'tecnico', status: 'active' } },
};
function programarSesiones(banco) {
  banco.programar({
    authSession: { findUnique: async (a) => {
      const s = SESIONES[a?.where?.token];
      return s ? { ...s, expiresAt: dentroDeUnaHora() } : null;
    } },
  });
}

async function pedirDisponible(token) {
  const app = await montarAppReal();
  programarSesiones(bancoDePrisma());
  return app.pedir('/admin/ia/disponible', token ? { token } : {});
}

// La app (y con ella el doble de prisma) se monta ANTES de requerir nada que cargue `dist/core/db/prisma.js`.
const APP = await montarAppReal();
const { leerFichero, analizar, planConMapeo } = require_('./dist/modules/system/domain/importadorClientes/motor.js');
test.after(() => APP.cerrar());

// ── ① El cerebro dice qué sirve ────────────────────────────────────────────────────────────────
test('SCRUM-1925 · ① disponibles(): «ninguno» → vacío; «falso» con la tarea → aparece con la versión del registro', () => {
  assert.deepEqual(crearCerebro().disponibles(), [], '«ninguno» no sirve nada');
  assert.deepEqual(crearCerebro({ adaptador: 'desconocido' }).disponibles(), [], 'lo desconocido cae a «ninguno»');
  assert.deepEqual(falsoCon({ [TAREA]: { salida: { columnas: {} } } }).disponibles(), [{ tarea: TAREA, tareaVersion: VERSION }]);
  assert.deepEqual(falsoCon({}).disponibles(), [], '«falso» sin guion para la tarea no la anuncia');
  assert.deepEqual(falsoCon({ 'otra.tarea': { salida: {} }, toString: { salida: {} } }).disponibles(), [],
    'una tarea fuera del REGISTRO no se anuncia aunque el guion la traiga');
});

// ── ① bis · SCRUM-1989: «ninguno» con la válvula del banco ABIERTA ─────────────────────────────────
// Desde SCRUM-1950, `crearCerebro` envuelve a «ninguno» en la válvula (`conUmbral`), y hoy ninguna tarea
// pasa su umbral: la válvula dice que no ANTES de preguntar a «ninguno», así que el caso de arriba no
// distingue un «ninguno» que se niega de uno que lo ofrece todo. Para medirlo, una SEGUNDA instancia de
// `cerebro.js` cargada con una medida que SÍ pasa: la real, con todos los aciertos, re-sellada con
// `selloDeMedida` (si el sello no casara, la válvula seguiría cerrada y lo dice el SUELO). Sólo en
// memoria: `medidas.generado.ts` no se toca, y la caché de módulos se devuelve como estaba.
const R_CEREBRO = require_.resolve('./dist/core/cerebro/cerebro.js');
const R_MEDIDAS = require_.resolve('./dist/core/cerebro/medidas.generado.js');
function cerebroConLaTareaQuePasaSuBanco() {
  const { MEDIDAS } = require_(R_MEDIDAS);
  const { selloDeMedida } = require_(R_CEREBRO);
  const { sello: _sello, ...medida } = { ...MEDIDAS[TAREA], aciertos: MEDIDAS[TAREA].de, acierto: 1 };
  const pasa = { ...medida, sello: selloDeMedida(medida) };
  const antes = { cerebro: require_.cache[R_CEREBRO], medidas: require_.cache[R_MEDIDAS] };
  try {
    require_.cache[R_MEDIDAS] = { id: R_MEDIDAS, filename: R_MEDIDAS, loaded: true, exports: { MEDIDAS: { ...MEDIDAS, [TAREA]: pasa } } };
    delete require_.cache[R_CEREBRO];
    return require_(R_CEREBRO);
  } finally {
    require_.cache[R_CEREBRO] = antes.cerebro;
    require_.cache[R_MEDIDAS] = antes.medidas;
  }
}

test('SCRUM-1925 · ① «ninguno» no anuncia nada AUNQUE la tarea pase su banco (la válvula no es su única defensa)', () => {
  const abierto = cerebroConLaTareaQuePasaSuBanco();
  const comoModelo = (c) => c.crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: { columnas: {} } } }, comoModelo: true });
  // SUELO: en esta instancia la válvula está ABIERTA (un adaptador que obedece la válvula ofrece la tarea).
  assert.deepEqual(comoModelo(abierto).disponibles(), [{ tarea: TAREA, tareaVersion: VERSION }],
    '🔴 CIEGO: la válvula no se abre en el banco; lo de abajo no distinguiría nada');
  // Y el doble no se ha escapado: en la instancia de verdad la misma tarea sigue cerrada.
  assert.deepEqual(comoModelo({ crearCerebro }).disponibles(), [],
    '🔴 la medida inventada se ha colado en el cerebro real de este proceso');
  assert.deepEqual(abierto.crearCerebro().disponibles(), [],
    '🔴 «ninguno» anuncia una tarea que no contesta: botones de IA muertos otra vez');
});

test('SCRUM-1925 · ① disponibles(): una lista agotada deja de anunciarse (lo que se ofrece es lo que contestaría AHORA)', async () => {
  const cerebro = falsoCon({ [TAREA]: [{ salida: { columnas: {} } }] });
  assert.equal(cerebro.disponibles().length, 1);
  await cerebro.completar({ tarea: TAREA, entrada: {}, esquemaSalida: {}, presupuesto: { msMax: 1, tokensSalidaMax: 1 } });
  assert.deepEqual(cerebro.disponibles(), []);
});

test('SCRUM-1925 · ① GET /admin/ia/disponible en la app real: producción («ninguno») → 200 y lista VACÍA', async () => {
  programado = null;
  const r = await pedirDisponible('TOKEN-CON-FLAGS');
  assert.equal(r.status, 200, r.texto);
  assert.deepEqual(r.json, { adaptador: 'ninguno', tareas: [] });
  assert.deepEqual(bancoDePrisma().escrituras, [], 'una lectura de disponibilidad no escribe nada');
});

test('SCRUM-1925 · ① GET /admin/ia/disponible: con «falso» y una tarea, la tarea aparece; el cerebro es el DE ESE comercio', async () => {
  programado = () => falsoCon({ [TAREA]: { salida: { columnas: {} } } });
  pedidosPor.length = 0;
  try {
    const r = await pedirDisponible('TOKEN-SIN-FLAGS');
    assert.equal(r.status, 200, r.texto);
    assert.deepEqual(r.json, { adaptador: 'falso', tareas: [{ tarea: TAREA, tareaVersion: VERSION }] });
    assert.deepEqual(pedidosPor, [72], 'se pide el cerebro del comercio de la SESIÓN');
  } finally {
    programado = null;
  }
});

test('SCRUM-1925 · ① comercio con flags y sin flags → la MISMA respuesta (la disponibilidad es de tareas)', async () => {
  for (const guion of [null, { [TAREA]: { salida: { columnas: {} } } }]) {
    programado = guion ? () => falsoCon(guion) : null;
    try {
      const con = await pedirDisponible('TOKEN-CON-FLAGS');
      const sin = await pedirDisponible('TOKEN-SIN-FLAGS');
      assert.equal(con.status, 200, con.texto);
      assert.deepEqual(sin.json, con.json, guion ? '«falso»' : '«ninguno»');
    } finally {
      programado = null;
    }
  }
});

test('SCRUM-1925 · ① sin sesión → 401 (va detrás de requireAuth); el técnico la lee como las rutas de IA que ya tiene', async () => {
  const r = await pedirDisponible(null);
  assert.equal(r.status, 401, r.texto);
  const tecnico = await pedirDisponible('TOKEN-TECNICO');
  assert.equal(tecnico.status, 200, tecnico.texto);
  assert.deepEqual(tecnico.json, { adaptador: 'ninguno', tareas: [] });
});

// ── ② origen y tareaVersion en el plan del importador ─────────────────────────────────────────
// Una columna que el código no sabe decidir (texto suelto sin cabecera reconocible) obliga a consultar.
const CSV = [
  'Nombre;Cosa rara',
  'Ana Pérez;zarzamora',
  'Luis Gómez;membrillo',
  'Eva Ruiz;alcachofa',
].join('\n');
const tabla = () => leerFichero(Buffer.from(CSV, 'utf8'));

test('SCRUM-1925 · ② importador: el cerebro contesta → origen «ia» y la tareaVersion del registro', async () => {
  const plan = await analizar(await tabla(), { cerebro: falsoCon({ [TAREA]: { salida: { columnas: { c0: 'nombre', c1: 'notas' } } } }) });
  assert.equal(plan.cerebro.consultado, true, '🔴 CIEGO: el fichero no obligó a consultar al cerebro');
  assert.equal(plan.cerebro.ok, true);
  assert.equal(plan.cerebro.origen, 'ia');
  assert.equal(plan.cerebro.tareaVersion, VERSION);
});

test('SCRUM-1925 · ② importador: «ninguno», un fallo o el mapeo de la persona → origen «codigo» y sin versión', async () => {
  const t = await tabla();
  for (const cerebro of [crearCerebro(), falsoCon({ [TAREA]: { fallo: 'tiempo_agotado' } }), falsoCon({ [TAREA]: { salida: 'basura' } })]) {
    const plan = await analizar(t, { cerebro });
    assert.equal(plan.cerebro.consultado, true, `🔴 CIEGO (${cerebro.adaptador}): no se consultó`);
    assert.equal(plan.cerebro.origen, 'codigo', cerebro.adaptador);
    assert.equal(plan.cerebro.tareaVersion, null, cerebro.adaptador);
  }
  const dePersona = planConMapeo(t, { filaCabecera: 1, columnas: ['nombre', 'notas'] }, []);
  assert.equal(dePersona.cerebro.origen, 'codigo');
  assert.equal(dePersona.cerebro.tareaVersion, null);
});
