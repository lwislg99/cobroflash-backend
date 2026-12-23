// tests/scrum2155-las-fichas-dicen-lo-que-consta.test.mjs — SCRUM-2155 ①
//
// Las fichas de factura y presupuesto decían «Cobrada», «Enviada» o un importe cobrado sin que constara.
// Se monta la vista REAL con el banco y se lee lo que pinta.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: 'const enviada = porWhatsApp || invoice.correoEnviado === true;', a: "const enviada = porWhatsApp || invoice.correoEnviado === true || st === 'paid';",
    cae: 'SCRUM-2155 · factura cobrada que no consta enviada: «Enviada» NO sale hecha' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "const sinEnviar = porCobrar ? 'actual' : 'pendiente';", a: "const sinEnviar = 'actual';",
    cae: 'SCRUM-2155 · factura anulada: «Enviada» no es lo que toca ahora, y se dice que no hay que cobrarla' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "const dineroDentro = st === 'paid' || Boolean(invoice.paidAt);", a: 'const dineroDentro = true;',
    cae: 'SCRUM-2155 · factura pendiente con enlace de cobro: no se pinta ningún «Cobro»' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "state: cobradoEntero ? 'done' : 'pending'", a: "state: invoices.length ? 'done' : 'pending'",
    cae: 'SCRUM-2155 · presupuesto 50/50 con una mitad cobrada: ni «Cobrada» ni «Ver factura»' },
];

const textoDe = (n) => [n.textContent || '', ...(n.hijos || []).map(textoDe)].join(' ').replace(/\s+/g, ' ').trim();
const conClase = (nodos, c) => nodos.filter((n) => String(n.className || '').split(/\s+/).includes(c));
const botones = (nodos) => nodos.filter((n) => n.tagName === 'BUTTON').map((b) => String(b.textContent || '').trim());
const plano = (s) => String(s).replace(/<[^>]*>/g, ' ').replace(/[\s\u00a0\u202f]+/g, ' ').trim();
// El banco guarda el innerHTML de las cajas de importe: se lee de ahí o de sus hijos.
const textoDeClase = (nodos, c) => conClase(nodos, c).map((n) => plano(textoDe(n)));

const FACTURA = Object.freeze({
  id: 7, number: 'F-2026-0007', status: 'pending', type: 'F1', total: 326.7, currency: 'EUR',
  createdAt: '2026-11-02T09:00:00.000Z', customerName: 'ZZCLIENTE', customerPhone: '34000000001',
  customer: { id: 1, name: 'ZZCLIENTE', phone: '34000000001' },
  lines: [{ concept: 'ZZCONCEPTO', qty: 1, price: 270, tax: 0.21 }], rectifiedBy: [],
});

async function factura(cambios = {}) {
  const f = { ...FACTURA, ...cambios };
  const banco = cargarDashboard(RAIZ);
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.fetch = async (u) => ({ ok: true, json: async () => (/\/admin\/invoices\/7$/.test(String(u)) ? f : []) });
  banco.ctx.apiRequest = async () => [];
  const r = await pintarVista(banco, 'renderInvoiceDetailView', 7);
  assert.equal(r.error, null, `🔴 la ficha de factura revienta: ${r.error && r.error.message}`);
  const nodos = todos(r.contenedor);
  const pasos = conClase(nodos, 'j1-prog-paso').map((p) => p.dataset.estado);
  assert.equal(pasos.length, 3, '🔴 CIEGO: no veo la línea de progreso.');
  return { pasos, frases: textoDeClase(nodos, 'detail-situacion').join(' '), rotulos: textoDeClase(nodos, 'detail-total-label'), importesDeCobro: conClase(nodos, 'detail-cobro-importe').length };
}

