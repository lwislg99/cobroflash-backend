// tests/scrum2039b-apendice-al-final.test.mjs — SCRUM-2039 (parte 2, S5)
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// UN MERGE CON `merge=union` SIN CONFLICTO NO ES UN REGISTRO BIEN JUNTADO.
//
// ── EL DAÑO, MEDIDO (11-dic-2026) ──────────────────────────────────────────────────────────
// `.gitattributes` da `merge=union` a `docs/master/*.md` y a `docs/equipo/cicatrices/*.md`. Dos
// apéndices añadidos al final del mismo registro se juntan SIN conflicto y, si comparten líneas
// («## Medido», la cabecera de una tabla…), ENTRELAZADOS. Pasó con 1956o (merge `2a61774a6`), con
// 1956f (`ad1c59d51`, el apéndice de la rama DELANTE de main entero) y con 1956q (`6b13c009c`).
// La lección es la entrada 8 de `docs/equipo/nunca-mas.md`.
//
// PASO 0 de esta pieza: `decidir()` de `scripts/conflicto-de-registro.mjs`, con los padres REALES de
// `2a61774a6` y de `6b13c009c`, devolvía EMPUJAR. El job empujaba el registro entrelazado.
//
// ── LA COMPROBACIÓN (la de S0) ─────────────────────────────────────────────────────────────
// Contra main: `git diff -U0 <main> <resultado> -- F` da UN solo tramo y empieza por `@@ -N,0`,
// con N = las líneas de F en main. Excepción, medida (`baa127332`): si main acaba SIN salto de
// línea, el tramo es `@@ -N +N,M @@` y su `-` es la última línea de main, repetida como primer `+`.
//
// ── QUÉ SE MIRA AQUÍ ───────────────────────────────────────────────────────────────────────
//   ① la comprobación, sola, en repos de juguete Y sobre los merges REALES de la casa;
//   ② el job: con main como «ours» (decisión del orquestador, 11-dic) y la comprobación encima,
//     POR EFECTO — si la rama del PR se movió en el remoto, y con qué texto;
//   ③ el paso del pre-push: los merges de main que la rama trae y aún no ha empujado.
// ═════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { temporal, borrarTemporal } from './_temporal.mjs';
// Por espacio de nombres: contra el código de antes, cada test cae por su aserción y no el fichero
// entero por un import que no existe. `decidir` y `gitReal` ya existían antes: van por su nombre, para
// que el censo de suelos (SCRUM-1179-B, tests/scrum775) sepa de qué `decidir` son los guards de aquí.
import { decidir, gitReal } from '../scripts/conflicto-de-registro.mjs';
import * as registro from '../scripts/conflicto-de-registro.mjs';
import * as prePush from '../scripts/pre-push.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'scripts', 'conflicto-de-registro.mjs');
const apendiceAlFinal = (...a) => registro.apendiceAlFinal(...a);
const registrosTraidosDeMain = (...a) => registro.registrosTraidosDeMain(...a);

