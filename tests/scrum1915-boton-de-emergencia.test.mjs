// tests/scrum1915-boton-de-emergencia.test.mjs — SCRUM-1915 (S1)
//
// EL BOTÓN DE EMERGENCIA DE ENVÍOS, Y SILENCIAR A UN CLIENTE — en las salidas del carril S.
//
// ① `OUTBOUND_TO_CUSTOMERS_ENABLED` (Parte P, firmada por delegación: SCRUM-1656 c.23102, uso nº26):
//    «scope merchant (merchant > env) · default ON · OFF corta TODO envío a cliente final (WhatsApp y
//    correo, humano y automático) en los dos sumideros, dejando fila failed con motivo · no corta
//    avisos al merchant ni magic-link · rollback: ON, lo cortado no se reenvía».
// ② `CLIENTES_SILENCIADOS` en `merchants.flags` (diseño firmado: SCRUM-1656 c.23150, uso nº38): el
//    jefe silencia a UN cliente y no le sale nada, con el mismo patrón failed-con-motivo.
//
// LO QUE SE MIDE: lo que de verdad SALDRÍA hacia Meta (el buzón del dry-run, después de TODOS los
// guards) y lo que de verdad saldría por SMTP (el transporte doblado cuenta los `sendMail`), por las
// salidas del carril S: presupuesto por WhatsApp, recordatorio de presupuestos (cron), albarán firmado
// y albarán para firmar, factura y presupuesto por correo.
//
// 🔴 CONTROL POSITIVO EN CADA VÍA: con el interruptor en ON y nadie silenciado, la MISMA sonda tiene
//    que ver salir el envío. Sin eso, un «0 envíos» con el botón apagado no distingue «cortó» de «la
//    sonda está ciega» (A3: un cero nunca significa limpio).
//
// Lo que NO se dobla es lo que se mide: los servicios de `dist/`, `whatsapp.ts` con sus guards y la
// puerta. Se doblan la base (con estado mínimo), el PDF, el token y el transporte SMTP.
// Meta: `WHATSAPP_DRY_RUN=1` (ningún byte sale; números del rango imposible, SCRUM-262).
//
// Fuera de este fichero, DECLARADO en docs/master/SCRUM-1915.md: el sumidero `whatsapp.ts` y las vías
// del equipo J (factura/cobro por WhatsApp, recordatorio de cobro, avisos de pago, webhooks, bot) —
// llaman a la misma puerta en su rama (fila de dos-equipos).
process.env.WHATSAPP_DRY_RUN = '1';
process.env.RESEND_API_KEY = '';
process.env.SMTP_URL = 'smtp://yaqu-1915.invalid:2525';
delete process.env.OUTBOUND_TO_CUSTOMERS_ENABLED;

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { temporal } from './_temporal.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs'; // SCRUM-1344
import { casosEscritos } from './_casos-escritos.mjs'; // SCRUM-1415

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(import.meta.url);
const rutaDe = (r) => requiere.resolve(path.join(RAIZ, r));
const nodemailer = requiere('nodemailer');

const MERCHANT = 4915;
const CLIENTE = 1915;
const OTRO_CLIENTE = 1916;
const TEL = '34000001915'; // rango imposible (SCRUM-262)
// SCRUM-1912: el recordatorio sólo sale de 09:00 a 21:00 del negocio; la hora se fija.
const MEDIODIA = new Date('2026-12-10T12:00:00Z');

// ── El estado que cada caso gobierna ─────────────────────────────────────────────────────────
const E = { flags: null, filasWa: [], filasCorreo: [], smtp: 0, eventos: [], merchantLanza: false, escrituras: [] };
function reiniciar(flags) {
  E.flags = flags;
  E.filasWa = []; E.filasCorreo = []; E.smtp = 0; E.eventos = []; E.merchantLanza = false; E.escrituras = [];
  delete process.env.OUTBOUND_TO_CUSTOMERS_ENABLED;
}

