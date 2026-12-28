// tests/scrum2198ak-servidor.test.mjs — SCRUM-2198ak
//
// La cuota de una instalación por la ruta REAL, con tablas de mentira CON ESTADO: el `where` se evalúa. Lo que decide el
// motor (dos a la vez, guardar mientras se borra) va en `scrum2198ak-postgres.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);
delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide el negocio del banco

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.get('/instalaciones/:id/cuota', soloConMantenimientos, requireRole('admin'),", a: "router.get('/instalaciones/:id/cuota', soloConMantenimientos,", cae: 'SCRUM-2198ak A1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.put('/instalaciones/:id/cuota', soloConMantenimientos, requireRole('admin'),", a: "router.put('/instalaciones/:id/cuota', requireRole('admin'), soloConMantenimientos,", cae: 'SCRUM-2198ak A1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'const instalacion = await db.equipment.findFirst({ where: { id, merchantId }, select: { parentId: true } });', a: 'const instalacion = await db.equipment.findFirst({ where: { id }, select: { parentId: true } });', cae: 'SCRUM-2198ak A2' },
  { fichero: 'src/modules/maintenance/domain/cuotaDeInstalacion.ts', de: 'const fila = await db.maintenanceFee.findFirst({ where: { merchantId, equipmentId }', a: 'const fila = await db.maintenanceFee.findFirst({ where: { equipmentId }', cae: 'SCRUM-2198ak A2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "throw noVale('no_es_instalacion', 'id');", a: 'void 0;', cae: 'SCRUM-2198ak A2' },
  { fichero: 'src/modules/maintenance/domain/cuotaDeInstalacion.ts', de: 'if (actual && huella(actual) === huella(datos)) return { fee: actual };', a: '', cae: 'SCRUM-2198ak A3' },
  { fichero: 'src/modules/maintenance/domain/cuotaDeInstalacion.ts', de: 'return { conflicto: actual };', a: 'void 0;', cae: 'SCRUM-2198ak A3' },
  { fichero: 'src/modules/maintenance/domain/cuotaDeInstalacion.ts', de: '(updatedAt && new Date(updatedAt).toISOString())', a: '(updatedAt)', cae: 'SCRUM-2198ak A3' },
  { fichero: 'src/modules/maintenance/domain/cuotaDeInstalacion.ts', de: "refine(decimales(2), codigo('cantidad'))", a: 'refine(() => true)', cae: 'SCRUM-2198ak A4' },
  { fichero: 'src/modules/maintenance/domain/cuotaDeInstalacion.ts', de: "invalidTipoIva(v) === null", a: 'true || invalidTipoIva(v) === null', cae: 'SCRUM-2198ak A4' },
  { fichero: 'src/modules/maintenance/domain/cuotaDeInstalacion.ts', de: 'suma + l.qty * l.price', a: 'suma + l.price', cae: 'SCRUM-2198ak A4' },
  { fichero: 'src/modules/maintenance/domain/cuotaDeInstalacion.ts', de: 'c.endsOn >= c.firstPeriodStart', a: 'true', cae: 'SCRUM-2198ak A4' },
  { fichero: 'src/modules/maintenance/domain/cuotaDeInstalacion.ts', de: 'if (cobrados > 0) return { conPeriodos: true };', a: '', cae: 'SCRUM-2198ak A5' },
  { fichero: 'src/modules/maintenance/domain/cuotaDeInstalacion.ts', de: '{ closedAs: { not: null } }', a: '{ invoiceId: { not: null } }', cae: 'SCRUM-2198ak A5' },
  { fichero: 'src/modules/maintenance/domain/cuotaDeInstalacion.ts', de: 'return { conflicto: cuotaParaFuera(fila) };', a: 'void 0;', cae: 'SCRUM-2198ak A5' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "throw noVale('tiene_cuota', 'parentId');", a: 'void 0;', cae: 'SCRUM-2198ak A6' },
  { fichero: 'src/modules/system/customerAdmin.ts', de: 'await tx.maintenanceFeePeriod.deleteMany(', a: 'void (', cae: 'SCRUM-2198ak A7' },
  { fichero: 'src/modules/system/domain/borradoMerchant.ts', de: "'maintenanceFeePeriod', 'maintenanceFee',", a: "'maintenanceFee', 'maintenanceFeePeriod',", cae: 'SCRUM-2198ak A7' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'conCuota.has(r.id) || ', a: '', cae: 'SCRUM-2198ak A8' },
];

const A = 7, B = 8, APAGADA = 9;
const INST = 31, DET = 32, INST2 = 33, INST_B = 34;
let T, reloj, escrituras;
const cumple = (v, c) => (c === null || typeof c !== 'object' ? v === c
  : Object.entries(c).every(([op, x]) => ({ in: () => x.includes(v), not: () => v !== x })[op]()));
const casa = (f, where = {}) => Object.entries(where).every(([k, c]) => (k === 'OR' ? c.some((w) => casa(f, w)) : c === undefined || cumple(f[k], c)));
const elige = (f, select) => (f && select ? Object.fromEntries(Object.keys(select).map((k) => [k, k === 'customer' ? { name: 'Bar Sol' } : f[k]])) : f);
const doble = {
  'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', timezone: null, flags: where.id === APAGADA ? {} : { MAINTENANCE_ENABLED: true } }),
  $executeRaw: () => 1, // el cerrojo de la empresa y la fila sujeta: los comprueba la prueba con Postgres
};
for (const tabla of ['equipment', 'maintenanceFee', 'maintenanceFeePeriod', 'maintenancePlan', 'customer', 'job', 'parteTrabajo', 'albaran', 'customerSite']) {
  const suyas = (where) => T[tabla].filter((f) => casa(f, where));
  doble[`${tabla}.findFirst`] = ({ where, select }) => elige(suyas(where)[0], select) ?? null;
  doble[`${tabla}.findMany`] = ({ where, select }) => suyas(where).map((f) => elige(f, select));
  doble[`${tabla}.count`] = ({ where }) => suyas(where).length;
  doble[`${tabla}.create`] = ({ data, select }) => { escrituras++; const f = { id: T[tabla].length + 1, ...structuredClone(data), updatedAt: new Date(reloj += 1000) }; T[tabla].push(f); return elige(f, select); };
  doble[`${tabla}.updateMany`] = ({ where, data }) => { escrituras++; const s = suyas(where); s.forEach((f) => Object.assign(f, structuredClone(data), { updatedAt: new Date(reloj += 1000) })); return { count: s.length }; };
  doble[`${tabla}.deleteMany`] = ({ where }) => { escrituras++; const s = suyas(where); T[tabla] = T[tabla].filter((f) => !s.includes(f)); return { count: s.length }; };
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
      const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/maintenance${ruta}`, method: metodo, agent: false, headers: { 'content-type': 'application/json' } }, (res) => {
        const trozos = [];
        res.on('data', (c) => trozos.push(c));
        res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
      });
      pet.on('error', ko);
      pet.end(cuerpo && JSON.stringify(cuerpo));
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}
const DE = (id) => `/instalaciones/${id}/cuota`;
const quitar = (id, updatedAt, o) => pedir('DELETE', `${DE(id)}?updatedAt=${encodeURIComponent(updatedAt)}`, null, o);
const CUOTA = {
  lines: [{ concept: 'Cuota de mantenimiento', qty: 1, price: 220, tax: 0.21 }], intervalMonths: 12, firstPeriodStart: '2027-01-01', billWhen: 'al_empezar',
  batteryIncluded: true, endsOn: null, updatedAt: null,
};

test.beforeEach(() => {
  reloj = Date.UTC(2027, 0, 1);
  escrituras = 0;
  const eq = (id, merchantId, parentId = null) => ({ id, merchantId, customerId: merchantId, customerSiteId: null, parentId, type: 'alarma', name: `Nº ${id}`, location: null, contractRef: null, externalRef: null, brand: null, modelName: null, serialNumber: null, installedOn: null, warrantyUntil: null });
  T = { equipment: [eq(INST, A), eq(DET, A, INST), eq(INST2, A), eq(INST_B, B)], maintenanceFee: [], maintenanceFeePeriod: [], maintenancePlan: [], job: [], parteTrabajo: [], albaran: [], customerSite: [], customer: [{ id: A, merchantId: A, name: 'Bar Sol' }, { id: B, merchantId: B, name: 'De B' }] };
});

test('SCRUM-2198ak A1 · apagado no existe para nadie; encendido, los precios son solo del administrador y no salen en la ficha', async () => {
  const puesta = (await pedir('PUT', DE(INST), CUOTA)).cuerpo.fee;
  const PRECIOS = /220|Cuota/;
  assert.match(JSON.stringify(puesta), PRECIOS);
  const antes = structuredClone(T);
  for (const llamar of [(o) => pedir('GET', DE(INST), null, o), (o) => pedir('PUT', DE(INST), CUOTA, o), (o) => quitar(INST, puesta.updatedAt, o)]) {
    for (const rol of ['admin', 'tecnico']) { const r = await llamar({ de: APAGADA, rol }); assert.deepEqual([r.status, r.cuerpo], [404, { error: 'not_found' }]); }
    const r = await llamar({ rol: 'tecnico' });
    assert.equal(r.status, 403);
    assert.doesNotMatch(JSON.stringify(r.cuerpo), PRECIOS);
  }
  assert.deepEqual(T, antes);
  assert.doesNotMatch(JSON.stringify((await pedir('GET', `/instalaciones/${INST}`)).cuerpo), PRECIOS, 'la ficha no lleva la cuota');
});

test('SCRUM-2198ak A2 · la de otra empresa no existe, y un detector no lleva cuota', async () => {
  // Un dato roto a propósito: dice ser de B y cuelga de la instalación de A. Solo lo para mirar la empresa.
  T.maintenanceFee.push({ ...CUOTA, id: 9, merchantId: B, equipmentId: INST, firstPeriodStart: null, updatedAt: new Date(0) });
  assert.deepEqual((await pedir('GET', DE(INST))).cuerpo, { fee: null });
  for (const r of [await pedir('GET', DE(INST_B)), await pedir('PUT', DE(INST_B), CUOTA), await quitar(INST_B, new Date(0).toISOString())]) assert.deepEqual([r.status, r.cuerpo], [404, { error: 'not_found' }]);
  for (const r of [await pedir('GET', DE(DET)), await pedir('PUT', DE(DET), CUOTA)]) assert.deepEqual([r.status, r.cuerpo.details.motivo], [400, 'no_es_instalacion']);
  assert.equal(escrituras, 0);
});

test('SCRUM-2198ak A3 · poner, repetir, cambiar, y no pisar lo que ha guardado otra persona', async () => {
  assert.deepEqual((await pedir('GET', DE(INST))).cuerpo, { fee: null });
  const uno = (await pedir('PUT', DE(INST), CUOTA)).cuerpo.fee;
  assert.deepEqual({ ...uno, updatedAt: null }, CUOTA, 'vuelve lo que se mandó, con sus días');
  assert.ok(T.maintenanceFee[0].firstPeriodStart instanceof Date);
  assert.deepEqual([T.maintenanceFee[0].merchantId, T.maintenanceFee[0].equipmentId], [A, INST]);

  // El reintento de lo mismo, con la versión vieja: ni error ni otra escritura. Y Postgres devuelve las claves del JSON en otro orden.
  T.maintenanceFee[0].lines = T.maintenanceFee[0].lines.map(({ concept, qty, price, tax }) => ({ tax, qty, price, concept }));
  const otraVez = await pedir('PUT', DE(INST), CUOTA);
  assert.deepEqual([otraVez.status, otraVez.cuerpo.fee.updatedAt, escrituras], [200, uno.updatedAt, 1]);

  const dos = (await pedir('PUT', DE(INST), { ...CUOTA, intervalMonths: 1, updatedAt: uno.updatedAt.replace('.000Z', 'Z') })).cuerpo.fee; // el mismo instante, escrito de otra forma
  assert.equal(dos.intervalMonths, 1);
  const pisada = await pedir('PUT', DE(INST), { ...CUOTA, intervalMonths: 3, updatedAt: uno.updatedAt });
  assert.deepEqual([pisada.status, pisada.cuerpo], [409, { error: 'version_conflict', details: { fee: dos } }]);
  const creada = await pedir('PUT', DE(INST), { ...CUOTA, intervalMonths: 3 });
  assert.equal(creada.status, 409, 'quien creía que no había cuota tampoco la pisa');
  const quitadaPorOtro = await pedir('PUT', DE(INST2), { ...CUOTA, updatedAt: uno.updatedAt });
  assert.deepEqual([quitadaPorOtro.status, quitadaPorOtro.cuerpo.details], [409, { fee: null }]);
  assert.deepEqual([T.maintenanceFee.length, T.maintenanceFee[0].intervalMonths, escrituras], [1, 1, 2]);
});

test('SCRUM-2198ak A4 · lo que no vale se dice con su motivo y su sitio, y no se guarda', async () => {
  const con = (mas) => ({ ...CUOTA, lines: [CUOTA.lines[0], { ...CUOTA.lines[0], ...mas }] });
  const sin = (k) => { const { [k]: _, ...c } = CUOTA; return c; };
  for (const [motivo, donde, cuerpo] of [
    ['falta_concepto', 'lines.1.concept', con({ concept: '  ' })],
    ['cantidad', 'lines.1.qty', con({ qty: 0 })], ['cantidad', 'lines.1.qty', con({ qty: -1 })], ['cantidad', 'lines.1.qty', con({ qty: 1.005 })], ['cantidad', 'lines.1.qty', con({ qty: '1' })],
    ['precio', 'lines.1.price', con({ price: -1 })], ['precio', 'lines.1.price', con({ price: 1.00001 })], ['precio', 'lines.1.price', con({ price: null })],
    ['iva', 'lines.1.tax', con({ tax: 21 })], ['iva', 'lines.1.tax', con({ tax: 0.16 })],
    ['conceptos', 'lines', { ...CUOTA, lines: [] }], ['conceptos', 'lines', sin('lines')], ['conceptos', 'lines.1', con({ total: 5 })],
    ['demasiados_conceptos', 'lines', { ...CUOTA, lines: Array(51).fill(CUOTA.lines[0]) }],
    ['cada_cuanto', 'intervalMonths', { ...CUOTA, intervalMonths: 0 }], ['cada_cuanto', 'intervalMonths', { ...CUOTA, intervalMonths: 61 }], ['cada_cuanto', 'intervalMonths', sin('intervalMonths')],
    ['desde', 'firstPeriodStart', { ...CUOTA, firstPeriodStart: '2027-02-30' }], ['desde', 'firstPeriodStart', sin('firstPeriodStart')],
    ['cuando', 'billWhen', sin('billWhen')], ['cuando', 'billWhen', { ...CUOTA, billWhen: 'siempre' }],
    ['bateria', 'batteryIncluded', sin('batteryIncluded')], ['hasta', 'endsOn', sin('endsOn')], ['version', 'updatedAt', sin('updatedAt')],
    ['hasta_antes', 'endsOn', { ...CUOTA, endsOn: '2026-12-31' }],
    ['total_alto', 'lines', { ...CUOTA, lines: [{ ...CUOTA.lines[0], qty: 2, price: 3750000.01 }] }],
  ]) {
    const r = await pedir('PUT', DE(INST), cuerpo);
    assert.deepEqual([r.status, r.cuerpo], [400, { error: 'validation_error', details: { motivo, donde } }], `${motivo} · ${donde}`);
  }
  assert.equal(escrituras, 0);
  const justa = await pedir('PUT', DE(INST), { ...CUOTA, endsOn: CUOTA.firstPeriodStart, firstPeriodStart: '2027-01-01', lines: [{ concept: ' x ', qty: 0.01, price: 0.1234, tax: 0 }, { ...CUOTA.lines[0], price: 0 }] });
  assert.deepEqual([justa.status, justa.cuerpo.fee.lines[0]], [200, { concept: 'x', qty: 0.01, price: 0.1234, tax: 0 }], 'CONTROL: lo que está en el límite sí');
});

test('SCRUM-2198ak A5 · quitarla: no la que otra persona ha cambiado, ni la que tiene periodos facturados o cerrados', async () => {
  const uno = (await pedir('PUT', DE(INST), CUOTA)).cuerpo.fee;
  const dos = (await pedir('PUT', DE(INST), { ...CUOTA, intervalMonths: 1, updatedAt: uno.updatedAt })).cuerpo.fee;
  assert.deepEqual((await quitar(INST, uno.updatedAt)).cuerpo, { error: 'version_conflict', details: { fee: dos } });
  assert.equal((await pedir('DELETE', DE(INST))).cuerpo.details.motivo, 'version');
  const feeId = T.maintenanceFee[0].id;
  for (const cobrado of [{ invoiceId: 5, closedAs: null }, { invoiceId: null, closedAs: 'fuera_de_yaqu' }]) {
    T.maintenanceFeePeriod = [{ id: 1, merchantId: A, feeId, ...cobrado }];
    const r = await quitar(INST, dos.updatedAt);
    assert.deepEqual([r.status, r.cuerpo, T.maintenanceFee.length], [409, { error: 'fee_has_periods' }, 1]);
  }
  T.maintenanceFeePeriod = [{ id: 1, merchantId: A, feeId, invoiceId: null, closedAs: null }, { id: 2, merchantId: B, feeId, invoiceId: null, closedAs: null }];
  assert.deepEqual((await quitar(INST, dos.updatedAt)).cuerpo, { fee: null });
  assert.deepEqual([T.maintenanceFee, T.maintenanceFeePeriod.map((p) => p.id)], [[], [2]]);
  assert.deepEqual((await quitar(INST, dos.updatedAt)).status, 200, 'repetirlo no falla');
});

test('SCRUM-2198ak A6 · una instalación con cuota no pasa a ser detector de otra', async () => {
  await pedir('PUT', DE(INST2), CUOTA);
  const r = await pedir('PUT', `/instalaciones/${INST2}`, { parentId: INST });
  assert.deepEqual([r.status, r.cuerpo.details], [400, { motivo: 'tiene_cuota', donde: 'parentId' }]);
  T.maintenanceFee = [];
  assert.equal((await pedir('PUT', `/instalaciones/${INST2}`, { parentId: INST })).status, 200, 'CONTROL: sin cuota sí pasa');
});

test('SCRUM-2198ak A7 · al borrar la instalación se va su cuota con sus periodos; y la empresa borra los periodos antes', async () => {
  const { desligarYBorrarEquipo } = moduloDeDist('../dist/modules/system/customerAdmin.js');
  const { ORDEN_BORRADO_MERCHANT } = moduloDeDist('../dist/modules/system/domain/borradoMerchant.js');
  const cuota = (id, merchantId, equipmentId) => ({ id, merchantId, equipmentId });
  T.maintenanceFee = [cuota(1, A, INST), cuota(2, A, INST2), cuota(3, B, INST)];
  T.maintenanceFeePeriod = [1, 2, 3].map((n) => ({ id: n, merchantId: n === 3 ? B : A, feeId: n }));
  const tx = new Proxy({}, { get: (_t, tabla) => new Proxy({}, { get: (_x, op) => async (args) => (doble[`${tabla}.${op}`] ?? (() => ({ count: 0 })))(args) }) });
  assert.equal(await desligarYBorrarEquipo(tx, A, A, INST), true);
  assert.deepEqual([T.maintenanceFee.map((f) => f.id), T.maintenanceFeePeriod.map((p) => p.id)], [[2, 3], [2, 3]]);
  const orden = ['maintenanceFeePeriod', 'maintenanceFee', 'equipment'];
  assert.deepEqual(ORDEN_BORRADO_MERCHANT.filter((m) => orden.includes(m)), orden);
});

test('SCRUM-2198ak A8 · deshacer una importación no se lleva una instalación con la cuota puesta', async () => {
  const { previaDeDeshacer } = moduloDeDist('../dist/modules/maintenance/domain/importarInstalaciones.js');
  const nace = new Date(0);
  for (const id of [INST, INST2]) Object.assign(T.equipment.find((e) => e.id === id), { importLote: 'L', createdAt: nace, updatedAt: nace });
  T.equipment = T.equipment.filter((e) => e.id !== DET);
  T.maintenanceFee = [{ id: 1, merchantId: A, equipmentId: INST2 }, { id: 2, merchantId: B, equipmentId: INST }];
  const { prisma } = moduloDeDist('../dist/core/db/prisma.js');
  const previa = await previaDeDeshacer(prisma, A, 'L');
  assert.deepEqual([previa.seQuitan.map((i) => i.id), previa.seQuedan.map(({ id, motivos }) => [id, motivos])], [[INST], [[INST2, ['editada']]]]);
});
