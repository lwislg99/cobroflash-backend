// SCRUM-2202j · SI WHATSAPP RECHAZA EL PRESUPUESTO, SE DICE QUE NO HA SALIDO. SI NO CONTESTA, QUE NO SE SABE. La ruta y el servicio son
// los de `dist/`, con la base en memoria y lo que contesta el envío sustituido (las formas que fija `scrum1477`): no sale nada a la
// red. Lo que contesta la ruta se le da tal cual a las tres pantallas, en el banco de vistas.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dobleDeLaBase, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { tablaDeReservas } from './_reserva-de-envio.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/quotes/domain/sendQuote.service.ts', de: '...(rechazado ? { seguroQueNo: true as const } : {})', a: '', cae: 'SCRUM-2202j · la ruta: rechazado es que no ha salido; sin respuesta, que no se sabe' },
  { fichero: 'src/modules/quotes/domain/sendQuote.service.ts', de: '...(rechazado ? { seguroQueNo: true as const } : {})', a: 'seguroQueNo: true as const', cae: 'SCRUM-2202j · la ruta: rechazado es que no ha salido; sin respuesta, que no se sabe' },
  { fichero: 'src/modules/quotes/domain/sendQuote.service.ts', de: 'if (!enDuda && (reason', a: 'if ((reason', cae: 'SCRUM-2202j · texto y plantilla: si uno quedó sin respuesta, no se sabe, diga lo que diga el otro' },
  { fichero: 'src/modules/quotes/domain/sendQuote.service.ts', de: 'envio.resultado.desenlace) === RECHAZADO;', a: "(envio.resultado.desenlace === 'sin_respuesta' ? '' : RECHAZADO)) === RECHAZADO;", cae: 'SCRUM-2202j · si no se llegó a mandar, se contesta lo de siempre' },
  { fichero: 'src/modules/quotes/domain/sendQuote.service.ts', de: 'motivo: resultado.desenlace === RECHAZADO ? RECHAZADO : resultado.reason', a: 'motivo: resultado.reason', cae: 'SCRUM-2202j · la repetición contesta lo que se sabe del primero' },
  { fichero: 'src/modules/quotes/domain/sendQuote.service.ts', de: '(envio.repetido ? envio.motivo : envio.resultado.desenlace) === RECHAZADO', a: '(envio.repetido || envio.resultado.desenlace === RECHAZADO)', cae: 'SCRUM-2202j · si no se llegó a mandar, se contesta lo de siempre' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "const noSeSabe = data.error === 'whatsapp_send_failed';", a: 'const noSeSabe = true;', cae: 'SCRUM-2202j · ficha: rechazado en rojo y con reintentar; sin respuesta, en ámbar y sin él' },
  { fichero: 'public/dashboard/js/quotesView.js', de: "body.error === 'whatsapp_send_failed' ? \"warning\" : \"error\"", a: '"warning"', cae: 'SCRUM-2202j · hoja de la lista: rechazado en rojo; sin respuesta, en ámbar' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'showToast(sendResult.message || avisoQqGuardadoNoHaSalido(), true);', a: 'showToast(textoQqGuardadoEnvioIncierto(), true);', cae: 'SCRUM-2202j · presupuesto rápido: cada caso se lee con su frase' },
];

const NO = 'No se pudo enviar por WhatsApp. Copia el enlace y mándaselo por SMS o llámale.';
const DUDA = 'No sabemos si el WhatsApp ha salido. Pregúntale a tu cliente antes de volver a enviarlo.';
const CORREO = 'No sabemos si el email ha salido. Pregúntale a tu cliente antes de volver a enviarlo.';
const RECHAZADO = { ok: false, via: 'template', error: { error: { message: '(#131026) Message undeliverable', code: 131026 } }, desenlace: 'rechazado' };
const SILENCIO = { ok: false, via: 'template', error: 'timeout of 10000ms exceeded', desenlace: 'sin_respuesta' };

