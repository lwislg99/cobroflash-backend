// tests/scrum1939-tiempo-del-parte.test.mjs — SCRUM-1939 · el tiempo del parte, SIN base.
//
// Cuatro mitades, cada una con su control:
//   ① el DOMINIO (`parteTramos.ts`): leer lo que manda la pantalla, el reloj de pared de la zona del
//      merchant (con cambio de hora) y la vista que viaja al móvil;
//   ② las RUTAS con la base doblada: TODA consulta de tramos lleva merchant Y parte (regla 2, medido
//      sobre las llamadas que de verdad se hacen, no con `grep`), la puerta de `findParte` y el candado
//      del borrador, y el GET del parte que se abre aunque los tramos no se puedan leer;
//   ③ la VISTA: los 15 rótulos firmados, literales, en su sitio; nada de «fichar»; entrada/salida
//      intactas; el tramo olvidado en ámbar con la hora real; el firmado sin botón;
//   ④ el CABLE: cada gesto a su ruta y con su cuerpo, y con el tiempo corriendo no se firma.
//
// La mitad que necesita un Postgres de verdad (el índice «uno abierto» y los CHECK) vive en
// `scrum1939b-tramos-postgres.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // M1 · «Quitar» deja de filtrar por merchant y parte: un tramoId ajeno se borraría.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: 'prisma.parteTramo.deleteMany({ where: { id: tramoId, merchantId: req.merchantId, parteId: parte.id } })',
    a: 'prisma.parteTramo.deleteMany({ where: { id: tramoId } })',
    cae: 'TENENCIA: toda consulta de tramos lleva merchant Y parte',
  },
  {
    // M2 · el índice parcial deja de ser ÚNICO en el DDL: dos «Empezar» a la vez abrirían DOS tramos.
    // Vive aquí y no en `scrum1939b-…-postgres` porque el meta-guard corre sin banco (allí sería CIEGA).
    fichero: 'docs/sql/scrum-1939-parte-tramos.sql',
    de: 'CREATE UNIQUE INDEX parte_tramos_uno_abierto',
    a: 'CREATE INDEX parte_tramos_uno_abierto',
    cae: 'el DDL: «uno abierto» es un índice ÚNICO y PARCIAL',
  },
];

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(import.meta.url);
const JS = path.join(RAIZ, 'public', 'dashboard', 'js', 'parteDetailView.js');
const CSS = path.join(RAIZ, 'public', 'dashboard', 'css', 'styles.css');
const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';

// ══ ① EL DOMINIO ════════════════════════════════════════════════════════════════════════════
const D = requiere('../dist/modules/jobs/domain/parteTramos.js');

// Lo que el banco prueba en `scrum1939b` (dos «Empezar» a la vez → 409) descansa en ESTE texto del DDL.
test('SCRUM-1939 ① el DDL: «uno abierto» es un índice ÚNICO y PARCIAL sobre merchant y parte', () => {
  const sql = fs.readFileSync(path.join(RAIZ, 'docs', 'sql', 'scrum-1939-parte-tramos.sql'), 'utf8');
  const m = sql.match(/CREATE\s+(UNIQUE\s+)?INDEX\s+parte_tramos_uno_abierto\s+ON\s+parte_tramos\s*\(([^)]*)\)\s*WHERE\s+([^;]+);/);
  assert.ok(m, 'el DDL no declara `parte_tramos_uno_abierto`: no hay red contra dos tramos corriendo');
  assert.ok(m[1], '`parte_tramos_uno_abierto` no es UNIQUE: dos «Empezar» a la vez abrirían DOS tramos');
  assert.equal(m[2].replace(/\s+/g, ''), 'merchant_id,parte_id');
  assert.equal(m[3].replace(/\s+/g, ' ').trim(), 'fin IS NULL AND inicio IS NOT NULL');
});

test('SCRUM-1939 ① leer lo que manda la pantalla: lo que no es, no se adivina', () => {
  assert.equal(D.leerHora('09:30'), 570);
  for (const malo of ['9:30', '24:00', '08:60', '8h', '', null, 930]) assert.equal(D.leerHora(malo), null, `«${malo}» no es HH:MM`);
  assert.equal(D.leerMinutos(30), 30);
  assert.equal(D.leerMinutos('90'), 90);
  for (const malo of [0, -5, 1.5, 1441, 'treinta', '', null]) assert.equal(D.leerMinutos(malo), null, `«${malo}» no son minutos de un rato`);
  assert.deepEqual(D.leerPared('2026-12-03T18:30'), { dia: '2026-12-03', minutos: 1110 });
  assert.equal(D.leerPared('2026-02-31T10:00'), null, '🔴 un día que no existe no se normaliza a otro (SCRUM-749)');
  assert.equal(D.leerPared('2026-12-03 18:30'), null);
});

