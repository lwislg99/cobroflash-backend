// tests/scrum1980-facturable-del-trabajo.test.mjs — SCRUM-1980 Fase 1, tramo SERVIDOR (S1)
//
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// «Presupuesto del trabajo»: elegir partes y gastos de un trabajo y abrir el presupuesto en
// borrador. El servidor dice QUÉ se puede elegir (DISEÑO-1980.md §3 y §4.1, la «S1-a»):
//   `GET /admin/jobs/:id/facturable` — solo admin, solo lectura, tenencia por `merchantId`.
//
// Lo que este test fija:
//   ① PUERTA: solo admin (el técnico, 403); trabajo de otro negocio o inexistente, 404; id fuera de
//     la columna, 400. La ruta va en ADMIN_ONLY_ROUTES y NO en TECNICO_ALLOWED.
//   ② LOS CINCO MOTIVOS, en el orden de §3, con el documento que tiene el parte cuando lo hay.
//   ③ 🔴 «EN UN ALBARÁN» aunque el albarán NO esté facturado (el doble cobro de §1.6).
//   ④ LAS LÍNEAS: mano de obra y luego materiales; `tax` en fracción; importes del motor de la factura.
//   ⑤ GASTOS: coste (base o ticket) y dónde están ya valorados.
//   ⑥ AVISO: lo ya facturado del trabajo, de cualquier origen, sin las anuladas.
//   ⑦ REGLA 2: nada de otro negocio se cuela (partes, albaranes, facturas, gastos).
//
// ── EL BANCO ────────────────────────────────────────────────────────────────────────────────────
// Las rutas y servicios reales de `dist/`, con la base doblada por `_envio-doblado.mjs`, y la PILA
// ENTERA de la ruta (su `requireRole` incluido). El doble entiende SOLO las formas de consulta que
// usa este código; una forma nueva LANZA, para que no se lea como «no hay nada» (A3).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(path.join(RAIZ, 'package.json'));
const RUTAS_TRABAJOS = '../dist/modules/jobs/app/routes/jobs.routes.js';

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/facturableDelTrabajo.ts',
    de: "where: { merchantId, parteId: { in: parteIds } },", a: "where: { merchantId, parteId: { in: [] as number[] } },",
    cae: 'SCRUM-1980 · ③ 🔴 un parte que salió hacia un albarán NO se elige, aunque el albarán esté sin facturar' },
  { fichero: 'src/modules/jobs/domain/facturableDelTrabajo.ts',
    de: "where: { merchantId, parteId: { in: parteIds } },", a: "where: { parteId: { in: parteIds } },",
    cae: 'SCRUM-1980 · ⑦ regla 2: el parte de OTRO negocio con el mismo jobId no sale; su albarán no marca el mío' },
  { fichero: 'src/modules/jobs/domain/facturableDelTrabajo.ts',
    de: "const vivas = facturasDelTrabajo.filter((f) => f.status !== 'annulled');", a: 'const vivas = facturasDelTrabajo;',
    cae: 'SCRUM-1980 · ⑥ el aviso suma lo facturado de TODOS los orígenes y no cuenta las anuladas' },
  { fichero: 'src/modules/jobs/domain/facturableDelTrabajo.ts',
    de: 'where: { merchantId, id: { in: idsGasto } },', a: 'where: { merchantId: -1, id: { in: idsGasto } },',
    cae: 'SCRUM-1980 · ⑤b gasto ya facturado (F2): sale con su factura y cuenta en lo ya facturado' },
];

const OTRO = 9999;
const TEC = 11;

// ── EL DOBLE ────────────────────────────────────────────────────────────────────────────────────
function cumple(fila, where) {
  for (const [k, v] of Object.entries(where)) {
    if (k === 'OR') { if (!v.some((w) => cumple(fila, w))) return false; continue; }
    if (v && typeof v === 'object' && 'in' in v) { if (!v.in.includes(fila[k])) return false; continue; }
    if (v && typeof v === 'object' && 'not' in v) { if (fila[k] === v.not) return false; continue; }
    if (v && typeof v === 'object') throw new Error(`el doble no entiende ${k}: ${JSON.stringify(v)}`);
    if (fila[k] !== v) return false;
  }
  return true;
}
const proyectar = (f, select) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, structuredClone(f[k] ?? null)])) : structuredClone(f));

