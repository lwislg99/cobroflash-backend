// tests/scrum2160-vista-previa-apartados.test.mjs — SCRUM-2160 (S4)
//
// «ASÍ LO VERÁ EL CLIENTE» ENSEÑA LOS APARTADOS COMO LA PÁGINA DE FIRMA.
//
// Decisión del orquestador, por delegación (SCRUM-2160 c.24274): con apartados, la tabla de la vista
// previa es la de la firma (Concepto · Cant. · Importe, sin IVA). Sin apartados, la de siempre.
//
// Se comparan LAS DOS VISTAS DE VERDAD: se monta el editor en el banco de vistas, se lee su vista
// previa, se pulsa «Generar» y las líneas del POST se le dan a la ruta real de la firma
// (`GET /pay/quote/:token`, de `dist/`). Lo que pinta una tiene que ser lo que pinta la otra.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { prisma } from '../dist/core/db/prisma.js';
import { quoteDecisionLandingRouter } from '../dist/modules/system/app/routes/quoteDecisionLanding.routes.js';
import { calcTotal } from '../dist/core/utils/utils.js';
import { calcVatBreakdown } from '../dist/modules/invoicing/domain/vat.service.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
require(path.join(RAIZ, 'public/dashboard/js/quoteDescuentos.js'));
require(path.join(RAIZ, 'public/dashboard/js/quoteApartados.js'));

/** Las mutaciones que tumban este test (contrato de `scripts/meta-guard-mutaciones.mjs`). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El defecto del ticket: vuelven las líneas sueltas.
    fichero: 'public/dashboard/js/quotesView.js',
    de: '    } else if (conApartados) {\n',
    a: '    } else if (false) {\n',
    cae: 'SCRUM-2160 · 🔴 en Agrupado, la vista previa pinta las mismas filas que la página de firma',
  },
  {
    // El modo «Agrupado» se ignora.
    fichero: 'public/dashboard/js/quotesView.js',
    de: '      if (l.agrupado !== true) {\n',
    a: '      if (true) {\n',
    cae: 'SCRUM-2160 · 🔴 en Agrupado, la vista previa pinta las mismas filas que la página de firma',
  },
  {
    // El importe de la línea vuelve a llevar el IVA.
    fichero: 'public/dashboard/js/quotesView.js',
    de: '      window.quoteDescuentos.importeDeLinea(l.qty, l.price, null, l.tax).base, currency\n',
    a: '      window.quoteDescuentos.importeDeLinea(l.qty, l.price, null, l.tax).total, currency\n',
    cae: 'SCRUM-2160 · 🔴 en Agrupado, la vista previa pinta las mismas filas que la página de firma',
  },
  {
    // El total redondea todo junto en vez de por tipo de IVA: se separa un céntimo de la firma.
    fichero: 'public/dashboard/js/quoteApartados.js',
    de: '      var tipo = Math.round((Number(l.tax) || 0) * 10000);\n',
    a: '      var tipo = 0;\n',
    cae: 'SCRUM-2160 · 🔴 el total del apartado es, al céntimo, el de la firma',
  },
  {
    // Un presupuesto sin apartados cambia de columnas.
    fichero: 'public/dashboard/js/quotesView.js',
    de: '    const columnas = conApartados\n',
    a: '    const columnas = true\n',
    cae: 'SCRUM-2160 · sin apartados, la vista previa es la de siempre',
  },
  {
    // El desplegado se olvida y se cierra a cada tecla.
    fichero: 'public/dashboard/js/quotesView.js',
    de: '      detalle.open = apartadosDesplegados.has(numero);\n',
    a: '',
    cae: 'SCRUM-2160 · un apartado desplegado sigue desplegado al escribir',
  },
];

const MID = 7;
const CLIENTE = { id: 5, name: 'QA2160', phone: '34000216000', mobile: '34000216000', email: 'qa2160@example.com' };
const MERCHANT = { id: MID, name: 'Taller', defaultCurrency: 'EUR', country: 'ES', clausulasPresupuesto: [] };

// IVA mezclado (21 % y 10 %), descuento de línea, céntimos y una línea fuera de todo apartado.
// Las líneas dan céntimos enteros a propósito: con MEDIOS céntimos el pie de la firma y el del editor
// se separan uno (también sin apartados, y antes de este ticket: docs/master/SCRUM-2160.md). El total
// del apartado con medios céntimos lo mira el barrido de abajo.
const SUELTA = { concept: 'Visita previa', qty: 1, price: 35, tax: 0.21 };
const PLATO = { concept: 'Plato de ducha', qty: 1, price: 320, tax: 0.21, dto: 15 };
const MANO = { concept: 'Mano de obra', qty: 2.5, price: 33.32, tax: 0.1 };
const GRIFO = { concept: 'Grifo', qty: 3, price: 45.45, tax: 0.1 };
const LUZ = { concept: 'Punto de luz', qty: 1, price: 1200, tax: 0.21 };
const cab = (concept, extra = {}) => ({ concept, apartado: true, ...extra });
const BANO = { description: 'Reforma completa del baño' };
const MEZCLADO = [SUELTA, cab('Baño', { ...BANO, agrupado: true }), PLATO, MANO, cab('Cocina'), GRIFO, LUZ];
const DESGLOSADO = [SUELTA, cab('Baño', BANO), PLATO, MANO, cab('Cocina'), GRIFO, LUZ];

const respirar = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const limpio = (s) => String(s || '').replace(/\s+/g, ' ').trim();
/** El texto de un nodo del banco, con los trozos separados como los separa la pantalla. */
const texto = (n) => {
  const hijos = (n.children || []).filter((h) => h && h.tagName);
  if (!hijos.length) return limpio(n.textContent);
  const propio = hijos.reduce((s, h) => s.replace(String(h.textContent || ''), ''), String(n.textContent || ''));
  return limpio([propio, ...hijos.map(texto)].join(' '));
};
const tieneClase = (n, c) => String(n.className || '').split(/\s+/).includes(c);
const euros = (s) => Number(String(s).replace(/[^\d,]/g, '').replace(',', '.'));

