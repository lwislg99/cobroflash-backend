// SCRUM-1896 · Mutaciones: una vez → este guion. Cada mutante cambia UN fichero, corre el test, cuenta y
// RESTAURA. Uso (desde la raíz del árbol): node docs/master/evidencias/SCRUM-1896/mutar-logo.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const RAIZ = process.cwd();
const TEST = 'tests/scrum1896-logo-con-vista-previa.test.mjs';
const CSS = 'public/dashboard/css/styles.css';
const JS = 'public/dashboard/js/settingsView.js';
const MUTANTES = [
  { nombre: 'BASE (sin mutar)' },
  { nombre: 'M1 · la caja del logo de la miniatura, 120 pt en vez de 110 (deja de ser la del PDF)', fichero: CSS,
    de: 'width: calc(110 * var(--pt))', a: 'width: calc(120 * var(--pt))' },
  { nombre: 'M2 · la miniatura escala sobre 600 pt (no es el A4)', fichero: CSS,
    de: '--pt: calc(100cqw / 595);', a: '--pt: calc(100cqw / 600);' },
  { nombre: 'M3 · el logo se estira (object-fit: fill)', fichero: CSS,
    de: 'object-fit: contain; object-position: left top; }', a: 'object-fit: fill; object-position: left top; }' },
  { nombre: 'M4 · sin tope de peso', fichero: JS,
    de: 'if (!(file.size <= LOGO_PESO_MAX))', a: 'if (false)' },
  { nombre: 'M5 · el tope se come los 10 MB justos (< en vez de <=)', fichero: JS,
    de: 'if (!(file.size <= LOGO_PESO_MAX))', a: 'if (!(file.size < LOGO_PESO_MAX))' },
  { nombre: 'M6 · nunca avisa de logo pequeño', fichero: JS,
    de: 'logoDocAviso.hidden = !(ancho > 0 && ancho < LOGO_ANCHO_MIN);', a: 'logoDocAviso.hidden = true;' },
  { nombre: 'M7 · «pendiente» no se apaga con el logo cargado del servidor', fichero: JS,
    de: 'logoGuardado = fLogoUrl.input.value; // SCRUM-1896: lo cargado ES lo guardado', a: '// mutado' },
  { nombre: 'M8 · la miniatura no se pinta con lo elegido', fichero: JS,
    de: 'if (v) logoDocImg.src = v; else', a: 'if (false) logoDocImg.src = v; else' },
];

function correr() {
  const r = spawnSync(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', TEST], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const n = (k) => { const m = String(r.stdout).match(new RegExp(`^# ${k} (\\d+)`, 'm')); return m ? Number(m[1]) : null; };
  const caidos = [...String(r.stdout).matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1]);
  return { tests: n('tests'), pass: n('pass'), fail: n('fail'), caidos };
}

const originales = new Map([CSS, JS].map((f) => [f, fs.readFileSync(path.join(RAIZ, f), 'utf8')]));
try {
  for (const m of MUTANTES) {
    if (m.fichero) {
      const orig = originales.get(m.fichero);
      if (orig.split(m.de).length !== 2) { console.log(`${m.nombre}: CIEGO (el texto a mutar no aparece una sola vez)`); continue; }
      fs.writeFileSync(path.join(RAIZ, m.fichero), orig.replace(m.de, m.a));
    }
    const r = correr();
    for (const [f, t] of originales) fs.writeFileSync(path.join(RAIZ, f), t);
    if (r.tests == null) { console.log(`${m.nombre}: CIEGO (sin salida TAP)`); continue; }
    console.log(`${m.nombre}: tests ${r.tests} · pass ${r.pass} · fail ${r.fail}`);
    for (const c of r.caidos) console.log(`    ✖ ${c}`);
  }
} finally {
  for (const [f, t] of originales) fs.writeFileSync(path.join(RAIZ, f), t);
}
