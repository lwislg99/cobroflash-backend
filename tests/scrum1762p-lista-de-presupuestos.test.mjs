// SCRUM-1762p · la lista de Presupuestos: quién, cuánto, cuándo y en qué estado, a cualquier ancho; sin estilos en línea.
//
// Aquí se fija lo que se rompe sin que nadie lo vea: que ningún dato se pierde al esconder una columna, que el error sale
// dentro de la lista y se anuncia, y que la hoja sigue ordenando la tabla por SU ancho. Las medidas en pantalla (desborde,
// 44 px, contraste) están en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const JS = leerFuente(path.join(RAIZ, 'public/dashboard/js/quotesListView.js'), { ancla: 'function renderQuotesListView' });
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '[data-lista="presupuestos"]' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesListView.js', de: '<th class="quotes-lista-importe">', a: '<th style="text-align:right">', cae: 'SCRUM-1762p ①' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: '      tr.className = "quotes-fila";', a: '      tr.className = "quotes-fila"; tr.style.cursor = "pointer";', cae: 'SCRUM-1762p ①' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: 'nombre.textContent = nombre.title =', a: 'nombre.textContent =', cae: 'SCRUM-1762p ②' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: '        tdClient.appendChild(extra);\n', a: '', cae: 'SCRUM-1762p ②' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: '          metodo.textContent = tdMethod.textContent;', a: '          metodo.textContent = "";', cae: 'SCRUM-1762p ②' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: '  card.insertBefore(statusBox, tableScroll);', a: '  container.appendChild(statusBox);', cae: 'SCRUM-1762p ③' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: '    statusBox.hidden = !msg;', a: '', cae: 'SCRUM-1762p ③' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: '  statusBox.setAttribute("role", "alert");\n', a: '', cae: 'SCRUM-1762p ③' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: '<div class="empty-state-icon con-icono con-icono--presupuesto"></div>', a: '<div class="empty-state-icon">📋</div>', cae: 'SCRUM-1762p ④' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: '>Crear mi primer ', a: '>🚀 Crear mi primer ', cae: 'SCRUM-1762p ④' },
  { fichero: 'public/dashboard/css/styles.css', de: '[data-lista="presupuestos"] .table-scroll { container: lista-presupuestos / inline-size; }', a: '', cae: 'SCRUM-1762p ⑤' },
  { fichero: 'public/dashboard/css/styles.css', de: '@container lista-presupuestos (max-width: 1299.98px) {', a: '@container lista-presupuestos (max-width: 1199.98px) {', cae: 'SCRUM-1762p ⑤' },
  { fichero: 'public/dashboard/css/styles.css', de: '{ grid-area: amount; min-width: max-content; font-size: 17px;', a: '{ grid-area: amount; font-size: 17px;', cae: 'SCRUM-1762p ⑤' },
  { fichero: 'public/dashboard/css/styles.css', de: '.con-icono--descargar { --icono-menu:', a: '.con-icono--bajar { --icono-menu:', cae: 'SCRUM-1762p ⑥' },
];

const base = { createdAt: '2026-12-01T10:00:00Z', currency: 'EUR', status: 'sent', customerPhone: '+34012345678', tags: [] };
const LARGO = 'Comunidad de propietarios de la calle de la Constitución número ciento veintitrés';
const LISTA = [
  { ...base, id: 3, number: 3, customerName: LARGO, totalAmount: 999999.99, method: 'bank', tags: ['Reforma', 'Urgente'], internalNotes: 'x' },
  { ...base, id: 2, number: 2, customerName: 'Marta Ejemplo', totalAmount: 48, method: 'card' },
  { ...base, id: 1, number: 1, customerName: null, totalAmount: 0, method: null },
];

async function montar(lista) {
  const b = cargarDashboard(RAIZ);
  b.ctx.apiRequest = async (ruta) => (new URL(ruta, 'http://x').pathname === '/admin/quotes' ? lista() : []);
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderQuotesListView(c);
  await new Promise((r) => setTimeout(r, 30));
  const con = (clase, raiz = c) => todos(raiz).filter((n) => String(n.className || '').split(/\s+/).includes(clase));
  return { c, con };
}
const letra = (n) => todos(n).map((x) => x.textContent || '').join(' ');

