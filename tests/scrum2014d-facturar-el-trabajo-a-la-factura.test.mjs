// tests/scrum2014d-facturar-el-trabajo-a-la-factura.test.mjs — SCRUM-2014d (S2), SOLO NAVEGACIÓN de pantalla
//
// S6, SCRUM-2014 c.23394 ①: en «Lo que falta», bajo «1.556,06 € aceptados y sin facturar», el botón «Facturar el
// trabajo» llevaba a la pestaña «Albaranes» («Aún no hay albaranes.»), no a la factura. Desde SCRUM-2014 (Pieza 1)
// la pestaña «Facturas» existe también sin facturas cuando ofrece «Factura del trabajo», y la Pieza 2 (2014c) le
// puso detrás la selección con «Abrir factura» y el editor. Ahí es adonde tiene que llevar.
//
// Lo que fija:
//   ① Con «Factura del trabajo» en la ficha (admin + facturación), «Facturar el trabajo» abre la pestaña «Facturas»
//     y pulsa ESE botón: sale su selección («¿Qué entra en la factura?» con «Abrir factura»), cargada de
//     `/admin/jobs/:id/facturable`. NADA se emite: ni un POST.
//   ② Sin «Factura del trabajo» (sin facturación, o el técnico) se queda el destino de antes: la pestaña
//     «Albaranes», sin abrir ninguna selección de factura.
// No toca el camino de emisión (regla 40): el botón se busca por su gancho (`data-emision-de-todo-el-trabajo`) y
// se pulsa; ni su veta, ni su pantalla, ni su emisor cambian.
//
// Se mide en el banco de vistas: la ficha REAL de `public/` con los scripts de `index.html`, doblando solo la red.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: "if (h.accion === 'facturar-el-trabajo') { // SCRUM-2014d · a la factura del trabajo",
    a: "if (h.accion === 'nunca') { // SCRUM-2014d · a la factura del trabajo",
    cae: 'SCRUM-2014d · ① con «Factura del trabajo», «Facturar el trabajo» abre la pestaña Facturas y su selección, sin emitir' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: '          facturaDelTrabajo.click();\n',
    a: '',
    cae: 'SCRUM-2014d · ① con «Factura del trabajo», «Facturar el trabajo» abre la pestaña Facturas y su selección, sin emitir' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: '          if (typeof abrirSeccionDeLaFicha === \'function\') abrirSeccionDeLaFicha(seccionFacturas);\n',
    a: '',
    cae: 'SCRUM-2014d · ① con «Factura del trabajo», «Facturar el trabajo» abre la pestaña Facturas y su selección, sin emitir' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: '        if (facturaDelTrabajo) {\n',
    a: '        {\n',
    cae: 'SCRUM-2014d · ② sin «Factura del trabajo», «Facturar el trabajo» sigue llevando a Albaranes' },
];

const texto = (n) => String((n && n.textContent) || '').trim();
const esperar = async (veces = 20) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const attr = (n, a) => (n && typeof n.getAttribute === 'function' ? n.getAttribute(a) : null);
const porDataset = (raiz, k, v) => todos(raiz).filter((n) => n.dataset && n.dataset[k] !== undefined && (v === undefined || n.dataset[k] === v));
const visible = (n) => { for (let x = n; x; x = x.parentNode) if (x.hidden) return false; return true; };

const FACTURABLE = () => ({
  partes: [{ id: 1, numero: 'PT-2026-020', fecha: '2026-12-11T08:00:00Z', nLineas: 1, seleccionable: true,
    lineas: [{ concept: 'Montaje', qty: 1, price: 40, tax: 0.21 }], base: 40, total: 48.4, ivaPorTipo: [{ tipo: 21, base: 40, cuota: 8.4 }] }],
  gastos: [],
  yaFacturadoDelTrabajo: { importe: 0, n: 0 },
});

