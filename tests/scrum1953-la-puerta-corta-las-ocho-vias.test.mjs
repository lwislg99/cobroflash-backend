// tests/scrum1953-la-puerta-corta-las-ocho-vias.test.mjs — SCRUM-1953 (carril J2)
//
// ¿SALE UN WHATSAPP CON EL BOTÓN DE ENVÍOS EN OFF, O A UN CLIENTE SILENCIADO? — preguntado a los OCHO
// senders de `whatsapp.ts`, ejecutándolos.
//
// La puerta es de S1 (`src/core/envios/puertaDeEnvio.ts`, SCRUM-1915): el botón de emergencia del
// merchant (`OUTBOUND_TO_CUSTOMERS_ENABLED`, fila P firmada en SCRUM-1656 c.23102: «OFF corta TODO
// envío a cliente final … dejando fila failed con motivo · no corta avisos al merchant ni
// magic-link») y su lista de silenciados (`CLIENTES_SILENCIADOS`, c.23150). Este fichero mide que el
// SUMIDERO la pregunta en sus ocho vías, que la respuesta se respeta y que falla cerrada.
//
// LO QUE SE DOBLA Y LO QUE NO (la técnica es la de `scrum1262-la-baja-corta-todas-las-vias`):
//  · LA BASE: doble inyectado en `require.cache` ANTES de cargar nada de `dist/`. `merchant.findUnique`
//    contesta desde un escenario mutable (`{ country: 'ES', flags }`) o lanza.
//  · META: `WHATSAPP_DRY_RUN=1` + `globalThis.__waDryRunOutbox`. En dry-run los senders pasan TODOS sus
//    guards y sólo se saltan la llamada HTTP: «no está en el buzón» significa «un guard lo cortó».
//  · NO se dobla ningún sender ni la puerta: son los de `dist/`, tal cual.
//
// ⛔ No sale un byte hacia Meta ni se toca ninguna base. Los números son del rango imposible.

// ANTES de cargar `dist/`: `config` se congela al importarse, y el botón tiene precedencia
// merchant > env: un OFF en el entorno de quien corre esto apagaría también el control positivo.
process.env.WHATSAPP_DRY_RUN = '1';
delete process.env.OUTBOUND_TO_CUSTOMERS_ENABLED;

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { telefonoDePrueba } from '../scripts/_telefonos-prueba.mjs';
import { casosEscritos } from './_casos-escritos.mjs';
import { ocurrenciasEnElRepositorio } from './_ancla-en-el-repositorio.mjs'; // SCRUM-796

const requiere = createRequire(import.meta.url);
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ts = requiere('typescript');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

// El merchant NO es el 1: el 1 es el demo y `demoSendBlocked` lo corta por su cuenta (V0-2).
const MERCHANT = 1953;
const CLIENTE = 19531;
const OTRO_CLIENTE = 19532;
const DESTINO = telefonoDePrueba(19530001);
const DE_BAJA = telefonoDePrueba(19530002);

const APAGADO = { OUTBOUND_TO_CUSTOMERS_ENABLED: false };
const SILENCIADO = { CLIENTES_SILENCIADOS: [{ id: CLIENTE, desde: '2026-12-04T00:00:00.000Z' }] };

