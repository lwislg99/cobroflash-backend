// SCRUM-2037 (S1) · TÍTULOS RAROS Y ALGUNO VACÍO: LA FILA DE TÍTULOS SE ENCUENTRA, O AL MENOS NO TAPA LAS COLUMNAS.
//
// Los CSV del ticket («NOM.;xx;col1;») ya entraban en main desde SCRUM-1956s, pero solo porque «col1» es un título
// genérico. Con otro cualquiera («yy»), el título VACÍO encima de la columna del NIF tumbaba la condición ④ de
// `cabeceraQueRotula` (rotular TODAS las columnas de datos): sin fila de títulos, esa fila contaba como un cliente y su
// «xx» rompía el «todo el contenido a favor» de cada columna. Dos reglas:
//   · un hueco se perdona si la fila TITULA la columna del nombre («NOM.», «Nombre»): ningún cliente se llama así;
//   · si no hay forma de saberlo («yy;xx;;zz» es igual de raro que un cliente sin datos), la fila se queda como está, a
//     la vista de la persona, pero no impide que el contenido de debajo decida su columna.
// El motor sigue sin adivinar nombres. Datos sintéticos: @example.com y teléfonos del rango imposible (SCRUM-262).

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerFichero, analizar, planConMapeo } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';

const T_TITULOS = 'SCRUM-2037 · A, B y D: con un título vacío, la fila que titula el nombre es la de títulos';
const T_CONTENIDO = 'SCRUM-2037 · C: si no se sabe si la primera fila son títulos, las columnas las decide lo de debajo';
const T_CLIENTE = 'SCRUM-2037 · CONTROL: un primer cliente sin datos no se toma por la fila de títulos';
const T_NOTAS = 'SCRUM-2037 · CONTROL: solo se perdona la primera fila, y solo si no trae ningún dato';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // sin la primera regla: un hueco tumba la fila de títulos, como antes.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: '&& titulaElNombre(f, debajo)', a: '&& false',
    cae: 'SCRUM-2037 · A, B y D: con un título vacío, la fila que titula el nombre es la de títulos',
  },
  { // vale titular cualquier columna: «Local» se toma por un título.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "rolQueNombra(c) === 'nombre'", a: 'rolQueNombra(c) !== null',
    cae: 'SCRUM-2037 · CONTROL: un primer cliente sin datos no se toma por la fila de títulos',
  },
  { // un valor que se repite debajo cuenta como título.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: '&& !debajo.some((g) =>', a: '&& !debajo.slice(0, 0).some((g) =>',
    cae: 'SCRUM-2037 · CONTROL: un primer cliente sin datos no se toma por la fila de títulos',
  },
  { // sin la segunda regla.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'bajo.length >= 2', a: 'false',
    cae: 'SCRUM-2037 · C: si no se sabe si la primera fila son títulos, las columnas las decide lo de debajo',
  },
  { // basta con que case alguna celda de debajo.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'proporcion(bajo, r) === 1', a: 'proporcion(bajo, r) > 0',
    cae: 'SCRUM-2037 · CONTROL: solo se perdona la primera fila, y solo si no trae ningún dato',
  },
  { // se perdona también a una primera fila con datos.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'filas[i].some(esDato) ? null : i', a: 'false ? null : i',
    cae: 'SCRUM-2037 · CONTROL: solo se perdona la primera fila, y solo si no trae ningún dato',
  },
];

const leer = (lineas) => leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
const plan = async (lineas) => analizar(await leer(lineas), { cerebro: crearCerebro() });
const roles = (p) => p.columnas.map((c) => `${c.rol}/${c.origen}`);

const NIFS = ['00000001R', '00000002W', '00000003A', '00000004G', '00000005M'];
const filas = (tel) => NIFS.map((nif, i) => [`Cliente Prueba ${'ABCDE'[i]}`, `prueba-${i + 1}@example.com`, tel(i + 1), nif]);
const FIJOS = filas((n) => `00055010${n}`);
const CON_PREFIJO = filas((n) => `3401234560${n}`);
const csv = (titulos, datos, orden = [0, 1, 2, 3]) => [titulos, ...datos.map((f) => orden.map((k) => f[k]).join(';'))];
const CONTENIDO = ['correo/contenido', 'telefono/contenido', 'nif/contenido'];

const variantesABD = async (raro) => {
  for (const [variante, titulo, datos, origen] of [
    ['A', 'NOM.', FIJOS, 'abreviatura'],
    ['B', 'NOM.', CON_PREFIJO, 'abreviatura'],
    ['D', 'Nombre', CON_PREFIJO, 'diccionario'],
  ]) {
    const p = await plan(csv(`${titulo};xx;${raro};`, datos));
    assert.equal(p.mapeo.filaCabecera, 1, variante);
    assert.deepEqual(roles(p), [`nombre/${origen}`, ...CONTENIDO], variante);
    assert.deepEqual([p.recuento.importar, p.recuento.rechazadas, p.recuento.ignoradas], [5, 0, 1], variante);
  }
};

