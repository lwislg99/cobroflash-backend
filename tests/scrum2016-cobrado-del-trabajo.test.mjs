// tests/scrum2016-cobrado-del-trabajo.test.mjs — SCRUM-2016, punto 1
//
// 🔴 COBRAR UNA FACTURA DEL TRABAJO TIENE QUE SUBIR EL COBRADO DEL TRABAJO, VENGA POR DONDE VENGA.
//
// `recalcJobCobradoForJob` materializaba `Job.totalCobrado` sumando las facturas `paid` de los
// PRESUPUESTOS del trabajo (`Invoice.quoteId`). La «Factura del trabajo» (SCRUM-1980) y la del parte
// (1780c) nacen con `quoteId: null`: cobrarlas no movía el cobrado, y las dos entradas del cobro
// (`recalcJobCobradoForInvoice`, el manual; `recalcJobCobradoForCharge`, el webhook) ni siquiera
// encontraban el trabajo. SCRUM-2015 las sacó en la ficha; esto es su dinero.
//
// Lo que no se puede contar mal: una factura que llega por DOS caminos cuenta una vez; su
// rectificativa resta; una factura pendiente no cuenta; una de otro merchant nunca.
//
// ── EL BANCO ──────────────────────────────────────────────────────────────────────────────
// Las funciones REALES de `dist/…/job.service.js` con el cliente INYECTADO (como SCRUM-37). El doble
// EVALÚA cada `where` sobre unas tablas pequeñas: una consulta sin `merchantId` devuelve la fila
// ajena y el test cae; un `where` que no sabe leer LANZA en vez de contestar a ciegas.
//
// LAS FILAS (merchant M; el trabajo 77 tiene el presupuesto 203):
//   600 · presupuesto 203, pagada, 1,21                      ← origen PRESUPUESTO
//   601 · parte 13 Y gasto 40, pagada, 72,60 (la F260006)    ← origen TRABAJO (1980), por dos caminos
//   604 · gasto 41 y nada más, pagada, 12,10                 ← origen TRABAJO (1980), solo gastos
//   602 · parte 14, pagada, 30,25                            ← origen PARTE (1780c)
//   603 · R1 de la 602, -30,25 (pagada, como la crea C5)     ← su rectificativa
//   605 · presupuesto 203 Y parte 15, pagada, 0,50           ← presupuesto + parte: una vez
//   606 · parte 16, PENDIENTE, 5,00                          ← no cuenta
//   997 · de M, la marca un parte del merchant OTRO          ← nunca (regla 2, el parte)
//   999 · del merchant OTRO, la marca el parte 17 de M       ← nunca (regla 2, la factura)
//   608 · gasto 43 histórico (sin trabajo, del presupuesto 203), pagada, 2,00
// Y el 78, SIN presupuesto: la 607 (48,40, pagada) le llega por el parte 18. El 79 no tiene nada.
import test from 'node:test';
import assert from 'node:assert/strict';

const M = 7;
const OTRO = 8;

