// SCRUM-2198 · LA PANTALLA «MANTENIMIENTOS» EN EL BANCO: lo que comparten sus pruebas.
//
// Pone al mini-DOM lo que esta pantalla usa y él no trae (`after`, `select`, el foco, el diálogo) y contesta con la forma
// de `maintenance.routes.ts`. No filtra: lo que se comprueba es qué se le pide, que filtrar es cosa del servidor.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

export const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const HOY = '2026-12-27';
export const respirar = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); };
const visibles = (n, out = []) => { if (n.hidden) return out; out.push(n); for (const h of n.hijos) visibles(h, out); return out; };
export const plano = (n) => visibles(n).map((x) => x.textContent || '').join(' ').replace(/\s+/g, ' ').trim();
export const responder = (status, cuerpo) => ({
  ok: status < 400, status, headers: { get: () => 'application/json' },
  json: async () => structuredClone(cuerpo), blob: async () => ({}), text: async () => JSON.stringify(cuerpo),
});

export const plan = (id, equipmentId, nextDueOn, extra = {}) => ({
  id, customerId: 5, equipmentId, checklistId: 3, title: 'Revisión anual de alarma', intervalMonths: 12, maxIntervalMonths: 14,
  active: true, lastDoneOn: null, nextDueOn, limitOn: null, pastLimit: false, openVisit: null, ...extra,
});
export const instalacion = (id, name, extra = {}) => ({
  id, customerId: 5, customerSiteId: null, parentId: null, type: 'Alarma', name, location: 'Sótano', contractRef: null, externalRef: null,
  brand: null, modelName: null, serialNumber: null, installedOn: null, warrantyUntil: null, customerName: 'Los Olivos', site: null, ...extra,
});
/** Una fila de `/revisiones/buscar`. */
export const fila = (p, name, extra = {}) => ({
  ...p, estado: p.nextDueOn < HOY ? 'vencida' : 'mas_adelante', city: 'Getafe', address: 'C/ Mayor 3', technicians: [],
  installation: instalacion(p.equipmentId, name), ...extra,
});
const op = (valor, n, nombre = valor) => ({ valor, nombre, n });
export const OPCIONES = {
  estado: [op('pasa_del_maximo', 1), op('vencida', 2), op('a_punto', 1), op('mas_adelante', 3), op('en_pausa', 1)],
  clientes: [op('5', 4, 'Los Olivos'), op('6', 2, 'Bar Pepe')],
  poblaciones: [op('', 1), op('Getafe', 3), op('Leganés', 2)],
  listas: [op('3', 6, 'Revisión anual de alarma')],
  tecnicos: [op('0', 1), op('8', 2, 'Israel')],
  visita: [op('sin', 4), op('con', 2)],
};
export const agenda = (revisiones, extra = {}) => ({ hoy: HOY, porPagina: 200, total: revisiones.length, revisiones, opciones: OPCIONES, ...extra });

