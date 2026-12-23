// tests/scrum2073b-publicar-juntas.test.mjs — SCRUM-2073b
//
// Publicar juntas las subidas, pasos ① y ② del diseño (SCRUM-2073 c.24334): el CI se puede lanzar
// a mano, el robot dice qué publicaría SIN publicar, y los dos avisos entienden que algo pueda
// estar «en main, sin publicar». Todo contra repos temporales y un servidor local: ni producción,
// ni Railway, ni la rama `publicado` de verdad.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  OBLIGATORIOS, URGENCIAS, juzgarCommit, decidirPublicacion, enVentana, informe,
  referenciaDeProduccion, fechaDelMovimiento, publicadoParado, MARGEN_SIN_PUBLICAR_H,
  columnasDelSql, repartirFaltantes, sqlSinPublicar,
} from '../scripts/_publicar-juntas.mjs';
import { veredictoDeDespliegue } from '../scripts/_vigilante-de-despliegue.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const sinComentarios = (t) => t.split(/\r?\n/).filter((l) => !/^\s*(#|\/\/|\*|\/\*)/.test(l)).join('\n');
const CI = sinComentarios(leer('.github/workflows/ci.yml'));
const ROBOT_YML = sinComentarios(leer('.github/workflows/publicar-juntas.yml'));
const ROBOT = sinComentarios(leer('scripts/publicar-juntas.mjs'));
const PURO = sinComentarios(leer('scripts/_publicar-juntas.mjs'));

const [TANDA, NAVEGADOR] = OBLIGATORIOS;
const check = (name, conclusion, status = 'completed') => ({ name, conclusion, status, app: { slug: 'github-actions' } });
const VERDE = [check(TANDA, 'success'), check(NAVEGADOR, 'success')];
const sha = (c) => c.repeat(40);
const entrada = (c, pr) => ({ sha: sha(c), pr, titulo: 'subida ' + c });

// ── ① EL CI SE LANZA A MANO ─────────────────────────────────────────────────────────────────

test('SCRUM-2073b · ci.yml se puede lanzar a mano, y ese run no comparte cola con los push a main', () => {
  assert.match(CI, /^ {2}workflow_dispatch:/m, '🔴 ci.yml no declara `workflow_dispatch`.');
  const grupo = /^ {2}group: (.+)$/m.exec(CI);
  assert.ok(grupo, '🔴 CIEGO: no encuentro el `group` de ci.yml.');
  // En el mismo grupo, GitHub guarda UN solo run esperando: el siguiente push tiraría el lanzado a mano.
  assert.match(grupo[1], /github\.event_name == 'workflow_dispatch' && '-a-mano' \|\| ''/,
    `🔴 el grupo «${grupo[1]}» no aparta el run lanzado a mano: el siguiente push lo cancelaría.`);
});

test('SCRUM-2073b · los obligatorios del robot son jobs que existen en ci.yml', () => {
  assert.equal(OBLIGATORIOS.length, 2);
  for (const o of OBLIGATORIOS) assert.ok(CI.includes(`    name: ${o}\n`), `🔴 ci.yml no tiene un job «${o}».`);
});

// ── ① EL ROBOT, EN ENSAYO ───────────────────────────────────────────────────────────────────

test('SCRUM-2073b · 🔴 ENSAYO: el robot no tiene ni permiso ni órdenes para mover una rama, y no tiene horario', () => {
  assert.ok(ROBOT_YML.includes('contents: read'), '🔴 CIEGO: el workflow no declara sus permisos.');
  assert.doesNotMatch(ROBOT_YML, /:\s*write\b|write-all|secrets\./, '🔴 el ensayo pide permiso de escritura o un secreto.');
  assert.doesNotMatch(ROBOT_YML, /^\s*schedule:/m, '🔴 el robot tiene horario: encenderlo lo decide el fundador.');
  for (const [nombre, texto] of [['yml', ROBOT_YML], ['robot', ROBOT], ['puro', PURO]]) {
    assert.ok(texto.length > 300, `🔴 CIEGO: ${nombre} está casi vacío.`);
    assert.doesNotMatch(texto, /git push|'push'|update-ref|railway (up|run|redeploy)|railway\.(app|com)|RAILWAY_|method:|-X (POST|PATCH|PUT)|workflow run/i,
      `🔴 ${nombre} trae una orden que escribe fuera.`);
  }
});

