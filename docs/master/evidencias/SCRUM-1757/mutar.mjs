// SCRUM-1757 · ¿cae G.4 si se quita la regla que arregló el desborde? Muta la hoja, corre el guard y la deja como estaba.
//   node docs/master/evidencias/SCRUM-1757/mutar.mjs      EXIT 0 el mutante muere por G.4 · 1 sobrevive · 2 no supe medir
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const HOJA = path.join(RAIZ, 'public', 'dashboard', 'css', 'styles.css');
const REGLA = '.jobs-pantalla .jobs-filtro-tecnico select { flex: 1 1 0; width: auto; min-width: 0; }';
const original = fs.readFileSync(HOJA, 'utf8');
if (original.split(REGLA).length !== 2) {
  console.error('NO SUPE MEDIR: la regla no está exactamente una vez en la hoja');
  process.exit(2);
}
const correr = () => {
  const r = spawnSync(process.execPath, ['scripts/guard-lista-trabajos-917.mjs'], { cwd: RAIZ, encoding: 'utf8' });
  const lineas = (r.stdout + r.stderr).split('\n').filter((l) => l.includes('G.4 a '));
  return { codigo: r.status, lineas };
};
const base = correr();
console.log(`BASE EXIT=${base.codigo}\n${base.lineas.join('\n')}`);
if (base.codigo !== 0 || base.lineas.length !== 3) process.exit(2);
let mutante;
try {
  fs.writeFileSync(HOJA, original.replace(REGLA, '.jobs-pantalla .jobs-filtro-tecnico select { }'));
  mutante = correr();
} finally {
  fs.writeFileSync(HOJA, original);
}
console.log(`MUTANTE EXIT=${mutante.codigo}\n${mutante.lineas.join('\n')}`);
const muere = mutante.codigo === 1 && mutante.lineas.some((l) => l.includes('🔴 G.4 a 320 px'));
console.log(muere ? 'el mutante MUERE por G.4' : 'el mutante SOBREVIVE');
process.exit(muere ? 0 : 1);
