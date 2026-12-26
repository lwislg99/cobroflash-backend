// SCRUM-1968 · EL MARCADOR DE LA SALA: cuántas sesiones TRABAJAN, cuántas ESPERAN AL ROBOT, cuántos puestos
// están APARCADOS y cuántos AVISOS piden atención de verdad.
//
// EL DEFECTO QUE ESTO CIERRA (pedido del fundador, 8-dic-2026): «siempre nos liamos, o dejas sesiones por
// atender que en verdad están a la espera de subir a main o pusheando». La sala daba TE ESPERA o VACIO a un
// puesto cuyo PR estaba en el CI, y no decía cuántas trabajaban: sólo «los 6 trabajando» o «N avisos».
//
// Los tres sentidos de siempre: lo que trabaja se cuenta, lo que espera al CI deja de ser un aviso, y lo que
// no se pudo atar a un PR (o no se pudo mirar) se queda como AVISO —más ruido, nunca un verde—. Y el que pide
// el ticket: una sesión parada a propósito en el banco → el contador BAJA.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { temporal } from './_temporal.mjs';
import { medir, PUESTOS_DEL_EQUIPO } from '../scripts/equipo/parados.mjs';
import { enCursoDe } from '../scripts/equipo/rojos.mjs';
import { aLineas, ramasDePuestos, correrRojosJson, SALIDA_NADA, SALIDA_HAY } from '../scripts/equipo/sala.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SALA = path.join(RAIZ, 'scripts', 'equipo', 'sala.mjs');
const AHORA = Date.parse('2026-12-08T17:00:00Z');
const hace = (min) => AHORA - min * 60_000;
const iso = (ms) => new Date(ms).toISOString();
const BUILD = 'build + tests (con banco desechable)';
const GUARDS = 'guards de navegador (fuera de la tanda)';
const OBLIGATORIOS = [BUILD, GUARDS];

const reg = (id, nombre, estado, extra = {}) => ({
  id, nombre, estado, tempo: estado === 'working' ? 'active' : 'idle', detalle: '', needs: undefined, actualizado: hace(2), creado: hace(600), ...extra,
});
const enPanel = (id, name, state, extra = {}) => ({ id, name, kind: 'background', state, cwd: 'D:\\repo', ...extra });
const corriendo = (name, empezo) => ({ __typename: 'CheckRun', name, status: 'IN_PROGRESS', conclusion: '', startedAt: iso(hace(empezo)), completedAt: '0001-01-01T00:00:00Z' });
const acabado = (name, conclusion) => ({ __typename: 'CheckRun', name, status: 'COMPLETED', conclusion, startedAt: iso(hace(90)), completedAt: iso(hace(60)) });

/**
 * Un estado de cada tipo: S1 y S2 trabajan · S3 acabó su turno con su PR en el CI · S4 sin sesión y con su PR
 * en el CI · S0 aparcado · S5 sin sesión y sin PR (el único AVISO de verdad).
 */
function equipo({ s2Parada = false } = {}) {
  const panel = [
    enPanel('j1', 'sesion-1', 'working', { pid: 101, status: 'busy' }),
    s2Parada ? enPanel('j2', 'sesion-2', 'stopped') : enPanel('j2', 'sesion-2', 'working', { pid: 102, status: 'busy' }),
    enPanel('j3', 'sesion-3', 'done', { pid: 103, status: 'idle' }),
  ];
  const sesiones = [
    reg('j1', 'sesion-1', 'working'),
    reg('j2', 'sesion-2', s2Parada ? 'stopped' : 'working'),
    reg('j3', 'sesion-3', 'done', { detalle: '#3583 empujado, espero el CI', actualizado: hace(20) }),
  ];
  return { panel, registro: { sesiones, ilegibles: [], sinEstado: [] } };
}
const MARCAS = { marcas: { S0: { desde: iso(hace(700)), hasta: iso(AHORA + 3 * 3_600_000), motivo: 'gasto' } } };
const datosDe = (e) => medir({ ...e, ahora: AHORA, puestos: ['S0', 'S1', 'S2', 'S3', 'S4', 'S5'], aparcados: MARCAS }).datos;
const ROBOT = {
  enCurso: [
    { numero: 3583, rama: 'scrum-1934-shards-tanda', desde: hace(12), check: BUILD },
    { numero: 3600, rama: 'scrum-1952-firma-y-pdf-del-parte', desde: hace(30), check: GUARDS },
    { numero: 3601, rama: 'scrum-9999-sin-worktree', desde: hace(5), check: BUILD },
  ],
  puestoDeRama: new Map([['scrum-1934-shards-tanda', 'S3'], ['scrum-1952-firma-y-pdf-del-parte', 'S4'], ['scrum-1968-marcador-sala', 'S5']]),
};

