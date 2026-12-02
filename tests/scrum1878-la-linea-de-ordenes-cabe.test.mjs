// SCRUM-1878 · La línea de órdenes de cada hijo de la tanda gateada cabe en Windows.
//
// El bloque QA recibía sus ficheros uno a uno: 1.853 ficheros y 87.427 caracteres el 30-nov-2026,
// contra los 32.767 que admite Windows. `spawnSync` devolvía ENAMETOOLONG, node no arrancaba, el
// runner decía «NO EJECUTÓ» y el verificador «recibo viejo o corrupto». Ninguna tanda real desde
// el 2-sep (SCRUM-1877).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  HIJOS_SPEC, AISLADOS, DIR_TESTS, TOPE_LINEA, MARGEN_LINEA, patronSinAislados, argsDeHijo, longitudDeLinea,
  hijosQueNoCaben, diferenciaDePoblacion, errorDeArranque, validarEvidencia, mensajeVeredicto,
} from '../scripts/_evidencia-tanda.mjs';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que el meta-guard de la casa EJECUTA contra este fichero. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'scripts/_evidencia-tanda.mjs',
    de: '  return [...banderas, objetivo];',
    a: '  return [...banderas, ...(s.aislado ? [objetivo] : Array.from({ length: 1843 }, (_, i) => `${DIR_TESTS}/scrum${i}-una-ruta-suelta-con-su-nombre.test.mjs`))];',
    cae: 'la línea de órdenes de CADA hijo cabe en el tope de Windows',
  },
  {
    fichero: 'scripts/staging-gated.mjs',
    de: "`--test-reporter-destination=${salidaPorFichero(s.clave)}`] }),",
    a: "`--test-reporter-destination=${salidaPorFichero(s.clave)}`] }).concat(s.aislado ? [] : ficherosQa),",
    cae: 'el runner arma los argumentos sólo con `argsDeHijo`',
  },
  {
    fichero: 'scripts/_evidencia-tanda.mjs',
    de: "`!(${nombres.join('|')})`",
    a: "`*`",
    cae: 'la población del bloque QA es la del directorio menos los aislados',
  },
  {
    fichero: 'scripts/_evidencia-tanda.mjs',
    de: "  if (!res?.error || res.pid > 0) return null;",
    a: "  if (!res?.error || res.pid >= 0) return null;",
    cae: 'un hijo que no arranca trae su motivo',
  },
  {
    fichero: 'scripts/_evidencia-tanda.mjs',
    de: "      } else if (typeof h.error === 'string' && h.error) {",
    a: "      } else if (false) {",
    cae: 'el verificador nombra el hijo que no arrancó',
  },
];

// Las banderas REALES llevan dos rutas (el reporter y su destino): aquí van al máximo de Windows
// (260), o sea más largas que las de cualquier máquina.
const RUTA_LARGA = 'C:/' + 'x'.repeat(257);
const BANDERAS = ['--test', '--test-force-exit', '--test-concurrency=1', '--test-reporter=spec', '--test-reporter-destination=stdout',
  `--test-reporter=file:///${RUTA_LARGA}`, `--test-reporter-destination=${RUTA_LARGA}`];

const todosLosTests = fs.readdirSync(path.join(RAIZ, DIR_TESTS)).filter((f) => f.endsWith('.test.mjs'));
const ficherosQa = todosLosTests.filter((f) => !AISLADOS.includes(f)).map((f) => `${DIR_TESTS}/${f}`);
const hijosDe = (spec) => spec.map((s) => ({ nombre: s.nombre, clave: s.clave, args: argsDeHijo(s, { banderas: BANDERAS, ficherosQa }) }));

test('SCRUM-1878 · 🔴 la línea de órdenes de CADA hijo cabe en el tope de Windows', () => {
  const hijos = hijosDe(HIJOS_SPEC);
  assert.ok(hijos.length >= 4 && ficherosQa.length >= 1000, `CIEGO: ${hijos.length} hijos y ${ficherosQa.length} ficheros`);
  const noCaben = hijosQueNoCaben(hijos, RUTA_LARGA);
  assert.deepEqual(noCaben.map((h) => `${h.clave}: ${h.longitud} caracteres`), [],
    `la línea de órdenes de estos hijos pasa de ${TOPE_LINEA} menos ${MARGEN_LINEA} de holgura: en Windows node no arranca (ENAMETOOLONG)`);
});

