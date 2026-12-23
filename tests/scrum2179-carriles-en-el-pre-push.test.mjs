// tests/scrum2179-carriles-en-el-pre-push.test.mjs — SCRUM-2179
//
// El 23-dic-2026 dos runs de PR cayeron por un `.claude/carriles.json` sin regenerar (SCRUM-1295). El pre-push no
// corría ese guard, así que el rojo se veía en el CI. Aquí se fija que el paso 2 lo corre DE VERDAD.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extraSinRepetir } from '../scripts/pre-push.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GUARD = 'tests/scrum1295-carriles.test.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La fila apunta a otro guard: los carriles salen del pre-push.
    fichero: 'scripts/pre-push.mjs',
    de: "'tests/scrum1295-carriles.test.mjs'",
    a: "'tests/scrum1933-pre-push.test.mjs'",
    cae: 'SCRUM-2179 · scrum1295-carriles está en el pre-push, y el fichero existe',
  },
];

test('SCRUM-2179 · scrum1295-carriles está en el pre-push, y el fichero existe', () => {
  const corre = extraSinRepetir().map((g) => g.fichero);
  assert.ok(corre.length > 20, `🔴 CIEGO: el paso 2 sólo lista ${corre.length} ficheros`);
  assert.ok(corre.includes(GUARD), `🔴 ${GUARD} ha salido del pre-push`);
  assert.ok(fs.existsSync(path.join(RAIZ, GUARD)), `🔴 ${GUARD} no existe: el pre-push no correría nada`);
});
