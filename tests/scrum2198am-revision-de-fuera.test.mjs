// tests/scrum2198am-revision-de-fuera.test.mjs — SCRUM-2198am
//
// Una revisión hecha a distancia o en papel, por la ruta REAL y con tablas de mentira CON ESTADO. El doble apunta TODA
// escritura: así se ve que no nace un trabajo, un parte ni un aviso. Lo que llega a la vez lo decide el motor:
// `scrum2198am-postgres.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist, dobleDeLaBase } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);
delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide el negocio del banco

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/planes/:id/revisiones-de-fuera', soloConMantenimientos, requireRole('admin'),", a: "router.post('/planes/:id/revisiones-de-fuera', requireRole('admin'), soloConMantenimientos,", cae: 'SCRUM-2198am F1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/planes/:id/revisiones-de-fuera', soloConMantenimientos, requireRole('admin'),", a: "router.post('/planes/:id/revisiones-de-fuera', soloConMantenimientos,", cae: 'SCRUM-2198am F1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.delete('/planes/:id/revisiones-de-fuera/:revisionId', soloConMantenimientos, requireRole('admin'),", a: "router.delete('/planes/:id/revisiones-de-fuera/:revisionId', requireRole('admin'), soloConMantenimientos,", cae: 'SCRUM-2198am F1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.delete('/planes/:id/revisiones-de-fuera/:revisionId', soloConMantenimientos, requireRole('admin'),", a: "router.delete('/planes/:id/revisiones-de-fuera/:revisionId', soloConMantenimientos,", cae: 'SCRUM-2198am F1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.get('/planes/:id/historial', soloConMantenimientos, requireRole('admin'),", a: "router.get('/planes/:id/historial', requireRole('admin'), soloConMantenimientos,", cae: 'SCRUM-2198am F1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.get('/planes/:id/historial', soloConMantenimientos, requireRole('admin'),", a: "router.get('/planes/:id/historial', soloConMantenimientos,", cae: 'SCRUM-2198am F1' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: 'where: { id, merchantId, ...SOLO_REVISIONES }', a: 'where: { id, ...SOLO_REVISIONES }', cae: 'SCRUM-2198am F2' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: 'where: { id, merchantId, ...SOLO_REVISIONES }', a: 'where: { id, merchantId }', cae: 'SCRUM-2198am F2' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: 'where: { merchantId, customerId: plan.customerId,', a: 'where: { customerId: plan.customerId,', cae: 'SCRUM-2198am F2' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: 'where: { merchantId, maintenancePlanId: planId,', a: 'where: { maintenancePlanId: planId,', cae: 'SCRUM-2198am F2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'findFirst({ where: { id, merchantId }, select: { name: true } })', a: 'findFirst({ where: { id }, select: { name: true } })', cae: 'SCRUM-2198am F2' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: 'sumarMeses(doneOn, plan.intervalMonths)', a: 'sumarMeses(doneOn, 1)', cae: 'SCRUM-2198am F3' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: 'signed: false as const', a: 'signed: true as unknown as false', cae: 'SCRUM-2198am F3' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "throw noVale('fecha_en_el_futuro', 'doneOn')", a: 'void 0', cae: 'SCRUM-2198am F4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '(b.doneById === undefined) !== (b.doneByName === undefined)', a: 'true || b', cae: 'SCRUM-2198am F4' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: '=== claveEnvio);', a: '=== null);', cae: 'SCRUM-2198am F5' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: 'if (!esLaMisma(ya, revision))', a: 'if (false && !esLaMisma(ya, revision))', cae: 'SCRUM-2198am F5' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: "if (ya.apunte.deshecha) return { no: { error: 'already_undone' } as NoSePuede };", a: '', cae: 'SCRUM-2198am F7' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: 'if (abierta) return', a: 'if (false && abierta) return', cae: 'SCRUM-2198am F6' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: 'doneOn <= ultima)', a: 'doneOn < ultima)', cae: 'SCRUM-2198am F6' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: 'data: antes });', a: 'data: { lastDoneOn: antes.lastDoneOn } });', cae: 'SCRUM-2198am F7' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: "if (enDia(plan.lastDoneOn) !== a.doneOn) return 'revision_posterior';", a: '', cae: 'SCRUM-2198am F8' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: "> ultimaDeAntes)) return 'revision_posterior';", a: '> ultimaDeAntes)) return null;', cae: 'SCRUM-2198am F8' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: "if (hayVisita) return 'visita_abierta';", a: '', cae: 'SCRUM-2198am F8' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: "=== a.despues.nextDueAt ? null : 'fecha_cambiada'", a: '=== a.despues.nextDueAt ? null : null', cae: 'SCRUM-2198am F8' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: 'apuntes.filter((f) => !f.apunte.deshecha)', a: 'apuntes', cae: 'SCRUM-2198am F7' },
  { fichero: 'src/modules/system/customerEvents.service.ts', de: "notIn: ['nota', REVISION_DE_FUERA]", a: "notIn: ['nota']", cae: 'SCRUM-2198am F9' },
  { fichero: 'src/modules/jobs/domain/job.service.ts', de: ', OR: [{ lastDoneOn: null }, { lastDoneOn: { lte: new Date(dia) } }] }', a: ' }', cae: 'SCRUM-2198am F10' },
];

const A = 7, B = 8, APAGADA = 9, CLI = 1, CLI_B = 3, PLAN = 41, PLAN_B = 42, DE_ANTES = 43, TRIMESTRAL = 44, INST = 31, INST_B = 34, ANA = 51, BAJA = 53, DE_B = 54;
let T, escrito;
const n = (v) => (v instanceof Date ? v.getTime() : v);
const cumple = (v, c) => {
  if (c === null || typeof c !== 'object' || c instanceof Date) return n(v) === n(c);
  return Object.entries(c).every(([op, x]) => ({ in: () => x.includes(v), notIn: () => !x.includes(v), not: () => n(v) !== n(x), lte: () => v !== null && n(v) <= n(x) })[op]());
};
const casa = (f, where) => Object.entries(where).every(([k, c]) => (k === 'OR' ? c.some((w) => casa(f, w)) : c === undefined || cumple(f[k], c)));
const elige = (f, select) => (f && select ? Object.fromEntries(Object.keys(select).map((k) => [k, f[k]])) : f);
const doble = {
  $queryRaw: () => [],
  'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', timezone: null, flags: where.id === APAGADA ? {} : { MAINTENANCE_ENABLED: true } }),
};
for (const tabla of ['maintenancePlan', 'teamMember', 'job', 'customerEvent', 'parteTrabajo']) {
  const suyas = (where) => T[tabla].filter((f) => casa(f, where));
  doble[`${tabla}.findFirst`] = ({ where, select }) => structuredClone(elige(suyas(where)[0], select)) ?? null;
  doble[`${tabla}.findMany`] = ({ where, select }) => structuredClone(suyas(where).map((f) => elige(f, select)));
}
for (const tabla of ['job', 'auditLog', 'quote', 'charge', 'invoice', 'whatsAppMessage', 'emailMessage', 'customerEvent', 'parteTrabajo', 'maintenancePlan']) {
  doble[`${tabla}.create`] = ({ data, select }) => {
    escrito.push(`${tabla}.create`);
    const f = { id: 900 + escrito.length, createdAt: new Date('2026-12-28T10:00:00Z'), ...structuredClone(data) };
    (T[tabla] ??= []).push(f);
    return select ? elige(f, select) : f;
  };
  doble[`${tabla}.updateMany`] = ({ where, data }) => {
    escrito.push(`${tabla}.updateMany`);
    const suyas = T[tabla].filter((f) => casa(f, where));
    suyas.forEach((f) => Object.assign(f, structuredClone(data)));
    return { count: suyas.length };
  };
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
const BIEN = { doneOn: '2026-12-10', how: 'remote', doneById: ANA, note: 'Batería al 80 %', claveEnvio: 'clave-0001' };
const apuntar = (mas = {}, quien = {}, plan = PLAN) => pedir('POST', `/planes/${plan}/revisiones-de-fuera`, { ...BIEN, ...mas }, quien);
const deshacer = (id, quien = {}, plan = PLAN) => pedir('DELETE', `/planes/${plan}/revisiones-de-fuera/${id}`, undefined, quien);
const historial = async (plan = PLAN) => (await pedir('GET', `/planes/${plan}/historial`)).cuerpo;
const no = (r) => [r.status, r.cuerpo.error];
const fechas = (id = PLAN) => { const p = T.maintenancePlan.find((x) => x.id === id); return [p.lastDoneOn?.toISOString().slice(0, 10) ?? null, p.nextDueAt.toISOString()]; };
const COMO_ESTABA = ['2025-10-01', '2026-10-01T10:00:00.000Z'];
const trabajo = (mas) => ({ id: 700, merchantId: A, maintenancePlanId: PLAN, status: 'agendado', scheduledAt: null, maintenanceDueOn: null, maintenanceCompletedOn: null, archivedAt: null, ...mas });

test.beforeEach(() => {
  escrito = [];
  globalThis.__waDryRunOutbox = [];
  const plan = (id, merchantId, customerId, equipmentId, mas = {}) => ({ id, merchantId, customerId, equipmentId, checklistId: 21, title: 'Revisión anual', intervalMonths: 12, maxIntervalMonths: 14,
    lastDoneOn: new Date('2025-10-01'), nextDueAt: new Date('2026-10-01T10:00:00Z'), active: true, proposeQuote: false, ...mas });
  T = {
    maintenancePlan: [plan(PLAN, A, CLI, INST), plan(PLAN_B, B, CLI_B, INST_B), plan(DE_ANTES, A, CLI, null, { proposeQuote: true }), plan(TRIMESTRAL, A, CLI, INST, { intervalMonths: 3, lastDoneOn: null })],
    teamMember: [{ id: ANA, merchantId: A, name: 'Ana', status: 'active' }, { id: BAJA, merchantId: A, name: 'Luis', status: 'suspended' }, { id: DE_B, merchantId: B, name: 'De B', status: 'active' }],
    job: [], customerEvent: [], parteTrabajo: [], auditLog: [],
  };
});

test('SCRUM-2198am F1 · apagado no existe para nadie; encendido, solo el administrador', async () => {
  const ver = (quien) => pedir('GET', `/planes/${PLAN}/historial`, undefined, quien);
  for (const pide of [(q) => apuntar({}, q), (q) => deshacer(1, q), ver]) {
    for (const rol of ['admin', 'tecnico']) assert.deepEqual(no(await pide({ de: APAGADA, rol })), [404, 'not_found'], rol);
    assert.equal((await pide({ rol: 'tecnico' })).status, 403);
  }
  assert.deepEqual(escrito, []);
  assert.equal((await apuntar()).status, 201, 'CONTROL');
  assert.equal((await ver({})).status, 200, 'CONTROL');
});

test('SCRUM-2198am F2 · plan, técnico y lo apuntado son de la misma empresa; un recordatorio de los de antes no es una revisión', async () => {
  for (const id of [PLAN_B, DE_ANTES, 999]) {
    assert.deepEqual(no(await apuntar({}, {}, id)), [404, 'not_found'], `plan ${id}`);
    assert.deepEqual(no(await pedir('GET', `/planes/${id}/historial`)), [404, 'not_found'], `historial ${id}`);
  }
  assert.deepEqual(no(await apuntar({ doneById: DE_B })), [400, 'invalid_assignee']);
  assert.ok(!escrito.length, '🔴 algo rechazado ha escrito');
  const { id } = (await apuntar({}, { de: B }, PLAN_B).then(() => apuntar({ doneById: DE_B }, { de: B }, PLAN_B))).cuerpo.revision;
  assert.deepEqual(no(await deshacer(id, {}, PLAN_B)), [404, 'not_found']);
  assert.deepEqual(no(await deshacer(id)), [404, 'not_found'], '🔴 la de otro plan');
  // Datos rotos de B que apuntan al plan y al cliente de A.
  T.customerEvent.push({ ...T.customerEvent[0], id: 5000, customerId: CLI, meta: { ...T.customerEvent[0].meta, planId: PLAN } });
  T.job.push(trabajo({ merchantId: B, maintenanceCompletedOn: new Date('2026-12-20') }));
  assert.deepEqual((await historial()).done, [], '🔴 el historial enseña lo de otra empresa');
  assert.equal((await apuntar({ doneById: BAJA })).status, 201, 'la hizo quien ya no está');
});

test('SCRUM-2198am F3 · mueve el plan como una firmada, dice de dónde sale y no crea nada más', async () => {
  const r = await apuntar();
  const { id, recordedAt, ...revision } = r.cuerpo.revision;
  assert.equal(r.status, 201);
  assert.ok(recordedAt);
  assert.deepEqual(revision, { planId: PLAN, origin: 'remote', doneOn: '2026-12-10', doneBy: { kind: 'member', id: ANA, name: 'Ana' }, note: 'Batería al 80 %', signed: false, jobId: null });
  assert.deepEqual(fechas(), ['2026-12-10', '2027-12-10T11:00:00.000Z']);
  assert.deepEqual([r.cuerpo.plan.lastDoneOn, r.cuerpo.plan.nextDueOn, r.cuerpo.plan.limitOn, r.cuerpo.plan.pastLimit], ['2026-12-10', '2027-12-10', '2028-02-10', false]);
  assert.deepEqual([...escrito].sort(), ['auditLog.create', 'customerEvent.create', 'maintenancePlan.updateMany'], '🔴 ha escrito algo más: ¿un trabajo, un parte, un aviso?');
  assert.deepEqual(globalThis.__waDryRunOutbox, [], '🔴 ha salido un WhatsApp');
  const [rastro] = T.auditLog;
  assert.deepEqual([rastro.action, rastro.entityType, rastro.entityId, rastro.merchantId, rastro.meta.revisionId], ['revision_de_fuera_apuntada', 'maintenance_plan', PLAN, A, id]);
  assert.deepEqual(rastro.meta, {
    revisionId: id, doneOn: '2026-12-10', how: 'remote',
    antes: { lastDoneOn: '2025-10-01', nextDueAt: '2026-10-01T10:00:00.000Z' }, despues: { nextDueAt: '2027-12-10T11:00:00.000Z' },
  }, '🔴 el rastro lleva algo más: ¿un nombre, la nota?');

  T.job.push(trabajo({ id: 650, status: 'cerrado', maintenanceDueOn: new Date('2025-10-01'), maintenanceCompletedOn: new Date('2025-10-01') }));
  const h = await historial();
  assert.deepEqual(h.done.map((x) => [x.origin, x.doneOn, x.signed, x.jobId, x.canUndo]), [['remote', '2026-12-10', false, null, true], ['visit', '2025-10-01', true, 650, false]]);
  assert.equal(h.lastDoneOn, '2026-12-10');
});

test('SCRUM-2198am F4 · fecha que existe y no es futura, de qué forma y quién, dicho y no olvidado', async () => {
  for (const mas of [{ doneOn: '2026-02-30' }, { doneOn: undefined }, { doneOn: '2026-12-10T10:00:00Z' }, { how: 'visit' }, { how: undefined }, { doneById: undefined }, { doneByName: 'Pedro' },
    { doneById: undefined, doneByName: '  ' }, { doneById: 'x' }, { note: 'x'.repeat(501) }, { claveEnvio: undefined }, { claveEnvio: 'corta' }]) {
    assert.deepEqual(no(await apuntar(mas)), [400, 'validation_error'], JSON.stringify(mas));
  }
  const futura = await apuntar({ doneOn: '2099-01-01' });
  assert.deepEqual([futura.status, futura.cuerpo.details], [400, { motivo: 'fecha_en_el_futuro', donde: 'doneOn' }]);
  assert.deepEqual(no(await apuntar({}, {}, 'abc')), [400, 'invalid_id']);
  assert.deepEqual(escrito, []);
  assert.deepEqual((await apuntar({ doneById: null, note: '  ' })).cuerpo.revision.doneBy, { kind: 'owner', id: null, name: null });
  assert.equal((await historial()).done[0].note, null);
  const otra = await apuntar({ how: 'paper', doneById: undefined, doneByName: ' Pedro ' }, {}, TRIMESTRAL);
  assert.deepEqual([otra.cuerpo.revision.origin, otra.cuerpo.revision.doneBy, otra.cuerpo.plan.nextDueOn], ['paper', { kind: 'other', id: null, name: 'Pedro' }, '2027-03-10']);
});

test('SCRUM-2198am F5 · el mismo envío otra vez no la apunta dos veces; la misma clave con otra cosa lo dice', async () => {
  const uno = await apuntar();
  const dos = await apuntar();
  assert.deepEqual([dos.status, dos.cuerpo], [200, uno.cuerpo]);
  for (const mas of [{ doneOn: '2026-12-11' }, { how: 'paper' }, { doneById: null }, { note: 'otra' }]) assert.deepEqual(no(await apuntar(mas)), [409, 'key_reused'], JSON.stringify(mas));
  T.teamMember[0].name = 'Ana María';
  assert.equal((await apuntar()).status, 200, 'cambiarle el nombre no la hace otra');
  assert.deepEqual([T.customerEvent.length, T.auditLog.length], [1, 1]);
});

test('SCRUM-2198am F6 · con visita abierta no; ni en un día que ya está contado; con el plan en pausa, sí y sigue en pausa', async () => {
  T.job.push(trabajo());
  const r = await apuntar();
  assert.deepEqual([r.status, r.cuerpo], [409, { error: 'visit_already_open', details: { jobId: 700, scheduledAt: null, dueOn: null } }]);
  T.job[0].status = 'terminado'; // a medias: a esa ya no va nadie
  for (const doneOn of ['2025-10-01', '2025-09-30']) {
    const antigua = await apuntar({ doneOn });
    assert.deepEqual([antigua.status, antigua.cuerpo], [409, { error: 'later_revision_exists', details: { lastDoneOn: '2025-10-01' } }], doneOn);
  }
  assert.deepEqual([escrito, fechas()], [[], COMO_ESTABA]);
  T.maintenancePlan[0].active = false;
  assert.equal((await apuntar()).status, 201);
  assert.equal(T.maintenancePlan[0].active, false);
});

test('SCRUM-2198am F7 · deshacer deja las dos fechas como estaban, con su rastro, y su envío ya no la revive', async () => {
  const { id } = (await apuntar()).cuerpo.revision;
  const r = await deshacer(id);
  assert.deepEqual([r.status, r.cuerpo.plan.lastDoneOn, r.cuerpo.plan.nextDueOn], [200, '2025-10-01', '2026-10-01']);
  assert.deepEqual(fechas(), COMO_ESTABA);
  assert.deepEqual((await historial()).done, []);
  assert.deepEqual(T.auditLog.map((a) => a.action), ['revision_de_fuera_apuntada', 'revision_de_fuera_deshecha']);
  assert.equal((await deshacer(id)).status, 200, 'pedirlo otra vez no falla');
  assert.deepEqual(no(await apuntar()), [409, 'already_undone']);
  assert.deepEqual([T.auditLog.length, fechas()], [2, COMO_ESTABA]);
  assert.equal((await apuntar({ claveEnvio: 'clave-0002' })).status, 201, 'con otro envío, sí');

  const primera = (await apuntar({}, {}, TRIMESTRAL)).cuerpo.revision.id; // no constaba ninguna
  assert.equal((await deshacer(primera, {}, TRIMESTRAL)).status, 200);
  assert.equal(fechas(TRIMESTRAL)[0], null, 'vuelve a no constar');
});

test('SCRUM-2198am F8 · con algo detrás no se deshace, y dice qué', async () => {
  const { id } = (await apuntar()).cuerpo.revision;
  const motivo = async () => {
    const [r, h] = [await deshacer(id), await historial()];
    assert.equal(h.done.find((x) => x.id === id).canUndo, r.status === 200, '🔴 el botón dice una cosa y la ruta otra');
    return [r.status, r.cuerpo.error, r.cuerpo.details?.motivo];
  };
  const quieto = structuredClone(T);
  const con = async (hacer) => { T = structuredClone(quieto); hacer(); const antes = fechas(); const m = await motivo(); assert.deepEqual(fechas(), antes, '🔴 ha movido el plan'); return m; };
  assert.deepEqual(await con(() => { T.maintenancePlan[0].lastDoneOn = new Date('2026-12-15'); }), [409, 'cannot_undo', 'revision_posterior']);
  // Firmada en YaQu el mismo día: el plan se queda con las mismas fechas, y solo el trabajo dice que hay otra.
  assert.deepEqual(await con(() => T.job.push(trabajo({ status: 'terminado', maintenanceCompletedOn: new Date('2026-12-10') }))), [409, 'cannot_undo', 'revision_posterior']);
  assert.deepEqual(await con(() => T.job.push(trabajo())), [409, 'cannot_undo', 'visita_abierta']);
  assert.deepEqual(await con(() => { T.maintenancePlan[0].nextDueAt = new Date('2027-11-01T11:00:00Z'); }), [409, 'cannot_undo', 'fecha_cambiada']);
  T = structuredClone(quieto);
  assert.equal((await deshacer(id)).status, 200, 'CONTROL');
});

test('SCRUM-2198am F9 · no sale en «Actividad reciente» del cliente, que la ve el técnico con su nota', async () => {
  const { listCustomerEvents } = moduloDeDist('../dist/modules/system/customerEvents.service.js');
  T.customerEvent.push({ id: 1, merchantId: A, customerId: CLI, type: 'quote_sent', title: 'Enviado' }, { id: 2, merchantId: A, customerId: CLI, type: 'nota', title: 'Privada' });
  await apuntar();
  assert.deepEqual((await listCustomerEvents(A, CLI)).map((e) => e.type), ['quote_sent']);
});

test('SCRUM-2198am F10 · un parte firmado antes y subido después no lleva el plan hacia atrás', async () => {
  const { firmarYCompletarRevision } = moduloDeDist('../dist/modules/jobs/domain/job.service.js');
  const base = dobleDeLaBase(doble); // en memoria: no hay base a la que conectarse
  const lista = {
    lista: { id: 21, nombre: 'Anual', version: 1, norma: null, fechaNorma: null, items: [{ id: 'red', seccion: 'Alimentación', texto: 'Llega corriente', ambito: 'instalacion' }] },
    instalacion: { id: INST, nombre: 'Central', ubicacion: null }, elementos: [], casillas: [{ puntoId: 'red', elementoId: null }],
    respuestas: [{ puntoId: 'red', elementoId: null, resultado: 'bien', nota: null, fotos: [] }], piezas: [],
  };
  T.job.push(trabajo({ status: 'terminado' }));
  T.parteTrabajo.push({ id: 1, merchantId: A, jobId: 700, firmadoTecnicoAt: new Date(), checklist: lista });
  await apuntar();
  const firmar = (firmadoEl) => base.$transaction((tx) => firmarYCompletarRevision(tx, { merchantId: A, jobId: 700, lista, firmadoEl: new Date(firmadoEl), zona: 'Europe/Madrid' }, async () => null));
  await firmar('2026-12-08T10:00:00Z');
  assert.equal(T.job[0].maintenanceCompletedOn.toISOString().slice(0, 10), '2026-12-08', 'su día consta en su trabajo');
  assert.equal(fechas()[0], '2026-12-10', '🔴 la última revisión ha ido hacia atrás');
  T.job[0].maintenanceCompletedOn = null;
  await firmar('2026-12-20T10:00:00Z');
  assert.deepEqual(fechas(), ['2026-12-20', '2027-12-20T11:00:00.000Z'], 'CONTROL: una posterior sí lo mueve');
});
