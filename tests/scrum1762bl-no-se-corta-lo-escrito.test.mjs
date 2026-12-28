// SCRUM-1762bl · EL REPINTADO NO CORTA LO QUE SE ESTÁ ESCRIBIENDO, y lo que cobra o factura repinta al momento. Además: la lista no da por
// sabido un cambio que no se confirmó, el tipo de trabajo se pone al día al volver, y el presupuesto rápido cerrado sin enviar lo dice.
//
// El banco no tiene foco ni oye al documento: aquí se le ponen los dos. Lo medido en un navegador está en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { aceptarConfirmacionesDeEnvio, cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { esperar, hastaQue } from './_hasta-que.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'if (!seEstaEscribiendo(container) && !camposGuardando && ', a: 'if (!camposGuardando && ', cae: 'SCRUM-1762bl ① · con el foco en un campo no se repinta: se espera a salir, y también del siguiente' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: '!container.contains(n)) return false;', a: 'false) return false;', cae: 'SCRUM-1762bl ② · fuera de un campo de texto de la pantalla, o sin saber dónde está el foco, se repinta ya' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: "['focusin', 'focusout', 'change', 'click']", a: '[]', cae: 'SCRUM-1762bl ① · con el foco en un campo no se repinta: se espera a salir, y también del siguiente' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'if (p.container.children[0] !== p.hoja) { repintadoPendiente = null; return; }', a: '', cae: 'SCRUM-1762bl ③ · varios repintados quedan en uno, y si la pantalla se ha ido se tira' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: '{ repintadoPendiente = null; return repintar(); }', a: 'return repintar();', cae: 'SCRUM-1762bl ③ · varios repintados quedan en uno, y si la pantalla se ha ido se tira' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'if (conElDedoPuesto || ', a: 'if (', cae: 'SCRUM-1762bl ④ · al salir del campo pulsando algo, antes acaban la pulsación, su pregunta y su envío' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: "|| enviosEnMarcha.size || ", a: '|| ', cae: 'SCRUM-1762bl ④ · al salir del campo pulsando algo, antes acaban la pulsación, su pregunta y su envío' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: "|| p.container.querySelector('[data-confirmando-envio]')", a: '', cae: 'SCRUM-1762bl ④ · al salir del campo pulsando algo, antes acaban la pulsación, su pregunta y su envío' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: '    revisarLuego(); // SCRUM-1762bl\n', a: '', cae: 'SCRUM-1762bl ④ · al salir del campo pulsando algo, antes acaban la pulsación, su pregunta y su envío' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: '  camposGuardando += 1;\n', a: '', cae: 'SCRUM-1762bl ⑥ · el repintado que espera no adelanta al guardado del propio campo' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'finally { camposGuardando -= 1; revisarLuego(); }', a: 'finally { camposGuardando -= 1; }', cae: 'SCRUM-1762bl ⑦ · si el guardado del campo falla, la ficha se repinta y el fallo se sigue leyendo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'return repintarAlSoltar(container, () => renderJobDetailView(container, job.id, undefined, statusBox.textContent !== dicho ? statusBox.textContent : undefined));', a: 'return renderJobDetailView(container, job.id);', cae: 'SCRUM-1762bl ⑤ · ficha: con la tarea guardándose se escribe en la dirección, y ni se pierde el campo ni se guarda a medias' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'statusBox.textContent !== dicho ? statusBox.textContent : undefined', a: 'undefined', cae: 'SCRUM-1762bl ⑦ · si el guardado del campo falla, la ficha se repinta y el fallo se sigue leyendo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '      direccionObra = nueva;\n', a: '', cae: 'SCRUM-1762bl ⑧ · un campo guardado que sigue a la vista se compara con lo guardado: volver a lo de antes también se guarda' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '      nombreTrabajo = nuevo;\n', a: '', cae: 'SCRUM-1762bl ⑧ · un campo guardado que sigue a la vista se compara con lo guardado: volver a lo de antes también se guarda' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '        tarea = nueva; //', a: '        //', cae: 'SCRUM-1762bl ⑧ · un campo guardado que sigue a la vista se compara con lo guardado: volver a lo de antes también se guarda' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "ta.setAttribute('data-sin-guardar', ''); ", a: '', cae: 'SCRUM-1762bl ⑨ · unas notas que no se han podido guardar no se las lleva el repintado' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "ta.removeAttribute('data-sin-guardar'); ", a: '', cae: 'SCRUM-1762bl ⑨ · unas notas que no se han podido guardar no se las lleva el repintado' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "waSent ? 'ok' : 'warn');\n          refresh();", a: "waSent ? 'ok' : 'warn');\n          refrescar();", cae: 'SCRUM-1762bl ⑩ · tras cobrar, facturar, marcar pagada o confirmar Bizum se repinta al momento, aunque se esté escribiendo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'refresh(); // el semáforo', a: 'refrescar(); // el semáforo', cae: 'SCRUM-1762bl ⑩ · tras cobrar, facturar, marcar pagada o confirmar Bizum se repinta al momento, aunque se esté escribiendo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "showToast(avisoEnvio.texto, 'warn');\n              refresh();", a: "showToast(avisoEnvio.texto, 'warn');\n              refrescar();", cae: 'SCRUM-1762bl ⑩ · tras cobrar, facturar, marcar pagada o confirmar Bizum se repinta al momento, aunque se esté escribiendo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'openFacturarParcialSheet(alb, { refresh, setStatus', a: 'openFacturarParcialSheet(alb, { refresh: refrescar, setStatus', cae: 'SCRUM-1762bl ⑩ · tras cobrar, facturar, marcar pagada o confirmar Bizum se repinta al momento, aunque se esté escribiendo' },
  { fichero: 'public/dashboard/js/jobsView.js', de: '      const refresh = repintarYa; // SCRUM-1762bl', a: '      // SCRUM-1762bl', cae: 'SCRUM-1762bl ⑩ · tras cobrar, facturar, marcar pagada o confirmar Bizum se repinta al momento, aunque se esté escribiendo' },
  { fichero: 'public/dashboard/js/jobsView.js', de: 'const refresh = () => repintarAlSoltar(container, repintarYa);', a: 'const refresh = repintarYa;', cae: 'SCRUM-1762bl ⑪ · lista: escribiendo en el filtro «Técnico», el cambio de estado espera a que se salga de él' },
  { fichero: 'public/dashboard/js/jobsView.js', de: 'if (err && err.incierto) { avisarQueNoSeSabe();', a: 'if (false) { avisarQueNoSeSabe();', cae: 'SCRUM-1762bl ⑫ · lista: si la respuesta no llega, se dice que no se sabe y se vuelve a leer; si se ha ido, solo se dice' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '        if (page.isConnected === false) refrescar(); // SCRUM-1762bl', a: '        // SCRUM-1762bl', cae: 'SCRUM-1762bl ⑬ · tipo de trabajo: se va y vuelve antes de la respuesta, y la ficha acaba con el nuevo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (page.isConnected === false) refrescar();', a: 'refrescar();', cae: 'SCRUM-1762bl ⑬ · tipo de trabajo: se va y vuelve antes de la respuesta, y la ficha acaba con el nuevo' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'qqSinEnviar = null; decir(); }', a: 'qqSinEnviar = null; }', cae: 'SCRUM-1762bl ⑭ · presupuesto rápido: cerrar la ventana con la pregunta puesta dice que no se ha enviado, una vez y solo si es verdad' },
  { fichero: 'public/dashboard/js/homeView.js', de: '    qqSinEnviar = null;\n    if (!confirmado)', a: '    if (!confirmado)', cae: 'SCRUM-1762bl ⑭ · presupuesto rápido: cerrar la ventana con la pregunta puesta dice que no se ha enviado, una vez y solo si es verdad' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'creado.intentado ? null : avisarQqSinEnviar', a: 'avisarQqSinEnviar', cae: 'SCRUM-1762bl ⑭ · presupuesto rápido: cerrar la ventana con la pregunta puesta dice que no se ha enviado, una vez y solo si es verdad' },
];

