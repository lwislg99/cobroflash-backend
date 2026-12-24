// tests/scrum2005b-sql-al-desplegar.test.mjs — SCRUM-2005 (fase 2)
//
// El SQL que se aplica al desplegar. Tres cosas:
//   · el CI pasa por el MISMO filtro estricto cada fichero de `docs/sql/despliegue/`;
//   · la transacción, contra una base FALSA que simula el catálogo y anota cada llamada: el orden
//     (timeouts y cerrojo antes de leer nada), el registro, las huellas, «ya_estaba» y «a medias»;
//   · la cáscara, lanzada de verdad SIN ninguna llave: apagada no hace nada, y con un fichero no
//     aditivo cae ANTES de buscar la llave.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { formaFina } from '../scripts/_filtro-sql-aditivo.mjs';
import { temporal } from './_temporal.mjs';
import {
  CLAVE_CERROJO, DIR_DESPLIEGUE, PRIMERO, TABLA_REGISTRO, aplicarEnTransaccion, dentroDeRailway, huella, interruptorEncendido, leerFicheros,
} from '../scripts/_sql-despliegue.mjs';

/** Lo que este fichero tiene que tumbar (SCRUM-1387), desde SCRUM-2082. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'scripts/_sql-despliegue.mjs',
    de: "  if (plataforma !== 'linux') return false;\n",
    a: '',
    cae: 'SCRUM-2082 · 🔴 `railway run` en un PC que no es Linux: sale 2 y no conecta',
  },
  {
    // El guion tiene que USAR la función: con la condición de antes, vuelve a creerse dentro.
    fichero: 'scripts/aplicar-sql-despliegue.mjs',
    de: '  if (!dentroDeRailway(process.env)) {',
    a: '  if (!process.env.RAILWAY_PROJECT_ID && !process.env.RAILWAY_ENVIRONMENT_ID) {',
    cae: 'SCRUM-2082 · 🔴 `railway run` en un PC que no es Linux: sale 2 y no conecta',
  },
  {
    fichero: 'scripts/_sql-despliegue.mjs',
    de: '  return Boolean(env?.RAILWAY_PROJECT_ID || env?.RAILWAY_ENVIRONMENT_ID);',
    a: '  return false;',
    cae: 'SCRUM-2082 · control: el Pre-deploy (Linux) sigue pasando, aunque no lleve RAILWAY_REPLICA_ID',
  },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'scripts', 'aplicar-sql-despliegue.mjs');
const REGISTRO_SQL = fs.readFileSync(path.join(RAIZ, DIR_DESPLIEGUE, PRIMERO), 'utf8');
const ADD_COL = 'ALTER TABLE "customers" ADD COLUMN "campos_extra" JSONB;\n';
const DOS = 'CREATE TABLE "t_dos" ("id" SERIAL NOT NULL, "x" TEXT, CONSTRAINT "t_dos_pkey" PRIMARY KEY ("id"));\nCREATE INDEX "t_dos_x_idx" ON "t_dos"("x");\n';

function dirCon(ficheros) {
  const d = temporal('yaqu-2005b-');
  for (const [n, sql] of Object.entries(ficheros)) fs.writeFileSync(path.join(d, n), sql);
  return d;
}
function leidos(ficheros) {
  const r = leerFicheros(dirCon(ficheros));
  assert.equal(r.ok, true, r.errores?.join('\n'));
  return r.ficheros;
}

/** Una base FALSA: un catálogo en memoria, el registro como filas, y el log de cada llamada. */
function bancoFalso({ tablas = [], columnas = [], indices = [], registro = [] } = {}) {
  const cat = { tablas: new Set(tablas), columnas: new Set(columnas), indices: new Set(indices) };
  const filas = registro.map((r) => ({ ...r }));
  const log = [];
  const aplicarDDL = (sql) => {
    const f = formaFina(sql.replace(/\s+/g, ' ').trim());
    assert.ok(f.ok, `la base falsa no entiende: ${sql}`);
    for (const o of f.objetos) {
      if (o.tipo === 'tabla') { cat.tablas.add(`${o.esquema}.${o.tabla}`); for (const c of o.columnas) cat.columnas.add(`${o.esquema}.${o.tabla}.${c}`); }
      else if (o.tipo === 'columna') cat.columnas.add(`${o.esquema}.${o.tabla}.${o.columna}`);
      else cat.indices.add(`${o.esquema}.${o.indice}`);
    }
  };
  const tx = {
    async $executeRawUnsafe(sql, ...p) {
      log.push({ tipo: 'exec', sql, p });
      if (/^SET LOCAL|^SELECT pg_advisory_xact_lock/.test(sql)) return 0;
      if (/^INSERT INTO "public"\."sql_aplicado"/.test(sql)) {
        assert.ok(cat.tablas.has(`public.${TABLA_REGISTRO}`), 'INSERT en el registro sin que la tabla exista');
        filas.push({ nombre: p[0], sha256: p[1], estado: p[2] });
        return 1;
      }
      aplicarDDL(sql);
      return 0;
    },
    async $queryRawUnsafe(sql, ...p) {
      log.push({ tipo: 'query', sql, p });
      if (sql.includes('information_schema.tables')) return cat.tablas.has(`${p[0]}.${p[1]}`) ? [{ '?column?': 1 }] : [];
      if (sql.includes('information_schema.columns')) return cat.columnas.has(`${p[0]}.${p[1]}.${p[2]}`) ? [{ '?column?': 1 }] : [];
      if (sql.includes('pg_indexes')) return cat.indices.has(`${p[0]}.${p[1]}`) ? [{ '?column?': 1 }] : [];
      if (sql.startsWith('SELECT nombre, sha256 FROM')) return filas.map((f) => ({ nombre: f.nombre, sha256: f.sha256 }));
      throw new Error(`consulta inesperada en la base falsa: ${sql}`);
    },
  };
  const ddl = () => log.filter((l) => l.tipo === 'exec' && !/^SET LOCAL|^SELECT pg_advisory|^INSERT INTO/.test(l.sql));
  const inserts = () => log.filter((l) => l.tipo === 'exec' && l.sql.startsWith('INSERT INTO'));
  return { tx, log, filas, cat, ddl, inserts };
}

