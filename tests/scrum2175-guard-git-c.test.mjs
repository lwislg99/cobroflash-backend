// tests/scrum2175-guard-git-c.test.mjs — SCRUM-2175
//
// `.claude/hooks/guard-dangerous.mjs` tomaba por subcomando la primera palabra detrás de `git`. Con
// una opción global delante (`git -C <árbol> switch -c X`) esa palabra era `-C`, la regla 6 no
// reconocía la orden y pasaba TODA la familia: `switch -c`, `checkout -b`, `checkout --`,
// `checkout .`, `restore`, `reset --hard` y `clean`. Tabla medida en docs/master/SCRUM-2175.md.
//
// Dos repos de verdad (uno SUCIO, uno LIMPIO) en un temporal; el guard sólo PREGUNTA, y ninguna de
// las órdenes de aquí se ejecuta. Se llama a `evaluar()` con los sentinels apuntando a rutas que no
// existen, para no gastar el permiso de otra sesión.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { evaluar } from '../.claude/hooks/guard-dangerous.mjs';
import { temporal, borrarTemporal } from './_temporal.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: 'palabras: [ps[0], ...resto]',
    a: 'palabras: ps',
    cae: 'SCRUM-2175 · `git -C <árbol SUCIO>` PARA en toda la familia aunque la sesión esté en un árbol limpio',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "if (nombre === '-C') carpetas.push(valor);",
    a: '',
    cae: 'SCRUM-2175 · regla 7: la ruta RELATIVA de `git -C <árbol> worktree remove` se mira desde ESE árbol',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "globales.push(nombre, valor); // el árbol lo dice ESTA opción",
    a: '',
    cae: 'SCRUM-2175 · `git -C <árbol LIMPIO>` DEJA aunque la sesión esté en un árbol sucio',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "const GIT_CON_VALOR = new Set(['-C', '-c', '--git-dir', '--work-tree',",
    a: "const GIT_CON_VALOR = new Set(['-C', '-c',",
    cae: 'SCRUM-2175 · `--git-dir` y `--work-tree`, con `=` o separados, se miran en ESE árbol',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: 'else if (cuenta) globales.push(nombre, crudo);',
    a: '',
    cae: 'SCRUM-2175 · `-c core.excludesFile` llega al `git clean -n`: lo que deja de ignorarse también se pierde',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "if (!m && GIT_PATHSPEC.has(nombre)) globales.push(nombre);",
    a: '',
    cae: 'SCRUM-2175 · `--icase-pathspecs` llega al `git status`: la ruta casa con el fichero que se perdería',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: 'if (destinoOpaco(ficha)) ilegible = `la ruta de ${nombre} es una variable, una sustitucion o un glob`;',
    a: '',
    cae: 'SCRUM-2175 · con el árbol en una variable no se sabe cuál es: PARA y lo dice',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: 'ilegible = `no conozco la opcion global ${nombre}`;',
    a: '',
    cae: 'SCRUM-2175 · una opción global desconocida delante de la familia PARA',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: 'if (roto(ficha.texto)) partida = true;',
    a: '',
    cae: 'SCRUM-2175 · una sustitución SIN comillas partida en palabras no esconde el subcomando',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: 'const COMO_MIRAR_EL_TUYO = (que, donde) =>',
    a: "const COMO_MIRAR_EL_TUYO = () => ''; const _sinUso = (que, donde) =>",
    cae: 'SCRUM-2175 · el aviso dice PRIMERO cómo mirar el árbol propio y DESPUÉS el permiso de un solo uso',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "if (GIT_PATHSPEC.has(nombre) || GIT_INDIFERENTES.has(nombre)) continue;",
    a: "if (GIT_PATHSPEC.has(nombre)) continue;",
    cae: 'SCRUM-2175 · las opciones que no cambian de árbol (`-c`, `--no-pager`, `--namespace x`…) no esconden la orden',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "return estado === null || estado.code !== 0 ? null : estado;",
    a: "return estado === null || estado.code !== 0 ? { code: 0, salida: '' } : estado;",
    cae: 'SCRUM-2175 · un árbol que no existe tampoco se puede mirar: PARA',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "if (ilegible && sub === 'worktree'",
    a: "if (false && sub === 'worktree'",
    cae: 'SCRUM-2175 · regla 7 con el árbol en una variable: ruta relativa PARA, ruta absoluta se mira ella sola',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "const valor = posixADrive(crudo, plataforma);",
    a: "const valor = crudo;",
    cae: 'SCRUM-2175 · regla 7: la ruta RELATIVA de `git -C <árbol> worktree remove` se mira desde ESE árbol',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "correrGit([...globales, ...base,",
    a: "correrGit([...globales.slice(-2), ...base,",
    cae: 'SCRUM-2175 · varias `-C` encadenadas, relativas y tras un `cd`, se resuelven como las resuelve git',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "|^include(if)?\\./i",
    a: "/i",
    cae: 'SCRUM-2175 · con el árbol en una variable no se sabe cuál es: PARA y lo dice',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "if (/^[$`]/.test(ficha.texto)) {",
    a: "if (false) {",
    cae: 'SCRUM-2175 · con el árbol en una variable no se sabe cuál es: PARA y lo dice',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "...(partida ? lista",
    a: "...(true ? lista",
    cae: 'SCRUM-2175 · control: con el árbol ilegible, lo que NO es de la familia sigue pasando',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "correrGit([...globales, ...seco], cwd)",
    a: "correrGit(seco, cwd)",
    cae: 'SCRUM-2175 · `git -C <árbol SUCIO>` PARA en toda la familia aunque la sesión esté en un árbol limpio',
  },
];

