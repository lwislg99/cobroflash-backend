// SCRUM-1956s (S1) · «COLUMNA1, COLUMNA2…» (O SIN TÍTULOS) Y EL NOMBRE CON EL TELÉFONO EN LA MISMA CELDA.
//
// Encargo del orquestador (17-dic-2026, versión 1.6). Medido antes de tocar nada, con el motor de 7cc9fbe02: «Columna1;
// Columna2» sobre «Ana Gómez 000550101;C/ Mayor 1» importaba 0 clientes de 3 (la fila de títulos contaba como un cliente
// y la columna se quedaba en `ignorar`), y con el título «Cliente» el cliente se llamaba «Ana Gómez 000550101», sin
// teléfono. Tres piezas en `motor.ts`:
//   ① una fila con un título GENÉRICO («Columna1», «Column 2», «Campo3») es la de títulos (`cabeceraGenerica`);
//   ② una columna de nombre saca de la celda el teléfono y el correo y deja el nombre limpio (`separarNombre`);
//   ③ una columna sin título, o con uno genérico, cuyas celdas traen por mayoría un texto Y un teléfono o un correo, es
//      la del nombre, si no hay otra que lo pueda ser (`columnaDeNombreConDatos`).
// Una columna de nombres A SECAS sin título sigue sin adivinarse (ley de SCRUM-1905: «un nombre, nunca»).
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos: correos @example.com, teléfonos del rango
// imposible (`0…`, SCRUM-262).

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerFichero, analizar, planConMapeo, telefonosDe } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // ① sin la fila genérica: «Columna1» vuelve a ser una fila de datos.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'detectarCabecera(filas) ?? cabeceraGenerica(filas)', a: 'detectarCabecera(filas)',
    cae: 'SCRUM-1956s · «Columna1;Columna2» con nombre y teléfono juntos: se importan todos, con su teléfono',
  },
  { // ② la celda del nombre no se separa.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'const junto = separa ? separarNombre(v) : null;', a: 'const junto = null;',
    cae: 'SCRUM-1956s · con título de nombre también se separan, y el teléfono de su columna manda',
  },
  { // ② se separa también encima de los títulos: «Exportado por soporte@…» entra como un cliente.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'const junto = separa ? separarNombre(v) : null;', a: 'const junto = separarNombre(v);',
    cae: 'SCRUM-1956s · con título de nombre también se separan, y el teléfono de su columna manda',
  },
  { // lo mismo, en un fichero sin fila de títulos.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: '!p.antesDeCabecera && i >= separaDesde', a: '!p.antesDeCabecera',
    cae: 'SCRUM-1956s · con título de nombre también se separan, y el teléfono de su columna manda',
  },
  { // ③ la columna no se decide.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'const j = columnaDeNombreConDatos(columnas, datosDe);', a: 'const j = null;',
    cae: 'SCRUM-1956s · «Columna1;Columna2» con nombre y teléfono juntos: se importan todos, con su teléfono',
  },
  { // ③ sin mirar lo que hay a la izquierda: «llamar al 000…» se toma por el nombre.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (columnas.some((c) => c.indice < j && esTextoSinDecidir(c, datosDe[c.indice])))', a: 'if (false)',
    cae: 'SCRUM-1956s · CONTROL: lo que no está claro no se adivina',
  },
  { // ③ también bajo un título que dice otra cosa («Comercial»).
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "c.cabecera === '' || esTituloGenerico(c.cabecera)", a: 'true',
    cae: 'SCRUM-1956s · CONTROL: lo que no está claro no se adivina',
  },
  { // la etiqueta («Tel:») se queda en el nombre.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'esEtiquetaDeDato(palabra, cola) ? MARCA : todo', a: 'todo',
    cae: 'SCRUM-1956s · separarNombre: el nombre limpio, y nada se pierde',
  },
  { // dos teléfonos pegados se pierden los dos (lo de antes).
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'return pegados.every((t) => t !== null) ? pegados : [];', a: 'return [];',
    cae: 'SCRUM-1956s · dos teléfonos pegados en la misma celda son dos',
  },
];

const tabla = (lineas) => leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
const plan = async (lineas) => analizar(await tabla(lineas), { cerebro: crearCerebro() });
const importados = (p) => p.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente);
const nombreYTel = (p) => importados(p).map((c) => [c.name, c.phone]);

