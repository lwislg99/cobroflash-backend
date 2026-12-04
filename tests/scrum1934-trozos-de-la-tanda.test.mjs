// tests/scrum1934-trozos-de-la-tanda.test.mjs — SCRUM-1934 · S3
//
// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 LA TANDA DEL ROBOT EN TROZOS, Y UN AGREGADOR QUE CONSERVA EL CHECK OBLIGATORIO
// ═════════════════════════════════════════════════════════════════════════════════════════════
//
// Lo que se exige aquí:
//   ① el N de `scripts/trozos-de-la-tanda.mjs` (TROZOS) es el de la matriz, el de `TANDA_TROZO`, el
//      del nombre del trozo y el del `estado.json`: si no casan, un trozo corre ficheros de OTRO
//      reparto y el agregador no los encuentra;
//   ② el job `test` sigue llamándose «build + tests (con banco desechable)» (el ruleset y
//      `JOB_DE_LA_SENAL`), AGREGA (`needs` de los trozos) y corre SIEMPRE (`if: always()`): un
//      obligatorio `skipped` cuenta como pasado; y ningún trozo empieza por «build + tests», que es
//      el `startsWith` con el que lo buscan `latido.mjs` e `intermitente-1281.mjs`;
//   ③ el reparto es el de `node --test --test-shard` (medido aquí con node, no supuesto): cada
//      fichero en UN trozo, ninguno fuera, y el orden de entrada no lo cambia;
//   ④ `tanda-con-veredicto.mjs` aplica el trozo sin que ningún hijo herede `TANDA_TROZO`, y si no
//      lo puede aplicar NO corre la tanda entera en su lugar;
//   ⑤ el agregador: VERDE sólo con los N trozos llegados, legibles y en 0; ROJO con un trozo rojo o
//      un paso caído fuera de la tanda; CIEGO (que en el check es rojo) si falta un trozo o su TAP;
//      y el TAP junto lo leen como el de UNA tanda los tres lectores de la casa;
//   ⑥ el log `spec` junto trae UNA sección de fallos con los de todos los trozos.
//
// ── LO QUE ESTE FICHERO NO PUEDE DECIR ─────────────────────────────────────────────────────
// 🔴 Que en GitHub el agregador salga ROJO con un trozo roto o ausente. Eso se probó EN EL CI, con
//    dos commits adrede en la rama del PR: los runs están en `docs/master/SCRUM-1934.md`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  TROZOS, SALIDA, leerTrozo, listaDelTrozo, ficherosDeLaTanda, argsDelTrozo,
  partirTap, veredictoDeLosTrozos, juntarSpec,
} from '../scripts/trozos-de-la-tanda.mjs';
import { JOB_DE_LA_SENAL } from '../scripts/vigia-silencio-de-main.mjs';
import { PREFIJO_JOB_OBLIGATORIO, PASO_DE_LA_TANDA, fallosDeLaTanda } from '../scripts/equipo/intermitente-1281.mjs';
import { integridadDelTap } from '../scripts/_suelo-de-la-tanda.mjs';
import { leerTap } from '../scripts/_senal-de-nombres.mjs';
import { integridadTap } from '../scripts/equipo/por-que-cayo.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CI = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'ci.yml'), 'utf8').replace(/\r\n/g, '\n');

