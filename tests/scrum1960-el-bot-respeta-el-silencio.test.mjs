// tests/scrum1960-el-bot-respeta-el-silencio.test.mjs — SCRUM-1960 (carril J2)
//
// ¿LE CONTESTA EL BOT A UN CLIENTE SILENCIADO? — preguntado ejecutando las dos vías que responden a
// un entrante: el bot (`botFlow.service.ts`, `handleBotMessage`) y el flujo clásico del webhook
// (`whatsappIncoming.routes.ts`, `handleIncomingText`, al que sólo se llega por el router).
//
// El silencio es de S1 (`src/core/envios/puertaDeEnvio.ts`, `CLIENTES_SILENCIADOS` en
// `merchants.flags`, diseño firmado en SCRUM-1656 c.23150: «Silenciado: no se le envía nada»). El
// sumidero `whatsapp.ts` ya pregunta a la puerta en sus ocho vías (SCRUM-1953), pero el motivo
// `cliente_silenciado` sólo puede saltar si el envío lleva `log: { customerId }`
// (`puertaDeEnvio.ts`, `decidirCorte`): sin `customerId` la puerta no sabe A QUIÉN va el mensaje.
// Este fichero mide que la respuesta a un cliente silenciado NO sale y deja su fila failed.
//
// LO QUE SE DOBLA Y LO QUE NO (la técnica es la de `scrum1953-la-puerta-corta-las-ocho-vias`):
//  · LA BASE: doble inyectado en `require.cache` ANTES de cargar nada de `dist/`. Contesta desde un
//    escenario mutable: los clientes de ese número, su presupuesto en `sent` y los `flags` del merchant.
//  · META: `WHATSAPP_DRY_RUN=1` + `globalThis.__waDryRunOutbox`. En dry-run los senders pasan TODOS
//    sus guards y el buzón se escribe en la línea que, sin dry-run, llama a Graph (`metaHttp.post`):
//    «una entrada en el buzón» es «una llamada a Graph». No se dobla `fetch` porque el sumidero no lo
//    usa para enviar (sale por `axios`), y sin dry-run un proceso de test LANZA antes de salir
//    (`asegurarSalidaAMetaPermitida`, SCRUM-180).
//  · NO se dobla ningún sender, ni la puerta, ni el bot, ni el router: son los de `dist/`, tal cual.
//  · EL WEBHOOK: el router real montado en express, con un POST firmado por `node:http` (técnica de
//    `scrum1326-vale-pregunta-una-vez`). `handleIncomingText` no se exporta, y sacar el handler de su
//    ruta probaría el handler, no la ruta (A10, SCRUM-1344).
//
// ⛔ No sale un byte hacia Meta ni se toca ninguna base. Los números son del rango imposible.

// ANTES de cargar `dist/`: `config` se congela al importarse, y el botón de envíos tiene precedencia
// merchant > env: un OFF en el entorno de quien corre esto apagaría también los controles positivos.
process.env.WHATSAPP_DRY_RUN = '1';
delete process.env.OUTBOUND_TO_CUSTOMERS_ENABLED;

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { telefonoDePrueba } from '../scripts/_telefonos-prueba.mjs';
import { ocurrenciasEnElRepositorio } from './_ancla-en-el-repositorio.mjs'; // SCRUM-796

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

const requiere = createRequire(import.meta.url);

// El merchant NO es el 1: el 1 es el demo y `demoSendBlocked` lo corta por su cuenta (V0-2).
const MERCHANT = 1960;
const CLIENTE = 19601;
const OTRO_CLIENTE = 19602;
const PRO = telefonoDePrueba(19600009);
// Un número por caso: el webhook admite 20 entrantes por número y hora (SCRUM-1509h), y así ningún
// caso hereda el cupo ni la memoria de otro.
const DESDE_BOT_SILENCIADO = telefonoDePrueba(19600001);
const DESDE_BOT_CONTROL = telefonoDePrueba(19600002);
const DESDE_WEBHOOK_SILENCIADO = telefonoDePrueba(19600003);
const DESDE_WEBHOOK_CONTROL = telefonoDePrueba(19600004);

