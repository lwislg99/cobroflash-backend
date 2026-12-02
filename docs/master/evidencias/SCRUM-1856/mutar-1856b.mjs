// SCRUM-1856b · aplica una a una las MUTACIONES_QUE_ME_TUMBAN del test y comprueba que tumban el
// test que nombran. Base SIN mutar primero; cada fichero vuelve a sus bytes. Uso, desde la raíz:
//   node docs/master/evidencias/SCRUM-1856/mutar-1856b.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const RAIZ = process.cwd();
const TEST = 'tests/scrum1856b-aviso-no-contesto.test.mjs';
// Se LEE la lista del fuente del test (importarlo correría sus tests en este proceso).
const fuente = fs.readFileSync(path.join(RAIZ, TEST), 'utf8');
const ini = fuente.indexOf('export const MUTACIONES_QUE_ME_TUMBAN = [');
const fin_ = fuente.indexOf('\n];', ini);
if (ini < 0 || fin_ < 0) { console.log('🔴 CIEGO: no encuentro MUTACIONES_QUE_ME_TUMBAN en el test'); process.exit(2); }
const MUTACIONES_QUE_ME_TUMBAN = new Function('return ' + fuente.slice(fuente.indexOf('[', ini), fin_ + 2))();
void pathToFileURL;
const tsc = () => spawnSync(process.execPath, ['node_modules/typescript/bin/tsc'], { cwd: RAIZ, encoding: 'utf8' }).status;
const correr = () => {
  const r = spawnSync(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', TEST], { cwd: RAIZ, encoding: 'utf8' });
  const caidos = [...r.stdout.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1].trim());
  const pasan = [...r.stdout.matchAll(/^ok \d+ - (.+)$/gm)].length;
  return { codigo: r.status, caidos, pasan };
};

const base = correr();
console.log(`BASE sin mutar: salida ${base.codigo} · pasan ${base.pasan} · caen ${base.caidos.length}`);
if (base.codigo !== 0 || base.pasan === 0) { console.log('🔴 la base no está en verde: no se muta'); process.exit(2); }

let mal = 0;
for (const m of MUTACIONES_QUE_ME_TUMBAN) {
  const f = path.join(RAIZ, m.fichero);
  const orig = fs.readFileSync(f);
  const txt = orig.toString('utf8');
  if (txt.split(m.de).length !== 2) { console.log(`🔴 CIEGO: «${m.de}» no aparece una sola vez en ${m.fichero}`); mal++; continue; }
  try {
    fs.writeFileSync(f, txt.replace(m.de, m.a));
    if (m.fichero.startsWith('src/') && tsc() !== 0) console.log('   (tsc salió ≠ 0; dist emitido igual)');
    const r = correr();
    const ok = r.caidos.some((n) => n.includes(m.cae));
    if (!ok) mal++;
    console.log(`${ok ? '✔' : '✖'} ${m.fichero} · «${m.de}» → cae: ${r.caidos.length ? r.caidos.join(' | ') : 'NADA'}`);
  } finally {
    fs.writeFileSync(f, orig);
  }
}
if (MUTACIONES_QUE_ME_TUMBAN.some((m) => m.fichero.startsWith('src/'))) tsc();
const fin = correr();
console.log(`FIN (todo restaurado): salida ${fin.codigo} · pasan ${fin.pasan} · caen ${fin.caidos.length}`);
console.log(`mutaciones: ${MUTACIONES_QUE_ME_TUMBAN.length} · tumban su test: ${MUTACIONES_QUE_ME_TUMBAN.length - mal}`);
process.exit(mal || fin.codigo ? 1 : 0);
