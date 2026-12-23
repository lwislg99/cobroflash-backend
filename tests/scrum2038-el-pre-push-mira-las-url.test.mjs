// tests/scrum2038-el-pre-push-mira-las-url.test.mjs — SCRUM-2038
//
// El ticket nombra cuatro ficheros que tumbaban PR con el pre-push en verde: 262, 1480f, 195 y 414. Los dos
// primeros ya estaban (SCRUM-2137 y SCRUM-1933); aquí entran 195 y 414 (un `new URL` sin `try` en un script) y
// otros dos medidos en los runs del 9 al 23-dic, 274 y 854. Las cifras, en docs/master/SCRUM-2038.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { extraSinRepetir } from '../scripts/pre-push.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'scripts/pre-push.mjs',
    de: "'tests/scrum195-url-bd-sin-fuga.test.mjs'",
    a: "'tests/scrum1933-pre-push.test.mjs'",
    cae: 'SCRUM-2038 · los cuatro del ticket y los dos medidos después corren en el pre-push',
  },
  {
    fichero: 'scripts/pre-push.mjs',
    de: "'tests/scrum414-url-a-mano.test.mjs'",
    a: "'tests/scrum1933-pre-push.test.mjs'",
    cae: 'SCRUM-2038 · los cuatro del ticket y los dos medidos después corren en el pre-push',
  },
];

const TIENEN_QUE_CORRER = [
  'tests/scrum262-telefonos-de-prueba.test.mjs',
  'tests/scrum1480f-un-script-nuevo-no-entra-sin-fila.test.mjs',
  'tests/scrum195-url-bd-sin-fuga.test.mjs',
  'tests/scrum414-url-a-mano.test.mjs',
  'tests/scrum274-shell-alineado.test.mjs',
  'tests/scrum854-todo-merge-deja-entrada.test.mjs',
];

test('SCRUM-2038 · los cuatro del ticket y los dos medidos después corren en el pre-push', () => {
  // Lo que el paso 2 corre DE VERDAD, no la lista en bruto.
  const corre = extraSinRepetir().map((g) => g.fichero);
  const faltan = TIENEN_QUE_CORRER.filter((f) => !corre.includes(f));
  assert.deepEqual(faltan, [], `🔴 han salido del pre-push: ${faltan.join(', ')}`);
});
