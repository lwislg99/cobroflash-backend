// tests/scrum1762ah-presupuesto-sin-estado-de-cobro.test.mjs — SCRUM-1762ah, la ficha del presupuesto con rol de operario.
//
// El operario ve el IMPORTE del presupuesto, no su estado de cobro (SCRUM-1707 c.21547 y c.21556): «Total» y su cifra,
// sin «Te falta por cobrar» ni «Cobrado», sin el paso «Cobrada» y con «Ver factura» en vez de «Ver cobro pendiente».
//
// La vista REAL en el banco. QUÉ NO MIDE: el servidor, que le sigue mandando el estado de cada factura y el cobro; ni
// «Marcar como pagada», que es de SCRUM-1762af.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // El operario vuelve a leer «Te falta por cobrar» y «Cobrado».
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "const llevaCuenta = veElCobro() && st === 'accepted'",
    a: "const llevaCuenta = st === 'accepted'",
    cae: 'SCRUM-1762ah · 🔴 el operario ve el importe del presupuesto, sin su estado de cobro',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "if (veElCobro()) steps.push({ label: 'Cobrada'",
    a: "steps.push({ label: 'Cobrada'",
    cae: 'SCRUM-1762ah · 🔴 el operario ve el importe del presupuesto, sin su estado de cobro',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: '} else if (pendingInvCta && !veElCobro()) {',
    a: '} else if (false) {',
    cae: 'SCRUM-1762ah · 🔴 el operario ve el importe del presupuesto, sin su estado de cobro',
  },
  { // Un J- antiguo pasaría a llamarse factura.
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "tipoDeFactura(paidInvCta) === 'factura' ? '🧾 Ver factura' : '🧾 Ver justificante'",
    a: "'🧾 Ver factura'",
    cae: 'SCRUM-1762ah · un J- antiguo sin cobrar se llama justificante, no factura',
  },
  { // El botón abriría la factura que no es.
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: 'verFactura(pendingInvCta);',
    a: 'verFactura({ ...pendingInvCta, id: null });',
    cae: 'SCRUM-1762ah · 🔴 el operario ve el importe del presupuesto, sin su estado de cobro',
  },
  { // Un rol que no se conoce vería el cobro.
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: 'window.veEstadoDeCobro(window.appUserRole) === true',
    a: "window.appUserRole !== 'tecnico'",
    cae: 'SCRUM-1762ah · 🔴 un rol que no se conoce tampoco ve el estado de cobro',
  },
  { // Nadie lo ve: el administrador pierde lo suyo.
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: 'window.veEstadoDeCobro(window.appUserRole) === true',
    a: 'false',
    cae: 'SCRUM-1762ah · CONTROL: el administrador lee el estado de cobro como siempre',
  },
];

const DIA = '2026-09-20T10:00:00.000Z';
const FACTURA = (mas) => ({ id: 1, number: 'F-0001', status: 'pending', total: '60.50', currency: 'EUR', createdAt: DIA, paidAt: null, pdfUrl: null, stageLabel: null, vale: true, ...mas });
const PAGADA = (mas) => FACTURA({ status: 'paid', paidAt: DIA, ...mas });
const SEGUNDA = { id: 2, number: 'F-0002' };
const TRAMO = { index: 1, label: 'fifty_fifty_second_50', percent: 0.5, amount: 60.5, currency: 'EUR' };
const PRESUPUESTO = {
  id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status: 'accepted', total: '121.00', currency: 'EUR', payToken: 'tok1',
  lines: [{ concept: 'ZZCONCEPTO', qty: 1, price: 100, tax: 0.21 }], createdAt: DIA, updatedAt: DIA,
  customer: { id: 1, name: 'ZZCLIENTE', phone: '34000000001', email: 'zz@ejemplo.test', notes: null, tieneNumeroDeContacto: true },
  merchant: { id: 7, name: 'QA 1762', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null }, charge: null,
  decision: { acceptedAt: DIA, rejectedAt: null, decisionChannel: 'backoffice', decisionComment: null, rejectionReason: null, paymentTerms: 'FIFTY_FIFTY', evidence: null },
  billingPlan: [], tramosFacturados: [], nextStage: null, hasCustomPlan: false, asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false,
  albaranOrigen: { elegible: false, jobId: null, motivo: 'sin_trabajo' }, invoices: [],
};
/** Cada situación de cobro, con lo que lee el administrador: el rótulo, la cifra y si hay frase. */
const CASOS = {
  'sin facturar': [{ nextStage: TRAMO }, 'Te falta por cobrar', '121,00 €', false],
  pendiente: [{ invoices: [FACTURA({ total: '121.00' })] }, 'Te falta por cobrar', '121,00 €', false],
  'a medias': [{ invoices: [PAGADA(), FACTURA(SEGUNDA)] }, 'Te falta por cobrar', '60,50 €', true],
  cobrado: [{ invoices: [PAGADA(), PAGADA(SEGUNDA)] }, 'Cobrado', '121,00 €', false],
};