test('SCRUM-2073b · un commit solo es verde con LOS DOS obligatorios en verde en ese commit', () => {
  assert.equal(juzgarCommit(VERDE).estado, 'verde');
  assert.equal(juzgarCommit([check(TANDA, 'success')]).estado, 'sin-juicio');
  assert.equal(juzgarCommit([]).estado, 'sin-juicio');
  assert.equal(juzgarCommit([check(TANDA, 'cancelled'), check(NAVEGADOR, 'success')]).estado, 'sin-juicio');
  assert.equal(juzgarCommit([check(TANDA, null, 'in_progress'), check(NAVEGADOR, 'success')]).estado, 'en-marcha');
  assert.equal(juzgarCommit([check(TANDA, 'failure'), check(NAVEGADOR, 'success')]).estado, 'rojo');
  // Un rojo y un verde del MISMO job: no se elige el que conviene.
  assert.equal(juzgarCommit([...VERDE, check(TANDA, 'failure')]).estado, 'rojo');
  // El cancelado del push no tapa el verde lanzado a mano.
  assert.equal(juzgarCommit([...VERDE, check(TANDA, 'cancelled')]).estado, 'verde');
  // Un check con el mismo nombre puesto por otra app no cuenta.
  assert.equal(juzgarCommit([{ ...check(TANDA, 'success'), app: { slug: 'otra' } }, check(NAVEGADOR, 'success')]).estado, 'sin-juicio');
  assert.equal(juzgarCommit(null).estado, 'ciego');
});

const base = { publicado: sha('0'), produccion: sha('0'), hayRamaPublicada: true, urgente: '' };

