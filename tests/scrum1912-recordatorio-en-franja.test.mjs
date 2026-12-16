// tests/scrum1912-recordatorio-en-franja.test.mjs — SCRUM-1912 (hecho dentro de SCRUM-2049)
//
// J6 del máster: «automatismos 09:00-21:00 hora del merchant». El recordatorio de presupuestos corre
// cada hora, las 24 h, y no miraba ni la hora ni la zona: un cliente podía recibirlo a las 3 de la
// madrugada. La franja es la que ya usan el mantenimiento y la reseña (`isQuietHours`).
//
// El servicio real de `dist/` con la hora por parámetro, la base doblada con estado (el candado) y el
// WhatsApp en dry-run. Se cuenta el buzón.
process.env.WHATSAPP_DRY_RUN = '1';
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/quotes/domain/reminder.service.ts',
    de: 'if (isQuietHours(ahora, zonaDeLaFranja(quote.merchant))) continue;', // SCRUM-2051
    a: '',
    cae: 'a las 03:00 del negocio NO sale, y el candado queda libre',
  },
  {
    fichero: 'src/modules/quotes/domain/reminder.service.ts',
    de: 'if (isQuietHours(ahora, zonaDeLaFranja(quote.merchant))) continue;', // SCRUM-2051
    a: "if (isQuietHours(ahora, 'Europe/Madrid')) continue;",
    cae: 'la hora es la del negocio: a las 21:30 de Madrid son las 20:30 en Canarias, y sale',
  },
];

const MERCHANT = 4242;
const TEL = '34000001912'; // rango imposible (SCRUM-262)
// Diciembre: Madrid es UTC+1 y Canarias UTC+0.
const LAS_3 = new Date('2026-12-10T02:00:00Z');
const LAS_9 = new Date('2026-12-10T08:00:00Z');
const LAS_10 = new Date('2026-12-10T09:00:00Z');
const LAS_20_59 = new Date('2026-12-10T19:59:00Z');
const LAS_21 = new Date('2026-12-10T20:00:00Z');
const LAS_21_30 = new Date('2026-12-10T20:30:00Z');

let fila;
const eventos = [];
function sembrar(timezone = 'Europe/Madrid') {
  eventos.length = 0;
  fila = {
    id: 19, merchantId: MERCHANT, customerId: 55, quoteNumber: 7, status: 'sent', total: '121.00', currency: 'EUR',
    decisionToken: 'tok-1912', reminderSentAt: null, updatedAt: new Date('2026-12-01T10:00:00Z'),
    customer: { id: 55, name: 'Cliente 1912', phone: null, mobile: TEL },
    merchant: { id: MERCHANT, name: 'Taller 1912', logoUrl: null, flags: null, country: 'ES', timezone },
  };
}
/** Como Prisma: del negocio sólo viaja lo que el `select` pide. */
const proyecta = (o, select) => Object.fromEntries(Object.keys(select).map((k) => [k, o[k]]));

inyectarBase({
  'quote.findMany': ({ where, include }) => (
    fila.reminderSentAt === null && fila.updatedAt <= where.updatedAt.lte
      ? [{ ...fila, merchant: proyecta(fila.merchant, include.merchant.select) }] : []
  ),
  'quote.updateMany': ({ where, data }) => {
    if (where.reminderSentAt === null && fila.reminderSentAt !== null) return { count: 0 };
    fila.reminderSentAt = data.reminderSentAt;
    return { count: 1 };
  },
  'quote.findUnique': () => ({ decisionToken: fila.decisionToken }),
  'merchant.findUnique': () => fila.merchant,
  'whatsAppMessage.create': () => ({ id: 1 }),
  'customerEvent.create': (a) => { eventos.push(a.data); return { id: 1 }; },
}, ['../dist/modules/quotes/domain/reminder.service.js', '../dist/modules/messaging/domain/whatsappLog.service.js',
  '../dist/modules/quotes/domain/quoteToken.service.js', '../dist/modules/system/customerEvents.service.js',
  '../dist/core/envios/puertaDeEnvio.js', '../dist/modules/maintenance/domain/maintenance.service.js']);
const { sendPendingReminders } = moduloDeDist('../dist/modules/quotes/domain/reminder.service.js');

async function pasada(ahora) {
  globalThis.__waDryRunOutbox = [];
  await sendPendingReminders(ahora);
  return globalThis.__waDryRunOutbox.length;
}

test('CONTROL · a las 10:00 del negocio sale', async () => {
  sembrar();
  assert.equal(await pasada(LAS_10), 1, 'CIEGO: el banco no llega a enviar y los «no sale» no dicen nada');
  assert.ok(fila.reminderSentAt instanceof Date);
});

test('a las 03:00 del negocio NO sale, y el candado queda libre', async () => {
  sembrar();
  assert.equal(await pasada(LAS_3), 0, 'el cliente recibiría el recordatorio a las 3 de la madrugada');
  assert.equal(fila.reminderSentAt, null, 'se marcó como enviado sin enviarse: por la mañana no saldría');
  assert.equal(eventos.length, 0, 'no es un fallo de entrega: no se apunta como tal');
});

test('la primera pasada de las 9 manda el que esperó, y una sola vez', async () => {
  sembrar();
  assert.equal(await pasada(LAS_3), 0);
  assert.equal(await pasada(LAS_9), 1);
  assert.equal(await pasada(LAS_10), 0);
});

test('los bordes: a las 20:59 sale y a las 21:00 no', async () => {
  sembrar();
  assert.equal(await pasada(LAS_21), 0);
  assert.equal(await pasada(LAS_20_59), 1);
});

test('la hora es la del negocio: a las 21:30 de Madrid son las 20:30 en Canarias, y sale', async () => {
  sembrar();
  assert.equal(await pasada(LAS_21_30), 0, 'en Madrid, no');
  sembrar('Atlantic/Canary');
  assert.equal(await pasada(new Date('2026-12-10T09:00:00Z')), 1, 'en Canarias a las 9, sí');
  sembrar('Atlantic/Canary');
  assert.equal(await pasada(LAS_21_30), 1, 'en Canarias, sí');
  sembrar('America/New_York');
  assert.equal(await pasada(LAS_10), 0, 'en Nueva York son las 4: no');
});