test('SCRUM-1878 · el positivo sembrado: 1.843 rutas sueltas NO caben, y 200 sí', () => {
  const rutas = (n) => Array.from({ length: n }, (_, i) => `${DIR_TESTS}/scrum${i}-una-ruta-suelta-con-su-nombre.test.mjs`);
  const con = (n) => [{ nombre: 'sembrado', clave: 'sembrado', args: [...BANDERAS, ...rutas(n)] }];
  const [cae, ...resto] = hijosQueNoCaben(con(1843), RUTA_LARGA);
  assert.deepEqual([cae.clave, resto.length], ['sembrado', 0]);
  assert.ok(cae.longitud > TOPE_LINEA, `la cifra es la de la línea entera: ${cae.longitud}`);
  assert.deepEqual(hijosQueNoCaben(con(200), RUTA_LARGA), []);
  // El borde, derivado de la constante: justo lo que cabe pasa, y un carácter más no.
  const justo = TOPE_LINEA - MARGEN_LINEA - longitudDeLinea('node', []) - 1;
  assert.equal(hijosQueNoCaben([{ nombre: 'b', clave: 'b', args: ['a'.repeat(justo)] }], 'node').length, 0);
  assert.equal(hijosQueNoCaben([{ nombre: 'b', clave: 'b', args: ['a'.repeat(justo + 1)] }], 'node').length, 1);
  assert.equal(longitudDeLinea('a b', ['c']), 8, 'lo que lleva espacio va entre comillas');
});

test('SCRUM-1878 · la población del bloque QA es la del directorio menos los aislados, por conjuntos', () => {
  const casa = fs.globSync(patronSinAislados(), { cwd: RAIZ }).map((f) => f.replaceAll('\\', '/'));
  assert.ok(ficherosQa.length >= 1000 && ficherosQa.length === todosLosTests.length - AISLADOS.length,
    `CIEGO: ${todosLosTests.length} ficheros, ${AISLADOS.length} aislados`);
  assert.deepEqual(diferenciaDePoblacion(ficherosQa, casa), { faltan: [], sobran: [] });
  // Los aislados existen, corren cada uno en su hijo, y el patrón no los casa.
  for (const s of HIJOS_SPEC.filter((h) => h.aislado)) {
    assert.ok(todosLosTests.includes(s.fichero), s.fichero);
    assert.equal(argsDeHijo(s, { banderas: BANDERAS }).at(-1), `${DIR_TESTS}/${s.fichero}`);
  }
  assert.deepEqual(diferenciaDePoblacion(['a', 'b'], ['b', 'c']), { faltan: ['a'], sobran: ['c'] });
  assert.equal(argsDeHijo(HIJOS_SPEC.at(-1), { banderas: BANDERAS, override: 'x.test.mjs' }).at(-1), 'x.test.mjs');
});

