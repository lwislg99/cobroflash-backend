// Corre las mutaciones del catálogo de scrum1603d: BASE primero, luego cada mutante, y restaura.
// El mutante 1 (toque impreso dos veces) y el de la sonda sin tapa se corren además contra el guard real.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const raiz = process.argv[2];
const T = 'tests/scrum1603d-el-guard-imprime-la-caja.test.mjs';
const { MUTACIONES_QUE_ME_TUMBAN: M } = await import(pathToFileURL(path.join(raiz, T)).href);
const correr = (args) => {
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, args, { cwd: raiz, encoding: 'utf8', env });
  return { rc: r.status, out: (r.stdout || '') + (r.stderr || '') };
};
const test = () => { const r = correr(['--test', '--test-reporter=tap', T]); return { rc: r.rc, caen: r.out.split('\n').filter((l) => /^not ok/.test(l)) }; };
const guard = () => { const r = correr(['scripts/guard-objetivo-tactil.mjs']); return { rc: r.rc, l: r.out.split('\n').filter((l) => /sonda tapada|⟦veredicto⟧/.test(l)) }; };
const b = test(); console.log('BASE test', b.rc, b.caen.length, 'caen');
const casos = [...M.map((m, i) => ({ ...m, n: `catálogo ${i + 1}`, g: i === 0 })),
  { n: 'sonda sin tapa', fichero: 'scripts/guard-objetivo-tactil.mjs', de: 'left:0;top:0;width:120px;height:10px', a: 'left:0;top:0;width:120px;height:0px', g: true, soloGuard: true }];
for (const m of casos) {
  const f = path.join(raiz, m.fichero); const antes = fs.readFileSync(f, 'utf8');
  if (antes.split(m.de).length !== 2) { console.log(m.n, 'ANCLA NO ÚNICA'); continue; }
  try {
    fs.writeFileSync(f, antes.replace(m.de, () => m.a));
    if (!m.soloGuard) { const r = test(); console.log(m.n, r.caen.some((l) => l.includes(m.cae)) ? 'MUERE' : 'VIVE', '·', r.caen.length, 'caen'); }
    if (m.g) { const r = guard(); console.log(m.n, '· guard sale', r.rc, '\n' + r.l.join('\n')); }
  } finally { fs.writeFileSync(f, antes); }
}
