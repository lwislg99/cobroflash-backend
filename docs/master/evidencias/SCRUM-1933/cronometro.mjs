// Cronometra cada fichero de test por separado, en el árbol dado. Salida TSV: ms pass fail skip exit fichero
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
const [arbol, lista, salida] = process.argv.slice(2);
const ficheros = fs.readFileSync(lista, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
const filas = ['ms\tpass\tfail\tskip\texit\tfichero'];
// SCRUM-1349: al hijo no se le presta el entorno.
const env = { ...process.env };
delete env.FORCE_COLOR;
delete env.NODE_OPTIONS;
delete env.NODE_TEST_CONTEXT;
for (const f of ficheros) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', f], { cwd: arbol, encoding: 'utf8', timeout: 300000, maxBuffer: 64 * 1024 * 1024, env });
  const ms = Date.now() - t0;
  const n = (k) => { const m = (r.stdout || '').match(new RegExp(`^# ${k} (\\d+)`, 'm')); return m ? Number(m[1]) : 'CIEGO'; };
  const fila = `${ms}\t${n('pass')}\t${n('fail')}\t${n('skipped')}\t${r.status ?? r.signal}\t${f}`;
  filas.push(fila);
  console.log(fila);
}
fs.writeFileSync(salida, filas.join('\n') + '\n');
console.log('población:', ficheros.length, 'ficheros');
