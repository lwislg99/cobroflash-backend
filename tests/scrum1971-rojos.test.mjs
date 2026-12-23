// SCRUM-1971 · ROJOS: un PR que lleva más de 2 h en rojo sin push sale en la línea de la sala.
//
// EL DEFECTO QUE ESTO CIERRA (4-dic-2026, AUDITORIA-EQUIPO-8DIC.md): 9 de 9 PR nacieron rojos con su
// sesión parada, los vigías lo escribieron en issues que nadie mira, y la sala pintaba igual un PR verde
// que uno rojo. Se quedaron 93 h sin dueño. Aquí va en los dos sentidos: lo ROJO se ve rojo, y lo que NO
// es un rojo sin dueño (recién caído, re-run en curso, verde, rama de otro carril) no hace ruido. Y la
// tercera: si no pudo preguntar a GitHub, lo dice; nunca «ningún rojo».
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { temporal } from './_temporal.mjs';
import { rojosDe, obligatoriosDe, medir, aLineas as lineasRojas, SALIDA_NINGUNO, SALIDA_HAY, SALIDA_AVERIA } from '../scripts/equipo/rojos.mjs';
import { aLineas, correrRojos } from '../scripts/equipo/sala.mjs';
import { medir as medirPuestos, PUESTOS_DEL_EQUIPO } from '../scripts/equipo/parados.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SALA = path.join(RAIZ, 'scripts', 'equipo', 'sala.mjs');
const ROJOS = path.join(RAIZ, 'scripts', 'equipo', 'rojos.mjs');
const AHORA = Date.parse('2026-12-04T20:00:00Z');
const hace = (min) => new Date(AHORA - min * 60_000).toISOString();
const BUILD = 'build + tests (con banco desechable)';
const GUARDS = 'guards de navegador (fuera de la tanda)';
const OBLIGATORIOS = [BUILD, GUARDS];
const REGLAS = [
  { type: 'pull_request', parameters: {} },
  { type: 'required_status_checks', parameters: { required_status_checks: [{ context: BUILD }, { context: GUARDS }] } },
];

const check = (name, conclusion, { empezo = 200, acabo = 180, status = 'COMPLETED' } = {}) => ({
  __typename: 'CheckRun', name, status, conclusion: status === 'COMPLETED' ? conclusion : '', startedAt: hace(empezo), completedAt: status === 'COMPLETED' ? hace(acabo) : '0001-01-01T00:00:00Z',
});
const pr = (number, headRefName, statusCheckRollup) => ({ number, headRefName, title: `PR ${number}`, statusCheckRollup });

/** El 4-dic a las 20:00Z, en pequeño. */
const TARDE = [
  pr(3568, 'scrum-1920-agentes', [check(BUILD, 'FAILURE', { empezo: 640, acabo: 611 }), check(GUARDS, 'SUCCESS'), check('abrir-pr-y-armar-automerge', 'SUCCESS')]),
  pr(3577, 'scrum-1945-fotos-v2', [check(BUILD, 'SUCCESS'), check(GUARDS, 'TIMED_OUT', { empezo: 260, acabo: 238 })]),
  pr(3590, 'scrum-1950-recien', [check(BUILD, 'FAILURE', { empezo: 60, acabo: 30 })]), // rojo de hace 30 min: su dueño aún puede estar
  pr(3591, 'scrum-1951-curando', [check(BUILD, 'FAILURE', { empezo: 400, acabo: 380 }), check(BUILD, '', { empezo: 5, status: 'IN_PROGRESS' })]), // re-run en curso
  pr(3592, 'scrum-1952-verde', [check(BUILD, 'SUCCESS'), check(GUARDS, 'SUCCESS')]),
  pr(3593, 'scrum-1953-ajeno', [check(BUILD, 'SUCCESS'), check('lint opcional', 'FAILURE', { acabo: 500 })]), // rojo NO obligatorio
  pr(3594, 'javier-otro-carril', [check(BUILD, 'FAILURE', { acabo: 600 })]), // no es rama scrum-*
  pr(3595, 'scrum-1955-sin-ci', []), // push de bot: no hay check (otro defecto, otro vigía)
];

test('🔴 LO ROJO SE VE ROJO: dos PR con un obligatorio en rojo de >2 h salen, el más viejo primero', () => {
  const r = rojosDe(TARDE, { obligatorios: OBLIGATORIOS, ahora: AHORA });
  assert.deepEqual(r.map((x) => x.numero), [3568, 3577]);
  assert.equal(r[1].check, GUARDS);
  assert.equal(r[1].estado, 'TIMED_OUT');
  const lineas = lineasRojas({ rojos: r, ciegos: [], ahora: AHORA });
  assert.deepEqual(lineas, [
    'ROJO|#3568|scrum-1920-agentes|en rojo hace 10.2 h|sin push desde el rojo|build + tests (con banco desechable): FAILURE',
    'ROJO|#3577|scrum-1945-fotos-v2|en rojo hace 4.0 h|sin push desde el rojo|guards de navegador (fuera de la tanda): TIMED_OUT',
  ]);
});

