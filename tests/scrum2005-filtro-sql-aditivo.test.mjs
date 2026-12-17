// SCRUM-2005 · EL FILTRO ÚNICO Y ESTRICTO DEL SQL QUE APLICA UNA SESIÓN (dev y staging; y producción
// al desplegar, fase 2). Puro: ni base, ni disco, ni Prisma — salvo el último caso, que lanza el CLI
// SOLO para ver que se niega a producción antes de leer ninguna credencial.
//
// Lo que fija: ① el caso real que lo estrenó (la tabla de solicitudes de consultoría) pasa; ② cada
// cosa que las dos listas viejas dejaban pasar DENTRO de una forma «aditiva» cae, con su motivo;
// ③ lo que alguna de las dos admitía y el ticket no (enum, DROP DEFAULT, COMMENT) cae; ④ la
// idempotencia y el cotejo contra el diff hacen lo que dicen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gitDeFixture, temporalDeFixtureGit } from './_censo-fixture.mjs';
import { temporal } from './_temporal.mjs';
import {
  filtrarEstricto, formaFina, planificar, cotejarConPreview, normalizarParaCotejo, sentenciasOriginales, FORMAS_DEL_TICKET,
} from '../scripts/_filtro-sql-aditivo.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Si el filtro deja de exigir el guarda de dev, lo que sólo él rechaza (el `;` dentro de un literal) pasa.
    fichero: 'scripts/_filtro-sql-aditivo.mjs',
    de: "  if (!dev.ok) return { ok: false, motivo: `guarda_de_dev:${dev.motivo}`",
    a: "  if (false) return { ok: false, motivo: `guarda_de_dev:${dev.motivo}`",
    cae: 'SCRUM-2005 · lo que alguna de las dos listas viejas admite y el ticket no, CAE',
  },
  {
    // Sin la gramática cerrada, un DEFAULT que llama a una función (evaluado en cada fila) pasa.
    fichero: 'scripts/_filtro-sql-aditivo.mjs',
    de: "      if (!m) return { ok: false, motivo: `acción fuera de la gramática cerrada de ADD COLUMN",
    a: "      if (false) return { ok: false, motivo: `acción fuera de la gramática cerrada de ADD COLUMN",
    cae: 'SCRUM-2005 · lo que las listas viejas dejaban pasar DENTRO de una forma aditiva, CAE',
  },
  {
    // Si el plan deja de distinguir «a medias», un estado que no se entiende se aplicaría encima.
    fichero: 'scripts/_filtro-sql-aditivo.mjs',
    de: "vistos.every(Boolean) ? 'ya_esta' : vistos.some(Boolean) ? 'a_medias' : 'falta'",
    a: "vistos.every(Boolean) ? 'ya_esta' : 'falta'",
    cae: 'SCRUM-2005 · idempotencia: lo que ya está se salta, lo que está a medias PARA',
  },
  {
    // Si el cargador deja de mirar el checkout principal, el control del aislamiento ya no controla nada.
    fichero: 'scripts/_cargar-env.mjs',
    de: "    lista.push({ ruta: principal, porque: '.env del checkout principal (vale para todo worktree)' });",
    a: "    lista.push({ ruta: null, porque: '.env del checkout principal', estado: NO_SE_PUDO_LOCALIZAR });",
    cae: 'SCRUM-2005 · CONTROL del aislamiento: con un .env en el checkout principal, el CLI SÍ encuentra la clave',
  },
];

const REAL = 'CREATE TABLE "consultoria_solicitudes" ("id" SERIAL NOT NULL, "nombre" TEXT NOT NULL, "empresa" TEXT NOT NULL, "contacto" TEXT NOT NULL, "personas" TEXT NOT NULL, "texto" TEXT, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "consultoria_solicitudes_pkey" PRIMARY KEY ("id"));';

