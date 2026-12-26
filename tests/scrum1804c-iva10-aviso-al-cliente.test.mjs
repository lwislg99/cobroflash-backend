// tests/scrum1804c-iva10-aviso-al-cliente.test.mjs — SCRUM-1804c (S5, 26-dic-2026)
//
// EL CLIENTE LEE QUE EL IVA DEL 10 % DEPENDE DE CÓMO PAGUE, ANTES DE FIRMAR EL PRESUPUESTO.
//
// Se mira lo que sale de verdad: la página, por su ruta (`GET /pay/quote/:token`, de `dist/`, con la base
// doblada), y el editor, montado en el banco de vistas. Los textos son los de la ficha
// docs/microcopy/2026-12-26-SCRUM-1804-iva-10-al-cliente.md; aquí se copian SOLO para compararlos letra a letra.
// ⛔ Sin red ni base. No prueba cómo se ve: eso son las capturas del registro.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { prisma } from '../dist/core/db/prisma.js';
import { quoteDecisionLandingRouter } from '../dist/modules/system/app/routes/quoteDecisionLanding.routes.js';
import { PRESUPUESTO_FIRMA_CSS } from '../dist/modules/system/app/routes/quoteDecisionEstilo.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Las mutaciones que tumban este test (contrato de `scripts/meta-guard-mutaciones.mjs`). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts',
    de: 'quoteDetail = renderQuoteDetail(quote, token, null, true);',
    a: 'quoteDetail = renderQuoteDetail(quote, token);',
    cae: 'SCRUM-1804c · 🔴 con una línea al 10 %, el cliente lee la nota firmada, letra a letra, antes de firmar',
  },
  {
    fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts',
    de: "if (quote.merchant?.country !== 'ES') return '';",
    a: '',
    cae: 'SCRUM-1804c · sin línea al 10 %, o fuera de España, la página no lleva la nota',
  },
  {
    fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts',
    de: "if (!alDiez) return '';",
    a: '',
    cae: 'SCRUM-1804c · sin línea al 10 %, o fuera de España, la página no lleva la nota',
  },
  {
    fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts',
    de: 'const alDiez = conOpciones ? opciones.some((o: any) => llevaLineaAlDiez(o?.lines)) : llevaLineaAlDiez(quote.lines);',
    a: 'const alDiez = llevaLineaAlDiez(quote.lines);',
    cae: 'SCRUM-1804c · 🔴 con opciones se mira cada opción, no las líneas de la fila',
  },
  {
    fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts',
    de: '${esc(TEXTOS_IVA_10_CLIENTE.texto(negocio))}',
    a: '${TEXTOS_IVA_10_CLIENTE.texto(negocio)}',
    cae: 'SCRUM-1804c · 🔴 el nombre del negocio va escapado; sin nombre, «el profesional»',
  },
  {
    fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts',
    de: '  conNotaIva = false,\n',
    a: '  conNotaIva = true,\n',
    cae: 'SCRUM-1804c · la página de rechazar no lleva la nota',
  },
  {
    fichero: 'public/dashboard/js/quotesView.js',
    de: '    if (notaIva) {\n',
    a: '    if (false) {\n',
    cae: 'SCRUM-1804c · 🔴 «Así lo verá el cliente» enseña la misma nota que la página',
  },
  {
    fichero: 'public/dashboard/js/quotesView.js',
    de: 'const notaIva = esDocumentoSuelto ? null : ',
    a: 'const notaIva = ',
    cae: 'SCRUM-1804c · la vista previa no la enseña al 21 %, fuera de España ni en una factura',
  },
  {
    fichero: 'public/dashboard/js/tiposDeIva.js',
    de: 'if (!negocioDeEspana(merchant) || !window.llevaLineaAlDiez(lineas)) return null;',
    a: 'if (!window.llevaLineaAlDiez(lineas)) return null;',
    cae: 'SCRUM-1804c · la vista previa no la enseña al 21 %, fuera de España ni en una factura',
  },
  {
    fichero: 'public/dashboard/js/tiposDeIva.js',
    de: '    enlace.frase.hidden = !toca;\n',
    a: '',
    cae: 'SCRUM-1804c · 🔴 al profesional se le dice que el cliente también lo verá, y al 21 % se quita',
  },
  {
    fichero: 'public/dashboard/js/quotesView.js',
    de: 'lines.forEach((l) => { if (l.vatInput) window.tiposDeIva.refrescarAvisoIvaAlDiez(l.vatInput); });',
    a: '',
    cae: 'SCRUM-1804c · 🔴 al profesional se le dice que el cliente también lo verá, y al 21 % se quita',
  },
  {
    fichero: 'public/dashboard/js/quotesView.js',
    de: 'conectarFraseDelCliente(vatInput, () => !esDocumentoSuelto && window.tiposDeIva.negocioDeEspana(currentMerchant));',
    a: 'conectarFraseDelCliente(vatInput, () => window.tiposDeIva.negocioDeEspana(currentMerchant));',
    cae: 'SCRUM-1804c · 🔴 la frase no sale en una factura ni fuera de España',
  },
  {
    fichero: 'public/dashboard/js/quotesView.js',
    de: 'conectarFraseDelCliente(vatInput, () => !esDocumentoSuelto && window.tiposDeIva.negocioDeEspana(currentMerchant));',
    a: 'conectarFraseDelCliente(vatInput, () => !esDocumentoSuelto);',
    cae: 'SCRUM-1804c · 🔴 la frase no sale en una factura ni fuera de España',
  },
];

