// tests/scrum2046-historial-del-trabajo.test.mjs — SCRUM-2046 a+b, tramo SERVIDOR (S1)
//
// Petición del PILOTO-1: «una pestaña de histórico con los movimientos y qué cuenta lo ha hecho».
// Hasta hoy ni asignar, ni el estado, ni la cita dejaban rastro, y al guardar los asignados se borra
// la lista y se crea entera: el pasado no se podía recuperar.
//
// Lo que este test fija:
//   ① EL PATCH APUNTA lo que cambia, con antes → después y quién (null = propietario);
//   ② 🔴 UN PATCH QUE NO CAMBIA NADA NO APUNTA NADA (control negativo), ni el que se rechaza;
//   ③ la fecha que pone el SISTEMA al empezar sin cita no se apunta como una cita que movió alguien;
//   ④ ABRIR EL PRIMER PARTE apunta `trabajo_empezado`, y solo si de verdad empezó;
//   ⑤ LA RUTA: solo el jefe (técnico 403), 404 al trabajo ajeno, 400 al id imposible;
//   ⑥ LO QUE DEVUELVE: cambios + gastos + horas, del más nuevo al más viejo, con nombres;
//   ⑦ REGLA 2: nada de otro negocio se cuela, ni en las filas ni en los nombres;
//   ⑧ las CUATRO claves firmadas (SCRUM-1656 c.23479) están en la unión cerrada, y no son bloqueantes.
//
// ── EL BANCO ────────────────────────────────────────────────────────────────────────────────────
// Los routers reales de `dist/` con su pila entera (su `requireRole` incluido) y la base doblada por
// `_envio-doblado.mjs`. El doble entiende SOLO las formas de consulta que usa este código; una nueva
// LANZA, para que no se lea como «no hay nada» (A3). Y al final, lo mismo contra un Postgres de verdad
// (gateado): ahí se ve que `meta` viaja y vuelve, y que el «antes» se lee antes de borrar.
import './_staging-db.mjs'; // SCRUM-60: fuerza la BD de staging cuando QA_DB_TEST=1 (fail-closed anti-prod)
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(path.join(RAIZ, 'package.json'));
const TRABAJOS = '../dist/modules/jobs/app/routes/jobs.routes.js';
const PARTES = '../dist/modules/jobs/app/routes/partes.routes.js';

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/historialDelTrabajo.ts',
    de: 'if (!mismoConjunto(p.tecnicos.antes, p.tecnicos.despues)) {', a: 'if (p.tecnicos) {',
    cae: 'SCRUM-2046 · ② 🔴 un PATCH que no cambia nada no apunta nada' },
  { fichero: 'src/modules/jobs/domain/historialDelTrabajo.ts',
    de: 'if (p.estado && p.estado.antes !== p.estado.despues) {', a: 'if (p.estado) {',
    cae: 'SCRUM-2046 · ② 🔴 un PATCH que no cambia nada no apunta nada' },
  { fichero: 'src/modules/jobs/domain/historialDelTrabajo.ts',
    de: 'if (p.cita && instante(p.cita.antes) !== instante(p.cita.despues)) {', a: 'if (p.cita) {',
    cae: 'SCRUM-2046 · ② 🔴 un PATCH que no cambia nada no apunta nada' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: '        asignadosAntes = await leerAsignados(tx as unknown as ClienteDeAsignacion, id, job.assignedUserId);\n        await escribirAsignados(tx as unknown as ClienteDeAsignacion, id, asignadosPedidos as number[]);\n',
    a: '        await escribirAsignados(tx as unknown as ClienteDeAsignacion, id, asignadosPedidos as number[]);\n        asignadosAntes = await leerAsignados(tx as unknown as ClienteDeAsignacion, id, job.assignedUserId);\n',
    cae: 'SCRUM-2046 · ① asignar, reasignar y quitar: antes → después, con quién' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: "router.get('/:id/historial', requireRole('admin'), async", a: "router.get('/:id/historial', async",
    cae: 'SCRUM-2046 · ⑤ 🔴 solo el jefe: el técnico recibe 403, aunque el trabajo sea suyo' },
  { fichero: 'src/modules/jobs/domain/historialDelTrabajo.ts',
    de: "where: { merchantId, entityType: 'job', entityId: job.id },", a: "where: { entityType: 'job', entityId: job.id },",
    cae: 'SCRUM-2046 · ⑦ regla 2: ni filas ni nombres de otro negocio' },
  { fichero: 'src/modules/jobs/domain/historialDelTrabajo.ts',
    de: 'where: { merchantId, id: { in: ids } },', a: 'where: { id: { in: ids } },',
    cae: 'SCRUM-2046 · ⑦ regla 2: ni filas ni nombres de otro negocio' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: '    if (empezado && estadoAntes !== null) {', a: '    if (estadoAntes !== null) {',
    cae: 'SCRUM-2046 · ④ abrir el primer parte apunta trabajo_empezado; el segundo, nada' },
];

