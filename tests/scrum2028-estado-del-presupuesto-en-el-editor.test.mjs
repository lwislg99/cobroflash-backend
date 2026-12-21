// tests/scrum2028-estado-del-presupuesto-en-el-editor.test.mjs — SCRUM-2028
//
// LA VÍCTIMA: el profesional que acaba de pulsar «Generar presupuesto», cierra el aviso con «Seguir
// editando» y lee, en la columna «Estado del presupuesto», «Presupuesto #18 · DRAFT». La lista de
// Presupuestos dice «BORRADOR» del mismo presupuesto (hallazgo de la S6, 11-dic-2026, cuenta +qa).
//
// LA CAUSA: `setResult` (quotesView.js) pasaba el estado a mayúsculas por su cuenta —
// `(data.status || "draft").toUpperCase()`— en vez de leer de `quoteStatusMeta` (api.js), que es la
// etiqueta oficial que SCRUM-820 dejó en un solo sitio y que leen la lista, la ficha e Inicio.
//
// 🔴 LA TRAMPA DEL ARREGLO, y por qué hay un caso propio: la rama de «pendiente de aprobación» le
// pasaba a `setResult` el RÓTULO ya escrito («Pendiente de aprobación»), no el estado. Con la pieza
// oficial, un rótulo no es un estado y cae al respaldo «—». Cambiar sólo la píldora habría arreglado
// el borrador y roto la aprobación: por eso se mide el viaje entero con los dos estados que el
// servidor puede devolver al crear (`quotes.routes.ts`: `needsApproval ? 'pending_approval' : 'draft'`).
//
// Se mide en el DOM del banco con el editor de verdad montado y «Generar» pulsado (el patrón de
// SCRUM-1274), no buscando la forma en el fuente.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos, aceptarConfirmacionesDeEnvio } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Vuelve el volcado en mayúsculas: la píldora dice DRAFT.
    fichero: 'public/dashboard/js/quotesView.js',
    de: 'const meta = window.quoteStatusMeta(data.status || "draft");',
    a: 'const meta = { label: String(data.status || "draft").toUpperCase(), pillClass: "" };',
    cae: 'SCRUM-2028 · ① tras «Generar», el panel dice el estado con la etiqueta de la lista, no DRAFT',
  },
  { // La rama de aprobación vuelve a pasar el rótulo en vez del estado: cae a «—».
    fichero: 'public/dashboard/js/quotesView.js',
    de: 'status: pendingApproval ? "pending_approval" : "draft",',
    a: 'status: pendingApproval ? "Pendiente de aprobación" : "draft",',
    cae: 'SCRUM-2028 · ② si nace pendiente de aprobación, el panel lo dice y no se queda en «—»',
  },
];

const respirar = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const texto = (n) => String((n && n.textContent) || '').trim();
const CLIENTE = { id: 5, name: 'Ana Ruiz', email: 'a@x.es', phone: '34000111222', mobile: null };

/** La caja de estado y su píldora, leídas del DOM del editor. */
function panelDeEstado(contenedor) {
  const caja = todos(contenedor).find((n) => String(n.className || '').split(/\s+/).includes('quote-status-box'));
  const pildora = caja && todos(caja).find((n) => String(n.className || '').split(/\s+/).includes('status-pill'));
  return { caja, pildora };
}

/**
 * Monta el editor, elige cliente, pulsa «Generar» con el servidor contestando `estadoAlCrear` y
 * devuelve el banco y el contenedor. `envio` es la respuesta de `send-whatsapp`, si se pulsa.
 */
async function generar(estadoAlCrear, { envio = null } = {}) {
  const posts = [];
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url, opts) => {
      const u = String(url);
      const metodo = (opts && opts.method) || 'GET';
      let cuerpo = {};
      if (/\/admin\/customers/.test(u)) cuerpo = [CLIENTE];
      else if (/\/admin\/merchant$/.test(u)) cuerpo = { id: 1, name: 'Taller', defaultCurrency: 'EUR', clausulasPresupuesto: [] };
      else if (/\/quote\/create/.test(u) && metodo === 'POST') {
        posts.push(u);
        cuerpo = { id: 99, number: 18, status: estadoAlCrear };
      } else if (/\/send-whatsapp/.test(u) && metodo === 'POST') cuerpo = envio || { ok: true, sent: true };
      else if (/\/admin\/quotes\/\d+$/.test(u)) cuerpo = { id: 99, pdfUrl: '/pdf/99.pdf', customer: CLIENTE };
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '' };
    },
  };
  const b = cargarDashboard(RAIZ, { red });
  b.ctx.appMerchantId = 1;
  b.ctx.renderAppView = () => {};
  const LINEAS = { name: 'x', currency: 'EUR', lines: [{ concept: 'Alicatado', qty: 1, price: 100 }] };
  const r = await pintarVista(b, 'renderQuotesView', LINEAS);
  assert.equal(r.error, null, `SUELO: el editor no monta: ${r.error && r.error.message}`);
  await respirar();
  const n = todos(r.contenedor);
  const sel = n.find((x) => x.tagName === 'SELECT' && x.name === 'customer_id');
  assert.ok(sel, 'SUELO: no se encuentra el selector de cliente');
  if (!sel.value) { sel.value = String(CLIENTE.id); sel.disparar('change'); }
  const primaria = n.find((x) => x.tagName === 'BUTTON' && /^Generar/.test(texto(x)));
  assert.ok(primaria, 'SUELO: la pantalla no tiene «Generar»');
  primaria.disparar('click');
  await respirar(20);
  assert.equal(posts.length, 1, 'SUELO: «Generar» no ha llegado al POST /quote/create');
  return { b, contenedor: r.contenedor };
}