test('SCRUM-2073b · publicaría el commit verde MÁS NUEVO, y dice qué entra y qué se queda', () => {
  const entradas = [entrada('c', 3), entrada('b', 2), entrada('a', 1)]; // de la más nueva a la más vieja
  const juicios = { [sha('c')]: { estado: 'rojo' }, [sha('b')]: { estado: 'verde' }, [sha('a')]: { estado: 'verde' } };
  const d = decidirPublicacion({ ...base, entradas, juicios });
  assert.equal(d.accion, 'publicaria');
  assert.equal(d.candidato, sha('b'));
  assert.deepEqual(d.entran.map((e) => e.pr), [2, 1]);
  assert.deepEqual(d.seQuedan.map((e) => e.pr), [3]);
  const t = informe(d, { sql: ['0006-x.sql'], ahora: new Date('2026-12-23T21:40:00Z') });
  assert.match(t.split('\n')[0], /ENSAYO.*no se ha publicado nada/i);
  assert.match(t, /#2 .*subida b/);
  assert.match(t, /0006-x\.sql/);
  assert.match(t, /#3 .*subida c/);
});

test('SCRUM-2073b · sin verde no publicaría nada, y «no pude mirar» no se cuenta como «no hay verde»', () => {
  const entradas = [entrada('b', 2), entrada('a', 1)];
  const juzgar = (b, a) => decidirPublicacion({ ...base, entradas, juicios: { [sha('b')]: { estado: b }, [sha('a')]: { estado: a } } });
  assert.equal(juzgar('rojo', 'sin-juicio').accion, 'sin-verde');
  assert.equal(juzgar('rojo', 'ciego').accion, 'ciego');
  assert.equal(juzgar('ciego', 'verde').accion, 'publicaria');
  assert.equal(decidirPublicacion({ ...base, entradas: [], juicios: {} }).accion, 'nada');
  assert.equal(decidirPublicacion({ ...base, produccion: null, entradas, juicios: {} }).accion, 'ciego');
});

test('SCRUM-2073b · si producción no sirve lo último publicado, el robot se para; solo lo urgente sigue', () => {
  const d = { ...base, produccion: sha('9'), entradas: [entrada('a', 1)], juicios: { [sha('a')]: { estado: 'verde' } } };
  assert.equal(decidirPublicacion(d).accion, 'pausa');
  assert.equal(decidirPublicacion({ ...d, urgente: URGENCIAS[0] }).accion, 'publicaria');
  assert.equal(decidirPublicacion({ ...d, urgente: 'me-apetece' }).accion, 'ciego');
  // Lo urgente no se salta el verde.
  assert.equal(decidirPublicacion({ ...d, urgente: URGENCIAS[0], juicios: { [sha('a')]: { estado: 'rojo' } } }).accion, 'sin-verde');
});

test('SCRUM-2073b · las urgencias que ofrece el workflow son las del código', () => {
  const opciones = /options:\n((?:\s+- .+\n)+)/.exec(ROBOT_YML);
  assert.ok(opciones, '🔴 CIEGO: el workflow no ofrece opciones.');
  assert.deepEqual(opciones[1].trim().split(/\s*- /).filter(Boolean).map((s) => s.trim()), ["'no'", ...URGENCIAS]);
});

test('SCRUM-2073b · la ventana es 22:30-23:30 de MADRID, en invierno y en verano', () => {
  const casos = {
    '2026-12-23T21:30:00Z': true, '2026-12-23T20:30:00Z': false, '2026-12-23T22:30:00Z': false,
    '2026-07-15T20:30:00Z': true, '2026-07-15T21:30:00Z': false, '2026-12-23T22:29:00Z': true,
  };
  for (const [z, espero] of Object.entries(casos)) assert.equal(enVentana(new Date(z)), espero, z);
});

// ── ② EL VIGÍA DEL DESPLIEGUE ───────────────────────────────────────────────────────────────

test('SCRUM-2073b · sin la rama `publicado`, el vigía compara con main como hoy; si no pudo preguntar, lo dice', () => {
  const main = sha('m'.replace('m', 'e'));
  assert.deepEqual(referenciaDeProduccion('', main), { referencia: 'main', sha: main });
  assert.deepEqual(referenciaDeProduccion(sha('d') + '\trefs/heads/publicado', main), { referencia: 'publicado', sha: sha('d') });
  assert.equal(referenciaDeProduccion(null, main).ciego, true);
  assert.equal(referenciaDeProduccion('basura', main).ciego, true);
  const v = veredictoDeDespliegue({ versionDeProduccion: main, shaDeMain: main, referenciaIlegible: true, conoceElCommit: true, estaEnMain: true, commitsPorDelante: 0 });
  assert.equal(v.veredicto, 'no-supe-mirar');
});

test('SCRUM-2073b · el hueco contra `publicado` se fecha cuando se MOVIÓ la rama, no cuando entró el PR', () => {
  const actividad = [
    { before: sha('b'), after: sha('c'), timestamp: '2026-12-23T21:30:00Z' },
    { before: sha('a'), after: sha('b'), timestamp: '2026-12-22T21:30:00Z' },
  ];
  assert.equal(fechaDelMovimiento(actividad, sha('b')), Date.parse('2026-12-23T21:30:00Z') / 1000);
  assert.equal(fechaDelMovimiento(actividad, sha('a')), Date.parse('2026-12-22T21:30:00Z') / 1000);
  assert.equal(fechaDelMovimiento(actividad, sha('f')), null);
  assert.equal(fechaDelMovimiento(null, sha('b')), null);
});

test('SCRUM-2073b · 🔴 si `publicado` deja de avanzar, el vigía canta: el robot muerto no puede leerse «al día»', () => {
  const h = 3600; const ahora = 1_800_000_000;
  const d = { publicado: sha('d'), commits: 4, ahoraEpoch: ahora };
  assert.equal(publicadoParado({ ...d, epochDelPrimero: ahora - (MARGEN_SIN_PUBLICAR_H - 1) * h }), null);
  const v = publicadoParado({ ...d, epochDelPrimero: ahora - (MARGEN_SIN_PUBLICAR_H + 1) * h });
  assert.equal(v.veredicto, 'atrasado');
  assert.equal(v.salida, 1);
  assert.equal(publicadoParado({ ...d, commits: 0, epochDelPrimero: null }), null);
  assert.equal(publicadoParado({ ...d, epochDelPrimero: null }).veredicto, 'no-supe-mirar');
  assert.ok(MARGEN_SIN_PUBLICAR_H > 25, '🔴 con una publicación al día, menos de 25 h cantaría cada noche.');
});

// ── Banco: un repo temporal con su `origin`, y un servidor que hace de /version y de la API ──

// El banco no hereda NADA de la máquina del CI: ni sus variables, ni su token, ni las del vigía.
// Así corre igual aquí y allí, sin apagar señales una a una (SCRUM-702).
const sinElCI = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GITHUB|GH|RUNNER|VIGIA)_/i.test(k)));

