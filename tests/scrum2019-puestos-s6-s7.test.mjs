// SCRUM-2019 · S6 (cliente de pruebas) y S7 (diseño y marca) existen para los carriles. Lo que sostiene:
//   · `sesion-6`, `sesion-7`, `s6-…` y `s7-…` dicen su puesto; `sesion-8` NO (suelo: no se ha abierto «cualquier
//     cifra», sólo 6 y 7);
//   · en el CÓDIGO de scripts/_carriles.mjs (sin comentarios) no queda ninguna expresión de puesto `S[0-5]`,
//     `s[0-5]` ni `([0-5])`, y las de `[0-7]` son al menos 8 (población: sin ellas, «0 restos» no sabría nada);
//   · la tabla de docs/equipo/dos-equipos.md da área a S6 y S7, y sus fichas existen;
//   · la cerradura .claude/hooks/carril.mjs, lanzada como proceso, deja a sesion-7 en public/consultoria/ y para a
//     sesion-6 ahí (el control: si dejara a los dos, no estaría mirando el puesto).
// Lo que NO sostiene: la MESA con S6/S7 (`.yaqu-puesto.json`): la línea 40 del hook, de J6, sólo acepta S[0-5].
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { puestoDeNombre, areasDePuestos, fichaDe, PUESTOS } from '../scripts/_carriles.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOOK = path.join(RAIZ, '.claude', 'hooks', 'carril.mjs');
const TABLA = fs.readFileSync(path.join(RAIZ, 'docs/equipo/dos-equipos.md'), 'utf8');
const FUENTE = fs.readFileSync(path.join(RAIZ, 'scripts/_carriles.mjs'), 'utf8');

/**
 * El código sin las líneas de comentario, partido por líneas (A23 #2 y #3: CRLF incluido). Por LÍNEAS y no con
 * una regex de bloque: los comentarios de _carriles.mjs citan globs (`src/modules/invoicing/**`), y un recorte
 * de `/*…*\/` se tragaba la primera expresión del código (medido: la población salía 7 con 8 en el fichero).
 * El fichero escribe sus comentarios como líneas `//` y bloques JSDoc (`/**`, ` * `, ` *\/`).
 */
function sinComentarios(texto) {
  return texto.split(/\r?\n/).filter((l) => !/^\s*(\/\/|\/\*\*|\*)/.test(l)).join('\n');
}

test('SCRUM-2019 · los nombres de S6 y S7 dicen su puesto, y sesion-8 no', () => {
  for (const [nombre, puesto] of [['sesion-6', 'S6'], ['sesion-7', 'S7'], ['s6-11dic', 'S6'], ['s7-11dicb', 'S7'], ['sesion-5', 'S5'], ['sesion-0', 'S0']]) {
    assert.equal(puestoDeNombre(nombre), puesto, nombre);
  }
  for (const nombre of ['sesion-8', 's8-x', 'sesion-9', 'sesion-67', 's67-x']) assert.equal(puestoDeNombre(nombre), null, nombre);
  assert.ok(PUESTOS.includes('S6') && PUESTOS.includes('S7'), 'PUESTOS lleva S6 y S7');
});

test('SCRUM-2019 · en el código de _carriles.mjs no queda ninguna expresión de puesto S[0-5]', () => {
  const codigo = sinComentarios(FUENTE);
  const restos = codigo.split('\n').filter((l) => /[Ss]\[0-5\]|\(\[0-5\]\)/.test(l));
  assert.deepEqual(restos, [], 'una expresión que se quede en [0-5] deja a S6/S7 sin identidad o sin carril');
  const poblacion = (codigo.match(/[Ss]\[0-7\]|\(\[0-7\]\)/g) ?? []).length;
  assert.ok(poblacion >= 8, `población: ${poblacion} expresiones [0-7] en el código (esperadas ≥ 8). Si baja, el lector no ve lo que cree`);
});

test('SCRUM-2019 · la tabla da área a S6 y S7, y sus fichas existen', () => {
  const areas = areasDePuestos(TABLA);
  for (const p of ['S6', 'S7']) {
    assert.ok(areas[p], `${p} sin área en §2.1 de dos-equipos.md`);
    const ficha = fichaDe(p);
    assert.ok(ficha && fs.existsSync(path.join(RAIZ, ficha)), `${p}: falta su ficha ${ficha}`);
  }
  assert.ok(areas.S5 && areas.J6, 'suelo: los puestos de siempre siguen teniendo área');
});

test('SCRUM-2019 · la cerradura deja a sesion-7 en la consultoría y para a sesion-6 (proceso + stdin)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2019-'));
  try {
    const correr = (nombre) => {
      const t = path.join(tmp, `${nombre}.jsonl`);
      fs.writeFileSync(t, JSON.stringify({ type: 'agent-name', agentName: nombre }) + '\n');
      const entrada = JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: path.join(RAIZ, 'public/consultoria/index.html') }, transcript_path: t, cwd: tmp });
      return spawnSync(process.execPath, [HOOK], { input: entrada, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: tmp } });
    };
    const s7 = correr('sesion-7');
    assert.equal(s7.status, 0, `sesion-7 en su carril: ${s7.stderr}`);
    const s6 = correr('sesion-6');
    assert.equal(s6.status, 2, 'sesion-6 fuera de su carril tiene que parar');
    assert.match(s6.stderr, /es de S7/, 'para por el carril, no por otra cosa');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
