// tests/scrum1215p-dos-textos.test.mjs — SCRUM-1215p
//
// Dos textos firmados por el fundador (docs/microcopy/2026-12-24-SCRUM-1215-dos-textos.md):
// ① si generar la factura de un presupuesto falla, se lee qué hacer y no un código interno. Se pulsa el botón
//   de verdad, con el servidor en 500 y con la red cortada. La frase que el servidor escribe para una persona
//   se sigue leyendo tal cual (SCRUM-151).
// ② la primera columna de Cobros dice «Creado el»: la comprueba `tests/scrum285-pantalla-cobros.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEXTO = 'No se ha podido generar la factura. Antes de repetir, mira en Facturas si ha salido.';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "const porDefecto = 'No se ha podido generar la factura. Antes de repetir, mira en Facturas si ha salido.';",
    a: "const porDefecto = 'Error generando factura: ' + (data.error || 'desconocido');",
    cae: 'con un 500 se lee el texto firmado, y ningún código',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "mensajeParaPersona(err, 'No se ha podido generar la factura. Antes de repetir, mira en Facturas si ha salido.')",
    a: "'Error generando factura: ' + err.message",
    cae: 'sin red se lee el texto firmado, y no el del navegador',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: 'window.textoDeErrorDeFacturar(data, porDefecto) : porDefecto',
    a: 'porDefecto : porDefecto',
    cae: 'la frase que el servidor escribe para una persona se lee tal cual',
  },
];

const respuesta = (status, cuerpo) => ({
  ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo),
});
const PRESUPUESTO = {
  id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status: 'accepted',
  total: '100.00', currency: 'EUR', payToken: 'tok', createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z',
  lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0 }], paymentTerms: 'FULL_UPFRONT', tiers: null, invoices: [], clausulasExcluidas: [],
  customer: { id: 3, name: 'Cliente de Prueba', phone: '34000000002', email: null, notes: null, tieneNumeroDeContacto: true },
};

/** Abre la ficha, pulsa «Generar factura (100%)» y confirma. `contesta` es lo que hace el servidor al facturar. */
async function facturar(contesta) {
  const pedidas = [];
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    if (String(opts.method || 'GET').toUpperCase() !== 'GET') { pedidas.push(u); return contesta(); }
    return respuesta(200, /\/admin\/quotes\/1$/.test(u) ? PRESUPUESTO : []);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch } });
  b.ctx.appModoEmision = 'fiscal';
  b.ctx.renderAppView = () => {};
  b.ctx.preguntarAntesDeFacturar = async () => true; // la pregunta tiene su propio test (SCRUM-2155)
  const r = await pintarVista(b, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 SUELO: la ficha revienta: ${r.error && r.error.message}`);
  const boton = todos(r.contenedor).find((x) => x.tagName === 'BUTTON' && x.textContent === 'Generar factura (100%)');
  assert.ok(boton, '🔴 CIEGO: no encuentro el botón de facturar');
  boton.click();
  await new Promise((s) => setTimeout(s, 5));
  assert.equal(pedidas.length, 1, `🔴 CIEGO: peticiones para facturar: ${pedidas.length}`);
  return { boton, textos: todos(r.contenedor).filter((x) => x && x._texto).map((x) => String(x._texto)) };
}

function seLee({ boton, textos }, texto) {
  assert.ok(textos.includes(texto), `🔴 no se lee «${texto}». Se lee: ${textos.join(' | ')}`);
  assert.doesNotMatch(textos.join(' | '), /internal_error|Failed to fetch|API \d|Error generando factura/, '🔴 se enseña la tripa del sistema');
  assert.equal(boton.disabled, false, '🔴 el botón se queda apagado tras el fallo');
}

test('SCRUM-1215p · 🔴 con un 500 se lee el texto firmado, y ningún código', async () => {
  seLee(await facturar(() => respuesta(500, { error: 'internal_error' })), TEXTO);
});

test('SCRUM-1215p · 🔴 sin red se lee el texto firmado, y no el del navegador', async () => {
  seLee(await facturar(() => { throw new TypeError('Failed to fetch'); }), TEXTO);
});

test('SCRUM-1215p · la frase que el servidor escribe para una persona se lee tal cual', async () => {
  const frase = 'Ya se han emitido todas las facturas de este presupuesto.';
  seLee(await facturar(() => respuesta(409, { error: 'no_more_invoices_for_payment_terms', message: frase })), frase);
});
