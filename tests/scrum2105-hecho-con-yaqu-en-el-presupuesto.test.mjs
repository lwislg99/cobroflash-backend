// SCRUM-2105 · «HECHO CON YAQU» AL PIE DE LA PÁGINA DEL PRESUPUESTO, Y QUE ESE ORIGEN SE CUENTE.
//
// Decisión del fundador (24-dic-2026, SCRUM-1656 c.24552). Son dos mitades y sin la segunda la primera
// no mide nada: el pie enlaza a la portada con `?src=presupuesto`, y el formulario de alta sólo guardaba
// `src` si valía `profile` o `qr`, así que ese registro habría llegado SIN origen.
//
// La página, por su ruta real con `prisma` doblado; el alta, ejecutando el guion que se sirve.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { prisma } from '../dist/core/db/prisma.js';
import { BASE_URL } from '../dist/core/config/env.js';
import { quoteDecisionLandingRouter } from '../dist/modules/system/app/routes/quoteDecisionLanding.routes.js';
import { PRESUPUESTO_FIRMA_CSS } from '../dist/modules/system/app/routes/quoteDecisionEstilo.js';
import { ALTA_JS } from '../dist/modules/auth/app/routes/altaNavegador.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts',
    de: '/?src=presupuesto',
    a: '/',
    cae: 'el pie enlaza a la portada con su origen',
  },
  {
    fichero: 'src/modules/auth/app/routes/altaNavegador.ts',
    de: "'profile', 'qr', 'presupuesto'",
    a: "'profile', 'qr'",
    cae: 'el alta guarda el origen «presupuesto»',
  },
  {
    fichero: 'src/modules/system/app/routes/quoteDecisionEstilo.ts',
    de: '@media print { .pie-yaqu { display: none; } }',
    a: '',
    cae: 'no sale en la impresión',
  },
];

const TOKEN = 'abcdef0123456789abcdef0123456789';
const presupuesto = (status) => ({
  id: 9, quoteNumber: 1, currency: 'EUR', total: 121, status,
  createdAt: new Date('2026-12-10T10:00:00Z'), validUntil: null, paymentTerms: 'FULL',
  customBillingPlan: null, discountGlobalAmount: null, rejectedAt: null,
  acceptedAt: status === 'accepted' ? new Date('2026-12-11T10:00:00Z') : null,
  merchant: { id: 4242, email: 'taller@ejemplo.es', flags: null, name: 'Fontanería de juguete', legalName: null,
    logoUrl: null, address: null, country: 'ES', brandColor: '#aa0000', brandAccentColor: null, whatsappPhone: null,
    timezone: 'Europe/Madrid', slug: 'juguete', clausulasPresupuesto: null, llevaLibrosPorSii: null },
  customer: { name: 'Cliente' },
  lines: [{ concept: 'Cambio de grifo', qty: 1, price: 100, tax: 0.21 }],
});

async function pagina(status) {
  const antes = { findUnique: prisma.quote.findUnique, count: prisma.quote.count, crear: prisma.customerEvent.create };
  prisma.quote.findUnique = async () => presupuesto(status);
  prisma.quote.count = async () => 0;
  prisma.customerEvent.create = async () => ({});
  const capa = quoteDecisionLandingRouter.stack.find((l) => l.route?.path?.includes?.('/quote/:token'));
  assert.ok(capa, '🔴 CIEGO: no encuentro la ruta GET /quote/:token');
  let html = '';
  const res = { setHeader: () => res, status: () => res, redirect: () => res, send(b) { html = String(b); return res; } };
  try {
    await capa.route.stack[0].handle({ params: { token: TOKEN }, query: {}, headers: {} }, res);
  } finally {
    prisma.quote.findUnique = antes.findUnique; prisma.quote.count = antes.count; prisma.customerEvent.create = antes.crear;
  }
  return html;
}
const PIE = /<p class="pie-yaqu"[^>]*>([\s\S]*?)<\/p>/g;

/** Ejecuta el guion del alta con esa URL, rellena el formulario y devuelve lo que manda al servidor. */
async function loQueMandaElAlta(search) {
  const nodos = {}; const enviado = [];
  const nodo = (id) => (nodos[id] ||= { value: id === 'country' ? 'PT' : 'x', style: {}, oyentes: {},
    addEventListener(ev, fn) { this.oyentes[ev] = fn; } });
  const ctx = vm.createContext({ URLSearchParams, setTimeout: () => 0, console,
    location: { search }, window: { location: {} },
    document: { getElementById: nodo, querySelectorAll: () => [], querySelector: () => null },
    fetch: async (_u, init) => { enviado.push(JSON.parse(init.body)); return { ok: true, json: async () => ({}) }; } });
  vm.runInContext(ALTA_JS, ctx);
  await nodos['register-form'].oyentes.submit({ preventDefault() {} });
  assert.equal(enviado.length, 1, '🔴 CIEGO: el alta no ha mandado nada');
  return enviado[0].source;
}

test('SCRUM-2105 · el pie enlaza a la portada con su origen, una vez, fuera de la tarjeta y detrás de los botones', async () => {
  const html = await pagina('sent');
  assert.match(html, /class="btn-accept"/, '🔴 CIEGO: no es la cara de firmar');
  const pies = [...html.matchAll(PIE)];
  assert.equal(pies.length, 1, `🔴 esperaba UN pie y hay ${pies.length}`);
  assert.equal(pies[0][1].replace(/<[^>]+>/g, ''), 'Hecho con YaQu');
  assert.ok(pies[0][1].includes(`href="${BASE_URL}/?src=presupuesto"`), `🔴 enlace: ${pies[0][1]}`);
  for (const boton of ['btn-accept', 'enlace-rechazar']) {
    assert.ok(html.lastIndexOf(`class="${boton}"`) < pies[0].index, `🔴 el pie sale antes que ${boton}`);
  }
  assert.match(html.slice(0, pies[0].index), /<\/div>\s*$/, '🔴 el pie está dentro de la tarjeta, que se vacía al firmar');
});

test('SCRUM-2105 · también está en un presupuesto ya aceptado', async () => {
  const html = await pagina('accepted');
  assert.doesNotMatch(html, /class="btn-accept"/, '🔴 CIEGO: sigue siendo la cara de firmar');
  assert.equal([...html.matchAll(PIE)].length, 1);
});

test('SCRUM-2105 · no sale en la impresión ni se superpone a nada', () => {
  assert.match(PRESUPUESTO_FIRMA_CSS, /@media print \{ \.pie-yaqu \{ display: none; \} \}/);
  const regla = PRESUPUESTO_FIRMA_CSS.match(/\n\s*\.pie-yaqu \{([^}]*)\}/);
  assert.ok(regla, '🔴 CIEGO: no encuentro la regla del pie');
  assert.match(regla[1], /text-align: center/, '🔴 CIEGO: esa no es la regla del pie');
  assert.deepEqual(['position', 'z-index'].filter((p) => regla[1].includes(p)), []);
});

test('SCRUM-2105 · el alta guarda el origen «presupuesto», y sigue sin guardar uno cualquiera', async () => {
  assert.equal(await loQueMandaElAlta('?src=profile'), 'profile', '🔴 CIEGO: ni el origen de siempre');
  assert.equal(await loQueMandaElAlta('?src=qr'), 'qr');
  assert.equal(await loQueMandaElAlta('?src=presupuesto'), 'presupuesto');
  assert.equal(await loQueMandaElAlta('?src=otro'), undefined);
});