// ⚠️ MUTACIONES DECLARADAS (SCRUM-745): las ejecuta `npm run meta:mutaciones` en CI.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: '.github/workflows/ci.yml',
    de: '          TANDA_TROZO: ${{ matrix.trozo }}/2\n',
    a: '          TANDA_TROZO: ${{ matrix.trozo }}/3\n',
    cae: 'SCRUM-1934 · ① el N de los trozos es el MISMO en el script, la matriz, TANDA_TROZO, el nombre y el estado' },
  { fichero: '.github/workflows/ci.yml',
    de: '    needs: tanda-trozos\n    if: always()\n',
    a: '    needs: tanda-trozos\n',
    cae: 'SCRUM-1934 · ② el agregador conserva el nombre del obligatorio, agrega y corre SIEMPRE; ningún trozo se llama «build + tests…»' },
  { fichero: '.github/workflows/ci.yml',
    de: '    name: tanda · trozo ${{ matrix.trozo }} de 2\n',
    a: '    name: build + tests · trozo ${{ matrix.trozo }} de 2\n',
    cae: 'SCRUM-1934 · ② el agregador conserva el nombre del obligatorio, agrega y corre SIEMPRE; ningún trozo se llama «build + tests…»' },
  { fichero: 'scripts/trozos-de-la-tanda.mjs',
    de: "    if (!t || !t.estado) { filas.push({ trozo: k, dice: 'NO LLEGÓ: sin estado (el trozo no terminó o no subió nada)' }); ciego = true; continue; }",
    a: "    if (!t || !t.estado) { filas.push({ trozo: k, dice: 'NO LLEGÓ: sin estado (el trozo no terminó o no subió nada)' }); continue; }",
    cae: 'SCRUM-1934 · ⑤ el agregador: VERDE sólo con todo; ROJO con un rojo o un paso caído; CIEGO si falta algo' },
  { fichero: 'scripts/trozos-de-la-tanda.mjs',
    de: "  if (!ciego && resultadoTrozos != null && resultadoTrozos !== 'success' && !rojo) {",
    a: "  if (false) {",
    cae: 'SCRUM-1934 · ⑤ el agregador: VERDE sólo con todo; ROJO con un rojo o un paso caído; CIEGO si falta algo' },
  { fichero: 'scripts/tanda-con-veredicto.mjs',
    de: 'delete process.env.TANDA_TROZO;\n',
    a: '\n',
    cae: 'SCRUM-1934 · ④ el envoltorio aplica el trozo sin que lo herede ningún hijo, y si no puede no corre la tanda' },
];

/** Los jobs de `ci.yml`: `{ clave, bloque }`, de su clave a la siguiente clave de job. */
function jobsDelCi() {
  const ini = CI.indexOf('\njobs:\n');
  assert.ok(ini >= 0, 'NO PUDE MIRAR: no encuentro `jobs:` en ci.yml');
  const jobs = [];
  for (const linea of CI.slice(ini + '\njobs:\n'.length).split('\n')) {
    if (/^\S/.test(linea)) break;
    const m = /^ {2}([\w-]+):\s*$/.exec(linea);
    if (m) jobs.push({ clave: m[1], bloque: '' });
    else if (jobs.length) jobs.at(-1).bloque += `${linea}\n`;
  }
  assert.ok(jobs.length > 5, `NO PUDE MIRAR: sólo ${jobs.length} jobs en ci.yml`);
  return jobs;
}
const nombreDe = (bloque) => /^ {4}name:\s*(.+?)\s*$/m.exec(bloque)?.[1] ?? null;
const job = (clave) => {
  const j = jobsDelCi().find((x) => x.clave === clave);
  assert.ok(j, `NO PUDE MIRAR: no hay job \`${clave}\` en ci.yml`);
  return j.bloque;
};

