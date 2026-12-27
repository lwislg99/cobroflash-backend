// tests/scrum2198f-instalaciones-y-planes.test.mjs — SCRUM-2198f
//
// Instalaciones, detectores, planes de revisión y las tres listas de lo que vence, por la ruta REAL y con tablas de
// mentira CON ESTADO: el `where` se evalúa. Lo que decide el motor (el cerrojo, las fechas) va en
// `scrum2198f-postgres.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);
delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide el negocio del banco

export const MUTACIONES_QUE_ME_TUMBAN = [
  // ── la empresa ──
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'where: { merchantId, parentId: null }', a: 'where: { parentId: null }', cae: 'SCRUM-2198f F2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { id: datos.customerId, merchantId: req.merchantId }', a: 'where: { id: datos.customerId }', cae: 'SCRUM-2198f F2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { id: customerSiteId, merchantId, customerId }', a: 'where: { id: customerSiteId, merchantId }', cae: 'SCRUM-2198f F2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { id: customerSiteId, merchantId, customerId }', a: 'where: { id: customerSiteId, customerId }', cae: 'SCRUM-2198f F2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { id: parentId, merchantId: req.merchantId }', a: 'where: { id: parentId }', cae: 'SCRUM-2198f F2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'const laSuya = { id, merchantId: req.merchantId };', a: 'const laSuya = { id };', cae: 'SCRUM-2198f F2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { id: parentId, merchantId, customerId }', a: 'where: { id: parentId, merchantId }', cae: 'SCRUM-2198f F2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { id: equipmentId, merchantId }', a: 'where: { id: equipmentId }', cae: 'SCRUM-2198f F2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { id: checklistId, merchantId, archivedAt: null }', a: 'where: { id: checklistId, archivedAt: null }', cae: 'SCRUM-2198f F2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'const elSuyo = { id, merchantId: req.merchantId, ...SOLO_REVISIONES };', a: 'const elSuyo = { id, ...SOLO_REVISIONES };', cae: 'SCRUM-2198f F2' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'where: { merchantId, ...SOLO_REVISIONES }', a: 'where: { ...SOLO_REVISIONES }', cae: 'SCRUM-2198f F2' },
  // ── el interruptor y el rol ──
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.get('/revisiones', soloConMantenimientos, requireRole('admin'),", a: "router.get('/revisiones', requireRole('admin'), soloConMantenimientos,", cae: 'SCRUM-2198f F1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.put('/planes/:id', soloConMantenimientos, requireRole('admin'),", a: "router.put('/planes/:id', soloConMantenimientos,", cae: 'SCRUM-2198f F1' },
  // ── el árbol ──
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "if (parentId === id) throw noVale('padre_de_si_mismo', 'parentId');", a: '', cae: 'SCRUM-2198f F3' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "  if (await tx.equipment.count({ where: { merchantId, parentId: id } })) throw noVale('tiene_elementos', 'parentId');\n", a: '', cae: 'SCRUM-2198f F3' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "  if (!padre) throw noEncontrado('parent_not_found');\n  if (padre.parentId !== null) throw noVale('padre_es_un_elemento', 'parentId');\n", a: "  if (!padre) throw noEncontrado('parent_not_found');\n", cae: 'SCRUM-2198f F3' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "throw noVale('tiene_planes', 'parentId');", a: 'void 0;', cae: 'SCRUM-2198f F3' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: ', ...(padreId !== null && { customerSiteId: null }) }', a: ' }', cae: 'SCRUM-2198f F3' },
  // ── los planes ──
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '          proposeQuote: false, //', a: '          //', cae: 'SCRUM-2198f F4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'if (ya) return { plan: ya, nuevo: false };', a: '', cae: 'SCRUM-2198f F4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "throw noVale('no_es_instalacion', 'equipmentId');", a: 'void 0;', cae: 'SCRUM-2198f F4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'const elSuyo = { id, merchantId: req.merchantId, ...SOLO_REVISIONES };', a: 'const elSuyo = { id, merchantId: req.merchantId };', cae: 'SCRUM-2198f F5' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '      const { intervalMonths, maxIntervalMonths } = { ...actual, ...cambios };\n      exigirTope(intervalMonths, maxIntervalMonths);\n', a: '', cae: 'SCRUM-2198f F5' },
  // ── lo que vence ──
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: "!p.active ? 'en_pausa' : ", a: '', cae: 'SCRUM-2198f F6' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'const hoy = diaNaturalEn(ahora, zona);', a: 'const hoy = ahora.toISOString().slice(0, 10);', cae: 'SCRUM-2198f F6' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'p.nextDueAt < desdeHoy', a: 'p.nextDueAt < ahora', cae: 'SCRUM-2198f F6' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'p.nextDueAt < mesQueViene', a: 'p.nextDueAt <= ahora', cae: 'SCRUM-2198f F6' },
  { fichero: 'src/modules/maintenance/domain/agendaRevisiones.ts', de: '.getTime() + MEDIO_DIA_MS)', a: '.getTime())', cae: 'SCRUM-2198f F6' },
  { fichero: 'src/modules/maintenance/domain/agendaRevisiones.ts', de: 'Math.min(d, new Date(Date.UTC(anio, mes, 0)).getUTCDate())', a: 'd', cae: 'SCRUM-2198f F7' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'filas.slice((n - 1) * POR_PAGINA, n * POR_PAGINA)', a: 'filas.slice(0, POR_PAGINA)', cae: 'SCRUM-2198f F6' },
];

