// tests/scrum2155c-preguntar-antes-de-facturar.test.mjs — SCRUM-2155 ③
//
// «Cobrar ahora» emitía la factura al primer toque, sin decir cuánto ni que no tiene vuelta atrás. Ahora los
// dos botones de la ficha (el del siguiente paso y el de Facturas) abren la misma hoja, y solo su «Generar
// factura» deja salir la petición. Vista REAL, con el banco.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '      if (!confirmado) return;\n      btnInvoice.disabled = true;', a: '      btnInvoice.disabled = true;',
    cae: 'SCRUM-2155 · «Generar factura» no emite nada sin confirmar, por ninguno de los dos caminos' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '      if (preguntandoFactura) return;\n', a: '',
    cae: 'SCRUM-2155 · confirmada con doble toque, sale UNA petición' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'const importeDeLaFactura = quote.nextStage ? quote.nextStage.amount', a: 'const importeDeLaFactura = quote.nextStage ? quote.total',
    cae: 'SCRUM-2155 · la hoja dice presupuesto, cliente, importe de ESA factura y el aviso firmado' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '        ofrecerFactura(); // SCRUM-2155 · la que falta\n', a: '',
    cae: 'SCRUM-2155 · a medias, el siguiente paso es «Generar 2ª factura»' },
];

const limpio = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const texto = (n) => limpio([n.textContent || '', ...(n.hijos || []).map(texto)].join(' '));
const conClase = (nodos, c) => nodos.filter((n) => String(n.className || '').split(/\s+/).includes(c));
const botones = (nodos) => nodos.filter((n) => n.tagName === 'BUTTON');
const rotulos = (nodos) => botones(nodos).map((b) => limpio(b.textContent || b.innerHTML));
const boton = (nodos, t) => botones(nodos).find((b) => limpio(b.textContent || b.innerHTML) === t);
const espera = () => new Promise((r) => setTimeout(r, 5));

const AVISO = 'Una factura generada no se puede editar ni borrar. Repasa el importe antes de seguir.';
const PLAN = [0, 1].map((index) => ({ index, label: `ZZ${index}`, percent: 50, amount: index ? 163.34 : 163.36, currency: 'EUR' }));
const COBRADA = [{ id: 9, number: 'F-9', status: 'paid', total: '163.36', currency: 'EUR', createdAt: '2026-12-10T10:00:00Z' }];

