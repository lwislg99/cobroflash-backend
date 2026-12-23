// tests/scrum2137-lo-que-mira-todo-el-arbol.test.mjs — SCRUM-2137
//
// El 23-dic-2026 tres PR cayeron por guards que miran todo el árbol y que ninguna tanda vecina corre. Los dos
// que pasan sin `dist` van en el pre-push; el tercero (scrum836) no puede, y aquí se dice por qué: si un día
// deja de haber anclas a `dist/`, este test cae y toca volver a medirlo para meterlo.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { extraSinRepetir } from '../scripts/pre-push.mjs';
import { censoDeDeclaraciones } from '../scripts/meta-guard-mutaciones.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // scrum262 sale de la lista (la fila apunta a otro guard).
    fichero: 'scripts/pre-push.mjs',
    de: "'tests/scrum262-telefonos-de-prueba.test.mjs'",
    a: "'tests/scrum1933-pre-push.test.mjs'",
    cae: 'SCRUM-2137 · los dos que miran todo el árbol y pasan sin dist están en el pre-push',
  },
  {
    fichero: 'scripts/pre-push.mjs',
    de: "'tests/scrum719-el-suelo-de-los-doce.test.mjs'",
    a: "'tests/scrum1933-pre-push.test.mjs'",
    cae: 'SCRUM-2137 · los dos que miran todo el árbol y pasan sin dist están en el pre-push',
  },
];

// Lo que el paso 2 corre DE VERDAD, no la lista en bruto.
const corre = () => extraSinRepetir().map((g) => path.basename(g.fichero).split('-')[0]);

test('SCRUM-2137 · los dos que miran todo el árbol y pasan sin dist están en el pre-push', () => {
  for (const n of ['scrum262', 'scrum719']) assert.ok(corre().includes(n), `🔴 ${n} ha salido del pre-push`);
});

test('SCRUM-2137 · scrum836 sigue fuera, y su motivo sigue siendo cierto: hay anclas en dist/', () => {
  const anclas = censoDeDeclaraciones().flatMap((g) => g.mutaciones.map((m) => m.fichero));
  assert.ok(anclas.length > 1000, `🔴 CIEGO: sólo ${anclas.length} anclas en el censo`);
  const enDist = anclas.filter((f) => f.startsWith('dist/')).length;
  assert.ok(enDist > 0, '🔴 ya no hay anclas en dist/: vuelve a medir scrum836 sin compilar, puede que ahora quepa');
  assert.ok(!corre().includes('scrum836'), `🔴 scrum836 en el pre-push cae en un árbol sin compilar (${enDist} anclas en dist/)`);
});