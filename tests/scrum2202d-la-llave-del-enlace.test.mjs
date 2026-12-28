// tests/scrum2202d-la-llave-del-enlace.test.mjs — SCRUM-2202d
// La llave del enlace del presupuesto se pone una vez: quien la pide recibe siempre la que está guardada.
// Con procesos distintos y Postgres: `docs/master/evidencias/SCRUM-2202/la-llave-del-enlace.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { ensureQuoteDecisionToken } = createRequire(import.meta.url)('../dist/modules/quotes/domain/quoteToken.service.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/quotes/domain/quoteToken.service.ts', de: 'where: { id: quoteId, decisionToken: null },', a: 'where: { id: quoteId },', cae: 'todos reciben la llave guardada' },
  { fichero: 'src/modules/quotes/domain/quoteToken.service.ts', de: 'if (escrito.count === 1) return token;', a: 'if (escrito.count >= 0) return token;', cae: 'todos reciben la llave guardada' },
  { fichero: 'src/modules/quotes/domain/quoteToken.service.ts', de: 'if (quote.decisionToken) return quote.decisionToken;', a: '', cae: 'una llave que ya existe no se toca' },
  { fichero: 'src/modules/quotes/domain/quoteToken.service.ts', de: "if (!puesta) throw new Error('quote_not_found');", a: 'if (!puesta) return token;', cae: 'sin presupuesto no hay llave' },
];

const ceder = () => new Promise((r) => setImmediate(r));
/** Un presupuesto guardado. Cada consulta cede el turno, como la de verdad; la escritura mira su condición. */
function guardado(decisionToken, { seBorra = false } = {}) {
  const b = { fila: { id: 7, decisionToken }, escrituras: 0 };
  b.prisma = { quote: {
    findUnique: async () => { const f = b.fila && { ...b.fila }; await ceder(); return f; },
    updateMany: async ({ where, data }) => {
      await ceder();
      if (seBorra) b.fila = null;
      if (!b.fila || where.id !== b.fila.id || ('decisionToken' in where && where.decisionToken !== b.fila.decisionToken)) return { count: 0 };
      Object.assign(b.fila, data);
      b.escrituras += 1;
      return { count: 1 };
    },
  } };
  return b;
}

test('SCRUM-2202d · 🔴 todos reciben la llave guardada, y se escribe una vez', async () => {
  const b = guardado(null);
  const llaves = await Promise.all(Array.from({ length: 7 }, () => ensureQuoteDecisionToken(7, b.prisma)));
  assert.match(b.fila.decisionToken, /^[0-9a-f]{32}$/);
  assert.deepEqual([...new Set(llaves)], [b.fila.decisionToken]);
  assert.equal(b.escrituras, 1);
  assert.equal(await ensureQuoteDecisionToken(7, b.prisma), llaves[0], 'y después, la misma');
});

test('SCRUM-2202d · 🔴 una llave que ya existe no se toca', async () => {
  const b = guardado('la-de-antes');
  let escribe = 0;
  const { updateMany } = b.prisma.quote;
  b.prisma.quote.updateMany = (a) => { escribe += 1; return updateMany(a); };
  assert.equal(await ensureQuoteDecisionToken(7, b.prisma), 'la-de-antes');
  assert.deepEqual([escribe, b.fila.decisionToken], [0, 'la-de-antes']);
});

test('SCRUM-2202d · sin presupuesto no hay llave', async () => {
  const no = guardado(null);
  no.fila = null;
  await assert.rejects(ensureQuoteDecisionToken(7, no.prisma), /quote_not_found/);
  await assert.rejects(ensureQuoteDecisionToken(7, guardado(null, { seBorra: true }).prisma), /quote_not_found/);
});
