// SCRUM-1762q · dos filtros seguidos: la lista enseña lo del último, llegue cuando llegue lo del primero.
//
// Se monta la pantalla de verdad y el servidor contesta cuando y como dice la prueba. Presupuestos y Gastos.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesListView.js', de: '      if (caducada()) return;\n      // El selector', a: '      // El selector', cae: 'SCRUM-1762q ①' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: '      if (caducada()) return;\n      console.error(err);', a: '      console.error(err);', cae: 'SCRUM-1762q ②' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: '    const turno = ++turnoDeCarga;\n    const caducada', a: '    const turno = turnoDeCarga;\n    const caducada', cae: 'SCRUM-1762q ①' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: ' || card.isConnected === false;', a: ';', cae: 'SCRUM-1762q ③' },
  { fichero: 'public/dashboard/js/expensesView.js', de: '    if (turno !== turnoDeGastos) return;\n    gastosVista.items', a: '    gastosVista.items', cae: 'SCRUM-1762q ④' },
  { fichero: 'public/dashboard/js/expensesView.js', de: '    if (turno !== turnoDeGastos) return;\n    // SCRUM-1233', a: '    // SCRUM-1233', cae: 'SCRUM-1762q ⑤' },
  { fichero: 'public/dashboard/js/expensesView.js', de: '    if (turno !== turnoDelResumen) return;\n', a: '', cae: 'SCRUM-1762q ⑥' },
];

const espera = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const texto = (n) => todos(n).map((x) => `${x._html || ''} ${x.textContent || ''}`).join(' ');

/** El servidor guarda cada petición de `ruta` y contesta solo cuando la prueba lo dice. */
function servidor(b, ruta) {
  const pendientes = [];
  b.ctx.apiRequest = (r) => {
    const u = new URL(r, 'http://x');
    if (u.pathname !== ruta) return Promise.resolve({ items: [], byCategory: [] });
    return new Promise((bien, mal) => { pendientes.push({ p: u.searchParams, bien, mal }); });
  };
  return pendientes;
}

// ── Presupuestos ──────────────────────────────────────────────────────────────────────────────────
const presupuesto = (id, status) => ({ id, number: id, customerName: `Cliente ${status}`, createdAt: '2026-12-01T10:00:00Z', currency: 'EUR', totalAmount: 100, status, tags: [] });

async function dosFiltros() {
  const b = cargarDashboard(RAIZ);
  const pet = servidor(b, '/admin/quotes');
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderQuotesListView(c);
  const estado = todos(c).find((n) => n.tagName === 'SELECT');
  for (const v of ['accepted', 'sent']) { estado.value = v; estado.disparar('change'); }
  await espera();
  assert.deepEqual(pet.map((x) => x.p.get('status')), [null, 'accepted', 'sent'], 'SUELO: se esperaban la carga y los dos filtros');
  const uno = (f) => todos(c).find(f);
  return {
    pet,
    cuenta: () => uno((n) => n.id === 'quotes-count').textContent,
    aviso: () => uno((n) => /\balert\b/.test(String(n.className || ''))),
    tarjeta: uno((n) => n.getAttribute && n.getAttribute('data-lista') === 'presupuestos'),
    filas: () => texto(uno((n) => n.tagName === 'TBODY')),
  };
}

test('SCRUM-1762q ① · «Aceptado» y enseguida «Enviado»: aunque lo aceptado llegue tarde, se ve lo enviado', async () => {
  const p = await dosFiltros();
  p.pet[0].bien([presupuesto(1, 'draft')]);
  await espera();
  assert.doesNotMatch(p.filas(), /Cliente draft/, '🔴 pinta la carga de antes de filtrar mientras espera lo enviado');
  assert.equal(p.cuenta(), 'Cargando…', '🔴 una respuesta vieja quita el «Cargando…» de la nueva');
  p.pet[2].bien([presupuesto(3, 'sent')]);
  await espera();
  assert.match(p.filas(), /Cliente sent/, 'SUELO: la última respuesta sí se pinta');
  p.pet[1].bien([presupuesto(2, 'accepted'), presupuesto(4, 'accepted')]);
  await espera();
  assert.match(p.filas(), /Cliente sent/);
  assert.doesNotMatch(p.filas(), /Cliente accepted/, '🔴 el selector dice «Enviado» y la lista enseña los aceptados');
  assert.match(p.cuenta(), /^1 /, '🔴 el contador es el de la petición vieja');
});

