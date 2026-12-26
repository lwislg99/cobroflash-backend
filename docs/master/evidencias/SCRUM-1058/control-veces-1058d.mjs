// docs/master/evidencias/SCRUM-1058/control-veces-1058d.mjs — SCRUM-1058d, relevo jv-j2hd (26-dic-2026).
// Uso: node docs/master/evidencias/SCRUM-1058/control-veces-1058d.mjs [raíz del árbol]
// Control del censo ② de SCRUM-1058d: cambia `veces: 2` de la entrada de supresionMerchant por 1 y por 3
// en una COPIA dentro de tests/ (el test resuelve la raíz desde su propia carpeta), la corre y la borra.
// Base: la copia sin mutar (veces 2) tiene que pasar; si no, el control es ciego.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = process.argv[2] ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const ORIGEN = path.join(RAIZ, 'tests', 'scrum1058d-escritores-del-cliente-de-la-factura.test.mjs');
const COPIA = path.join(RAIZ, 'tests', '_control-veces-1058d.test.mjs');
const texto = fs.readFileSync(ORIGEN, 'utf8');
const ANCLA = "supresionMerchant.service.ts · tx[modelo].updateMany': {\n    veces: 2,";
const n = texto.split(ANCLA).length - 1;
if (n !== 1) { console.log(`CIEGO: el ancla aparece ${n} veces (se esperaba 1)`); process.exit(2); }

const entorno = { ...process.env };
delete entorno.NODE_TEST_CONTEXT; delete entorno.NODE_OPTIONS; delete entorno.FORCE_COLOR;
const correr = (veces) => {
  fs.writeFileSync(COPIA, texto.replace(ANCLA, ANCLA.replace('veces: 2,', `veces: ${veces},`)));
  try {
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', COPIA], { cwd: RAIZ, env: entorno, encoding: 'utf8' });
    const sal = (r.stdout ?? '') + (r.stderr ?? '');
    const num = (k) => Number((sal.match(new RegExp(`^ℹ ${k} (\\d+)`, 'm')) ?? [])[1] ?? NaN);
    const cae = /✖ SCRUM-1058d · censo ②/.test(sal);
    return { veces, salida: r.status, tests: num('tests'), pass: num('pass'), fail: num('fail'), cae2: cae };
  } finally { fs.rmSync(COPIA, { force: true }); }
};
const filas = [2, 1, 3].map(correr);
for (const f of filas) console.log(JSON.stringify(f));
const [base, menos, mas] = filas;
const ok = base.salida === 0 && base.tests === 7 && base.fail === 0
  && menos.salida === 1 && menos.fail === 1 && menos.cae2
  && mas.salida === 1 && mas.fail === 1 && mas.cae2;
console.log(ok ? 'CONTROL OK: base 7/7; veces 1 y veces 3 tumban SOLO el censo ②' : 'CONTROL FALLA o CIEGO');
console.log('copia borrada:', !fs.existsSync(COPIA));
process.exit(ok ? 0 : 1);
