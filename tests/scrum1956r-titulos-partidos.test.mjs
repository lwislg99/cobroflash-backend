// SCRUM-1956r (S1) · UNOS TÍTULOS PARTIDOS EN DOS FILAS SE LEEN COMO UNO.
//
// Punto ② del diagnóstico de 1956q (37 de 2.000 ficheros generados empeoraban con 1956n): cuando un título viene
// partido en dos filas («Dirección / electrónica», «Adreça / electrònica», «Enderezo / electrónico»), la primera mitad
// sola es la forma exacta de OTRO campo (dirección, en vez de correo) y la segunda fila entra como un cliente.
// Decisión del orquestador (SCRUM-1656 c.23457): dos filas de títulos seguidas se leen como UN título cuando su unión
// da un título conocido. La lista de títulos NO se toca para esquivarlo.
//
// La regla: la fila de debajo CONTINÚA la de títulos si más de la mitad de sus celdas escritas, unidas a la de encima,
// dan un título del diccionario EXACTO (`rolDeCabecera`, sin ampliarlo). Entonces las columnas se deciden con los
// títulos unidos, la de debajo sale con el motivo de siempre (`cabecera`), y si la elegida era la de debajo, la fila
// de títulos es la de encima. Ni estados ni textos nuevos.
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos: correos @example.com, teléfonos del rango
// imposible (`0…`, SCRUM-262).

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerFichero, analizar, planConMapeo } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // sin la regla: ninguna fila continúa a otra (lo de antes).
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'return unidas.length * 2 > escritas.length;', a: 'return false;',
    cae: 'SCRUM-1956r · «Adreça / electrònica» y «Enderezo / electrónico» son el correo, y la segunda fila no es un cliente',
  },
  { // con UNA celda que una basta: una fila de cliente con «móvil» debajo de «Teléfono» se toma por títulos.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'return unidas.length * 2 > escritas.length;', a: 'return unidas.length > 0;',
    cae: 'SCRUM-1956r · CONTROL: lo de antes no cambia',
  },
  { // unidas al revés («electrónica dirección»): no da ningún título.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'rolDeCabecera(`${arriba[j].trim()} ${abajo[j].trim()}`)', a: 'rolDeCabecera(`${abajo[j].trim()} ${arriba[j].trim()}`)',
    cae: 'SCRUM-1956r · «Adreça / electrònica» y «Enderezo / electrónico» son el correo, y la segunda fila no es un cliente',
  },
  { // si la elegida es la de debajo, se queda la de debajo: «Nombre y / apellidos» vuelve a ser «apellidos».
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    // SCRUM-2096: la condición también mira la cabecera en dos filas (`enDosFilas`); se quita entera, como antes.
    de: 'n >= 2 && (continuaLosTitulos(filas, n - 1) || enDosFilas(filas, n - 1)) ? n - 1 : n', a: 'n',
    cae: 'SCRUM-1956r · si se eligió la segunda mitad, la fila de títulos es la de encima',
  },
  { // la de debajo no se marca: entra como un cliente.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "if (filaCabecera != null && n === filaCabecera + 1 && (continuaLosTitulos(tabla.filas, filaCabecera) || enDosFilas(tabla.filas, filaCabecera)))", a: 'if (false)',
    cae: 'SCRUM-1956r · «Adreça / electrònica» y «Enderezo / electrónico» son el correo, y la segunda fila no es un cliente',
  },
  { // un trozo sin letras también une: la separadora «|---|» de una tabla se toma por títulos («Nombre ---» → nombre).
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: '&& /[\\p{L}\\p{N}]/u.test(abajo[j])', a: '',
    cae: 'SCRUM-1956r · CONTROL: lo de antes no cambia',
  },
];

const DATOS = [
  'Ana Gómez;000550101;ana@example.com;C/ Mayor 1',
  'Eva Martín;000550102;eva@example.com;Avda. de la Paz 22',
  'Luis Pardo;000550103;luis@example.com;Plaza Real 3',
];
const tabla = (lineas) => leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
const plan = async (lineas) => analizar(await tabla(lineas), { cerebro: crearCerebro() });
const importados = (p) => p.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente);