const A = 7, B = 8, APAGADA = 9;
let T, zonas;
const cumple = (v, c) => {
  if (c === null || typeof c !== 'object') return v === c;
  return Object.entries(c).every(([op, x]) => ({ in: () => x.includes(v), not: () => v !== x, lt: () => v < x, gte: () => v >= x, gt: () => v > x })[op]());
};
const casa = (f, where) => Object.entries(where).every(([k, c]) => c === undefined || cumple(f[k], c));
const elige = (f, select) => f && Object.fromEntries(Object.keys(select).map((k) => [k, k === 'customer' ? { name: T.customer.find((c) => c.id === f.customerId).name } : f[k]]));
const DEFECTO = {
  equipment: { customerSiteId: null, parentId: null, brand: null, modelName: null, serialNumber: null, installedOn: null, warrantyUntil: null, location: null, contractRef: null, externalRef: null },
  maintenancePlan: { proposeQuote: true, active: true, equipmentId: null, checklistId: null, maxIntervalMonths: null, lastDoneOn: null },
};
const poner = (tabla, data) => {
  const f = { id: Math.max(0, ...Object.values(T).flat().map((x) => x.id)) + 1, ...DEFECTO[tabla], ...Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)) };
  T[tabla].push(f);
  return f;
};
const doble = {
  'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', timezone: zonas[where.id] ?? null, flags: where.id === APAGADA ? {} : { MAINTENANCE_ENABLED: true } }),
  'equipment.groupBy': ({ where }) => {
    const n = new Map();
    for (const f of T.equipment.filter((x) => casa(x, where))) n.set(f.parentId, (n.get(f.parentId) ?? 0) + 1);
    return [...n].map(([parentId, _all]) => ({ parentId, _count: { _all } }));
  },
};
for (const tabla of ['customer', 'customerSite', 'equipment', 'maintenanceChecklist', 'maintenancePlan']) {
  const suyas = (where) => T[tabla].filter((f) => casa(f, where));
  doble[`${tabla}.findFirst`] = ({ where, select }) => elige(suyas(where)[0], select) ?? null;
  doble[`${tabla}.findMany`] = ({ where, select, orderBy, take = Infinity, skip = 0 }) => {
    const filas = suyas(where);
    if (Array.isArray(orderBy)) filas.sort((x, y) => x.nextDueAt - y.nextDueAt || x.id - y.id);
    return filas.slice(skip, skip + take).map((f) => elige(f, select));
  };
  doble[`${tabla}.count`] = ({ where }) => suyas(where).length;
  doble[`${tabla}.create`] = ({ data, select }) => elige(poner(tabla, data), select);
  doble[`${tabla}.updateMany`] = ({ where, data }) => {
    const filas = suyas(where);
    for (const f of filas) for (const [k, v] of Object.entries(data)) if (v !== undefined) f[k] = v;
    return { count: filas.length };
  };
}
inyectarBase(doble);
const router = moduloDeDist('../dist/modules/maintenance/app/routes/maintenance.routes.js').default;
const { sumarMeses, venceElDia } = moduloDeDist('../dist/modules/maintenance/domain/agendaRevisiones.js');
const { listaDeRevisiones } = moduloDeDist('../dist/modules/maintenance/domain/filtrosDeMantenimiento.js');
const agenda = (instante, pagina = 1, mas = {}) => listaDeRevisiones(A, new Date(instante), { orden: 'vence', pagina, ...mas });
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
/** Lo que se contesta a un «no»: estado, código y motivo. */
const no = async (...a) => { const r = await pedir(...a); return [r.status, r.cuerpo.error, r.cuerpo.details?.motivo]; };
const MAL = [400, 'validation_error', undefined];
const motivo = (m) => [400, 'validation_error', m];

