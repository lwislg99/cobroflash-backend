// SCRUM-2198i · LA PANTALLA «MANTENIMIENTOS» DEL PANEL.
//
// La vista de verdad en el banco, pulsando, con el servidor de mentira que devuelve lo que devuelve
// `maintenance.routes.ts`. Lo que importa: apagado no se enseña ni se pide nada; un fallo no se lee como «no vence
// nada»; y dos personas editando la misma lista no se pisan.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const respirar = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); };
const visibles = (n, out = []) => { if (n.hidden) return out; out.push(n); for (const h of n.hijos) visibles(h, out); return out; };
const plano = (n) => visibles(n).map((x) => x.textContent || '').join(' ').replace(/\s+/g, ' ').trim();
const responder = (status, cuerpo) => ({
  ok: status < 400, status, headers: { get: () => 'application/json' },
  json: async () => structuredClone(cuerpo), blob: async () => ({}), text: async () => JSON.stringify(cuerpo),
});

const HOY = '2026-12-27';
const plan = (id, equipmentId, nextDueOn, extra = {}) => ({
  id, customerId: 5, equipmentId, checklistId: 3, title: 'Revisión anual de alarma', intervalMonths: 12, maxIntervalMonths: 14,
  active: true, lastDoneOn: null, nextDueOn, limitOn: null, pastLimit: false, ...extra,
});
const instalacion = (id, name, extra = {}) => ({
  id, customerId: 5, customerSiteId: null, type: 'Alarma', name, location: 'Sótano', contractRef: null, externalRef: null, brand: null,
  modelName: null, serialNumber: null, installedOn: null, warrantyUntil: null, customerName: 'Los Olivos', site: null, ...extra,
});
const conSuInstalacion = (p, name) => ({ ...p, installation: instalacion(p.equipmentId, name) });
const grupo = (...revisiones) => ({ total: revisiones.length, revisiones });
const punto = (id, seccion, texto, ambito = 'instalacion') => ({ id, seccion, texto, ambito });
const DE_SERIE = [
  { clave: 'alarma_anual', name: 'Revisión anual de alarma', intervalMonths: 12, maxIntervalMonths: 14, standardRef: 'Norma A', standardDate: '2011-02-18', items: [punto('a1', 'Central', 'La batería aguanta')] },
  { clave: 'alarma_trimestral', name: 'Revisión trimestral de alarma', intervalMonths: 3, maxIntervalMonths: 4, standardRef: 'Norma B', standardDate: '2011-02-18', items: [punto('t1', 'Central', 'Se arma y desarma')] },
];
const MIA = {
  id: 3, version: 4, name: 'Mi anual', intervalMonths: 12, maxIntervalMonths: 14, standardRef: 'Norma A', standardDate: '2011-02-18',
  items: [punto('a1', 'Central', 'La batería aguanta'), punto('a2', 'Detectores', 'Detecta y avisa', 'elemento')],
};
const AGENDA = {
  hoy: HOY, porPagina: 200,
  vencidas: grupo(conSuInstalacion(plan(11, 41, '2026-12-26', { limitOn: '2026-12-20' }), 'Nave norte')),
  esteMes: grupo(conSuInstalacion(plan(12, 42, HOY), 'Oficina')),
  proximas: grupo(conSuInstalacion(plan(13, 43, '2027-03-01', { limitOn: '2027-02-01', pastLimit: true }), 'Tienda')),
};
const FICHA = {
  ...instalacion(41, 'Nave norte'),
  elements: [{ ...instalacion(51, 'Detector del pasillo'), type: 'Detector' }],
  plans: [plan(11, 41, '2026-12-26', { lastDoneOn: '2025-12-26' })],
};