const SILENCIADO = { CLIENTES_SILENCIADOS: [{ id: CLIENTE, desde: '2026-12-11T00:00:00.000Z' }] };
const SILENCIADO_OTRO = { CLIENTES_SILENCIADOS: [{ id: OTRO_CLIENTE, desde: '2026-12-11T00:00:00.000Z' }] };

// ── EL DOBLE DE LA BASE ────────────────────────────────────────────────────────────────────────
const escenario = {
  /** `merchants.flags` del comercio que la puerta lee. */
  flags: null,
  /** Lo que devuelve «¿de quién es este número?» (`customer.findMany` que NO es la consulta de la baja). */
  clientes: [],
  /** Los presupuestos del cliente; `quote.findMany` filtra por el `status` que pida. */
  presupuestos: [],
  /** Lecturas de la PUERTA: las de `merchant.findUnique` que piden `flags`. */
  lecturasDeLaPuerta: 0,
  /** Veces que alguien preguntó de quién es el número (prueba de que el flujo llegó a la identidad). */
  consultasDeIdentidad: 0,
  /** Veces que alguien leyó los presupuestos en `sent` (prueba de que llegó a `handleIncomingText`). */
  consultasDePresupuestos: 0,
  /** Filas que el sender intentó dejar en WA-0b (`whatsAppMessage.create`). */
  rastro: [],
};

function dobleDeLaBase() {
  const porDefecto = (metodo) => {
    if (metodo === 'findMany') return [];
    if (metodo === 'count') return 0;
    if (metodo === 'findUnique' || metodo === 'findFirst') return null;
    return {};
  };
  const propias = {
    // Una sola fila de merchant que sirve a los dos lectores: el bot (nombre, teléfono del pro) y la
    // puerta (`country` y `flags`).
    'merchant.findUnique': (args) => {
      if (args?.select?.flags === true) escenario.lecturasDeLaPuerta += 1;
      return {
        id: MERCHANT, name: 'Fontanería de prueba', legalName: null, whatsappPhone: PRO,
        email: null, notifyEmailOnQuoteAccepted: false, country: 'ES', flags: escenario.flags,
        llevaLibrosPorSii: false, timezone: 'Europe/Madrid',
      };
    },
    // La baja (`isWaOptedOut`) pregunta con `waOptOut: true`: nadie está de baja aquí.
    'customer.findMany': (args) => {
      if (args?.where?.waOptOut === true) return [];
      escenario.consultasDeIdentidad += 1;
      return escenario.clientes.map((c) => ({ ...c }));
    },
    'quote.findMany': (args) => {
      if (args?.where?.status === 'sent') escenario.consultasDePresupuestos += 1;
      const estado = args?.where?.status;
      return escenario.presupuestos.filter((q) => estado === undefined || q.status === estado).map((q) => ({ ...q }));
    },
    'whatsAppMessage.create': (args) => { escenario.rastro.push(args.data); return {}; },
  };
  const modelo = (nombre) => new Proxy({}, {
    get: (_t, metodo) => async (args) => {
      const propia = propias[`${nombre}.${String(metodo)}`];
      return propia ? propia(args) : porDefecto(String(metodo));
    },
  });
  const cache = new Map();
  const cliente = new Proxy({}, {
    get: (_t, prop) => {
      const nombre = String(prop);
      if (nombre === '$transaction') return async (arg) => (typeof arg === 'function' ? arg(cliente) : Promise.all(arg));
      if (nombre.startsWith('$')) return async () => undefined;
      if (!cache.has(nombre)) cache.set(nombre, modelo(nombre));
      return cache.get(nombre);
    },
  });
  return cliente;
}

const rutaPrisma = requiere.resolve('../dist/core/db/prisma.js');
requiere.cache[rutaPrisma] = { id: rutaPrisma, filename: rutaPrisma, loaded: true, exports: { prisma: dobleDeLaBase() } };
const { handleBotMessage } = requiere('../dist/modules/whatsappBot/domain/botFlow.service.js');
const { config } = requiere('../dist/core/config/env.js');
const routerDelWebhook = requiere('../dist/modules/whatsappBot/app/routes/whatsappIncoming.routes.js').default;

