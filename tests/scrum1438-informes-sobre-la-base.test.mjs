// SCRUM-1438 (caras 2 y 4) · «SOBRE LA BASE» MANDA EN TODO EL INFORME DEL AÑO, Y EL BENEFICIO CON IVA LO DICE.
//
// El selector cambiaba las tres tarjetas y dejaba el gráfico, la tabla mensual y «TOTAL año» con IVA y bajo
// cabeceras sin apellido: dos beneficios distintos en la misma pantalla. Se mide por efecto: la ruta de `dist/`
// con facturas y gastos en memoria, y SU respuesta, tal cual, en la pantalla de verdad.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { conFacturas, moduloDeDist, original, MERCHANT, MODULOS } from './_banco-rectificada.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

/** Las mutaciones que tumban este test (contrato de `scripts/meta-guard-mutaciones.mjs`). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/reportsView.js', de: '          renderKpis();\n          pintarMensual();\n', a: '          renderKpis();\n', cae: 'SCRUM-1438 ③' },
  { fichero: 'public/dashboard/js/reportsView.js', de: 'totals: cifras(totals), rotulos', a: 'totals, rotulos', cae: 'SCRUM-1438 ③' },
  { fichero: 'public/dashboard/js/reportsView.js', de: 'const rotulos = enBase ? ROTULOS_BASE : {', a: 'const rotulos = {', cae: 'SCRUM-1438 ③' },
  { fichero: 'public/dashboard/js/reportsView.js', de: 'buildBarChart(meses, currency)', a: 'buildBarChart(months, currency)', cae: 'SCRUM-1438 ④' },
  { fichero: 'public/dashboard/js/reportsView.js', de: "      grafico.innerHTML = '';\n", a: '', cae: 'SCRUM-1438 ⑤' },
  { fichero: 'public/dashboard/js/reportsView.js', de: "const filasConBase = tieneBase && [...months, ...(data.byEmployee || [])].every((x) => x.profitBase !== undefined);", a: 'const filasConBase = tieneBase;', cae: 'SCRUM-1438 ⑥' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '      if (empleados) empleados.pintarCon(cifras, rotulos);\n', a: '      if (empleados) empleados.pintarCon((x) => x, rotulos);\n', cae: 'SCRUM-1438 ⑦' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '      cifras = nuevas;\n', a: '      cifras = nuevas; filas.forEach((f) => sel.add(f.key));\n', cae: 'SCRUM-1438 ⑦' },
  { fichero: 'dist/modules/reports/app/routes/reports.routes.js', de: '(inv) => new Date(inv.paidAt).getMonth() === i', a: '() => true', cae: 'SCRUM-1438 ①' },
  { fichero: 'dist/modules/reports/app/routes/reports.routes.js', de: '(exp) => new Date(exp.date).getMonth() === i', a: '() => true', cae: 'SCRUM-1438 ①' },
  { fichero: 'dist/modules/reports/app/routes/reports.routes.js', de: '(inv) => (0, desgloseEmpleado_1.cuboDeFactura)(inv) === f.key', a: '() => true', cae: 'SCRUM-1438 ②' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'ingresos − gastos, con IVA</div>', a: 'ingresos − gastos</div>', cae: 'SCRUM-1438 ⑧' },
  { fichero: 'public/dashboard/js/customerDetailView.js', de: "value: fmt(stats.profit), sub: 'con IVA'", a: "value: fmt(stats.profit), sub: ''", cae: 'SCRUM-1438 ⑨' },
];

const ANIO = new Date().getFullYear();
const dia = (mes) => new Date(ANIO, mes - 1, 15, 12);
const factura = (id, mes, base, o = {}) => original({
  id, number: `F${id}`, status: 'paid', paidAt: dia(mes), total: (base * 1.21).toFixed(2),
  lines: [{ concept: 'Obra', qty: 1, price: base, tax: 0.21 }], ...o,
});
// Enero: 1.000 + 210 contra 400 + 84. Marzo: 100,10 + 21,02, una factura sin líneas y un gasto sin clasificar.
const FACTURAS = [factura(1, 1, 1000), factura(2, 3, 100.1), factura(3, 3, 50, { lines: [], total: '60.50' })];
const GASTOS = [
  { date: dia(1), amount: '484.00', baseAmount: '400.00', teamMemberId: null },
  { date: dia(3), amount: '30.00', baseAmount: null, teamMemberId: null },
];

async function pl(ademas = {}) {
  conFacturas(FACTURAS, { ademas: { 'expense.findMany': () => GASTOS, ...ademas } });
  const capa = moduloDeDist(MODULOS.informes).default.stack.find((l) => l.route?.path === '/pl' && l.route.methods.get);
  assert.ok(capa, 'CIEGO: no existe GET /pl');
  let estado = 200; let cuerpo;
  const res = { status(n) { estado = n; return res; }, json(j) { cuerpo = j; return res; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, query: { year: String(ANIO) } }), res);
  assert.equal(estado, 200, 'SUELO: la ruta no contesta');
  return JSON.parse(JSON.stringify(cuerpo));
}

const espera = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const html = (n) => todos(n).map((x) => `${x._html || ''} ${x.textContent || ''}`).join(' ');

/** La pantalla montada con esa respuesta. `tabla()` y `leyenda()` leen lo que se ve AHORA. */
async function informes(respuesta) {
  const b = cargarDashboard(RAIZ);
  b.ctx.apiRequest = (r) => (String(r).includes('/reports/pl') ? Promise.resolve(respuesta) : Promise.reject(new Error('sin red')));
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  await b.ctx.renderReportsView(c);
  await espera();
  const boton = (rotulo) => todos(c).find((n) => n.tagName === 'BUTTON' && n.textContent === rotulo);
  const limpio = (s) => s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const filas = () => todos(c).filter((n) => n.tagName === 'TR').map((n) => limpio(n._html || '')).filter(Boolean);
  return {
    pulsa: async (rotulo) => { const n = boton(rotulo); assert.ok(n, `SUELO: no está el botón «${rotulo}»`); n.click(); await espera(); },
    fila: (principio) => filas().find((f) => f.startsWith(principio)),
    totales: () => filas().filter((f) => f.startsWith('TOTAL')),
    cabecera: () => limpio((todos(c).map((n) => n._html || '').find((h) => /<th[^>]*>Mes</.test(h)) || '').replace(/<\/th>/g, ' |')),
    leyenda: () => limpio(todos(c).map((n) => n._html || '').find((h) => h.includes('inf-punto--ingresos')) || ''),
    // Por su texto: el banco no guarda la etiqueta de un nodo de SVG.
    barras: () => todos(c).map((n) => String(n.textContent || '')).filter((t) => /^\p{L}{3}: \S+ EUR$/u.test(t)),
    kpis: () => limpio(html(c)),
  };
}

