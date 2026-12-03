// tests/scrum1885-la-pasada-colgada-se-dice.test.mjs — SCRUM-1885 · el meta-guard no se calla.
//
// ── EL CASO, MEDIDO (docs/master/SCRUM-1885.md) ──────────────────────────────────────────────────
// Del 24 al 28-nov-2026, SEIS partes del meta-guard murieron en la pared de 30 min del job, las seis
// igual: el 3.er «✔» de `scrum757`, y luego NADA durante 14-20 min hasta «The operation was
// canceled.». Ni «CORTO YO», ni resumen de la parte. En los verdes, la 4.ª mutación de `scrum757`
// (la que deja que el lector trague TODO inicializador del árbol) tarda 2,5 s.
//
// La causa del SILENCIO no es `scrum757`: es que el padre no tenía reloj propio sobre la pasada.
//   · `correr()` le pasaba a `run()` un `timeout` de 300 s, y ese plazo lo cumple el HIJO con sus
//     propios temporizadores. Un hijo con el bucle bloqueado no lo cumple nunca. MEDIDO con sonda:
//     `run({ timeout: 3000 })` sobre un `while (true)` sigue vivo a los 25 s; con `signal` y un
//     `abort()` del padre, vuelve a los 3 s y el hijo muere.
//   · el presupuesto del paso (`debeCortar`) sólo se mira ENTRE pasadas. Una pasada que no vuelve
//     no llega nunca a la siguiente comprobación: el «CORTO YO» no se puede escribir.
//
// Aquí se siembra el caso con un fichero de fuera del árbol que BLOQUEA el bucle de su hijo, y se
// exige que el padre vuelva a tiempo, diciendo qué cortó y por qué. Rojo-primero: sobre `main`,
// `correr()` espera a que el hijo acabe solo (9,7 s con un bloqueo de 8 s, medido) y no dice nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import ts from 'typescript';
import {
  aplicarUna, plazoDeLaPasada, mensajeDePasadaColgada, mensajeDeCorte, PLAZO_DE_PASADA_MS,
  veredictoDeLasPartes, SALIDA_CIEGO,
} from '../scripts/meta-guard-mutaciones.mjs';
// Los temporales, con el ayudante (SCRUM-864c/824): se borran al salir pase lo que pase, y el censo
// ve que cuelgan de `os.tmpdir()` sin tener que seguir un parámetro.
import { temporal } from './_temporal.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BLOQUEO_S = 15;

/**
 * `correr()` en un SUBPROCESO limpio, como `_sonda-saltados.mjs` (SCRUM-754c): un `run()` anidado
 * dentro de un test no corre los ficheros («called recursively… skipping»), y el resultado vacío
 * parecería un corte. Devuelve lo que `correr()` devolvió y lo que tardó, medido desde fuera.
 */
function correrFuera(c, opciones) {
  const url = pathToFileURL(path.join(RAIZ, 'scripts', 'meta-guard-mutaciones.mjs')).href;
  // `finDesdeAhoraS`: el fin del presupuesto se cuenta en el reloj (`process.uptime()`) del subproceso.
  // ⚠️ MEDIDO al escribir esto, y por eso la sonda es un FICHERO y no `node -e`: `run()` les pasa su
  // `execArgv` a los nietos, y con `-e` el nieto volvía a ejecutar la SONDA en vez del fichero sembrado.
  // Salía «1 test pasado» en 3 s, sin marca, y la mutación que quita el `signal` salía MUDA.
  const sonda = path.join(temporal('scrum1885-sonda-'), 'sonda.mjs');
  fs.writeFileSync(sonda, `const { correr } = await import(${JSON.stringify(url)});\n`
    + `const o = ${JSON.stringify(opciones)};\n`
    + "if (o.finDesdeAhoraS !== undefined) { o.finS = process.uptime() + o.finDesdeAhoraS; delete o.finDesdeAhoraS; }\n"
    + `const t0 = Date.now(); const r = await correr(${JSON.stringify(c.f)}, null, o);\n`
    + 'console.log(JSON.stringify({ ms: Date.now() - t0, cortada: r.cortada ?? null, pasados: r.pasados, caidos: r.caidos }));\n');
  // Y sin el `NODE_TEST_*` del corredor: con `NODE_TEST_CONTEXT` el subproceso se cree hijo de un test.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^NODE_TEST/.test(k)));
  const p = spawnSync(process.execPath, [sonda], { cwd: RAIZ, env, encoding: 'utf8', timeout: 60000 });
  const linea = String(p.stdout || '').trim().split('\n').pop();
  let r = null;
  try { r = JSON.parse(linea); } catch { /* abajo */ }
  assert.ok(r && Array.isArray(r.pasados),
    `CONTROL: la sonda no devolvió el resultado de correr() (salida ${p.status}): ${String(p.stderr).slice(0, 400)}`);
  // CONTROL POSITIVO: el test sembrado EMPEZÓ a colgarse. Sin la marca, ni el corte ni la espera dicen nada.
  assert.ok(fs.existsSync(c.marca),
    `CONTROL: el test sembrado no llegó a empezar; esta pasada no ha medido nada. ${linea} ${String(p.stderr).slice(0, 300)}`);
  return r;
}

