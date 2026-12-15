#!/usr/bin/env node
// SCRUM-1956o (S5) · LAS MUTACIONES DEL CONTADOR DE SILENCIO, UNA VEZ, CON LA BASE PRIMERO.
//
//   node docs/master/evidencias/SCRUM-1956/mutar-silencio.mjs
//
// Lee `MUTACIONES_QUE_ME_TUMBAN` de `tests/scrum1956o-silencio-por-motivo.test.mjs` por AST (sin importar el
// test, que lo ejecutaría). Primero la BASE sin mutar: el test entero en verde, o CIEGO. Luego, cada
// mutación sobre `tests/_banco-ia-importador.mjs` (el banco es .mjs: no hace falta build entre una y otra),
// corre el test con el TAP a un fichero FUERA del árbol, mira si cae el caso que la mutación declara, y
// restaura comprobando los bytes contra los de disco de antes. Salida: 0 todas mueren por su caso ·
// 1 alguna vive · 2 CIEGO (base roja, `de` que no casa una sola vez, o sin TAP) · 3 no se pudo restaurar.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const TEST = 'tests/scrum1956o-silencio-por-motivo.test.mjs';
const ciego = (m) => { console.log(`CIEGO · ${m}`); process.exit(2); };

// ── El catálogo, por AST ──
const fuente = ts.createSourceFile(TEST, readFileSync(join(RAIZ, TEST), 'utf8'), ts.ScriptTarget.Latest, true);
let literal = null;
fuente.forEachChild((n) => {
  if (!ts.isVariableStatement(n)) return;
  for (const d of n.declarationList.declarations) if (d.name.getText(fuente) === 'MUTACIONES_QUE_ME_TUMBAN') literal = d.initializer.getText(fuente);
});
if (!literal) ciego(`${TEST} no declara MUTACIONES_QUE_ME_TUMBAN`);
const catalogo = new Function(`return ${literal};`)();
if (!Array.isArray(catalogo) || catalogo.length === 0) ciego('catálogo vacío');

const tmp = mkdtempSync(join(tmpdir(), 'mutar-silencio-'));
const env = { ...process.env }; delete env.FORCE_COLOR;
/** Corre el test; devuelve los nombres de los casos que fallan (null si no hubo TAP). */
function corre(etiqueta) {
  const tap = join(tmp, `${etiqueta}.tap`);
  spawnSync(process.execPath, ['--test', '--test-reporter=tap', `--test-reporter-destination=${tap}`, TEST], { cwd: RAIZ, env, encoding: 'utf8' });
  let txt; try { txt = readFileSync(tap, 'utf8'); } catch { return null; }
  const pasan = [...txt.matchAll(/^ok \d+ - (.+)$/gm)].map((m) => m[1].trim());
  const caen = [...txt.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1].trim());
  return { pasan, caen };
}

let salida = 0;
try {
  const base = corre('base');
  if (!base) ciego('la base no dejó TAP');
  console.log(`base sin mutar · pasan ${base.pasan.length} · caen ${base.caen.length}`);
  if (base.caen.length || base.pasan.length === 0) ciego('la base no está en verde');
  for (const [i, m] of catalogo.entries()) {
    const ruta = join(RAIZ, m.fichero);
    const ORIGINAL = readFileSync(ruta);
    const texto = ORIGINAL.toString('utf8');
    const veces = texto.split(m.de).length - 1;
    if (veces !== 1) ciego(`mutación ${i + 1}: «${m.de}» aparece ${veces} veces en ${m.fichero}`);
    let r;
    try {
      writeFileSync(ruta, texto.replace(m.de, m.a));
      r = corre(`m${i + 1}`);
    } finally {
      writeFileSync(ruta, ORIGINAL);
      if (Buffer.compare(readFileSync(ruta), ORIGINAL) !== 0) { console.log(`NO RESTAURADO · ${m.fichero}`); process.exit(3); }
    }
    if (!r) ciego(`mutación ${i + 1}: sin TAP`);
    const muere = r.caen.includes(m.cae);
    if (!muere) salida = 1;
    console.log(`${muere ? 'MUERE' : 'VIVE '} m${i + 1} · caen ${r.caen.length}: ${r.caen.map((c) => c.replace(/^SCRUM-1956o · /, '').slice(0, 2)).join(' ') || '—'} · declarado: ${m.cae.replace(/^SCRUM-1956o · /, '').slice(0, 60)}`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
console.log(`${catalogo.length} mutaciones · restauradas byte a byte · EXIT=${salida}`);
process.exit(salida);
