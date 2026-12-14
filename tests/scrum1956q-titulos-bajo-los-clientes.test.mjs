// SCRUM-1956q (S1) · UNA FILA POR DEBAJO DE LOS CLIENTES NO ES LA FILA DE TÍTULOS.
//
// Encargo del orquestador (11-dic-2026): H6a bajó con 1956n y nadie lo había explicado; H6 está GASTADO para idiomas
// y no se abre. Con la técnica del invariante de 1956n (`docs/master/evidencias/SCRUM-1956/comparar-motores.mjs`,
// población «q»: 2.000 ficheros generados con los títulos de `cabecerasOtrosIdiomas.ts` mezclados con castellano),
// comparando el motor de antes de 1956n con el de `main` sobre los MISMOS ficheros, sale este caso, que empeora:
// un fichero SIN títulos, con columnas de tipo y etiqueta de agenda («Customer», «Mobile»), en el que una fila de
// cliente sin teléfono ni correo (ningún DATO) trae dos palabras que desde 1956n son exactas. El primer pase de
// `detectarCabecera` la toma por la fila de títulos aunque tenga clientes ENCIMA: las de encima se ignoran como
// «antes de la cabecera» y las de debajo entran con «Customer» de nombre (5 sobrantes, y la edición que más da vale
// menos). Antes de 1956n «Customer» no era exacta y no pasaba.
//
// Los pases 2 (1956j ③) y 3 (1956m ②) ya exigían que los títulos vayan ANTES que los datos. El pase 1 solo miraba la
// fila. La regla: una fila con DOS filas de cliente o más encima (con un DATO y dos celdas escritas o más) no es la de
// títulos. Dos, y no una, para que unas señas del que exporta encima de los títulos («Exportado por;soporte@…») no los
// tapen. MI LECTURA: el mecanismo encaja con lo que se ve de H6a (sobrante +1, la edición vale menos); sin abrir H6
// no lo confirmo.
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos: correos @example.com, teléfonos del rango
// imposible (`0…`, SCRUM-262) y NIF con su letra bien calculada.

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerFichero, analizar, planConMapeo } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // sin la regla: lo de 1956n (una fila sin datos con dos valores repetidos vale como títulos).
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'const bajoDatos = conDatosEncima >= 2;', a: 'const bajoDatos = false;',
    cae: 'SCRUM-1956q · sin títulos, una fila de cliente con «Customer» y «Mobile» no es la de títulos',
  },
  { // sin mirar si se repite: toda palabra exacta cuenta, también la de debajo de los clientes.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: '!(bajoDatos && repetida(c, j))', a: 'true',
    cae: 'SCRUM-1956q · sin títulos, una fila de cliente con «Customer» y «Mobile» no es la de títulos',
  },
  { // con UNA fila de datos basta: una línea de señas encima de unos títulos que se repiten en un salto de página
    // los deja sin fila de títulos.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'const bajoDatos = conDatosEncima >= 2;', a: 'const bajoDatos = conDatosEncima >= 1;',
    cae: 'SCRUM-1956q · CONTROL: los títulos de verdad se siguen encontrando',
  },
  { // siempre: la fila de títulos de arriba, repetida en un salto de página, deja de contar.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'const bajoDatos = conDatosEncima >= 2;', a: 'const bajoDatos = true;',
    cae: 'SCRUM-1956q · CONTROL: los títulos de verdad se siguen encontrando',
  },
];

const LETRAS = 'TRWAGMYFPDXBNJZSQVHLCKE';
const dni = (n) => `${String(n).padStart(8, '0')}${LETRAS[n % 23]}`;
const tabla = (lineas) => leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
const plan = async (lineas) => analizar(await tabla(lineas), { cerebro: crearCerebro() });
const nombres = (p) => p.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente.name);