const JUNTOS = ['Ana Gómez 000550101;C/ Mayor 1', 'Eva Martín 000 550 102;Plaza Real 3', 'Luis Pardo - 000550103;Avda. Sur 2'];
const ESPERADO = [['Ana Gómez', '34000550101'], ['Eva Martín', '34000550102'], ['Luis Pardo', '34000550103']];

test('SCRUM-1956s · «Columna1;Columna2» con nombre y teléfono juntos: se importan todos, con su teléfono', async () => {
  for (const titulos of ['Columna1;Columna2', 'Column1;Column2', 'Coluna 1;Coluna 2', 'COLUMNA A;COLUMNA B', 'Campo1;Campo2', 'Unnamed: 0;Unnamed: 1',
    // Excel, al convertir en tabla una hoja con un rótulo en A1, pone el rótulo de primer título y rellena el resto.
    'Listado de clientes;Columna1']) {
    const p = await plan([titulos, ...JUNTOS]);
    assert.equal(p.mapeo.filaCabecera, 1, titulos);
    assert.deepEqual([p.filas[0].estado, p.filas[0].motivo], ['ignorada', 'cabecera'], titulos);
    if (titulos.startsWith('Listado')) continue; // su columna 0 tiene un título que no es genérico: abajo, en el CONTROL
    assert.deepEqual([p.columnas[0].rol, p.columnas[0].origen], ['nombre', 'contenido'], titulos);
    assert.deepEqual(nombreYTel(p), ESPERADO, titulos);
    // Con el mapeo de la persona (lo que manda la vista previa al importar), lo mismo.
    const q = planConMapeo(await tabla([titulos, ...JUNTOS]), p.mapeo);
    assert.deepEqual(nombreYTel(q), ESPERADO, `${titulos} · planConMapeo`);
  }
  // Una sola columna.
  const una = await plan(['Columna1', ...JUNTOS.map((l) => l.split(';')[0])]);
  assert.equal(una.mapeo.filaCabecera, 1);
  assert.deepEqual(nombreYTel(una), ESPERADO);
});

test('SCRUM-1956s · sin títulos, con nombre y teléfono juntos: se importan todos', async () => {
  const dos = await plan(JUNTOS);
  assert.equal(dos.mapeo.filaCabecera, null);
  assert.deepEqual(nombreYTel(dos), ESPERADO);
  const una = await plan(JUNTOS.map((l) => l.split(';')[0]));
  assert.deepEqual(nombreYTel(una), ESPERADO);
  // Todo en una celda, correo incluido: antes la columna salía «correo» y el nombre y el teléfono se perdían.
  const todo = await plan(['Ana Gómez 000550101 ana@example.com', 'Eva Martín / eva@example.com / 000550102']);
  assert.deepEqual(importados(todo).map((c) => [c.name, c.phone, c.email]), [
    ['Ana Gómez', '34000550101', 'ana@example.com'], ['Eva Martín', '34000550102', 'eva@example.com']]);
});

test('SCRUM-1956s · los títulos genéricos ENCIMA de los de verdad no son un cliente', async () => {
  const p = await plan(['Columna1;Columna2;Columna3', 'Nombre;Teléfono;Dirección', 'Ana Gómez;000550101;C/ Mayor 1', 'Eva Martín;000550102;Plaza Real 3']);
  assert.equal(p.mapeo.filaCabecera, 2);
  assert.deepEqual([p.filas[0].estado, p.filas[0].motivo], ['ignorada', 'cabecera_repetida']);
  assert.deepEqual(nombreYTel(p), [['Ana Gómez', '34000550101'], ['Eva Martín', '34000550102']]);
});