// ── EL DOBLE DE LA BASE ────────────────────────────────────────────────────────────────────────
const escenario = {
  /** `merchants.flags` del comercio que la puerta lee. */
  flags: null,
  /** Si es `true`, `merchant.findUnique` REVIENTA (base caída). */
  merchantLanza: false,
  /** Lecturas de la PUERTA: las que piden `flags`. La reserva del tope también lee el merchant (sólo
   *  `timezone`), y contarla haría que una vía sin puerta pareciera consultada. */
  lecturasDeLaPuerta: 0,
  /** Lo que devuelve la consulta de la baja (`customer.findMany`). */
  dadosDeBaja: [],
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
    'merchant.findUnique': (args) => {
      if (args?.select?.flags === true) escenario.lecturasDeLaPuerta += 1;
      if (escenario.merchantLanza) throw new Error('P1001: la base no responde (doble de SCRUM-1953)');
      return { country: 'ES', flags: escenario.flags };
    },
    'customer.findMany': () => escenario.dadosDeBaja,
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
      // La reserva del tope (SCRUM-1513) abre una transacción: el doble hace lo que hace Prisma.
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
const wa = requiere('../dist/integrations/whatsapp.js');
const { buildMerchantAlert } = requiere('../dist/integrations/whatsappTemplates.js');

// ── LAS OCHO VÍAS ──────────────────────────────────────────────────────────────────────────────
// `fila`: el `type` y el `templateName` que deja la fila del corte (los mismos que la de la baja de esa
// vía). `alMerchant`: si su firma admite `exentoDeLaPuerta` (las únicas con un llamador al merchant hoy).
const plantilla = () => buildMerchantAlert({ customerName: 'Cliente', action: 'te ha escrito', detail: 'ref' });
const NOMBRE_PLANTILLA = plantilla().templateName;
const VIAS = [
  { nombre: 'sendWhatsAppTemplate', alMerchant: true, fila: { type: 'template', templateName: NOMBRE_PLANTILLA },
    args: () => plantilla() },
  { nombre: 'sendWhatsAppWindowFirst', alMerchant: false, fila: { type: 'service', templateName: NOMBRE_PLANTILLA },
    args: () => ({ windowText: 'hola', template: plantilla() }) },
  { nombre: 'sendWhatsAppText', alMerchant: true, fila: { type: 'service', templateName: null },
    args: () => ({ text: 'hola' }) },
  { nombre: 'sendWhatsAppButtons', alMerchant: true, fila: { type: 'service', templateName: null },
    args: () => ({ bodyText: 'hola', buttons: [{ id: 'a', title: 'A' }] }) },
  { nombre: 'sendWhatsAppList', alMerchant: false, fila: { type: 'service', templateName: null },
    args: () => ({ bodyText: 'hola', buttonText: 'Ver', rows: [{ id: 'a', title: 'A' }] }) },
  { nombre: 'sendWhatsAppCtaUrl', alMerchant: true, fila: { type: 'service', templateName: null },
    args: () => ({ bodyText: 'hola', buttonText: 'Abrir', url: 'https://example.invalid/x' }) },
  { nombre: 'sendWhatsAppDocument', alMerchant: false, fila: { type: 'service', templateName: null },
    args: () => ({ link: 'https://example.invalid/x.pdf' }) },
  { nombre: 'sendWhatsAppLocationRequest', alMerchant: false, fila: { type: 'service', templateName: null },
    args: () => ({ bodyText: 'hola' }) },
];
const AL_MERCHANT = VIAS.filter((v) => v.alMerchant);

/** Ejecuta un sender de verdad contra el escenario dado y devuelve lo que salió. */
async function enviar(via, { to = DESTINO, flags = null, merchantLanza = false, dadosDeBaja = [], customerId = CLIENTE, extra = {} } = {}) {
  Object.assign(escenario, { flags, merchantLanza, dadosDeBaja, lecturasDeLaPuerta: 0, rastro: [] });
  const buzon = [];
  globalThis.__waDryRunOutbox = buzon;
  try {
    const resultado = await wa[via.nombre]({
      to, merchantId: MERCHANT, ...via.args(), log: { customerId, relatedType: null, relatedId: null }, ...extra,
    });
    return { resultado, buzon, rastro: [...escenario.rastro], lecturas: escenario.lecturasDeLaPuerta };
  } finally {
    delete globalThis.__waDryRunOutbox;
  }
}

/** Lo que tiene que pasar cuando la puerta corta: nada en el buzón, el motivo, y SU fila. */
function asertarCorte(via, { resultado, buzon, rastro }, motivo, customerId = CLIENTE) {
  assert.equal(buzon.length, 0, `🔴 ${via.nombre} ENVÍA con la puerta cerrada (${motivo}): ${JSON.stringify(buzon)}`);
  assert.equal(resultado.ok, false, `el sender dice que envió: ${JSON.stringify(resultado)}`);
  assert.equal(resultado.reason, motivo, `el motivo debería ser ${motivo}: ${JSON.stringify(resultado)}`);
  const filas = rastro.filter((f) => f.status === 'failed' && f.error === motivo);
  assert.equal(filas.length, 1, `el corte tiene que dejar UNA fila failed con motivo, y deja ${filas.length}: ${JSON.stringify(rastro)}`);
  const [f] = filas;
  assert.equal(f.merchantId, MERCHANT);
  assert.equal(f.customerId, customerId);
  assert.equal(f.toPhone, DESTINO);
  assert.equal(f.type, via.fila.type, `la fila del corte no lleva el tipo de la vía: ${JSON.stringify(f)}`);
  assert.equal(f.templateName ?? null, via.fila.templateName, `la fila del corte no lleva la plantilla de la vía: ${JSON.stringify(f)}`);
  assert.equal(f.costEstimate, 0, 'un envío que no salió no cuesta');
}

// ───────────────────────────────────────────────────────────────────────────────────────────────
// POBLACIÓN
// ───────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1953 · POBLACIÓN: los senders de `whatsapp.ts` son exactamente los 8 de la tabla', () => {
  // Si nace un noveno sender, este caso cae y obliga a meterlo en la tabla (y en los casos de abajo).
  const exportados = Object.keys(wa).filter((k) => /^sendWhatsApp/.test(k)).sort();
  assert.deepEqual(exportados, VIAS.map((v) => v.nombre).sort(),
    '🔴 la lista de senders ha cambiado: la tabla VIAS de este test ya no es la población');
  assert.equal(VIAS.length, 8);
  assert.equal(AL_MERCHANT.length, 4, 'las vías con un llamador al merchant hoy son 4: Template, Text, Buttons y CtaUrl');
  assert.notEqual(CLIENTE, OTRO_CLIENTE, 'si los dos clientes fueran el mismo, la precisión del silencio pasaría en vacío');
  assert.notEqual(MERCHANT, 1, 'el 1 es el demo: su freno se confundiría con la puerta');
});