/** Lo que pinta la LISTA para el mismo estado: la referencia del ticket. */
async function pildoraDeLaLista(estado) {
  const uno = { id: 99, number: 18, status: estado, customerName: CLIENTE.name, total: '100.00',
    totalAmount: '100.00', currency: 'EUR', quoteNumber: 18, customer: CLIENTE.name,
    createdAt: '2026-12-11T08:12:00.000Z', updatedAt: '2026-12-11T08:12:00.000Z' };
  const banco = cargarDashboard(RAIZ, { datos: [uno] });
  const r = await pintarVista(banco, 'renderQuotesListView');
  assert.equal(r.error, null, `SUELO: la lista no monta: ${r.error && r.error.message}`);
  const p = todos(r.contenedor).find((x) => String(x.className || '').split(/\s+/).includes('status-pill'));
  assert.ok(p, 'CIEGO: la lista no pinta ninguna píldora con la que comparar');
  return { label: texto(p), clase: String(p.className) };
}

test('SCRUM-2028 · SUELO: antes de generar, el panel enseña su vacío y no una píldora', async () => {
  const b = cargarDashboard(RAIZ, { red: { fetch: async () => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => [], text: async () => '' }) } });
  const r = await pintarVista(b, 'renderQuotesView', { name: 'x', currency: 'EUR', lines: [] });
  assert.equal(r.error, null, `SUELO: el editor no monta: ${r.error && r.error.message}`);
  const { caja, pildora } = panelDeEstado(r.contenedor);
  assert.ok(caja, 'CIEGO: no encuentro `.quote-status-box` en el editor');
  assert.equal(pildora, undefined, 'SUELO: hay píldora sin haber generado nada');
});

test('SCRUM-2028 · ① tras «Generar», el panel dice el estado con la etiqueta de la lista, no DRAFT', async () => {
  const { contenedor } = await generar('draft');
  const { pildora } = panelDeEstado(contenedor);
  assert.ok(pildora, 'CIEGO: tras «Generar» el panel de estado no pinta píldora');
  const lista = await pildoraDeLaLista('draft');
  assert.notEqual(texto(pildora), 'DRAFT', '🔴 el panel «Estado del presupuesto» dice DRAFT en inglés');
  assert.equal(texto(pildora), lista.label,
    `🔴 el editor dice «${texto(pildora)}» y la lista «${lista.label}» del MISMO presupuesto`);
  assert.equal(String(pildora.className), lista.clase,
    '🔴 la píldora del editor no lleva la clase de la lista: mismo estado, otro color');
});

test('SCRUM-2028 · ② si nace pendiente de aprobación, el panel lo dice y no se queda en «—»', async () => {
  const { contenedor } = await generar('pending_approval');
  const { pildora } = panelDeEstado(contenedor);
  assert.ok(pildora, 'CIEGO: tras «Generar» el panel de estado no pinta píldora');
  const lista = await pildoraDeLaLista('pending_approval');
  assert.equal(lista.label, 'Pendiente de aprobación', 'SUELO: la lista ya no dice «Pendiente de aprobación»');
  assert.equal(texto(pildora), lista.label,
    `🔴 el editor dice «${texto(pildora)}» de un presupuesto pendiente de aprobación; la lista, «${lista.label}»`);
  assert.equal(String(pildora.className), lista.clase, '🔴 la píldora de aprobación no lleva la clase de la lista');
});

test('SCRUM-2028 · ③ tras enviarlo por WhatsApp, el panel dice «Enviado» como la lista, no SENT', async () => {
  const { b } = await generar('draft');
  aceptarConfirmacionesDeEnvio(b.ctx);
  const boton = todos(b.ctx.document.body).find((x) => x.tagName === 'BUTTON' && texto(x) === 'Enviar por WhatsApp');
  assert.ok(boton, 'CIEGO: la hoja de «presupuesto creado» no ofrece «Enviar por WhatsApp»');
  boton.disparar('click');
  await respirar(30);
  const { pildora } = panelDeEstado(b.ctx.document.body);
  assert.ok(pildora, 'CIEGO: tras el envío el panel de estado no pinta píldora');
  const lista = await pildoraDeLaLista('sent');
  assert.notEqual(texto(pildora), 'SENT', '🔴 el panel dice SENT en inglés tras el envío');
  assert.equal(texto(pildora), lista.label, `🔴 el editor dice «${texto(pildora)}»; la lista, «${lista.label}»`);
});