/** Sólo viaja lo que el `select` pide, como en Prisma. */
function proyecta(fila, select) {
  if (!fila) return null;
  if (!select) return { ...fila };
  const sale = {};
  for (const [k, pide] of Object.entries(select)) if (pide === true) sale[k] = fila[k];
  return sale;
}
const comercio = () => ({ id: MERCHANT, name: 'Taller 1915', legalName: null, country: 'ES', logoUrl: null, flags: E.flags });
const ficha = { id: CLIENTE, merchantId: MERCHANT, name: 'Cliente 1915', phone: TEL, mobile: null, email: 'cliente@ejemplo.invalid', waOptOut: false };
const presupuesto = () => ({
  id: 7915, merchantId: MERCHANT, customerId: CLIENTE, status: 'sent', quoteNumber: 15, total: '150.00', currency: 'EUR',
  decisionToken: 'tok-1915', reminderSentAt: null, updatedAt: new Date('2026-01-01T00:00:00Z'),
  merchant: comercio(), customer: { ...ficha },
});
const ALB = {
  merchantId: MERCHANT, jobId: 77, numero: 'AL-1915-1', firmaToken: 'f'.repeat(32), customerName: null,
  enviadoParaFirmaAt: null,
};
const ALBARANES = new Map([
  [301, { ...ALB, id: 301, estado: 'emitido' }],
  [302, { ...ALB, id: 302, estado: 'firmado' }],
]);
const factura = { id: 9915, merchantId: MERCHANT, customerId: CLIENTE, number: 'F261915', status: 'issued' };

const DIR = temporal('yaqu-1915-');
const PDF = path.join(DIR, 'a.pdf');
fs.writeFileSync(PDF, '%PDF-1.4\n%laboratorio 1915\n');

const respuestas = {
  'merchant.findUnique': ({ select }) => {
    if (E.merchantLanza) throw new Error('1915: la base no contesta');
    return proyecta(comercio(), select);
  },
  'merchant.findFirst': ({ select }) => {
    if (E.merchantLanza) throw new Error('1915: la base no contesta');
    return proyecta(comercio(), select);
  },
  'quote.findUnique': () => presupuesto(),
  'quote.findMany': () => [presupuesto()],
  'quote.updateMany': () => ({ count: 1 }),
  'invoice.findUnique': () => ({ ...factura }),
  'albaran.findUnique': ({ where, select }) => proyecta(ALBARANES.get(where.id), select),
  'albaran.update': ({ where, data }) => ({ ...ALBARANES.get(where.id), ...data }),
  'job.findFirst': ({ select }) => proyecta({ id: 77, merchantId: MERCHANT, customerId: CLIENTE, titulo: 'Baño 1915' }, select),
  // Tenencia de verdad: sólo el cliente de ESTE merchant existe.
  'customer.findFirst': ({ where, select }) =>
    (where?.merchantId === MERCHANT && (where.id === undefined || where.id === CLIENTE) ? proyecta(ficha, select) : null),
  'customer.findUnique': ({ select }) => proyecta(ficha, select),
  'customerEvent.create': (a) => { E.eventos.push(a?.data); return { id: 1 }; },
  'whatsAppMessage.create': (a) => { E.filasWa.push(a.data); return { id: E.filasWa.length }; },
  'emailMessage.create': (a) => { E.filasCorreo.push(a.data); return { id: E.filasCorreo.length }; },
  // El cerrojo del tope de plantillas (SCRUM-1513) y, SCRUM-1915 ②, las escrituras del silencio.
  '$executeRaw': (trozos, ...valores) => {
    if (Array.isArray(trozos) && trozos.join('?').includes('UPDATE merchants')) E.escrituras.push(valores);
    return 0;
  },
};

const S_QUOTE = '../dist/modules/quotes/domain/sendQuote.service.js';
const S_REMIND = '../dist/modules/quotes/domain/reminder.service.js';
const S_ALB = '../dist/modules/jobs/domain/albaranWhatsApp.service.js';
const S_ALB_PDF = rutaDe('dist/modules/jobs/domain/albaran.service.js');
const S_MAIL = '../dist/modules/messaging/domain/email.service.js';

// El PDF del albarán y el de la factura: aquí no se mide el papel.
requiere.cache[S_ALB_PDF] = { id: S_ALB_PDF, filename: S_ALB_PDF, loaded: true,
  exports: { ensureAlbaranPdf: async () => ({ diskPath: PDF, numero: 'AL-1915-1' }) } };