test('SCRUM-1939 ① el reloj de pared de la zona del merchant, también el día del cambio de hora', () => {
  const iso = (dia, min, zona) => D.instanteEnPared(dia, min, zona).toISOString();
  assert.equal(iso('2026-12-04', 9 * 60, 'Europe/Madrid'), '2026-12-04T08:00:00.000Z', 'invierno: UTC+1');
  assert.equal(iso('2026-07-15', 9 * 60, 'Europe/Madrid'), '2026-07-15T07:00:00.000Z', 'verano: UTC+2');
  assert.equal(iso('2026-07-15', 9 * 60, 'Atlantic/Canary'), '2026-07-15T08:00:00.000Z', 'Canarias, una hora menos');
  // 29-mar-2026: a las 02:00 se pasa a las 03:00. Las 10:00 de ese día son UTC+2.
  assert.equal(iso('2026-03-29', 10 * 60, 'Europe/Madrid'), '2026-03-29T08:00:00.000Z', '🔴 el día del cambio de hora se desplaza');
  assert.equal(iso('2026-12-04', 9 * 60, 'UTC'), '2026-12-04T09:00:00.000Z');
  // Y al revés: lo que marca la pared.
  const verano = D.vistaDeTramos([{ id: 1, inicio: new Date('2026-07-15T07:00:00Z'), fin: null, minutos: null, origen: 'fichaje', createdAt: new Date('2026-07-15T07:00:00Z') }], 'Europe/Madrid', new Date('2026-07-15T08:00:00Z'));
  assert.equal(verano.tramos[0].inicioHora, '09:00');
  assert.throws(() => D.instanteEnPared('2026-02-31', 600, 'Europe/Madrid'), /dia_inexistente/);
});

test('SCRUM-1939 ① la vista: en orden, con su día en la zona, el total SIN lo que corre', () => {
  const ahora = new Date('2026-12-04T16:00:00Z');
  const filas = [
    { id: 3, inicio: new Date('2026-12-04T14:00:00Z'), fin: null, minutos: null, origen: 'fichaje', createdAt: new Date('2026-12-04T14:00:00Z') },
    { id: 1, inicio: new Date('2026-12-04T08:02:00Z'), fin: new Date('2026-12-04T09:45:00Z'), minutos: null, origen: 'fichaje', createdAt: new Date('2026-12-04T08:02:00Z') },
    { id: 2, inicio: null, fin: null, minutos: 30, origen: 'manual', createdAt: new Date('2026-12-04T12:00:00Z') },
  ];
  const v = D.vistaDeTramos(filas, 'Europe/Madrid', ahora);
  assert.equal(v.hoy, '2026-12-04');
  assert.deepEqual(v.tramos.map((t) => t.id), [1, 2, 3], 'por inicio (o por cuándo se apuntó, el rato)');
  assert.equal(v.tramos[0].inicioHora, '09:02');
  assert.equal(v.tramos[0].finHora, '10:45');
  assert.equal(v.tramos[0].duracionMin, 103);
  assert.equal(v.tramos[1].duracionMin, 30);
  assert.equal(v.tramos[2].corriendo, true);
  assert.equal(v.tramos[2].duracionMin, null, 'lo que corre lo suma la pantalla en vivo');
  assert.equal(v.tramos[2].inicioPared, '2026-12-04T15:00');
  assert.equal(v.totalCerradosMin, 133);
  // Las 23:30 hora de Madrid del 3-dic son el 3-dic, aunque en UTC sean las 22:30 del mismo día;
  // y las 00:30 del 5-dic en Madrid son el 4-dic en UTC: el día es el de la ZONA.
  const tarde = D.vistaDeTramos([{ id: 9, inicio: new Date('2026-12-04T23:30:00Z'), fin: null, minutos: null, origen: 'fichaje', createdAt: ahora }], 'Europe/Madrid', ahora);
  assert.equal(tarde.tramos[0].dia, '2026-12-05');
  assert.equal(D.abiertoDeOtroDia({ inicio: new Date('2026-12-03T16:00:00Z'), fin: null }, 'Europe/Madrid', ahora), true);
  assert.equal(D.abiertoDeOtroDia({ inicio: new Date('2026-12-04T07:00:00Z'), fin: null }, 'Europe/Madrid', ahora), false);
});