test('SCRUM-1934 · ① el N de los trozos es el MISMO en el script, la matriz, TANDA_TROZO, el nombre y el estado', () => {
  const t = job('tanda-trozos');
  const matriz = /^ {8}trozo: \[([\d, ]+)\]\s*$/m.exec(t);
  assert.ok(matriz, 'NO PUDE MIRAR: no encuentro la matriz `trozo: [...]` del job tanda-trozos');
  const valores = matriz[1].split(',').map((x) => Number(x.trim()));
  assert.deepEqual(valores, Array.from({ length: TROZOS }, (_, i) => i + 1), `la matriz tiene que ser 1..${TROZOS}`);
  assert.equal(nombreDe(t), `tanda · trozo \${{ matrix.trozo }} de ${TROZOS}`);
  assert.match(t, new RegExp(`^ {10}TANDA_TROZO: \\$\\{\\{ matrix\\.trozo \\}\\}/${TROZOS}$`, 'm'), `TANDA_TROZO tiene que decir /${TROZOS}`);
  assert.match(t, new RegExp(`--lista \\$\\{\\{ matrix\\.trozo \\}\\}/${TROZOS} `), `el estado cuenta los ficheros de k/${TROZOS}`);
  assert.match(t, new RegExp(`"de":${TROZOS},`), `el estado.json dice de ${TROZOS}`);
  assert.match(t, /^ {6}fail-fast: false$/m, 'un trozo rojo no puede cancelar al otro: el agregador los necesita todos');
  // Lo que el agregador baja es lo que los trozos suben.
  assert.match(t, /^ {10}name: tanda-trozo-\$\{\{ matrix\.trozo \}\}$/m);
  assert.match(job('test'), /^ {10}pattern: tanda-trozo-\*$/m);
  // El paso de la tanda del trozo sigue siendo `npm test` (con su pretest, su build y su vigilante).
  assert.match(t, /\n {6}- name: Tests \(incluidos los de banco desechable\)\n {8}id: tanda\n[\s\S]*?\n {8}run: npm test > >\(tee "\$RUNNER_TEMP\/tanda-spec\.log"\) 2>&1\n/);
});

test('SCRUM-1934 · ② el agregador conserva el nombre del obligatorio, agrega y corre SIEMPRE; ningún trozo se llama «build + tests…»', () => {
  const agregador = job('test');
  assert.equal(nombreDe(agregador), 'build + tests (con banco desechable)', 'es el NOMBRE que exige el ruleset protect-main');
  assert.equal(nombreDe(agregador), JOB_DE_LA_SENAL, 'el vigía de main busca la señal de nombres en ESTE job');
  assert.match(agregador, /^ {4}needs: tanda-trozos$/m);
  assert.match(agregador, /^ {4}if: always\(\)$/m,
    '🔴 sin `always()` un trozo rojo deja el obligatorio SALTADO, y un check obligatorio saltado cuenta como pasado');
  assert.match(agregador, /RESULTADO_TROZOS: \$\{\{ needs\.tanda-trozos\.result \}\}/);
  assert.match(agregador, new RegExp(`\\n {6}- name: ${PASO_DE_LA_TANDA.replace(/[()]/g, '\\$&')}\\n`),
    'el paso que junta lleva el nombre que lee intermitente-1281');
  for (const paso of ['¿Faltan casos declarados en el TAP? (señal de nombres · bloquea)', '¿Ha perdido tests la tanda?', 'Por qué cayó (sólo si la tanda falla)']) {
    assert.ok(agregador.includes(`      - name: ${paso}\n`), `el paso «${paso}» corre en el agregador, sobre el TAP junto`);
    assert.ok(!job('tanda-trozos').includes(`      - name: ${paso}\n`), `el paso «${paso}» no corre en cada trozo`);
  }
  const conPrefijo = jobsDelCi().filter((j) => String(nombreDe(j.bloque)).startsWith(PREFIJO_JOB_OBLIGATORIO));
  assert.deepEqual(conPrefijo.map((j) => j.clave), ['test'],
    `sólo el agregador puede empezar por «${PREFIJO_JOB_OBLIGATORIO}»: latido e intermitente-1281 lo buscan con startsWith`);
});