const TITULO = 'El IVA del 10 % depende de cómo pagues';
const TEXTO = (n) => `En reformas y reparaciones de vivienda, el 10 % solo se aplica si pagas con tarjeta, transferencia bancaria, cheque nominativo o ingreso en cuenta. Si piensas pagar en efectivo, háblalo antes con ${n}.`;
const FRASE = 'Tu cliente también lo verá en el presupuesto, antes de firmar.';

const AL_10 = { concept: 'Reforma de baño', qty: 1, price: 1200, tax: 0.1 };
const AL_21 = { concept: 'Mueble de lavabo', qty: 1, price: 200, tax: 0.21 };
const NEGOCIO = { id: 7, name: 'Taller', legalName: 'Reformas Ejemplo', defaultCurrency: 'EUR', country: 'ES', clausulasPresupuesto: [] };

// ═══ LA PÁGINA DEL CLIENTE ══════════════════════════════════════════════════════════════════

async function pagina(extra = {}, negocio = {}, ruta = '/quote/:token') {
  const quote = {
    id: 9, quoteNumber: 1, currency: 'EUR', total: 1320, status: 'sent', createdAt: new Date(), validUntil: null,
    paymentTerms: 'FIFTY_FIFTY', customBillingPlan: null, discountGlobalAmount: null, acceptedAt: null, rejectedAt: null,
    customer: { name: 'Cliente' }, lines: [AL_10], tiers: null,
    merchant: {
      ...NEGOCIO, email: 'obra@example.com', flags: null, logoUrl: null, address: null, brandColor: null,
      brandAccentColor: null, whatsappPhone: null, timezone: 'Europe/Madrid', ...negocio,
    },
    ...extra,
  };
  const { findUnique, count } = prisma.quote;
  prisma.quote.findUnique = async () => quote;
  prisma.quote.count = async () => 0;
  const capa = quoteDecisionLandingRouter.stack.find((l) => l.route && l.route.methods.get && [].concat(l.route.path).includes(ruta));
  let html = '';
  const res = { setHeader() { return res; }, status() { return res; }, send(b) { html = String(b); return res; }, redirect() { return res; } };
  try { await capa.route.stack[0].handle({ params: { token: 'a'.repeat(32) }, query: {}, headers: {} }, res); }
  finally { prisma.quote.findUnique = findUnique; prisma.quote.count = count; }
  assert.match(html, ruta.endsWith('reject') ? /name="reason"/ : /id="btn-accept"/, 'SUELO: no es la página que se pedía');
  return html;
}
const NOTA = /<div[^>]*class="nota-iva10"[^>]*role="note"[^>]*><strong[^>]*>([^<]*)<\/strong>([^<]*)<\/div>/g;
const notas = (html) => [...html.matchAll(NOTA)].map((m) => [m[1], m[2]]);