const OTRO = 9999;
const ISRAEL = 11;
const MIGUEL = 12;
const JESUS = 13;
const CITA = new Date('2027-01-15T08:00:00.000Z');

// ── EL DOBLE ────────────────────────────────────────────────────────────────────────────────────
function cumple(fila, where) {
  for (const [k, v] of Object.entries(where)) {
    if (k === 'OR') { if (!v.some((w) => cumple(fila, w))) return false; continue; }
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('in' in v) { if (!v.in.includes(fila[k])) return false; continue; }
      if ('not' in v) { if ((fila[k] ?? null) === v.not) return false; continue; }
      throw new Error(`el doble no entiende ${k}: ${JSON.stringify(v)}`);
    }
    if ((fila[k] ?? null) !== v) return false;
  }
  return true;
}
const proyectar = (f, select) => (select
  ? Object.fromEntries(Object.keys(select).map((k) => [k, structuredClone(f[k] ?? null)]))
  : structuredClone(f));

function banco({ jobs = [], partes = [], tramos = [], gastos = [], quotes = [], auditoria = [], asignados = [] } = {}) {
  const M = (x) => ({ merchantId: MERCHANT, ...x });
  const T = {
    job: jobs.map((j) => M({ status: 'agendado', scheduledAt: CITA, quoteId: null, operarioId: null, assignedUserId: null, assignees: [], customerId: 3, titulo: 't', tipoOperacion: 'TRABAJO_UNICO', ...j })),
    parte: partes.map(M),
    tramo: tramos.map((t) => M({ inicio: null, fin: null, minutos: null, origen: 'manual', creadoPor: null, ...t })),
    gasto: gastos.map((g) => M({ quoteId: null, jobId: null, teamMemberId: null, concept: 'x', amount: '1', currency: 'EUR', date: g.createdAt, ...g })),
    quote: quotes.map((q) => M({ jobId: null, ...q })),
    audit: auditoria.map((a) => M({ teamMemberId: null, entityType: 'job', meta: null, ...a })),
    asignado: [...asignados],
    equipo: [
      { id: ISRAEL, merchantId: MERCHANT, name: 'Israel' }, { id: MIGUEL, merchantId: MERCHANT, name: 'Miguel' },
      { id: JESUS, merchantId: MERCHANT, name: 'Jesús' }, { id: 77, merchantId: OTRO, name: 'Uno de otro negocio' },
    ],
  };
  const escritas = [];
  const lista = (t) => ({ where, select }) => T[t].filter((x) => cumple(x, where)).map((x) => proyectar(x, select));
  inyectarBase({
    'job.findFirst': ({ where, select }) => { const j = T.job.find((x) => cumple(x, where)); return j ? proyectar(j, select) : null; },
    'job.findMany': lista('job'),
    'job.update': ({ where, data }) => { const j = T.job.find((x) => cumple(x, where)); Object.assign(j, data); return structuredClone(j); },
    'job.updateMany': ({ where, data }) => { const js = T.job.filter((x) => cumple(x, where)); for (const j of js) Object.assign(j, data); return { count: js.length }; },
    'jobAssignee.findMany': ({ where, select }) => T.asignado.filter((a) => a.jobId === where.jobId)
      .map((a) => (select?.teamMemberId ? { teamMemberId: a.teamMemberId } : { teamMember: { id: a.teamMemberId, name: T.equipo.find((e) => e.id === a.teamMemberId)?.name } })),
    'jobAssignee.deleteMany': ({ where }) => { T.asignado = T.asignado.filter((a) => a.jobId !== where.jobId); return { count: 1 }; },
    'jobAssignee.createMany': ({ data }) => { T.asignado.push(...data); return { count: data.length }; },
    'teamMember.findFirst': ({ where, select }) => { const e = T.equipo.find((x) => cumple(x, where)); return e ? proyectar(e, select) : null; },
    'teamMember.findMany': lista('equipo'),
    'merchant.findUnique': ({ select }) => proyectar({ id: MERCHANT, name: 'Reformas Pérez', legalName: 'Luis Pérez', timezone: 'Europe/Madrid' }, select),
    'parteTrabajo.findMany': lista('parte'),
    'parteTrabajo.create': ({ data }) => { const p = { id: 900 + T.parte.length, ...data }; T.parte.push(p); return structuredClone(p); },
    // SCRUM-2013 · el cerrojo del trabajo (`FOR KEY SHARE`) al abrir un parte: devuelve la fila si el trabajo es
    // de ESE comercio. Cualquier otra consulta cruda no la sabe imitar y lo dice.
    '$queryRaw': (sql) => {
      if (!/FOR KEY SHARE/.test(sql.strings.join('?'))) throw new Error(`🔴 el doble no sabe imitar este $queryRaw: ${sql.strings.join('?')}`);
      const [id, merchantId] = sql.values;
      return T.job.filter((j) => j.id === id && j.merchantId === merchantId).map((j) => ({ id: j.id }));
    },
    'parteTramo.findMany': lista('tramo'),
    'expense.findMany': lista('gasto'),
    'quote.findMany': lista('quote'),
    'auditLog.findMany': lista('audit'),
    'auditLog.create': ({ data }) => { escritas.push(data); return { id: escritas.length }; },
  });
  const doble = requiere.resolve('./dist/core/db/prisma.js');
  for (const k of Object.keys(requiere.cache)) {
    if (k !== doble && k.includes(`${path.sep}dist${path.sep}`)) delete requiere.cache[k];
  }
  const llamar = async (modulo, metodo, ruta, { rol = 'admin', tm = null, params = {}, body } = {}) => {
    const capa = moduloDeDist(modulo).default.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[metodo]);
    assert.ok(capa, `🔴 no hay ${metodo.toUpperCase()} ${ruta} en ${modulo}`);
    const r = { status: 200, data: undefined };
    const res = {
      status(s) { r.status = s; return res; },
      json(j) { r.data = JSON.parse(JSON.stringify(j)); r.fin = true; return res; },
      setHeader() {}, end() { r.fin = true; return res; },
    };
    const req = reqDeSesion({ rol, merchantId: MERCHANT, teamMemberId: tm, params, query: {}, body });
    for (const c of capa.route.stack) {
      let siguio = false;
      await c.handle(req, res, () => { siguio = true; });
      if (!siguio || r.fin) break;
    }
    return r;
  };
  return {
    escritas,
    /** Las filas que ha apuntado la última petición, sin el ruido de las columnas vacías. */
    apuntado: () => escritas.splice(0).map(({ action, teamMemberId, entityType, entityId, meta, merchantId }) => {
      assert.deepEqual([merchantId, entityType, entityId], [MERCHANT, 'job', 7], 'la fila cuelga de ESTE trabajo y de ESTE negocio');
      return { action, quien: teamMemberId, meta: JSON.parse(JSON.stringify(meta ?? null)) };
    }),
    patch: (body, quien = {}) => llamar(TRABAJOS, 'patch', '/:id', { params: { id: '7' }, body, ...quien }),
    historial: (id = 7, quien = {}) => llamar(TRABAJOS, 'get', '/:id/historial', { params: { id: String(id) }, ...quien }),
    abrirParte: (quien = {}) => llamar(PARTES, 'post', '/', { body: { jobId: 7 }, ...quien }),
  };
}

