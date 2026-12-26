// tests/scrum2197-para-hoy-se-pulsa.test.mjs — SCRUM-2197
//
// Luis, fundador, en su panel el 26-dic-2026 a las 18:11Z: que en Inicio, donde pone los trabajos de hoy,
// se pueda pulsar para ir a Trabajos. Lo que se exige aquí:
//   1. con más de 200 trabajos, los de hoy llegan (la lista traía 200 empezando por los más antiguos);
//   2. la caja del Inicio es un botón y abre Trabajos con un filtro de hoy a la vista, que se quita;
//   3. el número y las filas coinciden, con el día del NEGOCIO y para los dos roles.
// Sin gate: la ruta corre con `prisma.job` doblado (respeta `where`, orden y tope) y las dos pantallas en
// el banco de vistas. Los 44 px se miden en navegador: `docs/master/evidencias/SCRUM-2197/`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);


export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'if (ultima && ultima <= ventana.lte) {', a: 'if (false) {', cae: 'SCRUM-2197 ① · con 230 trabajos anteriores, el de hoy llega, sin repetir ninguno y en orden' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'jobs.push(...deHoy.filter((j) => !yaEstan.has(j.id)));', a: 'jobs.push(...deHoy);', cae: 'SCRUM-2197 ① · con 230 trabajos anteriores, el de hoy llega, sin repetir ninguno y en orden' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'where: { ...where, merchantId: req.merchantId, scheduledAt: ventana },', a: 'where: { merchantId: req.merchantId, scheduledAt: ventana },', cae: 'SCRUM-2197 ② · la segunda lectura conserva el negocio, el rol y los archivados' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'true, [], abrirTrabajosDeHoy);', a: 'true, []);', cae: 'SCRUM-2197 ③ · «Para hoy» del Inicio es un botón y abre Trabajos filtrado: mismas filas que el número' },
  { fichero: 'public/dashboard/js/jobsView.js', de: '(!jobsHoyFilter || esParaHoy(j, ahora))', a: 'true', cae: 'SCRUM-2197 ③ · «Para hoy» del Inicio es un botón y abre Trabajos filtrado: mismas filas que el número' },
  { fichero: 'public/dashboard/js/jobsView.js', de: '    if (jobsHoyFilter) {\n', a: '    if (false) {\n', cae: 'SCRUM-2197 ④ · el filtro está a la vista y al quitarlo vuelve la lista de entrada' },
  { fichero: 'public/dashboard/js/jobsView.js', de: "  jobsCobroFilter = 'all';\n  jobsTecnicoFilter = 'all';\n  jobsTecnicoBusqueda", a: '  jobsTecnicoBusqueda', cae: 'SCRUM-2197 ⑤ · llegar desde Inicio suelta los filtros que hubiera puestos' },
  { fichero: 'public/dashboard/js/jobsView.js', de: 'if (!window.appZonaDelNegocio || !cal) return fecha;', a: 'return fecha;', cae: 'SCRUM-2197 ⑥ · «hoy» es el día del negocio, no el de quien mira' },
  { fichero: 'public/dashboard/js/jobsView.js', de: 'jobsHoyFilter = cuantos > 0;', a: 'jobsHoyFilter = true;', cae: 'SCRUM-2197 ⑦ · sin trabajos para hoy abre Trabajos sin filtro' },
  { fichero: 'src/core/zonaAlPintar.ts', de: 'return zona === ZONA_POR_DEFECTO ? null : zona;', a: 'return zona;', cae: 'SCRUM-2197 ⑧ · la zona que se manda al panel: la guardada, Madrid en España, y si no, ninguna' },
];

// ── La ruta ───────────────────────────────────────────────────────────────────────────────────
const HORA = 3_600_000;
const fila = (id, horas, o = {}) => ({
  id, merchantId: 7, status: 'agendado', scheduledAt: new Date(Date.now() + horas * HORA), operarioId: 3,
  assignedUserId: null, customerId: null, quoteId: null, archivedAt: null, titulo: 'T' + id, createdAt: new Date(), ...o,
});

