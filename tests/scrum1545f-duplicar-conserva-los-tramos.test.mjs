// tests/scrum1545f-duplicar-conserva-los-tramos.test.mjs — SCRUM-1545f (S2)
//
// Un presupuesto con plan de cobro por tramos (30 % señal / 70 % fin de obra) se duplicaba en «100% al
// aceptar»: el detalle trae los tramos resueltos en `billingPlan` y `hasCustomPlan`, y «Duplicar» no
// los copiaba. Mismo método que SCRUM-1545e: el detalle lo produce `getQuoteDetailAdmin` de `dist`, y se
// mide el viaje entero hasta el cuerpo que acepta `CreateQuoteSchema`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = pathToFileURL(path.join(RAIZ, 'dist')).href + '/';
const require = createRequire(import.meta.url);
const { CreateQuoteSchema } = require(path.join(RAIZ, 'dist/core/validation/schemas.js'));
const moduloPrisma = await import(DIST + 'core/db/prisma.js');
const { getQuoteDetailAdmin } = await import(DIST + 'modules/system/quoteAdmin.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "tpl.customStages = tramos; }",
    a: '}',
    cae: 'un 30/70 duplicado se abre y se crea con sus tramos',
  },
  {
    fichero: 'public/dashboard/js/quotesView.js',
    de: '        ponerTramos(template); // SCRUM-1545f',
    a: '',
    cae: 'un 30/70 duplicado se abre y se crea con sus tramos',
  },
];
const MERCHANT = 7;
const CLIENTE = { id: 3, name: 'Cliente 1545f', phone: '34000154501', mobile: null, email: null, notes: null };
const respirar = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const texto = (n) => String(n.textContent || '');

const presupuesto = (extra) => ({
  id: 12, merchantId: MERCHANT, customerId: 3, status: 'sent', total: '121.00', currency: 'EUR',
  lines: [{ concept: 'Revisión caldera', qty: 1, price: 100, tax: 0.21 }],
  quoteNumber: 12, revision: 0, teamMemberId: null, discountGlobalAmount: null,
  docHeaderText: null, docFooterText: null, docFields: null,
  createdAt: new Date('2026-11-28T10:00:00Z'), updatedAt: new Date('2026-11-28T10:00:00Z'),
  internalNotes: null, tiers: null, selectedTierId: null, signatureUrl: null, pdfUrl: null,
  chargeId: null, decisionToken: 'tok12', paymentTerms: null, customBillingPlan: null, tags: null,
  customer: CLIENTE,
  merchant: { id: MERCHANT, name: 'QA 1545f', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null },
  charge: null, Invoice: [], ...extra,
});

/** El detalle que saldría por el cable, hecho por la función REAL del servidor. */
async function detalleReal(extra) {
  const quote = presupuesto(extra);
  moduloPrisma.prisma.quote = {
    findFirst: async ({ where = {} } = {}) => (where.id === quote.id && where.merchantId === MERCHANT ? quote : null),
    findMany: async () => [quote],
    findUnique: async () => ({ decisionToken: quote.decisionToken }),
    update: async () => { throw new Error('el detalle no debería escribir'); },
  };
  const d = JSON.parse(JSON.stringify(await getQuoteDetailAdmin(quote.id, MERCHANT)));
  assert.equal(d.id, 12, 'SUELO: el detalle no es el del presupuesto pedido');
  return d;
}

function banco(detalle) {
  const posts = [];
  const fetch = async (url, opts) => {
    const u = String(url);
    let cuerpo = {};
    if (/\/admin\/customers/.test(u)) cuerpo = [CLIENTE];
    else if (/\/admin\/merchant$/.test(u)) cuerpo = { id: MERCHANT, defaultCurrency: 'EUR', clausulasPresupuesto: [] };
    else if (/\/quote\/create/.test(u) && opts?.method === 'POST') { posts.push(JSON.parse(String(opts.body))); cuerpo = { id: 99, number: 99, status: 'draft' }; }
    else if (/\/admin\/quotes\/\d+$/.test(u)) cuerpo = detalle;
    return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '' };
  };
  const b = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  b.ctx.appMerchantId = MERCHANT;
  const navegaciones = [];
  b.ctx.renderAppView = (vista, opciones) => { navegaciones.push({ vista, opciones }); };
  return { b, posts, navegaciones };
}

