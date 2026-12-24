// tests/scrum1233m-documento-suelto-al-helper.test.mjs — SCRUM-1233m
//
// `mensajeDelServidor` (cuerpoDelDocumentoSuelto.js) era un segundo helper con la regla de
// `mensajeParaPersona` (api.js) copiada a mano, y la copia ya se había quedado atrás: no conocía el
// texto aprobado que lanza el propio panel (SCRUM-1233d). Aquí se exige que PREGUNTE al helper, que
// siga devolviendo '' cuando no hay frase, y que la pantalla siga poniendo su respaldo.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PIEZA = 'public/dashboard/js/cuerpoDelDocumentoSuelto.js';
const MOTIVO = 'Falta el cliente de la factura.';
const TRIPA = /API \d|internal_error|Failed to fetch/;

// Catálogo del meta-guard (SCRUM-1387): cada forma vieja tumba el caso que nombra `cae`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/cuerpoDelDocumentoSuelto.js', de: "return window.mensajeParaPersona(e, '');",
    a: "var t = e && e.data && e.data.message; return (typeof t === 'string' && t.trim()) ? t : '';",
    cae: 'SCRUM-1233m · 🔴 la decisión la toma `mensajeParaPersona`, no una copia' },
  { fichero: 'public/dashboard/js/cuerpoDelDocumentoSuelto.js', de: "return window.mensajeParaPersona(e, '');",
    a: "return window.mensajeParaPersona(e, 'Error');",
    cae: 'SCRUM-1233m · sin frase para la persona, cadena vacía' },
];

const respuesta = (status, cuerpo) => ({
  ok: status < 400, status, statusText: String(status),
  headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo),
});

function montar(fallo) {
  const enviado = [];
  const banco = cargarDashboard(RAIZ, { red: {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url, o = {}) => {
      const u = String(url);
      if (o.method === 'POST' && /\/admin\/invoices/.test(u)) { enviado.push(o.body); return fallo(); }
      if (/\/admin\/customers/.test(u)) return respuesta(200, [{ id: 7, name: 'Cliente de prueba' }]);
      if (/\/admin\/merchant/.test(u)) return respuesta(200, { id: 1, name: 'Taller', defaultCurrency: 'EUR' });
      return respuesta(200, {});
    },
  } });
  banco.ctx.appDocumentoSuelto = 'factura';
  banco.ctx.appMerchantId = 1;
  return { banco, enviado };
}

test('SCRUM-1233m · 🔴 la decisión la toma `mensajeParaPersona`, no una copia', () => {
  const { ctx } = montar(() => respuesta(200, {})).banco;
  const { mensajeDelServidor } = ctx.documentoSuelto;
  assert.equal(mensajeDelServidor(ctx.errorParaPersona(MOTIVO)), MOTIVO,
    '🔴 no entiende el texto aprobado del panel (SCRUM-1233d): decide con una copia de la regla');

  const llamadas = [];
  const original = ctx.mensajeParaPersona;
  ctx.mensajeParaPersona = (...args) => { llamadas.push(args); return 'lo que diga el helper'; };
  try {
    const e = { data: { message: MOTIVO } };
    assert.equal(mensajeDelServidor(e), 'lo que diga el helper');
    assert.equal(llamadas.length, 1);
    assert.equal(llamadas[0][0], e);
    assert.equal(llamadas[0][1], '', '🔴 el respaldo se escribe en la pantalla, no aquí');
  } finally { ctx.mensajeParaPersona = original; }
});

test('SCRUM-1233m · sin frase para la persona, cadena vacía', () => {
  const { mensajeDelServidor } = montar(() => respuesta(200, {})).banco.ctx.documentoSuelto;
  const SIN_FRASE = [undefined, null, {}, new Error('API 500: internal_error'), new TypeError('Failed to fetch'),
    { data: null }, { data: {} }, { data: { message: '' } }, { data: { message: '  ' } }, { data: { message: 42 } }];
  for (const e of SIN_FRASE) assert.equal(mensajeDelServidor(e), '', `🔴 con ${String(e)} no devuelve ''`);
  assert.equal(mensajeDelServidor({ data: { message: MOTIVO } }), MOTIVO, '🔴 se ha perdido la frase del servidor');
});

test('SCRUM-1233m · el fichero se sigue cargando solo desde Node, sin `window` ni api.js', () => {
  assert.equal(typeof globalThis.window, 'undefined', '🔴 CIEGO: aquí hay un `window`');
  const pieza = createRequire(import.meta.url)(path.join(RAIZ, PIEZA));
  assert.equal(typeof pieza.mensajeDelServidor, 'function');
  assert.deepEqual(pieza.cuerpoDelDocumentoSuelto('7', [{ concepto: 'Mano de obra', cantidad: '2', precio: '50', iva: '21' }]),
    { customerId: 7, lines: [{ concept: 'Mano de obra', qty: 2, price: 50, tax: 0.21 }] });
});

/** Emite por la pantalla de verdad contra un servidor que falla, y devuelve lo que se lee después. */
async function emitir(fallo) {
  const { banco, enviado } = montar(fallo);
  const v = await pintarVista(banco, 'renderQuotesView', null, true);
  assert.equal(v.error, null, `🔴 SUELO: la página no monta: ${v.error && v.error.message}`);
  const n = todos(v.contenedor);
  const cliente = n.find((x) => x.tagName === 'SELECT' && x.name === 'customer_id');
  cliente.value = '7';
  cliente.disparar('change');
  n.find((x) => x.tagName === 'INPUT' && x.placeholder === 'Concepto / servicio').value = 'Mano de obra';
  const numeros = n.filter((x) => x.tagName === 'INPUT' && x.type === 'number');
  numeros[0].value = '2';
  numeros[1].value = '50';
  const boton = n.find((x) => x.tagName === 'BUTTON' && /^Emitir/.test(String(x.textContent)));
  assert.ok(boton, '🔴 CIEGO: la página no ofrece emitir');
  boton.disparar('click');
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(enviado.length, 1, '🔴 CIEGO: no se intentó emitir una vez');
  assert.equal(boton.disabled, false, '🔴 tras el fallo el botón se queda muerto');
  return {
    visto: todos(banco.ctx.document.body).concat(todos(v.contenedor)).filter((x) => x && x._texto).map((x) => String(x._texto)),
    respaldo: banco.ctx.rotulosDelDocumento.errorAlEmitir(),
  };
}

test('SCRUM-1233m · la pantalla enseña la frase del servidor o su propio respaldo', async () => {
  const SIN_FRASE = {
    codigo: () => respuesta(500, { error: 'internal_error' }),
    enBlanco: () => respuesta(500, { error: 'internal_error', message: '  ' }),
    sinRed: () => { throw new TypeError('Failed to fetch'); },
  };
  for (const [caso, fallo] of Object.entries(SIN_FRASE)) {
    const { visto, respaldo } = await emitir(fallo);
    assert.ok(visto.includes(respaldo), `🔴 ${caso}: no se lee «${respaldo}»`);
    assert.doesNotMatch(visto.join(' | '), TRIPA, `🔴 ${caso}: se lee la tripa del sistema`);
  }
  const { visto, respaldo } = await emitir(() => respuesta(400, { error: 'x', message: MOTIVO }));
  assert.ok(visto.includes(MOTIVO), '🔴 se ha perdido la frase del servidor');
  assert.ok(!visto.includes(respaldo), '🔴 el respaldo tapa la frase del servidor');
});
