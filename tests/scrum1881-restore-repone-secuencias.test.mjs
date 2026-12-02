// SCRUM-1881 · LA RESTAURACIÓN REPONE LAS SECUENCIAS AUNQUE HAYA TABLAS SIN COLUMNA `id`.
//
// `pg_get_serial_sequence('"tabla"', 'id')` devuelve null si la columna no tiene secuencia, pero LANZA
// (42703) si la columna no existe. `job_assignees` no tiene `id`: desde que esa tabla existe, el bucle de
// `scripts/backup-restore.mjs` moría en ella y dejaba sin reponer las secuencias siguientes. Lo midió S1
// con el simulacro R28: `docs/master/evidencias/scrum1861/vuelta-a-main.txt` (rojo, `attachments` en 1) y
// `vuelta-b-con-parche.txt` (verde, 32 secuencias).
//
// Se ejecuta EL GUION ENTERO en un proceso hijo, contra un esquema propio del banco desechable, con un
// volcado fabricado aquí mismo. No se extrae el bucle a una función: un test sobre la función seguiría
// verde con el guion roto. El rojo es una COPIA del guion sin el filtro, fuera del árbol.
//
// GATEADO por `LIBRO_PG_URL` (loopback, base terminada en `_test`; CI lo pone). NO por QA_DB_TEST: crea y
// borra un esquema, y eso no se hace contra staging.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { FORMATOS_QUE_SE_RESTAURAN } from '../scripts/_backup-codec.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const GUION = path.join(RAIZ, 'scripts', 'backup-restore.mjs');

/** Lo que la cura añadió a la consulta del bucle (la de S1, `simulacro-r28.ps1`, tal cual). */
const FILTRO = " FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = '${t}' AND column_name = 'id'";

const URL_BANCO = process.env.LIBRO_PG_URL || '';
if (URL_BANCO) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO;
}
const CON_BASE = URL_BANCO !== '';
/** Fuera del árbol (SCRUM-824). Se borra al acabar, con base o sin ella. */
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum1881-'));

after(async () => {
  fs.rmSync(DIR, { recursive: true, force: true });
  if (!CON_BASE) return;
  const { prisma } = await import('../dist/core/db/prisma.js');
  await prisma.$disconnect();
});

/** El guion tal como estaba antes de la cura, en un fichero FUERA del árbol y con los imports absolutos. */
function copiaSinFiltro() {
  const src = fs.readFileSync(GUION, 'utf8');
  const mutado = src.replace(FILTRO, '');
  assert.notEqual(mutado, src, 'CIEGO: la copia sería idéntica al guion, porque el filtro ya no está escrito así');
  const absoluta = (nombre) => pathToFileURL(path.join(RAIZ, 'scripts', nombre)).href;
  const destino = path.join(DIR, 'restore-sin-filtro.mjs');
  fs.writeFileSync(destino, mutado
    .replaceAll("'./_backup-codec.mjs'", `'${absoluta('_backup-codec.mjs')}'`)
    .replaceAll("'./_db-guard.mjs'", `'${absoluta('_db-guard.mjs')}'`)
    .replaceAll("'@prisma/client'", `'${import.meta.resolve('@prisma/client')}'`));
  return destino;
}

/** Un volcado cifrado como los de `backup-dump.mjs` (YQB1 · iv · tag · gzip), con una clave de usar y tirar. */
function volcado(tables) {
  const clave = crypto.randomBytes(32).toString('hex');
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', crypto.createHash('sha256').update(clave).digest(), iv);
  const plano = zlib.gzipSync(JSON.stringify({ format: FORMATOS_QUE_SE_RESTAURAN.at(-1), tables }));
  const cuerpo = Buffer.concat([c.update(plano), c.final()]);
  const fichero = path.join(DIR, `qa-${crypto.randomBytes(4).toString('hex')}.logical.gz.enc`);
  fs.writeFileSync(fichero, Buffer.concat([Buffer.from('YQB1'), iv, c.getAuthTag(), cuerpo]));
  return { clave, fichero };
}

function restaurar(guion, { clave, fichero }, url) {
  // Entorno del hijo: sin lo que el corredor de tests le pasa a sus procesos.
  const { NODE_TEST_CONTEXT, NODE_OPTIONS, FORCE_COLOR, ...limpio } = process.env;
  return spawnSync(process.execPath, [guion, fichero], {
    cwd: RAIZ, encoding: 'utf8', timeout: 90_000,
    env: { ...limpio, DATABASE_URL: url, BACKUP_ENCRYPTION_KEY: clave },
  });
}

// La tabla SIN `id` va la PRIMERA: es lo que deja sin reponer a las que vienen detrás.
const TABLAS = {
  qa_sin_id: [{ job_id: 1, member_id: 1 }, { job_id: 1, member_id: 2 }],
  qa_id_sin_serial: [{ id: 'a', v: 'x' }],
  qa_con_id: [{ id: 1, v: 'x' }, { id: 2, v: 'y' }, { id: 7, v: 'z' }],
};

