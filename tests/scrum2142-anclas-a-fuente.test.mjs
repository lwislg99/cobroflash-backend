// tests/scrum2142-anclas-a-fuente.test.mjs — SCRUM-2142
//
// El paso 4 del pre-push hace el juicio de `scrum836` sobre las anclas a fuente. Aquí se prueba el JUICIO con
// árboles fabricados; el árbol de verdad no se recorre, porque en el CI ya lo hace `scrum836` entero.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { temporal, borrarTemporal } from './_temporal.mjs';
import { veredictoDeAnclas } from '../scripts/pre-push.mjs';
import { apuntaADist } from '../scripts/meta-guard-mutaciones.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El suelo se apaga: cero anclas miradas pasa por verde.
    fichero: 'scripts/pre-push.mjs',
    de: 'if (miradas === 0) {',
    a: 'if (miradas < 0) {',
    cae: 'SCRUM-2142 · sin ninguna ancla a fuente es CIEGO, no verde',
  },
  {
    // Todo se toma por `dist/`: el paso deja de mirar.
    fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: '/^(\\.\\/)?dist\\//.test(',
    a: '/^/.test(',
    cae: 'SCRUM-2142 · un ancla a fuente caducada es un hallazgo, con quien la declara y su fichero',
  },
  {
    // Las de `dist/` vuelven a entrar: rojo en todo árbol sin compilar.
    fichero: 'scripts/pre-push.mjs',
    de: 'filter((m) => !apuntaADist(m.fichero))',
    a: 'filter(() => true)',
    cae: 'SCRUM-2142 · un ancla a dist/ no se juzga aquí, y se dice cuántas quedan fuera',
  },
];

const mut = (fichero, de) => ({ fichero, de, a: 'x', cae: 'un caso' });
const censoCon = (...mutaciones) => [{ guard: 'guardx.test.mjs', mutaciones }];
const conArbol = (f) => {
  const raiz = temporal('scrum2142-');
  try {
    fs.writeFileSync(path.join(raiz, 'vigilado.mjs'), 'const viva = 1;\n');
    return f(raiz);
  } finally { borrarTemporal(raiz); }
};

test('SCRUM-2142 · un ancla a fuente caducada es un hallazgo, con quien la declara y su fichero', () => conArbol((raiz) => {
  const v = veredictoDeAnclas(censoCon(mut('vigilado.mjs', 'const viva = 1;'), mut('vigilado.mjs', 'const muerta = 1;')), raiz);
  assert.equal(v.codigo, 1);
  assert.equal(v.lineas.filter((l) => l.includes('guardx.test.mjs → vigilado.mjs')).length, 1, '🔴 acusa a la viva, o no nombra la muerta');
}));

test('SCRUM-2142 · un ancla a dist/ no se juzga aquí, y se dice cuántas quedan fuera', () => conArbol((raiz) => {
  // `dist/` no existe en este árbol: si se juzgara, saldría «el fichero NO EXISTE».
  const v = veredictoDeAnclas(censoCon(mut('vigilado.mjs', 'const viva = 1;'), mut('dist/motor.js', 'lo que sea')), raiz);
  assert.equal(v.codigo, 0, v.lineas.join('\n'));
  assert.match(v.lineas[0], /anclas a fuente: 1 de 2 .* dist\/: 1 /);
}));

test('SCRUM-2142 · sin ninguna ancla a fuente es CIEGO, no verde', () => conArbol((raiz) => {
  for (const censo of [[], censoCon(mut('dist/motor.js', 'lo que sea'))]) {
    const v = veredictoDeAnclas(censo, raiz);
    assert.equal(v.codigo, 2);
    assert.match(v.lineas[0], /CIEGO — 0 anclas a fuente/);
  }
  // Control positivo: con UNA a fuente, y viva, el mismo juicio da verde.
  assert.equal(veredictoDeAnclas(censoCon(mut('vigilado.mjs', 'const viva = 1;')), raiz).codigo, 0);
}));

test('SCRUM-2142 · sólo es dist lo que está DENTRO de dist/', () => {
  for (const f of ['dist/app.js', './dist/app.js', 'dist\\app.js']) assert.ok(apuntaADist(f), f);
  for (const f of ['src/dist/app.ts', 'distinto/app.js', 'scripts/frontera-dist.mjs']) assert.ok(!apuntaADist(f), f);
});