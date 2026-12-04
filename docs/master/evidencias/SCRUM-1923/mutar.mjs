// SCRUM-1923 · banco de mutaciones de UN fichero de test, con su propio catálogo (MUTACIONES_QUE_ME_TUMBAN),
// aplicado como lo aplica el meta-guard (`replace(de, a)` sobre `fichero`). Uso:
//   node mutar.mjs <raiz> <tests/fichero.test.mjs>
// BASE sin mutar primero (A3); cada mutación: se comprueba que el fichero CAMBIÓ, se corre el test declarante,
// se mira que su `cae` salga ✖, y se restaura byte a byte.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const [, , raiz, rel] = process.argv;
const { MUTACIONES_QUE_ME_TUMBAN: M } = await import(pathToFileURL(path.join(raiz, rel)).href + '?x=' + Date.now());
const correr = () => {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', rel], { cwd: raiz, encoding: 'utf8', maxBuffer: 1 << 26 });
  const n = (k) => Number((new RegExp(`^ℹ ${k} (\\d+)$`, 'm').exec(r.stdout) || [])[1] ?? NaN);
  return { codigo: r.status, lineas: (r.stdout || '').split(/\r?\n/), tests: n('tests'), pass: n('pass'), fail: n('fail'), skip: n('skipped') };
};
console.log(`POBLACIÓN: ${M.length} mutaciones declaradas en ${rel}`);
const base = correr();
console.log(`BASE: tests ${base.tests} pass ${base.pass} fail ${base.fail} skip ${base.skip} · salida ${base.codigo}`);
if (base.fail !== 0 || !(base.tests > 0)) { console.log('🔴 BASE no limpia o CIEGA'); console.log('EXIT=2'); process.exit(2); }
let mal = 0;
for (const [i, m] of M.entries()) {
  const abs = path.join(raiz, m.fichero);
  const original = fs.readFileSync(abs);
  const txt = original.toString('utf8');
  const veces = txt.split(m.de).length - 1;
  const mutado = txt.replace(m.de, m.a);
  if (mutado === txt) { console.log(`#${i + 1} 🔴 NO SE APLICÓ (ancla no encontrada en ${m.fichero})`); mal++; continue; }
  fs.writeFileSync(abs, mutado);
  let r;
  try { r = correr(); } finally { fs.writeFileSync(abs, original); }
  const cayo = r.lineas.some((l) => l.startsWith('✖ ') && l.includes(m.cae));
  if (!cayo) mal++;
  if (Buffer.compare(fs.readFileSync(abs), original) !== 0) { console.log('🔴 NO RESTAURADO'); mal++; }
  console.log(`#${i + 1} ${cayo ? 'CAE ✔' : '🔴 SOBREVIVE'} · ${m.fichero} · ancla ${veces}× · tests ${r.tests} pass ${r.pass} fail ${r.fail} · «${m.cae}» · ${m.a.split('\n')[0].slice(0, 70)}`);
}
console.log(`EXIT=${mal ? 1 : 0}`);
process.exit(mal ? 1 : 0);
