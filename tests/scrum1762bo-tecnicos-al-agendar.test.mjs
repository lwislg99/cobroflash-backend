// SCRUM-1762bo · EN «AGENDAR» Y «REAGENDAR», EL JEFE ELIGE TAMBIÉN A LOS TÉCNICOS.
//
// Ejecuta el panel de verdad en el banco de vistas (la lista, la ficha y la ventana), con la red doblada. El banco no pinta píxeles: lo
// medido en un navegador (alto de la lista, que nada se mueva, el foco) está en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { esperar } from './_hasta-que.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobAgendar.js', de: ', ...(tecnicos ? tecnicos.cuerpo() : {}) }', a: ' }', cae: 'SCRUM-1762bo ① · un solo envío con la fecha y los técnicos, y los que ya iban salen marcados y delante' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'miembros: yaVan.concat(resto)', a: 'miembros: resto.concat(yaVan)', cae: 'SCRUM-1762bo ① · un solo envío con la fecha y los técnicos, y los que ya iban salen marcados y delante' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: ' && marcados() !== alAbrir ?', a: ' ?', cae: 'SCRUM-1762bo ② · si no se cambia a nadie, la petición es la de siempre' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "window.appUserRole === 'admin' ? tecnicosAlAgendar(j) : null", a: 'tecnicosAlAgendar(j)', cae: 'SCRUM-1762bo ③ · el operario ve la ventana de siempre y no pide el equipo' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "nota.textContent = 'No se pudo cargar el equipo';", a: '', cae: 'SCRUM-1762bo ④ · la ventana no espera al equipo; si no llega se dice y se agenda igual' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "    elemento.classList.add('jobs-agendar-tecnicos--espera');\n", a: '', cae: 'SCRUM-1762bo ④ · la ventana no espera al equipo; si no llega se dice y se agenda igual' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: '    if (!selector) return null;\n', a: '', cae: 'SCRUM-1762bo ⑤ · con el dueño solo no hay bloque, y a quien está de baja no se le ofrece' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'if (!yaVan.length && !resto.length) return;', a: '', cae: 'SCRUM-1762bo ⑤ · con el dueño solo no hay bloque, y a quien está de baja no se le ofrece' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "m.status !== 'suspended' && ", a: '', cae: 'SCRUM-1762bo ⑤ · con el dueño solo no hay bloque, y a quien está de baja no se le ofrece' },
  { fichero: 'public/dashboard/js/jobsView.js', de: '    recordarEquipoParaAgendar(r);', a: '   ', cae: 'SCRUM-1762bo ⑥ · desde la lista y desde la ficha: el equipo ya leído no se vuelve a pedir, y al guardar se ve el técnico' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (!isTecnico) recordarEquipoParaAgendar(miembros);', a: '', cae: 'SCRUM-1762bo ⑥ · desde la lista y desde la ficha: el equipo ya leído no se vuelve a pedir, y al guardar se ve el técnico' },
];

const DUENO = { id: null, name: 'Dueño', status: 'active', isOwner: true };
const tec = (id, status = 'active') => ({ id, name: `Técnico ${id}`, role: 'tecnico', status });
const EQUIPO = [DUENO, tec(4), tec(5), tec(6)];
const FECHA = '2026-12-03T10:00:00.000Z';
const TRABAJO = { id: 9, status: 'agendado', scheduledAt: FECHA, createdAt: FECHA, titulo: 'Baño', customer: { id: 3, name: 'Ana' }, asignados: [], operario: null, gastos: [], notes: '', albaranes: [], partes: [],
  quote: null, direccion: null, totalAceptado: 0, totalCobrado: 0, invoices: [], total: { amount: 0, currency: 'EUR' }, remaining: { amount: 0, currency: 'EUR' } };
const texto = (n) => String((n && n.textContent) || '').trim();
/** Lo que se lee en `n` y dentro: el `textContent` del banco es solo el del propio nodo. */
const seLee = (n) => todos(n).map(texto).filter(Boolean).join(' · ');
/** El cuerpo nace en el banco (otro contexto): se compara por su contenido. */
const plano = (x) => JSON.parse(JSON.stringify(x));

