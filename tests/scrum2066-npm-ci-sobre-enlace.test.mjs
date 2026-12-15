// tests/scrum2066-npm-ci-sobre-enlace.test.mjs — SCRUM-2066
//
// A1 de `docs/equipo/00-normas-comunes.md`: los árboles de la máquina cuelgan del `node_modules` de
// `cobroflash-backend` por junction. MEDIDO el 15-dic-2026 en un temporal fuera de todo árbol
// (tabla en `docs/master/SCRUM-2066.md`): `npm ci` y sus ocho alias, desde Git Bash y desde
// PowerShell 5.1, BORRAN lo que hay dentro del destino de la junction y quitan el enlace; el hook no
// los miraba. `rm -rf`, `Remove-Item -Recurse` y `git clean -xdf` ya los paraba (reglas 7 y 6b).
// Aquí se lanza el HOOK DE VERDAD (proceso aparte, entrada JSON) contra dos árboles fabricados fuera
// del repositorio: uno con `node_modules` enlazado y otro con carpeta de verdad.
//
// No se ejecuta NINGUNA orden de npm: el hook decide y nada corre. El destino del enlace es otro
// temporal, nunca el `node_modules` real (cicatriz J6 del 1-oct), y `temporal()` los borra.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// Como espacio de nombres: contra un hook sin la puerta, el fichero ARRANCA y cae por lo que mide.
import * as guard from '../.claude/hooks/guard-dangerous.mjs';
import { temporal } from './_temporal.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: '  if (ciEnlazado) {\n    return {',
    a: '  if (false) {\n    return {',
    cae: 'SCRUM-2066 · 🔴 EL CASO: con `node_modules` enlazado, el hook PARA las diez órdenes medidas y dice qué hacer',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: "&& !resto.includes('--dry-run')) return ps.join(' ');",
    a: ") return ps.join(' ');",
    cae: 'SCRUM-2066 · negativo: lo que se parece y NO vacía el destino pasa también en el enlazado',
  },
  {
    fichero: '.claude/hooks/guard-dangerous.mjs',
    de: 'const ciEnlazado = ordenCi ? nodeModulesEnlazado(entorno.cwdGenerar || process.cwd()) : null;',
    a: "const ciEnlazado = ordenCi ? { ruta: 'x', destino: 'y' } : null;",
    cae: 'SCRUM-2066 · control positivo: con `node_modules` propio, las mismas diez órdenes PASAN',
  },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOOK = path.join(RAIZ, '.claude', 'hooks', 'guard-dangerous.mjs');
const SENTINEL_FALSO = path.join(os.tmpdir(), 'yaqu-2066-sentinel-que-no-existe');

const DESTINO = temporal('yaqu-2066-destino-');
const ENLAZADO = temporal('yaqu-2066-enlazado-');
const PROPIO = temporal('yaqu-2066-propio-');
fs.writeFileSync(path.join(DESTINO, 'testigo.txt'), 'sigo aqui');
fs.symlinkSync(DESTINO, path.join(ENLAZADO, 'node_modules'), 'junction'); // fuera de Windows, Node ignora el tipo
fs.mkdirSync(path.join(PROPIO, 'node_modules'));
fs.mkdirSync(path.join(ENLAZADO, 'src'));

// Las órdenes MEDIDAS que vaciaron el destino (docs/master/SCRUM-2066.md, tabla), con su shell.
const MEDIDAS = [
  ['Bash', 'npm ci'],
  ['PowerShell', 'npm ci'],
  ['Bash', 'npm ic'],
  ['Bash', 'npm clean-install'],
  ['Bash', 'npm install-clean'],
  ['Bash', 'npm isntall-clean'],
  ['Bash', 'npm cit'],
  ['Bash', 'npm clean-install-test'],
  ['Bash', 'npm sit'],
  ['Bash', 'npm install-ci-test'],
];

const entrada = (tool, command, cwd) =>
  JSON.stringify({ session_id: 'test', hook_event_name: 'PreToolUse', tool_name: tool, tool_input: { command }, ...(cwd ? { cwd } : {}) });

/** El hook de verdad. `cwd` va en la entrada; `cwdProceso` es desde dónde corre el proceso. */
function correrHook(tool, command, cwd, cwdProceso = RAIZ) {
  const r = spawnSync(process.execPath, [HOOK], { input: entrada(tool, command, cwd), cwd: cwdProceso, encoding: 'utf8' });
  return { code: r.status, err: r.stderr };
}
const para = (tool, command, cwd) => guard.evaluar(entrada(tool, command, cwd), SENTINEL_FALSO).bloqueado;

test('SCRUM-2066 · los dos árboles son lo que dicen ser: uno con enlace y otro con carpeta', () => {
  assert.equal(fs.lstatSync(path.join(ENLAZADO, 'node_modules')).isSymbolicLink(), true);
  assert.equal(fs.readFileSync(path.join(ENLAZADO, 'node_modules', 'testigo.txt'), 'utf8'), 'sigo aqui');
  assert.equal(fs.lstatSync(path.join(PROPIO, 'node_modules')).isSymbolicLink(), false);
  assert.equal(fs.lstatSync(path.join(PROPIO, 'node_modules')).isDirectory(), true);
});

test('SCRUM-2066 · 🔴 EL CASO: con `node_modules` enlazado, el hook PARA las diez órdenes medidas y dice qué hacer', (t) => {
  const pasan = [];
  for (const [tool, cmd] of MEDIDAS) {
    const { code, err } = correrHook(tool, cmd, ENLAZADO);
    if (code !== 2) { pasan.push(`${tool}: ${cmd} → ${code}`); continue; }
    assert.ok(err.includes(DESTINO), `no nombra el destino del enlace: ${err}`);
    assert.ok(err.includes(cmd), `no nombra la orden: ${err}`);
    assert.match(err, /A1/);
    assert.match(err, /cobroflash-backend/);
    assert.match(err, /cmd \/c rmdir/);
  }
  t.diagnostic(`población: ${MEDIDAS.length} órdenes lanzadas contra el hook, ${MEDIDAS.length - pasan.length} paradas`);
  assert.equal(MEDIDAS.length, 10);
  assert.deepEqual(pasan, [], `el hook deja vaciar el compartido:\n  ${pasan.join('\n  ')}`);
  assert.equal(fs.readFileSync(path.join(DESTINO, 'testigo.txt'), 'utf8'), 'sigo aqui', 'el hook decide: no ejecuta nada');
});

test('SCRUM-2066 · control positivo: con `node_modules` propio, las mismas diez órdenes PASAN', (t) => {
  const paradas = [];
  for (const [tool, cmd] of MEDIDAS) {
    const { code, err } = correrHook(tool, cmd, PROPIO);
    if (code !== 0) paradas.push(`${tool}: ${cmd} → ${code} ${err}`);
  }
  t.diagnostic(`población: ${MEDIDAS.length} órdenes lanzadas contra el hook, ${MEDIDAS.length - paradas.length} pasan`);
  assert.deepEqual(paradas, [], `el hook para donde el node_modules es propio:\n  ${paradas.join('\n  ')}`);
});

test('SCRUM-2066 · sin `cwd` en la entrada manda el del proceso, y un `cd` manda sobre los dos', () => {
  const cmd = 'npm ci';
  assert.equal(correrHook('Bash', cmd, null, ENLAZADO).code, 2, 'proceso en el árbol enlazado: tiene que parar');
  assert.equal(correrHook('Bash', cmd, null, PROPIO).code, 0, 'proceso en el árbol propio: tiene que pasar');
  const conBarras = (d) => d.replace(/\\/g, '/');
  assert.equal(para('Bash', `cd "${conBarras(ENLAZADO)}" && ${cmd}`, PROPIO), true, 'se va al enlazado: tiene que parar');
  assert.equal(para('Bash', `cd "${conBarras(PROPIO)}" && ${cmd}`, ENLAZADO), false, 'se va al propio: tiene que pasar');
  assert.equal(para('Bash', cmd, path.join(ENLAZADO, 'src')), true, 'desde una subcarpeta, Node sube hasta el enlace');
});

test('SCRUM-2066 · las maneras de envolver la misma orden también PARAN en el enlazado', () => {
  const casos = [
    ['Bash', 'npm ci --no-audit --no-fund'],
    ['Bash', 'npm -s ci'],
    ['Bash', 'timeout 600 npm ci'],
    ['Bash', 'bash -c "npm ci"'],
    ['Bash', 'npm ci > /dev/null 2>&1; echo listo'],
    ['PowerShell', 'npm.cmd ci'],
    ['PowerShell', '& npm.ps1 clean-install'],
    // Precio, a sabiendas: la ayuda de un alias también para. `npm help ci` (abajo) pasa.
    ['Bash', 'npm install-ci-test --help'],
  ];
  const pasan = casos.filter(([t, c]) => !para(t, c, ENLAZADO)).map(([, c]) => c);
  assert.deepEqual(pasan, [], `se escapan: ${pasan.join(' · ')}`);
});

test('SCRUM-2066 · negativo: lo que se parece y NO vacía el destino pasa también en el enlazado', () => {
  const casos = [
    // MEDIDO en el temporal: el centinela SIGUE y la junction también.
    ['Bash', 'npm ci --dry-run'],
    ['Bash', 'npm help ci'],
    // `npm cache clean --force` lo para la regla del `--force` (AA2), no ésta: no sirve de negativo.
    ['Bash', 'npm cache verify'],
    ['Bash', 'npm run ci'],
    ['Bash', 'npm run test:ci'],
    ['Bash', 'git commit -m "npm ci"'],
    ['Bash', 'grep -rn "npm ci" docs'],
    ['PowerShell', "git commit -m @'\nA1 prohibe npm ci aqui\n'@"],
  ];
  const paradas = casos.filter(([t, c]) => para(t, c, ENLAZADO)).map(([, c]) => c);
  assert.deepEqual(paradas, [], `para lo que no es la orden: ${paradas.join(' · ')}`);
  // Hermano positivo de la misma palabra (scrum237): `npm ci` sin `--dry-run` SÍ para aquí.
  assert.equal(para('Bash', 'npm ci', ENLAZADO), true);
});

test('SCRUM-2066 · la lista de verbos del hook es la medida, ni más ni menos', () => {
  const verbos = MEDIDAS.map(([, c]) => c.split(' ')[1]);
  assert.deepEqual([...guard.VERBOS_QUE_VACIAN_NODE_MODULES].sort(), [...new Set(verbos)].sort(),
    'un verbo en el hook sin medir, o uno medido sin puerta: los dos van con su fila en docs/master/SCRUM-2066.md');
});
