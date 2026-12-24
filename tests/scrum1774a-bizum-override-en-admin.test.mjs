// tests/scrum1774a-bizum-override-en-admin.test.mjs — SCRUM-1774a (J2)
//
// «¿BIZUM MANUAL DISPONIBLE PARA ESTE COMERCIO?» TIENE UNA SOLA RESPUESTA.
//
// `confirm-bizum` (`chargesAdmin.routes.ts`) pregunta con `isFlagEnabled('BIZUM_MANUAL_ENABLED',
// { merchant })` y a ese `merchant` le pide `flags`, así que ve el override por comercio
// (`merchants.flags`, precedencia merchant > país > env de `src/core/flags.ts`).
// `GET /admin/connect/status` llamaba a la MISMA función, pero su `select` no traía `flags`: la
// función recibía un comercio sin override y contestaba el global. Con el override ON y el global
// OFF, la tarjeta «Cobros» decía `bizumEnabled: false` y `confirm-bizum` aceptaba el cobro
// (SCRUM-1732 c.22174, hallazgo leído en el código por jv-j2d8).
//
// Se prueba la RUTA MONTADA (router real de `dist/` sobre express, sesión de `reqDeSesion`), no el
// handler sacado de `route.stack` (A10, SCRUM-1344). El doble de prisma devuelve SÓLO las columnas
// que pide el `select`, igual que Prisma: es lo que hace visible el defecto, porque la fila de la
// base SÍ tiene `flags`.
//
// SCRUM-1777 · las otras dos rutas con el mismo defecto, `GET /admin/me` (`bizumManualEnabled` y
// `bizumSinTelefono`) y `GET /admin/merchant` (`viasDeCobro`), viven en `src/app.ts`: se piden por
// HTTP a la app REAL de `dist/` (`_banco-camino-real.mjs`), con su `requireAuth`. Casos 1777, abajo.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));
const R_PRISMA = require_.resolve('./dist/core/db/prisma.js');
const R_CONNECT = require_.resolve('./dist/modules/payments/connect/connect.routes.js');
const R_CHARGES = require_.resolve('./dist/modules/billing/app/routes/chargesAdmin.routes.js');
const R_AXIOS = createRequire(R_CHARGES).resolve('axios');

const MERCHANT_ID = 2;

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/payments/connect/connect.routes.ts',
    de: "    select: { id: true, country: true, flags: true, connectStatus: true, stripeAccountId: true, bizumPhone: true, whatsappPhone: true, iban: true },\n",
    a: "    select: { id: true, country: true, connectStatus: true, stripeAccountId: true, bizumPhone: true, whatsappPhone: true, iban: true },\n",
    cae: '1774a ① · /admin/connect/status con override ON y global OFF dice bizumEnabled: true',
  },
  {
    fichero: 'src/modules/payments/connect/connect.routes.ts',
    de: "    bizumEnabled: isFlagEnabled('BIZUM_MANUAL_ENABLED', { merchant }),\n",
    a: "    bizumEnabled: isFlagEnabled('BIZUM_MANUAL_ENABLED'),\n",
    cae: '1774a ① · /admin/connect/status con override ON y global OFF dice bizumEnabled: true',
  },
  { // SCRUM-1777 · /admin/me vuelve a contestar el global.
    fichero: 'src/app.ts',
    de: "    bizumManualEnabled: isFlagEnabled('BIZUM_MANUAL_ENABLED', {\n      merchant: { id: session.merchantId, country: merchantFull?.country, flags: merchantFull?.flags },\n",
    a: "    bizumManualEnabled: isFlagEnabled('BIZUM_MANUAL_ENABLED', {\n      merchant: { id: session.merchantId, country: merchantFull?.country },\n",
    cae: '1777 ① · /admin/me: manda lo del negocio sobre el global, en los dos sentidos',
  },
  { // SCRUM-1777 · el aviso de «te falta el móvil» se calla a quien tiene Bizum sólo para él.
    fichero: 'src/app.ts',
    de: "      flagBizum: isFlagEnabled('BIZUM_MANUAL_ENABLED', {\n        merchant: { id: session.merchantId, country: merchantFull?.country, flags: merchantFull?.flags },\n",
    a: "      flagBizum: isFlagEnabled('BIZUM_MANUAL_ENABLED', {\n        merchant: { id: session.merchantId, country: merchantFull?.country },\n",
    cae: '1777 ② · /admin/me: el aviso de Bizum sin teléfono sigue el interruptor del negocio',
  },
  { // SCRUM-1777 · /admin/merchant vuelve a contestar el global.
    fichero: 'src/app.ts',
    de: "        merchant: { id: merchant.id, country: merchant.country, flags: merchant.flags },\n",
    a: "        merchant: { id: merchant.id, country: merchant.country },\n",
    cae: '1777 ③ · /admin/merchant: viasDeCobro.bizum manda lo del negocio sobre el global, en los dos sentidos',
  },
];

