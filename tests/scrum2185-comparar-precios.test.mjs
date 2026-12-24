// tests/scrum2185-comparar-precios.test.mjs — SCRUM-2185
//
// Al volver a importar una tarifa: qué productos del catálogo casan con el archivo y qué precio cambiaría.
// Ante la duda no se propone nada. Aquí se mira la comparación, que no escribe; la escritura y el deshacer
// van contra Postgres en `scrum2185-actualizar-precios-en-base.test.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepararImportacion } from '../dist/modules/system/domain/importadorCatalogo/peticion.js';
import { fichaDeProductos } from '../dist/modules/system/domain/importadorCatalogo/productos.js';
import { fichaDeActualizacion, compararConCatalogo } from '../dist/modules/system/domain/importadorCatalogo/compararPrecios.js';
import { xlsxDe } from './_xlsx-de-prueba.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // dos productos que encajan: se quedaría con el primero
    fichero: 'src/modules/system/domain/importadorCatalogo/compararPrecios.ts',
    de: 'if (candidatos.size > 1) {',
    a: 'if (candidatos.size > 99) {',
    cae: 'ante la duda no se toca: dos candidatos, o dos filas al mismo producto',
  },
  { // dos filas al mismo producto: ganaría una cualquiera
    fichero: 'src/modules/system/domain/importadorCatalogo/compararPrecios.ts',
    de: 'if ((veces.get(c.producto.id) ?? 0) > 1) {',
    a: 'if ((veces.get(c.producto.id) ?? 0) > 99) {',
    cae: 'ante la duda no se toca: dos candidatos, o dos filas al mismo producto',
  },
  { // sin contestar qué es el precio, propondría cambios
    fichero: 'src/modules/system/domain/importadorCatalogo/compararPrecios.ts',
    de: 'const falta = preguntaPrecio && precioEs === null;',
    a: 'const falta = false; void preguntaPrecio;',
    cae: 'sin contestar qué es el precio no se propone ningún cambio',
  },
  { // la columna «Coste» manda sobre el precio que «yo pago»
    fichero: 'src/modules/system/domain/importadorCatalogo/compararPrecios.ts',
    de: "const costeDelPrecio = precioEs === 'coste' && !hay('coste');",
    a: "const costeDelPrecio = precioEs === 'coste';",
    cae: 'con «Precio» y «Coste», «Lo que yo pago» no pisa la columna «Coste»',
  },
];

const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const P = (id, name, price, cost = null, resto = {}) => ({ id, name, price, cost, sku: null, supplierRef: null, ...resto });

async function comparar(texto, catalogo, precioEs = null, cuerpo = {}) {
  const fichero = Buffer.isBuffer(texto) ? texto.toString('base64') : b64(texto);
  const p = await prepararImportacion({ fichero, ...cuerpo }, fichaDeActualizacion, 'analizar', fichaDeProductos);
  assert.equal(p.ok, true, JSON.stringify(p));
  return { plan: p.plan, ...compararConCatalogo(p.plan, catalogo, precioEs) };
}
const ids = (r) => r.productos.map((p) => p.id);

test('casa por código, por referencia del proveedor o por nombre, sin mirar mayúsculas ni espacios', async () => {
  const cat = [
    P(1, 'Grifo viejo', 10, null, { sku: 'g 01' }),
    P(2, 'Tubo', 10, null, { supplierRef: 'PRV-9' }),
    P(3, 'Válvula  de bola', 10),
    P(4, 'Otra cosa', 10, null, { sku: 'ZZ' }),
  ];
  const r = await comparar('Código;Ref. proveedor;Nombre;Precio\nG-01;;Nada;12\nG01;;Grifo nuevo;12\n;prv-9;Tubo 16;12\n;;VALVULA DE BOLA;12', cat, 'venta');
  assert.deepEqual(ids(r), [1, 2, 3], '«G-01» no es «G01»: el guion cuenta');
  assert.deepEqual(r.productos.map((p) => p.avisos), [['nombre_distinto'], ['nombre_distinto'], []]);
  assert.equal(r.productos[0].nombre, 'Grifo viejo');
  assert.equal(r.productos[0].nombreEnArchivo, 'Grifo nuevo');
  assert.equal(r.emparejados, 3);
  assert.equal(r.nuevos, 1);
  assert.deepEqual(r.filasQueYaEstan, [3, 4, 5]);
});

test('ante la duda no se toca: dos candidatos, o dos filas al mismo producto', async () => {
  const cat = [
    P(1, 'Codo', 10, null, { sku: 'A' }), P(2, 'Te', 10, null, { sku: 'a' }),
    P(3, 'Llave', 10, null, { sku: 'L' }), P(4, 'Sifón', 10),
    P(5, 'Manguito', 10, null, { sku: 'M' }),
  ];
  const r = await comparar('Código;Nombre;Precio\nA;Nuevo;12\nL;Sifón;12\nM;Manguito;12\nM;Manguito largo;13', cat, 'venta');
  assert.deepEqual(r.productos, []);
  assert.deepEqual(r.noTocados.map((n) => [n.fila, n.motivo]), [
    [2, 'varios_candidatos'], [3, 'varios_candidatos'], [4, 'repetido_en_el_fichero'], [5, 'repetido_en_el_fichero'],
  ]);
});

