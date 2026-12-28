// SCRUM-1762bf · UNA RESPUESTA QUE LLEGA TARDE NO TE MUEVE DE PANTALLA NI PINTA ENCIMA DE OTRA. Se manda, se sale a la lista y contesta el servidor:
// se queda donde está y el resultado —bueno o malo— sale flotando con el texto de siempre. Sin salir, todo igual que antes.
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
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'n.dataset.ficha === page.dataset.ficha', a: 'n === page', cae: 'SCRUM-1762bf ④ · se va y vuelve antes de que conteste: la ficha a la que ha vuelto se pone al día' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'n.dataset && n.dataset.ficha === page.dataset.ficha', a: 'n.dataset && n.dataset.ficha', cae: 'SCRUM-1762bf ⑤ · en la ficha de otro presupuesto tampoco se pinta' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'return [...container.children].some(', a: 'return ![...container.children].some(', cae: 'SCRUM-1762bf ③ · sin irse, todo igual: la ficha se repinta o se va donde siempre, y el fallo se queda en ella' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'if (sigueAqui()) await renderQuoteDetailView(container, quote.id); // el estado pasa a `sent`', a: 'await renderQuoteDetailView(container, quote.id); // el estado pasa a `sent`', cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'if (sigueAqui()) await renderQuoteDetailView(container, quote.id); // draft → sent', a: 'await renderQuoteDetailView(container, quote.id); // draft → sent', cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "        if (!sigueAqui()) return; // SCRUM-1762bf\n", a: '', cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (!sigueAqui()) showToast('Revisión creada.');", a: 'if (!sigueAqui()) ;', cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (!sigueAqui()) showToast('Revisión creada.');", a: 'if (false) ;', cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'if (page.isConnected === false) { showToast(statusBox.textContent); if (sigueAqui()) renderQuoteDetailView(container, id); }', a: '', cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'showToast(statusBox.textContent); if (sigueAqui()) renderQuoteDetailView(container, id);', a: 'showToast(statusBox.textContent);', cae: 'SCRUM-1762bf ④ · se va y vuelve antes de que conteste: la ficha a la que ha vuelto se pone al día' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "TEXTOS_ARCHIVO.errorArchivar : TEXTOS_ARCHIVO.errorDesarchivar));\n      avisarSiNoSeVe(statusBox); // SCRUM-1762bf\n", a: "TEXTOS_ARCHIVO.errorArchivar : TEXTOS_ARCHIVO.errorDesarchivar));\n", cae: 'SCRUM-1762bf ② · se va y falla: se queda donde está y el fallo se le dice, una vez' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: "showToast('No hemos podido confirmar si se ha hecho. Comprueba tu conexión y vuelve a mirarlo.', 'warn');", a: '', cae: 'SCRUM-1762bf ⑫ · no llega la respuesta al eliminar o archivar: si se ha ido, se le dice que no se sabe; si no, la ficha se vuelve a leer' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "decirFallo(mensajeDeFallo('No se pudo guardar el tipo de trabajo', e));", a: "setStatus('error', mensajeDeFallo('No se pudo guardar el tipo de trabajo', e));", cae: 'SCRUM-1762bf ② · se va y falla: se queda donde está y el fallo se le dice, una vez' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (sigueAqui() && window.renderAppView) window.renderAppView('quotes-detail', { quoteId: quote.id });", a: "if (window.renderAppView) window.renderAppView('quotes-detail', { quoteId: quote.id });", cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (!sigueAqui()) { showToast('No se pudo guardar el plan', 'error'); return; }", a: 'if (!sigueAqui()) return;', cae: 'SCRUM-1762bf ⑥ · el plan de cobro había cambiado y se ha ido: se le dice que no se guardó, y al volver sale el aviso entero' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "          if (!sigueAqui()) { showToast('No se pudo guardar el plan', 'error'); return; }\n", a: '', cae: 'SCRUM-1762bf ⑥ · el plan de cobro había cambiado y se ha ido: se le dice que no se guardó, y al volver sale el aviso entero' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "showToast('Plan de mantenimiento cancelado');\n        if (sigueAqui()) await", a: "showToast('Plan de mantenimiento cancelado');\n        await", cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "showToast('Recordatorio creado — te avisaremos cuando toque');\n      if (sigueAqui()) await", a: "showToast('Recordatorio creado — te avisaremos cuando toque');\n      await", cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "irAlAviso(); // SCRUM-1762ai · correo no salió\n          avisarSiNoSeVe(statusBox); // SCRUM-1762bf\n", a: "irAlAviso(); // SCRUM-1762ai · correo no salió\n", cae: 'SCRUM-1762bf ② · se va y falla: se queda donde está y el fallo se le dice, una vez' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "          avisarALaVista('error', mensajeParaPersona(err, TEXTOS_ELIMINAR.error));\n          avisarSiNoSeVe(statusBox); // SCRUM-1762bf\n", a: "          avisarALaVista('error', mensajeParaPersona(err, TEXTOS_ELIMINAR.error));\n", cae: 'SCRUM-1762bf ② · se va y falla: se queda donde está y el fallo se le dice, una vez' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "'inténtalo de nuevo'))); avisarSiNoSeVe(statusBox); // SCRUM-1762bf\n", a: "'inténtalo de nuevo')));\n", cae: 'SCRUM-1762bf ② · se va y falla: se queda donde está y el fallo se le dice, una vez' },
  { fichero: 'public/dashboard/js/quoteRevisiones.js', de: "          if (typeof avisarSiNoSeVe === 'function') avisarSiNoSeVe(aviso); // SCRUM-1762bf\n", a: '', cae: 'SCRUM-1762bf ② · se va y falla: se queda donde está y el fallo se le dice, una vez' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'const refrescar = () => (sigueEnLaFicha(container, page) ? refresh() : undefined);', a: 'const refrescar = () => refresh();', cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "const decirFallo = (texto) => avisarSiNoSeVe(setStatus('error', texto));", a: "const decirFallo = (texto) => setStatus('error', texto);", cae: 'SCRUM-1762bf ② · se va y falla: se queda donde está y el fallo se le dice, una vez' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "if (!sigueEnLaFicha(container, page)) showToast('Trabajo eliminado.');", a: 'if (false) ;', cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "  avisarSiNoSeVe(caja); // SCRUM-1762bf · la hoja se cerró con el guardado en marcha\n", a: '', cae: 'SCRUM-1762bf ② · se va y falla: se queda donde está y el fallo se le dice, una vez' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "      if (!sigueEnLaFicha(container, page)) return; // SCRUM-1762bf\n", a: '', cae: 'SCRUM-1762bf ⑦ · lo que solo lee antes de abrir otra pantalla: si se ha ido, no se abre' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "      if (!sigueEnLaFicha(container, page)) return; // SCRUM-1762bf · aún no se ha creado nada\n", a: '', cae: 'SCRUM-1762bf ⑦ · lo que solo lee antes de abrir otra pantalla: si se ha ido, no se abre' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "'Editar líneas', () => openAlbEditorSheet(alb, { cur, refresh: refrescar,", a: "'Editar líneas', () => openAlbEditorSheet(alb, { cur, refresh,", cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (sigueEnLaFicha(container, page)) if (preguntarSiTerminar(', a: 'if (preguntarSiTerminar(', cae: 'SCRUM-1762bf ⑩ · terminar una revisión a medias: la pregunta solo se abre si se sigue en la ficha; si no, se dice que no se ha hecho' },
  { fichero: 'public/dashboard/js/jobDocsReparto.js', de: "    if ((window.location || {}).hash !== desde) return false;\n", a: '', cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/jobDocsReparto.js', de: "if (!abrirElParte(parte, desde)) showToast('Parte creado.');", a: 'abrirElParte(parte, desde);', cae: 'SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre' },
  { fichero: 'public/dashboard/js/jobDocsReparto.js', de: 'crearElParte = async (desde = alPulsar)', a: 'crearElParte = async (desde = (window.location || {}).hash)', cae: 'SCRUM-1762bf ⑪ · «Abrir parte» lee antes de crear: quien se va durante la lectura tampoco acaba en el parte' },
  { fichero: 'public/dashboard/js/jobNuevoModal.js', de: "if ((window.location || {}).hash !== desde) showToast('Trabajo creado.');", a: 'if (false) ;', cae: 'SCRUM-1762bf ⑧ · el trabajo creado desde su ventana se abre solo si se sigue en la pantalla' },
  { fichero: 'public/dashboard/js/jobNuevoModal.js', de: "      if (typeof avisarSiNoSeVe === 'function') avisarSiNoSeVe(alerta); // SCRUM-1762bf · la ventana se cerró\n", a: '', cae: 'SCRUM-1762bf ⑧ · el trabajo creado desde su ventana se abre solo si se sigue en la pantalla' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'window.renderAppView && window.location.hash === desde', a: 'window.renderAppView', cae: 'SCRUM-1762bf ⑨ · el presupuesto rápido se abre solo si se sigue en Inicio' },
  { fichero: 'public/dashboard/js/homeView.js', de: "if (!el) { showToast(msg, 'error'); return; }", a: 'if (!el) return;', cae: 'SCRUM-1762bf ⑨ · el presupuesto rápido se abre solo si se sigue en Inicio' },
];

const resp = (status, j) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const texto = (n) => String((n && n.textContent) || '').trim();
const attr = (n, a) => (n.getAttribute ? n.getAttribute(a) : null);
const CLIENTE = { id: 3, name: 'Ana', phone: '34000000001', mobile: '34000000001', email: 'a@b.test', taxId: '00000000T' };
const FECHA = '2026-09-20T10:00:00.000Z';
const PRESUPUESTO = { id: 12, number: 12, quoteNumber: 12, revision: 0, numeroConRevision: '12', revisiones: [{ id: 12, number: 12, revision: 0, numeroConRevision: '12', vigente: true, status: 'draft' }], vigenteId: 12,
  status: 'draft', total: '100', currency: 'EUR', payToken: 't', lines: [{ concept: 'ZZ', qty: 1, price: 100, tax: 0 }], createdAt: FECHA, updatedAt: FECHA, customer: CLIENTE,
  merchant: { id: 7, name: 'QA', defaultCurrency: 'EUR' }, charge: null, invoices: [], decision: {}, billingPlan: [], nextStage: null, hasCustomPlan: false, asignados: [], albaranOrigen: { elegible: false } };
const MITADES = [{ label: 'Inicio', percent: 0.5 }, { label: 'Fin', percent: 0.5 }];
const CON_PLAN = { hasCustomPlan: true, billingPlan: MITADES };
const ACEPTADO = { status: 'accepted', decision: { paymentTerms: 'FULL_UPFRONT' } };
const ALBARAN = { id: 5, numero: 'AB260005', estado: 'borrador', modoValoracion: 'SIN_VALORAR', estadoFacturacion: 'sin_facturar', fecha: FECHA, lineas: [{ concepto: 'Tubo', cantidad: 1 }], pendientes: [] };
const TRABAJO = { id: 9, status: 'en_curso', createdAt: FECHA, titulo: 'Baño', title: 'Baño', customer: CLIENTE, asignados: [], tecnicos: [], operario: null, gastos: [], notes: '', albaranes: [], partes: [], quote: null,
  direccion: null, queHayQueHacer: 'x', totalAceptado: 0, totalCobrado: 0, estadoCobro: 'Pendiente', tipoOperacion: 'OPERACIONES_SUELTAS', invoices: [], total: { amount: 0, currency: 'EUR' }, remaining: { amount: 0, currency: 'EUR' } };

/** El banco. Lo que coincide con `parar` se queda sin contestar hasta `llega()`; `falla` decide qué contesta lo que escribe. */
function preparar({ quote = {}, job = {}, falla = false, parar = /^(?!GET)/ } = {}) {
  const p = { mandado: [], idas: [], avisos: [], quote: { ...PRESUPUESTO, ...quote }, job: { ...TRABAJO, ...job }, falla };
  const parados = [];
  const leer = (u) => (/quotes\/12$/.test(u) ? p.quote : /jobs\/9$/.test(u) ? p.job : /customers\/3$/.test(u) ? CLIENTE : /customers$/.test(u) ? [CLIENTE] : /partes\/7$/.test(u) ? { id: 7 } : /\/partes$/.test(u) ? { partes: [] }
    : /merchant$/.test(u) ? { id: 1, timezone: 'Europe/Madrid', defaultCurrency: 'EUR' } : /\/team$/.test(u) ? [{ id: 4, name: 'Israel', role: 'tecnico', status: 'active' }, { id: 5, name: 'Nuria', role: 'tecnico', status: 'active' }] : []);
  const fetch = async (url, o = {}) => {
    const que = `${o.method || 'GET'} ${String(url).replace(/^.*?(?=\/(admin|quote)\/)/, '')}`;
    if (!/^GET/.test(que)) p.mandado.push(que);
    if (parar.test(que)) await new Promise((ok) => parados.push(ok));
    if (/^GET/.test(que)) return resp(200, structuredClone(leer(que)));
    if (typeof p.falla === 'function') return p.falla(que);
    return p.falla ? resp(500, { ok: false, error: 'x' }) : resp(200, { ok: true, sent: true, id: 2, status: 'draft' });
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  const { ctx } = banco;
  // El banco no trae `isConnected`: es estar, o no, colgado de `body`. Lo que sale de `innerHTML` no pasa por `createElement`: se le pone antes de cada toque.
  const crear = ctx.document.createElement;
  const conectable = (n) => ('isConnected' in n ? n : Object.defineProperty(n, 'isConnected', { configurable: true, get() { for (let x = n; x; x = x._padre) if (x === ctx.document.body) return true; return false; } }));
  ctx.document.createElement = (...a) => conectable(crear(...a));
  // «Eliminar» y «Archivar» viven en el «⋯», que no cuelga de la página hasta que se abre.
  let menu = [];
  const montarMenu = ctx.overflowMenu;
  ctx.overflowMenu = (els, o) => { menu = els; return montarMenu(els, o); };
  Object.assign(ctx, { appState: {}, appModoEmision: 'fiscal', appUserRole: 'admin', renderAppView: (v, o) => p.idas.push([v, structuredClone(o)]), showToast: (t, tipo) => p.avisos.push([t, tipo]),
    confirm: () => true, confirmarEmision: async () => true });
  aceptarConfirmacionesDeEnvio(ctx);
  // `falla: 'incierta'`: la respuesta no llega y vence el plazo, como lo marca `apiRequest`.
  const pedir = ctx.apiRequest;
  ctx.apiRequest = (u, o = {}) => pedir(u, o).catch((e) => { throw p.falla === 'incierta' && o.method && o.method !== 'GET' ? Object.assign(new Error('x'), { incierto: true }) : e; });
  p.ctx = ctx;
  p.nodos = () => [...menu, ...todos(ctx.document.body)];
  p.fichas = () => banco.montada.hijos.filter((n) => n.dataset && n.dataset.ficha);
  p.tocar = async (n, cual) => { assert.ok(n, `🔴 CIEGO: no encuentro ${cual}`); p.nodos().forEach(conectable); if (n._oyentes && n._oyentes.click) n._oyentes.click.slice().forEach((f) => f.call(n, { type: 'click', detail: 1, target: n, currentTarget: n, preventDefault() {}, stopPropagation() {} })); else if (n.onclick) n.onclick({ target: n, preventDefault() {}, stopPropagation() {} }); await esperar(15); };
  p.clic = (re) => p.tocar(p.nodos().filter((x) => x.tagName === 'BUTTON' && (re.test(texto(x)) || re.test(String(x.innerHTML || '').replace(/<svg[\s\S]*?<\/svg>|<[^>]+>/g, '').trim()))).pop(), re);
  p.clicEn = (a, v) => p.tocar(p.nodos().filter((x) => attr(x, a) != null && (v === undefined || attr(x, a) === v)).pop(), a);
  p.escribir = async (id, v) => { const n = p.nodos().find((x) => x.id === id); assert.ok(n, `🔴 CIEGO: no encuentro #${id}`); n.value = v; for (const e of ['input', 'change', 'blur']) for (const f of (n._oyentes[e] || []).slice()) f.call(n, { type: e, target: n }); await esperar(15); };
  p.marcar = async () => { const n = p.nodos().filter((x) => x.type === 'checkbox').pop(); assert.ok(n, '🔴 CIEGO: no hay casillas'); n.checked = !n.checked; for (const f of n._oyentes.change || []) f.call(n, { type: 'change', target: n }); await esperar(15); };
  p.pintar = async (vista, id) => { const r = await pintarVista(banco, vista, id); assert.equal(r.error, null, `🔴 CIEGO: ${vista} no monta (${r.error && r.error.message})`); await esperar(20); };
  // Como el panel: la pantalla nueva vacía el MISMO hueco y se pinta en él, y la dirección cambia (`pintarVista` estrena hueco cada vez).
  // Para irse hay que cerrar antes la ventana que hubiera abierta.
  p.irse = async () => { for (const n of [...ctx.document.body.hijos]) if (n !== banco.montada) n.remove(); ctx.location.hash = '#quotes-list'; await ctx.renderQuotesListView(banco.montada); await esperar(20); assert.equal(p.fichas().length, 0, '🔴 CIEGO: no se ha ido'); };
  p.volver = async (vista, id, hash) => { ctx.location.hash = hash; await ctx[vista](banco.montada, id); await esperar(20); };
  p.sale = () => hastaQue(() => parados.length);
  p.parados = () => parados.length;
  p.llega = async () => { parados.splice(0).forEach((f) => f()); await esperar(40); };
  return p;
}

const presupuesto = (quote, pulsar, manda, bien, mal, luego = 'repinta', tono = 'error') => ({ tono, vista: 'renderQuoteDetailView', id: 12, hash: '#quotes-detail/12', quote, pulsar, manda, bien, mal, luego });
const trabajo = (job, pulsar, manda, bien, mal, luego = 'repinta', tono = 'error') => ({ tono, vista: 'renderJobDetailView', id: 9, hash: '#jobs-detail/9', job, pulsar, manda, bien, mal, luego });
const ACCION = /^No se pudo completar la acción/;
// `luego`: qué pasa al salir bien SIN irse. `bien`: el aviso flotante de siempre (null = no tiene, ni antes ni ahora).
const CASOS = {
  'enviar por WhatsApp': presupuesto({}, (p) => p.clic(/Enviar por WhatsApp$/), 'POST /admin/quotes/12/send-whatsapp', /^Presupuesto enviado por WhatsApp\.$/, /^No sabemos si el WhatsApp ha salido\./, 'repinta', 'warn'),
  'enviar por correo': presupuesto({}, (p) => p.clic(/Enviar por correo$/), 'POST /admin/quotes/12/send-email', /^Presupuesto enviado por correo\.$/, /^No sabemos si el email ha salido\./, 'repinta', 'warn'),
  'eliminar el presupuesto': presupuesto({}, async (p) => { await p.clic(/^Eliminar/); await p.clicEn('data-eliminar', 'si'); }, 'DELETE /admin/quotes/12', /^Presupuesto eliminado\.$/, /./, 'quotes-list'),
  'archivar el presupuesto': presupuesto({ status: 'sent' }, (p) => p.clic(/^Archivar/), 'POST /admin/quotes/12/archivar', /^Presupuesto archivado\.$/, /^No se pudo archivar el presupuesto/, 'queda'),
  'crear una revisión': presupuesto({}, async (p) => { await p.clicEn('data-revision-crear'); await p.clicEn('data-revision-confirmar'); }, 'POST /admin/quotes/12/revisiones', /^Revisión creada\.$/, /./, 'quotes-detail'),
  'guardar el plan de cobro': presupuesto(CON_PLAN, (p) => p.clic(/^Guardar plan/), 'PATCH /admin/quotes/12/billing-plan', /^✓ Plan de cobro actualizado$/, /^No se pudo guardar el plan$/, 'quotes-detail'),
  'crear el recordatorio': presupuesto({ ...ACEPTADO, maintenance: { enabled: true, suggestion: { title: 'Caldera', matchedConcept: 'Caldera', intervalMonths: 12 } } }, (p) => p.tocar(p.nodos().find((n) => n.id === 'mant-create'), 'crear recordatorio'), 'POST /admin/maintenance', /^Recordatorio creado/, /^No se pudo crear el recordatorio\.$/),
  'cancelar el recordatorio': presupuesto({ ...ACEPTADO, maintenance: { enabled: true, plan: { id: 3, title: 'Caldera', intervalMonths: 12, nextDueAt: '2027-01-01T00:00:00Z' } } }, (p) => p.tocar(p.nodos().find((n) => n.id === 'mant-cancel'), 'cancelar recordatorio'), 'DELETE /admin/maintenance/3', /^Plan de mantenimiento cancelado$/, /^No se pudo cancelar/),
  'eliminar el trabajo': trabajo({}, async (p) => { await p.clicEn('data-eliminar-trabajo', 'abrir'); await p.clicEn('data-eliminar-trabajo', 'confirmar'); }, 'DELETE /admin/jobs/9', /^Trabajo eliminado\.$/, ACCION, 'jobs'),
  'archivar el trabajo': trabajo({}, (p) => p.clicEn('data-archivo', 'archivar'), 'POST /admin/jobs/9/archivar', /./, /./),
  'el tipo de trabajo': trabajo({}, (p) => p.clic(/^.{0,4}Una obra o reforma de varios días/), 'PATCH /admin/jobs/9', /^✓ Tipo de trabajo actualizado\.$/, /^No se pudo guardar el tipo de trabajo/, 'queda'),
  'terminar el trabajo': trabajo({}, (p) => p.clic(/^(Marcar (como )?)?[Tt]ermina/), 'PATCH /admin/jobs/9', /./, ACCION),
  'quién va al trabajo': trabajo({}, (p) => p.marcar(), 'PATCH /admin/jobs/9', null, /./),
  'el nombre del trabajo': trabajo({}, (p) => p.escribir('job-nombre', 'Otro'), 'PATCH /admin/jobs/9', null, /^No se pudo guardar el nombre del trabajo\.$/),
  'qué hay que hacer': trabajo({}, (p) => p.escribir('job-que-hay-que-hacer', 'Otra'), 'PATCH /admin/jobs/9', null, /./),
  'la dirección': trabajo({}, (p) => p.escribir('job-direccion', 'Calle 2'), 'PATCH /admin/jobs/9', null, /^No se pudo guardar la dirección de la obra\.$/),
  'emitir un albarán': trabajo({ albaranes: [ALBARAN] }, (p) => p.clic(/^Emitir albarán$/), 'POST /admin/albaranes/5/emitir', /^✓ Albarán emitido\.$/, ACCION),
  'editar un albarán': trabajo({ albaranes: [ALBARAN] }, async (p) => { await p.clic(/^Editar líneas$/); await p.clic(/^Guardar/); }, 'PATCH /admin/albaranes/5', /^✓ Albarán actualizado/, /./),
  'abrir un parte': trabajo({}, (p) => p.clicEn('data-abrir-parte'), 'POST /admin/partes', /^Parte creado\.$/, /^No se ha podido abrir el parte/, 'parte-detail', 'warn'),
};
// Los que solo se dicen si ya se ha ido (SCRUM-1762 comentario 25321), o que sin irse salen en la propia ficha.
const SOLO_FUERA = ['crear una revisión', 'eliminar el trabajo', 'abrir un parte', 'archivar el presupuesto'];

async function mandar(cual, falla) {
  const c = CASOS[cual];
  const p = preparar({ quote: c.quote, job: c.job, falla });
  p.ctx.location.hash = c.hash;
  await p.pintar(c.vista, c.id);
  const [antes] = p.fichas();
  assert.ok(antes, `🔴 CIEGO: ${cual} no pinta la ficha`);
  await c.pulsar(p);
  await p.sale();
  assert.deepEqual(p.mandado, [c.manda], `🔴 CIEGO: ${cual} no manda`);
  assert.deepEqual([p.idas, p.avisos], [[], []]);
  return { c, p, antes };
}
const quieto = (p, cual) => { assert.deepEqual(p.idas, [], `🔴 ${cual}: se ha ido y la app le lleva a otra pantalla`); assert.equal(p.fichas().length, 0, `🔴 ${cual}: se ha ido y se le pinta la ficha encima`); };

test('SCRUM-1762bf ① · se va y sale bien: se queda donde está, con el aviso de siempre', async () => {
  for (const cual of Object.keys(CASOS)) {
    const { c, p } = await mandar(cual, false);
    await p.irse();
    await p.llega();
    quieto(p, cual);
    if (!c.bien) { assert.deepEqual(p.avisos, [], `🔴 ${cual}: sale un aviso que no existía`); continue; }
    assert.equal(p.avisos.length, 1, `🔴 ${cual}: no se le dice que ha salido`);
    assert.match(p.avisos[0][0], c.bien);
    assert.notEqual(p.avisos[0][1], 'error');
  }
});

test('SCRUM-1762bf ② · se va y falla: se queda donde está y el fallo se le dice, una vez', async () => {
  for (const cual of Object.keys(CASOS)) {
    const { c, p } = await mandar(cual, true);
    await p.irse();
    await p.llega();
    quieto(p, cual);
    assert.equal(p.avisos.length, 1, `🔴 ${cual}: el fallo ${p.avisos.length ? 'sale más de una vez' : 'no se le dice'}`);
    assert.match(p.avisos[0][0], c.mal);
    assert.equal(p.avisos[0][1], c.tono);
  }
});

test('SCRUM-1762bf ③ · sin irse, todo igual: la ficha se repinta o se va donde siempre, y el fallo se queda en ella', async () => {
  for (const cual of Object.keys(CASOS)) {
    const { c, p, antes } = await mandar(cual, false);
    await p.llega();
    if (c.luego === 'repinta') {
      assert.deepEqual(p.idas, [], `🔴 ${cual}: se va a otra pantalla`);
      assert.equal(p.fichas().length, 1);
      assert.ok(p.fichas()[0] !== antes, `🔴 ${cual}: la ficha ya no se pone al día`);
    } else if (c.luego === 'queda') assert.deepEqual([p.idas, p.fichas()[0] === antes], [[], true], `🔴 ${cual}: sin irse se mueve o se repinta`);
    else assert.deepEqual(p.idas.map(([v]) => v), [c.luego], `🔴 ${cual}: ya no va donde iba`);
    assert.equal(p.avisos.length, c.bien && !SOLO_FUERA.includes(cual) ? 1 : 0, `🔴 ${cual}: avisos`);
    const mal = await mandar(cual, true);
    await mal.p.llega();
    assert.deepEqual(mal.p.idas, []);
    assert.ok(mal.p.fichas()[0] === mal.antes, `🔴 ${cual}: con el fallo se repinta la ficha`);
    const flotan = mal.p.avisos.length;
    const puestos = mal.p.nodos().filter((n) => (/(^| )(alert error|revision-error)( |$)/.test(String(n.className)) || attr(n, 'role') === 'alert') && n.style.display !== 'none' && c.mal.test(texto(n)));
    assert.equal(flotan + (puestos.length ? 1 : 0), 1, `🔴 ${cual}: el fallo sale ${flotan} veces flotando y ${puestos.length} en la ficha`);
  }
});

test('SCRUM-1762bf ④ · se va y vuelve antes de que conteste: la ficha a la que ha vuelto se pone al día', async () => {
  for (const cual of ['enviar por WhatsApp', 'archivar el trabajo', 'archivar el presupuesto']) {
    const { c, p } = await mandar(cual, false);
    await p.irse();
    await p.volver(c.vista, c.id, c.hash);
    const [vuelta] = p.fichas();
    await p.llega();
    assert.equal(p.fichas().length, 1);
    assert.ok(p.fichas()[0] !== vuelta, `🔴 ${cual}: ha vuelto y sigue viendo lo de antes`);
  }
});

test('SCRUM-1762bf ⑤ · en la ficha de otro presupuesto tampoco se pinta', async () => {
  const { p } = await mandar('enviar por WhatsApp', false);
  p.quote = { ...PRESUPUESTO, id: 13 };
  await p.irse();
  await p.volver('renderQuoteDetailView', 13, '#quotes-detail/13');
  await p.llega();
  assert.deepEqual(p.fichas().map((n) => n.dataset.ficha), ['presupuesto:13'], '🔴 se pinta el 12 encima del 13');
});

test('SCRUM-1762bf ⑥ · el plan de cobro había cambiado y se ha ido: se le dice que no se guardó, y al volver sale el aviso entero', async () => {
  const p = preparar({ quote: CON_PLAN, falla: () => resp(409, { ok: false, error: 'version_superada' }) });
  p.ctx.location.hash = '#quotes-detail/12';
  await p.pintar('renderQuoteDetailView', 12);
  await p.clic(/^Guardar plan/);
  await p.sale();
  p.quote = { ...p.quote, updatedAt: '2026-09-21T10:00:00.000Z', billingPlan: [{ label: 'Inicio', percent: 0.3 }, { label: 'Fin', percent: 0.7 }] };
  await p.irse();
  await p.llega();
  quieto(p, 'plan de cobro');
  assert.deepEqual(p.mandado, ['PATCH /admin/quotes/12/billing-plan'], '🔴 se guarda encima del plan de otro');
  assert.deepEqual(p.avisos, [['No se pudo guardar el plan', 'error']], '🔴 no se entera de que su plan no se ha guardado');
  await p.volver('renderQuoteDetailView', 12, '#quotes-detail/12');
  assert.ok(p.nodos().some((n) => /^Este plan de cobro ha cambiado desde que lo abriste\./.test(texto(n))), '🔴 al volver no se le explica');
});

test('SCRUM-1762bf ⑦ · lo que solo lee antes de abrir otra pantalla: si se ha ido, no se abre', async () => {
  const LEEN = {
    'presupuesto desde el parte': [{ partes: [{ id: 7, numero: 'P7', estado: 'firmado', fecha: FECHA }] }, /^GET .*partes\/7$/, (p) => p.clicEn('data-parte-fila-presupuesto'), (p) => p.idas.some(([v]) => v === 'quotes-new')],
    'nuevo albarán': [{ quote: { id: 12, number: 12, status: 'accepted' } }, /^GET .*quotes\/12$/, (p) => p.clic(/^\+ Nuevo albarán$/), (p) => p.nodos().some((n) => /^Nuevo albarán$/.test(texto(n)) && /modal|H2|H3/i.test(`${n.className} ${n.tagName}`))],
  };
  for (const [cual, [job, parar, pulsar, abierto]] of Object.entries(LEEN)) for (const irse of [true, false]) {
    const p = preparar({ job, parar });
    await p.pintar('renderJobDetailView', 9);
    assert.equal(abierto(p), false, `🔴 CIEGO: ${cual} ya está abierto`);
    await pulsar(p);
    await p.sale();
    assert.equal(p.parados(), 1, `🔴 CIEGO: ${cual} no lee`);
    if (irse) await p.irse();
    await p.llega();
    assert.equal(abierto(p), !irse, `🔴 ${cual}: ${irse ? 'se ha ido y se le abre' : 'sin irse ya no se abre'}`);
    assert.deepEqual(p.mandado, []);
  }
});

test('SCRUM-1762bf ⑩ · terminar una revisión a medias: la pregunta solo se abre si se sigue en la ficha; si no, se dice que no se ha hecho', async () => {
  for (const irse of [true, false]) {
    const p = preparar({ falla: () => resp(409, { ok: false, error: 'revision_incompleta', faltan: 2, total: 5 }) });
    await p.pintar('renderJobDetailView', 9);
    await p.clic(/^Marcar terminado$/);
    await p.sale();
    if (irse) await p.irse();
    await p.llega();
    assert.equal(p.nodos().some((n) => /^Faltan 2 puntos de 5/.test(texto(n))), !irse, irse ? '🔴 se le abre la pregunta encima de otra pantalla' : '🔴 sin irse ya no se pregunta');
    assert.equal(p.avisos.length, irse ? 1 : 0, '🔴 no se entera de que el trabajo no está terminado');
    if (irse) assert.deepEqual([ACCION.test(p.avisos[0][0]), p.avisos[0][1]], [true, 'error']);
  }
});

test('SCRUM-1762bf ⑪ · «Abrir parte» lee antes de crear: quien se va durante la lectura tampoco acaba en el parte', async () => {
  for (const irse of [true, false]) {
    const p = preparar({ parar: /^GET .*\/partes$/ });
    p.ctx.location.hash = '#jobs-detail/9';
    await p.pintar('renderJobDetailView', 9);
    await p.clicEn('data-abrir-parte');
    await p.sale();
    if (irse) await p.irse();
    await p.llega();
    assert.deepEqual(p.idas.map(([v]) => v), irse ? [] : ['parte-detail']);
    assert.deepEqual(p.mandado, ['POST /admin/partes'], '🔴 cambia lo que se manda');
  }
});

test('SCRUM-1762bf ⑫ · no llega la respuesta al eliminar o archivar: si se ha ido, se le dice que no se sabe; si no, la ficha se vuelve a leer', async () => {
  for (const cual of ['eliminar el presupuesto', 'archivar el presupuesto', 'eliminar el trabajo', 'archivar el trabajo']) {
    const { p } = await mandar(cual, 'incierta');
    await p.irse();
    await p.llega();
    quieto(p, cual);
    assert.deepEqual(p.avisos, [['No hemos podido confirmar si se ha hecho. Comprueba tu conexión y vuelve a mirarlo.', 'warn']], `🔴 ${cual}: se queda sin saberlo`);
    const dentro = await mandar(cual, 'incierta');
    await dentro.p.llega();
    assert.deepEqual([dentro.p.idas, dentro.p.avisos], [[], []]);
    assert.ok(dentro.p.fichas().length === 1 && dentro.p.fichas()[0] !== dentro.antes, `🔴 ${cual}: la ficha no se vuelve a leer`);
  }
});

test('SCRUM-1762bf ⑧ · el trabajo creado desde su ventana se abre solo si se sigue en la pantalla', async () => {
  for (const irse of [true, false]) for (const falla of [true, false]) {
    const p = preparar({ falla });
    p.ctx.location.hash = '#jobs';
    const abiertos = [];
    p.ctx.abrirModalTrabajoNuevo((j) => abiertos.push(j.id));
    await esperar(20);
    const n = (id) => p.nodos().find((x) => x.id === id);
    assert.ok(n('tn-cliente') && n('tn-crear'), '🔴 CIEGO: no se abre la ventana');
    n('tn-cliente').value = '3';
    await p.tocar(n('tn-crear'), 'crear');
    await p.sale();
    assert.deepEqual(p.mandado, ['POST /admin/jobs'], '🔴 CIEGO: no se crea');
    if (irse) { await p.tocar(n('tn-cerrar'), 'cerrar'); p.ctx.location.hash = '#customers'; }
    await p.llega();
    assert.deepEqual(abiertos, irse || falla ? [] : [2], irse ? '🔴 se ha ido y se le lleva a la ficha' : '🔴 sin irse ya no se abre');
    assert.deepEqual(p.avisos, !irse ? [] : falla ? [['No se ha podido abrir el trabajo.', 'error']] : [['Trabajo creado.', undefined]], '🔴 no se le dice cómo ha acabado, o sale dos veces');
  }
});

test('SCRUM-1762bf ⑨ · el presupuesto rápido se abre solo si se sigue en Inicio', async () => {
  for (const irse of [true, false]) for (const falla of [true, false]) {
    const p = preparar({ parar: /send-whatsapp$/ });
    p.ctx.location.hash = '#home';
    if (falla) p.falla = (que) => (/send-whatsapp$/.test(que) ? resp(500, { ok: false, error: 'x' }) : resp(200, { id: 2, status: 'draft' }));
    p.ctx.openQuickQuoteModal();
    vm.runInContext("Object.assign(qqState, { customerId: 3, customerName: 'Ana', customerPhone: '34000000001', products: [{ concept: 'Tubo', qty: 1, price: 100 }] })", p.ctx);
    p.ctx.submitQuickQuote();
    await p.sale();
    assert.deepEqual(p.mandado, ['POST /quote/create', 'POST /admin/quotes/2/send-whatsapp'], '🔴 CIEGO: no se envía');
    if (irse) { p.ctx.closeQuickQuote(); p.ctx.location.hash = '#customers'; }
    await p.llega();
    await esperar(450); // la ficha se abre a los 400 ms
    assert.deepEqual(p.idas, irse || falla ? [] : [['quotes-detail', { quoteId: 2 }]], irse ? '🔴 se ha ido y se le lleva al presupuesto' : '🔴 sin irse ya no se abre');
    assert.equal(p.avisos.length, falla && !irse ? 0 : 1, '🔴 no se le dice cómo ha acabado');
    if (p.avisos.length) assert.equal(p.avisos[0][1] === 'error', falla);
  }
});
