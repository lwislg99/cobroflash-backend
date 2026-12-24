// SCRUM-2139 · UN JUSTIFICANTE PENDIENTE NO ES UNA «FACTURA POR COBRAR», EN NINGUNA PANTALLA.
//
// El listado de Facturas quita los justificantes desde SCRUM-442. El Inicio los sumaba en «en facturas
// por cobrar», y el pie de Trabajos («{x} en facturas», SCRUM-2032) también: quitarlos solo del Inicio
// habría descuadrado las dos cifras que 2032 acababa de cuadrar. Aquí se comparan las TRES sobre las
// mismas filas y con el código de verdad: lista de Facturas, Inicio y pie de Trabajos pintado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { casa } from './_where-como-prisma.mjs';

const TRABAJOS = '../dist/modules/jobs/app/routes/jobs.routes.js';
const METRICAS = '../dist/modules/metrics/domain/metrics.service.js';
const LISTADO = '../dist/modules/system/invoiceAdmin.js';
const DIA = new Date(Date.UTC(2026, 11, 1, 9));

const documento = (id, type, status, total) => ({
  id, merchantId: MERCHANT, quoteId: null, number: 'D' + id, total, currency: 'EUR', createdAt: DIA, pdfUrl: '',
  type, status, paidAt: null, chargeId: null, stageLabel: null, rectifiesId: null, lines: [],
});
const FACTURA = documento(501, 'F1', 'pending', '50.00');
const JUST_PENDIENTE = documento(502, 'JUST', 'pending', '20.00'); // cobrado y luego deshecho (SCRUM-1803b)
const JUST_COBRADO = documento(503, 'JUST', 'paid', '10.00');

/** Pone en la base un trabajo de 100 € aceptados con esos documentos colgando de sus partes. */
function conDocumentos(docs) {
  const cobrado = docs.filter((d) => d.status === 'paid').reduce((s, d) => s + Number(d.total), 0);
  const quote = {
    id: 201, quoteNumber: 201, revision: 0, status: 'accepted', total: '100.00', currency: 'EUR', paymentTerms: 'FULL',
    customBillingPlan: null, discountGlobalAmount: null, jobId: 1, lines: [], Invoice: [],
  };
  const ceros = { _sum: { total: 0, amount: 0 }, _count: { id: 0 } };
  inyectarBase({
    'job.findMany': () => [{
      id: 1, merchantId: MERCHANT, quoteId: 201, customerId: null, operarioId: null, assignedUserId: 7, titulo: null,
      status: 'en_curso', scheduledAt: null, totalAceptado: '100.00', totalCobrado: String(cobrado), createdAt: DIA, updatedAt: DIA,
    }],
    'quote.findUnique': () => ({ ...quote }),
    // Las lecturas del Inicio sobre presupuestos llevan `merchantId`; las de Trabajos, ids.
    'quote.findMany': ({ where, select }) => (where?.merchantId !== undefined && !where?.id ? []
      : where?.jobId !== undefined ? [] : select?.charge ? [{ id: 201, charge: null, Invoice: [] }] : [{ ...quote }]),
    'quote.aggregate': () => ceros,
    'quote.count': () => 0,
    'quoteRequest.count': () => 0,
    'product.count': () => 0,
    'parteTrabajo.findMany': () => docs.map((d) => ({ id: d.id, merchantId: MERCHANT, jobId: 1, invoiceId: d.id, numero: 'PT-' + d.id, fecha: DIA, estado: 'facturado', lineas: [] })),
    'expense.findMany': () => [],
    'expense.aggregate': () => ceros,
    'invoice.groupBy': () => [],
    'invoice.findMany': ({ where }) => docs.filter((d) => casa(d, where)).map((d) => ({ ...d })),
    // Las sumas de lo COBRADO del Inicio llevan fechas y no son esta cifra: a cero, sin evaluarlas.
    'invoice.aggregate': ({ where }) => {
      if (where.status !== 'pending') return ceros;
      const filas = docs.filter((d) => casa(d, where));
      return { _sum: { total: filas.reduce((s, d) => s + Number(d.total), 0) }, _count: { id: filas.length } };
    },
  }, [TRABAJOS, METRICAS, LISTADO]);
}

const { ctx, mk } = cargarDashboard(path.resolve(import.meta.dirname, '..'));
const normal = (s) => String(s || '').replace(/[\s\xa0]+/g, ' ').trim();