const FACTURA = (id, extra = {}) => ({
  id, merchantId: M, quoteId: null, status: 'paid', total: '10.00', createdAt: new Date(Date.UTC(2026, 11, 1)),
  rectifiesId: null, chargeId: null, ...extra,
});
const TODAS = [
  FACTURA(600, { quoteId: 203, total: '1.21' }),
  FACTURA(601, { total: '72.60', chargeId: 9001 }),
  FACTURA(602, { total: '30.25' }),
  FACTURA(603, { total: '-30.25', rectifiesId: 602 }),
  FACTURA(604, { total: '12.10' }),
  FACTURA(605, { quoteId: 203, total: '0.50' }),
  FACTURA(606, { total: '5.00', status: 'pending' }),
  FACTURA(607, { total: '48.40' }),
  FACTURA(608, { total: '2.00' }),
  FACTURA(997, { total: '7.00' }),
  FACTURA(999, { merchantId: OTRO, total: '9.99' }),
];
const PARTES = [
  { id: 13, merchantId: M, jobId: 77, invoiceId: 601 },
  { id: 14, merchantId: M, jobId: 77, invoiceId: 602 },
  { id: 15, merchantId: M, jobId: 77, invoiceId: 605 },
  { id: 16, merchantId: M, jobId: 77, invoiceId: 606 },
  { id: 17, merchantId: M, jobId: 77, invoiceId: 999 },
  { id: 18, merchantId: M, jobId: 78, invoiceId: 607 },
  { id: 90, merchantId: OTRO, jobId: 77, invoiceId: 997 },
  { id: 91, merchantId: OTRO, jobId: 88, invoiceId: 997 },
];
const GASTOS = [
  { id: 40, merchantId: M, jobId: 77, quoteId: null, invoiceId: 601 },
  { id: 41, merchantId: M, jobId: 77, quoteId: null, invoiceId: 604 },
  { id: 43, merchantId: M, jobId: null, quoteId: 203, invoiceId: 608 },
];
const JOBS = [
  { id: 77, merchantId: M, quoteId: 203 },
  { id: 78, merchantId: M, quoteId: null },
  { id: 79, merchantId: M, quoteId: null },
  { id: 88, merchantId: OTRO, quoteId: null },
];
const QUOTES = [{ id: 203, merchantId: M, jobId: 77, chargeId: null }];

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

/** Un mundo con SOLO las facturas `ids` (las marcas de partes y gastos son siempre las mismas). */
function mundo(ids) {
  const facturas = TODAS.filter((f) => ids.includes(f.id));
  const filtrar = (tabla) => ({ where }) => tabla.filter((f) => casa(f, where)).map((f) => ({ ...f }));
  const primera = (tabla) => ({ where }) => tabla.find((f) => casa(f, where)) ?? null;
  const escrituras = [];
  return {
    escrituras,
    job: {
      findUnique: async ({ where }) => primera(JOBS)({ where }),
      update: async ({ where, data }) => { escrituras.push({ jobId: where.id, ...data }); return {}; },
    },
    quote: {
      findMany: async (a) => filtrar(QUOTES)(a),
      findUnique: async (a) => primera(QUOTES)(a),
      findFirst: async (a) => primera(QUOTES)(a),
    },
    invoice: {
      aggregate: async ({ where }) => {
        const total = facturas.filter((f) => casa(f, where)).reduce((s, f) => s + Number(f.total), 0);
        return { _sum: { total: facturas.some((f) => casa(f, where)) ? total : null } };
      },
      findMany: async (a) => filtrar(facturas)(a),
      findUnique: async (a) => primera(facturas)(a),
      findFirst: async (a) => primera(facturas)(a),
    },
    parteTrabajo: { findMany: async (a) => filtrar(PARTES)(a), findFirst: async (a) => primera(PARTES)(a) },
    expense: { findMany: async (a) => filtrar(GASTOS)(a), findFirst: async (a) => primera(GASTOS)(a) },
    // SCRUM-2016 p.3 · el cobrado lee también las facturas de albarán. Aquí no hay: vacías (tests/scrum2016c).
    albaran: { findMany: async () => [] }, albaranLineaFacturada: { findMany: async () => [] },
  };
}

const { recalcJobCobradoForJob, recalcJobCobradoForInvoice, recalcJobCobradoForCharge } =
  await import('../dist/modules/jobs/domain/job.service.js');

async function sinRuido(fn) {
  const errores = [];
  const callar = console.error; console.error = (...a) => errores.push(a.join(' '));
  try { await fn(); } finally { console.error = callar; }
  assert.deepEqual(errores, [], `🔴 CIEGO: el recálculo se tragó un error (es best-effort): ${errores.join(' | ')}`);
}
/** Lo último que se escribió en el cobrado del trabajo, en céntimos de texto (o `null` si no se tocó). */
function cobradoEscrito(p, jobId) {
  const e = p.escrituras.filter((x) => x.jobId === jobId).at(-1);
  return e === undefined ? null : Number(String(e.totalCobrado)).toFixed(2);
}
async function cobradoDe(jobId, ids) {
  const p = mundo(ids);
  await sinRuido(() => recalcJobCobradoForJob(jobId, p));
  return cobradoEscrito(p, jobId);
}

