// tests/scrum1233r-factura-sin-codigo-del-servidor.test.mjs — SCRUM-1233r (S2)
//
// LA FICHA DE LA FACTURA ENSEÑABA LA TRIPA DEL SISTEMA EN TRES BOTONES: «Enviar por WhatsApp»
// («…: internal_error» con un 500, «…: Failed to fetch» sin red), «Marcar como pendiente» de un
// justificante (las dos cosas) y «Cobrar por Bizum» (solo sin red). Ahora pasan por
// `mensajeParaPersona`, con los textos que ya existían.
//
// La vista REAL en el banco, con un servidor que falla. No sale nada: el `fetch` es del banco.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MOTIVO = 'El cliente no tiene teléfono.';
const WHATSAPP = 'No se pudo enviar por WhatsApp.'; // el mismo de la ficha del trabajo (jobDetailView.js)
const ESTADO = 'Error actualizando estado: inténtalo de nuevo';
const TRIPA = /API \d|internal_error|Failed to fetch|desconocido|Unexpected token/;

const CASO_WHATSAPP = 'SCRUM-1233r · 🔴 «Enviar por WhatsApp» no enseña el código del servidor';
const CASO_RED = 'SCRUM-1233r · 🔴 «Enviar por WhatsApp» sin red no enseña «Failed to fetch»';
const CASO_FRASE = 'SCRUM-1233r · la frase del servidor escrita para personas se enseña tal cual';
const CASO_PENDIENTE = 'SCRUM-1233r · 🔴 «Marcar como pendiente» no enseña la tripa del sistema';
const CASO_BIZUM = 'SCRUM-1233r · 🔴 «Cobrar por Bizum» no enseña la tripa del sistema';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "mensajeParaPersona({ data }, 'No se pudo enviar por WhatsApp.')",
    a: "data.message || ('No se pudo enviar por WhatsApp: ' + (data.error || 'desconocido'))", cae: 'SCRUM-1233r · 🔴 «Enviar por WhatsApp» no enseña el código del servidor' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "mensajeParaPersona({ data }, 'No se pudo enviar por WhatsApp.')",
    a: "'No se pudo enviar por WhatsApp.'", cae: 'SCRUM-1233r · la frase del servidor escrita para personas se enseña tal cual' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "mensajeParaPersona(err, 'No se pudo enviar por WhatsApp.')",
    a: "'Error enviando por WhatsApp: ' + err.message", cae: 'SCRUM-1233r · 🔴 «Enviar por WhatsApp» sin red no enseña «Failed to fetch»' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "setStatus('error', 'Error actualizando estado: ' + mensajeParaPersona(err, 'inténtalo de nuevo'));",
    a: "setStatus('error', 'Error actualizando estado: ' + err.message);", cae: 'SCRUM-1233r · 🔴 «Marcar como pendiente» no enseña la tripa del sistema' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "mensajeParaPersona(e, 'No se pudo confirmar el Bizum.')",
    a: "e.message || 'No se pudo confirmar el Bizum.'", cae: 'SCRUM-1233r · 🔴 «Cobrar por Bizum» no enseña la tripa del sistema' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "throw errorParaPersona(msgs[d.error] || 'No se pudo confirmar. Inténtalo de nuevo.');",
    a: "throw new Error(msgs[d.error] || 'No se pudo confirmar. Inténtalo de nuevo.');", cae: 'SCRUM-1233r · 🔴 «Cobrar por Bizum» no enseña la tripa del sistema' },
];

const respuesta = (status, cuerpo) => ({
  ok: status < 400, status, statusText: String(status),
  headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo),
});
const FALLOS = {
  codigo: async () => respuesta(500, { error: 'internal_error' }),
  sinCodigo: async () => respuesta(500, {}),
  enBlanco: async () => respuesta(500, { error: 'internal_error', message: '  ' }),
  noEsJson: async () => ({ ...respuesta(502, null), json: async () => { throw new SyntaxError('Unexpected token <'); } }),
  sinRed: async () => { throw new TypeError('Failed to fetch'); },
};
const esperar = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const FACTURA = Object.freeze({
  id: 7, number: 'F-2026-0007', status: 'pending', type: 'F1', total: 133.1, currency: 'EUR',
  createdAt: '2026-11-02T09:00:00.000Z', customerName: 'Cliente Ejemplo',
  customer: { id: 1, name: 'Cliente Ejemplo', phone: '34000000001', email: 'cliente@ejemplo.test' },
  lines: [{ concept: 'Alicatado', qty: 1, price: 100, tax: 0.21 }], rectifiedBy: [],
});
const JUSTIFICANTE_COBRADO = { type: 'JUST', number: 'J-2026-0007', status: 'paid', paidAt: '2026-11-20T10:00:00.000Z' };

