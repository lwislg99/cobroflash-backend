// tests/scrum2018-gasto-facturado-servidor-determinista.test.mjs — SCRUM-2018 (S1), la mitad SIN base
//
// La mitad de banco (`scrum2018-gasto-facturado-servidor.test.mjs`) mide las puertas por HTTP; ésta corre SIEMPRE y
// lleva el catálogo de mutaciones (con el banco saltado, las mutaciones saldrían CIEGAS, #3544):
//   ① `gastoIdsDeLasLineas` lee con la regla de «valorado en» (número, o su texto en dígitos), de varias listas.
//   ② `gastosYaFacturados` pregunta SOLO por los de este comercio y con factura; sin ids, CERO consultas.
//   ③ `crearFacturaEmitida`: una línea con un gasto facturado no llega al INSERT; la R1 sí; sin `gastoId`, ni una
//      consulta de más.
//   ④ cada boca de admin traduce el rechazo a 409 `gasto_ya_facturado` junto a su «sin líneas» (menos la R1).
//   ⑤ `POST /quote/create` exige antes de pedir número, y contesta con el texto firmado.
//
// Regla 38: lee el camino de emisión (dist/ y AST); no modifica nada para mirarlo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(path.join(RAIZ, 'tests', 'x.mjs'));
const dominio = () => requiere('../dist/modules/expenses/domain/gastosYaFacturados.js');
const crear = () => requiere('../dist/modules/invoicing/domain/crearFacturaEmitida.js');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/invoicing/domain/crearFacturaEmitida.ts',
    de: '  if (datos.rectifiesId == null) await exigirGastosSinFacturar(tx, datos.merchantId, datos.lines);\n',
    a: '',
    cae: 'SCRUM-2018 · ③ crearFacturaEmitida: un gasto facturado no llega al INSERT; la R1 sí; sin gastoId, cero consultas',
  },
  {
    fichero: 'src/modules/invoicing/domain/crearFacturaEmitida.ts',
    de: '  if (datos.rectifiesId == null) await exigirGastosSinFacturar(tx, datos.merchantId, datos.lines);',
    a: '  await exigirGastosSinFacturar(tx, datos.merchantId, datos.lines);',
    cae: 'SCRUM-2018 · ③ crearFacturaEmitida: un gasto facturado no llega al INSERT; la R1 sí; sin gastoId, cero consultas',
  },
  {
    fichero: 'src/modules/expenses/domain/gastosYaFacturados.ts',
    de: '    where: { merchantId, id: { in: gastoIds }, invoiceId: { not: null } }, // regla 2',
    a: '    where: { id: { in: gastoIds }, invoiceId: { not: null } }, // regla 2',
    cae: 'SCRUM-2018 · ② gastosYaFacturados pregunta solo por los de ESTE comercio y con factura; sin ids, cero consultas',
  },
  {
    fichero: 'src/modules/expenses/domain/gastosYaFacturados.ts',
    de: '    where: { merchantId, id: { in: gastoIds }, invoiceId: { not: null } }, // regla 2',
    a: '    where: { merchantId, id: { in: gastoIds } }, // regla 2',
    cae: 'SCRUM-2018 · ② gastosYaFacturados pregunta solo por los de ESTE comercio y con factura; sin ids, cero consultas',
  },
  {
    fichero: 'src/modules/expenses/domain/gastosYaFacturados.ts',
    de: '  if (gastoIds.length === 0) return [];',
    a: '',
    cae: 'SCRUM-2018 · ② gastosYaFacturados pregunta solo por los de ESTE comercio y con factura; sin ids, cero consultas',
  },
  {
    fichero: 'src/modules/expenses/domain/gastosYaFacturados.ts',
    de: '    for (const linea of lista) {',
    a: '    for (const linea of lista.slice(1)) {',
    cae: 'SCRUM-2018 · ① gastoIdsDeLasLineas lee el gastoId como «valorado en»: número o texto en dígitos, de varias listas',
  },
  {
    fichero: 'src/modules/quotes/app/routes/quotes.routes.ts',
    de: '      await exigirGastosSinFacturar(tx, merchant_id, body.lines, ...(body.tiers ?? []).map((t) => t.lines));\n',
    a: '',
    cae: 'SCRUM-2018 · ⑤ POST /quote/create exige antes de pedir número y contesta el texto firmado',
  },
  {
    fichero: 'src/modules/quotes/app/routes/quotes.routes.ts',
    de: '      await exigirGastosSinFacturar(tx, merchant_id, body.lines, ...(body.tiers ?? []).map((t) => t.lines));',
    a: '      await exigirGastosSinFacturar(tx, merchant_id, body.lines);',
    cae: 'SCRUM-2018 · ⑤ POST /quote/create exige antes de pedir número y contesta el texto firmado',
  },
  {
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: "    if (esErrorGastoYaFacturado(err)) {\n      return res.status(409).json({ error: ERROR_GASTO_YA_FACTURADO, gastoIds: err.gastoIds });\n    }\n",
    a: '',
    cae: 'SCRUM-2018 · ④ cada boca de admin traduce el rechazo a 409 gasto_ya_facturado junto a su «sin líneas» (menos la R1)',
  },
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: "    if (esErrorGastoYaFacturado(e)) return { ok: false, status: 409, error: 'trabajo_algo_ya_facturado' };\n",
    a: '',
    cae: 'SCRUM-2018 · ⑥ la factura del trabajo dice la carrera con su código de siempre; la del parte no puede llevar gastoId',
  },
];

