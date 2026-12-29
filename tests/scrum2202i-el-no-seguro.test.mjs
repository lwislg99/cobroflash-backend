// SCRUM-2202i · UN «NO» SEGURO NO SE CUENTA COMO DUDA. Si la puerta de envíos corta el WhatsApp del presupuesto, no ha salido y se
// sabe: la ruta lo dice con su código y la frase que ya da el albarán, y las pantallas lo pintan en rojo. La duda sigue siendo duda.
// La ruta es la de `dist/` con la base doblada; lo que contesta se le da tal cual a las pantallas, en el banco de vistas.
import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/quotes/domain/sendQuote.service.ts', de: 'error: corte, seguroQueNo: true };', a: 'error: corte };', cae: 'SCRUM-2202i · la ruta: cortado por la puerta es un no seguro, con su código y su frase' },
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: "error: 'whatsapp_no_salio' });", a: '});', cae: 'SCRUM-2202i · la ruta: cortado por la puerta es un no seguro, con su código y su frase' },
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: 'if (result.seguroQueNo) {', a: 'if (result.error) {', cae: 'SCRUM-2202i · la ruta: cortado por la puerta es un no seguro, con su código y su frase' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "const noSeSabe = data.error === 'whatsapp_send_failed';", a: 'const noSeSabe = true;', cae: 'SCRUM-2202i · ficha del presupuesto: el no seguro en rojo y con reintentar; la duda, en ámbar y sin él' },
  { fichero: 'public/dashboard/js/quotesView.js', de: "body.error === 'whatsapp_send_failed' ? \"warning\" : \"error\"", a: '"warning"', cae: 'SCRUM-2202i · hoja de revisar y enviar: el no seguro en rojo; la duda, en ámbar' },
  { fichero: 'public/dashboard/css/styles.css', de: '.parte-salida-pdf > .alert { margin: 8px 0 0; }', a: '', cae: 'SCRUM-2202i · parte: el aviso del envío no va pegado a su botón' },
];

const NO = 'No se pudo enviar por WhatsApp. Copia el enlace y mándaselo por SMS o llámale.';
const DUDA = 'No sabemos si el WhatsApp ha salido. Pregúntale a tu cliente antes de volver a enviarlo.';
const APAGADO = { OUTBOUND_TO_CUSTOMERS_ENABLED: false };
const SILENCIADO = { CLIENTES_SILENCIADOS: [{ id: CLIENTE, desde: '2026-12-03T00:00:00.000Z' }] };

const requiere = createRequire(import.meta.url);
const RUTA = '../dist/modules/system/app/routes/quotesAdmin.routes.js';
const SERVICIO = '../dist/modules/quotes/domain/sendQuote.service.js';
const WA = '../dist/integrations/whatsapp.js';

