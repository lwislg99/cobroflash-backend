// tests/scrum2198ak-postgres.test.mjs — SCRUM-2198ak
//
// La cuota de una instalación contra un Postgres DESECHABLE (`LIBRO_PG_URL`), por la ruta real: dos a la vez, guardarla
// mientras se borra la instalación, y lo que se borra y se descarga de una empresa. Las reglas, en `scrum2198ak-servidor`.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { reqDeSesion } from './_arnes-de-router.mjs';

/** Se comprueban con un banco delante: sin `LIBRO_PG_URL` estas pruebas se saltan. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'AND merchant_id = ${merchantId}::int FOR KEY SHARE`;', a: 'AND merchant_id = ${merchantId}::int`;', cae: 'SCRUM-2198ak P2' },
  { fichero: 'src/modules/system/customerAdmin.ts', de: 'await tx.maintenanceFee.deleteMany(', a: 'void (', cae: 'SCRUM-2198ak P2' },
  { fichero: 'src/modules/maintenance/domain/cuotaDeInstalacion.ts', de: 'return { conflicto: actual };', a: 'void 0;', cae: 'SCRUM-2198ak P1' },
  { fichero: 'src/modules/system/domain/borradoMerchant.ts', de: "'maintenanceFeePeriod', 'maintenanceFee',", a: '', cae: 'SCRUM-2198ak P3' },
];

const cargar = () => import('../dist/core/db/prisma.js');
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

const CUOTA = {
  lines: [{ concept: 'Cuota de mantenimiento', qty: 1, price: 220.125, tax: 0.21 }], intervalMonths: 12, firstPeriodStart: '2027-01-01', billWhen: 'tras_revision',
  batteryIncluded: null, endsOn: null, updatedAt: null,
};
let serie = 0;
/** Una empresa con el interruptor encendido, su cliente y una instalación, y la ruta escuchando. */
async function conInstalacion(hacer) {
  const { prisma } = await cargar();
  const { default: router } = await import('../dist/modules/maintenance/app/routes/maintenance.routes.js').then((m) => (m.default.default ? m.default : m));
  const alta = { name: 'QA 2198ak', email: `qa-2198ak-${process.pid}-${Date.now()}-${++serie}@test.local`, country: 'ES', flags: { MAINTENANCE_ENABLED: true } };
  await withMerchant(prisma, alta, async ({ id: merchantId }) => {
    const { id: customerId } = await prisma.customer.create({ data: { merchantId, name: 'Bar Sol' } });
    const { id } = await prisma.equipment.create({ data: { merchantId, customerId, type: 'alarma', name: 'Central' } });
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId })); next(); });
    app.use('/admin/maintenance', router);
    const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
    const pedir = (method, cuerpo, consulta = '') => new Promise((ok, ko) => {
      const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/maintenance/instalaciones/${id}/cuota${consulta}`, method, agent: false, headers: { 'content-type': 'application/json' } }, (res) => {
        let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(t) }));
      });
      pet.on('error', ko);
      pet.end(cuerpo && JSON.stringify(cuerpo));
    });
    try { await hacer({ prisma, merchantId, customerId, id, pedir }); } finally { await new Promise((ok) => srv.close(ok)); }
  });
}
const DE = (merchantId) => ({ where: { merchantId } });

test('SCRUM-2198ak P1 · dos a la vez: la misma cuota se guarda una vez, y de dos distintas entra una y la otra se entera',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conInstalacion(async ({ prisma, merchantId, pedir }) => {
    const iguales = await Promise.all(Array.from({ length: 5 }, () => pedir('PUT', CUOTA)));
    assert.deepEqual(iguales.map((r) => r.status), [200, 200, 200, 200, 200]);
    assert.equal(new Set(iguales.map((r) => r.cuerpo.fee.updatedAt)).size, 1, 'se ha escrito más de una vez');
    const { fee } = iguales[0].cuerpo;
    assert.deepEqual({ ...fee, updatedAt: null }, CUOTA, 'vuelve lo que se mandó, con sus decimales y sus días');

    const distintas = await Promise.all([1, 3, 6].map((intervalMonths) => pedir('PUT', { ...CUOTA, intervalMonths, updatedAt: fee.updatedAt })));
    assert.deepEqual(distintas.map((r) => r.status).sort(), [200, 409, 409]);
    const gana = distintas.find((r) => r.status === 200).cuerpo.fee;
    for (const r of distintas.filter((x) => x.status === 409)) assert.deepEqual(r.cuerpo.details.fee, gana, 'a quien no entra se le dice cómo está ahora');
    assert.deepEqual((await pedir('GET')).cuerpo.fee, gana);
    assert.equal(await prisma.maintenanceFee.count(DE(merchantId)), 1);
  }));

test('SCRUM-2198ak P2 · guardar la cuota mientras se borra la instalación no deja una cuota suelta',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conInstalacion(async ({ prisma, merchantId, customerId, id, pedir }) => {
    const { desligarYBorrarEquipo } = await import('../dist/modules/system/customerAdmin.js').then((m) => (m.desligarYBorrarEquipo ? m : m.default));
    // Otra sesión sujeta las cuotas: la petición llega hasta escribirla, con la instalación ya sujeta, y ahí espera.
    let soltar; const espera = new Promise((ok) => { soltar = ok; });
    let sujeta; const lista = new Promise((ok) => { sujeta = ok; });
    const barrera = prisma.$transaction(async (tx) => { await tx.$executeRaw`LOCK TABLE maintenance_fees IN SHARE MODE`; sujeta(); await espera; }, { timeout: 15000 });
    await lista;
    const guardada = pedir('PUT', CUOTA);
    const parados = async (cuantos) => {
      for (let i = 0; i < 200; i++) {
        const [{ n }] = await prisma.$queryRaw`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
        if (n >= cuantos) return;
        await new Promise((ok) => setTimeout(ok, 20));
      }
      throw new Error(`🔴 CIEGO: no se han parado ${cuantos}`);
    };
    await parados(1);
    const borrada = prisma.$transaction((tx) => desligarYBorrarEquipo(tx, merchantId, customerId, id), { timeout: 15000 });
    await Promise.race([parados(2), borrada]); // con la fila sujeta, el borrado espera; sin sujetarla, ya ha terminado
    soltar();
    await barrera;
    assert.equal(await borrada, true);
    assert.equal((await guardada).status, 200);
    assert.deepEqual([await prisma.equipment.count(DE(merchantId)), await prisma.maintenanceFee.count(DE(merchantId))], [0, 0], 'queda una cuota de una instalación que ya no está');
    assert.equal((await pedir('PUT', CUOTA)).status, 404);
  }));

