// tests/scrum2049-nombre-que-firma-factura.test.mjs — SCRUM-2049 (D7)
//
// Lo mismo que D6, en la factura: el primer envío firmaba con la razón social y sus recordatorios (el
// automático de 7 y 14 días y el botón «recordar pago») con el nombre comercial. Mismo criterio que
// decidió el fundador para el presupuesto, extendido por el orquestador (13-dic-2026): nombre
// comercial, y si no está guardado, la razón social.
//
// Cambia el VALOR de la variable, no el texto. No toca la emisión: ni PDF, ni registro, ni XML. Los
// tres emisores reales de `dist/`, con la base doblada y el WhatsApp en dry-run.
process.env.WHATSAPP_DRY_RUN = '1';
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/billing/domain/invoiceWhatsApp.service.ts',
    de: 'const businessName = nombreQueFirma(invoice.merchant);',
    a: "const businessName = invoice.merchant?.legalName || invoice.merchant?.name || 'Tu proveedor';",
    cae: 'los tres firman con el nombre comercial, por plantilla',
  },
  {
    fichero: 'src/modules/billing/domain/invoiceReminder.service.ts',
    de: "const merchantName  = nombreQueFirma(inv.merchant, 'tu proveedor');",
    a: "const merchantName  = inv.merchant?.name  || 'tu proveedor';",
    cae: 'sin nombre comercial guardado, los tres firman con la razón social',
  },
  {
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: "const merchantName = nombreQueFirma(invoice.merchant, 'tu proveedor');",
    a: "const merchantName = invoice.merchant?.name || 'tu proveedor';",
    cae: 'sin nombre comercial guardado, los tres firman con la razón social',
  },
];

const ENVIO = '../dist/modules/billing/domain/invoiceWhatsApp.service.js';
const CRON = '../dist/modules/billing/domain/invoiceReminder.service.js';
const RUTA = '../dist/modules/system/app/routes/invoicesAdmin.routes.js';
const TEL = '34000002449'; // rango imposible (SCRUM-262)
const COMERCIAL = 'Reformas Comercial 2049';
const SOCIAL = 'Razón Social 2049 SL';
const DIA = 24 * 60 * 60 * 1000;

let factura;
let ventanaAbierta;
function sembrar({ name, legalName }, ventana = false) {
  ventanaAbierta = ventana;
  factura = {
    id: 7, merchantId: MERCHANT, customerId: CLIENTE, quoteId: null, number: 'F260007', status: 'pending',
    total: '121.00', currency: 'EUR', chargeId: 90, charge: { id: 90 }, stageLabel: null,
    createdAt: new Date(Date.now() - 8 * DIA), reminder7SentAt: null, reminder14SentAt: null, // 8 días: solo el aviso de 7
    customer: { id: CLIENTE, merchantId: MERCHANT, name: 'Ana', phone: null, mobile: TEL, waOptOut: false },
    merchant: { id: MERCHANT, name, legalName, whatsappPhone: null, flags: null, country: 'ES', timezone: 'Europe/Madrid' },
  };
}
/** Como Prisma: con `select`, del negocio sólo viaja lo que se pide; con `true`, entero. */
const negocioDe = (include) => {
  const s = include?.merchant?.select;
  return s ? Object.fromEntries(Object.keys(s).map((k) => [k, factura.merchant[k]])) : factura.merchant;
};
const conNegocio = ({ include } = {}) => ({ ...factura, merchant: negocioDe(include) });

inyectarBase({
  'invoice.findUnique': conNegocio,
  'invoice.findFirst': conNegocio,
  'invoice.findMany': ({ where, include }) => (
    'reminder7SentAt' in where && factura.reminder7SentAt === null ? [conNegocio({ include })] : []
  ),
  'invoice.updateMany': ({ data }) => { Object.assign(factura, data); return { count: 1 }; },
  'invoice.update': ({ data }) => { Object.assign(factura, data); return factura; },
  'charge.findUnique': () => ({ id: 90, merchantId: MERCHANT, receiptToken: 'abc2049', status: 'pending' }),
  'charge.findFirst': () => ({ id: 90, merchantId: MERCHANT, receiptToken: 'abc2049', status: 'pending' }),
  'merchant.findUnique': () => factura.merchant,
  'merchant.findMany': () => [factura.merchant], // SCRUM-2133
  'customer.findFirst': (a) => (a?.where?.waOptOut === true ? null : factura.customer),
  'customer.findUnique': () => factura.customer,
  'whatsAppMessage.findFirst': () => (ventanaAbierta ? { id: 1 } : null),
  'whatsAppMessage.create': () => ({ id: 1 }),
  'customerEvent.create': () => ({ id: 1 }),
}, [ENVIO, CRON, RUTA, '../dist/modules/messaging/domain/whatsappLog.service.js',
  '../dist/modules/system/customerEvents.service.js', '../dist/core/envios/puertaDeEnvio.js']);
