// SCRUM-2190d · UNA ORIGINAL RECTIFICADA POR EL IMPORTE ENTERO NO SE COBRA: ni se reenvía pidiendo el pago
// ni su página deja pagar, igual que una anulada. Las seis puertas de pago, por HTTP, las mide
// `scrum2191-anulada-no-se-paga.test.mjs`; aquí, la pregunta que comparten y el reenvío.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conFacturas, moduloDeDist, original, r1, pedir, MERCHANT, MODULOS } from './_banco-rectificada.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/billing/domain/cobroDeFacturaAnulada.ts', de: 'const noViven = parejas.flatMap((p) => [p.originalId, p.r1Id]);', a: 'const noViven = parejas.map((p) => p.originalId);', cae: 'SCRUM-2190d · la R1 que copia el presupuesto no mantiene vivo el cobro' },
  { fichero: 'src/modules/billing/domain/cobroDeFacturaAnulada.ts', de: 'const rectificadas = parejas.map((p) => p.originalId);', a: 'const rectificadas = parejas.flatMap((p) => [p.originalId, p.r1Id]);', cae: 'SCRUM-2190d · la R1 de otro cobro del presupuesto no cierra éste' },
  { fichero: 'src/modules/billing/domain/invoiceWhatsApp.service.ts', de: "if ((await rectificadasSinCobrar([invoice.merchantId], invoice.id)).length) return { ok: false, reason: 'invoice_rectified' };", a: '', cae: 'SCRUM-2190d · reenviar por WhatsApp: 409 con R1 entera' },
  { fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts', de: "if (r.reason === 'invoice_annulled' || r.reason === 'invoice_rectified') {", a: "if (r.reason === 'invoice_annulled') {", cae: 'SCRUM-2190d · reenviar por WhatsApp: 409 con R1 entera' },
];

const COBRO = 7;
const PRESUPUESTO = 5;
/** ¿Está cerrado el pago del cobro 7, que es el del presupuesto 5? */
function cerrado(facturas) {
  const casa = ({ where }) => (where.chargeId === COBRO && where.merchantId === MERCHANT ? { id: PRESUPUESTO } : null);
  conFacturas(facturas, { ademas: { 'quote.findFirst': casa } });
  return moduloDeDist(MODULOS.cobroMuerto).cobroDeFacturaAnulada({ id: COBRO, merchantId: MERCHANT });
}
const enlazada = (o = {}) => original({ chargeId: COBRO, quoteId: PRESUPUESTO, ...o });
const suelta = (o = {}) => original({ quoteId: PRESUPUESTO, ...o });
const suR1 = (o = {}) => r1({ quoteId: PRESUPUESTO, ...o });

test('SCRUM-2190d · con su R1 entera, el cobro enlazado no se paga', async () => {
  assert.equal(await cerrado([enlazada()]), false, '🔴 CIEGO: sin R1 se paga');
  assert.equal(await cerrado([enlazada(), suR1()]), true);
});

test('SCRUM-2190d · la R1 que copia el presupuesto no mantiene vivo el cobro', async () => {
  assert.equal(await cerrado([suelta()]), false, '🔴 CIEGO: sin R1 se paga');
  assert.equal(await cerrado([suelta(), suR1()]), true);
});

test('SCRUM-2190d · la R1 de otro cobro del presupuesto no cierra éste', async () => {
  // La rectificada se cobraba por el 8; el 7, del mismo presupuesto, todavía no tiene factura.
  assert.equal(await cerrado([enlazada({ chargeId: 8 }), suR1()]), false);
});

test('SCRUM-2190d · parcial, sin pagar, de otro negocio o con otra factura viva: se paga como siempre', async () => {
  assert.equal(await cerrado([enlazada(), suR1({ total: '-40.00' })]), false);
  assert.equal(await cerrado([enlazada(), suR1({ status: 'pending' })]), false);
  assert.equal(await cerrado([enlazada(), suR1({ merchantId: 999 })]), false);
  assert.equal(await cerrado([enlazada(), suR1(), enlazada({ id: 3 })]), false);
});

const reenviar = async (facturas) => {
  conFacturas(facturas);
  return pedir(MODULOS.facturas, 'post', '/:id/resend-whatsapp', { params: { id: '1' } });
};

test('SCRUM-2190d · reenviar por WhatsApp: 409 con R1 entera; parcial o ya cobrada, como siempre', async () => {
  assert.deepEqual(await reenviar([original(), r1()]), {
    estado: 409,
    cuerpo: { ok: false, error: 'invoice_rectified', message: 'Esta factura está rectificada por el importe entero: ya no hay nada que cobrar.' },
  });
  // El cliente del banco no tiene teléfono: ese 400 dice que ha pasado la puerta. Nada sale.
  for (const facturas of [[original()], [original(), r1({ total: '-40.00' })], [original({ status: 'paid' }), r1()]]) {
    const x = await reenviar(facturas);
    assert.deepEqual([x.estado, x.cuerpo.error], [400, 'customer_missing_phone']);
  }
});