test('SCRUM-1762q ② · un error viejo no borra la lista nueva; el de la última sí se dice', async () => {
  const p = await dosFiltros();
  p.pet[2].bien([presupuesto(3, 'sent')]);
  await espera();
  p.pet[1].mal(new Error('sin red'));
  await espera();
  assert.match(p.filas(), /Cliente sent/, '🔴 el fallo de la petición vieja ha vaciado la lista');
  assert.equal(p.aviso().hidden, true, '🔴 enseña un error que no es de lo que se está viendo');

  const q = await dosFiltros();
  q.pet[2].mal(new Error('sin red'));
  await espera();
  assert.equal(q.aviso().hidden, false, '🔴 CONTROL: el error de la última petición tiene que verse');
});

test('SCRUM-1762q ③ · si ya se ha salido de la pantalla, no pinta', async () => {
  const p = await dosFiltros();
  Object.defineProperty(p.tarjeta, 'isConnected', { value: false, configurable: true });
  p.pet[2].bien([presupuesto(3, 'sent')]);
  await espera();
  assert.doesNotMatch(p.filas(), /Cliente sent/, '🔴 sigue pintando una lista que ya no está');
});

// ── Gastos ────────────────────────────────────────────────────────────────────────────────────────
const gasto = (id, concept, category) => ({ id, concept, category, amount: 10, date: '2026-12-01T10:00:00Z', tieneFoto: true, job: null });

async function gastos(ruta) {
  const b = cargarDashboard(RAIZ);
  const pet = servidor(b, ruta);
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderExpensesView(c);
  await espera();
  return { b, pet, id: (x) => b.ctx.document.getElementById(x) };
}

async function gastosConMateriales() {
  const p = await gastos('/admin/expenses');
  p.id('exp-filter-cat').value = 'materials';
  p.id('exp-filter-cat').disparar('change');
  await espera();
  assert.deepEqual(p.pet.map((x) => x.p.get('category')), [null, 'materials'], 'SUELO: la carga y el filtro');
  p.pet[1].bien({ items: [gasto(2, 'Tubo de cobre', 'materials')] });
  await espera();
  assert.match(texto(p.id('exp-list')), /Tubo de cobre/, 'SUELO: la última respuesta sí se pinta');
  return p;
}

test('SCRUM-1762q ④ · Gastos: la categoría de antes no pinta bajo la de ahora', async () => {
  const p = await gastosConMateriales();
  p.pet[0].bien({ items: [gasto(1, 'Gasoil', 'fuel')] });
  await espera();
  assert.doesNotMatch(texto(p.id('exp-list')), /Gasoil/, '🔴 con «Materiales» puesto enseña el gasoil');
  assert.match(texto(p.id('exp-list')), /Tubo de cobre/);
});

test('SCRUM-1762q ⑤ · Gastos: un error viejo no borra la lista nueva', async () => {
  const p = await gastosConMateriales();
  p.pet[0].mal(new Error('sin red'));
  await espera();
  assert.match(texto(p.id('exp-list')), /Tubo de cobre/, '🔴 el fallo de la petición vieja ha borrado los gastos');
});

test('SCRUM-1762q ⑥ · Gastos: el total del mes es el de la última petición', async () => {
  const p = await gastos('/admin/expenses/summary');
  p.b.ctx.loadSummary();
  await espera();
  assert.equal(p.pet.length, 2, 'SUELO: dos resúmenes pedidos');
  p.pet[1].bien({ totalAmount: 222, unassignedAmount: 0, byCategory: [] });
  await espera();
  p.pet[0].bien({ totalAmount: 111, unassignedAmount: 0, byCategory: [] });
  await espera();
  assert.match(texto(p.id('exp-summary')), /222/);
  assert.doesNotMatch(texto(p.id('exp-summary')), /111/, '🔴 el total del mes es el de una petición vieja');
});