function poner(ruta, exports) {
  require_.cache[ruta] = { id: ruta, filename: ruta, loaded: true, exports };
}

/** Lo que hace Prisma con `select`: sólo las columnas pedidas (y recursivo en relaciones). */
function proyectar(fila, select) {
  if (!select) return fila;
  const salida = {};
  for (const [k, v] of Object.entries(select)) {
    if (!v) continue;
    if (typeof v === 'object' && v.select) salida[k] = fila[k] == null ? null : proyectar(fila[k], v.select);
    else salida[k] = fila[k];
  }
  return salida;
}

/** La fila del comercio TAL COMO ESTÁ EN LA BASE: con su columna `flags`. */
function filaComercio(flags) {
  return {
    id: MERCHANT_ID, country: 'ES', flags, timezone: 'Europe/Madrid',
    connectStatus: 'none', stripeAccountId: null, bizumPhone: '600000000', whatsappPhone: null, iban: null,
  };
}

function doblePrisma(flags) {
  const m = filaComercio(flags);
  return {
    merchant: {
      findUnique: async ({ where, select }) => (where.id === MERCHANT_ID ? proyectar(m, select) : null),
    },
    charge: {
      findFirst: async ({ where, select }) => {
        if (where.merchantId !== MERCHANT_ID) return null;
        // Cliente CON correo: así `envioDelDocumentoDelCobro` no espera al WhatsApp (3 s por llamada).
        const fila = {
          id: where.id, status: 'pending', amount: '100.00', currency: 'EUR', merchant: m,
          customer: { name: 'C', email: 'c@example.test', phone: null, mobile: null },
        };
        return proyectar(fila, select);
      },
    },
    whatsAppMessage: { findMany: async () => [] },
    quote: { findFirst: async () => null },
    invoice: { findFirst: async () => null },
  };
}

/** Petición por `node:http` con `agent: false` (SCRUM-1107b: nunca `fetch` sobre `listen(0)`). */
function peticion(puerto, { method, url, body }) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? JSON.stringify(body) : undefined;
    const req = http.request(
      {
        host: '127.0.0.1', port: puerto, path: url, method, agent: false,
        headers: payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {},
      },
      (res) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (t) => { data += t; });
        res.on('end', () => {
          let cuerpo = null;
          try { cuerpo = data ? JSON.parse(data) : null; } catch { /* null */ }
          resolve({ status: res.statusCode, cuerpo });
        });
      },
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

