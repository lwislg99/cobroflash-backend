// tests/scrum2049-ventana-un-solo-apunte.test.mjs — SCRUM-2049 (D4)
//
// Un envío que sale por la ventana de 24 h con botón-enlace se apuntaba DOS veces con el mismo
// identificador de Meta: una `sendWhatsAppCtaUrl` (sin cliente ni documento, que no los recibe) y otra
// `sendWhatsAppWindowFirst` (con todo). `wa_message_id` es único: ganaba la primera y la buena se perdía.
// El mensaje llegaba, pero no salía en el historial del cliente y el documento no sabía si se entregó.
//
// El doble de la base hace cumplir el único, como Postgres: sin eso habría dos filas y esto daría verde.
process.env.WHATSAPP_DRY_RUN = '1';
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/integrations/whatsapp.ts',
    de: "elExitoLoApunta: 'quien-llama',",
    a: '',
    cae: 'por la ventana con botón: UNA fila, con su cliente y su documento',
  },
  {
    fichero: 'src/integrations/whatsapp.ts',
    de: "if (!params.merchantId || params.elExitoLoApunta === 'quien-llama') return;",
    a: 'if (!params.merchantId || params.to) return;',
    cae: 'el botón-enlace suelto (la reseña) sigue dejando su fila',
  },
];

const MERCHANT = 4242;
const CLIENTE = 55;
const TEL = '34000002249'; // rango imposible (SCRUM-262)

const filas = [];
inyectarBase({
  'merchant.findUnique': () => ({ id: MERCHANT, name: 'Taller 2049', legalName: null, country: 'ES', timezone: null, flags: null }),
  'customer.findFirst': () => ({ id: CLIENTE, merchantId: MERCHANT, waOptOut: false }),
  'whatsAppMessage.findFirst': () => ({ id: 1 }), // la ventana está abierta
  'whatsAppMessage.create': ({ data }) => {
    if (data.waMessageId && filas.some((f) => f.waMessageId === data.waMessageId)) {
      throw new Error('Unique constraint failed on the fields: (`wa_message_id`)');
    }
    filas.push(data);
    return { id: filas.length };
  },
}, ['../dist/modules/messaging/domain/whatsappLog.service.js']);
const wa = moduloDeDist('../dist/integrations/whatsapp.js');

async function mandar(fn) {
  filas.length = 0;
  globalThis.__waDryRunOutbox = [];
  const err = console.error; console.error = () => {};
  try {
    const r = await fn();
    await new Promise((s) => setTimeout(s, 20)); // los apuntes del éxito van sin esperar
    return { r, buzon: globalThis.__waDryRunOutbox };
  } finally { console.error = err; }
}
const PRESUPUESTO = {
  to: TEL, merchantId: MERCHANT, customerId: CLIENTE, windowText: 't',
  windowCta: { bodyText: 'b', buttonText: 'Ver presupuesto', url: 'https://yaqu.app/pay/quote/x' },
  template: { templateName: 'quote_decision_es', languageCode: 'es', components: [] },
  log: { customerId: CLIENTE, relatedType: 'quote', relatedId: 7 },
};

test('por la ventana con botón: UNA fila, con su cliente y su documento', async () => {
  const { r, buzon } = await mandar(() => wa.sendWhatsAppWindowFirst(PRESUPUESTO));
  assert.equal(r.via, 'window', 'precondición: tiene que salir por la ventana');
  assert.equal(buzon.length, 1);
  assert.equal(buzon[0].kind, 'cta_url');
  assert.equal(filas.length, 1);
  const { customerId, relatedType, relatedId, templateName, status, type } = filas[0];
  assert.deepEqual(
    { customerId, relatedType, relatedId, templateName, status, type },
    { customerId: CLIENTE, relatedType: 'quote', relatedId: 7, templateName: 'quote_decision_es', status: 'sent', type: 'service' },
    'la fila que queda no dice a qué cliente ni de qué documento es',
  );
  assert.ok(filas[0].waMessageId, 'sin identificador, el webhook no puede decir si llegó');
});

test('el botón-enlace suelto (la reseña) sigue dejando su fila', async () => {
  await mandar(() => wa.sendWhatsAppCtaUrl({
    to: TEL, merchantId: MERCHANT, bodyText: 'b', buttonText: 'Reseña', url: 'https://g.page/x',
    log: { customerId: CLIENTE, relatedType: 'review', relatedId: 3 },
  }));
  assert.equal(filas.length, 1);
  assert.equal(filas[0].relatedType, 'review');
  assert.equal(filas[0].customerId, CLIENTE);
});
