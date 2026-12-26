// SCRUM-1762x · en Productos, si la acción fue bien y lo que falla es releer la lista, la acción se cuenta como hecha.
//
// Antes, `await refresh()` iba en el mismo `try` que la acción: creabas un producto, fallaba la relectura y salía un error de
// crear. Los cinco sitios: guardar en «Editar», activar o desactivar, crear, importar y cargar el catálogo del gremio.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/productsView.js', de: "'Producto actualizado.');\n              await refresh();", a: "'Producto actualizado.');\n              await leerLista();", cae: 'SCRUM-1762x ⑥' },
  { fichero: 'public/dashboard/js/productsView.js', de: '"Estado actualizado.");\n            await refresh();', a: '"Estado actualizado.");\n            await leerLista();', cae: 'SCRUM-1762x ⑥' },
  { fichero: 'public/dashboard/js/productsView.js', de: '"Producto creado.");\n        await refresh();', a: '"Producto creado.");\n        await leerLista();', cae: 'SCRUM-1762x ⑥' },
  { fichero: 'public/dashboard/js/productsView.js', de: '      if (alert.hidden || !alert.classList.contains("success")) {', a: '      if (true) {', cae: 'SCRUM-1762x ⑥' },
  { fichero: 'public/dashboard/js/productsView.js', de: '      quitarCajaDeCarga();\n\n      _providers', a: '\n      _providers', cae: 'SCRUM-1762x ⑥' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'alert.scrollIntoView({ block: "center" });', a: 'void 0;', cae: 'SCRUM-1762x ⑥' },
  { fichero: 'public/dashboard/js/productsView.js', de: '        nameI.value = "";\n', a: '', cae: 'SCRUM-1762x ⑦' },
  { fichero: 'public/dashboard/js/productsView.js', de: '{ alTerminar: refresh }', a: '{ alTerminar: leerLista }', cae: 'SCRUM-1762x ⑨' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'cargarCatalogoDeGremio(catBtn, td, refresh)', a: 'cargarCatalogoDeGremio(catBtn, td, leerLista)', cae: 'SCRUM-1762x ⑨' },
];

const LISTA_CAIDA = 'Error cargando productos.'; // el que ya decía la carga inicial
const PRODUCTO = { id: 1, name: 'Enchufe doble', description: '', price: 10, vat: null, cost: null, provider: null, isActive: true };
const espera = (ms = 15) => new Promise((r) => setTimeout(r, ms));

async function montar(items = [PRODUCTO]) {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  const p = { lista: true, accion: { ok: true, item: {} }, enviados: [], toasts: [], importador: null };
  b.ctx.fetch = async (ruta, o) => {
    const r = String(ruta);
    if (o && o.method) { p.enviados.push(o.method); return { ok: p.accion.ok, json: async () => p.accion }; }
    if (r.startsWith('/admin/products') && !p.lista) return Promise.reject(new TypeError('Failed to fetch'));
    const cuerpo = r.startsWith('/admin/products') ? { ok: true, items } : r.startsWith('/admin/providers') ? { ok: true, items: [] } : { id: 1 };
    return { ok: true, json: async () => cuerpo };
  };
  b.ctx.apiRequest = async () => ({ inserted: 25 });
  b.ctx.showToast = (t, tono) => p.toasts.push([t, tono]);
  b.ctx.abrirImportadorCatalogo = (cual, op) => { p.importador = op; };
  // El banco no lee `[name=…]` de un campo puesto como propiedad (SCRUM-634): a los del conmutador se les pone el atributo.
  const conmutador = b.ctx.switchTipoArticulo;
  b.ctx.switchTipoArticulo = Object.assign((op) => {
    const sw = conmutador(op);
    todos(sw.nodo).forEach((n) => { if (n.name && n.setAttribute) n.setAttribute('name', n.name); });
    return sw;
  }, conmutador);
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderProductsView(c);
  await espera(40);
  const enTodo = () => todos(b.ctx.document.body);
  const con = (clase) => todos(c).filter((n) => String(n.className || '').split(/\s+/).includes(clase));
  p.campo = (n) => todos(con('prod-alta')[0]).find((x) => x.getAttribute && x.getAttribute('name') === n);
  p.soloActivos = async () => { con('prod-solo-activos')[0].children[0].disparar('change'); await espera(); };
  p.pulsar = async (rotulo) => {
    const n = enTodo().filter((x) => x.tagName === 'BUTTON' && x.textContent === rotulo).pop();
    assert.ok(n, `🔴 CIEGO: no encuentro «${rotulo}»`);
    n.disparar('click');
    await espera();
  };
  p.avisos = () => con('alert').filter((a) => !a.hidden).map((a) => [a.classList.contains('success') ? 'bien' : 'mal', a.textContent]);
  p.aLaVista = 0;
  con('alert')[0].scrollIntoView = () => { p.aLaVista += 1; };
  p.tabla = () => !con('table-scroll')[0].hidden;
  assert.ok(p.tabla() && p.avisos().length === 0, '🔴 CIEGO: la lista no se ha cargado');
  return p;
}
const rellenar = (p) => { p.campo('name').value = 'Magnetotérmico'; p.campo('price').value = '12'; p.campo('sku').value = 'MT-1'; };
const ACCIONES = [
  ['crear', 'Producto creado.', async (p) => { rellenar(p); await p.pulsar('Crear producto'); }, 'Error creando producto.'],
  ['desactivar', 'Estado actualizado.', (p) => p.pulsar('Desactivar'), 'Error actualizando estado.'],
  ['guardar', 'Producto actualizado.', async (p) => { await p.pulsar('Editar'); await p.pulsar('Guardar'); }, 'Error actualizando.'],
];

