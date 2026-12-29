// tests/scrum2198au-excel.test.mjs — SCRUM-2198au
//
// Traer instalaciones de un Excel cuando hay varias listas de revisión del mismo plazo: la pantalla pregunta con cuál, manda la
// respuesta al analizar y al ejecutar, y hasta entonces no deja crear. Pulsando y contra la ruta de VERDAD. Datos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { A, banco, cerrar, empezar, pedirCrudo, poner } from './_banco-cuotas-del-excel.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { vigilarRed } from './_red-en-calma.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if (sinLista) crear.disabled = true;', a: '', cae: 'SCRUM-2198au X1' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'zona.append(...deLista.map(preguntaDeLista));', a: '', cae: 'SCRUM-2198au X1' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '...(listaDe.size > 0 && { listas:', a: '...(false && { listas:', cae: 'SCRUM-2198au X1' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '          listaDe.set(m, suya);\n', a: '          listaDe = new Map([[m, suya]]);\n', cae: 'SCRUM-2198au X2' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '            listaDe = antes;\n', a: '', cae: 'SCRUM-2198au X3' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '            q.marcar(elegida);\n            if (!(err', a: '            if (!(err', cae: 'SCRUM-2198au X3' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '        listaDe = new Map();\n        deCuota', a: '        deCuota', cae: 'SCRUM-2198au X3' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '...(listaDe.size > 0 && { listas:', a: '...({ listas:', cae: 'SCRUM-2198au X4' },
];

test.beforeEach(empezar);
test.after(cerrar);
const visibles = (n, out = []) => { if (n.hidden) return out; out.push(n); for (const h of n.hijos) visibles(h, out); return out; };
const plano = (n) => visibles(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim();
const responder = (status, cuerpo) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => structuredClone(cuerpo), blob: async () => ({}), text: async () => JSON.stringify(cuerpo) });

