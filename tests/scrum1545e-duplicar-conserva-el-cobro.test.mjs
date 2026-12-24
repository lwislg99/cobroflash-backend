// tests/scrum1545e-duplicar-conserva-el-cobro.test.mjs — SCRUM-1545e (S2)
//
// «Duplicar» leía `detail.paymentTerms`, pero `getQuoteDetailAdmin` (quoteAdmin.ts) sólo manda la
// forma de cobro en `detail.decision.paymentTerms`: un 50/50 duplicado abría el editor en «100% al
// aceptar», sin decirlo, y así se creaba la copia.
//
// El detalle NO se inventa aquí: lo produce `getQuoteDetailAdmin` de `dist` con `prisma` de doble y
// pasado por JSON. Las pruebas anteriores de «Duplicar» ponían `paymentTerms` en la raíz del detalle,
// una forma que el servidor no manda, y por eso no lo vieron. Se mide el VIAJE entero: detalle real →
// «Duplicar» → editor → «Generar» → cuerpo del POST → `CreateQuoteSchema` del servidor.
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
    de: '    paymentTerms: detail.decision?.paymentTerms ?? detail.paymentTerms ?? null,',
    a: '    paymentTerms: detail.paymentTerms || null,',
    cae: 'un 50/50 duplicado se abre y se crea en 50/50',
  },
];

const MERCHANT = 7;
const CLIENTE = { id: 3, name: 'Cliente 1545e', phone: '34000154501', mobile: null, email: null, notes: null };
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
  merchant: { id: MERCHANT, name: 'QA 1545e', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null },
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
async function duplicarYGenerar(extra) {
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
  cliente.value = String(CLIENTE.id);
  cliente.disparar('change');
  await respirar();
  const generar = todos(r.contenedor).find((x) => x.tagName === 'BUTTON' && /^Generar/.test(texto(x)));
  assert.ok(generar, 'SUELO: la pantalla no tiene «Generar»');
  generar.disparar('click');
  await respirar(20);
  assert.equal(k.posts.length, 1, 'SUELO: «Generar» no ha llegado al POST /quote/create');
  const leido = CreateQuoteSchema.safeParse(k.posts[0]);
  assert.ok(leido.success, `🔴 el servidor rechaza la copia: ${leido.error && leido.error.message}`);
  return { enPantalla, guardado: leido.data.paymentTerms, plan: leido.data.customBillingPlan };
}

test('SCRUM-1545e · 🔴 un 50/50 duplicado se abre y se crea en 50/50', async () => {
  const c = await duplicarYGenerar({ paymentTerms: 'FIFTY_FIFTY' });
  assert.equal(c.enPantalla, 'FIFTY_FIFTY', '🔴 la copia se abre con otra forma de cobro');
  assert.equal(c.guardado, 'FIFTY_FIFTY', '🔴 la copia se crea con otra forma de cobro');
});

test('SCRUM-1545e · 🔴 un «Solo presupuesto» duplicado sigue sin facturación automática', async () => {
  const c = await duplicarYGenerar({ paymentTerms: 'MANUAL' });
  assert.equal(c.enPantalla, 'MANUAL', '🔴 la copia se abre con otra forma de cobro');
  assert.equal(c.guardado, 'MANUAL', '🔴 la copia se crea con otra forma de cobro');
});

test('SCRUM-1545e · CONTROL: un «100% al aceptar» duplicado sigue igual', async () => {
  const c = await duplicarYGenerar({ paymentTerms: 'FULL_UPFRONT' });
  assert.equal(c.enPantalla, 'FULL_UPFRONT');
  assert.equal(c.guardado, 'FULL_UPFRONT');
});