const fInv = rutaDe('dist/lib/invoicing.js');
requiere.cache[fInv] = { id: fInv, filename: fInv, loaded: true,
  exports: { ensureInvoicePdf: async () => ({ diskPath: PDF, pdfUrl: '/x.pdf' }) } };
const fTok = rutaDe('dist/modules/quotes/domain/quoteToken.service.js');
requiere.cache[fTok] = { id: fTok, filename: fTok, loaded: true, exports: { ensureQuoteDecisionToken: async () => 'tok-1915' } };

// El SMTP doblado: cuenta lo que SALDRÍA.
nodemailer.createTransport = () => ({ sendMail: async () => { E.smtp += 1; return { messageId: '<1915@laboratorio>' }; } });

inyectarBase(respuestas, [S_REMIND, S_ALB, S_MAIL,
  '../dist/modules/messaging/domain/whatsappLog.service.js',
  '../dist/modules/system/customerEvents.service.js']);
const { sendQuoteWhatsAppToCustomer } = moduloDeDist(S_QUOTE);
const { sendPendingReminders } = moduloDeDist(S_REMIND);
const { sendAlbaranFirmadoWhatsApp, sendAlbaranParaFirmarWhatsApp } = moduloDeDist(S_ALB);
const { sendInvoiceEmail, sendQuoteEmail } = moduloDeDist(S_MAIL);
const { prisma: doble } = moduloDeDist('../dist/core/db/prisma.js');
const silencioRouter = moduloDeDist('../dist/modules/messaging/app/routes/silencio.routes.js').default;

/** Corre `fn` y devuelve cuántos WhatsApp habrían salido hacia Meta. */
async function cuantosSalen(fn) {
  const buzon = [];
  globalThis.__waDryRunOutbox = buzon;
  const err = console.error; const warn = console.warn; const log = console.log;
  console.error = () => {}; console.warn = () => {}; console.log = () => {};
  try {
    let r; let lanzo = null;
    try { r = await fn(); } catch (e) { lanzo = e; }
    await new Promise((s) => setImmediate(s));
    return { salen: buzon.length, r, lanzo };
  } finally {
    console.error = err; console.warn = warn; console.log = log;
    delete globalThis.__waDryRunOutbox;
  }
}

const VIAS_WA = {
  presupuesto: ['presupuesto por WhatsApp (humano)', () => sendQuoteWhatsAppToCustomer(7915, MERCHANT)],
  recordatorio: ['recordatorio de presupuestos (cron)', () => sendPendingReminders(MEDIODIA)],
  paraFirmar: ['albarán para firmar (humano)', () => sendAlbaranParaFirmarWhatsApp(301)],
  firmado: ['albarán firmado (humano y auto-envío tras la firma)', () => sendAlbaranFirmadoWhatsApp(302)],
};
const VIAS_CORREO = {
  factura: ['factura por correo', () => sendInvoiceEmail({ invoiceId: factura.id, toEmail: 'cliente@ejemplo.invalid', prisma: doble })],
  presupuesto: ['presupuesto por correo', () => sendQuoteEmail({ quoteId: 7915, prisma: doble })],
};

const APAGADO = { OUTBOUND_TO_CUSTOMERS_ENABLED: false };
const SILENCIADO = { CLIENTES_SILENCIADOS: [{ id: CLIENTE, desde: '2026-12-03T00:00:00.000Z' }] };

