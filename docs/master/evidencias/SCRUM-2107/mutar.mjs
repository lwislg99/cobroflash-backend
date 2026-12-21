// docs/master/evidencias/SCRUM-2107/mutar.mjs — las mutaciones de foco.mjs, una vez, a mano.
//
// Uso (desde la raíz):  node docs/master/evidencias/SCRUM-2107/mutar.mjs
//
// SIN LISTA PROPIA (SCRUM-1387). Las mutaciones son las MUTACIONES_QUE_ME_TUMBAN de
// `tests/scrum2107-foco-medido.test.mjs`, leídas con el lector del meta-guard (mutacionesDeclaradas).
// `npm run meta:mutaciones` las aplica igual; esto las aplica de una en una contra ese test (tiene que
// caer el caso de su `cae`) y RESTAURA el fichero por bytes (sha256 antes = después, o sale con 3).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mutacionesDeclaradas } from '../../../../scripts/meta-guard-mutaciones.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const TEST = 'tests/scrum2107-foco-medido.test.mjs';
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const correr = () => spawnSync(process.execPath, ['--test', '--test-reporter=spec', TEST], { cwd: RAIZ, encoding: 'utf8', timeout: 120000 });

const suyas = mutacionesDeclaradas(fs.readFileSync(path.join(RAIZ, TEST), 'utf8'), TEST);
if (suyas.length !== 9) { console.log(`CIEGO: esperaba las 9 mutaciones de ${TEST} y leo ${suyas.length}`); process.exit(2); }

const base = correr();
console.log(`base · test salida ${base.status}`);
if (base.status !== 0) { console.log('CIEGO: la base no está en verde'); process.exit(2); }

let mal = 0;
for (const m of suyas) {
  const ruta = path.join(RAIZ, m.fichero);
  const antes = fs.readFileSync(ruta);
  const texto = antes.toString('utf8');
  if (texto.split(m.de).length !== 2) { console.log(`CIEGO · «${m.de.slice(0, 50)}» no está UNA vez en ${m.fichero}`); mal++; continue; }
  let t;
  try {
    fs.writeFileSync(ruta, texto.replace(m.de, m.a));
    t = correr();
  } finally {
    fs.writeFileSync(ruta, antes);
    if (sha(fs.readFileSync(ruta)) !== sha(antes)) { console.log(`🔴 NO SE RESTAURÓ ${m.fichero}`); process.exit(3); }
  }
  const salida = (t.stdout || '') + (t.stderr || '');
  const cae = t.status !== 0 && salida.split('\n').some((l) => /^\s*✖/.test(l) && l.includes(m.cae));
  if (!cae) mal++;
  console.log(`${cae ? 'OK ' : 'MAL'} · «${m.de.trim().slice(0, 55)}» · ${cae ? 'cae' : 'NO cae'} «${m.cae}» (${t.status})`);
}
console.log(`MAL ${mal} de ${suyas.length}`);
process.exit(mal ? 1 : 0);