// ── el CI: lo que hay en el repo pasa el filtro ─────────────────────────────────────────────
test('SCRUM-2005b · cada fichero de docs/sql/despliegue pasa el filtro estricto, y el primero es el registro', () => {
  const r = leerFicheros(path.join(RAIZ, DIR_DESPLIEGUE));
  assert.equal(r.ok, true, r.errores?.join('\n'));
  assert.equal(r.ficheros[0].nombre, PRIMERO);
  assert.deepEqual(r.ficheros[0].sentencias[0].objetos[0].columnas, ['nombre', 'sha256', 'estado', 'aplicado_en']);
});

// ── leer: lo que cae antes de conectar ──────────────────────────────────────────────────────
test('SCRUM-2005b · leerFicheros rechaza lo no aditivo, los nombres malos, el orden malo y el directorio vacío', () => {
  const casos = [
    [{ [PRIMERO]: REGISTRO_SQL, '0002-borra.sql': 'ALTER TABLE "customers" DROP COLUMN "x";' }, /0002-borra\.sql: FILTRO ESTRICTO/],
    [{ [PRIMERO]: REGISTRO_SQL, '0002-default.sql': 'ALTER TABLE "t" ADD COLUMN "c" TEXT DEFAULT f();' }, /FILTRO ESTRICTO/],
    [{ [PRIMERO]: REGISTRO_SQL, 'Malo.sql': ADD_COL }, /NNNN-nombre\.sql/],
    [{ [PRIMERO]: REGISTRO_SQL, '0002-a.txt': ADD_COL }, /sólo van ficheros \.sql/],
    [{ '0002-x.sql': ADD_COL }, /el primero tiene que ser/],
    [{ [PRIMERO]: REGISTRO_SQL, '0002-a.sql': ADD_COL, '0002-b.sql': ADD_COL }, /mismo número/],
    [{ [PRIMERO]: ADD_COL }, /tiene que ser UN CREATE TABLE "sql_aplicado"/],
    [{ 'README.md': 'x' }, /no hay ningún \.sql/],
    [{ [PRIMERO]: REGISTRO_SQL, '0002-vacio.sql': '-- nada\n' }, /0002-vacio\.sql/],
  ];
  for (const [ficheros, re] of casos) {
    const r = leerFicheros(dirCon(ficheros));
    assert.equal(r.ok, false, `debía caer: ${Object.keys(ficheros).join(', ')}`);
    assert.match(r.errores.join('\n'), re);
  }
  assert.equal(leerFicheros(path.join(os.tmpdir(), 'no-existe-2005b')).ok, false, 'un directorio que no se lee es un error');
});