test('SCRUM-1438 ① · la ruta da la base de cada mes, y cada mes solo la suya', async () => {
  const { months } = await pl();
  const mes = (i) => [months[i].revenueBase, months[i].expensesBase, months[i].profitBase];
  assert.deepEqual(mes(0), [1000, 400, 600], '🔴 enero sobre la base');
  assert.deepEqual(mes(2), [100.1, 0, 100.1], '🔴 marzo: lo que no tiene desglose no entra en la base');
  assert.deepEqual(mes(1), [0, 0, 0], '🔴 un mes sin nada');
  assert.deepEqual([months[0].revenue, months[0].expenses, months[0].profit], [1210, 484, 726], '🔴 las cifras con IVA no cambian');
});

test('SCRUM-1438 ② · los doce meses, y los empleados, suman la base del año al céntimo', async () => {
  const { months, totals, byEmployee } = await pl();
  assert.ok(totals.revenueBase > 0 && totals.expensesBase > 0, 'SUELO: hay base que sumar');
  for (const c of ['revenueBase', 'expensesBase', 'profitBase']) {
    assert.equal(months.reduce((a, m) => a + Math.round(m[c] * 100), 0), Math.round(totals[c] * 100), `🔴 ${c} por mes`);
    assert.equal(byEmployee.reduce((a, f) => a + Math.round(f[c] * 100), 0), Math.round(totals[c] * 100), `🔴 ${c} por empleado`);
  }
});

