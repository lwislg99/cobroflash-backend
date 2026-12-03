// scripts/scrum1902-mutaciones.mjs — SCRUM-1902 · mutaciones UNA VEZ sobre el margen en vivo.
//
// Base sin mutar primero (A3: sin base, un test inestable que cae se lee como un mutante que muere).
// Cada mutante se aplica al fichero, se corre `tests/scrum1902-margen-en-vivo.test.mjs` y se restaura
// el original BYTE A BYTE (se comprueba). Uso: node scripts/scrum1902-mutaciones.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEST = 'tests/scrum1902-margen-en-vivo.test.mjs';
const QV = path.join(RAIZ, 'public/dashboard/js/quotesView.js');
const QM = path.join(RAIZ, 'public/dashboard/js/quoteMargen.js');

const MUTANTES = [
  { nombre: 'sin oyente del coste', fichero: QV,
    de: '    costeInput.addEventListener("input", onChange);\n', a: '\n' },
  { nombre: 'el panel cuelga de la vista previa', fichero: QV,
    de: '    leftCard.appendChild(margenBox);\n  }', a: '    previewBox.appendChild(margenBox);\n  }' },
  { nombre: 'el panel para cualquier rol', fichero: QV,
    de: 'const veMargenEnVivo = !esDocumentoSuelto\n    && typeof window.puedeVerEconomia === \'function\' && window.puedeVerEconomia(window.appUserRole);',
    a: 'const veMargenEnVivo = !esDocumentoSuelto;' },
  { nombre: 'una línea sin coste cuenta como cero', fichero: QM,
    de: "if (crudo === '') return { coste: 0, conocido: false };", a: "if (crudo === '') return { coste: 0, conocido: true };" },
  { nombre: 'color con costes que faltan', fichero: QM,
    de: 'tono: faltan > 0 ? null : tonoDelMargen(margenPct)', a: 'tono: tonoDelMargen(margenPct)' },
];

function correr() {
  const r = spawnSync(process.execPath, ['--test', '--test-force-exit', TEST], { cwd: RAIZ, encoding: 'utf8' });
  const salida = (r.stdout || '') + (r.stderr || '');
  const pass = Number((salida.match(/ℹ pass (\d+)/) || [])[1]);
  const fail = Number((salida.match(/ℹ fail (\d+)/) || [])[1]);
  return { pass, fail, ciego: !Number.isFinite(pass) || !Number.isFinite(fail) };
}

const base = correr();
console.log(`BASE sin mutar: pass ${base.pass} · fail ${base.fail}${base.ciego ? ' · CIEGO' : ''}`);
if (base.ciego || base.fail !== 0) { console.log('🔴 la base no está verde o no se leyó: no se muta.'); process.exit(1); }

let vivos = 0;
for (const m of MUTANTES) {
  const original = fs.readFileSync(m.fichero, 'utf8');
  if (original.split(m.de).length !== 2) { console.log(`🔴 «${m.nombre}»: el ancla no aparece UNA vez`); process.exit(1); }
  fs.writeFileSync(m.fichero, original.replace(m.de, m.a));
  let r;
  try { r = correr(); } finally { fs.writeFileSync(m.fichero, original); }
  if (fs.readFileSync(m.fichero, 'utf8') !== original) { console.log('🔴 NO se restauró el original'); process.exit(1); }
  const muere = !r.ciego && r.fail > 0;
  if (!muere) vivos++;
  console.log(`${muere ? 'MUERE' : 'VIVE '} · ${m.nombre} · pass ${r.pass} · fail ${r.fail}${r.ciego ? ' · CIEGO' : ''}`);
}
console.log(`mutantes ${MUTANTES.length} · vivos ${vivos}`);
process.exit(vivos ? 1 : 0);