const PRESUPUESTO = Object.freeze({
  id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1,
  status: 'accepted', total: '326.70', currency: 'EUR', payToken: 'tok1',
  lines: [{ concept: 'Punto de luz', qty: 1, price: 270, tax: 0.21 }],
  createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z',
  customer: { id: 3, name: 'Ana Ruiz', phone: '34000000001', email: null, notes: null },
  merchant: { id: 7, name: 'QA 2155', defaultCurrency: 'EUR' }, charge: null, invoices: [],
  decision: { acceptedAt: '2026-09-20T10:00:00.000Z', rejectedAt: null, decisionChannel: 'backoffice', paymentTerms: 'FIFTY_FIFTY' },
  billingPlan: [], nextStage: null, hasCustomPlan: false, asignados: [], waDelivery: null, tags: null,
  internalNotes: null, signatureUrl: null, firmaConTrazo: false, albaranOrigen: { elegible: false, jobId: null },
});
const tramo = (index, amount) => ({ index, label: `Tramo ${index}`, percent: 50, amount, currency: 'EUR' });
const fra = (id, extra = {}) => ({ id, number: `F-${id}`, status: 'paid', total: '163.35', currency: 'EUR', createdAt: '2026-09-21T10:00:00.000Z', ...extra });
const PLAN2 = [tramo(0, 163.35), tramo(1, 163.35)];
const A_MEDIAS = { invoices: [fra(9)], billingPlan: PLAN2, nextStage: PLAN2[1] };

