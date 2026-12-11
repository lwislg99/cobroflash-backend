// SCRUM-1956 (S1) · CURAR EL MOTOR DEL IMPORTADOR DONDE EL BANCO LO CAZÓ.
//
// El banco de SCRUM-1949, desglosado por causa por la S3 (`tests/scrum1956-banco-por-causa.test.mjs`),
// dice dónde pierde puntos el motor REAL:
//   ① `fila:rechazada:nif_no_valido` — un NIF con la letra mal tumbaba la FILA entera: el cliente se
//      quedaba fuera con su nombre, su móvil y su correo. Ahora el NIF malo invalida EL CAMPO: la fila
//      entra sin NIF y con una duda `nif_no_valido` (columna y valor), igual que ya hacía el motor con
//      el CP raro (`cp_no_valido`). Ni estado nuevo ni motivo nuevo: el código de motivo ya existía.
//      Si el NIF era lo único que identificaba al cliente, la fila sale como `solo_nombre`, que es lo
//      que el motor ya decía de una fila sin teléfono, correo ni NIF.
//   ② `fila:rechazada:sin_nombre` (H4b) — la cabecera «NOMBRE PARTICULAR» no estaba en el diccionario y
//      la columna del nombre caía en `ignorar`. Se añade como forma EXACTA al diccionario cerrado: la ley
//      ① del motor («nada de se parece a») sigue en pie, y «NOMBRE COMUNIDAD» sigue sin decidirse.
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos.

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerFichero, analizar } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';
import { medirBanco } from './_banco-ia-importador.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // ① deshecho: el NIF malo vuelve a tumbar la fila entera.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    // SCRUM-1956m cambió la comprobación del nombre (sin letras ni cifras no es nombre): se ancla a la línea nueva.
    de: "if (!/[\\p{L}\\p{N}]/u.test(cliente.name))",
    a: "if (cliente.taxId === null && dudas.some((d) => d.motivo === 'nif_no_valido')) return { ...conDudas, estado: 'rechazada', motivo: 'nif_no_valido' };\n    if (!/[\\p{L}\\p{N}]/u.test(cliente.name))",
    cae: 'SCRUM-1956 · ① un NIF con la letra mal invalida EL CAMPO: la fila entra con su nombre y sus datos, sin NIF y con la duda',
  },
  { // ① a medias: el NIF malo se descarta, pero sin decirlo (sin la duda).
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "dudas.push({ motivo: 'nif_no_valido', columna: j, valor: v })",
    a: 'void 0',
    cae: 'SCRUM-1956 · ① un NIF con la letra mal invalida EL CAMPO: la fila entra con su nombre y sus datos, sin NIF y con la duda',
  },
  { // ② deshecho: «NOMBRE PARTICULAR» vuelve a caer en `ignorar`. Ancla: el literal de la forma en el diccionario,
    // sin coma ni vecino (SCRUM-1956i lo reescribió con su espacio y la normaliza al cargar; el orden de la lista
    // no la caduca). Solo caduca si la forma deja de estar, que es lo que esta mutación vigila.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "'nombre particular'",
    a: "'nombre particular (mutada)'",
    cae: 'SCRUM-1956 · ② la cabecera «NOMBRE PARTICULAR» es la columna del nombre (forma exacta del diccionario)',
  },
];

async function planDe(lineas) {
  const tabla = await leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
  return analizar(tabla, { cerebro: crearCerebro() });
}

const CABECERA = 'Nombre,Móvil,Email,NIF,Dirección,CP,Ciudad';

test('SCRUM-1956 · ① un NIF con la letra mal invalida EL CAMPO: la fila entra con su nombre y sus datos, sin NIF y con la duda', async () => {
  // 12345678A: la letra buena de 12345678 es la Z.
  // SCRUM-262: el teléfono va en el rango imposible (`0…`, el motor lo cuenta como fijo).
  const plan = await planDe([CABECERA, 'Eva Martín Gil,000445566,eva@example.com,12345678A,Calle Sol 3,46001,Valencia']);
  const f = plan.filas.find((x) => x.fila === 2);
  assert.equal(f.estado, 'importar', `la fila se rechazaba entera: ${f.estado}/${f.motivo}`);
  assert.equal(f.motivo, null);
  assert.deepEqual(f.cliente, {
    name: 'Eva Martín Gil', mobile: null, phone: '34000445566', email: 'eva@example.com', taxId: null,
    billingAddress: 'Calle Sol 3', billingPostalCode: '46001', billingCity: 'Valencia', billingProvince: null, notes: null,
  });
  assert.deepEqual(f.dudas, [{ motivo: 'nif_no_valido', columna: 3, valor: '12345678A' }], 'el NIF descartado se DICE, como el CP raro');
  assert.ok(!f.claves.some((k) => k.startsWith('nif:')), 'un NIF que no vale no es llave de idempotencia');
});

