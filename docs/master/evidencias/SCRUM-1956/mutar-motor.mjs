#!/usr/bin/env node
// SCRUM-1956 (S1) · ¿el test de la cura del motor CAZA que se deshaga cada cura?
//
//   npm run build && node docs/master/evidencias/SCRUM-1956/mutar-motor.mjs
//
// Por cada mutación del catálogo de `tests/scrum1956b-motor-nif-y-nombre.test.mjs` (`MUTACIONES_QUE_ME_TUMBAN`,
// leídas con `mutacionesDeclaradas`, el lector del meta-guard): aplica en `dist/…/motor.js` (el `de` tiene
// que salir UNA vez), corre el test, mira si su caso `cae` sale `not ok`, restaura y comprueba byte a byte.
// Antes, la BASE sin mutar: si algo ya cae sin mutación, no vale nada (A3). Centinela
// `.mutar1956b.en-curso` en la raíz: si existe al arrancar, la vez anterior murió a mitad → PARA.
// Salida: 0 = todas mueren · 1 = alguna vive · 2 = CIEGO / no se pudo medir.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mutacionesDeclaradas } from '../../../../scripts/meta-guard-mutaciones.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
// SCRUM-1956e: el test es argumento (por defecto, el de 1956b): `… mutar-motor.mjs tests/scrum1956e-columnas-por-contenido.test.mjs`
const TEST = process.argv[2] ?? 'tests/scrum1956b-motor-nif-y-nombre.test.mjs';
// SCRUM-1956n: cualquier `.js` del módulo del importador (la lista de 1956n vive en `cabecerasOtrosIdiomas.js`), no
// solo `motor.js`. Cada fichero mutado se restaura y se comprueba byte a byte.
const MODULO = 'dist/modules/system/domain/importadorClientes/';
const CENTINELA = path.join(RAIZ, '.mutar1956b.en-curso');

const MUTACIONES = mutacionesDeclaradas(fs.readFileSync(path.join(RAIZ, TEST), 'utf8'), path.basename(TEST));
const fuera = (m) => !m.fichero.startsWith(MODULO) || !m.fichero.endsWith('.js') || m.fichero.slice(MODULO.length).includes('/');
if (MUTACIONES.length === 0 || MUTACIONES.some(fuera)) {
  console.error(`CIEGO: leí ${MUTACIONES.length} mutaciones, o alguna no es de un .js de ${MODULO}`);
  process.exit(2);
}
const MUTADOS = [...new Set(MUTACIONES.map((m) => m.fichero))];
if (fs.existsSync(CENTINELA)) {
  console.error(`CIEGO: existe ${CENTINELA}: una pasada anterior murió a mitad. Reconstruye dist (npm run build) y bórralo a mano.`);
  process.exit(2);
}

/** Corre el test y devuelve el conjunto de casos `not ok` (null = CIEGO: no salió el recuento). */
function rojos() {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', TEST], { cwd: RAIZ, encoding: 'utf8', timeout: 180000 });
  const tap = String(r.stdout || '');
  if (!/^# tests \d+/m.test(tap)) return null;
  return new Set([...tap.matchAll(/^\s*not ok \d+ - (.*)$/gm)].map((m) => m[1].trim()));
}

const originales = new Map(MUTADOS.map((f) => [f, fs.readFileSync(path.join(RAIZ, f))]));
const restaurar = () => { for (const [f, b] of originales) fs.writeFileSync(path.join(RAIZ, f), b); };
let salida = 0;
const filas = [];
fs.writeFileSync(CENTINELA, `${new Date().toISOString()} ${MUTADOS.join(' ')}\n`);
try {
  const b = rojos();
  if (b === null) { console.error('CIEGO en la BASE'); salida = 2; }
  else if (b.size) { console.error(`BASE ROJA: ${[...b].join(' | ')}`); salida = 2; }
  else console.log(`BASE verde · ${TEST}`);
  if (salida === 0) {
    for (const m of MUTACIONES) {
      const original = originales.get(m.fichero);
      const texto = original.toString('utf8');
      const veces = texto.split(m.de).length - 1;
      if (veces !== 1) { filas.push(`CIEGO · el «de» sale ${veces} veces · ${m.cae}`); salida = 2; continue; }
      fs.writeFileSync(path.join(RAIZ, m.fichero), texto.replace(m.de, m.a));
      let r;
      try { r = rojos(); } finally { fs.writeFileSync(path.join(RAIZ, m.fichero), original); }
      if (!fs.readFileSync(path.join(RAIZ, m.fichero)).equals(original)) { console.error('NO SE RESTAURÓ byte a byte'); process.exit(2); }
      if (r === null) { filas.push(`CIEGO · ${m.cae}`); salida = 2; continue; }
      const muere = r.has(m.cae);
      filas.push(`${muere ? 'MUERE' : 'VIVE '} · ${m.cae}${r.size ? `  (rojos: ${r.size})` : ''}`);
      if (!muere && salida < 1) salida = 1;
    }
  }
} finally {
  restaurar();
  fs.rmSync(CENTINELA, { force: true });
}
console.log(`\n${filas.length} mutaciones de ${MUTACIONES.length}:`);
for (const f of filas) console.log('  ' + f);
console.log(`EXIT=${salida}`);
process.exit(salida);
