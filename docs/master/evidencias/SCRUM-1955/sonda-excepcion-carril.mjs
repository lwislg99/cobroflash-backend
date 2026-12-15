// sonda-excepcion-carril.mjs — SCRUM-1955 (parte 2) y SCRUM-1967 · S0, 11-dic-2026.
// Le da al hook de carril (.claude/hooks/carril.mjs) de ESTE árbol la edición que haría cada puesto y
// mira su salida: 0 = la deja pasar, 2 = la para. No escribe nada en el repo: el hook solo lee. La
// identidad va por la MESA (un .yaqu-puesto.json en una carpeta temporal fuera del árbol), que es una de
// las dos sondas del hook; sin transcript, la otra calla.
//
//   node docs/master/evidencias/SCRUM-1955/sonda-excepcion-carril.mjs [raíz del árbol]
//
// Declara su población (casos, cuántos esperados, cuántos casan) y sale 1 si alguno no casa.
// LÍMITE medido, no supuesto: la cerradura es POR FICHERO (excepcionPara mira ruta y puesto, nunca la
// línea), así que «J2 sobre OTRA fila de _suelo-contra-main.mjs» PASA igual que la suya. Ese caso va
// en la tabla con su salida real (0), marcado «límite», para que nadie lo lea como un control que para.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..'));
const HOOK = path.join(RAIZ, '.claude', 'hooks', 'carril.mjs');
if (!fs.existsSync(HOOK)) { console.log(`NO-PUDE-MIRAR: no hay hook en ${HOOK}`); process.exit(2); }

const SUELO = 'scripts/_suelo-contra-main.mjs';
const TABLA = 'docs/equipo/dos-equipos.md';
const FILA_1955 = "  { guard: 'ficheros-js-de-public', motivo: 'SCRUM-1955: se retiró csvImport.js, el modal viejo del importador (112 → 111)', fecha: '2026-12-11', antes: 112, ahora: 111 },";

// [qué mide, puesto, ruta, old_string, new_string, salida esperada, tipo]
const CASOS = [
  ['J2 añade SU fila en RETIRADAS_A_PROPOSITO', 'J2', SUELO, 'RETIRADAS_A_PROPOSITO', `RETIRADAS_A_PROPOSITO\n${FILA_1955}`, 0, 'positivo'],
  ['J2 quita csvImport.js de su fila J2 de la tabla', 'J2', TABLA, '`csvImport.js`, ', '', 0, 'positivo'],
  ['J4 añade la fila de §3.4 que pide SCRUM-1967', 'J4', TABLA, '| ruta | quién | motivo | ticket |', '| ruta | quién | motivo | ticket |', 0, 'positivo'],
  ['J2 sobre OTRO fichero de S3 (_suelo-de-la-tanda.mjs)', 'J2', 'scripts/_suelo-de-la-tanda.mjs', 'x', 'y', 2, 'negativo'],
  ['J1 sobre _suelo-contra-main.mjs (la excepción no es suya)', 'J1', SUELO, 'x', 'y', 2, 'negativo'],
  ['J4 sobre _suelo-contra-main.mjs (la suya es solo la tabla)', 'J4', SUELO, 'x', 'y', 2, 'negativo'],
  ['J3 sobre dos-equipos.md (ni J2 ni J4)', 'J3', TABLA, 'x', 'y', 2, 'negativo'],
  ['control del instrumento: S3 sobre su propio fichero', 'S3', SUELO, 'x', 'y', 0, 'control'],
  ['LÍMITE: J2 sobre OTRA fila de _suelo-contra-main.mjs', 'J2', SUELO, 'export const RETIRADAS_A_PROPOSITO', 'export const OTRA_COSA', 0, 'límite'],
];

const mesas = fs.mkdtempSync(path.join(os.tmpdir(), 'sonda-1955-'));
let casan = 0;
try {
  for (const [que, puesto, rel, viejo, nuevo, esperada, tipo] of CASOS) {
    const mesa = path.join(mesas, puesto);
    fs.mkdirSync(mesa, { recursive: true });
    fs.writeFileSync(path.join(mesa, '.yaqu-puesto.json'), JSON.stringify({ puesto }));
    const entrada = JSON.stringify({ tool_name: 'Edit', cwd: mesa, tool_input: { file_path: path.join(RAIZ, ...rel.split('/')), old_string: viejo, new_string: nuevo } });
    const env = { ...process.env, CLAUDE_PROJECT_DIR: mesa };
    const r = spawnSync(process.execPath, [HOOK], { cwd: RAIZ, input: entrada, encoding: 'utf8', env });
    const ok = r.status === esperada;
    if (ok) casan++;
    const msg = (r.stderr || '').trim().split('\n')[0] || '(sin mensaje)';
    console.log(`${ok ? 'CASA ' : 'NO CASA'} · ${tipo.padEnd(8)} · ${puesto} · ${rel} · salida ${r.status} (esperada ${esperada}) · ${que}\n        ${msg}`);
  }
} finally {
  fs.rmSync(mesas, { recursive: true, force: true });
}
console.log(`sonda-excepcion-carril · raíz ${RAIZ} · ${CASOS.length} casos · ${casan} casan · ${CASOS.length - casan} no casan`);
process.exit(casan === CASOS.length ? 0 : 1);