/** El cliente de UN solo negocio, con o sin un presupuesto en `sent`. */
function prepararEscenario({ flags, conPresupuesto = false }) {
  assert.notEqual(MERCHANT, 1, 'el 1 es el demo: su freno se confundiría con la puerta');
  assert.notEqual(CLIENTE, OTRO_CLIENTE, 'si los dos clientes fueran el mismo, la precisión del silencio pasaría en vacío');
  Object.assign(escenario, {
    flags,
    clientes: [{ id: CLIENTE, merchantId: MERCHANT, name: 'Ana' }],
    presupuestos: conPresupuesto
      ? [{ id: 19603, merchantId: MERCHANT, customerId: CLIENTE, status: 'sent', quoteNumber: 'P-1960', total: 100, currency: 'EUR' }]
      : [],
    lecturasDeLaPuerta: 0,
    consultasDeIdentidad: 0,
    consultasDePresupuestos: 0,
    rastro: [],
  });
}

/** Lo que dejó el corte del silencio: las filas failed con su motivo. */
const filasDelSilencio = () => escenario.rastro.filter((f) => f.status === 'failed' && f.error === 'cliente_silenciado');

/** Un cliente escribe al BOT. Devuelve lo que salió hacia Graph y lo que contestó el bot. */
async function escribirAlBot(desde, texto, flags) {
  prepararEscenario({ flags });
  const buzon = [];
  globalThis.__waDryRunOutbox = buzon;
  try {
    const gestionado = await handleBotMessage(desde, { text: texto });
    return { gestionado, buzon };
  } finally {
    delete globalThis.__waDryRunOutbox;
  }
}

/**
 * Un cliente escribe por el WEBHOOK real, con el bot APAGADO (`BOT_INBOUND_ENABLED` en OFF): el
 * texto cae en `handleIncomingText`. El router contesta 200 ANTES de procesar, así que se espera a
 * que salga algo (al buzón o como fila failed) y luego a que pare.
 */
async function escribirAlWebhook(desde, texto, flags) {
  prepararEscenario({ flags, conPresupuesto: true });
  const buzon = [];
  globalThis.__waDryRunOutbox = buzon;
  const express = requiere('express');
  const app = express();
  app.use(express.json({ verify: (req, _res, buf) => { req.rawBody = buf; } }));
  app.use('/webhooks/whatsapp', routerDelWebhook);
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const SECRETO = 'secreto-de-prueba-scrum1960';
  const secretoAntes = config.WHATSAPP_APP_SECRET;
  const botAntes = process.env.BOT_INBOUND_ENABLED;
  config.WHATSAPP_APP_SECRET = SECRETO;
  process.env.BOT_INBOUND_ENABLED = 'false';
  try {
    const cuerpo = JSON.stringify({ entry: [{ changes: [{ field: 'messages', value: { messages: [
      { from: desde, id: `wamid.s1960.${process.pid}.${desde}`, type: 'text', text: { body: texto } },
    ] } }] }] });
    const firma = 'sha256=' + crypto.createHmac('sha256', SECRETO).update(cuerpo).digest('hex');
    // `node:http` con `agent: false`, NUNCA `fetch` (SCRUM-1204, ver scrum910d).
    const estado = await new Promise((ok, ko) => {
      const req = http.request({ host: '127.0.0.1', port: server.address().port, path: '/webhooks/whatsapp',
        method: 'POST', agent: false,
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(cuerpo), 'X-Hub-Signature-256': firma } },
      (res) => { res.resume(); res.on('end', () => ok(res.statusCode)); });
      req.on('error', ko);
      req.end(cuerpo);
    });
    assert.equal(estado, 200, 'CIEGO: el webhook no aceptó el mensaje firmado; lo de abajo no mediría nada');
    const hecho = () => buzon.length + escenario.rastro.filter((f) => f.status === 'failed').length;
    for (let i = 0; i < 300 && hecho() === 0; i++) await new Promise((r) => setTimeout(r, 10));
    for (let antes = -1; antes !== hecho();) { antes = hecho(); await new Promise((r) => setTimeout(r, 40)); }
    return { buzon: [...buzon] };
  } finally {
    delete globalThis.__waDryRunOutbox;
    config.WHATSAPP_APP_SECRET = secretoAntes;
    if (botAntes === undefined) delete process.env.BOT_INBOUND_ENABLED; else process.env.BOT_INBOUND_ENABLED = botAntes;
    await new Promise((r) => server.close(r));
  }
}

