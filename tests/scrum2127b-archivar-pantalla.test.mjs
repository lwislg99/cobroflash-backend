// tests/scrum2127b-archivar-pantalla.test.mjs — SCRUM-2127b · ARCHIVAR TRABAJOS, LA PANTALLA (S2)
//
//   ① «Por cobrar» NO BAJA al archivar: suma también `?archivados=1`. Si esa mitad no se puede leer, se calla.
//   ② La pestaña «Archivados»: la última, con su lista, su vacío firmado, y puerta aunque no quede nada vivo.
//   ③ Equipo: la lista de un miembro cuenta lo mismo que su número (`trabajosTotales`), archivados incluidos.
//   ④ La ficha: «Archivar» en el «⋯» solo para el jefe, pide confirmación, y el aviso ofrece «Desarchivar».
//
// Se mide el DOM renderizado, con la API doblada en la frontera. El servidor lo mide `scrum2127-*`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { datosDelCenso } from '../scripts/_datos-del-censo.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Las mutaciones que tumban los casos de abajo (SCRUM-745/1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobsView.js',
    de: 'for (const j of vivos.concat(guardados.filter(sinCerrar))) {',
    a: 'for (const j of vivos) {',
    cae: 'SCRUM-2127b ① · 🔴 archivar un trabajo con dinero pendiente NO baja «Por cobrar»' },
  { fichero: 'public/dashboard/js/jobsView.js',
    de: 'const sePuedeSumar = Array.isArray(archivados) && lista',
    a: 'const sePuedeSumar = lista',
    cae: 'SCRUM-2127b ① · si los archivados no se pueden leer, «Por cobrar» se calla: nunca una suma a medias' },
  { fichero: 'public/dashboard/js/jobsView.js',
    de: 'r.filter((j) => j && j.archivedAt) : null;',
    a: 'r : null;',
    cae: 'SCRUM-2127b ① · un servidor que no conoce `?archivados=1` no hace contar el dinero dos veces' },
  { fichero: 'public/dashboard/js/jobsView.js',
    de: 'const deEsaPestana = enArchivados ? archivados : jobsEstadoFilter',
    a: 'const deEsaPestana = jobsEstadoFilter',
    cae: 'SCRUM-2127b ② · «Archivados» es la última pestaña y enseña solo los archivados' },
  { fichero: 'public/dashboard/js/jobsView.js',
    de: '(!jobs.length && archivados && !archivados.length)',
    a: '!jobs.length',
    cae: 'SCRUM-2127b ② · sin archivados dice su vacío firmado; y con todo archivado sigue habiendo puerta' },
  { fichero: 'public/dashboard/js/teamView.js',
    de: '.concat((Array.isArray(archivados) ? archivados : []).filter((j) => j && j.archivedAt));',
    a: ';',
    cae: 'SCRUM-2127b ③ · Equipo: la lista del miembro trae las dos mitades, enteras, y si falta una lo dice' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: "const puedeArchivar = window.appUserRole === 'admin'; // SCRUM-2127b · solo el jefe",
    a: 'const puedeArchivar = true; // SCRUM-2127b · solo el jefe',
    cae: 'SCRUM-2127b ④ · «Archivar» está en el «⋯» solo para el jefe; pide confirmación y manda UN POST' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: 'if (archivar && !window.confirm(TEXTOS_ARCHIVAR_TRABAJO.confirmar)) return;',
    a: '',
    cae: 'SCRUM-2127b ④ · «Archivar» está en el «⋯» solo para el jefe; pide confirmación y manda UN POST' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: 'TEXTOS_ARCHIVAR_TRABAJO.errorArchivar : TEXTOS_ARCHIVAR_TRABAJO.errorDesarchivar',
    a: 'TEXTOS_ARCHIVAR_TRABAJO.errorDesarchivar : TEXTOS_ARCHIVAR_TRABAJO.errorArchivar',
    cae: 'SCRUM-2127b ④ · los dos fallos dicen su texto firmado y dejan reintentar' },
];