async function ficha(rol, mas) {
  const banco = cargarDashboard(RAIZ, { rol, datos: (u) => (/\/admin\/quotes\/1$/.test(String(u)) ? { ...PRESUPUESTO, ...mas } : []) });
  const abiertas = [];
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.renderAppView = (vista, o) => abiertas.push([vista, o && o.invoiceId]);
  const r = await pintarVista(banco, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 CIEGO: la ficha revienta: ${r.error && r.error.message}`);
  const nodos = todos(r.contenedor);
  const de = (clase) => nodos.filter((n) => String(n.className || '').split(' ').includes(clase)).map((n) => String(n.textContent).trim());
  const siguiente = nodos.find((n) => String(n.className || '') === 'detail-next');
  return {
    rotulo: de('detail-total-label').filter((t) => t !== 'Estado').join('|'), cifra: String(de('detail-total-amount')[0]).replace(/\s/g, ' '), situacion: de('detail-situacion').length > 0,
    pasos: nodos.filter((n) => n.dataset && n.dataset.paso).map((n) => String(n._padre.hijos.find((h) => h !== n && h.textContent && !h._id && /^[A-Z]/.test(h.textContent))?.textContent)),
    boton: siguiente ? todos(siguiente).find((n) => n.tagName === 'BUTTON') : null, abiertas,
    // Todo lo que se lee o se oye, menos la propia lista de facturas y su «Marcar como pagada» (SCRUM-1762af).
    dicho: nodos.filter((n) => !(function dentro(x) { return !!x && (String(x.className || '') === 'invoice-item' || dentro(x._padre)); }(n)))
      .flatMap((n) => [n.hijos.length ? '' : n.textContent, n.title, n.getAttribute && n.getAttribute('aria-label')]).filter(Boolean).map(String),
  };
}
const HABLA_DE_COBRO = /cobrad[oa]|por cobrar|cobro pendiente|pagad[oa]|pendiente|vencid/i;
const PASOS = ['Creada', 'Enviada', 'Aceptada', 'Facturada'];

test('SCRUM-1762ah · CONTROL: el administrador lee el estado de cobro como siempre', async () => {
  for (const [caso, [mas, rotulo, cifra, situacion]] of Object.entries(CASOS)) {
    const f = await ficha('admin', mas);
    assert.deepEqual([f.rotulo, f.cifra, f.situacion, f.pasos], [rotulo, cifra, situacion, [...PASOS, 'Cobrada']], caso);
    assert.ok(f.dicho.some((t) => HABLA_DE_COBRO.test(t)), `${caso}: 🔴 CIEGO: con el administrador no se lee nada de cobro`);
  }
  assert.equal((await ficha('admin', CASOS.pendiente[0])).boton.textContent, '💰 Ver cobro pendiente');
});

/** Lo que ve quien no ve el cobro, en las cuatro situaciones: siempre lo mismo. */
async function sinEstadoDeCobro(rol) {
  for (const [caso, [mas]] of Object.entries(CASOS)) {
    const f = await ficha(rol, mas);
    assert.deepEqual([f.rotulo, f.cifra, f.situacion, f.pasos], ['Total', '121,00 €', false, PASOS], caso);
    assert.deepEqual(f.dicho.filter((t) => HABLA_DE_COBRO.test(t)), [], caso);
    if (!mas.invoices) continue;
    assert.equal(f.boton.textContent, '🧾 Ver factura', caso);
    f.boton.click();
    assert.equal(f.abiertas.length, 1, `${caso}: 🔴 el botón ya no abre la factura`);
    assert.equal(f.abiertas[0][0], 'invoice-detail');
    assert.ok(mas.invoices.some((i) => i.id === f.abiertas[0][1]), `${caso}: 🔴 abre una factura que no es de este presupuesto`);
  }
}
test('SCRUM-1762ah · un J- antiguo sin cobrar se llama justificante, no factura', async () => {
  const f = await ficha('tecnico', { invoices: [FACTURA({ number: 'J-0001', total: '121.00' })] });
  assert.equal(f.boton.textContent, '🧾 Ver justificante');
});
test('SCRUM-1762ah · 🔴 el operario ve el importe del presupuesto, sin su estado de cobro', () => sinEstadoDeCobro('tecnico'));
test('SCRUM-1762ah · 🔴 un rol que no se conoce tampoco ve el estado de cobro', () => sinEstadoDeCobro('contable'));