const CLI = 1, CLI2 = 2, CLI_B = 3, SITIO = 11, SITIO2 = 12, SITIO_B = 13, ANUAL = 21, TRIM = 22, LISTA_B = 23, ARCHIVADA = 24, INST = 31, DET = 32, INST2 = 33, INST_B = 34, INST_CLI2 = 35;
test.beforeEach(() => {
  zonas = {};
  const lista = (id, merchantId, name, intervalMonths, maxIntervalMonths, archivedAt = null) => ({ id, merchantId, name, intervalMonths, maxIntervalMonths, archivedAt });
  const eq = (id, merchantId, customerId, name, mas = {}) => ({ id, merchantId, customerId, type: 'alarma', name, ...DEFECTO.equipment, ...mas });
  T = {
    customer: [{ id: CLI, merchantId: A, name: 'Bar Sol' }, { id: CLI2, merchantId: A, name: 'Bar Luna' }, { id: CLI_B, merchantId: B, name: 'De B' }],
    // El 14 es un dato roto a propósito: dice ser del cliente de A y es de B. Solo lo para mirar la empresa.
    customerSite: [[SITIO, A, CLI], [SITIO2, A, CLI2], [SITIO_B, B, CLI_B], [14, B, CLI]].map(([id, merchantId, customerId]) => ({ id, merchantId, customerId, name: `Sitio ${id}`, address: null, city: null })),
    maintenanceChecklist: [lista(ANUAL, A, 'Anual', 12, 14), lista(TRIM, A, 'Trimestral', 3, 4), lista(LISTA_B, B, 'De B', 12, 14), lista(ARCHIVADA, A, 'Vieja', 12, 14, new Date(0))],
    equipment: [eq(INST, A, CLI, 'Central', { customerSiteId: SITIO }), eq(DET, A, CLI, 'Detector 1', { parentId: INST, type: 'detector' }), eq(INST2, A, CLI, 'Otra central'), eq(INST_B, B, CLI_B, 'De B'), eq(INST_CLI2, A, CLI2, 'De Luna')],
    maintenancePlan: [],
  };
});
const plan = (mas = {}) => poner('maintenancePlan', { merchantId: A, customerId: CLI, equipmentId: INST, checklistId: ANUAL, title: 'Anual', intervalMonths: 12, maxIntervalMonths: 14, nextDueAt: venceElDia('2027-01-10', 'Europe/Madrid'), proposeQuote: false, ...mas });
const DETECTOR = { type: 'detector', name: 'Detector' };
const TODAS = (idPlan) => [
  ['GET', '/instalaciones'], ['GET', `/instalaciones/${INST}`], ['POST', '/instalaciones', { customerId: CLI, type: 'alarma', name: 'Nueva' }],
  ['POST', `/instalaciones/${INST}/elementos`, DETECTOR], ['PUT', `/instalaciones/${INST}`, { name: 'x' }],
  ['POST', '/planes', { equipmentId: INST2, checklistId: ANUAL, nextDueOn: '2027-01-10' }], ['PUT', `/planes/${idPlan}`, { active: false }], ['GET', '/revisiones'],
];

