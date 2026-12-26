// tests/scrum2069g-reparto-por-peso.test.mjs — SCRUM-2069g
//
// Las partes del meta-guard se reparten por lo que tardan los guards. Por turno, los caros coincidían en la misma
// parte y se cortaba con mutaciones sin juzgar. Que las partes sumen el censo entero lo mira `scrum1620` ①.
//
// Lo que NO puede decir: que quepan en el CI. Eso lo dice la primera pasada de main.
import test from 'node:test';
import assert from 'node:assert/strict';
import { partePorPeso } from '../scripts/meta-guard-mutaciones.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: '.sort((a, b) => peso[b] - peso[a] || a - b);',
    a: ';',
    cae: 'SCRUM-2069g · lo caro no coincide en la misma parte' },
  { fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: '.sort((a, b) => lleva[a] - lleva[b] || a - b);',
    a: ';',
    cae: 'SCRUM-2069g · lo que lleva cada parte decide quién recibe el siguiente' },
];

const censoDe = (n) => Array.from({ length: n }, (_, x) => ({ guard: `g${x}`, mutaciones: [{}] }));
const cargas = (parteDe, k, peso) => parteDe.reduce((l, p, n) => { l[p] += peso(n); return l; }, Array(k).fill(0));

test('SCRUM-2069g · lo caro no coincide en la misma parte', () => {
  // g0, g3 y g6 caen juntos por turno con K=3.
  const parteDe = partePorPeso(censoDe(9), 3, { g0: 100, g3: 100, g6: 100 });
  assert.equal(new Set([parteDe[0], parteDe[3], parteDe[6]]).size, 3, `🔴 ${parteDe.join(' ')}`);
  // Y en el orden del censo, el de 59 acabaría con el de 100: 159 y 61.
  const segundos = { g0: 100, g1: 1, g2: 60, g3: 59 };
  assert.deepEqual(cargas(partePorPeso(censoDe(4), 2, segundos), 2, (n) => segundos[`g${n}`]), [101, 119]);
});

test('SCRUM-2069g · lo que lleva cada parte decide quién recibe el siguiente', () => {
  const segundos = { g0: 90, g1: 60, g2: 50, g3: 10 };
  const parteDe = partePorPeso(censoDe(4), 2, segundos);
  assert.deepEqual(cargas(parteDe, 2, (n) => segundos[`g${n}`]), [100, 110], '🔴 el de 50 va con el de 60, no con el de 90');
});

test('SCRUM-2069g · lo que no está medido pesa por sus mutaciones, y no se pierde', () => {
  const censo = [{ guard: 'a', mutaciones: Array(50).fill({}) }, { guard: 'b', mutaciones: Array(50).fill({}) }, { guard: 'c', mutaciones: [{}] }, { guard: 'd', mutaciones: [] }];
  const parteDe = partePorPeso(censo, 2, {});
  assert.notEqual(parteDe[0], parteDe[1]);
  assert.ok(parteDe.length === 4 && parteDe.every((p) => p === 0 || p === 1));
});