/** `POST /admin/quotes/7/send-whatsapp`. Con `meta`, eso es lo que contesta el envío. */
async function pedir({ flags = null, meta } = {}) {
  const quote = {
    id: 7, merchantId: MERCHANT, customerId: CLIENTE, status: 'sent', quoteNumber: 12, total: '150.00', currency: 'EUR', decisionToken: 'tok-2202i',
    merchant: { id: MERCHANT, name: 'Taller de prueba', legalName: null, country: 'ES', flags },
    customer: { id: CLIENTE, name: 'Cliente de prueba', phone: '34000000001', mobile: null },
  };
  const filas = [];
  inyectarBase({
    'quote.findUnique': () => quote,
    'merchant.findUnique': () => ({ country: 'ES', flags }),
    'whatsAppMessage.create': (a) => { filas.push(a.data); return { id: filas.length }; },
  }, ['../dist/modules/messaging/domain/whatsappLog.service.js', '../dist/core/envios/puertaDeEnvio.js', RUTA]);
  const fWa = requiere.resolve(WA);
  if (meta) {
    requiere.cache[fWa] = { id: fWa, filename: fWa, loaded: true, exports: { ...requiere(WA), sendWhatsAppWindowFirst: async () => meta } };
    delete requiere.cache[requiere.resolve(SERVICIO)];
    delete requiere.cache[requiere.resolve(RUTA)];
  }
  const buzon = [];
  globalThis.__waDryRunOutbox = buzon;
  const [error, aviso] = [console.error, console.warn];
  console.error = () => {}; console.warn = () => {};
  try {
    const capa = moduloDeDist(RUTA).default.stack.find((l) => l.route && l.route.path === '/:id/send-whatsapp' && l.route.methods.post);
    assert.ok(capa, '🔴 CIEGO: no encuentro POST /:id/send-whatsapp');
    const r = { status: 200, cuerpo: null };
    const res = { status(s) { r.status = s; return res; }, json(b) { r.cuerpo = b; return res; } };
    await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '7' }, body: {}, headers: {} }), res);
    return { ...r, salen: buzon.length, filas };
  } finally {
    console.error = error; console.warn = aviso;
    delete globalThis.__waDryRunOutbox;
    if (meta) delete requiere.cache[fWa];
  }
}
const SIN_RESPUESTA = { ok: false, via: 'template', error: 'timeout of 10000ms exceeded', desenlace: 'sin_respuesta' };

test('SCRUM-2202i · la ruta: cortado por la puerta es un no seguro, con su código y su frase', async () => {
  assert.equal((await pedir()).salen, 1, '🔴 CIEGO: sin corte no sale nada, así que un corte no se vería');
  for (const [flags, motivo] of [[APAGADO, 'envios_apagados'], [SILENCIADO, 'cliente_silenciado'], ['ilegible', 'puerta_no_comprobable']]) {
    const r = await pedir({ flags });
    assert.equal(r.salen, 0);
    assert.deepEqual([r.status, r.cuerpo], [200, { ok: true, sent: false, error: 'whatsapp_no_salio', message: NO, detail: motivo }]);
    assert.ok(r.filas.some((f) => f.status === 'failed' && f.error === motivo), '🔴 el corte ya no deja constancia');
  }
  const duda = await pedir({ meta: SIN_RESPUESTA });
  assert.deepEqual([duda.status, duda.cuerpo.error, duda.cuerpo.message], [200, 'whatsapp_send_failed', DUDA], '🔴 CONTROL: sin respuesta sigue sin saberse');
});

// ── Las pantallas ─────────────────────────────────────────────────────────────────────────────
const FECHA = '2026-12-20T10:00:00.000Z';
const ANA = { id: 3, name: 'Ana', phone: '34000000001', mobile: '34000000001', email: 'a@b.test', tieneNumeroDeContacto: true, puedeRecibirWhatsApp: true };
const PRESUPUESTO = { id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: '1', revisiones: [], vigenteId: 1, status: 'draft', archivedAt: null, total: '100.00', currency: 'EUR', payToken: 't',
  createdAt: FECHA, updatedAt: FECHA, lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0 }], tiers: null, invoices: [], clausulasExcluidas: [], customer: ANA };
