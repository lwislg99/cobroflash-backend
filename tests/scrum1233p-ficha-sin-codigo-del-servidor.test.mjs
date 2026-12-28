// tests/scrum1233p-ficha-sin-codigo-del-servidor.test.mjs — SCRUM-1233p
//
// Tres avisos de la ficha del presupuesto pintaban `data.error` —`internal_error`, `already_rejected`— cuando el
// servidor contestaba un fallo SIN frase: enviar por WhatsApp, marcar una factura como pagada y aceptar o rechazar.
// Ahora lo decide `mensajeParaPersona` (api.js) y sin frase dice «inténtalo de nuevo», como ya hacían esos botones sin red.
//
// Se pulsa de verdad en el banco de vistas y se lee lo que queda en pantalla. 1233o cubre la otra mitad (sin red).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CODIGO = 'codigo_interno_de_prueba';
const FRASE = 'Frase del servidor para una persona.';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisarALaVista('error', ENVIO_NO_SE_SABE.presupuestoWhatsApp)", a: "avisarALaVista('error', 'No se pudo enviar: ' + (data.error || 'desconocido'))",
    cae: 'SCRUM-1233p · 🔴 un fallo sin frase no enseña el código del servidor' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "'Error marcando como pagada: ' + mensajeParaPersona({ data }, 'inténtalo de nuevo')", a: "'Error marcando como pagada: ' + (data.message || data.error || 'desconocido')",
    cae: 'SCRUM-1233p · 🔴 un fallo sin frase no enseña el código del servidor' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "'rechazar'}: ` + mensajeParaPersona({ data }, 'inténtalo de nuevo')", a: "'rechazar'}: ` + (data.error || 'desconocido')",
    cae: 'SCRUM-1233p · 🔴 un fallo sin frase no enseña el código del servidor' },
];

const respirar = () => new Promise((r) => setTimeout(r, 5));
const respuesta = (cuerpo, status = 200) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) });
const FACTURA = { id: 7, number: 'F260001', status: 'pending', type: 'F1', total: '100.00', currency: 'EUR', createdAt: '2026-12-20T10:00:00.000Z', rectifiedBy: [] };

/** Abre la ficha, pulsa `botones` en orden y devuelve lo que se lee cuando toda escritura contesta `cuerpoDeFallo` con un 500. */
async function pulsar(estado, invoices, botones, cuerpoDeFallo) {
  const pedidas = [];
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    if (String(opts.method || 'GET').toUpperCase() !== 'GET') { pedidas.push(u); return respuesta(cuerpoDeFallo, 500); }
    return respuesta(/\/admin\/quotes\/1$/.test(u) ? {
      id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status: estado, archivedAt: null,
      total: '100.00', currency: 'EUR', payToken: 'tok', createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z',
      lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0 }], tiers: null, invoices, clausulasExcluidas: [],
      customer: { id: 3, name: 'Cliente de Prueba', phone: '34000000002', email: 'cliente@ejemplo.invalid', notes: null, tieneNumeroDeContacto: true },
    } : []);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch } });
  b.ctx.appModoEmision = 'fiscal';
  b.ctx.renderAppView = () => {};
  b.ctx.confirm = () => true;
  b.ctx.confirmarEnvio = async () => true;
  const r = await pintarVista(b, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 SUELO: la ficha revienta: ${r.error && r.error.message}`);
  for (const texto of botones) {
    const deBoton = todos(r.contenedor).filter((x) => x.tagName === 'BUTTON');
    const n = deBoton.find((x) => String(x.textContent).includes(texto));
    assert.ok(n, `🔴 CIEGO: no encuentro «${texto}». Hay: ${deBoton.map((x) => x.textContent).join(' | ')}`);
    n.click();
    await respirar();
  }
  assert.ok(pedidas.length > 0, `🔴 CIEGO: «${botones.at(-1)}» no ha llamado al servidor`);
  return todos(r.contenedor).filter((x) => x && x._texto).map((x) => String(x._texto)).join(' | ');
}

const CASOS = [
  // Un envío con un 500 sin frase no se sabe si salió (SCRUM-2202e): lo que se lee sin frase va aparte.
  ['draft', [], ['Enviar por WhatsApp'], 'No se pudo enviar: ', 'No sabemos si el WhatsApp ha salido. Pregúntale a tu cliente antes de volver a enviarlo.'],
  ['accepted', [FACTURA], ['Marcar como pagada'], 'Error marcando como pagada: '],
  ['sent', [], ['Aceptar presupuesto', 'Confirmar'], 'No se pudo aceptar: '],
];

test('SCRUM-1233p · 🔴 un fallo sin frase no enseña el código del servidor', async () => {
  for (const [estado, facturas, botones, arranque, sinFrase = arranque + 'inténtalo de nuevo'] of CASOS) {
    const texto = await pulsar(estado, facturas, botones, { error: CODIGO });
    assert.ok(texto.includes(sinFrase), `🔴 «${botones[0]}»: no se lee «${sinFrase}». Se lee: ${texto}`);
    assert.ok(!texto.includes(CODIGO), `🔴 «${botones[0]}» enseña el código del servidor`);
  }
});

test('SCRUM-1233p · la frase del servidor, si viene, se sigue leyendo', async () => {
  for (const [estado, facturas, botones, arranque] of CASOS) {
    const texto = await pulsar(estado, facturas, botones, { error: CODIGO, message: FRASE });
    assert.ok(texto.includes(arranque + FRASE), `🔴 «${botones[0]}»: se pierde la frase del servidor. Se lee: ${texto}`);
  }
});
