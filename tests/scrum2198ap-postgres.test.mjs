// tests/scrum2198ap-postgres.test.mjs — SCRUM-2198ap
//
// Las cuotas del Excel contra un Postgres DESECHABLE (`LIBRO_PG_URL`), por la ruta real: varias importaciones a la vez no duplican, una
// instalación que se borra entre medias, un fallo a mitad, deshacer mientras se factura, y 2.500 filas. Las reglas, en
// `scrum2198ap-cuotas-del-excel`. Todos los datos son inventados.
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
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'while (!(await sujetarInstalaciones(tx, merchantId, cotejado.completan.map((c) => c.equipmentId)))) cotejado', a: 'if (false as boolean) cotejado', cae: 'SCRUM-2198ap P2' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'ORDER BY id FOR KEY SHARE`', a: 'ORDER BY id`', cae: 'SCRUM-2198ap P2' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '  await sujetarCuotasDelLote(tx, merchantId, lote);\n', a: '', cae: 'SCRUM-2198ap P4' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'equipmentId, importLote, createdAt: alta, ', a: 'equipmentId, importLote, ', cae: 'SCRUM-2198ap P1' },
];

const cargar = () => import('../dist/core/db/prisma.js');
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });
const CUOTA = { conIva: true, iva: 0.21, meses: 12, cuando: 'al_empezar', hasta: null };
const b64 = (...filas) => Buffer.from(filas.join('\n'), 'utf8').toString('base64');
const DOS = b64('Cliente;Alarma;Cuota;Conexión central;Facturado hasta', 'Bar Sol;Barra;121;;30/06/2026', 'Bar Sol;Nueva;100,07;36,30;31/12/2026');
let serie = 0;

/** Una empresa con el interruptor encendido, un cliente con su instalación «Barra», y la ruta escuchando. */
async function conEmpresa(hacer) {
  const { prisma } = await cargar();
  const { default: router } = await import('../dist/modules/maintenance/app/routes/maintenance.routes.js').then((m) => (m.default.default ? m.default : m));
  const alta = { name: 'QA 2198ap', email: `qa-2198ap-${process.pid}-${Date.now()}-${++serie}@test.local`, country: 'ES', flags: { MAINTENANCE_ENABLED: true } };
  await withMerchant(prisma, alta, async ({ id: merchantId }) => {
    const { id: customerId } = await prisma.customer.create({ data: { merchantId, name: 'Bar Sol' } });
    const barra = await prisma.equipment.create({ data: { merchantId, customerId, type: 'alarma', name: 'Barra' } });
    const app = express();
    app.use(express.json({ limit: '2mb' })); // el tope de verdad (`app.ts`)
    app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId })); next(); });
    app.use('/admin/maintenance', router);
    const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
    const pedir = (method, ruta, cuerpo) => new Promise((ok, ko) => {
      const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/maintenance/import${ruta}`, method, agent: false, headers: { 'content-type': 'application/json' } }, (res) => {
        const trozos = [];
        res.on('data', (c) => trozos.push(c));
        res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
      });
      pet.on('error', ko);
      pet.end(cuerpo && JSON.stringify(cuerpo));
    });
    const mirar = async (fichero) => {
      const r = await pedir('POST', '/analizar', { fichero, cuota: CUOTA });
      assert.equal(r.status, 200, JSON.stringify(r.cuerpo));
      return { v: r.cuerpo, crear: () => pedir('POST', '/ejecutar', { fichero, cuota: CUOTA, mapeo: r.cuerpo.mapeo, huella: r.cuerpo.huella }) };
    };
    const suyo = { where: { merchantId } };
    const cuotas = () => prisma.maintenanceFee.findMany({ ...suyo, orderBy: { equipmentId: 'asc' } });
    try { await hacer({ prisma, merchantId, customerId, barra, pedir, mirar, suyo, cuotas }); } finally { await new Promise((ok) => srv.close(ok)); }
  });
}

test('SCRUM-2198ap P1 · tres a la vez ponen cada cuota una vez, igual que en la vista previa, y nacen sin tocar',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, barra, pedir, mirar, suyo, cuotas }) => {
  const { v, crear } = await mirar(DOS);
  assert.deepEqual([v.crear.cuotas, v.crear.cuotasEnLasQueYaEstan], [2, 1]);
  const tres = await Promise.all([crear(), crear(), crear()]);
  assert.deepEqual(tres.map((r) => [r.status, r.cuerpo.creado.cuotas]).sort((x, y) => y[1] - x[1]), [[200, 2], [200, 0], [200, 0]]);
  const { lote } = tres.find((r) => r.cuerpo.lote).cuerpo;
  const puestas = await cuotas();
  assert.deepEqual(puestas.map((c) => [c.equipmentId === barra.id, c.lines, c.intervalMonths, c.firstPeriodStart.toISOString().slice(0, 10), c.billWhen, c.batteryIncluded, c.endsOn, c.importLote]),
    v.filas.filter((f) => f.cuota).map(({ estado, cuota: c }) => [estado === 'completar', c.lines, c.intervalMonths, c.firstPeriodStart, c.billWhen, c.batteryIncluded, c.endsOn, lote]));
  assert.ok(puestas.every((c) => +c.createdAt === +c.updatedAt), '🔴 parecen cambiadas por alguien nada más nacer');
  assert.deepEqual((await prisma.equipment.findFirst({ where: { id: barra.id } })), barra, '🔴 ha tocado la que ya estaba');
  const [suyoLote] = (await pedir('GET', '/lotes')).cuerpo.lotes;
  assert.deepEqual([suyoLote.lote, suyoLote.instalaciones, suyoLote.cuotas], [lote, 1, 2]);
  const r = (await pedir('POST', `/lote/${lote}/deshacer`)).cuerpo;
  assert.deepEqual([r.seQuitan.length, r.cuotas.seQuitan.length, await prisma.maintenanceFee.count(suyo), await prisma.equipment.count(suyo)], [1, 2, 0, 1]);
}));

test('SCRUM-2198ap P2 · la instalación que se iba a completar se borra entre medias: se vuelve a mirar, y no queda una cuota de nadie',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, merchantId, barra, mirar, cuotas }) => {
  const { crear } = await mirar(DOS);
  let importando;
  await prisma.$transaction(async (tx) => {
    await tx.equipment.deleteMany({ where: { id: barra.id } }); // como la borra la ficha del cliente: sin el cerrojo de la empresa
    importando = crear();
    await Promise.race([importando, new Promise((ok) => setTimeout(ok, 1500))]);
  }, { timeout: 15000 });
  const r = await importando;
  assert.deepEqual([r.status, r.cuerpo.creado?.instalaciones, r.cuerpo.creado?.cuotasEnLasQueYaEstan], [200, 2, 0]);
  const vivas = new Set((await prisma.equipment.findMany({ where: { merchantId } })).map((e) => e.id));
  assert.deepEqual((await cuotas()).map((c) => vivas.has(c.equipmentId)), [true, true], '🔴 cuota de una instalación que ya no está');
}));

test('SCRUM-2198ap P3 · si la base no admite una cuota no queda nada: ni instalaciones, ni las otras cuotas',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, merchantId, mirar, suyo }) => {
  const { crear } = await mirar(DOS);
  await prisma.$executeRawUnsafe(`ALTER TABLE maintenance_fees ADD CONSTRAINT qa_2198ap CHECK (merchant_id <> ${merchantId} OR first_period_start <> '2026-07-01') NOT VALID`);
  try {
    assert.deepEqual([(await crear()).status, await prisma.equipment.count(suyo), await prisma.maintenanceFee.count(suyo)], [500, 1, 0]);
  } finally { await prisma.$executeRawUnsafe('ALTER TABLE maintenance_fees DROP CONSTRAINT qa_2198ap'); }
  assert.equal((await crear()).cuerpo.creado.cuotas, 2, 'y después entra entero');
}));

test('SCRUM-2198ap P4 · deshacer mientras alguien factura un periodo: espera, y esa cuota se queda',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, merchantId, barra, pedir, mirar, cuotas }) => {
  const { lote } = (await (await mirar(DOS)).crear()).cuerpo;
  const suya = (await cuotas()).find((c) => c.equipmentId === barra.id);
  let deshaciendo;
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT id FROM maintenance_fees WHERE id = ${suya.id}::int FOR UPDATE`; // como quien escribe un periodo
    await tx.maintenanceFeePeriod.create({ data: { merchantId, feeId: suya.id, periodStart: new Date('2026-07-01'), periodEnd: new Date('2027-06-30'), invoiceId: 1 } });
    deshaciendo = pedir('POST', `/lote/${lote}/deshacer`);
    await Promise.race([deshaciendo, new Promise((ok) => setTimeout(ok, 1500))]);
  }, { timeout: 15000 });
  const r = await deshaciendo;
  assert.deepEqual([r.status, r.cuerpo.cuotas.seQuedan.map((x) => [x.name, x.motivos])], [200, [['Barra', ['cuota_facturada']]]]);
  assert.deepEqual([(await cuotas()).map((c) => c.id), await prisma.maintenanceFeePeriod.count({ where: { merchantId } })], [[suya.id], 1], '🔴 ha quitado una cuota con algo facturado');
}));