test('SCRUM-2198f F1 · apagado no existe para nadie; encendido, solo el administrador', async () => {
  const { id } = plan();
  const antes = structuredClone(T);
  for (const [metodo, ruta, cuerpo] of TODAS(id)) {
    for (const rol of ['admin', 'tecnico']) assert.deepEqual(await no(metodo, ruta, cuerpo, { de: APAGADA, rol }), [404, 'not_found', undefined], `${metodo} ${ruta} apagado, ${rol}`);
    assert.equal((await pedir(metodo, ruta, cuerpo, { rol: 'tecnico' })).status, 403, `${metodo} ${ruta} como técnico`);
  }
  assert.deepEqual(T, antes);
  for (const [metodo, ruta, cuerpo] of TODAS(id)) assert.ok([200, 201].includes((await pedir(metodo, ruta, cuerpo)).status), `CONTROL: ${metodo} ${ruta} como admin`);
});

test('SCRUM-2198f F2 · cliente, sitio, instalación, lista y plan son de la misma empresa, y el sitio y el padre del mismo cliente', async () => {
  const { id } = plan();
  const deB = plan({ merchantId: B, customerId: CLI_B, equipmentId: INST_B, checklistId: LISTA_B, title: 'De B' });
  const antes = structuredClone(T);
  assert.deepEqual((await pedir('GET', '/instalaciones', null, { de: B })).cuerpo.instalaciones.map((i) => i.id), [INST_B]);
  assert.deepEqual((await pedir('GET', '/revisiones', null, { de: B })).cuerpo.revisiones.map((r) => r.id), [deB.id]);
  const alta = { type: 'alarma', name: 'x' };
  for (const [esperado, ...peticion] of [
    ['customer_not_found', 'POST', '/instalaciones', { ...alta, customerId: CLI_B }],
    ['site_not_found', 'POST', '/instalaciones', { ...alta, customerId: CLI, customerSiteId: SITIO_B }],
    ['site_not_found', 'POST', '/instalaciones', { ...alta, customerId: CLI, customerSiteId: 14 }],
    ['site_not_found', 'POST', '/instalaciones', { ...alta, customerId: CLI, customerSiteId: SITIO2 }],
    ['site_not_found', 'PUT', `/instalaciones/${INST}`, { customerSiteId: SITIO2 }],
    ['not_found', 'GET', `/instalaciones/${INST_B}`, null],
    ['not_found', 'PUT', `/instalaciones/${INST_B}`, { name: 'Mía' }],
    ['not_found', 'POST', `/instalaciones/${INST_B}/elementos`, DETECTOR],
    ['parent_not_found', 'PUT', `/instalaciones/${INST2}`, { parentId: INST_B }],
    ['parent_not_found', 'PUT', `/instalaciones/${INST2}`, { parentId: INST_CLI2 }],
    ['installation_not_found', 'POST', '/planes', { equipmentId: INST_B, checklistId: ANUAL, nextDueOn: '2027-01-10' }],
    ['checklist_not_found', 'POST', '/planes', { equipmentId: INST, checklistId: LISTA_B, nextDueOn: '2027-01-10' }],
    ['checklist_not_found', 'POST', '/planes', { equipmentId: INST, checklistId: ARCHIVADA, nextDueOn: '2027-01-10' }],
    ['not_found', 'PUT', `/planes/${deB.id}`, { active: false }],
  ]) assert.deepEqual(await no(...peticion), [404, esperado, undefined], JSON.stringify(peticion));
  assert.deepEqual(T, antes, '🔴 algo rechazado ha escrito');
  assert.equal((await pedir('PUT', `/planes/${id}`, { active: false })).status, 200, 'CONTROL: el suyo sí');
});

