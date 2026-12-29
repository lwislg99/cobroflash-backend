// SCRUM-1762bj · LA LISTA DE TRABAJOS NO SE PINTA ENCIMA DE OTRA PANTALLA, la pregunta de Bizum del trabajo dura lo que tiene que durar, y el
// presupuesto rápido que se queda sin enviar porque se cerró su ventana lo dice.
//
// El banco no pinta píxeles: lo medido en un navegador está en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { aceptarConfirmacionesDeEnvio, cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { esperar, hastaQue } from './_hasta-que.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobsView.js', de: 'if (pantallaDeAhora() === laLista) renderJobsView(container);', a: 'renderJobsView(container);', cae: 'SCRUM-1762bj ① · desde la lista, se va y contesta: la lista no se pinta encima, y el resultado se lee una vez' },
  { fichero: 'public/dashboard/js/jobsView.js', de: 'const refresh = () => { if (pantallaDeAhora() === laLista) renderJobsView(container); };', a: 'const refresh = () => {};', cae: 'SCRUM-1762bj ② · sin irse, todo igual: sale bien y la lista se vuelve a leer; falla y se queda' },
  { fichero: 'public/dashboard/js/jobsView.js', de: 'if (pantallaDeAhora() === laLista) if (preguntarSiTerminar(', a: 'if (preguntarSiTerminar(', cae: 'SCRUM-1762bj ③ · la ventana de los técnicos y la pregunta de terminar a medias no se abren encima de otra pantalla' },
  { fichero: 'public/dashboard/js/jobsView.js', de: '  if (pantallaDeAhora() !== alPulsar) return;', a: '  ', cae: 'SCRUM-1762bj ③ · la ventana de los técnicos y la pregunta de terminar a medias no se abren encima de otra pantalla' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '            clearTimeout(caduca);', a: '           ', cae: 'SCRUM-1762bj ④ · la pregunta de Bizum del trabajo dura sus 6 s, también la segunda, y mientras se envía no cambia de rótulo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'caduca = setTimeout(() => { if (armed) {', a: 'setTimeout(() => { if (armed) {', cae: 'SCRUM-1762bj ④ · la pregunta de Bizum del trabajo dura sus 6 s, también la segunda, y mientras se envía no cambia de rótulo' },
  { fichero: 'public/dashboard/js/homeView.js', de: '    if (btn.isConnected === false) {\n', a: '    if (false) {\n', cae: 'SCRUM-1762bj ⑤ · presupuesto rápido: cerrada la ventana mientras se crea, se dice que está guardado y sin enviar' },
  { fichero: 'public/dashboard/js/homeView.js', de: '    if (btn.isConnected === false) {\n', a: '    if (true) {\n', cae: 'SCRUM-1762bj ⑤ · presupuesto rápido: cerrada la ventana mientras se crea, se dice que está guardado y sin enviar' },
];

const resp = (status, j) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const mal = () => resp(500, { ok: false, error: 'x' });
const texto = (n) => String((n && n.textContent) || '').trim();
const attr = (n, a) => (n.getAttribute ? n.getAttribute(a) : null);
const FECHA = '2026-09-20T10:00:00.000Z';
const CLIENTE = { id: 3, name: 'Ana', phone: '34000000001', mobile: '34000000001', taxId: '00000000T' };
const EQUIPO = [{ id: 4, name: 'Israel', role: 'tecnico', status: 'active' }, { id: 5, name: 'Nuria', role: 'tecnico', status: 'active' }];
const TRABAJO = { id: 9, status: 'en_curso', createdAt: FECHA, titulo: 'Baño', title: 'Baño', customer: CLIENTE, asignados: [], tecnicos: [], operario: null, gastos: [], notes: '', albaranes: [], partes: [], quote: null,
  direccion: null, totalAceptado: 0, totalCobrado: 0, estadoCobro: 'Pendiente', tipoOperacion: 'OPERACIONES_SUELTAS', invoices: [], total: { amount: 0, currency: 'EUR' }, remaining: { amount: 0, currency: 'EUR' } };
const FACTURA = { id: 84, number: 'F-2026-0084', status: 'pending', type: 'F1', total: 100, currency: 'EUR', createdAt: FECHA, paidAt: null, chargeId: 5, estadoDelCobro: 'pending', payToken: 'tok', customer: CLIENTE, lines: [], rectifiedBy: [] };

/** El banco. Lo que coincide con `parar` se queda sin contestar hasta `llega()`; `contesta` dice qué sale de lo que escribe. Los relojes de 6 s, a mano. */
function preparar({ job = {}, rol = 'admin', contesta = () => resp(200, { ok: true, id: 2, status: 'draft', whatsapp: { sent: true }, amount: 100, currency: 'EUR' }) } = {}) {
  const p = { mandado: [], leidas: 0, idas: [], avisos: [], parar: /^(?!GET)/, contesta };
  const parados = [];
  const relojes = [];
  let ahora = 0;
  const elTrabajo = { ...TRABAJO, ...job };
  const fetch = async (url, o = {}) => {
    const que = `${o.method || 'GET'} ${String(url).replace(/^.*?(?=\/(admin|quote)\/)/, '')}`;
    if (!/^GET/.test(que)) p.mandado.push(que);
    if (que === 'GET /admin/jobs') p.leidas += 1;
    if (p.parar.test(que)) await new Promise((ok) => parados.push(ok));
    if (!/^GET/.test(que)) return p.contesta(que);
    return resp(200, structuredClone(que === 'GET /admin/jobs' ? [elTrabajo] : /jobs\/9$/.test(que) ? elTrabajo : /\/team$/.test(que) ? EQUIPO : []));
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  const { ctx } = banco;
  // El banco no trae `isConnected`: es estar, o no, colgado de `body`.
  const conectable = (n) => ('isConnected' in n ? n : Object.defineProperty(n, 'isConnected', { configurable: true, get() { for (let x = n; x; x = x._padre) if (x === ctx.document.body) return true; return false; } }));
  let menu = [];
  const montarMenu = ctx.overflowMenu;
  ctx.overflowMenu = (els, o) => { menu = els; return montarMenu(els, o); };
  Object.assign(ctx, { appState: {}, appModoEmision: 'fiscal', appUserRole: rol, appBizumManualEnabled: true, renderAppView: (v) => p.idas.push(v), showToast: (t, tipo) => p.avisos.push([t, tipo]),
    cargarCompanerosParaPasar: async () => [{ id: 5, nombre: 'Nuria' }], puedeOfrecerPasar: () => true,
    setTimeout: (f, ms, ...a) => { if (ms !== 6000) return setTimeout(f, ms, ...a); const r = { f, vence: ahora + ms }; relojes.push(r); return r; },
    clearTimeout: (r) => { const i = relojes.indexOf(r); if (i >= 0) relojes.splice(i, 1); else clearTimeout(r); } });
  aceptarConfirmacionesDeEnvio(ctx);
  p.ctx = ctx;
  p.nodos = () => { const n = [...menu, ...todos(ctx.document.body)]; n.forEach(conectable); return n; };
  p.dice = (re) => p.nodos().some((n) => re.test(texto(n)));
  p.pasan = (ms) => { ahora += ms; relojes.filter((r) => r.vence <= ahora).forEach((r) => { relojes.splice(relojes.indexOf(r), 1); r.f(); }); };
  p.boton = (re) => { const n = p.nodos().filter((x) => x.tagName === 'BUTTON' && re.test(texto(x))).pop(); assert.ok(n, `🔴 CIEGO: no encuentro ${re}`); return n; };
  p.clic = async (re) => { const n = p.boton(re); (n._oyentes.click || []).slice().forEach((f) => f.call(n, { type: 'click', detail: 1, target: n, currentTarget: n, preventDefault() {}, stopPropagation() {} })); await esperar(15); };
  p.marcar = async (tipo) => { const n = p.nodos().filter((x) => x.type === tipo).pop(); assert.ok(n, `🔴 CIEGO: no hay ${tipo}`); n.checked = true; (n._oyentes.change || []).forEach((f) => f.call(n, { type: 'change', target: n })); await esperar(15); };
  p.pintar = async (vista, id) => { const r = await pintarVista(banco, vista, id); assert.equal(r.error, null, `🔴 CIEGO: ${vista} no monta (${r.error && r.error.message})`); await esperar(20); };
  p.lista = async () => {
    ctx.location.hash = '#jobs';
    vm.runInContext("jobsEstadoFilter = 'all'", ctx);
    await p.pintar('renderJobsView');
    assert.equal(p.leidas, 1);
  };
  // Como el panel: la pantalla nueva vacía el MISMO hueco y se pinta en él, y la dirección cambia. Antes se cierra la ventana que hubiera.
  p.irse = async () => { for (const n of [...ctx.document.body.hijos]) if (n !== banco.montada) n.remove(); menu = []; ctx.location.hash = '#quotes-list'; await ctx.renderQuotesListView(banco.montada); await esperar(20); };
  p.enLaLista = () => todos(banco.montada).some((n) => /jobs-pantalla/.test(String(n.className)));
  p.sale = async () => { await hastaQue(() => parados.length); assert.equal(parados.length, 1, '🔴 CIEGO: no sale nada'); };
  p.llega = async () => { parados.splice(0).forEach((f) => f()); await esperar(40); };
  return p;
}

const GUARDAR = /^No se pudo guardar/;
const CASOS = {
  agendar: { job: { status: 'pendiente_agendar' }, pulsar: async (p) => { await p.clic(/^Agendar$/); await p.clic(/^Agendar$/); }, manda: 'PATCH /admin/jobs/9', bien: /^📅 Trabajo agendado$/, mal: GUARDAR },
  reagendar: { job: { status: 'agendado', scheduledAt: FECHA }, pulsar: async (p) => { await p.clic(/^Reagendar$/); await p.clic(/^Reagendar$/); }, manda: 'PATCH /admin/jobs/9', bien: /^📅 Trabajo agendado$/, mal: GUARDAR },
  terminar: { pulsar: (p) => p.clic(/Marcar terminado$/), manda: 'PATCH /admin/jobs/9', bien: /^✅ Trabajo terminado$/, mal: GUARDAR },
  técnicos: { pulsar: async (p) => { await p.clic(/^Técnicos$/); await p.marcar('checkbox'); await p.clic(/^Guardar$/); }, manda: 'PATCH /admin/jobs/9', bien: /^✓ Técnicos: Nuria$/, mal: GUARDAR },
  // «Pasar» no tiene aviso al salir bien, ni antes ni ahora.
  'pasar a otro técnico': { rol: 'tecnico', pulsar: async (p) => { await p.clic(/^Pasar a otro técnico$/); await p.marcar('radio'); await p.clic(/^Pasar$/); }, manda: 'POST /admin/jobs/9/pasar', bien: null, mal: GUARDAR },
  // SCRUM-2202k · sin respuesta clara. Fundador, 29-dic-2026 16:15:32.387Z, uuid 4245b0e7-9eee-4b0b-a95a-c72b94e31c76: «sí, que al cobrar un trabajo diga que no sabe
  // si ha salido cuando se corta la conexión, cambia las pruebas que esperan la frase de antes y súbelo».
  'cobrar el resto': { job: { status: 'terminado', totalAceptado: 100, remaining: { amount: 100, currency: 'EUR' }, total: { amount: 100, currency: 'EUR' } }, pulsar: (p) => p.clic(/Cobrar el resto/), manda: 'POST /admin/jobs/9/collect-rest', bien: /^💰 Enlace de cobro enviado/, mal: /^No sabemos si el cobro ha salido\. Míralo en Cobros antes de volver a intentarlo\.$/ },
};
async function mandar(cual, contesta) {
  const c = CASOS[cual];
  const p = preparar({ job: c.job, rol: c.rol, contesta });
  await p.lista();
  await c.pulsar(p);
  await p.sale();
  assert.deepEqual([p.mandado, p.avisos], [[c.manda], []], `🔴 CIEGO: ${cual} no manda`);
  return { c, p };
}

test('SCRUM-1762bj ① · desde la lista, se va y contesta: la lista no se pinta encima, y el resultado se lee una vez', async () => {
  for (const cual of Object.keys(CASOS)) for (const contesta of [undefined, mal]) {
    const { c, p } = await mandar(cual, contesta);
    await p.irse();
    await p.llega();
    assert.deepEqual([p.enLaLista(), p.leidas, p.idas], [false, 1, []], `🔴 ${cual}: se ha ido y se le pinta la lista encima`);
    const dice = contesta ? c.mal : c.bien;
    assert.equal(p.avisos.length, dice ? 1 : 0, `🔴 ${cual}: no se lee cómo ha acabado, o sale dos veces`);
    if (dice) assert.match(p.avisos[0][0], dice);
  }
});

test('SCRUM-1762bj ② · sin irse, todo igual: sale bien y la lista se vuelve a leer; falla y se queda', async () => {
  for (const cual of Object.keys(CASOS)) for (const contesta of [undefined, mal]) {
    const { c, p } = await mandar(cual, contesta);
    await p.llega();
    assert.deepEqual([p.enLaLista(), p.leidas, p.idas], [true, contesta ? 1 : 2, []], `🔴 ${cual}: la lista ya no se pone al día, o lo hace con el fallo`);
    const dice = contesta ? c.mal : c.bien;
    assert.equal(p.avisos.length, dice ? 1 : 0, `🔴 ${cual}: avisos`);
    if (dice) assert.match(p.avisos[0][0], dice);
  }
});

test('SCRUM-1762bj ③ · la ventana de los técnicos y la pregunta de terminar a medias no se abren encima de otra pantalla', async () => {
  for (const irse of [true, false]) {
    const p = preparar();
    await p.lista();
    p.parar = /^GET .*\/team$/;
    await p.clic(/^Técnicos$/);
    await p.sale();
    if (irse) await p.irse();
    await p.llega();
    assert.equal(p.nodos().some((n) => attr(n, 'role') === 'dialog'), !irse, irse ? '🔴 se le abre la ventana de técnicos' : '🔴 sin irse ya no se abre');

    const { p: q } = await mandar('terminar', () => resp(409, { ok: false, error: 'revision_incompleta', faltan: 2, total: 5 }));
    if (irse) await q.irse();
    await q.llega();
    assert.equal(q.dice(/^Faltan 2 puntos de 5/), !irse, irse ? '🔴 se le abre la pregunta' : '🔴 sin irse ya no se pregunta');
    assert.equal(q.avisos.length, irse ? 1 : 0, '🔴 no se entera de que no se ha terminado');
  }
});

test('SCRUM-1762bj ④ · la pregunta de Bizum del trabajo dura sus 6 s, también la segunda, y mientras se envía no cambia de rótulo', async () => {
  const p = preparar({ job: { invoices: [FACTURA] }, contesta: mal });
  p.ctx.location.hash = '#jobs-detail/9';
  await p.pintar('renderJobDetailView', 9);
  const b = p.boton(/^📲 Confirmar Bizum recibido$/);
  const estaba = [texto(b), b.className];
  const preguntar = async () => {
    await p.clic(/Bizum recibido$/);
    assert.match(texto(b), /^¿Has recibido/, '🔴 CIEGO: no se pregunta');
    await esperar(700); // un segundo toque antes cuenta como doble clic y no contesta (SCRUM-1762ao)
  };
  await preguntar();
  p.pasan(3000);
  await p.clic(/^¿Has recibido/);
  await p.sale();
  p.pasan(3000);
  assert.equal(texto(b), 'Confirmando…', '🔴 con el envío en marcha el botón vuelve a ofrecerse');
  await p.llega();
  assert.deepEqual([p.mandado, texto(b), b.className, b.disabled], [['POST /admin/charges/5/confirm-bizum'], ...estaba, false]);

  await esperar(700);
  await preguntar();
  p.pasan(3000);
  await p.clic(/^¿Has recibido/);
  await p.sale();
  await p.llega();
  await esperar(700);
  p.pasan(1000); // van 4 s desde la pregunta anterior
  await preguntar();
  p.pasan(5900);
  assert.match(texto(b), /^¿Has recibido/, '🔴 el reloj de la pregunta anterior se lleva la nueva antes de tiempo');
  p.pasan(100);
  assert.deepEqual([texto(b), b.className], estaba, '🔴 la pregunta no caduca');
  assert.equal(p.mandado.length, 2);
});

test('SCRUM-1762bj ⑤ · presupuesto rápido: cerrada la ventana mientras se crea, se dice que está guardado y sin enviar', async () => {
  const FRASE = ['Tu presupuesto está guardado, pero no se ha enviado. Lo tienes en Presupuestos.', 'warn'];
  for (const [cierra, contesta] of [[true, undefined], [false, undefined], [true, mal]]) {
    const p = preparar({ contesta });
    p.ctx.location.hash = '#home';
    p.parar = /^POST \/quote\/create$/;
    p.ctx.openQuickQuoteModal();
    vm.runInContext("Object.assign(qqState, { customerId: 3, customerName: 'Ana', customerPhone: '34000000001', products: [{ concept: 'Tubo', qty: 1, price: 100 }] })", p.ctx);
    p.nodos();
    p.ctx.submitQuickQuote();
    await p.sale();
    if (cierra) p.ctx.closeQuickQuote();
    await p.llega();
    await esperar(450); // la ficha se abre a los 400 ms
    assert.deepEqual(p.mandado, ['POST /quote/create', ...(cierra ? [] : ['POST /admin/quotes/2/send-whatsapp'])], '🔴 cambia lo que se manda');
    const dicho = p.avisos.some(([t]) => t === FRASE[0]);
    assert.equal(dicho, cierra && !contesta, contesta ? '🔴 dice que está guardado, y no lo está' : cierra ? '🔴 se queda sin enviar y no lo dice' : '🔴 dice que no se ha enviado, y sí');
    assert.equal(p.avisos.length, 1);
    if (dicho) assert.deepEqual([p.avisos, p.idas], [[FRASE], []]);
  }
});
