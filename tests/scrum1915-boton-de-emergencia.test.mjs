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

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(import.meta.url);
const rutaDe = (r) => requiere.resolve(path.join(RAIZ, r));
const nodemailer = requiere('nodemailer');

const MERCHANT = 4915;
const CLIENTE = 1915;
const OTRO_CLIENTE = 1916;
const TEL = '34000001915'; // rango imposible (SCRUM-262)

// ── El estado que cada caso gobierna ─────────────────────────────────────────────────────────
const E = { flags: null, filasWa: [], filasCorreo: [], smtp: 0, eventos: [], merchantLanza: false };
function reiniciar(flags) {
  E.flags = flags;
  E.filasWa = []; E.filasCorreo = []; E.smtp = 0; E.eventos = []; E.merchantLanza = false;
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
  'customer.findFirst': ({ select }) => proyecta(ficha, select),
  'customer.findUnique': ({ select }) => proyecta(ficha, select),
  'customerEvent.create': (a) => { E.eventos.push(a?.data); return { id: 1 }; },
  'whatsAppMessage.create': (a) => { E.filasWa.push(a.data); return { id: E.filasWa.length }; },
  'emailMessage.create': (a) => { E.filasCorreo.push(a.data); return { id: E.filasCorreo.length }; },
  '$executeRaw': () => 0, // el cerrojo del tope de plantillas (SCRUM-1513)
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

const VIAS_WA = [
  ['presupuesto por WhatsApp (humano)', () => sendQuoteWhatsAppToCustomer(7915, MERCHANT)],
  ['recordatorio de presupuestos (cron)', () => sendPendingReminders()],
  ['albarán para firmar (humano)', () => sendAlbaranParaFirmarWhatsApp(301)],
  ['albarán firmado (humano y auto-envío tras la firma)', () => sendAlbaranFirmadoWhatsApp(302)],
];
const VIAS_CORREO = [
  ['factura por correo', () => sendInvoiceEmail({ invoiceId: factura.id, toEmail: 'cliente@ejemplo.invalid', prisma: doble })],
  ['presupuesto por correo', () => sendQuoteEmail({ quoteId: 7915, prisma: doble })],
];

const APAGADO = { OUTBOUND_TO_CUSTOMERS_ENABLED: false };
const SILENCIADO = { CLIENTES_SILENCIADOS: [{ id: CLIENTE, desde: '2026-12-03T00:00:00.000Z' }] };

for (const [nombre, via] of VIAS_WA) {
  test(`SCRUM-1915 · 🔴 CONTROL POSITIVO · ${nombre}: con el botón en ON la sonda VE salir el envío`, async () => {
    reiniciar({});
    const { salen, r, lanzo } = await cuantosSalen(via);
    assert.equal(lanzo, null, `CIEGO: la vía lanzó (${lanzo?.message}); sin envío no hay corte que medir`);
    assert.equal(salen, 1, `CIEGO: con el botón en ON no salió nada (${JSON.stringify(r)}): la sonda no caza envíos`);
  });

  test(`SCRUM-1915 · ① ${nombre}: con OUTBOUND_TO_CUSTOMERS_ENABLED en OFF no sale NADA y queda fila failed con motivo`, async () => {
    reiniciar(APAGADO);
    const { salen, r } = await cuantosSalen(via);
    assert.equal(salen, 0, `🔴 con el botón de emergencia apagado SALIÓ un WhatsApp al cliente (${nombre})`);
    if (r && typeof r === 'object' && 'ok' in r) assert.equal(r.ok, false, '🔴 la vía dice ok con el envío cortado');
    const fila = E.filasWa.find((f) => f.status === 'failed' && f.error === 'envios_apagados');
    assert.ok(fila, `🔴 el corte no dejó fila failed con motivo envios_apagados: ${JSON.stringify(E.filasWa)}`);
    assert.equal(fila.merchantId, MERCHANT);
    assert.equal(fila.customerId, CLIENTE);
  });

  test(`SCRUM-1915 · ② ${nombre}: a un cliente SILENCIADO no le sale NADA y queda fila failed con motivo`, async () => {
    reiniciar(SILENCIADO);
    const { salen } = await cuantosSalen(via);
    assert.equal(salen, 0, `🔴 a un cliente silenciado le SALIÓ un WhatsApp (${nombre})`);
    assert.ok(E.filasWa.some((f) => f.status === 'failed' && f.error === 'cliente_silenciado'),
      `🔴 sin fila failed cliente_silenciado: ${JSON.stringify(E.filasWa)}`);
  });
}

for (const [nombre, via] of VIAS_CORREO) {
  test(`SCRUM-1915 · 🔴 CONTROL POSITIVO · ${nombre}: con el botón en ON el SMTP doblado recibe el envío`, async () => {
    reiniciar({});
    const { lanzo } = await cuantosSalen(via);
    assert.equal(lanzo, null, `CIEGO: la vía lanzó (${lanzo?.message})`);
    assert.equal(E.smtp, 1, 'CIEGO: con el botón en ON no salió ningún correo: la sonda no caza envíos');
  });

  test(`SCRUM-1915 · ① ${nombre}: con el botón en OFF no sale el correo, cae en su error y deja fila con motivo`, async () => {
    reiniciar(APAGADO);
    const { lanzo } = await cuantosSalen(via);
    assert.equal(E.smtp, 0, `🔴 con el botón de emergencia apagado SALIÓ un correo al cliente (${nombre})`);
    assert.ok(lanzo, '🔴 la vía no falló: el llamador contaría como enviado lo que no salió');
    assert.ok(E.filasCorreo.some((f) => String(f.error ?? f.motivo ?? JSON.stringify(f)).includes('envios_apagados')),
      `🔴 sin fila de correo con motivo envios_apagados: ${JSON.stringify(E.filasCorreo)}`);
  });

  test(`SCRUM-1915 · ② ${nombre}: a un cliente silenciado no le sale el correo`, async () => {
    reiniciar(SILENCIADO);
    const { lanzo } = await cuantosSalen(via);
    assert.equal(E.smtp, 0, `🔴 a un cliente silenciado le SALIÓ un correo (${nombre})`);
    assert.ok(lanzo, '🔴 la vía no falló con el cliente silenciado');
    assert.ok(E.filasCorreo.some((f) => JSON.stringify(f).includes('cliente_silenciado')),
      `🔴 sin fila de correo con motivo cliente_silenciado: ${JSON.stringify(E.filasCorreo)}`);
  });
}

test('SCRUM-1915 · ② el silencio es de UN cliente: silenciar a otro no corta a éste (control de precisión)', async () => {
  reiniciar({ CLIENTES_SILENCIADOS: [{ id: OTRO_CLIENTE, desde: '2026-12-03T00:00:00.000Z' }] });
  const { salen } = await cuantosSalen(VIAS_WA[0][1]);
  assert.equal(salen, 1, '🔴 silenciar a OTRO cliente cortó a éste');
});

test('SCRUM-1915 · fail-closed: si la base no contesta, NO sale (motivo puerta_no_comprobable)', async () => {
  reiniciar({});
  E.merchantLanza = true;
  const { salen } = await cuantosSalen(VIAS_WA[3][1]); // el firmado es el que pregunta a la base
  assert.equal(salen, 0, '🔴 sin poder leer el interruptor, el envío SALIÓ («no pude mirar» ≠ «está encendido»)');
  assert.ok(E.filasWa.some((f) => f.status === 'failed' && f.error === 'puerta_no_comprobable'));
});

test('SCRUM-1915 · fail-closed: una lista de silenciados ilegible corta (no se lee como «nadie silenciado»)', async () => {
  reiniciar({ CLIENTES_SILENCIADOS: 'roto' });
  const { salen } = await cuantosSalen(VIAS_WA[0][1]);
  assert.equal(salen, 0, '🔴 con la lista de silenciados ilegible el envío SALIÓ');
  assert.ok(E.filasWa.some((f) => f.error === 'puerta_no_comprobable'));
});

test('SCRUM-1915 · precedencia merchant > env: el env en OFF apaga (mecanismo global, STOP del fundador) y el override del merchant manda', async () => {
  reiniciar({});
  process.env.OUTBOUND_TO_CUSTOMERS_ENABLED = 'false';
  try {
    assert.equal((await cuantosSalen(VIAS_WA[0][1])).salen, 0, '🔴 el env en OFF no apagó');
    E.flags = { OUTBOUND_TO_CUSTOMERS_ENABLED: true };
    assert.equal((await cuantosSalen(VIAS_WA[0][1])).salen, 1, '🔴 el override del merchant no ganó al env');
  } finally {
    delete process.env.OUTBOUND_TO_CUSTOMERS_ENABLED;
  }
});

test('SCRUM-1915 · rollback: lo cortado en el cron NO se reenvía al volver a ON (el candado se queda puesto)', async () => {
  reiniciar(APAGADO);
  const liberado = [];
  const antes = respuestas['quote.updateMany'];
  respuestas['quote.updateMany'] = (a) => { if (a?.data?.reminderSentAt === null) liberado.push(a); return { count: 1 }; };
  try {
    await cuantosSalen(() => sendPendingReminders());
    assert.equal(liberado.length, 0, '🔴 el corte liberó el candado: al volver a ON el cron reenviaría lo cortado');
  } finally {
    respuestas['quote.updateMany'] = antes;
  }
});
