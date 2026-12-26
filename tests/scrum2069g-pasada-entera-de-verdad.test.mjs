// tests/scrum2069g-pasada-entera-de-verdad.test.mjs — SCRUM-2069g
//
// El vigía daba por entera una pasada lenta de main con partes cortadas o ciegas: para GitHub también son `failure`.
// Ahora lee el log de cada lento en rojo. Se corre el guion TAL CUAL está en el workflow, contra un servidor local.
// `scrum2069f` mira lo demás del mismo guion (canceladas, punta ya probada, lo que no se puede leer).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rotuloDelResultado } from '../scripts/meta-guard-mutaciones.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const YML = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'vigia-atascados.yml'), 'utf8').replace(/\r\n/g, '\n');
const GUION = /node <<'GUION'[^\n]*\n([\s\S]*?)\n\s*GUION\n/.exec(YML)?.[1];

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: '.github/workflows/vigia-atascados.yml',
    de: "x.conclusion === 'failure'", a: 'false',
    cae: 'SCRUM-2069g · una parte cortada, ciega o sin veredicto NO hace pasada entera; una muda que lo juzgó todo, sí' },
  { fichero: '.github/workflows/vigia-atascados.yml',
    de: 'return ciegas || muertos || juzgadas !== todas ?', a: 'return muertos || juzgadas !== todas ?',
    cae: 'SCRUM-2069g · una parte cortada, ciega o sin veredicto NO hace pasada entera; una muda que lo juzgó todo, sí' },
  { fichero: '.github/workflows/vigia-atascados.yml',
    de: ".test(log) ? null : 'sin veredicto';", a: '.test(log) ? null : null;',
    cae: 'SCRUM-2069g · el trinquete en rojo cuenta si habló, no si salió ciego' },
];

const hace = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const PARTES = [1, 2, 3].map((n) => `meta-guard · parte ${n} de 3`);
const TRINQUETE = 'trinquete · ningún test nuevo mide la zona de la máquina';
/** El rótulo de verdad, el que imprime el meta-guard: si cambia de forma, este fichero lo nota. */
const rotulo = (x) => rotuloDelResultado({ vivas: 9, mudas: 0, ciegas: 0, muertos: 0, juzgadas: 10, declaraciones: 10, declarantes: 5, poblacion: 50, ...x });

/** Main con una pasada verde de hace 8 h y otra de hace 1 h en la que `rojo` acabó en failure con ese log. */
async function vigia(t, rojo, log) {
  assert.ok(GUION, '🔴 CIEGO: no encuentro el guion del vigía.');
  const pasada = (id, h, malo) => [...PARTES, TRINQUETE].map((name, i) => ({ id: id * 10 + i, name, completed_at: hace(h), conclusion: name === malo ? 'failure' : 'success' }));
  const jobs = { 2: pasada(2, 1, rojo), 1: pasada(1, 8, null) };
  const avisos = [];
  const s = http.createServer((q, r) => {
    let cuerpo = '';
    q.on('data', (d) => { cuerpo += d; }).on('end', () => {
      const m = /\/actions\/(runs|jobs)\/(\d+)\/(jobs|logs)/.exec(q.url);
      const mal = jobs[2].find((j) => j.conclusion === 'failure');
      let dar = [];
      if (q.method === 'POST') { avisos.push(JSON.parse(cuerpo).body); dar = {}; }
      else if (m?.[3] === 'logs') { r.writeHead(Number(m[2]) === mal.id && log !== null ? 200 : 404); r.end(log ?? ''); return; }
      else if (m) dar = { jobs: jobs[m[2]] };
      else if (q.url.includes('/workflows/ci.yml/runs')) dar = { workflow_runs: [2, 1].map((id) => ({ id, head_sha: String(id).repeat(40), created_at: hace(9), conclusion: 'failure' })) };
      r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(dar));
    });
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2069g-'));
  t.after(() => { s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  return new Promise((ok) => {
    const p = spawn(process.execPath, ['-'], { cwd: dir, env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, GH_TOKEN: 'x', REPO: 'x/y', PUNTA: 'c'.repeat(40), NUM: '5',
      GITHUB_API_URL: `http://127.0.0.1:${s.address().port}`, GITHUB_STEP_SUMMARY: path.join(dir, 'resumen.md') } });
    let salida = ''; p.stdout.on('data', (d) => { salida += d; }); p.stderr.on('data', (d) => { salida += d; });
    p.on('close', (codigo) => ok({ codigo, salida, avisos })); p.stdin.end(GUION);
  });
}

test('SCRUM-2069g · una parte cortada, ciega o sin veredicto NO hace pasada entera; una muda que lo juzgó todo, sí', async (t) => {
  for (const [que, log, motivo] of [
    ['cortada', rotulo({ ciegas: 1, juzgadas: 7 }), /parte 2 de 3: 3 sin juzgar, 1 ciegas/],
    ['ciega', rotulo({ ciegas: 1 }), /parte 2 de 3: 0 sin juzgar, 1 ciegas/],
    ['muda y ciega', rotulo({ mudas: 1, ciegas: 2 }), /2 ciegas/],
    ['fichero muerto', rotulo({ muertos: 1 }), /1 muertos/],
    ['sin rótulo', 'npm ci falló', /sin veredicto/],
  ]) {
    const r = await vigia(t, PARTES[1], log);
    assert.equal(r.avisos.length, 1, `🔴 ${que}: contó como entera. ${r.salida}`);
    assert.match(r.salida, motivo, que);
    assert.match(r.avisos[0], /no lo arregla apagarlo/, que);
  }
  const muda = await vigia(t, PARTES[1], rotulo({ mudas: 1 }));
  assert.deepEqual([muda.avisos.length, muda.codigo], [0, 0], `🔴 muda, pero lo juzgó todo: es entera. ${muda.salida}`);
});

test('SCRUM-2069g · el trinquete en rojo cuenta si habló, no si salió ciego', async (t) => {
  const hablo = await vigia(t, TRINQUETE, '🔴 EL TRINQUETE HABLA · hay pruebas que dependen de la zona');
  assert.deepEqual([hablo.avisos.length, hablo.codigo], [0, 0], hablo.salida);
  const ciego = await vigia(t, TRINQUETE, '🔴 CIEGO · NO se emite veredicto sobre el árbol:');
  assert.equal(ciego.avisos.length, 1, ciego.salida);
});

test('SCRUM-2069g · si el log no se puede leer, no lo sabe: ni entera ni aviso, y sale en rojo', async (t) => {
  const r = await vigia(t, PARTES[1], null);
  assert.deepEqual([r.avisos.length, r.codigo], [0, 1], r.salida);
  assert.match(r.salida, /NO PUDE MIRAR/);
});
