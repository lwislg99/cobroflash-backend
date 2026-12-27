// SCRUM-1762as · EL OPERARIO NO VE EL COBRO POR OTROS SITIOS (fundador, 27-dic-2026): el globo y el filtro de Facturas,
// el portal del cliente, su historial y la lista y la ficha del presupuesto. El presupuesto sí le llega con su precio.
//
// Aquí van el historial y el presupuesto, con la app REAL por HTTP y la base doblada. El globo y el filtro los mira
// `scrum2138-globo-de-facturas-por-rol`; el portal, `scrum1390e-el-portal-solo-lo-suyo`; la tarjeta de la factura
// dentro del presupuesto, `scrum1762as-factura-en-el-presupuesto`.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/system/customerEvents.service.ts', de: "['payment_received', 'payment_anomaly', 'dispute_created', 'feedback'].includes(e.type)", a: "['payment_received', 'payment_anomaly', 'dispute_created'].includes(e.type)", cae: 'SCRUM-1762as · 🔴 del historial del cliente, al operario no le llega nada del cobro' },
  { fichero: 'src/modules/system/customerEvents.service.ts', de: "return deCobro || (e.type === 'wa_send_failed' && String(e.title ?? '').includes('Recordatorio de cobro'));", a: 'return deCobro;', cae: 'SCRUM-1762as · 🔴 del historial del cliente, al operario no le llega nada del cobro' },
  { fichero: 'src/modules/system/customerEvents.service.ts', de: "(e.type === 'wa_send_failed' && String(e.title ?? '').includes('Recordatorio de cobro'))", a: "e.type === 'wa_send_failed'", cae: 'SCRUM-1762as · 🔴 del historial del cliente, al operario no le llega nada del cobro' },
  { fichero: 'src/modules/system/quoteAdmin.ts', de: "if (primaryStatus === 'draft' && q.charge && recorte === null) {", a: "if (primaryStatus === 'draft' && q.charge) {", cae: 'SCRUM-1762as · 🔴 la lista de presupuestos no le dice al operario si están cobrados' },
  { fichero: 'src/modules/system/quoteAdmin.ts', de: '...(recorte === null ? { method: q.charge?.method ?? null, chargeId: q.charge?.id ?? null } : {}),', a: 'method: q.charge?.method ?? null, chargeId: q.charge?.id ?? null,', cae: 'SCRUM-1762as · 🔴 la lista de presupuestos no le dice al operario si están cobrados' },
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: 'sinCosteEnDocumento({ ...sinCobro, invoices:', a: 'sinCosteEnDocumento({ ...cuerpo, invoices:', cae: 'SCRUM-1762as · 🔴 la ficha del presupuesto: su precio y sus plazos, y nada de lo facturado ni de lo cobrado' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: 'if (conMetodo) tr.appendChild(tdMethod);', a: 'tr.appendChild(tdMethod);', cae: 'SCRUM-1762as · 🔴 la lista en pantalla: sin la columna del cobro para el operario, y con ella para el administrador' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: 'if (!conMetodo) thead.querySelectorAll("th")[5].remove();', a: '', cae: 'SCRUM-1762as · 🔴 la lista en pantalla: sin la columna del cobro para el operario, y con ella para el administrador' },
];

const M = 1762;
const YO = 9;
const app = await montarAppReal();
after(() => app.cerrar());
const MIEMBRO = { id: YO, role: 'tecnico', name: 'T', status: 'active', merchantId: M };
const ses = sesionesDe(M, MIEMBRO);
const raro = sesionesDe(M, { ...MIEMBRO, role: 'contable' });
const DIA = new Date('2026-12-01T10:00:00Z');
const MERCHANT = { ...ses.merchant, id: M, country: 'ES', email: 'qa1762as@test.local', flags: null, timezone: 'Europe/Madrid', name: 'QA 1762as' };
const COBRO = { id: 88, status: 'paid', method: 'bank', amount: '7654.32', currency: 'EUR', createdAt: DIA, paidAt: DIA };
const FACTURA = { id: 1, merchantId: M, quoteId: 501, number: 'F-1', type: 'F1', rectifiesId: null, status: 'paid', total: '7654.32', currency: 'EUR', pdfUrl: null, createdAt: DIA, stageLabel: null };
const QUOTE = {
  id: 501, merchantId: M, customerId: 30, quoteNumber: 5, revision: 0, seriesYear: 2026, status: 'draft', total: 121, currency: 'EUR',
  lines: [{ concept: 'Mano de obra', qty: 1, price: 100, tax: 0.21 }], tiers: null, paymentTerms: 'FIFTY_FIFTY', customBillingPlan: null,
  discountGlobalAmount: null, signatureUrl: null, createdAt: DIA, updatedAt: DIA, archivedAt: null, decisionToken: 'ficticio', jobId: null,
  teamMemberId: YO, customer: { id: 30, merchantId: M, name: 'ZZCLIENTE', phone: null, mobile: null }, charge: COBRO, merchant: MERCHANT, Invoice: [FACTURA],
};

async function pedir(direccion, token, sesiones = ses) {
  bancoDePrisma().programar({
    authSession: sesiones.tabla, merchant: { findUnique: async () => MERCHANT },
    quote: { findFirst: async () => QUOTE, findUnique: async () => QUOTE, findMany: async () => [QUOTE], count: async () => 1 },
    invoice: { findMany: async () => [FACTURA] },
  });
  const r = await app.pedir(direccion, { token });
  assert.equal(r.status, 200, `🔴 CIEGO: ${direccion} → ${r.status} ${String(r.texto).slice(0, 200)}`);
  return r;
}
const OPERARIOS = [['operario', ses], ['un rol que no se conoce', raro]];

