// tests/scrum2195-pantalla-volver-a-facturar.test.mjs — SCRUM-2195, las dos pantallas.
//
// La ficha de la FACTURA deja de ofrecer «Anular factura…» si ya está rectificada por el importe entero (el servidor
// contesta 409), y la sigue ofreciendo si se rectificó en parte. La del PRESUPUESTO ofrece facturar el tramo que quedó
// libre, y no «todo facturado». Cuáles valen y qué tramo ocupa cada una lo dice el servidor (`vale`, `tramosFacturados`).
//
// Las vistas REALES en el banco. QUÉ NO MIDE: que el servidor mande esos datos (scrum2195-volver-a-facturar y el cruce).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: '&& !invoice.rectificadaPorElTotal',
    a: '',
    cae: 'SCRUM-2195 · 🔴 la rectificada entera no ofrece «Anular factura…»',
  },
  { // Se esconde a cualquiera que tenga una rectificativa.
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: '&& !invoice.rectificadaPorElTotal',
    a: '&& !(invoice.rectifiedBy || []).length',
    cae: 'SCRUM-2195 · CONTROL: la normal y la rectificada en parte la ofrecen como siempre',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: '.filter((i) => i.vale !== false);',
    a: ';',
    cae: 'SCRUM-2195 · 🔴 anulada la única factura, el presupuesto ofrece facturar otra vez',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: 'return facturasQueValenDe(quote).length === 1 && !(quote.nextStage && quote.nextStage.index === 0);',
    a: 'return facturasQueValenDe(quote).length === 1;',
    cae: 'SCRUM-2195 · 🔴 al 50/50, con el primero libre y el segundo facturado, ofrece el PRIMERO',
  },
];

const R1 = (total) => ({ id: 8, number: 'F-2026-0007R', type: 'R1', total });
const LINEAS = [{ concept: 'ZZCONCEPTO', qty: 1, price: 110, tax: 0.21 }];
const CLIENTE = { id: 1, name: 'ZZCLIENTE', phone: '34000000001', email: 'zz@ejemplo.test', tieneNumeroDeContacto: true };

async function botones(vista, id, dato, ruta) {
  const banco = cargarDashboard(RAIZ, { datos: (u) => (ruta.test(String(u)) ? dato : []) });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.renderAppView = () => {};
  if (vista === 'renderInvoiceDetailView') { // esta ficha pide su factura con `fetch`
    banco.ctx.fetch = async (u) => ({ ok: true, json: async () => (ruta.test(String(u)) ? dato : []) });
    banco.ctx.apiRequest = async () => [];
  }
  const r = await pintarVista(banco, vista, id);
  assert.equal(r.error, null, `🔴 CIEGO: la ficha revienta: ${r.error && r.error.message}`);
  const mas = todos(r.contenedor).find((n) => n.tagName === 'BUTTON' && n.textContent === '⋯');
  if (mas) await mas.click();
  const nodos = [...new Set([...todos(r.contenedor), ...todos(banco.ctx.document.body)])];
  return nodos.filter((n) => n.tagName === 'BUTTON');
}
const rotulos = (bs) => bs.map((b) => String(b.textContent || '').trim());

const factura = async (cambios) => {
  const lista = rotulos(await botones('renderInvoiceDetailView', 7, {
    id: 7, number: 'F-2026-0007', status: 'pending', type: 'F1', total: 133.1, currency: 'EUR', createdAt: '2026-11-02T09:00:00.000Z',
    paidAt: null, chargeId: null, estadoDelCobro: null, payToken: null, customer: CLIENTE, lines: LINEAS, ...cambios,
  }, /\/admin\/invoices\/7$/));
  assert.ok(lista.includes('Descargar PDF'), `🔴 CIEGO: no están las acciones: ${lista.join(' | ')}`);
  return lista.includes('Anular factura…');
};

test('SCRUM-2195 · 🔴 la rectificada entera no ofrece «Anular factura…»', async () => {
  assert.equal(await factura({ rectifiedBy: [R1(-133.1)], rectificadaPorElTotal: true }), false);
});

test('SCRUM-2195 · CONTROL: la normal y la rectificada en parte la ofrecen como siempre', async () => {
  assert.equal(await factura({ rectifiedBy: [], rectificadaPorElTotal: false }), true, 'normal');
  assert.equal(await factura({ rectifiedBy: [R1(-50)], rectificadaPorElTotal: false }), true, 'en parte');
});

const FACTURA = (id, mas) => ({ id, number: `F-${id}`, status: 'pending', type: 'F1', total: '66.55', currency: 'EUR', createdAt: '2026-11-02T09:00:00.000Z', pdfUrl: null, vale: true, ...mas });
const presupuesto = async (paymentTerms, mas) => (await botones('renderQuoteDetailView', 1, {
  id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status: 'accepted', total: '133.10', currency: 'EUR', payToken: 'tok1',
  lines: LINEAS, createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z', customer: { ...CLIENTE, notes: null },
  merchant: { id: 7, name: 'QA 2195', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null }, charge: null,
  decision: { acceptedAt: '2026-09-20T10:00:00.000Z', rejectedAt: null, decisionChannel: 'backoffice', decisionComment: null, rejectionReason: null, paymentTerms, evidence: null },
  hasCustomPlan: false, asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false,
  albaranOrigen: { elegible: false, jobId: null, motivo: 'sin_trabajo' }, ...mas,
}, /\/admin\/quotes\/1$/)).filter((b) => b.id === 'btn-generate-invoice').map((b) => [String(b.textContent).trim(), !!b.disabled]);

test('SCRUM-2195 · 🔴 anulada la única factura, el presupuesto ofrece facturar otra vez', async () => {
  const plan = { billingPlan: [{ index: 0, label: 'full_upfront_100', amount: 133.1 }] };
  const viva = await presupuesto('FULL_UPFRONT', { ...plan, invoices: [FACTURA(1)], tramosFacturados: [0], nextStage: null });
  assert.ok(!viva.some(([, apagado]) => !apagado), `🔴 CONTROL: con ella viva se ofrece facturar: ${JSON.stringify(viva)}`);
  const anulada = await presupuesto('FULL_UPFRONT', { ...plan, invoices: [FACTURA(1, { status: 'annulled', vale: false })], tramosFacturados: [], nextStage: { index: 0, label: 'full_upfront_100', amount: 133.1 } });
  assert.deepEqual(anulada, [['Generar factura (100%)', false]]);
});

test('SCRUM-2195 · 🔴 al 50/50, con el primero libre y el segundo facturado, ofrece el PRIMERO', async () => {
  const plan = { billingPlan: [{ index: 0, label: 'a', amount: 66.55 }, { index: 1, label: 'b', amount: 66.55 }] };
  const primero = await presupuesto('FIFTY_FIFTY', { ...plan, invoices: [FACTURA(1, { status: 'annulled', vale: false }), FACTURA(2)], tramosFacturados: [1], nextStage: { index: 0, label: 'a', amount: 66.55 } });
  assert.deepEqual(primero, [['Generar 1ª factura (50%)', false]]);
  const segundo = await presupuesto('FIFTY_FIFTY', { ...plan, invoices: [FACTURA(1)], tramosFacturados: [0], nextStage: { index: 1, label: 'b', amount: 66.55 } });
  assert.deepEqual(segundo, [['Generar 2ª factura (50% restante)', false]], 'CONTROL: lo de siempre');
});
