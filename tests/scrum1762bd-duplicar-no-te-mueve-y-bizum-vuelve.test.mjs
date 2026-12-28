// SCRUM-1762bd · DUPLICAR NO TE SACA DE LA PANTALLA A LA QUE TE HAS IDO, y el botón de Bizum vuelve con el rótulo que tenía.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { esperar, hastaQue } from './_hasta-que.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: '          if (!enPantallaEste()) { showToast(COPY_DUPLICADO_CREADO); return; }\n', a: '', cae: 'SCRUM-1762bd ① · duplicar un albarán e irse: no se navega y se dice que está creado' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'if (!enPantallaEste()) { showToast(COPY_DUPLICADO_CREADO); return; }', a: 'if (!enPantallaEste()) return;', cae: 'SCRUM-1762bd ① · duplicar un albarán e irse: no se navega y se dice que está creado' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'if (!enPantallaEste()) { showToast(COPY_DUPLICADO_CREADO); return; }', a: '{ showToast(COPY_DUPLICADO_CREADO); return; }', cae: 'SCRUM-1762bd ② · duplicar un albarán sin irse: se abre el duplicado, como siempre' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '  if (sigueEnLaFicha && !sigueEnLaFicha()) return;\n', a: '', cae: 'SCRUM-1762bd ③ · duplicar un presupuesto: se abre el editor solo si se sigue en la ficha' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'duplicateQuote(id, () => page.parentNode === container)', a: 'duplicateQuote(id)', cae: 'SCRUM-1762bd ③ · duplicar un presupuesto: se abre el editor solo si se sigue en la ficha' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'if (sigueEnLaFicha && !sigueEnLaFicha()) return;', a: 'if (sigueEnLaFicha) return;', cae: 'SCRUM-1762bd ③ · duplicar un presupuesto: se abre el editor solo si se sigue en la ficha' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: 'if (armed && !btnBizum.disabled) comoEstaba();', a: "if (armed && !btnBizum.disabled) { armed = false; btnBizum.className = 'btn-secondary btn-sm'; btnBizum.textContent = '📲 Confirmar Bizum recibido'; }", cae: 'SCRUM-1762bd ④ · la pregunta de Bizum caduca y el botón vuelve como estaba' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: 'const comoEstaba = () => { armed = false; ', a: 'const comoEstaba = () => { ', cae: 'SCRUM-1762bd ④ · la pregunta de Bizum caduca y el botón vuelve como estaba' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: 'if (armed && !btnBizum.disabled) comoEstaba();', a: 'if (armed) comoEstaba();', cae: 'SCRUM-1762bd ⑤ · el envío de Bizum falla y el botón vuelve como estaba; mientras se envía, dice que se envía' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: '          btnBizum.disabled = false;\n          comoEstaba();\n', a: '          btnBizum.disabled = false;\n          armed = false;\n', cae: 'SCRUM-1762bd ⑤ · el envío de Bizum falla y el botón vuelve como estaba; mientras se envía, dice que se envía' },
];

const resp = (status, j) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const texto = (n) => String((n && n.textContent) || '').trim();
const CLIENTE = { id: 3, name: 'Ana', phone: '34000000001', mobile: '34000000001', taxId: '00000000T' };
const ALBARAN = { id: 1, numero: 'AB260001', estado: 'firmado', modoValoracion: 'SIN_VALORAR', estadoFacturacion: 'sin_facturar', quote: null, invoiceId: null, job: { id: 9, titulo: 'Baño' },
  customer: { id: 3, name: 'Ana', puedeRecibirWhatsApp: true }, pendientes: [], lineas: [{ concepto: 'Tubo', cantidad: 1 }], cabenMasFotos: true };
const FACTURA = { id: 84, number: 'F-2026-0084', status: 'pending', type: 'F1', total: 100, currency: 'EUR', createdAt: '2026-12-26T10:00:00.000Z', paidAt: null,
  chargeId: 5, estadoDelCobro: 'pending', payToken: 'tok', customer: CLIENTE, lines: [{ concept: 'ZZ', qty: 1, price: 100, tax: 0 }], rectifiedBy: [] };