// ── ① ─────────────────────────────────────────────────────────────────────────────────────────
// Se mide por la SUPERFICIE PÚBLICA (`exigirGastosSinFacturar`, `esErrorGastoYaFacturado`): los de dentro no se
// exportan (scrum411) y quedan cubiertos por ella, como en `scrum441-metodo-declarado`.
/** Una base falsa que apunta lo que se le pregunta y contesta como facturados los ids de `facturados`. */
function baseFalsa(facturados = []) {
  const preguntas = [];
  const db = { expense: { findMany: async (args) => { preguntas.push(args); return args.where.id.in.filter((id) => facturados.includes(id)).map((id) => ({ id })); } } };
  return { db, preguntas };
}

test('SCRUM-2018 · ① gastoIdsDeLasLineas lee el gastoId como «valorado en»: número o texto en dígitos, de varias listas', async () => {
  const { exigirGastosSinFacturar } = dominio();
  const { db, preguntas } = baseFalsa();
  await exigirGastosSinFacturar(db, 3,
    [{ gastoId: 9 }, { gastoId: '4' }, { concept: 'sin gasto' }, { gastoId: 'x7' }, { gastoId: 2.5 }, null],
    [{ gastoId: 9 }, { gastoId: 1 }],
    'no es una lista',
    undefined);
  assert.deepEqual(preguntas.map((p) => p.where.id.in), [[1, 4, 9]], 'enteros y dígitos, sin repetir y en orden; lo demás no cuenta');
});

// ── ② ─────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2018 · ② gastosYaFacturados pregunta solo por los de ESTE comercio y con factura; sin ids, cero consultas', async () => {
  const { exigirGastosSinFacturar, esErrorGastoYaFacturado } = dominio();
  const a = baseFalsa([4]);
  await assert.rejects(() => exigirGastosSinFacturar(a.db, 3, [{ gastoId: 4 }, { gastoId: 9 }]),
    (e) => esErrorGastoYaFacturado(e) && JSON.stringify(e.gastoIds) === '[4]', '🔴 no rechaza el facturado, o no dice cuál');
  assert.deepEqual(a.preguntas, [{ where: { merchantId: 3, id: { in: [4, 9] }, invoiceId: { not: null } }, select: { id: true }, orderBy: { id: 'asc' } }],
    '🔴 la pregunta no es «de ESTE comercio, con factura»');
  const b = baseFalsa([4]);
  await exigirGastosSinFacturar(b.db, 3, [{ gastoId: 9 }]);
  assert.equal(b.preguntas.length, 1, 'control: un gasto libre pasa tras UNA consulta');
  const c = baseFalsa([4]);
  await exigirGastosSinFacturar(c.db, 3, [{ concept: 'sin gasto' }], []);
  assert.equal(c.preguntas.length, 0, '🔴 sin ids ha ido a la base');
});