// El rojo de cada pieza, declarado: lo ejecuta `npm run meta:mutaciones`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // SCRUM-2173 · Volver a hoy: sin mirar la rama, «no añadía nada» se acusa como «se perdió».
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'if (tramos.length === 0 && ramas.length) {',
    a: 'if (false) {',
    cae: '🔴 ① REAL 2173: los tres registros de los PR 3877 y 3882, el mismo blob en rama, main y resultado → BIEN',
  },
  {
    // SCRUM-2173 · Pasarse: dar por bueno todo resultado igual a main, trajera lo que trajera la rama.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'if (vistos.every((v) => v.blob === vistos[0].blob || v.sinAporte)) {',
    a: 'if (true) {',
    cae: '🔴 ③ 2173 · PRE-PUSH, CONTROL: el merge se queda con main y tira el apéndice de la rama → MAL',
  },
  {
    // SCRUM-2173 · Con que UNA de las ramas venga igual que main, vale: un apéndice perdido pasa.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'const ramas = [rama].flat();',
    a: 'const ramas = [rama].flat().slice(0, 1);',
    cae: '🔴 ① 2173 · CONTROL: con dos ramas mezcladas, basta con que UNA trajera un apéndice → MAL',
  },
  {
    // SCRUM-2173 · El pre-push deja de pasar la rama: vuelve la acusación falsa de #3877.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'fichero, rama: ficheros.get(fichero) }),',
    a: 'fichero }),',
    cae: '🔴 ③ 2173 · PRE-PUSH: los dos lados traen el registro IGUAL → BIEN, y sigue contado',
  },
  {
    // SCRUM-2173b · Volver a acusar a la rama que traía el registro tal como lo cogió de main.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'v.sinAporte = v.blob === b.blob;',
    a: 'v.sinAporte = false;',
    cae: '🔴 ③ 2173b · PRE-PUSH, historia cruzada: la rama traía el registro como lo cogió de main → BIEN',
  },
  {
    // SCRUM-2173b · Dar por «no aportó» a toda rama: el apéndice perdido vuelve a pasar.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'v.sinAporte = v.blob === b.blob;',
    a: 'v.sinAporte = true;',
    cae: '🔴 ③ 2173b · PRE-PUSH, historia cruzada, CONTROL: la rama SÍ añadió un tramo y la junta lo perdió → MAL',
  },
  {
    // SCRUM-2173b · Con dos bases, quedarse con la primera: perdona a la rama que revirtió el registro.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'if (bases.length === 1) return uno;',
    a: 'return uno;',
    cae: '🔴 ③ 2173b · PRE-PUSH, historia cruzada, CONTROL: la rama REVIRTIÓ el registro con un commit propio → MAL',
  },
  {
    // SCRUM-2173b · Mirar lo que tocó la rama contra una sola base: la reversión ni se lista.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'const a = tocados(p1, bases);',
    a: 'const a = tocados(p1, bases.slice(0, 1));',
    cae: '🔴 ③ 2173b · PRE-PUSH, historia cruzada, CONTROL: la rama REVIRTIÓ el registro con un commit propio → MAL',
  },
  {
    // SCRUM-2173b · No poder leer la base deja de ser «no pude mirar».
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'if (b.motivo) return { motivo: b.motivo };',
    a: 'if (b.motivo) return v;',
    cae: '🔴 ① 2173b · SUELO: si no se puede leer el merge-base → «no pude mirar», nunca BIEN ni MAL',
  },
  {
    // El job vuelve a empujar sin mirar el registro que dejó union.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'if (mezclados.length) {',
    a: 'if (false) {',
    cae: '🔴 ② JOB: un registro ENTRELAZADO por union → la rama NO se mueve, y el resumen dice fichero y tramos',
  },
  {
    // El orden de hoy: el PR como «ours», y union pone su apéndice DELANTE del de main.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'const resuelto = mezclar(git, { cabeza: main, main: cabeza, fuente: main });',
    a: 'const resuelto = mezclar(git, { cabeza, main, fuente: main });',
    cae: '🔴 ② JOB: dos apéndices al final que no se mezclan → se empuja main entero + el del PR DETRÁS',
  },
  {
    // Dos tramos o más se dan por buenos: el entrelazado de 1956o pasa.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'if (tramos.length !== 1) {',
    a: 'if (tramos.length < 1) {',
    cae: '🔴 ① REAL: 2a61774a6 (1956o) sale MEZCLADO, con sus dos tramos',
  },
  {
    // Un tramo en cualquier sitio vale: el apéndice delante de main entero (1956f) pasa.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'if (ini === n && cnt === 0) return { estado: \'BIEN\', tramos, n };',
    a: 'if (cnt === 0) return { estado: \'BIEN\', tramos, n };',
    cae: '🔴 ① REAL: ad1c59d51 (1956f) sale MAL: un tramo, pero en -0,0 y no al final',
  },
  {
    // Sin la excepción, un registro de main sin salto final no deja empujar nunca (64 de 1.522).
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: 'if (sinSalto && ini === n && cnt === 1',
    a: 'if (false && ini === n && cnt === 1',
    cae: '① REAL: baa127332 (1956f rehecho) sale BIEN — main acababa sin salto de línea',
  },
  {
    // La excepción demasiado ancha: cualquier sustitución de la última línea pasa.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: "&& cuerpo[0] === '-' + ultima && (cuerpo[1] || '').startsWith('\\\\') && cuerpo[2] === '+' + ultima",
    a: '',
    cae: '🔴 ① sin salto final, pero la última línea de main CAMBIA → MAL',
  },
  {
    // La última línea sin salto no se cuenta: N sale uno corto en 64 registros de main.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: "(t && !t.endsWith('\\n') ? 1 : 0)",
    a: '0',
    cae: '🔴 ① contarLineas: cuenta como `grep -c` con un vacío, con salto final y sin él',
  },
  {
    // El pre-push deja de mirar los merges sin empujar.
    fichero: 'scripts/conflicto-de-registro.mjs',
    de: "['rev-list', '--merges', '--topo-order', cabeza, '--not', ...excluir]",
    a: "['rev-list', '--merges', '--topo-order', cabeza, '--not', cabeza]",
    cae: '🔴 ③ PRE-PUSH: la rama trae main con el registro entrelazado → MAL, con el fichero',
  },
  {
    // El pre-push ve el registro mal juntado y aun así sale en verde.
    fichero: 'scripts/pre-push.mjs',
    de: "lineas.push('     a correr esto. Cómo, con el guion: docs/equipo/nunca-mas.md, entrada 8.');\n    return { codigo: SALIDA_HALLAZGO, lineas };",
    a: "lineas.push('     a correr esto. Cómo, con el guion: docs/equipo/nunca-mas.md, entrada 8.');\n    return { codigo: SALIDA_VERDE, lineas };",
    cae: '🔴 ③ PRE-PUSH, el veredicto: MAL es ROJO (1) y dice fichero y tramos; no pude mirar es CIEGO (2)',
  },
  {
    // El resumen del job ya no dice cuál ni dónde.
    fichero: '.github/workflows/conflicto-de-registro.yml',
    de: '(v.mezclados || []).map((m) => m.fichero + " (" + m.tramos.join(" · ") + ")")',
    a: '[]',
    cae: '🔴 ② JOB: un registro ENTRELAZADO por union → la rama NO se mueve, y el resumen dice fichero y tramos',
  },
];

const F = 'docs/master/SCRUM-9001.md';

