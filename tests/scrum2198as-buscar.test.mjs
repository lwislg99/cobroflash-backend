// tests/scrum2198as-buscar.test.mjs — SCRUM-2198as · buscar por nº de abonado, nº de serie o dirección, y ver las alarmas sin fecha
//
// Las rutas de verdad con tablas de mentira que evalúan el `where`. Datos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

delete process.env.MAINTENANCE_ENABLED;
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: "f.externalRef?.startsWith(REFERENCIA_NUESTRA) ? '' : f.externalRef ?? ''", a: "''", cae: 'SCRUM-2198as S1' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: "f.externalRef?.startsWith(REFERENCIA_NUESTRA) ? '' : f.externalRef ?? ''", a: "f.externalRef ?? ''", cae: 'SCRUM-2198as S2' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: "f.serialNumber ?? '', ", a: '', cae: 'SCRUM-2198as S1' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: "f.location ?? '', ", a: '', cae: 'SCRUM-2198as S1' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: "suSitio?.address ?? '', ", a: '', cae: 'SCRUM-2198as S1' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: '!conRevision.has(i.id)', a: 'true', cae: 'SCRUM-2198as S3' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'const sinFecha = opciones.estado.splice(ESTADO.indexOf(\'sin_fecha\'), 1)[0].n;', a: 'const sinFecha = 0;', cae: 'SCRUM-2198as S3' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: '...(sinFecha > 0 && { sinFecha })', a: 'sinFecha', cae: 'SCRUM-2198as S4' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: "(f.vence !== '' || !(puesto.desde || puesto.hasta)) && ", a: '', cae: 'SCRUM-2198as S4' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: "f.plan ? [codigo(f.tecnicos ? 'con' : 'sin')] : []", a: "[codigo(f.tecnicos ? 'con' : 'sin')]", cae: 'SCRUM-2198as S4' },
];

const A = 7, B = 8;
let T;
const cumple = (v, c) => (c === null || typeof c !== 'object' ? v === c : Object.entries(c).every(([op, x]) => ({ in: () => x.includes(v), not: () => v !== x })[op]()));
const casa = (f, w) => Object.entries(w).every(([k, c]) => c === undefined || cumple(f[k], c));
const doble = {
  'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', timezone: null, flags: { MAINTENANCE_ENABLED: true } }),
  'equipment.groupBy': () => [],
};
for (const t of ['customerSite', 'equipment', 'maintenanceChecklist', 'maintenancePlan', 'maintenanceFee', 'teamMember', 'job']) {
  doble[`${t}.findMany`] = ({ where, select }) => T[t].filter((f) => casa(f, where)).map((f) => Object.fromEntries(Object.keys(select).map((k) => [k, k === 'customer' ? T.customer.find((c) => c.id === f.customerId) : k === 'assignees' ? [] : f[k] ?? null])));
}
inyectarBase(doble);
const express = createRequire(import.meta.url)('express');
const app = express();
app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: A })); next(); });
app.use('/admin/maintenance', moduloDeDist('../dist/modules/maintenance/app/routes/maintenance.routes.js').default);
const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
test.after(() => { srv.closeAllConnections(); srv.close(); });
const pedir = (ruta) => new Promise((ok, ko) => {
  http.get({ host: '127.0.0.1', port: srv.address().port, path: `/admin/maintenance${ruta}`, agent: false }, (res) => {
    let d = '';
    res.setEncoding('utf8').on('data', (t) => { d += t; }).on('end', () => { try { assert.equal(res.statusCode, 200, `🔴 ${ruta}: ${d}`); ok(JSON.parse(d)); } catch (e) { ko(e); } });
  }).on('error', ko);
});
const NUESTRA = `yaqu:${'ab12'.repeat(8)}`;
test.beforeEach(() => {
  const eq = (id, name, mas = {}) => ({ id, merchantId: A, customerId: 1, type: 'Alarma', name, parentId: null, ...mas });
  const plan = (id, equipmentId, mas = {}) => ({ id, merchantId: A, customerId: 1, equipmentId, checklistId: 21, title: 'Revisión', intervalMonths: 12, maxIntervalMonths: null, lastDoneOn: null, nextDueAt: new Date('2090-03-10T11:00:00Z'), active: true, proposeQuote: false, ...mas });
  T = {
    customer: [{ id: 1, merchantId: A, name: 'Bar Sol', billingCity: 'Getafe' }, { id: 3, merchantId: B, name: 'De B', billingCity: null }],
    customerSite: [{ id: 11, merchantId: A, name: 'Local', city: 'Getafe', address: 'Avenida Añil 12' }, { id: 13, merchantId: B, name: 'De B', city: null, address: 'Avenida Añil 13' }],
    maintenanceChecklist: [{ id: 21, merchantId: A, name: 'Anual' }], teamMember: [], job: [], maintenanceFee: [],
    equipment: [
      eq(31, 'Barra', { customerSiteId: 11, externalRef: 'AB-90210', serialNumber: 'SN-Ñ77' }),
      eq(32, 'Cocina', { location: 'Plaza del Ébano 4', externalRef: NUESTRA }),
      eq(33, 'Terraza'),
      eq(35, 'PIR', { parentId: 31, type: 'detector', serialNumber: 'DET-1' }),
      eq(36, 'De B', { merchantId: B, customerId: 3, customerSiteId: 13, externalRef: 'AB-90211' }),
    ],
    maintenancePlan: [plan(41, 31), plan(42, 32)],
  };
});
const porInstalaciones = async (q) => (await pedir(`/instalaciones?q=${encodeURIComponent(q)}`)).instalaciones.map((i) => i.id);
const porRevisiones = async (q) => (await pedir(`/revisiones/buscar?q=${encodeURIComponent(q)}`)).revisiones.map((r) => r.id);

