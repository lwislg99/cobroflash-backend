// tests/scrum1451c-nota-de-los-centimos.test.mjs — SCRUM-1451
//
// Cada factura de un plan se redondea por separado, y juntas pueden sumar 1 o 2 céntimos más o menos que el presupuesto.
// Está decidido así desde SCRUM-141, pero el profesional no lo leía en ningún sitio. Sale debajo de la lista de
// Facturas con el plan completo y esa diferencia. Con 0 no hace falta, y con 3 o más ya no es redondeo (c.24765).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FRASE = 'Las facturas pueden sumar 1 o 2 céntimos más o menos que el presupuesto, porque cada una se redondea por separado.';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'return diferencia === 1 || diferencia === 2;', a: 'return diferencia >= 1;', cae: 'SCRUM-1451 · 🔴 con 0 o con 3 céntimos o más, no sale' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'return diferencia === 1 || diferencia === 2;', a: 'return diferencia <= 2;', cae: 'SCRUM-1451 · 🔴 con 0 o con 3 céntimos o más, no sale' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'return diferencia === 1 || diferencia === 2;', a: 'return diferencia === 1;', cae: 'SCRUM-1451 · 🔴 plan completo y 1 o 2 céntimos: la nota sale debajo de las facturas' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'if (plan.length < 2 || facturas.length !== plan.length) return false;', a: 'if (plan.length < 2) return false;', cae: 'SCRUM-1451 · 🔴 si el plan no está completo, no sale' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "f.status === 'annulled' || ", a: '', cae: 'SCRUM-1451 · 🔴 con una factura anulada o un importe que no se lee, no sale' },
];

const respuesta = (cuerpo) => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) });

/** Abre la ficha y devuelve los nodos con la frase. `importes`: facturas ya hechas; `tramos`: cuántas prevé el plan. */
async function notas({ total, importes, tramos = 2, estados = [] }) {
  const plan = Array.from({ length: tramos }, (_, index) => ({ index, label: 'Tramo ' + (index + 1), percent: 1 / tramos, amount: importes[index] ?? importes[0], currency: 'EUR' }));
  const quote = {
    id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status: 'accepted', archivedAt: null,
    total, currency: 'EUR', payToken: 'tok', createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z',
    lines: [{ concept: 'Fusible', qty: 1, price: 2.81, tax: 0.21 }], tiers: null, clausulasExcluidas: [],
    decision: { acceptedAt: '2026-12-20T11:00:00.000Z', paymentTerms: 'FIFTY_FIFTY' }, hasCustomPlan: false,
    billingPlan: plan, nextStage: plan[importes.length] ?? null,
    invoices: importes.map((t, i) => ({ id: i + 1, number: 'F26000' + (i + 1), status: estados[i] || 'paid', total: t, currency: 'EUR', createdAt: '2026-12-21T10:00:00.000Z', stageLabel: null })),
    customer: { id: 3, name: 'Cliente de Prueba', phone: '34000000002', email: 'cliente@ejemplo.invalid', notes: null, tieneNumeroDeContacto: true },
  };
  const b = cargarDashboard(RAIZ, { red: { fetch: async (url) => respuesta(/\/admin\/quotes\/1$/.test(String(url)) ? quote : []) } });
  b.ctx.appModoEmision = 'fiscal';
  b.ctx.renderAppView = () => {};
  const r = await pintarVista(b, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 SUELO: la ficha revienta: ${r.error && r.error.message}`);
  const nodos = todos(r.contenedor);
  const orden = nodos.map((n) => String(n._texto || ''));
  if (importes.length) assert.ok(orden.some((t) => t.includes('F260001')), '🔴 CIEGO: la ficha no pinta las facturas');
  return { nodos: nodos.filter((n) => n._texto === FRASE), despues: orden.indexOf(FRASE) > orden.findLastIndex((t) => t.includes('F26000')) };
}

test('SCRUM-1451 · 🔴 plan completo y 1 o 2 céntimos: la nota sale debajo de las facturas', async () => {
  for (const caso of [
    { total: '3.40', importes: ['1.71', '1.71'] }, { total: '3.41', importes: ['1.71', '1.71'] }, { total: '3.44', importes: ['1.71', '1.71'] },
    { total: '10.00', importes: ['3.33', '3.33', '3.33'], tramos: 3 },
  ]) {
    const { nodos, despues } = await notas(caso);
    assert.equal(nodos.length, 1, `🔴 ${JSON.stringify(caso)}: la nota tiene que salir una vez`);
    assert.ok(despues, '🔴 la nota no está debajo de la lista de facturas');
  }
});

test('SCRUM-1451 · 🔴 con 0 o con 3 céntimos o más, no sale', async () => {
  for (const total of ['3.42', '3.39', '3.45', '50.00']) assert.equal((await notas({ total, importes: ['1.71', '1.71'] })).nodos.length, 0, `🔴 total ${total}`);
});

test('SCRUM-1451 · 🔴 si el plan no está completo, no sale', async () => {
  assert.equal((await notas({ total: '1.72', importes: ['1.71'] })).nodos.length, 0, '🔴 falta una factura');
  assert.equal((await notas({ total: '1.72', importes: ['1.71'], tramos: 1 })).nodos.length, 0, '🔴 una sola factura no es un plan');
  assert.equal((await notas({ total: '0.01', importes: [] })).nodos.length, 0, '🔴 sin facturas');
});

test('SCRUM-1451 · 🔴 con una factura anulada o un importe que no se lee, no sale', async () => {
  assert.equal((await notas({ total: '3.40', importes: ['1.71', '1.71'], estados: ['paid', 'annulled'] })).nodos.length, 0, '🔴 anulada');
  assert.equal((await notas({ total: '1.72', importes: ['1.71', ''] })).nodos.length, 0, '🔴 importe en blanco');
});