test('🔴 UN ESTADO DE CADA TIPO: 2 trabajando · 2 esperando-robot · 1 aparcada · 1 aviso, y sólo el aviso cuenta', () => {
  const r = aLineas(datosDe(equipo()), [], ROBOT);
  assert.deepEqual(r.lineas, [
    'MARCADOR|2 trabajando|2 esperando-robot|1 aparcada(s)|1 aviso(s)',
    'VACIO|S5|ninguna sesión suya con proceso|su puesto está SIN CUBRIR',
    'APARCADO|S0|hasta 2026-12-08T20:00Z|«gasto»|aparcado a las 2026-12-08T05:20Z',
    'ROBOT|S4|#3600|scrum-1952-firma-y-pdf-del-parte|checks corriendo hace 30 min|su puesto no tiene sesión viva',
    'ROBOT|S3|#3583|scrum-1934-shards-tanda|checks corriendo hace 12 min|sesion-3 acabó su turno (pid 103)',
  ]);
  assert.equal(r.codigo, SALIDA_HAY);
});

test('🔴 SESIÓN PARADA A PROPÓSITO → EL CONTADOR BAJA (y su puesto pasa a ser un aviso)', () => {
  const antes = aLineas(datosDe(equipo()), [], ROBOT).lineas[0];
  const despues = aLineas(datosDe(equipo({ s2Parada: true })), [], ROBOT);
  assert.equal(antes, 'MARCADOR|2 trabajando|2 esperando-robot|1 aparcada(s)|1 aviso(s)');
  assert.equal(despues.lineas[0], 'MARCADOR|1 trabajando|2 esperando-robot|1 aparcada(s)|2 aviso(s)');
  assert.ok(despues.lineas.includes('VACIO|S2|ninguna sesión suya con proceso|su puesto está SIN CUBRIR'), despues.lineas.join('\n'));
});

test('🔴 LO QUE ESPERA AL ROBOT DEJA DE SER AVISO: sin el S5 vacío, la sala sale 0 con dos ROBOT', () => {
  const e = equipo();
  e.panel.push(enPanel('j5', 'sesion-5', 'working', { pid: 105, status: 'busy' }));
  e.registro.sesiones.push(reg('j5', 'sesion-5', 'working'));
  const r = aLineas(datosDe(e), [], ROBOT);
  assert.equal(r.lineas[0], 'MARCADOR|3 trabajando|2 esperando-robot|1 aparcada(s)|0 aviso(s)');
  assert.equal(r.codigo, SALIDA_NADA);
});

test('🔴 SIN PODER MIRAR AL ROBOT NADA SE CALLA: el TE ESPERA y el VACIO se quedan, y el marcador dice «?»', () => {
  for (const [que, robot] of [
    ['PR sin mirar', { ...ROBOT, enCurso: null, motivo: 'no pude mirar los PR' }],
    ['ramas sin mirar', { ...ROBOT, puestoDeRama: null, motivo: 'git worktree list salió con 128' }],
    ['ningún PR atado', { ...ROBOT, puestoDeRama: new Map() }],
  ]) {
    const r = aLineas(datosDe(equipo()), [], robot);
    assert.ok(r.lineas.some((l) => l.startsWith('TE ESPERA|S3|sesion-3|')), `${que}: ${r.lineas.join('\n')}`);
    assert.ok(r.lineas.includes('VACIO|S4|ninguna sesión suya con proceso|su puesto está SIN CUBRIR'), que);
    assert.ok(!r.lineas.some((l) => l.startsWith('ROBOT|')), que);
    assert.equal(r.codigo, SALIDA_HAY, que);
    if (que !== 'ningún PR atado') assert.match(r.lineas[0], /^MARCADOR\|2 trabajando\|\? esperando-robot \(.+\)\|1 aparcada\(s\)\|3 aviso\(s\)$/, que);
    else assert.equal(r.lineas[0], 'MARCADOR|2 trabajando|0 esperando-robot|1 aparcada(s)|3 aviso(s)');
  }
});

test('con algo sin mirar en parados.mjs, «trabajando» lleva «?»: contadas no son todas', () => {
  const d = datosDe(equipo());
  const r = aLineas({ ...d, ciegos: ['el PANEL: no contestó'] }, [], ROBOT);
  assert.match(r.lineas[0], /^MARCADOR\|\? trabajando \(contadas 2, no pude mirarlo todo\)\|/);
});

test('SIN --marcador, la salida es la de siempre (un plugin viejo no ve líneas que no sabe contar)', () => {
  const r = aLineas(datosDe(equipo()), []);
  assert.ok(!r.lineas.some((l) => /^(MARCADOR|ROBOT)\|/.test(l)), r.lineas.join('\n'));
  assert.ok(r.lineas.some((l) => l.startsWith('TE ESPERA|S3|')));
  assert.ok(r.lineas.includes('VACIO|S4|ninguna sesión suya con proceso|su puesto está SIN CUBRIR'));
});