test('SCRUM-2005 · la lista del ticket es la que es: ADD COLUMN · CREATE INDEX · CREATE TABLE', () => {
  assert.deepEqual([...FORMAS_DEL_TICKET], ['ALTER TABLE … ADD COLUMN', 'CREATE [UNIQUE] INDEX', 'CREATE TABLE … ( … )']);
});

test('SCRUM-2005 · CONTROL POSITIVO: el caso real y las formas de prisma migrate diff PASAN', () => {
  const r = filtrarEstricto(REAL);
  assert.equal(r.ok, true, r.mensaje);
  assert.deepEqual(r.sentencias[0].objetos, [{ tipo: 'tabla', esquema: 'public', tabla: 'consultoria_solicitudes', columnas: ['id', 'nombre', 'empresa', 'contacto', 'personas', 'texto', 'created_at'] }]);
  const buenas = [
    '-- AlterTable\nALTER TABLE "quotes" ADD COLUMN "campos_extra" JSONB;',
    'ALTER TABLE "quotes" ADD COLUMN "n" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "t" TEXT DEFAULT \'a b\';',
    'ALTER TABLE "m" ADD COLUMN "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];',
    'ALTER TABLE "m" ADD COLUMN "d" TIMESTAMP(3) WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP;',
    'ALTER TABLE "m" ADD COLUMN "e" "Estado" NOT NULL DEFAULT \'BORRADOR\';',
    'CREATE INDEX IF NOT EXISTS "x_idx" ON "customers"("merchant_id", "callback_on");',
    'CREATE UNIQUE INDEX "k" ON "public"."t"("a" DESC);',
  ];
  for (const sql of buenas) assert.equal(filtrarEstricto(sql).ok, true, `debería pasar: ${sql}\n${filtrarEstricto(sql).mensaje}`);
});

test('SCRUM-2005 · lo que las listas viejas dejaban pasar DENTRO de una forma aditiva, CAE', () => {
  const casos = [
    ['ALTER TABLE "m" ADD COLUMN "c" INTEGER REFERENCES "customers"("id");', /gramática cerrada/],
    ['ALTER TABLE "m" ADD COLUMN "c" INTEGER DEFAULT pg_sleep(1);', /gramática cerrada/],
    ['ALTER TABLE "m" ADD COLUMN "c" INTEGER GENERATED ALWAYS AS (1) STORED;', /gramática cerrada/],
    ['ALTER TABLE "m" ADD COLUMN "c" INTEGER CHECK ("c" > 0);', /gramática cerrada/],
    ['CREATE INDEX "i" ON "m"(lower("email"));', /sólo columnas/],
    ['CREATE INDEX "i" ON "m"("a") WHERE "b" > 0;', /sólo columnas/],
    ['CREATE INDEX CONCURRENTLY "i" ON "m"("a");', /transacción/],
    ['CREATE TABLE "t" ("a" INT) INHERITS ("customers");', /DETRÁS/],
  ];
  // El hermano del token: la gramática SÍ acepta la misma columna sin lo que sobra.
  assert.equal(filtrarEstricto('ALTER TABLE "m" ADD COLUMN "c" INTEGER;').ok, true);
  for (const [sql, motivo] of casos) {
    const r = filtrarEstricto(sql);
    assert.equal(r.ok, false, `debería caer: ${sql}`);
    assert.equal(r.motivo, 'forma_fina', `${sql} cayó por otra puerta: ${r.motivo}`);
    assert.match(r.rechazadas[0].motivo, motivo);
  }
});

