// tests/scrum1444g-numero-con-revision-en-los-avisos.test.mjs — SCRUM-1444g
//
// EL RECORDATORIO AL CLIENTE Y LOS DOS AVISOS AL PROFESIONAL LLAMABAN «12» A LA REVISIÓN 12.1. El PDF que se abre
// desde ese WhatsApp dice #12.1. Mismos textos y misma plantilla; cambia solo el número.
// WhatsApp está doblado (`_envio-doblado.mjs`): no sale nada. La base, también.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { telefonoDePrueba } from '../scripts/_telefonos-prueba.mjs';

const D = '../dist/modules/';
const RECORDATORIO = `${D}quotes/domain/reminder.service.js`;
const CADUCIDAD = `${D}quotes/domain/expire.service.js`;
const PLANTILLAS = '../dist/integrations/whatsappTemplates.js';
const WHATSAPP = '../dist/integrations/whatsapp.js';
const RECARGAR =[RECORDATORIO, CADUCIDAD, `${D}system/customerEvents.service.js`, `${D}quotes/domain/quoteToken.service.js`];
const MEDIODIA = new Date(new Date().setUTCHours(12, 0, 0, 0)); // dentro de la franja de envío (SCRUM-1912)

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/quotes/domain/reminder.service.ts', de: 'quoteNumber: numeroQueImprimeElPapel(quote),', a: 'quoteNumber: quote.quoteNumber ?? quote.id,', cae: 'SCRUM-1444g · el recordatorio al cliente' },
  { fichero: 'src/modules/quotes/domain/reminder.service.ts', de: 'detail: `Presupuesto #${numeroQueImprimeElPapel(quote)}', a: 'detail: `Presupuesto #${quote.quoteNumber ?? quote.id}', cae: 'SCRUM-1444g · el aviso de recordatorio no entregado' },
  { fichero: 'src/modules/quotes/domain/expire.service.ts', de: 'quoteNumber: true, revision: true,', a: 'quoteNumber: true,', cae: 'SCRUM-1444g · el aviso de caducado' },
];

/** Solo lo que pide el `select`, como Prisma: si no se pide `revision`, no llega. */
const elegir = (fila, select) => (select ? Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, fila[k]])) : { ...fila });

function presupuesto(extra) {
  const cliente = { id: CLIENTE, merchantId: MERCHANT, name: 'Ana', phone: telefonoDePrueba(14441), mobile: null, waOptOut: false };
  const merchant = { id: MERCHANT, name: 'Taller', legalName: null, logoUrl: null, flags: null, country: 'ES', timezone: 'Europe/Madrid' };
  return {
    id: 900, merchantId: MERCHANT, customerId: CLIENTE, quoteNumber: 12, revision: 0, status: 'sent', total: '121.00', currency: 'EUR',
    decisionToken: 'tok1444g', reminderSentAt: null, validUntil: new Date(0), customer: cliente, merchant, ...extra,
  };
}

