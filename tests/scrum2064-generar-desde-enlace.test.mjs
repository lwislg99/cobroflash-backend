// tests/scrum2064-generar-desde-enlace.test.mjs — SCRUM-2064
//
// A1 de las normas comunes: en un árbol cuyo `node_modules` es una junction al compartido, generar
// el cliente de Prisma reescribe el cliente de TODAS las sesiones de la máquina. Desde SCRUM-2043 el
// `.claude/settings.json` compartido deja pasar la orden sin preguntar, y `guard-dangerous.mjs` no la
// miraba. Aquí se lanza el HOOK DE VERDAD (proceso aparte, entrada JSON) contra dos árboles
// fabricados fuera del repositorio: uno con `node_modules` enlazado y otro con carpeta de verdad.
//
// No se genera NADA: el hook decide y ningún comando se ejecuta. El destino del enlace es otro
// temporal, nunca el `node_modules` real (cicatriz J6 del 1-oct), y `temporal()` los borra pase lo
// que pase.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// Como espacio de nombres: contra un hook sin la puerta, el fichero tiene que ARRANCAR y caer por lo
// que mide, no por un `import` que no enlaza.
import * as guard from '../.claude/hooks/guard-dangerous.mjs';
import { temporal } from './_temporal.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: '  if (enlazado) {\n    return {',
    a: '  if (false) {\n    return {',
    cae: 'SCRUM-2064 · 🔴 EL CASO: con `node_modules` enlazado, el hook PARA las nueve formas censadas y nombra el destino',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: '    if (esEnlace(ruta)) {',
    a: '    if (fs.existsSync(ruta)) {',
    cae: 'SCRUM-2064 · control positivo: con `node_modules` propio, las mismas nueve formas PASAN',
  },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOOK = path.join(RAIZ, '.claude', 'hooks', 'guard-dangerous.mjs');
const SENTINEL_FALSO = path.join(os.tmpdir(), 'yaqu-2064-sentinel-que-no-existe');

const DESTINO = temporal('yaqu-2064-destino-');
const ENLAZADO = temporal('yaqu-2064-enlazado-');
const PROPIO = temporal('yaqu-2064-propio-');
fs.writeFileSync(path.join(DESTINO, 'testigo.txt'), 'sigo aqui');
fs.symlinkSync(DESTINO, path.join(ENLAZADO, 'node_modules'), 'junction'); // fuera de Windows, Node ignora el tipo
fs.mkdirSync(path.join(PROPIO, 'node_modules'));
fs.mkdirSync(path.join(ENLAZADO, 'src'));

// Las formas CENSADAS en origin/main, cada una con el sitio de donde sale (docs/master/SCRUM-2064.md).
const FORMAS = [
  ['Bash', 'npx prisma generate', '.github/workflows/ci.yml'],
  ['Bash', './node_modules/.bin/prisma generate', 'CLAUDE.md'],
  ['PowerShell', './node_modules/.bin/prisma generate', '.claude/settings.json'],
  ['PowerShell', '.\\node_modules\\.bin\\prisma generate', 'la misma, con la barra de Windows'],
  ['Bash', 'prisma generate', 'package.json'],
  ['Bash', 'node node_modules/prisma/build/index.js generate', 'docs/equipo/00-normas-comunes.md'],
  ['Bash', 'node -e "require(\'child_process\').spawnSync(process.execPath,[require.resolve(\'prisma/build/index.js\'),\'generate\'])"', 'docs/RUNBOOKS.md'],
  ['Bash', 'npm run prisma:generate', 'package.json'],
  ['PowerShell', 'npm run postinstall', 'package.json'],
];

const entrada = (tool, command, cwd) =>
  JSON.stringify({ session_id: 'test', hook_event_name: 'PreToolUse', tool_name: tool, tool_input: { command }, ...(cwd ? { cwd } : {}) });

/** El hook de verdad. `cwd` va en la entrada; `cwdProceso` es desde dónde corre el proceso. */
function correrHook(tool, command, cwd, cwdProceso = RAIZ) {
  const r = spawnSync(process.execPath, [HOOK], { input: entrada(tool, command, cwd), cwd: cwdProceso, encoding: 'utf8' });
  return { code: r.status, err: r.stderr };
}
const para = (tool, command, cwd) => guard.evaluar(entrada(tool, command, cwd), SENTINEL_FALSO).bloqueado;

test('SCRUM-2064 · los dos árboles son lo que dicen ser: uno con enlace y otro con carpeta', () => {
  assert.equal(fs.lstatSync(path.join(ENLAZADO, 'node_modules')).isSymbolicLink(), true);
  assert.equal(fs.readFileSync(path.join(ENLAZADO, 'node_modules', 'testigo.txt'), 'utf8'), 'sigo aqui');
  assert.equal(fs.lstatSync(path.join(PROPIO, 'node_modules')).isDirectory(), true);
});

test('SCRUM-2064 · 🔴 EL CASO: con `node_modules` enlazado, el hook PARA las nueve formas censadas y nombra el destino', (t) => {
  const pasan = [];
  for (const [tool, cmd, sitio] of FORMAS) {
    const { code, err } = correrHook(tool, cmd, ENLAZADO);
    if (code !== 2) { pasan.push(`${tool}: ${cmd} (${sitio}) → ${code}`); continue; }
    assert.ok(err.includes(DESTINO), `no nombra el destino del enlace: ${err}`);
    assert.match(err, /A1/);
    assert.match(err, /NM_PROPIO=1/);
  }
  t.diagnostic(`población: ${FORMAS.length} formas lanzadas contra el hook, ${FORMAS.length - pasan.length} paradas`);
  assert.equal(FORMAS.length, 9);
  assert.deepEqual(pasan, [], `el hook deja generar sobre el compartido:\n  ${pasan.join('\n  ')}`);
});

test('SCRUM-2064 · control positivo: con `node_modules` propio, las mismas nueve formas PASAN', (t) => {
  const paradas = [];
  for (const [tool, cmd] of FORMAS) {
    const { code, err } = correrHook(tool, cmd, PROPIO);
    if (code !== 0) paradas.push(`${tool}: ${cmd} → ${code} ${err}`);
  }
  t.diagnostic(`población: ${FORMAS.length} formas lanzadas contra el hook, ${FORMAS.length - paradas.length} pasan`);
  assert.deepEqual(paradas, [], `el hook para donde el cliente es propio:\n  ${paradas.join('\n  ')}`);
});

test('SCRUM-2064 · sin `cwd` en la entrada manda el del proceso, y un `cd` manda sobre los dos', () => {
  const cmd = 'npx prisma generate';
  assert.equal(correrHook('Bash', cmd, null, ENLAZADO).code, 2, 'proceso en el árbol enlazado: tiene que parar');
  assert.equal(correrHook('Bash', cmd, null, PROPIO).code, 0, 'proceso en el árbol propio: tiene que pasar');
  const conBarras = (d) => d.replace(/\\/g, '/');
  assert.equal(para('Bash', `cd "${conBarras(ENLAZADO)}" && ${cmd}`, PROPIO), true, 'se va al enlazado: tiene que parar');
  assert.equal(para('Bash', `cd "${conBarras(PROPIO)}" && ${cmd}`, ENLAZADO), false, 'se va al propio: tiene que pasar');
  assert.equal(para('Bash', cmd, path.join(ENLAZADO, 'src')), true, 'desde una subcarpeta, Node sube hasta el enlace');
});

test('SCRUM-2064 · las maneras de envolver la misma orden también PARAN en el enlazado', () => {
  const casos = [
    ['Bash', 'timeout 60 npx prisma generate'],
    ['Bash', 'npx prisma@6.18.0 generate'],
    ['Bash', 'npm run -s prisma:generate'],
    ['Bash', 'bash -c "npx prisma generate"'],
    ['Bash', 'npx prisma generate > /dev/null 2>&1; echo listo'],
    ['Bash', 'git commit -m "$(npx prisma generate)"'],
    ['PowerShell', '& ".\\node_modules\\.bin\\prisma.cmd" generate'],
  ];
  const pasan = casos.filter(([t, c]) => !para(t, c, ENLAZADO)).map(([, c]) => c);
  assert.deepEqual(pasan, [], `se escapan: ${pasan.join(' · ')}`);
});

test('SCRUM-2064 · negativo: lo que se parece y NO genera el cliente pasa también en el enlazado', () => {
  const casos = [
    ['Bash', './node_modules/.bin/prisma format'],
    ['Bash', 'npx prisma validate'],
    ['Bash', 'npx prisma format --schema generate.prisma'],
    ['Bash', 'npm run prisma:studio'],
    ['Bash', 'git commit -m "prisma generate"'],
    ['Bash', 'grep -rn "prisma generate" docs'],
    ['Bash', 'git add docs/prisma-generate.md'],
    ['Bash', 'node scripts/_prisma-client-guard.mjs'],
    ['PowerShell', "git commit -m @'\nA1 prohibe prisma generate aqui\n'@"],
  ];
  const paradas = casos.filter(([t, c]) => para(t, c, ENLAZADO)).map(([, c]) => c);
  assert.deepEqual(paradas, [], `para lo que no es la orden: ${paradas.join(' · ')}`);
});

test('SCRUM-2064 · la lista de scripts del hook es la que sale de package.json', () => {
  const { scripts } = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
  // Las claves `//…` son comentarios de la casa, no scripts.
  const generan = Object.entries(scripts)
    .filter(([nombre, cmd]) => !nombre.startsWith('//') && guard.acciones(cmd).some(guard.ordenQueGeneraCliente))
    .map(([nombre]) => nombre);
  assert.ok(generan.includes('prisma:generate'), 'si ni éste sale, el derivador no está leyendo package.json');
  assert.deepEqual([...guard.SCRIPTS_QUE_GENERAN].sort(), generan.sort(),
    'package.json y SCRIPTS_QUE_GENERAN no coinciden: un script nuevo que genera el cliente va también en guard-dangerous.mjs');
});
