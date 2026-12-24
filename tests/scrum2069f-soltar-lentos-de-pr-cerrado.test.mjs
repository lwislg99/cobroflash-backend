// tests/scrum2069f-soltar-lentos-de-pr-cerrado.test.mjs — SCRUM-2069f
//
// Al cerrarse un PR, sus pruebas lentas dejan de ocupar máquina. Lo delicado es lo que NO se cancela:
// main, otro PR, un obligatorio a medias, y todo lo que no se haya podido leer. Se corre el guion TAL
// CUAL está en cada workflow, contra un servidor local que hace de GitHub.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8').replace(/\r\n/g, '\n');
const SOLTAR = leer('.github/workflows/soltar-lentos.yml');
const VIGIA = leer('.github/workflows/vigia-atascados.yml');
const sinComentarios = (t) => t.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');

/** El guion de node que el workflow lleva dentro, entre sus dos marcas. */
function guionDe(yml) {
  const m = /node <<'GUION'[^\n]*\n([\s\S]*?)\n\s*GUION\n/.exec(yml);
  assert.ok(m, '🔴 CIEGO: no encuentro el guion entre `node <<\'GUION\'` y `GUION`.');
  return m[1];
}

const SHA = 'a'.repeat(40); const OTRO = 'b'.repeat(40);
const OBL = ['build + tests (con banco desechable)', 'guards de navegador (fuera de la tanda)'];
const LENTOS = [1, 2, 3, 4, 5].map((n) => `meta-guard · parte ${n} de 5`).concat('trinquete · ningún test nuevo mide la zona de la máquina');
const job = (name, status = 'completed', conclusion = 'success', mas = {}) => ({ name, status, conclusion: status === 'completed' ? conclusion : null, runner_id: 0, started_at: null, completed_at: null, ...mas });
const RUN = { id: 7, event: 'pull_request', head_sha: SHA, head_branch: 'scrum-1-x', path: '.github/workflows/ci.yml', status: 'in_progress', pull_requests: [], html_url: 'u' };
const JOBS = [...OBL.map((n) => job(n)), job(LENTOS[0], 'in_progress', null, { runner_id: 3, started_at: '2026-12-23T20:00:00Z' }), ...LENTOS.slice(1).map((n) => job(n, 'pending'))];