/** Pulsa `rotulo` (`toques` veces) con un servidor que falla; devuelve los textos que se ven y el botón. */
async function pulsar({ cambios = {}, rotulo, ruta, fallo, toques = 1 }) {
  const doc = { ...FACTURA, ...cambios };
  const banco = cargarDashboard(RAIZ);
  const { ctx } = banco;
  const llamadas = [];
  ctx.appModoEmision = 'fiscal';
  ctx.appBizumManualEnabled = true;
  ctx.confirmarEnvio = async () => true; // la pregunta tiene su propio test (1907b)
  ctx.apiRequest = async () => [];
  ctx.fetch = async (u, o = {}) => {
    if (String(o.method || 'GET').toUpperCase() !== 'GET') { llamadas.push(String(u)); return fallo(); }
    return respuesta(200, /\/admin\/invoices\/7$/.test(String(u)) ? doc : []);
  };
  const r = await pintarVista(banco, 'renderInvoiceDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no se pinta: ${r.error && r.error.message}`);
  const botones = () => [...new Set([...todos(r.contenedor), ...todos(ctx.document.body)])].filter((n) => n.tagName === 'BUTTON');
  const disparador = botones().find((n) => String(n.textContent) === '⋯');
  if (disparador) await disparador.click();
  await esperar();
  const boton = botones().find((n) => String(n.textContent).trim() === rotulo);
  assert.ok(boton, `🔴 CIEGO: la ficha no ofrece «${rotulo}»: ${botones().map((b) => b.textContent).join(' | ')}`);
  for (let i = 0; i < toques; i += 1) { boton.click(); await esperar(); }
  assert.ok(llamadas.length === 1 && llamadas[0].endsWith(ruta), `🔴 CIEGO: no llamó una vez a ${ruta} (${llamadas})`);
  assert.equal(boton.disabled, false, '🔴 tras el fallo el botón se queda muerto');
  const vistos = [...new Set([...todos(r.contenedor), ...todos(ctx.document.body)])];
  return vistos.filter((n) => n && n._texto).map((n) => String(n._texto));
}

const seLee = (visto, texto, caso) => {
  assert.ok(visto.includes(texto), `🔴 ${caso}: no se lee «${texto}»: ${visto.join(' | ')}`);
  assert.doesNotMatch(visto.join(' | '), TRIPA, `🔴 ${caso}: se lee la tripa del sistema`);
};
const whatsapp = (fallo) => pulsar({ rotulo: 'Enviar por WhatsApp', ruta: '/resend-whatsapp', fallo });

test(CASO_WHATSAPP, async () => {
  for (const caso of ['codigo', 'sinCodigo', 'enBlanco', 'noEsJson']) seLee(await whatsapp(FALLOS[caso]), WHATSAPP, caso);
});

test(CASO_RED, async () => { seLee(await whatsapp(FALLOS.sinRed), WHATSAPP, 'sinRed'); });

test(CASO_FRASE, async () => {
  // Las dos formas de no salir: rechazo (400) y 200 con `sent:false`.
  for (const [estado, cuerpo] of [[400, { error: 'x', message: MOTIVO }], [200, { sent: false, error: 'x', message: MOTIVO }]]) {
    const visto = await whatsapp(async () => respuesta(estado, cuerpo));
    seLee(visto, MOTIVO, `motivo ${estado}`);
    assert.ok(!visto.includes(WHATSAPP), '🔴 tapa el motivo con el texto de respaldo');
  }
});

test(CASO_PENDIENTE, async () => {
  const pendiente = (fallo) => pulsar({ cambios: JUSTIFICANTE_COBRADO, rotulo: 'Marcar como pendiente', ruta: '/status', fallo });
  for (const caso of Object.keys(FALLOS)) seLee(await pendiente(FALLOS[caso]), ESTADO, caso);
  const frase = 'Una factura cobrada no vuelve a pendiente.';
  seLee(await pendiente(async () => respuesta(409, { error: 'x', message: frase })), `Error actualizando estado: ${frase}`, 'frase');
});

test(CASO_BIZUM, async () => {
  const bizum = (fallo) => pulsar({
    cambios: { chargeId: 70, estadoDelCobro: 'pending' }, rotulo: 'Cobrar por Bizum', ruta: '/confirm-bizum', fallo, toques: 2,
  });
  seLee(await bizum(FALLOS.sinRed), 'No se pudo confirmar el Bizum.', 'sinRed');
  // Lo que ya decía bien, igual que antes.
  seLee(await bizum(FALLOS.codigo), 'No se pudo confirmar. Inténtalo de nuevo.', 'codigo');
  seLee(await bizum(async () => respuesta(409, { error: 'charge_not_pending' })), 'Este cobro ya no está pendiente.', 'charge_not_pending');
});
