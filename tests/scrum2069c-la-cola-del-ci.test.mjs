// SCRUM-2069c · EL ORDEN DE LA COLA DEL CI: primero lo que decide si el PR entra.
//
// El meta-guard y el trinquete de zona no son obligatorios, y hasta el 23-dic-2026 pedían runner a la
// vez que los dos que sí lo son. Con los runners llenos, el PR esperaba detrás de ellos: mediana 44 min
// hasta el verde (73 runs del 23-dic). Decisión del orquestador por delegación, SCRUM-1656 c.24193.
//
// ── LO QUE ESTE FICHERO NO PUEDE DECIR ─────────────────────────────────────────────────────
// Que la espera baje: eso lo dicen los runs reales (docs/master/SCRUM-2069.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CI = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'ci.yml'), 'utf8').replace(/\r\n/g, '\n');

// ⚠️ MUTACIONES DECLARADAS (SCRUM-745): las ejecuta `npm run meta:mutaciones` en CI.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: '.github/workflows/ci.yml',
    de: '    needs: [test, guards-visuales]\n    if: ${{ !cancelled() }} # con los obligatorios en rojo corre igual; en un run cancelado, no\n    runs-on: ubuntu-latest\n    strategy:\n',
    a: '    needs: [test, guards-visuales]\n    runs-on: ubuntu-latest\n    strategy:\n',
    cae: 'SCRUM-2069c · las mutaciones y el trinquete esperan a los dos obligatorios, y corren aunque caigan' },
  { fichero: '.github/workflows/ci.yml',
    de: '    needs: [test, guards-visuales]\n    if: ${{ !cancelled() }} # con los obligatorios en rojo corre igual; en un run cancelado, no\n    runs-on: ubuntu-latest\n    # SCRUM-1865',
    a: '    runs-on: ubuntu-latest\n    # SCRUM-1865',
    cae: 'SCRUM-2069c · las mutaciones y el trinquete esperan a los dos obligatorios, y corren aunque caigan' },
  { fichero: '.github/workflows/ci.yml',
    de: '    name: guards de navegador (fuera de la tanda)\n',
    a: '    name: guards de navegador (fuera de la tanda)\n    needs: tanda-trozos\n',
    cae: 'SCRUM-2069c · los obligatorios conservan su nombre y no esperan a nadie de fuera' },
];

/** Las líneas de clave de un job (4 espacios), sin comentarios: `{ name, needs, if, … }`. */
function clavesDelJob(clave) {
  const ini = CI.indexOf(`\n  ${clave}:\n`);
  assert.ok(ini >= 0, `NO PUDE MIRAR: no hay job \`${clave}\` en ci.yml`);
  const claves = {};
  for (const linea of CI.slice(ini + `\n  ${clave}:\n`.length).split('\n')) {
    if (/^ {0,2}\S/.test(linea)) break;
    const m = /^ {4}([\w-]+):\s*(.*?)(?:\s+#.*)?$/.exec(linea);
    if (m) claves[m[1]] = m[2];
  }
  assert.ok(claves['runs-on'], `NO PUDE MIRAR: el job \`${clave}\` sale sin \`runs-on\``);
  return claves;
}
const espera = (needs) => String(needs ?? '').replace(/[[\]]/g, '').split(',').map((s) => s.trim()).filter(Boolean).sort();

test('SCRUM-2069c · las mutaciones y el trinquete esperan a los dos obligatorios, y corren aunque caigan', () => {
  for (const clave of ['meta-mutaciones', 'trinquete-zona']) {
    const j = clavesDelJob(clave);
    assert.deepEqual(espera(j.needs), ['guards-visuales', 'test'], `🔴 ${clave} vuelve a pedir runner a la vez que los obligatorios`);
    // Sin la condición, GitHub SALTA el job cuando cae uno de los que espera: dejaría de correr.
    assert.equal(j.if, '${{ !cancelled() }}', `🔴 ${clave} se saltaría con un obligatorio en rojo (o correría en un run cancelado)`);
    assert.equal(j['continue-on-error'], undefined, `🔴 ${clave} no puede quedar en verde pase lo que pase`);
  }
});

test('SCRUM-2069c · los obligatorios conservan su nombre y no esperan a nadie de fuera', () => {
  const tanda = clavesDelJob('test');
  const navegador = clavesDelJob('guards-visuales');
  // Los nombres del ruleset `protect-main`: si cambian, el PR espera un check que no llega nunca.
  assert.equal(tanda.name, 'build + tests (con banco desechable)');
  assert.equal(navegador.name, 'guards de navegador (fuera de la tanda)');
  assert.deepEqual(espera(tanda.needs), ['tanda-trozos']);
  assert.deepEqual(espera(navegador.needs), []);
  assert.deepEqual(espera(clavesDelJob('tanda-trozos').needs), []);
});