test('SCRUM-2198as S1 · 🔴 se encuentra por nº de abonado, nº de serie y dirección, igual en las dos listas', async () => {
  for (const [q, instalaciones, revisiones] of [['ab-90210', [31], [41]], ['90210', [31], [41]], ['sn-n77', [31], [41]], ['avenida anil', [31], [41]], ['ebano', [32], [42]], ['bar sol', [31, 32, 33], [41, 42]]]) {
    assert.deepEqual([await porInstalaciones(q), await porRevisiones(q)], [instalaciones, revisiones], q);
  }
});

test('SCRUM-2198as S2 · la referencia que pone YaQu no se busca: nadie la ve. Ni lo de otra empresa, ni lo de un detector', async () => {
  for (const q of ['yaqu:', 'ab12', 'AB-90211', 'DET-1']) assert.deepEqual([await porInstalaciones(q), await porRevisiones(q)], [[], []], q);
});

test('SCRUM-2198as S3 · 🔴 una alarma sin revisión se cuenta y se puede ver; sin pedirla, la lista es la de siempre', async () => {
  const de = await pedir('/revisiones/buscar');
  assert.deepEqual([de.revisiones.map((r) => r.id), de.total, de.sinFecha], [[41, 42], 2, 1]);
  assert.deepEqual(de.opciones.clientes.map((o) => [o.valor, o.n]), [['1', 2]], '🔴 se cuentan en los demás filtros sin haberlas pedido');
  const r = await pedir('/revisiones/buscar?estado=sin_fecha');
  assert.deepEqual([r.total, r.sinFecha, r.opciones.estado.map((o) => o.valor)], [1, 1, ['pasa_del_maximo', 'vencida', 'a_punto', 'mas_adelante', 'en_pausa']]);
  const [f] = r.revisiones;
  assert.deepEqual([f.id, f.equipmentId, f.customerId, f.estado, f.nextDueOn, f.title, f.openVisit, f.technicians, f.city], [null, 33, 1, 'sin_fecha', null, '', null, [], 'Getafe']);
  assert.deepEqual([f.installation.name, f.installation.customerName], ['Terraza', 'Bar Sol']);
  // Con más estados, van detrás de las que tienen fecha.
  assert.deepEqual((await pedir('/revisiones/buscar?estado=mas_adelante,sin_fecha')).revisiones.map((x) => x.equipmentId), [31, 32, 33]);
  // En pausa tiene su fecha: no es una alarma sin revisión. Un recordatorio de presupuesto no es una revisión.
  T.maintenancePlan.push({ ...T.maintenancePlan[0], id: 43, equipmentId: 33, active: false });
  assert.equal((await pedir('/revisiones/buscar')).sinFecha, undefined);
  T.maintenancePlan[2].proposeQuote = true;
  assert.equal((await pedir('/revisiones/buscar')).sinFecha, 1);
});

test('SCRUM-2198as S4 · sin ninguna sin fecha la respuesta es la de antes, y las fechas y la visita no las sacan', async () => {
  for (const c of ['desde=2026-01-01', 'hasta=2099-01-01', 'visita=sin', 'visita=con', 'q=barra']) assert.equal((await pedir('/revisiones/buscar?estado=sin_fecha&' + c)).total, 0, c);
  assert.equal((await pedir('/revisiones/buscar?estado=sin_fecha&q=terraza&clientes=1')).total, 1);
  T.equipment = T.equipment.filter((e) => e.id !== 33);
  assert.deepEqual(Object.keys(await pedir('/revisiones/buscar')), ['hoy', 'porPagina', 'total', 'revisiones', 'opciones']);
});