const PRESUPUESTO = { id: 12, number: 12, quoteNumber: 12, revision: 0, numeroConRevision: '12', revisiones: [], vigenteId: 12, status: 'sent', total: '100', currency: 'EUR', payToken: 't',
  lines: [{ concept: 'ZZ', qty: 1, price: 100, tax: 0 }], createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z', customer: CLIENTE, merchant: { id: 7, name: 'QA', defaultCurrency: 'EUR' },
  charge: null, invoices: [], decision: {}, billingPlan: [], nextStage: null, hasCustomPlan: false, asignados: [], albaranOrigen: { elegible: false } };

/** El banco. Con `parar` puesto, lo que se pide se queda sin contestar hasta `llega()`. `caduca()` hace vencer la pregunta de los 6 s. */
async function abrir(vista, id) {
  const p = { mandado: [], idas: [], avisos: [], parar: false };
  const parados = [];
  const relojes = [];
  const fetch = async (url, o = {}) => {
    const u = String(url).replace(/^.*\/admin/, '/admin');
    const escribe = o.method && o.method !== 'GET';
    if (escribe) p.mandado.push(`${o.method} ${u}`);
    if (p.parar) await new Promise((ok) => parados.push(ok));
    if (/\/duplicar$/.test(u)) return resp(200, { id: 2 });
    if (escribe) return resp(500, { ok: false, error: 'x' });
    return resp(200, structuredClone(/albaranes\/1$/.test(u) ? ALBARAN : /invoices\/84$/.test(u) ? FACTURA : /quotes\/12$/.test(u) ? PRESUPUESTO : /customers\/3$/.test(u) ? CLIENTE : []));
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  const { ctx } = banco;
  Object.assign(ctx, { appState: {}, appModoEmision: 'fiscal', appUserRole: 'admin', appBizumManualEnabled: true, renderAppView: (v, o) => p.idas.push([v, structuredClone(o)]), showToast: (t) => p.avisos.push(t),
    setTimeout: (f, ms, ...a) => (ms === 6000 ? relojes.push(f) : setTimeout(f, ms, ...a)) });
  // Como el panel: la pantalla nueva vacía el MISMO hueco y se pinta en él (`pintarVista` estrena uno cada vez).
  p.irALaLista = async () => { await ctx.renderQuotesListView(banco.montada); await esperar(20); };
  p.pintar = async (v, n) => {
    const r = await pintarVista(banco, v, n);
    assert.equal(r.error, null, `🔴 CIEGO: ${v} no monta (${r.error && r.error.message})`);
    await esperar(20);
  };
  p.boton = (re) => { const n = todos(ctx.document.body).filter((x) => x.tagName === 'BUTTON' && re.test(texto(x))).pop(); assert.ok(n, `🔴 CIEGO: no encuentro ${re}`); return n; };
  // En el albarán vive en el «⋯», que hay que abrir; en el presupuesto, en la cabecera, y su rótulo va por `innerHTML`.
  p.duplicar = () => {
    const busca = () => todos(ctx.document.body).find((x) => x.tagName === 'BUTTON' && (/Duplicar$/.test(texto(x)) || /Duplicar$/.test(String(x.innerHTML || ''))));
    if (!busca()) p.tocar(todos(ctx.document.body).find((x) => /overflow-trigger/.test(String(x.className))));
    assert.ok(busca(), '🔴 CIEGO: no encuentro «Duplicar»');
    return busca();
  };
  p.tocar = (n) => { (n._oyentes.click || []).slice().forEach((f) => f.call(n, { type: 'click', detail: 1, target: n, currentTarget: n, preventDefault() {}, stopPropagation() {} })); };
  p.pendientes = () => parados.length;
  p.llega = async () => { p.parar = false; parados.splice(0).forEach((f) => f()); await esperar(30); };
  p.caduca = () => { assert.ok(relojes.length, '🔴 CIEGO: la pregunta no caduca'); relojes.splice(0).forEach((f) => f()); };
  p.marca = () => ctx.appState.avisoDuplicado;
  await p.pintar(vista, id);
  return p;
}

async function duplicar(vista, id, irse) {
  const p = await abrir(vista, id);
  p.parar = true;
  p.tocar(p.duplicar());
  await hastaQue(() => p.pendientes());
  assert.equal(p.pendientes(), 1, '🔴 CIEGO: «Duplicar» no pide nada');
  if (irse) { p.parar = false; await p.irALaLista(); }
  assert.deepEqual(p.idas, []);
  await p.llega();
  return p;
}

test('SCRUM-1762bd ① · duplicar un albarán e irse: no se navega y se dice que está creado', async () => {
  const p = await duplicar('renderAlbaranDetailView', 1, true);
  assert.deepEqual(p.mandado, ['POST /admin/albaranes/1/duplicar']);
  assert.deepEqual(p.idas, [], '🔴 se ha ido a otra pantalla y la app le lleva al duplicado');
  assert.equal(p.avisos.length, 1, '🔴 no se dice que el duplicado se ha creado');
  assert.match(p.avisos[0], /^Duplicado creado\./);
  assert.ok(!p.marca(), '🔴 el aviso queda guardado y saldría en otro albarán');
});

test('SCRUM-1762bd ② · duplicar un albarán sin irse: se abre el duplicado, como siempre', async () => {
  const p = await duplicar('renderAlbaranDetailView', 1, false);
  assert.deepEqual(p.mandado, ['POST /admin/albaranes/1/duplicar']);
  assert.deepEqual(p.idas, [['albaran-detail', { albaranId: 2 }]]);
  assert.deepEqual(p.avisos, [], '🔴 el aviso sale dos veces: flotando y en el duplicado');
  assert.equal(p.marca(), true);
});

test('SCRUM-1762bd ③ · duplicar un presupuesto: se abre el editor solo si se sigue en la ficha', async () => {
  const fuera = await duplicar('renderQuoteDetailView', 12, true);
  assert.deepEqual(fuera.idas, [], '🔴 se ha ido a otra pantalla y se le abre el editor');
  const dentro = await duplicar('renderQuoteDetailView', 12, false);
  assert.deepEqual(dentro.idas.map(([v]) => v), ['quotes-new']);
  assert.equal(dentro.idas[0][1].template.lines.length, 1);
});

/** Toca «Cobrar por Bizum» y deja la pregunta puesta. Devuelve cómo estaba el botón. */
async function preguntar(p) {
  const b = p.boton(/Bizum/);
  const estaba = [texto(b), b.className];
  p.tocar(b);
  await hastaQue(() => /^¿Has recibido/.test(texto(b)));
  assert.match(texto(b), /^¿Has recibido/, '🔴 CIEGO: no se pregunta');
  await esperar(700); // un segundo toque antes cuenta como doble clic y no contesta (SCRUM-1762ao)
  return { b, estaba };
}

test('SCRUM-1762bd ④ · la pregunta de Bizum caduca y el botón vuelve como estaba', async () => {
  const p = await abrir('renderInvoiceDetailView', 84);
  const { b, estaba } = await preguntar(p);
  p.caduca();
  assert.deepEqual([texto(b), b.className], estaba, '🔴 el botón vuelve cambiado');
  await preguntar(p);
  assert.deepEqual(p.mandado, [], '🔴 caducada la pregunta, el toque siguiente confirma el cobro');
});

test('SCRUM-1762bd ⑤ · el envío de Bizum falla y el botón vuelve como estaba; mientras se envía, dice que se envía', async () => {
  const p = await abrir('renderInvoiceDetailView', 84);
  const { b, estaba } = await preguntar(p);
  p.parar = true;
  p.tocar(b);
  await hastaQue(() => p.pendientes());
  assert.deepEqual(p.mandado, ['POST /admin/charges/5/confirm-bizum'], '🔴 CIEGO: no se envía');
  p.caduca();
  assert.equal(texto(b), 'Confirmando…', '🔴 con el envío en marcha el botón cambia de rótulo');
  await p.llega();
  assert.deepEqual([texto(b), b.className, b.disabled], [...estaba, false], '🔴 el botón vuelve cambiado');
});
