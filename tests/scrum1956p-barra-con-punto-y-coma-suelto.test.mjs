// SCRUM-1956p (S1) · UN «;» SUELTO EN UNA CELDA NO MANDA SOBRE EL SEPARADOR DE VERDAD.
//
// Hallazgo de 1956m («una barra con un `;` suelto en una celda sale en dos columnas: manda el `;`»), reproducido el
// 11-dic con ficheros propios sobre `main` (bc3aa187e): `elegirSeparador` (motor.ts) devolvía `;` en cuanto había UNO
// fuera de comillas, y un fichero con «|» y una nota «bajo; puerta 2» se partía por el `;`: cada fila en una columna,
// salvo la de la nota. Lo mismo con un tabulador o una coma de separador.
//
// La regla: `;` y tabulador siguen mandando (lo de antes), salvo que estén SUELTOS: en la mitad de las líneas escritas
// o menos, y la alternativa (la barra o la coma, elegida como en 1956m) en MÁS líneas que ellos. Un `;` de verdad está
// en (casi) todas las líneas, así que sigue ganando aunque haya comas o barras en todas.
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos: correos @example.com y teléfonos del rango
// imposible (`0…`, SCRUM-262), que el motor cuenta como fijo.

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerFichero, analizar } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // lo de antes: el `;` manda en cuanto aparece uno.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "if (fuera.includes(';') && !suelto(';'))", a: "if (fuera.includes(';'))",
    cae: 'SCRUM-1956p · una barra (o una coma) con un «;» suelto en una celda se lee por su separador',
  },
  { // lo de antes para el tabulador: un fichero con tabuladores y un `;` suelto vuelve a partirse por el `;`.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "if (fuera.includes('\\t') && !suelto('\\t'))", a: "if (fuera.includes('\\t') && false)",
    cae: 'SCRUM-1956p · una barra (o una coma) con un «;» suelto en una celda se lee por su separador',
  },
  { // sin la mitad: un `;` de verdad con una coma en TODAS las líneas (y un título con coma) pierde.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'enLineas(s) * 2 <= lineas.length && ', a: '',
    cae: 'SCRUM-1956p · CONTROL: un «;» de verdad sigue ganando',
  },
  { // sin el rival: un `;` de verdad con muchas líneas de notas encima (sin comas ni barras) pierde.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: ' && masLineas > enLineas(s)', a: '',
    cae: 'SCRUM-1956p · CONTROL: un «;» de verdad sigue ganando',
  },
  { // el rival solo con la barra o la coma: un fichero con tabuladores y un `;` suelto se parte por el `;`.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "[';', '\\t', otro]", a: "[';', otro]",
    cae: 'SCRUM-1956p · una barra (o una coma) con un «;» suelto en una celda se lee por su separador',
  },
];

const leer = (lineas) => leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
const plan = async (lineas) => analizar(await leer(lineas), { cerebro: crearCerebro() });
const importados = (p) => p.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente);

test('SCRUM-1956p · una barra (o una coma) con un «;» suelto en una celda se lee por su separador', async () => {
  const p = await plan([
    'Nombre|Teléfono|Email|Dirección|CP',
    'Ana Gómez|000550101|ana@example.com|C/ Mayor 1, bajo; puerta 2|28001',
    'Eva Martín|000550102|eva@example.com|Avda. de la Paz 22|04001',
    'Luis Pardo|000550103|luis@example.com|Plaza Real 3|08001',
  ]);
  assert.equal(p.ncol, 5, 'cinco columnas por la barra, no las del «;»');
  assert.equal(p.mapeo.filaCabecera, 1);
  assert.deepEqual(p.mapeo.columnas, ['nombre', 'telefono', 'correo', 'direccion', 'cp']);
  assert.equal(p.recuento.importar, 3);
  const [ana] = importados(p);
  assert.equal(ana.billingAddress, 'C/ Mayor 1, bajo; puerta 2', 'el «;» se queda dentro de su celda');

  // Lo mismo con coma (sin comillas, como sale de muchos programas) y con tabulador.
  const coma = await leer(['Nombre,Teléfono,Notas', 'Ana Gómez,000550101,llamar tarde; no festivos', 'Eva Martín,000550102,']);
  assert.deepEqual(coma.filas, [
    ['Nombre', 'Teléfono', 'Notas'],
    ['Ana Gómez', '000550101', 'llamar tarde; no festivos'],
    ['Eva Martín', '000550102', ''],
  ]);
  const tab = await leer(['Nombre\tTeléfono\tNotas', 'Ana Gómez\t000550101\tllamar tarde; no festivos', 'Eva Martín\t000550102\t']);
  assert.deepEqual(tab.filas[1], ['Ana Gómez', '000550101', 'llamar tarde; no festivos']);
});

test('SCRUM-1956p · CONTROL: un «;» de verdad sigue ganando', async () => {
  // Coma en MÁS líneas que el `;` (direcciones con coma y dos líneas de título con coma; 5 de 6 frente a 4 de 6),
  // pero el `;` está en más de la mitad: manda el `;`.
  const dir = await leer([
    'Listado de clientes, diciembre',
    'Generado el 11/12/2026, 18:00',
    'Nombre;Teléfono;Dirección',
    'Ana Gómez;000550101;C/ Mayor, 1',
    'Eva Martín;000550102;Avda. de la Paz, 22',
    'Luis Pardo;000550103;Plaza Real, 3',
  ]);
  assert.deepEqual(dir.filas[3], ['Ana Gómez', '000550101', 'C/ Mayor, 1']);
  // Barras en todas las líneas de datos (una nota con barras) y `;` en todas: manda el `;`.
  const barras = await leer(['Nombre;Teléfono;Notas', 'Ana Gómez;000550101;a|b|c', 'Eva Martín;000550102;d|e']);
  assert.deepEqual(barras.filas[1], ['Ana Gómez', '000550101', 'a|b|c']);
  // Muchas líneas de notas encima, sin comas ni barras: el `;` está en menos de la mitad, pero no hay otro
  // separador en más líneas que él; manda el `;`.
  const notas = await leer([
    'Exportado desde el programa de gestión',
    'Fecha 11/12/2026',
    'Usuario admin',
    'Página 1 de 1',
    'Nombre;Teléfono',
    'Ana Gómez;000550101',
  ]);
  assert.deepEqual(notas.filas[5], ['Ana Gómez', '000550101']);
  // Dos líneas, `;` en las dos y comas en las dos: manda el `;` (empate de líneas, lo de antes).
  const dos = await leer(['Nombre;Notas, varias', 'Ana Gómez;a, b']);
  assert.deepEqual(dos.filas, [['Nombre', 'Notas, varias'], ['Ana Gómez', 'a, b']]);
  // Un `;` entre comillas no cuenta (lo de antes): la coma manda.
  const com = await leer(['Nombre,Notas', '"Ana Gómez","a; b"']);
  assert.deepEqual(com.filas[1], ['Ana Gómez', 'a; b']);
  // Y el fichero entero de `;` con un tabulador suelto en una celda sigue siendo de `;`.
  const tabSuelto = await leer(['Nombre;Teléfono;Notas', 'Ana Gómez;000550101;a\tb', 'Eva Martín;000550102;']);
  assert.deepEqual(tabSuelto.filas[1], ['Ana Gómez', '000550101', 'a\tb']);
});