test('SCRUM-1762p ① · la lista no pone un solo estilo en línea, ni en cadenas ni desde el JS', () => {
  assert.deepEqual(JS.match(/style\s*=\s*\\?["']|\.style\b/g) || [], [], '🔴 estilo en línea: la política estricta no lo pinta; va en styles.css');
});

test('SCRUM-1762p ② · cada fila lleva cliente entero, importe, método y etiquetas aunque se escondan sus columnas', async () => {
  const p = await montar(() => LISTA);
  const filas = p.con('quotes-fila');
  assert.equal(filas.length, 3, '🔴 CIEGO: no se han pintado las tres filas');
  const nombres = filas.map((f) => p.con('quotes-fila-cliente', f)[0]);
  assert.deepEqual(nombres.map((n) => n.textContent), [LARGO, 'Marta Ejemplo', '(+34012345678)']);
  assert.deepEqual(nombres.map((n) => n.title), nombres.map((n) => n.textContent), '🔴 el nombre se corta a dos renglones y no hay dónde leerlo entero');
  const extra = filas.map((f) => p.con('quotes-fila-extra', f)[0]);
  assert.ok(extra[0], '🔴 sin sitio para sus columnas, el método y las etiquetas desaparecen');
  assert.match(letra(extra[0]), /Reforma[\s\S]*Urgente[\s\S]*Pay-by-bank/, '🔴 falta algo de lo que decían las dos columnas');
  assert.match(letra(extra[1]), /Tarjeta/);
  assert.equal(extra[2], undefined, '🔴 sin método ni etiquetas no hay nada que añadir');
  assert.deepEqual(filas.map((f) => p.con('col-hide-mobile', f).length), [2, 2, 2], '🔴 las dos columnas siguen para cuando caben');
});

test('SCRUM-1762p ③ · el error sale dentro de la lista, se anuncia, y sin error no hay caja', async () => {
  const caja = (p) => { const t = todos(p.c).find((n) => n.getAttribute && n.getAttribute('data-lista') === 'presupuestos'); return p.con('alert', t)[0]; };
  const mal = caja(await montar(() => { throw new Error('sin red'); }));
  assert.ok(mal, '🔴 la caja del error está fuera de la tarjeta: con 200 filas quedaba al final de todo');
  assert.equal(mal.getAttribute('role'), 'alert');
  assert.equal(mal.textContent, 'Error cargando presupuestos.');
  assert.equal(mal.hidden, false, '🔴 el error está y no se ve');
  assert.equal(caja(await montar(() => LISTA)).hidden, true, '🔴 una caja de error vacía');
});

test('SCRUM-1762p ④ · los iconos son del juego del menú: ninguno es un emoji', () => {
  assert.deepEqual(JS.match(/<[^>]*>[^<]*(?:📋|🔍|🚀|📝|⬇)|textContent = "(?:📋|🔍|🚀|📝|⬇)/gu) || [], [], '🔴 un emoji hace de icono');
});

test('SCRUM-1762p ⑤ · la hoja ordena la tabla por su propio ancho y el importe no se corta', () => {
  assert.ok(CSS.includes('[data-lista="presupuestos"] .table-scroll { container: lista-presupuestos / inline-size; }'), '🔴 sin contenedor con ese nombre, ningún @container de la lista se aplica');
  const cortes = [...CSS.matchAll(/@container lista-presupuestos \((min|max)-width: ([\d.]+)px\)/g)].map((m) => m[1] + m[2]);
  assert.deepEqual(cortes, ['min1300', 'max1299.98', 'max900', 'max700'], '🔴 entre un corte y otro, el método y las etiquetas salen dos veces o ninguna');
  assert.match(CSS, /tr\.quotes-fila > \.cell-amount \{ grid-area: amount; min-width: max-content;/, '🔴 a 320 px se corta un importe de seis cifras');
});

test('SCRUM-1762p ⑥ · cada clase de la hoja la pone la vista, y cada icono de la vista está en la hoja', () => {
  const deLaHoja = new Set([...CSS.matchAll(/\.(quotes-(?:lista|fila)[\w-]*)/g)].map((m) => m[1]));
  assert.ok(deLaHoja.size >= 8, `🔴 CIEGO: solo ${deLaHoja.size} clases`);
  assert.deepEqual([...deLaHoja].filter((c) => !new RegExp(`["\\s]${c}["\\s]`).test(JS)), [], '🔴 la hoja viste clases que la vista ya no pone');
  const iconos = [...new Set(JS.match(/con-icono--[\w-]+/g))];
  assert.ok(iconos.length >= 4, `🔴 CIEGO: solo ${iconos.length} iconos`);
  assert.deepEqual(iconos.filter((c) => !CSS.includes(`.${c} {`)), [], '🔴 un icono sin dibujo: se ve un cuadro negro');
});
