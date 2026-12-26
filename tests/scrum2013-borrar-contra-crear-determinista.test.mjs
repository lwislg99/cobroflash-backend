// tests/scrum2013-borrar-contra-crear-determinista.test.mjs — SCRUM-2013 (carril S1) · la mitad que corre SIEMPRE
//
// La carrera de verdad (dos transacciones, el motor) está en `scrum2013-borrar-contra-crear.test.mjs`, con banco.
// Aquí, sin base:
//   ① el CENSO CERRADO de los sitios que crean una fila de las cinco tablas hijas (parte, albarán, gasto,
//     presupuesto, foto), por AST sobre `src/`. Cada uno está clasificado; uno nuevo sin clasificar es rojo.
//     Los que cuelgan un hijo de un trabajo toman el cerrojo DENTRO de su transacción y ANTES del create;
//   ② el cerrojo: la sentencia exacta (FOR KEY SHARE, con el comercio) y que una fila que no está lanza;
//   ③ cada ruta traduce «el trabajo ya no está» a SU 404 de siempre (ningún texto nuevo).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TABLAS = ['parteTrabajo', 'albaran', 'expense', 'attachment', 'quote'];
const CERROJOS = new Set(['bloquearTrabajoParaHijo', 'bloquearTrabajoParaHijoDelGasto']);

// Lo que me tumba (meta-guard, SCRUM-1387). Cada mutación quita UNA pieza del arreglo y compila.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El parte vuelve a nacer sin el cerrojo del trabajo.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: '      if (jobId !== null) await bloquearTrabajoParaHijo(tx, jobId, req.merchantId!);\n',
    a: '\n',
    cae: 'SCRUM-2013 · ① cada sitio que cuelga un hijo de un trabajo toma el cerrojo del trabajo DENTRO de su transacción y ANTES del create',
  },
  {
    // El albarán, igual.
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: '      await bloquearTrabajoParaHijo(tx, job.id, req.merchantId!);\n\n      // SCRUM-1695 · el parte elegido.',
    a: '\n      // SCRUM-1695 · el parte elegido.',
    cae: 'SCRUM-2013 · ① cada sitio que cuelga un hijo de un trabajo toma el cerrojo del trabajo DENTRO de su transacción y ANTES del create',
  },
  {
    // La foto del trabajo, igual.
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: '      await bloquearTrabajoParaHijo(tx, job.id, req.merchantId!);\n      const creada = await tx.attachment.create({',
    a: '      const creada = await tx.attachment.create({',
    cae: 'SCRUM-2013 · ① cada sitio que cuelga un hijo de un trabajo toma el cerrojo del trabajo DENTRO de su transacción y ANTES del create',
  },
  {
    // El presupuesto adicional, igual.
    fichero: 'src/modules/quotes/app/routes/quotes.routes.ts',
    de: '      if (jobIdDelAdicional !== null) await bloquearTrabajoParaHijo(tx, jobIdDelAdicional, merchant_id);\n',
    a: '\n',
    cae: 'SCRUM-2013 · ① cada sitio que cuelga un hijo de un trabajo toma el cerrojo del trabajo DENTRO de su transacción y ANTES del create',
  },
  {
    // El gasto con trabajo, igual.
    fichero: 'src/modules/expenses/domain/expenses.service.ts',
    de: '    if (data.jobId != null) await bloquearTrabajoParaHijoDelGasto(tx, data.jobId, merchantId);\n    return tx.expense.create({',
    a: '    return tx.expense.create({',
    cae: 'SCRUM-2013 · ① cada sitio que cuelga un hijo de un trabajo toma el cerrojo del trabajo DENTRO de su transacción y ANTES del create',
  },
  {
    // Enlazar un gasto a un trabajo (PUT), igual.
    fichero: 'src/modules/expenses/domain/expenses.service.ts',
    de: '    if (data.jobId != null) await bloquearTrabajoParaHijoDelGasto(tx, data.jobId, merchantId);\n    return tx.expense.update({',
    a: '    return tx.expense.update({',
    cae: 'SCRUM-2013 · ① enlazar un gasto a un trabajo (updateExpense) toma el mismo cerrojo antes del update',
  },
  {
    // Un cerrojo cuyo resultado no se mira no frena nada: el creador seguiría sobre un trabajo borrado.
    fichero: 'src/modules/jobs/domain/cerrojoDelTrabajo.ts',
    de: '  if (filas.length !== 1) throw new TrabajoDesaparecidoError(jobId);\n',
    a: '\n',
    cae: 'SCRUM-2013 · ② el cerrojo: FOR KEY SHARE sobre ESTE trabajo y con su comercio; sin fila, lanza TrabajoDesaparecidoError',
  },
  {
    // Sin el modo de cerrojo, es un SELECT que no espera a nadie.
    fichero: 'src/modules/jobs/domain/cerrojoDelTrabajo.ts',
    de: 'AND "merchant_id" = ${merchantId} FOR KEY SHARE`',
    a: 'AND "merchant_id" = ${merchantId}`',
    cae: 'SCRUM-2013 · ② el cerrojo: FOR KEY SHARE sobre ESTE trabajo y con su comercio; sin fila, lanza TrabajoDesaparecidoError',
  },
  {
    // Sin el comercio, el trabajo de otro comercio «existe» (regla 2).
    fichero: 'src/modules/jobs/domain/cerrojoDelTrabajo.ts',
    de: 'WHERE "id" = ${jobId} AND "merchant_id" = ${merchantId} FOR KEY SHARE`',
    a: 'WHERE "id" = ${jobId} FOR KEY SHARE`',
    cae: 'SCRUM-2013 · ② el cerrojo: FOR KEY SHARE sobre ESTE trabajo y con su comercio; sin fila, lanza TrabajoDesaparecidoError',
  },
  {
    // La ruta deja escapar el error: un 500 donde había un 404.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: "    if (err instanceof TrabajoDesaparecidoError) return res.status(404).json({ error: 'job_not_found' });\n    console.error('[POST /admin/partes]'",
    a: "    console.error('[POST /admin/partes]'",
    cae: 'SCRUM-2013 · ③ cada ruta con cerrojo traduce TrabajoDesaparecidoError a su 404 de siempre, sin texto nuevo',
  },
];

