// tests/scrum2129-plazo-por-avance.test.mjs — SCRUM-2129
//
// El plazo de `guards:entrada` y del paso 2 de `pre-push` corta lo COLGADO, no lo LENTO:
//   ① un fichero colgado sale CIEGO, con su nombre, aunque sea el primero de la lista;
//   ② lo que ya había caído en otro fichero sigue siendo HALLAZGO (antes se perdía: stdout va en orden);
//   ③ una pasada que tarda más que el plazo PERO avanza termina con su veredicto;
//   ④ los dos comandos lanzan su runner por aquí, no con un plazo global propio.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

import {
  argumentosDelVigilante, leerPasada, lineasDelAvance, avisoDelEvento, SALIDA_CORTADO,
} from '../scripts/_runner-con-avance.mjs';
import { cuentasDeLaPasada } from '../scripts/guards-entrada.mjs';
import { veredictoDe, SALIDA_VERDE, SALIDA_HALLAZGO, SALIDA_NO_SUPE_MEDIR } from '../scripts/_hallazgos-y-ciegos.mjs';
import { soloCodigo } from './_solo-codigo.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'scripts/_runner-con-avance.mjs',
    de: "if (aviso.que !== 'empieza') rearma();",
    a: '',
    cae: 'SCRUM-2129 ③ lento no es colgado' },
  { fichero: 'scripts/_runner-con-avance.mjs',
    de: "cae: !paso && data.nesting === 0 ? data.name : null",
    a: 'cae: null',
    cae: 'SCRUM-2129 ② lo que ya había caído' },
  { fichero: 'scripts/_runner-con-avance.mjs',
    de: 'enCurso: ficheros.filter((f) => empezados.has(f) && !acabados.has(f)),',
    a: 'enCurso: [],',
    cae: 'SCRUM-2129 ① un fichero COLGADO' },
];

const CUELGA = "import test from 'node:test';\ntest('cebo 2129 colgado', async () => { setInterval(() => {}, 1000); await new Promise(() => {}); });\n";
const PASA = "import test from 'node:test';\ntest('cebo 2129 limpio', () => {});\n";
const CAE = "import test from 'node:test';\ntest('cebo 2129 que CAE', () => { throw new Error('caída de cebo'); });\n";
// Cuatro tests de 1,5 s: 6 s de trabajo, y nunca 4 s sin que acabe uno.
const LENTO = "import test from 'node:test';\nfor (const n of [1, 2, 3, 4]) test('cebo 2129 lento ' + n, () => new Promise((ok) => setTimeout(ok, 1500)));\n";

// El vigilante de verdad, lanzado como lo lanzan los dos comandos.
function sobre(cebos, plazoMs) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2129-'));
  try {
    for (const [nombre, cuerpo] of Object.entries(cebos)) fs.writeFileSync(path.join(dir, nombre), cuerpo);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    delete env.FORCE_COLOR;
    const ficheros = Object.keys(cebos);
    const t0 = Date.now();
    const p = spawnSync(process.execPath, argumentosDelVigilante(plazoMs, ficheros), { cwd: dir, encoding: 'utf8', env });
    const r = { status: p.status, stdout: p.stdout, ...leerPasada(p.stderr) };
    assert.ok(r.avance, `CIEGO: el vigilante no dejó su línea de avance (estado ${p.status}).\n${p.stderr}`);
    const cuentas = cuentasDeLaPasada({ ...r, salida: r.stdout, caidos: r.avance.caidos }, { raiz: dir, ficheros });
    return { r, cuentas, veredicto: veredictoDe(cuentas), ms: Date.now() - t0 };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
}

