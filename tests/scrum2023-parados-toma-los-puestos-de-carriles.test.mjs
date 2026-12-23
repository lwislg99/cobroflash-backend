// SCRUM-2023 · LOS PUESTOS QUE `parados.mjs` MIRA POR DEFECTO SALEN DE `_carriles.mjs`, NO DE UNA COPIA.
//
// `scripts/equipo/parados.mjs` escribía a mano `['S0', …, 'S5']`. El 11-dic-2026 nacieron S6 y S7
// (SCRUM-2019) y se quedaron fuera: sin nadie en ellos, no salían como «puesto sin ninguna sesión viva».
// Ahora la lista es la de `PUESTOS` de `scripts/_carriles.mjs`, sólo los S (los J son de la otra máquina).
//
//   ① la lista por defecto son todos los S de `_carriles.mjs` y ningún J (se cuadra que S6 y S7 están);
//   ② POR EFECTO: el guion de verdad, sin `--puestos`, da S6 y S7 por vacíos cuando no hay nadie en ellos.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PUESTOS } from '../scripts/_carriles.mjs';
import { PUESTOS_DEL_EQUIPO, SALIDA_HAY } from '../scripts/equipo/parados.mjs';

const GUION = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'equipo', 'parados.mjs');

// El catálogo del meta-guard (`scripts/meta-guard-mutaciones.mjs`, SCRUM-1387).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve la lista escrita a mano del defecto.
    fichero: 'scripts/equipo/parados.mjs',
    de: "export const PUESTOS_DEL_EQUIPO = Object.freeze(PUESTOS.filter((p) => p.startsWith('S')));",
    a: "export const PUESTOS_DEL_EQUIPO = Object.freeze(['S0', 'S1', 'S2', 'S3', 'S4', 'S5']);",
    cae: 'SCRUM-2023 ① ·',
  },
  {
    // Los J, que viven en otra máquina, saldrían siempre vacíos.
    fichero: 'scripts/equipo/parados.mjs',
    de: "export const PUESTOS_DEL_EQUIPO = Object.freeze(PUESTOS.filter((p) => p.startsWith('S')));",
    a: 'export const PUESTOS_DEL_EQUIPO = Object.freeze([...PUESTOS]);',
    cae: 'SCRUM-2023 ① ·',
  },
  {
    // La lista está bien, pero la línea de órdenes deja de usarla.
    fichero: 'scripts/equipo/parados.mjs',
    de: "const crudo = arg('--puestos', PUESTOS_DEL_EQUIPO.join(','));",
    a: "const crudo = arg('--puestos', 'S0,S1,S2,S3,S4,S5');",
    cae: 'SCRUM-2023 ② ·',
  },
];

test('SCRUM-2023 ① · por defecto se miran todos los S de _carriles.mjs, y ningún J', () => {
  for (const p of ['S0', 'S6', 'S7', 'J1']) assert.ok(PUESTOS.includes(p), `🔴 SUELO: ${p} no está en la lista de _carriles.mjs: este test no miraría el caso`);
  assert.deepEqual(PUESTOS.filter((p) => /^S/.test(p) && !PUESTOS_DEL_EQUIPO.includes(p)), [], '🔴 puestos S que existen y parados.mjs no mira');
  assert.deepEqual(PUESTOS_DEL_EQUIPO.filter((p) => !/^S\d$/.test(p)), [], '🔴 se piden puestos que no son de este equipo');
});

test('SCRUM-2023 ② · el guion de verdad, sin --puestos, da S6 y S7 por vacíos si no hay nadie en ellos', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-2023-'));
  try {
    const jobs = path.join(tmp, 'jobs');
    const iso = new Date().toISOString();
    fs.mkdirSync(path.join(jobs, 'ffff0001'), { recursive: true });
    fs.writeFileSync(path.join(jobs, 'ffff0001', 'state.json'), JSON.stringify({ name: 'sesion-5', state: 'working', tempo: 'active', updatedAt: iso, createdAt: iso }));
    const panel = [{ id: 'ffff0001', name: 'sesion-5', kind: 'background', state: 'working', pid: 777, status: 'busy' }];
    const doble = path.join(tmp, 'panel.mjs');
    fs.writeFileSync(doble, `process.stdout.write(${JSON.stringify(JSON.stringify(panel))});\n`);
    // El hijo no hereda lo que la tanda pone para sí misma (censo de SCRUM-1349).
    const entorno = { ...process.env, PARADOS_CLAUDE: JSON.stringify([process.execPath, doble]) };
    delete entorno.FORCE_COLOR;
    delete entorno.NODE_OPTIONS;
    delete entorno.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, [GUION, '--jobs', jobs, '--json'], { encoding: 'utf8', env: entorno });
    assert.equal(r.status, SALIDA_HAY, r.stdout + r.stderr);
    const { vacios } = JSON.parse(r.stdout);
    // Control: el puesto que SÍ tiene sesión no sale vacío; sin esto, «todos vacíos» también pasaría.
    assert.ok(!vacios.includes('S5'), '🔴 S5 tiene una sesión con proceso y sale vacío');
    assert.deepEqual(['S6', 'S7'].filter((p) => !vacios.includes(p)), [], '🔴 puestos sin nadie que no salen como vacíos');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