// ── ③ ─────────────────────────────────────────────────────────────────────────────────────────
/** Un `tx` falso: cuenta lo que se le pide. `facturados` son los ids que la base dice que ya tienen factura. */
function txFalso(facturados) {
  const pedido = { expense: 0, create: 0 };
  const tx = {
    expense: { findMany: async ({ where }) => { pedido.expense++; return where.id.in.filter((id) => facturados.includes(id)).map((id) => ({ id })); } },
    customer: { findFirst: async () => null },
    invoice: {
      findFirst: async () => null,
      create: async ({ data }) => { pedido.create++; return { id: 1, ...data }; },
    },
  };
  return { tx, pedido };
}
const CLIENTE = {};
const EMISOR = {};
const datos = (extra) => ({ merchantId: 3, customerId: 5, number: 'F260001', total: '1.00', currency: 'EUR', ...extra });

test('SCRUM-2018 · ③ crearFacturaEmitida: un gasto facturado no llega al INSERT; la R1 sí; sin gastoId, cero consultas', async () => {
  const { crearFacturaEmitida } = crear();
  const { esErrorGastoYaFacturado } = dominio();

  const a = txFalso([4]);
  await assert.rejects(
    () => crearFacturaEmitida(a.tx, CLIENTE, EMISOR, datos({ lines: [{ concept: 'x', gastoId: 4 }, { concept: 'y', gastoId: 9 }] })),
    (e) => esErrorGastoYaFacturado(e) && JSON.stringify(e.gastoIds) === '[4]',
    '🔴 una línea con un gasto ya facturado no se rechaza');
  assert.equal(a.pedido.create, 0, '🔴 el rechazo llegó al INSERT');

  const r1 = txFalso([4]);
  await crearFacturaEmitida(r1.tx, CLIENTE, EMISOR, datos({ type: 'R1', rectifiesId: 77, lines: [{ concept: 'x', gastoId: 4 }] }));
  assert.equal(r1.pedido.create, 1, '🔴 la barrera ha roto la rectificativa');
  assert.equal(r1.pedido.expense, 0, 'la R1 ni pregunta');

  const sin = txFalso([4]);
  await crearFacturaEmitida(sin.tx, CLIENTE, EMISOR, datos({ lines: [{ concept: 'x', qty: 1, price: 1, tax: 0 }] }));
  assert.deepEqual(sin.pedido, { expense: 0, create: 1 }, '🔴 sin gastoId en las líneas ha ido a la base (un viaje más en la reserva)');

  const libre = txFalso([4]);
  await crearFacturaEmitida(libre.tx, CLIENTE, EMISOR, datos({ lines: [{ concept: 'x', gastoId: 9 }] }));
  assert.deepEqual(libre.pedido, { expense: 1, create: 1 }, 'control: con un gasto libre, una consulta y nace');
});