async function lasTres(docs) {
  conDocumentos(docs);
  const lista = await moduloDeDist(LISTADO).listInvoicesAdmin(MERCHANT, 'pending');
  const inicio = await moduloDeDist(METRICAS).getHomeMetrics(MERCHANT);

  conDocumentos(docs); // Trabajos lee sus facturas por id: módulo y base limpios
  const capa = moduloDeDist(TRABAJOS).default.stack.find((l) => l.route && l.route.path === '/' && l.route.methods.get);
  let filas;
  const res = { status() { return res; }, json(j) { filas = j; return res; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, query: {}, teamMemberId: null }), res);
  assert.ok(Array.isArray(filas) && filas.length === 1, `🔴 CIEGO: la lista de Trabajos no trae el trabajo: ${JSON.stringify(filas)}`);
  const zona = mk('div');
  ctx.pintarCifrasDeLaLista(zona, filas, true);
  const de = (clase) => normal(todos(zona).filter((n) => /jobs-cifra-dinero/.test(String(n.className || '')))
    .flatMap((n) => todos(n)).find((n) => String(n.className || '') === clase)?.textContent);
  return {
    lista: lista.map((f) => f.id),
    inicio: { importe: inicio.pendingAmount, cuantas: inicio.pendingCount },
    trabajo: { total: de('jobs-cifra-valor'), pie: de('jobs-cifra-pie') },
    fila: filas[0],
  };
}

test('SCRUM-2139 · 🔴 un justificante pendiente no mueve la cifra del Inicio, que cuenta lo que lista Facturas', async () => {
  const sin = await lasTres([FACTURA]);
  assert.deepEqual(sin.inicio, { importe: 50, cuantas: 1 }, '🔴 CIEGO: el Inicio no ve ni la factura');
  const con = await lasTres([FACTURA, JUST_PENDIENTE]);
  assert.deepEqual(con.lista, [FACTURA.id], '🔴 CIEGO: el listado de Facturas ya no quita los justificantes');
  assert.deepEqual(con.inicio, sin.inicio, '🔴 el Inicio suma un justificante en «en facturas por cobrar»');
});

test('SCRUM-2139 · 🔴 el pie de Trabajos sigue cuadrando con el Inicio, y el total de «Por cobrar» no se mueve', async () => {
  const sin = await lasTres([FACTURA]);
  const con = await lasTres([FACTURA, JUST_PENDIENTE]);
  assert.equal(con.trabajo.total, '100,00 €');
  assert.deepEqual(con.trabajo, sin.trabajo, '🔴 el pie de Trabajos cuenta el justificante «en facturas»');
  assert.equal(con.trabajo.pie, '50,00 € en facturas · 50,00 € aceptado sin facturar');
  assert.equal(con.fila.importeReferencia, 100);
});

test('SCRUM-2139 · un justificante COBRADO sigue restándose de su lado: no se come la factura pendiente', async () => {
  // Está en lo cobrado (10 €). Si se quitara de lo facturado, el pie diría 40 € y el Inicio 50 €.
  const r = await lasTres([FACTURA, JUST_COBRADO]);
  assert.equal(r.fila.totalCobrado, 10, '🔴 CIEGO: el trabajo no lleva cobrado el justificante');
  assert.deepEqual(r.inicio, { importe: 50, cuantas: 1 });
  assert.deepEqual(r.trabajo, { total: '90,00 €', pie: '50,00 € en facturas · 40,00 € aceptado sin facturar' });
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/metrics/domain/metrics.service.ts',
    de: "where: { merchantId, id: { notIn: rectificadas }, status: 'pending', type: { not: 'JUST' } }, // como el listado de Facturas",
    a: "where: { merchantId, status: 'pending' },",
    cae: 'SCRUM-2139 · 🔴 un justificante pendiente no mueve la cifra del Inicio, que cuenta lo que lista Facturas',
  },
  {
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: 'totalFacturado: totalFacturadoDe(facturasDelTrabajo.filter(cuentaEnFacturas)),',
    a: 'totalFacturado: totalFacturadoDe(facturasDelTrabajo),',
    cae: 'SCRUM-2139 · 🔴 el pie de Trabajos sigue cuadrando con el Inicio, y el total de «Por cobrar» no se mueve',
  },
  {
    fichero: 'src/modules/jobs/domain/facturasPorSuDocumento.ts',
    de: "return inv.type !== 'JUST' || inv.status === 'paid';",
    a: "return inv.type !== 'JUST';",
    cae: 'SCRUM-2139 · un justificante COBRADO sigue restándose de su lado: no se come la factura pendiente',
  },
];
