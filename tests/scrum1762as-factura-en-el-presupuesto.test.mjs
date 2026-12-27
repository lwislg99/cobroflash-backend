// SCRUM-1762as · LA FACTURA DENTRO DEL PRESUPUESTO: al operario, cuál es y de cuándo; ni lo que suma ni cómo va su cobro
// (fundador, 27-dic-2026, SCRUM-1656). El presupuesto sí lleva su precio. La respuesta la mira
// `scrum2195f-tipo-de-factura-por-rol.test.mjs`; aquí, que la pantalla no deje huecos con ella.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const CASO = 'SCRUM-1762as · 🔴 la factura del presupuesto, sin importe y sin huecos, y se puede abrir';
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "(inv.total === undefined ? '' : `Total:", a: "(false ? '' : `Total:", cae: 'SCRUM-1762as · 🔴 la factura del presupuesto, sin importe y sin huecos, y se puede abrir' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'if (invSinCobroCta) {', a: 'if (false) {', cae: 'SCRUM-1762as · 🔴 la factura del presupuesto, sin importe y sin huecos, y se puede abrir' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '</strong>${etiqueta}${distintivos}<br>', a: '</strong>${etiqueta}<br>', cae: 'SCRUM-1762as · 🔴 la rectificativa y la anulada se distinguen también en la tarjeta del presupuesto' },
];

const DIA = '2026-09-20T10:00:00.000Z';
const CLIENTE = { id: 1, name: 'ZZCLIENTE', phone: '34000000001', email: 'zz@ejemplo.test' };
const PRESUPUESTO = {
  id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status: 'accepted', total: '121.00', currency: 'EUR', payToken: 'tok1',
  lines: [{ concept: 'ZZCONCEPTO', qty: 1, price: 100, tax: 0.21 }], createdAt: DIA, updatedAt: DIA, customer: { ...CLIENTE, notes: null, tieneNumeroDeContacto: true },
  merchant: { id: 7, name: 'QA 1762', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null },
  decision: { acceptedAt: DIA, rejectedAt: null, decisionChannel: 'backoffice', decisionComment: null, rejectionReason: null, paymentTerms: 'FIFTY_FIFTY', evidence: null },
  billingPlan: [], tramosFacturados: [], nextStage: null, hasCustomPlan: false, asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false,
  charge: null, albaranOrigen: { elegible: false, jobId: null, motivo: 'sin_trabajo' },
};
const LA_DEL_OPERARIO = { id: 7, number: 'F-0007', createdAt: DIA, documento: 'factura', anulada: false, vale: true };

async function ficha(rol, factura) {
  const banco = cargarDashboard(RAIZ, { rol, datos: (u) => (/\/admin\/quotes\/1$/.test(String(u)) ? { ...PRESUPUESTO, invoices: [factura] } : []) });
  const abiertas = [];
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.renderAppView = (vista, o) => abiertas.push([vista, o && o.invoiceId]);
  const r = await pintarVista(banco, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 CIEGO: la ficha revienta: ${r.error && r.error.message}`);
  const nodos = todos(r.contenedor);
  const tarjeta = nodos.find((n) => String(n.className || '') === 'invoice-item');
  assert.ok(tarjeta, '🔴 CIEGO: el presupuesto no pinta su factura');
  const siguiente = nodos.find((n) => String(n.className || '') === 'detail-next');
  return {
    tarjeta: todos(tarjeta).map((n) => `${n.textContent || ''} ${n._html || ''}`).join(' '),
    boton: siguiente ? todos(siguiente).find((n) => n.tagName === 'BUTTON') : null, abiertas,
  };
}

test(CASO, async () => {
  for (const rol of ['tecnico', 'contable']) {
    const f = await ficha(rol, LA_DEL_OPERARIO);
    assert.match(f.tarjeta, /F-0007/);
    assert.doesNotMatch(f.tarjeta, /Total|€|PDF|Cobrada|Pagada|Pendiente|NaN|undefined/, rol);
    assert.doesNotMatch(f.tarjeta, /status-pill/, `${rol}: una factura normal no lleva distintivo`);
    assert.ok(f.boton, `${rol}: 🔴 se queda sin siguiente paso`);
    f.boton.click();
    assert.deepEqual(f.abiertas, [['invoice-detail', 7]], `${rol}: 🔴 el siguiente paso no abre la factura`);
  }
});

test('SCRUM-1762as · 🔴 la rectificativa y la anulada se distinguen también en la tarjeta del presupuesto', async () => {
  const tarjeta = async (f) => (await ficha('tecnico', { ...LA_DEL_OPERARIO, ...f, vale: false })).tarjeta;
  assert.match(await tarjeta({ documento: 'rectificativa' }), /status-pill[^>]*>Rectificativa</);
  assert.match(await tarjeta({ anulada: true }), /status-pill[^>]*>ANULADA</);
});

test('SCRUM-1762as · CONTROL: el administrador lee el importe en la misma tarjeta', async () => {
  const f = await ficha('admin', { ...LA_DEL_OPERARIO, total: '7654.32', currency: 'EUR', status: 'pending', type: 'F1', pdfUrl: null, documento: undefined, anulada: undefined });
  assert.match(f.tarjeta, /Total/);
  assert.match(f.tarjeta, /7\.654,32/);
});
