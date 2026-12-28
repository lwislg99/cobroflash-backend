// tests/scrum2198h-crear-visita.test.mjs — SCRUM-2198h
//
// «Crear visita»: el trabajo de una revisión, por la ruta REAL y con tablas de mentira CON ESTADO. El doble apunta TODA
// escritura, venga de donde venga: así se ve que no nace un presupuesto ni un aviso. Los dos toques a la vez los decide
// el motor: `scrum2198h-postgres.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);
delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide el negocio del banco

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/planes/:id/visitas', soloConMantenimientos, requireRole('admin'),", a: "router.post('/planes/:id/visitas', requireRole('admin'), soloConMantenimientos,", cae: 'SCRUM-2198h H1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/planes/:id/visitas', soloConMantenimientos, requireRole('admin'),", a: "router.post('/planes/:id/visitas', soloConMantenimientos,", cae: 'SCRUM-2198h H1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { id, merchantId, ...SOLO_REVISIONES }', a: 'where: { id, ...SOLO_REVISIONES }', cae: 'SCRUM-2198h H2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { id: plan.equipmentId as number, merchantId }', a: 'where: { id: plan.equipmentId as number }', cae: 'SCRUM-2198h H2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { id: { in: asignados }, merchantId,', a: 'where: { id: { in: asignados },', cae: 'SCRUM-2198h H2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { id: instalacion.customerSiteId, merchantId }', a: 'where: { id: instalacion.customerSiteId }', cae: 'SCRUM-2198h H2' },
  { fichero: 'src/modules/maintenance/domain/agendaRevisiones.ts', de: 'where: { merchantId, maintenancePlanId: { in: planes },', a: 'where: { maintenancePlanId: { in: planes },', cae: 'SCRUM-2198h H2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "status: { not: 'suspended' }", a: '', cae: 'SCRUM-2198h H2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '      await escribirAsignados(tx as unknown as ClienteDeAsignacion, trabajo.id, asignados);\n', a: '', cae: 'SCRUM-2198h H3' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'maintenanceDueOn: aFecha(nextDueOn),', a: 'maintenanceDueOn: new Date(datos.scheduledAt),', cae: 'SCRUM-2198h H3' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "if (abierta) throw new Rechazo(409, { error: 'visit_already_open', details: abierta });", a: '', cae: 'SCRUM-2198h H4' },
  { fichero: 'src/modules/maintenance/domain/agendaRevisiones.ts', de: 'maintenanceCompletedOn: null, archivedAt: null }', a: 'archivedAt: null }', cae: 'SCRUM-2198h H4' },
  { fichero: 'src/modules/maintenance/domain/agendaRevisiones.ts', de: 'maintenanceCompletedOn: null, archivedAt: null }', a: 'maintenanceCompletedOn: null }', cae: 'SCRUM-2198h H4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "if (!plan.active) throw new Rechazo(409, { error: 'plan_paused' });", a: '', cae: 'SCRUM-2198h H5' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'scheduledAt: z.iso.datetime({ offset: true })', a: 'scheduledAt: z.iso.datetime({ offset: true, local: true })', cae: 'SCRUM-2198h H5' },
];

const A = 7, B = 8, APAGADA = 9, CLI = 1, PLAN = 41, PLAN_B = 42, INST = 31, INST_B = 34, SITIO = 11, SITIO_B = 13, ANA = 51, LUIS = 52, SUSPENDIDA = 53, DE_B = 54;
let T, escrito;
const cumple = (v, c) => {
  if (c === null || typeof c !== 'object') return v === c;
  return Object.entries(c).every(([op, x]) => ({ in: () => x.includes(v), not: () => v !== x, lt: () => v < x, gte: () => v >= x })[op]());
};
const casa = (f, where) => Object.entries(where).every(([k, c]) => c === undefined || cumple(f[k], c));
const elige = (f, select) => f && Object.fromEntries(Object.keys(select).map((k) => [k, k === 'customer' ? { name: 'Bar Sol' } : f[k]]));
const doble = {
  'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', timezone: null, flags: where.id === APAGADA ? {} : { MAINTENANCE_ENABLED: true } }),
  'jobAssignee.createMany': ({ data }) => { escrito.push('jobAssignee.createMany'); T.jobAssignee.push(...data); return { count: data.length }; },
};
for (const tabla of ['customer', 'customerSite', 'equipment', 'maintenancePlan', 'teamMember', 'job', 'jobAssignee']) {
  const suyas = (where) => T[tabla].filter((f) => casa(f, where));
  doble[`${tabla}.findFirst`] = ({ where, select }) => elige(suyas(where)[0], select) ?? null;
  doble[`${tabla}.findMany`] = ({ where, select }) => suyas(where).map((f) => elige(f, select));
  doble[`${tabla}.count`] = ({ where }) => suyas(where).length;
}
// Lo que escribe cualquiera, también lo que nadie espera: un presupuesto, un aviso, una fila del historial del cliente.
for (const tabla of ['job', 'auditLog', 'quote', 'charge', 'invoice', 'whatsAppMessage', 'emailMessage', 'customerEvent', 'parteTrabajo', 'customer', 'maintenancePlan']) {
  doble[`${tabla}.create`] = ({ data, select }) => {
    escrito.push(`${tabla}.create`);
    const f = { id: 900 + escrito.length, maintenanceCompletedOn: null, archivedAt: null, ...data };
    (T[tabla] ??= []).push(f);
    return select ? elige(f, select) : f;
  };
  for (const op of ['update', 'updateMany']) doble[`${tabla}.${op}`] = () => { escrito.push(`${tabla}.${op}`); return { count: 1 }; };
}
inyectarBase(doble);
const router = moduloDeDist('../dist/modules/maintenance/app/routes/maintenance.routes.js').default;
const express = requiere('express');