test('SCRUM-1956 · ① sin otra llave que el NIF malo, la fila es «solo_nombre» (el motivo que ya existía), no un estado nuevo', async () => {
  const plan = await planDe([CABECERA, 'Eva Martín Gil,,,12345678A,,,']);
  const f = plan.filas.find((x) => x.fila === 2);
  assert.equal(f.estado, 'rechazada');
  assert.equal(f.motivo, 'solo_nombre');
  assert.deepEqual(f.dudas, [{ motivo: 'nif_no_valido', columna: 3, valor: '12345678A' }]);
});

test('SCRUM-1956 · ① control: el NIF bueno se guarda normalizado y no deja duda; ninguna fila sale ya con motivo «nif_no_valido»', async () => {
  const plan = await planDe([CABECERA,
    'Ana Gómez Ruiz,612345678,ana@example.com,12345678z,Calle Mayor 1,28001,Madrid',
    'Eva Martín Gil,633445566,eva@example.com,12345678A,Calle Sol 3,46001,Valencia']);
  const ana = plan.filas.find((x) => x.fila === 2);
  assert.equal(ana.estado, 'importar');
  assert.equal(ana.cliente.taxId, '12345678Z');
  assert.deepEqual(ana.dudas, []);
  assert.ok(ana.claves.includes('nif:12345678Z'));
  assert.deepEqual(plan.filas.filter((x) => x.motivo === 'nif_no_valido').map((x) => x.fila), []);
  assert.deepEqual(plan.recuento, { entrada: 3, importar: 2, rechazadas: 0, ignoradas: 1 });
});

test('SCRUM-1956 · ② la cabecera «NOMBRE PARTICULAR» es la columna del nombre (forma exacta del diccionario)', async () => {
  const plan = await planDe(['NOMBRE PARTICULAR;MOVIL;EMAIL', 'Rosa Delgado Peña;612345678;rosa@example.com']);
  assert.equal(plan.columnas[0].rol, 'nombre');
  assert.equal(plan.columnas[0].origen, 'diccionario');
  const f = plan.filas.find((x) => x.fila === 2);
  assert.equal(f.estado, 'importar', `${f.estado}/${f.motivo}`);
  assert.equal(f.cliente.name, 'Rosa Delgado Peña');
});

test('SCRUM-1956 · ② control: la ley del diccionario CERRADO sigue en pie (ni prefijos ni parecidos)', async () => {
  // Dos cabeceras del diccionario (MOVIL, EMAIL) para que la fila 1 SEA la cabecera: con una sola, el
  // motor no la detecta y el caso mediría otra cosa.
  const plan = await planDe(['NOMBRE COMUNIDAD;NOMBRE PARTICULARES;TELEFONO PORTERO;MOVIL;EMAIL', 'CP Olmo 4;Rosa;934000111;612345678;rosa@example.com']);
  assert.equal(plan.mapeo.filaCabecera, 1, 'CONTROL: la fila 1 es la cabecera');
  assert.deepEqual(plan.columnas.map((c) => `${c.rol}/${c.origen}`), ['ignorar/ninguno', 'ignorar/ninguno', 'ignorar/ninguno', 'telefono/diccionario', 'correo/diccionario']);
});

test('SCRUM-1956 · ③ definición de hecho: en el banco de SCRUM-1949, H4a y H4b SUBEN (tal cual, sin tocar nada y con la cinta)', async () => {
  // Las cifras de ANTES, las del ancla de SCRUM-1949 (c.23196): H4a 8 y 8, H4b 0 y 8, sobre 88.
  const ANTES = { H4a: { puntos0: 8, puntosCinta: 8 }, H4b: { puntos0: 0, puntosCinta: 8 } };
  const { res } = await medirBanco();
  for (const [id, antes] of Object.entries(ANTES)) {
    const c = res.talCual[id].cifras;
    assert.equal(c.total, 88, `${id}: población`);
    for (const k of ['puntos0', 'puntosCinta']) assert.ok(c[k] > antes[k], `${id}/talCual.${k}: ${c[k]} no sube de ${antes[k]}`);
    assert.equal(c.sobrantes0, 0, `${id}: la cura no puede traer clientes de más`);
    assert.equal(c.perdidasEnSilencio0, 0, `${id}: ni filas perdidas en silencio`);
    assert.equal(res.talCual[id].detalle.causas0.causas['fila:rechazada:nif_no_valido'], undefined, `${id}: aún se rechazan filas por el NIF`);
  }
  assert.equal(res.talCual.H4b.detalle.causas0.causas['fila:rechazada:sin_nombre'], undefined, 'H4b: aún se rechazan filas sin nombre');
});