test('SCRUM-2005b · la huella no depende de CRLF/LF (Windows y Railway dan la misma)', () => {
  assert.equal(huella('a\r\nb\r\n'), huella('a\nb\n'));
  assert.notEqual(huella('a\nb\n'), huella('a\nc\n'));
});

test('SCRUM-2005b · el interruptor: APAGADO salvo «on» exacto', () => {
  assert.equal(interruptorEncendido({}), false);
  for (const v of ['1', 'true', 'ON', 'On', 'yes', ' on', '']) assert.equal(interruptorEncendido({ SQL_AL_DESPLEGAR: v }), false, v);
  assert.equal(interruptorEncendido({ SQL_AL_DESPLEGAR: 'on' }), true);
});

// ── la transacción ──────────────────────────────────────────────────────────────────────────
test('SCRUM-2005b · 🔴 timeouts y cerrojo van ANTES de leer nada', async () => {
  const b = bancoFalso();
  await aplicarEnTransaccion(b.tx, leidos({ [PRIMERO]: REGISTRO_SQL }));
  assert.match(b.log[0].sql, /^SET LOCAL lock_timeout = '\d+s'$/);
  assert.match(b.log[1].sql, /^SET LOCAL statement_timeout = '\d+s'$/);
  assert.equal(b.log[2].sql, `SELECT pg_advisory_xact_lock(${CLAVE_CERROJO})`);
  assert.ok(b.log.slice(0, 3).every((l) => l.tipo === 'exec'));
});

test('SCRUM-2005b · base vacía: el registro se crea, y él mismo queda registrado como «aplicado»', async () => {
  const b = bancoFalso();
  const f = leidos({ [PRIMERO]: REGISTRO_SQL, '0002-dos.sql': DOS });
  const r = await aplicarEnTransaccion(b.tx, f);
  assert.deepEqual(r.resultado, [{ nombre: PRIMERO, estado: 'aplicado' }, { nombre: '0002-dos.sql', estado: 'aplicado' }]);
  assert.equal(b.ddl().length, 3);
  assert.deepEqual(b.filas.map((x) => [x.nombre, x.sha256, x.estado]), [[PRIMERO, f[0].sha, 'aplicado'], ['0002-dos.sql', f[1].sha, 'aplicado']]);
  assert.ok(b.cat.indices.has('public.t_dos_x_idx'));
});

test('SCRUM-2005b · 🔴 relanzado: todo «registrado», CERO DDL y cero filas nuevas', async () => {
  const f = leidos({ [PRIMERO]: REGISTRO_SQL, '0002-dos.sql': DOS });
  const b = bancoFalso();
  await aplicarEnTransaccion(b.tx, f);
  const b2 = bancoFalso({ tablas: [...b.cat.tablas], columnas: [...b.cat.columnas], indices: [...b.cat.indices], registro: b.filas });
  const r = await aplicarEnTransaccion(b2.tx, f);
  assert.deepEqual(r.resultado.map((x) => x.estado), ['registrado', 'registrado']);
  assert.equal(b2.ddl().length, 0);
  assert.equal(b2.inserts().length, 0);
});

test('SCRUM-2005b · 🔴 mismo nombre con OTRA huella: PARA antes de cualquier DDL o fila', async () => {
  const f = leidos({ [PRIMERO]: REGISTRO_SQL, '0002-dos.sql': DOS, '0003-col.sql': ADD_COL });
  const b = bancoFalso({
    tablas: [`public.${TABLA_REGISTRO}`],
    registro: [{ nombre: PRIMERO, sha256: f[0].sha }, { nombre: '0002-dos.sql', sha256: huella(`${DOS}-- editado\n`) }],
  });
  await assert.rejects(aplicarEnTransaccion(b.tx, f), (e) => e.parada === true && /0002-dos\.sql/.test(e.message) && /otra huella/.test(e.message));
  assert.equal(b.ddl().length, 0, 'el 0003 pendiente NO se lanzó');
  assert.equal(b.inserts().length, 0);
});

test('SCRUM-2005b · «ya_estaba»: objetos todos en el catálogo y sin registrar → se registra y NO se lanza', async () => {
  const f = leidos({ [PRIMERO]: REGISTRO_SQL, '0002-col.sql': ADD_COL });
  const b = bancoFalso({ tablas: [`public.${TABLA_REGISTRO}`], columnas: ['public.customers.campos_extra'], registro: [{ nombre: PRIMERO, sha256: f[0].sha }] });
  const r = await aplicarEnTransaccion(b.tx, f);
  assert.deepEqual(r.resultado, [{ nombre: PRIMERO, estado: 'registrado' }, { nombre: '0002-col.sql', estado: 'ya_estaba' }]);
  assert.equal(b.ddl().length, 0);
  assert.deepEqual(b.inserts().map((l) => l.p[2]), ['ya_estaba']);
});

