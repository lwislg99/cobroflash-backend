// SCRUM-1919 · Gemini APAGADO, fail-closed (hotfix del piloto, SCRUM-1893).
//
// Decisión del fundador: la lectura de ticket por FOTO se apaga para cuentas reales (SCRUM-1898
// c.23115, «venga si lo encendemos con lo nuestro») y también las líneas (SCRUM-1919 c.23123,
// «apaga tambien el gemini de lineas»), dentro de «la IA NO se usa con datos reales de clientes»
// (SCRUM-1879 c.23091 ④). El demo NO conserva la IA: el máster no lo especifica (regla 8 solo dice
// quién es el demo), y el encargo lo condicionó a eso.
//
// Qué prueba este fichero: con la clave de Gemini PUESTA (lo que hay en producción), NINGUNA
// petición sale hacia `generativelanguage.googleapis.com`. Se mide el `fetch`, no la respuesta: una
// ruta que contestase 503 DESPUÉS de llamar a Google pasaría un test que mirase solo el código.
//
// 🔴 CONTROL POSITIVO primero: con la puerta ABIERTA la misma sonda VE la llamada. Sin él, «0
// llamadas» podría ser una sonda ciega (A3: un cero sin control no es «limpio», es «no he mirado»).
//
// Sin red y sin base: Google se simula con `globalThis.fetch`; la app del test se llama con
// `node:http` (no `fetch`), así la sonda solo ve lo que la app manda hacia fuera.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { reqDeSesion } from './_arnes-de-router.mjs';

const { config } = await import('../dist/core/config/env.js');
const gemini = await import('../dist/integrations/gemini.js');
const ai = await import('../dist/modules/ai/domain/ai.service.js');
const L = await import('../dist/modules/expenses/domain/lecturaTicket.js');
const { prisma } = await import('../dist/core/db/prisma.js');
const modRutas = await import('../dist/modules/expenses/app/routes/expenses.routes.js');
const routerGastos = modRutas.default?.default ?? modRutas.default;
const modAi = await import('../dist/modules/ai/app/routes/ai.routes.js');
const routerAi = modAi.default?.default ?? modAi.default;

// Catálogo del meta-guard (SCRUM-1387 / A3, SCRUM-1731). La primera, medida a mano el 3-dic sobre
// `dist/`: con la puerta abierta por defecto caen todos los casos salvo el control positivo, que sigue verde.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La puerta nace abierta: Gemini vuelve a recibir datos reales en cuanto hay clave.
    fichero: 'src/integrations/gemini.ts',
    de: 'export const PUERTA_GEMINI: { abierta: boolean } = { abierta: false };',
    a: 'export const PUERTA_GEMINI: { abierta: boolean } = { abierta: true };',
    cae: 'la puerta nace CERRADA',
  },
  {
    // La pregunta «¿hay IA?» deja de mirar la puerta: las rutas ofrecen IA y la piden.
    fichero: 'src/integrations/gemini.ts',
    de: 'return PUERTA_GEMINI.abierta && !!config.GEMINI_API_KEY;',
    a: 'return !!config.GEMINI_API_KEY;',
    cae: 'con la clave puesta y la puerta cerrada, la IA se declara NO disponible',
  },
];

const HOST_GOOGLE = 'generativelanguage.googleapis.com';
const FOTO = 'data:image/jpeg;base64,QUJDRA==';
// Un comercio REAL cualquiera (no el demo, id=1): el caso que pide el ticket.
const MERCHANT_REAL = 4242;

/** Sonda: apunta TODA salida por `fetch` y contesta como Gemini (texto JSON válido). */
function sonda() {
  const real = globalThis.fetch;
  const vistas = [];
  globalThis.fetch = async (url) => {
    vistas.push(String(url));
    return new Response(
      JSON.stringify({ candidates: [{ content: { parts: [{ text: '[{"concept":"Grifo","qty":1,"price":10,"tax":0.21}]' }] } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };
  return {
    aGoogle: () => vistas.filter((u) => u.includes(HOST_GOOGLE)),
    restaurar: () => { globalThis.fetch = real; },
  };
}

/** La clave PUESTA, como en producción: lo que se prueba es que, aun así, no sale nada. */
async function conClave(fn) {
  const antes = config.GEMINI_API_KEY;
  config.GEMINI_API_KEY = 'clave-de-mentira';
  try { return await fn(); } finally { config.GEMINI_API_KEY = antes; }
}

const pedir = (url, body) => new Promise((ok, mal) => {
  const u = new URL(url);
  const datos = JSON.stringify(body);
  const req = http.request({
    host: u.hostname, port: u.port, path: u.pathname, method: 'POST', agent: false,
    headers: { 'Content-Type': 'application/json', 'content-length': Buffer.byteLength(datos) },
  }, (r) => {
    const trozos = [];
    r.on('data', (t) => trozos.push(t));
    r.on('end', () => ok({ status: r.statusCode, json: JSON.parse(Buffer.concat(trozos).toString('utf8') || '{}') }));
  });
  req.on('error', mal);
  req.end(datos);
});

async function conApp(montaje, router, fn) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: MERCHANT_REAL })); next(); });
  app.use(montaje, router);
  const server = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  try {
    return await fn(`http://127.0.0.1:${server.address().port}${montaje}`);
  } finally {
    await new Promise((ok) => server.close(ok));
  }
}

