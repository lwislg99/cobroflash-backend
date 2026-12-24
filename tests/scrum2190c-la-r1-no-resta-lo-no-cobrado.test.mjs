// SCRUM-2190c · LA R1 NO RESTA DE LO COBRADO UN DINERO QUE NUNCA ENTRÓ. Nace `paid` y en negativo: si su
// original sigue sin cobrar, lo cobrado se iba a −121. Banco: `_banco-rectificada.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { original, r1, pantallas } from './_banco-rectificada.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/metrics/domain/metrics.service.ts', de: "id: { notIn: r1SinCobro }, status: 'paid', paidAt: { gte: startOfMonth }", a: "status: 'paid', paidAt: { gte: startOfMonth }", cae: 'SCRUM-2190c · original sin cobrar + su R1: lo cobrado no baja' },
  { fichero: 'src/modules/system/app/routes/customersAdmin.routes.ts', de: 'id: { notIn: await r1DeLoNoCobrado(req.merchantId) }, ', a: '', cae: 'SCRUM-2190c · original sin cobrar + su R1: lo cobrado no baja' },
  { fichero: 'src/modules/reports/app/routes/reports.routes.ts', de: 'id: { notIn: await r1DeLoNoCobrado(merchantId) }, ', a: '', cae: 'SCRUM-2190c · original sin cobrar + su R1: lo cobrado no baja' },
  { fichero: 'src/modules/billing/domain/rectificadaEntera.ts', de: "rectifies: { is: { status: { not: 'paid' } } },", a: '', cae: 'SCRUM-2190c · original cobrada + su R1' },
];

const HOY = new Date();
const cobradoDe = (p) => ({
  inicio: p.inicio.collectedThisMonth, semana: p.semana.cobrado.amount, ficha: p.ficha.totalPaid,
  metodos: p.x2.byMethod.reduce((s, m) => s + m.eur, 0), anio: p.pl.totals.revenue,
});
const todo = (n) => ({ inicio: n, semana: n, ficha: n, metodos: n, anio: n });

test('SCRUM-2190c · original sin cobrar + su R1: lo cobrado no baja', async () => {
  assert.deepEqual(cobradoDe(await pantallas([original(), r1()])), todo(0));
});

test('SCRUM-2190c · original cobrada + su R1: resta como siempre, 121 - 121 = 0', async () => {
  const cobrada = original({ status: 'paid', paidAt: HOY });
  assert.deepEqual(cobradoDe(await pantallas([cobrada])), todo(121), '🔴 CIEGO: sin R1 las cinco tienen que contarla');
  assert.deepEqual(cobradoDe(await pantallas([cobrada, r1()])), todo(0));
});

test('SCRUM-2190c · original cobrada DESPUÉS de la R1: la R1 vuelve a restar', async () => {
  const o = original();
  const r = r1({ createdAt: new Date(HOY - 2000), paidAt: new Date(HOY - 2000) });
  assert.deepEqual(cobradoDe(await pantallas([o, r])), todo(0));
  Object.assign(o, { status: 'paid', paidAt: HOY });
  assert.deepEqual(cobradoDe(await pantallas([o, r])), todo(0), '121 que entran menos los 121 de la R1');
});

test('SCRUM-2190c · el céntimo de la R1 no resta: 15,13 sin cobrar con -15,12', async () => {
  const o = original({ total: '15.13', lines: [{ concept: 'x', qty: 1, price: 12.5, tax: 0.21 }] });
  assert.deepEqual(cobradoDe(await pantallas([o, r1({ total: '-15.12' })])), todo(0));
});

test('SCRUM-2190c · parcial, y R1 colgada de la original de otro negocio: restan como hoy', async () => {
  assert.deepEqual(cobradoDe(await pantallas([original(), r1({ total: '-40.00' })])), todo(-40));
  assert.deepEqual(cobradoDe(await pantallas([original({ merchantId: 999 }), r1()])), todo(-121));
});