// ══ ② LAS RUTAS, CON LA BASE DOBLADA ══════════════════════════════════════════════════════════
const banco = { parte: null, job: null, tramos: [], llamadas: [], p2002: false, findManyRompe: false };
const reiniciar = (estado = 'borrador', jobId = null) => {
  banco.parte = {
    id: 1939, merchantId: MERCHANT, jobId, customerId: null, numero: 'PT-2026-1939', fecha: '2026-12-04T08:00:00.000Z',
    obra: null, referencia: null, entrada: null, salida: null, desplazamientos: null, kilometros: null, tecnicos: [], tipo: null,
    lineas: [], notas: null, estado, firmadoAt: null, firmadoTecnicoAt: null, contenidoHash: null, contenidoVersion: null, invoiceId: null,
  };
  banco.job = null; banco.tramos = []; banco.llamadas = []; banco.p2002 = false; banco.findManyRompe = false;
};
const apunta = (metodo) => (args) => { banco.llamadas.push({ metodo, args }); return undefined; };
inyectarBase({
  'parteTrabajo.findFirst': ({ where }) => (where.id === banco.parte.id && where.merchantId === banco.parte.merchantId ? { ...banco.parte } : null),
  // SCRUM-1762aw: las rutas del tiempo y las fotos cogen el parte antes de escribir.
  'parteTrabajo.updateMany': ({ where }) => ({ count: ['id', 'merchantId', 'estado'].every((k) => where[k] === banco.parte[k]) ? 1 : 0 }),
  'parteTrabajo.findMany': [],
  'job.findFirst': () => banco.job,
  'merchant.findUnique': () => ({ timezone: 'Europe/Madrid' }),
  'parteTramo.findMany': (args) => { apunta('findMany')(args); if (banco.findManyRompe) throw new Error('relation "parte_tramos" does not exist'); return banco.tramos; },
  'parteTramo.findFirst': (args) => { apunta('findFirst')(args); return banco.tramos.find((t) => t.id === args.where.id || (args.where.fin === null && t.fin === null && t.inicio)) ?? null; },
  'parteTramo.create': (args) => {
    apunta('create')(args);
    if (banco.p2002) throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
    return { id: 1, ...args.data };
  },
  'parteTramo.updateMany': (args) => { apunta('updateMany')(args); return { count: 1 }; },
  'parteTramo.deleteMany': (args) => { apunta('deleteMany')(args); return { count: 1 }; },
}, [RUTAS]);
const router = moduloDeDist(RUTAS).default;

function manejador(metodo, ruta) {
  const capa = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `🔴 CIEGO: no encuentro ${metodo.toUpperCase()} ${ruta}`);
  return capa.route.stack.at(-1).handle;
}
async function pedir(metodo, ruta, { params = {}, body = {}, rol = 'admin', teamMemberId = null } = {}) {
  const r = { status: 200, data: undefined };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = JSON.parse(JSON.stringify(j)); return res; }, setHeader() {} };
  const callar = console.error; console.error = () => {};
  try {
    await manejador(metodo, ruta)(reqDeSesion({ rol, merchantId: MERCHANT, teamMemberId, params: { id: '1939', ...params }, body, headers: {} }), res);
  } finally { console.error = callar; }
  return r;
}

const GESTOS = [
  ['post', '/:id/tramos/iniciar', {}],
  ['post', '/:id/tramos/parar', {}],
  ['post', '/:id/tramos', { body: { minutos: 30 } }],
  ['post', '/:id/tramos', { body: { de: '09:00', a: '11:30' } }],
  ['patch', '/:id/tramos/:tramoId', { params: { tramoId: '5' }, body: { de: '09:00', a: '10:00' } }],
  ['delete', '/:id/tramos/:tramoId', { params: { tramoId: '5' } }],
];

test('SCRUM-1939 ② 🔴 TENENCIA: toda consulta de tramos lleva merchant Y parte (sobre las llamadas reales)', async () => {
  let vistas = 0;
  for (const [metodo, ruta, op] of GESTOS) {
    reiniciar();
    // SCRUM-1990: el tramo se siembra DENTRO del día de Madrid. Con `ahora − 1 h` a secas, entre las
    // 00:00 y las 01:00 de Madrid el inicio caía AYER y «Parar» pedía —con razón— la hora de fin
    // (`tramo_pide_hora_de_fin`): rojo en cualquier PR de esa franja. La ruta no se toca (regla 38).
    const ahora = Date.now();
    const hoyAMedianoche = D.instanteEnPared(D.vistaDeTramos([], 'Europe/Madrid', new Date(ahora)).hoy, 0, 'Europe/Madrid').getTime();
    const inicio = Math.max(ahora - 3_600_000, hoyAMedianoche);
    banco.tramos = [{ id: 5, merchantId: MERCHANT, parteId: 1939, inicio: new Date(inicio), fin: new Date((inicio + ahora) / 2), minutos: null, origen: 'fichaje', createdAt: new Date() }];
    if (ruta.endsWith('/parar')) banco.tramos[0].fin = null;
    const r = await pedir(metodo, ruta, op);
    assert.ok(r.status < 400, `🔴 ${metodo} ${ruta} contestó ${r.status} ${JSON.stringify(r.data)}`);
    assert.ok(banco.llamadas.length > 0, `CIEGO: ${metodo} ${ruta} no tocó la tabla`);
    for (const { metodo: m, args } of banco.llamadas) {
      const sitio = m === 'create' ? args.data : args.where;
      assert.equal(sitio.merchantId, MERCHANT, `🔴 ${ruta} · parteTramo.${m} sin merchantId`);
      assert.equal(sitio.parteId, 1939, `🔴 ${ruta} · parteTramo.${m} sin parteId`);
      vistas += 1;
    }
  }
  assert.ok(vistas >= GESTOS.length * 2, `SUELO: solo vi ${vistas} consultas`);
});

