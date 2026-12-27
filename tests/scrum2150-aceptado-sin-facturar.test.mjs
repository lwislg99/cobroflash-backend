// SCRUM-2150 · EL INICIO DICE TAMBIÉN LO ACEPTADO Y SIN FACTURAR, Y ES LA CIFRA DE TRABAJOS.
//
// Un presupuesto aceptado y sin factura no estaba en «Tienes en juego»: salía de «esperando el sí» y
// no entraba en «en facturas». Decisión del fundador (23-dic): el Inicio lo suma, con la regla que ya
// usa Trabajos y no con otra. Por eso aquí no se escribe la cifra esperada y ya está: cada caso pide
// las DOS rutas de verdad sobre las mismas filas, y el pie de Trabajos lo calcula su propia función
// (`resumenDeLaLista`, jobsView.js). Si un día divergen, cae.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard } from './_banco-vistas.mjs';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { casa } from './_where-como-prisma.mjs';

const TRABAJOS = '../dist/modules/jobs/app/routes/jobs.routes.js';
const METRICAS = '../dist/modules/metrics/domain/metrics.service.js';
const RUTAS_METRICAS = '../dist/modules/metrics/app/routes/metrics.routes.js';
const OTRO = 9191;
const DIA = new Date(Date.UTC(2026, 11, 1, 9));
const { ctx } = cargarDashboard(path.resolve(import.meta.dirname, '..'));

/** Un trabajo con su presupuesto y las facturas de ese presupuesto. */
function caso(id, o = {}) {
  const merchantId = o.merchantId ?? MERCHANT;
  const facturas = (o.facturas ?? []).map(([total, status = 'pending', type = 'F1'], i) => ({
    id: id * 10 + i, merchantId, quoteId: o.porParte ? null : id, trabajo: id, total, status, type, createdAt: DIA, rectifiesId: null,
  }));
  const cobrado = facturas.filter((f) => f.status === 'paid').reduce((s, f) => s + Number(f.total), 0);
  return {
    facturas,
    job: {
      id, merchantId, quoteId: id, customerId: null, operarioId: null, assignedUserId: null, titulo: null,
      status: o.status ?? 'en_curso', scheduledAt: null, totalAceptado: o.aceptado ?? null,
      totalCobrado: String(o.cobrado ?? cobrado), createdAt: DIA, updatedAt: DIA,
      archivedAt: o.trabajoArchivado ? DIA : null, // SCRUM-2127: la lista de Trabajos filtra por esta columna; la base la trae siempre
    },
    quote: {
      id, merchantId, quoteNumber: id, revision: 0, status: o.presupuesto ?? 'accepted', total: o.total ?? o.aceptado ?? '0',
      currency: o.moneda ?? 'EUR', paymentTerms: 'FULL', customBillingPlan: null, discountGlobalAmount: null,
      archivedAt: o.archivado ? DIA : null, jobId: id, lines: [],
      Invoice: o.porParte ? [] : facturas,
    },
  };
}

async function pedir(ruta, camino, rol, query = {}) {
  const capa = moduloDeDist(ruta).default.stack.find((l) => l.route && l.route.path === camino && l.route.methods.get);
  let salida; let estado = 200;
  const res = { status(s) { estado = s; return res; }, json(j) { salida = j; return res; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol, merchantId: MERCHANT, query, teamMemberId: rol === 'admin' ? null : 7 }), res);
  assert.equal(estado, 200, `🔴 CIEGO: ${camino} contesta ${estado} ${JSON.stringify(salida)}`);
  return salida;
}

async function lasDos(casos) {
  const jobs = casos.map((c) => c.job);
  const quotes = casos.map((c) => c.quote);
  const facturas = casos.flatMap((c) => c.facturas);
  const suma = (filas) => ({ _sum: { total: filas.reduce((s, f) => s + Number(f.total), 0), amount: 0 }, _count: { id: filas.length } });
  inyectarBase({
    'job.findMany': ({ where, take }) => jobs.filter((j) => casa(j, where)).slice(0, take).map((j) => ({ ...j })),
    'quote.findMany': ({ where, include }) => (include || where.createdAt ? [] : quotes.filter((q) => casa(q, where)).map((q) => ({ ...q }))),
    'parteTrabajo.findMany': ({ where }) => facturas.filter((f) => f.quoteId === null && where.jobId.in.includes(f.trabajo))
      .map((f) => ({ jobId: f.trabajo, merchantId: f.merchantId, invoiceId: f.id })),
    'invoice.findMany': ({ where }) => facturas.filter((f) => casa(f, where)).map((f) => ({ ...f })),
    'quote.aggregate': ({ where }) => suma(quotes.filter((q) => casa(q, where))),
    'invoice.aggregate': ({ where }) => (where.status === 'pending' ? suma(facturas.filter((f) => casa(f, where))) : suma([])),
    'invoice.groupBy': () => [],
    'expense.aggregate': () => suma([]),
  }, [TRABAJOS, METRICAS, RUTAS_METRICAS]);
  const inicio = await pedir(RUTAS_METRICAS, '/home', 'admin');
  const filas = await pedir(TRABAJOS, '/', 'admin');
  // Las dos mitades de la lista, como las pide la pantalla (SCRUM-2127b).
  const archivados = await pedir(TRABAJOS, '/', 'admin', { archivados: '1' });
  return { inicio, filas, archivados, trabajos: ctx.resumenDeLaLista(filas, DIA, archivados).porCobrar };
}