test('SCRUM-1956s · con título de nombre también se separan, y el teléfono de su columna manda', async () => {
  for (const titulo of ['Cliente', 'Nombre', 'Nombre y teléfono', 'Cliente / Teléfono']) {
    const p = await plan([`${titulo};Dirección`, ...JUNTOS]);
    assert.deepEqual(p.mapeo, { filaCabecera: 1, columnas: ['nombre', 'direccion'] }, titulo);
    assert.deepEqual(nombreYTel(p), ESPERADO, titulo);
  }
  // Encima de los títulos, una línea de señas con un correo no es un cliente («Exportado por»).
  const senas = await plan(['Exportado por soporte@example.com', 'Cliente;Dirección', ...JUNTOS]);
  assert.deepEqual([senas.filas[0].estado, senas.filas[0].motivo], ['rechazada', 'solo_nombre']);
  assert.deepEqual(nombreYTel(senas), ESPERADO);
  // Lo mismo sin fila de títulos, cuando la persona dice cuál es el nombre.
  const sinTitulos = await tabla(['Exportado por soporte@example.com', 'Ana Gómez;000550101', 'Eva Martín;000550102']);
  const deLaPersona = planConMapeo(sinTitulos, { filaCabecera: null, columnas: ['nombre', 'telefono'] });
  assert.deepEqual(deLaPersona.filas.map((f) => f.motivo), ['solo_nombre', null, null]);
  // Con columna de teléfono, la suya manda; si el de la celda del nombre es otro, sale como duda, no se pierde.
  const p = await plan(['Nombre;Teléfono', 'Ana Gómez 000550101;000550101', 'Eva Martín 000550109;000550102']);
  assert.deepEqual(nombreYTel(p), [['Ana Gómez', '34000550101'], ['Eva Martín', '34000550102']]);
  assert.deepEqual(p.filas[1].dudas, []);
  assert.deepEqual(p.filas[2].dudas, [{ motivo: 'valor_de_mas', valor: '34000550109' }]);
});

// `separarNombre` es una pieza interna (SCRUM-411): se mide por `planConMapeo`, con la celda en la columna del nombre.
const fila = (celdas, columnas) => planConMapeo({ origen: 'csv', codificacion: null, filas: [celdas] }, { filaCabecera: null, columnas }).filas[0];

test('SCRUM-1956s · separarNombre: el nombre limpio, y nada se pierde', () => {
  const casos = [
    ['Ana Gómez 000550101', 'Ana Gómez'],
    ['000550101 Ana Gómez', 'Ana Gómez'],
    ['Ana Gómez (000550101)', 'Ana Gómez'],
    ['Ana Gómez (+34) 000 550 101', 'Ana Gómez'],
    ['Ana Gómez, Tel: 000550101', 'Ana Gómez'],
    ['Ana Gómez Tlf. 000550101', 'Ana Gómez'],
    ['Ana Gómez (tel. 000550101)', 'Ana Gómez'],
    ['Ana Gómez móvil 000550101', 'Ana Gómez'],
    ['Ana Gómez mo\u0301vil 000550101', 'Ana Gómez'], // la tilde descompuesta, como la escribe un Mac
    ['Ana Gómez MÓVIL: 000550101', 'Ana Gómez'],
    ['Ana Gómez E-mail: ana@example.com', 'Ana Gómez'],
    ['Ana Gómez\n000550101', 'Ana Gómez'],
    ['Ana Gómez / 000550101 / ana@example.com', 'Ana Gómez'],
    ['Ana Gómez <ana@example.com>', 'Ana Gómez'],
    // Lo que no es ni teléfono ni correo se queda: perderlo sería peor que dejarlo.
    ['Fontanería Sur S.L. 000550101', 'Fontanería Sur S.L.'],
    ['Tienda Móvil 000550101', 'Tienda Móvil'],
    ['Ana Gómez (portal 2) 000550101', 'Ana Gómez (portal 2)'],
    ['Ana Gómez (casa 000550101)', 'Ana Gómez (casa)'],
    ['Ana Gómez 000550101, Getafe', 'Ana Gómez, Getafe'],
    ['Rafael 000550101', 'Rafael'],
  ];
  for (const [celda, nombre] of casos) assert.equal(fila([celda], ['nombre']).cliente?.name, nombre, celda);
  // El número de la calle o el CP pegado al teléfono no es parte del teléfono (antes salía uno de 10 a 14 cifras).
  for (const [celda, nombre] of [['Comunidad Mayor 15 000550101', 'Comunidad Mayor 15'], ['Talleres 2000 000 550 101', 'Talleres 2000'],
    ['Ana Gómez 000550101 28001', 'Ana Gómez 28001']]) {
    const f = fila([celda], ['nombre']);
    assert.deepEqual([f.cliente?.name, f.cliente?.phone, f.dudas], [nombre, '34000550101', []], celda);
  }
  // Con el prefijo escrito, el número es entero.
  assert.equal(fila(['Rita +351 000 550 101'], ['nombre']).cliente?.phone, '351000550101');
  // Sin teléfono ni correo, o sin más que eso, no hay nada que separar.
  for (const celda of ['Ana Gómez', 'Talleres 2000', 'Comunidad Mayor 12345678', '000550101', 'ana@example.com', 'ES00 0000 0000 0000 0000 0000']) {
    const f = fila([celda, '000550999'], ['nombre', 'telefono']);
    assert.deepEqual([f.cliente?.name, f.cliente?.phone, f.cliente?.email, f.dudas], [celda, '34000550999', null, []], celda);
  }
});