/** ¿La fila casa con el `where`? Sólo lo que esta ruta usa; lo que no conoce, revienta (no aprueba callando). */
function casa(j, where) {
  return Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return v.some((x) => casa(j, x));
    if (k === 'assignees') return false;
    if (v instanceof Object && 'gte' in v) return j[k] !== null && j[k] >= v.gte && j[k] <= v.lte;
    if (v instanceof Object && 'not' in v) return j[k] !== v.not;
    if (v instanceof Object) throw new Error('CIEGO: el doble no sabe filtrar por ' + k);
    return (j[k] ?? null) === v;
  });
}

async function pedirLista(filas, sesion) {
  const { prisma } = require('../dist/core/db/prisma.js');
  const router = require('../dist/modules/jobs/app/routes/jobs.routes.js').default;
  const guardados = new Map();
  const doblar = (modelo, metodo, fn) => {
    guardados.set(modelo + '.' + metodo, [prisma[modelo], metodo, prisma[modelo][metodo]]);
    prisma[modelo][metodo] = fn;
  };
  for (const modelo of Object.keys(prisma).filter((k) => prisma[k] && typeof prisma[k].findMany === 'function')) {
    doblar(modelo, 'findMany', async () => []);
  }
  doblar('job', 'findMany', async ({ where, take }) => {
    const v = filas.filter((j) => casa(j, where)).sort((a, b) => (a.scheduledAt - b.scheduledAt) || (b.id - a.id));
    return (take ? v.slice(0, take) : v).map((j) => ({ ...j }));
  });
  try {
    const capa = router.stack.find((l) => l.route && l.route.path === '/' && l.route.methods.get);
    assert.ok(capa, 'CIEGO: no encuentro GET / en jobs.routes');
    let estado = 200;
    let cuerpo;
    const res = { status(s) { estado = s; return this; }, json(c) { cuerpo = c; return this; } };
    await capa.route.stack.at(-1).handle(reqDeSesion({ query: {}, teamMemberId: null, merchantId: 7, ...sesion }), res);
    assert.equal(estado, 200, `la lista contestó ${estado}: ${JSON.stringify(cuerpo)}`);
    return cuerpo.map((j) => j.id);
  } finally {
    for (const [m, k, fn] of guardados.values()) m[k] = fn;
  }
}

const ANTIGUOS = Array.from({ length: 230 }, (_, i) => fila(1000 + i, -24 * (300 - i), { status: 'cerrado' }));

test('SCRUM-2197 ① · con 230 trabajos anteriores, el de hoy llega, sin repetir ninguno y en orden', async () => {
  const ids = await pedirLista([...ANTIGUOS, fila(1, 0)], { rol: 'admin' });
  assert.ok(ids.includes(1), `🔴 el trabajo de hoy se queda fuera de una lista de ${ids.length}`);
  assert.equal(ids.at(-1), 1, '🔴 el de hoy no va detrás de los anteriores');
  // Con el de hoy DENTRO de los 200 primeros, no se repite.
  const dentro = await pedirLista([...ANTIGUOS.slice(0, 199), fila(1, 0), fila(2, 24 * 9)], { rol: 'admin' });
  assert.equal(new Set(dentro).size, dentro.length, '🔴 un trabajo sale dos veces');
  assert.ok(dentro.includes(1));
  // SUELO: con la lista corta, igual que siempre.
  assert.deepEqual(await pedirLista([fila(1, 0), fila(2, 48)], { rol: 'admin' }), [1, 2]);
});

test('SCRUM-2197 ② · la segunda lectura conserva el negocio, el rol y los archivados', async () => {
  const filas = [...ANTIGUOS, fila(1, 0), fila(2, 0, { operarioId: 9 }), fila(3, 0, { merchantId: 8 }), fila(4, 0, { archivedAt: new Date() }), fila(5, 0, { operarioId: 9, assignedUserId: 3 })];
  const delTecnico = await pedirLista(filas, { rol: 'tecnico', teamMemberId: 3 });
  assert.deepEqual(delTecnico.filter((id) => id < 1000).sort(), [1, 5], '🔴 el técnico no ve exactamente los suyos de hoy');
  const delJefe = await pedirLista(filas, { rol: 'admin' });
  assert.deepEqual(delJefe.filter((id) => id < 1000).sort(), [1, 2, 5], '🔴 el jefe ve de otro negocio o archivados');
});

