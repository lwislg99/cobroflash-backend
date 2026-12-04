// tests/scrum1933-pre-push.test.mjs — SCRUM-1933
//
// `npm run pre-push` (scripts/pre-push.mjs): lo que se corre antes de empujar. Aquí NO se lanza entero
// —son ~50 s y la tanda ya corre cada uno de sus ficheros—; se sujeta lo que puede mentir en silencio:
//   · el veredicto conjunto: un rojo manda sobre un ciego, y un código raro NUNCA es verde;
//   · el lector de «dónde cayó», contra una salida real del runner (copiada del rojo de SCRUM-1933.md);
//   · el plazo sólo se puede BAJAR desde el entorno;
//   · la lista: cada fichero existe, no repite los de guards:entrada, y dice cuántos runs tumbó.
// El rojo de verdad —el comando entero cazando un fallo real— está en docs/master/SCRUM-1933.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LOS_QUE_TUMBAN, TECHO_MS, techoEfectivo, extraSinRepetir, dondeCayo, veredictoConjunto, sinTrackear,
} from '../scripts/pre-push.mjs';
import { GUARDS } from '../scripts/guards-entrada.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('SCRUM-1933 · el veredicto conjunto: un rojo manda, un ciego no es verde, un código raro tampoco', () => {
  assert.equal(veredictoConjunto([0, 0]), 0);
  assert.equal(veredictoConjunto([1, 0]), 1);
  assert.equal(veredictoConjunto([0, 1]), 1);
  assert.equal(veredictoConjunto([2, 1]), 1, 'un hallazgo manda aunque el otro paso saliera ciego');
  assert.equal(veredictoConjunto([0, 2]), 2);
  assert.equal(veredictoConjunto([0, null]), 2, 'un paso sin código (matado) no es un verde');
  assert.equal(veredictoConjunto([0, 4294967295]), 2);
});

test('SCRUM-1933 · «dónde cayó» lee el bloque de fallos del runner, con y sin color', () => {
  const salida = [
    '✔ SCRUM-1415 · algo (2.1ms)',
    '✖ failing tests:',
    '',
    '\x1b[2mtest at tests/scrum1480f-un-script-nuevo-no-entra-sin-fila.test.mjs:60:1\x1b[22m',
    '\x1b[31m✖ SCRUM-1480f · NO SUBE (537.2ms)\x1b[39m',
    'test at tests\\scrum1349-entorno-prestado-solo-baja.test.mjs:88:3',
    '✖ tests/scrum726-quien-firma-la-microcopy.test.mjs (12.0ms)',
  ].join('\n');
  const lista = ['tests/scrum1480f-un-script-nuevo-no-entra-sin-fila.test.mjs', 'tests/scrum1349-entorno-prestado-solo-baja.test.mjs'];
  const caidos = dondeCayo(salida, lista);
  const por = Object.fromEntries(caidos.map((c) => [c.fichero, c]));
  assert.deepEqual(Object.keys(por).sort(), [
    'tests/scrum1349-entorno-prestado-solo-baja.test.mjs',
    'tests/scrum1480f-un-script-nuevo-no-entra-sin-fila.test.mjs',
    'tests/scrum726-quien-firma-la-microcopy.test.mjs',
  ]);
  assert.deepEqual(por['tests/scrum1480f-un-script-nuevo-no-entra-sin-fila.test.mjs'].sitios,
    ['tests/scrum1480f-un-script-nuevo-no-entra-sin-fila.test.mjs:60:1']);
  assert.equal(por['tests/scrum1349-entorno-prestado-solo-baja.test.mjs'].sitios[0],
    'tests/scrum1349-entorno-prestado-solo-baja.test.mjs:88:3', 'la barra de Windows se normaliza');
  assert.equal(por['tests/scrum726-quien-firma-la-microcopy.test.mjs'].conocido, false);
  // Control negativo: una salida en verde no señala nada.
  assert.deepEqual(dondeCayo('✔ SCRUM-1415 · algo (2.1ms)\nℹ tests 1\nℹ fail 0\n', lista), []);
});

test('SCRUM-1933 · lo SIN TRACKEAR se nombra (los guards no lo ven); git mudo es «no pude mirar», no «nada»', () => {
  const porcelana = 'A  scripts/en-el-indice.mjs\n M package.json\n?? scripts/desechable-1933.mjs\r\n?? docs/nuevo.md\n';
  assert.deepEqual(sinTrackear(porcelana), ['scripts/desechable-1933.mjs', 'docs/nuevo.md']);
  assert.deepEqual(sinTrackear(''), []);
  assert.equal(sinTrackear(null), null);
  assert.equal(sinTrackear(undefined), null);
});

test('SCRUM-1933 · el plazo sólo BAJA desde el entorno; un valor raro deja el techo', () => {
  assert.equal(techoEfectivo(undefined), TECHO_MS);
  assert.equal(techoEfectivo('5000'), 5000);
  assert.equal(techoEfectivo(String(TECHO_MS * 10)), TECHO_MS);
  assert.equal(techoEfectivo('-1'), TECHO_MS);
  assert.equal(techoEfectivo('abc'), TECHO_MS);
});

test('SCRUM-1933 · la lista: existe cada fichero, no repite guards:entrada y dice cuánto tumbó', () => {
  assert.ok(LOS_QUE_TUMBAN.length >= 20, `SUELO: la lista medida tiene 22; hoy trae ${LOS_QUE_TUMBAN.length}`);
  const vistos = new Set();
  for (const g of LOS_QUE_TUMBAN) {
    assert.ok(fs.existsSync(path.join(RAIZ, g.fichero)), `no existe ${g.fichero}`);
    assert.ok(!vistos.has(g.fichero), `repetido: ${g.fichero}`);
    vistos.add(g.fichero);
    assert.ok(Number.isInteger(g.cayo) && g.cayo >= 1, `${g.fichero}: sin el nº de runs que tumbó`);
    assert.ok(typeof g.porque === 'string' && g.porque.length > 10, `${g.fichero}: sin «porque»`);
  }
  const deEntrada = new Set(GUARDS.map((g) => g.fichero));
  const solapados = LOS_QUE_TUMBAN.filter((g) => deEntrada.has(g.fichero)).map((g) => g.fichero);
  assert.deepEqual(solapados, [], 'ya los corre el paso 1 (guards:entrada)');
  assert.equal(extraSinRepetir().length, LOS_QUE_TUMBAN.length);
  // Control positivo del filtro: con uno de guards:entrada dentro, lo quita.
  const conUno = [...LOS_QUE_TUMBAN, { fichero: GUARDS[0].fichero, cayo: 1, porque: 'control positivo del filtro' }];
  assert.equal(extraSinRepetir(conUno).length, LOS_QUE_TUMBAN.length);
});

test('SCRUM-1933 · no es un hook de git: ningún gancho lo instala', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['pre-push'], 'node scripts/pre-push.mjs');
  for (const [k, v] of Object.entries(pkg.scripts)) {
    if (k.startsWith('//')) continue;
    assert.ok(!/core\.hooksPath|husky|\.git[\\/]hooks/.test(v), `${k} instala un gancho: el pre-push es voluntario (SCRUM-1933)`);
  }
});
