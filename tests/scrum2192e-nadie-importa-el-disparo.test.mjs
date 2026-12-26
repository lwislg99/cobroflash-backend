// tests/scrum2192e-nadie-importa-el-disparo.test.mjs — SCRUM-2192e
//
// EL ENVÍO EN PRUEBAS SE DISPARA A MANO, con `scripts/remision-pruebas-un-nif.mjs`. Hoy nada de `src/` llega a
// `sif.disparo.ts`: ni una ruta, ni un cron, ni un arranque. Hasta aquí eso era una frase en un comentario de
// scrum1127, que mira a otro fichero; si alguien lo cablease, ninguna prueba caería.
//
// Se lee por AST, no por texto: un comentario que nombra el fichero no cuenta, y un `import()` en marcha sí.
// Cablearlo es camino de emisión (regla 40): este rojo se resuelve con el GO escrito del fundador, no aquí.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // un import normal, en el arranque del servidor
    fichero: 'src/index.ts',
    de: "import { app } from './app';",
    a: "import { app } from './app';\nimport './modules/fiscal/verifactu/sif.disparo';",
    cae: 'SCRUM-2192e · 🔴 nada de src/ llega al disparo del envío',
  },
  { // uno en marcha, en el cron, que mirar solo los `import … from` no vería
    fichero: 'src/core/cron/cron.ts',
    de: "import cron from 'node-cron';",
    a: "import cron from 'node-cron';\nvoid (() => import('../../modules/fiscal/verifactu/sif.disparo'));",
    cae: 'SCRUM-2192e · 🔴 nada de src/ llega al disparo del envío',
  },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const V = 'src/modules/fiscal/verifactu/';

/** ¿Alguna cadena de este código nombra el módulo? Vale import, export…from, require, import() y lanzar el guion. */
function nombra(fuente, modulo) {
  const sf = ts.createSourceFile('x.ts', fuente, ts.ScriptTarget.Latest, true);
  const patron = new RegExp(`(^|[\\\\/])${modulo.replace(/\./g, '\\.')}(\\.[cm]?[jt]s)?$`);
  let si = false;
  const visita = (n) => {
    if ((ts.isStringLiteralLike(n) || ts.isTemplateTail(n)) && patron.test(n.text)) si = true;
    ts.forEachChild(n, visita);
  };
  visita(sf);
  return si;
}

function codigoDeSrc() {
  const out = [];
  const recorrer = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) recorrer(p);
      else if (/\.[cm]?[jt]sx?$/.test(e.name)) out.push([path.relative(RAIZ, p).replace(/\\/g, '/'), fs.readFileSync(p, 'utf8')]);
    }
  };
  recorrer(path.join(RAIZ, 'src'));
  return out;
}

test('SCRUM-2192e · CONTROL · el detector ve las cinco formas de llegar, y no un comentario ni un nombre parecido', () => {
  for (const f of [
    "import { dispararUnNif } from './sif.disparo';",
    "export * from '../verifactu/sif.disparo.js';",
    "const m = require('./sif.disparo');",
    "await import('../fiscal/verifactu/sif.disparo');",
    'await import(`${base}/sif.disparo`);',
  ]) assert.equal(nombra(f, 'sif.disparo'), true, `🔴 CIEGO: no ve ${f}`);
  for (const f of [
    "// import { dispararUnNif } from './sif.disparo';",
    "import { x } from './sif.disparos';",
    "import { x } from './otrosif.disparo';",
  ]) assert.equal(nombra(f, 'sif.disparo'), false, `🔴 acusa de más: ${f}`);
});

test('SCRUM-2192e · 🔴 nada de src/ llega al disparo del envío', () => {
  const codigo = codigoDeSrc();
  assert.ok(codigo.length > 100, `CIEGO: solo vi ${codigo.length} ficheros en src/`);
  assert.ok(codigo.some(([f]) => f === `${V}sif.disparo.ts`), 'CIEGO: el disparo ya no está donde esta prueba lo busca');
  // El mismo detector, sobre el árbol real, sí ve a quien hoy usa el envío: el propio disparo.
  const usan = (m) => codigo.filter(([, s]) => nombra(s, m)).map(([f]) => f).sort();
  assert.ok(usan('sif.envio').includes(`${V}sif.disparo.ts`), 'CIEGO: el detector no ve que el disparo usa el envío');

  assert.deepEqual([...usan('sif.disparo'), ...usan('remision-pruebas-un-nif')], [],
    '🔴 algo de src/ llega al disparo del envío a la AEAT. Dispararlo desde el servidor es camino de emisión '
    + '(regla 40): hace falta el GO escrito del fundador ANTES de cambiar esta prueba.');
});