function banco({ jobs = [], partes = [], albaranes = [], libro = [], facturas = [], quotes = [], gastos = [] } = {}) {
  const M = (x) => ({ merchantId: MERCHANT, ...x });
  const T = {
    job: jobs.map((j) => M({ quoteId: null, operarioId: null, assignedUserId: null, assignees: [], customerId: 3, titulo: 't', ...j })),
    parte: partes.map((p) => M({ estado: 'firmado', invoiceId: null, customerId: 3, fecha: new Date('2026-12-01'), lineas: [], ...p })),
    albaran: albaranes.map((a) => M({ jobId: null, parteId: null, invoiceId: null, ...a })),
    libro: libro.map((l) => M(l)),
    // `createdAt` y `rectifiesId`, como en la tabla: los lee el reparto de las de albarán (SCRUM-2086).
    factura: facturas.map((f) => M({ status: 'pending', quoteId: null, rectifiesId: null, createdAt: new Date('2026-12-01'), ...f })),
    quote: quotes.map((q) => M({ jobId: null, lines: [], tiers: null, quoteNumber: q.id, revision: 0, ...q })),
    gasto: gastos.map((g) => M({ quoteId: null, jobId: null, providerId: null, teamMemberId: null, receiptData: null,
      concept: 'x', amount: 1, baseAmount: null, date: new Date('2026-12-02'), ...g })),
  };
  const ordenarPorFecha = (xs) => xs.sort((a, b) => a.fecha - b.fecha || a.id - b.id);
  inyectarBase({
    'job.findFirst': ({ where }) => { const j = T.job.find((x) => cumple(x, where)); return j ? structuredClone(j) : null; },
    'job.findMany': ({ where }) => T.job.filter((x) => cumple(x, where)).map((x) => structuredClone(x)),
    'parteTrabajo.findMany': ({ where, select }) => ordenarPorFecha(T.parte.filter((x) => cumple(x, where))).map((x) => proyectar(x, select)),
    'albaran.findMany': ({ where, select }) => T.albaran.filter((x) => cumple(x, where)).map((x) => proyectar(x, select)),
    'albaranLineaFacturada.findMany': ({ where, select }) => T.libro.filter((x) => cumple(x, where)).map((x) => proyectar(x, select)),
    'invoice.findMany': ({ where, select }) => T.factura.filter((x) => cumple(x, where)).map((x) => proyectar(x, select)),
    'quote.findMany': ({ where, select }) => {
      if (where.OR) { // dondeEstanValorados: `lines` con array_contains de { gastoId }
        const casa = (q, c) => {
          if (c.lines?.array_contains) return c.lines.array_contains.every((m) => (q.lines || []).some((l) => l.gastoId === m.gastoId));
          if (c.tiers?.array_contains) return false; // ningún presupuesto de este banco lleva tiers
          throw new Error(`el doble no entiende esta condición de quote.findMany: ${JSON.stringify(c)}`);
        };
        return T.quote.filter((q) => q.merchantId === where.merchantId && where.OR.some((c) => casa(q, c)))
          .sort((a, b) => a.id - b.id).map((q) => proyectar(q, select));
      }
      return T.quote.filter((x) => cumple(x, where)).map((x) => proyectar(x, select));
    },
    'customer.findMany': () => [],
    'expense.findMany': ({ where, select }) => T.gasto.filter((x) => cumple(x, where)).map((x) => proyectar(x, select)),
  });
  const doble = requiere.resolve('./dist/core/db/prisma.js');
  for (const k of Object.keys(requiere.cache)) {
    if (k !== doble && k.includes(`${path.sep}dist${path.sep}`)) delete requiere.cache[k];
  }
  return async (rol, jobId, tm = null) => {
    const router = moduloDeDist(RUTAS_TRABAJOS).default;
    const capa = router.stack.find((l) => l.route && l.route.path === '/:id/facturable' && l.route.methods.get);
    assert.ok(capa, '🔴 no hay GET /:id/facturable en el router de trabajos');
    const r = { status: 200, data: undefined };
    const res = {
      status(s) { r.status = s; return res; },
      json(j) { r.data = JSON.parse(JSON.stringify(j)); r.fin = true; return res; },
      setHeader() {}, end() { r.fin = true; return res; },
    };
    const req = reqDeSesion({ rol, merchantId: MERCHANT, teamMemberId: tm, params: { id: String(jobId) }, query: {}, body: undefined });
    for (const c of capa.route.stack) {
      let siguio = false;
      await c.handle(req, res, () => { siguio = true; });
      if (!siguio || r.fin) break;
    }
    return r;
  };
}

