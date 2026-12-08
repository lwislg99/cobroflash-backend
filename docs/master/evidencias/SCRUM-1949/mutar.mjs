// SCRUM-1949 · réplica local de las MUTACIONES_QUE_ME_TUMBAN de tests/scrum1949-banco-ia-importador.test.mjs.
// Lee el catálogo DEL TEST (sin importarlo: importarlo ejecutaría sus tests), y por cada mutación: muta
// dist/, corre el test, exige ROJO en su `cae`, restaura y verifica byte a byte. BASE sin mutar primero.
// Uso, desde la raíz del worktree y con `npm run build` hecho:  node docs/master/evidencias/SCRUM-1949/mutar.mjs
// Salidas: 0 todas mueren · 1 alguna muda o ciega · 2 base en rojo · 3 no restaurado.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../../../', import.meta.url));
const TEST = 'tests/scrum1949-banco-ia-importador.test.mjs';
const src = readFileSync(RAIZ + TEST, 'utf8');
const CAB = 'export const MUTACIONES_QUE_ME_TUMBAN = ';
const ini = src.indexOf(CAB), fin = src.indexOf('];', ini);
const catalogo = eval(src.slice(ini + CAB.length, fin + 1));
const corre = () => { const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', TEST], { cwd: RAIZ, encoding: 'utf8' }); return { code: r.status, out: r.stdout ?? '' }; };
const caidos = (out) => [...out.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1].trim());

const base = corre();
console.log(`BASE sin mutar: exit ${base.code} · caídos ${JSON.stringify(caidos(base.out))} · mutaciones en el catálogo: ${catalogo.length}`);
if (base.code !== 0) process.exit(2);
let todo = catalogo.length > 0;
for (const m of catalogo) {
  const f = RAIZ + m.fichero, orig = readFileSync(f), t = orig.toString('utf8');
  const n = t.split(m.de).length - 1;
  if (n !== 1) { console.log(`CIEGA: «${m.de}» aparece ${n} veces en ${m.fichero}`); todo = false; continue; }
  try {
    writeFileSync(f, t.replace(m.de, m.a));
    const r = corre(), c = caidos(r.out), ok = r.code !== 0 && c.includes(m.cae);
    console.log(`${ok ? 'MUERE' : 'MUDA '} «${m.de}» → «${m.a}» · exit ${r.code} · caídos ${JSON.stringify(c)}`);
    const msg = r.out.match(/(BAJA|SUBE|CAMBIA) [^\n']+/g);
    if (msg) console.log(`    ${msg.slice(0, 6).join(' | ')}`);
    todo &&= ok;
  } finally {
    writeFileSync(f, orig);
    if (!readFileSync(f).equals(orig)) { console.log(`NO RESTAURADO ${f}`); process.exit(3); }
  }
}
console.log(`restaurado byte a byte · EXIT=${todo ? 0 : 1}`);
process.exit(todo ? 0 : 1);
