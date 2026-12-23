// SCRUM-2156 · UN FILTRO SIN RESULTADOS NO ES UNA CUENTA VACÍA.
//
// Visto en yaqu.app: con 23 presupuestos y un filtro que no devuelve ninguno, la lista ofrecía
// «🚀 Crear mi primer presupuesto». Aquí se monta la pantalla de verdad y el servidor de mentira filtra.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Las mutaciones que tumban este test (contrato de `scripts/meta-guard-mutaciones.mjs`). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/quotesListView.js',
    de: '        if (cuentaConPresupuestos !== false) {\n',
    a: '        if (false) {\n',
    cae: 'con presupuestos y un filtro sin resultados, lo dice y deja quitarlo',
  },
  {
    fichero: 'public/dashboard/js/quotesListView.js',
    de: '      else if (!params.toString()) cuentaConPresupuestos = false;\n',
    a: '',
    cae: 'sin ningún presupuesto en la cuenta, sigue la invitación',
  },
  {
    fichero: 'public/dashboard/js/quotesListView.js',
    de: '    statusSel.value = currentStatus = "all";\n',
    a: '',
    cae: 'quitar los filtros los suelta todos y vuelve la lista entera',
  },
];

const PRIMERO = /Crear mi primer|Envía tu primer/;
const SIN_RESULTADOS = /Nada con estos filtros/;
const UNO = { id: 1, number: 1, customerName: 'Cliente 1', createdAt: '2026-09-05T09:00:00Z', currency: 'EUR', totalAmount: 100, status: 'sent' };

/** `lista(params)` es el servidor: contesta según los filtros que llegan en la dirección. */
async function montar(lista) {
  const b = cargarDashboard(RAIZ);
  const pedidas = [];
  b.ctx.apiRequest = async (ruta) => {
    const u = new URL(ruta, 'http://x');
    if (u.pathname !== '/admin/quotes') return [];
    pedidas.push(u.search);
    return lista(u.searchParams);
  };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderQuotesListView(c);
  const esperar = (ms = 20) => new Promise((r) => setTimeout(r, ms));
  await esperar();
  const cuerpo = () => todos(c).find((n) => n.tagName === 'TBODY');
  assert.ok(cuerpo(), 'SUELO: la lista de presupuestos no se ha montado');
  const texto = () => todos(cuerpo()).map((n) => `${n._html || ''} ${n.textContent || ''}`).join(' ');
  const estado = todos(c).find((n) => n.tagName === 'SELECT');
  const entradas = todos(c).filter((n) => n.tagName === 'INPUT');
  assert.equal(entradas.length, 3, 'SUELO: se esperaban la búsqueda y las dos fechas');
  const poner = async (n, valor, evento) => { n.value = valor; n.disparar(evento); await esperar(evento === 'input' ? 360 : 20); };
  const boton = () => todos(cuerpo()).find((n) => n.id === 'quotes-quitar-filtros');
  return { b, c, pedidas, texto, estado, busqueda: entradas[0], desde: entradas[1], hasta: entradas[2], poner, boton, esperar };
}
const conUno = (p) => (p.toString() ? [] : [UNO]);
const sinNada = () => [];

test('SCRUM-2156 · 🔴 con presupuestos y un filtro sin resultados, lo dice y deja quitarlo', async () => {
  for (const [nombre, valor, evento] of [
    ['estado', 'rejected', 'change'], ['busqueda', 'zzz', 'input'], ['desde', '2030-01-01', 'change'], ['hasta', '2001-01-01', 'change'],
  ]) {
    const p = await montar(conUno);
    assert.match(p.texto(), /Cliente 1/, 'SUELO: sin filtros sale su fila');
    await p.poner(p[nombre], valor, evento);
    assert.equal(p.pedidas.length, 2, `SUELO: el filtro «${nombre}» no ha vuelto a pedir la lista`);
    assert.doesNotMatch(p.texto(), PRIMERO, `🔴 «${nombre}»: invita a crear el primero y ya tiene`);
    assert.match(p.texto(), SIN_RESULTADOS, `🔴 «${nombre}»: no dice que es el filtro`);
    assert.ok(p.boton(), `🔴 «${nombre}»: no hay cómo quitarlo`);
  }
});

test('SCRUM-2156 · 🔴 quitar los filtros los suelta todos y vuelve la lista entera', async () => {
  const p = await montar(conUno);
  await p.poner(p.estado, 'rejected', 'change');
  await p.poner(p.desde, '2030-01-01', 'change');
  await p.poner(p.hasta, '2030-01-02', 'change');
  await p.poner(p.busqueda, 'zzz', 'input');
  p.boton().disparar('click');
  await p.esperar();
  assert.equal(p.pedidas.at(-1), '', '🔴 la lista se ha vuelto a pedir con algún filtro puesto');
  assert.deepEqual([p.estado, p.busqueda, p.desde, p.hasta].map((n) => n.value), ['all', '', '', ''], '🔴 la casilla enseña un filtro que ya no está');
  assert.match(p.texto(), /Cliente 1/);
});

test('SCRUM-2156 · CONTROL: sin ningún presupuesto en la cuenta, sigue la invitación', async () => {
  const p = await montar(sinNada);
  assert.match(p.texto(), PRIMERO, '🔴 la cuenta vacía ya no invita a crear el primero');
  await p.poner(p.estado, 'rejected', 'change');
  assert.match(p.texto(), PRIMERO, '🔴 con la cuenta vacía, un filtro no cambia que no tiene ninguno');
  assert.doesNotMatch(p.texto(), SIN_RESULTADOS);
});

test('SCRUM-2156 · «Archivados»: sin más filtros, su frase de siempre; con una búsqueda encima, la del filtro', async () => {
  const p = await montar(conUno);
  await p.poner(p.estado, 'archivados', 'change');
  assert.match(p.texto(), /No tienes presupuestos archivados\./);
  await p.poner(p.busqueda, 'zzz', 'input');
  assert.match(p.texto(), SIN_RESULTADOS);
  assert.doesNotMatch(p.texto(), /No tienes presupuestos archivados\./);
});

test('SCRUM-2156 · si la lista no se ha podido leer, no se dice que no tiene ninguno', async () => {
  const p = await montar(() => { throw new Error('sin red'); });
  assert.doesNotMatch(p.texto(), PRIMERO, '🔴 un fallo de red se lee como «no tienes presupuestos»');
  assert.match(todos(p.c).map((n) => n.textContent || '').join(' '), /Error cargando presupuestos\./);
});