// El juguete de S0 (docs/master/SCRUM-2039.md): O en la rama, N en main, con líneas en común.
const BASE = '# SCRUM-T · registro\n\nPrimer tramo.\n';
const AP_O = '\n# Apéndice O\n\nLo que hizo O.\n\n## Aceptación → dónde se ve\n\n| punto | dónde |\n|---|---|\n| O1 | aquí |\n\n## Medido\n\nO midió 3 de 3.\n';
const AP_N = '\n# Apéndice N\n\nLo que hizo N.\n\n## Aceptación → dónde se ve\n\n| punto | dónde |\n|---|---|\n| N1 | aquí |\n| N2 | allí |\n\n## Medido\n\nN midió 4 de 4.\n';
// Dos apéndices sin líneas en común (salvo el blanco): union no tiene nada que casar.
const AP_PR = '\n## la del PR\n';
const AP_MAIN = '\n## la de main\n';

/** Repo con la regla `union` desde la base, `main` y una rama `pr` que tocan el mismo registro. */
function repo({ pr, main }) {
  const dir = temporal('scrum2039b-');
  const g = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' }).trim();
  const escribir = (f, txt) => {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), txt);
  };
  g('init', '-q', '-b', 'main');
  g('config', 'core.autocrlf', 'false');
  g('config', 'user.email', 'scrum2039b@test');
  g('config', 'user.name', 'scrum2039b');
  escribir('.gitattributes', 'docs/master/*.md merge=union\n');
  escribir(F, BASE);
  g('add', '-A');
  g('commit', '-qm', 'base');
  g('checkout', '-qb', 'pr');
  escribir(F, BASE + pr);
  g('commit', '-qam', 'pr');
  g('checkout', '-q', 'main');
  escribir(F, BASE + main);
  g('commit', '-qam', 'main');
  return { dir, g, escribir, cabeza: g('rev-parse', 'pr'), main: g('rev-parse', 'main') };
}

function conRepo(opciones, fn) {
  const r = repo(opciones);
  try { return fn(r); } finally { borrarTemporal(r.dir); }
}

/** Un repo con un commit por versión del registro, para comparar dos cualesquiera. */
function versiones(textos, fn) {
  const dir = temporal('scrum2039b-v-');
  const g = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' }).trim();
  try {
    g('init', '-q', '-b', 'main');
    g('config', 'core.autocrlf', 'false');
    g('config', 'user.email', 'scrum2039b@test');
    g('config', 'user.name', 'scrum2039b');
    fs.mkdirSync(path.join(dir, 'docs', 'master'), { recursive: true });
    const shas = textos.map((t, i) => {
      fs.writeFileSync(path.join(dir, F), t);
      g('add', '-A');
      g('commit', '-qm', 'v' + i, '--allow-empty');
      return g('rev-parse', 'HEAD');
    });
    return fn(gitReal(dir), shas);
  } finally { borrarTemporal(dir); }
}

const ARMADO = { number: 1, autoMergeRequest: { enabledAt: '2026-12-11T00:00:00Z' } };

// ═════════════════════════════════════════════════════════════════════════════════════════
// ① LA COMPROBACIÓN
// ═════════════════════════════════════════════════════════════════════════════════════════

// El N de la comprobación, con respuestas que se saben de antemano (SCRUM-846c).
test('🔴 ① contarLineas: cuenta como `grep -c` con un vacío, con salto final y sin él', () => {
  assert.equal(registro.contarLineas('a\nb\n'), 2);
  assert.equal(registro.contarLineas('a\nb'), 2, '🔴 la última línea sin salto también cuenta');
  assert.equal(registro.contarLineas('\n\n'), 2, '🔴 una línea en blanco es una línea');
  assert.equal(registro.contarLineas(''), 0, '🔴 un texto vacío no tiene ninguna línea');
});

test('① juguete: main + apéndice detrás → BIEN, un tramo en -N,0', () => {
  versiones([BASE + AP_N, BASE + AP_N + AP_O], (git, [m, r]) => {
    const v = apendiceAlFinal(git, { main: m, resultado: r, fichero: F });
    assert.equal(v.estado, 'BIEN', JSON.stringify(v));
    // Las cifras del juguete de S0 (SCRUM-2039.md): N = 18, y el apéndice O son 14 líneas.
    assert.deepEqual(v.tramos, ['@@ -18,0 +19,14 @@']);
    assert.equal(v.n, 18);
  });
});

test('🔴 ① juguete: el apéndice DELANTE del de main, en un bloque → MAL', () => {
  versiones([BASE + AP_N, BASE + AP_O + AP_N], (git, [m, r]) => {
    const v = apendiceAlFinal(git, { main: m, resultado: r, fichero: F });
    assert.equal(v.estado, 'MAL', JSON.stringify(v));
    assert.equal(v.tramos.length, 1);
  });
});

test('🔴 ① juguete: el resultado no añade nada a main → MAL (el apéndice se perdió)', () => {
  versiones([BASE + AP_N, BASE + AP_N], (git, [m, r]) => {
    const v = apendiceAlFinal(git, { main: m, resultado: r, fichero: F });
    assert.equal(v.estado, 'MAL', JSON.stringify(v));
    assert.equal(v.tramos.length, 0);
  });
});

// ── SCRUM-2173 · «LA RAMA NO AÑADÍA NADA» NO ES «SE PERDIÓ» ─────────────────────────────────────
test('🔴 ① 2173 · la rama traía el registro IGUAL que main → BIEN: no había nada que perder', () => {
  versiones([BASE + AP_N, BASE + AP_N, BASE + AP_N], (git, [rama, m, r]) => {
    const v = apendiceAlFinal(git, { main: m, resultado: r, fichero: F, rama });
    assert.equal(v.estado, 'BIEN', JSON.stringify(v));
    assert.match(v.porque, /la rama no añadía nada/);
  });
});