async function editor(lines) {
  const posts = [];
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url, opts) => {
      const u = String(url);
      let cuerpo = [];
      if (/\/admin\/customers/.test(u)) cuerpo = [CLIENTE];
      else if (/\/admin\/merchant$/.test(u)) cuerpo = MERCHANT;
      else if (/\/quote\/create/.test(u) && opts && opts.method === 'POST') {
        posts.push(JSON.parse(String(opts.body)));
        cuerpo = { id: 99, number: 'P-2026-0018', status: 'draft' };
      } else if (/\/admin\/quotes\/\d+$/.test(u)) cuerpo = { id: 99, pdfUrl: '/pdf/99.pdf' };
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '' };
    },
  };
  const b = cargarDashboard(RAIZ, { red });
  b.ctx.appMerchantId = MID;
  b.ctx.renderAppView = () => {};
  const r = await pintarVista(b, 'renderQuotesView', { name: 'Copia', currency: 'EUR', paymentTerms: 'FULL_UPFRONT', lines });
  assert.equal(r.error, null, `SUELO: la vista no monta: ${r.error && r.error.message}`);
  await respirar();
  return { c: r.contenedor, posts };
}

/** Las líneas TAL COMO VIAJAN al pulsar «Generar». */
async function lineasQueViajan({ c, posts }) {
  const sel = todos(c).find((x) => x.tagName === 'SELECT' && x.name === 'customer_id');
  sel.value = String(CLIENTE.id);
  sel.disparar('change');
  todos(c).find((x) => x.tagName === 'BUTTON' && /^Generar/.test(limpio(x.textContent))).disparar('click');
  await respirar(20);
  assert.equal(posts.length, 1, 'SUELO: «Generar» no ha llegado al POST /quote/create');
  return posts[0].lines;
}

