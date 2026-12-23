// SCRUM-2181 · Una fila nueva en docs/equipo/dos-equipos.md §3 sólo mueve LO SUYO en lo generado.
// `.claude/carriles.json` y `.claude/rules/carril-*.md` guardaban el número de línea de cada fila y la huella
// de la tabla: con una fila nueva cambiaban ~180 líneas y dos PR con una fila cada uno chocaban SIEMPRE.
//   ① dos ramas que añaden una fila cada una en sitios distintos se mezclan sin conflicto, y lo mezclado ES lo
//     que sale de la tabla mezclada (repositorio de juguete, con la tabla de verdad);
//   ② mover la tabla sin tocar el reparto no cambia ni un byte de lo generado, y cambiar un dueño sí;
//   ③ un fichero viejo sigue en rojo con `comprobar`, aunque ya no lleve huella: se compara el contenido;
//   ④ el aviso de la cerradura sigue diciendo dónde está la fila: la sección, y `de` sigue dando la línea.
// Lo que NO evita: dos filas que caen en el mismo hueco (de la tabla o del orden por especificidad) chocan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FUENTE, leerTabla } from '../scripts/_carriles.mjs';
import { generar, respuestaDe, ficherosDelRepo, MAPA } from '../scripts/carriles.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TABLA = fs.readFileSync(path.join(RAIZ, FUENTE), 'utf8').replace(/\r\n/g, '\n');
const FICHEROS = ficherosDelRepo(RAIZ);

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve la huella de la tabla al mapa: dos tablas distintas dejan de mezclarse.
    fichero: 'scripts/carriles.mjs',
    de: '    fuente: FUENTE,\n',
    a: '    fuente: FUENTE,\n    sha,\n',
    cae: 'SCRUM-2181 ① ·',
  },
  {
    // Vuelve el número de línea a cada regla del mapa.
    fichero: 'scripts/carriles.mjs',
    de: 'tipo, sub, dueno, general }) => ({ patron, puesto, tipo, linea: `§${sub}`, dueno,',
    a: 'tipo, linea, dueno, general }) => ({ patron, puesto, tipo, linea, dueno,',
    cae: 'SCRUM-2181 ② ·',
  },
  {
    // Vuelve el número de línea a las notas de .claude/rules.
    fichero: 'scripts/carriles.mjs',
    de: '(${FUENTE} §${r.sub})',
    a: '(${FUENTE}:${r.linea})',
    cae: 'SCRUM-2181 ② ·',
  },
  {
    // `comprobar` deja de ver que lo escrito es viejo.
    fichero: 'scripts/carriles.mjs',
    de: '      if (actual === contenido) continue;',
    a: '      if (actual !== null) continue;',
    cae: 'SCRUM-2181 ③ ·',
  },
  {
    // La sección del mapa deja de ser la de la fila.
    fichero: 'scripts/_carriles.mjs',
    de: 'linea: f.linea, sub: f.sub,',
    a: "linea: f.linea, sub: '3.1',",
    cae: 'SCRUM-2181 ④ ·',
  },
];

// Los hijos no heredan el entorno de la tanda (SCRUM-1349), ni el git de quien la lanza.
const entorno = { ...process.env };
for (const k of Object.keys(entorno)) if (/^(FORCE_COLOR|NODE_OPTIONS|NODE_TEST_CONTEXT|GIT_.*)$/.test(k)) delete entorno[k];

