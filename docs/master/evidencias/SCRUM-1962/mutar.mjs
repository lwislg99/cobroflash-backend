#!/usr/bin/env node
// SCRUM-1962 · ¿los tests reapuntados a la vista previa CAZAN lo que dicen, y los de main NO lo cazaban?
//
//   node docs/master/evidencias/SCRUM-1962/mutar.mjs            → los tests de ESTE árbol
//   node docs/master/evidencias/SCRUM-1962/mutar.mjs --main     → los mismos tests tal como están en origin/main
//
// Por cada mutación: aplica en `public/dashboard/js/importadorVistaPrevia.js` (el `de` tiene que salir UNA
// vez), corre el fichero de test, mira si su caso `cae` sale `not ok`, restaura y comprueba byte a byte.
// Antes de nada, la BASE sin mutar: si un caso ya cae sin mutación, la fila no vale (A3).
// Centinela: `.mutar1962.en-curso` en la raíz. Si existe al arrancar, la vez anterior murió a mitad y
// el árbol puede estar mutado → PARA (código 2) sin tocar nada.
// Salida: 0 = todo como se espera · 1 = alguna fila no da lo esperado · 2 = CIEGO / no se pudo medir.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mutacionesDeclaradas } from '../../../../scripts/meta-guard-mutaciones.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const PANTALLA = 'public/dashboard/js/importadorVistaPrevia.js';
const CENTINELA = path.join(RAIZ, '.mutar1962.en-curso');
const deMain = process.argv.includes('--main');

// Las mutaciones NO viven aquí: son las del catálogo del meta-guard, `MUTACIONES_QUE_ME_TUMBAN` de cada
// test, leídas con el mismo lector que usa él (`mutacionesDeclaradas`). Lo único que añade este guion es
// la columna `--main`: correrlas contra los tests de origin/main, que el meta-guard no hace.
const TESTS = [
  'tests/scrum1136-columnas-reconocidas-llegan.test.mjs',
  'tests/scrum985-el-aviso-de-importar-no-promete-excel.test.mjs',
  'tests/scrum1022c-selector-ofrece-xlsx.test.mjs',
];
const MUTACIONES = TESTS.flatMap((test) =>
  mutacionesDeclaradas(fs.readFileSync(path.join(RAIZ, test), 'utf8'), path.basename(test)).map((m) => ({ ...m, test })));
if (MUTACIONES.length < TESTS.length || MUTACIONES.some((m) => m.fichero !== PANTALLA)) {
  console.error(`CIEGO: leí ${MUTACIONES.length} mutaciones de ${TESTS.length} tests, o alguna no es de ${PANTALLA}`);
  process.exit(2);
}

if (fs.existsSync(CENTINELA)) {
  console.error(`CIEGO: existe ${CENTINELA}: una pasada anterior murió a mitad. Revisa \`git diff ${PANTALLA}\` y bórralo a mano.`);
  process.exit(2);
}

/** Con --main, el test de origin/main se copia a una ruta temporal DENTRO de tests/ (su RAIZ es `..`). */
const temporales = [];
function rutaDelTest(rel) {
  if (!deMain) return rel;
  const tmp = rel.replace(/\.test\.mjs$/, '.mutar1962-main.test.mjs');
  if (!temporales.includes(tmp)) {
    fs.writeFileSync(path.join(RAIZ, tmp), execFileSync('git', ['show', `origin/main:${rel}`], { cwd: RAIZ }));
    temporales.push(tmp);
  }
  return tmp;
}

/** Corre un fichero y devuelve el conjunto de casos `not ok` (null = CIEGO: no salió el recuento). */
function rojos(rel) {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', rel], { cwd: RAIZ, encoding: 'utf8', timeout: 180000 });
  const tap = String(r.stdout || '');
  if (!/^# tests \d+/m.test(tap)) return null;
  return new Set([...tap.matchAll(/^\s*not ok \d+ - (.*)$/gm)].map((m) => m[1].trim()));
}

const original = fs.readFileSync(path.join(RAIZ, PANTALLA));
let salida = 0;
const filas = [];
fs.writeFileSync(CENTINELA, `${new Date().toISOString()} ${PANTALLA}\n`);
try {
  // BASE
  for (const t of [...new Set(MUTACIONES.map((m) => m.test))]) {
    const b = rojos(rutaDelTest(t));
    if (b === null) { console.error(`CIEGO en la BASE de ${t}`); salida = 2; continue; }
    if (b.size) { console.error(`BASE ROJA en ${t}: ${[...b].join(' | ')}`); salida = 2; }
    else console.log(`BASE verde · ${t}`);
  }
  if (salida === 0) {
    for (const m of MUTACIONES) {
      const texto = original.toString('utf8');
      const veces = texto.split(m.de).length - 1;
      if (veces !== 1) { filas.push(`CIEGO · el «de» sale ${veces} veces · ${m.cae}`); salida = 2; continue; }
      fs.writeFileSync(path.join(RAIZ, PANTALLA), texto.replace(m.de, m.a));
      let r;
      try { r = rojos(rutaDelTest(m.test)); } finally { fs.writeFileSync(path.join(RAIZ, PANTALLA), original); }
      if (!fs.readFileSync(path.join(RAIZ, PANTALLA)).equals(original)) { console.error('NO SE RESTAURÓ byte a byte'); process.exit(2); }
      if (r === null) { filas.push(`CIEGO · ${m.cae}`); salida = 2; continue; }
      const muere = r.has(m.cae);
      filas.push(`${muere ? 'MUERE' : 'VIVE '} · ${m.cae}${r.size && !muere ? `  (cayeron otros: ${[...r].join(' | ')})` : ''}`);
      if (!deMain && !muere && salida < 1) salida = 1;
    }
  }
} finally {
  fs.writeFileSync(path.join(RAIZ, PANTALLA), original);
  for (const t of temporales) fs.rmSync(path.join(RAIZ, t), { force: true });
  fs.rmSync(CENTINELA, { force: true });
}
console.log(`\n${deMain ? 'tests de origin/main' : 'tests de este árbol'} · ${filas.length} mutaciones de ${MUTACIONES.length}:`);
for (const f of filas) console.log('  ' + f);
console.log(`EXIT=${salida}`);
process.exit(salida);
