// tests/scrum2016c-cobrado-de-albaran.test.mjs — SCRUM-2016, punto 3 (la parte de COBRO)
//
// 🔴 COBRAR UNA FACTURA DE ALBARÁN SIN PRESUPUESTO SUBE EL COBRADO DE SU TRABAJO, Y UNA RECAPITULATIVA
// CUENTA EN CADA TRABAJO SOLO SU PARTE (fundador, SCRUM-2016 c.23713).
//
// Hasta aquí `recalcJobCobradoForJob` no veía ni la parcial (`C7-parcial`) ni la recapitulativa
// (`C7-recapitulativa`): nacen con `quoteId: null` y solo las atan el libro y `Albaran.invoiceId`.
// Lo que no se puede contar mal: la recapitulativa entera en cada trabajo (contaría el mismo dinero
// varias veces), un céntimo perdido o inventado al repartir, y la que ya llega por su presupuesto.
//
// ── EL BANCO ──────────────────────────────────────────────────────────────────────────────
// Las funciones REALES de `dist/` con el cliente INYECTADO. El doble EVALÚA cada `where`: una consulta
// sin `merchantId` devuelve la fila ajena y el test cae; un `where` que no sabe leer LANZA.
//
// LAS FILAS (merchant M):
//   R = 700 · RECAPITULATIVA cobrada de 333,34 € · albaranes 1 (trabajo 10), 2 y 3 (trabajo 11), 4 (trabajo 12)
//        líneas con IVA: trabajo 10 = 121,00 · trabajo 11 = 151,25 · trabajo 12 = 61,0929  → suman 333,3429
//   701 · la R1 de la 700, −333,34
//   702 · PARCIAL cobrada de 24,20 · albarán 5 (trabajo 10), por el libro
//   703 · PARCIAL pendiente de 9,99 · albarán 5
//   704 · convertir-en-factura (C7-albaran), 50,00, presupuesto 300 del trabajo 10, TAMBIÉN en el libro
//   705 · 100,00 cobrada, recapitulativa de tres trabajos con el MISMO peso (20, 21 y 22)
//   706 · del merchant OTRO, la marca un albarán de M
//   707 · de M, la marca un albarán del merchant OTRO puesto en el trabajo 10
import test from 'node:test';
import assert from 'node:assert/strict';
import { Prisma } from '@prisma/client';

const M = 7;
const OTRO = 8;
const D = (n) => new Prisma.Decimal(n);

const FACTURA = (id, total, extra = {}) => ({
  id, merchantId: M, quoteId: null, status: 'paid', total: D(total), createdAt: new Date(Date.UTC(2026, 11, 1)),
  rectifiesId: null, chargeId: null, ...extra,
});
const TODAS = [
  FACTURA(700, '333.34', { chargeId: 9700 }),
  FACTURA(701, '-333.34', { rectifiesId: 700 }),
  FACTURA(702, '24.20'),
  FACTURA(703, '9.99', { status: 'pending' }),
  FACTURA(704, '50.00', { quoteId: 300 }),
  FACTURA(705, '100.00'),
  FACTURA(706, '8.00', { merchantId: OTRO }),
  FACTURA(707, '6.00'),
];
const L = (cantidad, precioUnitario, tipoIva) => ({ concepto: 'x', cantidad, precioUnitario, tipoIva });
const ALBARANES = [
  { id: 1, merchantId: M, jobId: 10, invoiceId: 700, lineas: [L(2, 50, 21)] },            // 121,00
  { id: 2, merchantId: M, jobId: 11, invoiceId: 700, lineas: [L(1, 100, 21)] },           // 121,00
  { id: 3, merchantId: M, jobId: 11, invoiceId: 700, lineas: [L(2.5, 10, 21)] },          //  30,25
  { id: 4, merchantId: M, jobId: 12, invoiceId: 700, lineas: [L(1, 55.539, 10)] },        //  61,0929
  { id: 5, merchantId: M, jobId: 10, invoiceId: null, lineas: [L(3, 10, 21)] },
  { id: 6, merchantId: M, jobId: 20, invoiceId: 705, lineas: [L(1, 27.548, 21)] },
  { id: 7, merchantId: M, jobId: 21, invoiceId: 705, lineas: [L(1, 27.548, 21)] },
  { id: 8, merchantId: M, jobId: 22, invoiceId: 705, lineas: [L(1, 27.548, 21)] },
  { id: 9, merchantId: M, jobId: 10, invoiceId: 706, lineas: [L(1, 1, 21)] },
  { id: 90, merchantId: OTRO, jobId: 10, invoiceId: 707, lineas: [L(1, 1, 21)] },
  { id: 91, merchantId: OTRO, jobId: 10, invoiceId: null, lineas: [L(1, 1, 21)] },
];
const LIBRO = [
  { id: 1, merchantId: M, albaranId: 5, invoiceId: 702 },
  { id: 2, merchantId: M, albaranId: 5, invoiceId: 702 }, // dos líneas de la misma factura: una vez
  { id: 3, merchantId: M, albaranId: 5, invoiceId: 703 },
  { id: 4, merchantId: M, albaranId: 5, invoiceId: 704 },
  { id: 5, merchantId: OTRO, albaranId: 5, invoiceId: 707 },
];
const JOBS = [10, 11, 12, 13, 20, 21, 22].map((id) => ({ id, merchantId: M, quoteId: id === 10 ? 300 : null }));
const QUOTES = [{ id: 300, merchantId: M, jobId: 10, chargeId: null }];

