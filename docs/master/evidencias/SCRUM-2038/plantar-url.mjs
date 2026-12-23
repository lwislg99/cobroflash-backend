// SCRUM-2038 · Planta en un script el caso de #3634 (un `new URL` sin `try`), corre el pre-push entero y lo devuelve.
//   node docs/master/evidencias/SCRUM-2038/plantar-url.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const DONDE = path.join(RAIZ, 'scripts/arbol-mio.mjs');
const antes = fs.readFileSync(DONDE);
const env = { ...process.env };
delete env.FORCE_COLOR;
delete env.NODE_OPTIONS;
delete env.NODE_TEST_CONTEXT;
let r;
try {
  fs.appendFileSync(DONDE, "\nexport const PLANTADO_2038 = new URL('..', import.meta.url);\n");
  r = spawnSync(process.execPath, ['scripts/pre-push.mjs'], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 1 << 28, env });
} finally {
  fs.writeFileSync(DONDE, antes);
}
console.log(`salida ${r.status} · devuelto ${fs.readFileSync(DONDE).equals(antes)}`);
console.log(r.stdout.slice(r.stdout.indexOf('══ pre-push · resumen')));
