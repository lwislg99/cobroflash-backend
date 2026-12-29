// SCRUM-1762bp · LO ESCRITO NO SE PIERDE CUANDO UN GUARDADO FALLA MIENTRAS SE SIGUE ESCRIBIENDO, y su aviso tampoco. Además: el segundo clic de
// un doble clic que cierra una ventana de Trabajos no pulsa la fila de debajo.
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
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: '|| camposGuardando > 0 || seEstaEscribiendo(container);', a: '|| camposGuardando > 0;', cae: 'SCRUM-1762bp ① · falla el guardado mientras se vuelve a escribir en el campo: no se toca, se avisa, y al salir se guarda entero' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: '|| camposGuardando > 0 || seEstaEscribiendo(container);', a: '|| seEstaEscribiendo(container);', cae: 'SCRUM-1762bp ③ · falla el primer guardado con el segundo ya en marcha: manda lo último escrito' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: "const sigue = campo.hasAttribute('data-sin-guardar') || ", a: 'const sigue = ', cae: 'SCRUM-1762bp ④ · si el reintento también falla, lo escrito sigue en el campo' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: "  if (sigue) campo.setAttribute('data-sin-guardar', '');\n", a: '', cae: 'SCRUM-1762bp ② · falla la tarea mientras se escribe la dirección: se quedan el texto y el aviso, también al guardar la dirección' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (!seQuedaLoEscrito(container, campoTarea)) {', a: '{', cae: 'SCRUM-1762bp ② · falla la tarea mientras se escribe la dirección: se quedan el texto y el aviso, también al guardar la dirección' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (!seQuedaLoEscrito(container, nombreInput)) ', a: '', cae: 'SCRUM-1762bp ① · falla el guardado mientras se vuelve a escribir en el campo: no se toca, se avisa, y al salir se guarda entero' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (!seQuedaLoEscrito(container, dirInput)) ', a: '', cae: 'SCRUM-1762bp ① · falla el guardado mientras se vuelve a escribir en el campo: no se toca, se avisa, y al salir se guarda entero' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (!seQuedaLoEscrito(container, dirInput)) ', a: 'if (!seQuedaLoEscrito(container, dirInput) && false) ', cae: 'SCRUM-1762bp ⑤ · sin seguir escribiendo, igual que antes: vuelve el valor guardado y se avisa' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "        campoTarea.removeAttribute('data-sin-guardar');\n", a: '', cae: 'SCRUM-1762bp ② · falla la tarea mientras se escribe la dirección: se quedan el texto y el aviso, también al guardar la dirección' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "      nombreInput.removeAttribute('data-sin-guardar');\n", a: '', cae: 'SCRUM-1762bp ① · falla el guardado mientras se vuelve a escribir en el campo: no se toca, se avisa, y al salir se guarda entero' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "      dirInput.removeAttribute('data-sin-guardar');\n", a: '', cae: 'SCRUM-1762bp ① · falla el guardado mientras se vuelve a escribir en el campo: no se toca, se avisa, y al salir se guarda entero' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "if (campoTarea.value.trim() === tarea) campoTarea.removeAttribute('data-sin-guardar');", a: '', cae: 'SCRUM-1762bp ⑥ · si se deja como estaba no queda nada pendiente: la ficha se pone al día' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "{ nombreInput.removeAttribute('data-sin-guardar'); return; }", a: 'return;', cae: 'SCRUM-1762bp ⑥ · si se deja como estaba no queda nada pendiente: la ficha se pone al día' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "{ dirInput.removeAttribute('data-sin-guardar'); return; }", a: 'return;', cae: 'SCRUM-1762bp ⑥ · si se deja como estaba no queda nada pendiente: la ficha se pone al día' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "if ((job.notes || '') === ta.value) delete ta.dataset.sinGuardar;", a: '', cae: 'SCRUM-1762bp ⑥ · si se deja como estaba no queda nada pendiente: la ficha se pone al día' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'job.notes = mandadas;', a: 'job.notes = ta.value;', cae: 'SCRUM-1762bp ⑨ · notas: lo que se escribe mientras se guardan también se guarda' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "typeof tragarClicRepetido === 'function') tragarClicRepetido(e)();", a: 'false) ;', cae: 'SCRUM-1762bp ⑦ · el doble clic que cierra la ventana no pulsa la fila de debajo; el clic siguiente y el de otro sitio sí' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'if (cerrada && e.detail > 0 && ', a: 'if (e.detail > 0 && ', cae: 'SCRUM-1762bp ⑧ · un clic que no cierra la ventana, o que llega del teclado, no se traga nada' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'if (cerrada && e.detail > 0 && ', a: 'if (cerrada && ', cae: 'SCRUM-1762bp ⑧ · un clic que no cierra la ventana, o que llega del teclado, no se traga nada' },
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
  vm.runInContext(`(() => { ${PIEZA}\n Object.assign(globalThis, { repintarAlSoltar, guardandoElCampo, seQuedaLoEscrito, ponerEnMarcha, seguirEnMarcha }); })()`, ctx);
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

const CAMPOS = [
  ['job-direccion', 'direccion', 'Calle 1', 'job-nombre', /^No se pudo guardar la dirección de la obra/],
  ['job-nombre', 'titulo', 'Baño', 'job-direccion', /^No se pudo guardar el nombre del trabajo\.$/],
  ['job-que-hay-que-hacer', 'queHayQueHacer', 'Vieja', 'job-direccion', /^No se pudo guardar «Qué hay que hacer»/],
];
const aviso = (p) => todos(p.hoja()).filter((n) => /(^| )alert error( |$)/.test(String(n.className))).map(texto).filter(Boolean).join();
/** Se escribe en `id`, se pasa a `otro` y sale su guardado, aún sin contestar. */
async function guardando(id, otro, valor = 'Primero') {
  const p = preparar();
  await p.ficha();
  (await p.entrar(id)).value = valor;
  await p.entrar(otro);
  await p.sale();
  return p;
}

test('SCRUM-1762bp ① · falla el guardado mientras se vuelve a escribir en el campo: no se toca, se avisa, y al salir se guarda entero', async () => {
  for (const [id, dato, , otro, frase] of CAMPOS) {
    const p = await guardando(id, otro);
    const n = await p.entrar(id);
    n.value = 'Primero y seg';
    p.contesta = mal;
    await p.llega();
    assert.equal(n.value, 'Primero y seg', `🔴 ${dato}: el campo vuelve al valor viejo a mitad de tecleo`);
    assert.match(aviso(p), frase, `🔴 ${dato}: no se dice que ha fallado`);
    n.value = 'Primero y segundo';
    p.contesta = undefined;
    await p.salir();
    await p.llega();
    assert.deepEqual(p.mandado, [{ [dato]: 'Primero' }, { [dato]: 'Primero y segundo' }], '🔴 se guarda un trozo');
    assert.deepEqual([p.leidas, p.campo(id).value, aviso(p)], [1, 'Primero y segundo', ''], `🔴 ${dato}: ya guardado, la ficha no se pone al día`);
  }
});

test('SCRUM-1762bp ② · falla la tarea mientras se escribe la dirección: se quedan el texto y el aviso, también al guardar la dirección', async () => {
  const [, , , , frase] = CAMPOS[2];
  const p = await guardando('job-que-hay-que-hacer', 'job-direccion', 'Cambiar caldera');
  p.campo('job-direccion').value = 'Calle 2';
  p.contesta = mal;
  await p.llega();
  const quedan = (cuando) => { assert.equal(p.campo('job-que-hay-que-hacer').value, 'Cambiar caldera', `🔴 ${cuando}: se pierde lo escrito`); assert.match(aviso(p), frase, `🔴 ${cuando}: el aviso desaparece`); };
  quedan('al fallar');
  p.contesta = undefined;
  await p.salir();
  await p.llega();
  quedan('al guardar la dirección');
  assert.deepEqual([p.job.direccion, p.campo('job-direccion').value], ['Calle 2', 'Calle 2']);
  await p.entrar('job-que-hay-que-hacer');
  await p.salir();
  await p.llega();
  assert.deepEqual(p.mandado, [{ queHayQueHacer: 'Cambiar caldera' }, { direccion: 'Calle 2' }, { queHayQueHacer: 'Cambiar caldera' }], '🔴 al volver a salir no se reintenta');
  assert.deepEqual([p.leidas, p.campo('job-que-hay-que-hacer').value, aviso(p)], [1, 'Cambiar caldera', '']);
});

test('SCRUM-1762bp ③ · falla el primer guardado con el segundo ya en marcha: manda lo último escrito', async () => {
  for (const [id, dato, , otro] of CAMPOS) {
    const p = await guardando(id, otro);
    const n = await p.entrar(id);
    n.value = 'Segundo';
    await p.salir();
    let van = 0;
    p.contesta = () => (van++ ? null : mal());
    await p.llega(1);
    assert.equal(n.value, 'Segundo', `🔴 ${dato}: se enseña el valor viejo con el nuevo guardándose`);
    await p.llega();
    assert.deepEqual([p.mandado.length, p.job[dato], p.campo(id).value, p.leidas], [2, 'Segundo', 'Segundo', 1]);
  }
});

test('SCRUM-1762bp ④ · si el reintento también falla, lo escrito sigue en el campo', async () => {
  const p = await guardando('job-que-hay-que-hacer', 'job-direccion', 'Cambiar caldera');
  p.contesta = mal;
  await p.llega();
  await p.entrar('job-que-hay-que-hacer');
  await p.salir();
  await p.llega();
  assert.deepEqual([p.mandado.length, p.campo('job-que-hay-que-hacer').value], [2, 'Cambiar caldera']);
  assert.match(aviso(p), CAMPOS[2][4]);
});

test('SCRUM-1762bp ⑤ · sin seguir escribiendo, igual que antes: vuelve el valor guardado y se avisa', async () => {
  for (const [id, dato, viejo, , frase] of CAMPOS) {
    const p = preparar({ contesta: mal });
    await p.ficha();
    (await p.entrar(id)).value = 'Otro';
    await p.salir();
    await p.llega();
    assert.equal(p.campo(id).value, viejo, `🔴 ${dato}: parece guardado y no lo está`);
    assert.match(aviso(p), frase);
  }
});

test('SCRUM-1762bp ⑥ · si se deja como estaba no queda nada pendiente: la ficha se pone al día', async () => {
  for (const [id, viejo, otro] of [...CAMPOS.map((c) => [c[0], c[2], c[3]]), ['job-notas-internas', '', 'job-direccion']]) {
    const p = await guardando(id, otro);
    p.contesta = mal;
    await p.llega();
    p.contesta = undefined;
    p.campo(otro).value = 'Cambio de otro campo';
    await p.salir();
    await p.llega();
    assert.deepEqual([p.leidas, p.campo(id).value], [0, 'Primero'], `🔴 ${id}: el repintado se lleva lo que no se ha guardado`);
    (await p.entrar(id)).value = viejo;
    await p.salir();
    assert.deepEqual([p.leidas, p.mandado.length], [1, 2], `🔴 ${id}: la ficha se queda sin poner al día`);
  }
});

/** La ventana de «Agendar» con una fila debajo, y un ratón: cada clic lo oyen antes los del documento, y después lo tocado y lo que lo contiene. */
function conVentana({ status = 'pendiente_agendar' } = {}) {
  const { ctx } = cargarDashboard(RAIZ);
  const doc = ctx.document;
  const oyen = [];
  doc.addEventListener = (tipo, f) => { oyen.push({ tipo, f }); };
  doc.removeEventListener = (tipo, f) => { const i = oyen.findIndex((o) => o.tipo === tipo && o.f === f); if (i >= 0) oyen.splice(i, 1); };
  const relojes = [];
  Object.assign(ctx, { appUserRole: 'tecnico', showToast() {}, setTimeout: (f, ms) => { const r = { f, ms }; relojes.push(r); return r; }, clearTimeout: (r) => { const i = relojes.indexOf(r); if (i >= 0) relojes.splice(i, 1); } });
  const v = { abiertos: 0, guardados: 0 };
  v.fila = doc.createElement('tr');
  v.fila.addEventListener('click', () => { v.abiertos += 1; });
  doc.body.appendChild(v.fila);
  ctx.abrirAgendarTrabajo({ id: 9, status }, () => { v.guardados += 1; });
  v.capa = () => doc.body.children.find((n) => n.className === 'modal-overlay') || null;
  v.boton = (re) => todos(v.capa()).find((n) => n.tagName === 'BUTTON' && re.test(texto(n)));
  v.fecha = () => todos(v.capa()).find((n) => n.id === 'jobs-agendar-fecha');
  v.clic = (n, { x = 600, y = 400, detail = 1 } = {}) => {
    let parado = false;
    const e = { type: 'click', target: n, currentTarget: null, clientX: x, clientY: y, detail, preventDefault() {}, stopPropagation() { parado = true; }, stopImmediatePropagation() { parado = true; } };
    const camino = [];
    for (let k = n; k && k !== doc.body; k = k._padre) camino.push(k);
    for (const o of oyen.filter((k) => k.tipo === 'click')) if (!parado) o.f(e);
    for (const k of camino) { if (parado) break; e.currentTarget = k; for (const f of [...((k._oyentes || {}).click || [])]) f(e); }
  };
  v.pasa = () => relojes.splice(0).forEach((r) => r.f());
  return v;
}
const CIERRAN = { Agendar: (v) => v.boton(/^Agendar$/), Cancelar: (v) => v.boton(/^Cancelar$/), 'fuera de la ventana': (v) => v.capa() };

test('SCRUM-1762bp ⑦ · el doble clic que cierra la ventana no pulsa la fila de debajo; el clic siguiente y el de otro sitio sí', () => {
  for (const [cual, donde] of Object.entries(CIERRAN)) {
    const v = conVentana();
    v.clic(donde(v));
    assert.equal(v.capa(), null, `🔴 CIEGO: ${cual} no cierra`);
    v.clic(v.fila, { detail: 2 });
    assert.deepEqual([v.abiertos, v.guardados], [0, cual === 'Agendar' ? 1 : 0], `🔴 ${cual}: el segundo clic abre el trabajo de debajo`);
    v.clic(v.fila, { x: 200 });
    assert.equal(v.abiertos, 1, `🔴 ${cual}: un clic en otro sitio se pierde`);
    v.pasa();
    v.clic(v.fila);
    assert.equal(v.abiertos, 2, `🔴 ${cual}: pasado el momento, el sitio sigue sin responder`);
  }
});

test('SCRUM-1762bp ⑧ · un clic que no cierra la ventana, o que llega del teclado, no se traga nada', () => {
  const v = conVentana();
  const propuesta = v.fecha().value;
  v.fecha().value = '';
  v.clic(v.boton(/^Agendar$/));
  assert.ok(v.capa() && v.guardados === 0, '🔴 CIEGO: sin fecha se ha cerrado');
  v.fecha().value = propuesta;
  v.clic(v.boton(/^Agendar$/));
  assert.equal(v.guardados, 1, '🔴 el clic que ya sí vale se pierde');

  // El Intro llega con (0, 0) y sin sitio: la misma fila, pulsada después con él, responde.
  const t = conVentana();
  const capa = t.capa();
  t.clic(t.boton(/^Cancelar$/), { x: 0, y: 0, detail: 0 });
  let oidos = 0;
  capa.addEventListener('click', () => { oidos += 1; });
  t.clic(capa, { x: 0, y: 0, detail: 0 });
  assert.equal(oidos, 1, '🔴 con el teclado también se traga');
});

test('SCRUM-1762bp ⑨ · notas: lo que se escribe mientras se guardan también se guarda', async () => {
  const p = await guardando('job-notas-internas', 'job-direccion', 'Llave');
  (await p.entrar('job-notas-internas')).value = 'Llave en el bar';
  await p.llega();
  await p.salir();
  await p.llega();
  assert.deepEqual([p.mandado, p.campo('job-notas-internas').value], [[{ notes: 'Llave' }, { notes: 'Llave en el bar' }], 'Llave en el bar'], '🔴 lo último no se guarda');
});