test('SCRUM-1878 · `node --test` de verdad expande el patrón: corre los demás y no los aislados', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum1878-'));
  try {
    fs.mkdirSync(path.join(dir, DIR_TESTS));
    const marca = path.join(dir, 'marca.txt');
    const vecinos = ['normal.test.mjs', 'bot-suite-mas.test.mjs', 'otro-bot-suite.test.mjs'];
    for (const f of [...AISLADOS, ...vecinos]) {
      fs.writeFileSync(path.join(dir, DIR_TESTS, f), `import fs from 'node:fs'; import test from 'node:test';\ntest('${f}', () => fs.appendFileSync(${JSON.stringify(marca)}, '${f};'));`);
    }
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    delete env.FORCE_COLOR;
    const corre = (patron) => {
      fs.writeFileSync(marca, '');
      const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', patron], { cwd: dir, encoding: 'utf8', env });
      return [r.status, fs.readFileSync(marca, 'utf8').split(';').filter(Boolean).sort()];
    };
    assert.deepEqual(corre(patronSinAislados([])), [0, [...AISLADOS, ...vecinos].sort()], 'el positivo: sin excluir, corren todos');
    assert.deepEqual(corre(patronSinAislados()), [0, [...vecinos].sort()]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('SCRUM-1878 · el runner arma los argumentos sólo con `argsDeHijo`, y comprueba línea y población antes de lanzar', () => {
  const fuente = leerFuente(path.join(RAIZ, 'scripts/staging-gated.mjs'), { ancla: 'argsDeHijo' });
  assert.match(fuente, /^ {2}args: argsDeHijo\(s, \{ override, banderas: \[[\s\S]*?\] \}\),\n\}\)\);$/m);
  // La lista suelta sólo se cuenta y se compara: ningún otro uso.
  const usos = fuente.split('\n').filter((l) => /\bficherosQa\b/.test(l)).map((l) => l.trim());
  assert.equal(usos.length, 5, usos.join('\n'));
  const lanza = fuente.indexOf('spawnSync(process.execPath, h.args');
  for (const antes of ['hijosQueNoCaben(hijos, process.execPath)', 'diferenciaDePoblacion(ficherosQa, casa)']) {
    const donde = fuente.indexOf(antes);
    assert.ok(donde > 0 && donde < lanza, `${antes} va antes de lanzar (${donde} < ${lanza})`);
  }
  // Lo que el hijo que no arranca deja escrito: en el recibo y en pantalla.
  assert.match(fuente, /const motivo = errorDeArranque\(res\);\s+if \(motivo\) \{\s+desgloseHijos\[h\.clave\]\.error = motivo;/);
  assert.match(fuente, /NO ARRANCÓ \(\$\{motivo\}\)/);
  assert.match(fuente, /if \(res\.error\) console\.error\(/);
});

test('SCRUM-1878 · un hijo que no arranca trae su motivo, y uno que arrancó y se cortó no', () => {
  const real = spawnSync(path.join(RAIZ, 'no-existe-este-ejecutable'), []);
  assert.match(errorDeArranque(real), /^ENOENT: /);
  // Copiados de la sonda del 30-nov-2026 en Windows.
  assert.equal(errorDeArranque({ status: null, pid: 0, error: { code: 'ENAMETOOLONG', message: 'spawnSync node ENAMETOOLONG' } }),
    'ENAMETOOLONG: spawnSync node ENAMETOOLONG');
  assert.equal(errorDeArranque({ status: null, signal: 'SIGTERM', pid: 7, error: { code: 'ETIMEDOUT', message: 'x' } }), null);
  assert.equal(errorDeArranque(spawnSync(process.execPath, ['-e', 'process.exit(3)'])), null);
});

test('SCRUM-1878 · el verificador nombra el hijo que no arrancó, antes que «recibo viejo o corrupto»', () => {
  const ahoraMs = Date.UTC(2026, 10, 30, 8);
  const ver = (qa) => validarEvidencia({
    commitActual: 'c'.repeat(40), huellaActual: { huella: 'h'.repeat(40), ficheros: 600 }, ahoraMs, ficherosEsperados: 10,
    texto: JSON.stringify({ commit: 'c'.repeat(40), huella: 'h'.repeat(40), terminadaEn: new Date(ahoraMs).toISOString(),
      total: 1000, pass: 1000, fail: 0, skip: 0, ficheros: 10,
      hijos: { a55: { exit: 0, fail: 0 }, bot: { exit: 0, fail: 0 }, scrum180: { exit: 0, fail: 0 }, qa } }),
  });
  const base = { exit: null, tests: 0, pass: 0, fail: 0 };
  const con = ver({ ...base, error: 'ENAMETOOLONG: spawnSync node ENAMETOOLONG' });
  assert.deepEqual(con.problemas.map((p) => p.clave), ['hijo'], JSON.stringify(con.problemas));
  const dicho = mensajeVeredicto(con, { activo: true });
  assert.match(dicho, /un hijo no arrancó: «qa» → ENAMETOOLONG: spawnSync node ENAMETOOLONG/);
  assert.match(dicho, /La tanda NO ES VÁLIDA/);
  assert.doesNotMatch(dicho, /recibo viejo/);
  // El mismo recibo sin el motivo es lo que se leía hasta hoy, y un hijo sano no da problema.
  assert.match(mensajeVeredicto(ver(base), { activo: true }), /recibo viejo/);
  assert.equal(ver({ exit: 0, tests: 1, pass: 1, fail: 0 }).ok, true);
});
