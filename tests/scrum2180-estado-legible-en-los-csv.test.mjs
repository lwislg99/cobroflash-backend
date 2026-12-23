// tests/scrum2180-estado-legible-en-los-csv.test.mjs — SCRUM-2180
//
// La columna «Estado» de facturas, cobros, trabajos y presupuestos sacaba la clave guardada («paid»,
// «pendiente_agendar»). Tiene que decir lo que dice la pantalla.
//
// La referencia NO está escrita aquí: se saca de las piezas del panel (`api.js`), ejecutándolas. Las
// claves de cada pieza se leen de su código (AST), para que un estado nuevo en la pantalla también cuente.
// Datos de juguete: `dist/` real con las consultas de Prisma dobladas. Sin base de datos.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (r) => fs.readFileSync(path.join(RAIZ, r), 'utf8');

const { prisma } = await import('../dist/core/db/prisma.js');
const exportData = await import('../dist/modules/exports/domain/exportData.js');
const { trocearCsv } = await import('../dist/core/csv/csv.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // La factura vuelve a sacar la clave.
    fichero: 'src/modules/exports/domain/exportData.ts', de: 'rotuloDeEstado(ROTULOS_FACTURA, inv.status)', a: 'inv.status',
    cae: 'SCRUM-2180 · ① facturas.csv dice el estado como la lista de Facturas',
  },
  {
    fichero: 'src/modules/exports/domain/exportData.ts', de: 'rotuloDeEstado(ROTULOS_COBRO, ch.status)', a: 'ch.status',
    cae: 'SCRUM-2180 · ② cobros.csv dice el estado con los rótulos que ya existen para un cobro',
  },
  {
    fichero: 'src/modules/exports/domain/exportData.ts', de: 'rotuloDeEstado(ROTULOS_TRABAJO, j.status)', a: 'j.status',
    cae: 'SCRUM-2180 · ③ trabajos.csv dice el estado como la lista de Trabajos',
  },
  {
    fichero: 'src/modules/exports/domain/exportData.ts', de: 'rotuloDeEstado(ROTULOS_PRESUPUESTO, q.status)', a: 'q.status',
    cae: 'SCRUM-2180 · ④ presupuestos.csv dice el estado como la lista de Presupuestos',
  },
  { // Lo que no se conoce se queda en blanco.
    fichero: 'src/modules/exports/domain/rotulosDeEstado.ts', de: '?? guardado', a: "?? ''",
    cae: 'SCRUM-2180 · ⑤ un estado desconocido sale tal cual, nunca vacío',
  },
  { // El servidor se separa de la pantalla en un rótulo.
    fichero: 'src/modules/exports/domain/rotulosDeEstado.ts', de: "agendado: 'Por hacer'", a: "agendado: 'Agendado'",
    cae: 'SCRUM-2180 · ⑥ los mapas del servidor y las piezas de la pantalla tienen las mismas claves y rótulos',
  },
  { // O es la pantalla la que cambia y el servidor no se entera.
    fichero: 'public/dashboard/js/api.js', de: "label: 'VENCIDA'", a: "label: 'CADUCADA'",
    cae: 'SCRUM-2180 · ⑥ los mapas del servidor y las piezas de la pantalla tienen las mismas claves y rótulos',
  },
];

// ── La pantalla ──────────────────────────────────────────────────────────────────────────────
const API = leer('public/dashboard/js/api.js');
const astApi = ts.createSourceFile('api.js', API, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);

/** `{clave: rótulo}` de una pieza del panel: las claves, de su objeto `M`; el rótulo, ejecutándola. */
function deLaPantalla(nombre) {
  const fn = astApi.statements.find((n) => ts.isFunctionDeclaration(n) && n.name?.text === nombre);
  assert.ok(fn, `🔴 CIEGO: api.js ya no declara ${nombre}`);
  let mapa = null;
  const mirar = (n) => {
    if (ts.isVariableDeclaration(n) && n.name.getText() === 'M' && ts.isObjectLiteralExpression(n.initializer)) mapa = n.initializer;
    ts.forEachChild(n, mirar);
  };
  mirar(fn);
  assert.ok(mapa, `🔴 CIEGO: ${nombre} ya no lleva su mapa M`);
  const pieza = new Function(`${fn.getText()}; return ${nombre};`)();
  const claves = mapa.properties.map((p) => p.name.text);
  assert.ok(claves.length >= 4, `🔴 CIEGO: ${nombre} solo da ${claves.length} claves`);
  return Object.fromEntries(claves.map((k) => [k, pieza(k).label]));
}
const FACTURA = deLaPantalla('invoiceStatusMeta');
const PRESUPUESTO = deLaPantalla('quoteStatusMeta');
const TRABAJO = deLaPantalla('jobStatusMeta');