// ── La ruta ───────────────────────────────────────────────────────────────────────────────────
const requiere = createRequire(import.meta.url);
const E = {};
function reiniciar(contesta) {
  Object.assign(E, { contesta, salidas: 0, tabla: tablaDeReservas({ merchant: { findUnique: async () => ({ timezone: null }) } }) });
}
const resto = dobleDeLaBase({
  'quote.findUnique': () => ({
    id: 7, merchantId: MERCHANT, customerId: CLIENTE, status: 'sent', quoteNumber: 12, revision: 0, total: '150.00', currency: 'EUR', lines: [], decisionToken: 'tok-2202j', createdAt: new Date('2026-12-01'),
    merchant: { id: MERCHANT, name: 'Taller de prueba', legalName: null, country: 'ES', flags: null },
    customer: { id: CLIENTE, name: 'Cliente de prueba', phone: '34000000001', mobile: null },
  }),
  'merchant.findUnique': () => ({ country: 'ES', flags: null }),
});
const base = new Proxy({}, { get: (_t, p) => (p in E.tabla && p !== 'filas' ? E.tabla[p] : resto[p]) });
const fPrisma = requiere.resolve('../dist/core/db/prisma.js');
requiere.cache[fPrisma] = { id: fPrisma, filename: fPrisma, loaded: true, exports: { prisma: base } };
requiere('../dist/integrations/whatsapp.js').sendWhatsAppWindowFirst = async () => { E.salidas += 1; await new Promise((r) => setTimeout(r, 30)); return E.contesta; };
const ruta = requiere('../dist/modules/system/app/routes/quotesAdmin.routes.js').default.stack.find((l) => l.route && l.route.path === '/:id/send-whatsapp' && l.route.methods.post);

/** `POST /admin/quotes/7/send-whatsapp`, sin reiniciar: dos seguidas son una repetición. */
async function pedir() {
  assert.ok(ruta, '🔴 CIEGO: no encuentro POST /:id/send-whatsapp');
  const antes = [console.error, console.warn];
  console.error = console.warn = () => {};
  try {
    const r = { status: 200, cuerpo: null };
    const res = { status(s) { r.status = s; return res; }, json(b) { r.cuerpo = b; return res; } };
    await ruta.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '7' }, body: {}, headers: {} }), res);
    return r;
  } finally { [console.error, console.warn] = antes; }
}
const mandar = async (contesta) => { reiniciar(contesta); const r = await pedir(); assert.equal(E.salidas, 1, '🔴 CIEGO: no se ha intentado'); return r; };
const dice = (r) => [r.status, r.cuerpo.sent, r.cuerpo.error, r.cuerpo.message];
const ES_NO = [200, false, 'whatsapp_no_salio', NO];
const ES_DUDA = [200, false, 'whatsapp_send_failed', DUDA];

test('SCRUM-2202j · la ruta: rechazado es que no ha salido; sin respuesta, que no se sabe', async () => {
  assert.equal((await mandar({ ok: true, via: 'template' })).cuerpo.sent, true, '🔴 CIEGO: ni cuando sale dice que sale');
  const no = await mandar(RECHAZADO);
  assert.deepEqual(dice(no), ES_NO);
  assert.deepEqual(no.cuerpo.detail, RECHAZADO.error, '🔴 se pierde el motivo');
  assert.deepEqual(dice(await mandar(SILENCIO)), ES_DUDA);
});

test('SCRUM-2202j · texto y plantilla: si uno quedó sin respuesta, no se sabe, diga lo que diga el otro', async () => {
  // Lo que devuelve `sendWhatsAppWindowFirst` con el texto sin respuesta y la plantilla rechazada, o parada por un tope.
  assert.deepEqual(dice(await mandar({ ...RECHAZADO, desenlace: 'sin_respuesta' })), ES_DUDA);
  for (const reason of ['daily_cap', 'customer_daily_cap']) {
    assert.deepEqual(dice(await mandar({ ok: false, via: 'template', reason, desenlace: 'sin_respuesta' })), ES_DUDA);
    assert.equal((await mandar({ ok: false, via: 'template', reason })).cuerpo.error, reason, '🔴 CONTROL: el tope solo sigue diciendo que es el tope');
  }
});

test('SCRUM-2202j · si no se llegó a mandar, se contesta lo de siempre', async () => {
  for (const contesta of [{ ok: false, via: 'template', reason: 'not_configured' }, { ok: false, via: 'template', error: 'parado', desenlace: 'no_enviado' }]) {
    reiniciar(contesta);
    assert.deepEqual((await Promise.all([pedir(), pedir()])).map(dice), [ES_DUDA, ES_DUDA]);
    assert.equal(E.salidas, 1, '🔴 CIEGO: no ha habido repetición');
  }
});