function previa(c) {
  const tabla = todos(c).find((n) => tieneClase(n, 'preview-lines-table'));
  assert.ok(tabla, 'SUELO: no hay tabla en la vista previa');
  const n = todos(tabla);
  const filas = n.filter((x) => x.tagName === 'TR' && !todos(x).some((y) => y.tagName === 'TH')).map((tr) => {
    const detalle = todos(tr).find((x) => x.tagName === 'DETAILS');
    if (!detalle) return todos(tr).filter((x) => x.tagName === 'TD').map(texto);
    return {
      resumen: texto(todos(detalle).find((x) => x.tagName === 'SUMMARY')),
      dentro: todos(detalle).filter((x) => tieneClase(x, 'preview-apartado-sublinea')).map(texto),
    };
  });
  const pie = todos(c).filter((x) => tieneClase(x, 'preview-total-row')).map((x) => limpio(String(x.innerHTML || '').replace(/<[^>]*>/g, ' ')) || texto(x));
  return { columnas: n.filter((x) => x.tagName === 'TH').map(texto), filas, pie, tabla };
}

async function firma(lines) {
  const quote = {
    id: 9, quoteNumber: 1, currency: 'EUR', total: calcTotal(lines, null), status: 'sent',
    createdAt: new Date('2026-12-20T10:00:00Z'), validUntil: null, paymentTerms: 'FULL', customBillingPlan: null,
    discountGlobalAmount: null, acceptedAt: null, rejectedAt: null, customer: { name: 'Cliente' }, lines, tiers: null,
    merchant: {
      ...MERCHANT, email: 'obra@example.com', flags: null, legalName: null, logoUrl: null, address: null,
      brandColor: null, brandAccentColor: null, whatsappPhone: null, timezone: 'Europe/Madrid',
    },
  };
  const { findUnique, count } = prisma.quote;
  prisma.quote.findUnique = async () => quote;
  prisma.quote.count = async () => 0;
  const capa = quoteDecisionLandingRouter.stack.find((l) => l.route?.path?.includes?.('/quote/:token'));
  let html = '';
  const res = { setHeader() { return res; }, status() { return res; }, send(b) { html = String(b); return res; }, redirect() { return res; } };
  try { await capa.route.stack[0].handle({ params: { token: 'abcdef0123456789abcdef0123456789' }, query: {}, headers: {} }, res); }
  finally { prisma.quote.findUnique = findUnique; prisma.quote.count = count; }

  // El icono de la línea es adorno de esa página: no es apartado, ni descripción, ni importe.
  const plano = (t) => limpio(t.replace(/<span\b[^>]*\bline-icon\b[^>]*>[^<]*<\/span>/g, '').replace(/<[^>]*>/g, ' '));
  const tabla = html.split('class="lines-table"')[1].split('</table>')[0];
  const filas = tabla.split(/<tbody\b[^>]*>/)[1].split(/(?=<tr\b)/).slice(1).map((f) => {
    if (!/<details\b/.test(f)) return [...f.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((m) => plano(m[1]));
    return {
      resumen: plano(f.split(/<summary\b[^>]*>/)[1].split('</summary>')[0]),
      dentro: f.split(/<div\b[^>]*"apartado-sublinea"[^>]*>/).slice(1).map((s) => plano(s.split('</div>')[0])),
    };
  });
  const pie = [...html.matchAll(/<div\b[^>]*"totals-row"[^>]*>([\s\S]*?)<\/div>/g)].map((m) => plano(m[1]));
  return { columnas: [...tabla.matchAll(/<th\b[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]), filas, pie, total: quote.total };
}

/** Las dos vistas del mismo presupuesto, y que digan lo mismo. */
async function comparar(lineas, filasDeLaFirma, conDesplegable) {
  const e = await editor(lineas);
  const p = previa(e.c);
  const f = await firma(await lineasQueViajan(e));
  assert.deepEqual(f.columnas, ['Concepto', 'Cant.', 'Importe'], 'SUELO: no leo la tabla de la firma');
  assert.equal(f.filas.length, filasDeLaFirma, 'SUELO: la firma no trae los dos apartados y la línea suelta');
  assert.equal(f.filas.some((x) => !Array.isArray(x)), conDesplegable, 'SUELO: el modo no llega a la firma');
  assert.deepEqual(p.columnas, f.columnas, '🔴 las columnas no son las de la firma');
  assert.deepEqual(p.filas, f.filas, '🔴 el cliente no verá lo que enseña la vista previa');
}

test('SCRUM-2160 · 🔴 en Agrupado, la vista previa pinta las mismas filas que la página de firma', async () => {
  await comparar(MEZCLADO, 6, true);
});

test('SCRUM-2160 · 🔴 en Desglosado, la vista previa pinta las mismas filas que la página de firma', async () => {
  await comparar(DESGLOSADO, 9, false);
});

test('SCRUM-2160 · debajo de los apartados salen la base, el IVA y el total de la firma', async () => {
  const e = await editor(MEZCLADO);
  const p = previa(e.c);
  const f = await firma(await lineasQueViajan(e));
  const cifra = (filas, rotulo) => {
    const suyas = filas.filter((x) => x.startsWith(rotulo));
    assert.ok(suyas.length, `🔴 falta «${rotulo}» en ${JSON.stringify(filas)}`);
    return Math.round(suyas.reduce((s, x) => s + euros(/[\d.]+,\d\d ?€$/.exec(x)[0]), 0) * 100) / 100;
  };
  for (const [enLaPrevia, enLaFirma] of [
    ['Suma de líneas', 'Suma de líneas'], ['Descuento', 'Descuento'], ['Base imponible', 'Base imponible'], ['IVA total', 'IVA ('],
  ]) {
    assert.equal(cifra(p.pie, enLaPrevia), cifra(f.pie, enLaFirma), `🔴 «${enLaPrevia}» no es la de la firma`);
  }
  assert.equal(cifra(p.pie, 'Total presupuesto'), Number(f.total), '🔴 el total no es el que firma el cliente');
});

test('SCRUM-2160 · 🔴 el total del apartado es, al céntimo, el de la firma', () => {
  const casos = [[{ qty: 0.5, price: 33.33, tax: 0.21 }, { qty: 0.5, price: 33.33, tax: 0.1 }], []];
  let semilla = 2160;
  const azar = (n) => { semilla = (semilla * 48271) % 2147483647; return semilla % n; };
  for (let i = 0; i < 1000; i += 1) {
    casos.push(Array.from({ length: 1 + azar(6) }, () => (
      { qty: azar(1000) / 100, price: azar(100000) / 100, tax: [0.21, 0.1, 0.04, 0][azar(4)], dto: azar(50) })));
  }
  const malas = casos.filter((c) => globalThis.totalDelApartadoSinIva(c) !== calcVatBreakdown(c).base);
  assert.deepEqual(malas.slice(0, 3), [], `🔴 ${malas.length} de ${casos.length} apartados no suman lo que en la firma`);
});

test('SCRUM-2160 · sin apartados, la vista previa es la de siempre', async () => {
  const p = previa((await editor([PLATO, GRIFO])).c);
  assert.deepEqual(p.columnas, ['Concepto', 'Cant.', 'Precio', 'Total · IVA incluido']);
  assert.deepEqual(p.filas, [['Plato de ducha', '1', '320,00 €', '329,12 €'], ['Grifo', '3', '45,45 €', '149,99 €']]);
  assert.equal(p.tabla.className, 'preview-lines-table');
});

test('SCRUM-2160 · sólo títulos, sin ninguna línea que cobre: el hueco de siempre', async () => {
  const p = previa((await editor([cab('Baño')])).c);
  assert.deepEqual(p.filas, [['Aquí aparecerán los conceptos que añadas.']]);
  assert.equal(p.columnas.length, 4);
});

test('SCRUM-2160 · un apartado desplegado sigue desplegado al escribir', async () => {
  const { c } = await editor(MEZCLADO);
  const detalle = () => todos(c).find((x) => x.tagName === 'DETAILS');
  assert.ok(!detalle().open, 'SUELO: nace plegado, como en la firma');
  const antes = detalle();
  antes.open = true;
  antes.disparar('toggle');
  todos(c).find((x) => x.tagName === 'INPUT' && x.value === 'Plato de ducha').disparar('input');
  assert.notEqual(detalle(), antes, 'SUELO: el documento no se ha vuelto a pintar');
  assert.equal(detalle().open, true, '🔴 se cierra mientras la persona escribe');
});