// ── el núcleo: qué suma ───────────────────────────────────────────────────────────────────

test('SCRUM-2016 · origen PRESUPUESTO: solo con facturas de presupuesto, el cobrado sale como antes (control)', async () => {
  const p = mundo([600]);
  await sinRuido(() => recalcJobCobradoForJob(77, p));
  assert.equal(cobradoEscrito(p, 77), '1.21');
  assert.equal(p.escrituras.at(-1).totalCobrado, 1.21, '🔴 sin sueltas tiene que escribirse EXACTAMENTE lo del aggregate, como antes');
});

test('SCRUM-2016 · 🔴 origen PARTE (1780c): cobrar la factura del parte sube el cobrado', async () => {
  assert.equal(await cobradoDe(77, [600, 602]), '31.46');
});

test('SCRUM-2016 · 🔴 origen TRABAJO (1980): la factura de solo gastos también sube el cobrado', async () => {
  assert.equal(await cobradoDe(77, [600, 604]), '13.31');
});

test('SCRUM-2016 · 🔴 la rectificativa de una factura sin presupuesto resta', async () => {
  assert.equal(await cobradoDe(77, [600, 602, 603]), '1.21');
});

test('SCRUM-2016 · 🔴 una factura que llega por DOS caminos cuenta UNA vez (601: parte + gasto; 605: presupuesto + parte)', async () => {
  assert.equal(await cobradoDe(77, [600, 601, 605]), '74.31');
});

test('SCRUM-2016 · 🔴 una factura sin presupuesto PENDIENTE no cuenta como cobrada', async () => {
  assert.equal(await cobradoDe(77, [600, 606]), '1.21');
});

test('SCRUM-2016 · 🔴 regla 2: ni la factura de otro merchant, ni la que apunta un parte de otro merchant', async () => {
  assert.equal(await cobradoDe(77, [600, 997, 999]), '1.21');
});

test('SCRUM-2016 · 🔴 trabajo SIN presupuesto: su factura de parte cobrada se escribe (antes se iba sin tocarlo)', async () => {
  assert.equal(await cobradoDe(78, [607]), '48.40');
});

test('SCRUM-2016 · trabajo sin presupuesto NI facturas: no se toca su cobrado (control)', async () => {
  assert.equal(await cobradoDe(79, TODAS.map((f) => f.id)), null);
});

// ── las dos entradas del cobro: encuentran el trabajo ─────────────────────────────────────

test('SCRUM-2016 · 🔴 cobro MANUAL de una factura de parte: recalcula SU trabajo', async () => {
  const p = mundo([600, 602]);
  await sinRuido(() => recalcJobCobradoForInvoice(602, p));
  assert.equal(cobradoEscrito(p, 77), '31.46');
});

test('SCRUM-2016 · 🔴 la rectificativa encuentra el trabajo por la factura que rectifica', async () => {
  const p = mundo([600, 602, 603]);
  await sinRuido(() => recalcJobCobradoForInvoice(603, p));
  assert.equal(cobradoEscrito(p, 77), '1.21');
});

test('SCRUM-2016 · 🔴 cobro por WEBHOOK de la factura del trabajo (por su charge): recalcula SU trabajo', async () => {
  const p = mundo([600, 601]);
  await sinRuido(() => recalcJobCobradoForCharge(9001, p));
  assert.equal(cobradoEscrito(p, 77), '73.81');
});

test('SCRUM-2016 · 🔴 un gasto histórico (sin trabajo, de un presupuesto) lleva al trabajo de ese presupuesto', async () => {
  const p = mundo([600, 608]);
  await sinRuido(() => recalcJobCobradoForInvoice(608, p));
  assert.equal(cobradoEscrito(p, 77), '3.21');
});

test('SCRUM-2016 · 🔴 regla 2 en la entrada: la marca de OTRO merchant no recalcula su trabajo', async () => {
  const p = mundo([997]);
  await sinRuido(() => recalcJobCobradoForInvoice(997, p));
  assert.deepEqual(p.escrituras, [], `🔴 la factura de M recalculó un trabajo por un parte ajeno: ${JSON.stringify(p.escrituras)}`);
});

