// tests/scrum1934-rojo-adrede.test.mjs — SCRUM-1934 · ROJO ADREDE, SE QUITA EN EL COMMIT SIGUIENTE.
// Prueba en el CI de que un trozo con un test roto pone el agregador (el check obligatorio) en rojo.
import test from 'node:test';
import assert from 'node:assert/strict';

test('SCRUM-1934 · rojo adrede: un trozo con un test roto tiene que tumbar el check obligatorio', () => {
  assert.equal(1, 2, 'rojo adrede de SCRUM-1934');
});
