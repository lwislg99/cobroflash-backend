// tests/scrum2015-factura-en-la-ficha.test.mjs — SCRUM-2015 (BUG del PILOTO)
//
// 🔴 LA FACTURA EMITIDA TIENE QUE SALIR EN LA FICHA DE SU TRABAJO, VENGA POR DONDE VENGA.
//
// Medido por S4 el 10-dic-2026 con +qa/46, trabajo 77: la factura F260006 (72,60 €) se emitió desde
// «Factura del trabajo» (SCRUM-1980) y `GET /admin/jobs/77` decía `invoices: []`. La ficha solo
// juntaba las facturas de los PRESUPUESTOS del trabajo (`Invoice.quoteId`), y las dos emisiones que
// nacen sin presupuesto —la del trabajo (`C7-trabajo`) y la del parte (`C7-parte`)— escriben
// `quoteId: null`: al trabajo las atan su PARTE (`ParteTrabajo.invoiceId`) o su GASTO
// (`Expense.invoiceId`), y nadie las leía.
//
// ── EL BANCO ──────────────────────────────────────────────────────────────────────────────
// Las RUTAS de verdad (`GET /` y `GET /:id` de `dist/…/jobs.routes.js`) con la base doblada por
// `_envio-doblado.mjs`. A diferencia de los dobles de al lado, éste EVALÚA el `where` de partes,
// gastos y facturas sobre unas tablas pequeñas: así la tenencia (regla 2) se mide de verdad —una
// consulta sin `merchantId` devuelve la fila ajena y el test cae—, y un `where` que el doble no sabe
// leer LANZA en vez de devolver algo a ciegas.
//
// LAS FILAS, y de dónde llega cada factura al trabajo 77 (merchant M):
//   500 · presupuesto 203 (`quoteId`) y nada más          ← origen PRESUPUESTO
//   501 · presupuesto 203 (`quoteId`)                     ← origen PRESUPUESTO
//   502 · parte 13 Y gasto 40 (la F260006 de 72,60 €)     ← origen TRABAJO (1980), por DOS caminos
//   504 · gasto 41 y nada más                             ← origen TRABAJO (1980), solo gastos
//   503 · parte 14                                        ← origen PARTE (1780c)
//   507 · R1 que rectifica la 503                         ← la rectificativa de una de ésas
//   501 · también la marca el parte 15                    ← la misma factura por dos orígenes
//   999 · del merchant OTRO, apuntada por el parte 16     ← nunca aparece (regla 2)
//   997 · de M, apuntada por un parte del merchant OTRO   ← nunca aparece (regla 2, el parte)
// Y el trabajo 78, SIN presupuesto: la 506 le llega por el parte 17.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RUTAS = '../dist/modules/jobs/app/routes/jobs.routes.js';
const OTRO = MERCHANT + 1;
const d = (n) => new Date(Date.UTC(2026, 11, n, 9, 0, 0));

const FACTURA = (id, merchantId, extra = {}) => ({
  id, merchantId, quoteId: null, number: `F26${String(id).padStart(4, '0')}`, total: '10.00', currency: 'EUR',
  createdAt: d(1), pdfUrl: '', type: 'F1', status: 'pending', paidAt: null, chargeId: null,
  stageLabel: null, rectifiesId: null, lines: [], ...extra,
});
const FACTURAS = [
  FACTURA(500, MERCHANT, { quoteId: 203, total: '0.50', createdAt: d(1) }),
  FACTURA(501, MERCHANT, { quoteId: 203, total: '1.21', createdAt: d(1) }),
  FACTURA(502, MERCHANT, { number: 'F260006', total: '72.60', createdAt: d(2) }),
  FACTURA(503, MERCHANT, { total: '30.25', createdAt: d(3) }),
  FACTURA(504, MERCHANT, { total: '12.10', createdAt: d(4) }),
  FACTURA(506, MERCHANT, { total: '48.40', createdAt: d(5) }),
  FACTURA(507, MERCHANT, { type: 'R1', rectifiesId: 503, total: '-30.25', createdAt: d(6) }),
  FACTURA(997, MERCHANT, { total: '5.00', createdAt: d(7) }),
  FACTURA(999, OTRO, { total: '9.99', createdAt: d(8) }),
];
const PARTES = [
  { id: 13, merchantId: MERCHANT, jobId: 77, invoiceId: 502 },
  { id: 14, merchantId: MERCHANT, jobId: 77, invoiceId: 503 },
  { id: 15, merchantId: MERCHANT, jobId: 77, invoiceId: 501 },
  { id: 16, merchantId: MERCHANT, jobId: 77, invoiceId: 999 },
  { id: 18, merchantId: MERCHANT, jobId: 77, invoiceId: null },
  { id: 90, merchantId: OTRO, jobId: 77, invoiceId: 997 },
  { id: 17, merchantId: MERCHANT, jobId: 78, invoiceId: 506 },
].map((p) => ({ numero: `PT-${p.id}`, fecha: d(1), estado: p.invoiceId ? 'facturado' : 'firmado', lineas: [], ...p }));
const GASTOS = [
  { id: 40, merchantId: MERCHANT, jobId: 77, quoteId: null, invoiceId: 502 },
  { id: 41, merchantId: MERCHANT, jobId: 77, quoteId: null, invoiceId: 504 },
  { id: 42, merchantId: MERCHANT, jobId: 77, quoteId: null, invoiceId: null },
];

