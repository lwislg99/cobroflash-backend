// SCRUM-1924 · réplica LOCAL y acotada del meta-guard, sólo para `tests/scrum1924-cerebro-completo.test.mjs`:
// por cada mutación de su `MUTACIONES_QUE_ME_TUMBAN` (el catálogo, SCRUM-1387) aplica, corre el test, exige
// que caiga SU prueba (`cae`), restaura y compara bytes. El oficial es `npm run meta:mutaciones` (job del CI).
// Es la «Mutaciones: catálogo → <test>» de la A3. Muta `dist/` (lo que el test ejecuta): antes, `npm run build`.
//   node docs/master/evidencias/SCRUM-1924/mutar.mjs <raiz del worktree>
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const RAIZ = path.resolve(process.argv[2] || '.');
const TEST = path.join(RAIZ, 'tests', 'scrum1924-cerebro-completo.test.mjs');
const env = { ...process.env }; delete env.FORCE_COLOR; delete env.NODE_OPTIONS; delete env.NODE_TEST_CONTEXT;
const { MUTACIONES_QUE_ME_TUMBAN: M } = await import(pathToFileURL(TEST).href + '?' + Date.now());

function correr() {
  const r = spawnSync(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', TEST], { cwd: RAIZ, env, encoding: 'utf8', maxBuffer: 1 << 26 });
  const out = r.stdout || '';
  const n = (k) => Number((out.match(new RegExp('^# ' + k + ' (\\d+)', 'm')) || [])[1]);
  const caidos = out.split('\n').filter((l) => /^not ok \d+ - /.test(l)).map((l) => l.replace(/^not ok \d+ - /, '').trim());
  return { status: r.status, tests: n('tests'), pass: n('pass'), fail: n('fail'), skip: n('skipped'), caidos };
}
function conRestauracion(f, nuevo, fn) {
  const original = fs.readFileSync(f);
  try { fs.writeFileSync(f, nuevo); return fn(); }
  finally {
    fs.writeFileSync(f, original);
    if (!fs.readFileSync(f).equals(original)) { console.log(`🔴 NO RESTAURADO: ${f}`); process.exit(3); }
  }
}
// Un recuento que no suma es un instrumento que no llegó a mirar (CIEGO), no un verde ni un rojo.
const ciego = (r) => !(r.tests > 0) || r.pass + r.fail + r.skip !== r.tests;

console.log(`POBLACION · ${M.length} mutaciones declaradas · node ${process.version}`);
const base = correr();
console.log(`BASE sin mutar · exit ${base.status} · ${base.tests} = ${base.pass} pass + ${base.fail} fail + ${base.skip} skip`);
if (ciego(base) || base.fail) { console.log('🔴 la BASE no está verde (o es CIEGA): no se muta nada'); process.exit(2); }

let malas = 0;
for (const [i, m] of M.entries()) {
  const f = path.join(RAIZ, m.fichero);
  const texto = fs.readFileSync(f, 'utf8');
  const veces = texto.split(m.de).length - 1;
  if (veces !== 1) { console.log(`#${i + 1} CIEGA · \`de\` aparece ${veces} veces en ${m.fichero}`); malas++; continue; }
  const r = conRestauracion(f, texto.replace(m.de, m.a), correr);
  const veredicto = ciego(r) ? 'CIEGA' : (r.caidos.includes(m.cae) ? 'muere' : (r.fail ? 'muere, pero NO por su `cae`' : 'SOBREVIVE'));
  if (veredicto !== 'muere') malas++;
  console.log(`#${i + 1} ${veredicto} · ${r.fail} fail · cae «${m.cae}»`);
}
console.log(malas ? `🔴 ${malas} de ${M.length} no mueren por su prueba` : `✔ ${M.length} de ${M.length} mueren por su prueba`);
process.exit(malas ? 1 : 0);