const PIEZA = fs.readFileSync(`${RAIZ}public/dashboard/js/confirmarEnvio.js`, 'utf8');
const resp = (status, j) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const mal = () => resp(500, { ok: false, error: 'x' });
const texto = (n) => String((n && n.textContent) || '').trim();
const FECHA = '2026-09-20T10:00:00.000Z';
const CLIENTE = { id: 3, name: 'Ana', phone: '34000000001', mobile: '34000000001', taxId: '00000000T' };
const EQUIPO = [{ id: 4, name: 'Israel', role: 'tecnico', status: 'active' }, { id: 5, name: 'Nuria', role: 'tecnico', status: 'active' }];
const EUR = (amount) => ({ amount, currency: 'EUR' });
const TRABAJO = { id: 9, status: 'en_curso', createdAt: FECHA, titulo: 'Baño', title: 'Baño', customer: CLIENTE, asignados: [], tecnicos: [], operario: null, gastos: [], notes: '', albaranes: [], partes: [], quote: null,
  direccion: 'Calle 1', queHayQueHacer: 'Vieja', totalAceptado: 0, totalCobrado: 0, estadoCobro: 'Pendiente', tipoOperacion: 'OPERACIONES_SUELTAS', invoices: [], total: EUR(0), remaining: EUR(0) };