test(T_TITULOS, () => variantesABD('yy'));

test('SCRUM-2037 · los CSV tal cual los trae el ticket («col1», título genérico)', async () => {
  await variantesABD('col1');
  const c = await plan(csv('col1;xx;;zz', CON_PREFIJO, [2, 3, 1, 0]));
  assert.equal(c.mapeo.filaCabecera, 1);
  assert.deepEqual(roles(c), ['telefono/contenido', 'nif/contenido', 'correo/contenido', 'ignorar/ninguno']);
});

test(T_CONTENIDO, async () => {
  const lineas = csv('yy;xx;;zz', CON_PREFIJO, [2, 3, 1, 0]);
  const p = await plan(lineas);
  assert.equal(p.mapeo.filaCabecera, null, 'no se afirma que sea la fila de títulos');
  assert.deepEqual(roles(p), ['telefono/contenido', 'nif/contenido', 'correo/contenido', 'ignorar/ninguno'], 'el nombre no se adivina');
  assert.equal(p.recuento.ignoradas, 0, 'la fila dudosa sigue a la vista de la persona');
  // La persona dice cuál es el nombre y que la fila 1 son los títulos: entran los cinco.
  const q = planConMapeo(await leer(lineas), { filaCabecera: 1, columnas: [...p.mapeo.columnas.slice(0, 3), 'nombre'] });
  assert.equal(q.recuento.importar, 5);

  // Dos columnas que llenan el mismo campo compiten, como con títulos (SCRUM-1956e): no se elige ninguna.
  const dos = await plan(['aa;xx;yy;', ...FIJOS.map((f, i) => `${f[0]};${f[1]};otro-${i}@example.com;${f[3]}`)]);
  assert.deepEqual(dos.columnas.map((c) => c.rol), ['ignorar', 'ignorar', 'ignorar', 'nif']);
});

test('SCRUM-2037 · CONTROL: con dos títulos del diccionario todo sigue igual', async () => {
  for (const raro of ['col1', 'yy']) {
    const p = await plan(csv(`Nombre;xx;${raro};NIF`, FIJOS));
    assert.equal(p.mapeo.filaCabecera, 1);
    assert.deepEqual(roles(p), ['nombre/diccionario', 'correo/contenido', 'telefono/contenido', 'nif/diccionario']);
    assert.equal(p.recuento.importar, 5);
  }
});

test(T_CLIENTE, async () => {
  const DATOS = ['Ana Gómez;000550101;ana@example.com;Alcalá', 'Eva Martín;000550102;eva@example.com;Níjar', 'Luis Pardo;000550103;luis@example.com;Getafe'];
  for (const [primera, por] of [
    ['Rosa Vidal;;sin correo;Toledo', 'un cliente sin teléfono'],
    ['Rosa Vidal;;sin correo;Local', '«Local» abrevia localidad, pero no titula el nombre'],
  ]) {
    const p = await plan([primera, ...DATOS]);
    assert.equal(p.mapeo.filaCabecera, null, por);
    const q = planConMapeo(await leer([primera, ...DATOS]), { ...p.mapeo, columnas: ['nombre', ...p.mapeo.columnas.slice(1)] });
    assert.equal(q.filas[0].estado, 'rechazada', 'sin contacto no entra, pero sale a la vista y no como «cabecera»');
  }
  // «Customer» es un título de nombre, pero aquí es el valor de una columna de tipo: se repite debajo (SCRUM-1956q).
  const tipo = await plan(['Rosa Vidal;;sin correo;Customer', ...DATOS.map((d) => d.replace(/[^;]+$/, 'Customer'))]);
  assert.equal(tipo.mapeo.filaCabecera, null, 'un valor repetido no es un título');
});

test(T_NOTAS, async () => {
  // Otra celda que no casa, ya debajo: no es «todo el contenido a favor» (una nota no es nada).
  const nota = await plan(['aa;;zz', 'Ana;ana@example.com;000550197', 'Eva;eva@example.com;llamar tarde', 'Luis;luis@example.com;000550199', 'Mar;mar@example.com;000550198']);
  assert.equal(nota.columnas[2].rol, 'ignorar');
  // La primera fila trae un dato (su NIF): es un cliente y no se le perdona nada, como hasta hoy.
  const cliente = await plan(['Rosa;no tiene;00000001R', 'Ana;000550101;00000002W', 'Eva;000550102;00000003A']);
  assert.deepEqual(cliente.columnas.map((c) => c.rol), ['ignorar', 'ignorar', 'nif']);
});