const SENTINEL_FALSO = path.join(os.tmpdir(), 'yaqu-2175-sentinel-que-no-existe');
const DESTRUCTIVO_FALSO = path.join(os.tmpdir(), 'yaqu-2175-allow-destructivo-que-no-existe');

const DIR = fs.realpathSync(temporal('yaqu-2175-'));
const SUCIO = path.join(DIR, 'sucio con espacio');
const LIMPIO = path.join(DIR, 'limpio');
const SIN_COMMITEAR = 'trabajo SIN COMMITEAR\n';
fs.mkdirSync(SUCIO);
fs.mkdirSync(LIMPIO);
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const iniciar = (r) => {
  git(r, 'init', '-q');
  git(r, 'config', 'user.email', 'banco@example.invalid');
  git(r, 'config', 'user.name', 'banco');
  git(r, 'config', 'core.autocrlf', 'false');
  git(r, 'config', 'core.ignorecase', 'false');
};
iniciar(SUCIO);
fs.writeFileSync(path.join(SUCIO, 'rastreado.txt'), 'base\n');
git(SUCIO, 'add', '.');
git(SUCIO, 'commit', '-qm', 'base');
fs.writeFileSync(path.join(SUCIO, 'rastreado.txt'), SIN_COMMITEAR);
fs.writeFileSync(path.join(SUCIO, 'nuevo.txt'), 'sin rastrear\n');
iniciar(LIMPIO);
fs.writeFileSync(path.join(LIMPIO, 'rastreado.txt'), 'base\n');
git(LIMPIO, 'add', '.');
git(LIMPIO, 'commit', '-qm', 'base');

test.after(() => {
  // El guard sólo pregunta: el trabajo sin commitear tiene que seguir entero.
  assert.equal(fs.readFileSync(path.join(SUCIO, 'rastreado.txt'), 'utf8'), SIN_COMMITEAR);
  assert.ok(fs.existsSync(path.join(SUCIO, 'nuevo.txt')));
  borrarTemporal(DIR);
});