// ───────────────────────────────────────────────────────────────────────────────────────────────
// (a) EL BOTÓN EN OFF · no sale nada, y queda la fila
// ───────────────────────────────────────────────────────────────────────────────────────────────
const cortaElOff = casosEscritos(VIAS, (via) => `SCRUM-1953 🔴 (a) ${via.nombre}: con el botón de envíos en OFF no sale NADA y queda fila failed con motivo`, async (via) => {
  const r = await enviar(via, { flags: APAGADO });
  assert.ok(r.lecturas >= 1, `CIEGO: ${via.nombre} no consultó la puerta`);
  asertarCorte(via, r, 'envios_apagados');
});
test('SCRUM-1953 🔴 (a) sendWhatsAppTemplate: con el botón de envíos en OFF no sale NADA y queda fila failed con motivo', cortaElOff(0));
test('SCRUM-1953 🔴 (a) sendWhatsAppWindowFirst: con el botón de envíos en OFF no sale NADA y queda fila failed con motivo', cortaElOff(1));
test('SCRUM-1953 🔴 (a) sendWhatsAppText: con el botón de envíos en OFF no sale NADA y queda fila failed con motivo', cortaElOff(2));
test('SCRUM-1953 🔴 (a) sendWhatsAppButtons: con el botón de envíos en OFF no sale NADA y queda fila failed con motivo', cortaElOff(3));
test('SCRUM-1953 🔴 (a) sendWhatsAppList: con el botón de envíos en OFF no sale NADA y queda fila failed con motivo', cortaElOff(4));
test('SCRUM-1953 🔴 (a) sendWhatsAppCtaUrl: con el botón de envíos en OFF no sale NADA y queda fila failed con motivo', cortaElOff(5));
test('SCRUM-1953 🔴 (a) sendWhatsAppDocument: con el botón de envíos en OFF no sale NADA y queda fila failed con motivo', cortaElOff(6));
test('SCRUM-1953 🔴 (a) sendWhatsAppLocationRequest: con el botón de envíos en OFF no sale NADA y queda fila failed con motivo', cortaElOff(7));
cortaElOff.todos();