test('SCRUM-2005b · 🔴 A MEDIAS (la tabla sí, el índice no): PARA y no lanza nada', async () => {
  const f = leidos({ [PRIMERO]: REGISTRO_SQL, '0002-dos.sql': DOS });
  const b = bancoFalso({ tablas: [`public.${TABLA_REGISTRO}`, 'public.t_dos'], registro: [{ nombre: PRIMERO, sha256: f[0].sha }] });
  await assert.rejects(aplicarEnTransaccion(b.tx, f), (e) => e.parada === true && /A MEDIAS/.test(e.message));
  assert.equal(b.ddl().length, 0);
  assert.equal(b.inserts().length, 0);
});

test('SCRUM-2005b · registrados que ya no están en el directorio: se dicen, no se tocan', async () => {
  const f = leidos({ [PRIMERO]: REGISTRO_SQL });
  const b = bancoFalso({ tablas: [`public.${TABLA_REGISTRO}`], registro: [{ nombre: PRIMERO, sha256: f[0].sha }, { nombre: '0009-viejo.sql', sha256: 'x' }] });
  const r = await aplicarEnTransaccion(b.tx, f);
  assert.deepEqual(r.huerfanos, ['0009-viejo.sql']);
});

// ── la cáscara, lanzada de verdad SIN ninguna llave ─────────────────────────────────────────
function lanzar(argsCli, env, cwd = RAIZ) {
  const limpio = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^DATABASE_URL|^RAILWAY_|^YAQU_ENV_FILE$|^SQL_AL_DESPLEGAR$/.test(k)));
  return spawnSync(process.execPath, [SCRIPT, ...argsCli], { cwd, encoding: 'utf8', env: { ...limpio, YAQU_ENV_FILE: path.join(os.tmpdir(), 'no-existe-2005b.env'), ...env } });
}

test('SCRUM-2005b · 🔴 APAGADO por defecto: sale 0 sin leer ni conectar, aunque el directorio sea malo', () => {
  const malo = dirCon({ '0001-x.sql': 'DROP TABLE "customers";' });
  for (const env of [{}, { SQL_AL_DESPLEGAR: 'true' }, { SQL_AL_DESPLEGAR: '1' }]) {
    const r = lanzar(['--base', 'staging', '--dir', malo], env);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /APAGADO/);
    assert.doesNotMatch(r.stdout, /FICHEROS/);
  }
});

test('SCRUM-2005b · 🔴 encendido y con un fichero NO aditivo: cae con 1 ANTES de buscar la llave', () => {
  const malo = dirCon({ [PRIMERO]: REGISTRO_SQL, '0002-borra.sql': 'ALTER TABLE "customers" DROP COLUMN "campos_extra";' });
  const r = lanzar(['--base', 'staging', '--dir', malo], { SQL_AL_DESPLEGAR: 'on' });
  const salida = r.stdout + r.stderr;
  assert.equal(r.status, 1, salida);
  assert.match(salida, /NO SE CONECTA/);
  assert.match(salida, /0002-borra\.sql/);
  assert.doesNotMatch(salida, /DATABASE_URL_STAGING|DESTINO/, 'ni siquiera buscó la llave');
});

test('SCRUM-2005b · control del anterior: con ficheros BUENOS sí llega a buscar la llave (y sin llave, 2 sin conectar)', () => {
  // El hermano de la negación de arriba (SCRUM-237): el mismo token SÍ sale cuando el script pasa
  // de la fase 1. Se lanza desde un temporal VACÍO —sin `.env` y fuera de git—, así que ningún
  // candidato de `_cargar-env.mjs` trae llave: muere en «no hay DATABASE_URL_STAGING», sin conectar.
  const bueno = dirCon({ [PRIMERO]: REGISTRO_SQL });
  const r = lanzar(['--base', 'staging', '--dir', bueno], { SQL_AL_DESPLEGAR: 'on' }, temporal('yaqu-2005b-cwd-'));
  const salida = r.stdout + r.stderr;
  assert.equal(r.status, 2, salida);
  assert.match(salida, /FICHEROS/);
  assert.match(salida, /DATABASE_URL_STAGING|DESTINO/);
  assert.match(r.stderr, /no hay DATABASE_URL_STAGING/);
});

