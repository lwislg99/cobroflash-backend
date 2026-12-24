// SCRUM-2190l · MARCAR COBRADAS POR LOTE DEJA EL «COBRADO» DEL TRABAJO IGUAL QUE DE UNA EN UNA. El lote marcaba las
// facturas y no recalculaba `Job.totalCobrado`. Una vez por TRABAJO, no por factura; y si falla uno, los demás siguen.
// Banco: `_banco-rectificada.mjs`, con dos trabajos y sus presupuestos (el 10 tiene DOS facturas; el 11, una).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conFacturas, original, pedir, MODULOS, MERCHANT } from './_banco-rectificada.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts', de: 'recalcJobCobradoForInvoices(marcadas.map((x) => x.id))', a: 'Promise.resolve()', cae: 'SCRUM-2190l · las dos puertas dejan el mismo cobrado' },
  { fichero: 'src/modules/jobs/domain/job.service.ts', de: 'const jobIds = new Set<number>();', a: 'const jobIds = Object.assign([] as number[], { add(x: number) { this.push(x); } });', cae: 'SCRUM-2190l · una vez por trabajo' },
  { fichero: 'src/modules/jobs/domain/job.service.ts', de: "console.error('[jobs] recalcJobCobradoForInvoices:', err?.message || err);", a: 'throw err;', cae: 'SCRUM-2190l · si una factura no se puede atar a su trabajo' },
];

const JOBS = [{ id: 10, merchantId: MERCHANT, quoteId: null }, { id: 11, merchantId: MERCHANT, quoteId: null }];
const QUOTES = [{ id: 300, merchantId: MERCHANT, jobId: 10 }, { id: 301, merchantId: MERCHANT, jobId: 11 }];
const FACTURAS = () => [
  original({ id: 1, quoteId: 300, total: '100.00' }),
  original({ id: 2, quoteId: 300, total: '21.00', number: 'F260002' }),
  original({ id: 3, quoteId: 301, total: '50.00', number: 'F260003' }),
];
const uno = (tabla) => ({ where }) => tabla.find((f) => Object.entries(where).every(([k, v]) => f[k] === v)) ?? null;
const reposo = async () => { for (let i = 0; i < 50; i++) await new Promise((r) => setImmediate(r)); };

/** Pone el mundo, corre `fn` y devuelve lo escrito en cada trabajo, en orden, y los errores que se tragó. */
async function escribe(fn, { roto = {} } = {}) {
  const filas = FACTURAS();
  const escrito = [];
  conFacturas(filas, { ademas: {
    'invoice.update': ({ where, data }) => Object.assign(filas.find((f) => f.id === where.id), data),
    'job.findUnique': uno(JOBS),
    'job.update': ({ where, data }) => {
      if (roto.job === where.id) throw new Error('trabajo roto');
      escrito.push([where.id, Number(String(data.totalCobrado))]);
      return {};
    },
    'quote.findUnique': (a) => { if (roto.quote === a.where.id) throw new Error('presupuesto roto'); return uno(QUOTES)(a); },
    'quote.findMany': ({ where }) => QUOTES.filter((q) => q.jobId === where.jobId),
    'albaranLineaFacturada.findMany': () => [],
  } });
  const errores = [];
  const callar = console.error; console.error = (...a) => errores.push(a.join(' '));
  try { await fn(); await reposo(); } finally { console.error = callar; }
  return { escrito, errores, filas };
}
const lote = (ids) => async () => {
  const x = await pedir(MODULOS.facturas, 'post', '/bulk-paid', { body: { ids } });
  assert.deepEqual(x, { estado: 200, cuerpo: { ok: true, updated: ids.length } });
};
const deUnaEnUna = (ids) => async () => {
  for (const id of ids) {
    const x = await pedir(MODULOS.facturas, 'put', '/:id/status', { params: { id: String(id) }, body: { status: 'paid' } });
    assert.equal(x.estado, 200);
    await reposo();
  }
};
const deRecalculo = (errores) => errores.filter((e) => e.includes('[jobs]'));

test('SCRUM-2190l · las dos puertas dejan el mismo cobrado', async () => {
  const una = await escribe(deUnaEnUna([1, 2, 3]));
  const enLote = await escribe(lote([1, 2, 3]));
  assert.deepEqual(deRecalculo([...una.errores, ...enLote.errores]), [], '🔴 CIEGO: el recálculo se tragó un error');
  const final = (r) => Object.fromEntries(r.escrito);
  assert.deepEqual(final(una), { 10: 121, 11: 50 }, '🔴 CIEGO: de una en una no deja lo esperado');
  assert.deepEqual(final(enLote), final(una));
});

test('SCRUM-2190l · una vez por trabajo, no por factura', async () => {
  const { escrito } = await escribe(lote([1, 2, 3]));
  assert.deepEqual(escrito, [[10, 121], [11, 50]]);
});

test('SCRUM-2190l · solo se toca el trabajo de lo marcado', async () => {
  const { escrito } = await escribe(lote([3]));
  assert.deepEqual(escrito, [[11, 50]]);
});

test('SCRUM-2190l · si falla el recálculo de un trabajo, el otro sigue y las facturas quedan cobradas', async () => {
  const { escrito, errores, filas } = await escribe(lote([1, 2, 3]), { roto: { job: 10 } });
  assert.deepEqual(escrito, [[11, 50]]);
  assert.equal(deRecalculo(errores).length, 1);
  assert.deepEqual(filas.map((f) => f.status), ['paid', 'paid', 'paid']);
});

test('SCRUM-2190l · si una factura no se puede atar a su trabajo, las demás siguen', async () => {
  const { escrito, errores } = await escribe(lote([1, 3]), { roto: { quote: 300 } });
  assert.deepEqual(escrito, [[11, 50]]);
  assert.equal(deRecalculo(errores).length, 1);
});