test('SCRUM-2198ap P5 · 2.500 filas con su cuota, la mitad en instalaciones que ya están, caben en los 5 s',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, (t) => conEmpresa(async ({ prisma, merchantId, customerId, pedir, mirar, suyo }) => {
  await prisma.equipment.createMany({ data: Array.from({ length: 1250 }, (_, i) => ({ merchantId, customerId, type: 'alarma', name: `Alarma ${i}` })) });
  const reloj = async (que, f) => { const t0 = performance.now(); const r = await f(); t.diagnostic(`${que}: ${Math.round(performance.now() - t0)} ms`); return r; };
  const fichero = b64('Cliente;Alarma;Cuota;Conexión central;Facturado hasta', ...Array.from({ length: 2499 }, (_, i) => `Bar Sol;Alarma ${i};${100 + (i % 97)},${String(i % 100).padStart(2, '0')};12,${String((i * 7) % 100).padStart(2, '0')};30/06/2026`));
  const { v, crear } = await reloj('analizar', () => mirar(fichero));
  assert.deepEqual([v.crear.instalaciones, v.crear.cuotas, v.crear.cuotasEnLasQueYaEstan], [1249, 2499, 1250]);
  const r = await reloj('ejecutar', crear);
  assert.deepEqual([r.status, await prisma.maintenanceFee.count(suyo)], [200, 2499], JSON.stringify(r.cuerpo).slice(0, 200));
  const fuera = await reloj('deshacer', () => pedir('POST', `/lote/${r.cuerpo.lote}/deshacer`));
  assert.deepEqual([fuera.cuerpo.cuotas.seQuitan.length, await prisma.maintenanceFee.count(suyo), await prisma.equipment.count(suyo)], [2499, 0, 1251]);
}));
