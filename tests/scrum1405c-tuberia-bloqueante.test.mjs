// tests/scrum1405c-tuberia-bloqueante.test.mjs — SCRUM-1405c · J3 · la salida C de SCRUM-1405
//
// Autorización: SCRUM-1405 c.19584 (el fundador, 14-oct-2026: «Ok la C»). La C conserva
// `--test-force-exit` y pone BLOQUEANTE la tubería de salida de cada hijo con
// `scripts/tuberia-bloqueante.mjs`, cargado por `--import` desde el script `test` de package.json.
//
// Lo que este fichero comprueba, y por qué cada cosa:
//
//   ① EL CABLEADO. El script `test` sigue llevando `--test-force-exit` (la A no está autorizada) y
//      lleva el `--import` del módulo. El token se LEE de package.json y es el que usan ② y ④: si
//      alguien lo cambia, este fichero mide lo que hay, no una copia.
//   ② EL ALCANCE, medido: el hijo que `node --test` lanza por fichero carga el módulo y su salida
//      queda bloqueante; un proceso que ese test lance por su cuenta NO lo carga.
//   ③ 🔴 LA PIEZA INTERNA. El módulo se apoya en `process.stdout._handle.setBlocking`, interna de
//      node. Si un día desaparece, el módulo LANZA y el proceso no arranca: eso hace que el caso
//      «real» de ③ caiga con el mensaje del módulo en CUALQUIER tanda, y es la alarma. Los casos
//      sembrados comprueban que el módulo grita (sin la pieza, y con la pieza devolviendo error) y
//      que no grita donde no debe (salida a fichero).
//   ④ EL ROJO PRIMERO, en la MISMA máquina y el mismo proceso: una cobaya que escribe mucho, con el
//      flag, sin el módulo PIERDE casos; con el módulo, no. Sólo donde la tubería nativa NO es
//      bloqueante, y eso se MIDE en cada corrida, no se deduce del sistema: en Windows node ya la
//      pone bloqueante y no hay rojo que ver (máquina de J3f: 30 pasadas, 0 pierden, también
//      forzando `setBlocking(false)`). Si el brazo sin módulo deja de perder, el caso cae: el verde
//      del brazo con módulo ya no probaría nada (puede que node arreglara nodejs/node#64833;
//      entonces hay que decidir si la C sigue haciendo falta).
//
//   SCRUM-1405d · el brazo CON módulo ya no afirma «ninguno»: afirma lo que el módulo LOGRA, medido.
//      Decisión B del fundador (SCRUM-1405 c.20140, 21-oct-2026: «Ok vamos con la B»). Con «ninguno»
//      el caso caía en el 12,6 % de los obligatorios (38 de 302) sin que el código cambiara: el
//      módulo reduce la pérdida, no la lleva a cero (SCRUM-1559h, commit 13d392ac1). Las dos cifras
//      de abajo son las MEDIDAS, no elegidas; población, ventana y salida en docs/master/SCRUM-1405.md, APÉNDICE SCRUM-1405d.
//
//   SCRUM-1923 · el brazo CON se juzga contra el brazo SIN de la MISMA corrida (control del propio
//      runner), no contra el ritmo de pasadas que pierden de otra máquina: ese ritmo sube con la carga
//      del runner y tumbó dos PR ajenos el 3-dic-2026. El tope físico por pasada (15) se queda. Censo de
//      977 obligatorios y tabla en docs/master/SCRUM-1923.md.
//
//   SCRUM-1574 · ④ ya no se salta porque lo diga la sonda: la sonda dio 0 en 14 de 316 obligatorios de
//      Linux, donde la tubería NO bloquea, y esos jobs salieron verdes sin medir nada. Ahora se salta
//      sólo si el brazo SIN módulo no pierde, y el salto dice «NO MEDIDO» con lo que midió
//      (`decidirCuarto`; registro en docs/master/SCRUM-1574.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODULO = path.join(RAIZ, 'scripts', 'tuberia-bloqueante.mjs');
const CLAVE = "Symbol.for('yaqu.scrum1405c.tuberiaBloqueante')";

/** El token `--import=…tuberia-bloqueante.mjs` del script `test`, tal cual está escrito. */
function tokenDelScript() {
  const script = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8')).scripts.test;
  const palabras = String(script).trim().split(/\s+/);
  return { script, palabras, token: palabras.find((p) => /^--import=.*tuberia-bloqueante\.mjs$/.test(p)) };
}

/** Entorno a mano (A21): sin NODE_TEST_CONTEXT ni NODE_OPTIONS heredados (el nieto de una tanda los
 *  hereda y entonces no informa, o pisa el TAP de la tanda), sin color. */
function entorno(extra = {}) {
  const env = { ...extra };
  for (const k of ['PATH', 'Path', 'SYSTEMROOT', 'SystemRoot', 'TEMP', 'TMP', 'TMPDIR', 'HOME', 'USERPROFILE']) {
    if (process.env[k] !== undefined) env[k] = process.env[k];
  }
  return env;
}