test('SCRUM-1956r · «Adreça / electrònica» y «Enderezo / electrónico» son el correo, y la segunda fila no es un cliente', async () => {
  for (const [arriba, abajo, unido] of [
    // En castellano, «Correo / electrónico»: «Dirección electrónica» NO está en el diccionario, y la lista no se toca.
    ['Nombre;Teléfono;Correo;Domicilio', ';;electrónico;', 'Correo electrónico'],
    ['Nom;Telèfon;Adreça;Carrer', ';;electrònica;', 'Adreça electrònica'],
    ['Nome;Teléfono;Enderezo;Rúa', ';móbil;electrónico;', 'Enderezo electrónico'],
  ]) {
    const p = await plan([arriba, abajo, ...DATOS]);
    assert.equal(p.mapeo.filaCabecera, 1, arriba);
    assert.deepEqual(p.mapeo.columnas, ['nombre', 'telefono', 'correo', 'direccion'], arriba);
    assert.equal(p.columnas[2].cabecera, unido, 'el título que se enseña es el unido');
    assert.deepEqual([p.filas[1].estado, p.filas[1].motivo], ['ignorada', 'cabecera'], 'la segunda fila no es un cliente');
    assert.deepEqual(importados(p).map((c) => [c.name, c.email, c.billingAddress]), [
      ['Ana Gómez', 'ana@example.com', 'C/ Mayor 1'],
      ['Eva Martín', 'eva@example.com', 'Avda. de la Paz 22'],
      ['Luis Pardo', 'luis@example.com', 'Plaza Real 3'],
    ], arriba);
    // Con el mapeo de la persona (la vista previa), lo mismo: la continuación sale de la tabla, no de la detección.
    const q = planConMapeo(await tabla([arriba, abajo, ...DATOS]), p.mapeo);
    assert.equal(q.columnas[2].cabecera, unido);
    assert.equal(q.filas[1].motivo, 'cabecera');
  }
});

test('SCRUM-1956r · si se eligió la segunda mitad, la fila de títulos es la de encima', async () => {
  // «Nombre y / apellidos», «Número de / teléfono», «Correo / electrónico», «Código / postal»: la de debajo sola trae
  // más exactas y se elegía ella; la de encima entraba como una fila más y la columna 0 era «apellidos».
  const p = await plan(['Nombre y;Número de;Correo;Código', 'apellidos;teléfono;electrónico;postal',
    'Ana Gómez;000550101;ana@example.com;28001', 'Eva Martín;000550102;eva@example.com;04001']);
  assert.equal(p.mapeo.filaCabecera, 1);
  assert.deepEqual(p.mapeo.columnas, ['nombre', 'telefono', 'correo', 'cp']);
  assert.deepEqual(p.filas.slice(0, 2).map((f) => f.motivo), ['cabecera', 'cabecera']);
  assert.deepEqual(importados(p).map((c) => c.name), ['Ana Gómez', 'Eva Martín']);
});

test('SCRUM-1956r · CONTROL: lo de antes no cambia', async () => {
  // Títulos de una fila y datos debajo.
  const una = await plan(['Nombre;Teléfono;Email;Dirección', ...DATOS]);
  assert.equal(una.mapeo.filaCabecera, 1);
  assert.equal(importados(una).length, 3);
  // Un cliente sin teléfono con «móvil» debajo de «Teléfono» (una celda de dos se une a un título): sigue siendo un
  // cliente, no una continuación.
  const movil = await plan(['Nombre;Teléfono;Email;Dirección', 'Marta Vidal;móvil;;', ...DATOS]);
  assert.equal(movil.filas[1].motivo === 'cabecera', false, 'Marta Vidal no es un título');
  assert.equal(movil.columnas[1].cabecera, 'Teléfono');
  // Una fila de títulos abreviada ENCIMA de la de títulos (1956l): sigue saliendo como `cabecera_repetida`.
  const doble = await plan(['NOM.;TLF.;E-mail;DOMIC.', 'Nombre;Teléfono;Email;Dirección', ...DATOS]);
  assert.equal(doble.mapeo.filaCabecera, 2);
  assert.equal(doble.filas[0].motivo, 'cabecera_repetida');
  // La fila separadora de una tabla con «|» (1956m) no es un trozo de título: sigue saliendo `rechazada: sin_nombre`.
  const md = await plan(['| Nombre | Teléfono | Dirección |', '|---|---|---|', '| Ana Gómez | 000550101 | C/ Mayor 1 |']);
  assert.deepEqual([md.filas[1].estado, md.filas[1].motivo], ['rechazada', 'sin_nombre']);
  // Una fila de grupo encima de los títulos: no se une (no da títulos conocidos).
  const grupo = await plan(['Persona;;Contacto;', 'Nombre;Teléfono;Email;Dirección', ...DATOS]);
  assert.equal(grupo.mapeo.filaCabecera, 2);
  assert.equal(grupo.columnas[0].cabecera, 'Nombre');
});
