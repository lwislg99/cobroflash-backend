// Extrae, por run fallido, los ficheros de test que cayeron (líneas «test at tests/…» del bloque de fallos).
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const fallidos = JSON.parse(fs.readFileSync(process.argv[3], 'utf8').replace(/^﻿/, ''));
const porRun = {};
const cuenta = {};
for (const f of fs.readdirSync(dir)) {
  const id = f.replace('.log', '');
  const txt = fs.readFileSync(path.join(dir, f), 'utf8');
  const fic = new Set();
  // Solo el job de la tanda: el meta-guard imprime caídas de MUTANTES, que son esperadas.
  for (const linea of txt.split('\n')) {
    if (!linea.replace(/^﻿/, '').startsWith('build + tests')) continue;
    for (const m of linea.matchAll(/test at (tests\/[\w.\-]+\.test\.mjs)/g)) fic.add(m[1]);
  }
  // pasos que fallaron sin tests (build, guards de navegador, etc.)
  const pasos = new Set();
  for (const m of txt.matchAll(/^([^\t]+)\t([^\t]+)\t/gm)) pasos.add(`${m[1]} / ${m[2]}`);
  const run = fallidos.find((r) => String(r.databaseId) === id);
  porRun[id] = { rama: run?.headBranch, pasos: [...pasos].slice(0, 4), ficheros: [...fic] };
  for (const x of fic) cuenta[x] = (cuenta[x] || 0) + 1;
}
for (const [id, r] of Object.entries(porRun)) console.log(id, r.rama, '|', r.ficheros.join(' ') || '(sin «test at»)', '|', r.pasos.join(' ; '));
console.log('--- ficheros por nº de runs en rojo ---');
for (const [k, v] of Object.entries(cuenta).sort((a, b) => b[1] - a[1])) console.log(v, k);
console.log('población: runs=', Object.keys(porRun).length);
