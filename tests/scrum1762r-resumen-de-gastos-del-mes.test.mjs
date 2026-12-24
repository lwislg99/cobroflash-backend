// SCRUM-1762r · Gastos: las cifras de arriba son las del mes elegido.
//
// LA VÍCTIMA: quien elige noviembre, lee «Sin gastos este mes» y encima ve el total de diciembre.
// Se monta la pantalla de verdad y el servidor contesta lo que dice la prueba.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/expensesView.js', de: 'updateExportLink(); loadSummary(); loadExpenses(); });', a: 'updateExportLink(); loadExpenses(); });', cae: 'SCRUM-1762r ①' },
  { fichero: 'public/dashboard/js/expensesView.js', de: "if (el && turno === turnoDelResumen) el.innerHTML = '';", a: '', cae: 'SCRUM-1762r ②' },
  { fichero: 'public/dashboard/js/expensesView.js', de: 'if (el && turno === turnoDelResumen)', a: 'if (el)', cae: 'SCRUM-1762r ③' },
];

const espera = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const resumen = (totalAmount) => ({ totalAmount, unassignedAmount: 0, byCategory: [] });

/** Gastos con el resumen de la carga ya pintado (111) y el mes cambiado a noviembre. */
async function cambiarDeMes() {
  const b = cargarDashboard(RAIZ);
  const pet = [];
  b.ctx.apiRequest = (r) => {
    const u = new URL(r, 'http://x');
    if (u.pathname !== '/admin/expenses/summary') return Promise.resolve({ items: [] });
    return new Promise((bien, mal) => { pet.push({ mes: u.searchParams.get('month'), bien, mal }); });
  };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderExpensesView(c);
  await espera();
  const id = (x) => b.ctx.document.getElementById(x);
  const cifras = () => todos(id('exp-summary')).map((x) => `${x._html || ''} ${x.textContent || ''}`).join(' ');
  pet[0].bien(resumen(111));
  await espera();
  assert.match(cifras(), /111/, 'SUELO: el resumen de la carga se pinta');
  id('exp-filter-month').value = '2026-11';
  id('exp-filter-month').disparar('change');
  await espera();
  return { b, pet, cifras };
}

test('SCRUM-1762r ① · al cambiar de mes se piden y se pintan las cifras de ese mes', async () => {
  const p = await cambiarDeMes();
  assert.deepEqual(p.pet.slice(1).map((x) => x.mes), ['2026-11'], '🔴 arriba sigue el total del mes anterior');
  p.pet[1].bien(resumen(222));
  await espera();
  assert.match(p.cifras(), /222/);
  assert.doesNotMatch(p.cifras(), /111/);
});

test('SCRUM-1762r ② · si las del mes elegido no llegan, no se quedan las del otro', async () => {
  const p = await cambiarDeMes();
  p.pet[1].mal(new Error('sin red'));
  await espera();
  assert.doesNotMatch(p.cifras(), /111/, '🔴 enseña el total de otro mes como si fuera el de este');
});

test('SCRUM-1762r ③ · el fallo de una petición vieja no borra las cifras de ahora', async () => {
  const p = await cambiarDeMes();
  p.b.ctx.loadSummary();
  await espera();
  p.pet[2].bien(resumen(333));
  await espera();
  p.pet[1].mal(new Error('sin red'));
  await espera();
  assert.match(p.cifras(), /333/, '🔴 un fallo viejo ha vaciado el resumen');
});