/** Lo que dice el Inicio, comprobado contra el pie de Trabajos con las mismas filas. */
async function aceptadoSinFacturar(casos) {
  const { inicio, filas, archivados, trabajos } = await lasDos(casos);
  assert.ok(filas.length + archivados.length > 0, '🔴 CIEGO: la lista de Trabajos viene vacía');
  assert.equal(inicio.acceptedUninvoicedAmount, trabajos.sinFacturar, '🔴 el Inicio y el pie de Trabajos dicen cosas distintas');
  return inicio.acceptedUninvoicedAmount;
}

test('SCRUM-2150 · 🔴 un aceptado sin factura entra, y el Inicio cuadra al céntimo con «Por cobrar»', async () => {
  // Las cifras de +qa/46 del ticket: 18,15 € en facturas y 1.556,06 € aceptados.
  const casos = [caso(94, { aceptado: '12.10', facturas: [['12.10']] }), caso(95, { aceptado: '6.05', facturas: [['6.05']] }), caso(112, { aceptado: '1556.06' })];
  assert.equal(await aceptadoSinFacturar(casos), 1556.06);
  const { inicio, trabajos } = await lasDos(casos);
  assert.equal(inicio.pendingAmount, 18.15);
  assert.equal(Math.round((inicio.pendingAmount + inicio.acceptedUninvoicedAmount) * 100), Math.round(trabajos.importe * 100));
});

test('SCRUM-2150 · 🔴 facturado del todo no se cuenta otra vez; facturado en parte aporta solo el resto', async () => {
  assert.equal(await aceptadoSinFacturar([caso(1, { aceptado: '100.00', facturas: [['100.00']] })]), 0);
  assert.equal(await aceptadoSinFacturar([caso(1, { aceptado: '100.00', facturas: [['40.00']] })]), 60);
  assert.equal(await aceptadoSinFacturar([caso(1, { aceptado: '100.00', facturas: [['40.00', 'paid']] })]), 60);
  assert.equal(await aceptadoSinFacturar([caso(1, { aceptado: '100.00', facturas: [['40.00', 'paid'], ['60.00']] })]), 0);
  // Una anulada no es dinero facturado; un justificante sin cobrar, tampoco (SCRUM-2139).
  assert.equal(await aceptadoSinFacturar([caso(1, { aceptado: '100.00', facturas: [['100.00', 'annulled']] })]), 100);
  assert.equal(await aceptadoSinFacturar([caso(1, { aceptado: '100.00', facturas: [['20.00', 'pending', 'JUST']] })]), 100);
});

test('SCRUM-2150 · 🔴 una factura que llega por el parte, y no por el presupuesto, también se resta', async () => {
  assert.equal(await aceptadoSinFacturar([caso(1, { aceptado: '100.00', porParte: true, facturas: [['30.00']] })]), 70);
});

test('SCRUM-2150 · lo que no está aceptado no entra, lo cerrado tampoco, y archivar no lo quita (como Trabajos)', async () => {
  assert.equal(await aceptadoSinFacturar([caso(1, { presupuesto: 'sent', total: '80.00' }), caso(2, { presupuesto: 'draft', total: '70.00' })]), 0);
  assert.equal(await aceptadoSinFacturar([caso(1, { aceptado: '100.00', status: 'cerrado' }), caso(2, { aceptado: '5.00' })]), 5);
  // Archivar saca el presupuesto de su lista, pero el trabajo sigue ahí y se debe: Trabajos lo cuenta.
  assert.equal(await aceptadoSinFacturar([caso(1, { aceptado: '100.00', archivado: true })]), 100);
});

test('SCRUM-2150 · 🔴 un TRABAJO archivado, aceptado y sin facturar, cuenta igual en el Inicio que en Trabajos', async () => {
  const casos = [caso(1, { aceptado: '100.00' }), caso(2, { aceptado: '250.00', facturas: [['50.00']], trabajoArchivado: true })];
  const { filas, archivados } = await lasDos(casos);
  assert.deepEqual([filas.map((j) => j.id), archivados.map((j) => j.id)], [[1], [2]], '🔴 CIEGO: el archivado no está en su mitad de la lista');
  assert.equal(await aceptadoSinFacturar(casos), 300);
  // Aunque sea lo único que hay; y cerrado, no se debe.
  assert.equal(await aceptadoSinFacturar([casos[1]]), 200);
  assert.equal(await aceptadoSinFacturar([caso(3, { aceptado: '80.00', status: 'cerrado', trabajoArchivado: true })]), 0);
});

