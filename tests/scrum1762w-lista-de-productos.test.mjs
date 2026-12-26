// SCRUM-1762w · la lista de Productos, en el lenguaje de la de Presupuestos (SCRUM-1762p): el precio, el estado y los botones se
// ven a cualquier ancho, el nombre entero aunque se corte, y si la carga falla deja de parecer que carga.
//
// Las medidas en pantalla (desborde, 44 px, alto de fila) están en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const JS = leerFuente(path.join(RAIZ, 'public/dashboard/js/productsView.js'), { ancla: 'function renderProductsView' });
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.catalogo-productos' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/productsView.js', de: '    form.className = "prod-alta";', a: '    form.className = "prod-alta"; form.style.padding = "14px";', cae: 'SCRUM-1762w · productos ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: '            if (texto) pieza.title = texto;\n', a: '', cae: 'SCRUM-1762w · productos ②' },
  { fichero: 'public/dashboard/js/productsView.js', de: '            pieza.textContent = texto;', a: '            pieza.innerHTML = texto;', cae: 'SCRUM-1762w · productos ②' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'prod-fila-iva" data-label="IVA"', a: 'prod-fila-iva"', cae: 'SCRUM-1762w · productos ②' },
  { fichero: 'public/dashboard/js/productsView.js', de: '        dejarDeCargar();\n        avisarFalloDeCarga(e, "Error cargando productos.");', a: '        avisarFalloDeCarga(e, "Error cargando productos.");', cae: 'SCRUM-1762w · productos ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: '      alert.setAttribute("role", type === "error" ? "alert" : "status");\n', a: '', cae: 'SCRUM-1762w · productos ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: '    alert.hidden = true;\n', a: '', cae: 'SCRUM-1762w · productos ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: '<div class="empty-state-icon con-icono con-icono--producto"></div>', a: '<div class="empty-state-icon">📦</div>', cae: 'SCRUM-1762w · productos ④' },
  { fichero: 'public/dashboard/css/styles.css', de: '[data-lista="productos"] .table-scroll { container-name: lista-productos; }', a: '', cae: 'SCRUM-1762w · productos ⑤' },
  { fichero: 'public/dashboard/css/styles.css', de: '@container lista-productos (max-width: 899.98px) {', a: '@container lista-productos (max-width: 639.98px) {', cae: 'SCRUM-1762w · productos ⑤' },
  { fichero: 'public/dashboard/css/styles.css', de: '.catalogo-productos .table-scroll { container-type: inline-size; }', a: '', cae: 'SCRUM-1762w · productos ⑤' },
  { fichero: 'public/dashboard/js/productsView.js', de: '        actionsDiv.className = "prod-fila-botones";\n', a: '', cae: 'SCRUM-1762w · productos ⑥' },
];

const LARGO = 'Cuadro general de mando y protección para vivienda de electrificación elevada';
const LISTA = [
  { id: 2, name: LARGO, description: 'Cable <b>de 6 mm</b>', price: 999999.99, vat: 0.21, cost: 48, provider: { name: 'Saltoki' }, isActive: true },
  { id: 1, name: 'Hora de oficial', description: null, price: 38, vat: null, cost: null, provider: null, isActive: false },
];

async function montar(lista) {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  b.ctx.fetch = async (ruta) => {
    const r = String(ruta);
    const cuerpo = r.startsWith('/admin/products') ? lista() : r.startsWith('/admin/providers') ? { ok: true, items: [] } : { id: 1 };
    return { ok: cuerpo.ok !== false, json: async () => cuerpo };
  };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderProductsView(c);
  await new Promise((r) => setTimeout(r, 40));
  const con = (clase, raiz = c) => todos(raiz).filter((n) => String(n.className || '').split(/\s+/).includes(clase));
  return { c, con };
}
const bien = () => montar(() => ({ ok: true, items: LISTA }));