const L = (bloque, descripcion, unds, precioUnitario, tipoIva) => ({ bloque, descripcion, unds, precioUnitario, tipoIva });
const CON_PRECIO = [L('mano_obra', 'Mano de obra', 2, 40, 21)];

// ── ① LA PUERTA ─────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1980 · ① 🔴 el técnico recibe 403 (dinero = admin), aunque el trabajo sea suyo', async () => {
  const llamar = banco({ jobs: [{ id: 7, operarioId: TEC }], partes: [{ id: 1, numero: 'PT-1', jobId: 7, lineas: CON_PRECIO }] });
  const r = await llamar('tecnico', 7, TEC);
  assert.equal(r.status, 403, JSON.stringify(r.data));
  assert.equal(r.data?.partes, undefined, 'no sale ni una fila');
});

test('SCRUM-1980 · ① trabajo de OTRO negocio o inexistente: 404 · id fuera de la columna: 400', async () => {
  const llamar = banco({ jobs: [{ id: 7 }, { id: 8, merchantId: OTRO }], partes: [{ id: 1, numero: 'PT-1', jobId: 8, merchantId: OTRO }] });
  assert.equal((await llamar('admin', 8)).status, 404);
  assert.equal((await llamar('admin', 424242)).status, 404);
  assert.equal((await llamar('admin', 2 ** 31)).status, 400);
  assert.equal((await llamar('admin', 7)).status, 200, 'SUELO: el suyo sí responde');
});

test('SCRUM-1980 · ① la ruta es ADMIN-ONLY declarada: en ADMIN_ONLY_ROUTES y fuera de TECNICO_ALLOWED', () => {
  const { TECNICO_ALLOWED } = requiere('./dist/core/http/adminRouteDeclarations.js');
  const { ADMIN_ONLY_ROUTES } = requiere('./dist/core/http/adminOnlyRoutes.js');
  const forma = (p) => p.split('/').map((s) => (s.startsWith(':') || /^\d+$/.test(s) ? ':p' : s)).join('/');
  assert.ok(ADMIN_ONLY_ROUTES.some((r) => r.method === 'GET' && forma(r.path) === '/admin/jobs/:p/facturable'),
    '🔴 falta en ADMIN_ONLY_ROUTES: el test de staging no le exigiría 403 al técnico');
  assert.ok(!TECNICO_ALLOWED.some((r) => r.method === 'GET' && forma(r.path) === '/admin/jobs/:p/facturable'));
});

// ── ② LOS CINCO MOTIVOS ─────────────────────────────────────────────────────────────────────────
test('SCRUM-1980 · ② cada parte sale seleccionable o con SU motivo y el documento que lo tiene', async () => {
  const llamar = banco({
    jobs: [{ id: 7, customerId: 3 }],
    partes: [
      { id: 1, numero: 'PT-1', jobId: 7, lineas: CON_PRECIO },                                    // libre
      { id: 2, numero: 'PT-2', jobId: 7, estado: 'borrador', lineas: CON_PRECIO },                // sin firmar
      { id: 3, numero: 'PT-3', jobId: 7, invoiceId: 50, lineas: CON_PRECIO },                     // facturado
      { id: 4, numero: 'PT-4', jobId: 7, lineas: CON_PRECIO },                                    // en albarán
      { id: 5, numero: 'PT-5', jobId: 7, lineas: [L('mano_obra', 'Revisión', 1, null, null)] },   // sin precio
      { id: 6, numero: 'PT-6', jobId: 7, customerId: 4, lineas: CON_PRECIO },                    // otro cliente
      { id: 9, numero: 'PT-9', jobId: 7, customerId: null, lineas: CON_PRECIO },                  // sin cliente
    ],
    albaranes: [{ id: 70, numero: 'ALB-2026-007', parteId: 4, jobId: 7 }],
    facturas: [{ id: 50, number: 'F-2026-031', total: 96.8 }],
  });
  const r = await llamar('admin', 7);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const porId = Object.fromEntries(r.data.partes.map((p) => [p.id, [p.seleccionable, p.motivo ?? null, p.documento ?? null]]));
  assert.deepEqual(porId, {
    1: [true, null, null],
    2: [false, 'sin_firmar', null],
    3: [false, 'facturado', { tipo: 'factura', id: 50, numero: 'F-2026-031' }],
    4: [false, 'en_albaran', { tipo: 'albaran', id: 70, numero: 'ALB-2026-007' }],
    5: [false, 'sin_precio', null],
    6: [false, 'otro_cliente', null],
    9: [false, 'otro_cliente', null],
  });
});

