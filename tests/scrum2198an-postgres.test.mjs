// tests/scrum2198an-postgres.test.mjs — SCRUM-2198an
//
// La factura de una cuota contra un Postgres DESECHABLE (`LIBRO_PG_URL`), por las rutas reales. Aquí va lo que solo decide el motor: que
// el segundo espere al primero y vuelva a mirar, y que un fallo a mitad se lleve también el número. Las reglas, en
// `scrum2198an-factura-de-la-cuota`. EMITE facturas: crea y borra sus empresas.
//
// La carrera se provoca: otra sesión tiene cogida la fila de la cuota, se lanzan las dos peticiones EN ORDEN, y no se suelta hasta ver
// en `pg_blocking_pids` que están esperando. Si no esperan, la prueba cae diciendo que no hubo carrera.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { reqDeSesion } from './_arnes-de-router.mjs';
import { abrirElCandado } from './_candado-de-la-cuota.mjs';

/** Se comprueban con un banco delante: sin `LIBRO_PG_URL` estas pruebas se saltan. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'ORDER BY id FOR UPDATE`', a: 'ORDER BY id`', cae: 'SCRUM-2198an P1' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: 'await tomarCerrojoDeSerie(tx, merchantId);', a: '', cae: 'SCRUM-2198an P3' },
  { fichero: 'src/modules/system/customerAdmin.ts', de: 'throw new InstalacionConFacturas();', a: 'void 0;', cae: 'SCRUM-2198an P5' },
];

const cargar = () => import('../dist/core/db/prisma.js');
const ruta = (cual) => import(`../dist/modules/${cual}.routes.js`).then((m) => (m.default.default ? m.default : m).default);
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

const dia = (f) => f.toISOString().slice(0, 10);
const haceMeses = (n) => { const h = new Date(); return new Date(Date.UTC(h.getUTCFullYear(), h.getUTCMonth() - n, 1)); };
let serie = 0;
/** Una empresa que factura, con una instalación y su cuota anual desde hace 30 meses: hay tres periodos que tocan. */
async function conCuota(hacer) {
  const { prisma } = await cargar();
  abrirElCandado();
  const [mantenimientos, facturas, clientes] = await Promise.all(['maintenance/app/routes/maintenance', 'system/app/routes/invoicesAdmin', 'system/app/routes/customersAdmin'].map(ruta));
  const alta = {
    name: 'QA 2198an', email: `qa-2198an-${process.pid}-${Date.now()}-${++serie}@test.local`, country: 'ES', llevaLibrosPorSii: false,
    flags: { MAINTENANCE_ENABLED: true, INVOICING_ES_ENABLED: true },
  };
  await withMerchant(prisma, alta, async ({ id: merchantId }) => {
    const { id: customerId } = await prisma.customer.create({ data: { merchantId, name: 'Bar Sol' } });
    const { id } = await prisma.equipment.create({ data: { merchantId, customerId, type: 'alarma', name: 'Central' } });
    await prisma.maintenanceFee.create({ data: { merchantId, equipmentId: id, lines: [{ concept: 'Cuota', qty: 1, price: 100, tax: 0.21 }], intervalMonths: 12, firstPeriodStart: haceMeses(30), billWhen: 'al_empezar' } });
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId })); next(); });
    app.use('/m', mantenimientos).use('/f', facturas).use('/c', clientes);
    const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
    const pedir = (method, path, cuerpo) => new Promise((ok, ko) => {
      const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path, method, agent: false, headers: { 'content-type': 'application/json' } }, (res) => {
        let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => ok({ status: res.statusCode, cuerpo: t && JSON.parse(t) }));
      });
      pet.on('error', ko);
      pet.end(cuerpo && JSON.stringify(cuerpo));
    });
    const CUOTA = `/m/instalaciones/${id}/cuota`;
    const ver = async () => (await pedir('GET', `${CUOTA}/periodos`)).cuerpo;
    /** Emite el periodo número `n`, con lo que se veía al llamar a `ver`. */
    const emitir = (vista, n) => pedir('POST', `${CUOTA}/facturar`, { periodStart: vista.periods[n].periodStart, periodEnd: vista.periods[n].periodEnd, total: vista.amount.total, updatedAt: vista.updatedAt });
    const guardar = async (cambios) => { const { fee } = (await pedir('GET', CUOTA)).cuerpo; return () => pedir('PUT', CUOTA, { ...fee, ...cambios }); };
    const quedan = async () => ({
      facturas: (await prisma.invoice.findMany({ where: { merchantId }, orderBy: { id: 'asc' }, select: { id: true, total: true } })).map((f) => [f.id, f.total.toFixed(2)]),
      siguiente: (await prisma.merchant.findUnique({ where: { id: merchantId }, select: { nextInvoiceNumber: true } })).nextInvoiceNumber,
      periodos: (await prisma.maintenanceFeePeriod.findMany({ where: { merchantId }, orderBy: { periodStart: 'asc' } })).map((p) => [dia(p.periodStart), dia(p.periodEnd), p.invoiceId]),
    });
    try { await hacer({ prisma, merchantId, customerId, id, pedir, ver, emitir, guardar, quedan }); } finally { await new Promise((ok) => srv.close(ok)); }
  });
}