function repo(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2073b-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const origen = path.join(dir, 'origen.git'); const arbol = path.join(dir, 'arbol');
  const env = { ...sinElCI, GIT_CONFIG_GLOBAL: path.join(dir, 'nada'), GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x' };
  const correr = (cwd, args, extra = {}) => String(execFileSync('git', args, { cwd, env: { ...env, ...extra }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })).trim();
  fs.mkdirSync(arbol);
  correr(dir, ['init', '-q', '--bare', '-b', 'main', origen]);
  correr(arbol, ['init', '-q', '-b', 'main']);
  correr(arbol, ['remote', 'add', 'origin', origen]);
  const g = (...a) => correr(arbol, a);
  const commit = (mensaje, haceHoras, ficheros = {}) => {
    for (const [f, texto] of Object.entries(ficheros)) {
      fs.mkdirSync(path.dirname(path.join(arbol, f)), { recursive: true });
      fs.writeFileSync(path.join(arbol, f), texto);
    }
    correr(arbol, ['add', '-A']);
    const fecha = new Date(Date.now() - haceHoras * 3600e3).toISOString();
    correr(arbol, ['commit', '-q', '--allow-empty', '-m', mensaje], { GIT_AUTHOR_DATE: fecha, GIT_COMMITTER_DATE: fecha });
    return g('rev-parse', 'HEAD');
  };
  return { dir, arbol, origen, g, commit, env };
}

async function servidor(t, rutas) {
  const s = http.createServer((q, r) => {
    const clave = Object.keys(rutas).find((k) => q.url.startsWith(k));
    r.writeHead(clave ? 200 : 404, { 'content-type': 'application/json' });
    r.end(JSON.stringify(clave ? rutas[clave](q.url) : {}));
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  t.after(() => s.close());
  return 'http://127.0.0.1:' + s.address().port;
}

function lanzar(guion, args, cwd, env) {
  return new Promise((ok) => {
    const p = spawn(process.execPath, [path.join(RAIZ, 'scripts', guion), ...args], { cwd, env });
    let salida = ''; p.stdout.on('data', (d) => { salida += d; }); p.stderr.on('data', (d) => { salida += d; });
    p.on('close', (codigo) => ok({ codigo, salida }));
  });
}
const entorno = (r, api) => ({ ...r.env, GITHUB_API_URL: api, GITHUB_REPOSITORY: 'x/y' });

test('SCRUM-2073b · VIGÍA de verdad: main va 9 h por delante de `publicado` y producción sirve `publicado` → al día', async (t) => {
  const r = repo(t);
  const a = r.commit('a', 20); r.commit('b', 9); const c = r.commit('c', 8);
  r.g('push', '-q', 'origin', 'HEAD:refs/heads/main'); r.g('push', '-q', 'origin', a + ':refs/heads/publicado'); r.g('fetch', '-q', 'origin');
  const api = await servidor(t, { '/version': () => ({ version: a }) });
  const con = await lanzar('vigilante-de-despliegue.mjs', ['--url', api + '/version', '--rama', 'publicado'], r.arbol, entorno(r, api));
  assert.equal(con.codigo, 0, con.salida);
  assert.match(con.salida, /`publicado` está en/);
  assert.match(con.salida, /ref=publicado/);
  // CONTROL: el mismo repo comparado con main SÍ canta. Es la falsa alarma diaria que se quita.
  const sin = await lanzar('vigilante-de-despliegue.mjs', ['--url', api + '/version'], r.arbol, entorno(r, api));
  assert.notEqual(sin.codigo, 0, sin.salida);
  assert.ok(sin.salida.includes(c.slice(0, 8)));
});

test('SCRUM-2073b · VIGÍA de verdad: `publicado` se movió hace un minuto con PR de hace 9 h → no canta; hace 7 h → sí', async (t) => {
  const r = repo(t);
  const a = r.commit('a', 20); const b = r.commit('b', 9);
  r.g('push', '-q', 'origin', 'HEAD:refs/heads/main', 'HEAD:refs/heads/publicado'); r.g('fetch', '-q', 'origin');
  let hace = 60;
  const api = await servidor(t, {
    '/version': () => ({ version: a }),
    '/repos/x/y/activity': () => [{ before: a, after: b, timestamp: new Date(Date.now() - hace * 1000).toISOString() }],
  });
  const args = ['--url', api + '/version', '--rama', 'publicado'];
  const reciente = await lanzar('vigilante-de-despliegue.mjs', args, r.arbol, entorno(r, api));
  assert.equal(reciente.codigo, 0, reciente.salida);
  hace = 7 * 3600;
  const viejo = await lanzar('vigilante-de-despliegue.mjs', args, r.arbol, entorno(r, api));
  assert.notEqual(viejo.codigo, 0, viejo.salida);
  assert.match(viejo.salida, /7\.0 h de hueco/);
});

test('SCRUM-2073b · VIGÍA de verdad: producción sirve `publicado`, pero main espera desde hace 35 h → canta', async (t) => {
  const r = repo(t);
  const a = r.commit('a', 60); r.commit('b', 35); r.commit('c', 1);
  r.g('push', '-q', 'origin', 'HEAD:refs/heads/main'); r.g('push', '-q', 'origin', a + ':refs/heads/publicado'); r.g('fetch', '-q', 'origin');
  const api = await servidor(t, { '/version': () => ({ version: a }) });
  const p = await lanzar('vigilante-de-despliegue.mjs', ['--url', api + '/version', '--rama', 'publicado'], r.arbol, entorno(r, api));
  assert.equal(p.codigo, 1, p.salida);
  assert.match(p.salida, /lo primero que espera lleva 35\.0 h/);
});
// ── ② LA CONSTANCIA DEL ALTER ───────────────────────────────────────────────────────────────

const SQL_COLUMNAS = '-- ADD COLUMN "mentira"\nALTER TABLE "quote_requests" ADD COLUMN     "a" TEXT,\nADD COLUMN IF NOT EXISTS "b" VARCHAR(280);\nCREATE INDEX "i" ON "quote_requests"("c");\n';
const SQL_TABLA = 'CREATE TABLE "usos" (\n  "id" SERIAL NOT NULL,\n  "coste" DECIMAL(10,2),\n  CONSTRAINT "usos_pkey" PRIMARY KEY ("id")\n);\n';

test('SCRUM-2073b · las columnas que añade un SQL de despliegue se leen del SQL, sin comentarios ni índices', () => {
  assert.deepEqual(columnasDelSql(SQL_COLUMNAS), ['quote_requests.a', 'quote_requests.b']);
  assert.deepEqual(columnasDelSql(SQL_TABLA), ['usos.id', 'usos.coste']);
  // Control sobre los ficheros de verdad: todos los que añaden algo se saben leer.
  const dir = path.join(RAIZ, 'docs/sql/despliegue');
  const reales = fs.readdirSync(dir).filter((f) => f.endsWith('.sql'));
  assert.ok(reales.length >= 5, `🔴 CIEGO: solo ${reales.length} SQL.`);
  for (const f of reales) {
    const texto = fs.readFileSync(path.join(dir, f), 'utf8');
    if (/^\s*(ADD COLUMN|CREATE TABLE|ALTER TABLE .* ADD COLUMN)/m.test(texto)) {
      assert.ok(columnasDelSql(texto).length > 0, `🔴 ${f} añade columnas y no se lee ninguna.`);
    }
  }
});

test('SCRUM-2073b · una columna en main sin publicar no es un ALTER olvidado; las demás siguen en rojo', () => {
  const r = repartirFaltantes(['quote_requests.a', 'jobs.z'], [{ nombre: '0009-x.sql', sql: SQL_COLUMNAS }]);
  assert.deepEqual(r.enEspera, [{ columna: 'quote_requests.a', fichero: '0009-x.sql' }]);
  assert.deepEqual(r.deVerdad, ['jobs.z']);
  assert.deepEqual(repartirFaltantes(['jobs.z'], []).deVerdad, ['jobs.z']);
});

test('SCRUM-2073b · los SQL sin publicar salen de comparar main con `publicado`; sin la rama, ninguno', (t) => {
  const r = repo(t);
  const a = r.commit('a', 5, { 'docs/sql/despliegue/0001-a.sql': SQL_TABLA });
  r.commit('b', 4, { 'docs/sql/despliegue/0002-b.sql': SQL_COLUMNAS, 'docs/sql/despliegue/README.md': 'x' });
  r.g('push', '-q', 'origin', 'HEAD:refs/heads/main');
  const git = (...x) => { try { return r.g(...x); } catch { return null; } };
  assert.deepEqual(sqlSinPublicar(git), { leido: true, ficheros: [] });
  r.g('push', '-q', 'origin', a + ':refs/heads/publicado');
  assert.deepEqual(sqlSinPublicar(git).ficheros.map((f) => f.nombre), ['0002-b.sql']);
  // Mirar no puede recortar la historia de quien lo lanza en local.
  assert.equal(r.g('rev-parse', '--is-shallow-repository'), 'false');
  assert.equal(sqlSinPublicar(() => null).leido, false);
});

test('SCRUM-2073b · la constancia del ALTER usa el reparto, y sin nada en espera sigue saliendo con 1', () => {
  const s = sinComentarios(leer('scripts/constancia-del-alter.mjs'));
  assert.match(s, /repartirFaltantes\(faltan, /);
  assert.match(s, /if \(deVerdad\.length === 0\)/);
  assert.match(s, /morir\(SALIDA_FALTAN/);
});

// ── EL ROBOT ENTERO, CONTRA UN REPO Y UNA API DE MENTIRA ────────────────────────────────────

test('SCRUM-2073b · ROBOT de verdad: dice qué publicaría y las ramas quedan exactamente como estaban', async (t) => {
  const r = repo(t);
  const a = r.commit('a', 20);
  const b = r.commit('Merge pull request #11 from x/y\n\nSCRUM-1: algo', 9, { 'docs/sql/despliegue/0002-b.sql': SQL_COLUMNAS });
  const c = r.commit('Merge pull request #12 from x/z\n\nSCRUM-2: otra cosa', 8);
  r.g('push', '-q', 'origin', 'HEAD:refs/heads/main'); r.g('fetch', '-q', 'origin');
  const api = await servidor(t, {
    '/version': () => ({ version: a }),
    [`/repos/x/y/commits/${b}/check-runs`]: () => ({ total_count: 2, check_runs: VERDE }),
    [`/repos/x/y/commits/${c}/check-runs`]: () => ({ total_count: 0, check_runs: [] }),
  });
  const antes = r.g('ls-remote', 'origin');
  const p = await lanzar('publicar-juntas.mjs', ['--url', api + '/version'], r.arbol, { ...entorno(r, api), URGENTE: 'no' });
  assert.equal(p.codigo, 0, p.salida); // «no» es «sin urgencia», no una urgencia desconocida
  assert.doesNotMatch(p.salida, /Urgencia declarada/);
  assert.match(p.salida, /ENSAYO/);
  assert.match(p.salida, new RegExp('Publicaría.*' + b.slice(0, 8)));
  assert.match(p.salida, /#11 .*SCRUM-1: algo/);
  assert.match(p.salida, /0002-b\.sql/);
  assert.match(p.salida, /#12 .*SCRUM-2: otra cosa/);
  assert.equal(r.g('ls-remote', 'origin'), antes, '🔴 el ensayo ha movido una rama.');
  // La API que no contesta no es «no hay verde»: sale con 2.
  const ciega = await servidor(t, { '/version': () => ({ version: a }) });
  const q = await lanzar('publicar-juntas.mjs', ['--url', ciega + '/version'], r.arbol, entorno(r, ciega));
  assert.equal(q.codigo, 2, q.salida);
});

/** 🔴 LAS MUTACIONES QUE TIENEN QUE TUMBARME (contrato de SCRUM-745). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // ① El run lanzado a mano vuelve a la cola de los push, que lo cancelan.
    fichero: '.github/workflows/ci.yml',
    de: "  group: ci-${{ github.ref }}${{ github.event_name == 'workflow_dispatch' && '-a-mano' || '' }}",
    a: '  group: ci-${{ github.ref }}',
    cae: 'SCRUM-2073b · ci.yml se puede lanzar a mano, y ese run no comparte cola con los push a main',
  },
  {
    // ② Un rojo tapado por un verde del mismo job.
    fichero: 'scripts/_publicar-juntas.mjs',
    de: "  if (porJob.includes('rojo')) return",
    a: "  if (false) return",
    cae: 'SCRUM-2073b · un commit solo es verde con LOS DOS obligatorios en verde en ese commit',
  },
  {
    // ③ El robot publicaría encima de una publicación fallida.
    fichero: 'scripts/_publicar-juntas.mjs',
    de: '  if (hayRamaPublicada && produccion !== publicado && !urgente) {',
    a: '  if (false) {',
    cae: 'SCRUM-2073b · si producción no sirve lo último publicado, el robot se para; solo lo urgente sigue',
  },
  {
    // ④ El robot muerto vuelve a leerse «al día».
    fichero: 'scripts/_publicar-juntas.mjs',
    de: '  if (horas <= MARGEN_SIN_PUBLICAR_H) return null;',
    a: '  return null;',
    cae: 'SCRUM-2073b · 🔴 si `publicado` deja de avanzar, el vigía canta: el robot muerto no puede leerse «al día»',
  },
  {
    // ⑤ El vigía vuelve a comparar siempre con main: la falsa alarma diaria.
    fichero: 'scripts/vigilante-de-despliegue.mjs',
    de: "if (rama !== 'main') {",
    a: 'if (false) {',
    cae: 'SCRUM-2073b · VIGÍA de verdad: main va 9 h por delante de `publicado` y producción sirve `publicado` → al día',
  },
  {
    // ⑥ Todo lo que falta se da por «en espera»: el ALTER olvidado deja de verse.
    fichero: 'scripts/_publicar-juntas.mjs',
    de: '    if (fichero) enEspera.push({ columna, fichero });',
    a: '    if (true) enEspera.push({ columna, fichero });',
    cae: 'SCRUM-2073b · una columna en main sin publicar no es un ALTER olvidado; las demás siguen en rojo',
  },
];
