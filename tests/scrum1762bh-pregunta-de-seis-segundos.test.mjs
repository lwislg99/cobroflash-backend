// SCRUM-1762bh · LA PREGUNTA DE BIZUM DURA LO QUE TIENE QUE DURAR, también la segunda, y «Duplicar» se queda ocupado mientras lee.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { esperar, hastaQue } from './_hasta-que.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: '        clearTimeout(caduca);', a: '       ', cae: 'SCRUM-1762bh ① · si el cobro falla y se vuelve a preguntar, la segunda pregunta dura sus 6 s' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: 'caduca = setTimeout(', a: 'setTimeout(', cae: 'SCRUM-1762bh ① · si el cobro falla y se vuelve a preguntar, la segunda pregunta dura sus 6 s' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'const soltar = ocuparBoton(duplicateBtn);', a: 'const soltar = () => {};', cae: 'SCRUM-1762bh ② · «Duplicar» un presupuesto: ocupado mientras lee, y vuelve como estaba si falla' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "    duplicateBtn.innerHTML = 'Cargando…';\n", a: '', cae: 'SCRUM-1762bh ② · «Duplicar» un presupuesto: ocupado mientras lee, y vuelve como estaba si falla' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '      duplicateBtn.innerHTML = rotulo;\n', a: '', cae: 'SCRUM-1762bh ② · «Duplicar» un presupuesto: ocupado mientras lee, y vuelve como estaba si falla' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '      duplicateBtn.innerHTML = rotulo;\n      soltar();\n', a: '      duplicateBtn.innerHTML = rotulo;\n', cae: 'SCRUM-1762bh ② · «Duplicar» un presupuesto: ocupado mientras lee, y vuelve como estaba si falla' },
];

const resp = (status, j) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const texto = (n) => String((n && n.textContent) || '').trim();
const CLIENTE = { id: 3, name: 'Ana', phone: '34000000001', mobile: '34000000001', taxId: '00000000T' };
const FACTURA = { id: 84, number: 'F-2026-0084', status: 'pending', type: 'F1', total: 100, currency: 'EUR', createdAt: '2026-12-26T10:00:00.000Z', paidAt: null,
  chargeId: 5, estadoDelCobro: 'pending', payToken: 'tok', customer: CLIENTE, lines: [{ concept: 'ZZ', qty: 1, price: 100, tax: 0 }], rectifiedBy: [] };
const PRESUPUESTO = { id: 12, number: 12, quoteNumber: 12, revision: 0, numeroConRevision: '12', revisiones: [], vigenteId: 12, status: 'sent', total: '100', currency: 'EUR', payToken: 't',
  lines: [{ concept: 'ZZ', qty: 1, price: 100, tax: 0 }], createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z', customer: CLIENTE, merchant: { id: 7, name: 'QA', defaultCurrency: 'EUR' },
  charge: null, invoices: [], decision: {}, billingPlan: [], nextStage: null, hasCustomPlan: false, asignados: [], albaranOrigen: { elegible: false } };