/** `contestar(metodo, ruta, cuerpo)` da `{ status, cuerpo }`, un cuerpo a secas, o nada (404). `ruta` va sin `/admin/maintenance`. */
export async function montar(contestar, { ancho = 1280, hash = '#mantenimientos' } = {}) {
  const pedidas = [];
  const mandado = [];
  const fetch = async (url, o = {}) => {
    const { pathname, search } = new URL(String(url), 'http://banco');
    const cual = `${String(o.method || 'GET').toUpperCase()} ${pathname}${search}`;
    pedidas.push(cual);
    if (o.body) mandado.push([cual, JSON.parse(o.body)]);
    const r = contestar(cual.split('?')[0].replace('/admin/maintenance', ''), search, o.body && JSON.parse(o.body));
    if (r === undefined) return responder(404, { error: 'not_found' });
    return r && r.status ? responder(r.status, r.cuerpo) : responder(200, r);
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  const { ctx } = banco;
  ctx.appUserRole = 'admin';
  ctx.appZonaDelNegocio = 'Europe/Madrid';
  ctx.innerWidth = ancho;
  ctx.location.hash = hash;
  ctx.history = { state: null, replaceState(estado, _t, donde) { ctx.history.state = estado; ctx.location.hash = donde; }, pushState(estado, _t, donde) { ctx.history.replaceState(estado, _t, donde); } };
  ctx.matchMedia = () => ({ matches: false, addEventListener() {} });
  // La espera entre teclas se cumple cuando lo dice la prueba, no el reloj.
  const esperas = new Map();
  const deVerdad = [ctx.setTimeout, ctx.clearTimeout];
  ctx.setTimeout = (fn, ms, ...x) => { if (ms !== 250) return deVerdad[0](fn, ms, ...x); const id = {}; esperas.set(id, fn); return id; };
  ctx.clearTimeout = (id) => { if (!esperas.delete(id)) deVerdad[1](id); };
  const foco = { nodo: null };
  const crear = ctx.document.createElement;
  ctx.document.createElement = (tag) => {
    const n = crear.call(ctx.document, tag);
    n.after = (...x) => n._colocarAdyacente('afterend', x, 'after');
    n.contains = (x) => todos(n).includes(x);
    n.select = () => {};
    n.focus = () => { foco.nodo = n; };
    n.offsetTop = 0;
    Object.defineProperty(n, 'nextElementSibling', { get: () => n.nextSibling, enumerable: false });
    if (n.tagName === 'DIALOG') { n.showModal = () => { n.open = true; }; n.close = () => { n.open = false; }; }
    return n;
  };
  const avisos = [];
  const abiertas = [];
  ctx.showToast = (t) => avisos.push(t);
  ctx.renderAppView = (v, o) => abiertas.push([v, o && o.jobId]);
  const v = await pintarVista(banco, 'renderMantenimientosView');
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && (v.error.stack || v.error)}`);
  await respirar();
  const nodos = () => [...new Set(todos(v.contenedor).concat(todos(ctx.document.body)))]; // la hoja del móvil cuelga del body
  const los = (accion) => nodos().filter((n) => n.dataset && n.dataset.mant === accion);
  const pulsar = async (n) => { assert.ok(n, '🔴 no está el botón'); n.click(); await respirar(); };
  const form = () => nodos().filter((n) => n.tagName === 'FORM').pop();
  const filtro = (clave) => nodos().find((n) => n.dataset && n.dataset.filtro === clave);
  const pasarEspera = async () => { const van = [...esperas.values()]; esperas.clear(); van.forEach((f) => f()); await respirar(); return van.length; };
  return {
    banco, ctx, pedidas, mandado, avisos, abiertas, foco, nodos, los, pulsar, form, filtro, pasarEspera,
    texto: () => plano(v.contenedor),
    cual: (accion) => los(accion)[0],
    campo: (nombre) => nodos().filter((n) => n.name === nombre).pop(),
    enviar: async () => { form().disparar('submit'); await respirar(); },
    hash: () => ctx.location.hash,
    ultima: () => decodeURIComponent(pedidas.at(-1).split('/admin/maintenance')[1]),
    opciones: () => nodos().filter((n) => n.className && /(^| )filtro__opcion( |$)/.test(n.className) && !n.hidden).map(plano),
    opcion: (texto) => nodos().find((n) => /(^| )filtro__opcion( |$)/.test(n.className || '') && plano(n).startsWith(texto)),
    quitarDe: (clave) => filtro(clave)._padre.hijos.find((h) => h.className === 'filtro__quitar'),
    tecla: async (n, key) => {
      let parada = false;
      for (const f of (n._oyentes.keydown || []).slice()) f({ key, target: n, preventDefault() { parada = true; } });
      await respirar();
      return parada;
    },
    escribir: async (n, texto) => { n.value = texto; n.disparar('input'); await respirar(); },
  };
}