test('SCRUM-1956q · sin títulos, una fila de cliente con «Customer» y «Mobile» no es la de títulos', async () => {
  const lineas = [
    `Ana Gómez Ruiz;${dni(55000001)};28001;Alcalá;España;;Customer;Mobile`,
    `Eva Martín;${dni(55000002)};04001;Níjar;España;;Supplier;Mobile`,
    'Luis Pardo Gil;;08001;Getafe;España;;Customer;Home',
    'Marta Vidal;;;;España;;Customer;Mobile',
    'Jon Etxeberria;;20001;Donostia;España;Gerente;Customer;Mobile',
    `Rita Sousa;${dni(55000006)};;Braga;España;;Customer;Home`,
  ];
  const p = await plan(lineas);
  assert.equal(p.mapeo.filaCabecera, null, 'no hay fila de títulos: la 4 es la de Marta Vidal');
  assert.deepEqual(p.filas.filter((f) => f.motivo === 'cabecera' || f.motivo === 'antes_de_cabecera').map((f) => f.fila), []);
  assert.ok(!nombres(p).includes('Customer'), '«Customer» no es el nombre de nadie');
  // Con UNA edición (la columna 0 es el nombre) entran los cinco que traen un dato, como antes de 1956n; Marta Vidal,
  // que solo trae el nombre, sale a la vista con el motivo de siempre.
  const t = await tabla(lineas);
  const uno = planConMapeo(t, { ...p.mapeo, columnas: p.mapeo.columnas.map((r, j) => (j === 0 ? 'nombre' : r)) });
  assert.deepEqual(nombres(uno), ['Ana Gómez Ruiz', 'Eva Martín', 'Luis Pardo Gil', 'Jon Etxeberria', 'Rita Sousa']);
  assert.deepEqual([uno.filas[3].estado, uno.filas[3].motivo], ['rechazada', 'solo_nombre']);
});

test('SCRUM-1956q · CONTROL: los títulos de verdad se siguen encontrando', async () => {
  const datos = ['Ana Gómez;000550101;ana@example.com', 'Eva Martín;000550102;eva@example.com', 'Luis Pardo;000550103;luis@example.com'];
  // Arriba del todo.
  assert.equal((await plan(['Nombre;Teléfono;Email', ...datos])).mapeo.filaCabecera, 1);
  // Repetida más abajo (un salto de página): manda la de arriba, aunque sus títulos se repitan en su columna.
  const salto = await plan(['Nombre;Teléfono;Email', ...datos, 'Nombre;Teléfono;Email', 'Marta Vidal;000550104;marta@example.com']);
  assert.equal(salto.mapeo.filaCabecera, 1);
  assert.deepEqual(nombres(salto), ['Ana Gómez', 'Eva Martín', 'Luis Pardo', 'Marta Vidal']);
  // Lo mismo con una línea de señas del que exporta encima (UNA fila con un dato): no cambia nada.
  const senas = await plan(['soporte@example.com', 'Nombre;Teléfono;Email', ...datos, 'Nombre;Teléfono;Email', 'Marta Vidal;000550104;marta@example.com']);
  assert.equal(senas.mapeo.filaCabecera, 2);
  assert.deepEqual(nombres(senas), ['Ana Gómez', 'Eva Martín', 'Luis Pardo', 'Marta Vidal']);
  // Con clientes ENCIMA de la fila de títulos (SCRUM-1905, H3a): la fila de títulos se sigue encontrando.
  const encima = await plan([datos[0], datos[1], 'Nombre;Teléfono;Email', datos[2], 'Marta Vidal;000550104;marta@example.com']);
  assert.equal(encima.mapeo.filaCabecera, 3);
  // En otra lengua y con un título del listado encima (lo de 1956n sigue).
  const ca = await plan(['Llistat de clients', 'Nom;Telèfon;Correu electrònic', ...datos]);
  assert.equal(ca.mapeo.filaCabecera, 2);
  assert.deepEqual(ca.mapeo.columnas, ['nombre', 'telefono', 'correo']);
});