async function ficha(cambios = {}, modo = 'fiscal') {
  const q = { id: 1, number: 12, quoteNumber: 12, revision: 0, numeroConRevision: '12', revisiones: [], vigenteId: 1, status: 'accepted', total: '326.70', currency: 'EUR', payToken: 't',
    lines: [{ concept: 'ZZ', qty: 1, price: 270, tax: 0.21 }], createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z',
    customer: { id: 3, name: 'Ana Ruiz', phone: '34000000001', email: 'zz@ejemplo.test', tieneNumeroDeContacto: true },
    merchant: { id: 7, name: 'QA', defaultCurrency: 'EUR' }, charge: null, invoices: [], decision: { paymentTerms: 'FIFTY_FIFTY' }, billingPlan: PLAN, nextStage: PLAN[0],
    hasCustomPlan: false, asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false, albaranOrigen: { elegible: false }, ...cambios };
  const banco = cargarDashboard(RAIZ, { datos: (u) => (/\/admin\/quotes\/1$/.test(String(u)) ? q : []) });
  const emitidas = [];
  const leer = banco.ctx.fetch;
  banco.ctx.appModoEmision = modo;
  banco.ctx.appUserRole = 'admin';
  banco.ctx.renderAppView = () => {};
  banco.ctx.fetch = async (u, o) => {
    if (o && o.method === 'POST') { emitidas.push(String(u)); return { ok: true, json: async () => ({ ok: true }) }; }
    return leer(u, o);
  };
  const r = await pintarVista(banco, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 la ficha revienta: ${r.error && r.error.message}`);
  const nodos = () => todos(r.contenedor);
  const cuerpo = banco.ctx.document.body;
  const hojas = () => conClase(todos(cuerpo), 'modal-overlay');
  const siguiente = () => { const b = conClase(nodos(), 'detail-next'); return b.length ? todos(b[0]) : []; };
  assert.ok(rotulos(nodos()).includes('← Volver'), '🔴 CIEGO: no veo la cabecera.');
  return { nodos, siguiente, hojas, emitidas, enHoja: (t) => { const h = hojas(); return h.length ? boton(todos(h[0]), t) : undefined; } };
}

test('SCRUM-2155 · «Generar factura» no emite nada sin confirmar, por ninguno de los dos caminos', async () => {
  for (const camino of ['siguiente paso', 'Facturas']) {
    const f = await ficha();
    const b = camino === 'Facturas' ? boton(f.nodos(), 'Generar 1ª factura (50%)') : boton(f.siguiente(), 'Generar factura');
    assert.ok(b, `🔴 ${camino}: no está el botón: ${rotulos(f.nodos()).join('|')}`);
    b.click();
    await espera();
    assert.equal(f.hojas().length, 1, `🔴 ${camino}: no pregunta`);
    assert.deepEqual(f.emitidas, [], `🔴 ${camino}: ha emitido sin confirmar`);
    f.enHoja('Cancelar').click();
    await espera();
    assert.equal(f.hojas().length, 0, `🔴 ${camino}: «Cancelar» no cierra`);
    assert.deepEqual(f.emitidas, [], `🔴 ${camino}: ha emitido al cancelar`);
    b.click();
    await espera();
    assert.equal(f.hojas().length, 1, `🔴 ${camino}: tras cancelar ya no se puede volver a intentar`);
  }
});

test('SCRUM-2155 · confirmada con doble toque, sale UNA petición', async () => {
  const f = await ficha();
  const b = boton(f.siguiente(), 'Generar factura');
  b.click();
  b.click();
  await espera();
  assert.equal(f.hojas().length, 1, '🔴 dos toques abren dos hojas');
  const si = f.enHoja('Generar factura');
  si.click();
  si.click();
  await espera();
  assert.deepEqual(f.emitidas, ['/admin/quotes/1/invoice']);
});

test('SCRUM-2155 · la hoja dice presupuesto, cliente, importe de ESA factura y el aviso firmado', async () => {
  const f = await ficha();
  boton(f.siguiente(), 'Generar factura').click();
  await espera();
  const t = texto(f.hojas()[0]);
  const dialogo = conClase(todos(f.hojas()[0]), 'modal')[0];
  const titulo = todos(dialogo).find((n) => n.id && n.id === dialogo.getAttribute('aria-labelledby'));
  assert.equal(titulo && titulo.textContent, 'Generar factura', '🔴 el diálogo no tiene nombre para un lector de pantalla');
  assert.match(t, /Presupuesto #12 · Ana Ruiz/);
  assert.match(t, /163,36/, `🔴 no es el importe del tramo: ${t}`);
  assert.ok(t.includes(AVISO), t);
  const una = await ficha({ decision: { paymentTerms: 'MANUAL' }, billingPlan: [], nextStage: null });
  boton(una.siguiente(), 'Generar factura').click();
  await espera();
  assert.match(texto(una.hojas()[0]), /326,70/);
  una.enHoja('Generar factura').click();
  await espera();
  assert.deepEqual(una.emitidas, ['/admin/quotes/1/invoice-manual']);
});

test('SCRUM-2155 · a medias, el siguiente paso es «Generar 2ª factura»', async () => {
  const f = await ficha({ invoices: COBRADA, nextStage: PLAN[1] });
  assert.ok(rotulos(f.siguiente()).includes('Generar 2ª factura'), rotulos(f.siguiente()).join('|'));
  boton(f.siguiente(), 'Generar 2ª factura').click();
  await espera();
  assert.match(texto(f.hojas()[0]), /Generar 2ª factura.*163,34/);
  f.enHoja('Generar factura').click();
  await espera();
  assert.deepEqual(f.emitidas, ['/admin/quotes/1/invoice']);
});

test('SCRUM-2155 · en modo justificante no se ofrece facturar, ni entero ni a medias', async () => {
  for (const cambios of [{}, { invoices: COBRADA, nextStage: PLAN[1] }]) {
    const f = await ficha(cambios, 'receipt');
    assert.equal(rotulos(f.nodos()).some((t) => /^Generar /.test(t)), false, rotulos(f.nodos()).join('|'));
  }
});
