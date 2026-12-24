#!/usr/bin/env node
// SCRUM-2181 · Qué choca TODAVÍA. Toma pares de filas de verdad de §3, quita las dos, y las vuelve a poner cada una
// en «su rama». Mezcla con `git merge-file` la tabla y cada fichero generado, y dice cuál choca.
// Uso, desde la raíz: node docs/master/evidencias/SCRUM-2181/choques-que-quedan.mjs [pares=80]
//   … --filas <ruta> <ruta>…   en vez de la muestra, TODOS los pares de esas filas (las que añadieron PR de verdad)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { FUENTE, leerTabla, rutasDeCelda } from '../../../../scripts/_carriles.mjs';
import { generar, ficherosDelRepo, MAPA } from '../../../../scripts/carriles.mjs';

const nombradas = process.argv[2] === '--filas' ? process.argv.slice(3) : null;
const tabla = fs.readFileSync(FUENTE, 'utf8').replace(/\r\n/g, '\n');
const lineas = tabla.split('\n');
const ficheros = ficherosDelRepo(process.cwd());
const filas = leerTabla(tabla).filas.filter((f) => rutasDeCelda(f.ruta).length).map((f) => f.linea);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-2181-pares-'));

/** null si choca; el texto mezclado si no. */
function mezclar(a, base, b) {
  if (a === base) return b;
  if (b === base) return a;
  const [fa, fo, fb] = ['a', 'o', 'b'].map((n) => path.join(dir, n));
  fs.writeFileSync(fa, a); fs.writeFileSync(fo, base); fs.writeFileSync(fb, b);
  const r = spawnSync('git', ['merge-file', '-p', '-q', fa, fo, fb], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status === null || r.status > 127) throw new Error(`git merge-file no corrió: ${r.stderr}`);
  return r.status === 0 ? r.stdout : null;
}
const sin = (...quitar) => lineas.filter((_, i) => !quitar.includes(i + 1)).join('\n');

// Muestra repetible (generador congruencial con semilla fija).
let semilla = 2181;
const azar = (n) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return Math.floor((semilla / 2147483648) * n); };
let N = Number(process.argv[2] ?? 80);
let pares = null;
if (nombradas) {
  const ls = nombradas.map((n) => { const l = filas.find((x) => lineas[x - 1].startsWith('| `' + n + '`')); if (!l) { console.log(`NO-PUDE-MIRAR: ninguna fila empieza por ${n}`); process.exit(2); } return l; });
  pares = ls.flatMap((x, a) => ls.slice(a + 1).map((y) => [x, y]));
  N = pares.length;
}
const cuenta = { pares: 0, limpios: 0, tabla: 0, soloGenerado: 0, distinto: 0, vecinas: 0, vecinasQueChocan: 0 };
const porFichero = {};
const ejemplos = [];
try {
  while (cuenta.pares < N) {
    const [i, j] = pares ? pares[cuenta.pares] : [filas[azar(filas.length)], filas[azar(filas.length)]];
    if (i === j) continue;
    cuenta.pares++;
    const [tO, tA, tB] = [sin(i, j), sin(j), sin(i)];
    const vecinas = Math.abs(i - j) === 1;
    if (vecinas) cuenta.vecinas++;
    const tM = mezclar(tA, tO, tB);
    if (tM === null) { cuenta.tabla++; if (vecinas) cuenta.vecinasQueChocan++; continue; }
    const [O, A, B] = [tO, tA, tB].map((t) => generar(t, ficheros).salida);
    const esperado = generar(tM, ficheros).salida;
    const chocan = [];
    let igual = true;
    for (const rel of Object.keys(esperado)) {
      const m = mezclar(A[rel] ?? '', O[rel] ?? '', B[rel] ?? '');
      if (m === null) chocan.push(rel);
      else if (m !== esperado[rel]) igual = false;
    }
    if (chocan.length) {
      cuenta.soloGenerado++;
      for (const f of chocan) porFichero[f] = (porFichero[f] ?? 0) + 1;
      if (ejemplos.length < 4) ejemplos.push(`:${i} «${lineas[i - 1].slice(0, 70)}…» + :${j} «${lineas[j - 1].slice(0, 70)}…» → ${chocan.join(', ')}`);
    } else if (!igual) cuenta.distinto++;
    else cuenta.limpios++;
  }
} finally { fs.rmSync(dir, { recursive: true, force: true }); }

console.log(`pares de filas reales: ${cuenta.pares} (de ${filas.length} filas con ruta)`);
console.log(`  se mezclan solos y salen igual que regenerando: ${cuenta.limpios}`);
console.log(`  se mezclan solos pero NO salen igual (comprobar los pone en rojo): ${cuenta.distinto}`);
console.log(`  choca la propia tabla: ${cuenta.tabla} (filas pegadas: ${cuenta.vecinasQueChocan} de ${cuenta.vecinas})`);
console.log(`  la tabla no choca y lo generado sí: ${cuenta.soloGenerado} · ${JSON.stringify(porFichero)}`);
for (const e of ejemplos) console.log(`    ${e}`);
if (!generar(tabla, ficheros).salida[MAPA]) process.exit(2);
