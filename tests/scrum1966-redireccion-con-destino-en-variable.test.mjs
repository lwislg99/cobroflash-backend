// tests/scrum1966-redireccion-con-destino-en-variable.test.mjs — SCRUM-1966
//
// MEDIDO por jv-j2gb el 4-dic-2026 (descripción de SCRUM-1966): restauró 12 ficheros del árbol con
// `git show origin/main:"$f" > "$f"` dentro de un `for`, y el hook NO paró. La 5.ª regla del
// hook (`.claude/hooks/guard-dangerous.mjs`) pregunta por el destino de cada redirección que trunca, y con `"$f"` el destino es
// el NOMBRE de la variable, no una ruta: no existe en disco, y «no existe» se leía como «no hay nada
// que perder». El mismo comando con la ruta escrita (`git show HEAD:a > a`) sí paraba.
//
// Aquí se lanza el HOOK DE VERDAD (proceso aparte, entrada JSON) desde un repo fabricado en un
// temporal, con `a`, `b` y `x.mjs` rastreados y sin ignorar. El hook decide y no corre nada.
// En el temporal no hay remoto, así que el caso literal va con `HEAD` en vez de `origin/main`: lo que
// se mide es la REDIRECCIÓN, no la referencia.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { temporal } from './_temporal.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: 'for (const destino of a.opacas || []) {',
    a: 'for (const destino of []) {',
    cae: 'SCRUM-1966 · 🔴 EL CASO de jv-j2gb: `for f in a b; do git show HEAD:"$f" > "$f"; done` PARA y dice qué vio, por qué y qué hacer',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: ': rutaDelArbolEnVariable(destino, lista, cwd);',
    a: ": 'condicion ensanchada';",
    cae: 'SCRUM-1966 · negativo: lo que se parece y no trunca nada del árbol sigue PASANDO',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "const BUCLES = new Set(['for', 'while', 'until', 'foreach', 'foreach-object', '%']);",
    a: "const BUCLES = new Set([]);",
    cae: 'SCRUM-1966 · las demás formas del mismo defecto PARAN: otros bucles, otros destinos opacos, `>|` y `&>`, sin bucle con la variable en el árbol, envuelto y en PowerShell',
  },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOOK = path.join(RAIZ, '.claude', 'hooks', 'guard-dangerous.mjs');
// La regla 5 cede a `.claude/allow-destructivo` (un solo uso). Si hubiera uno vivo, el hook lo
// GASTARÍA en el primer caso que para y lo dejaría pasar: este test saldría verde sin mirar nada.
const SENTINEL_REAL = path.join(RAIZ, '.claude', 'allow-destructivo');