// ───────────────────────────────────────────────────────────────────────────────────────────────
// (b) EL CLIENTE SILENCIADO · a él no le sale nada; a otro cliente del mismo merchant, sí
// ───────────────────────────────────────────────────────────────────────────────────────────────
const cortaElSilencio = casosEscritos(VIAS, (via) => `SCRUM-1953 🔴 (b) ${via.nombre}: al cliente SILENCIADO no le sale nada, y a otro cliente sí`, async (via) => {
  const r = await enviar(via, { flags: SILENCIADO, customerId: CLIENTE });
  asertarCorte(via, r, 'cliente_silenciado');
  // PRECISIÓN: el silencio es de UN cliente. Sin esto, «no sale nunca» pasaría por arreglo.
  const otro = await enviar(via, { flags: SILENCIADO, customerId: OTRO_CLIENTE });
  assert.equal(otro.resultado.ok, true, `el silencio de un cliente cortó a OTRO: ${JSON.stringify(otro.resultado)}`);
  assert.equal(otro.buzon.length, 1, `a otro cliente debía salir UN mensaje, salieron ${otro.buzon.length}`);
  assert.ok(otro.lecturas >= 1, `CIEGO: ${via.nombre} envió a otro cliente sin consultar la puerta`);
});
test('SCRUM-1953 🔴 (b) sendWhatsAppTemplate: al cliente SILENCIADO no le sale nada, y a otro cliente sí', cortaElSilencio(0));
test('SCRUM-1953 🔴 (b) sendWhatsAppWindowFirst: al cliente SILENCIADO no le sale nada, y a otro cliente sí', cortaElSilencio(1));
test('SCRUM-1953 🔴 (b) sendWhatsAppText: al cliente SILENCIADO no le sale nada, y a otro cliente sí', cortaElSilencio(2));
test('SCRUM-1953 🔴 (b) sendWhatsAppButtons: al cliente SILENCIADO no le sale nada, y a otro cliente sí', cortaElSilencio(3));
test('SCRUM-1953 🔴 (b) sendWhatsAppList: al cliente SILENCIADO no le sale nada, y a otro cliente sí', cortaElSilencio(4));
test('SCRUM-1953 🔴 (b) sendWhatsAppCtaUrl: al cliente SILENCIADO no le sale nada, y a otro cliente sí', cortaElSilencio(5));
test('SCRUM-1953 🔴 (b) sendWhatsAppDocument: al cliente SILENCIADO no le sale nada, y a otro cliente sí', cortaElSilencio(6));
test('SCRUM-1953 🔴 (b) sendWhatsAppLocationRequest: al cliente SILENCIADO no le sale nada, y a otro cliente sí', cortaElSilencio(7));
cortaElSilencio.todos();

