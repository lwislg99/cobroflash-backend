// SCRUM-2190c · UNA ORIGINAL RECTIFICADA POR EL IMPORTE ENTERO YA NO SE DEBE: ni cuenta como pendiente ni
// se recuerda. Con una rectificación PARCIAL todo sigue igual. Banco: `_banco-rectificada.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conFacturas, moduloDeDist, original, r1, pedir, pantallas, pendienteDe, MODULOS } from './_banco-rectificada.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/billing/domain/rectificadaEntera.ts', de: 'if (deLaR1 === -total) return true;', a: 'return true;', cae: 'SCRUM-2190c · una R1 parcial no cambia nada' },
  { fichero: 'src/modules/billing/domain/rectificadaEntera.ts', de: 'return deLaR1 === centimos(d.base + d.cuota);', a: 'return false;', cae: 'SCRUM-2190c · el céntimo de la R1' },
  { fichero: 'src/modules/billing/domain/rectificadaEntera.ts', de: 'r.rectifies.merchantId === r.merchantId', a: 'true', cae: 'SCRUM-2190c · la R1 de otro negocio no cruza' },
  { fichero: 'src/modules/system/domain/saldoPendiente.ts', de: 'id: { notIn: rectificadas },', a: '', cae: 'SCRUM-2190c · con su R1 entera no es pendiente en ninguna pantalla' },
  { fichero: 'src/modules/system/invoiceAdmin.ts', de: "if (status === 'pending') where.id = { notIn: await originalesRectificadas([merchantId]) };", a: '', cae: 'SCRUM-2190c · con su R1 entera no es pendiente en ninguna pantalla' },
  { fichero: 'src/modules/billing/domain/invoiceReminder.service.ts', de: 'if (await seHaRectificado(inv)) continue;', a: '', cae: 'SCRUM-2190c · automático: rectificada a mitad de pasada' },
];

const NADA = { inicio: 0, operario: 0, semana: 0, informe: 0, ficha: 0, lista: 0 };
const ENTERA = { inicio: 121, operario: 1, semana: 121, informe: 121, ficha: 121, lista: 1 };

test('SCRUM-2190c · con su R1 entera no es pendiente en ninguna pantalla', async () => {
  assert.deepEqual(pendienteDe(await pantallas([original()])), ENTERA, '🔴 CIEGO: sin R1 las seis tienen que contarla');
  const p = await pantallas([original(), r1()]);
  assert.deepEqual(pendienteDe(p), NADA);
  assert.deepEqual(p.todas.map((f) => f.id).sort(), [1, 2], 'en «todas» siguen saliendo las dos');
});

test('SCRUM-2190c · una R1 parcial no cambia nada', async () => {
  assert.deepEqual(pendienteDe(await pantallas([original(), r1({ total: '-40.00' })])), ENTERA);
});

test('SCRUM-2190c · el céntimo de la R1: 15,13 rectificada con -15,12 es entera', async () => {
  const o = original({ total: '15.13', lines: [{ concept: 'x', qty: 1, price: 12.5, tax: 0.21 }] });
  assert.deepEqual(pendienteDe(await pantallas([o, r1({ total: '-15.12' })])), NADA);
  assert.equal(pendienteDe(await pantallas([o, r1({ total: '-15.11' })])).inicio, 15.13, 'dos céntimos no es el baile del desglose');
});

test('SCRUM-2190c · solo una R1 de verdad: ni otro tipo ni una que no esté pagada', async () => {
  assert.deepEqual(pendienteDe(await pantallas([original(), r1({ type: 'F1' })])), ENTERA);
  assert.equal((await pantallas([original(), r1({ status: 'annulled' })])).inicio.pendingAmount, 121);
});

test('SCRUM-2190c · la R1 de otro negocio no cruza', async () => {
  assert.deepEqual(pendienteDe(await pantallas([original(), r1({ merchantId: 999 })])), ENTERA);
  // Preguntando por los dos negocios a la vez, que es lo que hace el recordatorio automático.
  conFacturas([original(), r1({ merchantId: 999 })]);
  assert.deepEqual(await moduloDeDist(MODULOS.rectificada).rectificadasSinCobrar([4242, 999]), []);
});

const pasada = () => moduloDeDist(MODULOS.avisos).sendInvoicePaymentReminders(new Date(new Date().setUTCHours(10, 0, 0, 0)));

test('SCRUM-2190c · automático: con su R1 entera ni se reserva', async () => {
  const sana = conFacturas([original(), r1({ total: '-40.00' })]);
  await pasada();
  assert.equal(sana.reservas.length, 2, '🔴 CIEGO: con una parcial se reservan el de 7 y el de 14 días');
  const x = conFacturas([original(), r1()]);
  await pasada();
  assert.deepEqual(x.reservas, []);
});

test('SCRUM-2190c · automático: rectificada a mitad de pasada, no se reserva', async () => {
  const filas = [original()];
  const x = conFacturas(filas, { alLeerElLote: () => { if (filas.length === 1) filas.push(r1()); } });
  await pasada();
  assert.equal(filas.length, 2, '🔴 CIEGO: la R1 no ha entrado a mitad de pasada');
  assert.deepEqual(x.reservas, []);
});

test('SCRUM-2190c · recordar a mano: 409 con R1 entera; con una parcial, como siempre', async () => {
  conFacturas([original(), r1()]);
  const x = await pedir(MODULOS.facturas, 'post', '/:id/send-reminder', { params: { id: '1' } });
  assert.deepEqual(x, { estado: 409, cuerpo: { ok: false, error: 'invoice_rectified' } });
  conFacturas([original(), r1({ total: '-40.00' })]);
  const p = await pedir(MODULOS.facturas, 'post', '/:id/send-reminder', { params: { id: '1' } });
  assert.equal(p.cuerpo.error, 'customer_missing_phone', 'pasa la puerta y sigue su camino');
});
