// SCRUM-1915 ② · SILENCIAR A UN CLIENTE, contra Postgres de verdad.
//
// Lo que un doble no puede medir: que el `jsonb_set` que escribe `CLIENTES_SILENCIADOS` en
// `merchants.flags` (diseño firmado, SCRUM-1656 c.23150) es SQL válido, que NO pisa los flags que ya
// había (el botón de emergencia incluido), que es idempotente, que respeta la tenencia, y que dos
// silencios a la vez NO se pierden uno al otro (un leer-modificar-escribir en Node perdería uno).
// Y que la puerta de envíos lee lo escrito.
//
// ⚠️ GATEADO, dos destinos (patrón SCRUM-876): `QA_DB_TEST=1` (staging, con el turno) o
// `LIBRO_PG_URL` (Postgres DESECHABLE: loopback y base «*_test», o no se toca nada).
import './_staging-db.mjs'; // SCRUM-60: fuerza la BD de staging cuando QA_DB_TEST=1 (fail-closed anti-prod)
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

const URL_BANCO = process.env.QA_DB_TEST === '1' ? '' : (process.env.LIBRO_PG_URL || '');
if (URL_BANCO) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO;
}
const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

test('SCRUM-1915 ② · silenciar en merchants.flags: SQL real, tenencia, idempotencia, no pisa flags, concurrencia, y la puerta lo lee', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { silenciarCliente, quitarSilencio, estadoDeSilencio } = await import('../dist/core/envios/silencio.js');
  const { corteDeEnvioACliente } = await import('../dist/core/envios/puertaDeEnvio.js');
  const stamp = Date.now();
  await withMerchant(prisma, { name: 'QA 1915 A', email: `qa-1915-a-${stamp}@test.local` }, (a) =>
    withMerchant(prisma, { name: 'QA 1915 B', email: `qa-1915-b-${stamp}@test.local` }, async (b) => {
      const ana = await prisma.customer.create({ data: { merchantId: a.id, name: 'Ana 1915' } });
      const luis = await prisma.customer.create({ data: { merchantId: a.id, name: 'Luis 1915' } });
      const pepa = await prisma.customer.create({ data: { merchantId: a.id, name: 'Pepa 1915' } });
      const deB = await prisma.customer.create({ data: { merchantId: b.id, name: 'De B 1915' } });

      // flags SQL NULL de partida: cuenta como {}.
      await prisma.$executeRaw`UPDATE merchants SET flags = NULL WHERE id = ${a.id}::int`;
      assert.deepEqual(await estadoDeSilencio(prisma, a.id, ana.id), { ok: true, silenciado: false, desde: null });

      const r1 = await silenciarCliente(prisma, a.id, ana.id, new Date('2026-12-03T10:00:00.000Z'));
      assert.deepEqual(r1, { ok: true, silenciado: true, desde: '2026-12-03T10:00:00.000Z' });

      // Un flag que ya estaba NO se pisa al silenciar (se escribe SOLO esa clave).
      await prisma.$executeRaw`UPDATE merchants SET flags = flags || '{"OUTBOUND_TO_CUSTOMERS_ENABLED": true, "BOT_AI_ENABLED": false}'::jsonb WHERE id = ${a.id}::int`;

      // Idempotente: silenciar otra vez conserva el «desde» original y no duplica.
      const r2 = await silenciarCliente(prisma, a.id, ana.id, new Date('2026-12-04T10:00:00.000Z'));
      assert.equal(r2.desde, '2026-12-03T10:00:00.000Z', '🔴 re-silenciar movió la fecha de inicio');

      // Concurrencia: dos silencios A LA VEZ no se pierden uno al otro.
      await Promise.all([silenciarCliente(prisma, a.id, luis.id), silenciarCliente(prisma, a.id, pepa.id)]);
      const m = await prisma.merchant.findUnique({ where: { id: a.id }, select: { flags: true } });
      const ids = m.flags.CLIENTES_SILENCIADOS.map((s) => s.id).sort((x, y) => x - y);
      assert.deepEqual(ids, [ana.id, luis.id, pepa.id].sort((x, y) => x - y), `🔴 se perdió o duplicó un silencio: ${JSON.stringify(m.flags)}`);
      assert.equal(m.flags.OUTBOUND_TO_CUSTOMERS_ENABLED, true, '🔴 silenciar pisó un flag');
      assert.equal(m.flags.BOT_AI_ENABLED, false, '🔴 silenciar pisó un flag');

      // Tenencia: un cliente de OTRO merchant es not_found y no escribe nada en ninguno de los dos.
      assert.deepEqual(await silenciarCliente(prisma, a.id, deB.id), { ok: false, motivo: 'not_found' });
      const mb = await prisma.merchant.findUnique({ where: { id: b.id }, select: { flags: true } });
      assert.ok(!mb.flags || !mb.flags.CLIENTES_SILENCIADOS, '🔴 se escribió en el merchant equivocado');

      // La puerta de envíos lee lo escrito.
      assert.equal(await corteDeEnvioACliente({ merchantId: a.id, customerId: ana.id }, prisma), 'cliente_silenciado');
      assert.equal(await corteDeEnvioACliente({ merchantId: b.id, customerId: deB.id }, prisma), null, 'CONTROL: un cliente no silenciado sale');

      // Quitar: solo ése; los demás y los flags se quedan; idempotente.
      assert.deepEqual(await quitarSilencio(prisma, a.id, ana.id), { ok: true, silenciado: false, desde: null });
      assert.deepEqual(await quitarSilencio(prisma, a.id, ana.id), { ok: true, silenciado: false, desde: null });
      const m2 = await prisma.merchant.findUnique({ where: { id: a.id }, select: { flags: true } });
      assert.deepEqual(m2.flags.CLIENTES_SILENCIADOS.map((s) => s.id).sort((x, y) => x - y), [luis.id, pepa.id].sort((x, y) => x - y));
      assert.equal(m2.flags.OUTBOUND_TO_CUSTOMERS_ENABLED, true, '🔴 quitar el silencio pisó un flag');
      assert.equal(await corteDeEnvioACliente({ merchantId: a.id, customerId: ana.id }, prisma), null, '🔴 quitado el silencio, sigue cortado');

      // Y el botón de emergencia manda sobre todo, escrito en la misma columna.
      await prisma.$executeRaw`UPDATE merchants SET flags = jsonb_set(flags, '{OUTBOUND_TO_CUSTOMERS_ENABLED}', 'false'::jsonb) WHERE id = ${a.id}::int`;
      assert.equal(await corteDeEnvioACliente({ merchantId: a.id, customerId: ana.id }, prisma), 'envios_apagados');
    }));
});