const REPO = temporal('yaqu-1966-repo-');
const git = (...args) => {
  const r = spawnSync('git', args, { cwd: REPO, encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${args.join(' ')} → ${r.status}: ${r.stderr}`);
  return r.stdout;
};
git('init', '-q');
git('config', 'user.email', 'banco@ejemplo.invalid');
git('config', 'user.name', 'banco 1966');
git('config', 'commit.gpgsign', 'false');
fs.writeFileSync(path.join(REPO, 'a'), 'fichero a\n');
fs.writeFileSync(path.join(REPO, 'b'), 'fichero b\n');
fs.writeFileSync(path.join(REPO, 'x.mjs'), 'console.log(1);\n');
fs.writeFileSync(path.join(REPO, 'lista.txt'), 'a\nb\n');
git('add', '-A');
git('commit', '-q', '-m', 'banco');

const entrada = (tool, command) =>
  JSON.stringify({ session_id: 'test', hook_event_name: 'PreToolUse', tool_name: tool, tool_input: { command } });

/** El hook de verdad, corriendo DESDE el repo fabricado (la regla 5 mira el `cwd` del proceso). */
function correrHook(tool, command) {
  assert.equal(fs.existsSync(SENTINEL_REAL), false, `CIEGO: hay un ${SENTINEL_REAL} vivo y el hook lo gastaría`);
  const r = spawnSync(process.execPath, [HOOK], { input: entrada(tool, command), cwd: REPO, encoding: 'utf8' });
  assert.ok(r.status === 0 || r.status === 2, `el hook no llegó a decidir (salida ${r.status}): ${r.stderr}`);
  return { para: r.status === 2, err: r.stderr };
}

const EL_CASO = 'for f in a b; do git show HEAD:"$f" > "$f"; done';
const CONTROL_POSITIVO = 'git show HEAD:a > a';

// Las otras formas del MISMO defecto: un destino que no se lee sin ejecutar el shell, en un bucle o
// con la variable puesta en el propio comando a un fichero del árbol.
const OTRAS_QUE_PARAN = [
  ['Bash', 'while read f; do git show HEAD:"$f" > "$f"; done < lista.txt'],
  ['Bash', 'until [ -s "$f" ]; do git show HEAD:a > "$f"; done'],
  ['Bash', 'for f in a b\ndo\n  git show HEAD:"$f" > "${f}"\ndone'],
  ['Bash', 'for f in a; do git show HEAD:a > $(echo "$f"); done'],
  ['Bash', 'for f in a; do git show HEAD:a > `echo $f`; done'],
  ['Bash', 'for f in a; do git show HEAD:a > [ab]; done'],
  ['Bash', 'for f in a b; do git show HEAD:"$f" >| "$f"; done'],
  ['Bash', 'for f in a b; do git show HEAD:"$f" &> "$f"; done'],
  ['Bash', 'f=a; git show HEAD:"$f" > "$f"'],
  ['Bash', 'export f=b && git show HEAD:"$f" > "$f"'],
  ['Bash', 'bash -c \'for f in a b; do git show HEAD:"$f" > "$f"; done\''],
  ['PowerShell', "foreach ($f in 'a','b') { git show HEAD:$f > $f }"],
  ['PowerShell', "'a','b' | ForEach-Object { git show HEAD:$_ > $_ }"],
  ['PowerShell', "'a','b' | % { git show HEAD:$_ > $_ }"],
];

// Lo que se parece y NO trunca nada del árbol. El segundo es el más importante: `x.mjs` SÍ es un
// fichero rastreado del banco, para que «no nombra rutas del árbol» no lo regale el fixture.
const QUE_PASAN = [
  ['Bash', 'git show HEAD:x > /tmp/fuera'],
  ['Bash', 'node x.mjs > "$TMPDIR/salida.log" 2>&1'],
  ['Bash', 'for f in tests/*.mjs; do node --check "$f" > /dev/null; done'],
  ['Bash', 'for f in a b; do git show HEAD:"$f" >> "$f"; done'],
  ['Bash', 'out="$TMPDIR/x.log"; node x.mjs > "$out"'],
  ['Bash', 'for f in a b; do git show HEAD:"$f" > "${TMPDIR:-/tmp}/copia-$f"; done'],
  ['Bash', 'for f in a b; do git show HEAD:"$f" > "/tmp/copia-$f"; done'],
  ['Bash', 'echo \'for f in a b; do git show HEAD:"$f" > "$f"; done\''],
];

test('SCRUM-1966 · el banco es lo que dice ser: a, b y x.mjs rastreados y sin ignorar', () => {
  const rastreados = git('ls-files').split('\n').filter(Boolean).sort();
  assert.deepEqual(rastreados, ['a', 'b', 'lista.txt', 'x.mjs']);
  // `-q` admite UNA ruta (con tres sale 128): se pregunta una a una, como hace el hook.
  for (const f of ['a', 'b', 'x.mjs']) {
    const ig = spawnSync('git', ['check-ignore', '-q', '--', f], { cwd: REPO });
    assert.equal(ig.status, 1, `git check-ignore tiene que decir «no ignorado» (1) para ${f}`);
  }
});

test('SCRUM-1966 · control positivo del arnés: con la ruta en claro (`git show HEAD:a > a`) ya PARABA, y sigue', () => {
  const r = correrHook('Bash', CONTROL_POSITIVO);
  assert.equal(r.para, true, 'la 5.ª regla del hook, la de siempre, tiene que parar la ruta escrita');
  assert.match(r.err, /TRUNCA un fichero que ya existe/, 'y con su mensaje de siempre, sin tocar');
});

test('SCRUM-1966 · 🔴 EL CASO de jv-j2gb: `for f in a b; do git show HEAD:"$f" > "$f"; done` PARA y dice qué vio, por qué y qué hacer', () => {
  const r = correrHook('Bash', EL_CASO);
  assert.equal(r.para, true, 'el destino en una variable dentro de un bucle tiene que PARAR (el 4-dic pasó, 12 ficheros)');
  assert.ok(r.err.includes("'> $f'"), `dice la redirección que vio: ${r.err}`);
  assert.match(r.err, /bucle \('for'\)/, 'dice el bucle');
  assert.ok(r.err.includes('Una red de seguridad que no caza tiene el mismo aspecto que una que no tuvo nada que cazar.'), 'dice por qué (A10)');
  assert.match(r.err, /allow-destructivo/, 'y qué hacer');
  assert.match(r.err, />>/, 'incluida la salida de añadir');
});

test('SCRUM-1966 · las demás formas del mismo defecto PARAN: otros bucles, otros destinos opacos, `>|` y `&>`, sin bucle con la variable en el árbol, envuelto y en PowerShell', (t) => {
  const pasan = OTRAS_QUE_PARAN.filter(([tool, c]) => !correrHook(tool, c).para);
  t.diagnostic(`población: ${OTRAS_QUE_PARAN.length} órdenes, ${OTRAS_QUE_PARAN.length - pasan.length} paradas`);
  assert.deepEqual(pasan, [], 'estas pasaron sin parar');
});

test('SCRUM-1966 · sin bucle, la variable tiene que valer un fichero del árbol EN el comando: el aviso lo nombra', () => {
  const r = correrHook('Bash', 'f=a; git show HEAD:"$f" > "$f"');
  assert.equal(r.para, true);
  assert.ok(r.err.includes("'$f' vale 'a'"), `dice de dónde sale la ruta: ${r.err}`);
});

test('SCRUM-1966 · negativo: lo que se parece y no trunca nada del árbol sigue PASANDO', (t) => {
  const paradas = QUE_PASAN.filter(([tool, c]) => correrHook(tool, c).para);
  t.diagnostic(`población: ${QUE_PASAN.length} órdenes, ${QUE_PASAN.length - paradas.length} pasan`);
  assert.deepEqual(paradas, [], 'estas pararon y no tenían que parar');
});

test('SCRUM-1966 · población: cuántas PARAN y cuántas PASAN, y el sentinel sigue sin existir', (t) => {
  const paran = 2 + OTRAS_QUE_PARAN.length; // el caso, el control positivo y las otras formas
  t.diagnostic(`población: ${paran + QUE_PASAN.length} órdenes · PARAN ${paran} · PASAN ${QUE_PASAN.length}`);
  assert.equal(fs.existsSync(SENTINEL_REAL), false, 'ningún caso ha creado ni dejado un allow-destructivo');
});