test('SCRUM-1762x ⑥ · la acción fue bien y la lista no: se dicen las dos cosas, y al volver la lista queda solo la primera', async () => {
  for (const [que, exito, hacer] of ACCIONES) {
    const p = await montar();
    p.lista = false;
    await hacer(p);
    assert.equal(p.enviados.length, 1, `🔴 CIEGO: ${que} no ha llegado al servidor`);
    assert.deepEqual(p.avisos(), [['bien', exito], ['mal', LISTA_CAIDA]], `🔴 ${que}: no se sabe que se hizo, o no se dice que falla la lista`);
    assert.equal(p.tabla(), false, `🔴 ${que}: sigue pareciendo que carga`);
    assert.equal(p.aLaVista, 1, `🔴 ${que}: en el móvil los avisos quedan por encima de la pantalla y no se ven`);
    await p.pulsar('Recargar'); // vuelve a fallar: un solo aviso
    assert.deepEqual(p.avisos(), [['mal', 'Error recargando.']]);
  }
  const p = await montar();
  p.lista = false;
  await ACCIONES[1][2](p);
  p.lista = true;
  await p.soloActivos();
  assert.deepEqual(p.avisos(), [['bien', 'Estado actualizado.']], '🔴 la lista ha vuelto y su aviso se queda');
  assert.equal(p.tabla(), true);
});

test('SCRUM-1762x ⑦ · tras un alta buena con la lista caída, el formulario queda vacío y volver a pulsar no crea otro', async () => {
  const p = await montar();
  p.lista = false;
  await ACCIONES[0][2](p);
  assert.deepEqual(['name', 'price', 'sku'].map((n) => p.campo(n).value), ['', '', ''], '🔴 el formulario sigue lleno: invita a crearlo otra vez');
  await p.pulsar('Crear producto');
  assert.deepEqual(p.enviados, ['POST'], '🔴 el mismo producto se ha mandado dos veces');
});

test('SCRUM-1762x ⑧ · si la acción falla de verdad, todo como antes: su error, y nada de «hecho»', async () => {
  for (const [que, , hacer, error] of ACCIONES) {
    const p = await montar();
    p.accion = { ok: false, error: 'internal_error' };
    await hacer(p);
    assert.deepEqual(p.avisos(), que === 'guardar' ? [] : [['mal', error]], `🔴 ${que}`);
    assert.equal(p.tabla(), true, `🔴 ${que}: la lista no tenía por qué irse`);
    if (que === 'crear') assert.equal(p.campo('name').value, 'Magnetotérmico', '🔴 no se ha creado y se ha perdido lo escrito');
  }
});

test('SCRUM-1762x ⑨ · tras importar o cargar el catálogo del gremio, la lista caída se dice y lo hecho no se niega', async () => {
  const p = await montar();
  await p.pulsar('⬆ Importar productos');
  p.lista = false;
  await p.importador.alTerminar();
  assert.deepEqual([p.avisos(), p.tabla()], [[['mal', LISTA_CAIDA]], false], '🔴 importar: la lista ha fallado en silencio');

  const g = await montar([]);
  g.lista = false;
  await g.pulsar('📚 Cargar el catálogo de mi gremio');
  assert.equal(g.toasts.length, 1, '🔴 cargado y, a la vez, «no se pudo cargar»');
  assert.match(g.toasts[0][0], /25 servicios cargados/);
  assert.deepEqual([g.avisos(), g.tabla()], [[['mal', LISTA_CAIDA]], false], '🔴 catálogo: la lista ha fallado en silencio');
});