// ── ① EL CENSO CERRADO ─────────────────────────────────────────────────────────────────────────────────
// clave = `<fichero>::<manejador>::<tabla>`. `cerrojo` = cuelga el hijo de un trabajo y DEBE tomar el cerrojo.
// Las excepciones, con su motivo al lado (A23 nº14):
const CENSO = {
  'src/modules/jobs/app/routes/partes.routes.ts::POST /::parteTrabajo': 'cerrojo',
  'src/modules/jobs/app/routes/jobs.routes.ts::POST /:id/albaranes::albaran': 'cerrojo',
  'src/modules/jobs/app/routes/jobs.routes.ts::POST /:id/fotos::attachment': 'cerrojo',
  'src/modules/quotes/app/routes/quotes.routes.ts::POST /create::quote': 'cerrojo',
  'src/modules/expenses/domain/expenses.service.ts::function createExpense::expense': 'cerrojo',
  // Regla 40: es una boca de emisión (llama a `emitInvoice`). Se lee, no se modifica. Ver SCRUM-2013.md. Y no
  // abre la carrera: cuelga de `albaran.jobId`, y ese albarán ya es hijo del trabajo (el borrado: 409).
  'src/modules/jobs/app/routes/albaranes.routes.ts::POST /:id/convertir-en-factura::quote': 'emision',
  // El ORIGEN ya es hijo del mismo trabajo (el albarán que se duplica, el presupuesto que se revisa): mientras
  // exista, el borrado contesta 409 y no hay carrera que cerrar.
  'src/modules/jobs/app/routes/albaranes.routes.ts::POST /:id/duplicar::albaran': 'hereda',
  'src/modules/system/quoteAdmin.ts::function crearRevisionDeQuote::quote': 'hereda',
  // No cuelgan de un trabajo (otra entidad o sin `jobId`).
  'src/modules/jobs/app/routes/albaranes.routes.ts::POST /:id/fotos::attachment': 'no-trabajo',
  'src/modules/jobs/app/routes/partes.routes.ts::POST /:id/fotos::attachment': 'no-trabajo',
  'src/modules/maintenance/domain/maintenance.service.ts::function runMaintenanceProposals::quote': 'no-trabajo',
  'src/modules/quoteRequests/domain/attachment.service.ts::function saveQuoteRequestPhoto::attachment': 'no-trabajo',
  'src/modules/quotes/app/routes/fotosDelPresupuesto.routes.ts::POST /:id/fotos::attachment': 'no-trabajo',
  'src/modules/system/customerAdmin.ts::function subirDocumento::attachment': 'no-trabajo',
};

function leerAst(rel) {
  return ts.createSourceFile(rel, fs.readFileSync(path.join(RAIZ, rel), 'utf8'), ts.ScriptTarget.Latest, true);
}

