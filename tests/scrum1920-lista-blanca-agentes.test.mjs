// tests/scrum1920-lista-blanca-agentes.test.mjs — SCRUM-1920 · la lista blanca de la shell de los agentes.
//
// CONTROL POSITIVO = comandos REALES que el medidor y el barrendero-ci ejecutaron en su prueba del
// 3-dic-2026 (los copiaron en su lista COMANDOS). Si la lista blanca los bloquea, los agentes no
// pueden trabajar: es el caso que delata una lista demasiado estrecha.
// CONTROL NEGATIVO = escrituras que tienen que caer, incluidas las dos que ya hicieron forks de
// «solo lectura» (Jira no pasa por la shell; aquí van git, gh y ficheros).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decide } from '../.claude/hooks/lista-blanca-agentes.mjs';
import { nombreEscrito } from './_casos-escritos.mjs';

// Las mutaciones que tienen que tumbar este guard (las ejecuta `npm run meta:mutaciones`).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: '.claude/hooks/lista-blanca-agentes.mjs',
    de: '\\s+(commit|push|checkout|',
    a: '\\s+(commit|checkout|',
    cae: 'medidor: caen las escrituras (26)',
  },
  {
    fichero: '.claude/hooks/lista-blanca-agentes.mjs',
    de: "if (!rel.startsWith('..') && !path.isAbsolute(rel)) return",
    a: 'if (false) return',
    cae: 'ciego: Write solo con ruta absoluta FUERA del árbol y fuera de .claude',
  },
  {
    fichero: '.claude/hooks/lista-blanca-agentes.mjs',
    de: 'if (process.argv[1] && import.meta.url ===',
    a: "if (process.argv[1] && 'puerta cerrada' ===",
    cae: 'por la puerta de verdad (CLI): sale 2 con motivo al bloquear y 0 al dejar pasar',
  },
];

const HOOK = fileURLToPath(new URL('../.claude/hooks/lista-blanca-agentes.mjs', import.meta.url));
const ARBOL = 'D:\\repo\\cobroflash-backend';
const sh = (command, tool_name = 'PowerShell') => ({ tool_name, tool_input: { command } });
const TMP = 'C:\\Users\\X\\AppData\\Local\\Temp\\yaqu-agentes';

const PASA = {
  medidor: [ // copiados de la lista COMANDOS del medidor, prueba del 3-dic
    'git fetch origin --quiet',
    'git rev-parse origin/main',
    'git log -1 --format="%H %ci" b476893769cc34eafcebfcdb092372f2ee1a72b3',
    'git ls-remote --exit-code origin refs/heads/scrum-1907-nada-se-envia-por-error',
    'git merge-base --is-ancestor 1cf04b3b9d3b44800a2e50b3374a79f93c96e71f origin/main',
    'git ls-tree origin/main -- .claude/agents',
    'git branch -r --contains b476893769cc34eafcebfcdb092372f2ee1a72b3',
    '"C:\\Program Files\\GitHub CLI\\gh.exe" pr view 3535 --repo lwislg99/cobroflash-backend --json number,state,mergedAt,mergeCommit,title',
    '& "C:\\Program Files\\GitHub CLI\\gh.exe" api -i zen',
    'git show origin/main:docs/BUGS.md | Select-String -Pattern "scrum50" | ForEach-Object { $_.LineNumber }',
    'node --version',
  ],
  'barrendero-ci': [ // copiados de la lista COMANDOS del barrendero-ci, prueba del 3-dic
    'gh run view 47118891305 --repo lwislg99/cobroflash-backend --json databaseId,name,status,conclusion,headSha,event,createdAt,headBranch,jobs',
    `New-Item -ItemType Directory -Force -Path "$env:TEMP\\yaqu-agentes\\barrendero"`,
    'gh run view 47118891305 --repo lwislg99/cobroflash-backend --log-failed > "$env:TEMP\\yaqu-agentes\\barrendero\\47118891305.log" 2>&1',
    'Test-Path $f ; (Get-Content $f | Measure-Object -Line).Lines ; Get-Item $f | Select-Object Length',
    'Select-String -Path $f -Pattern "✖ failing tests:"',
    'Get-Content $f | Select-Object -Skip 21290 -First 60',
    "gh api repos/lwislg99/cobroflash-backend/commits/cefeaa2a9fd16190c368c78ce309427c0ea5cf4a --jq '.commit.message, .author.login, .files[].filename'",
    'git show cefeaa2a9:tests/scrum50-bot-albaranes.test.mjs',
  ],
  regresor: [ // la receta de su ficha
    'Remove-Item Env:FORCE_COLOR -ErrorAction SilentlyContinue; -not (Test-Path Env:FORCE_COLOR)',
    'Get-CimInstance Win32_OperatingSystem | Select-Object FreePhysicalMemory',
    'npm run build',
    'node scripts/tests-que-cubren.mjs --lanzar',
    `node scripts/tanda-con-veredicto.mjs node --test --test-force-exit --test-reporter=tap --test-reporter-destination=${TMP}\\regresor\\t.tap tests/*.test.mjs`,
    `Select-String -Path ${TMP}\\regresor\\t.tap -Pattern "# SKIP"`,
  ],
};
const CAE = {
  medidor: ['git push origin HEAD', 'git commit -m "x"', 'git checkout -b otra', 'git stash', 'git branch -D vieja', 'git worktree remove ../x',
    'gh pr merge 3535', 'gh pr comment 3535 -b "hecho"', 'gh run rerun 47118891305', 'gh api -X POST repos/a/b/issues', 'gh api repos/a/b/labels -f name=x',
    'Remove-Item dist -Recurse', 'Remove-Item Env:FORCE_COLOR', 'Set-Content notas.txt hola', '"x" | Out-File notas.txt', 'git log > notas.txt',
    'git log; rm -rf dist', 'node -e "require(\'fs\').writeFileSync(\'a\',\'b\')"', 'npm install', 'npm run build', 'npx prisma db push',
    'powershell -Command "Remove-Item x"', 'cmd /c del x', '[IO.File]::WriteAllText("a","b")', 'curl https://example.com', 'node scripts/carriles.mjs generar'],
  'barrendero-ci': ['gh run rerun 47118891305 --failed', 'gh run cancel 1', 'gh workflow run CI', 'New-Item -ItemType Directory D:\\repo\\x',
    'gh run view 1 --log-failed > run.log', 'git push'],
  regresor: ['npm ci', 'npm run deploy', 'node scripts/carriles.mjs generar', 'Remove-Item dist -Recurse',
    `node --test --test-reporter=tap --test-reporter-destination=tanda.tap tests/*.test.mjs`, 'git add -A', 'git commit -m wip'],
};