const lanzar = (args, opciones = {}) => spawnSync(process.execPath, args, {
  cwd: RAIZ, encoding: 'utf8', timeout: 120_000, maxBuffer: 1 << 28,
  stdio: ['ignore', 'pipe', 'pipe'], env: entorno(opciones.env), ...opciones.spawn,
});

// ── ① EL CABLEADO ───────────────────────────────────────────────────────────────────────────

test('SCRUM-1405c · ① `npm test` conserva --test-force-exit y carga el módulo de la tubería', () => {
  assert.ok(fs.existsSync(MODULO), '🔴 NO PUDE MIRAR: no existe scripts/tuberia-bloqueante.mjs');
  const { script, palabras, token } = tokenDelScript();
  const iTest = palabras.indexOf('--test');
  assert.ok(iTest >= 0, `🔴 NO PUDE MIRAR: el script \`test\` no lanza \`node --test\`: ${script}`);
  assert.ok(palabras.includes('--test-force-exit'),
    `🔴 el script \`test\` ya no lleva --test-force-exit. La salida firmada es la C (conservarlo); quitarlo es la A, que NO está autorizada (SCRUM-1405 c.19584). Script: ${script}`);
  assert.ok(token,
    `🔴 el script \`test\` no carga scripts/tuberia-bloqueante.mjs: con --test-force-exit, los informes de la cola se pierden en Linux (SCRUM-1405). Script: ${script}`);
  assert.ok(palabras.indexOf(token) > iTest,
    `🔴 el --import va ANTES de --test: lo cargaría el envoltorio, no el corredor ni sus hijos. Script: ${script}`);
});

// ── ② EL ALCANCE ────────────────────────────────────────────────────────────────────────────

