// SCRUM-1986k · la página del cliente, con opciones a elegir, dice el porcentaje de cada tramo tal
// como se escribió: 33,33 se lee «33,33%», no «33%». Los enteros se siguen leyendo como siempre.
// Se mira el HTML que sale, no el código.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderQuoteDetail } from '../dist/modules/system/app/routes/quoteDecisionLanding.routes.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve el redondeo al entero.
    fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts',
    de: '`${rotuloDeTipo(tipoEnPorcentaje(tramo.percent))}%`',
    a: '`${Math.round(tramo.percent * 100)}%`',
    cae: 'SCRUM-1986k · con opciones, cada tramo dice su porcentaje con sus decimales',
  },
  {
    // Siempre dos decimales: «50%» pasaría a «50,00%».
    fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts',
    de: '`${rotuloDeTipo(tipoEnPorcentaje(tramo.percent))}%`',
    a: "`${(tramo.percent * 100).toFixed(2).replace('.', ',')}%`",
    cae: 'SCRUM-1986k · con opciones, un porcentaje entero se lee como siempre',
  },
];

const pildora = (tramos, opciones) => {
  const html = renderQuoteDetail({
    id: 1, status: 'sent', currency: 'EUR', total: '1210.00', paymentTerms: null, discountGlobalAmount: null,
    customBillingPlan: tramos.map((p, i) => ({ label: `T${i + 1}`, percentage: p / 100 })),
    lines: [{ concept: 'Reforma', qty: 1, price: 1000, tax: 0.21 }],
    customer: { name: 'Cliente' }, merchant: { name: 'Negocio', country: 'ES' },
  }, 'tok', opciones);
  const m = html.match(/<span class="terms-badge"[^>]*>([\s\S]*?)<\/span>/);
  assert.ok(m, 'SUELO: la página no pinta las condiciones de pago');
  return m[1].replace(/\s+/g, ' ').trim();
};

test('SCRUM-1986k · con opciones, cada tramo dice su porcentaje con sus decimales', () => {
  assert.equal(pildora([33.33, 33.33, 33.34], { min: 1210 }), 'T1: 33,33% · T2: 33,33% · T3: 33,34%');
  assert.equal(pildora([12.5, 87.5], { min: 1210 }), 'T1: 12,5% · T2: 87,5%');
});

test('SCRUM-1986k · con opciones, un porcentaje entero se lee como siempre', () => {
  assert.equal(pildora([50, 50], { min: 1210 }), 'T1: 50% · T2: 50%');
  assert.equal(pildora([7, 28, 65], { min: 1210 }), 'T1: 7% · T2: 28% · T3: 65%');
  assert.equal(pildora([100], { min: 1210 }), 'T1: 100%');
});

test('SCRUM-1986k · sin opciones se sigue enseñando el importe, no el porcentaje', () => {
  const dice = pildora([33.33, 33.33, 33.34], null);
  assert.match(dice, /€/);
  assert.doesNotMatch(dice, /%/);
});
