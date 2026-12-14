// SCRUM-1956o (S5) · EL CONTADOR DE «PÉRDIDAS EN SILENCIO» NO CUENTA UN DUPLICADO BIEN DETECTADO.
//
// `perdidasEnSilencio` (tests/_banco-ia-importador.mjs, SCRUM-1949) contaba TODA fila IGNORADA con un
// dato de contacto. También la `duplicada_en_el_fichero`, que no es silenciosa (la vista previa la
// enseña como «Repetida en el archivo») y cuyo contacto entra por la fila de la que es copia. Así,
// detectar bien un duplicado sumaba una «pérdida»: H5d (que trae la fila 4 repetida) daba 1, y en H6f
// pasó de 0 a 1 sin perderse ningún contacto (registro de SCRUM-1956n, «¿Por qué el guard de silencio 0
// no lo cazó?», hallazgo de S1).
//
// La regla nueva (`silencioPorMotivo`): una fila ignorada con contacto CUENTA salvo que sea una
// duplicada y su contacto entre por una fila importada. Lo de «entra», con tres salidas:
//   · ninguna fila importada comparte un contacto con ella        → CUENTA (`…:apunta_a_nada`)
//   · alguna lo comparte, pero ninguna trae TODOS sus contactos   → CUENTA (`…:contacto_que_no_entra`)
//   · una fila importada trae todos sus contactos                  → NO cuenta (`…:cubierta`)
// Los dos primeros son el control negativo que pide el encargo: el descuento no es un cheque en blanco.
//
// Datos 100 % sintéticos: teléfonos del rango 0 (SCRUM-262), correos @example.com, NIF calculados.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from './_banco-ia-importador.mjs';
import { leerFichero, analizar } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Sin el descuento: la duplicada cubierta vuelve a contar como pérdida.
    fichero: 'tests/_banco-ia-importador.mjs',
    de: "else suma(noCuentan, 'duplicada_en_el_fichero:cubierta');",
    a: "else suma(cuentan, 'duplicada_en_el_fichero:cubierta');",
    cae: 'SCRUM-1956o · ① una duplicada cuyo contacto entra por la fila importada NO cuenta como silencio',
  },
  { // Con «comparte un contacto» en vez de «trae todos»: el contacto de más de la duplicada se pierde sin contar.
    fichero: 'tests/_banco-ia-importador.mjs',
    de: 'apuntadas.some((s) => suyos.every((k) => s.has(k)))',
    a: 'apuntadas.some((s) => suyos.some((k) => s.has(k)))',
    cae: 'SCRUM-1956o · ② CONTROL NEGATIVO: una duplicada con un contacto que no entra por ninguna fila SÍ cuenta',
  },
  { // Sin la rama de «apunta a nada»: el motivo deja de distinguirla.
    fichero: 'tests/_banco-ia-importador.mjs',
    de: 'if (apuntadas.length === 0) suma(',
    a: 'if (false) suma(',
    cae: 'SCRUM-1956o · ③ CONTROL NEGATIVO: una duplicada que no apunta a ninguna fila importada SÍ cuenta',
  },
];

const plan = async (csv) => {
  const tabla = await leerFichero(Buffer.from(csv, 'utf8'));
  return { tabla, plan: await analizar(tabla, { cerebro: crearCerebro() }) };
};
const estados = (p) => p.filas.map((f) => (f.estado === 'importar' ? 'importar' : `${f.estado}:${f.motivo}`));

test('SCRUM-1956o · el banco exporta el desglose', () => {
  assert.equal(typeof B.silencioPorMotivo, 'function', 'tests/_banco-ia-importador.mjs exporta silencioPorMotivo');
});

test('SCRUM-1956o · ① una duplicada cuyo contacto entra por la fila importada NO cuenta como silencio', async () => {
  const { tabla, plan: p } = await plan('Nombre;Teléfono;Email\nAna Gómez;000000001;ana@example.com\nLuis Pérez;000000002;luis@example.com\nAna Gómez;000000001;ana@example.com\n');
  assert.deepEqual(estados(p), ['ignorada:cabecera', 'importar', 'importar', 'ignorada:duplicada_en_el_fichero'], 'CONTROL: el motor marca la fila 4 como duplicada');
  assert.equal(B.perdidasEnSilencio(tabla, p), 0, 'el contacto de la fila 4 entra por la fila 2');
  assert.deepEqual(B.silencioPorMotivo(tabla, p), { cuentan: {}, noCuentan: { 'duplicada_en_el_fichero:cubierta': 1 } });
});

test('SCRUM-1956o · ①b lo mismo con la duplicada que solo comparte el NIF', async () => {
  assert.ok(B.nifEsValido('12345678Z') && B.nifEsValido('87654321X'), 'CONTROL: los NIF del caso son válidos');
  const { tabla, plan: p } = await plan('Nombre;NIF;Email\nAna Gómez;12345678Z;ana@example.com\nLuis Pérez;87654321X;luis@example.com\nAna G.;12345678Z;\n');
  assert.deepEqual(estados(p), ['ignorada:cabecera', 'importar', 'importar', 'ignorada:duplicada_en_el_fichero'], 'CONTROL: el motor marca la fila 4 como duplicada');
  assert.equal(B.perdidasEnSilencio(tabla, p), 0);
});