// ── ① EL PATCH APUNTA ───────────────────────────────────────────────────────────────────────────
test('SCRUM-2046 · ① asignar, reasignar y quitar: antes → después, con quién', async () => {
  const b = banco({ jobs: [{ id: 7 }] });
  // Nadie → Israel, lo hace el propietario (teamMemberId null).
  assert.equal((await b.patch({ assignedUserIds: [ISRAEL] })).status, 200);
  assert.deepEqual(b.apuntado(), [{ action: 'trabajo_asignacion_cambiada', quien: null, meta: { antes: [], despues: [ISRAEL] } }]);
  // Israel → Miguel y Jesús, lo hace un jefe con cuenta propia.
  assert.equal((await b.patch({ assignedUserIds: [JESUS, MIGUEL] }, { tm: 20 })).status, 200);
  assert.deepEqual(b.apuntado(), [{ action: 'trabajo_asignacion_cambiada', quien: 20, meta: { antes: [ISRAEL], despues: [MIGUEL, JESUS] } }]);
  // Se quitan todos, por la forma antigua del cuerpo.
  assert.equal((await b.patch({ assignedUserId: null })).status, 200);
  assert.deepEqual(b.apuntado(), [{ action: 'trabajo_asignacion_cambiada', quien: null, meta: { antes: [MIGUEL, JESUS], despues: [] } }]);
});

