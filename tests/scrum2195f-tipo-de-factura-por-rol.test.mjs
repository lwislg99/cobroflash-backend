// tests/scrum2195f-tipo-de-factura-por-rol.test.mjs — SCRUM-2195f, `type` en las facturas de GET /admin/quotes/:id.
//
// La ficha del presupuesto lo necesita para decir «Rectificativa». Al operario no le llega: su respuesta es la de siempre
// (SCRUM-1707, decidido por el orquestador el 27-dic-2026). La app REAL por HTTP, con la base doblada.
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
    de: 'invoices: detail.invoices.map(({ type: _tipo, ...f }) => f)',
    a: 'invoices: detail.invoices',
    cae: 'SCRUM-2195f · 🔴 al operario no le llega el tipo: sus facturas traen lo de siempre',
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
const DE_SIEMPRE = ['id', 'number', 'total', 'currency', 'pdfUrl', 'createdAt', 'status', 'stageLabel', 'vale'];

test('SCRUM-2195f · 🔴 el administrador recibe el tipo de cada factura del presupuesto', async () => {
  assert.deepEqual((await ficha(ses.PROPIETARIO)).invoices.map((f) => f.type), ['F1', 'R1']);
});

test('SCRUM-2195f · 🔴 al operario no le llega el tipo: sus facturas traen lo de siempre', async () => {
  const suya = await ficha(ses.TECNICO);
  assert.equal('costeUnitario' in suya.lines[0], false, '🔴 CIEGO: esta sesión no es la de un operario');
  for (const f of suya.invoices) assert.deepEqual(Object.keys(f), DE_SIEMPRE);
  // Todo lo demás, igual que el administrador: solo se quitan el tipo y el coste.
  const jefe = await ficha(ses.PROPIETARIO);
  const sinDosCosas = { ...jefe, lines: jefe.lines.map(({ costeUnitario, ...l }) => l), invoices: jefe.invoices.map(({ type, ...f }) => f) };
  assert.deepEqual(suya, sinDosCosas);
});