/** «Traer de un Excel», abierto. Con `p.falla`, analizar contesta un 500. */
async function montar() {
  const vuelo = vigilarRed();
  const p = { falla: false, pedidas: [] };
  const fetch = async (url, o = {}) => {
    const { pathname } = new URL(String(url), 'http://banco');
    const metodo = String(o.method || 'GET').toUpperCase();
    if (!pathname.startsWith('/admin/maintenance')) return responder(200, []);
    if (pathname.endsWith('/revisiones/buscar')) return responder(200, { hoy: '2026-12-28', total: 0, porPagina: 50, opciones: {}, revisiones: [] });
    p.pedidas.push([`${metodo} ${pathname.replace('/admin/maintenance', '')}`, o.body ? JSON.parse(o.body) : null]);
    if (p.falla) return responder(500, { error: 'internal_error' });
    const r = await pedirCrudo(metodo, pathname, o.body);
    return responder(r.status, r.cuerpo);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch: vuelo.vigilar(fetch), navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  const { ctx } = b;
  ctx.appUserRole = 'admin';
  ctx.appZonaDelNegocio = 'Europe/Madrid';
  ctx.FileReader = class { readAsArrayBuffer(f) { this.result = f; this.onload(); } };
  const crear = ctx.document.createElement.bind(ctx.document);
  let v = { contenedor: null };
  ctx.document.createElement = (etiqueta) => { // lo del navegador que el banco no trae y esta pantalla usa
    const n = crear(etiqueta);
    const sube = (x, tope) => { while (x && x !== tope) x = x._padre; return Boolean(x); };
    n.select ??= () => {};
    n.before ??= (nuevo) => n._padre.insertBefore(nuevo, n);
    n.contains ??= (otro) => sube(otro, n);
    if (!('isConnected' in n)) Object.defineProperty(n, 'isConnected', { get: () => sube(n, v.contenedor) || sube(n, ctx.document.body) });
    return n;
  };
  const pila = [null];
  ctx.window.history = { pushState: (s) => { pila.push(s); }, replaceState() {}, get state() { return pila.at(-1); } };
  ctx.window.location.hash = '#mantenimientos';
  v = await pintarVista(b, 'renderMantenimientosView');
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && (v.error.stack || v.error)}`);
  await vuelo.enCalma();
  const nodos = () => visibles(v.contenedor);
  const cual = (accion) => nodos().find((n) => n.dataset && (n.dataset.traer === accion || n.dataset.mant === accion));
  const radios = (meses) => nodos().filter((n) => n.tagName === 'INPUT' && n.type === 'radio' && n.name === `traer-lista-${meses}`);
  Object.assign(p, {
    cual, radios, texto: () => plano(v.contenedor),
    async pulsar(accion) { const n = cual(accion); assert.ok(n, `🔴 no está el botón «${accion}»`); assert.ok(!n.disabled, `🔴 «${accion}» no se puede pulsar`); n.click(); await vuelo.enCalma(); },
    async elegir(...filas) {
      const entrada = todos(v.contenedor).find((n) => n.tagName === 'INPUT' && n.type === 'file');
      entrada.files = [new TextEncoder().encode(filas.join('\n'))];
      entrada.disparar('change');
      await vuelo.enCalma();
      await p.pulsar('seguir');
    },
    async contestar(meses, id) {
      const r = radios(meses).find((x) => x.value === String(id));
      assert.ok(r, `🔴 no se ofrece la lista ${id}`);
      for (const x of radios(meses)) x.checked = x === r; // como un grupo de radios de verdad
      r.disparar('change');
      await vuelo.enCalma();
    },
    marcada: (meses) => radios(meses).find((r) => r.checked)?.value ?? null,
  });
  await p.pulsar('traer');
  return p;
}
const propia = (id, name, intervalMonths) => poner('maintenanceChecklist', { id, merchantId: A, name, intervalMonths, maxIntervalMonths: null, standardRef: null });
const CABECERA = 'Cliente;Alarma;Última revisión;Meses';

test('SCRUM-2198au X1 · 🔴 con dos listas del mismo plazo pregunta con cuál, no deja crear sin contestar, y crea con la elegida', async () => {
  propia(31, 'La mía', 12);
  const p = await montar();
  await p.elegir(CABECERA, 'Bar Sol;Barra;15/03/2026;12', 'Bar Sol;Nave;15/03/2026;12');
  assert.match(p.texto(), /Antes, elige la lista de revisión\./);
  assert.match(p.texto(), /¿Con qué lista haces la revisión de cada 12 meses\? .*Anual.*La mía.*Vale para 2 filas\./);
  assert.deepEqual([p.marcada(12), p.cual('crear').disabled], [null, true], '🔴 elige YaQu, o deja crear sin saber con cuál');
  await p.contestar(12, 31);
  assert.deepEqual(p.pedidas.at(-1)[1].listas, [{ meses: 12, checklistId: 31 }]);
  assert.deepEqual([p.marcada(12), p.cual('crear').disabled], ['31', false]);
  assert.doesNotMatch(p.texto(), /Antes, elige/);
  await p.contestar(12, 21); // y se puede cambiar de idea
  await p.contestar(12, 31);
  await p.pulsar('crear');
  const [ruta, cuerpo] = p.pedidas.findLast(([r]) => r === 'POST /import/ejecutar');
  assert.deepEqual([ruta, cuerpo.listas], ['POST /import/ejecutar', [{ meses: 12, checklistId: 31 }]]);
  assert.match(p.texto(), /Se han creado 2 instalaciones/);
  assert.deepEqual(banco.T.maintenancePlan.map((x) => x.checklistId), [31, 31]);
});

test('SCRUM-2198au X2 · una pregunta por plazo: contestar la segunda no borra la primera', async () => {
  propia(31, 'La mía', 12);
  propia(32, 'Trimestral mía', 3);
  propia(33, 'Mensual A', 1);
  propia(34, 'Mensual B', 1);
  const p = await montar();
  await p.elegir(CABECERA, 'Bar Sol;Barra;15/03/2026;12', 'Bar Sol;Nave;15/03/2026;3', 'Bar Sol;Local;15/03/2026;1');
  assert.match(p.texto(), /¿Con qué lista haces la revisión de cada mes\?.*Vale para 1 fila\./);
  await p.contestar(12, 31);
  await p.contestar(3, 22);
  assert.equal(p.cual('crear').disabled, true);
  await p.contestar(1, 34);
  assert.deepEqual([p.marcada(12), p.marcada(3), p.marcada(1), p.cual('crear').disabled], ['31', '22', '34', false]);
  await p.pulsar('crear');
  assert.deepEqual(banco.T.maintenancePlan.map((x) => x.checklistId).sort(), [22, 31, 34]);
});

test('SCRUM-2198au X3 · 🔴 si no se puede comprobar, la respuesta se queda como estaba; y otro archivo empieza sin contestar', async () => {
  propia(31, 'La mía', 12);
  const p = await montar();
  await p.elegir(CABECERA, 'Bar Sol;Barra;15/03/2026;12');
  p.falla = true;
  await p.contestar(12, 31);
  assert.match(p.texto(), /No se han podido comprobar las filas/);
  assert.deepEqual([p.marcada(12), p.cual('crear').disabled], [null, true], '🔴 parece contestada y el servidor no lo sabe');
  p.falla = false;
  await p.pulsar('columnas');
  await p.pulsar('seguir');
  assert.equal('listas' in p.pedidas.at(-1)[1], false, '🔴 manda una respuesta que no se ve');
  await p.contestar(12, 31);
  await p.pulsar('columnas');
  await p.pulsar('otro');
  await p.elegir(CABECERA, 'Bar Sol;Nave;15/03/2026;12');
  assert.deepEqual([p.marcada(12), p.cual('crear').disabled], [null, true], '🔴 arrastra lo contestado para otro archivo');
});

test('SCRUM-2198au X4 · con una sola lista de ese plazo no se pregunta y se manda lo de siempre', async () => {
  const p = await montar();
  await p.elegir(CABECERA, 'Bar Sol;Barra;15/03/2026;12');
  assert.doesNotMatch(p.texto(), /con qué lista|elige la lista/i);
  assert.equal('listas' in p.pedidas.at(-1)[1], false);
  await p.pulsar('crear');
  assert.deepEqual(banco.T.maintenancePlan.map((x) => x.checklistId), [21]);
});