test('SCRUM-1804c · 🔴 con una línea al 10 %, el cliente lee la nota firmada, letra a letra, antes de firmar', async () => {
  for (const lines of [[AL_10], [AL_21, AL_10]]) {
    const html = await pagina({ lines });
    assert.deepEqual(notas(html), [[TITULO, TEXTO('Reformas Ejemplo')]]);
    assert.ok(html.indexOf('nota-iva10') < html.indexOf('Tu firma'), 'la nota va después de la firma');
    assert.ok(html.indexOf('nota-iva10') > html.indexOf('amount-hero-value'), 'la nota va antes del total');
  }
  assert.match(PRESUPUESTO_FIRMA_CSS, /\.nota-iva10 \{/, 'la nota sale sin estilo');
});

test('SCRUM-1804c · sin línea al 10 %, o fuera de España, la página no lleva la nota', async () => {
  const casos = {
    'al 21 %': [{ lines: [AL_21] }], 'cabecera de apartado': [{ lines: [{ ...AL_10, apartado: true }, AL_21] }],
    México: [{}, { country: 'MX' }],
  };
  for (const [que, args] of Object.entries(casos)) {
    assert.ok(!(await pagina(...args)).includes('nota-iva10'), `la nota sale en: ${que}`);
  }
});

test('SCRUM-1804c · 🔴 con opciones se mira cada opción, no las líneas de la fila', async () => {
  const opcion = (id, lines) => ({ id, label: id, total: 100, lines });
  const una = await pagina({ lines: [AL_21], tiers: [opcion('basica', [AL_21]), opcion('completa', [AL_10])] });
  assert.equal(notas(una).length, 1, 'una opción lleva el 10 % y el cliente no lo lee');
  const ninguna = await pagina({ lines: [AL_10], tiers: [opcion('basica', [AL_21]), opcion('completa', [AL_21])] });
  assert.equal(notas(ninguna).length, 0, 'ninguna opción lleva el 10 % y sale la nota');
});

test('SCRUM-1804c · 🔴 el nombre del negocio va escapado; sin nombre, «el profesional»', async () => {
  const html = await pagina({}, { legalName: 'Pepe & <b>Hijos</b>' });
  assert.deepEqual(notas(html), [[TITULO, TEXTO('Pepe &amp; &lt;b&gt;Hijos&lt;/b&gt;')]]);
  assert.equal(notas(await pagina({}, { legalName: null }))[0][1], TEXTO('Taller'));
  assert.equal(notas(await pagina({}, { legalName: null, name: null }))[0][1], TEXTO('el profesional'));
});

test('SCRUM-1804c · la página de rechazar no lleva la nota', async () => {
  assert.ok(!(await pagina({}, {}, '/quote/:token/reject')).includes('nota-iva10'));
});

// ═══ EL EDITOR DEL PROFESIONAL ══════════════════════════════════════════════════════════════

async function editor(lines, { negocio = {}, suelto = false } = {}) {
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url) => {
      const cuerpo = /\/admin\/merchant$/.test(String(url)) ? { ...NEGOCIO, ...negocio } : [];
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '' };
    },
  };
  const b = cargarDashboard(RAIZ, { red });
  b.ctx.renderAppView = () => {};
  const r = await pintarVista(b, 'renderQuotesView', { name: 'Copia', currency: 'EUR', paymentTerms: 'FULL_UPFRONT', lines }, suelto);
  assert.equal(r.error, null, `SUELO: el editor no monta: ${r.error && r.error.message}`);
  await new Promise((ok) => setTimeout(ok, 0));
  const nodos = todos(b.ctx.document.body).concat(todos(r.contenedor));
  assert.ok(nodos.some((n) => conClase(n, 'preview-lines-table')), 'SUELO: no hay vista previa');
  return { b, nodos: () => [...new Set(todos(b.ctx.document.body).concat(todos(r.contenedor)))] };
}
const conClase = (n, c) => String(n.className || '').split(/\s+/).includes(c);
const aLaVista = (e, c) => e.nodos().filter((n) => conClase(n, c) && n.hidden !== true);
/** El IVA de la línea vive en su hoja de ajustes, que no cuelga del documento hasta abrirla. */
function abrirAjustes(e) {
  const chip = e.nodos().find((n) => conClase(n, 'quote-line__ajustes'));
  assert.ok(chip && chip.disparar('click') >= 1, 'SUELO: no puedo abrir los ajustes de la línea');
}
const selectoresDeLinea = (e) => e.nodos().filter((n) => n.tagName === 'SELECT' && !n.name && n._padre && conClase(n._padre, 'quote-line__vat'));