test('SCRUM-2046 · ① un trabajo viejo, asignado solo por la columna, también dice de quién venía', async () => {
  const b = banco({ jobs: [{ id: 7, assignedUserId: ISRAEL }] });
  await b.patch({ assignedUserIds: [MIGUEL] });
  assert.deepEqual(b.apuntado().map((x) => x.meta), [{ antes: [ISRAEL], despues: [MIGUEL] }]);
});

test('SCRUM-2046 · ① estado y cita: una fila por cada cosa que cambia', async () => {
  const b = banco({ jobs: [{ id: 7, status: 'pendiente_agendar', scheduledAt: null }] });
  assert.equal((await b.patch({ status: 'agendado', scheduledAt: CITA.toISOString() }, { tm: 20 })).status, 200);
  assert.deepEqual(b.apuntado(), [
    { action: 'trabajo_estado_cambiado', quien: 20, meta: { antes: 'pendiente_agendar', despues: 'agendado' } },
    { action: 'trabajo_cita_cambiada', quien: 20, meta: { antes: null, despues: CITA.toISOString() } },
  ]);
  // Des-programar: el estado vuelve y la cita se quita, y las dos cosas constan.
  assert.equal((await b.patch({ status: 'pendiente_agendar' })).status, 200);
  assert.deepEqual(b.apuntado(), [
    { action: 'trabajo_estado_cambiado', quien: null, meta: { antes: 'agendado', despues: 'pendiente_agendar' } },
    { action: 'trabajo_cita_cambiada', quien: null, meta: { antes: CITA.toISOString(), despues: null } },
  ]);
});

test('SCRUM-2046 · ① el técnico que termina SU trabajo queda apuntado él, no el propietario', async () => {
  const b = banco({ jobs: [{ id: 7, status: 'en_curso', operarioId: ISRAEL }] });
  assert.equal((await b.patch({ status: 'terminado' }, { rol: 'tecnico', tm: ISRAEL })).status, 200);
  assert.deepEqual(b.apuntado(), [{ action: 'trabajo_estado_cambiado', quien: ISRAEL, meta: { antes: 'en_curso', despues: 'terminado' } }]);
});

// ── ② CONTROL NEGATIVO ──────────────────────────────────────────────────────────────────────────
test('SCRUM-2046 · ② 🔴 un PATCH que no cambia nada no apunta nada', async () => {
  const b = banco({ jobs: [{ id: 7, assignedUserId: ISRAEL }], asignados: [{ jobId: 7, teamMemberId: ISRAEL }, { jobId: 7, teamMemberId: MIGUEL }] });
  for (const [que, body] of [
    ['los mismos asignados', { assignedUserIds: [ISRAEL, MIGUEL] }],
    ['los mismos en otro orden', { assignedUserIds: [MIGUEL, ISRAEL] }],
    ['la misma cita', { scheduledAt: CITA.toISOString() }],
    ['la misma cita escrita en otra zona', { scheduledAt: '2027-01-15T09:00:00+01:00' }],
    ['el mismo estado (agendado → agendado, que la FSM admite)', { status: 'agendado' }],
    ['otro campo', { titulo: 'Reforma del baño' }],
    ['nada', {}],
  ]) {
    assert.equal((await b.patch(body)).status, 200, `control: ${que} responde 200`);
    assert.deepEqual(b.apuntado(), [], `🔴 ${que}: no ha cambiado nada y ha dejado fila`);
  }
  // SUELO: el mismo banco SÍ apunta cuando cambia. Sin esto, un registro roto daría verde arriba.
  await b.patch({ assignedUserIds: [ISRAEL] });
  assert.equal(b.apuntado().length, 1, 'SUELO: quitar a Miguel sí deja fila');
});

