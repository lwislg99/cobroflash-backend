// SCRUM-2017 · corre, una a una, las mutaciones que declara el test en MUTACIONES_QUE_ME_TUMBAN
// (catálogo del meta-guard: se leen por AST con `mutacionesDeclaradas`, no se copian aquí).
// Uso: node docs/master/evidencias/SCRUM-2017/mutar-2017.mjs <raíz del worktree>
// Primero la BASE sin mutar; el fichero mutado se restaura siempre, byte a byte.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const RAIZ = path.resolve(process.argv[2] || '.');
const TEST = 'tests/scrum2017-gasto-facturado-en-editor.test.mjs';
const { mutacionesDeclaradas } = await import(pathToFileURL(path.join(RAIZ, 'scripts/meta-guard-mutaciones.mjs')).href);
const M = mutacionesDeclaradas(fs.readFileSync(path.join(RAIZ, TEST), 'utf8'), TEST);
if (!M.length) { console.log('CIEGO: el test no declara mutaciones'); process.exit(2); }

const correr = () => {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', TEST], { cwd: RAIZ, encoding: 'utf8' });
  const n = (k) => Number(((r.stdout || '').match(new RegExp(`^# ${k} (\\d+)`, 'm')) || [])[1]);
  const caidos = [...(r.stdout || '').matchAll(/^not ok \d+ - (.*)$/gm)].map((x) => x[1]);
  return { pass: n('pass'), fail: n('fail'), caidos };
};

const base = correr();
console.log(`BASE pass=${base.pass} fail=${base.fail}`);
if (!(base.pass > 0) || base.fail !== 0) { console.log('CIEGO: la base no está en verde'); process.exit(2); }
let vivos = 0;
for (const m of M) {
  const f = path.join(RAIZ, m.fichero);
  const orig = fs.readFileSync(f, 'utf8');
  const k = orig.split(m.de).length - 1;
  if (k !== 1) { console.log(`CIEGO «${m.cae}»: el patrón aparece ${k} veces`); vivos++; continue; }
  try {
    fs.writeFileSync(f, orig.replace(m.de, m.a));
    const r = correr();
    const cae = r.caidos.some((t) => t.includes(m.cae));
    if (!cae) vivos++;
    console.log(`${cae ? 'MUERE' : 'VIVE '} «${m.cae}»: pass=${r.pass} fail=${r.fail}`);
  } finally {
    fs.writeFileSync(f, orig);
  }
}
console.log(`mutaciones=${M.length} vivos=${vivos}`);
process.exit(vivos ? 1 : 0);