// ── WhatsApp: tres casos por vía (control positivo, botón OFF, cliente silenciado) ─────────────
const CASOS_WA = Object.keys(VIAS_WA).flatMap((v) => ['positivo', 'apagado', 'silenciado'].map((caso) => ({ v, caso })));
const nombreWa = ({ v, caso }) => {
  const nombre = VIAS_WA[v][0];
  if (caso === 'positivo') return `SCRUM-1915 · 🔴 CONTROL POSITIVO · ${nombre}: con el botón en ON la sonda VE salir el envío`;
  if (caso === 'apagado') return `SCRUM-1915 · ① ${nombre}: con OUTBOUND_TO_CUSTOMERS_ENABLED en OFF no sale NADA y queda fila failed con motivo`;
  return `SCRUM-1915 · ② ${nombre}: a un cliente SILENCIADO no le sale NADA y queda fila failed con motivo`;
};
const casoWa = casosEscritos(CASOS_WA, nombreWa, async ({ v, caso }) => {
  const [nombre, via] = VIAS_WA[v];
  if (caso === 'positivo') {
    reiniciar({});
    const { salen, r, lanzo } = await cuantosSalen(via);
    assert.equal(lanzo, null, `CIEGO: la vía lanzó (${lanzo?.message}); sin envío no hay corte que medir`);
    assert.equal(salen, 1, `CIEGO: con el botón en ON no salió nada (${JSON.stringify(r)}): la sonda no caza envíos`);
    return;
  }
  if (caso === 'apagado') {
    reiniciar(APAGADO);
    const { salen, r } = await cuantosSalen(via);
    assert.equal(salen, 0, `🔴 con el botón de emergencia apagado SALIÓ un WhatsApp al cliente (${nombre})`);
    if (r && typeof r === 'object' && 'ok' in r) assert.equal(r.ok, false, '🔴 la vía dice ok con el envío cortado');
    const fila = E.filasWa.find((f) => f.status === 'failed' && f.error === 'envios_apagados');
    assert.ok(fila, `🔴 el corte no dejó fila failed con motivo envios_apagados: ${JSON.stringify(E.filasWa)}`);
    assert.equal(fila.merchantId, MERCHANT);
    assert.equal(fila.customerId, CLIENTE);
    return;
  }
  reiniciar(SILENCIADO);
  const { salen } = await cuantosSalen(via);
  assert.equal(salen, 0, `🔴 a un cliente silenciado le SALIÓ un WhatsApp (${nombre})`);
  assert.ok(E.filasWa.some((f) => f.status === 'failed' && f.error === 'cliente_silenciado'),
    `🔴 sin fila failed cliente_silenciado: ${JSON.stringify(E.filasWa)}`);
});
test('SCRUM-1915 · 🔴 CONTROL POSITIVO · presupuesto por WhatsApp (humano): con el botón en ON la sonda VE salir el envío', casoWa(0));
test('SCRUM-1915 · ① presupuesto por WhatsApp (humano): con OUTBOUND_TO_CUSTOMERS_ENABLED en OFF no sale NADA y queda fila failed con motivo', casoWa(1));
test('SCRUM-1915 · ② presupuesto por WhatsApp (humano): a un cliente SILENCIADO no le sale NADA y queda fila failed con motivo', casoWa(2));
test('SCRUM-1915 · 🔴 CONTROL POSITIVO · recordatorio de presupuestos (cron): con el botón en ON la sonda VE salir el envío', casoWa(3));
test('SCRUM-1915 · ① recordatorio de presupuestos (cron): con OUTBOUND_TO_CUSTOMERS_ENABLED en OFF no sale NADA y queda fila failed con motivo', casoWa(4));
test('SCRUM-1915 · ② recordatorio de presupuestos (cron): a un cliente SILENCIADO no le sale NADA y queda fila failed con motivo', casoWa(5));
test('SCRUM-1915 · 🔴 CONTROL POSITIVO · albarán para firmar (humano): con el botón en ON la sonda VE salir el envío', casoWa(6));
test('SCRUM-1915 · ① albarán para firmar (humano): con OUTBOUND_TO_CUSTOMERS_ENABLED en OFF no sale NADA y queda fila failed con motivo', casoWa(7));
test('SCRUM-1915 · ② albarán para firmar (humano): a un cliente SILENCIADO no le sale NADA y queda fila failed con motivo', casoWa(8));
test('SCRUM-1915 · 🔴 CONTROL POSITIVO · albarán firmado (humano y auto-envío tras la firma): con el botón en ON la sonda VE salir el envío', casoWa(9));
test('SCRUM-1915 · ① albarán firmado (humano y auto-envío tras la firma): con OUTBOUND_TO_CUSTOMERS_ENABLED en OFF no sale NADA y queda fila failed con motivo', casoWa(10));
test('SCRUM-1915 · ② albarán firmado (humano y auto-envío tras la firma): a un cliente SILENCIADO no le sale NADA y queda fila failed con motivo', casoWa(11));
casoWa.todos();

