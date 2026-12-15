// sonda-orden-del-pr.mjs — SCRUM-1955 (parte 2) · S0, 11-dic-2026.
// Reproduce EN MEMORIA, sin tocar ningún fichero, lo que midió el equipo J en c.23423: si `csvImport.js`
// desaparece del repo y la fila J2 de §3.2 sigue nombrándolo, la tabla deja de convertirse (y
// `carriles.mjs de` contesta NO-PUDE-MIRAR para cualquier ruta). Y lo contrario: con la fila editada en el
// MISMO cambio, convierte sin errores. Es el motivo de las dos excepciones de J2 en §3.4.
//
//   node docs/master/evidencias/SCRUM-1955/sonda-orden-del-pr.mjs [raíz del árbol]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..'));
const { construirMapa } = await import(pathToFileURL(path.join(RAIZ, 'scripts', '_carriles.mjs')).href);
const { ficherosDelRepo } = await import(pathToFileURL(path.join(RAIZ, 'scripts', 'carriles.mjs')).href);

const BORRADO = 'public/dashboard/js/csvImport.js';
const tabla = fs.readFileSync(path.join(RAIZ, 'docs', 'equipo', 'dos-equipos.md'), 'utf8');
const ficheros = ficherosDelRepo();
const sinElFichero = ficheros.filter((f) => f !== BORRADO);
const filaJ2 = tabla.split(/\r?\n/).find((l) => l.startsWith('| `dashboard/js/customersView.js`'));
if (!ficheros.includes(BORRADO) || !filaJ2 || !filaJ2.includes('`csvImport.js`, ')) {
  console.log(`NO-PUDE-MIRAR: el punto de partida no es el esperado (fichero en el repo: ${ficheros.includes(BORRADO)} · fila J2 con csvImport.js: ${Boolean(filaJ2?.includes('`csvImport.js`, '))})`);
  process.exit(2);
}
const tablaEditada = tabla.replace(filaJ2, filaJ2.replace('`csvImport.js`, ', ''));

const casos = [
  ['hoy: fichero y fila', tabla, ficheros, 0],
  ['fichero borrado, fila intacta (orden equivocado)', tabla, sinElFichero, 1],
  ['fichero borrado y fila editada en el mismo cambio', tablaEditada, sinElFichero, 0],
];
let casan = 0;
for (const [que, t, f, esperados] of casos) {
  const m = construirMapa(t, f);
  const ok = esperados === 0 ? m.errores.length === 0 : m.errores.length >= esperados;
  if (ok) casan++;
  console.log(`${ok ? 'CASA ' : 'NO CASA'} · ${que} · ${f.length} ficheros · errores ${m.errores.length}${m.errores.length ? ` · ${m.errores.join(' | ')}` : ''}`);
}
console.log(`sonda-orden-del-pr · ${casos.length} casos · ${casan} casan`);
process.exit(casan === casos.length ? 0 : 1);
