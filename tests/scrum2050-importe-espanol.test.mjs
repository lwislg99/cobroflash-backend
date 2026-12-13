// tests/scrum2050-importe-espanol.test.mjs — SCRUM-2050 (parte A)
//
// Leer un precio de una tarifa hecha en Excel. El importador de hoy hace `Number("12,50")` = NaN y
// tira la fila. Lo contrario es peor: «1.234» puede ser mil doscientos treinta y cuatro o uno con
// doscientos treinta y cuatro, y un precio mal leído sale en el siguiente presupuesto. Por eso lo
// dudoso NO se resuelve solo: lo aclara el resto de la columna o lo dice la persona.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { leerImporte, decimalDeLaColumna } = createRequire(import.meta.url)('../dist/modules/system/domain/importadorCatalogo/importeEs.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/domain/importadorCatalogo/importeEs.ts',
    de: "if (!decimal) return { ok: false, motivo: 'dudoso' };",
    a: "if (!decimal) return entero(antes + despues);",
    cae: 'lo dudoso no se adivina: «1.234» y «1,234» piden una aclaración',
  },
  {
    fichero: 'src/modules/system/domain/importadorCatalogo/importeEs.ts',
    de: 'return vistos.size === 1 ? [...vistos][0] : null;',
    a: 'return vistos.size > 0 ? [...vistos][0] : null;',
    cae: 'una columna que se contradice no aclara nada',
  },
];

const valor = (celda, decimal) => {
  const r = leerImporte(celda, decimal);
  assert.ok(r.ok, `«${celda}» no se leyó: ${r.motivo}`);
  return r.valor;
};
const motivo = (celda, decimal) => {
  const r = leerImporte(celda, decimal);
  assert.equal(r.ok, false, `«${celda}» se leyó como ${r.valor} y no debía`);
  return r.motivo;
};

test('las formas corrientes de un precio español', () => {
  for (const [celda, esperado] of [
    ['12,50', 12.5],
    ['12,5', 12.5],
    ['12', 12],
    ['1.234,50', 1234.5],
    ['1.234.567', 1234567],
    ['1.234.567,89', 1234567.89],
    ['12,50 €', 12.5],
    ['€ 12,50', 12.5],
    ['12,50€', 12.5],
    ['12,50 EUR', 12.5],
    ['1 234,50', 1234.5],
    ['1 234,50 €', 1234.5],
    [',50', 0.5],
    ['0,99', 0.99],
    ['-3,00', -3],
    ['0', 0],
  ]) assert.equal(valor(celda), esperado, celda);
});

test('lo que sale de un programa o de una celda numérica de Excel', () => {
  for (const [celda, esperado] of [
    ['12.5', 12.5],
    ['12.50', 12.5],
    ['1234.5', 1234.5],
    ['1,234.50', 1234.5],
    ['1234.500', 1234.5],
    ['12.100000000000001', 12.1],
    ['0.30000000000000004', 0.3],
  ]) assert.equal(valor(celda), esperado, celda);
});

test('lo dudoso no se adivina: «1.234» y «1,234» piden una aclaración', () => {
  assert.equal(motivo('1.234'), 'dudoso');
  assert.equal(motivo('1,234'), 'dudoso');
  assert.equal(motivo('999.999 €'), 'dudoso');
  // Con la aclaración, se lee: coma decimal → el punto son miles.
  assert.equal(valor('1.234', ','), 1234);
  assert.equal(valor('1,234', '.'), 1234);
  // Y si el decimal es ESE signo, son tres decimales: no caben en el precio y no se redondean.
  assert.equal(motivo('1.234', '.'), 'mas_de_dos_decimales');
});

test('más de dos decimales se dice, no se redondea en silencio', () => {
  for (const celda of ['0,125', '0.0125', '12,3456']) assert.equal(motivo(celda), 'mas_de_dos_decimales', celda);
});

test('lo que no es un importe', () => {
  for (const celda of ['consultar', '12,50 €/ud', '12-15', '1.23.456', '12,5,0', '1.234,56.7', ',', '.', '12,', '$12', '1e3', '--3']) {
    assert.equal(motivo(celda), 'no_es_importe', celda);
  }
  for (const celda of ['', '   ', ' ']) assert.equal(motivo(celda), 'vacio', JSON.stringify(celda));
});

test('el resto de la columna aclara qué signo es el decimal', () => {
  assert.equal(decimalDeLaColumna(['1.234', '12,50', '']), ',');
  assert.equal(decimalDeLaColumna(['1.234', '1.234.567']), ',', 'dos puntos solo pueden ser miles');
  assert.equal(decimalDeLaColumna(['1,234', '12.50']), '.');
  assert.equal(decimalDeLaColumna(['1.234', '12', 'consultar']), null, 'nada que lo aclare');
});

test('una columna que se contradice no aclara nada', () => {
  assert.equal(decimalDeLaColumna(['12,50', '12.50', '1.234']), null);
});
