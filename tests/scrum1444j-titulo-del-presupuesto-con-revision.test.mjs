// tests/scrum1444j-titulo-del-presupuesto-con-revision.test.mjs — SCRUM-1444j (S2)
//
// La ficha de la revisión 12.1 se titulaba «Presupuesto #12», igual que la de su original. El número lo
// manda HECHO el servidor (`numeroVisible`, con su almohadilla): aquí no se compone. Sin él, como siempre.
//
// QUÉ NO MIDE: que el servidor lo mande (`tests/scrum1444c-…`), ni el título de mientras carga (`scrum1482`).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const ID = 205;

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'const numeroDelTitulo = quote.numeroVisible || ', a: 'const numeroDelTitulo = ',
    cae: 'SCRUM-1444j · ① 🔴 la ficha de una revisión se titula con su revisión, en la cabecera y en la vista' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'quote.numeroVisible || `#${quote.number ?? id}`', a: "quote.numeroVisible || ''",
    cae: 'SCRUM-1444j · ② sin `numeroVisible`, el número de siempre' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'viewTitleEl.textContent = `${palabraDelDocumento} ${numeroDelTitulo}`;', a: 'viewTitleEl.textContent = `${palabraDelDocumento} #${quote.number}`;',
    cae: 'SCRUM-1444j · ① 🔴 la ficha de una revisión se titula con su revisión, en la cabecera y en la vista' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "'Copia de ' + (detail.numeroVisible || '#' + (detail.number ?? quoteId))", a: "'Copia de #' + (detail.number ?? quoteId)",
    cae: 'SCRUM-1444j · ③ 🔴 al duplicar una revisión, la copia la nombra; sin `numeroVisible`, como siempre' },
];

/** Los dos títulos de la ficha ya cargada: su cabecera y el de la vista. */
async function titulos(extra) {
  const presupuesto = {
    id: ID, number: 12, quoteNumber: 12, revision: 0, revisiones: [], vigenteId: ID, status: 'draft', total: '1.00', currency: 'EUR',
    lines: [{ concept: 'Punto de luz', qty: 1, price: 1, tax: 0 }], createdAt: '2026-12-01T09:00:00Z', updatedAt: '2026-12-01T09:00:00Z',
    customer: { id: 3, name: 'Cliente Ejemplo' }, merchant: { id: 7, name: 'Taller' }, charge: null, invoices: [],
    decision: {}, billingPlan: [], nextStage: null, asignados: [], albaranOrigen: { elegible: false }, ...extra,
  };
  const red = { fetch: async (url) => {
    const cuerpo = new RegExp(`/admin/quotes/${ID}$`).test(String(url)) ? presupuesto : [];
    return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '', blob: async () => ({}) };
  } };
  const banco = cargarDashboard(RAIZ, { red });
  banco.ctx.appLocale = { quote: 'Presupuesto', quotePlural: 'Presupuestos', quoteVerb: 'presupuesto', currency: 'EUR' };
  const vista = banco.mk('span');
  vista.id = 'view-title';
  vista.textContent = 'Presupuesto'; // el provisional del router (scrum1482)
  banco.ctx.document.body.appendChild(vista);
  const r = await pintarVista(banco, 'renderQuoteDetailView', ID);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  for (let i = 0; i < 40; i++) await new Promise((ok) => setImmediate(ok));
  const h2 = todos(r.contenedor).filter((n) => n.tagName === 'H2').map((n) => n.textContent);
  return { cabecera: h2[0], vista: vista.textContent };
}

test('SCRUM-1444j · ① 🔴 la ficha de una revisión se titula con su revisión, en la cabecera y en la vista', async () => {
  assert.deepEqual(await titulos({ revision: 1, numeroVisible: '#12.1' }), { cabecera: 'Presupuesto #12.1', vista: 'Presupuesto #12.1' });
});

test('SCRUM-1444j · ② sin `numeroVisible`, el número de siempre', async () => {
  for (const extra of [{}, { numeroVisible: null }]) {
    assert.deepEqual(await titulos(extra), { cabecera: 'Presupuesto #12', vista: 'Presupuesto #12' });
  }
});

test('SCRUM-1444j · ③ 🔴 al duplicar una revisión, la copia la nombra; sin `numeroVisible`, como siempre', async () => {
  for (const [extra, nombre] of [[{ numeroVisible: '#12.1' }, 'Copia de #12.1'], [{}, 'Copia de #12'], [{ numeroVisible: null }, 'Copia de #12']]) {
    const banco = cargarDashboard(RAIZ);
    const abiertas = [];
    banco.ctx.apiRequest = async () => ({ id: ID, number: 12, currency: 'EUR', lines: [], ...extra });
    banco.ctx.renderAppView = (vista, params) => { abiertas.push([vista, params.template.name]); };
    await banco.ctx.duplicateQuote(ID);
    assert.deepEqual(structuredClone(abiertas), [['quotes-new', nombre]]);
  }
});