test('SCRUM-2198f F3 · los detectores cuelgan de su instalación, un solo nivel y sin ciclos', async () => {
  const alta = await pedir('POST', '/instalaciones', { customerId: CLI, customerSiteId: SITIO, type: 'alarma', name: ' Almacén ', contractRef: 'C-9', installedOn: '2024-02-29' });
  assert.deepEqual([alta.status, alta.cuerpo.name, alta.cuerpo.customerName, alta.cuerpo.site.name, alta.cuerpo.contractRef, alta.cuerpo.installedOn, alta.cuerpo.elements, alta.cuerpo.plans],
    [201, 'Almacén', 'Bar Sol', `Sitio ${SITIO}`, 'C-9', '2024-02-29', [], []]);
  const det = await pedir('POST', `/instalaciones/${INST}/elementos`, { ...DETECTOR, location: 'Pasillo' });
  assert.deepEqual([det.status, det.cuerpo.parentId, det.cuerpo.customerId, det.cuerpo.location], [201, INST, CLI, 'Pasillo']);
  const lista = (await pedir('GET', `/instalaciones?clientes=${CLI}`)).cuerpo;
  assert.deepEqual([lista.total, lista.instalaciones.map((i) => [i.id, i.elementCount])], [3, [[INST, 2], [INST2, 0], [alta.cuerpo.id, 0]]]);
  assert.deepEqual((await pedir('GET', `/instalaciones/${INST}`)).cuerpo.elements.map((e) => e.id), [DET, det.cuerpo.id]);

  const antes = structuredClone(T);
  assert.deepEqual(await no('PUT', `/instalaciones/${INST2}`, { parentId: INST2 }), motivo('padre_de_si_mismo'));
  assert.deepEqual(await no('PUT', `/instalaciones/${INST2}`, { parentId: DET }), motivo('padre_es_un_elemento'), 'nieto');
  assert.deepEqual(await no('PUT', `/instalaciones/${INST}`, { parentId: DET }), motivo('padre_es_un_elemento'), 'ciclo de dos');
  assert.deepEqual(await no('PUT', `/instalaciones/${INST}`, { parentId: INST2 }), motivo('tiene_elementos'));
  assert.deepEqual(await no('POST', `/instalaciones/${DET}/elementos`, DETECTOR), motivo('padre_es_un_elemento'));
  assert.deepEqual(await no('PUT', `/instalaciones/${DET}`, { customerSiteId: SITIO }), motivo('sitio_es_de_la_instalacion'));
  for (const cuerpo of [{}, { customerId: CLI2 }, { merchantId: B }, { externalRef: 'x' }, { name: '' }, { installedOn: '2025-02-30' }]) assert.deepEqual(await no('PUT', `/instalaciones/${INST}`, cuerpo), MAL, JSON.stringify(cuerpo));
  assert.deepEqual(await no('PUT', '/instalaciones/abc', { name: 'x' }), [400, 'invalid_id', undefined]);
  assert.deepEqual(T, antes);

  plan({ equipmentId: INST2 });
  assert.deepEqual(await no('PUT', `/instalaciones/${INST2}`, { parentId: INST }), motivo('tiene_planes'));
  // Mover: el detector pasa a la otra, y una instalación con sitio que pasa a colgar deja de tener el suyo.
  assert.equal((await pedir('PUT', `/instalaciones/${DET}`, { parentId: INST2 })).cuerpo.parentId, INST2);
  const colgada = (await pedir('PUT', `/instalaciones/${alta.cuerpo.id}`, { parentId: INST2 })).cuerpo;
  assert.deepEqual([colgada.parentId, colgada.customerSiteId], [INST2, null]);
  assert.equal((await pedir('PUT', `/instalaciones/${DET}`, { parentId: null })).cuerpo.parentId, null);
});

