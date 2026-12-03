#!/usr/bin/env node
// scripts/scrum1905b-mutaciones.mjs — SCRUM-1905b · aplica UNA a UNA las mutaciones que declara
// `tests/scrum1905b-vista-previa-importador.test.mjs` (MUTACIONES_QUE_ME_TUMBAN), corre SOLO el caso que
// cada una dice tumbar y exige verlo en ROJO. Restaura cada fichero y lo comprueba byte a byte.
//
// Mismo contrato que `scripts/meta-guard-mutaciones.mjs` (SCRUM-745), para una sola pieza y en segundos.
// Necesita `dist/` compilado y el motor de SCRUM-1905 en el árbol (si no, los casos caen por la
// dependencia, no por la mutación: se avisa y se sale con 2).
//
// Salida: 0 todas tumban · 1 alguna NO tumbó (caso mudo) · 2 no supe medir · 3 no pude restaurar.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mutacionesDeclaradas } from './meta-guard-mutaciones.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEST = 'tests/scrum1905b-vista-previa-importador.test.mjs';

function correr(nombre) {
  const patron = nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const r = spawnSync(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', `--test-name-pattern=^${patron}$`, TEST],
    { cwd: RAIZ, encoding: 'utf8' });
  const pasa = /# pass (\d+)/.exec(r.stdout);
  const falla = /# fail (\d+)/.exec(r.stdout);
  return { pasa: pasa ? Number(pasa[1]) : -1, falla: falla ? Number(falla[1]) : -1 };
}

// Por AST, con el lector del meta-guard: importar el test lo EJECUTARÍA (SCRUM-745).
const MUTS = mutacionesDeclaradas(fs.readFileSync(path.join(RAIZ, TEST), 'utf8'), TEST);
if (!Array.isArray(MUTS) || MUTS.length === 0) { console.error('CIEGO: el test no declara mutaciones'); process.exit(2); }

let mudas = 0;
for (const [i, m] of MUTS.entries()) {
  const ruta = path.join(RAIZ, m.fichero);
  const original = fs.readFileSync(ruta);
  const texto = original.toString('utf8');
  const veces = texto.split(m.de).length - 1;
  if (veces !== 1) { console.error(`CIEGO: la mutación ${i + 1} casa ${veces} veces en ${m.fichero}`); process.exit(2); }
  const base = correr(m.cae);
  if (base.pasa !== 1 || base.falla !== 0) { console.error(`CIEGO: sin mutar, «${m.cae}» no sale 1 verde (pasa ${base.pasa}, falla ${base.falla})`); process.exit(2); }
  try {
    fs.writeFileSync(ruta, texto.replace(m.de, m.a));
    const r = correr(m.cae);
    const tumba = r.falla === 1;
    if (!tumba) mudas++;
    console.log(`${tumba ? 'TUMBA' : 'MUDA '} ${i + 1}/${MUTS.length} · ${m.cae.slice(0, 90)}`);
  } finally {
    fs.writeFileSync(ruta, original);
    if (!fs.readFileSync(ruta).equals(original)) { console.error(`NO RESTAURADO: ${m.fichero}`); process.exit(3); }
  }
}
console.log(`${MUTS.length - mudas}/${MUTS.length} mutaciones tumban su caso`);
process.exit(mudas ? 1 : 0);