test('SCRUM-1939 ② la puerta: otro merchant → 404; técnico sin la obra → 404; firmado → 409, y ni se mira la tabla', async () => {
  for (const [metodo, ruta, op] of GESTOS) {
    reiniciar();
    banco.parte.merchantId = MERCHANT + 1;
    assert.equal((await pedir(metodo, ruta, op)).status, 404, `🔴 ${ruta} abrió el parte de otro merchant`);
    reiniciar('borrador', 77);
    assert.equal((await pedir(metodo, ruta, { ...op, rol: 'tecnico', teamMemberId: 5 })).status, 404, `🔴 ${ruta} con la obra de otro`);
    reiniciar('firmado');
    const r = await pedir(metodo, ruta, op);
    assert.equal(r.status, 409, `🔴 ${ruta} en un parte firmado`);
    assert.equal(r.data.error, 'parte_locked');
    assert.equal(banco.llamadas.length, 0, `🔴 ${ruta} tocó tramos de un parte que no podía`);
  }
});

test('SCRUM-1939 ② dos «Empezar»: el P2002 del índice es 409 `tramo_ya_corriendo` con la vista', async () => {
  reiniciar();
  banco.p2002 = true;
  const r = await pedir('post', '/:id/tramos/iniciar');
  assert.equal(r.status, 409);
  assert.equal(r.data.error, 'tramo_ya_corriendo');
  assert.ok(Array.isArray(r.data.tiempo.tramos), 'trae la vista para repintar');
  // El fichaje lo marca el SERVIDOR: lo que mande el móvil no entra.
  reiniciar();
  const antes = Date.now();
  await pedir('post', '/:id/tramos/iniciar', { body: { inicio: '2020-01-01T00:00:00Z' } });
  const creado = banco.llamadas.find((l) => l.metodo === 'create').args.data;
  assert.ok(new Date(creado.inicio).getTime() >= antes, '🔴 el inicio salió del cuerpo, no del reloj del servidor');
  assert.equal(creado.origen, 'fichaje');
});

test('SCRUM-1939 ② GET del parte: los tramos viajan dentro; si no se pueden leer, el parte se abre con `tiempo: null`', async () => {
  reiniciar();
  const ok = await pedir('get', '/:id');
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.data.tiempo.tramos, []);
  assert.equal(typeof ok.data.tiempo.hoy, 'string');
  reiniciar();
  banco.findManyRompe = true;
  const roto = await pedir('get', '/:id');
  assert.equal(roto.status, 200, '🔴 un fallo de los tramos dejó al técnico sin su parte');
  assert.equal(roto.data.tiempo, null, '🔴 «no pude mirar» se sirvió como una lista vacía');
});

test('SCRUM-1939 ② las cinco rutas están declaradas para el técnico, con motivo', () => {
  const { TECNICO_ALLOWED } = requiere('../dist/core/http/adminRouteDeclarations.js');
  for (const [m, p] of [['POST', '/admin/partes/:id/tramos/iniciar'], ['POST', '/admin/partes/:id/tramos/parar'], ['POST', '/admin/partes/:id/tramos'], ['PATCH', '/admin/partes/:id/tramos/:tramoId'], ['DELETE', '/admin/partes/:id/tramos/:tramoId']]) {
    const d = TECNICO_ALLOWED.find((x) => x.method === m && x.path === p);
    assert.ok(d && /sin importes/.test(d.why), `🔴 ${m} ${p} sin declarar (o sin decir que no sirve importes)`);
  }
});

// ══ ③ LA VISTA ════════════════════════════════════════════════════════════════════════════════
const FIRMADOS = {
  tramoEmpezar: 'Empezar a trabajar',
  tramoSeguir: 'Seguir trabajando',
  tramoParar: 'Parar',
  tramoDesde: 'Trabajando desde las {hora}',
  tramoCorriendo: 'corriendo',
  tramosHoy: 'Hoy',
  tramosTotal: 'Total',
  tramoAMano: 'a mano',
  anadirAMano: 'Añadir tiempo a mano',
  aManoRango: 'De una hora a otra',
  aManoRato: 'Un rato',
  aManoAnadir: 'Añadir',
  tramoQuitar: 'Quitar',
  pararAntesDeFirmar: 'Para el tiempo antes de firmar',
  tramoFinAntesQueInicio: 'El fin es antes que el inicio',
};

function cargarVista(extra = {}) {
  const ctx = {
    console, window: null,
    document: { createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, innerHTML: '', firstChild: null }) },
    Date, Array, Object, String, Number, JSON, Math, Intl, Promise, ...extra,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(JS, 'utf8'), ctx, { filename: 'parteDetailView.js' });
  return ctx;
}
const VISTA = cargarVista();

