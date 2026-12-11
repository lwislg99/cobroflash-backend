// SCRUM-1956j (S1) · LA FILA DE TÍTULOS SE ENCUENTRA AUNQUE VENGA ABREVIADA, Y UNA FILA DE DATOS NO PASA POR ELLA.
//
// Hallazgo de 1956i: `detectarCabecera` exigía DOS cabeceras EXACTAS del diccionario. Un fichero
// «NOM.;TLF.;DOMIC.;POBL.» tiene una sola («tlf»): el motor no encontraba la fila de títulos, la trataba como un
// cliente más (rechazado) y no adivinaba nada. Medido el 11-dic sobre la punta de 1956i: 0 importados, 3 rechazados.
//
// La regla (`detectarCabecera`, `motor.ts`):
//   ① Primero, lo de siempre: la fila con más cabeceras EXACTAS (mínimo dos). Si la hay, manda y no se mira nada más.
//   ② Si no la hay, una fila es la de títulos si nombra DOS roles distintos o más, contando las exactas y las
//      abreviaturas MUY CLARAS de 1956i (`abreviaturaClara`, la misma definición, sin ampliarla), y además:
//   ③ ni ella ni ninguna fila de ENCIMA tiene un DATO (teléfono, correo, NIF o CP): una fila con datos es de un
//      cliente, y los títulos van antes que los datos (una fila sin datos a media lista no pasa);
//   ④ ROTULA datos: hay al menos una columna con una celda suya escrita y, debajo, celdas que por mayoría son datos
//      (sin eso, una fila de palabras sueltas en una lista sin datos no se distingue de los títulos).
//   Entre las que cumplen, la que nombra más roles; a igualdad, la primera.
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos: correos @example.com y teléfonos del rango
// imposible (`0…`, SCRUM-262), que el motor cuenta como fijo.

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerFichero, analizar } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  // SCRUM-1956m añade un tercer pase detrás (`?? cabeceraQueRotula(filas)`): las dos anclan en lo que queda delante.
  { // sin ②: no hay segundo pase (lo de antes).
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'return mejor ?? cabeceraAbreviada(filas) ??',
    a: 'return mejor ??',
    cae: 'SCRUM-1956j · «NOM.;TLF.;DOMIC.;POBL.» es la fila de títulos, y entran los clientes',
  },
  { // ② antes que ①: lo abreviado le gana a la fila con dos exactas.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'return mejor ?? cabeceraAbreviada(filas) ??',
    a: 'return cabeceraAbreviada(filas) ?? mejor ??',
    cae: 'SCRUM-1956j · ① la fila con dos exactas manda: lo de antes no cambia',
  },
  { // sin ③: una fila con un teléfono, o una a media lista, pasa por títulos.
    // SCRUM-1956l: `repiteLosTitulos` también escribe `if (f.some(esDato))`; el ancla lleva su `break` para ser única (SCRUM-1321).
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (f.some(esDato))\n            break;',
    a: 'if (false)\n            break;',
    cae: 'SCRUM-1956j · ③④ una fila de DATOS con nombres y pueblos que empiezan como un título no es la de títulos',
  },
  { // sin ④: una fila que no rotula ningún dato pasa por títulos.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (!rotulaDatos)',
    a: 'if (false)',
    cae: 'SCRUM-1956j · ③④ una fila de DATOS con nombres y pueblos que empiezan como un título no es la de títulos',
  },
  { // sin «roles DISTINTOS»: dos celdas del mismo rol cuentan dos.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'const p = roles.size;',
    a: 'const p = f.filter((c) => rolDeCabecera(c) ?? abreviaturaClara(c)).length;',
    cae: 'SCRUM-1956j · ② dos roles DISTINTOS: dos celdas del mismo rol no hacen una fila de títulos',
  },
];

const tablaDe = (lineas) => leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
const plan = async (lineas) => analizar(await tablaDe(lineas), { cerebro: crearCerebro() });
const roles = (p) => p.columnas.map((c) => `${c.rol}/${c.origen}`);
const importados = (p) => p.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente);

const ABREVIADA = [
  'NOM.;TLF.;DOMIC.;POBL.',
  'Ana Gómez;000550101;C/ Mayor 1;Alcalá',
  'Eva Martín;000550102;Avda. de la Paz 22;Níjar',
  'Luis Pardo;000550103;Plaza Real 3;Getafe',
];