/** Cada `<x>.<tabla>.create|createMany|upsert(` de las cinco tablas, con su manejador y su contexto. */
function sitiosDeCreacion() {
  const ficheros = execFileSync('git', ['ls-files', 'src'], { cwd: RAIZ, encoding: 'utf8' })
    .split(/\r?\n/).filter((f) => f.endsWith('.ts'));
  const sitios = [];
  for (const rel of ficheros) {
    const sf = leerAst(rel);
    const visitar = (n) => {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)
          && ['create', 'createMany', 'upsert'].includes(n.expression.name.text)
          && ts.isPropertyAccessExpression(n.expression.expression)
          && TABLAS.includes(n.expression.expression.name.text)) {
        let p = n; let manejador = null; let etiqueta = null;
        while (p.parent) {
          const q = p.parent;
          if (ts.isCallExpression(q) && ts.isPropertyAccessExpression(q.expression)
              && /^(get|post|put|patch|delete)$/.test(q.expression.name.text)
              && q.arguments.length && ts.isStringLiteral(q.arguments[0])) {
            manejador = q; etiqueta = `${q.expression.name.text.toUpperCase()} ${q.arguments[0].text}`; break;
          }
          if (ts.isFunctionDeclaration(q) && q.name && ts.isSourceFile(q.parent)) {
            manejador = q; etiqueta = `function ${q.name.text}`; break;
          }
          p = q;
        }
        sitios.push({ rel, sf, nodo: n, manejador, clave: `${rel}::${etiqueta}::${n.expression.expression.name.text}` });
      }
      ts.forEachChild(n, visitar);
    };
    visitar(sf);
  }
  return sitios;
}

/** La función-callback de `$transaction(` que envuelve a `nodo`, o null. */
function callbackDeTransaccion(nodo) {
  let p = nodo;
  while (p.parent) {
    const q = p.parent;
    if ((ts.isArrowFunction(p) || ts.isFunctionExpression(p)) && ts.isCallExpression(q)
        && ts.isPropertyAccessExpression(q.expression) && q.expression.name.text === '$transaction'
        && q.arguments[0] === p) return p;
    p = q;
  }
  return null;
}

/** ¿Hay una LLAMADA a un cerrojo dentro de `raiz` que empiece antes que `antesDe`? */
function cerrojoAntes(raiz, antesDe) {
  let si = false;
  (function w(x) {
    if (ts.isCallExpression(x) && ts.isIdentifier(x.expression) && CERROJOS.has(x.expression.text)
        && x.getStart() < antesDe.getStart()) si = true;
    ts.forEachChild(x, w);
  })(raiz);
  return si;
}

test('SCRUM-2013 · ① el censo de creadores de las cinco tablas hijas es CERRADO: cada sitio está clasificado, y la población es la de hoy', () => {
  const sitios = sitiosDeCreacion();
  // Suelo: el instrumento ve lo que sabemos que está (14 sitios el 15-dic-2026). Un cero no es «limpio».
  assert.ok(sitios.length >= 10, `🔴 CIEGO: el censo solo ve ${sitios.length} sitios de creación`);
  const vistos = sitios.map((s) => s.clave).sort();
  const sinClasificar = vistos.filter((c) => !(c in CENSO));
  assert.deepEqual(sinClasificar, [],
    '🔴 hay un creador NUEVO de parte/albarán/gasto/presupuesto/foto sin clasificar: si cuelga el hijo de un trabajo, '
    + 'toma `bloquearTrabajoParaHijo` en su transacción (SCRUM-2013); si no, se añade aquí con su motivo');
  const desaparecidos = Object.keys(CENSO).filter((c) => !vistos.includes(c)).sort();
  assert.deepEqual(desaparecidos, [], '🔴 un sitio del censo ya no existe con esa clave: se mueve aquí con él, no se borra a ciegas');
});

test('SCRUM-2013 · ① cada sitio que cuelga un hijo de un trabajo toma el cerrojo del trabajo DENTRO de su transacción y ANTES del create', () => {
  const conCerrojo = sitiosDeCreacion().filter((s) => CENSO[s.clave] === 'cerrojo');
  assert.equal(conCerrojo.length, 5, `🔴 CIEGO: esperaba 5 creadores con cerrojo y veo ${conCerrojo.length}`);
  const fallan = [];
  for (const s of conCerrojo) {
    const cb = callbackDeTransaccion(s.nodo);
    if (!cb) { fallan.push(`${s.clave}: el create no está dentro de una $transaction`); continue; }
    if (!cerrojoAntes(cb, s.nodo)) fallan.push(`${s.clave}: no toma el cerrojo antes del create`);
  }
  assert.deepEqual(fallan, []);
});