test('SCRUM-1405c · ② lo carga el hijo de cada fichero (y su salida queda bloqueante); NO lo carga lo que ese test lance', () => {
  const { token } = tokenDelScript();
  assert.ok(token, '🔴 NO PUDE MIRAR: sin el token del script `test` (ver ①)');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `yaqu-1405c-${process.pid}-`));
  try {
    const informe = path.join(dir, 'alcance.json');
    const fichero = path.join(dir, 'alcance.test.mjs');
    fs.writeFileSync(fichero, [
      "import test from 'node:test';",
      "import fs from 'node:fs';",
      "import { spawnSync } from 'node:child_process';",
      "test('alcance', () => {",
      `  const hijo = globalThis[${CLAVE}] ?? null;`,
      `  const r = spawnSync(process.execPath, ['-e', ${JSON.stringify(`process.stdout.write(JSON.stringify(globalThis[${CLAVE}] ?? null))`)}], { encoding: 'utf8' });`,
      '  fs.writeFileSync(process.env.INFORME_1405C, JSON.stringify({ hijo, nieto: JSON.parse(r.stdout), nietoCodigo: r.status }));',
      '});',
      '',
    ].join('\n'));
    const r = lanzar(['--test', '--test-force-exit', token, '--test-reporter=tap', fichero],
      { env: { INFORME_1405C: informe } });
    assert.equal(r.status, 0, `🔴 NO PUDE MIRAR: la tanda de una línea salió con ${r.status}. stdout: ${r.stdout.slice(-1500)} stderr: ${r.stderr.slice(-600)}`);
    assert.ok(fs.existsSync(informe), `🔴 NO PUDE MIRAR: el test sonda no dejó informe. stdout: ${r.stdout.slice(-600)}`);
    const { hijo, nieto, nietoCodigo } = JSON.parse(fs.readFileSync(informe, 'utf8'));
    assert.deepEqual(hijo, { tipo: 'tuberia', puesto: true },
      `🔴 el hijo del fichero no tiene la salida bloqueante: ${JSON.stringify(hijo)}`);
    assert.equal(nietoCodigo, 0, '🔴 NO PUDE MIRAR: el nieto no corrió');
    assert.equal(nieto, null,
      `el alcance ha cambiado: un proceso que lanza un test ahora también carga el módulo (${JSON.stringify(nieto)}). Actualiza el alcance declarado en scripts/tuberia-bloqueante.mjs y en docs/master/SCRUM-1405.md.`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ── ③ 🔴 LA PIEZA INTERNA ────────────────────────────────────────────────────────────────────

const LEER_MARCA = `process.stderr.write('MARCA=' + JSON.stringify(globalThis[${CLAVE}] ?? null))`;

test('SCRUM-1405c · ③ 🔴 ALARMA: en ESTE node la salida en tubería se puede poner bloqueante', () => {
  const r = lanzar(['--import=' + new URL('file:' + MODULO.replace(/\\/g, '/')).href, '-e', LEER_MARCA]);
  assert.equal(r.status, 0,
    `🔴 el módulo de la salida C no arranca en node ${process.version}. Casi seguro: la pieza interna \`process.stdout._handle.setBlocking\` ha cambiado, y SIN ella los informes de la cola vuelven a perderse en silencio en Linux. stderr: ${r.stderr.slice(-800)}`);
  assert.match(r.stderr, /MARCA=\{"tipo":"tuberia","puesto":true\}/,
    `🔴 el módulo arrancó pero no puso la tubería bloqueante: ${r.stderr.slice(-400)}`);
});

/** Un preload que siembra el defecto ANTES de que cargue el módulo. */
const sembrado = (codigo) => '--import=data:text/javascript,' + encodeURIComponent(codigo);
const moduloUrl = () => '--import=' + new URL('file:' + MODULO.replace(/\\/g, '/')).href;

test('SCRUM-1405c · ③ sembrado: SIN la pieza interna, el módulo GRITA y el proceso no arranca', () => {
  const r = lanzar([sembrado("Object.defineProperty(process.stdout._handle, 'setBlocking', { value: undefined });"),
    moduloUrl(), '-e', LEER_MARCA]);
  assert.notEqual(r.status, 0, `🔴 sin setBlocking el proceso arrancó igual (salió ${r.status}): el módulo se calla. stderr: ${r.stderr.slice(-400)}`);
  assert.match(r.stderr, /SCRUM-1405c · la salida estándar es una tubería y este node ya no ofrece/,
    `🔴 cae, pero no dice POR QUÉ: ${r.stderr.slice(-600)}`);
  assert.doesNotMatch(r.stderr, /MARCA=/, '🔴 el cuerpo llegó a correr: el módulo no paró el proceso');
});

test('SCRUM-1405c · ③ sembrado: sin `_handle` (la pieza renombrada), el módulo GRITA', () => {
  const r = lanzar([sembrado("Object.defineProperty(process.stdout, '_handle', { value: null, configurable: true });"),
    moduloUrl(), '-e', 'void 0']);
  assert.notEqual(r.status, 0, `🔴 sin _handle el proceso arrancó igual (salió ${r.status}). stderr: ${r.stderr.slice(-400)}`);
  assert.match(r.stderr, /SCRUM-1405c · la salida estándar es una tubería/, `🔴 no dice por qué: ${r.stderr.slice(-600)}`);
});

test('SCRUM-1405c · ③ sembrado: si setBlocking devuelve error, el módulo GRITA', () => {
  const r = lanzar([sembrado("Object.defineProperty(process.stdout._handle, 'setBlocking', { value: () => -22 });"),
    moduloUrl(), '-e', LEER_MARCA]);
  assert.notEqual(r.status, 0, `🔴 con setBlocking en error el proceso arrancó igual. stderr: ${r.stderr.slice(-400)}`);
  assert.match(r.stderr, /devolvió el error -22/, `🔴 no dice por qué: ${r.stderr.slice(-600)}`);
});

test('SCRUM-1405c · ③ control negativo: con la salida a FICHERO no hace nada, aunque falte la pieza', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `yaqu-1405c-${process.pid}-`));
  try {
    const fd = fs.openSync(path.join(dir, 'salida.txt'), 'w');
    let r;
    try {
      r = lanzar([sembrado("if (process.stdout._handle) Object.defineProperty(process.stdout._handle, 'setBlocking', { value: undefined });"),
        moduloUrl(), '-e', LEER_MARCA], { spawn: { stdio: ['ignore', fd, 'pipe'] } });
    } finally { fs.closeSync(fd); }
    assert.equal(r.status, 0, `🔴 con la salida a fichero el módulo grita sin motivo: ${r.stderr.slice(-600)}`);
    assert.match(r.stderr, /MARCA=\{"tipo":"fichero","puesto":false\}/, `marca inesperada: ${r.stderr.slice(-400)}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ── ④ EL ROJO PRIMERO ───────────────────────────────────────────────────────────────────────

const COPIAS = 4;
const CASOS = 80;
const PASADAS = 4;

// 80 casos que escriben ~4 KB de informe cada uno: unos 330 KB por fichero, como la cobaya «grande»
// de SCRUM-1405 §② (336 KB; 98 de 100 pasadas pierden con el flag en Linux, 97 con carga).
const CUERPO_COBAYA = [
  "import test from 'node:test';",
  `for (let i = 1; i <= ${CASOS}; i++) test('cobaya1405c-' + String(i).padStart(3, '0'), (t) => { t.diagnostic('x'.repeat(4000)); });`,
  '',
].join('\n');

/** La sonda: un hijo SIN el módulo escribe 1 MiB de un tirón a una tubería y dice cuánto le queda sin
 *  escribir al volver de `write()`. `null` = no contestó.
 *  SCRUM-1574 · más de 0 PRUEBA que la tubería no bloquea; 0 NO prueba que bloquee. En Linux node nunca
 *  la pone bloqueante (sólo en Windows: lib/net.js:655-658 de v24.21.0) y la salida del hijo es un
 *  socketpair (deps/uv/src/unix/process.c:207), así que un 0 sólo dice que el lector la vació a tiempo.
 *  Pasó en 14 de los 316 obligatorios de SCRUM-1405d, y ④ se saltó diciendo «ya escribe BLOQUEANTE». */
function bytesPendientesDeLaSonda() {
  const r = lanzar(['-e', "process.stdout.write(Buffer.alloc(1 << 20, 120)); process.stderr.write('PENDIENTE=' + process.stdout.writableLength)"]);
  const m = /PENDIENTE=(\d+)/.exec(r.stderr || '');
  return m ? Number(m[1]) : null;
}

/** Qué hace ④ con lo que ha visto (SCRUM-1574). Quien decide si hay rojo que ver es el brazo SIN el
 *  módulo, no la sonda: `pendiente` son los bytes de la sonda y `sinFaltan` los casos que pierde cada
 *  pasada sin el módulo. Estados: 'medir' (se juzga el brazo CON), 'no-medido' (se salta, con el motivo
 *  medido en el log), 'ciego' y 'no-pude' (rojo). */
function decidirCuarto(pendiente, sinFaltan) {
  if (pendiente === null) return { estado: 'no-pude', motivo: '🔴 NO PUDE MIRAR: la sonda de la tubería nativa no contestó' };
  const sinPierde = sinFaltan.some((x) => x > 0);
  if (sinPierde) return { estado: 'medir', motivo: '' };
  if (pendiente > 0) return { estado: 'ciego', motivo: `🔴 CIEGO: la sonda dejó ${pendiente} bytes pendientes (la tubería NO bloquea) y aun así, sin el módulo, la cobaya NO pierde en ${sinFaltan.length} pasadas: el verde de abajo no probaría nada. ¿Ha arreglado node la pérdida (nodejs/node#64833)? Entonces hay que decidir si la C sigue haciendo falta.` };
  return { estado: 'no-medido', motivo: `NO MEDIDO: sin el módulo la cobaya no pierde en ${sinFaltan.length} pasadas (faltan ${sinFaltan.join(',')}) y la sonda dejó 0 bytes pendientes tras 1 MiB: en este node no hay rojo que ver. Pasa en Windows (J3f: 0 de 30 pasadas de cobaya pierden). Se mide en el CI de Linux.` };
}

// Lo que la cobaya pierde CON el módulo en el CI de Linux. Dos cifras, y son de naturaleza distinta:
//
// · EL TOPE POR PASADA es FÍSICO. Medido el 21-oct-2026 (SCRUM-1405d, 302 obligatorios, 1.208 pasadas)
//   y vuelto a medir el 3-dic-2026 (SCRUM-1923, 977 obligatorios entre el 14-oct y el 3-dic, 3.908
//   pasadas): ninguna pasada CON el módulo pierde más de 15 de 320, ni cuando el runner va cargado. Encaja
//   con lo que cabe en una tubería de 64 KiB (15 informes de ~4 KB), que es hipótesis, no medida.
//   SIN el módulo, hasta 52. Si sube, el módulo pierde más que cuando se midió: se mide otra vez, no se ensancha.
//
// · LO QUE EL MÓDULO GANA se mide contra el brazo SIN de LA MISMA CORRIDA, no contra un número de otra
//   máquina (SCRUM-1923). Hasta el 3-dic aquí había un tope absoluto de «pasadas que pierden» (como mucho
//   2 de 4, el ritmo del 21-oct: 3,4 % de pasadas). Ese ritmo depende de lo cargado que vaya el runner, no
//   del módulo: subió al 7,8 % el 27-oct (SCRUM-1405f) y al 8,5 % en dic. sin cambiar una línea, y el 3-dic
//   tumbó dos PR ajenos (#3545: sin [12,3,27,35] · con [0,2,9,9]; #3552: sin [43,22,0,22] · con [5,4,2,3])
//   en los que el módulo perdía 4 y 6 veces MENOS que la misma máquina sin él. El control es el brazo SIN:
//   el módulo tiene que dejar, como mucho, la MITAD de lo que pierde el mismo runner sin él. Medido sobre
//   los 977: lo peor fue un tercio (0,338, job 120856553751); en 977 de 977 el CON perdió menos que el SIN.
//   Un módulo roto da CON ≈ SIN (cociente ~1) y cae.
const CON_MAX_POR_PASADA = 15;
const SIN_ENTRE_CON_MINIMO = 2;

const sumar = (xs) => xs.reduce((a, b) => a + b, 0);

/** Los `faltan` del brazo CON contra el tope físico y contra el brazo SIN de la misma corrida.
 *  Devuelve los motivos de rojo ([] = verde). */
function juzgarConModulo(sin, con) {
  const motivos = [];
  const peor = Math.max(...con);
  if (peor > CON_MAX_POR_PASADA) motivos.push(`una pasada pierde ${peor} de ${COPIAS * CASOS} (medido: como mucho ${CON_MAX_POR_PASADA})`);
  const totalSin = sumar(sin);
  const totalCon = sumar(con);
  if (totalCon * SIN_ENTRE_CON_MINIMO > totalSin) motivos.push(`con el módulo pierde ${totalCon} casos y sin él ${totalSin} en esta misma máquina: no lo parte ni por ${SIN_ENTRE_CON_MINIMO} (medido: como mucho un tercio)`);
  return motivos;
}

// SCRUM-2157 · CUÁNTA MUESTRA HACE FALTA. Entre el 21 y el 23-dic-2026 ④ tumbó 4 PR ajenos: el brazo SIN perdía
//   entre 16 y 43 casos en 4 pasadas, y con tan poco bastaban una o dos pasadas malas del CON para romper el
//   cociente. No era el módulo: era poca muestra. Si el SIN no llega a 50, se mide otra tanda en LOS DOS brazos, y se juzga lo acumulado UNA vez, al final.
//   Repetir lo decide SÓLO el brazo SIN: mirar el CON sería repetir hasta que salga verde.
//   SIMULADO con las pasadas reales de 262 corridas del CI (no es una garantía): el módulo roto cae el 99,97 % de
//   las veces. El cociente y el tope de 15 no cambian.
const SIN_SUFICIENTE = 50;
const TANDAS_MAXIMO = 4;

/** Acumula tandas (`{ sin, con }`, los `faltan` de cada pasada) hasta que el brazo SIN dé muestra o se llegue al
 *  máximo. `otraTanda()` mide UNA más en los dos brazos. No juzga nada: devuelve lo acumulado y un aviso si la
 *  muestra se quedó corta ('' si no). Es pura para probarla también en Windows, donde ④ se salta. */
function acumularTandas(primera, otraTanda) {
  const sin = [...primera.sin];
  const con = [...primera.con];
  let tandas = 1;
  while (sumar(sin) < SIN_SUFICIENTE && tandas < TANDAS_MAXIMO) {
    const mas = otraTanda();
    sin.push(...mas.sin);
    con.push(...mas.con);
    tandas++;
  }
  const corta = sumar(sin) < SIN_SUFICIENTE;
  return { sin, con, tandas, aviso: corta ? `MUESTRA CORTA: tras ${tandas} tandas el brazo SIN módulo suma ${sumar(sin)} (hacen falta ${SIN_SUFICIENTE}); se juzga con lo que hay` : '' };
}

function brazo(ficheros, extra) {
  const filas = [];
  for (let p = 0; p < PASADAS; p++) {
    const r = lanzar(['--test', '--test-force-exit', ...extra, '--test-reporter=tap', `--test-concurrency=${COPIAS}`, ...ficheros]);
    const informados = (r.stdout.match(/^\s*ok \d+ - cobaya1405c-/gm) || []).length;
    filas.push({ codigo: r.status, informados, faltan: COPIAS * CASOS - informados });
  }
  return filas;
}

test('SCRUM-1405c · ④ 🔴 EL ROJO PRIMERO: sin el módulo la cobaya PIERDE casos; con él, no más de lo medido (SCRUM-1405d)',
  (t) => {
    const pendiente = bytesPendientesDeLaSonda();
    assert.notEqual(pendiente, null, decidirCuarto(null, []).motivo);
    const { token } = tokenDelScript();
    assert.ok(token, '🔴 NO PUDE MIRAR: sin el token del script `test` (ver ①)');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `yaqu-1405c-${process.pid}-`));
    try {
      const ficheros = [];
      for (let i = 1; i <= COPIAS; i++) {
        const f = path.join(dir, `cobaya-${i}.test.mjs`);
        fs.writeFileSync(f, CUERPO_COBAYA);
        ficheros.push(f);
      }
      const sin = brazo(ficheros, []);
      for (const f of sin) {
        assert.equal(f.codigo, 0, `🔴 NO PUDE MIRAR: una pasada de la cobaya no salió con 0. sin el módulo: ${JSON.stringify(sin)}`);
      }
      const decision = decidirCuarto(pendiente, sin.map((f) => f.faltan));
      if (decision.estado === 'no-medido') {
        t.skip(decision.motivo);
        return;
      }
      assert.equal(decision.estado, 'medir', `${decision.motivo} sonda: ${pendiente} bytes · sin el módulo: ${JSON.stringify(sin)}`);
      const con = brazo(ficheros, [token]);
      const resumen = () => `sonda: ${pendiente} bytes · sin el módulo: ${JSON.stringify(sin)} · con el módulo: ${JSON.stringify(con)}`;
      const todasSalieron = () => {
        for (const f of [...sin, ...con]) {
          assert.equal(f.codigo, 0, `🔴 NO PUDE MIRAR: una pasada de la cobaya no salió con 0. ${resumen()}`);
        }
      };
      todasSalieron();
      const faltan = (filas) => filas.map((f) => f.faltan);
      const medido = acumularTandas({ sin: faltan(sin), con: faltan(con) }, () => {
        const masSin = brazo(ficheros, []);
        const masCon = brazo(ficheros, [token]);
        sin.push(...masSin);
        con.push(...masCon);
        todasSalieron();
        return { sin: faltan(masSin), con: faltan(masCon) };
      });
      const cuanto = `tandas: ${medido.tandas}${medido.aviso ? ` · ${medido.aviso}` : ''} · ${resumen()}`;
      assert.deepEqual(juzgarConModulo(medido.sin, medido.con), [],
        `🔴 con el módulo la cobaya pierde MÁS de lo medido (SCRUM-1405d, SCRUM-1923): la salida C ha empeorado. ${cuanto}`);
      t.diagnostic(`SCRUM-1405c · ${cuanto}`);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

// SCRUM-1405d · las mutaciones del juez, para el meta-guard. Cada una afloja lo que el módulo tiene que
// cumplir, y el caso «el juez» tiene que caer con todas.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // SCRUM-1923 · sin la comparación con el brazo SIN: el módulo roto de 117751198316 (0,10,8,7) pasaría.
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: '  if (totalCon * SIN_ENTRE_CON_MINIMO > totalSin) motivos.push',
    a: '  if (false) motivos.push',
    cae: 'SCRUM-1405d · ④ el juez',
  },
  {
    // SCRUM-1923 · basta con no perder MÁS que sin él: el módulo roto (CON = SIN) pasaría.
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: 'const SIN_ENTRE_CON_MINIMO = 2;',
    a: 'const SIN_ENTRE_CON_MINIMO = 1;',
    cae: 'SCRUM-1405d · ④ el juez',
  },
  {
    // El tope por pasada, al máximo medido SIN módulo (52).
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: '  if (peor > CON_MAX_POR_PASADA) motivos',
    a: '  if (peor > 52) motivos',
    cae: 'SCRUM-1405d · ④ el juez',
  },
  {
    // Vuelta al «ninguno» de 1405c: lo que el módulo SÍ logra pasa a ser rojo.
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: '  const totalCon = sumar(con);',
    a: '  const totalCon = sumar(con) * totalSin;',
    cae: 'SCRUM-1405d · ④ el juez',
  },
  {
    // SCRUM-1923 · vuelta al tope ABSOLUTO de pasadas que pierden (2 de 4): las dos corridas cargadas del 3-dic caen.
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: '  const totalSin = sumar(sin);',
    a: '  const totalSin = con.filter((x) => x > 0).length > 2 ? 0 : Infinity;',
    cae: 'SCRUM-1405d · ④ el juez',
  },
  {
    // Un juez que no mira nada.
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: '  return motivos;\n}',
    a: '  return [];\n}',
    cae: 'SCRUM-1405d · ④ el juez',
  },
  {
    // SCRUM-1574 · vuelta al salto por la sonda: con 0 bytes pendientes no se mide aunque el brazo SIN pierda.
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: "  if (sinPierde) return { estado: 'medir'",
    a: "  if (sinPierde && pendiente > 0) return { estado: 'medir'",
    cae: 'SCRUM-1574 · ④ la decisión',
  },
  {
    // SCRUM-1574 · el salto mudo: se salta sin decir que no midió.
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: "  return { estado: 'no-medido', motivo: `NO MEDIDO: sin el módulo",
    a: "  return { estado: 'no-medido', motivo: `sin el módulo",
    cae: 'SCRUM-1574 · ④ la decisión',
  },
  {
    // SCRUM-1574 · sin CIEGO: una tubería que no bloquea y una cobaya que no pierde pasarían a saltarse.
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: "  if (pendiente > 0) return { estado: 'ciego'",
    a: "  if (false) return { estado: 'ciego'",
    cae: 'SCRUM-1574 · ④ la decisión',
  },
  {
    // SCRUM-2157 · sin repetir: la regla de antes, que tumbó 4 PR ajenos del 21 al 23-dic.
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: 'const TANDAS_MAXIMO = 4;',
    a: 'const TANDAS_MAXIMO = 1;',
    cae: 'SCRUM-2157 · ④ la muestra',
  },
  {
    // SCRUM-2157 · una muestra menor: 21 casos ya valdrían.
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: 'const SIN_SUFICIENTE = 50;',
    a: 'const SIN_SUFICIENTE = 20;',
    cae: 'SCRUM-2157 · ④ la muestra',
  },
  {
    // SCRUM-2157 · repetir porque ha salido rojo: el brazo CON decide, y se repite hasta que pase.
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: '  while (sumar(sin) < SIN_SUFICIENTE && tandas',
    a: '  while (juzgarConModulo(sin, con).length > 0 && tandas',
    cae: 'SCRUM-2157 · ④ la muestra',
  },
  {
    // SCRUM-2157 · las tandas nuevas del brazo CON se tiran: un módulo roto pasaría.
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: '    con.push(...mas.con);',
    a: '    ',
    cae: 'SCRUM-2157 · ④ la muestra',
  },
  {
    // SCRUM-2157 · la muestra corta se calla.
    fichero: 'tests/scrum1405c-tuberia-bloqueante.test.mjs',
    de: '  const corta = sumar(sin) < SIN_SUFICIENTE;',
    a: '  const corta = false;',
    cae: 'SCRUM-2157 · ④ la muestra',
  },
];

// El juez de ④ corre en Linux; éste, en TODA tanda (también en Windows, donde ④ se salta). Las filas
// son corridas REALES del CI (job de GitHub Actions entre paréntesis; `sin` y `con` de la MISMA corrida),
// salvo los bordes, que salen de las dos constantes. El «módulo roto» se fabrica como lo que sería: un
// brazo CON que pierde lo mismo que el SIN de su propia corrida.
test('SCRUM-1405d · ④ el juez: lo peor medido CON el módulo pasa; el brazo SIN módulo (el módulo roto) cae', () => {
  const verdes = {
    'una pasada en el máximo (116542397959)': { sin: [27, 25, 33, 40], con: [15, 0, 0, 0] },
    'dos pasadas que pierden (116953966815)': { sin: [17, 37, 9, 24], con: [0, 7, 14, 0] },
    'dos pasadas que pierden (118033018003)': { sin: [32, 34, 18, 20], con: [0, 14, 0, 4] },
    // SCRUM-1923 · las dos que el tope absoluto de pasadas tumbó el 3-dic-2026, en runners cargados.
    'runner cargado, 3 de 4 pierden (144114367155, PR #3545)': { sin: [12, 3, 27, 35], con: [0, 2, 9, 9] },
    'runner cargado, 4 de 4 pierden (144295762202, PR #3552)': { sin: [43, 22, 0, 22], con: [5, 4, 2, 3] },
    // SCRUM-1923 · el peor cociente CON/SIN de los 977 obligatorios medidos (0,338).
    'el peor cociente medido (120856553751)': { sin: [25, 28, 9, 18], con: [15, 0, 0, 12] },
    'borde: el tope por pasada justo y la mitad justa': { sin: [CON_MAX_POR_PASADA * SIN_ENTRE_CON_MINIMO, 0, 0, 0], con: [CON_MAX_POR_PASADA, 0, 0, 0] },
  };
  for (const [nombre, { sin, con }] of Object.entries(verdes)) {
    assert.deepEqual(juzgarConModulo(sin, con), [], `🔴 el juez tumba lo que el módulo SÍ logra: ${nombre}`);
  }
  const rojos = {
    'módulo roto: CON = SIN, el único job de 302 con las 4 pasadas SIN en 15 o menos (117751198316)': { sin: [0, 10, 8, 7], con: [0, 10, 8, 7] },
    'módulo roto: CON = SIN, el job de SCRUM-1559h (117734088229)': { sin: [14, 10, 27, 31], con: [14, 10, 27, 31] },
    'módulo roto en un runner cargado: CON = SIN (144114367155)': { sin: [12, 3, 27, 35], con: [12, 3, 27, 35] },
    'borde: una pasada uno por encima': { sin: [50, 50, 50, 50], con: [CON_MAX_POR_PASADA + 1, 0, 0, 0] },
    'borde: uno por encima de la mitad': { sin: [CON_MAX_POR_PASADA * SIN_ENTRE_CON_MINIMO - 1, 0, 0, 0], con: [CON_MAX_POR_PASADA, 0, 0, 0] },
  };
  for (const [nombre, { sin, con }] of Object.entries(rojos)) {
    assert.notDeepEqual(juzgarConModulo(sin, con), [], `🔴 el juez deja pasar una pérdida que el módulo NO logra: ${nombre}`);
  }
});

// SCRUM-1574 · la decisión de ④ corre en TODA tanda (en Windows ④ se salta). Los brazos SIN módulo son
// filas reales del CI (job entre paréntesis); la sonda a 0 es lo que dijo en los 14 jobs de SCRUM-1574, y
// 983040 (1 MiB menos 64 KiB) es una cifra fabricada: el log no imprime lo que deja la sonda.
test('SCRUM-1574 · ④ la decisión: una sonda a 0 no salta si el brazo SIN módulo pierde; un salto dice NO MEDIDO', () => {
  const casos = [
    // El positivo sembrado: el caso de los 14 jobs. Antes se saltaba; ahora tiene que medir.
    { nombre: 'sonda a 0 y el brazo SIN pierde (115745643294)', pendiente: 0, sin: [28, 12, 29, 13], espera: 'medir' },
    { nombre: 'sonda a 0 y el brazo SIN pierde en una pasada', pendiente: 0, sin: [0, 0, 1, 0], espera: 'medir' },
    // El negativo: un job normal mide.
    { nombre: 'sonda con pendientes y el brazo SIN pierde (117734088229)', pendiente: 983040, sin: [14, 10, 27, 31], espera: 'medir' },
    { nombre: 'sonda a 0 y el brazo SIN no pierde (Windows)', pendiente: 0, sin: [0, 0, 0, 0], espera: 'no-medido' },
    { nombre: 'sonda con pendientes y el brazo SIN no pierde', pendiente: 983040, sin: [0, 0, 0, 0], espera: 'ciego' },
    { nombre: 'la sonda no contestó', pendiente: null, sin: [], espera: 'no-pude' },
  ];
  for (const estado of ['medir', 'no-medido', 'ciego', 'no-pude']) {
    assert.ok(casos.some((c) => c.espera === estado), `🔴 CIEGO: no hay ningún caso sembrado que deba dar «${estado}»`);
  }
  assert.ok(casos.some((c) => c.pendiente === 0 && c.espera === 'medir'),
    '🔴 CIEGO: falta el caso de SCRUM-1574 (sonda a 0 con el brazo SIN perdiendo)');
  for (const c of casos) {
    const d = decidirCuarto(c.pendiente, c.sin);
    assert.equal(d.estado, c.espera, `🔴 ${c.nombre}: sale «${d.estado}» y tiene que salir «${c.espera}». ${d.motivo}`);
    if (d.estado === 'no-medido') {
      assert.match(d.motivo, /^NO MEDIDO: /, `🔴 ${c.nombre}: el salto no dice que no midió: ${d.motivo}`);
      assert.ok(d.motivo.includes(`faltan ${c.sin.join(',')}`), `🔴 ${c.nombre}: el salto no dice lo que midió: ${d.motivo}`);
    }
    if (d.estado === 'ciego' || d.estado === 'no-pude') assert.match(d.motivo, /^🔴 /, `🔴 ${c.nombre}: un rojo sin motivo: ${d.motivo}`);
  }
});

// SCRUM-2157 · las tandas son corridas REALES del CI (job entre paréntesis); lo que se fabrica es su ORDEN, porque
// ninguna corrida de antes repitió, y las que van sin job, que son bordes.
test('SCRUM-2157 · ④ la muestra: repite sólo si el brazo SIN no da para juzgar, en los dos brazos y hasta 4 tandas', () => {
  const suma = (xs) => xs.reduce((a, b) => a + b, 0);
  const medir = (tandas) => {
    let usadas = 1;
    const r = acumularTandas(tandas[0], () => {
      assert.ok(usadas < tandas.length, `🔴 pide la tanda ${usadas + 1} y no tenía que pedirla`);
      return tandas[usadas++];
    });
    assert.equal(r.tandas, usadas, '🔴 dice un número de tandas que no es el que midió');
    assert.equal(r.sin.length, r.con.length, '🔴 los dos brazos no llevan las mismas pasadas');
    return r;
  };
  const roto = (tandas) => tandas.map(({ sin }) => ({ sin, con: sin }));
  const rapidas = [
    { sin: [11, 0, 2, 12], con: [0, 0, 0, 0] }, // 144965948239
    { sin: [5, 10, 7, 0], con: [0, 0, 0, 0] }, // 158415170000
  ];
  const rojosPorPocaMuestra = {
    '#3845, 23-dic (158655875237)': { sin: [0, 2, 2, 12], con: [0, 0, 12, 0], tandas: 3 },
    '#3850, 23-dic (158670758449)': { sin: [2, 15, 9, 17], con: [13, 10, 3, 0], tandas: 2 },
    'SCRUM-2031, 21-dic (157080856294)': { sin: [0, 1, 10, 10], con: [0, 0, 0, 12], tandas: 3 },
    'SCRUM-2100, 21-dic (156490284297)': { sin: [0, 7, 11, 3], con: [0, 12, 0, 0], tandas: 3 },
  };
  for (const [nombre, primera] of Object.entries(rojosPorPocaMuestra)) {
    assert.notDeepEqual(juzgarConModulo(primera.sin, primera.con), [], `🔴 CIEGO: ${nombre} ya no era un rojo con una sola tanda`);
    const r = medir([primera, ...rapidas]);
    assert.equal(r.tandas, primera.tandas, `🔴 ${nombre}: repite hasta llegar a 50, ni una tanda más`);
    assert.equal(suma(r.sin), suma(primera.sin) + (primera.tandas === 3 ? 25 + 22 : 25));
    assert.deepEqual(juzgarConModulo(r.sin, r.con), [], `🔴 ${nombre}: sigue cayendo por falta de muestra`);
    const m = medir(roto([primera, ...rapidas]));
    assert.notDeepEqual(juzgarConModulo(m.sin, m.con), [], `🔴 ${nombre}: con el módulo roto (CON = SIN) pasa`);
  }
  // Lo decide SÓLO el brazo SIN: el CON no hace repetir ni parar.
  const conMuestra = medir([{ sin: [20, 10, 10, 10], con: [40, 40, 40, 40] }]);
  assert.equal(conMuestra.tandas, 1, '🔴 con 50 justos no se repite, aunque el CON salga rojo');
  assert.notDeepEqual(juzgarConModulo(conMuestra.sin, conMuestra.con), []);
  const verdeCorta = medir([{ sin: [20, 10, 10, 9], con: [0, 0, 0, 0] }, rapidas[0]]);
  assert.equal(verdeCorta.tandas, 2, '🔴 con 49 se repite, aunque el CON ya saliera verde');
  assert.equal(verdeCorta.aviso, '', '🔴 avisa de muestra corta cuando sí ha llegado');
  // Un runner que nunca llega (158306189090): para en 4, lo dice, y se juzga con lo que hay.
  const lenta = { sin: [0, 6, 5, 0], con: [0, 0, 0, 0] };
  const corta = medir([lenta, lenta, lenta, lenta]);
  assert.equal(corta.tandas, 4);
  assert.match(corta.aviso, /^MUESTRA CORTA: tras 4 tandas el brazo SIN módulo suma 44 /);
  assert.deepEqual(juzgarConModulo(corta.sin, corta.con), []);
  const cortaRota = medir(roto([lenta, lenta, lenta, lenta]));
  assert.notDeepEqual(juzgarConModulo(cortaRota.sin, cortaRota.con), [], '🔴 una muestra corta deja pasar el módulo roto');
});