test('🔴 ① 2173 · CONTROL: la rama SÍ traía un apéndice y el resultado es main a secas → MAL, se perdió', () => {
  versiones([BASE + AP_O, BASE + AP_N, BASE + AP_N], (git, [rama, m, r]) => {
    const v = apendiceAlFinal(git, { main: m, resultado: r, fichero: F, rama });
    assert.equal(v.estado, 'MAL', JSON.stringify(v));
    assert.match(v.porque, /el apéndice se perdió/);
  });
});

test('🔴 ① 2173 · CONTROL: con dos ramas mezcladas, basta con que UNA trajera un apéndice → MAL', () => {
  versiones([BASE + AP_O, BASE + AP_N, BASE + AP_N], (git, [conApendice, m, r]) => {
    for (const rama of [[conApendice, m], [m, conApendice]]) {
      const v = apendiceAlFinal(git, { main: m, resultado: r, fichero: F, rama });
      assert.equal(v.estado, 'MAL', JSON.stringify(v));
    }
  });
});

test('🔴 ① 2173 · SUELO: una rama que no se puede leer → «no pude mirar», nunca BIEN', () => {
  versiones([BASE + AP_N, BASE + AP_N], (git, [m, r]) => {
    const v = apendiceAlFinal(git, { main: m, resultado: r, fichero: F, rama: 'no-existe' });
    assert.equal(v.estado, 'NO-PUDE-MIRAR', JSON.stringify(v));
  });
});

test('① sin salto final en main: la misma línea, con salto, y el apéndice detrás → BIEN', () => {
  versiones(['a\nb', 'a\nb\nc\n'], (git, [m, r]) => {
    const v = apendiceAlFinal(git, { main: m, resultado: r, fichero: F });
    assert.equal(v.estado, 'BIEN', JSON.stringify(v));
    assert.match(v.porque || '', /sin salto/);
  });
});

test('🔴 ① sin salto final, pero la última línea de main CAMBIA → MAL', () => {
  versiones(['a\nb', 'a\nB\nc\n'], (git, [m, r]) => {
    const v = apendiceAlFinal(git, { main: m, resultado: r, fichero: F });
    assert.equal(v.estado, 'MAL', JSON.stringify(v));
  });
});

test('🔴 ① SUELO: un registro que no está en main → «no pude mirar», nunca BIEN', () => {
  versiones(['x\n', 'x\n'], (git, [m]) => {
    const v = apendiceAlFinal(git, { main: m, resultado: m, fichero: 'docs/master/NO-EXISTE.md' });
    assert.equal(v.estado, 'NO-PUDE-MIRAR', JSON.stringify(v));
  });
});

// ── Los merges REALES de la casa. Si el clon no los tiene, es un clon superficial: se dice. ──
const gitCasa = gitReal(RAIZ);
const R1956 = 'docs/master/SCRUM-1956.md';
function hayCommits(...shas) {
  for (const s of shas) {
    const r = gitCasa(['cat-file', '-e', s + '^{commit}']);
    assert.equal(r.status, 0, `🔴 CIEGO: falta ${s} en este clon (¿superficial?). Sin la historia no hay control real.`);
  }
}

test('🔴 ① REAL: 2a61774a6 (1956o) sale MEZCLADO, con sus dos tramos', () => {
  hayCommits('2a61774a6');
  const v = apendiceAlFinal(gitCasa, { main: '2a61774a6^2', resultado: '2a61774a6', fichero: R1956 });
  assert.equal(v.estado, 'MAL', JSON.stringify(v));
  assert.equal(v.n, 1234);
  assert.equal(v.tramos.length, 2, JSON.stringify(v.tramos));
  assert.match(v.tramos[0], /^@@ -1094,0 /);
  assert.match(v.tramos[1], /^@@ -1185,0 /);
  // El diagnóstico que lee quien corre el pre-push: no «no está al final», sino ENTRELAZADO.
  assert.match(v.porque, /entrelazado/);
});

test('① REAL: acab85622 (1956o rehecho) sale BIEN contra el main de aquel merge', () => {
  hayCommits('2a61774a6', 'acab85622');
  const v = apendiceAlFinal(gitCasa, { main: '2a61774a6^2', resultado: 'acab85622', fichero: R1956 });
  assert.equal(v.estado, 'BIEN', JSON.stringify(v));
  assert.deepEqual(v.tramos, ['@@ -1234,0 +1235,78 @@']);
});

// #3877 y #3882 salían de ramas que entraron en main (#3867, #3866, #3864) con el registro ya escrito.
// Se usan los commits de ESAS ramas, que están en main: los merges de #3877 y #3882 no lo están.
test('🔴 ① REAL 2173: los tres registros de los PR 3877 y 3882, el mismo blob en rama, main y resultado → BIEN', () => {
  for (const [n, main, rama] of [
    [2134, '7efc6160f', 'c49c8765c'],
    [1748, '56788778e', '8ad2360ff'],
    [2155, 'c0a421a36', 'a7dbfde96'],
  ]) {
    hayCommits(main, rama);
    const v = apendiceAlFinal(gitCasa, { main, resultado: main, rama, fichero: `docs/master/SCRUM-${n}.md` });
    assert.equal(v.estado, 'BIEN', n + ' ' + JSON.stringify(v));
    assert.match(v.porque, /la rama no añadía nada/);
  }
});

