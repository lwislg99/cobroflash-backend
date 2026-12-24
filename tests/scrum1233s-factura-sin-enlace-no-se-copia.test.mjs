// tests/scrum1233s-factura-sin-enlace-no-se-copia.test.mjs — SCRUM-1233s (S2)
//
// Sin enlace de pago, «Copiar enlace» de la ficha de la factura copiaba la portada de yaqu.app, y el
// profesional se la mandaba al cliente como si fuera su factura. Sin enlace, ese botón no se ofrece.
// La vista REAL en el banco, con un servidor que falla. No sale nada: el `fetch` es del banco.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "link: payToken ? location.origin + '/pay/invoice/' + payToken : null,",
    a: "link: payToken ? location.origin + '/pay/invoice/' + payToken : location.origin,", cae: 'SCRUM-1233s · 🔴 sin enlace de pago, si el servidor no la manda no se ofrece «Copiar enlace»' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "link: invoice.payToken ? location.origin + '/pay/invoice/' + invoice.payToken : null,",
    a: "link: invoice.payToken ? location.origin + '/pay/invoice/' + invoice.payToken : location.origin,", cae: 'SCRUM-1233s · 🔴 sin enlace de pago, sin red no se ofrece «Copiar enlace»' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "link: payToken ? location.origin + '/pay/invoice/' + payToken : null,",
    a: 'link: null,', cae: 'SCRUM-1233s · CONTROL: con enlace de pago, «Copiar enlace» está y copia ese enlace' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "link: invoice.payToken ? location.origin + '/pay/invoice/' + invoice.payToken : null,",
    a: 'link: null,', cae: 'SCRUM-1233s · CONTROL: con enlace de pago, «Copiar enlace» está y copia ese enlace' },
];

const respuesta = (status, cuerpo) => ({
  ok: status < 400, status, statusText: String(status),
  headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo),
});
const esperar = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const FACTURA = Object.freeze({
  id: 7, number: 'F-2026-0007', status: 'pending', type: 'F1', total: 133.1, currency: 'EUR',
  createdAt: '2026-11-02T09:00:00.000Z', customerName: 'Cliente Ejemplo',
  customer: { id: 1, name: 'Cliente Ejemplo', phone: '34000000001', email: 'cliente@ejemplo.test' },
  lines: [{ concept: 'Alicatado', qty: 1, price: 100, tax: 0.21 }], rectifiedBy: [],
});
const sinRed = async () => { throw new TypeError('Failed to fetch'); };

/** Pulsa «Enviar por WhatsApp» con un servidor que falla; devuelve los botones de la barra y lo copiado. */
async function barraTrasFallar(fallo, cambios = {}) {
  const banco = cargarDashboard(RAIZ);
  const { ctx } = banco;
  const copiado = [];
  let envios = 0;
  ctx.appModoEmision = 'fiscal';
  ctx.confirmarEnvio = async () => true; // la pregunta tiene su propio test (1907b)
  ctx.apiRequest = async () => [];
  ctx.navigator.clipboard = { writeText: async (t) => { copiado.push(String(t)); } };
  ctx.fetch = async (u, o = {}) => {
    if (String(o.method || 'GET').toUpperCase() !== 'GET') { envios += 1; return fallo(); }
    return respuesta(200, /\/admin\/invoices\/7$/.test(String(u)) ? { ...FACTURA, ...cambios } : []);
  };
  const r = await pintarVista(banco, 'renderInvoiceDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no se pinta: ${r.error && r.error.message}`);
  const botones = () => [...new Set([...todos(r.contenedor), ...todos(ctx.document.body)])].filter((n) => n.tagName === 'BUTTON');
  const disparador = botones().find((n) => String(n.textContent) === '⋯');
  if (disparador) await disparador.click();
  await esperar();
  const enviar = botones().find((n) => String(n.textContent).trim() === 'Enviar por WhatsApp');
  assert.ok(enviar, '🔴 CIEGO: la ficha no ofrece «Enviar por WhatsApp»');
  enviar.click();
  await esperar();
  assert.equal(envios, 1, '🔴 CIEGO: no se intentó el envío');
  const barra = [...todos(r.contenedor)].find((n) => String(n.className) === 'wa-fallback-bar');
  assert.ok(barra, '🔴 CIEGO: tras el fallo no hay barra');
  const deLaBarra = [...todos(barra)].filter((n) => n.tagName === 'BUTTON');
  return { deLaBarra, rotulos: deLaBarra.map((b) => String(b.textContent)), copiado, origen: ctx.location.origin };
}

const SIN_COPIAR = ['✉️ Enviar por email', '↻ Reintentar WhatsApp'];

test('SCRUM-1233s · 🔴 sin enlace de pago, si el servidor no la manda no se ofrece «Copiar enlace»', async () => {
  for (const [estado, cuerpo] of [[400, { error: 'x' }], [200, { sent: false, pay_token: null }], [500, { error: 'internal_error' }]]) {
    const { rotulos } = await barraTrasFallar(async () => respuesta(estado, cuerpo));
    assert.deepEqual(rotulos, SIN_COPIAR, `con ${estado}`);
  }
});

test('SCRUM-1233s · 🔴 sin enlace de pago, sin red no se ofrece «Copiar enlace»', async () => {
  assert.deepEqual((await barraTrasFallar(sinRed)).rotulos, SIN_COPIAR);
});

test('SCRUM-1233s · CONTROL: con enlace de pago, «Copiar enlace» está y copia ese enlace', async () => {
  const casos = [
    ['el que manda el servidor', async () => respuesta(200, { sent: false, pay_token: 'tokDelServidor' }), {}, 'tokDelServidor'],
    ['el de la ficha, con un rechazo', async () => respuesta(400, { error: 'x' }), { payToken: 'tokDeLaFicha' }, 'tokDeLaFicha'],
    ['el de la ficha, sin red', sinRed, { payToken: 'tokDeLaFicha' }, 'tokDeLaFicha'],
  ];
  for (const [caso, fallo, cambios, token] of casos) {
    const { deLaBarra, rotulos, copiado, origen } = await barraTrasFallar(fallo, cambios);
    const copiar = deLaBarra.find((b) => /Copiar enlace/.test(String(b.textContent)));
    assert.ok(copiar, `🔴 ${caso}: falta «Copiar enlace»: ${rotulos.join(' | ')}`);
    copiar.click();
    await esperar();
    assert.deepEqual(copiado, [`${origen}/pay/invoice/${token}`], caso);
  }
});