/** ¿Este literal exacto está en el CÓDIGO del fichero? (en un comentario no cuenta) */
function hayLiteral(ruta, texto) {
  const ast = ts.createSourceFile(ruta, leer(ruta), ts.ScriptTarget.Latest, true);
  let hay = false;
  const mirar = (n) => { if (ts.isStringLiteralLike(n) && n.text === texto) hay = true; ts.forEachChild(n, mirar); };
  mirar(ast);
  return hay;
}
// Un cobro no tiene píldora propia en el panel. `quoteStatusMeta` traduce los tres que la lista de
// Presupuestos recibe DEL COBRO (`quoteAdmin.ts`); los otros dos son literales ya en producción.
const COBRO = {
  paid: PRESUPUESTO.paid, pending: PRESUPUESTO.pending, expired: PRESUPUESTO.expired,
  cancelled: 'Cobro cancelado', failed: 'Pago fallido',
};

// ── El banco ─────────────────────────────────────────────────────────────────────────────────
const MIO = 77; // no es el 1: el 1 es el demo
const DIA = new Date('2026-07-15T10:00:00Z');
const RANGO = { from: null, to: null };
const CLIENTE = { name: 'Cliente de juguete', email: 'c@juguete.test', phone: '34000000001' };

const factura = (status, i) => ({ id: i, merchantId: MIO, customerId: 5, number: `F-${i}`, createdAt: DIA, customer: CLIENTE,
  lines: [], total: '121.00', currency: 'EUR', status, paidAt: null, vfHash: null });
const cobro = (status, i) => ({ id: i, merchantId: MIO, customerId: 5, createdAt: DIA, customer: CLIENTE, concept: 'Señal',
  amount: '50.00', currency: 'EUR', method: 'transfer', status, paidAt: null, events: [], reference: null });
const trabajo = (status, i) => ({ id: i, merchantId: MIO, customerId: 5, titulo: 'Obra', status, operarioId: null,
  scheduledAt: DIA, totalAceptado: '100.00', totalCobrado: '40.00', createdAt: DIA });
const presupuesto = (status, i) => ({ id: i, merchantId: MIO, customerId: 5, createdAt: DIA, customer: CLIENTE, total: '100.00',
  currency: 'EUR', status, acceptedAt: null, paymentTerms: null });

/** Lo que sale en cada fila, SIN la celda «Estado»: lo que este cambio no puede mover. */
const RESTO = {
  facturas: (i) => [`F-${i}`, '2026-07-15', 'Cliente de juguete', 'c@juguete.test', '121,00', '0,00', '121,00', 'EUR', '', 'No'],
  cobros: (i) => [String(i), '2026-07-15', 'Cliente de juguete', 'Señal', '50,00', 'EUR', 'transfer', '', ''],
  trabajos: (i) => [String(i), 'Obra', 'Cliente de juguete', '', '2026-07-15', '100,00', '40,00', '60,00', 'Parcial', '2026-07-15'],
  presupuestos: (i) => [String(i), '2026-07-15', 'Cliente de juguete', 'c@juguete.test', '34000000001', '100,00', 'EUR', '', ''],
};
const CSV = {
  facturas: { modelo: 'invoice', fila: factura, construir: 'buildFacturas' },
  cobros: { modelo: 'charge', fila: cobro, construir: 'buildCobros' },
  trabajos: { modelo: 'job', fila: trabajo, construir: 'buildTrabajos' },
  presupuestos: { modelo: 'quote', fila: presupuesto, construir: 'buildPresupuestos' },
};

