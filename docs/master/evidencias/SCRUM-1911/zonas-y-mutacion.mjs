// SCRUM-1911 · `scrum389-un-solo-iva` en tres zonas de proceso, sin mutar y con /vat SIN la zona del comercio.
// Muta una copia en memoria del router de `dist/` (no `src/`) y la restaura siempre.
// Uso, desde la raíz de un worktree propio ya compilado y con LIBRO_PG_URL (banco desechable):
//   node docs/master/evidencias/SCRUM-1911/zonas-y-mutacion.mjs
import fs from 'node:fs';
import { spawn } from 'node:child_process';

const TEST = 'tests/scrum389-un-solo-iva.test.mjs';
const RUTA = 'dist/modules/reports/app/routes/reports.routes.js';
const ZONAS = ['UTC', 'Europe/Madrid', 'America/Los_Angeles'];
if (!process.env.LIBRO_PG_URL) { console.log('CIEGO: sin LIBRO_PG_URL los dos casos se saltan'); process.exit(2); }

const correr = (TZ) => new Promise((ok) => {
  let salida = '';
  const p = spawn(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', TEST], { env: { ...process.env, TZ } });
  p.stdout.on('data', (d) => { salida += d; });
  p.on('close', () => {
    const n = (k) => Number(salida.match(new RegExp(`^# ${k} (\\d+)`, 'm'))?.[1] ?? NaN);
    ok({ TZ, pasan: n('pass'), caen: n('fail'), saltados: n('skipped') });
  });
});
const tanda = async (rotulo) => {
  const filas = await Promise.all(ZONAS.map(correr));
  for (const f of filas) console.log(rotulo, JSON.stringify(f));
  return filas;
};

const base = await tanda('base');
const original = fs.readFileSync(RUTA, 'utf8');
const trozos = original.split('(year, quarter, zona)');
if (trozos.length !== 3) { console.log(`CIEGO: ${trozos.length - 1} anclas, esperaba 2 (/vat y /resumen-trimestre)`); process.exit(2); }
let mutado;
try {
  fs.writeFileSync(RUTA, trozos.join('(year, quarter)'));
  mutado = await tanda('sin zona');
} finally {
  fs.writeFileSync(RUTA, original);
}
const bien = base.every((f) => f.pasan === 2 && f.caen === 0 && f.saltados === 0)
  && mutado.every((f) => (f.TZ === 'Europe/Madrid' ? f.caen === 0 : f.caen > 0));
console.log(bien ? 'OK: la base pasa en las tres; sin la zona cae donde el proceso no va en hora de Madrid' : 'NO CUADRA');
process.exit(bien ? 0 : 1);
