// SCRUM-1924 · mutaciones sobre dist/core/cerebro/cerebro.js. Es la «Mutaciones: una vez → <guion>» de
// la A3: en git, repetible. Uso, tras `npm run build`:
//   node docs/master/evidencias/SCRUM-1924/mutar.mjs <raíz del worktree>
// Restaura dist al acabar (finally). Una fila CIEGA invalida la tanda: el patrón ya no está en dist.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const raiz = process.argv[2];
const f = `${raiz}/dist/core/cerebro/cerebro.js`;
const orig = readFileSync(f, 'utf8');
const M = [
  ['sin puerta del registro', 'if (!definicion)\n                    return fallo(\'no_disponible\');', ''],
  ['desconocido cae a falso', 'if (adaptador === \'falso\') {', 'if (adaptador !== \'ninguno\') {'],
  ['crearCerebro relanza', 'catch {\n        elegido = adaptadorNinguno();\n    }', 'catch (e) {\n        throw e;\n    }'],
  ['completar relanza', 'catch {\n                return fallo(\'error\');', 'catch (e) {\n                throw e;'],
  ['cola compartida', '{ lista: [...v] }', '{ lista: v }'],
  ['sin copia de salida', 'salida: structuredClone(propia(linea, \'salida\'))', 'salida: propia(linea, \'salida\')'],
  ['versión del adaptador', 'tareaVersion: definicion.version', 'tareaVersion: r.tareaVersion'],
  ['herencia en registro', 'Object.prototype.hasOwnProperty.call(exports.REGISTRO_TAREAS, tarea) ?', '(tarea in exports.REGISTRO_TAREAS) ?'],
  ['segunda puerta', 'exports.crearCerebro = crearCerebro;', 'exports.crearCerebro = crearCerebro;\nexports.crearCerebroNinguno = () => crearCerebro();'],
];
const filas = [];
try {
  for (const [nombre, de, a] of M) {
    if (!orig.includes(de)) { filas.push([nombre, 'CIEGA: el patrón no está en dist']); continue; }
    writeFileSync(f, orig.replace(de, a));
    const r = spawnSync(process.execPath, ['--test', '--test-force-exit', 'tests/scrum1924-cerebro-completo.test.mjs'], { cwd: raiz, encoding: 'utf8' });
    const fail = /ℹ fail (\d+)/.exec(r.stdout)?.[1] ?? null;
    filas.push([nombre, fail === null ? 'CIEGA: sin resultado' : (Number(fail) > 0 ? `muere (${fail} fail)` : 'SOBREVIVE')]);
  }
} finally { writeFileSync(f, orig); }
for (const [n, v] of filas) console.log(`${n.padEnd(26)} ${v}`);
console.log(`población: ${M.length} mutaciones`);