test('SCRUM-2150 · 🔴 el dinero de otro negocio no entra (regla 2)', async () => {
  assert.equal(await aceptadoSinFacturar([caso(1, { aceptado: '100.00' }), caso(2, { aceptado: '999.00', merchantId: OTRO })]), 100);
});

test('SCRUM-2150 · con dos monedas no hay suma: sale vacío, no cero (como «Por cobrar»)', async () => {
  const { inicio, trabajos } = await lasDos([caso(1, { aceptado: '100.00' }), caso(2, { aceptado: '50.00', moneda: 'USD' })]);
  assert.equal(trabajos, null, '🔴 CIEGO: Trabajos sí suma dos monedas');
  assert.equal(inicio.acceptedUninvoicedAmount, null);
});

test('SCRUM-2150 · con más de 200 trabajos el Inicio los cuenta todos: no corta como la lista', async () => {
  const { inicio, filas } = await lasDos(Array.from({ length: 230 }, (_, i) => caso(i + 1, { aceptado: '10.00' })));
  assert.equal(filas.length, 200, '🔴 CIEGO: la lista ya no corta en 200');
  assert.equal(inicio.acceptedUninvoicedAmount, 2300);
});

test('SCRUM-2150 · 🔴 el céntimo: 200 carteras al azar, y las dos pantallas dicen lo mismo', async () => {
  let s = 2150;
  const azar = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
  const eur = (cts) => (cts / 100).toFixed(2);
  let conResto = 0;
  for (let i = 0; i < 200; i++) {
    const casos = Array.from({ length: 1 + azar(12) }, (_, k) => {
      const cts = 1 + azar(500000);
      const facturas = azar(2) ? [[eur(azar(cts + 1)), ['pending', 'paid', 'annulled'][azar(3)]]] : [];
      return caso(k + 1, { aceptado: eur(cts), facturas });
    });
    if (await aceptadoSinFacturar(casos) > 0) conResto++;
  }
  assert.ok(conResto > 100, `🔴 CIEGO: solo ${conResto} carteras de 200 tienen algo sin facturar`);
});

test('SCRUM-2150 · 🔴 la portada del Técnico no gana el importe', async () => {
  // Los recortes por rol guardan su propia base: se releen, o seguirían con la del caso anterior.
  inyectarBase({}, [TRABAJOS, METRICAS, RUTAS_METRICAS, '../dist/core/documentos/accesoALaFactura.js', '../dist/core/documentos/accesoAlPresupuesto.js']);
  const inicio = await pedir(RUTAS_METRICAS, '/inicio', 'tecnico');
  assert.deepEqual(Object.keys(inicio).sort(), ['pendingRequests', 'quotesAwaiting', 'recentActivity']);
  // SCRUM-1762as · cuántas facturas están sin cobrar, solo al administrador.
  assert.deepEqual(Object.keys(await pedir(RUTAS_METRICAS, '/inicio', 'admin')).sort(), ['pendingCount', 'pendingRequests', 'quotesAwaiting', 'recentActivity']);
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/jobs/domain/aceptadoSinFacturar.ts',
    de: "where: { merchantId, status: { not: 'cerrado' } }, // regla 2 · SCRUM-2150",
    a: "where: { merchantId, status: { not: 'cerrado' }, archivedAt: null },",
    cae: 'SCRUM-2150 · 🔴 un TRABAJO archivado, aceptado y sin facturar, cuenta igual en el Inicio que en Trabajos',
  },
  {
    fichero: 'src/modules/jobs/domain/aceptadoSinFacturar.ts',
    de: "where: { merchantId, status: { not: 'cerrado' } }, // regla 2 · SCRUM-2150",
    a: "where: { status: { not: 'cerrado' } },",
    cae: 'SCRUM-2150 · 🔴 el dinero de otro negocio no entra (regla 2)',
  },
  {
    fichero: 'src/modules/jobs/domain/aceptadoSinFacturar.ts',
    de: 'enFacturasCts += Math.round(Math.min(falta, Math.max(0, t.facturado - t.cobrado)) * 100);',
    a: '',
    cae: 'SCRUM-2150 · 🔴 facturado del todo no se cuenta otra vez; facturado en parte aporta solo el resto',
  },
  {
    fichero: 'src/modules/jobs/domain/aceptadoSinFacturar.ts',
    de: 'if (monedas.size > 1) return null;',
    a: '',
    cae: 'SCRUM-2150 · con dos monedas no hay suma: sale vacío, no cero (como «Por cobrar»)',
  },
  {
    fichero: 'src/modules/jobs/domain/aceptadoSinFacturar.ts',
    de: 'suyos.flatMap((q) => q.Invoice), porDocumento.get(job.id) ?? [],',
    a: 'suyos.flatMap((q) => q.Invoice),',
    cae: 'SCRUM-2150 · 🔴 una factura que llega por el parte, y no por el presupuesto, también se resta',
  },
];