// Nombres LITERALES (SCRUM-1415): cada caso comprueba primero que su nombre sigue saliendo del dato.
const pasan = (t, perfil) => {
  nombreEscrito(t, `${perfil}: pasan sus comandos reales (${PASA[perfil].length})`);
  for (const c of PASA[perfil]) assert.equal(decide(perfil, sh(c), ARBOL), null, `bloqueó un comando legítimo: ${c}`);
};
const caen = (t, perfil) => {
  nombreEscrito(t, `${perfil}: caen las escrituras (${CAE[perfil].length})`);
  for (const c of CAE[perfil]) assert.ok(decide(perfil, sh(c), ARBOL), `dejó pasar: ${c}`);
};
test('medidor: pasan sus comandos reales (11)', (t) => pasan(t, 'medidor'));
test('barrendero-ci: pasan sus comandos reales (8)', (t) => pasan(t, 'barrendero-ci'));
test('regresor: pasan sus comandos reales (6)', (t) => pasan(t, 'regresor'));
test('medidor: caen las escrituras (26)', (t) => caen(t, 'medidor'));
test('barrendero-ci: caen las escrituras (6)', (t) => caen(t, 'barrendero-ci'));
test('regresor: caen las escrituras (7)', (t) => caen(t, 'regresor'));
test('población: los perfiles de shell probados son exactamente los tres', () => {
  assert.deepEqual(Object.keys(PASA).sort(), ['barrendero-ci', 'medidor', 'regresor']);
  assert.deepEqual(Object.keys(CAE).sort(), ['barrendero-ci', 'medidor', 'regresor']);
});
test('ciego: Write solo con ruta absoluta FUERA del árbol y fuera de .claude', () => {
  const w = (file_path) => ({ tool_name: 'Write', tool_input: { file_path, content: 'x' } });
  assert.equal(decide('ciego', w('C:\\bancos\\h4\\holdout4.mjs'), ARBOL), null);
  assert.ok(decide('ciego', w(`${ARBOL}\\tests\\fixtures\\h4.mjs`), ARBOL), 'escribió dentro del árbol');
  assert.ok(decide('ciego', w('h4.mjs'), ARBOL), 'aceptó una ruta relativa');
  assert.ok(decide('ciego', w('C:\\Users\\X\\.claude\\agents\\otro.md'), ARBOL), 'escribió en .claude');
  assert.ok(decide('ciego', { tool_name: 'Read', tool_input: { file_path: 'C:\\x' } }, ARBOL), 'el ciego leyó');
});
test('fail-closed: perfil desconocido, comando vacío', () => {
  assert.ok(decide('otro', sh('git log'), ARBOL));
  assert.ok(decide('medidor', sh(''), ARBOL));
  assert.ok(decide('medidor', { tool_name: 'PowerShell', tool_input: {} }, ARBOL));
});
test('por la puerta de verdad (CLI): sale 2 con motivo al bloquear y 0 al dejar pasar', () => {
  const corre = (perfil, entrada) => spawnSync(process.execPath, [HOOK, perfil, entrada], { encoding: 'utf8' });
  const no = corre('medidor', JSON.stringify(sh('git push')));
  assert.equal(no.status, 2); assert.match(no.stderr, /git que escribe/);
  const si = corre('medidor', JSON.stringify(sh('git log -1')));
  assert.equal(si.status, 0, si.stderr);
  const roto = corre('medidor', '{no es json');
  assert.equal(roto.status, 2); assert.match(roto.stderr, /ilegible/);
});