test('SCRUM-2005b · encendido fuera de Railway y sin --base: 2, no conecta', () => {
  const r = lanzar([], { SQL_AL_DESPLEGAR: 'on' });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /fuera de Railway/);
});

test('SCRUM-2005b · --dir y --base distinta de staging no existen en Railway', () => {
  const bueno = dirCon({ [PRIMERO]: REGISTRO_SQL });
  const r1 = lanzar(['--dir', bueno], { SQL_AL_DESPLEGAR: 'on', RAILWAY_PROJECT_ID: 'x', DATABASE_URL: 'postgresql://u:p@127.0.0.1:1/nada' });
  assert.equal(r1.status, 2);
  assert.match(r1.stderr, /--dir sólo con --base staging/);
  const r2 = lanzar(['--base', 'produccion'], { SQL_AL_DESPLEGAR: 'on' });
  assert.equal(r2.status, 2);
  assert.doesNotMatch(r1.stderr + r2.stderr, /u:p@/, 'ninguna URL con llave sale por pantalla');
});

// ── SCRUM-2082 · `railway run` no es el contenedor ─────────────────────────────────────────
// Los 7 nombres que `railway run` inyecta en el PC (medida B, SCRUM-2077 c.23718), con valores inventados.
const RAILWAY_RUN = Object.fromEntries([
  'RAILWAY_PROJECT_NAME', 'RAILWAY_ENVIRONMENT_NAME', 'RAILWAY_ENVIRONMENT', 'RAILWAY_ENVIRONMENT_ID',
  'RAILWAY_SERVICE_ID', 'RAILWAY_PROJECT_ID', 'RAILWAY_SERVICE_NAME',
].map((n, i) => [n, `inventado-${i}`]));
const INALCANZABLE = 'postgresql://nadie:nada@127.0.0.1:1/no_existe_test';

/** El guion entero, creyéndose en `plataforma`: así da lo mismo en Windows y en el Linux del CI. */
function lanzarEn(plataforma) {
  const finge = `data:text/javascript,Object.defineProperty(process,'platform',{value:'${plataforma}'})`;
  const limpio = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^DATABASE_URL|^RAILWAY_|^YAQU_ENV_FILE$|^SQL_AL_DESPLEGAR$/.test(k)));
  return spawnSync(process.execPath, ['--import', finge, SCRIPT], {
    cwd: RAIZ, encoding: 'utf8', env: { ...limpio, ...RAILWAY_RUN, SQL_AL_DESPLEGAR: 'on', DATABASE_URL: INALCANZABLE },
  });
}

test('SCRUM-2082 · 🔴 `railway run` en un PC que no es Linux: sale 2 y no conecta', () => {
  // CONTROL (SCRUM-237): lo que no debe salir por pantalla SÍ está en la URL que recibe el guion.
  assert.match(INALCANZABLE, /nadie:nada/);
  for (const plataforma of ['win32', 'darwin']) {
    const r = lanzarEn(plataforma);
    assert.equal(r.status, 2, `${plataforma}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /fuera de Railway/);
    assert.doesNotMatch(r.stdout, /DESTINO/, 'no llega a elegir destino, así que no conecta');
    assert.doesNotMatch(r.stdout + r.stderr, /nadie:nada/);
    assert.equal(dentroDeRailway(RAILWAY_RUN, plataforma), false, plataforma);
  }
});

test('SCRUM-2082 · control: el Pre-deploy (Linux) sigue pasando, aunque no lleve RAILWAY_REPLICA_ID', () => {
  // CONTROL (SCRUM-237): lo que no debe salir por pantalla SÍ está en la URL que recibe el guion.
  assert.match(INALCANZABLE, /nadie:nada/);
  // Nadie ha medido si el Pre-deploy lleva la réplica. Exigirla sin saberlo pararía TODOS los despliegues.
  assert.equal(dentroDeRailway(RAILWAY_RUN, 'linux'), true);
  assert.equal(dentroDeRailway({}, 'linux'), false, 'Linux a secas no es Railway');
  const r = lanzarEn('linux');
  assert.match(r.stdout, /DESTINO/, `${r.stdout}${r.stderr}`);
  assert.doesNotMatch(r.stderr, /fuera de Railway/);
  assert.doesNotMatch(r.stdout + r.stderr, /nadie:nada/);
});