test('SCRUM-2013 · ① enlazar un gasto a un trabajo (updateExpense) toma el mismo cerrojo antes del update', () => {
  const sf = leerAst('src/modules/expenses/domain/expenses.service.ts');
  let update = null;
  (function w(x) {
    if (ts.isFunctionDeclaration(x) && x.name?.text === 'updateExpense') {
      (function v(y) {
        if (ts.isCallExpression(y) && ts.isPropertyAccessExpression(y.expression) && y.expression.name.text === 'update'
            && ts.isPropertyAccessExpression(y.expression.expression) && y.expression.expression.name.text === 'expense') update = y;
        ts.forEachChild(y, v);
      })(x);
    }
    ts.forEachChild(x, w);
  })(sf);
  assert.ok(update, '🔴 CIEGO: no encuentro el `expense.update` de updateExpense');
  const cb = callbackDeTransaccion(update);
  assert.ok(cb, '🔴 el update del gasto no va dentro de una $transaction');
  assert.ok(cerrojoAntes(cb, update), '🔴 enlazar un gasto a un trabajo no toma el cerrojo del trabajo antes del update');
});

test('SCRUM-2013 · ② el cerrojo: FOR KEY SHARE sobre ESTE trabajo y con su comercio; sin fila, lanza TrabajoDesaparecidoError', async () => {
  const { bloquearTrabajoParaHijo, TrabajoDesaparecidoError } = await import('../dist/modules/jobs/domain/cerrojoDelTrabajo.js');
  const pedidas = [];
  const tx = (filas) => ({ $queryRaw: async (sql) => { pedidas.push(sql); return filas; } });

  await bloquearTrabajoParaHijo(tx([{ id: 7 }]), 7, 3); // con fila: sigue
  const sql = pedidas[0];
  const texto = sql.strings.join('?').replace(/\s+/g, ' ').trim();
  assert.equal(texto, 'SELECT "id" FROM "jobs" WHERE "id" = ? AND "merchant_id" = ? FOR KEY SHARE');
  assert.deepEqual(sql.values, [7, 3], '🔴 el cerrojo no va sobre ESTE trabajo con SU comercio');

  await assert.rejects(() => bloquearTrabajoParaHijo(tx([]), 7, 3), (e) => e instanceof TrabajoDesaparecidoError && e.jobId === 7,
    '🔴 sin fila (borrado, o de otro comercio) el creador sigue adelante');
});

test('SCRUM-2013 · ③ cada ruta con cerrojo traduce TrabajoDesaparecidoError a su 404 de siempre, sin texto nuevo', () => {
  // El cuerpo de cada 404 es el que la MISMA ruta ya contesta cuando el trabajo no existe (sin `message`). En
  // `/quote/create` las dos salidas comparten UN sitio (`trabajoDelAdicionalNoExiste`): es la misma respuesta, y
  // `scrum275` la cuenta una vez.
  const esperado = [
    ['src/modules/jobs/app/routes/partes.routes.ts', 'POST /', "return res.status(404).json({ error: 'job_not_found' });"],
    ['src/modules/jobs/app/routes/jobs.routes.ts', 'POST /:id/albaranes', "return res.status(404).json({ error: 'not_found' });"],
    ['src/modules/jobs/app/routes/jobs.routes.ts', 'POST /:id/fotos', "return res.status(404).json({ error: 'not_found' });"],
    ['src/modules/quotes/app/routes/quotes.routes.ts', 'POST /create', 'return trabajoDelAdicionalNoExiste(res);'],
  ];
  const q = leerAst('src/modules/quotes/app/routes/quotes.routes.ts');
  let compartida = null;
  ts.forEachChild(q, (n) => { if (ts.isFunctionDeclaration(n) && n.name?.text === 'trabajoDelAdicionalNoExiste') compartida = n.body.getText(q).replace(/\s+/g, ' '); });
  assert.equal(compartida, "{ return res.status(404).json({ error: 'job_not_found' }); }", '🔴 el «no existe» del adicional no es el 404 `job_not_found` de siempre');
  const fallan = [];
  for (const [rel, etiqueta, cuerpo] of esperado) {
    const sf = leerAst(rel);
    let man = null;
    (function w(x) {
      if (!man && ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression)
          && `${x.expression.name.text.toUpperCase()} ${ts.isStringLiteral(x.arguments[0] ?? {}) ? x.arguments[0].text : ''}` === etiqueta) man = x;
      ts.forEachChild(x, w);
    })(sf);
    if (!man) { fallan.push(`${rel} ${etiqueta}: CIEGO, no encuentro el manejador`); continue; }
    let traduce = false;
    (function w(x) {
      if (ts.isCatchClause(x)) {
        (function v(y) {
          if (ts.isIfStatement(y) && /instanceof TrabajoDesaparecidoError/.test(y.expression.getText(sf))
              && y.thenStatement.getText(sf).replace(/\s+/g, ' ') === cuerpo) traduce = true;
          ts.forEachChild(y, v);
        })(x);
      }
      ts.forEachChild(x, w);
    })(man);
    if (!traduce) fallan.push(`${rel} ${etiqueta}: no traduce TrabajoDesaparecidoError a 404 ${cuerpo}`);
  }
  assert.deepEqual(fallan, []);
});
