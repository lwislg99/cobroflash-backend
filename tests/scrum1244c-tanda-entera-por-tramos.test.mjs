// SCRUM-1244c · La tanda entera por tramos (`scripts/tanda-entera-por-tramos.mjs`) distingue «verde» de
// «no llegué a terminar». Lo que este test sostiene, con tramos de MUESTRA sembrados por él mismo:
//   · los dos tramos vistos en verde → VERDE (0), y el recuento es el de los ficheros sembrados;
//   · un tramo cuyo `node --test` MUERE a mitad (el test mata a su propio runner) → ese tramo CIEGO (2), y
//     la pasada CIEGO aunque el otro tramo esté en verde;
//   · un tramo que no se llegó a correr (el comando murió antes de apuntar nada) → CIEGO;
//   · un tramo que pasa del tope de tiempo → se para y sale CIEGO, no verde;
//   · un caído de verdad → ROJO (1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registroDelTramo, correrTramo } from '../scripts/tanda-entera-por-tramos.mjs';
import { leerTramos } from '../scripts/_tanda-por-tramos.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'scripts', 'tanda-entera-por-tramos.mjs');

const PASA = "import { test } from 'node:test';\ntest('pasa', () => {});\n";
const CAE = "import { test } from 'node:test';\ntest('cae a proposito', () => { throw new Error('sembrado'); });\n";
// Mata al `node --test` que lo ejecuta: lo mismo que le hace el reaper a la tanda entera.
const MATA = "import { test } from 'node:test';\ntest('mata a su runner', () => { process.kill(process.ppid, 'SIGKILL'); });\n";
const TARDA = "import { test } from 'node:test';\ntest('tarda', async () => { await new Promise((ok) => setTimeout(ok, 20000)); });\n";

/** Siembra los ficheros en un banco temporal, se lo pasa a `cuerpo` y lo borra pase lo que pase. */
function conBanco(ficheros, cuerpo) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-1244c-'));
  try {
    const dir = path.join(raiz, 'tests');
    fs.mkdirSync(dir);
    for (const [nombre, texto] of Object.entries(ficheros)) fs.writeFileSync(path.join(dir, nombre), texto);
    cuerpo({ raiz, dir });
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
}

// SCRUM-1743: el runner se niega a dos --tramo de la misma pasada lanzados desde el MISMO comando del arnés, y
// aquí todos salen de este proceso. Cada llamada simula su propio comando (una raíz distinta), que es lo que
// este test describe: «cada tramo en su comando». El caso encadenado lo prueba scrum1743.
let comandos = 0;
const otroComando = () => JSON.stringify([
  { pid: 70000 + ++comandos, nombre: 'bash.exe', creado: `2026-11-18T00:00:${String(comandos).padStart(2, '0')}.000Z` },
  { pid: 15440, nombre: 'claude.exe', creado: '2026-11-17T23:00:00.000Z' },
]);

function correr({ raiz, dir }, args, extra = {}) {
  const env = {
    ...process.env, TANDA_TRAMOS_BASE: path.join(raiz, 'registro'), TANDA_TRAMOS_ARBOL: 'banco-1244c',
    TANDA_TRAMOS_CADENA: otroComando(), ...extra,
  };
  for (const k of ['FORCE_COLOR', 'NODE_OPTIONS', 'NODE_TEST_CONTEXT']) delete env[k];
  const r = spawnSync(process.execPath, [SCRIPT, '--dir', dir, ...args], { cwd: RAIZ, env, encoding: 'utf8', timeout: 120000 });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}

test('SCRUM-1244c · CONTROL: los dos tramos en verde dan VERDE, con la población sembrada', () => {
  conBanco({ 'a.test.mjs': PASA, 'b.test.mjs': PASA, 'c.test.mjs': PASA, 'd.test.mjs': PASA }, (b) => {
    assert.equal(correr(b, ['--tramo', '1/2']).status, 0);
    assert.equal(correr(b, ['--tramo', '2/2']).status, 0);
    const r = correr(b, ['--resumen', '2']);
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /vistos 2 de 2 \(1, 2\) · 4 ficheros · 4 tests · 4 pass · 0 fail/);
    assert.match(r.out, /VEREDICTO DE LA PASADA: VERDE/);
  });
});

test('SCRUM-1244c · 🔴 EL CASO: un tramo cuyo runner muere a mitad sale CIEGO, y la pasada también', () => {
  conBanco({ 'a.test.mjs': PASA, 'b.test.mjs': PASA, 'c.test.mjs': MATA, 'd.test.mjs': PASA }, (b) => {
    assert.equal(correr(b, ['--tramo', '1/2']).status, 0);
    const t2 = correr(b, ['--tramo', '2/2']);
    assert.equal(t2.status, 2, t2.out);
    assert.match(t2.out, /CIEGO · sin recuento/);
    const r = correr(b, ['--resumen', '2']);
    assert.equal(r.status, 2, r.out);
    assert.match(r.out, /VEREDICTO DE LA PASADA: CIEGO/);
    assert.doesNotMatch(r.out, /VEREDICTO DE LA PASADA: VERDE/);
  });
});