async function presupuesto(cambios = {}, modo = 'fiscal') {
  const q = { ...PRESUPUESTO, ...cambios };
  const banco = cargarDashboard(RAIZ, { datos: (u) => (/\/admin\/quotes\/1$/.test(String(u)) ? q : []) });
  banco.ctx.appModoEmision = modo;
  banco.ctx.renderAppView = () => {};
  const r = await pintarVista(banco, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 la ficha de presupuesto revienta: ${r.error && r.error.message}`);
  const nodos = todos(r.contenedor);
  const pasos = nodos.filter((n) => n.dataset && n.dataset.paso).map((n) => n.dataset.paso);
  assert.ok(pasos.length >= 3, '🔴 CIEGO: no veo los pasos del presupuesto.');
  return { pasos, frases: textoDeClase(nodos, 'detail-situacion').join(' '), rotulos: textoDeClase(nodos, 'detail-total-label').filter((t) => t !== 'Estado'), importe: textoDeClase(nodos, 'detail-total-amount').join(' '), botones: botones(nodos) };
}

test('SCRUM-2155 · factura cobrada que no consta enviada: «Enviada» NO sale hecha', async () => {
  const f = await factura({ status: 'paid', paidAt: '2026-11-05T10:00:00.000Z' });
  assert.deepEqual(f.pasos, ['hecho', 'pendiente', 'hecho']);
  assert.ok(f.rotulos.includes('Cobrado'), f.rotulos.join('|'));
});

test('SCRUM-2155 · factura anulada: «Enviada» no es lo que toca ahora, y se dice que no hay que cobrarla', async () => {
  const f = await factura({ status: 'annulled' });
  assert.deepEqual(f.pasos, ['hecho', 'pendiente', 'final']);
  assert.ok(f.rotulos.includes('Factura sin efecto'), f.rotulos.join('|'));
  assert.equal(f.frases, 'No hay que cobrarla. Sigue guardada, no se ha borrado.');
});

test('SCRUM-2155 · rectificativa: ni enviada, ni «Cobrado», ni frase', async () => {
  const f = await factura({ type: 'R1', status: 'paid', total: -326.7 });
  assert.deepEqual(f.pasos, ['hecho', 'pendiente', 'final']);
  assert.deepEqual([f.rotulos[0], f.frases], ['Total', '']);
  assert.equal((await factura({ type: 'R1', status: 'annulled' })).frases, '');
  assert.equal((await factura({ rectifiedBy: [{ id: 8 }] })).rotulos[0], 'Total');
});

test('SCRUM-2155 · factura pendiente con enlace de cobro: no se pinta ningún «Cobro»', async () => {
  const f = await factura({ chargeId: 5, estadoDelCobro: 'pending' });
  assert.equal(f.importesDeCobro, 0, '🔴 pinta un importe cobrado que no ha entrado');
  assert.deepEqual(f.rotulos, ['Te falta por cobrar']);
  const pagada = await factura({ chargeId: 5, status: 'paid', paidAt: '2026-11-05T10:00:00.000Z' });
  assert.equal(pagada.importesDeCobro, 1, '🔴 CIEGO: con el dinero dentro tampoco se pinta');
});

test('SCRUM-2155 · la frase de envío de la factura solo afirma lo registrado', async () => {
  assert.equal((await factura()).frases, 'No consta que la hayas enviado desde YaQu.');
  assert.equal((await factura({ waDelivery: { status: 'failed' } })).frases, 'No consta que la hayas enviado desde YaQu.');
  assert.equal((await factura({ waDelivery: { status: 'sent' } })).frases, 'Enviada por WhatsApp.');
  assert.equal((await factura({ correoEnviado: true })).frases, 'Enviada por correo.');
  assert.equal((await factura({ correoEnviado: true, waDelivery: { status: 'read' } })).frases, 'Enviada por WhatsApp y por correo.');
  assert.equal((await factura({ type: 'JUST', number: 'J-1' })).frases, 'No consta que lo hayas enviado desde YaQu.');
});

test('SCRUM-2155 · «Vence el» solo si aún no ha vencido', async () => {
  const dia = (n) => new Date(Date.now() + n * 864e5).toISOString();
  assert.match((await factura({ dueDate: dia(10) })).frases, /Vence el \d+ \S+ \d{4}\.$/);
  assert.doesNotMatch((await factura({ dueDate: dia(-3) })).frases, /Vence/);
  assert.doesNotMatch((await factura({ status: 'expired', dueDate: dia(10) })).frases, /Vence/);
  assert.doesNotMatch((await factura({ status: 'paid', dueDate: dia(10) })).frases, /Vence/);
});

test('SCRUM-2155 · presupuesto 50/50 con una mitad cobrada: ni «Cobrada» ni «Ver factura»', async () => {
  const p = await presupuesto(A_MEDIAS);
  assert.equal(p.pasos[4], 'pending', '🔴 «Cobrada» sale hecha con media factura cobrada');
  assert.equal(p.rotulos[0], 'Te falta por cobrar');
  assert.match(p.importe, /163,35/);
  assert.match(p.frases, /^Cobrado 163,35 € de 326,70 €$/);
  assert.ok(!p.botones.some((b) => /Ver factura/.test(b)), '🔴 el siguiente paso es ver la ya cobrada');
  assert.ok(p.botones.includes('Generar 2ª factura (50% restante)'), p.botones.join('|'));
});

test('SCRUM-2155 · presupuesto cobrado entero: «Cobrada» hecha y «Ver factura» (control)', async () => {
  const p = await presupuesto({ invoices: [fra(9), fra(10)], billingPlan: PLAN2 });
  assert.equal(p.pasos[4], 'done');
  assert.equal(p.rotulos[0], 'Cobrado');
  assert.ok(p.botones.some((b) => /Ver factura/.test(b)), p.botones.join('|'));
});

test('SCRUM-2155 · si lo que falta no es UN importe del servidor, no se calcula', async () => {
  const plan3 = [tramo(0, 100), tramo(1, 100), tramo(2, 126.7)];
  const p = await presupuesto({ hasCustomPlan: true, billingPlan: plan3, nextStage: plan3[1], invoices: [fra(9, { total: '100.00' })] });
  assert.equal(p.rotulos[0], 'Total');
  assert.match(p.importe, /326,70/);
  const conR1 = await presupuesto({ invoices: [fra(9, { total: '326.70' }), fra(10, { total: '-326.70' })] });
  assert.deepEqual([conR1.rotulos[0], conR1.frases, conR1.pasos[4]], ['Total', '', 'pending']);
  const anulada = await presupuesto({ invoices: [fra(9, { status: 'annulled' }), fra(10)], billingPlan: PLAN2 });
  assert.equal(anulada.pasos[4], 'pending', '🔴 la anulada cuenta como cobrada');
});

test('SCRUM-2155 · en modo justificante el importe se queda en «Total»', async () => {
  assert.equal((await presupuesto({}, 'receipt')).rotulos[0], 'Total');
  assert.equal((await presupuesto()).rotulos[0], 'Te falta por cobrar');
});

test('SCRUM-2155 · «Enviada» del presupuesto: solo con algo que lo diga', async () => {
  const paso = async (c) => (await presupuesto(c)).pasos[1];
  assert.equal(await paso({ status: 'draft' }), 'current');
  assert.equal(await paso({ status: 'expired' }), 'done');
  assert.equal(await paso({ status: 'sent' }), 'done');
  assert.equal(await paso({}), 'pending', '🔴 aceptado por el profesional no demuestra que saliera');
  assert.equal(await paso({ decision: { ...PRESUPUESTO.decision, decisionChannel: 'whatsapp' } }), 'done');
  assert.equal(await paso({ waDelivery: { status: 'delivered' } }), 'done');
  assert.equal((await presupuesto({ status: 'draft' })).frases, 'No consta que lo hayas enviado desde YaQu.');
});