// ───────────────────────────────────────────────────────────────────────────────────────────────
// (c) EL AVISO AL MERCHANT · declarado, sale aunque el botón esté en OFF (fila P: «no corta avisos al merchant»)
// ───────────────────────────────────────────────────────────────────────────────────────────────
const avisoAlMerchant = casosEscritos(AL_MERCHANT, (via) => `SCRUM-1953 ✅ (c) ${via.nombre}: el aviso AL MERCHANT declarado sale aunque el botón esté en OFF`, async (via) => {
  const r = await enviar(via, { flags: APAGADO, customerId: null, extra: { exentoDeLaPuerta: 'aviso-al-merchant' } });
  assert.equal(r.resultado.ok, true, `el aviso al merchant no salió con el OFF: ${JSON.stringify(r.resultado)}`);
  assert.equal(r.buzon.length, 1, `debía salir UN aviso, salieron ${r.buzon.length}`);
  assert.equal(r.lecturas, 0, 'un aviso declarado al merchant no necesita preguntar a la puerta');
  // Y la puerta no se mete: con su lectura reventando, no es ELLA quien lo para. (En Template, la reserva
  // del tope lee la misma tabla y tiene su propio fallo cerrado, `tope_no_comprobable`: no es de aquí.)
  const caida = await enviar(via, { merchantLanza: true, customerId: null, extra: { exentoDeLaPuerta: 'aviso-al-merchant' } });
  assert.equal(caida.lecturas, 0, 'un aviso declarado al merchant no pregunta a la puerta, ni con la base caída');
  assert.notEqual(caida.resultado.reason, 'puerta_no_comprobable',
    `con la base caída, la puerta cortó un aviso al merchant: ${JSON.stringify(caida.resultado)}`);
});
test('SCRUM-1953 ✅ (c) sendWhatsAppTemplate: el aviso AL MERCHANT declarado sale aunque el botón esté en OFF', avisoAlMerchant(0));
test('SCRUM-1953 ✅ (c) sendWhatsAppText: el aviso AL MERCHANT declarado sale aunque el botón esté en OFF', avisoAlMerchant(1));
test('SCRUM-1953 ✅ (c) sendWhatsAppButtons: el aviso AL MERCHANT declarado sale aunque el botón esté en OFF', avisoAlMerchant(2));
test('SCRUM-1953 ✅ (c) sendWhatsAppCtaUrl: el aviso AL MERCHANT declarado sale aunque el botón esté en OFF', avisoAlMerchant(3));
avisoAlMerchant.todos();

test('SCRUM-1953 🔴 (c) las vías sin llamador al merchant NO admiten la exención de la puerta', async () => {
  // El parámetro no está en su firma: pasarlo no hace nada, y el OFF las corta igual.
  const sinExencion = VIAS.filter((v) => !v.alMerchant);
  assert.equal(sinExencion.length, 4);
  for (const via of sinExencion) {
    const r = await enviar(via, { flags: APAGADO, extra: { exentoDeLaPuerta: 'aviso-al-merchant' } });
    assert.equal(r.buzon.length, 0, `🔴 ${via.nombre} se acoge a la exención de la puerta y envía con el OFF`);
    assert.equal(r.resultado.reason, 'envios_apagados');
  }
});

// ───────────────────────────────────────────────────────────────────────────────────────────────
// (d) FALLA CERRADA · si la puerta no se puede leer, no sale
// ───────────────────────────────────────────────────────────────────────────────────────────────
const cierraSiRevienta = casosEscritos(VIAS, (via) => `SCRUM-1953 🔴 (d) ${via.nombre}: si la puerta no se puede leer, no sale y queda fila`, async (via) => {
  const r = await enviar(via, { merchantLanza: true });
  assert.ok(r.lecturas >= 1, 'CIEGO: la lectura de la puerta no llegó a hacerse, así que no ha reventado nada');
  asertarCorte(via, r, 'puerta_no_comprobable');
});
test('SCRUM-1953 🔴 (d) sendWhatsAppTemplate: si la puerta no se puede leer, no sale y queda fila', cierraSiRevienta(0));
test('SCRUM-1953 🔴 (d) sendWhatsAppWindowFirst: si la puerta no se puede leer, no sale y queda fila', cierraSiRevienta(1));
test('SCRUM-1953 🔴 (d) sendWhatsAppText: si la puerta no se puede leer, no sale y queda fila', cierraSiRevienta(2));
test('SCRUM-1953 🔴 (d) sendWhatsAppButtons: si la puerta no se puede leer, no sale y queda fila', cierraSiRevienta(3));
test('SCRUM-1953 🔴 (d) sendWhatsAppList: si la puerta no se puede leer, no sale y queda fila', cierraSiRevienta(4));
test('SCRUM-1953 🔴 (d) sendWhatsAppCtaUrl: si la puerta no se puede leer, no sale y queda fila', cierraSiRevienta(5));
test('SCRUM-1953 🔴 (d) sendWhatsAppDocument: si la puerta no se puede leer, no sale y queda fila', cierraSiRevienta(6));
test('SCRUM-1953 🔴 (d) sendWhatsAppLocationRequest: si la puerta no se puede leer, no sale y queda fila', cierraSiRevienta(7));
cierraSiRevienta.todos();

