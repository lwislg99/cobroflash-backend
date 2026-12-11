// tests/scrum2014e-facturas-vacia.test.mjs — SCRUM-2014e (S2), el ESTADO VACÍO de la pestaña «Facturas» de un trabajo
//
// S6, SCRUM-2014 c.23394 ③: un trabajo sin facturas abría la pestaña «Facturas» con el botón «Factura del trabajo» y
// nada más: ni un texto. «Partes» y «Albaranes» sí lo decían («Aún no hay partes.», «Aún no hay albaranes.», N7).
// El vacío faltaba a propósito hasta tener un texto firmado (canon de SCRUM-823): «Aún no hay facturas.», firmado por
// el orquestador por delegación del fundador en SCRUM-1656 c.23448.
//
// Lo que fija:
//   ① Sin facturas y con «Factura del trabajo»: la sección dice «Aún no hay facturas.», DEBAJO de la barra del botón.
//   ② Con una factura: la lista, y ni rastro del vacío (un vacío que miente es peor que ninguno).
//   ③ Sin facturas y sin «Factura del trabajo» (sin facturación): sigue sin haber sección; el vacío no la crea.
// No toca el camino de emisión (regla 40): solo pinta un párrafo en la sección.
//
// Se mide en el banco de vistas: la ficha REAL de `public/` con los scripts de `index.html`, doblando solo la red.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const VACIO = 'Aún no hay facturas.';

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: '    else factSec.appendChild(parrafoVacioDeSeccion(ROTULOS_PARTES.vacioFacturas));\n',
    a: '',
    cae: 'SCRUM-2014e · ① sin facturas y con «Factura del trabajo», la pestaña dice «Aún no hay facturas.» bajo la barra' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: "  vacioFacturas: 'Aún no hay facturas.',",
    a: "  vacioFacturas: 'No hay facturas.',",
    cae: 'SCRUM-2014e · ① sin facturas y con «Factura del trabajo», la pestaña dice «Aún no hay facturas.» bajo la barra' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: '    else factSec.appendChild(parrafoVacioDeSeccion(ROTULOS_PARTES.vacioFacturas));\n',
    a: '    factSec.appendChild(parrafoVacioDeSeccion(ROTULOS_PARTES.vacioFacturas));\n',
    cae: 'SCRUM-2014e · ② con una factura, sale la lista y NO el vacío' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: '  if (lista || facturaTrabajoBtn) {\n',
    a: '  if (true) {\n',
    cae: 'SCRUM-2014e · ③ sin facturas ni «Factura del trabajo», no hay sección Facturas (el vacío no la crea)' },
];

const texto = (n) => String((n && n.textContent) || '').trim();
const esperar = async (veces = 20) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const attr = (n, a) => (n && typeof n.getAttribute === 'function' ? n.getAttribute(a) : null);
const esClase = (n, c) => String((n && n.className) || '').split(/\s+/).includes(c);

const FACTURA = { id: 501, number: 'F260099', status: 'sent', createdAt: '2026-12-11T09:00:00Z', total: 121, currency: 'EUR', type: 'FULL' };

async function ficha({ documentoSuelto = 'factura', rol = 'admin', invoices = [] } = {}) {
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async () => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({}), text: async () => '' }),
  };
  const banco = cargarDashboard(RAIZ, { red });
  // El trabajo del caso de S6 (el 112): presupuesto aceptado, ninguna factura (salvo que el caso la ponga).
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-11T08:13:00Z', titulo: 'Reforma baño',
    customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: null, quote: null,
    albaranes: [], partes: [], notes: '', direccion: null, invoices, totalAceptado: 1556.06, totalCobrado: 0,
  };
  const llamadas = [];
  banco.ctx.apiRequest = async (u, opts = {}) => {
    llamadas.push({ u: String(u), metodo: opts.method || 'GET' });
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
  const seccion = (clave) => n.find((x) => x.dataset && x.dataset.seccion === clave) || null;
  // CONTROL POSITIVO del instrumento: el vacío hermano de Albaranes SÍ se ve en este banco.
  const albaranes = seccion('albaranes');
  assert.ok(albaranes && todos(albaranes).some((x) => x.tagName === 'P' && texto(x) === 'Aún no hay albaranes.'),
    'SUELO: el banco ve el vacío de Albaranes (si no, no ve párrafos y el rojo de abajo no diría nada)');
  return { r, llamadas, seccion };
}

const vaciosEn = (raiz) => todos(raiz).filter((x) => x.tagName === 'P' && texto(x) === VACIO);

test('SCRUM-2014e · ① sin facturas y con «Factura del trabajo», la pestaña dice «Aún no hay facturas.» bajo la barra', async () => {
  const f = await ficha();
  const facturas = f.seccion('facturas');
  assert.ok(facturas, 'SUELO: con «Factura del trabajo» la sección Facturas existe sin facturas (Pieza 1)');
  const hijos = [...facturas.children];
  const iBarra = hijos.findIndex((x) => esClase(x, 'facturas-trabajo-barra'));
  assert.ok(iBarra >= 0 && todos(hijos[iBarra]).some((x) => attr(x, 'data-emision-de-todo-el-trabajo') === '1'),
    'SUELO: la barra lleva «Factura del trabajo»');
  const vacios = vaciosEn(facturas);
  assert.equal(vacios.length, 1, `🔴 la pestaña Facturas vacía no dice «${VACIO}» (S6, c.23394 ③)`);
  assert.equal(hijos.indexOf(vacios[0]), iBarra + 1, 'va justo DEBAJO de la barra del botón');
  assert.ok(!todos(facturas).some((x) => esClase(x, 'job-doc-list')), 'y no hay lista vacía');
  assert.equal(vaciosEn(f.r.contenedor).length, 1, 'el texto sale una sola vez en la ficha');
  assert.equal(f.llamadas.filter((l) => l.metodo !== 'GET').length, 0, 'pintar no escribe');
});

test('SCRUM-2014e · ② con una factura, sale la lista y NO el vacío', async () => {
  const f = await ficha({ invoices: [FACTURA] });
  const facturas = f.seccion('facturas');
  assert.ok(facturas, 'SUELO: la sección Facturas existe');
  // (El mini-DOM no agrega `textContent`: el número se busca en el nodo que lo lleva, dentro de la lista.)
  const lista = todos(facturas).find((x) => esClase(x, 'job-doc-list'));
  assert.ok(lista && todos(lista).some((x) => texto(x).includes('F260099')), 'SUELO: la lista enseña la factura');
  assert.equal(vaciosEn(f.r.contenedor).length, 0, `🔴 con una factura, la ficha dice «${VACIO}»`);
});

test('SCRUM-2014e · ③ sin facturas ni «Factura del trabajo», no hay sección Facturas (el vacío no la crea)', async () => {
  const f = await ficha({ documentoSuelto: 'no' });
  const facturas = f.seccion('facturas');
  assert.equal(facturas, null, '🔴 sin facturas ni botón, aparece una sección Facturas (SCRUM-319: solo con lista o botón)');
  assert.equal(vaciosEn(f.r.contenedor).length, 0, `ni el texto «${VACIO}» suelto`);
});