/** `rutas`: `{ 'GET /revisiones': cuerpo | { status, cuerpo } | (cuerpoEnviado) => … }`, sin el prefijo. */
async function montar(rutas = {}) {
  const pedidas = [];
  const mandado = [];
  const base = {
    'GET /revisiones': AGENDA, 'GET /instalaciones/41': FICHA, 'GET /listas': { deSerie: DE_SERIE, listas: [MIA] },
    'GET /instalaciones': { total: 1, porPagina: 200, instalaciones: [{ ...instalacion(41, 'Nave norte'), elementCount: 1 }] },
  };
  const tabla = { ...base, ...rutas };
  const fetch = async (url, o = {}) => {
    const { pathname, search } = new URL(String(url), 'http://banco');
    const u = pathname + search;
    const metodo = String(o.method || 'GET').toUpperCase();
    pedidas.push(`${metodo} ${u}`);
    if (o.body) mandado.push([`${metodo} ${u}`, JSON.parse(o.body)]);
    if (/^\/admin\/customers(\?|$)/.test(u)) return responder(200, [{ id: 5, name: 'Los Olivos' }, { id: 6, name: 'Bar Pepe' }]);
    if (/\/sites$/.test(u)) return responder(200, { sitios: [] });
    const r = tabla[`${metodo} ${pathname.replace('/admin/maintenance', '')}`];
    if (r === undefined) return responder(404, { error: 'not_found' });
    const v = typeof r === 'function' ? r(o.body ? JSON.parse(o.body) : u) : r;
    return v && v.status ? responder(v.status, v.cuerpo) : responder(200, v);
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appZonaDelNegocio = 'Europe/Madrid';
  const avisos = [];
  banco.ctx.showToast = (t) => avisos.push(t);
  const v = await pintarVista(banco, 'renderMantenimientosView');
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && (v.error.stack || v.error)}`);
  await respirar();
  const nodos = () => todos(v.contenedor);
  const cual = (accion, dentro = v.contenedor) => todos(dentro).find((n) => n.dataset && n.dataset.mant === accion);
  const pulsar = async (n) => { assert.ok(n, '🔴 no está el botón'); n.click(); await respirar(); };
  const campo = (nombre) => nodos().filter((n) => n.name === nombre).pop();
  const enviar = async () => {
    const form = nodos().filter((n) => n.tagName === 'FORM').pop();
    form.disparar('submit');
    await respirar();
  };
  return { banco, pedidas, mandado, avisos, nodos, cual, pulsar, campo, enviar, texto: () => plano(v.contenedor) };
}

test('SCRUM-2198i · 🔴 el menú y la ruta: solo con el interruptor encendido y solo el administrador', () => {
  // Las dos funciones de `app.js`, ejecutadas: `aplicar…` decide, y el `case` del router pregunta lo mismo.
  const app = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/app.js'), 'utf8');
  const [, pieza] = app.match(/(let mantenimientosEncendidos = false;\nfunction aplicarMantenimientosALaBarra[\s\S]*?\n\})/) || [];
  const [, rama] = app.match(/case 'mantenimientos':\s*([\s\S]*?)break;/) || [];
  assert.ok(pieza && rama, '🔴 CIEGO: no encuentro la función o el `case`');
  const casos = [
    [{ maintenanceEnabled: true, userRole: 'admin' }, true], [{ maintenanceEnabled: true }, true],
    [{ maintenanceEnabled: false, userRole: 'admin' }, false], [{ userRole: 'admin' }, false],
    [{ maintenanceEnabled: 'true', userRole: 'admin' }, false], [{ maintenanceEnabled: true, userRole: 'tecnico' }, false],
  ];
  for (const [me, seVe] of casos) {
    const entrada = { hidden: true };
    const abiertas = [];
    const ctx = vm.createContext({
      me, documento: { getElementById: (id) => (id === 'nav-mantenimientos' ? entrada : null) }, options: {}, viewTitle: {}, viewContainer: {},
      window: { renderMantenimientosView: () => abiertas.push('mantenimientos') }, renderView: (v) => abiertas.push(v),
    });
    vm.runInContext(`${pieza}\naplicarMantenimientosALaBarra(documento, me);\n(function () { ${rama} })();`, ctx);
    assert.deepEqual([!entrada.hidden, abiertas], [seVe, [seVe ? 'mantenimientos' : 'home']], `🔴 con ${JSON.stringify(me)}`);
  }
  const boton = fs.readFileSync(path.join(RAIZ, 'public/dashboard/index.html'), 'utf8').match(/<button[^>]*data-view="mantenimientos"[^>]*>/);
  assert.ok(boton && / hidden>/.test(boton[0]) && /data-rol="admin"/.test(boton[0]), '🔴 la entrada no nace escondida, o no es solo del administrador');
});

test('SCRUM-2198i · 🔴 al entrar se ve lo que vence: qué, dónde y cuándo, lo vencido primero y el tope avisado', async () => {
  const p = await montar();
  assert.deepEqual(p.pedidas, ['GET /admin/maintenance/revisiones?pagina=1'], '🔴 al entrar pide otra cosa');
  const t = p.texto();
  assert.match(t, /Vencidas 1 .*Nave norte.*Los Olivos · Sótano.*Revisión anual de alarma.*El plazo máximo acabó el 20\/12\/2026.*Venció el 26\/12\/2026.*Este mes 1 .*Oficina.*Vence hoy.*Próximas 1 .*Tienda.*Esta fecha pasa del plazo máximo, que es el 01\/02\/2027.*Vence el 01\/03\/2027/);
  const filas = p.nodos().filter((n) => n.dataset && n.dataset.mant === 'abrir');
  assert.deepEqual(filas.map((f) => f.tagName), ['BUTTON', 'BUTTON', 'BUTTON'], '🔴 las filas no se abren con el teclado');
  await p.pulsar(filas[0]);
  assert.equal(p.pedidas.at(-1), 'GET /admin/maintenance/instalaciones/41');
  assert.deepEqual(p.mandado, [], '🔴 abrir una fila escribe');
});

test('SCRUM-2198i · 🔴 sin ninguna vencida se dice, y un fallo no se lee como «no hay»', async () => {
  const bien = await montar({ 'GET /revisiones': { ...AGENDA, vencidas: grupo() } });
  assert.match(bien.texto(), /No tienes ninguna revisión vencida\./);
  const nada = await montar({ 'GET /revisiones': { ...AGENDA, vencidas: grupo(), esteMes: grupo(), proximas: grupo() } });
  assert.match(nada.texto(), /Aún no hay revisiones apuntadas/);
  let roto = true;
  const mal = await montar({ 'GET /revisiones': () => (roto ? { status: 500, cuerpo: { error: 'internal_error' } } : AGENDA) });
  assert.match(mal.texto(), /No se ha podido cargar lo que vence\./);
  assert.doesNotMatch(mal.texto(), /Aún no hay|No tienes ninguna/);
  roto = false;
  await mal.pulsar(mal.nodos().find((n) => n.tagName === 'BUTTON' && /Reintentar/.test(n.textContent)));
  assert.match(mal.texto(), /Nave norte/, '🔴 «Reintentar» no vuelve a pedir');
});

test('SCRUM-2198i · 🔴 con más de una página, «Ver más» trae el resto sin repetir y se va', async () => {
  const fila = (n) => conSuInstalacion(plan(n, n, '2027-05-01'), `Nave ${n}`);
  const p = await montar({
    'GET /revisiones': (u) => ({
      hoy: HOY, porPagina: 2, vencidas: grupo(), esteMes: grupo(),
      proximas: { total: 3, revisiones: /pagina=2/.test(u) ? [fila(3)] : [fila(1), fila(2)] },
    }),
  });
  await p.pulsar(p.cual('ver-mas'));
  assert.deepEqual(p.nodos().filter((n) => n.dataset && n.dataset.mant === 'abrir').map((n) => n.dataset.instalacion), ['1', '2', '3']);
  assert.equal(p.nodos().some((n) => n.dataset && n.dataset.mant === 'ver-mas' && n.parentNode), false, '🔴 «Ver más» sigue sin nada más que traer');
});

test('SCRUM-2198i · 🔴 en la ficha se cambia la fecha, se pausa y se reanuda, y cada cosa manda solo lo suyo', async () => {
  const p = await montar({ 'PUT /planes/11': (cuerpo) => ({ ...FICHA.plans[0], ...cuerpo }) });
  await p.pulsar(p.cual('abrir'));
  assert.match(p.texto(), /Nave norte.*Venció el 26\/12\/2026.*Cada 12 meses, máximo 14 meses entre una y otra\..*Última: 26\/12\/2025.*Detector del pasillo/);
  await p.pulsar(p.cual('cambiar-fecha'));
  p.campo('nextDueOn').value = '';
  await p.enviar();
  assert.match(p.texto(), /Pon la fecha de la próxima\./);
  assert.deepEqual(p.mandado, [], '🔴 manda una fecha vacía');
  p.campo('nextDueOn').value = '2099-01-15';
  await p.enviar();
  assert.match(p.texto(), /Vence el 15\/01\/2099/);
  await p.pulsar(p.cual('pausar'));
  assert.match(p.texto(), /En pausa.*No sale en «Lo que vence»\./);
  await p.pulsar(p.cual('reanudar'));
  assert.deepEqual(p.mandado, [
    ['PUT /admin/maintenance/planes/11', { nextDueOn: '2099-01-15' }],
    ['PUT /admin/maintenance/planes/11', { active: false }],
    ['PUT /admin/maintenance/planes/11', { active: true }],
  ]);
});

test('SCRUM-2198i · 🔴 añadir una revisión de serie hace antes la copia de la empresa y cuelga el plan de ella', async () => {
  const p = await montar({
    'POST /listas': { ...DE_SERIE[1], id: 9, version: 1 },
    'POST /planes': (c) => plan(14, 41, '2099-04-01', { checklistId: c.checklistId, title: 'Revisión trimestral de alarma' }),
  });
  await p.pulsar(p.cual('abrir'));
  await p.pulsar(p.cual('anadir-revision'));
  // La anual ya la tiene (lista 3): solo se ofrece la trimestral, que la empresa aún no ha copiado.
  assert.equal(p.campo('cual').value, 'serie:alarma_trimestral');
  await p.enviar();
  assert.match(p.texto(), /Pon la fecha de la última o la de la próxima\./);
  p.campo('lastDoneOn').value = '2026-12-01';
  await p.enviar();
  assert.deepEqual(p.mandado, [
    ['POST /admin/maintenance/listas', { clave: 'alarma_trimestral' }],
    ['POST /admin/maintenance/planes', { equipmentId: 41, checklistId: 9, lastDoneOn: '2026-12-01' }],
  ]);
  assert.match(p.texto(), /Revisión trimestral de alarma/);
});

test('SCRUM-2198i · 🔴 instalación nueva: pide cliente y nombre, y al guardarla se abre', async () => {
  const p = await montar({ 'POST /instalaciones': { ...FICHA, id: 41 } });
  await p.pulsar(p.cual('pestana-instalaciones'));
  assert.match(p.texto(), /Nave norte.*1 aparato/);
  await p.pulsar(p.cual('nueva-instalacion'));
  p.campo('name').value = 'Nave norte';
  await p.enviar();
  assert.match(p.texto(), /Elige un cliente\./);
  assert.deepEqual(p.mandado, [], '🔴 guarda sin cliente');
  const cliente = p.nodos().find((n) => n.id === 'mant-cliente');
  cliente.value = '5';
  cliente.disparar('change');
  await respirar();
  await p.enviar();
  const [[ruta, cuerpo]] = p.mandado;
  assert.equal(ruta, 'POST /admin/maintenance/instalaciones');
  assert.deepEqual([cuerpo.customerId, cuerpo.name, cuerpo.type, cuerpo.customerSiteId], [5, 'Nave norte', 'Alarma', null]);
  assert.equal(p.pedidas.at(-1), 'GET /admin/maintenance/instalaciones/41', '🔴 no abre la que se acaba de crear');
});

test('SCRUM-2198i · 🔴 si no se han leído los sitios, editar no borra el que tenía', async () => {
  const p = await montar({ 'GET /instalaciones/41': { ...FICHA, customerSiteId: 8 }, 'PUT /instalaciones/41': FICHA });
  await p.pulsar(p.cual('abrir'));
  const original = p.banco.ctx.apiRequest;
  p.banco.ctx.apiRequest = (u, o) => (/\/sites$/.test(u) ? Promise.reject(new Error('sin red')) : original(u, o));
  await p.pulsar(p.cual('editar-instalacion'));
  await p.enviar();
  assert.equal('customerSiteId' in p.mandado[0][1], false, '🔴 manda el sitio vacío sin haberlo leído');
});

test('SCRUM-2198i · 🔴 editar la lista: manda la versión que se tenía delante y cada punto con su id', async () => {
  const p = await montar({ 'PUT /listas/3': { ...MIA, version: 5 } });
  await p.pulsar(p.cual('pestana-listas'));
  assert.match(p.texto(), /Tus listas.*Mi anual.*De serie.*Ya tienes tu copia\..*Revisión trimestral de alarma/);
  await p.pulsar(p.cual('editar-lista'));
  await p.pulsar(p.cual('anadir-punto'));
  await p.enviar();
  assert.match(p.texto(), /Hay un punto sin escribir\. Escríbelo o quítalo\./);
  assert.deepEqual(p.mandado, [], '🔴 manda un punto vacío');
  const nuevo = p.nodos().find((n) => n.tagName === 'TEXTAREA' && n.value === '');
  nuevo.value = '  La tapa cierra ';
  await p.enviar();
  assert.deepEqual(p.mandado, [['PUT /admin/maintenance/listas/3', {
    version: 4, name: 'Mi anual', intervalMonths: 12, maxIntervalMonths: 14,
    items: [punto('a1', 'Central', 'La batería aguanta'), punto('propio-1', 'Central', 'La tapa cierra'), punto('a2', 'Detectores', 'Detecta y avisa', 'elemento')],
  }]]);
});

test('SCRUM-2198i · 🔴 si otra persona guardó antes (409), se explica, lo escrito sigue ahí y no se reintenta solo', async () => {
  const p = await montar({ 'PUT /listas/3': { status: 409, cuerpo: { error: 'version_conflict' } } });
  await p.pulsar(p.cual('pestana-listas'));
  await p.pulsar(p.cual('editar-lista'));
  p.campo('name').value = 'La mía de siempre';
  await p.enviar();
  assert.match(p.texto(), /Alguien ha cambiado esta lista mientras la editabas, y lo tuyo no se ha guardado\./);
  assert.equal(p.campo('name').value, 'La mía de siempre', '🔴 lo escrito se ha perdido');
  assert.equal(p.mandado.length, 1, '🔴 lo ha vuelto a mandar por su cuenta');
  const antes = p.pedidas.length;
  await p.pulsar(p.cual('cargar-la-de-ahora'));
  assert.deepEqual(p.pedidas.slice(antes), ['GET /admin/maintenance/listas']);
});

test('SCRUM-2198i · 🔴 con cambios sin guardar en la lista, cambiar de pestaña pregunta antes', async () => {
  const p = await montar();
  await p.pulsar(p.cual('pestana-listas'));
  await p.pulsar(p.cual('editar-lista'));
  await p.pulsar(p.cual('quitar-punto'));
  const preguntas = [];
  p.banco.ctx.confirm = (t) => { preguntas.push(t); return false; };
  await p.pulsar(p.cual('pestana-vence'));
  assert.deepEqual(preguntas, ['¿Salir sin guardar los cambios de la lista?']);
  assert.ok(p.campo('intervalMonths'), '🔴 se ha ido igual y se ha perdido lo escrito');
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/app.js', de: "me.maintenanceEnabled === true && (me.userRole || 'admin') === 'admin'", a: "me.maintenanceEnabled !== false && (me.userRole || 'admin') === 'admin'", cae: 'SCRUM-2198i · 🔴 el menú y la ruta: solo con el interruptor encendido y solo el administrador' },
  { fichero: 'public/dashboard/js/app.js', de: "if (!mantenimientosEncendidos) return renderView('home', options);", a: '', cae: 'SCRUM-2198i · 🔴 el menú y la ruta: solo con el interruptor encendido y solo el administrador' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "const tope = avisoDelTope(r, hoy);", a: "const tope = '';", cae: 'SCRUM-2198i · 🔴 al entrar se ve lo que vence: qué, dónde y cuándo, lo vencido primero y el tope avisado' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "window.uiErrorState(zona, textoDeError, () => cargar(zona, pedir, pintar, textoDeError));", a: "zona.replaceChildren(vacio(TEXTOS.nadaQueVenza));", cae: 'SCRUM-2198i · 🔴 sin ninguna vencida se dice, y un fallo no se lee como «no hay»' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (!quedan()) mas.remove();", a: '', cae: 'SCRUM-2198i · 🔴 con más de una página, «Ver más» trae el resto sin repetir y se va' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "guardar({ active: !p.active })", a: "guardar({ active: false })", cae: 'SCRUM-2198i · 🔴 en la ficha se cambia la fecha, se pausa y se reanuda, y cada cosa manda solo lo suyo' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (!v.lastDoneOn && !v.nextDueOn) return fallo(TEXTOS.faltaFecha, 'lastDoneOn');", a: '', cae: 'SCRUM-2198i · 🔴 añadir una revisión de serie hace antes la copia de la empresa y cuelga el plan de ella' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (cliente && !cliente.valor())", a: 'if (false)', cae: 'SCRUM-2198i · 🔴 instalación nueva: pide cliente y nombre, y al guardarla se abre' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (sitiosLeidos) cuerpo.customerSiteId', a: 'cuerpo.customerSiteId', cae: 'SCRUM-2198i · 🔴 si no se han leído los sitios, editar no borra el que tenía' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'JSON.stringify({ version: l.version,', a: 'JSON.stringify({ version: l.version + 1,', cae: 'SCRUM-2198i · 🔴 editar la lista: manda la versión que se tenía delante y cada punto con su id' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (!(err && err.status === 409)) throw err;', a: 'throw err;', cae: 'SCRUM-2198i · 🔴 si otra persona guardó antes (409), se explica, lo escrito sigue ahí y no se reintenta solo' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'hayCambios = () => tocada;', a: 'hayCambios = () => false;', cae: 'SCRUM-2198i · 🔴 con cambios sin guardar en la lista, cambiar de pestaña pregunta antes' },
];