// ── Correo: tres casos por vía ─────────────────────────────────────────────────────────────────
const CASOS_CORREO = Object.keys(VIAS_CORREO).flatMap((v) => ['positivo', 'apagado', 'silenciado'].map((caso) => ({ v, caso })));
const nombreCorreo = ({ v, caso }) => {
  const nombre = VIAS_CORREO[v][0];
  if (caso === 'positivo') return `SCRUM-1915 · 🔴 CONTROL POSITIVO · ${nombre}: con el botón en ON el SMTP doblado recibe el envío`;
  if (caso === 'apagado') return `SCRUM-1915 · ① ${nombre}: con el botón en OFF no sale el correo, cae en su error y deja fila con motivo`;
  return `SCRUM-1915 · ② ${nombre}: a un cliente silenciado no le sale el correo`;
};
const casoCorreo = casosEscritos(CASOS_CORREO, nombreCorreo, async ({ v, caso }) => {
  const [nombre, via] = VIAS_CORREO[v];
  if (caso === 'positivo') {
    reiniciar({});
    const { lanzo } = await cuantosSalen(via);
    assert.equal(lanzo, null, `CIEGO: la vía lanzó (${lanzo?.message})`);
    assert.equal(E.smtp, 1, 'CIEGO: con el botón en ON no salió ningún correo: la sonda no caza envíos');
    return;
  }
  const motivo = caso === 'apagado' ? 'envios_apagados' : 'cliente_silenciado';
  reiniciar(caso === 'apagado' ? APAGADO : SILENCIADO);
  const { lanzo } = await cuantosSalen(via);
  assert.equal(E.smtp, 0, `🔴 con la puerta cerrada (${motivo}) SALIÓ un correo al cliente (${nombre})`);
  assert.ok(lanzo, '🔴 la vía no falló: el llamador contaría como enviado lo que no salió');
  assert.ok(E.filasCorreo.some((f) => JSON.stringify(f).includes(motivo)),
    `🔴 sin fila de correo con motivo ${motivo}: ${JSON.stringify(E.filasCorreo)}`);
});
test('SCRUM-1915 · 🔴 CONTROL POSITIVO · factura por correo: con el botón en ON el SMTP doblado recibe el envío', casoCorreo(0));
test('SCRUM-1915 · ① factura por correo: con el botón en OFF no sale el correo, cae en su error y deja fila con motivo', casoCorreo(1));
test('SCRUM-1915 · ② factura por correo: a un cliente silenciado no le sale el correo', casoCorreo(2));
test('SCRUM-1915 · 🔴 CONTROL POSITIVO · presupuesto por correo: con el botón en ON el SMTP doblado recibe el envío', casoCorreo(3));
test('SCRUM-1915 · ① presupuesto por correo: con el botón en OFF no sale el correo, cae en su error y deja fila con motivo', casoCorreo(4));
test('SCRUM-1915 · ② presupuesto por correo: a un cliente silenciado no le sale el correo', casoCorreo(5));
casoCorreo.todos();

test('SCRUM-1915 · ② el silencio es de UN cliente: silenciar a otro no corta a éste (control de precisión)', async () => {
  reiniciar({ CLIENTES_SILENCIADOS: [{ id: OTRO_CLIENTE, desde: '2026-12-03T00:00:00.000Z' }] });
  const { salen } = await cuantosSalen(VIAS_WA.presupuesto[1]);
  assert.equal(salen, 1, '🔴 silenciar a OTRO cliente cortó a éste');
});

test('SCRUM-1915 · fail-closed: si la base no contesta, NO sale (motivo puerta_no_comprobable)', async () => {
  reiniciar({});
  E.merchantLanza = true;
  const { salen } = await cuantosSalen(VIAS_WA.firmado[1]); // el firmado es el que pregunta a la base
  assert.equal(salen, 0, '🔴 sin poder leer el interruptor, el envío SALIÓ («no pude mirar» ≠ «está encendido»)');
  assert.ok(E.filasWa.some((f) => f.status === 'failed' && f.error === 'puerta_no_comprobable'));
});

test('SCRUM-1915 · fail-closed: una lista de silenciados ilegible corta (no se lee como «nadie silenciado»)', async () => {
  reiniciar({ CLIENTES_SILENCIADOS: 'roto' });
  const { salen } = await cuantosSalen(VIAS_WA.presupuesto[1]);
  assert.equal(salen, 0, '🔴 con la lista de silenciados ilegible el envío SALIÓ');
  assert.ok(E.filasWa.some((f) => f.error === 'puerta_no_comprobable'));
});

