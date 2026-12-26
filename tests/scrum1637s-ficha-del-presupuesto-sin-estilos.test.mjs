// SCRUM-1637s · La ficha del presupuesto no mete estilos ni `on*=` en línea: lo que decían vive en styles.css con el MISMO valor.
// Los colores que dependen del dato (opción elegida o recomendada, margen en positivo o en negativo) eligen clase, y «+ Añadir
// gasto a este trabajo» abre Gastos desde un oyente.
//
// La igualdad en pantalla la mide `docs/master/evidencias/SCRUM-1637/banco-local-sin-estilos.mjs` (estados `ficha-*`); aquí se
// fija que las reglas y las clases no se separan, qué clase toca a cada dato y a dónde lleva el botón.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const leer = (f, ancla) => leerFuente(path.join(RAIZ, 'public/dashboard', f), { ancla });
const JS = leer('js/quotesDetailView.js', 'renderQuoteDetailView');
const CSS = leer('css/styles.css', '.pfic-tramos');
const CLASES = 34;

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.sig-row img.pfic-firma { max-width: 120px;', a: '.sig-row img.pfic-firma { max-width: 128px;', cae: 'SCRUM-1637s ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.pfic-margen--negativo .pfic-margen-cifra { color: var(--red-600); }', a: '', cae: 'SCRUM-1637s ①' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '<div class="pfic-tramos">', a: '<div style="display:flex">', cae: 'SCRUM-1637s ②' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '<div class="pfic-mant-titulo">', a: '<div>', cae: 'SCRUM-1637s ②' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "${positive ? '' : ' pfic-margen--negativo'}", a: "${positive ? ' pfic-margen--negativo' : ''}", cae: 'SCRUM-1637s ③' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "window.renderAppView('expenses'); });", a: "window.renderAppView('jobs'); });", cae: 'SCRUM-1637s ④' },
];

// Lo que decía cada `style="…"`, leído en la SCRUM-1637r antes de quitarlo.
const REGLAS = [
  ['.pfic-tramos-nota', 'font-size:12px;color:var(--muted);margin-bottom:6px'],
  ['.pfic-tramos', 'display:flex;gap:6px;flex-wrap:wrap'],
  ['.pfic-tramo', 'padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:var(--neutral-100);color:var(--neutral-600);border:1px solid var(--border)'],
  ['.pfic-tramo--recomendado', 'background:var(--green-50);color:var(--brand)'],
  ['.pfic-tramo--elegido', 'background:var(--green-100);color:var(--green-700);border:1px solid var(--green-500)'],
  ['.pfic-tramo-elegido', 'margin-top:6px;font-size:13px;color:var(--brand);font-weight:600'],
  ['.pfic-firmado', 'display:inline-flex;align-items:center;gap:6px;background:var(--brand-tint);color:var(--green-700);padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600;flex-shrink:0'],
  ['.sig-row img.pfic-firma', 'max-width:120px;max-height:44px;border:1px solid var(--border);border-radius:8px;background:var(--neutral-50);padding:3px;object-fit:contain'],
  ['.pfic-firma-nota', 'font-size:12px;color:var(--muted)'],
  ['.detail-dl dd.pfic-sin-datos', 'color:var(--muted)'],
  ['.pfic-total-fila', 'font-size:13px;color:var(--muted)'],
  ['.pfic-total', 'font-size:16px;color:var(--ink);font-weight:700;margin-top:2px'],
  ['.pfic-total-importe', 'font-size:18px'],
  ['.pfic-nota', 'margin:0;color:var(--muted);font-size:13px'],
  ['.pfic-notas-cab > .detail-section-title', 'margin:0'],
  ['.pfic-notas-privadas', 'font-size:11px;color:var(--muted);background:var(--neutral-100);padding:2px 8px;border-radius:999px'],
  ['.pfic-ingresos', 'color:var(--ink)'],
  ['.pfic-gastos', 'color:var(--red-600)'],
  ['.pfic-margen', 'background:var(--brand-tint);border-color:var(--green-100)'],
  ['.pfic-margen--negativo', 'background:var(--red-50);border-color:var(--red-50)'],
  ['.pfic-margen-cifra', 'color:var(--brand)'],
  ['.pfic-margen--negativo .pfic-margen-cifra', 'color:var(--red-600)'],
  ['.pfic-margen-porcentaje', 'font-size:12px'],
  ['.pfic-asignados', 'font-size:11.5px;color:var(--muted);margin-bottom:6px;font-weight:700;text-transform:uppercase;letter-spacing:.04em'],
  ['.pfic-asignado', 'display:flex;justify-content:space-between;font-size:13px;padding:5px 0;border-bottom:1px solid var(--neutral-100)'],
  ['.pfic-sin-gastos', 'font-size:13px;color:var(--muted)'],
  ['.pfic-anadir-gasto', 'margin-top:12px'],
  ['.pfic-mant-plan', 'display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap'],
  ['.pfic-mant-texto', 'font-size:13.5px;color:var(--ink)'],
  ['.pfic-mant-boton', 'min-height:44px'],
  ['.pfic-mant-titulo', 'font-size:13.5px;font-weight:600;color:var(--ink);margin-bottom:4px'],
  ['.pfic-mant-nota', 'font-size:12.5px;color:var(--muted);margin-bottom:10px'],
  ['.pfic-mant-fila', 'display:flex;gap:8px;align-items:center;flex-wrap:wrap'],
  ['.pfic-mant-cada', 'font-size:13px;color:var(--body)'],
  ['.pfic-mant-meses', 'margin:0 4px;padding:10px 12px;min-height:44px;border:1px solid var(--border);border-radius:8px;font-size:13px'],
];
const normal = (d) => d.split(';').map((x) => x.trim().replace(/\s*:\s*/, ':')).filter(Boolean).join(';');
const HOJA = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), dice: normal(m[2]) }));