const FACTURA = { id: 84, number: 'F-2026-0084', status: 'pending', type: 'F1', total: 100, currency: 'EUR', createdAt: FECHA, paidAt: null, chargeId: 5, estadoDelCobro: 'pending', payToken: 'tok', customer: CLIENTE, lines: [], rectifiedBy: [] };
const ALBARAN = { id: 5, numero: 'AB260005', estado: 'firmado', modoValoracion: 'VALORADO', facturado: false, estadoFacturacion: 'sin_facturar', fecha: FECHA, totales: { total: 50 },
  lineas: [{ concepto: 'Tubo', cantidad: 1 }], pendientes: [{ index: 0, concepto: 'Tubo', servida: 4, facturada: 0, pendiente: 4 }] };
const POR_COBRAR = { status: 'terminado', totalAceptado: 100, remaining: EUR(100), total: EUR(100) };
const NO_SE_SABE = ['No hemos podido confirmar si se ha hecho. Comprueba tu conexión y vuelve a mirarlo.', 'warn'];
const SIN_ENVIAR = ['Tu presupuesto está guardado, pero no se ha enviado. Lo tienes en Presupuestos.', 'warn'];

/** Los oyentes que la pieza cuelga del documento, y `avisa` para que pasen cosas en él. */
function oyentes(doc) {
  const oyen = {};
  doc.addEventListener = (tipo, f) => { (oyen[tipo] = oyen[tipo] || []).push(f); };
  return (tipo) => (oyen[tipo] || []).forEach((f) => f({ type: tipo, isTrusted: true }));
}