const { sendInvoicePaymentRequest } = moduloDeDist(ENVIO);
const { sendInvoicePaymentReminders } = moduloDeDist(CRON);
const router = moduloDeDist(RUTA).default;

// En dry-run el buzón no guarda las variables de la plantilla: se leen a la salida del constructor
// REAL, que se envuelve sin cambiar lo que devuelve.
const plantillas = moduloDeDist('../dist/integrations/whatsappTemplates.js');
const construir = plantillas.buildPaymentRequest;
let montada;
plantillas.buildPaymentRequest = (datos) => (montada = construir(datos));

async function botonDeRecordar() {
  const capa = router.stack.find((l) => l.route && l.route.path === '/:id/send-reminder' && l.route.methods.post);
  assert.ok(capa, 'CIEGO: no encuentro POST /:id/send-reminder');
  const res = { status() { return res; }, json() { return res; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '7' }, body: {}, headers: {} }), res);
}
const LOS_TRES = [
  ['el primer envío', () => sendInvoicePaymentRequest(7)],
  ['el recordatorio automático', () => sendInvoicePaymentReminders(new Date(new Date().setUTCHours(10, 0, 0, 0)))],
  ['el botón de recordar', botonDeRecordar],
];

async function loQueSale(quien, enviar) {
  globalThis.__waDryRunOutbox = [];
  montada = null;
  await enviar();
  assert.equal(globalThis.__waDryRunOutbox.length, 1, `CIEGO: ${quien} tenía que mandar UN mensaje`);
  return globalThis.__waDryRunOutbox[0];
}

/** Quién firma: la segunda variable del cuerpo (`docs/WHATSAPP_TEMPLATES.md` §2). */
async function firma(quien, enviar) {
  const m = await loQueSale(quien, enviar);
  assert.equal(m.templateName, 'payment_request_es', `CIEGO: ${quien} no mandó la plantilla de la factura`);
  const v = montada.components.find((c) => c.type === 'body').parameters.map((p) => p.text);
  assert.equal(v.length, 4);
  assert.equal(v[0], 'Ana');
  return v[1];
}

test('los tres firman con el nombre comercial, por plantilla', async () => {
  for (const [quien, enviar] of LOS_TRES) {
    sembrar({ name: COMERCIAL, legalName: SOCIAL });
    assert.equal(await firma(quien, enviar), COMERCIAL, quien);
  }
});

test('los tres firman con el nombre comercial, por la ventana de 24 h', async () => {
  for (const [quien, enviar] of LOS_TRES) {
    sembrar({ name: COMERCIAL, legalName: SOCIAL }, true);
    const m = await loQueSale(quien, enviar);
    assert.equal(m.kind, 'cta_url', `precondición: ${quien} sale por la ventana`);
    assert.ok(m.bodyText.includes(`*${COMERCIAL}*`), `${quien}: ${m.bodyText}`);
    assert.ok(!m.bodyText.includes(SOCIAL), quien);
  }
});

test('sin nombre comercial guardado, los tres firman con la razón social', async () => {
  for (const [quien, enviar] of LOS_TRES) {
    sembrar({ name: '', legalName: SOCIAL });
    assert.equal(await firma(quien, enviar), SOCIAL, quien);
  }
});

test('CONTROL · sin ninguno de los dos, cada uno dice lo de siempre', async () => {
  const dichos = [];
  for (const [quien, enviar] of LOS_TRES) {
    sembrar({ name: '', legalName: null });
    dichos.push(await firma(quien, enviar));
  }
  assert.deepEqual(dichos, ['Tu proveedor', 'tu proveedor', 'tu proveedor']);
});