test('SCRUM-1804c · 🔴 «Así lo verá el cliente» enseña la misma nota que la página', async () => {
  const e = await editor([AL_21, AL_10]);
  const [nota, ...otras] = aLaVista(e, 'preview-nota-iva10');
  assert.ok(nota, 'la vista previa no enseña la nota');
  assert.equal(otras.length, 0);
  const suyos = todos(nota);
  const deLaPrevia = [suyos.find((n) => n.tagName === 'STRONG').textContent, suyos.find((n) => n.tagName === 'P').textContent];
  assert.deepEqual([deLaPrevia], notas(await pagina({ lines: [AL_21, AL_10] })), 'la vista previa y la página no dicen lo mismo');
});

test('SCRUM-1804c · la vista previa no la enseña al 21 %, fuera de España ni en una factura', async () => {
  assert.equal(aLaVista(await editor([AL_21]), 'preview-nota-iva10').length, 0, 'sale al 21 %');
  assert.equal(aLaVista(await editor([AL_10], { negocio: { country: 'MX' } }), 'preview-nota-iva10').length, 0, 'sale en México');
  assert.equal(aLaVista(await editor([AL_10], { suelto: true }), 'preview-nota-iva10').length, 0, 'sale en una factura');
});

test('SCRUM-1804c · 🔴 al profesional se le dice que el cliente también lo verá, y al 21 % se quita', async () => {
  const e = await editor([AL_10]);
  abrirAjustes(e);
  const frases = aLaVista(e, 'aviso-iva10-cliente');
  assert.deepEqual(frases.map((n) => n.textContent), [FRASE]);
  const sel = selectoresDeLinea(e).find((s) => s.value === '10');
  assert.ok(sel, 'SUELO: la línea no llegó al 10 %');
  sel.value = '21'; sel.disparar('change');
  assert.equal(aLaVista(e, 'aviso-iva10-cliente').length, 0, 'al 21 % la frase sigue ahí');
  sel.value = '10'; sel.disparar('change');
  assert.equal(aLaVista(e, 'aviso-iva10-cliente').length, 1, 'al volver al 10 % no vuelve, o sale dos veces');
});

test('SCRUM-1804c · 🔴 la frase no sale en una factura ni fuera de España', async () => {
  for (const [que, op] of [['factura', { suelto: true }], ['México', { negocio: { country: 'MX' } }]]) {
    const e = await editor([AL_21], op);
    abrirAjustes(e);
    const sel = selectoresDeLinea(e)[0];
    assert.ok(sel, `SUELO (${que}): no hay selector de IVA en la línea`);
    sel.value = '10'; sel.disparar('change');
    assert.ok(e.nodos().some((n) => conClase(n, 'alert') && n.hidden !== true && /el IVA del 10 %/.test(n.textContent)), `SUELO (${que}): el aviso de siempre no sale`);
    assert.equal(aLaVista(e, 'aviso-iva10-cliente').length, 0, `la frase sale en ${que}`);
  }
});