test('SCRUM-2046 · ② un PATCH rechazado no apunta nada', async () => {
  const b = banco({ jobs: [{ id: 7, operarioId: ISRAEL }] });
  assert.equal((await b.patch({ status: 'cerrado' })).status, 409, 'transición imposible');
  assert.equal((await b.patch({ assignedUserIds: [77] })).status, 400, 'empleado de otro negocio');
  assert.equal((await b.patch({ assignedUserIds: [MIGUEL] }, { rol: 'tecnico', tm: ISRAEL })).status, 403, 'asignar es del jefe');
  assert.deepEqual(b.apuntado(), []);
});

// ── ③ LA FECHA QUE PONE EL SISTEMA ──────────────────────────────────────────────────────────────
test('SCRUM-2046 · ③ empezar sin cita: se apunta el estado, no una cita que nadie ha movido', async () => {
  const b = banco({ jobs: [{ id: 7, status: 'pendiente_agendar', scheduledAt: null }] });
  assert.equal((await b.patch({ status: 'en_curso' })).status, 200);
  assert.deepEqual(b.apuntado(), [
    { action: 'trabajo_estado_cambiado', quien: null, meta: { antes: 'pendiente_agendar', despues: 'en_curso' } },
  ]);
});

// ── ④ ABRIR EL PRIMER PARTE ─────────────────────────────────────────────────────────────────────
test('SCRUM-2046 · ④ abrir el primer parte apunta trabajo_empezado; el segundo, nada', async () => {
  const b = banco({ jobs: [{ id: 7, operarioId: ISRAEL }] });
  assert.equal((await b.abrirParte({ rol: 'tecnico', tm: ISRAEL })).status, 201);
  assert.deepEqual(b.apuntado(), [{ action: 'trabajo_empezado', quien: ISRAEL, meta: { antes: 'agendado', despues: 'en_curso' } }]);
  assert.equal((await b.abrirParte({ rol: 'tecnico', tm: ISRAEL })).status, 201);
  assert.deepEqual(b.apuntado(), [], '🔴 el segundo parte no empieza nada');
});

// ── ⑤ LA PUERTA ─────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2046 · ⑤ 🔴 solo el jefe: el técnico recibe 403, aunque el trabajo sea suyo', async () => {
  const b = banco({ jobs: [{ id: 7, operarioId: ISRAEL }], auditoria: [{ id: 1, entityId: 7, action: 'trabajo_creado', createdAt: new Date('2026-12-01') }] });
  const r = await b.historial(7, { rol: 'tecnico', tm: ISRAEL });
  assert.equal(r.status, 403, JSON.stringify(r.data));
  assert.equal(r.data?.movimientos, undefined, 'no sale ni una fila');
});

test('SCRUM-2046 · ⑤ trabajo de OTRO negocio o inexistente: 404 · id fuera de la columna: 400', async () => {
  const b = banco({ jobs: [{ id: 7 }, { id: 8, merchantId: OTRO }] });
  assert.equal((await b.historial(8)).status, 404);
  assert.equal((await b.historial(424242)).status, 404);
  assert.equal((await b.historial(2 ** 31)).status, 400);
  const suyo = await b.historial(7);
  assert.deepEqual([suyo.status, suyo.data], [200, { movimientos: [] }], 'SUELO: el suyo responde, y vacío es una lista vacía');
});

test('SCRUM-2046 · ⑤ la ruta es ADMIN-ONLY declarada, y no está entre las del técnico', () => {
  const { TECNICO_ALLOWED } = requiere('./dist/core/http/adminRouteDeclarations.js');
  const { ADMIN_ONLY_ROUTES } = requiere('./dist/core/http/adminOnlyRoutes.js');
  const forma = (p) => p.split('/').map((s) => (s.startsWith(':') || /^\d+$/.test(s) ? ':p' : s)).join('/');
  const es = (r) => r.method === 'GET' && forma(r.path) === '/admin/jobs/:p/historial';
  assert.ok(ADMIN_ONLY_ROUTES.some(es), '🔴 falta en ADMIN_ONLY_ROUTES: el test de staging no le exigiría 403 al técnico');
  assert.ok(!TECNICO_ALLOWED.some(es));
});