test('SCRUM-2005 · lo que alguna de las dos listas viejas admite y el ticket no, CAE', () => {
  const casos = [
    ['CREATE TYPE "E" AS ENUM (\'a\', \'b\');', 'forma_fina'], // los dos lo admiten; el ticket no
    ['ALTER TABLE "m" ALTER COLUMN "a" DROP DEFAULT;', 'consejero'], // sólo dev
    ['ALTER TABLE "m" ADD COLUMN "a" INT NOT NULL;', 'consejero'], // sólo dev
    ['COMMENT ON TABLE "m" IS \'x\';', 'guarda_de_dev:sentencia_no_permitida'], // sólo producción
    ['ALTER TYPE "E" ADD VALUE \'c\';', 'guarda_de_dev:sentencia_no_permitida'], // sólo producción
    ['ALTER TABLE "m" ADD COLUMN "a" TEXT DEFAULT \'a;b\';', 'guarda_de_dev:sentencia_no_permitida'], // el `;` en un literal
    ['ALTER TABLE "m" ADD COLUMN "a" INT, DROP COLUMN "b";', 'guarda_de_dev:sentencia_no_permitida'],
    ['CREATE TABLE "t" AS SELECT * FROM "customers";', 'guarda_de_dev:sentencia_no_permitida'],
    ['-- sólo un comentario', 'guarda_de_dev:suelo_sin_sentencias'],
  ];
  for (const [sql, motivo] of casos) {
    const r = filtrarEstricto(sql);
    assert.equal(r.ok, false, `debería caer: ${sql}`);
    assert.equal(r.motivo, motivo, `${sql}`);
  }
});

test('SCRUM-2005 · un fichero con una sola mala NO aplica nada (todo o nada)', () => {
  const r = filtrarEstricto(`${REAL}\nALTER TABLE "m" ADD COLUMN "c" INTEGER DEFAULT pg_sleep(1);`);
  assert.equal(r.ok, false);
  assert.equal(r.sentencias, undefined, 'un veredicto en rojo no puede traer una lista de lo aplicable');
});

test('SCRUM-2005 · lo que se APLICA es el texto original (literales intactos), lo que se CLASIFICA, el plegado', () => {
  const [s] = sentenciasOriginales("ALTER TABLE \"m\" ADD COLUMN \"t\" TEXT DEFAULT 'dos  espacios' -- fuera\n;");
  assert.equal(s.crudo, 'ALTER TABLE "m" ADD COLUMN "t" TEXT DEFAULT \'dos  espacios\'');
  assert.equal(s.norm, 'ALTER TABLE "m" ADD COLUMN "t" TEXT DEFAULT \'dos espacios\'');
  assert.equal(formaFina('ALTER TABLE "M" ADD COLUMN "Col" INT').objetos[0].columna, 'Col', 'entre comillas se respeta la mayúscula');
  assert.equal(formaFina('ALTER TABLE m ADD COLUMN Col INT').objetos[0].columna, 'col', 'sin comillas Postgres pliega');
});

test('SCRUM-2005 · idempotencia: lo que ya está se salta, lo que está a medias PARA', () => {
  const { sentencias } = filtrarEstricto('ALTER TABLE "m" ADD COLUMN "a" INT;\nALTER TABLE "m" ADD COLUMN "b" INT, ADD COLUMN "c" INT;\nALTER TABLE "m" ADD COLUMN "d" INT;');
  const hay = new Set(['a', 'b']);
  const r = planificar(sentencias, (o) => hay.has(o.columna));
  assert.deepEqual(r.plan.map((p) => p.estado), ['ya_esta', 'a_medias', 'falta']);
  assert.equal(r.aMedias.length, 1);
  assert.deepEqual(r.pendientes.map((p) => p.objetos[0].columna), ['d']);
});

test('SCRUM-2005 · el cotejo contra el diff: la copia de una persona casa con la salida de Prisma, y lo que el esquema no pide NO pasa', () => {
  const diffDePrisma = '-- CreateTable\nCREATE TABLE "consultoria_solicitudes" (\n    "id" SERIAL NOT NULL,\n    "nombre" TEXT NOT NULL,\n    "empresa" TEXT NOT NULL,\n    "contacto" TEXT NOT NULL,\n    "personas" TEXT NOT NULL,\n    "texto" TEXT,\n    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,\n\n    CONSTRAINT "consultoria_solicitudes_pkey" PRIMARY KEY ("id")\n);\n\n-- DropIndex\nDROP INDEX "x";\n';
  const { sentencias } = filtrarEstricto(REAL);
  const bien = cotejarConPreview(sentencias, diffDePrisma);
  assert.equal(bien.ok, true);
  assert.equal(bien.ajenas.length, 1, 'el DROP INDEX es deriva ajena: se cuenta, no se aplica');
  const mal = cotejarConPreview(sentencias, '-- This is an empty migration.');
  assert.equal(mal.ok, false);
  assert.equal(mal.faltanEnDiff.length, 1);
  assert.notEqual(normalizarParaCotejo('CREATE TABLE "a" ("x" INT)'), normalizarParaCotejo('CREATE TABLE "a" ("y" INT)'));
});