test('LO QUE NO ES UN ROJO SIN DUEÑO no hace ruido: recién caído, re-run en curso, verde, check opcional, otra rama, sin CI', () => {
  const quietos = TARDE.filter((p) => ![3568, 3577].includes(p.number));
  assert.deepEqual(rojosDe(quietos, { obligatorios: OBLIGATORIOS, ahora: AHORA }), []);
  // Control: el recién caído SÍ sale cuando pasan las 2 h. El umbral es lo que lo calla, no otra cosa.
  assert.deepEqual(rojosDe(quietos, { obligatorios: OBLIGATORIOS, ahora: AHORA + 100 * 60_000 }).map((x) => x.numero), [3590]);
});

test('los obligatorios se LEEN del ruleset, no se escriben aquí', () => {
  assert.deepEqual(obligatoriosDe(REGLAS), OBLIGATORIOS);
  assert.deepEqual(obligatoriosDe([{ type: 'pull_request' }]), []);
  assert.deepEqual(obligatoriosDe(null), []);
});

const lanzador = (respuestas) => (bin, args) => {
  const r = respuestas[args[0]];
  return typeof r === 'function' ? r() : { status: 0, stdout: JSON.stringify(r), stderr: '' };
};

test('🔴 si no pudo preguntar a GitHub, sale AVERIA y 2: nunca «ningún rojo»', () => {
  const bien = medir({ orden: ['gh'], ahora: AHORA, lanzar: lanzador({ api: REGLAS, pr: TARDE }) });
  assert.equal(bien.codigo, SALIDA_HAY);
  assert.equal(medir({ orden: ['gh'], ahora: AHORA, lanzar: lanzador({ api: REGLAS, pr: [] }) }).codigo, SALIDA_NINGUNO);
  for (const [que, resp] of [
    ['gh no está', { api: () => ({ error: Object.assign(new Error('x'), { code: 'ENOENT' }) }), pr: TARDE }],
    ['gh sin sesión', { api: REGLAS, pr: () => ({ status: 4, stdout: '', stderr: 'gh auth login' }) }],
    ['ruleset sin obligatorios', { api: [{ type: 'pull_request' }], pr: TARDE }],
    ['lista que no es lista', { api: REGLAS, pr: { nada: 1 } }],
    ['basura', { api: REGLAS, pr: () => ({ status: 0, stdout: '<html>', stderr: '' }) }],
  ]) {
    const m = medir({ orden: ['gh'], ahora: AHORA, lanzar: lanzador(resp) });
    assert.equal(m.codigo, SALIDA_AVERIA, que);
    assert.ok(m.ciegos.length, que);
    assert.match(lineasRojas(m)[0], /^AVERIA\|no pude mirar los PR en rojo: /, que);
  }
});

test('🔴 en la sala: el ROJO cuenta como aviso (salida 1) y va delante; su avería es avería (salida 2)', () => {
  // El informe de parados.mjs con los seis trabajando (la forma, de su `medir` de verdad).
  const nadie = medirPuestos({ panel: [], registro: { sesiones: [], ilegibles: [], sinEstado: [] }, ahora: AHORA, puestos: [] }).datos;
  assert.deepEqual([nadie.ciegos, nadie.vacios || []], [[], []], JSON.stringify(nadie));
  const rojo = 'ROJO|#3568|scrum-1920-agentes|en rojo hace 10.2 h|sin push desde el rojo|build: FAILURE';
  assert.deepEqual(aLineas(nadie, []), { codigo: 0, lineas: [] });
  assert.deepEqual(aLineas(nadie, [rojo]), { codigo: 1, lineas: [rojo] });
  const a = aLineas(nadie, ['AVERIA|no pude mirar los PR en rojo: gh salió con 4']);
  assert.equal(a.codigo, 2);
  // Un ROJO no se come los avisos de los puestos, ni al revés.
  const conVacio = aLineas({ ...nadie, vacios: ['S3'] }, [rojo]);
  assert.deepEqual(conVacio.lineas, [rojo, 'VACIO|S3|ninguna sesión suya con proceso|su puesto está SIN CUBRIR']);
});

