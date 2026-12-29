// tests/scrum2198as-excel.test.mjs — SCRUM-2198as · «Traer de un Excel»: lo que sacó el ensayo
//
// La pantalla de verdad contra la ruta de verdad, con tablas de mentira. Datos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { A, banco, cerrar, empezar, pedirCrudo, poner } from './_banco-cuotas-del-excel.mjs';
import { vigilarRed } from './_red-en-calma.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '(llevaSuNombre(estado, motivo) &&', a: '(false &&', cae: 'SCRUM-2198as X1' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '(llevaSuNombre(estado, motivo) &&', a: '(true &&', cae: 'SCRUM-2198as X1' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: "motivo === 'ya_existe' || motivo === 'duplicada", a: "motivo === 'duplicada", cae: 'SCRUM-2198as X1' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: "motivo !== 'cliente_no_encontrado'", a: 'false', cae: 'SCRUM-2198as X1' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: " || motivo === 'duplicada_en_el_fichero');", a: ');', cae: 'SCRUM-2198as X1' },
  { fichero: 'src/modules/maintenance/domain/leerInstalaciones.ts', de: "nombre: de('nombre', 'sitio', 'direccion')", a: "nombre: de('nombre')", cae: 'SCRUM-2198as X1' },
  { fichero: 'src/modules/maintenance/domain/leerInstalaciones.ts', de: "cliente: de('cliente', 'nif')", a: "cliente: de('nif', 'cliente')", cae: 'SCRUM-2198as X1' },
  { fichero: 'src/modules/maintenance/domain/leerInstalaciones.ts', de: 'filas[fila - 1]', a: 'filas[fila]', cae: 'SCRUM-2198as X1' },
  { fichero: 'src/modules/maintenance/domain/leerInstalaciones.ts', de: '.find((v) => !estaVacia(v))?.slice(0, TEXTO_MAX)', a: '.find((v) => v)?.slice(0, TEXTO_MAX)', cae: 'SCRUM-2198as X1' },
  { fichero: 'src/modules/maintenance/domain/leerInstalaciones.ts', de: '.find((v) => !estaVacia(v))?.slice(0, TEXTO_MAX)', a: '.find((v) => !estaVacia(v))', cae: 'SCRUM-2198as X1' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'no.nombre || no.cliente;', a: 'no.cliente;', cae: 'SCRUM-2198as X2' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'no.nombre || no.cliente;', a: 'no.nombre;', cae: 'SCRUM-2198as X2' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "no.cliente !== quien ? no.cliente : '';", a: "'';", cae: 'SCRUM-2198as X2' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "no.cliente !== quien ? no.cliente : '';", a: 'no.cliente;', cae: 'SCRUM-2198as X2' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "DE_CUOTA.includes(c.rol) && /^\\d+\\.\\d{1,2}$/.test(v)", a: 'false', cae: 'SCRUM-2198as X3' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "DE_CUOTA.includes(c.rol) && /^\\d+\\.\\d{1,2}$/.test(v)", a: '/^\\d+\\.\\d{1,2}$/.test(v)', cae: 'SCRUM-2198as X3' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "DE_CUOTA.includes(c.rol) && /^\\d+\\.\\d{1,2}$/.test(v)", a: "DE_CUOTA.includes(c.rol) && /^\\d+\\.\\d+$/.test(v)", cae: 'SCRUM-2198as X3' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '? enDia(v) : v));', a: '? v : v));', cae: 'SCRUM-2198as X3' },
];

test.beforeEach(empezar);
test.after(cerrar);
const visibles = (n, out = []) => { if (n.hidden) return out; out.push(n); for (const h of n.hijos) visibles(h, out); return out; };
const plano = (n) => visibles(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim();
const responder = (status, cuerpo) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => structuredClone(cuerpo), blob: async () => ({}), text: async () => JSON.stringify(cuerpo) });
const vistas = [];

async function traer(...lineas) {
  const vuelo = vigilarRed();
  const fetch = async (url, o = {}) => {
    const { pathname } = new URL(String(url), 'http://banco');
    if (!pathname.startsWith('/admin/maintenance')) return responder(200, []);
    if (/buscar$|instalaciones$/.test(pathname)) return responder(200, { hoy: '2026-12-28', total: 0, porPagina: 50, opciones: {}, revisiones: [], instalaciones: [] });
    const r = await pedirCrudo(String(o.method || 'GET').toUpperCase(), pathname, o.body);
    vistas.push(r.cuerpo);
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
  ctx.window.history = { pushState() {}, replaceState() {}, state: null };
  ctx.window.location.hash = '#mantenimientos';
  v = await pintarVista(b, 'renderMantenimientosView');
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && (v.error.stack || v.error)}`);
  await vuelo.enCalma();
  const nodos = () => visibles(v.contenedor);
  const pulsar = async (accion) => { const n = nodos().find((x) => x.dataset && (x.dataset.traer === accion || x.dataset.mant === accion)); assert.ok(n, `🔴 no está «${accion}»`); n.click(); await vuelo.enCalma(); };
  await pulsar('traer');
  const entrada = todos(v.contenedor).find((n) => n.tagName === 'INPUT' && n.type === 'file');
  entrada.files = [new TextEncoder().encode(lineas.join('\n'))];
  entrada.disparar('change');
  await vuelo.enCalma();
  return {
    pulsar, texto: () => plano(v.contenedor),
    con: (clase) => nodos().filter((n) => (n.className || '').split(' ').includes(clase)).map(plano),
    /** Las dos líneas de quién es una fila: la alarma y su cliente. */
    quienEs: (n) => { const f = nodos().find((x) => x.dataset && x.dataset.fila === String(n)); return ['traer-quien', 'traer-donde'].map((c) => visibles(f).filter((x) => x.className === c).map(plano).join()); },
  };
}
const LARGO = 'L'.repeat(400);
const EXCEL = ['Cliente;NIF;Dirección;Alarma', 'Bar Sol;12345678Z;Calle 1;Barra', 'Bar Sol;;Calle 1;Cocina', 'Bar Sol;;Calle 1;Cocina', 'Taller Olmo;;Calle 2;Nave', ';B47301213;Calle 3;s/n', ';;Calle 4;Almacén', `${LARGO};;;Fija`, 'Bar Sol;;;', 'Total;;;9'];

/** Las que ya estaban en YaQu: la fila que las trae se salta. */
function yaEstan() {
  ['12345678Z', 'B47301213'].forEach((nif, i) => { banco.T.customer[i].taxId = nif; });
  for (const [customerId, name] of [[1, 'Barra'], [2, 'Calle 3'], [1, 'Bar Sol']]) poner('equipment', { merchantId: A, customerId, type: 'Alarma', name, createdAt: new Date(0), updatedAt: new Date(0) });
}

test('SCRUM-2198as X1 · 🔴 una fila que no se crea dice cómo se llaman su alarma y su cliente; un total o un título, no', async () => {
  yaEstan();
  const p = await traer(...EXCEL);
  await p.pulsar('seguir');
  const { filas } = vistas.at(-1);
  assert.deepEqual(filas.map((f) => [f.fila, f.motivo, f.leida?.nombre, f.leida?.cliente]), [
    [1, 'cabecera', undefined, undefined],
    [2, 'ya_existe', 'Barra', 'Bar Sol'],
    [3, null, undefined, undefined], // esta se crea: ya lo dice lo que nace
    [4, 'duplicada_en_el_fichero', 'Cocina', 'Bar Sol'],
    [5, 'cliente_no_encontrado', undefined, undefined], // su cliente va en `clientesNoEncontrados`
    [6, 'ya_existe', 'Calle 3', 'B47301213'],
    [7, 'sin_cliente', 'Almacén', ''],
    [8, 'texto_demasiado_largo', 'Fija', 'L'.repeat(filas[7].leida.cliente.length)],
    [9, 'ya_existe', '', 'Bar Sol'],
    [10, 'fila_de_totales', undefined, undefined],
  ]);
  assert.ok(filas[7].leida.cliente.length < LARGO.length, '🔴 devuelve entero un texto que no cabe');
  assert.equal(banco.escrito.length, 0);
});

test('SCRUM-2198as X2 · 🔴 en la lista fila a fila se lee de qué alarma y de qué cliente es cada fila saltada', async () => {
  yaEstan();
  const p = await traer(...EXCEL);
  await p.pulsar('seguir');
  assert.deepEqual([2, 3, 4, 5, 7, 9, 10].map(p.quienEs), [['Barra', 'Bar Sol'], ['Cocina', 'Bar Sol · Calle 1'], ['Cocina', 'Bar Sol'], ['Taller Olmo', ''], ['Almacén', ''], ['Bar Sol', ''], ['', '']]);
});

test('SCRUM-2198as X3 · 🔴 en «Columnas» los importes van con coma y las fechas como se escriben aquí; lo que se lee, lo de siempre', async () => {
  const p = await traer('Cliente;Contrato;Cuota;Facturado hasta', 'Bar Sol;2.10;12.1;2026-06-30', 'Hotel Luna;C-2;1.210,50 €;30/06/2026', 'Bar Sol;C-3;1.250;', 'Bar Sol;C-4;45.05;');
  assert.deepEqual(p.con('traer-columna__muestras'), ['Bar Sol · Hotel Luna · Bar Sol', '2.10 · C-2 · C-3', '12,10 · 1.210,50 € · 1.250', '30/06/2026 · 30/06/2026']);
  assert.match(p.texto(), /¿Las cuotas llevan el IVA incluido\? Por ejemplo: 12,10 /);
  assert.equal(vistas.at(-1).columnas[2].muestras[0], '12.1', 'el servidor sigue diciendo lo que pone el archivo');
});
