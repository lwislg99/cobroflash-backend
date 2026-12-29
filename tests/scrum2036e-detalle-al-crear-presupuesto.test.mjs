// tests/scrum2036e-detalle-al-crear-presupuesto.test.mjs — SCRUM-2036e, el hermano de SCRUM-1199
//
// Un presupuesto que no valida contesta 400 diciendo QUÉ campo. Salía sin `details`: leía `err.errors`, que en Zod 4 no existe.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/quotes/app/routes/quotes.routes.ts', de: 'details: err.issues.slice(0, 50),', a: 'details: err.errors,', cae: 'SCRUM-2036e D1' },
  { fichero: 'src/modules/quotes/app/routes/quotes.routes.ts', de: 'details: err.issues.slice(0, 50),', a: 'details: err.issues,', cae: 'SCRUM-2036e D2' },
];

const app = await montarAppReal();
after(() => app.cerrar());
const ses = sesionesDe(7, { id: 5, merchantId: 7, role: 'tecnico', status: 'active' });
bancoDePrisma().programar({ authSession: ses.tabla, merchant: { findUnique: async () => ses.merchant } });
const crear = (lines) => app.pedir('/quote/create', { token: ses.PROPIETARIO, metodo: 'POST', cuerpo: { merchant_id: 7, customer_id: 1, currency: 'EUR', lines } });

test('SCRUM-2036e D1 · 🔴 el 400 trae el campo y el código', async () => {
  const r = await crear([{ concept: 'Punto de luz', qty: 1, price: 10 }, { concept: '', qty: 1, price: 10 }]);
  assert.deepEqual([r.status, r.json.error], [400, 'validation_error']);
  assert.ok(Array.isArray(r.json.details), `🔴 el 400 no trae \`details\`: ${r.texto}`);
  assert.deepEqual(r.json.details.map((d) => [d.path, d.code]), [[['lines', 1, 'concept'], 'too_small']]);
});

test('SCRUM-2036e D2 · con cientos de líneas malas, los primeros 50: la respuesta no crece con el error', async () => {
  const r = await crear(Array(300).fill(0));
  assert.equal(r.status, 400);
  assert.equal(r.json.details.length, 50);
  assert.deepEqual(r.json.details[0].path, ['lines', 0]);
});