// ── ④ y ⑤, por AST ───────────────────────────────────────────────────────────────────────────
const fuente = (rel) => ts.createSourceFile(rel, fs.readFileSync(path.join(RAIZ, rel), 'utf8'), ts.ScriptTarget.Latest, true);
function catchesCon(sf, marca) {
  const out = [];
  (function w(n) {
    if (ts.isCatchClause(n) && n.block.getText(sf).includes(marca)) out.push(n);
    ts.forEachChild(n, w);
  })(sf);
  return out;
}
const linea = (sf, n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

test('SCRUM-2018 · ④ cada boca de admin traduce el rechazo a 409 gasto_ya_facturado junto a su «sin líneas» (menos la R1)', () => {
  // Los `catch` de admin que traducen `esErrorSinLineas`, uno a uno. La R1 (`POST /:id/rectify`) no: no puede lanzarlo.
  const ESPERADO = {
    'src/modules/system/app/routes/quotesAdmin.routes.ts': 2,
    'src/modules/jobs/app/routes/jobs.routes.ts': 1,
    'src/modules/jobs/app/routes/albaranes.routes.ts': 2,
    'src/modules/system/app/routes/invoicesAdmin.routes.ts': 1,
  };
  const TRADUCE = 'return res.status(409).json({ error: ERROR_GASTO_YA_FACTURADO, gastoIds: err.gastoIds });';
  const fallan = [];
  let vistos = 0;
  for (const [rel, n] of Object.entries(ESPERADO)) {
    const sf = fuente(rel);
    const conSinLineas = catchesCon(sf, 'esErrorSinLineas(err)');
    const conLos2 = conSinLineas.filter((c) => c.block.getText(sf).includes('esErrorGastoYaFacturado(err)') && c.block.getText(sf).includes(TRADUCE));
    vistos += conSinLineas.length;
    if (conLos2.length !== n) fallan.push(`${rel}: ${conLos2.length} de ${n} traducen (catch con «sin líneas» en ${conSinLineas.map((c) => linea(sf, c)).join(', ')})`);
  }
  assert.ok(vistos >= 7, `🔴 CIEGO: solo veo ${vistos} catch con «sin líneas» (son 7 contando la R1)`);
  assert.deepEqual(fallan, []);
});

test('SCRUM-2018 · ⑥ la factura del trabajo dice la carrera con su código de siempre; la del parte no puede llevar gastoId', () => {
  // facturaDelTrabajo ya rechaza en frío el gasto facturado (`trabajo_algo_ya_facturado`); si se cruza dentro de la tx,
  // salta la barrera y debe salir el MISMO código, no un 500. Se mide en el catch que envuelve la tx.
  const rel = 'src/modules/invoicing/domain/facturaDelTrabajo.ts';
  const sf = fuente(rel);
  const delaTx = catchesCon(sf, 'ALGO_YA_FACTURADO_EN_LA_TX');
  assert.equal(delaTx.length, 1, `🔴 CIEGO: espero UN catch de la tx en ${rel} y veo ${delaTx.length}`);
  assert.ok(delaTx[0].block.getText(sf).includes("if (esErrorGastoYaFacturado(e)) return { ok: false, status: 409, error: 'trabajo_algo_ya_facturado' };"),
    '🔴 el rechazo de la barrera sale como 500 en la factura del trabajo');
  // facturaDesdeParte rehace cada línea con claves CERRADAS: sin gastoId la barrera no puede saltar allí.
  const { lineasDelParteParaFactura } = requiere('../dist/modules/invoicing/domain/facturaDesdeParte.js');
  const l = lineasDelParteParaFactura([{ descripcion: 'x', unds: 1, precioUnitario: 10, tipoIva: 21, gastoId: 4 }]);
  assert.deepEqual(Object.keys(l[0]).sort(), ['concept', 'price', 'qty', 'tax'], '🔴 la línea del parte ya deja pasar más claves: hay que traducir la barrera en facturaDesdeParte');
});

test('SCRUM-2018 · ⑤ POST /quote/create exige antes de pedir número y contesta el texto firmado', () => {
  const rel = 'src/modules/quotes/app/routes/quotes.routes.ts';
  const sf = fuente(rel);
  let man = null;
  (function w(n) {
    if (!man && ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'post'
        && ts.isStringLiteral(n.arguments[0] ?? {}) && n.arguments[0].text === '/create') man = n;
    ts.forEachChild(n, w);
  })(sf);
  assert.ok(man, '🔴 CIEGO: no encuentro POST /create');
  const txt = man.getText(sf);
  const exige = txt.indexOf('await exigirGastosSinFacturar(tx, merchant_id, body.lines, ...(body.tiers ?? []).map((t) => t.lines));');
  const numero = txt.indexOf('allocateQuoteNumber(tx');
  assert.ok(exige > 0 && numero > 0 && exige < numero, '🔴 no exige (con lines Y las de cada opción) dentro de la tx y antes de pedir número');
  assert.ok(txt.includes('if (esErrorGastoYaFacturado(err)) {\n      return res.status(409).json({ error: ERROR_GASTO_YA_FACTURADO, message: COPY_GUARDAR_GASTO_YA_FACTURADO, gastoIds: err.gastoIds });'),
    '🔴 el catch no contesta el 409 con el texto firmado');
  assert.equal(dominio().COPY_GUARDAR_GASTO_YA_FACTURADO,
    'No se puede guardar: este gasto ya está facturado. Quítalo del presupuesto para no cobrarlo dos veces.', '🔴 el texto no es el firmado');
});
