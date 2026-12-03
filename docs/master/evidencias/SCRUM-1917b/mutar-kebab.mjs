// SCRUM-1917b · Mutaciones: una vez → este guion. Aplica cada mutante a quotesDetailView.js, corre los tres
// bancos, cuenta los fallos y RESTAURA el fichero. Uso: node docs/master/evidencias/SCRUM-1917b/mutar-kebab.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const RAIZ = process.cwd();
const F = path.join(RAIZ, 'public/dashboard/js/quotesDetailView.js');
const TESTS = [
  'tests/scrum1273-archivar-presupuesto.test.mjs',
  'tests/scrum984-del-presupuesto-al-albaran.test.mjs',
  'tests/scrum1897b-pantalla-eliminar-presupuesto.test.mjs',
];
const ORIGINAL = fs.readFileSync(F, 'utf8');
const MUTANTES = [
  { nombre: 'BASE (sin mutar)', de: null },
  { nombre: 'M1 · botón visible aunque la tabla diga overflow (lo de 52045aeba)',
    de: "if (destino === 'overflow') {", a: "if (false) {" },
  { nombre: 'M2 · el «⋯» se pinta VACÍO (sin «Archivar» dentro)',
    de: 'archivarBtn = window.overflowMenu([boton]);', a: 'archivarBtn = window.overflowMenu([]);' },
];

function correr() {
  const r = spawnSync(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', ...TESTS], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const n = (k) => { const m = String(r.stdout).match(new RegExp(`^# ${k} (\\d+)`, 'm')); return m ? Number(m[1]) : null; };
  const caidos = [...String(r.stdout).matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1]);
  return { tests: n('tests'), pass: n('pass'), fail: n('fail'), caidos };
}

try {
  for (const m of MUTANTES) {
    if (m.de) {
      if (ORIGINAL.split(m.de).length !== 2) { console.log(`${m.nombre}: CIEGO (el texto a mutar no aparece una sola vez)`); continue; }
      fs.writeFileSync(F, ORIGINAL.replace(m.de, m.a));
    }
    const r = correr();
    if (r.tests == null) { console.log(`${m.nombre}: CIEGO (sin salida TAP)`); continue; }
    console.log(`${m.nombre}: tests ${r.tests} · pass ${r.pass} · fail ${r.fail}`);
    for (const c of r.caidos) console.log(`    ✖ ${c}`);
    fs.writeFileSync(F, ORIGINAL);
  }
} finally {
  fs.writeFileSync(F, ORIGINAL);
}