/** Pulsa «Duplicar» sobre ese presupuesto y luego «Generar». Devuelve qué se vio y qué se mandó. */
async function duplicarYGenerar(extra, { seCrea = true } = {}) {
  const k = banco(await detalleReal(extra));
  await k.b.ctx.duplicateQuote(12);
  assert.equal(k.navegaciones.length, 1, 'SUELO: «Duplicar» no ha abierto el editor');
  const plantilla = JSON.parse(JSON.stringify(k.navegaciones[0].opciones.template));
  const r = await pintarVista(k.b, 'renderQuotesView', plantilla);
  assert.equal(r.error, null, `SUELO: el editor no monta: ${r.error && r.error.message}`);
  await respirar();
  const selects = todos(r.contenedor).filter((x) => x.tagName === 'SELECT');
  const cobro = selects.find((s) => todos(s).some((o) => o.value === 'FIFTY_FIFTY'));
  const cliente = selects.find((x) => x.name === 'customer_id');
  assert.ok(cobro && cliente, 'SUELO: el editor no tiene el selector de cobro o el de cliente');
  const enPantalla = cobro.value;
  const nodos = todos(r.contenedor);
  const etiquetas = nodos.filter((x) => x.tagName === 'INPUT' && x.placeholder === 'Etiqueta (p. ej. Anticipo)').map((x) => x.value);
  const porcientos = nodos.filter((x) => x.tagName === 'INPUT' && x.placeholder === '%').map((x) => String(x.value));
  const suma = nodos.map(texto).find((t) => /^Suman /.test(t)) || null;
  cliente.value = String(CLIENTE.id);
  cliente.disparar('change');
  await respirar();
  const generar = todos(r.contenedor).find((x) => x.tagName === 'BUTTON' && /^Generar/.test(texto(x)));
  assert.ok(generar, 'SUELO: la pantalla no tiene «Generar»');
  generar.disparar('click');
  await respirar(20);
  if (!seCrea) return { enPantalla, etiquetas, porcientos, suma, posts: k.posts.length };
  assert.equal(k.posts.length, 1, 'SUELO: «Generar» no ha llegado al POST /quote/create');
  const leido = CreateQuoteSchema.safeParse(k.posts[0]);
  assert.ok(leido.success, `🔴 el servidor rechaza la copia: ${leido.error && leido.error.message}`);
  return { enPantalla, etiquetas, porcientos, suma, guardado: leido.data.paymentTerms, plan: leido.data.customBillingPlan };
}

const TRAMOS = [{ percentage: 0.3, label: 'Señal' }, { percentage: 0.7, label: 'Fin de obra' }];

test('SCRUM-1545f · 🔴 un 30/70 duplicado se abre y se crea con sus tramos', async () => {
  const c = await duplicarYGenerar({ customBillingPlan: TRAMOS });
  assert.equal(c.enPantalla, 'CUSTOM', '🔴 la copia se abre con otra forma de cobro');
  assert.deepEqual(c.etiquetas, ['Señal', 'Fin de obra'], '🔴 el editor no enseña las etiquetas del original');
  assert.deepEqual(c.porcientos, ['30', '70'], '🔴 el editor no enseña los porcentajes del original');
  assert.deepEqual(c.plan, TRAMOS, '🔴 la copia se crea con otro plan de cobro');
  assert.equal(c.guardado, null, '🔴 con tramos, la condición fija tiene que ir vacía');
});

test('SCRUM-1545f · los porcentajes que en coma flotante no son exactos vuelven como se escribieron', async () => {
  const plan = [7, 28, 65].map((p, i) => ({ percentage: p / 100, label: `Tramo ${i + 1}` }));
  assert.notEqual(plan[0].percentage * 100, 7, 'SUELO: 0,07 × 100 ya es exacto y este caso no mide nada');
  const c = await duplicarYGenerar({ customBillingPlan: plan });
  assert.deepEqual(c.porcientos, ['7', '28', '65'], '🔴 el editor enseña un porcentaje con ruido');
  assert.deepEqual(c.plan, plan, '🔴 la copia se crea con otro plan de cobro');
});

test('SCRUM-1545f · un plan con una condición fija además guardada: mandan los tramos, como al facturar', async () => {
  const c = await duplicarYGenerar({ paymentTerms: 'MANUAL', customBillingPlan: TRAMOS });
  assert.equal(c.enPantalla, 'CUSTOM');
  assert.deepEqual(c.plan, TRAMOS);
});

test('SCRUM-1545f · 🔴 un tramo ilegible se queda en blanco y no deja crear la copia: no se inventa', async () => {
  const c = await duplicarYGenerar({ customBillingPlan: [{ percentage: 'x', label: 'Señal' }, { percentage: 0.7 }] }, { seCrea: false });
  assert.equal(c.enPantalla, 'CUSTOM', '🔴 un plan ilegible se ha convertido en otra forma de cobro');
  assert.deepEqual(c.porcientos, ['', '70'], '🔴 se ha inventado un porcentaje');
  assert.deepEqual(c.etiquetas, ['Señal', ''], '🔴 se ha inventado una etiqueta');
  assert.match(String(c.suma), /deben sumar 100 %/, '🔴 el editor no dice que los tramos no suman');
  assert.equal(c.posts, 0, '🔴 la copia se ha creado con un plan que no se podía leer');
});

test('SCRUM-1545f · CONTROL: sin plan por tramos, la copia sale como salía y no manda plan', async () => {
  for (const paymentTerms of ['FULL_UPFRONT', 'FIFTY_FIFTY', 'MANUAL']) {
    const c = await duplicarYGenerar({ paymentTerms });
    assert.equal(c.enPantalla, paymentTerms);
    assert.equal(c.guardado, paymentTerms);
    assert.deepEqual(c.etiquetas, [], '🔴 ha aparecido un tramo que nadie guardó');
    assert.equal(c.plan, undefined);
  }
});