const resp = (status, j) => ({ ok: status < 400, status, statusText: String(status), headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const texto = (n) => String((n && n.textContent) || '').trim();
const tiene = (n, c) => String((n && n.className) || '').split(/\s+/).includes(c);
const tono = (n) => ['error', 'warning'].filter((c) => tiene(n, c)).join('+');
const espera = (ms = 20) => new Promise((ok) => setTimeout(ok, ms));

function panel(respuesta) {
  const p = { enviados: 0 };
  const fetch = async (url, o = {}) => {
    const u = String(url);
    if (String(o.method || 'GET').toUpperCase() !== 'GET') {
      if (/\/quote\/create/.test(u)) return resp(200, { id: 1, number: '1', status: 'draft' });
      if (/\/send-whatsapp$/.test(u)) { p.enviados += 1; return resp(respuesta.status, respuesta.cuerpo); }
      return resp(200, {});
    }
    if (/\/admin\/quotes\/1$/.test(u)) return resp(200, PRESUPUESTO);
    if (/\/admin\/customers/.test(u)) return resp(200, [ANA]);
    if (/\/admin\/merchant$/.test(u)) return resp(200, { id: 7, name: 'QA', defaultCurrency: 'EUR', clausulasPresupuesto: [] });
    return resp(200, []);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  Object.assign(b.ctx, { appModoEmision: 'fiscal', appUserRole: 'admin', renderAppView: () => {}, confirmarEnvio: async () => true, showToast: () => {} });
  p.nodos = () => [...new Set([...todos(p.c), ...todos(b.ctx.document.body)])];
  p.pintar = async (vista, id) => { const r = await pintarVista(b, vista, id); assert.equal(r.error, null, `🔴 CIEGO: ${vista} no pinta`); p.c = r.contenedor; await espera(); };
  p.boton = (re) => { const n = p.nodos().filter((x) => x.tagName === 'BUTTON' && re.test(texto(x))).pop(); assert.ok(n, `🔴 CIEGO: no encuentro ${re}`); return n; };
  p.enviar = async () => { const n = p.boton(/Enviar por WhatsApp$/); n.click(); await espera(40); assert.equal(p.enviados, 1, '🔴 CIEGO: no se ha enviado, o más de una vez'); assert.equal(n.disabled, false); };
  return p;
}
const CASOS = [[{ flags: APAGADO }, NO, 'error', true], [{ flags: SILENCIADO }, NO, 'error', true], [{ meta: SIN_RESPUESTA }, DUDA, 'warning', false]];

test('SCRUM-2202i · ficha del presupuesto: el no seguro en rojo y con reintentar; la duda, en ámbar y sin él', async () => {
  for (const [caso, frase, va, reintenta] of CASOS) {
    const p = panel(await pedir(caso));
    await p.pintar('renderQuoteDetailView', 1);
    await p.enviar();
    const caja = p.nodos().find((n) => tiene(n, 'alert') && texto(n).startsWith(frase));
    assert.ok(caja, `🔴 no se lee «${frase}»`);
    const rotulos = todos(caja).map(texto);
    assert.deepEqual([tono(caja), rotulos.includes('↻ Reintentar WhatsApp'), rotulos.some((t) => /Copiar enlace/.test(t))], [va, reintenta, true]);
  }
});

test('SCRUM-2202i · hoja de revisar y enviar: el no seguro en rojo; la duda, en ámbar', async () => {
  for (const [caso, frase, va] of CASOS) {
    const p = panel(await pedir(caso));
    await p.pintar('renderQuotesView', { name: 'x', currency: 'EUR', lines: [{ concept: 'Obra', qty: 1, price: 80 }] });
    const cliente = p.nodos().find((n) => n.tagName === 'SELECT' && n.name === 'customer_id');
    cliente.value = '3';
    cliente.disparar('change');
    p.boton(/^Generar/).disparar('click');
    await espera(80);
    await p.enviar();
    const caja = p.nodos().find((n) => tiene(n, 'modal-share-aviso'));
    assert.deepEqual([texto(caja), tono(caja)], [frase, va]);
  }
});

test('SCRUM-2202i · parte: el aviso del envío no va pegado a su botón', () => {
  // Los píxeles se miden en el banco (docs/master/SCRUM-2202.md); esto sujeta la regla y que el aviso siga colgando de esa caja.
  const css = fs.readFileSync(`${RAIZ}/public/dashboard/css/styles.css`, 'utf8');
  assert.match(css, /\.parte-salida-pdf > \.alert \{ margin: 8px 0 0; \}/);
  const vista = fs.readFileSync(`${RAIZ}/public/dashboard/js/parteDetailView.js`, 'utf8');
  assert.match(vista, /class="parte-salida-pdf" data-parte-salida-whatsapp[\s\S]{0,700}?<p class="alert error" role="alert" data-parte-whatsapp-aviso/);
});
