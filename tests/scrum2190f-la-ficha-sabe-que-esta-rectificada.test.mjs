// tests/scrum2190f-la-ficha-sabe-que-esta-rectificada.test.mjs — SCRUM-2190f
//
// GET /admin/jobs/:id dice de cada factura si está rectificada POR EL TOTAL y sin cobrar
// (`rectificadaPorElTotal`), para que la ficha pueda dejar de ofrecer su «Enlace de pago». La regla es la de
// `rectificadasSinCobrar`, no una copia. Ruta REAL de `dist/`; la base es un doble y solo se lee.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { casaFactura } from './_banco-rectificada.mjs';
import { dobleDeLaBase } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

// Mutaciones que lee `scripts/meta-guard-mutaciones.mjs` por AST. Cada campo, LITERAL.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'rectificadaPorElTotal: rectificadas.has(inv.id),', a: 'rectificadaPorElTotal: false,', cae: 'SCRUM-2190f · la rectificada por el total lo dice; la parcial, la cobrada y la normal, no' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'rectificadasSinCobrar([job.merchantId])', a: 'rectificadasSinCobrar([])', cae: 'SCRUM-2190f · la rectificada por el total lo dice; la parcial, la cobrada y la normal, no' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: "facturasDelTrabajo.some((inv) => inv.status !== 'paid')", a: 'true', cae: 'SCRUM-2190f · con todo cobrado no se hace ninguna consulta de más' },
];

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(import.meta.url);
const rutaDe = (r) => requiere.resolve(path.join(RAIZ, 'dist', `${r}.js`));
const M = 42190;
const factura = (o) => ({
  merchantId: M, number: `F-${o.id}`, total: '121.00', currency: 'EUR', createdAt: new Date('2026-12-20T10:00:00Z'), pdfUrl: null, type: 'F1',
  status: 'pending', paidAt: null, chargeId: null, stageLabel: null, rectifiesId: null, lines: [{ concept: 'ZZ', qty: 1, price: 100, tax: 0.21 }], ...o,
});
const r1 = (o) => factura({ type: 'R1', status: 'paid', total: '-121.00', ...o });

/** El detalle del trabajo con estas facturas. `ajenas`: están en la base y no en el trabajo. */
async function detalle(facturas, ajenas = []) {
  const todas = [...facturas, ...ajenas];
  const deRectificadas = [];
  const quote = { id: 7, merchantId: M, customerId: 5, jobId: 9, chargeId: null, status: 'accepted', total: '500.00', currency: 'EUR', lines: [], createdAt: new Date(), discountGlobalAmount: null };
  const doble = dobleDeLaBase({
    'job.findFirst': () => ({ id: 9, merchantId: M, customerId: 5, quoteId: 7, status: 'en_curso', titulo: 'ZZ', createdAt: new Date() }),
    'customer.findUnique': () => ({ id: 5, name: 'ZZ', email: null, taxId: null, notes: null, phone: null }),
    'merchant.findUnique': () => ({ id: M, country: 'ES', flags: {} }),
    'quote.findUnique': () => ({ ...quote }),
    'quote.findFirst': () => ({ id: 7 }),
    'quote.findMany': (a) => (a?.select?.Invoice ? [{ id: 7, charge: null, Invoice: facturas.map((f) => ({ ...f })) }] : [{ ...quote }]),
    'invoice.findMany': (a) => {
      if (a?.where?.type !== 'R1') return [];
      deRectificadas.push(a.where);
      return todas.filter((f) => casaFactura(f, a.where, todas)).map((f) => ({ ...f, rectifies: todas.find((x) => x.id === f.rectifiesId) }));
    },
    'jobAssignee.findMany': () => [], 'albaran.findMany': () => [], 'albaranLineaFacturada.findMany': () => [],
    'parteTrabajo.findMany': () => [], 'charge.findMany': () => [], 'whatsAppMessage.findMany': () => [],
  });
  const poner = (r, exports) => { requiere.cache[rutaDe(r)] = { id: rutaDe(r), filename: rutaDe(r), loaded: true, exports }; };
  poner('core/db/prisma', { prisma: doble });
  poner('lib/invoicing', { ensureChargeReceiptToken: async () => null, ensureInvoiceForCharge: async () => null });
  for (const m of ['modules/billing/domain/rectificadaEntera', 'modules/jobs/domain/job.service', 'modules/jobs/app/routes/jobs.routes', 'modules/system/invoiceAdmin']) delete requiere.cache[rutaDe(m)];
  const router = requiere(rutaDe('modules/jobs/app/routes/jobs.routes')).default;
  const capa = router.stack.find((c) => c.route?.path === '/:id' && c.route.methods.get);
  assert.ok(capa, '🔴 CIEGO: no existe GET /admin/jobs/:id');
  let cuerpo; let estado = 200;
  const res = { status(n) { estado = n; return res; }, json(j) { cuerpo = j; return res; }, setHeader() {}, set() { return res; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', params: { id: '9' }, merchantId: M, query: {}, headers: {} }), res, (e) => { if (e) throw e; });
  assert.equal(estado, 200, JSON.stringify(cuerpo));
  assert.equal(cuerpo.invoices.length, facturas.length, '🔴 CIEGO: faltan facturas en el detalle');
  return { dice: Object.fromEntries(cuerpo.invoices.map((i) => [i.id, i.rectificadaPorElTotal])), deRectificadas };
}

test('SCRUM-2190f · la rectificada por el total lo dice; la parcial, la cobrada y la normal, no', async () => {
  const { dice } = await detalle([
    factura({ id: 1 }), r1({ id: 2, rectifiesId: 1 }),
    factura({ id: 3 }), r1({ id: 4, rectifiesId: 3, total: '-60.50' }),
    factura({ id: 5, status: 'paid', paidAt: new Date() }), r1({ id: 6, rectifiesId: 5 }),
    factura({ id: 7 }),
  ]);
  assert.deepEqual(dice, { 1: true, 2: false, 3: false, 4: false, 5: false, 6: false, 7: false });
});

test('SCRUM-2190f · la R1 de otro negocio no cuenta', async () => {
  const { dice, deRectificadas } = await detalle([factura({ id: 1 })], [r1({ id: 2, rectifiesId: 1, merchantId: 999 })]);
  assert.deepEqual(dice, { 1: false });
  assert.deepEqual(deRectificadas.map((w) => w.merchantId), [M], '🔴 la consulta no va atada al negocio del trabajo');
});

test('SCRUM-2190f · con todo cobrado no se hace ninguna consulta de más', async () => {
  const { dice, deRectificadas } = await detalle([factura({ id: 1, status: 'paid', paidAt: new Date() })]);
  assert.deepEqual(dice, { 1: false });
  assert.equal(deRectificadas.length, 0);
});
