// SCRUM-1956m (S1) · UN FICHERO SEPARADO POR BARRAS («|») SE LEE POR COLUMNAS.
//
// Diagnóstico de la tarea 2 (H6 ciego en 0/0 en un juego), hecho SIN abrir el examen, con ficheros propios que imitan
// las formas que describe el registro de 1956f («separadores que el banco no usa: coma con comillas, barra vertical»):
// `elegirSeparador` (motor.ts) solo conocía `;`, tabulador y coma. Un fichero con «|» salía como UNA columna, sin fila
// de títulos y con 0 puntos, y ninguna edición de la vista previa lo arreglaba (cambiar el rol de la única columna no
// la parte). Medido el 11-dic sobre la punta de 1956l: ncol 1, 0/56 sin editar y 0/56 con una edición.
//
// La regla: si no hay `;` ni tabulador fuera de comillas (lo de antes, que manda), el separador es la barra cuando
// fuera de comillas hay MÁS barras que comas; si no, la coma, como hasta hoy.
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos: correos @example.com y teléfonos del rango
// imposible (`0…`, SCRUM-262), que el motor cuenta como fijo.

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerFichero, analizar } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // sin la barra: lo de antes (todo a coma).
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "if (barras > comas)\n        return '|';",
    a: "if (false)\n        return '|';",
    cae: 'SCRUM-1956m · un fichero con «|» se lee por columnas, y entran los clientes',
  },
  { // la barra en cuanto aparece una: una coma-CSV con una barra en una nota se parte mal.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "if (barras > comas)\n        return '|';",
    a: "if (barras > 0)\n        return '|';",
    cae: 'SCRUM-1956m · CONTROL: lo de antes no cambia (punto y coma, tabulador, coma con barras dentro)',
  },
  { // un «nombre» sin letras ni cifras («--- ---») vuelve a valer como nombre.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (!/[\\p{L}\\p{N}]/u.test(cliente.name))', a: 'if (!cliente.name)',
    cae: 'SCRUM-1956m · un fichero con «|» se lee por columnas, y entran los clientes',
  },
];

const leer = (lineas) => leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
const plan = async (lineas) => analizar(await leer(lineas), { cerebro: crearCerebro() });
const importados = (p) => p.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente);

test('SCRUM-1956m · un fichero con «|» se lee por columnas, y entran los clientes', async () => {
  const p = await plan([
    'Nombre|Teléfono|Email|Dirección|CP',
    'Ana Gómez|000550101|ana@example.com|C/ Mayor 1, bajo|28001',
    'Eva Martín|000550102|eva@example.com|Avda. de la Paz 22|04001',
    'Luis Pardo|000550103|luis@example.com|Plaza Real 3|08001',
  ]);
  assert.equal(p.ncol, 5, 'cinco columnas, no una');
  assert.equal(p.mapeo.filaCabecera, 1);
  assert.deepEqual(p.mapeo.columnas, ['nombre', 'telefono', 'correo', 'direccion', 'cp']);
  assert.equal(p.recuento.importar, 3);
  const [ana] = importados(p);
  assert.deepEqual([ana.name, ana.email, ana.billingAddress, ana.billingPostalCode],
    ['Ana Gómez', 'ana@example.com', 'C/ Mayor 1, bajo', '28001'], 'la coma de una dirección no parte la celda');

  // Tabla copiada de un documento («| … |» con la fila separadora «|---|---|»): la separadora no es un cliente. Su
  // «nombre» no tiene ni una letra ni una cifra, así que sale `rechazada` con el motivo de siempre, `sin_nombre`
  // (antes de esta pieza no se veía: el fichero entero salía en una columna).
  const md = await plan([
    '| Nombre | Teléfono | Dirección |',
    '|---|---|---|',
    '| Ana Gómez | 000550101 | C/ Mayor 1 |',
    '| Eva Martín | 000550102 | Avda. de la Paz 22 |',
  ]);
  assert.deepEqual(importados(md).map((c) => c.name), ['Ana Gómez', 'Eva Martín'], 'la fila «|---|» no entra');
  assert.deepEqual([md.filas[1].estado, md.filas[1].motivo], ['rechazada', 'sin_nombre']);

  // Con comillas y una barra DENTRO de una celda entre comillas: la de dentro no cuenta.
  const t = await leer(['"Nombre"|"Notas"', '"Ana Gómez"|"llamar a|b"']);
  assert.deepEqual(t.filas, [['Nombre', 'Notas'], ['Ana Gómez', 'llamar a|b']]);
});

test('SCRUM-1956m · CONTROL: lo de antes no cambia (punto y coma, tabulador, coma con barras dentro)', async () => {
  // Coma con una barra en una nota: hay más comas que barras; sigue siendo coma.
  const coma = await leer(['Nombre,Teléfono,Notas', 'Ana Gómez,000550101,turno a|b', 'Eva Martín,000550102,']);
  assert.deepEqual(coma.filas[1], ['Ana Gómez', '000550101', 'turno a|b']);
  // Coma con varias barras en una sola nota: sigue mandando la cuenta (6 comas frente a 3 barras).
  const coma2 = await leer(['Nombre,Teléfono,Notas', 'Ana Gómez,000550101,a|b|c|d', 'Eva Martín,000550102,']);
  assert.equal(coma2.filas[0].length, 3);
  // Punto y coma con barras dentro: manda el punto y coma (lo de antes, primero).
  const pyc = await leer(['Nombre;Teléfono;Notas', 'Ana Gómez;000550101;a|b|c|d|e|f']);
  assert.deepEqual(pyc.filas[1], ['Ana Gómez', '000550101', 'a|b|c|d|e|f']);
  // Tabulador con barras dentro: manda el tabulador.
  const tab = await leer(['Nombre\tTeléfono\tNotas', 'Ana Gómez\t000550101\ta|b|c|d|e|f']);
  assert.deepEqual(tab.filas[1], ['Ana Gómez', '000550101', 'a|b|c|d|e|f']);
});