/** `equipo`: lo que contesta `/admin/team`, o una promesa. */
function preparar({ rol = 'admin', equipo = EQUIPO, trabajo = {}, falla = false } = {}) {
  const banco = cargarDashboard(RAIZ);
  const { ctx } = banco;
  const p = { ctx, banco, pedido: [], escrito: [], avisos: [], trabajo: { ...TRABAJO, ...trabajo } };
  let menu = [];
  const montarMenu = ctx.overflowMenu;
  Object.assign(ctx, {
    appUserRole: rol, appState: {}, showToast: (t, tipo) => p.avisos.push([t, tipo]),
    overflowMenu: (els, o) => { menu = els; return montarMenu(els, o); },
    apiRequest: async (url, o) => {
      if (o && o.method === 'PATCH') {
        const cuerpo = JSON.parse(o.body);
        p.escrito.push([url, cuerpo]);
        if (falla) throw Object.assign(new Error('x'), { status: 500, data: {} });
        // Lo que hace el servidor: guarda, y la relectura lo trae.
        if (cuerpo.assignedUserIds) p.trabajo.asignados = cuerpo.assignedUserIds.map((id) => ({ id, name: `Técnico ${id}` }));
        return p.trabajo;
      }
      p.pedido.push(url);
      if (url === '/admin/team') return equipo;
      if (url === '/admin/jobs') return [structuredClone(p.trabajo)];
      return /^\/admin\/jobs\/9$/.test(url) ? structuredClone(p.trabajo) : [];
    },
  });
  const nodos = () => todos(ctx.document.body);
  p.ventana = () => nodos().filter((n) => /jobs-modal(\s|$)/.test(String(n.className))).pop();
  p.casillas = () => todos(p.ventana()).filter((n) => n.type === 'checkbox');
  p.quienes = () => p.casillas().map((c) => (c.checked ? '✓' : '') + c.teamMemberId);
  p.boton = (re) => todos(p.ventana()).find((n) => n.tagName === 'BUTTON' && re.test(texto(n)));
  p.abrir = () => ctx.abrirAgendarTrabajo(p.trabajo, (cuerpo, ok) => p.escrito.push([ok, plano(cuerpo)]));
  p.equipos = () => p.pedido.filter((u) => u === '/admin/team').length;
  p.pintar = async (vista, id) => {
    vm.runInContext("jobsEstadoFilter = 'all'", ctx);
    const r = await pintarVista(banco, vista, id);
    assert.equal(r.error, null, `🔴 CIEGO: ${vista} no monta (${r.error && r.error.message})`);
    await esperar(20);
  };
  p.reagendarDelMenu = () => { const b = menu.find((n) => texto(n) === 'Reagendar'); assert.ok(b, '🔴 CIEGO: el «⋯» no trae «Reagendar»'); b.click(); };
  return p;
}
const SOLO_FECHA = { status: 'agendado', scheduledAt: FECHA };

test('SCRUM-1762bo ① · un solo envío con la fecha y los técnicos, y los que ya iban salen marcados y delante', async () => {
  const p = preparar({ trabajo: { asignados: [{ id: 6, name: 'Técnico 6' }] } });
  p.abrir();
  await esperar(5);
  assert.match(seLee(p.ventana()), /Fecha y hora.*Técnicos/s);
  assert.deepEqual(p.quienes(), ['✓6', '4', '5']);
  p.casillas()[2].checked = true;
  p.boton(/^Reagendar$/).click();
  assert.deepEqual(p.escrito, [['📅 Trabajo agendado', { ...SOLO_FECHA, assignedUserIds: [6, 5] }]]);

  // Quitar a todos también es un cambio.
  const q = preparar({ trabajo: { asignados: [{ id: 6, name: 'Técnico 6' }] } });
  q.abrir();
  await esperar(5);
  q.casillas()[0].checked = false;
  q.boton(/^Reagendar$/).click();
  assert.deepEqual(q.escrito[0][1], { ...SOLO_FECHA, assignedUserIds: [] });
});

test('SCRUM-1762bo ② · si no se cambia a nadie, la petición es la de siempre', async () => {
  for (const asignados of [[], [{ id: 5, name: 'Técnico 5' }]]) {
    const p = preparar({ trabajo: { asignados } });
    p.abrir();
    await esperar(5);
    assert.equal(p.casillas().length, 3, '🔴 CIEGO: no hay a quién marcar');
    // Marcar y desmarcar deja las cosas como estaban.
    const c = p.casillas()[1];
    c.checked = true; c.checked = false;
    p.boton(/^Reagendar$/).click();
    assert.deepEqual(p.escrito, [['📅 Trabajo agendado', SOLO_FECHA]]);
  }
});

test('SCRUM-1762bo ③ · el operario ve la ventana de siempre y no pide el equipo', async () => {
  const p = preparar({ rol: 'tecnico', trabajo: { asignados: [{ id: 4, name: 'Técnico 4' }] } });
  p.abrir();
  await esperar(5);
  assert.deepEqual([p.pedido, p.casillas().length], [[], 0]);
  assert.match(seLee(p.ventana()), /Fecha y hora/);
  assert.doesNotMatch(seLee(p.ventana()), /Técnicos|equipo|Cargando/);
  p.boton(/^Reagendar$/).click();
  assert.deepEqual(p.escrito, [['📅 Trabajo agendado', SOLO_FECHA]]);
});

