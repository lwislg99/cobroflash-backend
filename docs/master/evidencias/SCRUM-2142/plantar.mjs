// SCRUM-2142 · El ancla ④ caducada de #3820 (run 51282749542): el test de scrum1780 tal como estaba en el SHA que
// cayó, con el `parteDetailView.js` de main. Corre el pre-push de `origin/main` y el de la rama, y lo devuelve todo.
//   node docs/master/evidencias/SCRUM-2142/plantar.mjs      (desde la raíz, con el árbol sin cambios)
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const SHA = '4f5760166f7db02eb170f130ed3c69c3a27af35c';
const BASE = '76dfabbb6be312cff24add00de22ffe71ea2496e'; // origin/main sin este ticket
const TEST = 'tests/scrum1780-boton-nueva-factura.test.mjs';
const PREPUSH = 'scripts/pre-push.mjs';
const de = (sha, f) => {
  const v = spawnSync('git', ['show', `${sha}:${f}`], { maxBuffer: 1 << 28 });
  if (v.status !== 0) throw new Error(`no pude leer ${sha}:${f}`);
  return v.stdout;
};
const env = { ...process.env };
delete env.FORCE_COLOR; delete env.NODE_OPTIONS; delete env.NODE_TEST_CONTEXT;

const antes = new Map([TEST, PREPUSH].map((f) => [f, fs.readFileSync(f)]));
try {
  fs.writeFileSync(TEST, de(SHA, TEST));
  for (const [nombre, texto] of [['antes', de(BASE, PREPUSH)], ['ahora', antes.get(PREPUSH)]]) {
    fs.writeFileSync(PREPUSH, texto);
    const r = spawnSync(process.execPath, [PREPUSH], { encoding: 'utf8', maxBuffer: 1 << 28, env });
    console.log(`\n== ${nombre} · dist ${fs.existsSync('dist') ? 'SÍ' : 'NO'} · ${r.stdout.trim().split('\n').at(-1)}`);
    for (const l of r.stdout.split('\n').filter((x) => /^test at |^ {3}· scrum\S+ → /.test(x))) console.log('  ' + l.trim().slice(0, 190));
  }
} finally {
  for (const [f, contenido] of antes) fs.writeFileSync(f, contenido);
}