const JOB = (id, extra = {}) => ({
  id, merchantId: MERCHANT, quoteId: null, customerId: null, operarioId: null, assignedUserId: null,
  titulo: null, status: 'en_curso', scheduledAt: null, totalAceptado: null, totalCobrado: '0',
  createdAt: d(1), updatedAt: d(1), ...extra,
});
const JOB_77 = JOB(77, { quoteId: 203, totalAceptado: '1.21' });
const JOB_78 = JOB(78);

const QUOTE_203 = {
  id: 203, quoteNumber: 203, revision: 0, status: 'accepted', total: '1.21', currency: 'EUR',
  paymentTerms: 'FULL', customBillingPlan: null, discountGlobalAmount: null, jobId: 77,
  lines: [{ concept: 'L0', qty: 1, unitPrice: 1, vatRate: 21 }],
};

// ── el evaluador del `where`: lo que no sabe leer, LANZA ──────────────────────────────────
function casa(fila, where) {
  for (const [k, v] of Object.entries(where ?? {})) {
    if (k === 'OR') { if (!v.some((w) => casa(fila, w))) return false; continue; }
    if (k === 'AND') { if (!v.every((w) => casa(fila, w))) return false; continue; }
    if (!(k in fila)) throw new Error(`🔴 EL DOBLE NO SABE LEER \`${k}\` en ${JSON.stringify(where)}`);
    if (v !== null && typeof v === 'object' && !(v instanceof Date)) {
      for (const [op, x] of Object.entries(v)) {
        if (op === 'in') { if (!x.includes(fila[k])) return false; }
        else if (op === 'not') { if (fila[k] === x) return false; }
        else throw new Error(`🔴 EL DOBLE NO SABE EL OPERADOR \`${op}\` en ${JSON.stringify(where)}`);
      }
    } else if (fila[k] !== v) return false;
  }
  return true;
}
const filtrar = (tabla) => ({ where }) => tabla.filter((f) => casa(f, where)).map((f) => ({ ...f }));

function base(jobs) {
  const consultas = [];
  const anotar = (nombre, fn) => (args) => { consultas.push({ nombre, args }); return fn(args); };
  const facturasDelPresupuesto = (qid) => FACTURAS.filter((f) => f.quoteId === qid).map((f) => ({ ...f }));
  inyectarBase({
    'job.findFirst': ({ where }) => jobs.find((j) => j.id === where.id && j.merchantId === where.merchantId) ?? null,
    'job.findMany': () => jobs.map((j) => ({ ...j })),
    'quote.findUnique': ({ where }) => (where.id === 203 ? { ...QUOTE_203, Invoice: facturasDelPresupuesto(203) } : null),
    'quote.findMany': ({ where, select }) => {
      // Los adicionales (sentido `Quote.jobId`): este banco no tiene ninguno.
      if (where?.jobId !== undefined) return [];
      const ids = where?.id?.in ?? [];
      if (!ids.includes(203)) return [];
      if (select?.charge) return [{ id: 203, charge: null, Invoice: facturasDelPresupuesto(203) }];
      return [{ ...QUOTE_203, Invoice: facturasDelPresupuesto(203) }];
    },
    'parteTrabajo.findMany': anotar('parteTrabajo.findMany', filtrar(PARTES)),
    'expense.findMany': anotar('expense.findMany', filtrar(GASTOS)),
    'invoice.findMany': anotar('invoice.findMany', filtrar(FACTURAS)),
  }, [RUTAS]);
  return { router: moduloDeDist(RUTAS).default, consultas };
}

