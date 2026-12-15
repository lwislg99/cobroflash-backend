// SCRUM-2058 · cada mecanismo del vigía del vigía, visto EN ROJO dentro de su propio test.
// Uso: node docs/master/evidencias/SCRUM-2058/mutar-2058.mjs <raíz del worktree>
// Primero la BASE sin mutar (tiene que salir verde). Luego cada mutación, una a una: se aplica (y se comprueba
// que el patrón estaba UNA vez y que el fichero cambió), se corre el test y se exige que caiga el caso que
// la nombra. El fichero se restaura siempre, byte a byte, y se comprueba al final contra su huella.
// Las mutaciones se leen del catálogo del test (MUTACIONES_QUE_ME_TUMBAN, SCRUM-1387): una sola lista.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const RAIZ = path.resolve(process.argv[2] || '.');
const TEST = 'tests/scrum2058-vigia-del-vigia.test.mjs';

const { mutacionesDeclaradas } = await import(pathToFileURL(path.join(RAIZ, 'scripts/meta-guard-mutaciones.mjs')).href);
const MUTACIONES = mutacionesDeclaradas(fs.readFileSync(path.join(RAIZ, TEST), 'utf8'), TEST)
  .map((m) => ({ ...m, que: m.cae }));
if (!MUTACIONES.length) { console.log('CIEGO: el test no declara mutaciones'); process.exit(2); }

const huella = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const correr = () => {
  const env = { ...process.env };
  delete env.FORCE_COLOR;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', TEST], { cwd: RAIZ, encoding: 'utf8', env });
  const n = (k) => Number(((r.stdout || '').match(new RegExp(`^# ${k} (\\d+)`, 'm')) || [])[1]);
  const caidos = [...(r.stdout || '').matchAll(/^not ok \d+ - (.*)$/gm)].map((x) => x[1]);
  return { pass: n('pass'), fail: n('fail'), caidos };
};

const ficheros = [...new Set(MUTACIONES.map((m) => m.fichero))];
const antes = Object.fromEntries(ficheros.map((f) => [f, huella(path.join(RAIZ, f))]));
console.log(`POBLACIÓN: ${MUTACIONES.length} mutaciones sobre ${ficheros.length} ficheros · test ${TEST}`);
const base = correr();
console.log(`BASE pass=${base.pass} fail=${base.fail}`);
if (!(base.pass > 0) || base.fail !== 0) { console.log('CIEGO: la base no está en verde'); process.exit(2); }

let vivos = 0;
for (const m of MUTACIONES) {
  const f = path.join(RAIZ, m.fichero);
  const orig = fs.readFileSync(f, 'utf8');
  const k = orig.split(m.de).length - 1;
  if (k !== 1) { console.log(`CIEGO «${m.que}»: el patrón aparece ${k} veces en ${m.fichero}`); vivos++; continue; }
  try {
    fs.writeFileSync(f, orig.replace(m.de, m.a));
    if (fs.readFileSync(f, 'utf8') === orig) { console.log(`CIEGO «${m.que}»: la mutación no cambió el fichero`); vivos++; continue; }
    const r = correr();
    const cae = r.caidos.some((t) => t.includes(m.cae));
    if (!cae) vivos++;
    console.log(`${cae ? 'MUERE' : 'VIVE '} «${m.que}» (${m.fichero}): pass=${r.pass} fail=${r.fail} · cae «${m.cae}»: ${cae ? 'sí' : 'NO'}`);
  } finally {
    fs.writeFileSync(f, orig);
  }
}
const restaurados = ficheros.every((f) => huella(path.join(RAIZ, f)) === antes[f]);
console.log(`restaurados byte a byte: ${restaurados ? 'sí' : 'NO'}`);
console.log(`mutaciones=${MUTACIONES.length} vivos=${vivos}`);
const salida = !restaurados ? 2 : vivos ? 1 : 0;
console.log(`EXIT=${salida}`);
process.exit(salida);