test('SCRUM-1637s ① · cada estilo que iba en línea está en styles.css con el mismo valor', () => {
  for (const [selector, declaraciones] of REGLAS) {
    const dicen = HOJA.filter((r) => r.selector === selector).map((r) => r.dice);
    assert.ok(dicen.includes(declaraciones), `🔴 ${selector} no dice lo que decía su style en línea: ${JSON.stringify(dicen)}`);
  }
});

test('SCRUM-1637s ② · sin estilos ni on*= en línea, y la ficha pinta sus clases', () => {
  const enLinea = JS.split('\n').filter((l) => /style=\\?"|\son[a-z]{3,}="/.test(l)).map((l) => l.trim());
  assert.deepEqual(enLinea, [], '🔴 con la política estricta, ni se pinta ni corre');
  const clases = new Set(REGLAS.flatMap(([s]) => [...s.matchAll(/\.(pfic-[\w-]+)/g)].map((m) => m[1])));
  assert.equal(clases.size, CLASES, `🔴 CIEGO: ${clases.size} clases pfic- que buscar`);
  assert.deepEqual([...clases].filter((c) => !new RegExp(`["'\\s]${c}(?=["'\\s$])`).test(JS)), [], '🔴 la hoja viste clases que la vista ya no pone');
});

const PRESUPUESTO = {
  id: 1, number: 7, revision: 0, numeroConRevision: 'P7', revisiones: [], vigenteId: 1, status: 'accepted', total: '100.00', currency: 'EUR', payToken: null,
  lines: [{ concept: 'Punto de luz', qty: 2, price: 50, tax: 0.21 }], createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z',
  customer: { id: 3, name: 'Marta', phone: null, email: null }, merchant: { id: 1, name: 'Ejemplo', defaultCurrency: 'EUR' }, charge: null, invoices: [],
  decision: { acceptedAt: '2026-09-20T10:00:00.000Z', rejectedAt: null, paymentTerms: 'FULL_UPFRONT', evidence: null }, billingPlan: [], nextStage: null,
  hasCustomPlan: false, asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false, selectedTierId: 'best',
  tiers: [{ id: 'good', label: 'Básico', total: 1 }, { id: 'better', label: 'Estándar', total: 2, recommended: true }, { id: 'best', label: 'Premium', total: 3, recommended: true }],
};
async function ficha(margin) {
  const da = (cuerpo) => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) });
  const red = { fetch: async (u) => da(/\/margin\//.test(String(u)) ? { ok: true, revenue: 100, totalExpenses: 100 - margin, margin, marginPct: margin, currency: 'EUR', expenses: [] }
    : /\/admin\/quotes\/1$/.test(String(u)) ? PRESUPUESTO : /\/fotos$/.test(String(u)) ? { editable: true, fotos: [] } : []) };
  const { ctx } = cargarDashboard(RAIZ, { red });
  const caja = ctx.document.createElement('div');
  await ctx.renderQuoteDetailView(caja, 1);
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  const con = (clase) => todos(caja).filter((n) => String(n.className || '').split(/\s+/).includes(clase));
  return { ctx, con };
}

test('SCRUM-1637s ③ · el dato elige la clase: la opción y el signo del margen', async () => {
  const gana = await ficha(40), pierde = await ficha(-40);
  assert.deepEqual(gana.con('pfic-tramo').map((n) => n.className), ['pfic-tramo', 'pfic-tramo pfic-tramo--recomendado', 'pfic-tramo pfic-tramo--elegido']);
  assert.deepEqual(gana.con('pfic-margen').map((n) => n.className), ['margin-tile pfic-margen']);
  assert.deepEqual(pierde.con('pfic-margen').map((n) => n.className), ['margin-tile pfic-margen pfic-margen--negativo']);
});

test('SCRUM-1637s ④ · «+ Añadir gasto a este trabajo» abre Gastos, como hacía su onclick', async () => {
  const { ctx, con } = await ficha(40);
  const [boton] = con('pfic-anadir-gasto');
  assert.ok(boton, '🔴 CIEGO: no está el botón');
  const abiertas = [];
  ctx.window.renderAppView = (...a) => { abiertas.push(a); };
  boton.disparar('click');
  assert.deepEqual(abiertas, [['expenses']]);
});
