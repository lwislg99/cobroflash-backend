// tests/scrum2049-nombre-que-firma.test.mjs — SCRUM-2049 (D6)
//
// El primer envío del presupuesto firmaba con la razón social y su recordatorio con el nombre
// comercial: el mismo cliente recibía el mismo presupuesto de dos nombres distintos. El fundador
// (tarjeta `go-push-2049`, 2026-12-13T13:48:17Z, a «Yo pondría el nombre comercial»): «1 hazlo como
// dices tú». Firma el NOMBRE COMERCIAL en los dos; si el negocio no lo tiene guardado, la razón social.
//
// Cambia el VALOR de la variable, no el texto de la plantilla. Los dos servicios reales de `dist/`,
// con la base doblada y el WhatsApp en dry-run; se lee lo que saldría hacia Meta.
process.env.WHATSAPP_DRY_RUN = '1';
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/quotes/domain/nombreQueFirma.ts',
    de: 'negocio?.name?.trim() || negocio?.legalName?.trim()',
    a: 'negocio?.legalName?.trim() || negocio?.name?.trim()',
    cae: 'los dos firman con el nombre comercial, por plantilla',
  },
  {
    fichero: 'src/modules/quotes/domain/nombreQueFirma.ts',
    de: 'negocio?.name?.trim() || negocio?.legalName?.trim()',
    a: 'negocio?.name?.trim()',
    cae: 'sin nombre comercial guardado, los dos firman con la razón social',
  },
  {
    fichero: 'src/modules/quotes/domain/reminder.service.ts',
    de: 'select: { name: true, legalName: true, logoUrl: true',
    a: 'select: { name: true, logoUrl: true',
    cae: 'sin nombre comercial guardado, los dos firman con la razón social',
  },
];

const MERCHANT = 4242;
const CLIENTE = 55;
const TEL = '34000002349'; // rango imposible (SCRUM-262)
const COMERCIAL = 'Reformas Comercial 2049';
const SOCIAL = 'Razón Social 2049 SL';
const MEDIODIA = new Date('2026-12-10T11:00:00Z'); // dentro de la franja del recordatorio (J6)

let fila;
let ventanaAbierta;
function sembrar({ name, legalName }, ventana = false) {
  ventanaAbierta = ventana;
  fila = {
    id: 20, merchantId: MERCHANT, customerId: CLIENTE, quoteNumber: 7, status: 'sent', total: '121.00', currency: 'EUR',
    decisionToken: 'abc2049', reminderSentAt: null, updatedAt: new Date('2026-12-01T10:00:00Z'),
    customer: { id: CLIENTE, merchantId: MERCHANT, name: 'Ana', phone: null, mobile: TEL, waOptOut: false },
    merchant: { id: MERCHANT, name, legalName, logoUrl: null, flags: null, country: 'ES', timezone: 'Europe/Madrid' },
  };
}
/** Como Prisma: del negocio sólo viaja lo que el `select` pide. */
const proyecta = (o, select) => Object.fromEntries(Object.keys(select).map((k) => [k, o[k]]));

inyectarBase({
  'quote.findMany': ({ include }) => (
    fila.reminderSentAt === null ? [{ ...fila, merchant: proyecta(fila.merchant, include.merchant.select) }] : []
  ),
  'quote.findUnique': ({ include } = {}) => (include ? { ...fila } : { decisionToken: fila.decisionToken }),
  'quote.updateMany': ({ data }) => { fila.reminderSentAt = data.reminderSentAt; return { count: 1 }; },
  'merchant.findUnique': () => fila.merchant,
  'customer.findFirst': () => fila.customer,
  'customer.findUnique': () => fila.customer,
  'whatsAppMessage.findFirst': () => (ventanaAbierta ? { id: 1 } : null),
  'whatsAppMessage.create': () => ({ id: 1 }),
  'customerEvent.create': () => ({ id: 1 }),
}, ['../dist/modules/quotes/domain/reminder.service.js', '../dist/modules/messaging/domain/whatsappLog.service.js',
  '../dist/modules/quotes/domain/quoteToken.service.js', '../dist/modules/system/customerEvents.service.js',
  '../dist/core/envios/puertaDeEnvio.js', '../dist/modules/maintenance/domain/maintenance.service.js']);
const { sendQuoteWhatsAppToCustomer } = moduloDeDist('../dist/modules/quotes/domain/sendQuote.service.js');
const { sendPendingReminders } = moduloDeDist('../dist/modules/quotes/domain/reminder.service.js');

// En dry-run el buzón guarda el nombre de la plantilla pero no sus variables: se leen a la salida del
// constructor REAL, que se envuelve sin cambiar lo que devuelve.
const plantillas = moduloDeDist('../dist/integrations/whatsappTemplates.js');
const construir = plantillas.buildQuoteDecision;
let montada;
plantillas.buildQuoteDecision = (datos) => (montada = construir(datos));

async function loQueSale(enviar) {
  globalThis.__waDryRunOutbox = [];
  montada = null;
  await enviar();
  assert.equal(globalThis.__waDryRunOutbox.length, 1, 'CIEGO: tenía que salir UN mensaje');
  return globalThis.__waDryRunOutbox[0];
}
const primero = () => loQueSale(() => sendQuoteWhatsAppToCustomer(fila.id, MERCHANT));
const recordatorio = () => loQueSale(() => sendPendingReminders(MEDIODIA));

/** Las variables del cuerpo, en su orden: cliente · NEGOCIO · nº · total (`docs/WHATSAPP_TEMPLATES.md` §1). */
function variables(mensaje) {
  assert.equal(mensaje.templateName, 'quote_decision_es', 'CIEGO: no salió la plantilla del presupuesto');
  assert.ok(montada, 'CIEGO: el envío no pasó por el constructor de la plantilla');
  const v = montada.components.find((c) => c.type === 'body').parameters.map((p) => p.text);
  assert.equal(v.length, 4);
  assert.equal(v[0], 'Ana');
  return v;
}

test('los dos firman con el nombre comercial, por plantilla', async () => {
  sembrar({ name: COMERCIAL, legalName: SOCIAL });
  const a = variables(await primero());
  const b = variables(await recordatorio());
  assert.equal(a[1], COMERCIAL, 'el primer envío');
  assert.equal(b[1], COMERCIAL, 'el recordatorio');
  assert.deepEqual(a, b, 'es la misma plantilla con los mismos datos: el cliente lee lo mismo las dos veces');
});

test('por la ventana de 24 h, el primer envío también firma con el nombre comercial', async () => {
  sembrar({ name: COMERCIAL, legalName: SOCIAL }, true);
  const m = await primero();
  assert.equal(m.kind, 'cta_url', 'precondición: sale por la ventana');
  const texto = JSON.stringify(m);
  assert.ok(texto.includes(`*${COMERCIAL}* te ha preparado tu presupuesto`), texto);
  assert.ok(!texto.includes(SOCIAL));
});

test('sin nombre comercial guardado, los dos firman con la razón social', async () => {
  for (const name of ['', '   ', null]) {
    sembrar({ name, legalName: SOCIAL });
    assert.equal(variables(await primero())[1], SOCIAL, `el primer envío, con name=${JSON.stringify(name)}`);
    assert.equal(variables(await recordatorio())[1], SOCIAL, `el recordatorio, con name=${JSON.stringify(name)}`);
  }
});

test('CONTROL · sin ninguno de los dos, sigue el texto de siempre', async () => {
  sembrar({ name: '', legalName: null });
  assert.equal(variables(await primero())[1], 'Tu proveedor');
  assert.equal(variables(await recordatorio())[1], 'Tu proveedor');
});