const BASE = Object.freeze({
  id: 7, numero: 'PT-2026-001', clienteNombre: 'Comunidad Los Olivos', fecha: '2026-12-04T08:00:00.000Z',
  obra: 'C/ Mayor 3', referencia: null, entrada: '09:15', salida: '12:45', desplazamientos: 1, kilometros: 12.5,
  tecnicos: ['Israel'], tipo: 'mantenimiento', lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }],
  notas: '', estado: 'borrador', puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
});
const FIRMADO = { estado: 'firmado', puedeEditarContenido: { ok: false, motivo: 'firmado' } };
const HOY = '2026-12-04';
const cerrado = { id: 1, origen: 'fichaje', inicio: '2026-12-04T08:02:00.000Z', fin: '2026-12-04T09:45:00.000Z', minutos: null, dia: HOY, inicioHora: '09:02', finHora: '10:45', inicioPared: '2026-12-04T09:02', corriendo: false, duracionMin: 103 };
const rato = { id: 2, origen: 'manual', inicio: null, fin: null, minutos: 30, dia: HOY, inicioHora: null, finHora: null, inicioPared: null, corriendo: false, duracionMin: 30 };
const corre = { id: 3, origen: 'fichaje', inicio: new Date(Date.now() - 42 * 60_000).toISOString(), fin: null, minutos: null, dia: HOY, inicioHora: '15:00', finHora: null, inicioPared: '2026-12-04T15:00', corriendo: true, duracionMin: null };
const olvidado = { ...corre, dia: '2026-12-03', inicioHora: '17:02', inicioPared: '2026-12-03T17:02' };
const tiempo = (tramos) => ({ hoy: HOY, tramos, totalCerradosMin: tramos.reduce((s, t) => s + (t.duracionMin || 0), 0) });

function pintar(parte) {
  const c = { innerHTML: '' };
  assert.equal(VISTA.renderParte(c, parte), true, '🔴 la vista se negó a pintar');
  assert.ok(c.innerHTML.length > 1500, `🔴 CIEGO: pintó ${c.innerHTML.length} caracteres`);
  return c.innerHTML;
}
const seccionDelTiempo = (html) => {
  const i = html.indexOf('data-parte-tiempo="1"');
  if (i < 0) return '';
  // Acaba donde empieza lo de siempre: la guía (si sale) o el par entrada/salida (sale SIEMPRE).
  const fin = ['data-parte-guia-horas', 'class="parte-horas-par"'].map((m) => html.indexOf(m, i)).filter((x) => x > 0);
  assert.ok(fin.length, 'CIEGO: no encuentro dónde acaba la sección del tiempo');
  return html.slice(i, Math.min(...fin));
};
/** El texto que se lee, sin etiquetas: no depende de cómo se escriban (SCRUM-553). */
const textoDe = (h) => h.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const sinCasillaDe = (html, n) => !new RegExp(`data-parte-campo="${n}"`).test(html);

test('SCRUM-1939 ③ los 15 rótulos son EXACTAMENTE los firmados (SCRUM-1656 c.23182), con la corrección del firmante', () => {
  for (const [k, v] of Object.entries(FIRMADOS)) assert.equal(VISTA.PARTE_TEXTOS[k], v, `🔴 ${k} no es el literal firmado`);
  assert.notEqual(VISTA.PARTE_TEXTOS.tramoFinAntesQueInicio, 'El fin es antes que el empiece', '🔴 vuelve el texto que el firmante corrigió');
});

test('SCRUM-1939 ③ sin `tiempo` (no se pudo mirar) NO se pinta nada del tiempo: ni el botón', () => {
  const html = pintar({ ...BASE });
  assert.ok(!html.includes('data-parte-tiempo'), '🔴 se pintó la sección sin saber si hay tramos');
  assert.ok(!html.includes(FIRMADOS.tramoEmpezar), '🔴 «Empezar» sin saber si ya hay uno corriendo');
  assert.ok(html.includes('Tiempo en la obra'), 'entrada/salida siguen con su duración, como hasta hoy');
});

test('SCRUM-1939 ③ A) sin empezar: «Empezar a trabajar», «Añadir tiempo a mano», y entrada/salida INTACTAS', () => {
  const html = pintar({ ...BASE, tiempo: tiempo([]) });
  const s = seccionDelTiempo(html);
  assert.ok(s.includes(`data-tramo-empezar="1">${FIRMADOS.tramoEmpezar}<`), '🔴 falta el botón grande');
  assert.ok(s.includes(FIRMADOS.anadirAMano));
  for (const k of ['aManoRango', 'aManoRato', 'aManoAnadir']) assert.ok(s.includes(FIRMADOS[k]), `🔴 falta «${FIRMADOS[k]}»`);
  for (const n of [30, 60, 120]) assert.ok(s.includes(`data-a-mano-mas="${n}"`), `🔴 falta el atajo de ${n} min`);
  assert.ok(!s.includes('data-parte-tramos'), 'sin tramos no hay lista');
  assert.ok(!sinCasillaDe(html, 'entrada') && !sinCasillaDe(html, 'salida'), '🔴 entrada/salida desaparecieron');
  assert.ok(html.includes('Tiempo en la obra'), 'sin tramos, «Tiempo en la obra» sigue siendo la cifra');
  assert.ok(html.indexOf('data-parte-tiempo') < html.indexOf('data-parte-campo="entrada"'), 'el botón va ARRIBA del par entrada/salida');
});