// ───────────────────────────────────────────────────────────────────────────────────────────────
// 1 · EL BOT · el cliente silenciado escribe «hola» sin sesión: no sale nada, y queda su fila
// ───────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1960 🔴 bot: un cliente SILENCIADO que escribe «hola» no recibe NADA y queda fila failed cliente_silenciado', async () => {
  const { gestionado, buzon } = await escribirAlBot(DESDE_BOT_SILENCIADO, 'hola', SILENCIADO);
  assert.equal(gestionado, true, 'CIEGO: el bot no gestionó el «hola»; lo de abajo no mediría nada');
  assert.ok(escenario.consultasDeIdentidad >= 1, 'CIEGO: el bot no llegó a preguntar de quién es el número');
  assert.equal(buzon.length, 0,
    `🔴 el bot CONTESTA a un cliente silenciado: ${buzon.length} llamada(s) a Graph: ${JSON.stringify(buzon)}`);
  const filas = filasDelSilencio();
  assert.ok(filas.length >= 1,
    `el silencio tiene que dejar fila failed con motivo cliente_silenciado, y no deja ninguna: ${JSON.stringify(escenario.rastro)}`);
  for (const f of filas) {
    assert.equal(f.merchantId, MERCHANT, `la fila del corte no es del merchant del cliente: ${JSON.stringify(f)}`);
    assert.equal(f.customerId, CLIENTE, `la fila del corte no lleva al cliente silenciado: ${JSON.stringify(f)}`);
    assert.equal(f.toPhone, DESDE_BOT_SILENCIADO, `la fila del corte no lleva el número que escribió: ${JSON.stringify(f)}`);
  }
});

test('SCRUM-1960 ✅ bot: el MISMO cliente sin silencio sí recibe respuesta, y el silencio de OTRO cliente no le corta', async () => {
  const sinSilencio = await escribirAlBot(DESDE_BOT_CONTROL, 'hola', {});
  assert.equal(sinSilencio.gestionado, true, 'CIEGO: el bot no gestionó el «hola»');
  assert.ok(sinSilencio.buzon.length >= 1, `sin silencio el bot no contestó: ${JSON.stringify(escenario.rastro)}`);
  assert.ok(escenario.lecturasDeLaPuerta >= 1, 'CIEGO: el bot envió sin que el sumidero preguntara a la puerta');
  assert.deepEqual(filasDelSilencio(), [], 'sin silencio no puede quedar fila cliente_silenciado');
  // PRECISIÓN: el silencio es de UN cliente. Sin esto, «el bot no contesta nunca» pasaría por arreglo.
  const otro = await escribirAlBot(DESDE_BOT_CONTROL, 'hola', SILENCIADO_OTRO);
  assert.ok(otro.buzon.length >= 1, `el silencio de OTRO cliente cortó la respuesta a este: ${JSON.stringify(escenario.rastro)}`);
  assert.deepEqual(filasDelSilencio(), [], 'el silencio de otro cliente dejó fila cliente_silenciado en este');
});