/** Construye el CSV con una fila por estado, lo relee como lo leería Excel y da cabecera, filas y consulta. */
async function exportar(cual, estados, filtro) {
  const { modelo, fila, construir } = CSV[cual];
  const dobles = { [modelo]: estados.map((s, i) => fila(s, i + 1)), customer: [{ id: 5, name: CLIENTE.name }], teamMember: [] };
  const originales = {}; let where = null;
  for (const m of Object.keys(dobles)) {
    originales[m] = prisma[m].findMany;
    prisma[m].findMany = async (args) => {
      assert.equal(args.where.merchantId, MIO, `🔴 la consulta de ${m} no filtra por el comercio (regla 2)`);
      if (m === modelo) where = args.where;
      return dobles[m];
    };
  }
  try {
    const { cabecera, filas } = trocearCsv(exportData.csvBody(await exportData[construir](MIO, RANGO, filtro)));
    assert.equal(filas.length, estados.length, `🔴 ${cual}: ${filas.length} filas para ${estados.length} datos`);
    return { cabecera, filas, where };
  } finally { for (const m of Object.keys(originales)) prisma[m].findMany = originales[m]; }
}

async function diceLoDeLaPantalla(cual, esperado) {
  const estados = Object.keys(esperado);
  const { cabecera, filas } = await exportar(cual, estados);
  const col = cabecera.indexOf('Estado');
  assert.ok(col >= 0, `🔴 CIEGO: ${cual} no tiene columna «Estado»`);
  assert.deepEqual(Object.fromEntries(filas.map((f, i) => [estados[i], f[col]])), esperado);
}

test('SCRUM-2180 · ① facturas.csv dice el estado como la lista de Facturas', () => diceLoDeLaPantalla('facturas', FACTURA));

test('SCRUM-2180 · ② cobros.csv dice el estado con los rótulos que ya existen para un cobro', async () => {
  await diceLoDeLaPantalla('cobros', COBRO);
  assert.ok(hayLiteral('public/dashboard/js/invoiceDetailView.js', COBRO.cancelled), '🔴 el panel ya no dice «Cobro cancelado»: revisa el rótulo del CSV');
  assert.ok(hayLiteral('src/modules/billing/app/routes/receipt.routes.ts', COBRO.failed), '🔴 el recibo ya no dice «Pago fallido»: revisa el rótulo del CSV');
});

test('SCRUM-2180 · ③ trabajos.csv dice el estado como la lista de Trabajos', () => diceLoDeLaPantalla('trabajos', TRABAJO));

test('SCRUM-2180 · ④ presupuestos.csv dice el estado como la lista de Presupuestos', () => diceLoDeLaPantalla('presupuestos', PRESUPUESTO));

test('SCRUM-2180 · ⑤ un estado desconocido sale tal cual, nunca vacío', async () => {
  // `constructor` está en todo objeto de JavaScript: un mapa leído a pelo devolvería una función.
  const raros = ['estado_nuevo', 'Otro_Raro', 'constructor'];
  for (const cual of Object.keys(CSV)) {
    const { cabecera, filas } = await exportar(cual, raros);
    assert.deepEqual(filas.map((f) => f[cabecera.indexOf('Estado')]), raros, cual);
  }
});

test('SCRUM-2180 · ⑥ los mapas del servidor y las piezas de la pantalla tienen las mismas claves y rótulos', async () => {
  const r = await import('../dist/modules/exports/domain/rotulosDeEstado.js');
  assert.deepEqual({ ...r.ROTULOS_FACTURA }, FACTURA);
  assert.deepEqual({ ...r.ROTULOS_PRESUPUESTO }, PRESUPUESTO);
  assert.deepEqual({ ...r.ROTULOS_TRABAJO }, TRABAJO);
  assert.deepEqual({ ...r.ROTULOS_COBRO }, COBRO);
});

test('SCRUM-2180 · ⑦ ni otra columna, ni importe, ni fila, ni el filtro por estado cambian', async () => {
  const una = { facturas: 'paid', cobros: 'paid', trabajos: 'agendado', presupuestos: 'sent' };
  for (const cual of Object.keys(CSV)) {
    const { cabecera, filas, where } = await exportar(cual, [una[cual], una[cual]], una[cual]);
    const col = cabecera.indexOf('Estado');
    filas.forEach((f, i) => {
      assert.equal(f.length, cabecera.length, `🔴 ${cual}: la fila no casa con su cabecera`);
      assert.deepEqual(f.filter((_, c) => c !== col), RESTO[cual](i + 1), cual);
    });
    assert.equal(where.status, una[cual], `🔴 ${cual}: el filtro ?status= busca por la clave guardada, no por el rótulo`);
  }
});