function casa(fila, where) {
  for (const [k, v] of Object.entries(where ?? {})) {
    if (k === 'OR') { if (!v.some((w) => casa(fila, w))) return false; continue; }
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

/** Un mundo con SOLO las facturas `ids`. Las marcas que apuntan a una que no está no traen nada. */
function mundo(ids) {
  const facturas = TODAS.filter((f) => ids.includes(f.id));
  const filtrar = (tabla) => async ({ where }) => tabla.filter((f) => casa(f, where)).map((f) => ({ ...f }));
  const primera = (tabla) => async ({ where }) => tabla.find((f) => casa(f, where)) ?? null;
  const escrituras = [];
  return {
    escrituras,
    job: { findUnique: primera(JOBS), update: async ({ where, data }) => { escrituras.push({ jobId: where.id, ...data }); return {}; } },
    quote: { findMany: filtrar(QUOTES), findUnique: primera(QUOTES), findFirst: primera(QUOTES) },
    invoice: {
      aggregate: async ({ where }) => {
        const suyas = facturas.filter((f) => casa(f, where));
        return { _sum: { total: suyas.length ? suyas.reduce((s, f) => s.plus(f.total), D(0)) : null } };
      },
      findMany: filtrar(facturas), findUnique: primera(facturas), findFirst: primera(facturas),
    },
    parteTrabajo: { findMany: async () => [], findFirst: async () => null },
    expense: { findMany: async () => [], findFirst: async () => null },
    albaran: { findMany: filtrar(ALBARANES) },
    albaranLineaFacturada: { findMany: filtrar(LIBRO) },
  };
}

const { recalcJobCobradoForJob, recalcJobCobradoForInvoice, recalcJobCobradoForCharge } =
  await import('../dist/modules/jobs/domain/job.service.js');
const { facturasDeAlbaran, repartirEntreTrabajos } = await import('../dist/modules/jobs/domain/facturasDeAlbaran.js');

async function sinRuido(fn) {
  const errores = [];
  const callar = console.error; console.error = (...a) => errores.push(a.join(' '));
  try { await fn(); } finally { console.error = callar; }
  assert.deepEqual(errores, [], `🔴 CIEGO: el recálculo se tragó un error (es best-effort): ${errores.join(' | ')}`);
}
/** Lo último escrito en cada trabajo, `{ jobId: '0.00' }`. */
const cobrados = (p) => Object.fromEntries(p.escrituras.map((e) => [e.jobId, Number(String(e.totalCobrado)).toFixed(2)]));
async function cobradoDe(jobId, ids) {
  const p = mundo(ids);
  await sinRuido(() => recalcJobCobradoForJob(jobId, p));
  return cobrados(p)[jobId] ?? null;
}

// ── qué suma cada trabajo ─────────────────────────────────────────────────────────────────

test('SCRUM-2016 p.3 · 🔴 la recapitulativa cobrada cuenta en cada trabajo SOLO su parte, y las partes suman la factura', async () => {
  assert.equal(await cobradoDe(10, [700]), '121.00');
  assert.equal(await cobradoDe(11, [700]), '151.25');
  assert.equal(await cobradoDe(12, [700]), '61.09');
});

test('SCRUM-2016 p.3 · 🔴 la PARCIAL cobrada sube el cobrado una vez, aunque tenga dos líneas en el libro', async () => {
  assert.equal(await cobradoDe(10, [702]), '24.20');
});

test('SCRUM-2016 p.3 · 🔴 una factura de albarán PENDIENTE no cuenta como cobrada', async () => {
  assert.equal(await cobradoDe(10, [702, 703]), '24.20');
});

test('SCRUM-2016 p.3 · 🔴 la rectificativa de la recapitulativa resta en cada trabajo su parte', async () => {
  for (const jobId of [10, 11, 12]) assert.equal(await cobradoDe(jobId, [700, 701]), '0.00', `trabajo ${jobId}`);
});

test('SCRUM-2016 p.3 · 🔴 la de convertir-en-factura (con presupuesto) cuenta UNA vez', async () => {
  assert.equal(await cobradoDe(10, [704]), '50.00');
  assert.equal(await cobradoDe(10, [700, 702, 704]), '195.20');
});

test('SCRUM-2016 p.3 · 🔴 regla 2: ni la factura de otro merchant ni la marca de un albarán o un apunte ajeno', async () => {
  assert.equal(await cobradoDe(10, [702, 706, 707]), '24.20');
});

test('SCRUM-2016 p.3 · un trabajo sin presupuesto ni facturas sigue sin tocarse (control)', async () => {
  assert.equal(await cobradoDe(13, TODAS.map((f) => f.id)), null);
});

// ── las entradas del cobro: llegan a TODOS los trabajos de la factura ─────────────────────

test('SCRUM-2016 p.3 · 🔴 cobro MANUAL de la recapitulativa: recalcula los tres trabajos', async () => {
  const p = mundo([700]);
  await sinRuido(() => recalcJobCobradoForInvoice(700, p));
  assert.deepEqual(cobrados(p), { 10: '121.00', 11: '151.25', 12: '61.09' });
});

test('SCRUM-2016 p.3 · 🔴 cobro por WEBHOOK de la recapitulativa: recalcula los tres trabajos', async () => {
  const p = mundo([700]);
  await sinRuido(() => recalcJobCobradoForCharge(9700, p));
  assert.deepEqual(cobrados(p), { 10: '121.00', 11: '151.25', 12: '61.09' });
});

test('SCRUM-2016 p.3 · 🔴 cobro manual de la PARCIAL: encuentra su trabajo por el libro', async () => {
  const p = mundo([702]);
  await sinRuido(() => recalcJobCobradoForInvoice(702, p));
  assert.deepEqual(cobrados(p), { 10: '24.20' });
});

test('SCRUM-2016 p.3 · 🔴 regla 2 en la entrada: la marca de OTRO merchant no recalcula su trabajo', async () => {
  const p = mundo([707]);
  await sinRuido(() => recalcJobCobradoForInvoice(707, p));
  assert.deepEqual(p.escrituras, []);
});

// ── el reparto, al céntimo ────────────────────────────────────────────────────────────────

test('SCRUM-2016 p.3 · 🔴 100,00 € entre tres trabajos iguales: 33,34 + 33,33 + 33,33, ni un céntimo más ni menos', async () => {
  const partes = await Promise.all([20, 21, 22].map((j) => cobradoDe(j, [705])));
  assert.deepEqual(partes, ['33.34', '33.33', '33.33']);
});

test('SCRUM-2016 p.3 · 🔴 el reparto SIEMPRE suma el total: 2.000 repartos, positivos y negativos', () => {
  let semilla = 2016;
  const azar = (n) => { semilla = (semilla * 48271) % 2147483647; return semilla % n; };
  let negativos = 0;
  for (let i = 0; i < 2000; i++) {
    const total = D(azar(1_000_000) - 500_000).div(100);
    if (total.isNegative()) negativos++;
    const pesos = new Map(Array.from({ length: 1 + azar(6) }, (_, k) => [k + 1, D(1 + azar(90_000)).div(1000)]));
    const partes = [...repartirEntreTrabajos(total, pesos).values()];
    assert.equal(partes.length, pesos.size);
    assert.equal(partes.reduce((s, x) => s.plus(x), D(0)).toFixed(2), total.toFixed(2), `total ${total} · ${pesos.size} trabajos`);
    assert.ok(partes.every((x) => x.decimalPlaces() <= 2), 'cada parte, en céntimos enteros');
  }
  assert.ok(negativos > 500 && negativos < 1500, `CIEGO: ${negativos} negativos de 2000`);
});

test('SCRUM-2016 p.3 · pesos que suman cero: a partes iguales, sin perder el dinero', () => {
  const partes = repartirEntreTrabajos(D('10.01'), new Map([[1, D(0)], [2, D(0)]]));
  assert.deepEqual([...partes].map(([id, x]) => [id, x.toFixed(2)]), [[1, '5.01'], [2, '5.00']]);
});

// ── lo que lee la ficha (S4) ──────────────────────────────────────────────────────────────

test('SCRUM-2016 p.3 · la lectura: para cada trabajo, la factura entera en `total` y lo suyo en `parteDelTrabajo`', async () => {
  const p = mundo([700, 701, 702, 703, 704]);
  const de = await facturasDeAlbaran(p, [{ id: 10, merchantId: M }, { id: 12, merchantId: M }, { id: 13, merchantId: M }]);
  const ver = (id) => (de.get(id) ?? []).map((f) => [f.id, f.rectifiesId, f.total.toFixed(2), f.parteDelTrabajo.toFixed(2)]);
  assert.deepEqual(ver(10), [
    [700, null, '333.34', '121.00'], [701, 700, '-333.34', '-121.00'], [702, null, '24.20', '24.20'], [703, null, '9.99', '9.99'],
  ]);
  assert.deepEqual(ver(12), [[700, null, '333.34', '61.09'], [701, 700, '-333.34', '-61.09']]);
  assert.deepEqual([...de.keys()].sort(), [10, 12], 'ni el 11 (no pedido) ni el 13 (sin facturas)');
});

// SCRUM-1731 · las mutaciones que este fichero afirma: cada una, aplicada SOLA sobre `src/` y con
// `dist/` reconstruido, tumba el test que nombra `cae`. Los cuatro campos, LITERALES (SCRUM-757).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/job.service.ts',
    cae: 'SCRUM-2016 p.3 · 🔴 la recapitulativa cobrada cuenta en cada trabajo SOLO su parte, y las partes suman la factura',
    de: '...deAlbaran.map((f) => ({ status: f.status, importe: f.parteDelTrabajo })),',
    a: '...deAlbaran.map((f) => ({ status: f.status, importe: f.total })),' },
  { fichero: 'src/modules/jobs/domain/job.service.ts',
    cae: 'SCRUM-2016 p.3 · 🔴 la PARCIAL cobrada sube el cobrado una vez, aunque tenga dos líneas en el libro',
    de: '...deAlbaran.map((f) => ({ status: f.status, importe: f.parteDelTrabajo })),', a: '' },
  { fichero: 'src/modules/jobs/domain/job.service.ts',
    cae: 'SCRUM-2016 p.3 · 🔴 cobro MANUAL de la recapitulativa: recalcula los tres trabajos',
    de: 'for (const jobId of await trabajosDeLaFacturaDeAlbaran(prismaClient, marcada, inv.merchantId)) {',
    a: 'for (const jobId of (await trabajosDeLaFacturaDeAlbaran(prismaClient, marcada, inv.merchantId)).slice(0, 1)) {' },
  { fichero: 'src/modules/jobs/domain/facturasDeAlbaran.ts',
    cae: 'SCRUM-2016 p.3 · 🔴 cobro manual de la PARCIAL: encuentra su trabajo por el libro',
    de: 'OR: [{ invoiceId }, { id: { in: libro.map((l) => l.albaranId) } }]', a: 'OR: [{ invoiceId }]' },
  { fichero: 'src/modules/jobs/domain/facturasDeAlbaran.ts',
    cae: 'SCRUM-2016 p.3 · 🔴 la rectificativa de la recapitulativa resta en cada trabajo su parte',
    de: 'OR: [{ id: { in: marcadas } }, { rectifiesId: { in: marcadas } }]', a: 'OR: [{ id: { in: marcadas } }]' },
  { fichero: 'src/modules/jobs/domain/facturasDeAlbaran.ts',
    cae: 'SCRUM-2016 p.3 · 🔴 la de convertir-en-factura (con presupuesto) cuenta UNA vez',
    de: 'where: { merchantId, quoteId: null, OR:', a: 'where: { merchantId, OR:' },
  { fichero: 'src/modules/jobs/domain/facturasDeAlbaran.ts',
    cae: 'SCRUM-2016 p.3 · 🔴 100,00 € entre tres trabajos iguales: 33,34 + 33,33 + 33,33, ni un céntimo más ni menos',
    de: 'e.enteros.plus(conUnoMas.has(e.id) ? 1 : 0)', a: 'e.enteros' },
  { fichero: 'src/modules/jobs/domain/facturasDeAlbaran.ts',
    cae: 'SCRUM-2016 p.3 · 🔴 regla 2 en la entrada: la marca de OTRO merchant no recalcula su trabajo',
    de: 'where: { merchantId, OR: [{ invoiceId }, { id: { in: libro.map((l) => l.albaranId) } }] }, // regla 2',
    a: 'where: { OR: [{ invoiceId }, { id: { in: libro.map((l) => l.albaranId) } }] },' },
  { fichero: 'src/modules/jobs/domain/facturasDeAlbaran.ts',
    cae: 'SCRUM-2016 p.3 · pesos que suman cero: a partes iguales, sin perder el dinero',
    de: 'const exacto = suma.isZero()', a: 'const exacto = false' },
];