// ───────────────────────────────────────────────────────────────────────────────────────────────
// 3 · EL WEBHOOK CON EL BOT APAGADO · `handleIncomingText`: un presupuesto en `sent` y un texto que
//     no es decisión («qué tal»)
// ───────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1960 🔴 webhook: un cliente SILENCIADO con un presupuesto enviado que escribe «qué tal» no recibe NADA y queda fila failed cliente_silenciado', async () => {
  const { buzon } = await escribirAlWebhook(DESDE_WEBHOOK_SILENCIADO, 'qué tal', SILENCIADO);
  assert.ok(escenario.consultasDePresupuestos >= 1, 'CIEGO: el texto no llegó a handleIncomingText (nadie leyó los presupuestos en sent)');
  assert.equal(buzon.length, 0,
    `🔴 el webhook CONTESTA a un cliente silenciado: ${buzon.length} llamada(s) a Graph: ${JSON.stringify(buzon)}`);
  const filas = filasDelSilencio();
  assert.ok(filas.length >= 1,
    `el silencio tiene que dejar fila failed con motivo cliente_silenciado, y no deja ninguna: ${JSON.stringify(escenario.rastro)}`);
  for (const f of filas) {
    assert.equal(f.merchantId, MERCHANT, `la fila del corte no es del merchant del cliente: ${JSON.stringify(f)}`);
    assert.equal(f.customerId, CLIENTE, `la fila del corte no lleva al cliente silenciado: ${JSON.stringify(f)}`);
    assert.equal(f.toPhone, DESDE_WEBHOOK_SILENCIADO, `la fila del corte no lleva el número que escribió: ${JSON.stringify(f)}`);
  }
});

test('SCRUM-1960 ✅ webhook: el MISMO cliente sin silencio sí recibe respuesta a su «qué tal»', async () => {
  const { buzon } = await escribirAlWebhook(DESDE_WEBHOOK_CONTROL, 'qué tal', {});
  assert.ok(escenario.consultasDePresupuestos >= 1, 'CIEGO: el texto no llegó a handleIncomingText (nadie leyó los presupuestos en sent)');
  assert.ok(buzon.length >= 1, `sin silencio el webhook no contestó: ${JSON.stringify(escenario.rastro)}`);
  assert.ok(escenario.lecturasDeLaPuerta >= 1, 'CIEGO: el webhook envió sin que el sumidero preguntara a la puerta');
  assert.deepEqual(filasDelSilencio(), [], 'sin silencio no puede quedar fila cliente_silenciado');
});

// Catálogo de la casa (scripts/meta-guard-mutaciones.mjs): quitar el customerId de cada vía devuelve el defecto.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El bot deja de saber quién le escribe: el menú vuelve a salir para el cliente silenciado.
    fichero: 'src/modules/whatsappBot/domain/botFlow.service.ts',
    de: '  const clienteDelMensaje = customer.merchantId === merchantId ? customer.id : null;',
    a: '  const clienteDelMensaje = null as number | null;',
    cae: 'SCRUM-1960 🔴 bot: un cliente SILENCIADO que escribe «hola» no recibe NADA y queda fila failed cliente_silenciado',
  },
  {
    // El webhook deja de pasar la ficha del presupuesto en la rama «no entiendo».
    fichero: 'src/modules/whatsappBot/app/routes/whatsappIncoming.routes.ts',
    de: '      log: { customerId: quote.customerId }, // SCRUM-1960: la ficha del presupuesto, de este negocio (rama «no entiendo»)',
    a: '      log: { customerId: null },',
    cae: 'SCRUM-1960 🔴 webhook: un cliente SILENCIADO con un presupuesto enviado que escribe «qué tal» no recibe NADA y queda fila failed cliente_silenciado',
  },
];

test('SCRUM-1960 · el meta-guard lee mis mutaciones y cada ancla aparece UNA vez', async () => {
  const { mutacionesDeclaradas } = await import('../scripts/meta-guard-mutaciones.mjs');
  const mias = mutacionesDeclaradas(leer('tests/scrum1960-el-bot-respeta-el-silencio.test.mjs'), 'scrum1960.test.mjs');
  assert.equal(mias.length, MUTACIONES_QUE_ME_TUMBAN.length,
    `🔴 el meta-guard ve ${mias.length} de mis ${MUTACIONES_QUE_ME_TUMBAN.length} mutaciones`);
  for (const m of mias) {
    const oc = ocurrenciasEnElRepositorio(m, RAIZ);
    assert.ok(oc.medible, `🔴 CIEGO: no puedo contar el ancla de ${m.fichero} — ${oc.motivo}`);
    assert.equal(oc.veces, 1, `🔴 el texto \`de\` no aparece EXACTAMENTE UNA VEZ en ${m.fichero}`);
    assert.ok(MUTACIONES_QUE_ME_TUMBAN.some((d) => d.cae === m.cae), `el meta-guard ha leído un \`cae\` que no es el mío: ${m.cae}`);
  }
});
