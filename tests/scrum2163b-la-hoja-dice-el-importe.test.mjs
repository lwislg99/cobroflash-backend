// tests/scrum2163b-la-hoja-dice-el-importe.test.mjs — SCRUM-2163 (la mitad de pantalla)
//
// La hoja «Generar factura» pide repasar el importe, y enseñaba el `total` guardado del presupuesto: con
// 1.850,50 € al 21 % decía 2.239,11 € y la factura salía por 2.239,10 €. Ahora enseña `importeProximaFactura`,
// que calcula el servidor con las funciones que emiten. Si no llega, la hoja sigue como estaba.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'fmtQuoteMoney(quote.importeProximaFactura ?? importeDeLaFactura, cur)', a: 'fmtQuoteMoney(importeDeLaFactura, cur)',
    cae: 'SCRUM-2163 · la hoja enseña el importe de la factura, no el total guardado' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'fmtQuoteMoney(quote.importeProximaFactura ?? importeDeLaFactura, cur)', a: 'fmtQuoteMoney(quote.importeProximaFactura, cur)',
    cae: 'SCRUM-2163 · si el importe no llega, la hoja sigue como estaba' },
];

const limpio = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const texto = (n) => limpio([n.textContent || '', ...(n.hijos || []).map(texto)].join(' '));
const conClase = (nodos, c) => nodos.filter((n) => String(n.className || '').split(/\s+/).includes(c));
const boton = (nodos, t) => nodos.find((n) => n.tagName === 'BUTTON' && limpio(n.textContent || n.innerHTML) === t);
const espera = () => new Promise((r) => setTimeout(r, 5));

const PLAN = [0, 1].map((index) => ({ index, label: `ZZ${index}`, percent: 50, amount: index ? 1119.55 : 1119.56, currency: 'EUR' }));
const SIN_TRAMOS = { decision: { paymentTerms: 'MANUAL' }, billingPlan: [], nextStage: null };

/** Pinta la ficha, pulsa el botón y devuelve los importes que se ven en la hoja. */
async function importesDeLaHoja(cambios, rotulo = 'Generar factura') {
  const q = { id: 1, number: 12, quoteNumber: 12, revision: 0, numeroConRevision: '12', revisiones: [], vigenteId: 1, status: 'accepted', total: '2239.11', currency: 'EUR', payToken: 't',
    lines: [{ concept: 'ZZ', qty: 1, price: 1850.5, tax: 0.21 }], createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z',
    customer: { id: 3, name: 'Ana Ruiz', phone: '34000000001', email: 'zz@ejemplo.test', tieneNumeroDeContacto: true },
    merchant: { id: 7, name: 'QA', defaultCurrency: 'EUR' }, charge: null, invoices: [], decision: { paymentTerms: 'FIFTY_FIFTY' }, billingPlan: PLAN, nextStage: PLAN[0],
    hasCustomPlan: false, asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false, albaranOrigen: { elegible: false }, ...cambios };
  const banco = cargarDashboard(RAIZ, { datos: (u) => (/\/admin\/quotes\/1$/.test(String(u)) ? q : []) });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.appUserRole = 'admin';
  banco.ctx.renderAppView = () => {};
  const r = await pintarVista(banco, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 la ficha revienta: ${r.error && r.error.message}`);
  const b = boton(todos(r.contenedor), rotulo);
  assert.ok(b, `🔴 CIEGO: no está «${rotulo}»`);
  b.click();
  await espera();
  const hojas = conClase(todos(banco.ctx.document.body), 'modal-overlay');
  assert.equal(hojas.length, 1, '🔴 CIEGO: no se ha abierto la hoja');
  return texto(hojas[0]).match(/[\d.]+,\d{2}/g);
}

test('SCRUM-2163 · la hoja enseña el importe de la factura, no el total guardado', async () => {
  assert.deepEqual(await importesDeLaHoja({ ...SIN_TRAMOS, importeProximaFactura: 2239.1 }), ['2.239,10']);
});

test('SCRUM-2163 · con tramos, primera y segunda, también manda el importe del servidor', async () => {
  // Aquí se separan a propósito del tramo, para ver de dónde sale la cifra.
  assert.deepEqual(await importesDeLaHoja({ importeProximaFactura: 1000.01 }), ['1.000,01']);
  const cobrada = [{ id: 9, number: 'F-9', status: 'paid', total: '1119.56', currency: 'EUR', createdAt: '2026-12-10T10:00:00Z' }];
  assert.deepEqual(await importesDeLaHoja({ invoices: cobrada, nextStage: PLAN[1], importeProximaFactura: 1000.02 }, 'Generar 2ª factura'), ['1.000,02']);
});

test('SCRUM-2163 · si el importe no llega, la hoja sigue como estaba', async () => {
  for (const sinDato of [{ importeProximaFactura: null }, {}]) {
    assert.deepEqual(await importesDeLaHoja({ ...SIN_TRAMOS, ...sinDato }), ['2.239,11']);
    assert.deepEqual(await importesDeLaHoja(sinDato), ['1.119,56']);
  }
});