test('SCRUM-1438 ③ · «Sobre la base» cambia también la tabla: cifras, TOTAL, margen y cabeceras', async () => {
  const v = await informes(await pl());
  assert.equal(v.fila('Ene'), 'Ene 1.210,00 484,00 726,00 60%', 'SUELO: con IVA, como siempre');
  assert.equal(v.cabecera(), 'Mes | Ingresos | Gastos | Beneficio | Margen |', 'SUELO: con IVA, las cabeceras de siempre');
  await v.pulsa('Sobre la base');
  assert.equal(v.fila('Ene'), 'Ene 1.000,00 400,00 600,00 60%', '🔴 enero sigue con IVA');
  assert.equal(v.fila('TOTAL'), `TOTAL ${ANIO} 1.100,10 400,00 700,10 64%`, '🔴 el TOTAL no es el de las tarjetas');
  assert.equal(v.cabecera(), 'Mes | Ingresos (base) | Gastos (base) | Beneficio sobre la base | Margen |', '🔴 cabeceras sin apellido');
  assert.match(v.kpis(), /Beneficio sobre la base\s+700,10/, 'SUELO: la tarjeta dice la misma cifra');
});

test('SCRUM-1438 ④ · y el gráfico, con su leyenda', async () => {
  const v = await informes(await pl());
  assert.ok(v.barras().includes('Ene: 1.210,00 EUR'), `SUELO: con IVA; se leen ${v.barras().length} barras`);
  await v.pulsa('Sobre la base');
  assert.deepEqual(v.barras().slice(0, 3), ['Ene: 1.000,00 EUR', 'Ene: 400,00 EUR', 'Ene: 600,00 EUR'], '🔴 las barras siguen con IVA');
  assert.equal(v.leyenda(), 'Ingresos (base) Gastos (base) Beneficio sobre la base', '🔴 la leyenda no dice cuál es');
});

test('SCRUM-1438 ⑤ · «Con IVA» vuelve a lo de antes, y no deja una tabla de más', async () => {
  const v = await informes(await pl());
  await v.pulsa('Sobre la base');
  await v.pulsa('Con IVA');
  assert.equal(v.fila('Ene'), 'Ene 1.210,00 484,00 726,00 60%', '🔴 no vuelve');
  assert.equal(v.leyenda(), 'Ingresos Gastos Beneficio');
  assert.equal(v.barras().filter((t) => t.startsWith('Ene')).length, 3, '🔴 hay dos gráficos');
});

test('SCRUM-1438 ⑥ · sin la base por mes, la tabla se queda con IVA y no se llama «base»', async () => {
  const r = await pl();
  [...r.months, ...r.byEmployee].forEach((m) => { delete m.revenueBase; delete m.expensesBase; delete m.profitBase; });
  const v = await informes(r);
  await v.pulsa('Sobre la base');
  assert.equal(v.fila('Ene'), 'Ene 1.210,00 484,00 726,00 60%');
  assert.equal(v.cabecera(), 'Mes | Ingresos | Gastos | Beneficio | Margen |');
});

test('SCRUM-1438 ⑦ · el desglose por empleado dice la misma base, y recuerda a quién se quitó', async () => {
  const v = await informes(await pl());
  // El banco no tiene presupuestos: lo cobrado cae en «Sin asignar» y los gastos, en el negocio.
  assert.equal(v.fila('Sin asignar'), 'Sin asignar sin presupuesto 1.391,62 — 1.391,62', 'SUELO: con IVA, como siempre');
  await v.pulsa('Sobre la base');
  assert.equal(v.fila('Sin asignar'), 'Sin asignar sin presupuesto 1.100,10 — 1.100,10', '🔴 la fila sigue con IVA');
  assert.deepEqual(v.totales(), [`TOTAL ${ANIO} 1.100,10 400,00 700,10 64%`, `TOTAL ${ANIO} 1.100,10 400,00 700,10`], '🔴 dos TOTAL del mismo año con cifras distintas');
  assert.match(v.kpis(), /Empleado\s+Ingresos \(base\)\s+Gastos \(base\)\s+Beneficio sobre la base/, '🔴 cabeceras sin apellido');
  await v.pulsa('Sin asignar');
  await v.pulsa('Con IVA');
  assert.equal(v.fila('Seleccionados'), 'Seleccionados (1 de 2) 0,00 514,00 -514,00', '🔴 al cambiar vuelve a sumar a quien se quitó');
});