/** Un fichero de test, FUERA del árbol, cuyo hijo deja una marca y se queda con el bucle bloqueado `BLOQUEO_S`. */
function colgado() {
  const dir = temporal('scrum1885-');
  const f = path.join(dir, 'colgado.test.mjs');
  const marca = path.join(dir, 'empece');
  fs.writeFileSync(f, "import { test } from 'node:test';\nimport fs from 'node:fs';\n"
    + `test('me cuelgo', () => { fs.writeFileSync(${JSON.stringify(marca)}, '1'); `
    + `const fin = Date.now() + ${BLOQUEO_S * 1000}; while (Date.now() < fin) {} });\n`);
  return { f, marca, limpia: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

// ═══ ① EL CASO SEMBRADO · una pasada colgada vuelve a tiempo y lo DICE ═══════════════════════════

test('SCRUM-1885 · una pasada COLGADA la corta el padre por su plazo, y vuelve diciendo que la cortó', async () => {
  const c = colgado();
  try {
    const r = correrFuera(c, { plazoMs: 4000, finS: null });
    const { ms } = r;
    assert.ok(ms < (BLOQUEO_S - 4) * 1000,
      `🔴 correr() ha esperado ${ms} ms a un hijo colgado con un plazo de 4000 ms. Eso es el silencio de `
      + 'SCRUM-1885: en CI el hijo no acaba nunca y la parte muere en la pared del job sin una línea.');
    assert.ok(r.cortada, '🔴 la pasada se cortó y el resultado no lo dice: se leería como una pasada más.');
    assert.equal(r.cortada.porPresupuesto, false);
    // El sujeto de la negación existe y es ESE: el test sembrado se llama así (y empezó: la marca).
    assert.match(fs.readFileSync(c.f, 'utf8'), /test\('me cuelgo'/, 'CONTROL: el sembrado no se llama como lo busco.');
    assert.ok(!r.pasados.includes('me cuelgo'), '🔴 un test cortado NO es un test aprobado.');
  } finally { c.limpia(); }
});

test('SCRUM-1885 · si lo que se acaba es el PRESUPUESTO, la pasada en vuelo se corta por él y lo dice', async () => {
  const c = colgado();
  try {
    const r = correrFuera(c, { finDesdeAhoraS: 4 });
    assert.ok(r.ms < (BLOQUEO_S - 4) * 1000,
      '🔴 el presupuesto se agotó con una pasada en vuelo y nadie la cortó: el «CORTO YO» no llega a escribirse.');
    assert.equal(r.cortada?.porPresupuesto, true,
      '🔴 no distingue «se acabó el presupuesto» de «esta pasada se colgó»: mandan a mirar a sitios distintos.');
  } finally { c.limpia(); }
});

// ═══ ② LA CUENTA DEL PLAZO · pura ═════════════════════════════════════════════════════════════════

test('SCRUM-1885 · el plazo de una pasada es el suyo, o lo que quede de presupuesto si es menos', () => {
  assert.deepEqual(plazoDeLaPasada({ ahoraS: 100, finS: null, plazoMs: 5000 }), { ms: 5000, porPresupuesto: false });
  assert.deepEqual(plazoDeLaPasada({ ahoraS: 100, finS: 1000, plazoMs: 5000 }), { ms: 5000, porPresupuesto: false });
  assert.deepEqual(plazoDeLaPasada({ ahoraS: 100, finS: 102, plazoMs: 5000 }), { ms: 2000, porPresupuesto: true });
  assert.deepEqual(plazoDeLaPasada({ ahoraS: 100, finS: 90, plazoMs: 5000 }), { ms: 0, porPresupuesto: true });
  // El plazo propio deja hablar primero al hijo: su `timeout` de 300 s, si puede cumplirlo, dice más.
  assert.ok(PLAZO_DE_PASADA_MS > 300000, '🔴 el plazo del padre corta ANTES que el `timeout` del hijo.');
});

// ═══ ③ EL VEREDICTO · una pasada cortada es CIEGA, nunca VIVA ═══════════════════════════════════

test('SCRUM-1885 · una LIMPIA cortada no es base: CIEGO con el motivo, y sin mutar nada', async () => {
  const abs = path.join(RAIZ, 'package.json');
  const antes = fs.readFileSync(abs);
  const cortada = { porPresupuesto: false, plazoMs: 360000, llevabaMs: 360012 };
  const r = await aplicarUna({ fichero: 'package.json', de: '"name"', a: '"nombre"', cae: 'x' }, 'g.test.mjs', { cortada });
  assert.equal(r.ok, false);
  assert.ok(r.cortada, '🔴 el veredicto pierde que la pasada se cortó.');
  assert.match(String(r.ciego), /NO TERMINÓ/, `🔴 la ciega no dice que la limpia se colgó: ${r.ciego}`);
  assert.ok(Buffer.compare(fs.readFileSync(abs), antes) === 0, '🔴 se ha mutado el árbol sobre una base colgada.');
});

test('SCRUM-1885 · en aplicarUna, la pasada MUTADA cortada se mira ANTES que `cayo()` (por AST)', () => {
  // Un hijo abortado deja sus tests como `test:fail` (testAborted): si `cayo()` mirase primero,
  // la mutación saldría VIVA sobre un guard que nadie ha visto caer. Verde falso, el peor.
  const fuente = fs.readFileSync(path.join(RAIZ, 'scripts', 'meta-guard-mutaciones.mjs'), 'utf8');
  const sf = ts.createSourceFile('m.mjs', fuente, ts.ScriptTarget.Latest, true);
  let cuerpo = null;
  sf.forEachChild((n) => {
    if (ts.isFunctionDeclaration(n) && n.name?.text === 'aplicarUna') cuerpo = n.body.getText(sf);
  });
  assert.ok(cuerpo, 'CONTROL: no encuentro `aplicarUna`; este test no mide nada.');
  const iCortada = cuerpo.indexOf('if (tras.cortada)');
  const iCayo = cuerpo.indexOf('cayo(tras, mut.cae)');
  assert.ok(iCayo > 0, 'CONTROL: no encuentro `cayo(tras, mut.cae)` en aplicarUna.');
  assert.ok(iCortada > 0 && iCortada < iCayo,
    '🔴 `aplicarUna` no mira si la pasada mutada se cortó antes de preguntar si el test cayó.');
});

// ═══ ④ LO QUE SE DICE ════════════════════════════════════════════════════════════════════════════

test('SCRUM-1885 · el CORTO YO nombra la pasada que estaba EN VUELO', () => {
  const presupuesto = { limiteS: 1695, origen: 'ci.yml' };
  const base = { juzgadas: 10, pendientes: [{ guard: 'b.test.mjs', mutaciones: 2 }], transcurridoS: 1700, presupuesto };
  const sin = mensajeDeCorte(base);
  const con = mensajeDeCorte({ ...base, enVuelo: 'scrum757-x.test.mjs · NEGATIVO' });
  assert.ok(!/EN VUELO/.test(sin), 'el corte de siempre no cambia');
  assert.match(con, /CORTO YO/);
  assert.match(con, /EN VUELO.*scrum757-x\.test\.mjs · NEGATIVO/,
    '🔴 el corte no dice qué pasada se colgó: el siguiente vuelve a empezar de cero.');
});

test('SCRUM-1885 · la ciega de la pasada colgada dice quién, cuánto y por qué se cortó', () => {
  const m = mensajeDePasadaColgada({ guard: 'g.test.mjs', que: 'la pasada MUTADA', cortada: { porPresupuesto: false, plazoMs: 360000, llevabaMs: 360400 } });
  assert.match(m, /g\.test\.mjs/);
  assert.match(m, /360 s/);
  assert.match(m, /CIEGO/);
  const p = mensajeDePasadaColgada({ guard: 'g.test.mjs', que: 'la pasada LIMPIA', cortada: { porPresupuesto: true, plazoMs: 900, llevabaMs: 900 } });
  assert.match(p, /presupuesto/);
});

test('SCRUM-1885 · una parte que muere en la pared dice qué tenía EN VUELO, y sigue siendo CIEGA', () => {
  const ok = { parte: '1/2', juzgadas: 3, declaraciones: 3, declaracionesDelCenso: 6, presupuestoS: 1695, guardsJuzgados: 1, guardsDelCenso: 2, codigo: 0, segundos: 50 };
  const muerta = { parte: '2/2', juzgadas: 1, declaraciones: 3, codigo: null, enVuelo: 'scrum757-x.test.mjs · NEGATIVO', desdeS: 600 };
  const v = veredictoDeLasPartes([ok, muerta], 2);
  assert.equal(v.codigo, SALIDA_CIEGO, '🔴 una parte muerta no puede dar el conjunto en verde.');
  const linea = v.lineas.find((l) => l.startsWith('parte 2 de 2'));
  assert.match(linea, /NO DEJÓ RESUMEN/);
  assert.match(linea, /EN VUELO.*scrum757-x\.test\.mjs · NEGATIVO/,
    `🔴 la parte murió y no se dice dónde: «${linea}»`);
});

// ═════════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 LAS MUTACIONES QUE ME TUMBAN (contrato de SCRUM-745)
// ═════════════════════════════════════════════════════════════════════════════════════════════════
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El padre deja de poder cortar: vuelve el silencio entero.
    fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: '    signal: corta.signal,',
    a: '    signal: undefined,',
    cae: 'una pasada COLGADA la corta el padre por su plazo',
  },
  {
    // El presupuesto deja de limitar la pasada en vuelo.
    fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: '  return restanteMs < plazoMs ? { ms: restanteMs, porPresupuesto: true } : { ms: plazoMs, porPresupuesto: false };',
    a: '  return { ms: plazoMs, porPresupuesto: false };',
    cae: 'si lo que se acaba es el PRESUPUESTO',
  },
  {
    // La mutada cortada vuelve a pasar por `cayo()`: VIVA falsa.
    fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: '    if (tras.cortada) {',
    a: '    if (false) {',
    cae: 'la pasada MUTADA cortada se mira ANTES que',
  },
  {
    // La limpia colgada vuelve a ser una base cualquiera.
    fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: '  if (limpia?.cortada) {',
    a: '  if (false) {',
    cae: 'una LIMPIA cortada no es base',
  },
  {
    // El corte deja de nombrar la pasada en vuelo.
    fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: "    + (enVuelo ? `   La pasada EN VUELO (${enVuelo}) no terminó: la corté yo, con su hijo, para no llegar callado a la pared del job (SCRUM-1885).\\n` : '')",
    a: "    + ''",
    cae: 'el CORTO YO nombra la pasada que estaba EN VUELO',
  },
  {
    // La parte muerta vuelve a callarse dónde murió.
    fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: "        + (r?.enVuelo ? ` · murió con EN VUELO: ${r.enVuelo} (desde el s ${Math.round(r.desdeS ?? 0)} del paso)` : ''));",
    a: "        + '');",
    cae: 'una parte que muere en la pared dice qué tenía EN VUELO',
  },
];