const fw = (p) => p.replace(/\\/g, '/');
const S = fw(SUCIO);
const L = fw(LIMPIO);
const ver = (command, base, herramienta = 'Bash') => evaluar(
  JSON.stringify({ tool_name: herramienta, tool_input: { command } }),
  SENTINEL_FALSO, { base, sentinelDestructivo: DESTRUCTIVO_FALSO },
);
const para = (comando, base, motivo, herramienta) => {
  const r = ver(comando, base, herramienta);
  assert.equal(r.bloqueado, true, `🔴 PASÓ sin mirar el árbol: ${comando}`);
  assert.match(r.motivo, motivo, comando);
  return r;
};
const deja = (comando, base, herramienta) => {
  const r = ver(comando, base, herramienta);
  assert.equal(r.bloqueado, false, `🔴 bloquea algo legítimo: ${comando}\n${r.motivo}`);
};

const FAMILIA = [
  ['switch -c nueva', /CAMBIA la rama actual/],
  ['switch -C nueva', /CAMBIA la rama actual/],
  ['checkout -b nueva', /CAMBIA la rama actual/],
  ['checkout -B nueva', /CAMBIA la rama actual/],
  ['checkout -- rastreado.txt', /DESCARTA cambios[\s\S]*rastreado\.txt/],
  ['checkout HEAD -- rastreado.txt', /DESCARTA cambios[\s\S]*rastreado\.txt/],
  ['checkout .', /DESCARTA cambios[\s\S]*rastreado\.txt/],
  ['restore rastreado.txt', /DESCARTA cambios[\s\S]*rastreado\.txt/],
  ['reset --hard', /DESCARTA cambios[\s\S]*rastreado\.txt/],
  ['clean -fd', /git clean BORRA[\s\S]*nuevo\.txt/],
];

test('SCRUM-2175 · el banco: un repo sucio y otro limpio, y sin opciones globales todo sigue como estaba', () => {
  assert.match(git(SUCIO, 'status', '--porcelain'), /^ M rastreado\.txt\n\?\? nuevo\.txt/);
  assert.equal(git(LIMPIO, 'status', '--porcelain'), '');
  for (const [orden, motivo] of FAMILIA) {
    para(`git ${orden}`, SUCIO, motivo);
    deja(`git ${orden}`, LIMPIO);
  }
});

test('SCRUM-2175 · `git -C <árbol SUCIO>` PARA en toda la familia aunque la sesión esté en un árbol limpio', () => {
  for (const [orden, motivo] of FAMILIA) para(`git -C "${S}" ${orden}`, LIMPIO, motivo);
});

test('SCRUM-2175 · `git -C <árbol LIMPIO>` DEJA aunque la sesión esté en un árbol sucio', () => {
  for (const [orden] of FAMILIA) deja(`git -C "${L}" ${orden}`, SUCIO);
});

test('SCRUM-2175 · varias `-C` encadenadas, relativas y tras un `cd`, se resuelven como las resuelve git', () => {
  para('git -C .. -C "sucio con espacio" restore rastreado.txt', LIMPIO, /DESCARTA cambios/);
  para(`cd "${fw(DIR)}" && git -C 'sucio con espacio' switch -c nueva`, LIMPIO, /CAMBIA la rama/);
  para(`git -C "${L}" -C "${S}" reset --hard`, LIMPIO, /DESCARTA cambios/);
  deja('git -C .. -C limpio reset --hard', SUCIO);
  deja(`git -C "${S}" -C "${L}" reset --hard`, SUCIO);
});

test('SCRUM-2175 · `--git-dir` y `--work-tree`, con `=` o separados, se miran en ESE árbol', () => {
  para(`git --git-dir="${S}/.git" --work-tree="${S}" checkout -- rastreado.txt`, LIMPIO, /DESCARTA cambios/);
  para(`git --git-dir "${S}/.git" --work-tree "${S}" reset --hard`, LIMPIO, /DESCARTA cambios/);
  deja(`git --git-dir "${L}/.git" --work-tree "${L}" reset --hard`, SUCIO);
});

test('SCRUM-2175 · las opciones que no cambian de árbol (`-c`, `--no-pager`, `--namespace x`…) no esconden la orden', () => {
  for (const opcion of ['-c core.pager=cat', '--no-pager', '-P', '--no-optional-locks', '--namespace x', '--exec-path=/x', '-c a.b=c --no-pager']) {
    para(`git ${opcion} checkout -- rastreado.txt`, SUCIO, /DESCARTA cambios/);
    para(`git ${opcion} clean -fd`, SUCIO, /git clean BORRA/);
    deja(`git ${opcion} checkout -- rastreado.txt`, LIMPIO);
  }
  // `-c` global no es la `-c` de `switch`: cambiar a una rama que existe sigue pasando (SCRUM-774).
  deja('git -c core.pager=cat switch otra-existente', SUCIO);
});