test('SCRUM-1762w · productos ① · la lista no pone un solo estilo en línea', () => {
  // La ventana «Editar producto» no es la lista: abre y cierra con `display`, y de ella dependen SCRUM-777 y SCRUM-785.
  const sin = JS.replace(/\b(?:ov|editOverlay)\.style\.display\b/g, '');
  assert.deepEqual(sin.match(/style\s*=\s*\\?["']|\.style\b/g) || [], [], '🔴 estilo en línea: va en styles.css');
});

test('SCRUM-1762w · productos ② · cada fila dice nombre, descripción y proveedor enteros, como texto, con su rótulo', async () => {
  const p = await bien();
  const filas = p.con('prod-fila');
  assert.equal(filas.length, 2, '🔴 CIEGO: no se han pintado las dos filas');
  const de = (clase) => filas.map((f) => p.con(clase, f)[0]);
  assert.deepEqual(de('prod-nombre').map((n) => [n.textContent, n.title]), [[LARGO, LARGO], ['Hora de oficial', 'Hora de oficial']], '🔴 el nombre se corta y no hay dónde leerlo entero');
  assert.equal(de('prod-descripcion')[0].textContent, 'Cable <b>de 6 mm</b>', '🔴 lo que escribió el usuario se lee como marcado');
  assert.equal(de('prod-descripcion')[0].title, 'Cable <b>de 6 mm</b>');
  assert.deepEqual(de('prod-fila-proveedor').map((n) => n.textContent), ['Saltoki', '—']);
  for (const [clase, rotulo] of [['prod-fila-proveedor', 'Proveedor'], ['prod-fila-iva', 'IVA'], ['prod-fila-coste', 'Coste']]) {
    assert.deepEqual(de(clase).map((n) => n.getAttribute('data-label')), [rotulo, rotulo], `🔴 en tarjeta no hay cabecera: «${rotulo}» se queda sin decir qué es`);
  }
});

test('SCRUM-1762w · productos ③ · si la carga falla, fuera el esqueleto y el «Cargando…», y el error se anuncia', async () => {
  const mal = await montar(() => ({ ok: false, error: 'internal_error' }));
  const caja = mal.con('alert')[0];
  assert.equal(caja.textContent, 'Error cargando productos.', '🔴 CIEGO: no ha llegado el error');
  assert.equal(caja.hidden, false);
  assert.equal(caja.getAttribute('role'), 'alert', '🔴 el error no se anuncia');
  assert.equal(mal.con('table-scroll')[0].hidden, true, '🔴 ha fallado y sigue pareciendo que carga');
  assert.equal(mal.con('prod-cuenta')[0].textContent, '', '🔴 sigue diciendo «Cargando…»');
  const p = await bien();
  assert.equal(p.con('alert')[0].hidden, true, '🔴 una caja de aviso vacía');
  assert.equal(p.con('prod-cuenta')[0].textContent, '2 productos');
  assert.equal(p.con('table-scroll')[0].hidden, false);
});

test('SCRUM-1762w · productos ④ · el icono del vacío es el del menú y tiene dibujo', () => {
  assert.match(JS, /<div[^>]*class="empty-state-icon con-icono con-icono--producto"[^>]*><\/div>/, '🔴 un emoji hace de icono');
  assert.ok(CSS.includes('.con-icono--producto {'), '🔴 un icono sin dibujo: se ve un cuadro negro');
});

test('SCRUM-1762w · productos ⑤ · la hoja ordena la tabla por su propio ancho', () => {
  assert.ok(CSS.includes('[data-lista="productos"] .table-scroll { container-name: lista-productos; }'), '🔴 sin nombre, ningún @container de la lista se aplica');
  assert.ok(CSS.includes('.catalogo-productos .table-scroll { container-type: inline-size; }'), '🔴 sin tipo, el nombre no sirve');
  const cortes = [...CSS.matchAll(/@container lista-productos \(max-width: ([\d.]+)px\)/g)].map((m) => m[1]);
  assert.deepEqual(cortes, ['899.98', '620'], '🔴 las ocho columnas no caben por debajo de 900 px: el precio y los botones se salen');
});

test('SCRUM-1762w · productos ⑥ · cada clase nueva de la hoja la pone la vista', () => {
  const clases = [...new Set([...CSS.matchAll(/\.(prod-(?:fila[\w-]*|cuenta|solo-activos|alta|oficio))(?![\w-])/g)].map((m) => m[1]))];
  assert.ok(clases.length >= 10, `🔴 CIEGO: solo ${clases.length} clases`);
  assert.deepEqual(clases.filter((c) => !new RegExp(`["'\\s]${c}["'\\s]`).test(JS)), [], '🔴 la hoja viste clases que la vista ya no pone');
});