test('🔴 correrRojos: lo que no cuadra con la salida de rojos.mjs es AVERIA', () => {
  const doble = (status, stdout, extra = {}) => () => ({ status, stdout, stderr: '', ...extra });
  assert.deepEqual(correrRojos({ lanzar: doble(0, '') }), []);
  assert.deepEqual(correrRojos({ lanzar: doble(1, 'ROJO|#1|scrum-1|x\n') }), ['ROJO|#1|scrum-1|x']);
  for (const [que, l] of [
    ['0 con rojos', doble(0, 'ROJO|#1|scrum-1|x\n')],
    ['1 sin nada', doble(1, '')],
    ['2 sin avería', doble(2, '')],
    ['módulo roto', doble(1, 'Error: Cannot find module')],
    ['no arranca', doble(null, '', { error: Object.assign(new Error('x'), { code: 'ETIMEDOUT' }) })],
  ]) {
    const r = correrRojos({ lanzar: l });
    assert.equal(r.length, 1, que);
    assert.match(r[0], /^AVERIA\|no pude mirar los PR en rojo: /, que);
  }
});

test('POR EFECTO: sala.mjs de verdad, con rojos.mjs de verdad y `gh` doblado → ROJO en la salida y 1', () => {
  const tmp = temporal('scrum1971-');
  try {
    const jobs = path.join(tmp, 'jobs');
    const ahora = Date.now();
    const iso = (ms) => new Date(ms).toISOString();
    const todos = PUESTOS_DEL_EQUIPO.map((p) => p.toLowerCase()); // SCRUM-2023: los que mira parados.mjs
    for (const name of todos) {
      fs.mkdirSync(path.join(jobs, name), { recursive: true });
      fs.writeFileSync(path.join(jobs, name, 'state.json'), JSON.stringify({ name, state: 'working', tempo: 'active', updatedAt: iso(ahora - 60_000), createdAt: iso(ahora - 600_000) }));
    }
    const panel = path.join(tmp, 'panel.mjs');
    fs.writeFileSync(panel, `process.stdout.write(${JSON.stringify(JSON.stringify(todos.map((n, i) => ({ id: n, name: n, kind: 'background', state: 'working', pid: 700 + i, status: 'busy' }))))});\n`);
    const ghDe = (nombre, prs, salida = 0) => {
      const f = path.join(tmp, nombre);
      fs.writeFileSync(f, `const a = process.argv.slice(2);\nif (${salida}) { process.stderr.write('gh auth login'); process.exit(${salida}); }\nif (a[0] === 'api') process.stdout.write(${JSON.stringify(JSON.stringify(REGLAS))});\nelse if (a[0] === 'pr') process.stdout.write(${JSON.stringify(JSON.stringify(prs))});\nelse process.exit(9);\n`);
      return JSON.stringify([process.execPath, f]);
    };
    const correr = (gh, guion = SALA) => spawnSync(process.execPath, [guion, '--jobs', jobs], { encoding: 'utf8', env: { ...process.env, PARADOS_CLAUDE: JSON.stringify([process.execPath, panel]), ROJOS_GH: gh } });
    const rojoReal = [pr(3586, 'scrum-1954-ficha-silencio', [{ __typename: 'CheckRun', name: BUILD, status: 'COMPLETED', conclusion: 'FAILURE', startedAt: iso(ahora - 3 * 3_600_000), completedAt: iso(ahora - 2.5 * 3_600_000) }])];

    // Control: todos trabajando y ningún rojo → nada, 0.
    const limpio = correr(ghDe('gh-limpio.mjs', []));
    assert.equal(limpio.status, 0, limpio.stdout + limpio.stderr);
    assert.equal(limpio.stdout, '');

    const rojo = correr(ghDe('gh-rojo.mjs', rojoReal));
    assert.equal(rojo.status, 1, rojo.stdout + rojo.stderr);
    assert.match(rojo.stdout, /^ROJO\|#3586\|scrum-1954-ficha-silencio\|en rojo hace 2\.5 h\|sin push desde el rojo\|build \+ tests \(con banco desechable\): FAILURE$/m);

    // rojos.mjs solo, con el mismo doble: misma línea, misma salida.
    const solo = correr(ghDe('gh-rojo.mjs', rojoReal), ROJOS);
    assert.equal(solo.status, 1, solo.stdout + solo.stderr);
    assert.equal(solo.stdout.trim().split('\n').length, 1);

    // gh sin sesión: la sala NO dice «nada»; dice que no pudo mirar los rojos, y sale 2.
    const ciego = correr(ghDe('gh-ciego.mjs', [], 4));
    assert.equal(ciego.status, 2, ciego.stdout + ciego.stderr);
    assert.match(ciego.stdout, /^AVERIA\|no pude mirar los PR en rojo: .*gh salió con 4/m);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