test('SCRUM-2129 ① un fichero COLGADO, el primero de la lista, sale CIEGO y con su nombre', () => {
  const { r, veredicto } = sobre({ 'a-cuelga.test.mjs': CUELGA, 'b-pasa.test.mjs': PASA }, 4000);
  assert.equal(r.agotado, true, '🔴 un fichero colgado no agotó el plazo');
  assert.equal(r.status, SALIDA_CORTADO, '🔴 el vigilante cortó y no sale con su código');
  assert.equal(veredicto.codigo, SALIDA_NO_SUPE_MEDIR, '🔴 un colgado sin nada caído debe salir CIEGO (2), nunca verde');
  assert.deepEqual(r.avance.enCurso, ['a-cuelga.test.mjs'], '🔴 no nombra al colgado');
  assert.deepEqual(r.avance.acabados, ['b-pasa.test.mjs'], '🔴 no dice que el otro sí acabó');
  assert.match(lineasDelAvance(r.avance).join('\n'), /acabado 1 de 2[\s\S]*a-cuelga\.test\.mjs/);
});

test('SCRUM-2129 ② lo que ya había caído en otro fichero es HALLAZGO aunque el colgado vaya delante', () => {
  const { r, cuentas, veredicto } = sobre({ 'a-cuelga.test.mjs': CUELGA, 'c-cae.test.mjs': CAE }, 4000);
  assert.equal(r.agotado, true, 'CIEGO: el cebo no se colgó');
  assert.doesNotMatch(r.stdout, /que CAE/, 'CIEGO: stdout ya traía el caído; este caso no prueba el avance');
  assert.equal(veredicto.codigo, SALIDA_HALLAZGO, '🔴 un guard que cayó se pierde porque otro se colgó');
  assert.equal(cuentas.vistos.length, 1);
  assert.match(cuentas.vistos[0], /cebo 2129 que CAE.*c-cae\.test\.mjs/);
});

test('SCRUM-2129 ③ lento no es colgado: tarda más que el plazo, avanza, y termina con su veredicto', () => {
  const { r, veredicto, ms } = sobre({ 'a-lento.test.mjs': LENTO }, 4000);
  assert.ok(ms > 4000, `CIEGO: el cebo lento tardó ${ms} ms y no llegó a pasar el plazo de 4000`);
  assert.equal(r.agotado, false, '🔴 se cortó una pasada que avanzaba: es el CIEGO por carga de SCRUM-2129');
  assert.equal(veredicto.codigo, SALIDA_VERDE);
});

test('SCRUM-2129 · sin la línea del vigilante no se inventa ni un corte ni un avance: queda CIEGO', () => {
  assert.deepEqual(leerPasada('murió a mitad'), { agotado: false, avance: null, stderr: 'murió a mitad' });
  assert.deepEqual(leerPasada(undefined), { agotado: false, avance: null, stderr: '' });
  const c = cuentasDeLaPasada({ agotado: false, status: 1, salida: '', caidos: undefined });
  assert.equal(veredictoDe(c).codigo, SALIDA_NO_SUPE_MEDIR);
});

test('SCRUM-2129 · un `todo` que falla no es un caído, y el fallo de un subtest no se cuenta dos veces', () => {
  const base = { file: path.resolve('x.test.mjs'), name: 'uno', nesting: 0, details: { passed: false } };
  assert.equal(avisoDelEvento({ type: 'test:complete', data: base }).cae, 'uno');
  assert.equal(avisoDelEvento({ type: 'test:complete', data: { ...base, todo: true } }).cae, null);
  assert.equal(avisoDelEvento({ type: 'test:complete', data: { ...base, nesting: 1 } }).cae, null);
  assert.equal(avisoDelEvento({ type: 'test:stdout', data: {} }), null);
});

test('SCRUM-2129 ④ los dos comandos corren sus guards con el plazo por avance, no con uno global', () => {
  for (const f of ['scripts/guards-entrada.mjs', 'scripts/pre-push.mjs']) {
    const codigo = soloCodigo(fs.readFileSync(path.join(RAIZ, f), 'utf8'));
    assert.match(codigo, /spawnSync\(process\.execPath, argumentosDelVigilante\(techo,/, `🔴 ${f} ya no lanza su runner con el plazo por avance`);
    assert.doesNotMatch(codigo, /timeout:\s*techo/, `🔴 ${f} vuelve a poner un plazo global al runner`);
  }
});