test('🔴 ① REAL: ad1c59d51 (1956f) sale MAL: un tramo, pero en -0,0 y no al final', () => {
  hayCommits('ad1c59d51');
  const v = apendiceAlFinal(gitCasa, { main: 'ad1c59d51^2', resultado: 'ad1c59d51', fichero: R1956 });
  assert.equal(v.estado, 'MAL', JSON.stringify(v));
  assert.equal(v.n, 386);
  assert.deepEqual(v.tramos, ['@@ -0,0 +1,100 @@']);
});

test('① REAL: baa127332 (1956f rehecho) sale BIEN — main acababa sin salto de línea', () => {
  hayCommits('ad1c59d51', 'baa127332');
  const v = apendiceAlFinal(gitCasa, { main: 'ad1c59d51^2', resultado: 'baa127332', fichero: R1956 });
  assert.equal(v.estado, 'BIEN', JSON.stringify(v));
  assert.deepEqual(v.tramos, ['@@ -386 +386,120 @@']);
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// ② LA DECISIÓN Y EL JOB
// ═════════════════════════════════════════════════════════════════════════════════════════

test('🔴 ② decidir: el juguete de S0 (O y N con líneas en común) → NO-EMPUJA, APENDICE-MEZCLADO', () => {
  conRepo({ pr: AP_O, main: AP_N }, (r) => {
    const v = decidir(gitReal(r.dir), { pr: ARMADO, cabeza: r.cabeza, main: r.main, mensaje: 'm' });
    assert.equal(v.accion, 'NO-EMPUJA', JSON.stringify(v));
    assert.equal(v.causa, 'APENDICE-MEZCLADO');
    assert.deepEqual(v.mezclados.map((m) => m.fichero), [F]);
    assert.ok(v.mezclados[0].tramos.length >= 2, JSON.stringify(v.mezclados));
  });
});

test('🔴 ② decidir: apéndices sin líneas en común → EMPUJAR, con main entero y el del PR DETRÁS', () => {
  conRepo({ pr: AP_PR, main: AP_MAIN }, (r) => {
    const v = decidir(gitReal(r.dir), { pr: ARMADO, cabeza: r.cabeza, main: r.main, mensaje: 'm' });
    assert.equal(v.accion, 'EMPUJAR', JSON.stringify(v));
    assert.equal(r.g('show', `${v.commit}:${F}`) + '\n', BASE + AP_MAIN + AP_PR.slice(1));
    // El merge sigue siendo hijo de la cabeza del PR (si no, el push no sería de avance rápido).
    assert.equal(r.g('rev-parse', `${v.commit}^1`), r.cabeza);
    assert.equal(r.g('rev-parse', `${v.commit}^2`), r.main);
  });
});

test('🔴 ② decidir REAL: los padres de 2a61774a6 (1956o) ya no dan el registro entrelazado', () => {
  hayCommits('2a61774a6', 'acab85622');
  const v = decidir(gitCasa, { pr: ARMADO, cabeza: '2a61774a6^1', main: '2a61774a6^2', mensaje: 'scrum2039b' });
  if (v.accion === 'EMPUJAR') {
    // Con main como «ours», lo que empujaría es main entero + 1956o: el rehecho de la S5.
    const hecho = gitCasa(['rev-parse', `${v.commit}:${R1956}`]).stdout.trim();
    const rehecho = gitCasa(['rev-parse', `acab85622:${R1956}`]).stdout.trim();
    assert.equal(hecho, rehecho, '🔴 empujaría un SCRUM-1956.md distinto del rehecho a mano');
  } else {
    assert.equal(v.causa, 'APENDICE-MEZCLADO', JSON.stringify(v));
  }
});

// ── El job, POR EFECTO. Mismo banco que tests/scrum839e (no se importa: registraría sus tests). ──
function guionDelPaso(texto, nombre) {
  const lineas = texto.split('\n');
  const i = lineas.findIndex((l) => l.trim().replace(/^- /, '') === 'name: ' + nombre);
  if (i < 0) return null;
  const j = lineas.findIndex((l, k) => k > i && /^\s*run: \|/.test(l));
  if (j < 0) return null;
  const sangria = (lineas[j].match(/^\s*/) || [''])[0].length + 2;
  const fin = lineas.findIndex((l, k) => k > j && l.trim() !== ''
    && (l.match(/^\s*/) || [''])[0].length < sangria);
  return lineas.slice(j + 1, fin < 0 ? lineas.length : fin).join('\n');
}

const GH_FALSO = `
import fs from 'node:fs';
const args = process.argv.slice(2);
if (args[0] === 'api') { console.log('123'); process.exit(0); }
if (args[0] === 'pr' && args[1] === 'list') {
  const campos = (args[args.indexOf('--json') + 1] || '').split(',');
  const prs = JSON.parse(fs.readFileSync(process.env.LISTA, 'utf8'));
  console.log(JSON.stringify(prs.map((p) => Object.fromEntries(campos.filter((c) => c in p).map((c) => [c, p[c]])))));
  process.exit(0);
}
process.exit(0);
`;

const RAMA = 'scrum-9001-un-registro';

function bancoDelJob({ pr, main }) {
  const banco = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2039b-job-'));
  const r = repo({ pr, main });
  try {
    const origen = path.join(banco, 'origen.git');
    execFileSync('git', ['init', '-q', '--bare', origen]);
    r.g('push', '-q', origen, 'main', `pr:refs/heads/${RAMA}`, 'pr:refs/pull/9001/head');
    const clon = path.join(banco, 'clon');
    execFileSync('git', ['clone', '-q', origen, clon]);
    fs.mkdirSync(path.join(clon, 'scripts'));
    fs.copyFileSync(SCRIPT, path.join(clon, 'scripts', 'conflicto-de-registro.mjs'));
    fs.writeFileSync(path.join(banco, 'lista.json'), JSON.stringify([{
      number: 9001, headRefName: RAMA, headRefOid: r.cabeza, isCrossRepository: false, autoMergeRequest: ARMADO.autoMergeRequest,
    }]));
    const paso = guionDelPaso(fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'conflicto-de-registro.yml'), 'utf8'),
      'Resolver los conflictos de solo registro');
    assert.ok(paso, '🔴 no encuentro el paso «Resolver los conflictos de solo registro»');
    fs.mkdirSync(path.join(banco, 'bin'));
    fs.writeFileSync(path.join(banco, 'bin', 'gh.mjs'), GH_FALSO);
    fs.writeFileSync(path.join(banco, 'bin', 'gh'), '#!/bin/bash\nexec node "$(dirname "$0")/gh.mjs" "$@"\n');
    fs.chmodSync(path.join(banco, 'bin', 'gh'), 0o755);
    fs.writeFileSync(path.join(banco, 'paso.sh'), paso);
    fs.writeFileSync(path.join(banco, 'correr.sh'),
      '#!/bin/bash\nD="$(cd "$(dirname "$0")" && pwd)"\nexport PATH="$D/bin:$PATH"\nexec bash "$D/paso.sh"\n');
    fs.writeFileSync(path.join(banco, 'resumen.md'), '');
    let codigo = 0;
    let log = '';
    try {
      log = execFileSync('bash', [path.join(banco, 'correr.sh')], {
        cwd: clon, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env, LISTA: path.join(banco, 'lista.json'), GH_TOKEN: 'x', APP_TOKEN: 'x', SLUG: 'yaqu-bot',
          GITHUB_STEP_SUMMARY: path.join(banco, 'resumen.md'), GITHUB_OUTPUT: path.join(banco, 'salida.txt'),
        },
      });
    } catch (e) {
      codigo = e.status;
      log = String(e.stdout || '') + String(e.stderr || '');
    }
    const ahora = execFileSync('git', ['--git-dir', origen, 'rev-parse', `refs/heads/${RAMA}`], { encoding: 'utf8' }).trim();
    const texto = execFileSync('git', ['--git-dir', origen, 'show', `refs/heads/${RAMA}:${F}`], { encoding: 'utf8' });
    return { codigo, log, resumen: fs.readFileSync(path.join(banco, 'resumen.md'), 'utf8'), empujado: ahora !== r.cabeza, texto };
  } finally {
    borrarTemporal(r.dir);
    fs.rmSync(banco, { recursive: true, force: true });
  }
}

