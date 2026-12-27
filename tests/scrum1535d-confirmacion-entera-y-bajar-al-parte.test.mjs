// SCRUM-1535d · dentro de las tablas de la ficha del trabajo, lo que se pregunta y se avisa se lee entero; y en «Partes por valorar», abrir
// un parte lleva la pantalla hasta él, y solo abrirlo.
//
// Medido a 390: «¿Emitir la factura de este parte?…» salía en un renglón de 501 px, cortada y encima de la fecha. Y el parte abierto quedaba
// debajo de la lista, fuera de la pantalla. El CSS se mira aquí por sus reglas; que se vea, medido en navegador (docs/master/SCRUM-1535.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: 'td :is([data-parte-cambiado], [data-parte-emision-confirmar]) { white-space: normal; }', a: 'td [data-parte-cambiado] { white-space: normal; }', cae: 'SCRUM-1535d ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo td .role-locked-note { white-space: normal; }', a: '', cae: 'SCRUM-1535d ①' },
  { fichero: 'public/dashboard/css/styles.css', de: ':not([hidden])) {\n    grid-template-areas:\n      "id     amount"\n      "client amount"\n      "date   date"\n      "status status"\n', a: ':not([hidden])) {\n    grid-template-areas:\n      "id     amount"\n      "client amount"\n      "date   status"\n', cae: 'SCRUM-1535d ①' },
  { fichero: 'public/dashboard/css/styles.css', de: 'tbody tr:has([data-parte-cambiado], [data-parte-emision-confirmar]:not([hidden]))', a: 'tbody tr:has([data-parte-cambiado], [data-parte-emision-confirmar])', cae: 'SCRUM-1535d ①' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "    if (typeof detalle.scrollIntoView === 'function') detalle.scrollIntoView({ block: 'nearest' });\n", a: '', cae: 'SCRUM-1535d ②' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: '    if (numero) numero.focus({ preventScroll: true });\n', a: '', cae: 'SCRUM-1535d ②' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: 'class="pov-parte-numero" tabindex="-1"', a: 'class="pov-parte-numero"', cae: 'SCRUM-1535d ②' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: 'function () { parteOficinaAbrir(p.id, lista, detalle, container, opts); }', a: 'function () { parteOficinaMarcarFila(lista, p.id); pintarParte(p.id, detalle, container, opts); }', cae: 'SCRUM-1535d ②' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: 'function abrirFila(id) { parteOficinaAbrir(id,', a: 'function abrirFila(id) { parteOficinaMarcarFila(lista, id); pintarParte(id,', cae: 'SCRUM-1535d ②' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: '    parteOficinaAbrir(id, lugares.sinFacturar, lugares.detalle, container, opts);\n', a: '    pintarParte(id, lugares.detalle, container, opts);\n', cae: 'SCRUM-1535d ②' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: 'pintarParte(actualizado.id, detalle, container, opts, actualizado);', a: 'pintarParte(actualizado.id, detalle, container, opts, actualizado); detalle.scrollIntoView({});', cae: 'SCRUM-1535d ③' },
];

test('SCRUM-1535d ① · en la fila del parte y en la del albarán, la pregunta y los avisos parten renglón y no tapan la fecha', () => {
  const css = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '[data-parte-emision-confirmar]' }).replace(/\s+/g, ' ');
  assert.match(css, /\.table th, \.table td \{ white-space: nowrap; \}/, '🔴 CIEGO: las celdas ya no heredan `nowrap`');
  assert.ok(css.includes('td :is([data-parte-cambiado], [data-parte-emision-confirmar]) { white-space: normal; }'), '🔴 la pregunta de emitir vuelve a salir en un renglón');
  assert.ok(css.includes('.detail-page--trabajo td .role-locked-note { white-space: normal; }'), '🔴 el aviso de «solo para administradores» se corta');
  const abierta = ':has([data-parte-cambiado], [data-parte-emision-confirmar]:not([hidden]))';
  const areas = css.split(`.table--cards-mobile tbody tr${abierta} { grid-template-areas:`)[1];
  assert.ok(areas, '🔴 en el móvil la fila no cambia, o cambia también con la pregunta cerrada');
  assert.match(areas, /^ "id amount" "client amount" "date date" "status status" "actions actions"; \}/, '🔴 la pregunta comparte renglón con la fecha y la tapa');
  assert.ok(css.includes(`td.cell-status${abierta} { justify-self: stretch;`), '🔴 la celda no usa el ancho del renglón');
});

