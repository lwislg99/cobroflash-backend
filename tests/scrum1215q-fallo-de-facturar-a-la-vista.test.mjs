// tests/scrum1215q-fallo-de-facturar-a-la-vista.test.mjs — SCRUM-1215q
//
// Si falla «Generar factura» en la ficha del presupuesto, el aviso se pinta arriba y el botón está abajo: con la
// pantalla bajada no se ve. La pantalla tiene que ir al aviso, como ya hace al aceptar o rechazar (SCRUM-1233q).
// El banco de vistas no tiene geometría: aquí se comprueba que se PIDE llevar ese aviso a la vista, y cuándo.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEXTO = 'No se ha podido generar la factura. Antes de repetir, mira en Facturas si ha salido.';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisarALaVista('error', typeof window.textoDeErrorDeFacturar", a: "setStatus('error', typeof window.textoDeErrorDeFacturar",
    cae: 'si el servidor falla, la pantalla va al aviso' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisarALaVista('error', mensajeParaPersona(err, 'No se ha podido generar la factura.", a: "setStatus('error', mensajeParaPersona(err, 'No se ha podido generar la factura.",
    cae: 'sin red, la pantalla va al aviso' },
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

/** Abre la ficha y pulsa «Generar factura (100%)». Devuelve los textos llevados a la vista y las peticiones de facturar. */
async function facturar(contesta, confirma = true) {
  const pedidas = [];
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    if (String(opts.method || 'GET').toUpperCase() !== 'GET') { pedidas.push(u); return contesta(); }
    return respuesta(200, /\/admin\/quotes\/1$/.test(u) ? PRESUPUESTO : []);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch } });
  b.ctx.appModoEmision = 'fiscal';
  b.ctx.renderAppView = () => {};
  b.ctx.preguntarAntesDeFacturar = async () => confirma; // la pregunta tiene su propio test (SCRUM-2155)
  const r = await pintarVista(b, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 SUELO: la ficha revienta: ${r.error && r.error.message}`);
  const traidos = [];
  const cajas = todos(r.contenedor).filter((x) => String(x.className || '').split(' ').includes('alert'));
  assert.ok(cajas.length > 0, '🔴 CIEGO: la ficha no tiene caja de avisos');
  for (const caja of cajas) caja.scrollIntoView = () => traidos.push(String(caja.textContent));
  const boton = todos(r.contenedor).find((x) => x.tagName === 'BUTTON' && x.textContent === 'Generar factura (100%)');
  assert.ok(boton, '🔴 CIEGO: no encuentro el botón de facturar');
  boton.click();
  await new Promise((s) => setTimeout(s, 5));
  return { traidos, pedidas };
}

test('SCRUM-1215q · 🔴 si el servidor falla, la pantalla va al aviso', async () => {
  const { traidos, pedidas } = await facturar(() => respuesta(500, { error: 'internal_error' }));
  assert.equal(pedidas.length, 1, '🔴 CIEGO: no se ha pedido la factura una vez');
  assert.deepEqual(traidos, [TEXTO], '🔴 el aviso se queda fuera de la pantalla');
});

test('SCRUM-1215q · 🔴 sin red, la pantalla va al aviso', async () => {
  const { traidos, pedidas } = await facturar(() => { throw new TypeError('Failed to fetch'); });
  assert.equal(pedidas.length, 1, '🔴 CIEGO: no se ha pedido la factura una vez');
  assert.deepEqual(traidos, [TEXTO], '🔴 el aviso se queda fuera de la pantalla');
});

test('SCRUM-1215q · CONTROL: si la factura sale bien, o no se confirma, la pantalla no se mueve', async () => {
  const bien = await facturar(() => respuesta(200, { ok: true }));
  assert.equal(bien.pedidas.length, 1);
  assert.deepEqual(bien.traidos, []);
  const sinConfirmar = await facturar(() => respuesta(500, {}), false);
  assert.equal(sinConfirmar.pedidas.length, 0);
  assert.deepEqual(sinConfirmar.traidos, []);
});
