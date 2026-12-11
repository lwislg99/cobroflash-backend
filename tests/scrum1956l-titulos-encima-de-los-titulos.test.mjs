// SCRUM-1956l (S1) · UNA FILA DE TÍTULOS ENCIMA DE LA FILA DE TÍTULOS NO ENTRA COMO UN CLIENTE.
//
// Hallazgo de 1956j (medido el 11-dic sobre su punta, `motor.js` aaf7b067…): con «NOM.;TLF.;DOMIC.» en la fila 1 y
// «Nombre;Teléfono;Dirección» en la 2, el motor toma la 2 (dos exactas) y la fila 1 sale `importar`, como un cliente
// llamado «NOM.» con dirección «DOMIC.» (la clave nombre + dirección basta).
//
// La regla (`repiteLosTitulos`, en `clasificarPrevia`, `motor.ts`): una fila de ENCIMA de la de títulos es otra fila
// de títulos de las mismas columnas si
//   ① no tiene ningún DATO (teléfono, correo, NIF o CP);
//   ② nombra DOS roles distintos o más (forma exacta o abreviatura MUY CLARA de 1956i, la misma definición);
//   ③ y cada uno en la columna donde la fila de títulos nombra ESE MISMO rol.
// Sale `ignorada` con el motivo de siempre, `cabecera_repetida` («Repite la fila de los títulos», ya firmado).
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos: teléfonos del rango imposible (`0…`, SCRUM-262).

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerFichero, analizar, planConMapeo } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // sin la regla: la fila de encima vuelve a ser un cliente.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (antes && repiteLosTitulos(f, rolesCab))',
    a: 'if (false)',
    cae: 'SCRUM-1956l · «NOM.;TLF.;DOMIC.» encima de «Nombre;Teléfono;Dirección» no es un cliente',
  },
  { // sin ①: una fila con un teléfono también pasa por títulos.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (f.some(esDato))\n        return false; // ①',
    a: 'if (false)\n        return false; // ①',
    cae: 'SCRUM-1956l · CONTROL: las filas de DATOS de encima siguen entrando',
  },
  { // sin ③: cuenta el rol aunque no esté en la columna de su título.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'return rol !== null && rol === rolesCab[j] ? rol : null; // ③',
    a: 'return rol; // ③',
    cae: 'SCRUM-1956l · CONTROL: las filas de DATOS de encima siguen entrando',
  },
  { // ② con UN rol basta.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'return roles.size >= 2; // ②',
    a: 'return roles.size >= 1; // ②',
    cae: 'SCRUM-1956l · CONTROL: las filas de DATOS de encima siguen entrando',
  },
];

const tablaDe = (lineas) => leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
const plan = async (tabla) => analizar(tabla, { cerebro: crearCerebro() });
const fila = (p, n) => p.filas.find((f) => f.fila === n);

const DEBAJO = [
  'Nombre;Teléfono;Dirección',
  'Ana Gómez;000550101;C/ Mayor 1',
  'Eva Martín;000550102;Avda. de la Paz 22',
];

test('SCRUM-1956l · «NOM.;TLF.;DOMIC.» encima de «Nombre;Teléfono;Dirección» no es un cliente', async () => {
  const tabla = await tablaDe(['NOM.;TLF.;DOMIC.', ...DEBAJO]);
  const p = await plan(tabla);
  assert.equal(p.mapeo.filaCabecera, 2, 'la fila con dos exactas sigue mandando (1956j ①)');
  assert.deepEqual([fila(p, 1).estado, fila(p, 1).motivo], ['ignorada', 'cabecera_repetida'], 'la fila 1 repite los títulos');
  assert.deepEqual(p.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente.name), ['Ana Gómez', 'Eva Martín'],
    'entran los dos clientes, y ninguno se llama «NOM.»');
  assert.deepEqual(p.recuento, { entrada: 4, importar: 2, rechazadas: 0, ignoradas: 2 });

  // Lo mismo con el mapeo que manda la PERSONA (ley ②): la fila 1 sigue siendo de títulos.
  const q = planConMapeo(tabla, p.mapeo);
  assert.deepEqual([fila(q, 1).estado, fila(q, 1).motivo], ['ignorada', 'cabecera_repetida']);

  // Sin abreviaturas: otras formas EXACTAS de los mismos títulos, cada una en su columna («Cliente», «Domicilio»).
  const s = await plan(await tablaDe(['Cliente;;Domicilio', ...DEBAJO]));
  assert.equal(s.mapeo.filaCabecera, 2);
  assert.deepEqual([fila(s, 1).estado, fila(s, 1).motivo], ['ignorada', 'cabecera_repetida'], 'dos formas exactas en su columna');
});

test('SCRUM-1956l · CONTROL: las filas de DATOS de encima siguen entrando', async () => {
  const entra = async (encima, nombre) => {
    const p = await plan(await tablaDe([encima, ...DEBAJO]));
    assert.equal(p.mapeo.filaCabecera, 2, encima);
    const f = fila(p, 1);
    assert.deepEqual([f.estado, f.cliente?.name, f.dudas[0]?.motivo], ['importar', nombre, 'antes_de_la_cabecera'],
      `«${encima}» es un cliente (con su duda de siempre)`);
  };
  // ① con un teléfono es un cliente, aunque lo demás nombre títulos en su columna.
  await entra('Nom.;000550109;Domic.', 'Nom.');
  // ③ las mismas palabras, pero cada una en la columna de OTRO título: «Dom.» bajo «Nombre» y «Nom.» bajo «Dirección».
  await entra('Dom.;;Nom.', 'Dom.');
  // ③ «Calle» (un apellido; forma exacta de dirección) bajo «Nombre», y «Sur» (surname) bajo «Dirección».
  await entra('Calle;;Sur', 'Calle');
  // ② un solo título en su columna no hace una fila de títulos.
  await entra('Nom.;;C/ del Sol 4', 'Nom.');
  // Y un cliente de verdad, con su teléfono, como siempre.
  await entra('Pepe Ruiz;000550109;C/ del Sol 4', 'Pepe Ruiz');
});
