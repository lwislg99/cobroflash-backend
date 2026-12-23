// tests/scrum2086b-aviso-ya-facturado-postgres.test.mjs — SCRUM-2086b
//
// EL AVISO «ESTE TRABAJO YA TIENE X € FACTURADOS», CONTRA POSTGRES DE VERDAD. La lógica del reparto la cubre
// `scrum2086-aviso-ya-facturado-por-trabajo.test.mjs`, que corre siempre, pero con la base DOBLADA. Lo que un doble
// no prueba es la cadena entera: que las consultas de la ruta encuentran en las tablas los tres albaranes de la misma
// factura (`albaran.invoiceId`), y que un `Decimal` y un `lineas` JSON que han pasado por la base se reparten al céntimo.
// En yaqu.app no se puede mirar: haría falta emitir la factura, y en la cuenta de pruebas no se emite.
//
// La factura se SIEMBRA con Prisma: aquí no se llama a ninguna función que emita.
//
// GATEADO por `LIBRO_PG_URL`: un Postgres DESECHABLE (loopback, base terminada en `_test`). CI lo levanta solo.
// Nunca staging: con un gate de staging puesto, `_banco-libro.mjs` deja `URL_BANCO` vacía y esto se salta.
import './_staging-db.mjs'; // SCRUM-60: el guard de staging, siempre el primero (SCRUM-876e)
import { URL_BANCO } from './_banco-libro.mjs'; // antes que cualquier `dist/`: fija DATABASE_URL y falla si no es desechable
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { reqDeSesion } from './_arnes-de-router.mjs';

const CON_BASE = URL_BANCO !== '';

after(async () => {
  if (!CON_BASE) return;
  const { prisma } = await import('../dist/core/db/prisma.js');
  await prisma.$disconnect();
});

/** Lo que recibe la pantalla: `GET /admin/jobs/:id/facturable`, por su manejador real. */
async function aviso(merchantId, jobId) {
  const { default: modulo } = await import('../dist/modules/jobs/app/routes/jobs.routes.js');
  const router = modulo.default; // dist es CommonJS: el `export default` de TypeScript viaja un nivel más adentro
  const capa = router.stack.find((l) => l.route?.path === '/:id/facturable' && l.route.methods.get);
  assert.ok(capa, '🔴 CIEGO: no encuentro GET /:id/facturable');
  const r = { status: 200, data: null };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = j; return res; } };
  await capa.route.stack.at(-1).handle(
    reqDeSesion({ rol: 'admin', merchantId, params: { id: String(jobId) }, teamMemberId: null }), res);
  assert.equal(r.status, 200, `🔴 CIEGO: la ruta contesta ${r.status}: ${JSON.stringify(r.data)}`);
  return r.data.yaFacturadoDelTrabajo;
}

/** Una factura recapitulativa de `total` y un trabajo con su albarán por cada precio de `precios`. */
async function sembrar(prisma, merchantId, total, precios) {
  const cliente = await prisma.customer.create({ data: { merchantId, name: 'Cliente QA 2086b' } });
  const factura = await prisma.invoice.create({
    data: { merchantId, customerId: cliente.id, number: `F-2086B-${merchantId}`, total, currency: 'EUR', status: 'pending', quoteId: null, pdfUrl: '', qrData: '' },
  });
  const jobs = [];
  for (const [i, precioUnitario] of precios.entries()) {
    const job = await prisma.job.create({ data: { merchantId, customerId: cliente.id } });
    await prisma.albaran.create({
      data: {
        merchantId, jobId: job.id, numero: `ALB-2086B-${i + 1}`, invoiceId: factura.id,
        lineas: [{ concepto: 'Mano de obra', cantidad: 1, unidad: 'h', precioUnitario, tipoIva: 21 }],
      },
    });
    jobs.push(job.id);
  }
  // CONTROL: el caso está en la base como se cree. Sin esto, tres avisos de 0 € no se distinguirían de no haber sembrado.
  assert.equal(await prisma.albaran.count({ where: { merchantId, invoiceId: factura.id } }), precios.length, '🔴 CIEGO: faltan albaranes');
  return jobs;
}

test('SCRUM-2086b · POSTGRES · 🔴 una factura de 300 € repartida entre 3 trabajos: cada uno ve 100 €, no 300 €', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  await withMerchant(prisma, { name: 'QA 2086b exacto', email: `qa-2086b-a-${Date.now()}@test.local` }, async (m) => {
    const jobs = await sembrar(prisma, m.id, '300.00', [100, 100, 100]);
    const vistos = [];
    for (const id of jobs) vistos.push(await aviso(m.id, id));
    assert.deepEqual(vistos, jobs.map(() => ({ importe: 100, n: 1 })), '🔴 el aviso suma en un trabajo el dinero de los otros');
  });
});

test('SCRUM-2086b · POSTGRES · 🔴 si no se reparte exacto, los tres avisos suman la factura al céntimo', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  await withMerchant(prisma, { name: 'QA 2086b centimos', email: `qa-2086b-b-${Date.now()}@test.local` }, async (m) => {
    const jobs = await sembrar(prisma, m.id, '100.00', [100, 100, 100]);
    const importes = [];
    for (const id of jobs) importes.push((await aviso(m.id, id)).importe);
    assert.deepEqual(importes, [33.34, 33.33, 33.33], '🔴 se pierde o se inventa un céntimo');
  });
});