test('SCRUM-2175 · `-c core.excludesFile` llega al `git clean -n`: lo que deja de ignorarse también se pierde', () => {
  // `nuevo.txt` ignorado por un excludesFile del repo: `clean` a secas no lo borraría.
  const ignora = path.join(DIR, 'ignora');
  fs.writeFileSync(ignora, 'nuevo.txt\n');
  git(SUCIO, 'config', 'core.excludesFile', fw(ignora));
  try {
    deja(`git -C "${S}" clean -fd`, LIMPIO);
    para(`git -C "${S}" -c core.excludesFile=${fw(DIR)}/ninguno clean -fd`, LIMPIO, /git clean BORRA[\s\S]*nuevo\.txt/);
  } finally {
    git(SUCIO, 'config', '--unset', 'core.excludesFile');
  }
});

test('SCRUM-2175 · `--icase-pathspecs` llega al `git status`: la ruta casa con el fichero que se perdería', () => {
  para('git --icase-pathspecs checkout -- RASTREADO.TXT', SUCIO, /DESCARTA cambios[\s\S]*rastreado\.txt/);
});

test('SCRUM-2175 · con el árbol en una variable no se sabe cuál es: PARA y lo dice', () => {
  for (const [orden] of FAMILIA) para(`git -C "$WT" ${orden}`, LIMPIO, /NO se puede saber que arbol/);
  para('git -C "$(git rev-parse --show-toplevel)" restore rastreado.txt', LIMPIO, /NO se puede saber que arbol/);
  para('git --work-tree="$WT" checkout .', LIMPIO, /NO se puede saber que arbol/);
  para('git -C $wt reset --hard', LIMPIO, /NO se puede saber que arbol/, 'PowerShell');
  para('git -c include.path=otra.cfg reset --hard', LIMPIO, /NO se puede saber que arbol/);
  para('git $OPCIONES checkout -- rastreado.txt', LIMPIO, /NO se puede saber que arbol/);
});

test('SCRUM-2175 · un árbol que no existe tampoco se puede mirar: PARA', () => {
  para(`git -C "${fw(DIR)}/no-existe" restore rastreado.txt`, LIMPIO, /NO se pudo comprobar el estado/);
  para(`git -C "${fw(DIR)}/no-existe" clean -fd`, LIMPIO, /NO se pudo comprobar que borraria/);
});

test('SCRUM-2175 · una opción global desconocida delante de la familia PARA', () => {
  para('git --opcion-del-futuro algo reset --hard', LIMPIO, /NO se puede saber que arbol/);
});

test('SCRUM-2175 · una sustitución SIN comillas partida en palabras no esconde el subcomando', () => {
  para('git -C $(git rev-parse --show-toplevel) restore rastreado.txt', LIMPIO, /NO se puede saber que arbol/);
  para('git -C $(cd x && pwd) reset --hard', LIMPIO, /NO se puede saber que arbol/);
});

test('SCRUM-2175 · control: con el árbol ilegible, lo que NO es de la familia sigue pasando', () => {
  for (const orden of ['status', 'log --oneline --grep restore', 'push origin HEAD', 'switch otra', 'checkout otra', 'restore --staged f', 'commit -m "git checkout -- f"', 'worktree list']) {
    deja(`git -C "$WT" ${orden}`, SUCIO);
  }
  deja('git --version', SUCIO);
  deja('git --version && git switch -c nueva', LIMPIO); // la orden de al lado se mira ella sola
  deja('grep -n "git -C x reset --hard" docs/RUNBOOKS.md', SUCIO);
});

test('SCRUM-2175 · envuelto en `bash -c` también se mira el árbol de `-C`', () => {
  para(`bash -c 'git -C "${S}" reset --hard'`, LIMPIO, /DESCARTA cambios/);
});