/** «Partes por valorar» con dos partes por valorar y uno sin facturar. Apunta cada vez que la pantalla va al parte. */
async function oficina(opts) {
  const p = { idas: 0, focos: [] };
  const precios = { 21: null, 22: null, 23: 10 };
  const doc = (id) => ({
    id, jobId: 77, customerId: 5, clienteNombre: 'Los Olivos', numero: `PT-2026-0${id}`, obra: 'Garaje', estado: 'firmado', invoiceId: null, firmadoDia: '2026-12-03',
    lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Revisión', precioUnitario: precios[id], tipoIva: 21, importe: precios[id] }],
    sinValorar: precios[id] === null, total: precios[id], puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null },
  });
  const di = (c) => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => c, text: async () => JSON.stringify(c) });
  const fetch = async (url, o = {}) => {
    const r = String(url);
    const hay = [21, 22, 23].map(doc);
    if (/sin-facturar/.test(r)) return di({ partes: hay.filter((d) => !d.sinValorar), conPresupuesto: 0 });
    if (/pendientes/.test(r)) return di({ pendientes: hay.filter((d) => d.sinValorar), firmadosLeidos: 3 });
    const id = Number((/partes\/(\d+)/.exec(r) || [])[1]);
    if (o.method === 'PATCH') precios[id] = JSON.parse(o.body).precios[0].precioUnitario;
    return di(id ? doc(id) : {});
  };
  const b = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  b.ctx.appUserRole = 'admin';
  b.ctx.appDocumentoSuelto = 'factura';
  // Los nodos que salen de `innerHTML` no pasan por `createElement`: se vigilan al pedirlos.
  const { document } = b.ctx;
  const porId = document.getElementById.bind(document);
  document.getElementById = (id) => {
    const n = porId(id);
    if (id !== 'po-detalle' || !n || n.vigilado) return n;
    n.vigilado = true;
    n.scrollIntoView = () => { p.idas += 1; };
    const buscar = n.querySelector.bind(n);
    n.querySelector = (s) => { const x = buscar(s); if (x) x.focus = () => p.focos.push(x); return x; };
    return n;
  };
  const v = await pintarVista(b, 'renderPartesOficinaView', opts);
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && v.error.message}`);
  p.respirar = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); };
  await p.respirar();
  const con = (attr, valor) => todos(v.contenedor).find((n) => n.getAttribute && n.getAttribute(attr) === valor);
  p.pulsar = async (attr, valor) => { const n = con(attr, valor); assert.ok(n, `🔴 CIEGO: no encuentro ${attr}=${valor}`); n.click(); await p.respirar(); };
  p.nodos = () => todos(v.contenedor);
  p.con = con;
  return p;
}
const enElNumero = (p) => {
  const n = p.focos[p.focos.length - 1];
  return n ? [n.textContent, n.getAttribute('tabindex')] : null;
};

test('SCRUM-1535d ② · abrir un parte lleva la pantalla hasta él, con el foco en su número: desde las dos listas y al llegar con uno', async () => {
  const p = await oficina();
  assert.equal(p.idas, 0, '🔴 la pantalla se mueve sin abrir nada');
  await p.pulsar('data-po-parte', '22');
  assert.deepEqual([p.idas, enElNumero(p)], [1, ['PT-2026-022', '-1']]);
  await p.pulsar('data-po-pestana', 'facturar');
  assert.equal(p.idas, 1, '🔴 cambiar de pestaña mueve la pantalla');
  await p.pulsar('data-po-parte', '23');
  assert.deepEqual([p.idas, enElNumero(p)], [2, ['PT-2026-023', '-1']]);
  const q = await oficina({ parteId: 21 });
  assert.deepEqual([q.idas, enElNumero(q)], [1, ['PT-2026-021', '-1']]);
});

test('SCRUM-1535d ③ · guardar los precios y releer las listas no mueve la pantalla', async () => {
  const p = await oficina({ parteId: 21 });
  p.nodos().find((n) => n.tagName === 'INPUT' && n.className === 'po-col-precio').value = '50';
  p.con('data-po-guardar', '1').onclick();
  await p.respirar();
  assert.equal(p.con('data-po-parte', '22') && p.nodos().filter((n) => n.getAttribute && n.getAttribute('data-po-parte') === '21').length, 1, '🔴 CIEGO: las listas no se han releído');
  assert.equal(p.idas, 1, '🔴 la pantalla salta al guardar');
});