test('SCRUM-1939 ③ B) corriendo: «Parar» con su cronómetro, desde cuándo, «corriendo», Total, y UNA sola cifra de tiempo', () => {
  const html = pintar({ ...BASE, tiempo: tiempo([cerrado, corre]) });
  const s = seccionDelTiempo(html);
  const iParar = s.indexOf('data-tramo-parar=');
  const boton = s.slice(s.indexOf('>', iParar) + 1, s.indexOf('</button>', iParar));
  assert.ok(iParar > 0 && boton.includes('data-tramo-crono='), `🔴 el botón Parar sin su cronómetro: ${s.slice(0, 400)}`);
  assert.ok(!boton.includes('</button'), 'CIEGO: el recorte del botón se pasó de largo');
  assert.match(textoDe(boton), /^Parar 0:4[12]$/, '🔴 el botón dice «Parar» y lo que lleva corriendo (calculado de inicio)');
  assert.ok(s.includes('Trabajando desde las 15:00'));
  assert.ok(!s.includes('data-tramo-empezar'), '🔴 Empezar y Parar a la vez');
  assert.ok(s.includes(`>${FIRMADOS.tramosHoy}</h5>`));
  assert.ok(s.includes(`>${FIRMADOS.tramoCorriendo}<`));
  assert.ok(s.includes('09:02 – 10:45') && s.includes('1 h 43 min'));
  assert.ok(s.includes('data-tramos-total="1"'), 'el Total lleva su gancho para el reloj');
  assert.match(textoDe(s), /Total 2 h 2[45] min/, '🔴 el Total no suma lo que corre');
  assert.ok(!html.includes('Tiempo en la obra'), '🔴 dos cifras de tiempo compitiendo (diseño §2.4)');
  assert.ok(!sinCasillaDe(html, 'entrada'), '🔴 entrada desapareció con tramos');
  assert.ok(!s.includes('data-tramo-fin'), 'hoy no pide hora real');
});

test('SCRUM-1939 ③ C) parado con tramos de hoy: «Seguir trabajando»; el manual, «a mano» y su lápiz', () => {
  const s = seccionDelTiempo(pintar({ ...BASE, tiempo: tiempo([cerrado, rato]) }));
  assert.ok(s.includes(`data-tramo-empezar="1">${FIRMADOS.tramoSeguir}<`));
  assert.ok(s.includes('+ 30 min') && s.includes(`>${FIRMADOS.tramoAMano}<`));
  assert.ok(s.includes('data-tramo-editar="1"') && s.includes('data-tramo-editar="2"'));
  assert.ok(s.includes(`data-tramo-quitar="2">${FIRMADOS.tramoQuitar}<`));
  assert.ok(s.includes('data-tramo-ed-de="1" value="09:02"') && s.includes('data-tramo-ed-a="1" value="10:45"'), 'el lápiz abre las horas precargadas');
  assert.ok(s.includes('data-tramo-ed-h="2" value="0"') && s.includes('data-tramo-ed-min="2" value="30"'), 'y el rato, sus minutos');
});