// ── Las pantallas ─────────────────────────────────────────────────────────────────────────────
const mediodia = (dias) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + dias); return d.toISOString(); };
const j = (id, status, scheduledAt, o = {}) => ({ id, status, scheduledAt, customer: { name: 'Cliente ' + id }, importeReferencia: 100, totalCobrado: 0, totalFacturado: 0, estadoCobro: 'Pendiente', asignados: [], ...o });
const TRABAJOS = [
  j(1, 'agendado', mediodia(0)), j(2, 'en_curso', mediodia(0)), j(3, 'agendado', mediodia(1)),
  j(4, 'en_curso', mediodia(-3)), j(5, 'terminado', mediodia(0)), j(6, 'pendiente_agendar', null),
];
const respirar = async () => { for (let i = 0; i < 15; i++) await new Promise((r) => setImmediate(r)); };
const clase = (n, c) => String(n.className || '').split(/\s+/).includes(c);

async function abrirInicio({ rol = 'admin', jobs = TRABAJOS, zona = null } = {}) {
  const fetch = async (url) => {
    const u = String(url);
    let cuerpo = [];
    if (/\/admin\/jobs(\?|$)/.test(u)) cuerpo = u.includes('archivados=1') ? [] : jobs;
    else if (/\/admin\/metrics\/(home|inicio)$/.test(u)) cuerpo = { pendingCount: 0, quotesAwaiting: 0, pendingRequests: 0, weekly: {}, sparkline: [], recentActivity: [] };
    else if (/\/admin\/merchant/.test(u)) cuerpo = { id: 1, name: 'Taller', defaultCurrency: 'EUR', country: 'ES' };
    else if (/\/admin\/metrics\/(team|actividad-equipo)$/.test(u)) cuerpo = { hasTeam: false, members: [], inactive: [], sinAsignar: null, totalCollected: 0 };
    return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) };
  };
  const b = cargarDashboard(RAIZ, { rol, red: { navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } }, fetch } });
  Object.assign(b.ctx, { appMerchantId: 1, appDocumentoSuelto: 'no', appZonaDelNegocio: zona });
  const idas = [];
  b.ctx.renderAppView = (vista, o) => idas.push([vista, o]);
  for (const id of ['req-badge', 'nav-quotes-badge', 'nav-invoices-badge']) { const g = b.mk('span'); g.id = id; b.ctx.document.body.appendChild(g); }
  const v = await pintarVista(b, 'renderHomeView');
  if (v.error || v.noMedida) throw new Error('CIEGO: Inicio no monta: ' + ((v.error && v.error.message) || v.noMedida));
  await respirar();
  const caja = todos(v.contenedor).find((n) => clase(n, 'jobs-cifra'));
  assert.ok(caja, 'CIEGO: el Inicio no pinta «Para hoy»');
  return { b, caja, idas, numero: Number.parseInt(String(todos(caja).find((n) => clase(n, 'jobs-cifra-valor')).textContent), 10) };
}

async function abrirTrabajos(b) {
  const v = await pintarVista(b, 'renderJobsView');
  if (v.error || v.noMedida) throw new Error('CIEGO: Trabajos no monta: ' + ((v.error && v.error.message) || v.noMedida));
  await respirar();
  const nodos = () => todos(v.contenedor);
  return {
    filas: () => nodos().filter((n) => clase(n, 'jobs-fila')).length,
    filtro: () => nodos().find((n) => clase(n, 'jobs-filtro-hoy')) || null,
    pestana: () => (nodos().find((n) => clase(n, 'data-card-tab') && n.classList.contains('active')) || { dataset: {} }).dataset.tab,
  };
}

async function pulsarParaHoy(rol) {
  const { b, caja, idas, numero } = await abrirInicio({ rol });
  assert.equal(numero, 2, 'CIEGO: la siembra tiene dos para hoy');
  assert.equal(String(caja.tagName).toLowerCase(), 'button', '🔴 «Para hoy» no es un botón: ni se pulsa ni se llega con teclado');
  caja.click();
  assert.equal(idas.length, 1);
  assert.equal(idas[0][0], 'jobs', '🔴 pulsar «Para hoy» no abre Trabajos');
  const t = await abrirTrabajos(b);
  assert.equal(t.filas(), numero, `🔴 Inicio dice ${numero} y Trabajos enseña ${t.filas()}`);
}
test('SCRUM-2197 ③ · «Para hoy» del Inicio es un botón y abre Trabajos filtrado: mismas filas que el número', () => pulsarParaHoy('admin'));
test('SCRUM-2197 ③ · «Para hoy» del Inicio es un botón y abre Trabajos filtrado: mismas filas que el número · operario', () => pulsarParaHoy('tecnico'));