/** Monta los dos routers reales donde los monta `app.ts` y hace UNA petición con sesión de admin. */
async function pedir({ flags, method, url, body }) {
  const llamadasPsp = [];
  delete require_.cache[R_CONNECT];
  delete require_.cache[R_CHARGES];
  poner(R_PRISMA, { prisma: doblePrisma(flags) });
  // confirm-bizum encadena el post-pago por HTTP al propio servidor: aquí se apunta y no sale nada.
  const post = async (u, b) => { llamadasPsp.push({ u, b }); return { data: { ok: true } }; };
  poner(R_AXIOS, { __esModule: true, default: { post }, post });
  const express = require_('express');
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: MERCHANT_ID }));
    next();
  });
  app.use('/admin/connect', require_(R_CONNECT).default);
  app.use('/admin/charges', require_(R_CHARGES).default);
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const r = await peticion(server.address().port, { method, url, body });
    return { ...r, llamadasPsp };
  } finally {
    await new Promise((r) => server.close(r));
    delete require_.cache[R_AXIOS];
  }
}

const statusConnect = (flags) => pedir({ flags, method: 'GET', url: '/admin/connect/status' });
const confirmBizum = (flags) => pedir({ flags, method: 'POST', url: '/admin/charges/7/confirm-bizum', body: {} });

// El global, APAGADO y explícito: el test no depende del entorno de quien lo corre.
const envPrevio = process.env.BIZUM_MANUAL_ENABLED;
test.before(() => { process.env.BIZUM_MANUAL_ENABLED = 'false'; });
test.after(() => {
  if (envPrevio === undefined) delete process.env.BIZUM_MANUAL_ENABLED;
  else process.env.BIZUM_MANUAL_ENABLED = envPrevio;
});

test('1774a ① · /admin/connect/status con override ON y global OFF dice bizumEnabled: true', async () => {
  const r = await statusConnect({ BIZUM_MANUAL_ENABLED: true });
  assert.equal(r.status, 200, JSON.stringify(r.cuerpo));
  assert.equal(r.cuerpo.bizumEnabled, true,
    'el comercio tiene BIZUM_MANUAL_ENABLED: true en merchants.flags y la tarjeta «Cobros» dice que no: '
    + 'la ruta no le pasa `flags` a isFlagEnabled y contesta el global');
  // La columna se lee para decidir; no sale en la respuesta.
  assert.equal('flags' in r.cuerpo, false, 'la respuesta no debe llevar merchants.flags');
});

test('1774a ② · control negativo: override false con global OFF → bizumEnabled: false', async () => {
  const r = await statusConnect({ BIZUM_MANUAL_ENABLED: false });
  assert.equal(r.status, 200);
  assert.equal(r.cuerpo.bizumEnabled, false);
});

test('1774a ③ · sin override, manda el global (OFF) → bizumEnabled: false', async () => {
  const r = await statusConnect({});
  assert.equal(r.status, 200);
  assert.equal(r.cuerpo.bizumEnabled, false);
});

test('1774a ④ · positivo: confirm-bizum con override ON ya pasa la puerta del flag (no 409 bizum_disabled)', async () => {
  const r = await confirmBizum({ BIZUM_MANUAL_ENABLED: true });
  assert.notEqual(r.cuerpo?.error, 'bizum_disabled', JSON.stringify(r.cuerpo));
  assert.equal(r.status, 200, JSON.stringify(r.cuerpo));
  assert.equal(r.llamadasPsp.length, 1, 'confirm-bizum encadena el post-pago una vez');
});

test('1774a ⑤ · confirm-bizum con override false → 409 bizum_disabled (la puerta existe)', async () => {
  const r = await confirmBizum({ BIZUM_MANUAL_ENABLED: false });
  assert.equal(r.status, 409);
  assert.equal(r.cuerpo?.error, 'bizum_disabled');
  assert.equal(r.llamadasPsp.length, 0);
});

test('1774a ⑥ · las dos rutas dan la MISMA respuesta para el mismo comercio', async () => {
  for (const flags of [{ BIZUM_MANUAL_ENABLED: true }, { BIZUM_MANUAL_ENABLED: false }, {}]) {
    const s = await statusConnect(flags);
    const c = await confirmBizum(flags);
    const confirmVe = c.cuerpo?.error !== 'bizum_disabled';
    assert.equal(s.cuerpo.bizumEnabled, confirmVe, `discrepan con flags=${JSON.stringify(flags)}`);
  }
});