/**
 * El CLI con un entorno CONSTRUIDO (no heredado) y desde el directorio que diga cada caso. El `cwd`
 * es parte del entorno: `_cargar-env.mjs` mira el `.env` del directorio actual Y el del checkout
 * principal, aunque `YAQU_ENV_FILE` apunte a un fichero que no existe.
 */
const ENTORNO = { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT ?? '' };
function lanzarCli(argsCli, cwd, env = {}) {
  return spawnSync(process.execPath, [path.join(RAIZ, 'scripts', 'aplicar-sql-aditivo.mjs'), ...argsCli], {
    cwd, encoding: 'utf8', env: { ...ENTORNO, ...env },
  });
}
const A_STAGING = ['--base', 'staging', '--file', path.join(RAIZ, 'package.json')];

test('SCRUM-2005 · el CLI NO conoce producción: --base produccion se niega antes de leer credenciales', () => {
  // Fuera de git y sin `.env`: lo que tenga el checkout principal de ESTA máquina no entra. Con
  // `cwd: RAIZ` salía rojo donde ese checkout tiene clave de staging (SCRUM-2005 c.23516).
  const cwd = temporal('yaqu-2005-cwd-');
  const r = lanzarCli(['--base', 'produccion', '--file', 'x.sql'], cwd);
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /la llave no sale de Railway/);
  // El hermano: con una base conocida y sin credencial, para por la CREDENCIAL (otra puerta), no por la base.
  const r2 = lanzarCli(A_STAGING, cwd, {
    YAQU_ENV_FILE: path.join(cwd, 'no-existe.env'), GIT_CEILING_DIRECTORIES: path.dirname(cwd),
  });
  assert.equal(r2.status, 2, r2.stderr);
  assert.doesNotMatch(r2.stderr, /la llave no sale de Railway/);
  assert.match(r2.stderr, /no hay DATABASE_URL_STAGING/);
  // Y el aislamiento se AFIRMA: si alguien devuelve el `cwd` al árbol, cae aquí en cualquier máquina,
  // no sólo en la que tenga la clave.
  assert.match(r2.stderr, /no se pudo preguntar a git por el checkout principal/, 'el CLI llegó a mirar un checkout de verdad');
});

test('SCRUM-2005 · CONTROL del aislamiento: con un .env en el checkout principal, el CLI SÍ encuentra la clave', () => {
  // El caso de la máquina de Javier, sintético: el `.env` está en el principal y el CLI corre desde
  // otro directorio. El valor ni siquiera es una URL: para en el DESTINO, sin conectar.
  const principal = temporalDeFixtureGit('yaqu-2005-principal-');
  const valor = 'valor-de-mentira-2005';
  gitDeFixture(['init', '-q'], { cwd: principal, env: ENTORNO });
  fs.writeFileSync(path.join(principal, '.env'), `DATABASE_URL_STAGING=${valor}\n`);
  const cwd = path.join(principal, 'otro');
  fs.mkdirSync(cwd);
  const r = lanzarCli(A_STAGING, cwd, { YAQU_ENV_FILE: path.join(cwd, 'no-existe.env') });
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /el destino NO cuadra/, 'la clave del checkout principal no llegó: el control no controla');
  assert.ok(!(r.stdout + r.stderr).includes(valor), 'el valor de la clave salió por pantalla (regla 9)');
});