test('SCRUM-1980 · ② el PRIMER motivo que falla es el que se dice (orden de §3): sin firmar gana a todo', async () => {
  const llamar = banco({
    jobs: [{ id: 7 }],
    partes: [{ id: 1, numero: 'PT-1', jobId: 7, estado: 'borrador', invoiceId: 50, customerId: 4, lineas: [] }],
    albaranes: [{ id: 70, numero: 'ALB-1', parteId: 1 }],
    facturas: [{ id: 50, number: 'F-1', total: 1 }],
  });
  const r = await llamar('admin', 7);
  assert.equal(r.data.partes[0].motivo, 'sin_firmar');
});

// ── ③ EN UN ALBARÁN ─────────────────────────────────────────────────────────────────────────────
test('SCRUM-1980 · ③ 🔴 un parte que salió hacia un albarán NO se elige, aunque el albarán esté sin facturar', async () => {
  const llamar = banco({
    jobs: [{ id: 7 }],
    partes: [{ id: 4, numero: 'PT-4', jobId: 7, lineas: CON_PRECIO }],
    albaranes: [{ id: 70, numero: 'ALB-2026-007', parteId: 4, jobId: 7, invoiceId: null }],
  });
  const p = (await llamar('admin', 7)).data.partes[0];
  assert.equal(p.seleccionable, false, '🔴 el parte del albarán se ofrece: es el doble cobro de §1.6');
  assert.equal(p.motivo, 'en_albaran');
});

// ── ④ LAS LÍNEAS ────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1980 · ④ líneas en orden de documento (mano de obra, luego materiales), tax en FRACCIÓN, importes del motor', async () => {
  const llamar = banco({
    jobs: [{ id: 7 }],
    partes: [{ id: 1, numero: 'PT-1', jobId: 7, lineas: [
      L('materiales', 'Codo cobre', 3, 2.5, 10),
      L('mano_obra', 'Montaje', 2, 40, 21),
      L('materiales', 'Tubo 22', 1, 12, 21),
    ] }],
  });
  const p = (await llamar('admin', 7)).data.partes[0];
  assert.deepEqual(p.lineas, [
    { concept: 'Montaje', qty: 2, price: 40, tax: 0.21 },
    { concept: 'Codo cobre', qty: 3, price: 2.5, tax: 0.1 },
    { concept: 'Tubo 22', qty: 1, price: 12, tax: 0.21 },
  ]);
  assert.equal(p.nLineas, 3);
  assert.equal(p.base, 99.5);                                         // 80 + 7,5 + 12
  assert.deepEqual(p.ivaPorTipo, [{ tipo: 21, base: 92, cuota: 19.32 }, { tipo: 10, base: 7.5, cuota: 0.75 }]);
  assert.equal(p.total, 119.57);
});

test('SCRUM-1980 · ④ sin precios: sin líneas ni importes que inventar (null), y se dice cuántas líneas tiene', async () => {
  const llamar = banco({ jobs: [{ id: 7 }], partes: [{ id: 5, numero: 'PT-5', jobId: 7,
    lineas: [L('mano_obra', 'Revisión', 1, 30, 21), L('materiales', 'Junta', 1, null, null)] }] });
  const p = (await llamar('admin', 7)).data.partes[0];
  assert.deepEqual([p.lineas, p.base, p.ivaPorTipo, p.total, p.nLineas], [null, null, null, null, 2]);
});

// ── ⑤ GASTOS ────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1980 · ⑤ gastos del trabajo (los dos caminos) con su coste, «(ticket)» sin base, y dónde están valorados', async () => {
  const llamar = banco({
    jobs: [{ id: 7, quoteId: 60 }],
    quotes: [{ id: 60, jobId: 7 }, { id: 61, quoteNumber: 44, lines: [{ concept: 'grifo', qty: 1, price: 80, gastoId: 3 }] }],
    gastos: [
      { id: 1, jobId: 7, concept: 'Tubería cobre 22 mm', amount: 55.66, baseAmount: 46, date: new Date('2026-12-03') },
      { id: 2, quoteId: 60, concept: 'Desplazamiento', amount: 15, date: new Date('2026-12-02') }, // histórico, sin base
      { id: 3, jobId: 7, concept: 'Grifo monomando', amount: 60, baseAmount: 49.59, date: new Date('2026-12-04') },
      { id: 4, jobId: 8, concept: 'de otro trabajo' },
      { id: 5, jobId: 7, merchantId: OTRO, concept: 'de otro negocio' },
    ],
  });
  const r = await llamar('admin', 7);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const g = r.data.gastos.map((x) => [x.id, x.concept, x.coste, x.deTicket, x.valoradoEn && x.valoradoEn.quoteId]);
  assert.deepEqual(g, [
    [2, 'Desplazamiento', 15, true, null],          // por fecha: el más antiguo primero
    [1, 'Tubería cobre 22 mm', 46, false, null],
    [3, 'Grifo monomando', 49.59, false, 61],       // ya en el presupuesto 61
  ]);
  assert.deepEqual(r.data.gastos.map((x) => x.facturadoEn), [null, null, null], 'ninguno cobrado todavía');
});