test('SCRUM-1244c · 🔴 un tramo que no llegó a apuntar nada deja la pasada CIEGA aunque lo visto sea verde', () => {
  conBanco({ 'a.test.mjs': PASA, 'b.test.mjs': PASA, 'c.test.mjs': PASA, 'd.test.mjs': PASA }, (b) => {
    assert.equal(correr(b, ['--tramo', '1/2']).status, 0);
    const r = correr(b, ['--resumen', '2']);
    assert.equal(r.status, 2, r.out);
    assert.match(r.out, /faltan los tramos 2 de 2/);
  });
});

test('SCRUM-1244c · 🔴 un tramo que pasa del tope se para y sale CIEGO, no verde', () => {
  conBanco({ 'a.test.mjs': TARDA }, (b) => {
    const t = correr(b, ['--tramo', '1/1'], { TANDA_TRAMOS_TOPE_MS: '3000' });
    assert.equal(t.status, 2, t.out);
    // SCRUM-1710 · el tope que se dice es el que se APLICÓ: decía «540 s» tras parar a los 3.
    assert.match(t.out, /CIEGO · no cupo en 3 s: se paró a los \d+ s/);
    assert.equal(correr(b, ['--resumen', '1']).status, 2);
  });
});

// SCRUM-1244e (13-dic-2026): al parar el árbol, el trabajador muere ANTES que su runner. Con la máquina cargada el
// runner vive lo justo para apuntar `not ok a.test.mjs` y cerrar con «# fail 1»: el tramo salía ROJO por un test
// que matamos nosotros. Aquí la carrera se fuerza: `parar` mata sólo al trabajador y deja terminar al runner.
async function pararSoloAlTrabajador(ficheros, { salida, tuyos }) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-1244e-'));
  const pid = path.join(raiz, 'pid');
  const topeDeAntes = process.env.TANDA_TRAMOS_TOPE_MS;
  try {
    const lento = `import fs from 'node:fs';\n${TARDA}fs.writeFileSync(${JSON.stringify(pid)}, String(process.pid));\n`;
    const rutas = Object.entries(ficheros).map(([nombre, texto]) => {
      fs.writeFileSync(path.join(raiz, nombre), texto ?? lento);
      return path.join(raiz, nombre);
    });
    const dirPasada = path.join(raiz, 'registro', 'pasada');
    process.env.TANDA_TRAMOS_TOPE_MS = '5000';
    let parado = false;
    const status = await correrTramo({ i: 1, n: 1 }, rutas, dirPasada, () => {
      process.kill(Number(fs.readFileSync(pid, 'utf8')), 'SIGKILL');
      parado = true;
    });
    assert.ok(parado, '🔴 CIEGO: el tope no saltó; no se ha probado nada');
    const [r] = leerTramos(dirPasada);
    assert.match(r.ciegos.join(), /no cupo/);
    assert.equal(r.tuyos.length, tuyos, JSON.stringify(r.tuyos));
    assert.equal(status, salida);
  } finally {
    if (topeDeAntes === undefined) delete process.env.TANDA_TRAMOS_TOPE_MS;
    else process.env.TANDA_TRAMOS_TOPE_MS = topeDeAntes;
    fs.rmSync(raiz, { recursive: true, force: true });
  }
}

test('SCRUM-1244e · 🔴 lo que el runner escribe DESPUÉS de pararlo no es un caído: CIEGO', async () => {
  await pararSoloAlTrabajador({ 'a.test.mjs': null }, { salida: 2, tuyos: 0 });
});

test('SCRUM-1244e · un caído de verdad ANTES del tope sigue saliendo ROJO', async () => {
  await pararSoloAlTrabajador({ 'a.test.mjs': CAE, 'b.test.mjs': null }, { salida: 1, tuyos: 1 });
});

test('SCRUM-1244c · un caído de verdad sale ROJO, con su nombre', () => {
  conBanco({ 'a.test.mjs': PASA, 'b.test.mjs': CAE }, (b) => {
    assert.equal(correr(b, ['--tramo', '1/1']).status, 1);
    const r = correr(b, ['--resumen', '1']);
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /not ok · cae a proposito/);
  });
});

test('SCRUM-1244c · el registro: cuentas que no suman, cancelados o cero tests no dejan decir verde', () => {
  const base = { i: 1, n: 1, ficheros: 1, status: 0, signal: null, ms: 10, agotado: false };
  const tap = (s) => `TAP version 13\n${s}\n`;
  assert.deepEqual(registroDelTramo({ ...base, texto: tap('# tests 2\n# pass 2\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0') }).ciegos, []);
  assert.match(registroDelTramo({ ...base, texto: tap('# tests 3\n# pass 2\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0') }).ciegos.join(), /no suman/);
  assert.match(registroDelTramo({ ...base, texto: tap('# tests 2\n# pass 1\n# fail 0\n# cancelled 1\n# skipped 0\n# todo 0') }).ciegos.join(), /cancelado/);
  assert.match(registroDelTramo({ ...base, texto: tap('# tests 0\n# pass 0\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0') }).ciegos.join(), /cero tests/);
  assert.match(registroDelTramo({ ...base, texto: '' }).ciegos.join(), /sin recuento/);
});

// SCRUM-1710 · el mensaje vuelve a decir la constante y no el tope aplicado.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'scripts/tanda-entera-por-tramos.mjs',
    de: 'no cupo en ${Math.round(tope / 1000)} s',
    a: 'no cupo en ${Math.round(TOPE_MS / 1000)} s',
    cae: 'SCRUM-1244c · 🔴 un tramo que pasa del tope se para y sale CIEGO, no verde',
  },
];