/** Corre `node --test` con el reporter TAP sobre `ficheros` en `dir`, SIN heredar reporters. */
// NODE_TEST_CONTEXT, además: con él el hijo informa al padre por su canal y no escribe TAP.
function nodeTest(dir, args) {
  const env = { ...process.env };
  for (const v of ['FORCE_COLOR', 'NODE_OPTIONS', 'NODE_TEST_CONTEXT', 'TANDA_TROZO']) delete env[v];
  return spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...args], { cwd: dir, env, encoding: 'utf8' });
}
/** Crea los ficheros de test en un temporal FUERA del árbol, llama a `fn(dir)` y lo borra siempre. */
function conFixture(nombres, cuerpo, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum1934-'));
  try {
    for (const n of nombres) fs.writeFileSync(path.join(dir, `${n}.test.mjs`), cuerpo(n));
    return fn(dir);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const vacio = (n) => `import test from 'node:test';\ntest('${n}', () => {});\n`;
const corridos = (tap) => [...String(tap).matchAll(/^ok \d+ - (\w+)$/gm)].map((m) => m[1]).sort();

test('SCRUM-1934 · ③ el reparto es el de node --test-shard: cada fichero en UN trozo, y el orden de entrada no lo cambia', () => {
  const nombres = ['g', 'e', 'a', 'c', 'b', 'd', 'f'];
  conFixture(nombres, vacio, (dir) => {
    const todos = nombres.map((n) => `${n}.test.mjs`);
    for (let k = 1; k <= 2; k++) {
      const esperado = listaDelTrozo(todos, k, 2).map((f) => f.replace('.test.mjs', '')).sort();
      const enOrden = nodeTest(dir, [`--test-shard=${k}/2`, ...todos]);
      const alReves = nodeTest(dir, [`--test-shard=${k}/2`, ...[...todos].reverse()]);
      assert.equal(enOrden.status, 0, enOrden.stderr);
      assert.deepEqual(corridos(enOrden.stdout), esperado, `node y listaDelTrozo reparten igual el trozo ${k}`);
      assert.deepEqual(corridos(alReves.stdout), esperado, `el orden de entrada no cambia el trozo ${k}`);
    }
  });
  // Sobre el árbol de verdad: población, sin huecos ni dobles, y equilibrado.
  const arbol = ficherosDeLaTanda();
  assert.ok(arbol.length > 1000, `POBLACIÓN: sólo ${arbol.length} ficheros de test en el árbol`);
  const trozos = Array.from({ length: TROZOS }, (_, i) => listaDelTrozo(arbol, i + 1));
  assert.equal(trozos.flat().length, arbol.length, 'ningún fichero fuera ni dos veces');
  assert.equal(new Set(trozos.flat()).size, arbol.length);
  assert.ok(Math.max(...trozos.map((t) => t.length)) - Math.min(...trozos.map((t) => t.length)) <= 1);
  assert.equal(leerTrozo(`0/${TROZOS}`), null);
  assert.equal(leerTrozo(`${TROZOS + 1}/${TROZOS}`), null);
  assert.equal(leerTrozo(`1/${TROZOS + 1}`), null, 'un N distinto del de TROZOS dejaría ficheros fuera');
});

test('SCRUM-1934 · ④ el envoltorio aplica el trozo sin que lo herede ningún hijo, y si no puede no corre la tanda', () => {
  // La función pura.
  const ficheros = ['tests/a.test.mjs', 'tests/b.test.mjs'];
  const r = argsDelTrozo(['--test', '--test-force-exit', 'tests/*.test.mjs'], `2/${TROZOS}`, ficheros);
  assert.ok(r.ok);
  assert.deepEqual(r.args, ['--test', `--test-shard=2/${TROZOS}`, '--test-force-exit', 'tests/*.test.mjs']);
  assert.equal(argsDelTrozo(['--test', 'x.test.mjs'], `9/${TROZOS}`, ficheros).ok, false);
  assert.equal(argsDelTrozo(['-e', 'x.test.mjs'], `1/${TROZOS}`, ficheros).ok, false, 'sin --test no es la tanda');
  assert.equal(argsDelTrozo(['--test'], `1/${TROZOS}`, ficheros).ok, false, 'sin ficheros ni patrón no es la tanda');
  assert.equal(argsDelTrozo(['--test', '--test-shard=1/4', 'x.test.mjs'], `1/${TROZOS}`, ficheros).ok, false);

  // El envoltorio de verdad: el hijo NO ve TANDA_TROZO y recibe su trozo.
  const cuerpo = (n) => `import test from 'node:test';\nimport assert from 'node:assert';\n`
    + `test('${n}', () => { assert.equal(process.env.TANDA_TROZO, undefined, 'el hijo heredó TANDA_TROZO'); });\n`;
  conFixture(['a', 'b'], cuerpo, (dir) => {
    const envoltorio = path.join(RAIZ, 'scripts', 'tanda-con-veredicto.mjs');
    const orden = [envoltorio, 'node', '--test', '--test-reporter=tap', 'a.test.mjs', 'b.test.mjs'];
    const conTrozo = (trozo) => {
      const env = { ...process.env, TANDA_TROZO: trozo };
      for (const v of ['FORCE_COLOR', 'NODE_OPTIONS', 'NODE_TEST_CONTEXT']) delete env[v];
      return spawnSync(process.execPath, orden, { cwd: dir, env, encoding: 'utf8' });
    };
    const bien = conTrozo(`1/${TROZOS}`);
    assert.equal(bien.status, 0, bien.stdout + bien.stderr);
    assert.deepEqual(corridos(bien.stdout), ['a'], 'con 1/2 corre sólo el primer trozo, y en verde (no heredó)');
    assert.match(bien.stderr, /tanda · trozo 1\/\d+ \(--test-shard\)/);
    const mal = conTrozo(`7/${TROZOS}`);
    assert.equal(mal.status, 2, 'un trozo que no se puede aplicar sale con 2');
    assert.deepEqual(corridos(mal.stdout), [], '…y NO corre nada (ni la tanda entera en su lugar)');
  });
});

/** Un TAP de verdad, de node, con `pasan` verdes y `caen` rojos. */
function tapReal(pasan, caen = []) {
  const cuerpo = (n) => `import test from 'node:test';\nimport assert from 'node:assert';\n`
    + `test('${n}', () => { assert.ok(${caen.includes(n) ? 'false' : 'true'}); });\n`;
  return conFixture([...pasan, ...caen], cuerpo, (dir) => {
    const r = nodeTest(dir, [...pasan, ...caen].map((n) => `${n}.test.mjs`));
    assert.ok(/^# tests \d+$/m.test(r.stdout), `NO PUDE MIRAR: el TAP de node no trae resumen\n${r.stdout}`);
    return r.stdout;
  });
}
const estado = (k, codigo = 0) => ({ trozo: k, de: 2, codigo, ficheros: 1, inicio: 1700000000 + k });

test('SCRUM-1934 · ⑤ el agregador: VERDE sólo con todo; ROJO con un rojo o un paso caído; CIEGO si falta algo', () => {
  const uno = tapReal(['a', 'b']);
  const dos = tapReal(['c', 'd', 'e']);
  const conRojo = tapReal(['f'], ['g']);

  const verde = veredictoDeLosTrozos({ n: 2, trozos: [{ trozo: 1, estado: estado(1), tap: uno }, { trozo: 2, estado: estado(2), tap: dos }], resultadoTrozos: 'success' });
  assert.equal(verde.codigo, SALIDA.VERDE, JSON.stringify(verde.filas));
  // El TAP junto lo leen como el de UNA tanda los tres lectores de la casa, con las cifras sumadas.
  assert.deepEqual(integridadDelTap(verde.tap), { legible: true, motivo: null });
  assert.deepEqual(integridadTap(Buffer.from(verde.tap)), { ok: true, resumen: { tests: 5, fail: 0 } });
  const l = leerTap(verde.tap);
  assert.equal(l.entero, true, l.motivo);
  assert.equal(l.tests, 5);
  assert.equal(l.lineasDeTest, 5);
  assert.deepEqual([...l.nombres.keys()].sort(), ['a', 'b', 'c', 'd', 'e']);
  assert.equal((verde.tap.match(/^TAP version 13$/gm) ?? []).length, 1);
  assert.deepEqual([...verde.tap.matchAll(/^ok (\d+) /gm)].map((m) => Number(m[1])), [1, 2, 3, 4, 5], 'la numeración de raíz corre');
  assert.match(verde.tap, /^1\.\.5$/m);

  const rojo = veredictoDeLosTrozos({ n: 2, trozos: [{ trozo: 1, estado: estado(1), tap: uno }, { trozo: 2, estado: estado(2, 1), tap: conRojo }], resultadoTrozos: 'failure' });
  assert.equal(rojo.codigo, SALIDA.ROJO);
  assert.match(rojo.tap, /^# fail 1$/m);

  const fuera = veredictoDeLosTrozos({ n: 2, trozos: [{ trozo: 1, estado: estado(1), tap: uno }, { trozo: 2, estado: estado(2), tap: dos }], resultadoTrozos: 'failure' });
  assert.equal(fuera.codigo, SALIDA.ROJO, 'las dos tandas en 0 y el job de los trozos en failure: cayó un paso fuera de la tanda');
  const cancelado = veredictoDeLosTrozos({ n: 2, trozos: [{ trozo: 1, estado: estado(1), tap: uno }, { trozo: 2, estado: estado(2), tap: dos }], resultadoTrozos: 'cancelled' });
  assert.equal(cancelado.codigo, SALIDA.ROJO);

  const ciegos = {
    'falta un trozo': [{ trozo: 1, estado: estado(1), tap: uno }],
    'un trozo sin estado': [{ trozo: 1, estado: estado(1), tap: uno }, { trozo: 2, estado: null, tap: dos }],
    'un trozo sin TAP': [{ trozo: 1, estado: estado(1), tap: uno }, { trozo: 2, estado: estado(2), tap: null }],
    'un TAP cortado (sin resumen)': [{ trozo: 1, estado: estado(1), tap: uno }, { trozo: 2, estado: estado(2), tap: dos.slice(0, dos.indexOf('1..')) }],
    'un TAP con NUL': [{ trozo: 1, estado: estado(1), tap: uno }, { trozo: 2, estado: estado(2), tap: `\0\0${dos}` }],
    'un estado de otro reparto': [{ trozo: 1, estado: estado(1), tap: uno }, { trozo: 2, estado: { ...estado(2), de: 3 }, tap: dos }],
  };
  for (const [caso, trozos] of Object.entries(ciegos)) {
    const v = veredictoDeLosTrozos({ n: 2, trozos, resultadoTrozos: 'success' });
    assert.equal(v.codigo, SALIDA.CIEGO, `${caso}: tiene que salir CIEGO (2), no ${v.codigo}`);
    assert.equal(v.tap, null, `${caso}: sin TAP junto, para que el suelo y la señal digan «no pude mirar»`);
  }
  // CIEGO manda sobre ROJO: un trozo ausente no se tapa con el rojo del otro.
  assert.equal(veredictoDeLosTrozos({ n: 2, trozos: [{ trozo: 1, estado: estado(1, 1), tap: conRojo }], resultadoTrozos: 'failure' }).codigo, SALIDA.CIEGO);
  assert.equal(partirTap('ok 1 - x\n1..1\n# tests 1\nbasura\n').ok, false, 'detrás del resumen no puede haber otra cosa');
});

test('SCRUM-1934 · ⑥ el log spec junto trae UNA sección de fallos con los de todos los trozos', () => {
  const spec = (f) => `✔ algo (1ms)\n✖ ${f} (3ms)\nℹ tests 2\n✖ failing tests:\n\ntest at ${f}:1:1\n✖ cae (1ms)\n  Error: ${f}\n`;
  const junto = juntarSpec([{ trozo: 1, texto: spec('tests/uno.test.mjs') }, { trozo: 2, texto: spec('tests/dos.test.mjs') }]);
  const lineas = junto.split('\n');
  assert.equal(lineas.filter((x) => x.startsWith('✖ failing tests:')).length, 1);
  assert.deepEqual(fallosDeLaTanda(lineas).map((f) => f.fichero), ['tests/uno.test.mjs', 'tests/dos.test.mjs'],
    'intermitente-1281 ve los fallos de LOS DOS trozos: con dos secciones sólo leería la última y podría absolver la otra');
  assert.equal(fallosDeLaTanda(juntarSpec([{ trozo: 1, texto: '✔ a (1ms)\nℹ tests 1\n' }]).split('\n')), null, 'sin fallos, sin sección');
});