test('SCRUM-1956o · ② CONTROL NEGATIVO: una duplicada con un contacto que no entra por ninguna fila SÍ cuenta', async () => {
  // La fila 4 repite el correo de Ana (por eso es duplicada) y trae un teléfono que no está en ningún sitio.
  const { tabla, plan: p } = await plan('Nombre;Teléfono;Email\nAna Gómez;000000001;ana@example.com\nLuis Pérez;000000002;luis@example.com\nAna Gómez;000000003;ana@example.com\n');
  assert.deepEqual(estados(p), ['ignorada:cabecera', 'importar', 'importar', 'ignorada:duplicada_en_el_fichero'], 'CONTROL: el motor marca la fila 4 como duplicada');
  assert.equal(B.perdidasEnSilencio(tabla, p), 1, 'el teléfono 000000003 no entra');
  assert.deepEqual(B.silencioPorMotivo(tabla, p), { cuentan: { 'duplicada_en_el_fichero:contacto_que_no_entra': 1 }, noCuentan: {} });
});

test('SCRUM-1956o · ③ CONTROL NEGATIVO: una duplicada que no apunta a ninguna fila importada SÍ cuenta', async () => {
  const { tabla, plan: p } = await plan('Nombre;Teléfono;Email\nAna Gómez;000000001;ana@example.com\nLuis Pérez;000000002;luis@example.com\nAna Gómez;000000001;ana@example.com\n');
  // El motor nunca la produce: se fabrica. La fila 2, de la que es copia, pasa a rechazada.
  const sinOrigen = { ...p, filas: p.filas.map((f) => (f.fila === 2 ? { ...f, estado: 'rechazada', motivo: 'sin_nombre', cliente: null } : f)) };
  assert.equal(B.perdidasEnSilencio(tabla, sinOrigen), 1);
  assert.deepEqual(B.silencioPorMotivo(tabla, sinOrigen), { cuentan: { 'duplicada_en_el_fichero:apunta_a_nada': 1 }, noCuentan: {} });
  // Y sin ninguna fila importada.
  const nada = { ...p, filas: p.filas.map((f) => (f.estado === 'importar' ? { ...f, estado: 'rechazada', motivo: 'sin_nombre', cliente: null } : f)) };
  assert.deepEqual(B.silencioPorMotivo(tabla, nada).cuentan, { 'duplicada_en_el_fichero:apunta_a_nada': 1 });
});

test('SCRUM-1956o · ④ cualquier OTRO motivo con un contacto sigue contando, con su motivo; sin contacto no aparece', async () => {
  const { tabla, plan: p } = await plan('Nombre;Teléfono;Email\nAna Gómez;000000001;ana@example.com\nLuis Pérez;000000002;luis@example.com\nMarta Ruiz;;\n');
  const fabricado = { ...p, filas: p.filas.map((f) => (f.fila === 2 ? { ...f, estado: 'ignorada', motivo: 'cabecera_repetida', cliente: null } : f.fila === 4 ? { ...f, estado: 'ignorada', motivo: 'excluida_por_la_persona', cliente: null } : f)) };
  assert.equal(B.perdidasEnSilencio(tabla, fabricado), 1, 'la fila 2 lleva contacto; la 4 no');
  assert.deepEqual(B.silencioPorMotivo(tabla, fabricado), { cuentan: { cabecera_repetida: 1 }, noCuentan: {} });
});

test('SCRUM-1956o · ⑤ H5d (fila 4 repetida, mismo correo): silencio 0, y el duplicado sale en «no cuentan», en las dos variantes', async () => {
  const mod = await import(new URL('holdout5d.mjs', B.DIR).href);
  const juego = { id: 'H5d', bytes: Buffer.from(mod.H_CSV, 'utf8'), esperado: mod.H_ESPERADO };
  for (const v of B.VARIANTES) {
    const { cifras, detalle } = await B.medirJuego(juego, v, { columnas: [], filaCabeceraV4: null });
    assert.equal(cifras.perdidasEnSilencio0, 0, `H5d/${v}: sin pérdidas en silencio`);
    assert.deepEqual(detalle.silencio0, { cuentan: {}, noCuentan: { 'duplicada_en_el_fichero:cubierta': 1 } }, `H5d/${v}: el duplicado se ve, y no cuenta`);
  }
});

test('SCRUM-1956o · ⑥ en todo el banco (H…H4b y H5a…H5d, dos variantes), el desglose suma la cifra, y no sobre el vacío', async () => {
  const juegos = await B.cargarJuegos();
  for (const id of ['H5a', 'H5b', 'H5c', 'H5d']) {
    const mod = await import(new URL(`holdout${id.slice(1).toLowerCase()}.mjs`, B.DIR).href);
    juegos.push({ id, bytes: Buffer.from(mod.H_CSV, 'utf8'), esperado: mod.H_ESPERADO });
  }
  let medidas = 0, filasVistas = 0;
  for (const j of juegos) for (const v of B.VARIANTES) {
    let tabla = await leerFichero(j.bytes);
    if (v === 'nifValido') tabla = { ...tabla, filas: tabla.filas.map((f) => f.map(B.nifConControl)) };
    const p = await analizar(tabla, { cerebro: crearCerebro() });
    const d = B.silencioPorMotivo(tabla, p);
    const suma = (o) => Object.values(o).reduce((s, n) => s + n, 0);
    assert.equal(suma(d.cuentan), B.perdidasEnSilencio(tabla, p), `${j.id}/${v}`);
    medidas++; filasVistas += suma(d.cuentan) + suma(d.noCuentan);
  }
  assert.equal(medidas, 20, 'población: 10 juegos × 2 variantes');
  assert.ok(filasVistas >= 2, `el desglose ve filas (las dos de H5d, al menos): ${filasVistas}`);
});