test('SCRUM-2197 ④ · el filtro está a la vista y al quitarlo vuelve la lista de entrada', async () => {
  const { b, caja } = await abrirInicio();
  caja.click();
  const t = await abrirTrabajos(b);
  const filtro = t.filtro();
  assert.ok(filtro, '🔴 la lista está filtrada y nada lo dice');
  assert.equal(filtro.textContent, 'Para hoy');
  assert.equal(filtro.getAttribute('aria-pressed'), 'true');
  filtro.click();
  assert.equal(t.filtro(), null, '🔴 el filtro no se quita');
  assert.equal(t.pestana(), 'por_hacer');
  assert.equal(t.filas(), 3, '🔴 al quitarlo no vuelve «Por hacer» entera (1, 3 y 6)');
});

test('SCRUM-2197 ⑤ · llegar desde Inicio suelta los filtros que hubiera puestos', async () => {
  const { b, caja, numero } = await abrirInicio();
  const vm = require('node:vm');
  vm.runInContext("jobsCobroFilter = 'Pagado'; jobsTecnicoFilter = 'sin'; jobsEstadoFilter = 'cerrado';", b.ctx);
  caja.click();
  assert.equal((await abrirTrabajos(b)).filas(), numero, '🔴 un filtro de antes deja la lista con menos de los que decía Inicio');
});

test('SCRUM-2197 ⑥ · «hoy» es el día del negocio, no el de quien mira', async () => {
  // Una zona en la que AHORA es otro día natural que el de esta máquina: siempre hay una de las dos.
  const dia = (d, timeZone) => new Intl.DateTimeFormat('sv-SE', timeZone ? { timeZone } : {}).format(d);
  const ahora = new Date();
  const zona = ['Pacific/Kiritimati', 'Pacific/Pago_Pago'].find((z) => dia(ahora, z) !== dia(ahora));
  assert.ok(zona, 'CIEGO: ninguna de las dos zonas está en otro día');
  // La hora, desde ahora, en la que el negocio y esta máquina NO coinciden en si es hoy.
  let cita = null;
  for (let h = -24; h <= 24 && !cita; h++) {
    const d = new Date(ahora.getTime() + h * HORA);
    if (dia(d, zona) === dia(ahora, zona) && dia(d) !== dia(ahora)) cita = d;
  }
  assert.ok(cita, 'CIEGO: no encuentro una cita que distinga las dos zonas');
  const jobs = [j(1, 'agendado', cita.toISOString())];
  assert.equal((await abrirInicio({ jobs, zona: null })).numero, 0, 'SUELO: sin zona manda la de quien mira');
  const { b, caja, numero } = await abrirInicio({ jobs, zona });
  assert.equal(numero, 1, `🔴 con el negocio en ${zona}, su cita de hoy no cuenta`);
  caja.click();
  assert.equal((await abrirTrabajos(b)).filas(), 1);
  assert.equal(b.ctx.citaPasada(jobs[0], ahora), false, '🔴 una cita de hoy sale como «Cita pasada»');
});

test('SCRUM-2197 ⑦ · sin trabajos para hoy abre Trabajos sin filtro', async () => {
  const { b, caja, idas } = await abrirInicio({ jobs: [j(3, 'agendado', mediodia(1))] });
  caja.click();
  assert.equal(idas[0][0], 'jobs');
  const t = await abrirTrabajos(b);
  assert.equal(t.filtro(), null, '🔴 sin nada para hoy se abre una lista vacía');
  assert.equal(t.filas(), 1);
});

test('SCRUM-2197 ⑧ · la zona que se manda al panel: la guardada, Madrid en España, y si no, ninguna', () => {
  const { zonaDelPanel } = require('../dist/core/zonaAlPintar.js');
  assert.equal(zonaDelPanel({ timezone: 'Atlantic/Canary', country: 'ES' }), 'Atlantic/Canary');
  assert.equal(zonaDelPanel({ timezone: null, country: 'ES' }), 'Europe/Madrid');
  assert.equal(zonaDelPanel({ timezone: null, country: 'MX' }), null);
});