/** Un esquema propio y vacío en el banco, que se borra entero al acabar. */
async function conEsquema(fn) {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const esquema = `qa_1881_${process.pid}_${crypto.randomBytes(4).toString('hex')}`;
  const url = new URL(URL_BANCO);
  url.searchParams.set('schema', esquema);
  await prisma.$executeRawUnsafe(`CREATE SCHEMA "${esquema}"`);
  try {
    await prisma.$executeRawUnsafe(`CREATE TABLE "${esquema}".qa_sin_id (job_id int, member_id int, PRIMARY KEY (job_id, member_id))`);
    await prisma.$executeRawUnsafe(`CREATE TABLE "${esquema}".qa_id_sin_serial (id text PRIMARY KEY, v text)`);
    await prisma.$executeRawUnsafe(`CREATE TABLE "${esquema}".qa_con_id (id serial PRIMARY KEY, v text)`);
    const secuencia = async () => (await prisma.$queryRawUnsafe(
      `SELECT last_value::int AS valor, is_called AS usada FROM "${esquema}".qa_con_id_id_seq`))[0];
    const alta = async () => (await prisma.$queryRawUnsafe(
      `INSERT INTO "${esquema}".qa_con_id (v) VALUES ('nueva') RETURNING id`))[0].id;
    const filas = async () => (await prisma.$queryRawUnsafe(
      `SELECT (SELECT count(*) FROM "${esquema}".qa_sin_id)::int AS sin_id, (SELECT count(*) FROM "${esquema}".qa_id_sin_serial)::int AS sin_serial, (SELECT count(*) FROM "${esquema}".qa_con_id)::int AS con_id`))[0];
    assert.deepEqual(await secuencia(), { valor: 1, usada: false }, 'control del banco: la secuencia nace sin usar');
    await fn({ url: url.href, secuencia, alta, filas });
  } finally {
    await prisma.$executeRawUnsafe(`DROP SCHEMA "${esquema}" CASCADE`);
  }
}

test('SCRUM-1881 · SUELO (sin base): la consulta del bucle lleva el filtro de information_schema, una vez', () => {
  const src = fs.readFileSync(GUION, 'utf8');
  assert.equal(src.split('pg_get_serial_sequence(').length - 1, 1, 'CIEGO: el guion ya no tiene UNA consulta de secuencia');
  assert.equal(src.split(`pg_get_serial_sequence('"\${t}"', 'id') AS seq${FILTRO}\``).length - 1, 1,
    '🔴 la consulta de la secuencia ya no filtra por las tablas que TIENEN columna `id`: en una que no la tiene, Postgres LANZA');
});

test('SCRUM-1881 · POSTGRES · ROJO: sin el filtro, la restauración muere en la tabla sin id y la primera alta CHOCA',
  { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  await conEsquema(async ({ url, secuencia, alta, filas }) => {
    const r = restaurar(copiaSinFiltro(), volcado(TABLAS), url);
    assert.equal(r.status, 1, `la copia sin filtro debía salir con 1 · stdout: ${r.stdout} · stderr: ${r.stderr}`);
    assert.match(r.stderr, /Code: `42703`\. Message: `column "id" of relation "qa_sin_id" does not exist`/);
    assert.deepEqual(await filas(), { sin_id: 2, sin_serial: 1, con_id: 3 }, 'las filas SÍ entran: lo que se queda a medias son las secuencias');
    assert.deepEqual(await secuencia(), { valor: 1, usada: false }, 'la secuencia de la tabla con id se queda sin reponer');
    await assert.rejects(alta(), (e) => /23505|qa_con_id_pkey|already exists/.test(`${e?.message} ${JSON.stringify(e?.meta ?? {})}`),
      'la primera alta sin id tiene que chocar con la fila restaurada');
  });
});

test('SCRUM-1881 · POSTGRES · con el guion de verdad: repone la que tiene serial, salta la que no tiene id y la que tiene id sin serial',
  { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  await conEsquema(async ({ url, secuencia, alta, filas }) => {
    const r = restaurar(GUION, volcado(TABLAS), url);
    assert.equal(r.status, 0, `stdout: ${r.stdout} · stderr: ${r.stderr}`);
    assert.match(r.stdout, /restauradas 6 filas en 3 tablas · 1 secuencias repuestas/);
    assert.deepEqual(await filas(), { sin_id: 2, sin_serial: 1, con_id: 3 });
    assert.deepEqual(await secuencia(), { valor: 7, usada: true }, 'la secuencia queda en MAX(id)');
    assert.equal(await alta(), 8, 'y la primera alta sin id no choca');
  });
});