async function llamar(router, path, req) {
  const capa = router.stack.find((l) => l.route && l.route.path === path && l.route.methods.get);
  assert.ok(capa, `🔴 CIEGO: no encuentro GET ${path} en el router de trabajos`);
  const h = capa.route.stack[capa.route.stack.length - 1].handle;
  const r = { status: 200, data: undefined };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = j; return res; } };
  const errores = [];
  const callar = console.error; console.error = (...a) => errores.push(a.join(' '));
  try { await h(req, res); } finally { console.error = callar; }
  assert.equal(r.status, 200, `🔴 CIEGO: GET ${path} no responde 200 (${r.status}): ${errores.join(' | ')}`);
  return r.data;
}

async function ficha(job) {
  const { router, consultas } = base([job]);
  const data = await llamar(router, '/:id',
    reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: String(job.id) }, teamMemberId: null }));
  return { data, consultas };
}
async function lista() {
  const { router, consultas } = base([JOB_77, JOB_78]);
  const data = await llamar(router, '/', reqDeSesion({ rol: 'admin', merchantId: MERCHANT, query: {}, teamMemberId: null }));
  assert.ok(Array.isArray(data) && data.length === 2, `🔴 CIEGO: la lista no trae los dos trabajos: ${JSON.stringify(data)}`);
  return { filas: new Map(data.map((f) => [f.id, f])), consultas };
}
const ids = (invoices) => (invoices ?? []).map((i) => i.id);

// SCRUM-1731 · las mutaciones que este fichero afirma: cada una, aplicada SOLA sobre `src/` y con
// `dist/` reconstruido, tumba el test que nombra `cae`. Quitar un origen tumba el suyo. Los cuatro
// campos van como LITERAL de cadena: el lector de declaraciones (SCRUM-757) no evalúa constantes.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    cae: 'SCRUM-2015 · origen PRESUPUESTO: la factura del presupuesto sale en la ficha y en la lista (control de que el banco ve algo)',
    de: 'juntarFacturas(facturasDePresupuesto, facturasPorDocumento)', a: 'juntarFacturas([], facturasPorDocumento)' },
  { fichero: 'src/modules/jobs/domain/facturasPorSuDocumento.ts',
    cae: 'SCRUM-2015 · 🔴 origen PARTE (1780c): la factura del parte sale en la ficha y en la lista',
    de: 'partes.filter((p) => p.jobId === t.id && p.merchantId === t.merchantId),', a: '[],' },
  { fichero: 'src/modules/jobs/domain/facturasPorSuDocumento.ts',
    cae: 'SCRUM-2015 · 🔴 origen TRABAJO (1980): la F260006 sale en la ficha con su número e importe, y la factura de solo gastos también',
    de: 'gastos.filter((g) => g.merchantId === t.merchantId && gastoDelTrabajo(g, t)),', a: '[],' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    cae: 'SCRUM-2015 · 🔴 origen TRABAJO (1980): la F260006 sale en la ficha con su número e importe, y la factura de solo gastos también',
    de: '  if (faltan.length) {', a: '  if (false) {' },
  { fichero: 'src/modules/jobs/domain/facturasPorSuDocumento.ts',
    cae: 'SCRUM-2015 · 🔴 la rectificativa de una factura sin presupuesto viaja con ella (sin ella, la anulada seguiría contando)',
    de: 'OR: [{ id: { in: ids } }, { rectifiesId: { in: ids } }]', a: 'OR: [{ id: { in: ids } }]' },
  { fichero: 'src/modules/jobs/domain/facturasPorSuDocumento.ts',
    cae: 'SCRUM-2015 · 🔴 una factura que llega por DOS caminos sale UNA vez (502: parte + gasto; 501: presupuesto + parte)',
    de: 'if (!vistas.has(f.id)) vistas.set(f.id, f);', a: 'vistas.set(f.id + Math.random(), f);' },
  { fichero: 'src/modules/jobs/domain/facturasPorSuDocumento.ts',
    cae: 'SCRUM-2015 · 🔴 regla 2: ni la factura de otro merchant, ni la que apunta un parte de otro merchant',
    de: 'where: { merchantId: { in: merchants }, jobId: { in: jobIds }, invoiceId: { not: null } }, // regla 2',
    a: 'where: { jobId: { in: jobIds }, invoiceId: { not: null } },' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    cae: 'SCRUM-2015 · 🔴 trabajo SIN presupuesto con una factura de parte: la ficha y la lista la traen, y el eje es su factura (SCRUM-2016b: el cobrado ya la ve)',
    // SCRUM-2016b · las dos mutaciones se invierten: el eje ya es de TODAS las del trabajo, y quitarle
    // las que no son de presupuesto (lo que había antes) es lo que ahora tumba el caso.
    de: 'totalFacturadoDe(facturasDelTrabajo), // SCRUM-2016b: el eje\n', a: 'totalFacturadoDe(facturasDePresupuesto),\n' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    cae: 'SCRUM-2015 · 🔴 trabajo SIN presupuesto con una factura de parte: la ficha y la lista la traen, y el eje es su factura (SCRUM-2016b: el cobrado ya la ve)',
    de: 'totalFacturadoDe(facturasDelTrabajo), // SCRUM-2016b (chip)', a: 'totalFacturadoDe(facturasDePresupuesto), // (chip)' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    cae: 'SCRUM-2015 · 🔴 trabajo SIN presupuesto con una factura de parte: la ficha y la lista la traen, y el eje es su factura (SCRUM-2016b: el cobrado ya la ve)',
    de: 'if (quotesDelTrabajo.length === 0 && base.invoices.length === 0) {', a: 'if (quotesDelTrabajo.length === 0) {' },
];