test('SCRUM-1762bo ④ · la ventana no espera al equipo; si no llega se dice y se agenda igual', async () => {
  // Aún no ha llegado: la fecha y el botón están, y el sitio del equipo también.
  let llega;
  const p = preparar({ equipo: new Promise((ok) => { llega = ok; }) });
  p.abrir();
  const bloque = () => todos(p.ventana()).find((n) => n.classList.contains('jobs-agendar-tecnicos--espera'));
  assert.ok(bloque(), 'no se reserva el sitio: al llegar el equipo se moverían la fecha y los botones');
  assert.match(seLee(bloque()), /^Cargando…$/);
  p.boton(/^Reagendar$/).click();
  assert.deepEqual(p.escrito[0][1], SOLO_FECHA);
  llega(EQUIPO);
  await esperar(5);

  // No llega, o llega vacío (el dueño está siempre: vacío es que no se ha leído).
  for (const equipo of [Promise.reject(new Error('sin red')), [], {}]) {
    const q = preparar({ equipo });
    q.abrir();
    await esperar(5);
    assert.match(seLee(q.ventana()), /No se pudo cargar el equipo/);
    assert.doesNotMatch(seLee(q.ventana()), /Cargando|nadie/);
    q.boton(/^Reagendar$/).click();
    assert.deepEqual(q.escrito[0][1], SOLO_FECHA);
  }
});

test('SCRUM-1762bo ⑤ · con el dueño solo no hay bloque, y a quien está de baja no se le ofrece', async () => {
  const p = preparar({ equipo: [DUENO] });
  p.abrir();
  await esperar(5);
  assert.doesNotMatch(seLee(p.ventana()), /Técnicos|equipo|Cargando/);
  // Ya se sabe: la siguiente vez no se reserva ni el sitio, y no se pregunta otra vez.
  p.abrir();
  assert.equal(todos(p.ventana()).some((n) => n.classList.contains('jobs-agendar-tecnicos')), false);
  assert.equal(p.equipos(), 1);
  p.boton(/^Reagendar$/).click();
  assert.deepEqual(p.escrito[0][1], SOLO_FECHA);

  // De baja: no se ofrece. Si ya iba, se ve marcado y no se pierde al añadir a otro.
  const q = preparar({ equipo: [DUENO, tec(4, 'suspended'), tec(5), tec(6, 'suspended')], trabajo: { asignados: [{ id: 6, name: 'Técnico 6' }] } });
  q.abrir();
  await esperar(5);
  assert.deepEqual(q.quienes(), ['✓6', '5']);
});

test('SCRUM-1762bo ⑥ · desde la lista y desde la ficha: el equipo ya leído no se vuelve a pedir, y al guardar se ve el técnico', async () => {
  for (const [vista, id] of [['renderJobsView'], ['renderJobDetailView', 9]]) {
    const p = preparar();
    await p.pintar(vista, id);
    const antes = p.equipos();
    assert.ok(antes >= 1, '🔴 CIEGO: la pantalla no lee el equipo');
    p.reagendarDelMenu();
    assert.deepEqual(p.quienes(), ['4', '5', '6'], `${vista}: el equipo no está puesto al abrir`);
    assert.equal(p.equipos(), antes, `${vista}: se vuelve a pedir el equipo`);
    p.casillas()[1].checked = true;
    p.boton(/^Reagendar$/).click();
    await esperar(30);
    assert.deepEqual(p.escrito, [['/admin/jobs/9', { ...SOLO_FECHA, assignedUserIds: [5] }]]);
    assert.deepEqual(p.avisos, [['📅 Trabajo agendado', undefined]]);
    p.reagendarDelMenu();
    assert.deepEqual(p.quienes(), ['✓5', '4', '6'], `${vista}: tras guardar no se ha releído el trabajo`);
  }
});

test('SCRUM-1762bo ⑦ · si falla, no se dice que se ha guardado', async () => {
  for (const [vista, id] of [['renderJobsView'], ['renderJobDetailView', 9]]) {
    const p = preparar({ falla: true });
    await p.pintar(vista, id);
    p.reagendarDelMenu();
    p.casillas()[0].checked = true;
    p.boton(/^Reagendar$/).click();
    await esperar(30);
    assert.equal(p.escrito.length, 1);
    assert.equal(p.avisos.some(([t]) => /agendado/.test(t)), false, `${vista}: ha fallado y dice que se ha agendado`);
  }
});