test('SCRUM-1919 · CONTROL POSITIVO: con la puerta ABIERTA, la sonda SÍ ve la llamada a Google', async () => {
  const s = sonda();
  const antes = gemini.PUERTA_GEMINI.abierta;
  gemini.PUERTA_GEMINI.abierta = true;
  try {
    await conClave(() => gemini.geminiCompleteConModelo({ system: 's', user: 'u', maxTokens: 8 }));
    assert.ok(s.aGoogle().length >= 1, '🔴 la sonda no ve una llamada que SÍ se hizo: está ciega y el resto de este fichero no mide nada');
  } finally {
    gemini.PUERTA_GEMINI.abierta = antes;
    s.restaurar();
  }
});

test('SCRUM-1919 · la puerta nace CERRADA (el valor por defecto es el que corre en producción)', () => {
  assert.equal(gemini.PUERTA_GEMINI.abierta, false);
});

test('SCRUM-1919 · con la clave puesta y la puerta cerrada, la IA se declara NO disponible', async () => {
  await conClave(() => {
    assert.equal(gemini.isGeminiConfigured(), false, 'isGeminiConfigured dice que hay IA: las rutas la ofrecerían');
    assert.equal(ai.isAiConfigured(), false, 'isAiConfigured dice que hay IA: suggest-quote, quote-message, albarán y dictado la usarían');
  });
});

test('SCRUM-1919 · la integración falla CERRADA sin tocar la red: gemini_not_configured y 0 peticiones', async () => {
  const s = sonda();
  try {
    await conClave(async () => {
      await assert.rejects(gemini.geminiCompleteConModelo({ system: 's', user: 'u', maxTokens: 8 }), (e) => e.code === 'gemini_not_configured');
      await assert.rejects(gemini.geminiComplete({ system: 's', user: 'u', maxTokens: 8 }), (e) => e.code === 'gemini_not_configured');
    });
    assert.deepEqual(s.aGoogle(), [], '🔴 ha salido una petición hacia Gemini con la puerta cerrada');
  } finally { s.restaurar(); }
});

test('SCRUM-1919 · lectura de FOTO de ticket (dominio): no sale nada hacia Gemini', async () => {
  const s = sonda();
  try {
    await conClave(async () => {
      await assert.rejects(
        L.leerTicket({ merchantId: MERCHANT_REAL, imagen: { mimeType: 'image/jpeg', data: 'QUJDRA==' }, zona: 'Europe/Madrid' }),
        (e) => e.code === 'gemini_not_configured',
      );
    });
    assert.deepEqual(s.aGoogle(), [], '🔴 la lectura del ticket ha llamado a Gemini');
  } finally { s.restaurar(); }
});

test('SCRUM-1919 · lectura de FOTO de ticket (RUTA, comercio real): 503 ai_not_configured y 0 peticiones', async () => {
  const s = sonda();
  try {
    await conClave(() => conApp('/admin/expenses', routerGastos, async (base) => {
      const r = await pedir(`${base}/leer-ticket`, { imagen: FOTO });
      assert.equal(r.status, 503);
      assert.deepEqual(r.json, { ok: false, error: 'ai_not_configured' });
    }));
    assert.deepEqual(s.aGoogle(), [], '🔴 la ruta de lectura ha llamado a Gemini');
  } finally { s.restaurar(); }
});

test('SCRUM-1919 · suggestQuoteLines (dominio): ai_not_configured y 0 peticiones', async () => {
  const s = sonda();
  const original = prisma.product.findMany;
  prisma.product.findMany = async () => [];
  try {
    await conClave(async () => {
      await assert.rejects(
        ai.suggestQuoteLines({ description: 'cambiar grifo', merchantId: MERCHANT_REAL, country: 'ES', currency: 'EUR' }),
        (e) => e.message === 'ai_not_configured',
      );
    });
    assert.deepEqual(s.aGoogle(), [], '🔴 suggestQuoteLines ha llamado a Gemini');
  } finally {
    prisma.product.findMany = original;
    s.restaurar();
  }
});

test('SCRUM-1919 · «Sugerir con IA» (RUTA, comercio real): 503 ai_not_configured y 0 peticiones', async () => {
  const s = sonda();
  try {
    await conClave(() => conApp('/admin/ai', routerAi, async (base) => {
      const r = await pedir(`${base}/suggest-quote`, { description: 'cambiar grifo' });
      assert.equal(r.status, 503);
      assert.equal(r.json.error, 'ai_not_configured');
    }));
    assert.deepEqual(s.aGoogle(), [], '🔴 la ruta de sugerir líneas ha llamado a Gemini');
  } finally { s.restaurar(); }
});