test('SCRUM-2198ak P3 · la empresa se borra con sus cuotas y sus periodos, y antes se los puede descargar',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conInstalacion(async ({ prisma, merchantId, pedir }) => {
    await pedir('PUT', CUOTA);
    const { id: feeId } = await prisma.maintenanceFee.findFirst(DE(merchantId));
    await prisma.maintenanceFeePeriod.create({ data: { merchantId, feeId, periodStart: new Date('2027-01-01'), periodEnd: new Date('2027-12-31') } });
    const { construirPaquete } = await import('../dist/modules/exports/domain/portabilidadCompleta.js').then((m) => (m.construirPaquete ? m : m.default));
    const paquete = JSON.stringify(await construirPaquete(prisma, merchantId), (_k, v) => (Buffer.isBuffer(v) || v?.type === 'Buffer' ? Buffer.from(v.data ?? v).toString('utf8') : v));
    assert.match(paquete, /Cuota de mantenimiento/);
    const { ORDEN_BORRADO_MERCHANT } = await import('../dist/modules/system/domain/borradoMerchant.js').then((m) => (m.ORDEN_BORRADO_MERCHANT ? m : m.default));
    for (const modelo of ORDEN_BORRADO_MERCHANT.filter((m) => m.startsWith('maintenanceFee'))) await prisma[modelo].deleteMany(DE(merchantId));
    assert.deepEqual([await prisma.maintenanceFee.count(DE(merchantId)), await prisma.maintenanceFeePeriod.count(DE(merchantId))], [0, 0]);
  }));

test('SCRUM-2198ak P4 · quitarla se lleva los periodos sin cobrar, y con uno facturado no se puede',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conInstalacion(async ({ prisma, merchantId, pedir }) => {
    const { fee } = (await pedir('PUT', CUOTA)).cuerpo;
    const { id: feeId } = await prisma.maintenanceFee.findFirst(DE(merchantId));
    const periodo = await prisma.maintenanceFeePeriod.create({ data: { merchantId, feeId, periodStart: new Date('2027-01-01'), periodEnd: new Date('2027-12-31'), closedAs: 'fuera_de_yaqu' } });
    const consulta = `?updatedAt=${encodeURIComponent(fee.updatedAt)}`;
    assert.deepEqual([(await pedir('DELETE', null, consulta)).status, await prisma.maintenanceFee.count(DE(merchantId))], [409, 1]);
    await prisma.maintenanceFeePeriod.update({ where: { id: periodo.id }, data: { closedAs: null } });
    assert.deepEqual((await pedir('DELETE', null, consulta)).cuerpo, { fee: null });
    assert.deepEqual([await prisma.maintenanceFee.count(DE(merchantId)), await prisma.maintenanceFeePeriod.count(DE(merchantId))], [0, 0]);
    assert.equal((await pedir('DELETE', null, consulta)).status, 200, 'repetirlo no falla');
  }));