// SCRUM-1980 F2 · el gasto que cobró la factura del trabajo (`Expense.invoiceId`) sale con su factura y
// cuenta en el aviso. Así la pantalla no lo vuelve a ofrecer ni para la factura ni para el presupuesto.
test('SCRUM-1980 · ⑤b gasto ya facturado (F2): sale con su factura y cuenta en lo ya facturado', async () => {
  const llamar = banco({
    jobs: [{ id: 7 }],
    gastos: [
      { id: 1, jobId: 7, concept: 'Tubería', amount: 10, invoiceId: 57, date: new Date('2026-12-03') },
      { id: 2, jobId: 7, concept: 'Libre', amount: 5, date: new Date('2026-12-04') },
    ],
    facturas: [{ id: 57, number: 'F-57', total: 72.6 }],
  });
  const r = await llamar('admin', 7);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data.gastos.map((x) => [x.id, x.facturadoEn]), [
    [1, { tipo: 'factura', id: 57, numero: 'F-57' }],
    [2, null],
  ]);
  assert.deepEqual(r.data.yaFacturadoDelTrabajo, { importe: 72.6, n: 1 });
});

// ── ⑥ EL AVISO ──────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1980 · ⑥ el aviso suma lo facturado de TODOS los orígenes y no cuenta las anuladas', async () => {
  const llamar = banco({
    jobs: [{ id: 7, quoteId: 60 }],
    quotes: [{ id: 60, jobId: 7 }, { id: 62, jobId: 7 }],
    partes: [{ id: 1, numero: 'PT-1', jobId: 7, invoiceId: 52, lineas: CON_PRECIO }],
    albaranes: [{ id: 70, numero: 'ALB-1', jobId: 7, invoiceId: 53 }, { id: 71, numero: 'ALB-2', jobId: 7 }],
    libro: [{ albaranId: 71, invoiceId: 54 }],
    facturas: [
      { id: 50, number: 'F-50', total: 1000, quoteId: 60 },                     // del presupuesto (señal)
      { id: 51, number: 'F-51', total: 999, quoteId: 62, status: 'annulled' },  // anulada: no cuenta
      { id: 52, number: 'F-52', total: 96.8 },                                  // de un parte
      { id: 53, number: 'F-53', total: 50 },                                    // de un albarán entero
      { id: 54, number: 'F-54', total: 20.2 },                                  // parcial de un albarán
      { id: 55, number: 'F-55', total: 7777 },                                  // de nadie de este trabajo
      { id: 56, number: 'F-56', total: 8888, quoteId: 60, merchantId: OTRO },   // otro negocio
    ],
  });
  const r = await llamar('admin', 7);
  assert.deepEqual(r.data.yaFacturadoDelTrabajo, { importe: 1167, n: 4 });
});

test('SCRUM-1980 · ⑥ un trabajo sin nada facturado: 0 y 0 (la pantalla no avisa)', async () => {
  const r = await banco({ jobs: [{ id: 7 }] })('admin', 7);
  assert.deepEqual(r.data, { partes: [], gastos: [], yaFacturadoDelTrabajo: { importe: 0, n: 0 } });
});

// ── ⑦ REGLA 2 ───────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1980 · ⑦ regla 2: el parte de OTRO negocio con el mismo jobId no sale; su albarán no marca el mío', async () => {
  const llamar = banco({
    jobs: [{ id: 7 }],
    partes: [{ id: 1, numero: 'PT-1', jobId: 7, lineas: CON_PRECIO }, { id: 2, numero: 'AJENO', jobId: 7, merchantId: OTRO, lineas: CON_PRECIO }],
    albaranes: [{ id: 70, numero: 'ALB-AJENO', parteId: 1, merchantId: OTRO }],
  });
  const r = await llamar('admin', 7);
  assert.deepEqual(r.data.partes.map((p) => [p.numero, p.seleccionable]), [['PT-1', true]]);
});