test('SCRUM-2198f F4 · un plan nace sin propuesta de presupuesto, con los plazos de su lista, y no se repite', async () => {
  const anual = await pedir('POST', '/planes', { equipmentId: INST, checklistId: ANUAL, lastDoneOn: '2026-01-31' });
  assert.deepEqual(anual, { status: 201, cuerpo: { id: anual.cuerpo.id, customerId: CLI, equipmentId: INST, checklistId: ANUAL, title: 'Anual', intervalMonths: 12, maxIntervalMonths: 14, active: true, lastDoneOn: '2026-01-31', nextDueOn: '2027-01-31', limitOn: '2027-03-31', pastLimit: false } });
  const trim = (await pedir('POST', '/planes', { equipmentId: INST, checklistId: TRIM, lastDoneOn: '2026-01-31' })).cuerpo;
  assert.deepEqual([trim.intervalMonths, trim.maxIntervalMonths, trim.nextDueOn, trim.limitOn], [3, 4, '2026-04-30', '2026-05-31']);
  assert.deepEqual(T.maintenancePlan.map((p) => p.proposeQuote), [false, false], '🔴 el aviso diario le haría un presupuesto');

  await pedir('PUT', `/planes/${anual.cuerpo.id}`, { active: false });
  const otra = await pedir('POST', '/planes', { equipmentId: INST, checklistId: ANUAL, nextDueOn: '2027-06-01' });
  assert.deepEqual([otra.status, otra.cuerpo.id, otra.cuerpo.active, T.maintenancePlan.length], [200, anual.cuerpo.id, false, 2]);

  const con = (mas) => no('POST', '/planes', { equipmentId: INST2, checklistId: ANUAL, ...mas });
  assert.deepEqual(await con({}), motivo('falta_fecha'));
  assert.deepEqual(await con({ lastDoneOn: '2090-01-01' }), motivo('ultima_en_el_futuro'));
  assert.deepEqual(await con({ nextDueOn: '2027-01-10', maxIntervalMonths: 6 }), motivo('maximo_menor_que_intervalo'));
  assert.deepEqual(await con({ nextDueOn: '2027-01-10', equipmentId: DET }), motivo('no_es_instalacion'));
  for (const mas of [{ nextDueOn: '2027-02-30' }, { nextDueOn: '10/01/2027' }, { nextDueOn: '2027-01-10', proposeQuote: true }]) assert.deepEqual(await con(mas), MAL, JSON.stringify(mas));
  assert.equal(T.maintenancePlan.length, 2);
});

test('SCRUM-2198f F5 · cambiar la fecha, pausar y reanudar; un plan de los de antes no se toca por aquí', async () => {
  const { id } = plan({ lastDoneOn: new Date('2026-01-10') });
  const poner1 = async (c) => (await pedir('PUT', `/planes/${id}`, c)).cuerpo;
  let r = await poner1({ nextDueOn: '2027-03-11' });
  assert.deepEqual([r.nextDueOn, r.limitOn, r.pastLimit, r.active, r.title], ['2027-03-11', '2027-03-10', true, true, 'Anual'], 'se avisa de que pasa del tope, no se impide');
  r = await poner1({ active: false });
  assert.deepEqual([r.active, r.nextDueOn], [false, '2027-03-11'], 'pausar no mueve la fecha');
  assert.equal((await poner1({ active: true })).active, true);
  const antes = structuredClone(T);
  assert.deepEqual(await no('PUT', `/planes/${id}`, { intervalMonths: 15 }), motivo('maximo_menor_que_intervalo'), 'contra el tope guardado');
  for (const c of [{}, { proposeQuote: true }, { nextDueOn: null }, { checklistId: TRIM }]) assert.deepEqual(await no('PUT', `/planes/${id}`, c), MAL, JSON.stringify(c));
  assert.deepEqual(T, antes);
  const viejo = plan({ equipmentId: null, checklistId: null, proposeQuote: true });
  assert.deepEqual(await no('PUT', `/planes/${viejo.id}`, { nextDueOn: '2026-01-01' }), [404, 'not_found', undefined]);
});