test('enCursoDe: sólo un OBLIGATORIO cuya última ejecución corre, en rama scrum-*', () => {
  const prs = [
    { number: 1, headRefName: 'scrum-1-corre', statusCheckRollup: [corriendo(BUILD, 10), acabado(GUARDS, 'SUCCESS')] },
    { number: 2, headRefName: 'scrum-2-opcional', statusCheckRollup: [corriendo('lint opcional', 10), acabado(BUILD, 'SUCCESS')] },
    { number: 3, headRefName: 'scrum-3-acabado', statusCheckRollup: [acabado(BUILD, 'FAILURE')] },
    { number: 4, headRefName: 'javier-otro', statusCheckRollup: [corriendo(BUILD, 10)] },
    { number: 5, headRefName: 'scrum-5-pendiente', statusCheckRollup: [{ __typename: 'StatusContext', context: GUARDS, state: 'PENDING', createdAt: iso(hace(4)) }] },
    { number: 6, headRefName: 'scrum-6-sin-ci', statusCheckRollup: [] },
    { number: 7, headRefName: 'scrum-7-rerun', statusCheckRollup: [acabado(BUILD, 'FAILURE'), corriendo(BUILD, 3)] },
  ];
  assert.deepEqual(enCursoDe(prs, { obligatorios: OBLIGATORIOS }).map((p) => p.numero), [1, 5, 7]);
});

test('ramasDePuestos: la rama se ata al puesto por la carpeta de su worktree; lo dudoso no se ata', () => {
  const porcelana = [
    'worktree D:/repo', 'HEAD a', 'branch refs/heads/main', '',
    'worktree C:/yaqu-wt/s3-4dic-1934', 'HEAD b', 'branch refs/heads/scrum-1934-shards-tanda', '',
    'worktree C:/yaqu-wt/s4-4dic-1952', 'HEAD c', 'branch refs/heads/scrum-1952-firma', '',
    'worktree C:/yaqu-wt/s3-27nov', 'HEAD d', 'detached', '',
    'worktree D:/x/wt-s5-1000', 'HEAD e', 'branch refs/heads/scrum-1000-ajena', '',
    'worktree C:/yaqu-wt/s1-8dic', 'HEAD f', 'branch refs/heads/scrum-77-dos-duenos', '',
    'worktree C:/yaqu-wt/s2-8dic', 'HEAD g', 'branch refs/heads/scrum-77-dos-duenos', '',
  ].join('\n');
  const r = ramasDePuestos({ lanzar: () => ({ status: 0, stdout: porcelana, stderr: '' }) });
  assert.deepEqual([...r.mapa.entries()], [['scrum-1934-shards-tanda', 'S3'], ['scrum-1952-firma', 'S4']]);
  assert.match(ramasDePuestos({ lanzar: () => ({ status: 128, stdout: '', stderr: 'fatal' }) }).motivo, /128/);
  assert.match(ramasDePuestos({ lanzar: () => ({ error: Object.assign(new Error('x'), { code: 'ENOENT' }) }) }).motivo, /ENOENT/);
});

test('🔴 correrRojosJson: lo que no cuadra es AVERIA y «enCurso» desconocido, nunca «ninguno»', () => {
  const doble = (status, inf) => () => ({ status, stdout: typeof inf === 'string' ? inf : JSON.stringify(inf), stderr: '' });
  const bien = correrRojosJson({ lanzar: doble(0, { codigo: 0, rojos: [], enCurso: [{ numero: 1 }], ciegos: [], ahora: AHORA }) });
  assert.deepEqual(bien, { lineas: [], enCurso: [{ numero: 1 }] });
  for (const [que, l] of [
    ['salida que no cuadra', doble(1, { codigo: 0, rojos: [], enCurso: [], ciegos: [], ahora: AHORA })],
    ['rojos.mjs viejo, sin enCurso', doble(0, { codigo: 0, rojos: [], ciegos: [], ahora: AHORA })],
    ['basura', doble(1, 'Error: Cannot find module')],
  ]) {
    const r = correrRojosJson({ lanzar: l });
    assert.equal(r.enCurso, null, que);
    assert.match(r.lineas[0], /^AVERIA\|no pude mirar los PR en rojo: /, que);
  }
  const ciego = correrRojosJson({ lanzar: doble(2, { codigo: 2, rojos: [], enCurso: [], ciegos: ['los PR abiertos: gh salió con 4'], ahora: AHORA }) });
  assert.equal(ciego.enCurso, null);
  assert.match(ciego.lineas[0], /^AVERIA\|/);
});