// SCRUM-1731 · las mutaciones que este fichero afirma: cada una, aplicada SOLA sobre `src/` y con
// `dist/` reconstruido, tumba el test que nombra `cae`. Los cuatro campos, LITERALES (SCRUM-757).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/job.service.ts',
    cae: 'SCRUM-2016 · 🔴 origen PARTE (1780c): cobrar la factura del parte sube el cobrado',
    de: 'const sueltas = await facturasSinSuPresupuesto(jobId, quoteIds, prismaClient);', a: 'const sueltas: any[] = [];' },
  { fichero: 'src/modules/jobs/domain/job.service.ts',
    cae: 'SCRUM-2016 · 🔴 una factura que llega por DOS caminos cuenta UNA vez (601: parte + gasto; 605: presupuesto + parte)',
    de: '.filter((f) => f.quoteId == null || !quoteIds.includes(f.quoteId));', a: ';' },
  { fichero: 'src/modules/jobs/domain/job.service.ts',
    cae: 'SCRUM-2016 · 🔴 una factura sin presupuesto PENDIENTE no cuenta como cobrada',
    de: "const cobradasSueltas = sueltas.filter((f) => f.status === 'paid');", a: 'const cobradasSueltas = sueltas;' },
  { fichero: 'src/modules/jobs/domain/job.service.ts',
    cae: 'SCRUM-2016 · 🔴 trabajo SIN presupuesto: su factura de parte cobrada se escribe (antes se iba sin tocarlo)',
    de: 'if (quoteIds.length === 0 && sueltas.length === 0) return;', a: 'if (quoteIds.length === 0) return;' },
  { fichero: 'src/modules/jobs/domain/job.service.ts',
    cae: 'SCRUM-2016 · 🔴 cobro MANUAL de una factura de parte: recalcula SU trabajo',
    de: 'return inv.quoteId ? trabajosDelQuote(inv.quoteId, prismaClient) : trabajosPorLaMarcaDeLaFactura(invoiceId, inv, prismaClient);', a: 'return inv.quoteId ? trabajosDelQuote(inv.quoteId, prismaClient) : [];' },
  { fichero: 'src/modules/jobs/domain/job.service.ts',
    cae: 'SCRUM-2016 · 🔴 cobro por WEBHOOK de la factura del trabajo (por su charge): recalcula SU trabajo',
    de: 'for (const jobId of await trabajosPorLaMarcaDeLaFactura(inv.id, inv, prismaClient)) await recalcJobCobradoForJob(jobId, prismaClient);', a: '' },
  { fichero: 'src/modules/jobs/domain/job.service.ts',
    cae: 'SCRUM-2016 · 🔴 la rectificativa encuentra el trabajo por la factura que rectifica',
    de: 'const marcada = inv.rectifiesId ?? invoiceId;', a: 'const marcada = invoiceId;' },
  { fichero: 'src/modules/jobs/domain/job.service.ts',
    cae: 'SCRUM-2016 · 🔴 regla 2 en la entrada: la marca de OTRO merchant no recalcula su trabajo',
    de: 'where: { invoiceId: marcada, merchantId: inv.merchantId, jobId: { not: null } }, // regla 2',
    a: 'where: { invoiceId: marcada, jobId: { not: null } },' },
  { fichero: 'src/modules/jobs/domain/job.service.ts',
    cae: 'SCRUM-2016 · 🔴 un gasto histórico (sin trabajo, de un presupuesto) lleva al trabajo de ese presupuesto',
    de: 'if (gasto?.quoteId != null) return trabajosDelQuote(gasto.quoteId, prismaClient);', a: '' },
  { fichero: 'src/modules/jobs/domain/facturasPorSuDocumento.ts',
    cae: 'SCRUM-2016 · 🔴 la rectificativa de una factura sin presupuesto resta',
    de: 'OR: [{ id: { in: ids } }, { rectifiesId: { in: ids } }]', a: 'OR: [{ id: { in: ids } }]' },
];