test('SCRUM-1956s · dos teléfonos pegados en la misma celda son dos', async () => {
  assert.deepEqual(telefonosDe('000550101 000550102').map((t) => t.numero), ['34000550101', '34000550102']);
  assert.deepEqual(telefonosDe('000 55 01 01 - 000 55 01 02').map((t) => t.numero), ['34000550101', '34000550102']);
  // Una cifra larga que no se parte por un hueco entre dos teléfonos (una cuenta, una referencia) no es ninguno.
  assert.deepEqual(telefonosDe('000550101000550102'), []);
  assert.deepEqual(telefonosDe('0000 5501 0100 0550 10'), []);
  const p = await plan(['Nombre;Teléfono', 'Ana Gómez;000550101 - 000550102']);
  assert.deepEqual(nombreYTel(p), [['Ana Gómez', '34000550101']]);
  assert.deepEqual(p.filas[1].dudas, [{ motivo: 'valor_de_mas', valor: '34000550102' }]);
});

test('SCRUM-1956s · CONTROL: lo que no está claro no se adivina', async () => {
  const roles = async (l) => (await plan(l)).mapeo.columnas;
  // Nombres a secas, sin título: lo decide la persona, como hasta hoy.
  assert.deepEqual(await roles(['Columna1;Columna2', 'Ana Gómez;000550101', 'Eva Martín;000550102']), ['ignorar', 'telefono']);
  // Un texto sin decidir a la IZQUIERDA: puede ser el nombre, y lo de la derecha una nota.
  assert.deepEqual(await roles(['Columna1;Columna2', 'Ana Gómez;llamar al 000550101', 'Eva Martín;avisar al 000550102']), ['ignorar', 'ignorar']);
  // Una dirección con su teléfono lleva número: no es un nombre.
  assert.deepEqual(await roles(['Columna1;Columna2', 'C/ Mayor 1 000550101;a', 'Plaza Real 3 000550102;b']), ['ignorar', 'ignorar']);
  // Un título que dice OTRA cosa no se pisa.
  assert.deepEqual(await roles(['Comercial;Dirección;CP', 'Ana Gómez 000550101;C/ Mayor 1;28001', 'Eva Martín 000550102;Plaza Real 3;28002']), ['ignorar', 'direccion', 'cp']);
  assert.deepEqual(await roles(['Listado de clientes;Columna1', ...JUNTOS]), ['ignorar', 'ignorar']);
  // Ya hay columna de nombre, o hay dos candidatas: no se adivina.
  assert.deepEqual(await roles(['Columna1;Nombre;CP', 'Eva 000550102;Ana Gómez;28001', 'Luis 000550103;Marta Vidal;28002']), ['ignorar', 'nombre', 'cp']);
  assert.deepEqual(await roles(['Ana Gómez 000550101;Luis Pardo 000550103', 'Eva Martín 000550102;Marta Vidal 000550104']), ['ignorar', 'ignorar']);
  // Minoría (la mitad justa no basta).
  assert.deepEqual(await roles(['Columna1', 'Ana Gómez 000550101', 'Eva Martín']), ['ignorar']);
  // Una fila con datos no es la de títulos, aunque una celda diga «Columna1».
  assert.equal((await plan(['Ana Gómez 000550101;x', 'Columna1;Columna2', 'Eva Martín 000550102;y'])).mapeo.filaCabecera, null);
});