async function correr(t, yml, { rutas, env = {} }) {
  const pedidas = [];
  const s = http.createServer((q, r) => {
    pedidas.push(q.method + ' ' + q.url);
    const k = Object.keys(rutas).find((x) => (q.method + ' ' + q.url).includes(x));
    const [codigo, cuerpo] = k ? rutas[k] : [404, {}];
    r.writeHead(codigo, { 'content-type': 'application/json' }); r.end(typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo));
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2069f-'));
  t.after(() => { s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const resumen = path.join(dir, 'resumen.md');
  const r = await new Promise((ok) => {
    const p = spawn(process.execPath, ['-'], { cwd: dir, env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, GH_TOKEN: 'x', REPO: 'x/y',
      GITHUB_API_URL: 'http://127.0.0.1:' + s.address().port, GITHUB_STEP_SUMMARY: resumen, NUMERO: '9', SHA, RAMA: 'scrum-1-x', PUNTA: SHA, NUM: '5', ...env } });
    let salida = ''; p.stdout.on('data', (d) => { salida += d; }); p.stderr.on('data', (d) => { salida += d; });
    p.on('close', (codigo) => ok({ codigo, salida })); p.stdin.end(guionDe(yml));
  });
  return { ...r, resumen: fs.existsSync(resumen) ? fs.readFileSync(resumen, 'utf8') : '', cancelados: pedidas.filter((x) => /^POST .*\/cancel$/.test(x)), avisos: pedidas.filter((x) => /^POST .*\/comments$/.test(x)) };
}
const soltar = (t, { runs = [RUN], jobs = JOBS, lista, trabajos, cancelar = [202, {}] } = {}) => correr(t, SOLTAR, { rutas: {
  '/cancel': cancelar, '/actions/workflows/ci.yml/runs': lista ?? [200, { total_count: runs.length, workflow_runs: runs }], '/jobs': trabajos ?? [200, { total_count: jobs.length, jobs }] } });

test('SCRUM-2069f · con los dos obligatorios terminados cancela el run, y el resumen lleva el recuento', async (t) => {
  const r = await soltar(t);
  assert.deepEqual(r.cancelados, ['POST /repos/x/y/actions/runs/7/cancel'], r.salida);
  assert.equal(r.codigo, 0, r.salida);
  assert.match(r.resumen, /CANCELADO.*run 7.*en marcha: 1 .*sin empezar: 5/);
});

test('SCRUM-2069f · 🔴 un obligatorio a medias, o que no está, NO se cancela', async (t) => {
  for (const jobs of [[job(OBL[0]), job(OBL[1], 'in_progress'), ...JOBS.slice(2)], [job(OBL[0]), ...JOBS.slice(2)], [job(OBL[0]), job(OBL[1]), job(OBL[1], 'queued'), ...JOBS.slice(2)]]) {
    const r = await soltar(t, { jobs });
    assert.deepEqual(r.cancelados, [], r.salida);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.resumen, /NO SE TOCA.*obligatorio/);
  }
});

test('SCRUM-2069f · 🔴 ni un run de main, ni el de otra rama, otro commit, otro workflow u otro PR', async (t) => {
  for (const [cambio, motivo] of [[{ event: 'push', head_branch: 'main' }, /no es de un PR/], [{ head_branch: 'main' }, /rama/], [{ head_branch: 'scrum-2-y' }, /rama/],
    [{ head_sha: OTRO }, /commit/], [{ path: '.github/workflows/otro.yml' }, /workflow/], [{ pull_requests: [{ number: 10 }] }, /otro PR/]]) {
    const r = await soltar(t, { runs: [{ ...RUN, ...cambio }] });
    assert.deepEqual(r.cancelados, [], JSON.stringify(cambio) + r.salida);
    assert.match(r.resumen, motivo);
  }
  const base = await correr(t, SOLTAR, { env: { RAMA: 'main' }, rutas: { '/cancel': [202, {}], '/runs': [200, { total_count: 1, workflow_runs: [{ ...RUN, head_branch: 'main' }] }], '/jobs': [200, { total_count: JOBS.length, jobs: JOBS }] } });
  assert.deepEqual(base.cancelados, [], base.salida);
});

test('SCRUM-2069f · 🔴 lo que no se pudo leer NO se cancela, y el job sale en rojo diciéndolo', async (t) => {
  for (const caso of [{ lista: [500, {}] }, { lista: [200, '{'] }, { lista: [200, {}] }, { lista: [200, { total_count: 101, workflow_runs: [RUN] }] },
    { trabajos: [500, {}] }, { trabajos: [200, {}] }, { trabajos: [200, { total_count: 150, jobs: JOBS }] }]) {
    const r = await soltar(t, caso);
    assert.deepEqual(r.cancelados, [], JSON.stringify(caso) + r.salida);
    assert.equal(r.codigo, 1, JSON.stringify(caso) + r.salida);
    assert.match(r.resumen, /NO PUDE LEER/);
  }
  const negado = await soltar(t, { cancelar: [403, {}] });
  assert.equal(negado.codigo, 1);
  assert.match(negado.resumen, /NO SE PUDO CANCELAR/);
  assert.doesNotMatch(negado.resumen, /CANCELADO ·/);
});

test('SCRUM-2069f · un run ya terminado, o ninguno: no hay nada que soltar y lo dice', async (t) => {
  for (const runs of [[], [{ ...RUN, status: 'completed' }]]) {
    const r = await soltar(t, { runs });
    assert.equal(r.codigo, 0, r.salida);
    assert.deepEqual(r.cancelados, []);
    assert.match(r.resumen, /Nada que soltar/);
  }
});

test('SCRUM-2069f · el workflow no baja código, no comparte permisos y los nombres de los obligatorios existen en ci.yml', () => {
  const y = sinComentarios(SOLTAR);
  assert.doesNotMatch(y, /uses:/, '🔴 sin acciones de fuera ni checkout: aquí no entra código del PR.');
  assert.match(y, /^permissions: \{\}$/m);
  assert.match(y, /^ {4}permissions:\n {6}actions: write\n {4}\S/m, '🔴 el job pide algo más que `actions: write`.');
  assert.match(y, /^on:\n {2}pull_request:\n {4}types: \[closed\]\n\n/m);
  assert.doesNotMatch(guionDe(SOLTAR), /\$\{\{/, '🔴 un dato del PR entraría en el guion como código: va por `env`.');
  const ci = leer('.github/workflows/ci.yml');
  for (const n of OBL) { assert.ok(ci.includes('name: ' + n)); assert.ok(guionDe(SOLTAR).includes(n)); }
});

// ── La vuelta atrás: el vigía que ya existe dice si main lleva más de 6 h sin una pasada lenta entera ──

const hace = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const pasada = (id, h, { sha = OTRO, malo = null } = {}) => ({ run: { id, head_sha: sha, created_at: hace(h + 1), conclusion: 'success', status: 'completed' },
  jobs: [...OBL.map((n) => job(n)), ...LENTOS.map((n, i) => job(n, 'completed', i === 0 && malo ? malo : 'success', { completed_at: hace(h) }))] });
const vigia = (t, pasadas, { comentarios = [200, []], env = {}, lista } = {}) => correr(t, VIGIA, { env, rutas: {
  'POST /repos/x/y/issues/5/comments': [201, {}], '/issues/5/comments': comentarios,
  ...Object.fromEntries(pasadas.map((p) => [`/actions/runs/${p.run.id}/jobs`, [200, { total_count: p.jobs.length, jobs: p.jobs }]])),
  '/actions/workflows/ci.yml/runs': lista ?? [200, { total_count: pasadas.length, workflow_runs: pasadas.map((p) => p.run) }] } });

test('SCRUM-2069f · VIGÍA: main con 7 h sin una pasada lenta entera → avisa y dice cómo apagarlo; con 5 h, no', async (t) => {
  const viejo = await vigia(t, [pasada(1, 7)]);
  assert.equal(viejo.avisos.length, 1, viejo.salida);
  assert.match(viejo.resumen, /MAIN-SIN-LENTOS/);
  assert.equal((await vigia(t, [pasada(1, 5)])).avisos.length, 0);
  // Una pasada con un lento cancelado no es entera: manda la anterior, que es vieja. Con un lento en rojo, sí lo es.
  assert.equal((await vigia(t, [pasada(2, 1, { malo: 'cancelled' }), pasada(1, 8)])).avisos.length, 1);
  assert.equal((await vigia(t, [pasada(2, 1, { malo: 'failure' }), pasada(1, 8)])).avisos.length, 0);
});

test('SCRUM-2069f · VIGÍA: si la última pasada ya es la de la punta, o ya se avisó, calla; si no pudo leer, rojo', async (t) => {
  assert.equal((await vigia(t, [pasada(1, 9, { sha: SHA })])).avisos.length, 0, '🔴 main quieto y ya probado no es un hueco.');
  assert.equal((await vigia(t, [pasada(1, 9)], { comentarios: [200, [{ body: `<!-- main-sin-lentos:${OTRO} -->` }]] })).avisos.length, 0);
  for (const r of [await vigia(t, [pasada(1, 9)], { lista: [500, {}] }), await vigia(t, [pasada(1, 9)], { comentarios: [500, {}] }), await vigia(t, [pasada(1, 9)], { env: { NUM: '' } })]) {
    assert.equal(r.avisos.length, 0, r.salida);
    assert.equal(r.codigo, 1, r.salida);
  }
});

/** 🔴 LAS MUTACIONES QUE TIENEN QUE TUMBARME (contrato de SCRUM-745). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: '.github/workflows/soltar-lentos.yml',
    de: "if (r.event !== 'pull_request') return 'no es de un PR';",
    a: '',
    cae: 'SCRUM-2069f · 🔴 ni un run de main, ni el de otra rama, otro commit, otro workflow u otro PR',
  },
  {
    fichero: '.github/workflows/soltar-lentos.yml',
    de: "return !v.length || v.some((j) => j.status !== 'completed');",
    a: 'return false;',
    cae: 'SCRUM-2069f · 🔴 un obligatorio a medias, o que no está, NO se cancela',
  },
  {
    fichero: '.github/workflows/soltar-lentos.yml',
    de: 'if (!Array.isArray(l) || d.total_count > l.length) throw',
    a: 'if (!Array.isArray(l)) throw',
    cae: 'SCRUM-2069f · 🔴 lo que no se pudo leer NO se cancela, y el job sale en rojo diciéndolo',
  },
  {
    fichero: '.github/workflows/vigia-atascados.yml',
    de: 'const HORAS = 6;',
    a: 'const HORAS = 600;',
    cae: 'SCRUM-2069f · VIGÍA: main con 7 h sin una pasada lenta entera → avisa y dice cómo apagarlo; con 5 h, no',
  },
];
