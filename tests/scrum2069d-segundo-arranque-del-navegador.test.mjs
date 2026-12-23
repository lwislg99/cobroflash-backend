// SCRUM-2069d · EL ARRANQUE DEL NAVEGADOR TIENE UN SEGUNDO INTENTO, Y EL META-GUARD DICE POR QUÉ NO ARRANCÓ.
//
// El 23-dic-2026 `guard-trabajo-movil-primera-pantalla` salió 3 (el navegador no arrancó) en cinco runs,
// dos de ellos de main, y el meta-guard lo contaba como «NO SUPO MEDIR» sin el motivo. Decisión del
// orquestador por delegación, SCRUM-1656 c.24193: UN reintento, sólo del arranque, nunca de la medida.
//
// El navegador es de mentira: se mide cuántas veces se pide y con qué código acaba el proceso. Va en un
// hijo porque `abrirNavegador` acaba con `process.exit`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resultadoDeNavegador } from '../scripts/meta-guard-mutaciones.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const BANCO = pathToFileURL(path.join(RAIZ, 'scripts', '_banco-lista.mjs')).href;

// ⚠️ MUTACIONES DECLARADAS (SCRUM-745): las ejecuta `npm run meta:mutaciones` en CI.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'scripts/_banco-lista.mjs',
    de: 'const INTENTOS_DE_ARRANQUE = 2;',
    a: 'const INTENTOS_DE_ARRANQUE = 1;',
    cae: 'SCRUM-2069d · un arranque que falla UNA vez se recupera, y lo dice' },
  { fichero: 'scripts/_banco-lista.mjs',
    de: 'const INTENTOS_DE_ARRANQUE = 2;',
    a: 'const INTENTOS_DE_ARRANQUE = 3;',
    cae: 'SCRUM-2069d · un arranque que falla SIEMPRE sale 3 al segundo intento, con su motivo' },
  { fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: 'NO SUPO MEDIR${motivoDelGuard(lineas)}`,',
    a: 'NO SUPO MEDIR`,',
    cae: 'SCRUM-2069d · el veredicto ciego lleva el motivo que escribió el navegador' },
];

/** Abre con un navegador que falla las `fallos` primeras veces y, si arranca, sale con `medida`. */
function abrirCon({ fallos, medida = 0 }) {
  const guion = `
    const { abrirNavegador } = await import(${JSON.stringify(BANCO)});
    let veces = 0;
    const falso = { launch: async () => {
      veces += 1;
      if (veces <= ${fallos}) throw new Error('Failed to launch the browser process! intento ' + veces + '\\ncrashpad: sin sitio');
      return { soy: 'navegador' };
    } };
    process.on('exit', () => process.stdout.write('\\nVECES=' + veces + '\\n'));
    const { browser } = await abrirNavegador(falso);
    process.stdout.write('ABIERTO=' + browser.soy + '\\n');
    process.exit(${medida});`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', guion], {
    cwd: RAIZ, encoding: 'utf8', env: { ...process.env, EDGE_PATH: process.execPath },
  });
  assert.equal(r.error, undefined, `NO PUDE MIRAR: el hijo no arrancó (${r.error})`);
  const veces = Number(/VECES=(\d+)/.exec(r.stdout)?.[1]);
  assert.ok(Number.isInteger(veces), `NO PUDE MIRAR: el hijo no dijo cuántas veces lanzó\n${r.stderr}`);
  return { ...r, veces };
}

test('SCRUM-2069d · a la primera: un solo arranque y ni una palabra de reintento', () => {
  const r = abrirCon({ fallos: 0 });
  assert.deepEqual([r.status, r.veces, r.stderr], [0, 1, '']);
});

test('SCRUM-2069d · un arranque que falla UNA vez se recupera, y lo dice', () => {
  const r = abrirCon({ fallos: 1 });
  assert.deepEqual([r.status, r.veces], [0, 2], r.stderr);
  assert.match(r.stdout, /ABIERTO=navegador/);
  assert.match(r.stderr, /intento 1/, '🔴 un reintento callado esconde que el navegador va mal');
});

test('SCRUM-2069d · un arranque que falla SIEMPRE sale 3 al segundo intento, con su motivo', () => {
  const r = abrirCon({ fallos: 99 });
  assert.deepEqual([r.status, r.veces], [3, 2], r.stderr);
  assert.match(r.stderr, /NO PUDE ARRANCAR EL NAVEGADOR/);
  assert.match(r.stderr, /intento 2/);
});

test('SCRUM-2069d · la medida no se repite: con el navegador abierto, un hallazgo sale 1 a la primera', () => {
  const r = abrirCon({ fallos: 0, medida: 1 });
  assert.deepEqual([r.status, r.veces], [1, 1]);
});

test('SCRUM-2069d · el veredicto ciego lleva el motivo que escribió el navegador', () => {
  const r = abrirCon({ fallos: 99 });
  const v = resultadoDeNavegador({ status: r.status, stdout: '✓ algo que salió antes', stderr: r.stderr });
  assert.deepEqual(v.caidos, [], '🔴 un ciego no es un caído');
  assert.match(v.ciegoDelGuard, /^salió 3: NO SUPO MEDIR/);
  assert.match(v.ciegoDelGuard, /Failed to launch the browser process! intento 2/);
  assert.match(v.ciegoDelGuard, /crashpad: sin sitio/, '🔴 la causa va en la segunda línea del error');
  assert.doesNotMatch(v.ciegoDelGuard, /algo que salió antes/);
  // Sin salida no se inventa un motivo, y uno larguísimo no se traga el resumen.
  assert.equal(resultadoDeNavegador({ status: 2 }).ciegoDelGuard, 'salió 2: NO SUPO MEDIR');
  assert.ok(resultadoDeNavegador({ status: 3, stderr: `🔴 NO ${'x'.repeat(5000)}` }).ciegoDelGuard.length < 700);
});