test('SCRUM-2198f F6 · vencida, este mes y próxima, cada una en su sitio con el día de España', async () => {
  const dias = ['2026-12-31', '2027-01-09', '2027-01-10', '2027-01-31', '2027-02-01', '2028-01-01'];
  for (const d of dias) plan({ nextDueAt: venceElDia(d, 'Europe/Madrid') });
  plan({ active: false });
  plan({ proposeQuote: true });
  plan({ equipmentId: null });
  const ver = async (instante, pagina = 1) => {
    const a = await agenda(instante, pagina);
    return [a.hoy, ...['vencidas', 'este_mes', 'proximas'].map((k) => a.revisiones.filter((r) => r.cuando === k).map((r) => r.nextDueOn))];
  };
  const el10 = ['2027-01-10', dias.slice(0, 2), dias.slice(2, 4), dias.slice(4)];
  assert.deepEqual(await ver('2027-01-09T23:30:00Z'), el10, 'en Madrid ya es día 10; en UTC todavía 9');
  assert.deepEqual(await ver('2027-01-10T22:59:59Z'), el10, 'a las 23:59 lo de hoy no ha vencido');
  assert.deepEqual(await ver('2027-01-10T23:00:00Z'), ['2027-01-11', dias.slice(0, 3), dias.slice(3, 4), dias.slice(4)]);
  assert.deepEqual(await ver('2026-12-31T23:30:00Z'), ['2027-01-01', dias.slice(0, 1), dias.slice(1, 4), dias.slice(4)], 'cambio de año');
  // La empresa pasa a Canarias: los días guardados siguen siendo los mismos.
  zonas[A] = 'Atlantic/Canary';
  assert.deepEqual(await ver('2027-01-10T12:00:00Z'), el10);
  zonas[A] = null;

  const [una] = (await agenda('2027-01-10T12:00:00Z')).revisiones;
  assert.deepEqual([una.installation.name, una.installation.customerName, una.installation.site.name], ['Central', 'Bar Sol', `Sitio ${SITIO}`]);

  for (let i = 0; i < 200; i++) plan({ nextDueAt: venceElDia('2026-06-01', 'Europe/Madrid') });
  const [p1, p2] = [await agenda('2027-01-10T12:00:00Z'), await agenda('2027-01-10T12:00:00Z', 2)];
  assert.deepEqual([p1.total, p1.totales, p1.revisiones.length, p2.revisiones.map((r) => r.nextDueOn)], [206, { vencidas: 202, este_mes: 2, proximas: 2, en_pausa: 1 }, 200, dias]);
  assert.deepEqual(await no('GET', '/revisiones?pagina=0'), MAL);
});

test('SCRUM-2198f F7 · sumar meses no se salta un mes corto', () => {
  for (const dia of ['2026-02-31', '2026-13-01', 'basura']) assert.throws(() => sumarMeses(dia, 1), /día inválido/, `🔴 «${dia}» no existe y se ha adivinado otra fecha`);
  assert.deepEqual([sumarMeses('2026-01-31', 1), sumarMeses('2028-01-31', 1), sumarMeses('2026-11-30', 3), sumarMeses('2026-12-15', 1), sumarMeses('2026-12-15', 12), sumarMeses('2024-02-29', 12)],
    ['2026-02-28', '2028-02-29', '2027-02-28', '2027-01-15', '2027-12-15', '2025-02-28']);
});