test('🔴 ② JOB: un registro ENTRELAZADO por union → la rama NO se mueve, y el resumen dice fichero y tramos', () => {
  const j = bancoDelJob({ pr: AP_O, main: AP_N });
  assert.equal(j.empujado, false, '🔴 el job empujó un registro entrelazado.\n' + j.log + j.resumen);
  assert.equal(j.codigo, 0, '🔴 un registro que queda a mano no es una avería: no pinta rojo.\n' + j.log);
  assert.match(j.resumen, /APENDICE-MEZCLADO/, j.resumen);
  assert.ok(j.resumen.includes(F), '🔴 el resumen no nombra el fichero:\n' + j.resumen);
  assert.match(j.resumen, /@@ -\d+,0 \+\d+(,\d+)? @@ · @@ -/, '🔴 el resumen no da los tramos:\n' + j.resumen);
});

test('🔴 ② JOB: dos apéndices al final que no se mezclan → se empuja main entero + el del PR DETRÁS', () => {
  const j = bancoDelJob({ pr: AP_PR, main: AP_MAIN });
  assert.equal(j.empujado, true, '🔴 un registro bien juntado dejó de resolverse solo.\n' + j.log + j.resumen);
  assert.equal(j.codigo, 0, j.log);
  assert.match(j.resumen, /EMPUJADO/);
  assert.equal(j.texto, BASE + AP_MAIN + AP_PR.slice(1), '🔴 el registro empujado no es «main entero + el del PR detrás»');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// ③ EL PASO DEL PRE-PUSH
// ═════════════════════════════════════════════════════════════════════════════════════════

/** La rama `pr` trae `main` con `git merge`, como manda la A4. Devuelve el SHA del merge. */
function traerMain(r) {
  r.g('checkout', '-q', 'pr');
  r.g('merge', '-q', '--no-edit', 'main');
  return r.g('rev-parse', 'HEAD');
}

test('🔴 ③ PRE-PUSH: la rama trae main con el registro entrelazado → MAL, con el fichero', () => {
  conRepo({ pr: AP_O, main: AP_N }, (r) => {
    traerMain(r);
    const v = registrosTraidosDeMain(gitReal(r.dir), { cabeza: 'HEAD', main: 'main', excluir: [r.cabeza] });
    assert.equal(v.estado, 'MAL', JSON.stringify(v));
    assert.equal(v.merges.length, 1);
    assert.deepEqual(v.ficheros.filter((f) => f.estado === 'MAL').map((f) => f.fichero), [F]);
  });
});

test('③ PRE-PUSH: el registro REHECHO después del merge («main entero + el mío») → BIEN', () => {
  conRepo({ pr: AP_O, main: AP_N }, (r) => {
    traerMain(r);
    r.escribir(F, BASE + AP_N + AP_O);
    r.g('commit', '-qam', 'registro rehecho');
    const v = registrosTraidosDeMain(gitReal(r.dir), { cabeza: 'HEAD', main: 'main', excluir: [r.cabeza] });
    assert.equal(v.estado, 'BIEN', JSON.stringify(v));
    assert.deepEqual(v.ficheros.map((f) => f.fichero), [F]);
  });
});

test('🔴 ③ 2173 · PRE-PUSH: los dos lados traen el registro IGUAL → BIEN, y sigue contado', () => {
  conRepo({ pr: AP_N, main: AP_N }, (r) => {
    traerMain(r);
    const v = registrosTraidosDeMain(gitReal(r.dir), { cabeza: 'HEAD', main: 'main', excluir: [r.cabeza] });
    assert.equal(v.estado, 'BIEN', JSON.stringify(v));
    assert.deepEqual(v.ficheros.map((f) => f.fichero), [F]);
  });
});

test('🔴 ③ 2173 · PRE-PUSH, CONTROL: el merge se queda con main y tira el apéndice de la rama → MAL', () => {
  conRepo({ pr: AP_O, main: AP_N }, (r) => {
    traerMain(r);
    r.escribir(F, BASE + AP_N);
    r.g('commit', '-qam', 'el apéndice de la rama, perdido');
    const v = registrosTraidosDeMain(gitReal(r.dir), { cabeza: 'HEAD', main: 'main', excluir: [r.cabeza] });
    assert.equal(v.estado, 'MAL', JSON.stringify(v));
    assert.match(v.ficheros[0].porque, /el apéndice se perdió/);
  });
});

// ── SCRUM-2173b · LA RAMA TRAÍA UNA VERSIÓN ANTERIOR DEL PROPIO MAIN ────────────────────────────
// La historia de #3880, en juguete. La rama trajo main cuando el registro acababa de entrar por la
// rama `otra`; luego main le añadió un tramo. Con `otra` mezclada en los dos lados hay DOS bases:
// una sin el tramo N (la más reciente, la que da `git merge-base` a secas) y otra con él.
function conHistoriaCruzada(laRama, fn) {
  conRepo({ pr: AP_PR, main: AP_MAIN }, (r) => {
    let hora = 1766500000;
    const c = (rama, desde, ...pasos) => {
      r.g('checkout', '-q', ...(desde ? ['-B', rama, desde] : [rama]));
      for (const p of pasos) {
        hora += 60;
        process.env.GIT_COMMITTER_DATE = hora + ' +0000';
        p();
      }
    };
    const antes = process.env.GIT_COMMITTER_DATE;
    const pone = (f, txt) => () => { r.escribir(f, txt); r.g('add', '-A'); r.g('commit', '-qm', f); };
    const trae = (ref) => () => r.g('merge', '-q', '--no-ff', '--no-edit', ref);
    try {
      const raiz = r.g('rev-list', '--max-parents=0', 'main');
      c('otra', raiz, pone(F, BASE + AP_N));
      c('main', raiz, pone('x.txt', 'main\n'));
      const viejo = r.g('rev-parse', 'main');
      c('pr', viejo, trae('otra'), pone('y.txt', 'la rama\n'), ...(laRama === null ? [] : [pone(F, laRama)]));
      c('main', null, trae('otra'), pone(F, BASE + AP_N + AP_O));
      const p1 = r.g('rev-parse', 'pr');
      assert.deepEqual(r.g('merge-base', '--all', p1, 'main').split('\n'), [viejo, r.g('rev-parse', 'otra')], 'el juguete tiene que tener dos bases, la vieja primero');
      c('pr', null, () => {
        r.g('merge', '-q', '--no-commit', 'main');
        r.g('checkout', 'main', '--', F); // la junta se queda con main, byte a byte
        r.g('commit', '-qm', 'trae main');
      });
      return fn(gitReal(r.dir), { p1, main: r.g('rev-parse', 'main') });
    } finally {
      if (antes === undefined) delete process.env.GIT_COMMITTER_DATE; else process.env.GIT_COMMITTER_DATE = antes;
    }
  });
}
const prePushCruzado = (git, { p1, main }) => registrosTraidosDeMain(git, { cabeza: 'pr', main, excluir: [p1, main] });

test('🔴 ③ 2173b · PRE-PUSH, historia cruzada: la rama traía el registro como lo cogió de main → BIEN', () => {
  conHistoriaCruzada(null, (git, s) => {
    const v = prePushCruzado(git, s);
    assert.equal(v.estado, 'BIEN', JSON.stringify(v));
    assert.deepEqual(v.ficheros.map((f) => f.fichero), [F], 'sigue contado');
    assert.match(v.ficheros[0].porque, /la rama no añadía nada/);
  });
});

test('🔴 ③ 2173b · PRE-PUSH, historia cruzada, CONTROL: la rama SÍ añadió un tramo y la junta lo perdió → MAL', () => {
  conHistoriaCruzada(BASE + AP_N + AP_PR, (git, s) => {
    const v = prePushCruzado(git, s);
    assert.equal(v.estado, 'MAL', JSON.stringify(v));
    assert.match(v.ficheros[0].porque, /el apéndice se perdió/);
  });
});

test('🔴 ③ 2173b · PRE-PUSH, historia cruzada, CONTROL: la rama REVIRTIÓ el registro con un commit propio → MAL', () => {
  conHistoriaCruzada(BASE, (git, s) => {
    const v = prePushCruzado(git, s);
    assert.equal(v.estado, 'MAL', JSON.stringify(v));
    assert.deepEqual(v.ficheros.map((f) => f.fichero), [F]);
  });
});

test('🔴 ① 2173b · CONTROL: dos bases que cambiaron el registro cada una por su lado → MAL, no se elige', () => {
  conHistoriaCruzada(null, (git, { p1, main }) => {
    const base = git(['merge-base', '--all', p1, main]).stdout.trim().split('\n');
    const blobs = new Map([[base[0], 'a'.repeat(40)], [base[1], 'b'.repeat(40)], [p1, 'b'.repeat(40)]]);
    const conBasesDistintas = (args) => (args[0] === 'ls-tree' && blobs.has(args[3])
      ? { status: 0, stdout: `100644 blob ${blobs.get(args[3])}\t${F}\0`, stderr: '' } : git(args));
    const v = apendiceAlFinal(conBasesDistintas, { main, resultado: main, fichero: F, rama: { rama: p1, de: main } });
    assert.equal(v.estado, 'MAL', JSON.stringify(v));
  });
});

test('🔴 ① 2173b · SUELO: si no se puede leer el merge-base → «no pude mirar», nunca BIEN ni MAL', () => {
  conHistoriaCruzada(null, (git, { p1, main }) => {
    for (const roto of [{ status: 128, stdout: '', stderr: 'fatal: roto' }, { status: 1, stdout: '', stderr: '' }, { status: 0, stdout: '', stderr: '' }]) {
      const sinBase = (args) => (args[0] === 'merge-base' ? roto : git(args));
      const v = apendiceAlFinal(sinBase, { main, resultado: main, fichero: F, rama: { rama: p1, de: main } });
      assert.equal(v.estado, 'NO-PUDE-MIRAR', JSON.stringify(v));
    }
  });
});

test('③ PRE-PUSH: un merge YA empujado no se vuelve a mirar, y se dice que no hay ninguno', () => {
  conRepo({ pr: AP_O, main: AP_N }, (r) => {
    const m = traerMain(r);
    const v = registrosTraidosDeMain(gitReal(r.dir), { cabeza: 'HEAD', main: 'main', excluir: [m] });
    assert.equal(v.estado, 'NADA', JSON.stringify(v));
    assert.equal(v.merges.length, 0);
  });
});

test('🔴 ③ PRE-PUSH REAL: 2a61774a6 sin empujar → MAL; acab85622 encima → BIEN', () => {
  hayCommits('2a61774a6', 'acab85622');
  const excluir = ['2a61774a6^1', '2a61774a6^2'];
  const mal = registrosTraidosDeMain(gitCasa, { cabeza: '2a61774a6', main: '2a61774a6^2', excluir });
  assert.equal(mal.estado, 'MAL', JSON.stringify(mal));
  assert.deepEqual(mal.ficheros.map((f) => f.fichero), [R1956]);
  const bien = registrosTraidosDeMain(gitCasa, { cabeza: 'acab85622', main: '2a61774a6^2', excluir });
  assert.equal(bien.estado, 'BIEN', JSON.stringify(bien));
});

test('🔴 ③ PRE-PUSH, el veredicto: MAL es ROJO (1) y dice fichero y tramos; no pude mirar es CIEGO (2)', () => {
  const mal = prePush.veredictoDeRegistros({
    estado: 'MAL', merges: ['m'], ficheros: [{ fichero: F, estado: 'MAL', tramos: ['@@ -4,0 +5,2 @@', '@@ -9,0 +12,1 @@'], porque: 'x' }],
  });
  assert.equal(mal.codigo, 1);
  assert.ok(mal.lineas.join('\n').includes(F));
  assert.match(mal.lineas.join('\n'), /@@ -4,0 \+5,2 @@ · @@ -9,0/);
  assert.match(mal.lineas.join('\n'), /nunca-mas\.md, entrada 8/);
  assert.equal(prePush.veredictoDeRegistros({ estado: 'NO-PUDE-MIRAR', motivo: 'm', merges: [], ficheros: [] }).codigo, 2);
  assert.equal(prePush.veredictoDeRegistros(undefined).codigo, 2);
  const nada = prePush.veredictoDeRegistros({ estado: 'NADA', merges: [], ficheros: [] });
  assert.equal(nada.codigo, 0);
  assert.match(nada.lineas.join('\n'), /merges de main sin empujar: 0 · registros tocados por los dos lados: 0/);
  assert.equal(prePush.veredictoDeRegistros({ estado: 'BIEN', merges: ['m'], ficheros: [{ fichero: F, estado: 'BIEN', tramos: ['@@ -4,0 +5,2 @@'] }] }).codigo, 0);
});

test('🔴 ③ SUELO: una referencia que no existe → «no pude mirar», nunca NADA', () => {
  conRepo({ pr: AP_PR, main: AP_MAIN }, (r) => {
    const v = registrosTraidosDeMain(gitReal(r.dir), { cabeza: 'HEAD', main: 'refs/remotes/origin/no-existe', excluir: [] });
    assert.equal(v.estado, 'NO-PUDE-MIRAR', JSON.stringify(v));
  });
});