const clase = (n) => String((n && n.className) || '');
const tiene = (n, c) => clase(n).split(/\s+/).includes(c);
const texto = (n) => todos(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim();
const esperar = async (v = 10) => { for (let i = 0; i < v; i++) await new Promise((r) => setTimeout(r, 0)); };
const ARCHIVADO = '2026-12-23T03:00:00.000Z';

const trabajo = (id, clave, falta, extra = {}) => ({
  ...structuredClone(datosDelCenso().datos('/admin/jobs')[0]), id, titulo: clave, tituloPropio: clave,
  status: 'terminado', customer: { id: 900 + id, name: `Cliente ${clave}` }, archivedAt: null,
  importeReferencia: falta, totalAceptado: falta, totalCobrado: 0, estadoCobro: 'Pendiente', asignados: [], ...extra,
});
const guardado = (id, clave, falta, extra = {}) => trabajo(id, clave, falta, { archivedAt: ARCHIVADO, ...extra });

/** La lista. Un Error en `archivados` es una petición caída. */
async function lista({ vivos, archivados }) {
  const dc = datosDelCenso();
  dc.enVista('renderJobsView');
  const banco = cargarDashboard(RAIZ, { datos: dc.datos });
  const original = banco.ctx.apiRequest;
  const pedidas = [];
  banco.ctx.apiRequest = async (u, o) => {
    const url = new URL(String(u), 'https://yaqu.app');
    if (url.pathname !== '/admin/jobs') return original(u, o);
    pedidas.push(url.search);
    const r = url.searchParams.get('archivados') === '1' ? archivados : vivos;
    if (r instanceof Error) throw r;
    return structuredClone(r);
  };
  banco.ctx.appUserRole = 'admin';
  banco.ctx.renderAppView = () => {};
  const r = await pintarVista(banco, 'renderJobsView');
  assert.equal(r.error, null, `🔴 SUELO: la lista no monta (${r.error && r.error.message})`);
  await esperar();
  const nodos = () => todos(r.contenedor);
  const pestanas = () => nodos().filter((n) => tiene(n, 'data-card-tab'));
  return {
    pedidas,
    todo: () => texto(r.contenedor),
    pestanas: () => pestanas().map(texto),
    pulsar: (rotulo) => {
      const b = pestanas().find((x) => texto(x).startsWith(rotulo));
      assert.ok(b, `🔴 no hay pestaña «${rotulo}»: ${pestanas().map(texto)}`);
      b.click();
    },
    filas: () => nodos().filter((n) => tiene(n, 'jobs-fila')).length,
    cobro: () => nodos().filter((n) => n.tagName === 'OPTION' && /\(\d+\)$/.test(texto(n))).map(texto),
    porCobrar: () => { const c = nodos().find((n) => tiene(n, 'jobs-cifra-dinero')); return c ? texto(c) : null; },
  };
}

test('SCRUM-2127b ① · 🔴 archivar un trabajo con dinero pendiente NO baja «Por cobrar»', async () => {
  const a = trabajo(1, 'UNO', 100, { totalFacturado: 0 });
  const b = trabajo(2, 'DOS', 250.5, { totalFacturado: 200 });
  const antes = (await lista({ vivos: [a, b], archivados: [] })).porCobrar();
  assert.match(String(antes), /350,50/, `SUELO: antes de archivar suma los dos: «${antes}»`);
  // SCRUM-2032 · y dice de qué está hecha. Abajo se compara el texto ENTERO: el reparto tampoco cambia al archivar.
  assert.match(String(antes), /200,00 € en facturas · 150,50 € aceptado sin facturar/, `SUELO: no sale el reparto: «${antes}»`);
  const v = await lista({ vivos: [a], archivados: [{ ...b, archivedAt: ARCHIVADO }] });
  assert.equal(v.porCobrar(), antes, '🔴 archivar un trabajo ha cambiado lo que le deben');
  assert.ok(v.pedidas.includes('?archivados=1'), `🔴 no pide los archivados: ${JSON.stringify(v.pedidas)}`);
  // Un archivado CERRADO no entra, igual que no entra uno cerrado de la lista.
  const c = await lista({ vivos: [a, b], archivados: [guardado(3, 'TRES', 999, { status: 'cerrado' })] });
  assert.equal(c.porCobrar(), antes, '🔴 un archivado cerrado suma como pendiente');
});

test('SCRUM-2127b ① · si los archivados no se pueden leer, «Por cobrar» se calla: nunca una suma a medias', async () => {
  const v = await lista({ vivos: [trabajo(1, 'UNO', 100)], archivados: new Error('caída') });
  assert.equal(v.porCobrar(), null, '🔴 enseña una suma sin saber qué hay archivado');
  v.pulsar('Terminado');
  assert.equal(v.filas(), 1, '🔴 el fallo de los archivados se ha llevado por delante la lista viva');
  assert.equal(v.pestanas().at(-1), 'Archivados', '🔴 sin saber cuántos hay, la pestaña pone un número');
  v.pulsar('Archivados');
  assert.match(v.todo(), /No pudimos cargar los trabajos\./, '🔴 el fallo se lee como «no tienes»');
});

test('SCRUM-2127b ① · un servidor que no conoce `?archivados=1` no hace contar el dinero dos veces', async () => {
  const uno = trabajo(1, 'UNO', 100);
  const v = await lista({ vivos: [uno], archivados: [uno] });
  assert.match(String(v.porCobrar()), /\b100,00/, `🔴 el dinero se cuenta dos veces: «${v.porCobrar()}»`);
});

test('SCRUM-2127b ② · «Archivados» es la última pestaña y enseña solo los archivados', async () => {
  const v = await lista({
    vivos: [trabajo(1, 'UNO', 100)],
    archivados: [guardado(2, 'DOS', 50), guardado(3, 'TRES', 0, { status: 'cerrado', estadoCobro: 'Pagado' })],
  });
  assert.equal(v.pestanas().at(-1), 'Archivados 2');
  assert.ok(v.pestanas().includes('Todos 1'), `🔴 «Todos» cuenta los archivados: ${v.pestanas()}`);
  v.pulsar('Archivados');
  assert.equal(v.filas(), 2, '🔴 no enseña justo los dos archivados (el cerrado, sin plegar)');
  assert.match(v.todo(), /Cliente DOS/);
  assert.match(v.todo(), /Cliente TRES/);
  assert.deepEqual(v.cobro(), ['Cobro: todos (2)', 'Pendiente (1)', 'Parcial (0)', 'Pagado (1)'], '🔴 el cobro cuenta otra lista');
  v.pulsar('Todos');
  assert.equal(v.cobro()[0], 'Cobro: todos (1)');
});

test('SCRUM-2127b ② · sin archivados dice su vacío firmado; y con todo archivado sigue habiendo puerta', async () => {
  const v = await lista({ vivos: [trabajo(1, 'UNO', 100)], archivados: [] });
  v.pulsar('Archivados');
  assert.match(v.todo(), /No tienes trabajos archivados\./);
  const w = await lista({ vivos: [], archivados: [guardado(2, 'DOS', 50)] });
  assert.doesNotMatch(w.todo(), /Todavía no tienes ningún trabajo/, '🔴 con trabajos archivados afirma que no tiene ninguno');
  w.pulsar('Archivados');
  assert.equal(w.filas(), 1, '🔴 no se llega a los archivados');
  const x = await lista({ vivos: [], archivados: [] });
  assert.match(x.todo(), /Todavía no tienes ningún trabajo/, 'el estado vacío de siempre no cambia');
});

test('SCRUM-2127b ③ · Equipo: la lista del miembro trae las dos mitades, enteras, y si falta una lo dice', async () => {
  const pintar = async (archivados, vivos) => {
    const banco = cargarDashboard(RAIZ);
    const pedidas = [];
    banco.ctx.apiRequest = async (u) => {
      const url = new URL(String(u), 'https://yaqu.app');
      if (url.pathname !== '/admin/jobs') return [];
      pedidas.push(url.search);
      const r = url.searchParams.get('archivados') === '1' ? archivados : vivos;
      if (r instanceof Error) throw r;
      return r;
    };
    const r = await pintarVista(banco, 'renderTeamMemberDetail', { id: 7, name: 'Miguel', role: 'tecnico' });
    assert.equal(r.error, null, `SUELO: ${r.error && r.error.message}`);
    await esperar();
    const tarjetas = todos(r.contenedor).filter((n) => n.getAttribute && n.getAttribute('role') === 'button').length;
    return { pedidas, todo: todos(r.contenedor).map((n) => n.innerHTML || n._texto || '').join(' '), tarjetas };
  };
  const vivos = Array.from({ length: 55 }, (_, i) => trabajo(i + 1, `V${i + 1}`, 10));
  const v = await pintar([guardado(90, 'GUARDADO', 10)], vivos);
  assert.equal(v.tarjetas, 56, '🔴 la lista no cuenta lo mismo que el número de Equipo (55 vivos + 1 archivado)');
  assert.ok(v.pedidas.every((p) => p.includes('operarioId=7')), `🔴 pide trabajos que no son suyos: ${v.pedidas}`);
  const mal = await pintar(new Error('caída'), vivos);
  assert.equal(mal.tarjetas, 0, '🔴 enseña media lista como si fuera el histórico completo');
  assert.match(mal.todo, /No pudimos cargar sus trabajos\./);
});

/** La ficha. `confirma` = lo que contesta el cuadro de confirmación; `falla` = el POST contesta 500. */
async function ficha({ rol = 'admin', archivedAt = null, confirma = true, falla = false } = {}) {
  const banco = cargarDashboard(RAIZ);
  const posts = [];
  const preguntas = [];
  const avisos = [];
  let enServidor = archivedAt;
  banco.ctx.apiRequest = async (u, o) => {
    const url = String(u);
    if (o && o.method === 'POST') {
      posts.push(url);
      if (falla) {
        const e = new Error('API 500: internal_error');
        e.status = 500; e.data = { error: 'internal_error' };
        throw e;
      }
      enServidor = url.endsWith('/archivar') ? ARCHIVADO : null;
      return { id: 79, archivedAt: enServidor };
    }
    if (url.includes('/admin/partes')) return { partes: [] };
    if (url.includes('/admin/merchant')) return { name: 'Negocio QA' };
    if (url.includes('/admin/team') || url.includes('gastos')) return [];
    return {
      id: 79, status: 'terminado', createdAt: ARCHIVADO, titulo: 'Cambio de grifo', customer: { id: 5, name: 'Cliente Uno' },
      asignados: [], albaranes: [], gastos: [], notes: '', quote: null, totalAceptado: null, totalCobrado: 0, archivedAt: enServidor,
    };
  };
  banco.ctx.appUserRole = rol;
  const confirmar = (p) => { preguntas.push(p); return confirma; };
  banco.ctx.confirm = confirmar;
  banco.ctx.window.confirm = confirmar;
  banco.ctx.showToast = (m) => { avisos.push(m); };
  // El «⋯» no cuelga sus opciones hasta que se abre: se recogen al construirlo.
  const menu = [];
  const original = banco.ctx.overflowMenu;
  banco.ctx.overflowMenu = (els, op) => { menu.push(...els); return original(els, op); };
  const r = await pintarVista(banco, 'renderJobDetailView', 79);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  const enPagina = (v) => todos(r.contenedor).find((n) => n.getAttribute && n.getAttribute('data-archivo') === v) || null;
  return {
    posts, preguntas, avisos, enPagina, menu,
    archivar: menu.find((b) => texto(b) === 'Archivar') || null,
    todo: () => texto(r.contenedor),
  };
}

test('SCRUM-2127b ④ · «Archivar» está en el «⋯» solo para el jefe; pide confirmación y manda UN POST', async () => {
  for (const rol of ['tecnico', 'algo_nuevo']) {
    assert.equal((await ficha({ rol })).archivar, null, `🔴 el rol «${rol}» ve «Archivar»`);
  }
  const no = await ficha({ confirma: false });
  assert.ok(no.archivar, `🔴 el jefe no tiene «Archivar» en el «⋯»: ${no.menu.map(texto)}`);
  no.archivar.click();
  await esperar();
  assert.deepEqual(no.preguntas, ['¿Archivar este trabajo? Dejará de salir en tu lista. Podrás desarchivarlo cuando quieras.']);
  assert.deepEqual(no.posts, [], '🔴 decir que no ha archivado');
  const si = await ficha();
  si.menu.length = 0; // lo que se recoja a partir de aquí es de la ficha ya archivada
  si.archivar.click();
  si.archivar.click();
  await esperar(20);
  assert.deepEqual(si.posts, ['/admin/jobs/79/archivar'], '🔴 no es exactamente un POST');
  assert.deepEqual(si.avisos, ['Trabajo archivado.']);
  assert.ok(si.enPagina('aviso'), '🔴 la ficha no pasa a decir que está archivado');
  assert.ok(!si.menu.map(texto).includes('Archivar'), '🔴 sigue ofreciendo «Archivar» uno ya archivado');
});

test('SCRUM-2127b ④ · la ficha archivada lo avisa a todos, y «Desarchivar» solo al jefe', async () => {
  const jefe = await ficha({ archivedAt: ARCHIVADO });
  assert.equal(texto(jefe.enPagina('aviso')), 'Trabajo archivado. No sale en tu lista de trabajos. Desarchivar');
  jefe.enPagina('desarchivar').click();
  await esperar(20);
  assert.deepEqual(jefe.preguntas, [], 'desarchivar no pregunta');
  assert.deepEqual(jefe.posts, ['/admin/jobs/79/desarchivar']);
  assert.deepEqual(jefe.avisos, ['Trabajo desarchivado.']);
  assert.equal(jefe.enPagina('aviso'), null, '🔴 el aviso sigue tras desarchivar');
  const tecnico = await ficha({ rol: 'tecnico', archivedAt: ARCHIVADO });
  assert.ok(tecnico.enPagina('aviso'), '🔴 el técnico no sabe que está archivado');
  assert.equal(tecnico.enPagina('desarchivar'), null, '🔴 al técnico se le ofrece algo que le da 403');
});

test('SCRUM-2127b ④ · los dos fallos dicen su texto firmado y dejan reintentar', async () => {
  const a = await ficha({ falla: true });
  a.archivar.click();
  await esperar();
  assert.match(a.todo(), /No se pudo archivar el trabajo\. Inténtalo de nuevo\./);
  assert.equal(a.archivar.disabled, false, '🔴 dice «Inténtalo de nuevo» y no deja');
  const d = await ficha({ falla: true, archivedAt: ARCHIVADO });
  d.enPagina('desarchivar').click();
  await esperar();
  assert.match(d.todo(), /No se pudo desarchivar el trabajo\. Inténtalo de nuevo\./);
});
