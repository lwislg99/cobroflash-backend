// SCRUM-1956m (S1) · LA FILA DE TÍTULOS SE ENCUENTRA AUNQUE EL DICCIONARIO NO CONOZCA NINGUNO, SI ROTULA LOS DATOS.
//
// Diagnóstico de la tarea 2 (H6 ciego), SIN abrir el examen, con ficheros propios que imitan las formas del registro
// de 1956f («cabeceras en otros idiomas»): si ningún título es del diccionario ni una abreviatura muy clara (p. ej. en
// euskera, «Izena;Telefonoa;Posta elektronikoa»), no había fila de títulos. Esa fila se quedaba como una fila de
// DATOS, estropeaba el «todo el contenido a favor» que se exige a una columna sin título y NO se decidía ninguna
// columna: 0 puntos sin editar y 0 con una edición. Medido el 11-dic sobre `4d60922b4`.
//
// La regla (`cabeceraQueRotula`, `motor.ts`), solo si no la encuentra lo de antes (exactas, 1956j):
//   ① es la PRIMERA fila con dos celdas escritas o más (las de una celda, como el título del listado, se saltan);
//   ② ni ella ni ninguna de encima tiene un DATO (teléfono, correo, NIF o CP): si lo hay, no hay fila de títulos;
//   ③ debajo hay DOS columnas de datos o más (`validaComoDato`, por mayoría estricta);
//   ④ y la fila tiene algo escrito encima de TODAS ellas.
// No lee los títulos: solo dice DÓNDE están. Las columnas las sigue decidiendo el contenido (1956e); el nombre, la
// persona en la vista previa (ley ②). Ni estados ni textos nuevos: el motivo de la fila es el de siempre, `cabecera`.
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos: correos @example.com y teléfonos del rango
// imposible (`0…`, SCRUM-262), que el motor cuenta como fijo.

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerFichero, analizar, planConMapeo } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // sin la regla: lo de antes.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'return mejor ?? cabeceraAbreviada(filas) ?? cabeceraQueRotula(filas);',
    a: 'return mejor ?? cabeceraAbreviada(filas);',
    cae: 'SCRUM-1956m · unos títulos que el diccionario no conoce son la fila de títulos si rotulan los datos',
  },
  { // sin ②: una fila de datos encima no corta.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (f.some(esDato))\n            return null; // ②',
    a: 'if (false)\n            return null; // ②',
    cae: 'SCRUM-1956m · CONTROL: sin títulos, con un solo dato rotulado o con un hueco, no hay fila de títulos',
  },
  { // ③ con UNA columna de datos basta.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (deDatos.length < 2', a: 'if (deDatos.length < 1',
    cae: 'SCRUM-1956m · CONTROL: sin títulos, con un solo dato rotulado o con un hueco, no hay fila de títulos',
  },
  { // sin ④: basta con rotular alguna.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: '!deDatos.every(', a: '!deDatos.some(',
    cae: 'SCRUM-1956m · CONTROL: sin títulos, con un solo dato rotulado o con un hueco, no hay fila de títulos',
  },
];

const leer = (lineas) => leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
const plan = async (tabla) => analizar(tabla, { cerebro: crearCerebro() });
const roles = (p) => p.columnas.map((c) => `${c.rol}/${c.origen}`);

const DATOS = [
  'Ana Gómez;000550101;ana@example.com;Alcalá',
  'Eva Martín;000550102;eva@example.com;Níjar',
  'Luis Pardo;000550103;luis@example.com;Getafe',
];

// SCRUM-1956n: hasta la decisión SCRUM-1656 c.23441 el ejemplo de «títulos que el diccionario no conoce» era euskera
// («Izena;Telefonoa;Posta elektronikoa;Herria»), y desde entonces el diccionario los conoce (lo mide
// tests/scrum1956n-titulos-en-otras-lenguas.test.mjs). Aquí van títulos que no están en ninguna lista: se mide lo mismo.
const DESCONOCIDOS = ['Quién', 'Llamar a', 'Escribir a', 'Dónde'];

test('SCRUM-1956m · unos títulos que el diccionario no conoce son la fila de títulos si rotulan los datos', async () => {
  const tabla = await leer(['Bezeroak', DESCONOCIDOS.join(';'), ...DATOS]);
  const p = await plan(tabla);
  assert.equal(p.mapeo.filaCabecera, 2, 'la fila 2 son los títulos (la 1, de una celda, es el título del listado)');
  assert.deepEqual(roles(p), ['ignorar/ninguno', 'telefono/contenido', 'correo/contenido', 'ignorar/ninguno'],
    'el contenido decide teléfono y correo; el nombre no se adivina');
  assert.deepEqual([p.filas[0].motivo, p.filas[1].motivo], ['titulo', 'cabecera']);

  // Con UNA edición (la columna del nombre) entran los tres, con su teléfono y su correo.
  const q = planConMapeo(tabla, { ...p.mapeo, columnas: ['nombre', ...p.mapeo.columnas.slice(1)] });
  const entran = q.filas.filter((f) => f.estado === 'importar').map((f) => [f.cliente.name, f.cliente.phone, f.cliente.email]);
  assert.deepEqual(entran, [
    ['Ana Gómez', '34000550101', 'ana@example.com'],
    ['Eva Martín', '34000550102', 'eva@example.com'],
    ['Luis Pardo', '34000550103', 'luis@example.com'],
  ]);

  // Con barras (la pieza 1 de 1956m), igual.
  const b = await plan(await leer([DESCONOCIDOS.join('|'), ...DATOS.map((l) => l.replaceAll(';', '|'))]));
  assert.equal(b.mapeo.filaCabecera, 1);
  assert.deepEqual(roles(b).slice(1, 3), ['telefono/contenido', 'correo/contenido']);
});

test('SCRUM-1956m · CONTROL: sin títulos, con un solo dato rotulado o con un hueco, no hay fila de títulos', async () => {
  const sinFila = async (lineas, por) => assert.equal((await plan(await leer(lineas))).mapeo.filaCabecera, null, por);
  // ② el fichero empieza por un cliente (con datos): no hay fila de títulos, como hasta hoy.
  await sinFila(DATOS, '② la primera fila trae datos');
  // ② un cliente SIN datos («Rosa Vidal;sin teléfono;sin correo;Toledo») a media lista: encima ya hay datos.
  await sinFila([DATOS[0], 'Rosa Vidal;sin teléfono;sin correo;Toledo', ...DATOS.slice(1)], '② con datos encima');
  // ③ una sola columna de datos debajo: «Pepe;Centro» encima de unos teléfonos no se distingue de un cliente.
  await sinFila(['Pepe Ruiz;Centro;Alcalá', 'Ana Gómez;000550101;Alcalá', 'Eva Martín;000550102;Níjar'], '③ un solo dato rotulado');
  // ④ el primer cliente no tiene teléfono (hueco encima de la columna de teléfonos): no rotula todas.
  await sinFila(['Rosa Vidal;;sin correo;Toledo', ...DATOS], '④ un hueco encima de una columna de datos');
  // Sin datos comprobables en ninguna parte: nada que rotular.
  await sinFila(['Quién;Dónde', 'Ana Gómez;Alcalá', 'Eva Martín;Níjar'], 'sin datos');
});