// ── ⑥ LO QUE DEVUELVE ───────────────────────────────────────────────────────────────────────────
test('SCRUM-2046 · ⑥ cambios, gastos y horas, del más nuevo al más viejo, con el nombre de quien lo hizo', async () => {
  const dia = (n, h = 9) => new Date(Date.UTC(2026, 11, n, h));
  const b = banco({
    jobs: [{ id: 7, quoteId: 30 }],
    quotes: [{ id: 31, jobId: 7 }],
    auditoria: [
      { id: 1, entityId: 7, action: 'trabajo_creado', createdAt: dia(1) },
      { id: 2, entityId: 7, action: 'trabajo_asignacion_cambiada', meta: { antes: [], despues: [ISRAEL] }, createdAt: dia(2) },
      { id: 3, entityId: 7, action: 'trabajo_asignacion_cambiada', teamMemberId: MIGUEL, meta: { antes: [ISRAEL], despues: [MIGUEL, 404] }, createdAt: dia(5) },
      { id: 4, entityId: 7, action: 'trabajo_cita_cambiada', meta: { antes: null, despues: CITA.toISOString() }, createdAt: dia(6) },
      { id: 5, entityId: 7, action: 'trabajo_estado_cambiado', meta: { antes: 'agendado', despues: 'pendiente_agendar' }, createdAt: dia(6) },
      { id: 6, entityId: 99, action: 'trabajo_creado', createdAt: dia(6) },                       // otro trabajo
      { id: 7, entityId: 7, entityType: 'albaran', action: 'albaran_editado', createdAt: dia(6) }, // otra entidad con el mismo número
    ],
    gastos: [
      { id: 50, jobId: 7, teamMemberId: ISRAEL, concept: 'Tubería', amount: '12.50', createdAt: dia(3) },
      { id: 51, quoteId: 31, concept: 'Pladur', amount: '80', createdAt: dia(4) },                 // histórico, por su presupuesto
      { id: 52, jobId: 99, concept: 'De otro trabajo', createdAt: dia(4) },
    ],
    partes: [{ id: 60, jobId: 7, numero: 'PT-2026-001' }, { id: 61, jobId: 99, numero: 'PT-2026-002' }],
    tramos: [
      { id: 70, parteId: 60, creadoPor: ISRAEL, minutos: 90, createdAt: dia(7) },
      { id: 71, parteId: 60, creadoPor: ISRAEL, origen: 'fichaje', inicio: dia(8, 8), fin: dia(8, 10), createdAt: dia(8) },
      { id: 72, parteId: 60, creadoPor: ISRAEL, origen: 'fichaje', inicio: dia(9, 8), createdAt: dia(9) }, // corriendo
      { id: 73, parteId: 61, creadoPor: ISRAEL, minutos: 30, createdAt: dia(9) },                          // parte de otro trabajo
    ],
  });
  const r = await b.historial();
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const israel = { teamMemberId: ISRAEL, nombre: 'Israel' };
  const dueno = { teamMemberId: null, nombre: 'Reformas Pérez' }; // SCRUM-2046d: el comercial (c.23867)
  const horas = (id, d, minutos, origen) => ({ tipo: 'horas', id, fecha: dia(d).toISOString(), quien: israel, horas: { parteId: 60, parteNumero: 'PT-2026-001', minutos, origen } });
  const cambio = (id, d, quien, accion, antes, despues) => ({ tipo: 'cambio', id, fecha: dia(d).toISOString(), quien, accion, antes, despues });
  assert.deepEqual(r.data, { movimientos: [
    horas(72, 9, null, 'fichaje'),
    horas(71, 8, 120, 'fichaje'),
    horas(70, 7, 90, 'manual'),
    cambio(5, 6, dueno, 'trabajo_estado_cambiado', 'agendado', 'pendiente_agendar'), // misma hora: la última fila primero
    cambio(4, 6, dueno, 'trabajo_cita_cambiada', null, CITA.toISOString()),
    cambio(3, 5, { teamMemberId: MIGUEL, nombre: 'Miguel' }, 'trabajo_asignacion_cambiada',
      [{ id: ISRAEL, nombre: 'Israel' }], [{ id: MIGUEL, nombre: 'Miguel' }, { id: 404, nombre: null }]),
    { tipo: 'gasto', id: 51, fecha: dia(4).toISOString(), quien: dueno, gasto: { concepto: 'Pladur', importe: 80, moneda: 'EUR' } },
    { tipo: 'gasto', id: 50, fecha: dia(3).toISOString(), quien: israel, gasto: { concepto: 'Tubería', importe: 12.5, moneda: 'EUR' } },
    cambio(2, 2, dueno, 'trabajo_asignacion_cambiada', [], [{ id: ISRAEL, nombre: 'Israel' }]),
    cambio(1, 1, dueno, 'trabajo_creado', null, null),
  ] });
});

