// docs/master/evidencias/SCRUM-1885/mutar.mjs — juzga las mutaciones declaradas de UN guard con el
// camino REAL del meta-guard (`correr` + `aplicarUna`), sin correr el censo entero.
//   node docs/master/evidencias/SCRUM-1885/mutar.mjs <guard.test.mjs> [índice]
// Escribe en el árbol (muta y restaura, con la marca de SCRUM-808): no lo corras con otra pasada viva.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { correr, aplicarUna, mutacionesDeclaradas } from '../../../../scripts/meta-guard-mutaciones.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const guard = process.argv[2];
const solo = process.argv[3] === undefined ? null : Number(process.argv[3]);
if (!guard) { console.error('uso: node mutar.mjs <guard.test.mjs> [índice]'); process.exit(2); }
const muts = mutacionesDeclaradas(fs.readFileSync(path.join(RAIZ, 'tests', guard), 'utf8'), guard);
if (!muts.length) { console.error(`CIEGO: ${guard} no declara mutaciones`); process.exit(2); }
const limpia = await correr(guard);
console.log(`limpia: ${limpia.pasados.length} pasados · ${limpia.caidos.length} caídos · ${limpia.duracionMs} ms`);
let vivas = 0;
for (const [i, m] of muts.entries()) {
  if (solo !== null && i !== solo) continue;
  const t = Date.now();
  const r = await aplicarUna(m, guard, limpia);
  if (r.ok) vivas += 1;
  console.log(`${i} · ${r.ok ? 'VIVA (el guard cae)' : r.mudo ? 'MUDA' : r.muerto ? 'MUERTO' : 'CIEGA'} · ${Date.now() - t} ms · ${m.cae}`
    + (r.ok ? '' : `\n    ${String(r.mudo || r.muerto || r.ciego).slice(0, 300)}`));
}
console.log(`${vivas} de ${solo === null ? muts.length : 1} VIVAS`);
process.exit(vivas === (solo === null ? muts.length : 1) ? 0 : 1);
