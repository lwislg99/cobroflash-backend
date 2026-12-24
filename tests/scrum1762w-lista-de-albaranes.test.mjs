// SCRUM-1762w · la lista de Albaranes, en el lenguaje de la de Presupuestos (SCRUM-1762p): sin estilos en línea, el nombre entero
// aunque se corte, esqueleto mientras carga, el error se anuncia, y la tabla se ordena por SU ancho.
//
// Las medidas en pantalla (desborde, 44 px, alto de fila) están en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const VISTA = 'public/dashboard/js/albaranesView.js';
const HOJA = 'public/dashboard/css/styles.css';
const JS = leerFuente(path.join(RAIZ, VISTA), { ancla: 'function renderAlbaranesView' });
const CSS = leerFuente(path.join(RAIZ, HOJA), { ancla: '.table--albaranes' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/albaranesView.js', de: '      vacio.hidden = true;', a: "      vacio.style.display = 'none';", cae: 'SCRUM-1762w · albaranes ①' },
  { fichero: 'public/dashboard/js/albaranesView.js', de: 'nombre.textContent = nombre.title =', a: 'nombre.textContent =', cae: 'SCRUM-1762w · albaranes ②' },
  { fichero: 'public/dashboard/js/albaranesView.js', de: '          enlaceJob.title = enlaceJob.textContent;', a: '         ', cae: 'SCRUM-1762w · albaranes ②' },
  { fichero: 'public/dashboard/js/albaranesView.js', de: 'uiSkeletonCards(body, 4);', a: 'void 0;', cae: 'SCRUM-1762w · albaranes ③' },
  { fichero: 'public/dashboard/js/albaranesView.js', de: "      aviso.setAttribute('role', 'alert');\n", a: '', cae: 'SCRUM-1762w · albaranes ③' },
  { fichero: 'public/dashboard/js/albaranesView.js', de: '        scroll.hidden = !hayAlgo;\n', a: '', cae: 'SCRUM-1762w · albaranes ④' },
  { fichero: 'public/dashboard/js/albaranesView.js', de: '<div class="empty-state-icon con-icono con-icono--albaran"></div>', a: '<div class="empty-state-icon">📄</div>', cae: 'SCRUM-1762w · albaranes ④' },
  { fichero: 'public/dashboard/css/styles.css', de: '[data-lista="albaranes"] .table-scroll { container: lista-albaranes / inline-size; }', a: '', cae: 'SCRUM-1762w · albaranes ⑤' },
  { fichero: 'public/dashboard/css/styles.css', de: '"id date status status actions" "trabajo trabajo trabajo trabajo actions"', a: '"id date trabajo status actions"', cae: 'SCRUM-1762w · albaranes ⑤' },
  { fichero: 'public/dashboard/css/styles.css', de: '[data-lista="albaranes"] .table .alb-fila .alb-enlace { display: flex; align-items: center; min-height: 44px; }', a: '', cae: 'SCRUM-1762w · albaranes ⑤' },
  { fichero: 'public/dashboard/js/albaranesView.js', de: "        tr.className = 'alb-fila';\n", a: '', cae: 'SCRUM-1762w · albaranes ⑥' },
];

const LARGO = 'Comunidad de propietarios de la calle de la Constitución número ciento veintitrés';
const FILA = { tipoAlbaran: 'x', valorado: true, modo: 'VALORADO', quoteId: 1, emisionAt: null, fecha: '2026-12-01T10:00:00Z' };
const FILAS = [
  { ...FILA, id: 2, numero: 'ALB-2026-0002', cliente: LARGO, trabajo: `Obra de ${LARGO}`, jobId: 5, estado: 'emitido', estadoFacturacion: 'sin_facturar', total: 999999.99 },
  { ...FILA, id: 1, numero: 'ALB-2026-0001', cliente: null, trabajo: null, jobId: null, estado: 'firmado', estadoFacturacion: 'facturado', total: 48 },
];
const datos = (filas) => ({
  filas,
  ejes: { estado: ['borrador', 'emitido', 'firmado'], cobro: ['sin_facturar', 'parcial', 'facturado'] },
  contadores: { total: filas.length, porEstado: {}, porCobro: {} },
});

async function montar(lista) {
  const b = cargarDashboard(RAIZ);
  b.ctx.apiRequest = async () => lista();
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderAlbaranesView(c);
  await new Promise((r) => setTimeout(r, 30));
  const con = (clase, raiz = c) => todos(raiz).filter((n) => String(n.className || '').split(/\s+/).includes(clase));
  return { c, con };
}

test('SCRUM-1762w · albaranes ① · la lista no pone un solo estilo en línea', () => {
  assert.deepEqual(JS.match(/style\s*=\s*\\?["']|\.style\b/g) || [], [], '🔴 estilo en línea: va en styles.css');
});

test('SCRUM-1762w · albaranes ② · el cliente y el trabajo se cortan a dos renglones y se leen enteros', async () => {
  const p = await montar(() => datos(FILAS));
  const nombres = p.con('alb-fila-cliente');
  assert.deepEqual(nombres.map((n) => n.textContent), [LARGO, '—'], '🔴 CIEGO: no se han pintado las dos filas');
  assert.deepEqual(nombres.map((n) => n.title), [LARGO, '—'], '🔴 el nombre se corta y no hay dónde leerlo entero');
  const trabajos = p.con('alb-enlace');
  assert.equal(trabajos.length, 1);
  assert.equal(trabajos[0].title, `Obra de ${LARGO}`, '🔴 el trabajo se corta y no hay dónde leerlo entero');
});

test('SCRUM-1762w · albaranes ③ · mientras carga hay esqueleto, y si falla se va y el error se anuncia', async () => {
  const cargando = await montar(() => new Promise(() => {}));
  assert.equal(cargando.con('skeleton-tarjeta').length, 4, '🔴 mientras carga, la pantalla está en blanco');
  assert.equal(cargando.con('data-card-tabs').length, 0, '🔴 pestañas con contadores antes de saber cuántos hay');
  const mal = await montar(() => { throw new Error('sin red'); });
  assert.equal(mal.con('skeleton-tarjeta').length, 0, '🔴 ha fallado y sigue pareciendo que carga');
  assert.equal(mal.con('alb-aviso')[0]?.getAttribute('role'), 'alert', '🔴 el error no se anuncia');
});

test('SCRUM-1762w · albaranes ④ · sin albaranes se ve el vacío y no la tabla; su icono es del juego del menú', async () => {
  const ver = (p) => [p.con('table-scroll')[0].hidden, p.con('empty-state')[0].hidden];
  assert.deepEqual(ver(await montar(() => datos([]))), [true, false], '🔴 con cero albaranes tiene que verse el vacío y no la tabla');
  assert.deepEqual(ver(await montar(() => datos(FILAS))), [false, true], '🔴 con albaranes tiene que verse la tabla y no el vacío');
  assert.match(JS, /<div[^>]*class="empty-state-icon con-icono con-icono--albaran"[^>]*><\/div>/, '🔴 un emoji hace de icono');
});

test('SCRUM-1762w · albaranes ⑤ · la hoja ordena la tabla por su propio ancho, y en tarjeta el trabajo tiene su renglón', () => {
  assert.ok(CSS.includes('[data-lista="albaranes"] .table-scroll { container: lista-albaranes / inline-size; }'), '🔴 sin contenedor con ese nombre, ningún @container de la lista se aplica');
  const cortes = [...CSS.matchAll(/@container lista-albaranes \(max-width: ([\d.]+)px\)/g)].map((m) => m[1]);
  assert.deepEqual(cortes, ['1099.98', '860', '560']);
  // Medido: con el trabajo apretado junto a la fecha, una sola fila llegaba a 1084 px de alto.
  const areas = [...CSS.matchAll(/"trabajo trabajo trabajo trabajo( actions)?"/g)];
  assert.equal(areas.length, 2, '🔴 en una de las dos tarjetas el trabajo no tiene renglón propio');
  assert.match(CSS, /\.table \.alb-fila \.alb-enlace \{ display: flex; align-items: center; min-height: 44px; \}/, '🔴 en tarjeta el enlace del trabajo no llega a 44 px');
});

test('SCRUM-1762w · albaranes ⑥ · las clases nuevas de la hoja las pone la vista', () => {
  for (const c of ['alb-fila', 'alb-fila-cliente', 'alb-enlace', 'con-icono--albaran']) {
    assert.ok(CSS.includes(`.${c}`), `🔴 la hoja no viste .${c}`);
    assert.match(JS, new RegExp(`["'\\s]${c}["'\\s]`), `🔴 la vista ya no pone .${c}`);
  }
});
