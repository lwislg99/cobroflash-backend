// tests/scrum2099-importador-avisos-vista-previa.test.mjs — SCRUM-2099 (parte del servidor)
//
// La vista previa necesita dos datos que el motor ya sabía y no decía: QUÉ hoja de un libro ha leído (y cuántas
// tiene) y si una columna de «activo» se lee AL REVÉS («Descatalogado: Sí» = no activo, SCRUM-2096). Solo se AÑADEN
// campos: lo que se importa no cambia, y eso también se mide aquí (mismas filas y mismos datos que el libro de una
// sola hoja). La lista de palabras al revés sigue en UN sitio, `productos.ts`. Todo sintético.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { xlsxDe } from './_xlsx-de-prueba.mjs';

const require_ = createRequire(new URL('../package.json', import.meta.url));
const M = require_('./dist/modules/system/domain/importadorClientes/motor.js');
const { prepararImportacion } = require_('./dist/modules/system/domain/importadorCatalogo/peticion.js');
const { fichaDeProductos } = require_('./dist/modules/system/domain/importadorCatalogo/productos.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // La hoja que se dice no es la que se ha leído.
    fichero: 'src/modules/system/domain/importadorClientes/motor.ts',
    de: 'if (sirve(h)) return { filas: h, indice: i };',
    a: 'if (sirve(h)) return { filas: h, indice: 0 };',
    cae: 'SCRUM-2099 · ① el plan dice la hoja que se ha leído y cuántas tiene el libro (xlsx)',
  },
  { // La columna al revés deja de marcarse.
    fichero: 'src/modules/system/domain/importadorCatalogo/motor.ts',
    de: 'alReves: ficha.alReves?.(normalizarCabecera(titulos[j] ?? \'\')) ?? false',
    a: 'alReves: false',
    cae: 'SCRUM-2099 · ② la columna «Descatalogado» va marcada al revés; «Activo», no',
  },
];

// `xlsxDe` pide [número de fila, celdas], como en scrum2096.
const filas = (...fs) => fs.map((f, i) => [i + 1, f]);
const PORTADA = filas(['Copia de seguridad'], ['Fecha', '12/11/2026'], ['Hecha por', 'Oficina']);
const HOJA_CLIENTES = filas(['Nombre', 'Teléfono', 'Email'], ['Ana Gómez', '600 000 101', 'ana@example.com'], ['Luis Pardo', '600 000 102', 'luis@example.com']);
const b64 = (bytes) => Buffer.from(bytes).toString('base64');
const clientes = async (bytes) => M.analizar(await M.leerFichero(Buffer.from(bytes)), {});

test('SCRUM-2099 · ① el plan dice la hoja que se ha leído y cuántas tiene el libro (xlsx)', async () => {
  const p = await clientes(await xlsxDe(PORTADA, HOJA_CLIENTES, filas(['Otra'], ['x'])));
  assert.deepEqual(p.hoja, { nombre: 'Hoja2', total: 3 });
  const una = await clientes(await xlsxDe(HOJA_CLIENTES));
  assert.deepEqual(una.hoja, { nombre: 'Hoja1', total: 1 });
  // CONTROL: lo que se importa es lo mismo que con la hoja sola.
  assert.deepEqual(p.filas, una.filas);
  assert.deepEqual(p.recuento, una.recuento);
});

test('SCRUM-2099 · ① un CSV no es un libro: sin hoja', async () => {
  const p = await clientes(Buffer.from('Nombre;Teléfono\nAna;600000101\n', 'utf8'));
  assert.equal(p.hoja, null);
});

test('SCRUM-2099 · ① productos y proveedores también llevan la hoja', async () => {
  const tarifa = filas(['Nombre', 'Precio sin IVA'], ['Tubo', 3], ['Codo', 2]);
  const r = await prepararImportacion({ fichero: b64(await xlsxDe(PORTADA, tarifa)) }, fichaDeProductos, 'analizar');
  assert.ok(r.ok, `CONTROL: ${r.error}`);
  assert.deepEqual(r.plan.hoja, { nombre: 'Hoja2', total: 2 });
  const sola = await prepararImportacion({ fichero: b64(await xlsxDe(tarifa)) }, fichaDeProductos, 'analizar');
  assert.deepEqual(r.plan.filas, sola.plan.filas, 'lo que se importa no cambia');
});

test('SCRUM-2099 · ② la columna «Descatalogado» va marcada al revés; «Activo», no', async () => {
  const csv = (t) => b64(Buffer.from(`Nombre;Precio sin IVA;${t}\nTubo;3;Sí\nCodo;2;No\n`, 'utf8'));
  const al = await prepararImportacion({ fichero: csv('Descatalogado') }, fichaDeProductos, 'analizar');
  const ok = await prepararImportacion({ fichero: csv('Activo') }, fichaDeProductos, 'analizar');
  assert.ok(al.ok && ok.ok);
  assert.deepEqual(al.plan.columnas.map((c) => c.alReves), [false, false, true]);
  assert.deepEqual(ok.plan.columnas.map((c) => c.alReves), [false, false, false]);
  // CONTROL: el dato entra como ya entraba (SCRUM-2096): «Sí» debajo de «Descatalogado» es NO activo.
  assert.deepEqual(al.plan.filas.filter((f) => f.estado === 'importar').map((f) => f.datos.isActive), [false, true]);
});