// ── ⑦ REGLA 2 ───────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2046 · ⑦ regla 2: ni filas ni nombres de otro negocio', async () => {
  const cuando = new Date('2026-12-05T09:00:00Z');
  const b = banco({
    jobs: [{ id: 7 }],
    auditoria: [
      { id: 1, entityId: 7, action: 'trabajo_asignacion_cambiada', meta: { antes: [], despues: [77] }, createdAt: cuando },
      { id: 2, entityId: 7, merchantId: OTRO, action: 'trabajo_creado', createdAt: cuando },
    ],
    gastos: [{ id: 50, jobId: 7, merchantId: OTRO, createdAt: cuando }],
    partes: [{ id: 60, jobId: 7, numero: 'PT-1' }, { id: 61, jobId: 7, merchantId: OTRO, numero: 'PT-1' }],
    tramos: [{ id: 70, parteId: 60, merchantId: OTRO, createdAt: cuando }, { id: 71, parteId: 61, merchantId: OTRO, createdAt: cuando }],
  });
  const { data } = await b.historial();
  assert.deepEqual(data.movimientos.map((m) => `${m.tipo} ${m.id}`), ['cambio 1'], '🔴 se ha colado una fila de otro negocio');
  assert.deepEqual(data.movimientos[0].despues, [{ id: 77, nombre: null }], '🔴 se ha colado el NOMBRE de un empleado de otro negocio');
});

// ── ⑧ LA LISTA CERRADA ──────────────────────────────────────────────────────────────────────────
test('SCRUM-2046 · ⑧ las cuatro claves firmadas están en la unión cerrada, una vez, y no son bloqueantes', () => {
  const fichero = path.join(RAIZ, 'src/modules/system/audit.service.ts');
  const sf = ts.createSourceFile(fichero, fs.readFileSync(fichero, 'utf8'), ts.ScriptTarget.Latest, true);
  let union = [];
  sf.forEachChild((n) => {
    if (ts.isTypeAliasDeclaration(n) && n.name.text === 'AuditAction') union = n.type.types.map((t) => t.literal.text);
  });
  assert.ok(union.includes('trabajo_creado'), 'SUELO: se ha leído la unión de verdad');
  const { ACCIONES_BLOQUEANTES } = requiere('./dist/modules/system/audit.service.js');
  for (const a of ['trabajo_asignacion_cambiada', 'trabajo_estado_cambiado', 'trabajo_cita_cambiada', 'trabajo_empezado']) {
    assert.equal(union.filter((x) => x === a).length, 1, `🔴 ${a} (SCRUM-1656 c.23479)`);
    assert.ok(!ACCIONES_BLOQUEANTES.includes(a), `${a} no bloquea: si el registro falla, el trabajo se guarda igual`);
  }
});

// ── CONTRA UN POSTGRES DE VERDAD ────────────────────────────────────────────────────────────────
const URL_BANCO = process.env.QA_DB_TEST === '1' ? '' : (process.env.LIBRO_PG_URL || '');
if (URL_BANCO) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO;
}
const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

// `node:http` sin agente y no `fetch` (SCRUM-1218d), como `scrum1900b`.
const pedir = (url, { method = 'GET', cookie, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const datos = body === undefined ? undefined : JSON.stringify(body);
  const headers = { ...(cookie ? { cookie } : {}), ...(datos ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(datos) } : {}) };
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers, agent: false }, (r) => {
    let d = ''; r.setEncoding('utf8');
    r.on('data', (t) => { d += t; });
    r.on('end', () => ok({ status: r.statusCode, headers: r.headers, text: d }));
  });
  req.on('error', mal);
  if (datos) req.write(datos);
  req.end();
});