/** Lanza las peticiones EN ESE ORDEN con la fila de la cuota cogida por otra sesión, y la suelta cuando las dos esperan. */
async function aLaVez(prisma, merchantId, ...peticiones) {
  let soltar; const suelto = new Promise((ok) => { soltar = ok; });
  let cogida; const pidListo = new Promise((ok) => { cogida = ok; });
  const reten = prisma.$transaction(async (tx) => {
    const [{ pid }] = await tx.$queryRaw`SELECT pg_backend_pid()::int AS pid`;
    await tx.$executeRaw`SELECT id FROM maintenance_fees WHERE merchant_id = ${merchantId}::int FOR UPDATE`;
    cogida(pid);
    await suelto;
  }, { timeout: 30000, maxWait: 10000 });
  const pid = await pidListo;
  /** Las que esperan detrás del retén, directamente o detrás de otra que espera. */
  const esperando = async () => (await prisma.$queryRaw`
    WITH RECURSIVE cola AS (
      SELECT pid FROM pg_stat_activity WHERE ${pid}::int = ANY(pg_blocking_pids(pid))
      UNION SELECT s.pid FROM pg_stat_activity s JOIN cola c ON c.pid = ANY(pg_blocking_pids(s.pid))
    ) SELECT count(*)::int AS n FROM cola`)[0].n;
  const lanzadas = [];
  let carrera = true;
  for (const pedir of peticiones) {
    lanzadas.push(pedir());
    const limite = Date.now() + 10000;
    while (carrera && (await esperando()) < lanzadas.length) { carrera = Date.now() < limite; await new Promise((ok) => setTimeout(ok, 20)); }
  }
  soltar();
  await reten;
  const contestan = await Promise.all(lanzadas);
  assert.ok(carrera, `🔴 NO HA HABIDO CARRERA: no esperaban las ${peticiones.length}. ${JSON.stringify(contestan)}`);
  return contestan;
}
const es = (r, estado, que) => { assert.equal(r.status, estado, `${que} ${JSON.stringify(r.cuerpo)}`); return r.cuerpo; };

test('SCRUM-2198an P1 · 🔴 dos personas a la vez: sale UNA factura, el contador sube uno, y la otra sabe cuál es',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conCuota(async ({ prisma, merchantId, ver, emitir, quedan }) => {
    const vista = await ver(), { siguiente } = await quedan();
    const [una, otra] = await aLaVez(prisma, merchantId, () => emitir(vista, 0), () => emitir(vista, 0));
    const { factura } = es(una, 201, 'la primera');
    assert.deepEqual([es(otra, 409, 'la segunda').error, otra.cuerpo.details.invoice.number], ['periodo_ya_facturado', factura.number]);
    const { periodStart, periodEnd } = vista.periods[0];
    assert.deepEqual(await quedan(), { facturas: [[factura.id, '121.00']], siguiente: siguiente + 1, periodos: [[periodStart, periodEnd, factura.id]] });
  }));

test('SCRUM-2198an P2 · 🔴 si falla después de coger el número, se deshace todo y el siguiente no deja hueco',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conCuota(async ({ prisma, merchantId, ver, emitir, quedan }) => {
    const vista = await ver(), antes = await quedan();
    // Una fila rota, de otra empresa y con el mismo comienzo: el índice único rechaza la del periodo, que se escribe tras crear la factura.
    const { id: feeId } = await prisma.maintenanceFee.findFirst({ where: { merchantId } });
    const rota = await prisma.maintenanceFeePeriod.create({ data: { merchantId: -1, feeId, periodStart: new Date(vista.periods[0].periodStart), periodEnd: new Date(vista.periods[0].periodEnd) } });
    try {
      es(await emitir(vista, 0), 500, 'con la fila rota');
      assert.deepEqual(await quedan(), antes);
      assert.equal(await prisma.auditLog.count({ where: { merchantId, action: 'factura_emitida' } }), 0);
    } finally { await prisma.maintenanceFeePeriod.delete({ where: { id: rota.id } }); }
    es(await emitir(vista, 0), 201, 'SUELO: sin ella, sale');
    assert.equal((await quedan()).siguiente, antes.siguiente + 1);
  }));