// ── SCRUM-1777 · `/admin/me` y `/admin/merchant`, por la app real ─────────────────────────────

const APP = await montarAppReal();
test.after(() => APP.cerrar());

/** Pide `ruta` a la app real para un comercio con esa columna `flags` y ese global. */
async function pedirApp(ruta, { flags, global = 'false', campos = {}, rol = 'PROPIETARIO' }) {
  const sesiones = sesionesDe(MERCHANT_ID, { id: 9, name: 'T', role: 'tecnico', status: 'active' });
  const fila = { ...filaComercio(flags), name: 'QA 1777', email: 'qa1777@test.local', ...campos };
  bancoDePrisma().programar({
    authSession: sesiones.tabla,
    merchant: { findUnique: async ({ where, select }) => (where.id === MERCHANT_ID ? proyectar(fila, select) : null) },
  });
  const previo = process.env.BIZUM_MANUAL_ENABLED;
  process.env.BIZUM_MANUAL_ENABLED = global;
  try {
    const r = await APP.pedir(ruta, { token: sesiones[rol] });
    assert.equal(r.status, 200, `🔴 CIEGO: ${ruta} contestó ${r.status}: ${r.texto.slice(0, 200)}`);
    return r.json;
  } finally {
    process.env.BIZUM_MANUAL_ENABLED = previo;
  }
}

const ON = { BIZUM_MANUAL_ENABLED: true };
const OFF = { BIZUM_MANUAL_ENABLED: false };
/** [columna `flags` del negocio, global, lo que tiene que decir la pantalla]. */
const TABLA = [
  [ON, 'false', true], [OFF, 'true', false],
  // Sin nada propio, manda el global: lo mismo que antes de SCRUM-1777.
  [null, 'false', false], [null, 'true', true], [{}, 'false', false], [{}, 'true', true],
];
const SIN_TELEFONO = { bizumPhone: null, whatsappPhone: null };

test('1777 ① · /admin/me: manda lo del negocio sobre el global, en los dos sentidos', async () => {
  for (const [flags, global, esperado] of TABLA) {
    const me = await pedirApp('/admin/me', { flags, global });
    assert.equal(me.bizumManualEnabled, esperado, `flags=${JSON.stringify(flags)} global=${global}`);
  }
});

test('1777 ② · /admin/me: el aviso de Bizum sin teléfono sigue el interruptor del negocio', async () => {
  for (const [flags, global, esperado] of TABLA) {
    const me = await pedirApp('/admin/me', { flags, global, campos: SIN_TELEFONO });
    assert.equal(me.bizumSinTelefono, esperado ? 'falta_telefono' : 'no_aplica', `flags=${JSON.stringify(flags)} global=${global}`);
  }
});

test('1777 ③ · /admin/merchant: viasDeCobro.bizum manda lo del negocio sobre el global, en los dos sentidos', async () => {
  for (const [flags, global, esperado] of TABLA) {
    const { viasDeCobro } = await pedirApp('/admin/merchant', { flags, global });
    assert.deepEqual([viasDeCobro.bizum, viasDeCobro.cobroManual], [esperado, esperado], `flags=${JSON.stringify(flags)} global=${global}`);
  }
});

test('1777 ④ · la columna `flags` en crudo no sale por donde no salía: /admin/me y el perfil del técnico', async () => {
  for (const rol of ['PROPIETARIO', 'TECNICO']) {
    const me = await pedirApp('/admin/me', { flags: ON, rol });
    assert.equal('flags' in me, false, `/admin/me (${rol}) lleva merchants.flags`);
  }
  const reducido = await pedirApp('/admin/merchant', { flags: ON, rol: 'TECNICO' });
  assert.equal(reducido.id, MERCHANT_ID, '🔴 CIEGO: no es el perfil reducido');
  assert.deepEqual(['flags' in reducido, 'viasDeCobro' in reducido], [false, false]);
});