// ───────────────────────────────────────────────────────────────────────────────────────────────
// (e) CONTROL POSITIVO · todo encendido y nadie silenciado: sale, y la puerta SE CONSULTÓ
// ───────────────────────────────────────────────────────────────────────────────────────────────
const sale = casosEscritos(VIAS, (via) => `SCRUM-1953 ✅ (e) ${via.nombre}: con todo encendido sale UN mensaje y la puerta se consultó`, async (via) => {
  const r = await enviar(via, { flags: {} });
  assert.equal(r.resultado.ok, true, `con todo encendido no se envió: ${JSON.stringify(r.resultado)}`);
  assert.equal(r.buzon.length, 1, `debía salir UN mensaje, salieron ${r.buzon.length}`);
  assert.equal(r.buzon[0].to, DESTINO);
  assert.ok(r.lecturas >= 1, `CIEGO: ${via.nombre} envió sin haber preguntado a la puerta`);
});
test('SCRUM-1953 ✅ (e) sendWhatsAppTemplate: con todo encendido sale UN mensaje y la puerta se consultó', sale(0));
test('SCRUM-1953 ✅ (e) sendWhatsAppWindowFirst: con todo encendido sale UN mensaje y la puerta se consultó', sale(1));
test('SCRUM-1953 ✅ (e) sendWhatsAppText: con todo encendido sale UN mensaje y la puerta se consultó', sale(2));
test('SCRUM-1953 ✅ (e) sendWhatsAppButtons: con todo encendido sale UN mensaje y la puerta se consultó', sale(3));
test('SCRUM-1953 ✅ (e) sendWhatsAppList: con todo encendido sale UN mensaje y la puerta se consultó', sale(4));
test('SCRUM-1953 ✅ (e) sendWhatsAppCtaUrl: con todo encendido sale UN mensaje y la puerta se consultó', sale(5));
test('SCRUM-1953 ✅ (e) sendWhatsAppDocument: con todo encendido sale UN mensaje y la puerta se consultó', sale(6));
test('SCRUM-1953 ✅ (e) sendWhatsAppLocationRequest: con todo encendido sale UN mensaje y la puerta se consultó', sale(7));
sale.todos();

// ───────────────────────────────────────────────────────────────────────────────────────────────
// EL ORDEN Y LAS DOS POLÍTICAS
// ───────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1953 ✅ la baja sigue cortando ANTES: un número de baja con el botón en OFF dice `wa_opt_out`', async () => {
  // La baja es del cliente y la puerta del merchant: si las dos cortan, el profesional lee la baja.
  const texto = VIAS.find((v) => v.nombre === 'sendWhatsAppText');
  const r = await enviar(texto, { to: DE_BAJA, flags: APAGADO, dadosDeBaja: [{ phone: DE_BAJA, mobile: null }] });
  assert.equal(r.buzon.length, 0);
  assert.equal(r.resultado.reason, 'wa_opt_out', `la puerta se adelantó a la baja: ${JSON.stringify(r.resultado)}`);
  assert.equal(r.lecturas, 0, 'cortado por la baja, la puerta ni se pregunta');
});

test('SCRUM-1953 🔴 `exentoDeLaBaja` NO levanta la puerta: la respuesta del bot también se corta con el OFF', async () => {
  // Decisión del puesto (c.23202): gana el literal firmado de c.23150, «Silenciado: no se le envía nada».
  const texto = VIAS.find((v) => v.nombre === 'sendWhatsAppText');
  const r = await enviar(texto, { flags: APAGADO, extra: { exentoDeLaBaja: 'respuesta-a-entrante', exentoDelDemo: 'respuesta-a-entrante' } });
  assert.equal(r.buzon.length, 0, '🔴 la exención de la baja se está leyendo como exención de la puerta');
  assert.equal(r.resultado.reason, 'envios_apagados');
});