test('SCRUM-1915 · precedencia merchant > env: el env en OFF apaga (mecanismo global, STOP del fundador) y el override del merchant manda', async () => {
  reiniciar({});
  process.env.OUTBOUND_TO_CUSTOMERS_ENABLED = 'false';
  try {
    assert.equal((await cuantosSalen(VIAS_WA.presupuesto[1])).salen, 0, '🔴 el env en OFF no apagó');
    E.flags = { OUTBOUND_TO_CUSTOMERS_ENABLED: true };
    assert.equal((await cuantosSalen(VIAS_WA.presupuesto[1])).salen, 1, '🔴 el override del merchant no ganó al env');
  } finally {
    delete process.env.OUTBOUND_TO_CUSTOMERS_ENABLED;
  }
});

/**
 * El router REAL del silencio, con una sesión de verdad (`reqDeSesion`: merchant Y rol, como
 * `requireAuth`). Se le llama sin red: pasa por su `requireRole` igual que en producción.
 */
async function pideAlSilencio(metodo, rol, customerId = CLIENTE) {
  return new Promise((ok, mal) => {
    const req = reqDeSesion({ rol, merchantId: MERCHANT, method: metodo, url: `/${customerId}/silencio`, headers: {} });
    const res = {
      statusCode: 200,
      status(c) { this.statusCode = c; return this; },
      json(cuerpo) { ok({ status: this.statusCode, cuerpo }); return this; },
    };
    silencioRouter(req, res, (e) => (e ? mal(e) : ok({ status: 404, cuerpo: null })));
  });
}

test('SCRUM-1915 ② · la ruta: solo el JEFE silencia y quita; el técnico ve el estado y no escribe', async () => {
  reiniciar(SILENCIADO);
  const verTecnico = await pideAlSilencio('GET', 'tecnico');
  assert.equal(verTecnico.status, 200);
  assert.equal(verTecnico.cuerpo.silenciado, true, '🔴 la ficha no sabría que el cliente está silenciado');
  for (const metodo of ['POST', 'DELETE']) {
    E.escrituras = [];
    const r = await pideAlSilencio(metodo, 'tecnico');
    assert.equal(r.status, 403, `🔴 un técnico pudo ${metodo} el silencio`);
    assert.equal(E.escrituras.length, 0, `🔴 un ${metodo} de técnico escribió en merchants.flags`);
    const jefe = await pideAlSilencio(metodo, 'admin');
    assert.equal(jefe.status, 200, `CONTROL: el jefe no pudo ${metodo} (${JSON.stringify(jefe.cuerpo)})`);
    assert.equal(E.escrituras.length, 1, `CONTROL: el ${metodo} del jefe no escribió`);
    assert.ok(E.escrituras[0].includes(MERCHANT), '🔴 la escritura no va filtrada por el merchant de la sesión (regla 2)');
  }
});

test('SCRUM-1915 ② · la ruta: un cliente de OTRO merchant es 404 y no escribe nada (regla 2)', async () => {
  reiniciar({});
  const r = await pideAlSilencio('POST', 'admin', 9999);
  assert.equal(r.status, 404);
  assert.equal(E.escrituras.length, 0, '🔴 se escribió el silencio de un cliente ajeno');
});

test('SCRUM-1915 ② · la ruta: lista ilegible → 503, nunca «no silenciado»', async () => {
  reiniciar({ CLIENTES_SILENCIADOS: 'roto' });
  const r = await pideAlSilencio('GET', 'admin');
  assert.equal(r.status, 503, '🔴 una lista ilegible se contestó como un estado');
});

test('SCRUM-1915 · rollback: lo cortado en el cron NO se reenvía al volver a ON (el candado se queda puesto)', async () => {
  reiniciar(APAGADO);
  const liberado = [];
  const antes = respuestas['quote.updateMany'];
  respuestas['quote.updateMany'] = (a) => { if (a?.data?.reminderSentAt === null) liberado.push(a); return { count: 1 }; };
  try {
    await cuantosSalen(() => sendPendingReminders(MEDIODIA));
    assert.equal(liberado.length, 0, '🔴 el corte liberó el candado: al volver a ON el cron reenviaría lo cortado');
  } finally {
    respuestas['quote.updateMany'] = antes;
  }
});
