// tests/scrum2190e-sin-copiar-ni-reintentar.test.mjs — SCRUM-2190e
//
// Una factura anulada, o rectificada por el importe entero, ya no se cobra: el servidor rechaza el reenvío (409) y
// su página de pago contesta 404. Debajo de «ya no hay nada que cobrar» seguían «Copiar enlace» (una página muerta)
// y «Reintentar WhatsApp» (el mismo rechazo). Se quitan los dos y se queda «Enviar por email» (SCRUM-2190 c.24762).
// Se pulsa de verdad en las dos pantallas que reenvían una factura: su ficha y la del trabajo.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FRASE = 'Esta factura está anulada: ya no hay nada que cobrar.';
const COPIAR = '📋 Copiar enlace';
const CORREO = '✉️ Enviar por email';
const REINTENTAR = '↻ Reintentar WhatsApp';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/api.js', de: "['invoice_annulled', 'invoice_rectified'].includes(rechazo && rechazo.error)", a: "['invoice_annulled'].includes(rechazo && rechazo.error)",
    cae: 'SCRUM-2190e · 🔴 ficha de la factura: anulada o rectificada entera, solo queda el correo' },
  { fichero: 'public/dashboard/js/api.js', de: 'if (link && !yaNoSeCobra) {', a: 'if (link) {',
    cae: 'SCRUM-2190e · 🔴 ficha de la factura: anulada o rectificada entera, solo queda el correo' },
  { fichero: 'public/dashboard/js/api.js', de: 'if (onRetry && !yaNoSeCobra) {', a: 'if (onRetry) {',
    cae: 'SCRUM-2190e · 🔴 ficha de la factura: anulada o rectificada entera, solo queda el correo' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: 'rechazo: data, // SCRUM-2190e', a: '// SCRUM-2190e',
    cae: 'SCRUM-2190e · 🔴 ficha de la factura: anulada o rectificada entera, solo queda el correo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'invWaFallback(inv, e?.data?.pay_token, () => wa.click(), e?.data);', a: 'invWaFallback(inv, e?.data?.pay_token, () => wa.click());',
    cae: 'SCRUM-2190e · 🔴 ficha del trabajo: anulada o rectificada entera, solo queda el correo' },
];

const esperar = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const respuesta = (status, cuerpo) => ({
  ok: status < 400, status, statusText: String(status), headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo), blob: async () => ({}),
});
const CLIENTE = { id: 5, name: 'Cliente Ejemplo', phone: '34000000001', mobile: null, email: 'cliente@ejemplo.invalid', tieneNumeroDeContacto: true, notes: null };
const FACTURA = {
  id: 7, number: 'F-7', status: 'pending', type: 'F1', total: 121, currency: 'EUR', createdAt: '2026-11-21T10:00:00.000Z', paidAt: null,
  chargeId: 70, payToken: 'tok7', customer: CLIENTE, lines: [{ concept: 'Punto de luz', qty: 1, price: 100, tax: 0.21 }], rectifiedBy: [],
  stageLabel: null, rectifiesId: null, envioDocumento: null, estadoDelCobro: 'pending',
};
const TRABAJO = {
  id: 9, status: 'en_curso', createdAt: '2026-11-20T09:00:00Z', titulo: 'Caldera', customer: CLIENTE, asignados: [], operario: null, gastos: [],
  notes: '', albaranes: [], partes: [], quote: null, direccion: null, totalAceptado: 121, totalCobrado: 0, estadoCobro: 'Pendiente',
  tipoOperacion: 'OPERACIONES_SUELTAS', invoices: [FACTURA],
};
const PANTALLAS = {
  factura: ['renderInvoiceDetailView', 7, FACTURA, 'Enviar por WhatsApp'],
  trabajo: ['renderJobDetailView', 9, TRABAJO, 'Reenviar por WhatsApp'],
};

/** Reenvía la factura desde `pantalla`, el servidor contesta `fallo` y se devuelven los botones de la barra de respaldo. */
async function reenviar(pantalla, fallo) {
  const [vista, id, datos, rotulo] = PANTALLAS[pantalla];
  const llamadas = [];
  const banco = cargarDashboard(RAIZ, { red: { fetch: async (url, o = {}) => {
    if (String(o.method || 'GET').toUpperCase() === 'GET') return respuesta(200, /\/admin\/(invoices\/7|jobs\/9)$/.test(String(url)) ? datos : []);
    llamadas.push(String(url));
    return fallo();
  } } });
  const { ctx } = banco;
  ctx.appModoEmision = 'fiscal';
  ctx.appUserRole = 'admin';
  ctx.renderAppView = () => {};
  ctx.confirmarEnvio = async () => true;
  const v = await pintarVista(banco, vista, id);
  assert.ok(!v.error, `🔴 SUELO: ${vista} no monta: ${v.error && v.error.message}`);
  const busca = () => todos(ctx.document.body).concat(todos(v.contenedor)).find((n) => n.tagName === 'BUTTON' && String(n.textContent).trim() === rotulo);
  if (!busca()) todos(v.contenedor).filter((n) => /overflow-trigger/.test(String(n.className))).forEach((n) => n.click());
  await esperar();
  assert.ok(busca(), `🔴 CIEGO: ${vista} no ofrece «${rotulo}»`);
  busca().click();
  await esperar();
  assert.ok(llamadas.length === 1 && llamadas[0].endsWith('/resend-whatsapp'), `🔴 CIEGO: no llamó a resend-whatsapp (${llamadas})`);
  const barras = todos(v.contenedor).filter((n) => String(n.className) === 'wa-fallback-bar');
  assert.equal(barras.length, 1, '🔴 CIEGO: tiene que haber una barra de respaldo');
  return todos(barras[0]).filter((n) => n.tagName === 'BUTTON').map((n) => String(n.textContent));
}

const rechaza = (error) => async () => respuesta(409, { ok: false, error, message: FRASE });
const soloCorreo = async (pantalla) => {
  for (const motivo of ['invoice_annulled', 'invoice_rectified']) assert.deepEqual(await reenviar(pantalla, rechaza(motivo)), [CORREO], `🔴 ${motivo}`);
};
const lasTres = async (pantalla) => {
  for (const [caso, fallo] of [
    ['sin teléfono', async () => respuesta(400, { ok: false, error: 'customer_missing_phone', message: 'Sin teléfono.' })],
    ['no salió', async () => respuesta(200, { ok: true, sent: false, message: 'No salió' })],
    ['500', async () => respuesta(500, { error: 'internal_error' })],
    ['sin red', async () => { throw new TypeError('Failed to fetch'); }],
  ]) assert.deepEqual(await reenviar(pantalla, fallo), [COPIAR, CORREO, REINTENTAR], `🔴 ${caso}: la barra ha cambiado`);
};

test('SCRUM-2190e · 🔴 ficha de la factura: anulada o rectificada entera, solo queda el correo', () => soloCorreo('factura'));
test('SCRUM-2190e · 🔴 ficha del trabajo: anulada o rectificada entera, solo queda el correo', () => soloCorreo('trabajo'));
test('SCRUM-2190e · CONTROL ficha de la factura: con cualquier otro fallo, las tres salidas de siempre', () => lasTres('factura'));
test('SCRUM-2190e · CONTROL ficha del trabajo: con cualquier otro fallo, las tres salidas de siempre', () => lasTres('trabajo'));