test('SCRUM-2198an P3 · 🔴 anular la de un periodo mientras se emite la de otro: salen las dos cosas, en los dos órdenes',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conCuota(async ({ prisma, merchantId, pedir, ver, emitir, quedan }) => {
    const anular = (id) => () => pedir('POST', `/f/${id}/annul`, { motivo: 'error_sin_operacion' });
    const vista = await ver();
    const una = es(await emitir(vista, 0), 201, 'la primera').factura;
    const [dos, anulada] = await aLaVez(prisma, merchantId, () => emitir(vista, 1), anular(una.id));
    es(anulada, 200, 'anular detrás');
    const deDos = es(dos, 201, 'emitir delante').factura;
    assert.deepEqual((await quedan()).periodos.map((p) => p[2]), [null, deDos.id]);

    const [otraAnulada, tres] = await aLaVez(prisma, merchantId, anular(deDos.id), () => emitir(vista, 0));
    es(otraAnulada, 200, 'anular delante');
    const deTres = es(tres, 201, 'emitir detrás: el periodo soltado, otra vez').factura;
    const { periodos, facturas } = await quedan();
    assert.deepEqual([periodos, facturas.length], [[[vista.periods[0].periodStart, vista.periods[0].periodEnd, deTres.id], [vista.periods[1].periodStart, vista.periods[1].periodEnd, null]], 3]);
  }));

test('SCRUM-2198an P4 · 🔴 cambiar la cuota mientras se emite: manda quien llega primero, y no sale una factura con lo que ya no es',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conCuota(async ({ prisma, merchantId, ver, emitir, guardar, quedan }) => {
    const antes = await quedan();
    let vista = await ver();
    const [cambiada, tarde] = await aLaVez(prisma, merchantId, await guardar({ lines: [{ concept: 'Cuota', qty: 1, price: 200, tax: 0.21 }] }), () => emitir(vista, 0));
    es(cambiada, 200, 'el precio nuevo');
    assert.equal(es(tarde, 409, 'con el precio viejo').error, 'cuota_cambiada');
    assert.deepEqual(await quedan(), antes);

    vista = await ver();
    const [emitida, ritmo] = await aLaVez(prisma, merchantId, () => emitir(vista, 1), await guardar({ intervalMonths: 3 }));
    const { factura } = es(emitida, 201, 'emitir delante');
    const { fee } = es(ritmo, 200, 'el intervalo nuevo detrás');
    const { periodos, facturas } = await quedan();
    assert.deepEqual(facturas, [[factura.id, '242.00']]);
    // El cambio ha visto la factura recién hecha: lo ya empezado se queda con sus fechas y lo nuevo cuenta desde el día siguiente.
    assert.deepEqual(periodos, [0, 1, 2].map((n) => [vista.periods[n].periodStart, vista.periods[n].periodEnd, n === 1 ? factura.id : null]));
    assert.equal(Date.parse(fee.firstPeriodStart) - Date.parse(vista.periods[2].periodEnd), 86_400_000);
  }));

test('SCRUM-2198an P5 · 🔴 borrar la instalación mientras se emite: con la factura hecha no se borra, y borrada no se factura',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conCuota(async ({ prisma, merchantId, customerId, id, pedir, ver, emitir, quedan }) => {
    const borrar = () => pedir('DELETE', `/c/${customerId}/equipos/${id}`);
    const vista = await ver();
    const [emitida, borrada] = await aLaVez(prisma, merchantId, () => emitir(vista, 0), borrar);
    const { factura } = es(emitida, 201, 'emitir delante');
    assert.equal(es(borrada, 409, 'borrar detrás').error, 'instalacion_con_facturas');
    assert.deepEqual([await prisma.equipment.count({ where: { merchantId } }), await prisma.maintenanceFee.count({ where: { merchantId } })], [1, 1]);

    es(await pedir('POST', `/f/${factura.id}/annul`, { motivo: 'error_sin_operacion' }), 200, 'anularla');
    const [ahora, tarde] = await aLaVez(prisma, merchantId, borrar, () => emitir(vista, 1));
    es(ahora, 204, 'borrar delante');
    es(tarde, 404, 'emitir detrás');
    const { facturas, periodos } = await quedan();
    assert.deepEqual([facturas.length, periodos], [1, []]);
  }));
