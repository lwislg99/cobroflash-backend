// SCRUM-1902 · corre las mutaciones que declara el test (MUTACIONES_QUE_ME_TUMBAN), con las piezas DE LA
// CASA (`mutacionesDeclaradas`, `correr`, `aplicarUna` de scripts/meta-guard-mutaciones.mjs): la misma
// aplicación, restauración byte a byte (fuente y dist/) y veredicto que el meta-guard del CI.
// Antes vivía en scripts/scrum1902-mutaciones.mjs con su lista propia y su `spawnSync`: sin fila en
// dos-equipos.md §3.3 (SCRUM-1480f) y heredando el entorno (SCRUM-1349). Patrón de SCRUM-1737.
// Uso: node docs/master/evidencias/SCRUM-1902/mutaciones.mjs [tests/<guard>]   (con dist/ al día del fuente)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mutacionesDeclaradas, correr, aplicarUna } from '../../../../scripts/meta-guard-mutaciones.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const GUARD = process.argv[2] || 'tests/scrum1902-margen-en-vivo.test.mjs';
const muts = mutacionesDeclaradas(fs.readFileSync(path.join(RAIZ, GUARD), 'utf8'), GUARD);
console.log(`POBLACION · ${muts.length} mutaciones declaradas en ${GUARD}`);
if (muts.length === 0) { console.log('CIEGO: ninguna declaración legible'); process.exit(2); }

const NOMBRE = path.basename(GUARD); // `correr` y `aplicarUna` lo resuelven bajo tests/
const limpia = await correr(NOMBRE);
console.log(`BASE sin mutar · ${JSON.stringify({ caidos: limpia.caidos, pasan: limpia.pasan?.length ?? limpia.pasan })}`);
let malas = 0;
for (const [i, m] of muts.entries()) {
  const r = await aplicarUna(m, NOMBRE, limpia);
  const v = r.ciego ? `CIEGO (${r.ciego})` : r.ok ? 'VIVA (cae donde dice)' : `MUDA (${r.motivo ?? JSON.stringify(r)})`;
  if (!r.ok) malas += 1;
  console.log(`M${i + 1} · ${v}`);
}
console.log(`RESUMEN · ${muts.length - malas}/${muts.length} vivas`);
process.exit(malas ? 1 : 0);