test('SCRUM-2202j · la repetición contesta lo que se sabe del primero', async () => {
  reiniciar(RECHAZADO);
  assert.deepEqual((await Promise.all([pedir(), pedir()])).map(dice), [ES_NO, ES_NO]);
  assert.equal(E.salidas, 1, '🔴 CIEGO: no ha habido repetición');
  reiniciar(SILENCIO);
  assert.deepEqual(dice(await pedir()), ES_DUDA);
  for (const f of E.tabla.filas) f.createdAt = new Date(f.createdAt.getTime() - 10_000); // ya se ha esperado bastante al primero
  assert.deepEqual(dice(await pedir()), ES_DUDA);
  assert.equal(E.salidas, 1, '🔴 CIEGO: no ha habido repetición');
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
  const p = { enviados: 0, toasts: [] };
  const fetch = async (url, o = {}) => {
    const u = String(url);
    if (String(o.method || 'GET').toUpperCase() !== 'GET') {
      if (/\/quote\/create/.test(u)) return resp(200, { id: 1, number: '1', status: 'draft' });
      if (/\/send-whatsapp$/.test(u)) { p.enviados += 1; return resp(respuesta.status, respuesta.cuerpo); }
      if (/\/send-email$/.test(u)) return resp(200, { ok: true, sent: false, error: 'email_send_failed', message: CORREO });
      return resp(200, {});
    }
    if (/\/admin\/quotes\/1$/.test(u)) return resp(200, PRESUPUESTO);
    if (/\/admin\/customers/.test(u)) return resp(200, [ANA]);
    if (/\/admin\/merchant$/.test(u)) return resp(200, { id: 7, name: 'QA', defaultCurrency: 'EUR', clausulasPresupuesto: [] });
    return resp(200, []);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  Object.assign(b.ctx, { appModoEmision: 'fiscal', appUserRole: 'admin', renderAppView: () => {}, confirmarEnvio: async () => true, showToast: (t, k = 'ok') => p.toasts.push([t, k]) });
  p.ctx = b.ctx;
  p.nodos = () => [...new Set([...(p.c ? todos(p.c) : []), ...todos(b.ctx.document.body)])];
  p.pintar = async (vista, id) => { const r = await pintarVista(b, vista, id); assert.equal(r.error, null, `🔴 CIEGO: ${vista} no pinta`); p.c = r.contenedor; await espera(); };
  p.boton = (re) => { const n = p.nodos().filter((x) => x.tagName === 'BUTTON' && re.test(texto(x))).pop(); assert.ok(n, `🔴 CIEGO: no encuentro ${re}`); return n; };
  p.enviar = async () => { const n = p.boton(/Enviar por WhatsApp$/); n.click(); await espera(40); assert.equal(p.enviados, 1, '🔴 CIEGO: no se ha enviado, o más de una vez'); assert.equal(n.disabled, false); };
  return p;
}

test('SCRUM-2202j · ficha: rechazado en rojo y con reintentar; sin respuesta, en ámbar y sin él', async () => {
  for (const [contesta, frase, va, reintenta] of [[RECHAZADO, NO, 'error', true], [SILENCIO, DUDA, 'warning', false]]) {
    const p = panel(await mandar(contesta));
    await p.pintar('renderQuoteDetailView', 1);
    await p.enviar();
    const caja = p.nodos().find((n) => tiene(n, 'alert') && texto(n).startsWith(frase));
    assert.ok(caja, `🔴 no se lee «${frase}»`);
    const rotulos = todos(caja).map(texto);
    assert.deepEqual([tono(caja), rotulos.includes('↻ Reintentar WhatsApp'), rotulos.some((t) => /Copiar enlace/.test(t))], [va, reintenta, true]);
    // El correo de la barra tiene su propia duda: que el WhatsApp no haya salido no la cambia.
    p.boton(/Enviar por email$/).click();
    await espera(40);
    assert.deepEqual(p.toasts, [[CORREO, 'warn']]);
  }
});

test('SCRUM-2202j · hoja de la lista: rechazado en rojo; sin respuesta, en ámbar', async () => {
  for (const [contesta, frase, va] of [[RECHAZADO, NO, 'error'], [SILENCIO, DUDA, 'warning']]) {
    const p = panel(await mandar(contesta));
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

test('SCRUM-2202j · presupuesto rápido: cada caso se lee con su frase', async () => {
  for (const [contesta, frase] of [[RECHAZADO, NO], [SILENCIO, DUDA]]) {
    const p = panel(await mandar(contesta));
    p.ctx.openQuickQuoteModal();
    vm.runInContext("Object.assign(qqState, { customerId: 3, customerName: 'Ana', customerPhone: '34000000001', products: [{ concept: 'Tubo', qty: 1, price: 100 }] })", p.ctx);
    await p.ctx.submitQuickQuote();
    await espera();
    assert.equal(p.enviados, 1, '🔴 CIEGO: no se ha enviado');
    assert.deepEqual(p.toasts.map(([t]) => t), [frase]);
  }
});