test('SCRUM-1762as · 🔴 del historial del cliente, al operario no le llega nada del cobro', () => {
  const { eventosSinImporte } = createRequire(path.join(RAIZ, 'package.json'))('./dist/modules/system/customerEvents.service.js');
  const DEL_COBRO = [
    { type: 'payment_received', title: 'Pago recibido', detail: '100,00 € · Factura A-1' },
    { type: 'payment_anomaly', title: '⚠️ Importe distinto en A-3 (parcial)', detail: 'Recibidos 300,00 €' },
    { type: 'dispute_created', title: '⚠️ Disputa abierta por el banco', detail: '100,00 €' },
    { type: 'feedback', title: 'Valoración del cliente: 5/5', detail: 'tras el pago' },
    { type: 'wa_send_failed', title: '⚠️ Recordatorio de cobro (7 días) no entregado por WhatsApp', detail: 'Factura A-1' },
  ];
  const SUYOS = [
    { type: 'wa_send_failed', title: '⚠️ Recordatorio de presupuesto no entregado por WhatsApp', detail: 'Presupuesto #3' },
    { type: 'quote_accepted', title: 'Presupuesto #1 aceptado por el cliente', detail: 'Firmado digitalmente' },
    { type: 'maintenance_sin_canal', title: 'Sin canal', detail: null },
  ];
  const ENVIADOS = [{ type: 'invoice_issued', title: 'Factura A-3 enviada por WhatsApp', detail: '400,00 €' }];
  assert.deepEqual(eventosSinImporte([...DEL_COBRO, ...SUYOS, ...ENVIADOS]), [...SUYOS, { ...ENVIADOS[0], detail: null }]);
});

test('SCRUM-1762as · 🔴 la lista de presupuestos no le dice al operario si están cobrados', async () => {
  for (const [quien, sesiones] of OPERARIOS) {
    const [fila] = (await pedir('/admin/quotes', sesiones.TECNICO, sesiones)).json;
    assert.deepEqual([fila.status, 'method' in fila, 'chargeId' in fila], ['draft', false, false], `🔴 ${quien}`);
    assert.equal(Number(fila.totalAmount), 121, `${quien}: 🔴 el precio de su presupuesto sí lo ve`);
  }
  const [suya] = (await pedir('/admin/quotes', ses.PROPIETARIO)).json;
  assert.deepEqual([suya.status, suya.method, suya.chargeId], ['paid', 'bank', 88], '🔴 al administrador le falta algo');
});

test('SCRUM-1762as · 🔴 la ficha del presupuesto: su precio y sus plazos, y nada de lo facturado ni de lo cobrado', async () => {
  const jefe = await pedir('/admin/quotes/501', ses.PROPIETARIO);
  assert.ok(jefe.texto.includes('7654.32') && jefe.json.charge, '🔴 al administrador le falta el importe o el cobro');
  assert.ok(jefe.json.billingPlan.length > 1, '🔴 CIEGO: el presupuesto no tiene plazos');
  for (const [quien, sesiones] of OPERARIOS) {
    const r = await pedir('/admin/quotes/501', sesiones.TECNICO, sesiones);
    assert.equal(r.texto.includes('7654'), false, `🔴 ${quien}: viaja el importe de la factura o del cobro`);
    assert.equal('charge' in r.json, false, `🔴 ${quien}: viaja el cobro`);
    assert.deepEqual(r.json.invoices.map((f) => Object.keys(f)), [['id', 'number', 'createdAt', 'documento', 'anulada', 'vale']], quien);
    assert.deepEqual([r.json.total, r.json.billingPlan], [jefe.json.total, jefe.json.billingPlan], `${quien}: 🔴 pierde su precio o sus plazos`);
  }
});

test('SCRUM-1762as · 🔴 la lista en pantalla: sin la columna del cobro para el operario, y con ella para el administrador', async () => {
  const pintar = async (rol, fila) => {
    const b = cargarDashboard(RAIZ, { rol });
    b.ctx.apiRequest = async (u) => (new URL(u, 'http://x').pathname === '/admin/quotes' ? [fila] : []);
    const c = b.mk('div');
    b.ctx.document.body.appendChild(c);
    b.ctx.renderQuotesListView(c);
    await new Promise((r) => setTimeout(r, 30));
    const nodos = todos(c);
    const tr = nodos.find((n) => String(n.className || '').split(' ').includes('quotes-fila'));
    assert.ok(tr, `🔴 CIEGO: ${rol}: la lista no pinta su fila`);
    const letra = (n) => todos(n).map((x) => x.textContent || '').join(' ');
    return { cabeceras: nodos.filter((n) => n.tagName === 'TH').map((n) => letra(n).trim()), celdas: tr.children.length, texto: letra(tr) };
  };
  const fila = { id: 5, number: 5, numeroVisible: 'P5', customerName: 'Marta', customerPhone: null, createdAt: DIA.toISOString(), currency: 'EUR', totalAmount: 121, status: 'accepted', tags: null };
  const jefe = await pintar('admin', { ...fila, method: 'bank', chargeId: 88 });
  assert.ok(jefe.cabeceras.includes('Método'), `🔴 al administrador le falta la columna: ${jefe.cabeceras.join(' | ')}`);
  assert.equal(jefe.celdas, jefe.cabeceras.length);
  for (const rol of ['tecnico', 'contable']) {
    const suya = await pintar(rol, fila);
    assert.deepEqual(suya.cabeceras, jefe.cabeceras.filter((t) => t !== 'Método'), `🔴 ${rol}`);
    assert.equal(suya.celdas, suya.cabeceras.length, `🔴 ${rol}: las celdas no casan con las cabeceras`);
    assert.match(suya.texto, /121,00/, `🔴 ${rol}: el precio de su presupuesto sí lo ve`);
  }
});
