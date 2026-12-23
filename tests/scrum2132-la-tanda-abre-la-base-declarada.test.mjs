// SCRUM-2132 · La tanda gateada abre la base que se le DECLARA, no la del `.env` del árbol.
//
// Si al generar el cliente de Prisma hay un `.env` en el árbol, importarlo carga ese `.env`. Con el import arriba, eso
// pasa antes que `cargarEnvDelEquipo()` y le gana a `YAQU_ENV_FILE`: el turno se toma, y la tanda corre, contra otra
// base. Es el fallo de SCRUM-1887 en `turno-staging.mjs`, en el otro script que toma el turno.
//
// ⛔ Ningún `.env` real: el de aquí es FALSO, vive en una carpeta desechable, y sus URL no llevan credencial. Tampoco
// hay cliente de verdad: `@prisma/client` se cambia por uno de mentira cuyo constructor dice con qué base lo llaman y
// SALE. Por eso se puede lanzar el script entero: nunca llega a tomar un turno ni a lanzar una tanda.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { STAGING_HOST } from '../scripts/_db-guard.mjs';
import { temporal } from './_temporal.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNNER = path.join(RAIZ, 'scripts', 'staging-gated.mjs');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve el import de Prisma al arranque: su `.env` entra antes que el cargador de la casa.
    fichero: 'scripts/staging-gated.mjs',
    de: "import { cargarEnvDelEquipo, resumenDeEnv } from './_cargar-env.mjs';",
    a: "import { cargarEnvDelEquipo, resumenDeEnv } from './_cargar-env.mjs'; import '@prisma/client';",
    cae: 'scrum2132: `YAQU_ENV_FILE` gana al `.env` del árbol',
  },
];

const url = (base) => `postgres://${STAGING_HOST}:1/${base}`;

/** Una carpeta desechable con su `.env` falso (o sin él) y un Prisma de mentira que lo carga al importarse. */
function escenario({ conEnv }) {
  const dir = temporal('scrum2132-');
  const dotenv = path.join(dir, 'arbol-falso.env');
  // El script lee `tests/` del directorio actual antes de mirar la clave: uno de relleno le basta.
  fs.mkdirSync(path.join(dir, 'tests'));
  fs.writeFileSync(path.join(dir, 'tests', 'relleno.test.mjs'), '');
  if (conEnv) fs.writeFileSync(dotenv, `DATABASE_URL_TESTS=${url('del_arbol_test')}\n`);
  const escribir = (nombre, lineas) => {
    fs.writeFileSync(path.join(dir, nombre), lineas.join('\n') + '\n');
    return pathToFileURL(path.join(dir, nombre)).href;
  };
  const falso = escribir('prisma-falso.mjs', [
    "import fs from 'node:fs';",
    // `loadEnvFile` no pisa lo que ya está en el entorno, igual que el cliente de verdad.
    `if (fs.existsSync(${JSON.stringify(dotenv)})) process.loadEnvFile(${JSON.stringify(dotenv)});`,
    'export class PrismaClient {',
    '  constructor(o) {',
    "    console.log('PRISMA-FALSO base=' + new URL(o.datasources.db.url).pathname.slice(1));",
    '    process.exit(0);',
    '  }',
    '}',
  ]);
  const ganchos = escribir('ganchos.mjs', [
    'export async function resolve(nombre, contexto, siguiente) {',
    `  if (nombre === '@prisma/client') return { url: ${JSON.stringify(falso)}, shortCircuit: true };`,
    '  return siguiente(nombre, contexto);',
    '}',
  ]);
  const registro = escribir('registro.mjs', [`import { register } from 'node:module';`, `register(${JSON.stringify(ganchos)});`]);
  return { dir, registro };
}

/** Lanza un script con el Prisma de mentira, en la carpeta desechable y sin ninguna clave heredada. */
function lanzar({ dir, registro }, script, clavesExtra = {}) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^DATABASE_URL|^YAQU_|^NODE_OPTIONS$|^NODE_TEST_CONTEXT$|^FORCE_COLOR$/.test(k)) delete env[k];
  const r = spawnSync(process.execPath, ['--import', registro, script], { cwd: dir, env: { ...env, ...clavesExtra }, encoding: 'utf8', timeout: 60_000 });
  return { code: r.status, salida: `${r.stdout || ''}${r.stderr || ''}` };
}

/** Un fichero de credenciales falso, en su propia carpeta desechable, declarado con `YAQU_ENV_FILE`. */
function declarar() {
  const dir = temporal('scrum2132-clave-');
  const fichero = path.join(dir, 'credenciales.txt');
  fs.writeFileSync(fichero, `DATABASE_URL_TESTS=${url('declarada_test')}\n`);
  return { YAQU_ENV_FILE: fichero };
}

test('scrum2132: CONTROL — el Prisma de mentira se engancha y carga el `.env` falso al importarse', () => {
  // Sin esto, un gancho que no engancha daría verde a todo lo de abajo.
  const e = escenario({ conEnv: true });
  const dir = temporal('scrum2132-sonda-');
  const sonda = path.join(dir, 'sonda.mjs');
  fs.writeFileSync(sonda, "import '@prisma/client';\nconsole.log(new URL(process.env.DATABASE_URL_TESTS).pathname);\n");
  const { code, salida } = lanzar(e, sonda);
  assert.equal(code, 0, salida);
  assert.match(salida, /^\/del_arbol_test$/m);
});

test('scrum2132: `YAQU_ENV_FILE` gana al `.env` del árbol: la tanda abre la base DECLARADA', () => {
  const e = escenario({ conEnv: true });
  const { code, salida } = lanzar(e, RUNNER, declarar());
  assert.match(salida, /PRISMA-FALSO base=declarada_test/, `🔴 la tanda se abrió contra la base del .env del árbol\n${salida}`);
  assert.equal(code, 0);
});

test('scrum2132: sin nada declarado, el `.env` que carga Prisma no hace aparecer una credencial', () => {
  const { code, salida } = lanzar(escenario({ conEnv: true }), RUNNER);
  assert.doesNotMatch(salida, /PRISMA-FALSO/, '🔴 la tanda siguió con una clave que nadie declaró');
  assert.match(salida, /falta DATABASE_URL_TESTS/);
  assert.equal(code, 2);
});

test('scrum2132: sin `.env` nada cambia: con clave declarada la abre, y sin ella para', () => {
  const e = escenario({ conEnv: false });
  const con = lanzar(e, RUNNER, declarar());
  assert.match(con.salida, /PRISMA-FALSO base=declarada_test/);
  assert.equal(con.code, 0);
  const sin = lanzar(e, RUNNER);
  assert.match(sin.salida, /falta DATABASE_URL_TESTS/);
  assert.equal(sin.code, 2);
});