test('SCRUM-1953 ✅ sin merchant no hay puerta: la confirmación de la baja (`sinMerchant`) sigue saliendo', async () => {
  // La puerta se guarda POR merchant: sin él no hay a quién preguntarla (igual que la baja).
  const texto = VIAS.find((v) => v.nombre === 'sendWhatsAppText');
  const r = await enviar(texto, { flags: APAGADO, extra: { merchantId: undefined, sinMerchant: 'multi-merchant' } });
  assert.equal(r.resultado.ok, true, `la confirmación sin merchant no salió: ${JSON.stringify(r.resultado)}`);
  assert.equal(r.buzon.length, 1);
  assert.equal(r.lecturas, 0);
});

// ───────────────────────────────────────────────────────────────────────────────────────────────
// QUIÉN DECLARA LA EXENCIÓN DE LA PUERTA — por AST, sobre el árbol real
// ───────────────────────────────────────────────────────────────────────────────────────────────
/** Los sitios donde se declara (literal) la exención, por fichero, con el destino de su llamada. */
const DECLARADAS = [
  // `notifyMerchantAlert`: `to = normalizePhone(params.merchantPhone)`, el teléfono del merchant.
  { fichero: 'src/integrations/whatsappNotifications.ts', destino: 'to', veces: 3 },
  // `merchant.whatsappPhone`, normalizado: la solicitud de presupuesto del portal.
  { fichero: 'src/modules/system/app/routes/customerPortal.routes.ts', destino: 'mPhone', veces: 1 },
  // `merchant.whatsappPhone`, normalizado: aceptó / rechazó por WhatsApp.
  { fichero: 'src/modules/whatsappBot/app/routes/whatsappIncoming.routes.ts', destino: 'mPhone', veces: 2 },
  // SCRUM-1961 · los tres que faltaban, con el sí escrito del fundador («añade los tres avisos al negocio a la lista de la
  // prueba», 2026-12-24T03:56:12.165Z, uuid 13b56050-1b28-4831-a0c4-6f0f18f0a9d3).
  // `merchant.whatsappPhone`: la propuesta de mantenimiento y la respuesta a sus botones.
  { fichero: 'src/modules/maintenance/domain/maintenance.service.ts', destino: 'proPhone', veces: 2 },
  // `merchant.whatsappPhone`: «pendiente de tu aprobación».
  { fichero: 'src/modules/quotes/app/routes/quotes.routes.ts', destino: 'adminPhone', veces: 1 },
];

function exencionesEn(rel) {
  const ruta = path.join(RAIZ, rel);
  const src = ts.createSourceFile(ruta, fs.readFileSync(ruta, 'utf8'), ts.ScriptTarget.Latest, true);
  const halladas = [];
  const visitar = (n) => {
    if (ts.isObjectLiteralExpression(n)) {
      const exento = n.properties.find((p) => p.name?.getText?.(src) === 'exentoDeLaPuerta');
      if (exento) {
        const to = n.properties.find((p) => p.name?.getText?.(src) === 'to');
        let destino = '(sin to)';
        if (to && ts.isPropertyAssignment(to)) destino = to.initializer.getText(src);
        else if (to && ts.isShorthandPropertyAssignment(to)) destino = to.name.getText(src);
        halladas.push({
          fichero: rel,
          linea: src.getLineAndCharacterOfPosition(n.getStart(src)).line + 1,
          destino,
          declara: ts.isPropertyAssignment(exento) && ts.isStringLiteral(exento.initializer),
        });
      }
    }
    ts.forEachChild(n, visitar);
  };
  visitar(src);
  return halladas;
}

function ficherosDeSrc(dir = path.join(RAIZ, 'src'), acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) ficherosDeSrc(ruta, acc);
    else if (e.name.endsWith('.ts')) acc.push(path.relative(RAIZ, ruta).split(path.sep).join('/'));
  }
  return acc;
}

