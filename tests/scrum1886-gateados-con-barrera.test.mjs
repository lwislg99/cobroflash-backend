// tests/scrum1886-gateados-con-barrera.test.mjs — SCRUM-1886 (carril S1, del equipo J, 30-nov-2026)
//
// 🔴 EL DEFECTO: cuatro tests gateados del operario (scrum1662-que-hay-que-hacer, 1706, 1707, 1744) se
// activaban con `QA_DB_TEST=1` SIN importar `tests/_staging-db.mjs`. En la tanda real dieron «DATABASE_URL
// not found» (nadie les fijaba la base de pruebas) y, peor, no tenían la barrera anti-producción: con una
// `DATABASE_URL` de producción en el entorno habrían creado y borrado merchants ALLÍ. Es la familia
// fail-closed: «no pude comprobar que es staging» tiene que ser «no corro», nunca «corro donde caiga».
//
// LA REGLA: todo test cuyo CÓDIGO lee un gate de BD (`process.env.QA_DB_TEST`, `A55_DB_TEST` o
// `BOT_SUITE_TEST`) importa `./_staging-db.mjs` ANTES de cualquier import que no sea un módulo `node:`.
// La barrera fija `DATABASE_URL` y aborta contra lo desconocido; un `dist/` o un cliente de Prisma
// importado antes nacería con la URL que hubiera (el porqué del orden, en la cabecera de `_staging-db.mjs`).
//
// Se mide por AST, no por texto (A23 ⑤): dos tests (`scrum1599f`, `scrum754`) escriben
// `process.env.QA_DB_TEST` dentro de cadenas que son fixtures, y no son gateados.
// Sin gate: ni BD, ni red, ni `dist/`. Lee `tests/*.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ts = createRequire(path.join(RAIZ, 'package.json'))('typescript');
const GATES = new Set(['QA_DB_TEST', 'A55_DB_TEST', 'BOT_SUITE_TEST']);
const BARRERA = './_staging-db.mjs';

/** ¿El código (no una cadena ni un comentario) lee `process.env.<gate>`? */
function leeUnGate(sf) {
  let lee = false;
  const ver = (n) => {
    if (ts.isPropertyAccessExpression(n) && GATES.has(n.name.text) && ts.isPropertyAccessExpression(n.expression)
      && n.expression.name.text === 'env' && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'process') lee = true;
    if (!lee) ts.forEachChild(n, ver);
  };
  ver(sf);
  return lee;
}

/** null si cumple; si no, el motivo. */
function juzgar(nombre, fuente) {
  const sf = ts.createSourceFile(nombre, fuente, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  if (!leeUnGate(sf)) return { gateado: false, motivo: null };
  const imports = sf.statements.filter(ts.isImportDeclaration).map((d) => d.moduleSpecifier.text);
  const i = imports.indexOf(BARRERA);
  if (i < 0) return { gateado: true, motivo: `lee un gate de BD y no importa ${BARRERA}` };
  const antes = imports.slice(0, i).filter((m) => !m.startsWith('node:'));
  if (antes.length) return { gateado: true, motivo: `importa ${BARRERA} DESPUÉS de ${antes.join(', ')}` };
  return { gateado: true, motivo: null };
}

// ── Autoprueba: el detector distingue las cuatro formas (si se rompe, cae aquí antes que en el árbol) ──
test('SCRUM-1886 · autoprueba: gate leído sin barrera → sale; con barrera primera → cumple', () => {
  const sin = "import test from 'node:test';\nconst ENABLED = process.env.QA_DB_TEST === '1';\n";
  const con = "import './_staging-db.mjs';\nimport test from 'node:test';\nconst ENABLED = process.env.A55_DB_TEST === '1';\n";
  assert.deepEqual(juzgar('sin.test.mjs', sin), { gateado: true, motivo: `lee un gate de BD y no importa ${BARRERA}` });
  assert.deepEqual(juzgar('con.test.mjs', con), { gateado: true, motivo: null });
});

test('SCRUM-1886 · autoprueba: la barrera detrás de un `dist/` sale; detrás de módulos `node:` cumple', () => {
  const tarde = "import { x } from '../dist/app.js';\nimport './_staging-db.mjs';\nif (process.env.BOT_SUITE_TEST) x();\n";
  const trasNode = "import test from 'node:test';\nimport './_staging-db.mjs';\nif (process.env.QA_DB_TEST) test('a', () => {});\n";
  assert.deepEqual(juzgar('tarde.test.mjs', tarde), { gateado: true, motivo: `importa ${BARRERA} DESPUÉS de ../dist/app.js` });
  assert.deepEqual(juzgar('trasNode.test.mjs', trasNode), { gateado: true, motivo: null });
});

test('SCRUM-1886 · autoprueba: el gate dentro de una cadena (fixture) o de un comentario no hace gateado', () => {
  const fixture = "const F = `const ENABLED = process.env.QA_DB_TEST === '1';`;\n// process.env.QA_DB_TEST\n";
  assert.deepEqual(juzgar('fixture.test.mjs', fixture), { gateado: false, motivo: null });
});

test('SCRUM-1886 · 🔴 en el árbol: todo test que lee un gate de BD importa la barrera anti-producción antes que nada', () => {
  const ficheros = fs.readdirSync(path.join(RAIZ, 'tests')).filter((f) => f.endsWith('.test.mjs')).sort();
  const gateados = [];
  const fallos = [];
  for (const f of ficheros) {
    const r = juzgar(f, fs.readFileSync(path.join(RAIZ, 'tests', f), 'utf8'));
    if (!r.gateado) continue;
    gateados.push(f);
    if (r.motivo) fallos.push(`tests/${f}: ${r.motivo}`);
  }
  // SUELO (A3/A21): «no encontré gateados» es «no pude mirar», no verde. Población y canario.
  assert.ok(ficheros.length > 1000, `CIEGO: sólo ${ficheros.length} tests leídos en tests/`);
  assert.ok(gateados.includes('scrum1014-sitios-del-cliente.test.mjs'),
    `CIEGO: el canario (scrum1014, gateado por QA_DB_TEST con su barrera) no sale como gateado; gateados: ${gateados.length}`);
  assert.ok(gateados.length >= 50, `CIEGO: sólo ${gateados.length} gateados de ${ficheros.length}; el detector se ha descarrilado`);
  assert.deepEqual(fallos, [],
    `🔴 ${fallos.length} test(s) leen un gate de BD (QA_DB_TEST / A55_DB_TEST / BOT_SUITE_TEST) sin la barrera `
    + `anti-producción delante (población: ${gateados.length} gateados de ${ficheros.length} tests). Pon `
    + `\`import './_staging-db.mjs';\` como PRIMER import: fija la base de pruebas y aborta contra producción. `
    + 'No hay lista de excepciones: un gateado sin barrera puede crear y borrar merchants donde caiga.');
});