test('SCRUM-2046 · contra Postgres: asignar, reasignar, citar, empezar y leerlo todo por la ruta',
  { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
    // Fuera el doble de los tests de arriba: aquí la base es la de verdad.
    for (const k of Object.keys(requiere.cache)) if (k.includes(`${path.sep}dist${path.sep}`)) delete requiere.cache[k];
    const { prisma } = requiere('./dist/core/db/prisma.js');
    const { app } = requiere('./dist/app.js');
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      await withMerchant(prisma, { name: 'QA 2046', email: `qa-2046-${Date.now()}@test.local` }, async (m) => {
        const entrar = async (teamMemberId) => {
          const token = 'qa2046-' + crypto.randomBytes(12).toString('hex');
          await prisma.authSession.create({ data: { merchantId: m.id, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
          const v = await pedir(`${base}/auth/verify?token=${token}`);
          const cookie = String([].concat(v.headers['set-cookie'] || [])[0] || '').split(';')[0];
          assert.ok(cookie.startsWith('pf_session='), 'control: no se obtuvo cookie de sesión');
          return cookie;
        };
        const tecnico = (name) => prisma.teamMember.create({ data: { merchantId: m.id, name, email: `qa-2046-${name}-${Date.now()}@test.local`, role: 'tecnico', status: 'active' } });
        const a = await tecnico('ana');
        const z = await tecnico('zoe');
        const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 2046' } });
        const job = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, titulo: 'Trabajo 2046' } });
        const dueno = await entrar(null);
        const ana = await entrar(a.id);
        const ruta = `${base}/admin/jobs/${job.id}`;
        // `recordAudit` no se espera: se deja llegar cada fila antes de la siguiente petición.
        const filas = async (n) => {
          for (let i = 0; i < 100; i++) {
            const f = await prisma.auditLog.count({ where: { merchantId: m.id, entityType: 'job', entityId: job.id } });
            if (f >= n) return f;
            await new Promise((r) => setTimeout(r, 20));
          }
          throw new Error(`🔴 no han llegado ${n} filas de auditoría`);
        };
        const patch = async (body, n) => {
          const r = await pedir(ruta, { method: 'PATCH', cookie: dueno, body });
          assert.equal(r.status, 200, r.text.slice(0, 200));
          assert.equal(await filas(n), n);
        };
        await patch({ assignedUserIds: [a.id] }, 1);
        await patch({ assignedUserIds: [a.id] }, 1); // el mismo: ni una fila más
        await patch({ assignedUserIds: [z.id, a.id] }, 2);
        await patch({ status: 'agendado', scheduledAt: CITA.toISOString() }, 4);
        const parte = await pedir(`${base}/admin/partes`, { method: 'POST', cookie: ana, body: { jobId: job.id } });
        assert.equal(parte.status, 201, parte.text.slice(0, 200));
        assert.equal(await filas(5), 5);
        const tiempo = await pedir(`${base}/admin/partes/${JSON.parse(parte.text).id}/tramos`, { method: 'POST', cookie: ana, body: { minutos: 45 } });
        assert.equal(tiempo.status, 201, tiempo.text.slice(0, 200));

        assert.equal((await pedir(`${ruta}/historial`, { cookie: ana })).status, 403, '🔴 el técnico no lo ve');
        const r = await pedir(`${ruta}/historial`, { cookie: dueno });
        assert.equal(r.status, 200, r.text.slice(0, 200));
        const { movimientos } = JSON.parse(r.text);
        const A = { id: a.id, nombre: 'ana' };
        const Z = { id: z.id, nombre: 'zoe' };
        const visto = movimientos.map((x) => [x.accion ?? x.tipo, x.quien.nombre, x.antes ?? null, x.despues ?? null]);
        const entre = (xs) => xs.map((x) => JSON.stringify(x)).sort();
        assert.deepEqual(visto.slice(0, 2), [['horas', 'ana', null, null], ['trabajo_empezado', 'ana', 'agendado', 'en_curso']]);
        // Las dos del mismo PATCH se escriben a la vez: entre ellas el orden no se promete.
        assert.deepEqual(entre(visto.slice(2, 4)), entre([
          ['trabajo_estado_cambiado', 'QA 2046', 'pendiente_agendar', 'agendado'],
          ['trabajo_cita_cambiada', 'QA 2046', null, CITA.toISOString()]]));
        assert.deepEqual(visto.slice(4), [
          ['trabajo_asignacion_cambiada', 'QA 2046', [A], [A, Z]],
          ['trabajo_asignacion_cambiada', 'QA 2046', [], [A]]]);
        assert.equal(movimientos[0].horas.minutos, 45);
      });
    } finally {
      server.closeAllConnections?.();
      await new Promise((r) => server.close(r));
      await prisma.$disconnect();
    }
  });