test('SCRUM-1953 · la exención de la puerta sólo la declaran los avisos al teléfono del merchant', () => {
  const todos = ficherosDeSrc();
  assert.ok(todos.length > 100, `CIEGO: sólo ${todos.length} ficheros en src/; el barrido no está mirando`);
  const halladas = todos.flatMap(exencionesEn);

  // Lo que no es un literal es el sender pasándole al corte lo que su llamador declaró: sólo en `whatsapp.ts`.
  const reenvios = halladas.filter((h) => !h.declara);
  assert.equal(reenvios.length, 4, `los senders que admiten la exención son 4, y la reenvían ${reenvios.length}`);
  assert.deepEqual(reenvios.filter((r) => r.fichero !== 'src/integrations/whatsapp.ts'), [],
    '🔴 la exención de la puerta viaja por una variable fuera de `whatsapp.ts`: ya no se ve quién la declara');

  // Las declaraciones son EXACTAMENTE las de la tabla: una nueva tiene que entrar aquí con su destino
  // leído, porque una exención de más es un envío a cliente que sale con el botón en OFF.
  const declaraciones = halladas.filter((h) => h.declara);
  const porFichero = {};
  for (const d of declaraciones) {
    const k = `${d.fichero} → ${d.destino}`;
    porFichero[k] = (porFichero[k] ?? 0) + 1;
  }
  const esperado = Object.fromEntries(DECLARADAS.map((d) => [`${d.fichero} → ${d.destino}`, d.veces]));
  assert.deepEqual(porFichero, esperado,
    `🔴 las declaraciones de \`exentoDeLaPuerta\` no son las de la tabla: ${JSON.stringify(declaraciones)}`);
});

// ───────────────────────────────────────────────────────────────────────────────────────────────
// LA MUTACIÓN DEL CATÁLOGO (meta-guard, SCRUM-745): sin el cable de UNA vía, su caso (a) cae.
// Va DEBAJO del código que muta a propósito (el ancla tiene que ser la primera ocurrencia en su fichero).
// ───────────────────────────────────────────────────────────────────────────────────────────────
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La lista deja de preguntar a la puerta: el OFF ya no la corta.
    fichero: 'src/integrations/whatsapp.ts',
    de: "  const cortePuerta = await corteDeLaPuerta({ via: 'sendWhatsAppList', merchantId: params.merchantId, customerId: params.log?.customerId ?? null });",
    a: '  const cortePuerta: MotivoDeCorte | null = null;',
    cae: 'SCRUM-1953 🔴 (a) sendWhatsAppList: con el botón de envíos en OFF no sale NADA y queda fila failed con motivo',
  },
];

test('SCRUM-1953 · el meta-guard lee mi mutación y su ancla aparece UNA vez', async () => {
  const { mutacionesDeclaradas } = await import('../scripts/meta-guard-mutaciones.mjs');
  const mias = mutacionesDeclaradas(leer('tests/scrum1953-la-puerta-corta-las-ocho-vias.test.mjs'), 'scrum1953.test.mjs');
  assert.equal(mias.length, MUTACIONES_QUE_ME_TUMBAN.length,
    `🔴 el meta-guard ve ${mias.length} de mis ${MUTACIONES_QUE_ME_TUMBAN.length} mutaciones`);
  for (const m of mias) {
    const oc = ocurrenciasEnElRepositorio(m, RAIZ);
    assert.ok(oc.medible, `🔴 CIEGO: no puedo contar el ancla de ${m.fichero} — ${oc.motivo}`);
    assert.equal(oc.veces, 1, `🔴 el texto \`de\` no aparece EXACTAMENTE UNA VEZ en ${m.fichero}`);
    assert.ok(MUTACIONES_QUE_ME_TUMBAN.some((d) => d.cae === m.cae), `el meta-guard ha leído un \`cae\` que no es el mío: ${m.cae}`);
  }
});
