// tests/scrum2191b-el-bot-no-ofrece-una-anulada.test.mjs — SCRUM-2191
//
// «Pagar» en el menú del bot ofrece hasta tres cobros pendientes del cliente. El de una factura ANULADA
// no se ofrece, y no le quita el sitio a los que sí se pueden pagar. El bot es el real de `dist/`, con
// la base doblada y los envíos en `WHATSAPP_DRY_RUN` (el banco de SCRUM-1960): no sale nada hacia Meta.
process.env.WHATSAPP_DRY_RUN = '1';
delete process.env.OUTBOUND_TO_CUSTOMERS_ENABLED;

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { telefonoDePrueba } from '../scripts/_telefonos-prueba.mjs';

// Mutaciones que lee `scripts/meta-guard-mutaciones.mjs` por AST. Cada campo, LITERAL.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/whatsappBot/domain/botFlow.service.ts', de: '      if (!(await cobroDeFacturaAnulada({ id: c.id, merchantId }))) charges.push(c);\n', a: '      charges.push(c);\n', cae: 'el bot ofrece los tres cobros que se pueden pagar y se salta los de facturas anuladas' },
];

const requiere = createRequire(import.meta.url);
const MERCHANT = 2191; // no es el 1: el demo tiene su propio freno
const CLIENTE = 21911;
const base = { cobros: [], anulados: new Set() };

const propias = {
  'merchant.findUnique': () => ({ id: MERCHANT, name: 'Fontanería de prueba', legalName: null, whatsappPhone: telefonoDePrueba(21910009), email: null, country: 'ES', flags: null, timezone: 'Europe/Madrid' }),
  'customer.findMany': (a) => (a?.where?.waOptOut === true ? [] : [{ id: CLIENTE, merchantId: MERCHANT, name: 'Ana' }]),
  'charge.findMany': (a) => base.cobros.slice(0, a.take ?? base.cobros.length),
  'charge.findUnique': (a) => ({ id: a.where.id, receiptToken: `tok${a.where.id}` }),
  'invoice.findFirst': (a) => {
    const anulada = base.anulados.has(a.where.chargeId);
    return !!a.where.OR === anulada ? { id: 1 } : null; // con `OR` pregunta por la que ya no se debe (SCRUM-2190d)
  },
};
const porDefecto = { findMany: [], count: 0, findUnique: null, findFirst: null };
const prisma = new Proxy({}, { get: (_t, modelo) => {
  if (modelo === '$transaction') return async (f) => (typeof f === 'function' ? f(prisma) : Promise.all(f));
  if (String(modelo).startsWith('$')) return async () => undefined;
  return new Proxy({}, { get: (_u, m) => async (a) => (propias[`${String(modelo)}.${String(m)}`] ?? (() => (m in porDefecto ? porDefecto[m] : {})))(a) });
} });
const rutaPrisma = requiere.resolve('../dist/core/db/prisma.js');
requiere.cache[rutaPrisma] = { id: rutaPrisma, filename: rutaPrisma, loaded: true, exports: { prisma } };
const { handleBotMessage } = requiere('../dist/modules/whatsappBot/domain/botFlow.service.js');

async function pulsarPagar(desde, cobros, anulados) {
  base.cobros = cobros.map((id) => ({ id, amount: 100, currency: 'EUR', concept: `Cobro ${id}` }));
  base.anulados = new Set(anulados);
  globalThis.__waDryRunOutbox = [];
  try {
    await handleBotMessage(desde, { listReplyId: 'bot_pay' });
    return JSON.stringify(globalThis.__waDryRunOutbox);
  } finally {
    delete globalThis.__waDryRunOutbox;
  }
}
const ofrecidos = (buzon) => [...new Set([...buzon.matchAll(/\/pay\/invoice\/tok(\d+)/g)].map((m) => Number(m[1])))];

test('el bot ofrece los tres cobros que se pueden pagar y se salta los de facturas anuladas', async () => {
  assert.deepEqual(ofrecidos(await pulsarPagar(telefonoDePrueba(21910001), [1, 2, 3, 4], [])), [1, 2, 3], 'CIEGO: sin anuladas ya no ofrece los tres primeros');
  assert.match(await pulsarPagar(telefonoDePrueba(21910004), [1, 2, 3, 4], []), /Estos son tus últimos pagos pendientes con/);
  assert.deepEqual(ofrecidos(await pulsarPagar(telefonoDePrueba(21910002), [1, 2, 3, 4], [1])), [2, 3, 4]);
});

test('si lo único pendiente es de una factura anulada, el bot dice que no le consta nada pendiente', async () => {
  const buzon = await pulsarPagar(telefonoDePrueba(21910003), [1], [1]);
  assert.deepEqual(ofrecidos(buzon), []);
  assert.match(buzon, /Por aquí no me consta ningún pago pendiente con/);
  assert.doesNotMatch(buzon, /Estás al día/, 'el bot solo ve los cobros de YaQu: no puede afirmar que está al día');
});