async function ficha({ documentoSuelto = 'factura', rol = 'admin' } = {}) {
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async () => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({}), text: async () => '' }),
  };
  const banco = cargarDashboard(RAIZ, { red });
  // El trabajo del caso de S6 (el 112): presupuesto aceptado de 1.556,06 €, ninguna factura.
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-11T08:13:00Z', titulo: 'Reforma baño',
    customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: null, quote: null,
    albaranes: [], partes: [], notes: '', direccion: null, invoices: [], totalAceptado: 1556.06, totalCobrado: 0,
  };
  const llamadas = [];
  banco.ctx.apiRequest = async (u, opts = {}) => {
    llamadas.push({ u: String(u), metodo: opts.method || 'GET' });
    if (/\/admin\/jobs\/7\/facturable$/.test(u)) return structuredClone(FACTURABLE());
    if (/\/admin\/customers/.test(u)) return [{ id: 3, name: 'Sr. Ruiz' }];
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/merchant/.test(u)) return { id: 1, name: 'Taller', timezone: 'UTC', defaultCurrency: 'EUR' };
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    if (/\/admin\/providers/.test(u)) return [];
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: [] };
    if (/^\/admin\/jobs\/7$/.test(u)) return job;
    return {};
  };
  banco.ctx.appUserRole = rol;
  banco.ctx.appDocumentoSuelto = documentoSuelto;
  banco.ctx.appMerchantId = 1;
  banco.ctx.appState = banco.ctx.appState || {};
  banco.ctx.showToast = () => {};
  const r = await pintarVista(banco, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  const n = todos(r.contenedor);
  const hueco = n.find((x) => x.dataset && x.dataset.hueco === 'sin-facturar-nada');
  assert.ok(hueco, 'SUELO: «Lo que falta» lista «… aceptados y sin facturar» (el hueco del caso de S6)');
  const boton = todos(hueco).find((x) => /^button$/i.test(x.tagName || '') && texto(x) === 'Facturar el trabajo');
  assert.ok(boton, 'SUELO: el hueco lleva su botón «Facturar el trabajo»');
  const seccion = (clave) => n.find((x) => x.dataset && x.dataset.seccion === clave) || null;
  return { banco, r, llamadas, boton, seccion };
}

test('SCRUM-2014d · ① con «Factura del trabajo», «Facturar el trabajo» abre la pestaña Facturas y su selección, sin emitir', async () => {
  const f = await ficha();
  const facturas = f.seccion('facturas');
  const albaranes = f.seccion('albaranes');
  assert.ok(facturas && albaranes, 'SUELO: la ficha tiene las pestañas Facturas y Albaranes');
  // CONTROL POSITIVO: «Factura del trabajo» está en la pestaña Facturas (lo que el hueco tiene que alcanzar).
  assert.ok(todos(facturas).some((x) => attr(x, 'data-emision-de-todo-el-trabajo') === '1'), 'SUELO: «Factura del trabajo» vive en Facturas');
  assert.equal(porDataset(f.r.contenedor, 'facturaDelTrabajo', '7').length, 0, 'CIEGO: la selección ya estaba abierta antes de pulsar');
  f.boton.click();
  await esperar();
  const seleccion = porDataset(f.r.contenedor, 'facturaDelTrabajo', '7')[0];
  assert.ok(seleccion, '🔴 «Facturar el trabajo» no abre la factura del trabajo (S6: llevaba a Albaranes)');
  assert.ok(todos(seleccion).some((x) => /^button$/i.test(x.tagName || '') && texto(x) === 'Abrir factura'), 'es la selección de 2014c, con «Abrir factura»');
  assert.ok(f.llamadas.some((l) => l.metodo === 'GET' && /\/admin\/jobs\/7\/facturable$/.test(l.u)), 'cargada del trabajo (`/facturable`)');
  assert.ok(visible(facturas), 'la pestaña abierta es Facturas (a ella vuelve la ficha al salir de la factura)');
  assert.ok(!visible(albaranes), 'y no Albaranes');
  assert.equal(f.llamadas.filter((l) => l.metodo !== 'GET').length, 0, 'NADA se emite: navegar no escribe');
});

test('SCRUM-2014d · ② sin «Factura del trabajo», «Facturar el trabajo» sigue llevando a Albaranes', async () => {
  for (const caso of [{ documentoSuelto: 'no' }]) {
    const f = await ficha(caso);
    const facturas = f.seccion('facturas');
    assert.ok(!facturas || !todos(facturas).some((x) => attr(x, 'data-emision-de-todo-el-trabajo') === '1'), 'SUELO: sin facturación no hay «Factura del trabajo»');
    const albaranes = f.seccion('albaranes');
    assert.ok(albaranes, 'SUELO: la pestaña Albaranes existe');
    f.boton.click();
    await esperar();
    assert.ok(visible(albaranes), `🔴 con ${JSON.stringify(caso)}, «Facturar el trabajo» ya no lleva a Albaranes`);
    assert.equal(porDataset(f.r.contenedor, 'facturaDelTrabajo', '7').length, 0, 'no abre ninguna selección de factura');
    assert.equal(f.llamadas.filter((l) => /facturable$/.test(l.u)).length, 0, 'ni la pide');
    assert.equal(f.llamadas.filter((l) => l.metodo !== 'GET').length, 0, 'ni escribe nada');
  }
});