test('POR EFECTO: sala.mjs --marcador de verdad, con parados, rojos y git doblados; parar una sesión baja el contador', () => {
  const tmp = temporal('scrum1968-');
  try {
    const jobs = path.join(tmp, 'jobs');
    const ahora = Date.now();
    const nombres = ['sesion-1', 'sesion-2', 'sesion-3'];
    const estado = (name, state) => JSON.stringify({ name, state, tempo: state === 'working' ? 'active' : 'idle', updatedAt: new Date(ahora - 60_000).toISOString(), createdAt: new Date(ahora - 600_000).toISOString() });
    const escribir = (dos) => {
      for (const name of nombres) {
        fs.mkdirSync(path.join(jobs, name), { recursive: true });
        const st = name === 'sesion-3' ? 'done' : name === 'sesion-2' && dos === 'parada' ? 'stopped' : 'working';
        fs.writeFileSync(path.join(jobs, name, 'state.json'), estado(name, st));
      }
    };
    const panelDe = (dos) => {
      const f = path.join(tmp, `panel-${dos}.mjs`);
      const p = nombres.map((n, i) => (n === 'sesion-3' ? { id: n, name: n, kind: 'background', state: 'done', pid: 703, status: 'idle' }
        : n === 'sesion-2' && dos === 'parada' ? { id: n, name: n, kind: 'background', state: 'stopped' }
          : { id: n, name: n, kind: 'background', state: 'working', pid: 700 + i, status: 'busy' }));
      fs.writeFileSync(f, `if (process.argv.slice(2).join(' ') !== 'agents --json') process.exit(9);\nprocess.stdout.write(${JSON.stringify(JSON.stringify(p))});\n`);
      return JSON.stringify([process.execPath, f]);
    };
    const reglas = [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: BUILD }] } }];
    const prs = [{ number: 3583, headRefName: 'scrum-1934-shards-tanda', title: 'x', statusCheckRollup: [{ __typename: 'CheckRun', name: BUILD, status: 'IN_PROGRESS', conclusion: '', startedAt: new Date(ahora - 12 * 60_000).toISOString(), completedAt: '0001-01-01T00:00:00Z' }] }];
    const gh = path.join(tmp, 'gh.mjs');
    fs.writeFileSync(gh, `const a = process.argv.slice(2);\nif (a[0] === 'api') process.stdout.write(${JSON.stringify(JSON.stringify(reglas))});\nelse if (a[0] === 'pr') process.stdout.write(${JSON.stringify(JSON.stringify(prs))});\nelse process.exit(9);\n`);
    const git = path.join(tmp, 'git.mjs');
    fs.writeFileSync(git, `const a = process.argv.slice(2);\nif (a[2] !== 'worktree') process.exit(9);\nprocess.stdout.write(${JSON.stringify('worktree C:/yaqu-wt/s3-4dic-1934\nHEAD b\nbranch refs/heads/scrum-1934-shards-tanda\n\n')});\n`);
    const aparcados = path.join(tmp, 'aparcados.json');
    fs.writeFileSync(aparcados, JSON.stringify({ S0: { desde: new Date(ahora - 3_600_000).toISOString(), hasta: new Date(ahora + 3_600_000).toISOString(), motivo: 'gasto' } }));
    const correr = (dos, extra = []) => {
      escribir(dos);
      return spawnSync(process.execPath, [SALA, '--jobs', jobs, '--aparcados', aparcados, ...extra], { encoding: 'utf8', env: { ...process.env, PARADOS_CLAUDE: panelDe(dos), ROJOS_GH: JSON.stringify([process.execPath, gh]), SALA_GIT: JSON.stringify([process.execPath, git]) } });
    };

    // SCRUM-2023 · un aviso por puesto vacío: todos los que mira parados.mjs menos S0 (aparcado), S1, S2 y S3.
    const vacios = PUESTOS_DEL_EQUIPO.length - 4;
    const vivas = correr('viva', ['--marcador']);
    assert.equal(vivas.stdout.split('\n')[0], `MARCADOR|2 trabajando|1 esperando-robot|1 aparcada(s)|${vacios} aviso(s)`, vivas.stdout + vivas.stderr);
    assert.match(vivas.stdout, /^ROBOT\|S3\|#3583\|scrum-1934-shards-tanda\|checks corriendo hace 12 min\|sesion-3 acabó su turno \(pid 703\)$/m);
    assert.equal(vivas.status, SALIDA_HAY);

    const parada = correr('parada', ['--marcador']);
    assert.equal(parada.stdout.split('\n')[0], `MARCADOR|1 trabajando|1 esperando-robot|1 aparcada(s)|${vacios + 1} aviso(s)`, parada.stdout + parada.stderr);

    // Sin la opción, lo de siempre: TE ESPERA y ninguna línea nueva.
    const viejo = correr('viva');
    assert.doesNotMatch(viejo.stdout, /^(MARCADOR|ROBOT)\|/m);
    assert.match(viejo.stdout, /^TE ESPERA\|S3\|sesion-3\|/m);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