// ═══ ① LOS TRES ORÍGENES, en la ficha y en la lista ═══════════════════════════════════════

test('SCRUM-2015 · origen PRESUPUESTO: la factura del presupuesto sale en la ficha y en la lista (control de que el banco ve algo)', async () => {
  // La 500: SOLO la ata su presupuesto (la 501 también la marca un parte, y no distinguiría).
  const { data } = await ficha(JOB_77);
  assert.ok(ids(data.invoices).includes(500), `🔴 la factura del presupuesto no sale en la ficha: ${JSON.stringify(ids(data.invoices))}`);
  const { filas } = await lista();
  assert.ok(ids(filas.get(77).invoices).includes(500), `🔴 …ni en la lista: ${JSON.stringify(ids(filas.get(77).invoices))}`);
});

test('SCRUM-2015 · 🔴 origen TRABAJO (1980): la F260006 sale en la ficha con su número e importe, y la factura de solo gastos también', async () => {
  const { data } = await ficha(JOB_77);
  const f = (data.invoices ?? []).find((i) => i.id === 502);
  assert.ok(f, `🔴 EL DEFECTO MEDIDO: la factura del trabajo no sale en la ficha (invoices: ${JSON.stringify(ids(data.invoices))})`);
  assert.equal(f.number, 'F260006', '🔴 la fila sale sin su número: la ficha no leyó la factura entera');
  assert.equal(f.total, 72.6, '🔴 la fila sale sin su importe');
  assert.ok(ids(data.invoices).includes(504), `🔴 la factura del trabajo que solo cobró GASTOS no sale: ${JSON.stringify(ids(data.invoices))}`);
  const { filas } = await lista();
  for (const id of [502, 504]) {
    assert.ok(ids(filas.get(77).invoices).includes(id), `🔴 la lista no trae la ${id}: la lista y la ficha dirían cosas distintas (SCRUM-816)`);
  }
});

test('SCRUM-2015 · 🔴 origen PARTE (1780c): la factura del parte sale en la ficha y en la lista', async () => {
  const { data } = await ficha(JOB_77);
  assert.ok(ids(data.invoices).includes(503), `🔴 la factura del parte no sale en la ficha: ${JSON.stringify(ids(data.invoices))}`);
  const { filas } = await lista();
  assert.ok(ids(filas.get(77).invoices).includes(503), `🔴 …ni en la lista: ${JSON.stringify(ids(filas.get(77).invoices))}`);
});

test('SCRUM-2015 · 🔴 la rectificativa de una factura sin presupuesto viaja con ella (sin ella, la anulada seguiría contando)', async () => {
  const { data } = await ficha(JOB_77);
  const r1 = (data.invoices ?? []).find((i) => i.id === 507);
  assert.ok(r1, `🔴 la R1 de la 503 no sale: ${JSON.stringify(ids(data.invoices))}`);
  assert.equal(r1.rectifiesId, 503);
});

// ═══ ② SIN DUPLICAR, Y EN ORDEN ═══════════════════════════════════════════════════════════

test('SCRUM-2015 · 🔴 una factura que llega por DOS caminos sale UNA vez (502: parte + gasto; 501: presupuesto + parte)', async () => {
  const { data } = await ficha(JOB_77);
  const vistos = ids(data.invoices);
  assert.equal(new Set(vistos).size, vistos.length, `🔴 hay facturas repetidas en la ficha: ${JSON.stringify(vistos)}`);
  assert.deepEqual(vistos, [500, 501, 502, 503, 504, 507], '🔴 la ficha no trae exactamente las del trabajo, por fecha');
  const { filas } = await lista();
  assert.deepEqual(ids(filas.get(77).invoices), [500, 501, 502, 503, 504, 507], '🔴 la lista no trae exactamente las del trabajo, por fecha');
});