test('SCRUM-1939 ③ el tramo OLVIDADO (de ayer): en ámbar, el día dicho, y «Parar» pide la hora real (opción (a))', () => {
  const s = seccionDelTiempo(pintar({ ...BASE, tiempo: tiempo([olvidado]) }));
  assert.ok(s.includes('data-tramo-otro-dia="1"'));
  assert.ok(/parte-tiempo-desde parte-tiempo-olvidado[^>]*>Trabajando desde las 17:02 · Ayer</.test(s), `🔴 «desde ayer» en ámbar: ${s.slice(0, 600)}`);
  assert.ok(/<input type="datetime-local"[^>]*data-tramo-fin="1"[^>]*min="2026-12-03T17:02"/.test(s), '🔴 no pide la hora real de fin');
  const css = fs.readFileSync(CSS, 'utf8');
  assert.match(css, /\n\.parte-tiempo-olvidado,[^{]*\{[^}]*#b45309/, '🔴 el ámbar de Aviso (DESIGN.md) no está en el olvidado');
});

test('SCRUM-1939 ③ firmado: los tramos como dato (sin botón, sin lápiz, sin manual); sin tramos, nada', () => {
  const s = seccionDelTiempo(pintar({ ...BASE, ...FIRMADO, tiempo: tiempo([cerrado, rato]) }));
  assert.ok(s.includes('09:02 – 10:45') && / Total \d/.test(textoDe(s)));
  for (const no of ['data-tramo-empezar', 'data-tramo-parar', 'data-tramo-editar', 'data-tramo-a-mano']) assert.ok(!s.includes(no), `🔴 ${no} en un parte firmado`);
  assert.ok(!pintar({ ...BASE, ...FIRMADO, tiempo: tiempo([]) }).includes('data-parte-tiempo'), 'firmado y sin tramos: ni un hueco');
});

test('SCRUM-1939 ③ 🔴 ENCUADRE: ni «fichar» ni «jornada» en nada de lo que se pinta, ni un `style=` nuevo', () => {
  const casos = [tiempo([]), tiempo([cerrado, corre]), tiempo([cerrado, rato]), tiempo([olvidado])];
  let visto = 0;
  for (const t of casos) {
    for (const p of [{ ...BASE, tiempo: t }, { ...BASE, ...FIRMADO, tiempo: t }]) {
      const s = seccionDelTiempo(pintar(p));
      visto += s.length;
      assert.ok(!/fich|jornada|legal|obligatori/i.test(s), `🔴 encuadre roto: ${s.match(/fich\w*|jornada|legal|obligatori\w*/i)}`);
      assert.ok(!/\sstyle=/.test(s), '🔴 `style=` en línea (A7)');
    }
  }
  assert.ok(visto > 3000, `SUELO: solo miré ${visto} caracteres`);
  for (const v of Object.values(FIRMADOS)) assert.ok(!/fich/i.test(v));
});

// ══ ④ EL CABLE ════════════════════════════════════════════════════════════════════════════════
/** Un elemento de mentira: lo justo que usa `atarElTiempo`. Lo que no tiene, revienta. */
function el(attrs = {}, props = {}) {
  return {
    attrs: { ...attrs }, listeners: {}, value: '', hidden: true, checked: false, focado: false, min: '', ...props,
    getAttribute(n) { return n in this.attrs ? this.attrs[n] : null; },
    setAttribute(n, v) { this.attrs[n] = String(v); },
    removeAttribute(n) { delete this.attrs[n]; },
    addEventListener(t, f) { (this.listeners[t] ||= []).push(f); },
    focus() { this.focado = true; },
    disparar(t) { for (const f of this.listeners[t] || []) f(); },
  };
}
function montarCable(t, piezas) {
  const llamadas = [];
  const uno = {}; const todos = {};
  for (const [sel, e] of Object.entries(piezas)) (Array.isArray(e) ? todos : uno)[sel] = e;
  const aviso = el(); aviso.textContent = '';
  const seccion = el();
  seccion.querySelector = (sel) => uno[sel] ?? null;
  seccion.querySelectorAll = (sel) => todos[sel] ?? [];
  // Repintar SUSTITUYE la sección: la vieja (y sus escuchas) deja de estar en el contenedor, como en
  // un DOM de verdad. Sin esto, el re-cable ataría dos veces los mismos elementos de mentira.
  let viva = true;
  seccion.replaceWith = () => { viva = false; }; seccion.remove = () => { viva = false; };
  const contenedor = { querySelector: (sel) => (sel === '[data-parte-tiempo]' ? (viva ? seccion : null) : sel === '[data-tramo-aviso]' ? aviso : uno[sel] ?? null) };
  const vista = cargarVista({ document: { createElement: () => ({ innerHTML: '', firstChild: null }) } });
  const parte = { ...BASE, tiempo: t };
  const pedirFalso = async (ruta, op) => { llamadas.push({ ruta, metodo: op.method, cuerpo: op.body ? JSON.parse(op.body) : undefined }); return { tiempo: t }; };
  vista.parteAtarElTiempo(contenedor, parte, 7, pedirFalso);
  return { llamadas, aviso, parte, vista };
}
const tras = () => new Promise((r) => setImmediate(r));

test('SCRUM-1939 ④ «Empezar» → POST …/tramos/iniciar, sin cuerpo (el reloj es del servidor)', async () => {
  const boton = el();
  const { llamadas } = montarCable(tiempo([]), { '[data-tramo-empezar]': boton });
  boton.disparar('click'); boton.disparar('click'); // dos toques seguidos son UN gesto
  await tras();
  assert.deepEqual(llamadas, [{ ruta: '/admin/partes/7/tramos/iniciar', metodo: 'POST', cuerpo: undefined }]);
});

test('SCRUM-1939 ④ «Un rato» con los atajos: +30 min y +1 h → POST { minutos: 90 }', async () => {
  const h = el(); const m = el(); const anadir = el();
  const c30 = el({ 'data-a-mano-mas': '30' }); const c60 = el({ 'data-a-mano-mas': '60' });
  const { llamadas } = montarCable(tiempo([]), {
    '[data-a-mano-h]': h, '[data-a-mano-min]': m, '[data-a-mano-anadir]': anadir,
    '[data-a-mano-modo="rango"]': el({}, { checked: false }), '[data-a-mano-modo="rato"]': el(),
    '[data-a-mano-mas]': [c30, c60],
  });
  c30.disparar('click'); c60.disparar('click');
  assert.equal(h.value, '1'); assert.equal(m.value, '30');
  anadir.disparar('click');
  await tras();
  assert.deepEqual(llamadas, [{ ruta: '/admin/partes/7/tramos', metodo: 'POST', cuerpo: { minutos: 90 } }]);
});

test('SCRUM-1939 ④ «De una hora a otra» al revés: no se manda, y se dice el texto firmado', async () => {
  const de = el({}, { value: '11:30' }); const a = el({}, { value: '09:00' }); const anadir = el();
  const { llamadas, aviso } = montarCable(tiempo([]), {
    '[data-a-mano-de]': de, '[data-a-mano-a]': a, '[data-a-mano-anadir]': anadir,
    '[data-a-mano-modo="rango"]': el({}, { checked: true }),
  });
  anadir.disparar('click');
  await tras();
  assert.equal(llamadas.length, 0, '🔴 se mandó un rango al revés');
  assert.equal(aviso.textContent, FIRMADOS.tramoFinAntesQueInicio);
  a.value = '12:00';
  anadir.disparar('click');
  await tras();
  assert.deepEqual(llamadas, [{ ruta: '/admin/partes/7/tramos', metodo: 'POST', cuerpo: { de: '11:30', a: '12:00' } }]);
});

test('SCRUM-1939 ④ tramo olvidado: «Parar» sin la hora real no manda nada; con ella, POST { fin }', async () => {
  const parar = el(); const fin = el({}, { min: '2026-12-03T17:02' });
  const { llamadas } = montarCable(tiempo([olvidado]), { '[data-tramo-parar]': parar, '[data-tramo-fin]': fin });
  parar.disparar('click');
  await tras();
  assert.equal(llamadas.length, 0, '🔴 se paró un tramo de ayer sin la hora real');
  assert.equal(fin.focado, true, 'se lleva al técnico a la casilla');
  fin.value = '2026-12-03T18:30';
  parar.disparar('click');
  await tras();
  assert.deepEqual(llamadas, [{ ruta: '/admin/partes/7/tramos/parar', metodo: 'POST', cuerpo: { fin: '2026-12-03T18:30' } }]);
});

test('SCRUM-1939 ④ el lápiz: corregir horas → PATCH; «Quitar» → DELETE, a SU tramo', async () => {
  const lapiz = el({ 'data-tramo-editar': '1' });
  const editor = el();
  const de = el({}, { value: '09:02' }); const a = el({}, { value: '10:45' }); const quitar = el();
  editor.querySelector = (sel) => ({ '[data-tramo-ed-de]': de, '[data-tramo-ed-a]': a, '[data-tramo-quitar]': quitar })[sel] ?? null;
  const { llamadas } = montarCable(tiempo([cerrado]), { '[data-tramo-editar]': [lapiz], '[data-tramo-editor="1"]': editor });
  lapiz.disparar('click');
  assert.equal(editor.hidden, false); assert.equal(lapiz.attrs['aria-expanded'], 'true');
  a.value = '11:00'; a.disparar('change');
  await tras();
  quitar.disparar('click');
  await tras();
  assert.deepEqual(llamadas, [
    { ruta: '/admin/partes/7/tramos/1', metodo: 'PATCH', cuerpo: { de: '09:02', a: '11:00' } },
    { ruta: '/admin/partes/7/tramos/1', metodo: 'DELETE', cuerpo: undefined },
  ]);
});

test('SCRUM-1939 ④ 🔴 con el tiempo corriendo NO se firma (diseño §2.5); parado, sí', () => {
  assert.equal(VISTA.parteElTiempoImpideFirmar({ ...BASE, tiempo: tiempo([cerrado, corre]) }), true);
  assert.equal(VISTA.parteElTiempoImpideFirmar({ ...BASE, tiempo: tiempo([cerrado, rato]) }), false);
  assert.equal(VISTA.parteElTiempoImpideFirmar({ ...BASE }), false, 'sin vista, la firma va como hasta hoy');
  // Y el clic de firmar lo pregunta ANTES de abrir nada (leído del fuente, por su posición).
  const src = fs.readFileSync(JS, 'utf8');
  const i = src.indexOf("[['[data-parte-firmar]', 'cliente'], ['[data-parte-firmar-tecnico]', 'tecnico']]");
  assert.ok(i > 0, 'CIEGO: no encuentro el cable de las dos firmas');
  const tramo = src.slice(i, src.indexOf('firmasGuardadasAqui().then', i));
  const guarda = tramo.indexOf('elTiempoImpideFirmar(parte)) { avisar(TEXTOS.pararAntesDeFirmar); return; }');
  assert.ok(guarda > 0 && guarda < tramo.indexOf('firmarParte(parte'), '🔴 el clic de firmar no se para con el tiempo corriendo');
});
