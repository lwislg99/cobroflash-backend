// SCRUM-2069e · LOS LENTOS DE PR, POR CARRILES: dos por parte del meta-guard y tres del trinquete.
//
// En un run de PR, un lento espera a que quede libre su carril; así nunca hay más de 13 lentos de PR a la vez y los
// obligatorios encuentran runner. En `main` no espera ninguno. No se quita ni se salta ninguna comprobación.
//
// 🔴 Lo que lo hace peligroso: sin `queue: max`, GitHub guarda UN pendiente por carril y CANCELA al anterior. El
// lento no saldría en rojo: saldría «cancelled», que es no haber mirado.
//
// ── LO QUE ESTE FICHERO NO PUEDE DECIR ─────────────────────────────────────────────────────
// Que GitHub no cancele ninguno: eso lo dicen los runs reales (docs/master/SCRUM-2069.md, «cómo se vigila»).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CI = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'ci.yml'), 'utf8').replace(/\r\n/g, '\n');
const LENTOS = { 'meta-mutaciones': 2, 'trinquete-zona': 3 };
const PARTES = [1, 2, 3, 4, 5];

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: '.github/workflows/ci.yml',
    de: "'b')) || format('lento-meta-{0}-run-{1}', matrix.parte, github.run_id) }}\n      queue: max\n",
    a: "'b')) || format('lento-meta-{0}-run-{1}', matrix.parte, github.run_id) }}\n",
    cae: 'SCRUM-2069e · ningún lento se pierde: la cola es la larga y nadie cancela' },
  { fichero: '.github/workflows/ci.yml',
    de: "|| format('lento-trinquete-run-{0}', github.run_id) }}",
    a: "|| 'lento-trinquete-main' }}",
    cae: 'SCRUM-2069e · en main ningún lento espera a otro run' },
  { fichero: '.github/workflows/ci.yml',
    de: "format('lento-meta-{0}-{1}', matrix.parte, (endsWith(",
    a: "format('lento-meta-{1}', matrix.parte, (endsWith(",
    cae: 'SCRUM-2069e · en PR hay 2 carriles por parte y 3 del trinquete, repartidos' },
];

/** El texto de un job, de su clave a la siguiente de su mismo nivel. */
function textoDelJob(clave) {
  const ini = CI.indexOf(`\n  ${clave}:\n`);
  assert.ok(ini >= 0, `NO PUDE MIRAR: no hay job \`${clave}\` en ci.yml`);
  const resto = CI.slice(ini + `\n  ${clave}:\n`.length);
  const fin = resto.search(/^ {0,2}\S/m);
  return fin < 0 ? resto : resto.slice(0, fin);
}
/** El bloque `concurrency` del JOB (4 espacios) como { group, queue, … }, o null si no tiene. */
function carrilDelJob(clave) {
  const m = /^ {4}concurrency:[^\n]*\n((?: {6}[^\n]*\n)+)/m.exec(textoDelJob(clave));
  if (!m) return null;
  return Object.fromEntries(m[1].split('\n').map((l) => /^ {6}([\w-]+):\s*(.*)$/.exec(l)).filter(Boolean).map((x) => [x[1], x[2]]));
}

/**
 * Evalúa la expresión del grupo como GitHub: `&&` y `||` devuelven el operando, y `endsWith`/`format` tratan los números
 * como texto. Solo admite esas dos funciones y estos contextos: cualquier otra cosa LANZA, no da verde.
 */
function evaluar(grupo, { github, matrix }) {
  const m = /^\$\{\{ (.+) \}\}$/.exec(grupo ?? '');
  assert.ok(m, `NO PUDE MIRAR: el grupo no es una expresión: «${grupo}»`);
  const sinTextos = m[1].replace(/'[^']*'/g, "''");
  const raros = sinTextos.replace(/github\.(event_name|run_number|run_id)|matrix\.parte|format|endsWith|&&|\|\||==|''|[(),\s]/g, '');
  assert.equal(raros, '', `NO PUDE MIRAR: no sé evaluar «${raros}» en el grupo`);
  const format = (t, ...a) => t.replace(/\{(\d+)\}/g, (_, i) => String(a[i]));
  const endsWith = (t, f) => String(t).toLowerCase().endsWith(String(f).toLowerCase());
  return new Function('github', 'matrix', 'format', 'endsWith', `return (${m[1]});`)(github, matrix, format, endsWith);
}
const RUNS = Array.from({ length: 100 }, (_, i) => ({ run_number: 4100 + i, run_id: 51400000000 + i }));
/** carril → cuántos de los 100 runs le tocan. */
function reparto(clave, evento) {
  const partes = clave === 'meta-mutaciones' ? PARTES : [undefined];
  const cuenta = new Map();
  for (const r of RUNS) for (const parte of partes) {
    const g = evaluar(carrilDelJob(clave)?.group, { github: { ...r, event_name: evento }, matrix: { parte } });
    cuenta.set(g, (cuenta.get(g) ?? 0) + 1);
  }
  return cuenta;
}

test('SCRUM-2069e · en PR hay 2 carriles por parte y 3 del trinquete, repartidos', () => {
  const meta = reparto('meta-mutaciones', 'pull_request');
  assert.equal(meta.size, PARTES.length * LENTOS['meta-mutaciones'], `carriles: ${[...meta.keys()].join(', ')}`);
  assert.deepEqual([...new Set(meta.values())], [50], 'la mitad de los runs a cada carril');
  const tri = reparto('trinquete-zona', 'pull_request');
  assert.equal(tri.size, LENTOS['trinquete-zona'], `carriles: ${[...tri.keys()].join(', ')}`);
  assert.deepEqual([...tri.values()].sort((a, b) => a - b), [30, 30, 40]);
  assert.equal([...meta.keys()].filter((g) => tri.has(g)).length, 0, 'un trinquete no comparte carril con el meta-guard');
});

test('SCRUM-2069e · en main ningún lento espera a otro run', () => {
  assert.equal(reparto('meta-mutaciones', 'push').size, RUNS.length * PARTES.length, 'cada parte de cada run, su grupo');
  assert.equal(reparto('trinquete-zona', 'push').size, RUNS.length);
});

test('SCRUM-2069e · ningún lento se pierde: la cola es la larga y nadie cancela', () => {
  for (const clave of Object.keys(LENTOS)) {
    const c = carrilDelJob(clave);
    assert.ok(c, `🔴 ${clave} no tiene carril`);
    assert.equal(c.queue, 'max', `🔴 ${clave}: sin \`queue: max\` GitHub cancela al que espera`);
    assert.deepEqual(Object.keys(c).sort(), ['group', 'queue'], `🔴 ${clave}: el carril no lleva \`cancel-in-progress\``);
  }
});

test('SCRUM-2069e · solo los lentos llevan carril: los obligatorios no esperan a otro PR', () => {
  const jobs = [...CI.slice(CI.indexOf('\njobs:\n')).matchAll(/^ {2}([\w-]+):\s*$/gm)].map((m) => m[1]);
  assert.ok(jobs.includes('test') && jobs.includes('guards-visuales') && jobs.includes('tanda-trozos'), `población: ${jobs.join(', ')}`);
  assert.deepEqual(jobs.filter((j) => carrilDelJob(j)).sort(), Object.keys(LENTOS).sort());
});