/** El banco. Lo que escribe se guarda en `p.job`, y se queda sin contestar hasta `llega()` (lo primero que salió, con `llega(1)`). */
function preparar({ job = {}, contesta } = {}) {
  const p = { mandado: [], leidas: 0, idas: [], avisos: [], job: { ...TRABAJO, ...job }, contesta, incierta: false, parar: /^(?!GET)/ };
  const parados = [];
  const fetch = async (url, o = {}) => {
    const que = `${o.method || 'GET'} ${String(url).replace(/^.*?(?=\/(admin|quote)\/)/, '')}`;
    const escribe = !/^GET/.test(que);
    const cuerpo = o.body ? JSON.parse(o.body) : null;
    if (escribe) p.mandado.push(cuerpo && /^PATCH/.test(que) ? cuerpo : que);
    if (/^GET \/admin\/jobs(\/9)?$/.test(que)) p.leidas += 1;
    if (p.parar.test(que)) await new Promise((ok) => parados.push(ok));
    if (escribe) {
      const r = p.contesta && p.contesta(que);
      if (r) return r;
      if (/^PATCH \/admin\/jobs\/9$/.test(que)) Object.assign(p.job, cuerpo, 'titulo' in cuerpo ? { title: cuerpo.titulo } : {});
      return resp(200, { ok: true, id: 2, status: 'draft', sent: true, whatsapp: { sent: true }, amount: 100, currency: 'EUR' });
    }
    return resp(200, structuredClone(que === 'GET /admin/jobs' ? [p.job] : /jobs\/9$/.test(que) ? p.job : /\/team$/.test(que) ? EQUIPO : /customers\/3$/.test(que) ? CLIENTE : []));
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  const { ctx } = banco;
  const doc = ctx.document;
  // La pieza cuelga sus oyentes al cargar: se carga otra vez, entera, con un documento que sí los guarda.
  p.avisa = oyentes(doc);
  vm.runInContext(`(() => { ${PIEZA}\n Object.assign(globalThis, { repintarAlSoltar, guardandoElCampo, ponerEnMarcha, seguirEnMarcha }); })()`, ctx);
  const enPagina = (n) => { for (let x = n; x; x = x._padre) if (x === doc.body) return true; return false; };
  let foco = null;
  Object.defineProperty(doc, 'activeElement', { configurable: true, get: () => (foco && enPagina(foco) ? foco : doc.body) });
  const conectable = (n) => ('isConnected' in n ? n : Object.defineProperty(n, 'isConnected', { configurable: true, get: () => enPagina(n) }));
  const crear = doc.createElement;
  doc.createElement = (...a) => conectable(crear(...a));
  let menu = [];
  const montarMenu = ctx.overflowMenu;
  ctx.overflowMenu = (els, o) => { menu = [...menu.filter((n) => n.isConnected), ...els]; return montarMenu(els, o); };
  Object.assign(ctx, { appState: {}, appModoEmision: 'fiscal', appUserRole: 'admin', appBizumManualEnabled: true, renderAppView: (v) => p.idas.push(v), showToast: (t, tipo) => p.avisos.push([t, tipo]),
    confirm: () => true, prompt: () => '100.00', confirmarEmision: async () => true });
  aceptarConfirmacionesDeEnvio(ctx);
  // La respuesta no llega y vence el plazo, como lo marca `apiRequest`.
  const pedir = ctx.apiRequest;
  ctx.apiRequest = (u, o = {}) => pedir(u, o).then((r) => { if (p.incierta && o.method && o.method !== 'GET') throw Object.assign(new Error('x'), { incierto: true }); return r; });
  p.ctx = ctx;
  p.banco = banco;
  p.nodos = () => { const n = [...menu, ...todos(doc.body)]; n.forEach(conectable); return n; };
  p.hoja = () => banco.montada.children[0];
  p.campo = (id) => { const n = p.nodos().find((x) => x.id === id && enPagina(x)); assert.ok(n, `🔴 CIEGO: no encuentro #${id}`); return n; };
  p.boton = (re) => { const n = p.nodos().filter((x) => x.tagName === 'BUTTON' && re.test(texto(x) || String(x.innerHTML || '').replace(/<[^>]+>/g, ''))).pop(); assert.ok(n, `🔴 CIEGO: no encuentro ${re}`); return n; };
  p.tocar = async (n) => { (n._oyentes.click || []).slice().forEach((f) => f.call(n, { type: 'click', detail: 1, target: n, currentTarget: n, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {} })); await esperar(15); };
  p.clic = (re) => p.tocar(p.boton(re));
  p.salir = async () => { const n = foco; foco = null; if (n && enPagina(n)) for (const f of (n._oyentes.blur || []).slice()) f.call(n, { type: 'blur', target: n }); p.avisa('focusout'); await esperar(15); };
  p.entrar = async (id) => { const n = p.campo(id); const antes = foco; foco = n; if (antes && antes !== n) { for (const f of (antes._oyentes.blur || []).slice()) f.call(antes, { type: 'blur', target: antes }); p.avisa('focusout'); } p.avisa('focusin'); await esperar(15); return n; };
  p.pintar = async (vista, id) => {
    const r = await pintarVista(banco, vista, id);
    assert.equal(r.error, null, `🔴 CIEGO: ${vista} no monta (${r.error && r.error.message})`);
    banco.montada.contains = (n) => { for (let x = n; x; x = x._padre) if (x === banco.montada) return true; return false; };
    await esperar(20);
  };
  p.ficha = async () => { ctx.location.hash = '#jobs-detail/9'; await p.pintar('renderJobDetailView', 9); p.leidas = 0; };
  p.lista = async () => { ctx.location.hash = '#jobs'; vm.runInContext("jobsEstadoFilter = 'all'", ctx); await p.pintar('renderJobsView'); p.leidas = 0; };
  p.irse = async () => { foco = null; for (const n of [...doc.body.hijos]) if (n !== banco.montada) n.remove(); menu = []; ctx.location.hash = '#quotes-list'; await ctx.renderQuotesListView(banco.montada); await esperar(20); };
  p.sale = () => hastaQue(() => parados.length);
  p.llega = async (cuantos = parados.length) => { parados.splice(0, cuantos).forEach((f) => f()); await esperar(40); };
  return p;
}

/** La pieza sola, con un documento de juguete. */
function pieza({ sinFoco = false } = {}) {
  const doc = {};
  const avisa = oyentes(doc);
  const hoja = {};
  const c = { avisa, veces: [], pregunta: false, sinGuardar: false, foco: null };
  if (!sinFoco) Object.defineProperty(doc, 'activeElement', { get: () => c.foco });
  const ctx = vm.createContext({ document: doc, setTimeout, console });
  vm.runInContext(PIEZA, ctx);
  c.ctx = ctx;
  const dentro = new Set();
  c.campo = (tagName, type) => { const n = { tagName, type }; dentro.add(n); return n; };
  c.pantalla = { children: [hoja], contains: (n) => dentro.has(n), querySelector: (s) => (/confirmando/.test(s) ? c.pregunta : c.sinGuardar) || null };
  c.pide = (cual) => ctx.repintarAlSoltar(c.pantalla, () => { c.veces.push(cual); });
  c.pasa = async (...tipos) => { tipos.forEach(avisa); await esperar(10); };
  return c;
}

test('SCRUM-1762bl ① · con el foco en un campo no se repinta: se espera a salir, y también del siguiente', async () => {
  for (const [etiqueta, tipo] of [['INPUT', 'text'], ['INPUT', 'search'], ['TEXTAREA', 'textarea'], ['SELECT', 'select-one']]) {
    const c = pieza();
    c.foco = c.campo(etiqueta, tipo);
    c.pide('a');
    await c.pasa('click', 'focusin');
    assert.deepEqual(c.veces, [], `🔴 se corta lo que se escribe en ${etiqueta}`);
    c.foco = c.campo('INPUT', 'text');
    await c.pasa('focusout', 'focusin');
    assert.deepEqual(c.veces, [], '🔴 al pasar a otro campo se repinta debajo');
    c.foco = null;
    await c.pasa('focusout');
    assert.deepEqual(c.veces, ['a'], '🔴 al salir no se repinta, o se repinta dos veces');
    await c.pasa('focusout', 'click');
    assert.equal(c.veces.length, 1);
  }
});

test('SCRUM-1762bl ② · fuera de un campo de texto de la pantalla, o sin saber dónde está el foco, se repinta ya', () => {
  const casos = { 'sin foco': () => null, 'en un botón': (c) => c.campo('BUTTON'), 'en una casilla': (c) => c.campo('INPUT', 'checkbox'), 'en un campo de otra pantalla': () => ({ tagName: 'INPUT', type: 'text' }) };
  for (const [cual, foco] of Object.entries(casos)) {
    const c = pieza();
    c.foco = foco(c);
    c.pide('a');
    assert.deepEqual(c.veces, ['a'], `🔴 ${cual}: no se repinta al momento`);
  }
  const c = pieza({ sinFoco: true });
  c.pide('a');
  assert.deepEqual(c.veces, ['a'], '🔴 sin `activeElement` ya no se repinta');
});

test('SCRUM-1762bl ③ · varios repintados quedan en uno, y si la pantalla se ha ido se tira', async () => {
  const c = pieza();
  c.foco = c.campo('INPUT', 'text');
  ['a', 'b', 'c'].forEach(c.pide);
  c.foco = null;
  await c.pasa('focusout');
  assert.deepEqual(c.veces, ['c']);

  const d = pieza();
  d.foco = d.campo('INPUT', 'text');
  d.pide('a');
  d.pantalla.children[0] = {};
  d.foco = null;
  await d.pasa('focusout');
  assert.deepEqual(d.veces, [], '🔴 se repinta encima de otra pantalla');

  // Ya se ha repintado por otro lado: el que esperaba sobra.
  const e = pieza();
  e.foco = e.campo('INPUT', 'text');
  e.pide('a');
  e.foco = null;
  e.pide('b');
  await e.pasa('focusout');
  assert.deepEqual(e.veces, ['b']);
});

test('SCRUM-1762bl ④ · al salir del campo pulsando algo, antes acaban la pulsación, su pregunta y su envío', async () => {
  const c = pieza();
  c.foco = c.campo('INPUT', 'text');
  c.pide('a');
  c.foco = null;
  await c.pasa('pointerdown', 'focusout');
  assert.deepEqual(c.veces, [], '🔴 se repinta con el dedo puesto: el botón desaparece antes de pulsarse');
  c.pregunta = true;
  await c.pasa('pointerup', 'click');
  assert.deepEqual(c.veces, [], '🔴 el repintado se lleva la pregunta que se acaba de abrir');
  const fin = c.ctx.ponerEnMarcha('x');
  c.pregunta = false;
  await c.pasa('click');
  assert.deepEqual(c.veces, [], '🔴 se repinta con el envío en marcha');
  fin(false);
  await esperar(10);
  assert.deepEqual(c.veces, ['a'], '🔴 el repintado que esperaba se pierde');
});

test('SCRUM-1762bl ⑤ · ficha: con la tarea guardándose se escribe en la dirección, y ni se pierde el campo ni se guarda a medias', async () => {
  const p = preparar();
  await p.ficha();
  const antes = p.hoja();
  (await p.entrar('job-que-hay-que-hacer')).value = 'Nueva';
  const dir = await p.entrar('job-direccion');
  dir.value = 'Calle 1 May';
  await p.sale();
  await p.llega();
  assert.ok(p.hoja() === antes && p.campo('job-direccion') === dir, '🔴 se repinta y se pierde el campo');
  assert.deepEqual([p.mandado, p.leidas], [[{ queHayQueHacer: 'Nueva' }], 0], '🔴 se guarda la dirección a medias, o se relee');
  dir.value = 'Calle 1 Mayor 7';
  await p.salir();
  await p.llega();
  assert.deepEqual(p.mandado, [{ queHayQueHacer: 'Nueva' }, { direccion: 'Calle 1 Mayor 7' }], '🔴 cambia lo que se manda');
  assert.equal(p.leidas, 1, '🔴 al salir no se pone al día, o lo hace dos veces');
  assert.deepEqual([p.hoja() !== antes, p.campo('job-que-hay-que-hacer').value, p.campo('job-direccion').value], [true, 'Nueva', 'Calle 1 Mayor 7']);
});

test('SCRUM-1762bl ⑥ · el repintado que espera no adelanta al guardado del propio campo', async () => {
  const p = preparar();
  await p.ficha();
  const antes = p.hoja();
  (await p.entrar('job-que-hay-que-hacer')).value = 'Nueva';
  const dir = await p.entrar('job-direccion');
  await p.sale();
  await p.llega();
  dir.value = 'Calle 2';
  await p.salir();
  await p.sale();
  await esperar(30);
  assert.deepEqual([p.hoja() === antes, p.leidas], [true, 0], '🔴 se repinta antes de que se guarde: se vería la dirección vieja');
  assert.equal(dir.value, 'Calle 2');
  await p.llega();
  assert.deepEqual([p.leidas, p.campo('job-direccion').value], [1, 'Calle 2']);
});

test('SCRUM-1762bl ⑦ · si el guardado del campo falla, la ficha se repinta y el fallo se sigue leyendo', async () => {
  const p = preparar();
  await p.ficha();
  (await p.entrar('job-que-hay-que-hacer')).value = 'Nueva';
  (await p.entrar('job-direccion')).value = 'Calle 2';
  await p.sale();
  await p.llega();
  p.contesta = mal;
  await p.salir();
  await p.llega();
  assert.equal(p.leidas, 1, '🔴 la ficha se queda sin la tarea nueva puesta al día');
  assert.ok(todos(p.hoja()).some((n) => /(^| )alert error( |$)/.test(String(n.className)) && /^No se pudo guardar la dirección de la obra/.test(texto(n))), '🔴 el repintado se lleva el fallo');
});

test('SCRUM-1762bl ⑧ · un campo guardado que sigue a la vista se compara con lo guardado: volver a lo de antes también se guarda', async () => {
  for (const [id, dato, viejo, otro] of [['job-direccion', 'direccion', 'Calle 1', 'job-nombre'], ['job-nombre', 'titulo', 'Baño', 'job-direccion'], ['job-que-hay-que-hacer', 'queHayQueHacer', 'Vieja', 'job-nombre']]) {
    const p = preparar();
    await p.ficha();
    (await p.entrar(id)).value = 'Otra cosa';
    await p.entrar(otro);
    await p.sale();
    await p.llega();
    (await p.entrar(id)).value = viejo;
    await p.salir();
    await p.llega();
    assert.deepEqual(p.mandado, [{ [dato]: 'Otra cosa' }, { [dato]: viejo }], `🔴 ${dato}: lo último que se escribe no se guarda`);
    assert.equal(p.campo(id).value, viejo);
  }
});

test('SCRUM-1762bl ⑨ · unas notas que no se han podido guardar no se las lleva el repintado', async () => {
  const p = preparar();
  await p.ficha();
  (await p.entrar('job-que-hay-que-hacer')).value = 'Nueva';
  const notas = await p.entrar('job-notas-internas');
  await p.sale();
  await p.llega();
  notas.value = 'Llave en el bar';
  p.contesta = mal;
  await p.salir();
  await p.llega();
  assert.deepEqual([p.leidas, p.campo('job-notas-internas').value], [0, 'Llave en el bar'], '🔴 se pierde lo escrito');
  p.contesta = undefined;
  await p.entrar('job-notas-internas');
  await p.salir();
  await p.llega();
  assert.deepEqual([p.leidas, p.campo('job-notas-internas').value], [1, 'Llave en el bar'], '🔴 ya guardadas, la ficha no se pone al día');
});

test('SCRUM-1762bl ⑩ · tras cobrar, facturar, marcar pagada o confirmar Bizum se repinta al momento, aunque se esté escribiendo', async () => {
  const CASOS = {
    'cobrar, en la ficha': ['ficha', POR_COBRAR, (p) => p.clic(/Cobrar/), 'POST /admin/jobs/9/collect-rest', 'job-direccion'],
    'marcar pagada': ['ficha', { invoices: [FACTURA] }, (p) => p.clic(/^Marcar como PAGADA$/), 'PUT /admin/invoices/84/status', 'job-direccion'],
    'confirmar Bizum': ['ficha', { invoices: [FACTURA] }, async (p) => { await p.clic(/Bizum recibido$/); await esperar(700); await p.clic(/^¿Has recibido/); }, 'POST /admin/charges/5/confirm-bizum', 'job-direccion'],
    'facturar lo entregado': ['ficha', { albaranes: [ALBARAN] }, async (p) => { await p.clic(/^Facturar/); await p.clic(/^Emitir/); }, 'POST /admin/albaranes/5/facturar-parcial', 'job-direccion'],
    'cobrar, en la lista': ['lista', { ...POR_COBRAR, asignados: [EQUIPO[0]] }, (p) => p.clic(/Cobrar el resto/), 'POST /admin/jobs/9/collect-rest', 'jobs-filtro-tecnico-buscar'],
  };
  for (const [cual, [pantalla, job, pulsar, manda, campo]] of Object.entries(CASOS)) {
    const p = preparar({ job });
    await p[pantalla]();
    const antes = p.hoja();
    await pulsar(p);
    await p.sale();
    assert.deepEqual(p.mandado, [manda], `🔴 CIEGO: ${cual} no manda`);
    await p.entrar(campo);
    await p.llega();
    assert.deepEqual([p.hoja() !== antes, p.leidas], [true, 1], `🔴 ${cual}: el botón ya usado se queda a la vista`);
  }
});

test('SCRUM-1762bl ⑪ · lista: escribiendo en el filtro «Técnico», el cambio de estado espera a que se salga de él', async () => {
  for (const escribiendo of [true, false]) {
    const p = preparar({ job: { asignados: [EQUIPO[0]] } });
    await p.lista();
    const antes = p.hoja();
    await p.clic(/Marcar terminado$/);
    await p.sale();
    if (escribiendo) (await p.entrar('jobs-filtro-tecnico-buscar')).value = 'is';
    await p.llega();
    assert.deepEqual([p.hoja() === antes, p.leidas], [escribiendo, escribiendo ? 0 : 1], escribiendo ? '🔴 se corta lo que se escribe en el filtro' : '🔴 sin escribir ya no se repinta al momento');
    await p.salir();
    assert.deepEqual([p.hoja() === antes, p.leidas, p.avisos], [false, 1, [['✅ Trabajo terminado', undefined]]]);
  }
});

test('SCRUM-1762bl ⑫ · lista: si la respuesta no llega, se dice que no se sabe y se vuelve a leer; si se ha ido, solo se dice', async () => {
  for (const irse of [true, false]) {
    const p = preparar();
    await p.lista();
    p.incierta = true;
    await p.clic(/Marcar terminado$/);
    await p.sale();
    if (irse) await p.irse();
    await p.llega();
    assert.deepEqual([p.avisos, p.leidas, p.idas], [[NO_SE_SABE], irse ? 0 : 1, []], irse ? '🔴 se ha ido y se le relee la lista, o no se entera' : '🔴 la lista enseña el estado de antes');
    assert.equal(todos(p.banco.montada).some((n) => /jobs-pantalla/.test(String(n.className))), !irse);
  }
});

test('SCRUM-1762bl ⑬ · tipo de trabajo: se va y vuelve antes de la respuesta, y la ficha acaba con el nuevo', async () => {
  const elegido = (p) => todos(p.hoja()).filter((n) => n.tagName === 'BUTTON' && n.getAttribute('aria-pressed') === 'true').map((n) => String(n.innerHTML).replace(/<[^>]+>/g, '')).filter((t) => /obra|avisos/.test(t));
  for (const como of ['vuelve', 'no se va', 'se va']) {
    const p = preparar();
    await p.ficha();
    assert.match(elegido(p).join(), /avisos/, '🔴 CIEGO: no veo el tipo');
    await p.clic(/Una obra o reforma de varios días/);
    await p.sale();
    if (como !== 'no se va') await p.irse();
    if (como === 'vuelve') { p.ctx.location.hash = '#jobs-detail/9'; await p.ctx.renderJobDetailView(p.banco.montada, 9); await esperar(20); assert.match(elegido(p).join(), /avisos/); }
    p.leidas = 0;
    await p.llega();
    assert.equal(p.leidas, como === 'vuelve' ? 1 : 0, `🔴 ${como}: ${como === 'vuelve' ? 'la ficha se queda con el tipo de antes' : 'se relee, y antes no'}`);
    if (como !== 'se va') assert.match(elegido(p).join(), /obra/);
    assert.deepEqual([p.mandado, p.avisos], [[{ tipoOperacion: 'TRABAJO_UNICO' }], [['✓ Tipo de trabajo actualizado.', undefined]]]);
  }
});

test('SCRUM-1762bl ⑭ · presupuesto rápido: cerrar la ventana con la pregunta puesta dice que no se ha enviado, una vez y solo si es verdad', async () => {
  const ENVIAR = 'POST /admin/quotes/2/send-whatsapp';
  // `contesta`: qué se hace con la pregunta. `antes`: un intento anterior que salió y no se sabe cómo acabó.
  for (const [contesta, antes] of [['cierra', false], ['cierra', true], ['cancela', false], ['envía', false]]) {
    const p = preparar();
    p.ctx.location.hash = '#home';
    p.parar = /^nada$/;
    let responder;
    p.ctx.confirmarEnvio = () => new Promise((ok) => { responder = ok; });
    p.ctx.openQuickQuoteModal();
    vm.runInContext("Object.assign(qqState, { customerId: 3, customerName: 'Ana', customerPhone: '34000000001', products: [{ concept: 'Tubo', qty: 1, price: 100 }] })", p.ctx);
    p.nodos();
    p.ctx.submitQuickQuote();
    await hastaQue(() => responder);
    if (antes) {
      p.contesta = (que) => (que === ENVIAR ? mal() : null);
      const primera = responder;
      responder = null;
      primera(true);
      await esperar(40);
      p.ctx.submitQuickQuote();
      await hastaQue(() => responder);
    }
    if (contesta === 'cierra') { p.ctx.closeQuickQuote(); p.ctx.closeQuickQuote(); } else responder(contesta === 'envía');
    await esperar(450); // la ficha se abre a los 400 ms
    assert.deepEqual(p.mandado, ['POST /quote/create', ...(contesta === 'envía' || antes ? [ENVIAR] : [])], '🔴 cambia lo que se manda');
    assert.deepEqual(p.avisos.filter(([t]) => t === SIN_ENVIAR[0]), contesta === 'cierra' && !antes ? [SIN_ENVIAR] : [], `🔴 ${contesta}${antes ? ', con un intento anterior' : ''}: ${contesta === 'cierra' && !antes ? 'se queda sin enviar y no lo dice, o lo dice dos veces' : 'dice que no se ha enviado, y no se sabe o no hace falta'}`);
  }
});
