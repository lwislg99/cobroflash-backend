// tests/scrum1603d-el-guard-imprime-la-caja.test.mjs — SCRUM-1603d
//
// Sin gate: ni BD ni navegador. La GEOMETRÍA la mide `guard:objetivo-tactil` en su pasada.
//
// `guard:objetivo-tactil` medía la caja de los campos `.input` de Clientes y sólo la imprimía si el
// campo se quedaba corto. Como no se queda corto, la cifra que pide la aceptación ② de SCRUM-1603 no
// salía en ningún log. Aquí se ata qué líneas imprime, y que su sonda TAPADA (caja 40 · toque 30),
// leída de esa misma línea, distingue la caja del toque.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lineasDeCampos, sondaTapadaMal } from '../scripts/_censo-distintos.mjs';
import { soloCodigo } from './_solo-codigo.mjs';

// El catálogo del meta-guard (`scripts/meta-guard-mutaciones.mjs`, SCRUM-1387).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El modo de fallo exacto: imprimir el toque dos veces.
    fichero: 'scripts/_censo-distintos.mjs',
    de: 'export const cajaYToque = (m) => `caja ${m.caja} · toque ${m.tocable}`;',
    a: 'export const cajaYToque = (m) => `caja ${m.tocable} · toque ${m.tocable}`;',
    cae: 'SCRUM-1603d ① ·',
  },
  {
    fichero: 'scripts/_censo-distintos.mjs',
    de: '  if (Math.abs(leida.caja - 40) > 2 || Math.abs(leida.tocable - 30) > 2) {',
    a: '  if (false) {',
    cae: 'SCRUM-1603d ② ·',
  },
  {
    // El guard deja de imprimir los campos de Clientes.
    fichero: 'scripts/guard-objetivo-tactil.mjs',
    de: '    for (const l of campos) decir(l);',
    a: '',
    cae: 'SCRUM-1603d ③ ·',
  },
];

const CLIENTES = [
  { sel: 'INPUT.input', texto: '(sin texto)', caja: 38, tocable: 39, cumple: true },
  { sel: 'INPUT.input.buscador', texto: '(sin texto)', caja: 34, tocable: 34.6, cumple: true },
  { sel: 'INPUT', texto: '(sin texto)', caja: 18, tocable: 44, cumple: true },        // una casilla
  { sel: 'SELECT.input', texto: 'Todos', caja: 38, tocable: 39, cumple: true },
  { sel: 'INPUT.input-group', texto: '(sin texto)', caja: 20, tocable: 20, cumple: false },
];

test('SCRUM-1603d ① · sale una línea por cada INPUT.input, con su caja y su toque, y ninguna de lo demás', () => {
  assert.deepEqual(lineasDeCampos(CLIENTES, 929), [
    '   ⟦caja⟧ @929px  INPUT.input  caja 38 · toque 39  «(sin texto)»',
    '   ⟦caja⟧ @929px  INPUT.input.buscador  caja 34 · toque 34.6  «(sin texto)»',
  ]);
});

test('SCRUM-1603d ② · la sonda tapada se da por buena sólo si su LÍNEA dice caja 40 y toque 30', () => {
  assert.equal(sondaTapadaMal(['x caja 40 · toque 29 x']), null, 'dentro de ±2 px');
  assert.match(sondaTapadaMal(['x caja 30 · toque 30 x']), /caja 40 · toque 30/, 'el toque impreso dos veces');
  assert.match(sondaTapadaMal(['x caja 40 · toque 40 x']), /caja 40 · toque 30/, 'la caja impresa dos veces');
  assert.match(sondaTapadaMal(['x toque 30 x']), /caja 40 · toque 30/, 'una línea sin las dos cifras');
  assert.match(sondaTapadaMal([]), /0 líneas/, 'sin línea no hay control');
});

test('SCRUM-1603d ③ · el guard imprime los campos de Clientes y su sonda, y sin ellos dice que no supo mirar', () => {
  const codigo = soloCodigo(fs.readFileSync(new URL('../scripts/guard-objetivo-tactil.mjs', import.meta.url), 'utf8'), 'guard-objetivo-tactil.mjs');
  assert.ok(codigo.includes('const campos = lineasDeCampos(r.medidos, ancho);'), 'los campos salen de lo MEDIDO en esa pasada');
  assert.ok(codigo.includes('for (const l of campos) decir(l);'), 'y se imprimen, sean hallazgo o no');
  assert.ok(codigo.includes('const mal = sondaTapadaMal(lineaSonda);'), 'la sonda se juzga por la línea impresa');
});