test('SCRUM-1956j · «NOM.;TLF.;DOMIC.;POBL.» es la fila de títulos, y entran los clientes', async () => {
  const p = await plan(ABREVIADA);
  assert.equal(p.mapeo.filaCabecera, 1, 'la fila 1 son los títulos');
  assert.deepEqual(roles(p), ['nombre/abreviatura', 'telefono/diccionario', 'direccion/abreviatura', 'ciudad/abreviatura']);
  assert.equal(p.recuento.importar, 3, 'los tres clientes entran');
  assert.equal(p.recuento.rechazadas, 0, 'la fila de títulos ya no se rechaza como un cliente');
  const [ana] = importados(p);
  assert.deepEqual([ana.name, ana.billingAddress, ana.billingCity], ['Ana Gómez', 'C/ Mayor 1', 'Alcalá']);

  // Sin ninguna exacta, igual: «Nom;Domic;Pob» y, sobre los correos, un título que el motor no conoce («Correo-e»
  // no es una forma del diccionario ni una palabra sola); encima, el título del listado y una fila en blanco.
  const q = await plan([
    'Listado de clientes',
    '',
    'Nom;Domic;Pob;Correo-e',
    'Ana Gómez;C/ Mayor 1;Alcalá;ana@example.com',
    'Eva Martín;Avda. de la Paz 22;Níjar;eva@example.com',
  ]);
  assert.equal(q.mapeo.filaCabecera, 3);
  assert.deepEqual(roles(q).slice(0, 3), ['nombre/abreviatura', 'direccion/abreviatura', 'ciudad/abreviatura']);
  assert.equal(q.recuento.importar, 2);
});

test('SCRUM-1956j · ① la fila con dos exactas manda: lo de antes no cambia', async () => {
  // La fila 1 cumpliría la regla nueva, pero la 2 tiene dos exactas («Nombre», «Teléfono»): gana la 2, como hasta hoy.
  const p = await plan([
    'NOM.;TLF.;DOMIC.',
    'Nombre;Teléfono;Dirección',
    'Ana Gómez;000550101;C/ Mayor 1',
    'Eva Martín;000550102;Avda. de la Paz 22',
    'Luis Pardo;000550103;Plaza Real 3',
  ]);
  assert.equal(p.mapeo.filaCabecera, 2);
  assert.deepEqual(roles(p), ['nombre/diccionario', 'telefono/diccionario', 'direccion/diccionario']);
});

test('SCRUM-1956j · ③④ una fila de DATOS con nombres y pueblos que empiezan como un título no es la de títulos', async () => {
  // Las palabras de estas filas son lo que la regla adivinaría en un título: «Calle» (un apellido; exacta de
  // dirección), «Local» (localidad), «Dom» (domicilio), «Sur» (surname), «Pro» (provincia), «Mun» (municipio).
  // CONTROL: las tres palabras, solas, SÍ lo serían (si no, los casos de abajo no probarían nada).
  const control = await plan(['Calle;Local;Sur;Zona', 'Pepe;Centro;Norte;000550101', 'Rosa;Centro;Este;000550102']);
  assert.equal(control.mapeo.filaCabecera, 1, 'CONTROL: con datos debajo y nada encima, esas palabras sí hacen de títulos');

  // ③ la fila lleva un dato (un teléfono): es un cliente, aunque el resto empiece como un título.
  const p3 = await plan(['Calle;Local;Sur;000550101', 'Pepe;Centro;Norte;000550102', 'Rosa;Centro;Este;000550103']);
  assert.equal(p3.mapeo.filaCabecera, null, '③ una fila con un teléfono no es de títulos');

  // ③ a media lista, una fila SIN dato («sin teléfono» donde va el teléfono) con «Dom;Calle;Mun»: rotularía la
  // columna de teléfonos de debajo, pero encima hay un cliente con teléfono. Los títulos van antes que los datos.
  const p3b = await plan([
    'Ana Gómez;Mayor 1;Alcalá;000550101',
    'Dom;Calle;Mun;sin teléfono',
    'Eva Martín;Paz 22;Níjar;000550102',
    'Luis Pardo;Real 3;Getafe;000550103',
  ]);
  assert.equal(p3b.mapeo.filaCabecera, null, '③ una fila con datos ENCIMA no es de títulos');

  // ④ una lista SIN datos comprobables, solo palabras: «Dom;Local;Pro» no se distingue de un título.
  const p4 = await plan(['Dom;Local;Pro', 'Ana;Centro;Madrid', 'Eva;Norte;Almería']);
  assert.equal(p4.mapeo.filaCabecera, null, '④ sin datos que rotular, no hay fila de títulos');

  // ④ la primera fila es un cliente con el teléfono en BLANCO: no rotula la columna de teléfonos de debajo.
  const p4b = await plan(['Calle;Local;Sur;', 'Pepe;Centro;Norte;000550102', 'Rosa;Centro;Este;000550103']);
  assert.equal(p4b.mapeo.filaCabecera, null, '④ la celda sobre los datos está vacía: no los rotula');
});

test('SCRUM-1956j · ② dos roles DISTINTOS: dos celdas del mismo rol no hacen una fila de títulos', async () => {
  // «Pob» y «Pobl.» son las dos de ciudad: un rol. «Zona» no es nada. No llega a dos roles.
  const p = await plan(['Pob;Pobl.;Zona', 'Alcalá;Madrid;000550101', 'Níjar;Almería;000550102']);
  assert.equal(p.mapeo.filaCabecera, null);
  // CONTROL: con un segundo rol («Domic.»), sí.
  const q = await plan(['Pob;Domic.;Zona', 'Alcalá;C/ Mayor 1;000550101', 'Níjar;Paz 22;000550102']);
  assert.equal(q.mapeo.filaCabecera, 1);
});
