// SCRUM-2190i · UNA RECTIFICADA POR EL IMPORTE ENTERO NO SE MARCA COMO COBRADA, igual que una anulada. Las dos
// puertas: de una en una (409) y por lote (se queda fuera). Con una rectificación PARCIAL todo sigue igual.
// Banco: `_banco-rectificada.mjs`. Medido además en Postgres: `docs/master/evidencias/SCRUM-2190/`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conFacturas, original, r1, pedir, MODULOS } from './_banco-rectificada.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts', de: "if (status === 'paid' && (await rectificadasSinCobrar([req.merchantId!], id)).length) {", a: 'if (false) {', cae: 'SCRUM-2190i · de una en una: 409 con R1 entera' },
  { fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts', de: 'NOT: { id: { in: [...sinMetodo, ...rectificadas] } },', a: 'NOT: { id: { in: sinMetodo } },', cae: 'SCRUM-2190i · por lote: la de R1 entera se queda fuera' },
  { fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts', de: 'NOT: { id: { in: rectificadas } }, merchantId', a: 'merchantId', cae: 'SCRUM-2190i · por lote: a la rectificada no se le pide el medio de cobro' },
];

const alguna = (facturas) => conFacturas(facturas, { ademas: {
  'invoice.update': ({ where, data }) => Object.assign(facturas.find((f) => f.id === where.id), data),
} });
const marcar = async (facturas, status = 'paid') => {
  alguna(facturas);
  return pedir(MODULOS.facturas, 'put', '/:id/status', { params: { id: '1' }, body: { status } });
};
const lote = async (facturas, ids) => {
  alguna(facturas);
  return pedir(MODULOS.facturas, 'post', '/bulk-paid', { body: { ids } });
};

test('SCRUM-2190i · de una en una: 409 con R1 entera', async () => {
  const filas = [original(), r1()];
  assert.deepEqual(await marcar(filas), {
    estado: 409,
    cuerpo: { error: 'invoice_rectified', message: 'Esta factura está rectificada por el importe entero: ya no hay nada que cobrar.' },
  });
  assert.equal(filas[0].status, 'pending');
});

test('SCRUM-2190i · de una en una: sin R1, o con una parcial, se cobra como siempre', async () => {
  for (const filas of [[original()], [original(), r1({ total: '-40.00' })]]) {
    assert.equal((await marcar(filas)).estado, 200);
    assert.equal(filas[0].status, 'paid');
  }
});

test('SCRUM-2190i · control: la anulada ya se rechazaba, y sigue con su propio error', async () => {
  const x = await marcar([original({ status: 'annulled' })]);
  assert.equal(x.estado, 409);
  assert.equal(x.cuerpo.error, 'unpay_not_allowed');
});

test('SCRUM-2190i · por lote: la de R1 entera se queda fuera y la otra se marca', async () => {
  const filas = [original(), r1(), original({ id: 3, number: 'F260003' })];
  const x = await lote(filas, [1, 3]);
  assert.equal(x.cuerpo.updated, 1);
  assert.equal(filas[0].status, 'pending');
  assert.equal(filas[2].status, 'paid', '🔴 CIEGO: el lote no ha marcado ni la que sí se debe');
});

test('SCRUM-2190i · por lote: a la rectificada no se le pide el medio de cobro', async () => {
  const lineas = [{ concept: 'x', qty: 1, price: 110, tax: 0.1 }];
  assert.deepEqual((await lote([original({ lines: lineas })], [1])).cuerpo.sinMetodo, [1], '🔴 CIEGO: una línea al 10 % tiene que pedirlo');
  const x = await lote([original({ lines: lineas }), r1()], [1]);
  assert.deepEqual(x.cuerpo, { ok: true, updated: 0 });
});