async function pedir(metodo, ruta, cuerpo, { de = A, rol = 'admin' } = {}) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol, merchantId: de })); next(); });
  app.use('/admin/maintenance', router);
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  try {
    return await new Promise((ok, ko) => {
      const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/maintenance${ruta}`, method: metodo, agent: false,
        headers: { 'content-type': 'application/json' } }, (res) => {
        const trozos = [];
        res.on('data', (c) => trozos.push(c));
        res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
      });
      pet.on('error', ko);
      pet.end(cuerpo && JSON.stringify(cuerpo));
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}
const CUANDO = '2027-01-12T09:00:00+01:00';
const crear = (mas = {}, quien = {}, plan = PLAN) => pedir('POST', `/planes/${plan}/visitas`, { scheduledAt: CUANDO, assignedUserIds: [LUIS, ANA], ...mas }, quien);
const no = async (...a) => { const r = await crear(...a); return [r.status, r.cuerpo.error]; };

test.beforeEach(() => {
  escrito = [];
  globalThis.__waDryRunOutbox = [];
  const eq = (id, merchantId, customerId, customerSiteId) => ({ id, merchantId, customerId, customerSiteId, parentId: null, name: `Central ${id}`, installedOn: null, warrantyUntil: null });
  const plan = (id, merchantId, equipmentId) => ({ id, merchantId, customerId: CLI, equipmentId, checklistId: 21, title: 'Revisión anual', intervalMonths: 12, maxIntervalMonths: 14, lastDoneOn: null, nextDueAt: new Date('2027-01-10T11:00:00Z'), active: true, proposeQuote: false });
  const tm = (id, merchantId, status = 'active') => ({ id, merchantId, status });
  T = {
    customer: [{ id: CLI, merchantId: A, name: 'Bar Sol' }],
    customerSite: [{ id: SITIO, merchantId: A, name: 'Local', address: 'Calle Mayor 1', postalCode: '28013', city: 'Madrid' }, { id: SITIO_B, merchantId: B, name: 'De B', address: 'Calle de B', postalCode: null, city: null }],
    equipment: [eq(INST, A, CLI, SITIO), eq(INST_B, B, 3, null)],
    maintenancePlan: [plan(PLAN, A, INST), plan(PLAN_B, B, INST_B)],
    teamMember: [tm(ANA, A), tm(LUIS, A, 'invited'), tm(SUSPENDIDA, A, 'suspended'), tm(DE_B, B)],
    job: [], jobAssignee: [],
  };
});

test('SCRUM-2198h H1 · apagado no existe para nadie; encendido, solo el administrador', async () => {
  for (const rol of ['admin', 'tecnico']) assert.deepEqual(await no({}, { de: APAGADA, rol }), [404, 'not_found'], rol);
  assert.equal((await crear({}, { rol: 'tecnico' })).status, 403);
  assert.deepEqual(escrito, []);
  assert.equal((await crear()).status, 201, 'CONTROL');
});

test('SCRUM-2198h H2 · plan, instalación, sitio y técnicos son de la misma empresa', async () => {
  assert.deepEqual(await no({}, {}, PLAN_B), [404, 'not_found']);
  assert.deepEqual(await no({ assignedUserIds: [ANA, DE_B] }), [400, 'invalid_assignee'], 'uno a uno, no solo el primero');
  assert.deepEqual(await no({ assignedUserIds: [SUSPENDIDA] }), [400, 'invalid_assignee']);
  T.maintenancePlan[0].equipmentId = INST_B; // dato roto: el plan de A apunta a una instalación de B
  assert.deepEqual(await no(), [404, 'installation_not_found']);
  T.maintenancePlan[0].equipmentId = INST;
  assert.deepEqual(escrito, [], '🔴 algo rechazado ha escrito');
  T.equipment[0].customerSiteId = SITIO_B;
  T.job.push({ id: 700, merchantId: B, maintenancePlanId: PLAN, maintenanceCompletedOn: null, archivedAt: null, maintenanceDueOn: null });
  assert.equal((await crear()).status, 201, '🔴 la visita de otra empresa ha contado como abierta');
  assert.equal(T.job.at(-1).direccion, null, '🔴 la dirección de otra empresa');
});

test('SCRUM-2198h H3 · nace un trabajo agendado con su gente, su fecha y su instalación, y nada más', async () => {
  const r = await crear();
  const { id, ...job } = T.job[0];
  assert.deepEqual(r, { status: 201, cuerpo: { jobId: id, scheduledAt: '2027-01-12T08:00:00.000Z', dueOn: '2027-01-10' } });
  assert.deepEqual(job, {
    merchantId: A, customerId: CLI, equipmentId: INST, maintenancePlanId: PLAN, maintenanceDueOn: new Date('2027-01-10'), maintenanceCompletedOn: null, archivedAt: null,
    status: 'agendado', scheduledAt: new Date(CUANDO), titulo: 'Revisión anual', tipoIntervencion: 'MANTENIMIENTO', direccion: 'Calle Mayor 1, 28013, Madrid',
    operarioId: job.operarioId, assignedUserId: LUIS,
  });
  assert.deepEqual(T.jobAssignee, [{ jobId: id, teamMemberId: LUIS }, { jobId: id, teamMemberId: ANA }]);
  assert.deepEqual([...escrito].sort(), ['auditLog.create', 'job.create', 'jobAssignee.createMany'], '🔴 ha escrito algo más: ¿un presupuesto, un aviso?');
  assert.deepEqual(T.auditLog.map((a) => [a.action, a.entityId, a.merchantId]), [['trabajo_creado', id, A]]);
  assert.deepEqual(globalThis.__waDryRunOutbox, [], '🔴 ha salido un WhatsApp');
});

test('SCRUM-2198h H4 · con la visita abierta lo dice y no crea otra; cerrada, completada o archivada, sí', async () => {
  const { jobId } = (await crear()).cuerpo;
  const otra = await crear({ scheduledAt: '2027-01-20T09:00:00Z' });
  const abierta = { jobId, scheduledAt: '2027-01-12T08:00:00.000Z', dueOn: '2027-01-10' };
  assert.deepEqual(otra, { status: 409, cuerpo: { error: 'visit_already_open', details: abierta } });
  assert.equal(T.job.length, 1);
  const enLaFicha = async () => (await pedir('GET', `/instalaciones/${INST}`)).cuerpo.plans.map((p) => p.openVisit);
  const enLaAgenda = async () => { const agenda = (await pedir('GET', '/revisiones')).cuerpo; return ['vencidas', 'esteMes', 'proximas'].flatMap((k) => agenda[k].revisiones.map((x) => x.openVisit)).at(0); };
  assert.deepEqual([await enLaFicha(), await enLaAgenda()], [[abierta], abierta]);

  // SCRUM-2198ag: a un trabajo cerrado ya no va a ir nadie. La revisión sigue pendiente, y se puede crear otra visita.
  T.job[0].status = 'cerrado';
  assert.deepEqual([await enLaFicha(), await enLaAgenda()], [[null], null]);
  assert.equal((await crear()).status, 201, 'cerrada a medias = hay que volver');
  T.job[1].archivedAt = new Date();
  assert.equal((await crear()).status, 201, 'archivada = no se hizo');
  T.job[2].maintenanceCompletedOn = new Date();
  assert.equal((await crear()).status, 201, 'completada = toca la siguiente');
  assert.equal(T.job.length, 4);
});

test('SCRUM-2198h H5 · pausado no; la hora lleva su zona; sin técnico es el propietario, dicho y no olvidado', async () => {
  T.maintenancePlan[0].active = false;
  assert.deepEqual(await no(), [409, 'plan_paused']);
  T.maintenancePlan[0].active = true;
  for (const mas of [{ scheduledAt: '2027-01-12T09:00:00' }, { scheduledAt: '2027-01-12' }, { scheduledAt: null }, { scheduledAt: '2027-02-30T09:00:00Z' }, { assignedUserIds: undefined }, { assignedUserIds: ANA }, { assignedUserIds: ['x'] }, { quoteId: 1 }]) {
    assert.deepEqual(await no(mas), [400, 'validation_error'], JSON.stringify(mas));
  }
  assert.deepEqual(await no({}, {}, 'abc'), [400, 'invalid_id']);
  assert.deepEqual(escrito, []);
  assert.equal((await crear({ assignedUserIds: [] })).status, 201);
  assert.deepEqual([T.job[0].assignedUserId, T.jobAssignee], [null, []]);
});