/** El banco. Los relojes de 6 s son de mentira: `pasan(ms)` los adelanta, y `clearTimeout` los para de verdad. */
async function abrir(vista, id) {
  const p = { mandado: [], leido: [], idas: [], avisos: [], parar: false, falla: false };
  const parados = [];
  const relojes = [];
  let ahora = 0;
  const fetch = async (url, o = {}) => {
    const u = String(url).replace(/^.*\/admin/, '/admin');
    const escribe = o.method && o.method !== 'GET';
    (escribe ? p.mandado : p.leido).push(escribe ? `${o.method} ${u}` : u);
    if (p.parar) await new Promise((ok) => parados.push(ok));
    if (escribe || p.falla) return resp(500, { ok: false, error: 'x' });
    return resp(200, structuredClone(/invoices\/84$/.test(u) ? FACTURA : /quotes\/12$/.test(u) ? PRESUPUESTO : /customers\/3$/.test(u) ? CLIENTE : []));
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  const { ctx } = banco;
  Object.assign(ctx, { appState: {}, appModoEmision: 'fiscal', appUserRole: 'admin', appBizumManualEnabled: true, renderAppView: (v) => p.idas.push(v), showToast: (t) => p.avisos.push(t),
    setTimeout: (f, ms, ...a) => { if (ms !== 6000) return setTimeout(f, ms, ...a); const r = { f, vence: ahora + ms }; relojes.push(r); return r; },
    clearTimeout: (r) => { const i = relojes.indexOf(r); if (i >= 0) relojes.splice(i, 1); else clearTimeout(r); } });
  p.pasan = (ms) => { ahora += ms; relojes.filter((r) => r.vence <= ahora).forEach((r) => { relojes.splice(relojes.indexOf(r), 1); r.f(); }); };
  p.boton = (re) => { const n = todos(ctx.document.body).filter((x) => x.tagName === 'BUTTON' && (re.test(texto(x)) || re.test(String(x.innerHTML || '')))).pop(); assert.ok(n, `🔴 CIEGO: no encuentro ${re}`); return n; };
  p.tocar = (n) => { (n._oyentes.click || []).slice().forEach((f) => f.call(n, { type: 'click', detail: 1, target: n, currentTarget: n, preventDefault() {}, stopPropagation() {} })); };
  p.pendientes = () => parados.length;
  p.llega = async () => { p.parar = false; parados.splice(0).forEach((f) => f()); await esperar(30); };
  const r = await pintarVista(banco, vista, id);
  assert.equal(r.error, null, `🔴 CIEGO: ${vista} no monta (${r.error && r.error.message})`);
  await esperar(20);
  return p;
}

test('SCRUM-1762bh ① · si el cobro falla y se vuelve a preguntar, la segunda pregunta dura sus 6 s', async () => {
  const p = await abrir('renderInvoiceDetailView', 84);
  const b = p.boton(/Bizum/);
  const estaba = [texto(b), b.className];
  const preguntar = async () => {
    p.tocar(b);
    await hastaQue(() => /^¿Has recibido/.test(texto(b)));
    assert.match(texto(b), /^¿Has recibido/, '🔴 CIEGO: no se pregunta');
    await esperar(700); // un segundo toque antes cuenta como doble clic y no contesta (SCRUM-1762ao)
  };
  await preguntar();
  p.pasan(3000);
  p.tocar(b);
  await hastaQue(() => p.mandado.length && !b.disabled);
  assert.deepEqual(p.mandado, ['POST /admin/charges/5/confirm-bizum'], '🔴 CIEGO: no se envía');
  assert.deepEqual([texto(b), b.className], estaba);
  await esperar(700);
  p.pasan(1000); // van 4 s desde la primera pregunta
  await preguntar();
  p.pasan(5900);
  assert.match(texto(b), /^¿Has recibido/, '🔴 el reloj de la primera pregunta se lleva la segunda antes de tiempo');
  p.pasan(100);
  assert.deepEqual([texto(b), b.className], estaba, '🔴 la segunda pregunta no caduca');
  assert.equal(p.mandado.length, 1);
});

test('SCRUM-1762bh ② · «Duplicar» un presupuesto: ocupado mientras lee, y vuelve como estaba si falla', async () => {
  const p = await abrir('renderQuoteDetailView', 12);
  const b = p.boton(/Duplicar$/);
  const rotulo = b.innerHTML;
  p.leido.length = 0;
  p.parar = true;
  p.tocar(b);
  await hastaQue(() => p.pendientes());
  assert.deepEqual([b.innerHTML, b.disabled], ['Cargando…', true], '🔴 mientras se lee, el botón no dice nada o se puede volver a pulsar');
  p.falla = true;
  await p.llega();
  assert.deepEqual([b.innerHTML, b.disabled], [rotulo, false], '🔴 tras el fallo el botón no vuelve como estaba');
  assert.deepEqual(p.avisos, ['No se pudo cargar el presupuesto para duplicar.']);
  p.falla = false;
  p.tocar(b);
  await hastaQue(() => p.idas.length);
  assert.deepEqual(p.idas, ['quotes-new'], '🔴 tras el fallo ya no se puede duplicar');
  assert.deepEqual(p.leido, ['/admin/quotes/12', '/admin/quotes/12'], '🔴 cambia lo que se pide');
});