function repoDeJuguete(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-2181-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => spawnSync('git', ['-c', 'user.name=juguete', '-c', 'user.email=juguete@example.invalid', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8', env: entorno });
  const bien = (...args) => { const r = git(...args); assert.equal(r.status, 0, `git ${args.join(' ')} →\n${r.stdout}${r.stderr}`); return r.stdout; };
  const escribir = (rel, texto) => { const f = path.join(dir, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, texto); };
  const leer = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
  const guardar = (mensaje) => { bien('add', '-A'); bien('commit', '-q', '-m', mensaje); };
  bien('init', '-q', '-b', 'tronco');
  return { dir, git, bien, escribir, leer, guardar };
}

/** La tabla con `fila` puesta justo debajo de la primera o la última fila de una subsección. */
function conFila(tabla, sub, cual, fila) {
  const filas = leerTabla(tabla).filas.filter((f) => f.sub === sub);
  assert.ok(filas.length > 1, `§${sub} no tiene filas: el lector no ve la tabla`);
  const lineas = tabla.split('\n');
  lineas.splice(cual === 'primera' ? filas[0].linea : filas.at(-1).linea, 0, fila);
  return lineas.join('\n');
}

const FILA_A = '| `src/modules/juguete-2181/a.ts` | **S1** | juguete |';
const FILA_B = '| `scripts/juguete-2181-que-tiene-un-nombre-largo.mjs` | **S5** | juguete |';

test('SCRUM-2181 ① · dos ramas con una fila cada una, en sitios distintos, se mezclan sin conflicto y salen igual que regenerando', (t) => {
  const r = repoDeJuguete(t);
  const poner = (tabla) => { const g = generar(tabla, FICHEROS); assert.deepEqual(g.mapa.errores, []); r.escribir(FUENTE, tabla); for (const [rel, c] of Object.entries(g.salida)) r.escribir(rel, c); };
  poner(TABLA);
  r.guardar('base');
  r.bien('checkout', '-q', '-b', 'a');
  poner(conFila(TABLA, '3.1', 'primera', FILA_A));
  r.guardar('fila a');
  r.bien('checkout', '-q', '-b', 'b', 'tronco');
  poner(conFila(TABLA, '3.3', 'ultima', FILA_B));
  r.guardar('fila b');

  const m = r.git('merge', '--no-edit', 'a');
  assert.equal(m.status, 0, `la mezcla choca:\n${m.stdout}${m.stderr}`);

  const mezclada = r.leer(FUENTE);
  assert.ok(mezclada.includes(FILA_A) && mezclada.includes(FILA_B), 'la tabla mezclada lleva las dos filas');
  const esperado = generar(mezclada, FICHEROS).salida;
  assert.ok(esperado[MAPA].includes('juguete-2181/a.ts') && esperado[MAPA].includes('juguete-2181-que-tiene'), 'las dos filas dan regla');
  for (const [rel, c] of Object.entries(esperado)) assert.equal(r.leer(rel), c, `${rel} mezclado no es el regenerado`);
  console.log(`# población: ${Object.keys(esperado).length} ficheros generados comparados`);
});

test('SCRUM-2181 ② · mover la tabla sin tocar el reparto no cambia lo generado; cambiar un dueño sí', () => {
  const antes = generar(TABLA, FICHEROS).salida;
  const movida = `una línea nueva arriba del todo\n\n${TABLA}`;
  assert.notEqual(leerTabla(movida).filas[0].linea, leerTabla(TABLA).filas[0].linea, 'las filas se han movido de verdad');
  const despues = generar(movida, FICHEROS).salida;
  assert.deepEqual(Object.keys(despues).filter((f) => despues[f] !== antes[f]), [], 'ficheros generados que cambian sin cambiar el reparto');

  const fila = '| `src/modules/reports/**` | **S1** |';
  assert.ok(TABLA.includes(fila), 'la fila que se cambia ya no está en la tabla: elige otra');
  assert.notEqual(generar(TABLA.replace(fila, '| `src/modules/reports/**` | **J3** |'), FICHEROS).salida[MAPA], antes[MAPA]);
});

test('SCRUM-2181 ③ · un fichero generado viejo respecto a la tabla sigue en rojo', (t) => {
  const r = repoDeJuguete(t);
  for (const f of ['scripts/carriles.mjs', 'scripts/_carriles.mjs']) r.escribir(f, fs.readFileSync(path.join(RAIZ, f), 'utf8'));
  const tabla = '### 3.1 · servidor\n| ruta | dueño |\n|---|---|\n| `src/uno/a.ts` | **S1** |\n### 3.3 · resto\n| ruta | dueño |\n|---|---|\n| `scripts/uno.mjs` | **S5** |\n';
  r.escribir(FUENTE, tabla);
  r.guardar('base');
  const cli = (orden) => spawnSync(process.execPath, [path.join(r.dir, 'scripts/carriles.mjs'), orden], { cwd: r.dir, encoding: 'utf8', env: entorno });
  assert.equal(cli('generar').status, 0);
  const alDia = cli('comprobar');
  assert.equal(alDia.status, 0, alDia.stdout + alDia.stderr);

  r.escribir(FUENTE, tabla.replace('`scripts/uno.mjs` | **S5**', '`scripts/uno.mjs` | **S3**'));
  const viejo = cli('comprobar');
  assert.equal(viejo.status, 1, viejo.stdout + viejo.stderr);
  assert.match(viejo.stdout, /DISTINTO de la tabla: .*\.claude\/carriles\.json/);
});

test('SCRUM-2181 ④ · el mapa dice la sección de cada fila, y `de` sigue diciendo la línea', () => {
  const tabla = conFila(TABLA, '3.3', 'ultima', FILA_B);
  const { salida, mapa } = generar(tabla, FICHEROS);
  const reglas = JSON.parse(salida[MAPA]).reglas;
  for (const x of reglas) assert.match(String(x.linea), /^§3\.[1-3]$/, x.patron);
  assert.deepEqual(['3.1', '3.2', '3.3'].filter((s) => !reglas.some((x) => x.linea === `§${s}`)), [], 'están las tres secciones');
  const ruta = 'scripts/juguete-2181-que-tiene-un-nombre-largo.mjs';
  assert.equal(reglas.find((x) => x.patron === ruta).linea, '§3.3');
  const n = tabla.split('\n').indexOf(FILA_B) + 1;
  assert.ok(respuestaDe(ruta, { mapa, tabla }).linea.includes(`${FUENTE}:${n} `), 'la línea se calcula al leer la tabla');
  console.log(`# población: ${reglas.length} reglas`);
});