// La regla 7 no pregunta a git sino al disco: plataforma y sonda inyectadas, corre en cualquier host.
const conEnlace = (comando, enlace) => evaluar(
  JSON.stringify({ tool_name: 'Bash', tool_input: { command: comando } }), SENTINEL_FALSO,
  {
    cwd: 'Q:/base', sentinelDestructivo: DESTRUCTIVO_FALSO, plataforma: 'win32',
    esEnlace: (q) => path.win32.normalize(q).toLowerCase() === path.win32.normalize(enlace).toLowerCase(),
  },
);

test('SCRUM-2175 · regla 7: la ruta RELATIVA de `git -C <árbol> worktree remove` se mira desde ESE árbol', () => {
  const r = conEnlace('git -C /z/repo worktree remove ../arbol', 'Z:/arbol/node_modules');
  assert.equal(r.bloqueado, true, '🔴 la ruta se resolvió desde la carpeta de la sesión');
  assert.match(r.motivo, /contiene un ENLACE \(junction\)/);
  assert.equal(conEnlace('git -C /z/repo worktree remove ../otro', 'Z:/arbol/node_modules').bloqueado, false);
  // Lo que ya paraba, sigue: la misma ruta vista desde la carpeta de la sesión.
  assert.equal(conEnlace('git -C /z/repo worktree remove arbol', 'Q:/base/arbol/node_modules').bloqueado, true);
});

test('SCRUM-2175 · regla 7 con el árbol en una variable: ruta relativa PARA, ruta absoluta se mira ella sola', () => {
  const rel = conEnlace('git -C "$WT" worktree remove ../arbol', 'Z:/nada');
  assert.equal(rel.bloqueado, true);
  assert.match(rel.motivo, /NO se puede saber que arbol/);
  assert.equal(conEnlace('git -C "$WT" worktree remove Z:/arbol', 'Z:/nada').bloqueado, false);
});

test('SCRUM-2175 · el aviso dice PRIMERO cómo mirar el árbol propio y DESPUÉS el permiso de un solo uso', () => {
  for (const [orden] of FAMILIA) {
    const { motivo } = ver(`git ${orden}`, SUCIO);
    const como = motivo.indexOf('cd <tu arbol> &&');
    const permiso = motivo.indexOf('.claude/allow-destructivo');
    assert.ok(como !== -1, `🔴 «${orden}» no dice cómo mirar el árbol propio:\n${motivo}`);
    assert.ok(permiso > como, `🔴 «${orden}» ofrece el permiso antes:\n${motivo}`);
    assert.ok(motivo.includes(SUCIO), `🔴 «${orden}» no dice qué árbol ha mirado:\n${motivo}`);
  }
  assert.match(ver('git -C "$WT" reset --hard', LIMPIO).motivo, /cd <tu arbol> &&/);
});

const ES_WIN32 = process.platform === 'win32';
test('SCRUM-2175 · win32 · `-C` con `\\` entrecomillada y con la forma MSYS (/c/…) llega al árbol de verdad', { skip: !ES_WIN32 && 'una ruta con letra de unidad, con barra invertida o en forma MSYS, sólo existe en win32' }, () => {
  for (const herramienta of ['Bash', 'PowerShell']) para(`git -C "${SUCIO}" switch -c nueva`, LIMPIO, /CAMBIA la rama/, herramienta);
  const msys = S.replace(/^([A-Za-z]):/, (_, l) => `/${l.toLowerCase()}`);
  para(`git -C "${msys}" checkout -- rastreado.txt`, LIMPIO, /DESCARTA cambios/);
  para(`git -C "${S}" checkout -- "${msys}/rastreado.txt"`, LIMPIO, /DESCARTA cambios/);
  para(`git --git-dir="${msys}/.git" --work-tree="${msys}" reset --hard`, LIMPIO, /DESCARTA cambios/);
  deja(`git -C "${LIMPIO}" switch -c nueva`, SUCIO, 'PowerShell');
});
