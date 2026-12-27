// tests/scrum2195f-tipo-de-factura-por-rol.test.mjs — SCRUM-2195f, `type` en las facturas de GET /admin/quotes/:id.
//
// La ficha del presupuesto lo necesita para decir «Rectificativa». Al operario no le llega: su respuesta es la de siempre
// (SCRUM-1707, decidido por el orquestador el 27-dic-2026) y, desde SCRUM-1762as, sin importe ni cobro. La app REAL por HTTP, con la base doblada.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/quoteAdmin.ts',
    de: '      type: inv.type, // SCRUM-2195f',
    a: '      // SCRUM-2195f',
    cae: 'SCRUM-2195f · 🔴 el administrador recibe el tipo de cada factura del presupuesto',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'invoices: detail.invoices.map((f) => ({ ...facturaEnUnaFila(f), vale: f.vale }))',
    a: 'invoices: detail.invoices.map(({ type: _tipo, ...f }) => f)',
    cae: 'SCRUM-2195f · 🔴 al operario no le llega el tipo, ni lo que suma ni cómo va el cobro',
  },
];

const M = 2195;
const TECNICO = 9;
const app = await montarAppReal();
after(() => app.cerrar());
const ses = sesionesDe(M, { id: TECNICO, role: 'tecnico', name: 'T', status: 'active', merchantId: M });
const FECHA = new Date('2026-12-01T10:00:00Z');
const factura = (id, mas) => ({ id, merchantId: M, quoteId: 501, number: `F-${id}`, type: 'F1', rectifiesId: null, status: 'paid', total: '121', currency: 'EUR', pdfUrl: null, createdAt: FECHA, stageLabel: null, ...mas });
const FACTURAS = [factura(1), factura(2, { number: 'F-R-2', type: 'R1', rectifiesId: 1, total: '-20' })];
const MERCHANT = { ...ses.merchant, id: M, country: 'ES', email: 'qa2195@test.local', flags: null, timezone: 'Europe/Madrid', name: 'QA 2195' };
const QUOTE = {
  id: 501, merchantId: M, customerId: 30, quoteNumber: null, revision: 0, seriesYear: 2026, status: 'accepted', total: 121, currency: 'EUR',
  lines: [{ concept: 'Mano de obra', qty: 1, price: 100, tax: 0.21, costeUnitario: 40 }], tiers: null, paymentTerms: 'MANUAL', customBillingPlan: null,
  discountGlobalAmount: null, signatureUrl: null, createdAt: FECHA, updatedAt: FECHA, archivedAt: null, decisionToken: 'ficticio', jobId: null,
  teamMemberId: TECNICO, customer: { id: 30, merchantId: M, name: 'ZZCLIENTE', phone: null, mobile: null }, charge: null, merchant: MERCHANT, Invoice: FACTURAS,
};

async function ficha(token) {
  bancoDePrisma().programar({
    authSession: ses.tabla, merchant: { findUnique: async () => MERCHANT },
    quote: { findFirst: async () => QUOTE, findUnique: async () => QUOTE, findMany: async () => [QUOTE], count: async () => 1 },
    invoice: { findMany: async () => FACTURAS },
  });
  const r = await app.pedir('/admin/quotes/501', { token });
  assert.equal(r.status, 200, `🔴 CIEGO: ${r.status} ${String(r.texto).slice(0, 200)}`);
  assert.equal(r.json.invoices.length, 2, '🔴 CIEGO: la ficha no trae sus dos facturas');
  return r.json;
}
const SIN_COBRO = ['id', 'number', 'createdAt', 'documento', 'anulada', 'vale']; // SCRUM-1762as

test('SCRUM-2195f · 🔴 el administrador recibe el tipo de cada factura del presupuesto', async () => {
  assert.deepEqual((await ficha(ses.PROPIETARIO)).invoices.map((f) => f.type), ['F1', 'R1']);
});

test('SCRUM-2195f · 🔴 al operario no le llega el tipo, ni lo que suma ni cómo va el cobro', async () => {
  const suya = await ficha(ses.TECNICO);
  assert.equal('costeUnitario' in suya.lines[0], false, '🔴 CIEGO: esta sesión no es la de un operario');
  for (const f of suya.invoices) assert.deepEqual(Object.keys(f), SIN_COBRO);
  assert.equal('charge' in suya, false, '🔴 al operario le viaja el cobro del presupuesto');
  // Todo lo demás, igual que el administrador, que sigue recibiendo el importe, el estado y el cobro.
  const jefe = await ficha(ses.PROPIETARIO);
  assert.deepEqual(jefe.invoices.map((f) => [f.total, f.status]), [['121', 'paid'], ['-20', 'paid']]);
  const { charge, ...sinCobro } = jefe;
  assert.notEqual(charge, undefined, '🔴 al administrador le falta el cobro');
  assert.deepEqual({ ...suya, invoices: null }, { ...sinCobro, lines: jefe.lines.map(({ costeUnitario, ...l }) => l), invoices: null });
});