// ═══ ③ REGLA 2 ═════════════════════════════════════════════════════════════════════════════

test('SCRUM-2015 · 🔴 regla 2: ni la factura de otro merchant, ni la que apunta un parte de otro merchant', async () => {
  const { data, consultas } = await ficha(JOB_77);
  assert.ok(!ids(data.invoices).includes(999), '🔴 sale una factura de OTRO merchant en la ficha');
  assert.ok(!ids(data.invoices).includes(997), '🔴 sale la factura que apunta un parte de OTRO merchant');
  const { filas, consultas: deLaLista } = await lista();
  for (const id of [997, 999]) assert.ok(!ids(filas.get(77).invoices).includes(id), `🔴 la lista trae la ${id}, que no es de este trabajo`);
  // Y TODAS las consultas de partes, gastos y facturas van acotadas por merchant, en la ficha y en la
  // lista. Sin esto, quitar el `merchantId` de una lectura no lo vería nadie: el reparto en código
  // vuelve a filtrar, y las dos capas se tapan la una a la otra.
  assert.ok(deLaLista.length >= 3, `🔴 CIEGO: la lista no hizo las lecturas de partes, gastos y facturas (${deLaLista.length})`);
  for (const c of [...consultas, ...deLaLista]) {
    assert.ok(c.args?.where?.merchantId !== undefined, `🔴 ${c.nombre} sin merchantId: ${JSON.stringify(c.args?.where)}`);
  }
});

// ═══ ④ EL DINERO DEL TRABAJO ══════════════════════════════════════════════════════════════

// 🔴 LA FRONTERA DE ESTE ARREGLO, Y CÓMO SE MOVIÓ. La factura sin presupuesto entra en `invoices` —la
// ficha pinta su fila, suma lo Facturado y avisa si está sin cobrar, todo por documento—. Hasta SCRUM-2016
// NO entraba en el eje del chip de cobro: el COBRADO del trabajo solo sumaba facturas pagadas con
// `quoteId`, y con ella en el eje el chip habría dicho «Pendiente» para siempre aunque se cobrara
// (SCRUM-363). Aquí quedó escrito que, cuando el cobrado la viera, este caso se re-especificaba a
// 48,40 € y «Pendiente». SCRUM-2016 p.1 (#3627) hizo que `recalcJobCobradoForJob` la sume, y SCRUM-2016
// p.2 la mete en el eje: re-especificado tal cual (cobrado 0 → «Pendiente»). Ver docs/master/SCRUM-2016.md.
test('SCRUM-2015 · 🔴 trabajo SIN presupuesto con una factura de parte: la ficha y la lista la traen, y el eje es su factura (SCRUM-2016b: el cobrado ya la ve)', async () => {
  const { data } = await ficha(JOB_78);
  assert.deepEqual(ids(data.invoices), [506], `🔴 la ficha del trabajo sin presupuesto no trae su factura: ${JSON.stringify(ids(data.invoices))}`);
  assert.equal(data.invoices[0].total, 48.4, '🔴 la fila sale sin su importe: lo Facturado de la ficha no la sumaría');
  assert.equal(data.importeReferencia, 48.4, '🔴 el eje no ve la factura del trabajo sin presupuesto, y el cobrado sí la ve');
  assert.equal(data.estadoCobro, 'Pendiente', '🔴 sin chip de cobro con 48,40 € facturados y nada cobrado');
  const { filas } = await lista();
  const f = filas.get(78);
  assert.deepEqual(ids(f.invoices), [506], '🔴 la lista no trae la factura que trae la ficha');
  assert.equal(f.importeReferencia, data.importeReferencia, '🔴 la lista y la ficha no dicen lo mismo del eje');
  assert.equal(f.estadoCobro, data.estadoCobro, '🔴 la lista y la ficha no dicen lo mismo del chip');
});

test('SCRUM-2015 · CONTROL: un trabajo sin nada facturado sigue sin facturas y sin eje', async () => {
  const vacio = JOB(79);
  const { data } = await ficha(vacio);
  assert.deepEqual(data.invoices, []);
  assert.equal(data.importeReferencia, null);
  assert.equal(data.estadoCobro, null);
});

test('SCRUM-2015 · la ficha sigue haciendo UNA consulta de partes (SCRUM-1671): la nueva lectura no la duplica', async () => {
  const { consultas } = await ficha(JOB_77);
  const partes = consultas.filter((c) => c.nombre === 'parteTrabajo.findMany');
  assert.equal(partes.length, 1, `🔴 la ficha consulta los partes ${partes.length} veces`);
});