// ── Cara 4: el «Beneficio» de Inicio y el de la ficha del cliente son cobrado con IVA menos gastos con IVA, y lo dicen.

/** Rótulo, cifra y nota de cada tarjeta de cifras que se ve en esa pantalla. */
const tarjetas = (c) => todos(c).map((n) => String(n._html || '')).join('\n').split(/<div[^>]*class="kpi-label"[^>]*>/).slice(1).map((t) => {
  const campo = (clase) => ((t.match(new RegExp(`<div[^>]*class="${clase}[^"]*"[^>]*>([\\s\\S]*?)</div>`)) || [])[1] || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return { rotulo: t.slice(0, t.indexOf('</div>')), valor: campo('kpi-value'), nota: campo('kpi-sub') };
});

async function montar(vista, datos, ...args) {
  const r = await pintarVista(cargarDashboard(RAIZ, { datos, rol: 'admin' }), vista, ...args);
  assert.equal(r.error, null, `SUELO: ${vista} no monta: ${r.error && r.error.message}`);
  await espera();
  return r.contenedor;
}

test('SCRUM-1438 ⑧ · el beneficio de Inicio dice que es con IVA, en positivo y en pérdida', async () => {
  for (const [profitThisMonth, nota] of [[60.5, 'En positivo ingresos − gastos, con IVA'], [-60.5, 'En pérdida ingresos − gastos, con IVA']]) {
    const c = await montar('renderHomeView', (u) => {
      if (String(u).includes('/admin/merchant')) return { id: 7, name: 'Taller' };
      if (!String(u).includes('/admin/metrics/home')) return [];
      return { pendingAmount: 0, pendingCount: 0, quotesAwaiting: 0, awaitingAmount: 0, collectedThisMonth: 121, expensesThisMonth: 60.5, expensesCount: 1,
        profitThisMonth, recentActivity: [], topCustomers: [], topServices: [] };
    });
    const t = tarjetas(c).find((x) => x.rotulo === 'Beneficio neto');
    assert.ok(t && t.valor.includes('60,50'), 'SUELO: no se ve la tarjeta del beneficio con su cifra');
    assert.equal(t.nota, nota, '🔴 Inicio enseña un beneficio con IVA sin decirlo');
  }
});

test('SCRUM-1438 ⑨ · el de la ficha del cliente también, y solo esa tarjeta', async () => {
  const stats = { totalQuotes: 0, acceptedQuotes: 0, totalBilled: 121, totalPaid: 121, totalPending: 0, totalExpenses: 60.5, profit: 60.5, pendingCount: 0 };
  const c = await montar('renderCustomer360View', (u) => (/\/admin\/customers\/\d+\/detail$/.test(String(u))
    ? { customer: { id: 5, name: 'Cliente', phone: null }, quotes: [], invoices: [], events: [], stats } : []), 5);
  const ts = tarjetas(c);
  const t = ts.find((x) => x.rotulo === 'Beneficio');
  assert.ok(t && t.valor.includes('60,50'), 'SUELO: no se ve la tarjeta del beneficio con su cifra');
  assert.equal(t.nota, 'con IVA', '🔴 la ficha enseña un beneficio con IVA sin decirlo');
  assert.deepEqual(ts.filter((x) => /IVA/.test(x.nota)).map((x) => x.rotulo), ['Beneficio']);
});