/** Corre `fn` con ese presupuesto y devuelve lo que habría salido por WhatsApp y lo apuntado en la ficha. */
async function con(extra, fn, { deBaja = false } = {}) {
  const q = presupuesto(extra);
  const eventos = [];
  globalThis.__waDryRunOutbox = [];
  inyectarBase({
    'quote.findMany': ({ select }) => [elegir(q, select)],
    'quote.findUnique': ({ select }) => elegir(q, select),
    'quote.updateMany': () => ({ count: 1 }),
    'quote.update': () => q,
    'customer.findFirst': (a) => (a?.where?.waOptOut === true && !deBaja ? null : q.customer),
    'customer.findMany': (a) => (a?.where?.waOptOut === true && !deBaja ? [] : [q.customer]),
    'customer.findUnique': () => q.customer,
    'merchant.findUnique': () => q.merchant,
    'whatsAppMessage.count': () => 0,
    'customerEvent.create': ({ data }) => { eventos.push(data); return { id: 1 }; },
  }, RECARGAR);
  // El buzón del dry-run no guarda las variables: se anota lo que recibe el envío, y el envío REAL corre igual.
  const wa = moduloDeDist(WHATSAPP);
  const enviar = wa.sendWhatsAppTemplate;
  const pedidos = [];
  wa.sendWhatsAppTemplate = (p) => { pedidos.push(p); return enviar(p); };
  const antes = { log: console.log, error: console.error, warn: console.warn };
  const ruido = [];
  console.log = () => {}; console.error = console.warn = (...a) => ruido.push(a.join(' '));
  try { await fn(); await new Promise((r) => setImmediate(r)); } finally { Object.assign(console, antes); wa.sendWhatsAppTemplate = enviar; }
  return { salidas: globalThis.__waDryRunOutbox, pedidos, eventos, ruido };
}
const recordar = () => moduloDeDist(RECORDATORIO).sendPendingReminders(MEDIODIA);
const caducar = () => moduloDeDist(CADUCIDAD).expireQuotes();
/** Las cuatro variables del cuerpo de la plantilla que se pidió mandar. */
function variables({ salidas, pedidos, ruido }) {
  assert.equal(salidas.length, 1, `🔴 CIEGO: tenía que salir un mensaje: ${ruido.join(' | ')}`);
  assert.equal(pedidos.length, 1);
  return pedidos[0].components.find((c) => c.type === 'body').parameters;
}

test('SCRUM-1444g · el recordatorio al cliente lleva la revisión: 12.1', async () => {
  const v = variables(await con({ revision: 1 }, recordar));
  assert.deepEqual(v[2], { type: 'text', text: '12.1' });
  assert.deepEqual([v.length, v[0].text, v[1].text], [4, 'Ana', 'Taller'], 'lo demás no cambia');
});

test('SCRUM-1444g · control: el original sigue siendo 12, y sin número, su id', async () => {
  assert.equal(variables(await con({}, recordar))[2].text, '12');
  assert.equal(variables(await con({ quoteNumber: null, revision: 1 }, recordar))[2].text, '900');
});

test('SCRUM-1444g · la comprobación de la plantilla admite «12.1»', () => {
  const { buildQuoteDecision, validateTemplateComponents } = moduloDeDist(PLANTILLAS);
  const con121 = (quoteNumber) => {
    const m = buildQuoteDecision({ customerName: 'Ana', businessName: 'Taller', quoteNumber, amount: 121, currency: 'EUR', decisionToken: 't' });
    return validateTemplateComponents(m.templateName, m.components);
  };
  assert.equal(con121('12.1'), null);
  assert.notEqual(con121(''), null, '🔴 CIEGO: la comprobación no rechaza ni un número vacío');
});

test('SCRUM-1444g · el aviso de recordatorio no entregado lleva la revisión', async () => {
  const detalle = async (extra) => {
    const r = await con(extra, recordar, { deBaja: true });
    assert.equal(r.salidas.length, 0, 'un cliente dado de baja no recibe nada');
    const e = r.eventos.filter((x) => x.type === 'wa_send_failed');
    assert.equal(e.length, 1, `🔴 CIEGO: no hay aviso: ${r.ruido.join(' | ')}`);
    return e[0].detail;
  };
  const resto = ' · el enlace sigue activo — envíaselo por email o SMS desde el detalle';
  assert.equal(await detalle({ revision: 1 }), `Presupuesto #12.1${resto}`);
  assert.equal(await detalle({}), `Presupuesto #12${resto}`);
});

test('SCRUM-1444g · el aviso de caducado lleva la revisión', async () => {
  const titulo = async (extra) => (await con(extra, caducar)).eventos.map((e) => e.title);
  assert.deepEqual(await titulo({ revision: 1 }), ['⏳ Presupuesto #12.1 caducado']);
  assert.deepEqual(await titulo({}), ['⏳ Presupuesto #12 caducado']);
});
