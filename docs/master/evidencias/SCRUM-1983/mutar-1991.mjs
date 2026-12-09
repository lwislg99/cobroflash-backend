// SCRUM-1991 · las dos mutaciones que tumban `tests/scrum1991-firmar-desde-el-borrador.test.mjs`.
// Uso (desde la raíz del árbol, con `dist` compilado): node docs/master/evidencias/SCRUM-1983/mutar-1991.mjs
// Cada mutación: copia la vista, la muta, corre el test, la RESTAURA (también si algo lanza) y dice
// cuántos casos cayeron. Sin mutar, la BASE tiene que dar 0 caídos: si no, lo de abajo no mide nada.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const VISTA = 'public/dashboard/js/albaranDetailView.js';
const TEST = 'tests/scrum1991-firmar-desde-el-borrador.test.mjs';
const MUTACIONES = [
  ['base (sin mutar)', null, null],
  ['sin encadenado: el borrador firma como si estuviera emitido', "const desdeBorrador = alb.estado === 'borrador';", 'const desdeBorrador = false;'],
  ['el reintento vuelve a emitir', 'if (desdeBorrador && !emitidoEnEstePad) {', 'if (desdeBorrador) {'],
];

const original = fs.readFileSync(VISTA, 'utf8');
let salida = 0;
try {
  for (const [nombre, de, a] of MUTACIONES) {
    if (de !== null) {
      if (!original.includes(de)) { console.log(`CIEGO · ${nombre}: no encuentro el texto a mutar`); salida = 2; continue; }
      fs.writeFileSync(VISTA, original.replace(de, a));
    }
    const r = spawnSync(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', TEST], { encoding: 'utf8' });
    const caidos = (r.stdout.match(/^not ok \d+ - SCRUM-1991/mg) || []).length;
    const pasan = (r.stdout.match(/^ok \d+ - SCRUM-1991/mg) || []).length;
    console.log(`${nombre}: caídos=${caidos} pasan=${pasan}`);
    if (de === null && caidos !== 0) salida = 1;
    if (de !== null && caidos === 0) salida = 1;
    fs.writeFileSync(VISTA, original);
  }
} finally {
  fs.writeFileSync(VISTA, original);
}
process.exit(salida);