test('sin contestar qué es el precio no se propone ningún cambio', async () => {
  const cat = [P(1, 'Codo', 10, 5)];
  const sin = await comparar('Nombre;Precio\nCodo;12', cat);
  assert.deepEqual([sin.preguntaPrecio, sin.precioEs, sin.emparejados, sin.productos], [true, null, 1, []]);
  const conCoste = await comparar('Nombre;Precio;Coste\nCodo;12;6', cat);
  assert.deepEqual([conCoste.preguntaPrecio, conCoste.productos], [true, []], 'tampoco el coste, aunque venga en su columna');
  const venta = await comparar('Nombre;Precio\nCodo;12', cat, 'venta');
  assert.deepEqual([venta.productos[0].antes, venta.productos[0].despues], [{ precio: 10, coste: 5 }, { precio: 12, coste: 5 }]);
  const pago = await comparar('Nombre;Precio\nCodo;6', cat, 'coste');
  assert.deepEqual(pago.productos[0].despues, { precio: 10, coste: 6 }, 'lo que yo pago cambia el coste, no lo que cobro');
});

test('con «Precio» y «Coste», «Lo que yo pago» no pisa la columna «Coste»', async () => {
  const cat = [P(1, 'Codo', 10, 5)];
  const venta = await comparar('Nombre;Precio;Coste\nCodo;12;6', cat, 'venta');
  assert.deepEqual(venta.productos[0].despues, { precio: 12, coste: 6 });
  const pago = await comparar('Nombre;Precio;Coste\nCodo;12;6', cat, 'coste');
  assert.deepEqual(pago.productos[0].despues, { precio: 10, coste: 6 });
});

test('un archivo solo con el coste sirve para actualizar, y no pregunta por el precio', async () => {
  const cat = [P(1, 'Codo', 10, 5), P(2, 'Te', 10)];
  const r = await comparar('Nombre;Coste\nCodo;6\nTe;4\nNuevo;3', cat);
  assert.equal(r.preguntaPrecio, false);
  assert.deepEqual(r.productos.map((p) => p.despues), [{ precio: 10, coste: 6 }, { precio: 10, coste: 4 }]);
  assert.equal(r.nuevos, 1);
  const alta = await prepararImportacion({ fichero: b64('Nombre;Coste\nCodo;6'), huella: null }, fichaDeProductos, 'analizar');
  assert.equal(alta.plan.recuento.importar, 0, 'el alta sigue sin crear nada sin precio de venta');
});

test('una celda vacía no borra, lo que no cambia solo se cuenta, y lo raro se marca', async () => {
  const cat = [P(1, 'Codo', 10, 5), P(2, 'Te', 10, 5), P(3, 'Llave', 10, 5), P(4, 'Sifón', 10, 9)];
  const r = await comparar('Nombre;Precio;Coste\nCodo;12;\nTe;10;5\nLlave;15,01;5\nSifón;8;9', cat, 'venta');
  assert.deepEqual(r.productos.map((p) => [p.id, p.despues.precio, p.despues.coste, p.avisos]), [
    [1, 12, 5, []], [3, 15.01, 5, ['cambio_grande']], [4, 8, 9, ['bajo_coste']],
  ]);
  assert.equal(r.sinCambios, 1);
  const mitad = await comparar('Nombre;Precio\nCodo;15', cat, 'venta');
  assert.deepEqual(mitad.productos[0].avisos, [], 'justo la mitad no es más de la mitad');
});

test('el precio con IVA se guarda sin él, y lo que no se entiende no cambia nada', async () => {
  const cat = [P(1, 'Codo', 10, 5), P(2, 'Te', 10, 5)];
  const r = await comparar('Nombre;Precio con IVA\nCodo;24,20\nTe;consultar', cat, 'venta', { iva: 0.21 });
  assert.deepEqual(r.productos.map((p) => [p.id, p.despues.precio]), [[1, 20]]);
  assert.equal(r.plan.filas[2].motivo, 'precio_no_es_importe');
});

test('en un libro se lee la misma hoja que al importar; si ninguna sirve para altas, la que traiga el coste', async () => {
  const costes = [['Nombre', 'Coste'], ['Codo', '6']];
  const precios = [['Nombre', 'Precio'], ['Codo', '12']];
  const portada = [['Tarifa 2027']];
  const cat = [P(1, 'Codo', 10, 5)];
  const libro = (hojas) => xlsxDe(...hojas.map((h) => h.map((celdas, i) => [i + 1, celdas])));
  const dos = await comparar(await libro([portada, costes, precios]), cat, 'venta');
  assert.deepEqual(dos.productos[0].despues, { precio: 12, coste: 5 });
  const una = await comparar(await libro([portada, costes]), cat);
  assert.deepEqual(una.productos[0].despues, { precio: 10, coste: 6 });
});
