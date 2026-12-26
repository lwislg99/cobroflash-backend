// tests/scrum2184-lista-por-codigo.test.mjs — SCRUM-2184
//
// LA LISTA DE PRODUCTOS, POR CÓDIGO. El filtro corre en el navegador sobre la lista ya traída, así
// que se mide montando la pantalla y escribiendo en su buscador. La otra mitad (el buscador del
// presupuesto, que contesta el servidor) va en `scrum2184-buscar-por-codigo.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/productsView.js',
    de: 'if (codigos.some((c) => c.startsWith(q))) return true;',
    a: '',
    cae: 'por el código o la referencia',
  },
  {
    fichero: 'public/dashboard/js/productsView.js',
    de: 'if (q) filtered.sort((a, b) => rangoDeCodigo(a, q) - rangoDeCodigo(b, q));',
    a: '',
    cae: 'el código exacto sale el primero',
  },
];

const RAIZ = path.resolve(import.meta.dirname, '..');
const respirar = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r)); };
const texto = (n) => todos(n).map((x) => (x.hijos.length ? '' : String(x.textContent || ''))).join(' ');

// En el orden en que los manda el servidor (id descendente).
const PRODUCTOS = [
  { id: 6, name: 'Racor largo', sku: 'T20-1', price: 4, isActive: true },
  { id: 5, name: 'Tubo T20', description: 'de cobre', price: 9, isActive: true },
  { id: 4, name: 'Junta', supplierRef: 't20', price: 1, isActive: true },
  { id: 3, name: 'Codo', sku: 'T20', supplierRef: 'Roca 77/B', price: 2, isActive: true },
  { id: 2, name: 'Arandela', sku: null, supplierRef: null, price: 1, isActive: true },
  { id: 1, name: 'Sifón', sku: 'T20-VIEJO', price: 3, isActive: false },
];

const datos = (url) => {
  if (/\/admin\/merchant/.test(url)) return { id: 1, name: 'Taller', defaultCurrency: 'EUR', country: 'ES' };
  if (/\/admin\/products/.test(url)) return { ok: true, items: PRODUCTOS };
  if (/\/admin\/providers/.test(url)) return { ok: true, items: [] };
  return [];
};

/** Monta Productos con ese rol y devuelve `buscar(q)` → los nombres pintados, en su orden. */
async function montar(rol) {
  const b = cargarDashboard(RAIZ, { rol, datos });
  b.ctx.appMerchantId = 1;
  const v = await pintarVista(b, 'renderProductsView');
  await respirar();
  assert.equal(v.error, null, `🔴 CIEGO: Productos no monta: ${v.error && v.error.message}`);
  const buscador = todos(v.contenedor).find((x) => x.tagName === 'INPUT' && x.placeholder === 'Buscar producto…');
  assert.ok(buscador, '🔴 CIEGO: no encuentro el buscador de la lista');
  return async (q) => {
    buscador.value = q;
    buscador.disparar('input');
    await new Promise((r) => setTimeout(r, 320)); // la búsqueda espera 300 ms
    await respirar();
    return todos(v.contenedor).filter((x) => x.tagName === 'TR').map(texto)
      .map((t) => PRODUCTOS.find((p) => t.includes(p.name))?.name).filter(Boolean);
  };
}

const porElCodigo = (rol) => async () => {
  const buscar = await montar(rol);
  assert.equal((await buscar('')).length, PRODUCTOS.length, '🔴 CIEGO: sin buscar nada no están todos');
  for (const q of ['Roca 77/B', 'roca 77/b', 'ROCA', ' roca 7 ']) assert.deepEqual(await buscar(q), ['Codo'], `🔴 «${q}» no saca el producto`);
  assert.deepEqual(await buscar('t20-'), ['Racor largo', 'Sifón']);
  assert.deepEqual(await buscar('77/B'), [], 'el principio, no cualquier trozo: igual que en el buscador del presupuesto');
};
test('SCRUM-2184 · admin: por el código o la referencia, enteros o por el principio, sale el producto', porElCodigo('admin'));
test('SCRUM-2184 · tecnico: por el código o la referencia, enteros o por el principio, sale el producto', porElCodigo('tecnico'));

test('SCRUM-2184 · el código exacto sale el primero, luego la referencia exacta, y el resto sigue en su orden', async () => {
  const buscar = await montar('admin');
  assert.deepEqual(await buscar('T20'), ['Codo', 'Junta', 'Racor largo', 'Tubo T20', 'Sifón']);
});

test('SCRUM-2184 · buscar por nombre o descripción, y no buscar nada, dan lo mismo que antes', async () => {
  const buscar = await montar('admin');
  assert.deepEqual(await buscar('ar'), ['Racor largo', 'Arandela'].filter((n) => n.toLowerCase().includes('ar')));
  assert.deepEqual(await buscar('de cobre'), ['Tubo T20']);
  assert.deepEqual(await buscar(''), PRODUCTOS.map((p) => p.name));
  // Un producto sin código no casa con la palabra «null».
  assert.deepEqual(await buscar('null'), []);
});
