// tests/scrum2014f-lineas-del-presupuesto.test.mjs — SCRUM-2014f, tramo SERVIDOR (S1)
//
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// LA FACTURA DEL TRABAJO NACE CON LAS LÍNEAS DEL PRESUPUESTO ACEPTADO. Hasta hoy, un trabajo que venía de
// un presupuesto aceptado abría la factura con «Base 0,00 €» (S6, SCRUM-2014 c.23394 ②; S2 c.23431).
//
// Encargo del orquestador (11-dic, noche); decisión del fundador «sia todas las que veas necesarias»
// (panel, 18:11Z) para EMPEZAR. GO de emisión de la pieza 2: `go-emision-2014` (07:16:53Z).
//
// Lo que este test fija, sobre `GET /admin/jobs/:id/facturable` y `POST /admin/jobs/:id/facturar` del
// router REAL de trabajos, con `emitInvoice` DE VERDAD (`dist/`) y el banco con estado de la casa:
//   ① EL PRESUPUESTO SALE: con sus líneas (las que su factura de siempre llevaría: dto aplicado), su número
//     y los gastos que valora. CONTROL NEGATIVO: sin presupuesto, o sin aceptar, la respuesta es la de antes.
//   ② SU REGLA: no se ofrece si ya tiene factura que valga (anulada, no: SCRUM-2195), si es de otro cliente, si se cobra por
//     tramos, con el descuento C, sin importe, con suplidos, con causa, o si valora un gasto ya cobrado o ajeno.
//   ③ SE FACTURA CON ÉL: la factura lleva su `quoteId` (lo que cuentan C3 y C4), las líneas son LAS DEL
//     EDITOR, y se marcan los partes y gastos elegidos y los gastos que el presupuesto valora.
//   ④ EL CANDADO: dos veces → 409; y si otra factura suya entra MIENTRAS se espera el cerrojo, 409 sin
//     consumir número (el recuento va dentro del cerrojo, antes de pedir número).
//   ⑤ LO QUE NO VALE: un presupuesto que no es el del trabajo, uno por tramos, un gasto suyo elegido aparte,
//     `presupuestoId` en el modo de siempre o mal formado. Nada se emite.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import { banco, reiniciar, requiere, rutaDe, M_ES, asentar, prisma as prismaDelBanco } from './_banco-emision-con-estado.mjs';
import { casa } from './_where-como-prisma.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

/** Lo que el meta-guard muta (scripts/meta-guard-mutaciones.mjs). `cae`, literal. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'quoteId: presupuestoId ?? null,',
    a: 'quoteId: null,',
    cae: 'SCRUM-2014f · ③ la factura lleva el quoteId del presupuesto, las líneas del editor, y marca lo suyo',
  },
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'if (suyas !== 0) throw new Error(ALGO_YA_FACTURADO_EN_LA_TX);',
    a: '',
    cae: 'SCRUM-2014f · ④ 🔴 otra factura del presupuesto entra mientras se espera el cerrojo → 409, sin consumir número',
  },
  {
    fichero: 'src/modules/jobs/domain/facturableDelTrabajo.ts',
    de: "if (nTramos > 1) return { ...fila, motivo: 'por_tramos' };",
    a: '',
    cae: 'SCRUM-2014f · ② no se ofrece: por tramos, descuento C, sin importe, suplidos, causa, gasto cobrado o ajeno',
  },
  {
    fichero: 'src/modules/jobs/domain/facturableDelTrabajo.ts',
    de: "if (primera) return { ...fila, motivo: 'facturado', documento: { tipo: 'factura', id: primera.id, numero: primera.number } };",
    a: '',
    cae: 'SCRUM-2014f · ② no se ofrece si ya tiene una factura suya viva; anulada, se vuelve a ofrecer (lo que cuentan C3 y C4)',
  },
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'if (repetido !== undefined) return { ok: false, status: 409, error: \'gasto_no_seleccionable\', gastoId: repetido };',
    a: '',
    cae: 'SCRUM-2014f · ⑤ un gasto que el presupuesto ya valora no se elige además: 409, nada emitido',
  },
];

// ── LAS TABLAS DEL TRABAJO, envolviendo al prisma del banco (las de scrum2014, más el presupuesto) ──
let T;
const sel = (f, select) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, f[k] ?? null])) : { ...f });
function ordenar(filas, orderBy) {
  if (!orderBy) return filas;
  const claves = (Array.isArray(orderBy) ? orderBy : [orderBy]).map((o) => {
    const [[campo, sentido], ...resto] = Object.entries(o);
    assert.ok(!resto.length && (sentido === 'asc' || sentido === 'desc'), `🔴 el doble no sabe ordenar por ${JSON.stringify(o)}`);
    return [campo, sentido === 'desc' ? -1 : 1];
  });
  return [...filas].sort((a, b) => {
    for (const [c, s] of claves) { if (a[c] > b[c]) return s; if (a[c] < b[c]) return -s; }
    return 0;
  });
}
const tabla = (nombre) => ({
  findFirst: async (a) => { const f = T[nombre].find((x) => casa(x, a?.where)); return f ? sel(f, a?.select) : null; },
  findMany: async (a) => ordenar(T[nombre].filter((x) => casa(x, a?.where)), a?.orderBy).map((x) => sel(x, a?.select)),
  count: async (a) => T[nombre].filter((x) => casa(x, a?.where)).length,
  updateMany: async (a) => {
    const filas = T[nombre].filter((x) => casa(x, a?.where));
    for (const f of filas) Object.assign(f, a.data ?? {});
    return { count: filas.length };
  },
});
/** El presupuesto: la tabla del BANCO (C6 y el PDF la leen ahí), con la consulta de `dondeEstanValorados`. */
const presupuestos = () => banco.tablas.quote;
const modeloQuote = () => ({
  findMany: async (a) => {
    const where = a?.where ?? {};
    if (where.OR && where.OR.some((c) => c.lines || c.tiers)) { // dondeEstanValorados: lines con array_contains
      const contiene = (q, c) => {
        if (c.lines?.array_contains) return c.lines.array_contains.every((m) => (q.lines || []).some((l) => String(l.gastoId) === String(m.gastoId)));
        if (c.tiers?.array_contains) return false; // ningún presupuesto de este banco lleva tiers
        throw new Error(`🔴 el doble no entiende esta condición: ${JSON.stringify(c)}`);
      };
      return presupuestos().filter((q) => q.merchantId === where.merchantId && where.OR.some((c) => contiene(q, c)))
        .sort((x, y) => x.id - y.id).map((q) => sel(q, a?.select));
    }
    return ordenar(presupuestos().filter((q) => casa(q, where)), a?.orderBy).map((q) => sel(q, a?.select));
  },
  count: async (a) => presupuestos().filter((q) => casa(q, a?.where)).length,
  findFirst: async (a) => { const q = presupuestos().find((x) => casa(x, a?.where)); return q ? sel(q, a?.select) : null; },
  findUnique: async (a) => { const q = presupuestos().find((x) => casa(x, a?.where)); return q ? sel(q, a?.select) : null; },
});
const MODELOS = {
  job: () => tabla('job'),
  parteTrabajo: () => tabla('parte'),
  albaran: () => tabla('albaran'),
  albaranLineaFacturada: () => tabla('libro'),
  expense: () => tabla('gasto'),
  quote: modeloQuote,
};
const envolver = (base) => new Proxy({}, {
  get: (_t, prop) => {
    if (MODELOS[prop]) return MODELOS[prop]();
    if (prop === '$transaction') {
      const tr = base.$transaction;
      return tr === undefined ? undefined : (cb) => tr((tx) => cb(envolver(tx)));
    }
    return base[prop];
  },
});
const fPrisma = rutaDe('dist/core/db/prisma.js');
requiere.cache[fPrisma] = { id: fPrisma, filename: fPrisma, loaded: true, exports: { prisma: envolver(prismaDelBanco) } };

const router = requiere(rutaDe('dist/modules/jobs/app/routes/jobs.routes.js')).default;

async function llamar({ metodo, ruta, jobId, body, rol = 'admin' }) {
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route?.methods?.[metodo]);
  assert.ok(capa, `🔴 el router de trabajos no tiene ${metodo.toUpperCase()} ${ruta}`);
  let salida = null;
  const res = {
    status(c) { this._c = c; return this; },
    json(b) { salida = { code: this._c ?? 200, body: JSON.parse(JSON.stringify(b)) }; return this; },
    setHeader() { return this; },
  };
  const req = reqDeSesion({ rol, merchantId: M_ES, teamMemberId: null, params: { id: String(jobId) }, query: {}, body, headers: {} });
  for (const l of capa.route.stack) {
    let siguio = false;
    await l.handle(req, res, () => { siguio = true; });
    if (!siguio || salida) break;
  }
  await asentar();
  return salida;
}
const facturable = (jobId) => llamar({ metodo: 'get', ruta: '/:id/facturable', jobId });
const facturar = (jobId, body) => llamar({ metodo: 'post', ruta: '/:id/facturar', jobId, body });

// ── LOS DATOS ───────────────────────────────────────────────────────────────────────────────────
const CLIENTE = 7414;
const JOB = 80;        // viene del presupuesto Q (aceptado)
const SIN_PRES = 81;   // no viene de ninguno
const Q = 600;
const L = (bloque, descripcion, unds, precioUnitario, tipoIva) => ({ bloque, descripcion, unds, precioUnitario, tipoIva });
/** Las líneas del presupuesto que el cliente aceptó (el dto de línea se aplica al facturar, SCRUM-887). */
const LINEAS_DEL_PRESUPUESTO = [
  { concept: 'Cambio de bañera por plato de ducha', qty: 1, price: 1000, tax: 0.21, dto: 10, description: 'Incluye retirada' },
  { concept: 'Mampara', qty: 1, price: 200, tax: 0.21 },
  { concept: 'Tubería cobre 22 mm', qty: 1, price: 60, tax: 0.21, gastoId: 16 },
];
// base 900 + 200 + 60 = 1160 · cuota 243,60 · total 1403,60
const presupuesto = (extra = {}) => ({
  id: Q, merchantId: M_ES, customerId: CLIENTE, jobId: JOB, status: 'accepted', quoteNumber: 18, revision: 0,
  lines: structuredClone(LINEAS_DEL_PRESUPUESTO), tiers: null, discountGlobalAmount: null, total: '1403.60',
  paymentTerms: null, customBillingPlan: null, currency: 'EUR', docFooterText: null, chargeId: null, ...extra,
});

test.beforeEach(() => {
  reiniciar();
  const es = banco.tablas.merchant.find((m) => m.id === M_ES);
  es.llevaLibrosPorSii = false;
  banco.tablas.customer.push(
    { id: CLIENTE, merchantId: M_ES, name: 'Clienta de Lugo', legalName: null, taxId: null, email: null, phone: null, tipoDestinatario: null },
    { id: CLIENTE + 1, merchantId: M_ES, name: 'Otro cliente', legalName: null, taxId: null, email: null, phone: null, tipoDestinatario: null },
  );
  banco.tablas.quote.push(presupuesto());
  T = {
    job: [
      { id: JOB, merchantId: M_ES, quoteId: Q, customerId: CLIENTE },
      { id: SIN_PRES, merchantId: M_ES, quoteId: null, customerId: CLIENTE },
    ],
    parte: [
      { id: 1, merchantId: M_ES, jobId: JOB, customerId: CLIENTE, numero: 'PT-1', fecha: new Date('2026-12-03'), estado: 'firmado', invoiceId: null,
        lineas: [L('mano_obra', 'Extra: sellado', 1, 40, 21)] },
      { id: 2, merchantId: M_ES, jobId: SIN_PRES, customerId: CLIENTE, numero: 'PT-2', fecha: new Date('2026-12-03'), estado: 'firmado', invoiceId: null,
        lineas: [L('mano_obra', 'Revisión', 1, 50, 21)] },
    ],
    albaran: [],
    libro: [],
    gasto: [
      { id: 16, merchantId: M_ES, jobId: JOB, quoteId: null, concept: 'Tubería cobre 22 mm', amount: 55.66, baseAmount: 46, date: new Date('2026-12-04'), invoiceId: null },
      { id: 17, merchantId: M_ES, jobId: JOB, quoteId: null, concept: 'Desplazamiento', amount: 15, baseAmount: null, date: new Date('2026-12-04'), invoiceId: null },
    ],
  };
});

const nuevas = () => banco.tablas.invoice;
const gasto = (id) => T.gasto.find((g) => g.id === id);
const parte = (id) => T.parte.find((p) => p.id === id);
const lineasDe = (f) => (f.lines ?? []).map((l) => [l.concept, Number(l.qty), Number(l.price), Number(l.tax)]);
/** Lo que manda el editor abierto con el presupuesto: sus líneas (las de `facturable`), aquí sin tocar. */
const DEL_EDITOR = [
  { concept: 'Cambio de bañera por plato de ducha', qty: 1, price: 900, tax: 0.21, description: 'Incluye retirada' },
  { concept: 'Mampara', qty: 1, price: 200, tax: 0.21 },
  { concept: 'Tubería cobre 22 mm', qty: 1, price: 60, tax: 0.21 },
];

// ── ① EL PRESUPUESTO SALE, Y SIN ÉL TODO ES COMO ANTES ─────────────────────────────────────────
test('SCRUM-2014f · ① facturable trae el presupuesto aceptado con sus líneas, su número y sus gastos', async () => {
  const r = await facturable(JOB);
  assert.equal(r.code, 200, JSON.stringify(r.body));
  const p = r.body.presupuesto;
  assert.ok(p, '🔴 el trabajo viene de un presupuesto aceptado y facturable no lo trae');
  assert.equal(p.id, Q);
  assert.equal(p.numero, '#18');
  assert.equal(p.seleccionable, true, JSON.stringify(p));
  assert.equal(p.motivo, undefined);
  assert.deepEqual(p.lineas.map((l) => [l.concept, l.qty, l.price, l.tax]), [
    ['Cambio de bañera por plato de ducha', 1, 900, 0.21], // el dto de línea, aplicado (SCRUM-887)
    ['Mampara', 1, 200, 0.21],
    ['Tubería cobre 22 mm', 1, 60, 0.21],
  ]);
  assert.equal(p.lineas[0].description, 'Incluye retirada', 'la descripción viaja');
  assert.equal(p.lineas[0].dto, undefined, 'el dto no viaja: el precio ya es el neto');
  assert.equal(p.base, 1160);
  assert.equal(p.total, 1403.6);
  assert.deepEqual(p.gastoIds, [16], 'el gasto que valora');
});

test('SCRUM-2014f · ① CONTROL NEGATIVO: sin presupuesto, o sin aceptar, la respuesta es la de antes (sin la clave)', async () => {
  const sin = await facturable(SIN_PRES);
  assert.equal(sin.code, 200);
  assert.deepEqual(Object.keys(sin.body).sort(), ['gastos', 'partes', 'yaFacturadoDelTrabajo']);
  for (const status of ['draft', 'sent', 'rejected']) {
    banco.tablas.quote[0].status = status;
    const r = await facturable(JOB);
    assert.equal(r.code, 200);
    assert.equal('presupuesto' in r.body, false, `un presupuesto «${status}» no se ofrece`);
  }
});

// ── ② SU REGLA ─────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2014f · ② no se ofrece si ya tiene una factura suya viva; anulada, se vuelve a ofrecer (lo que cuentan C3 y C4)', async () => {
  // SCRUM-2195 · «que al anular o rectificar entera una factura se pueda volver a facturar lo mismo» (fundador,
  // 24-dic-2026, SCRUM-1656 c.24898). La anulada pedía aquí lo mismo que la viva.
  for (const status of ['pending', 'annulled']) {
    reiniciarFacturas();
    banco.tablas.invoice.push({ id: 950, merchantId: M_ES, customerId: CLIENTE, quoteId: Q, number: 'F-0950', total: '100', status, currency: 'EUR' });
    const p = (await facturable(JOB)).body.presupuesto;
    const viva = status !== 'annulled';
    assert.equal(p.seleccionable, !viva, status);
    assert.equal(p.motivo, viva ? 'facturado' : undefined, status);
    assert.deepEqual(p.documento, viva ? { tipo: 'factura', id: 950, numero: 'F-0950' } : undefined, status);
  }
});
function reiniciarFacturas() { banco.tablas.invoice.length = 0; }

test('SCRUM-2014f · ② no se ofrece: por tramos, descuento C, sin importe, suplidos, causa, gasto cobrado o ajeno', async () => {
  const casos = [
    ['otro_cliente', { customerId: CLIENTE + 1 }],
    ['por_tramos', { paymentTerms: 'FIFTY_FIFTY' }],
    ['por_tramos', { customBillingPlan: [{ percentage: 0.3, label: 'Señal' }, { percentage: 0.7, label: 'Final' }] }],
    ['descuento_global_varios_iva', { discountGlobalAmount: '50', lines: [{ concept: 'A', qty: 1, price: 100, tax: 0.21 }, { concept: 'B', qty: 1, price: 100, tax: 0.1 }], total: '221' }],
    ['sin_precio', { lines: [{ concept: 'A', qty: 1, price: 0, tax: 0.21 }], total: '0' }],
    ['con_suplidos', { lines: [{ concept: 'Tasa', qty: 1, price: 30, tax: 0, suplido: true }, { concept: 'Obra', qty: 1, price: 100, tax: 0.21 }], total: '151' }],
    ['con_causa', { lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0, causa: 'S2' }], total: '100' }],
    ['gasto_ajeno', { lines: [{ concept: 'Otro', qty: 1, price: 10, tax: 0.21, gastoId: 999 }], total: '12.10' }],
  ];
  for (const [motivo, extra] of casos) {
    banco.tablas.quote[0] = presupuesto(extra);
    const p = (await facturable(JOB)).body.presupuesto;
    assert.equal(p.seleccionable, false, motivo);
    assert.equal(p.motivo, motivo, JSON.stringify(extra));
  }
  banco.tablas.quote[0] = presupuesto();
  gasto(16).invoiceId = 777;
  banco.tablas.invoice.push({ id: 777, merchantId: M_ES, customerId: CLIENTE, quoteId: null, number: 'F-0777', total: '60', status: 'pending', currency: 'EUR' });
  const p = (await facturable(JOB)).body.presupuesto;
  assert.equal(p.motivo, 'gasto_facturado', 'valora un gasto que ya cobró otra factura');
  // SUELO: el mismo presupuesto, de un solo tramo explícito o sin plan (MANUAL), SÍ se ofrece.
  gasto(16).invoiceId = null;
  for (const extra of [{ paymentTerms: 'FULL_UPFRONT' }, { paymentTerms: 'MANUAL' }, { customBillingPlan: [{ percentage: 1, label: 'Todo' }] }]) {
    banco.tablas.quote[0] = presupuesto(extra);
    assert.equal((await facturable(JOB)).body.presupuesto.seleccionable, true, JSON.stringify(extra));
  }
});

// ── ③ SE FACTURA CON ÉL ──────────────────────────────────────────────────────────────────────────
test('SCRUM-2014f · ③ la factura lleva el quoteId del presupuesto, las líneas del editor, y marca lo suyo', async () => {
  const lines = [...DEL_EDITOR, { concept: 'Extra: sellado', qty: 1, price: 40, tax: 0.21 }];
  const r = await facturar(JOB, { parteIds: [1], gastoIds: [], presupuestoId: Q, lines });
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(nuevas().length, 1, 'UNA factura');
  const f = nuevas()[0];
  assert.equal(f.quoteId, Q, '🔴 sin su quoteId, «Generar factura» del presupuesto lo cobraría otra vez');
  assert.equal(f.customerId, CLIENTE);
  assert.deepEqual(lineasDe(f), lines.map((l) => [l.concept, l.qty, l.price, l.tax]), 'las líneas son LAS DEL EDITOR');
  // base 1160 + 40 = 1200 · cuota 252 → 1452
  assert.equal(String(f.total), '1452.00');
  assert.equal(parte(1).invoiceId, f.id, 'el parte elegido, marcado');
  assert.equal(gasto(16).invoiceId, f.id, 'el gasto que el presupuesto valora, marcado con él');
  assert.equal(gasto(17).invoiceId, null, 'el que no se eligió sigue libre');
  assert.ok(JSON.stringify(banco.tablas.auditLog).includes('C7-trabajo'), 'sigue siendo el camino C7-trabajo');
  assert.deepEqual(r.body, { ok: true, factura: r.body.factura, veriFactu: r.body.veriFactu }, 'ningún texto de usuario (regla 39)');
  // Lo que C3 y C4 cuentan para decidir si el presupuesto tiene ya factura:
  assert.equal(nuevas().filter((x) => x.quoteId === Q && x.merchantId === M_ES).length, 1);
  // Y facturable ya no lo ofrece: dice la factura que lo cobró.
  const p = (await facturable(JOB)).body.presupuesto;
  assert.equal(p.motivo, 'facturado');
  assert.equal(p.documento.id, f.id);
});

test('SCRUM-2014f · ③ solo el presupuesto, sin partes ni gastos elegidos, también factura (ya no es «nada que facturar»)', async () => {
  const r = await facturar(JOB, { parteIds: [], gastoIds: [], presupuestoId: Q, lines: DEL_EDITOR });
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(nuevas()[0].quoteId, Q);
  assert.equal(String(nuevas()[0].total), '1403.60');
  assert.equal(parte(1).invoiceId, null, 'el parte no elegido sigue libre');
  // CONTROL: sin presupuesto ni nada elegido sigue siendo 409.
  assert.deepEqual(await facturar(SIN_PRES, { parteIds: [], gastoIds: [], lines: DEL_EDITOR }), { code: 409, body: { error: 'nada_que_facturar' } });
});

test('SCRUM-2014f · ③ CONTROL NEGATIVO: sin presupuestoId la factura del trabajo sale como antes, sin quoteId', async () => {
  const r = await facturar(JOB, { parteIds: [1], gastoIds: [17], lines: [{ concept: 'Extra', qty: 1, price: 40, tax: 0.21 }, { concept: 'Desplazamiento', qty: 1, price: 15, tax: 0.21 }] });
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(nuevas()[0].quoteId, null);
  assert.equal(gasto(16).invoiceId, null, 'el gasto del presupuesto no se marca si el presupuesto no va');
  assert.equal((await facturable(JOB)).body.presupuesto.seleccionable, true, 'el presupuesto sigue por facturar');
});

// ── ④ EL CANDADO ────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2014f · ④ el mismo envío dos veces: una factura, y el segundo 409', async () => {
  const a = await facturar(JOB, { parteIds: [], presupuestoId: Q, lines: DEL_EDITOR });
  assert.equal(a.code, 201, JSON.stringify(a.body));
  const b = await facturar(JOB, { parteIds: [], presupuestoId: Q, lines: DEL_EDITOR });
  assert.deepEqual(b, { code: 409, body: { error: 'trabajo_algo_ya_facturado', presupuestoId: Q } });
  assert.equal(nuevas().length, 1);
});

test('SCRUM-2014f · ④ 🔴 otra factura del presupuesto entra mientras se espera el cerrojo → 409, sin consumir número', async () => {
  const es = banco.tablas.merchant.find((m) => m.id === M_ES);
  const numeroAntes = es.nextInvoiceNumber;
  // Lo que haría C3 («Generar factura (100%)») si ganara la carrera: su factura, con el quoteId, justo antes
  // de que ésta consiga el cerrojo. `facturable` ya la leyó libre.
  banco.alPedirCerrojoDeSerie = async () => {
    banco.tablas.invoice.push({ id: 960, merchantId: M_ES, customerId: CLIENTE, quoteId: Q, number: 'F-0960', total: '1403.60', status: 'pending', currency: 'EUR' });
  };
  const r = await facturar(JOB, { parteIds: [1], presupuestoId: Q, lines: DEL_EDITOR });
  assert.deepEqual(r, { code: 409, body: { error: 'trabajo_algo_ya_facturado' } });
  assert.deepEqual(nuevas().map((f) => f.id), [960], 'solo la otra: ésta no se emitió');
  assert.equal(es.nextInvoiceNumber, numeroAntes, 'no se consumió número');
  assert.equal(parte(1).invoiceId, null, 'nada marcado');
  assert.equal(gasto(16).invoiceId, null);
  // Y si lo que cambia en la espera es que el presupuesto deja de estar aceptado, tampoco.
  banco.tablas.invoice.length = 0;
  banco.alPedirCerrojoDeSerie = async () => { banco.tablas.quote[0].status = 'rejected'; };
  assert.deepEqual(await facturar(JOB, { parteIds: [], presupuestoId: Q, lines: DEL_EDITOR }), { code: 409, body: { error: 'trabajo_algo_ya_facturado' } });
  assert.equal(nuevas().length, 0);
});

test('SCRUM-2014f · ④ SUELO: sin carrera, el mismo envío SÍ factura (los 409 de arriba no son del banco)', async () => {
  const r = await facturar(JOB, { parteIds: [1], presupuestoId: Q, lines: DEL_EDITOR });
  assert.equal(r.code, 201, JSON.stringify(r.body));
});

// ── ⑤ LO QUE NO VALE ────────────────────────────────────────────────────────────────────────────
test('SCRUM-2014f · ⑤ un presupuesto que no es el del trabajo, o uno por tramos: 409 y nada emitido', async () => {
  assert.deepEqual(await facturar(JOB, { presupuestoId: Q + 1, lines: DEL_EDITOR }),
    { code: 409, body: { error: 'presupuesto_no_seleccionable', presupuestoId: Q + 1 } });
  assert.deepEqual(await facturar(SIN_PRES, { parteIds: [2], presupuestoId: Q, lines: DEL_EDITOR }),
    { code: 409, body: { error: 'presupuesto_no_seleccionable', presupuestoId: Q } });
  banco.tablas.quote[0] = presupuesto({ paymentTerms: 'FIFTY_FIFTY' });
  assert.deepEqual(await facturar(JOB, { presupuestoId: Q, lines: DEL_EDITOR }),
    { code: 409, body: { error: 'presupuesto_no_seleccionable', presupuestoId: Q, motivo: 'por_tramos' } });
  assert.equal(nuevas().length, 0);
  assert.equal(parte(2).invoiceId, null);
});

test('SCRUM-2014f · ⑤ un gasto que el presupuesto ya valora no se elige además: 409, nada emitido', async () => {
  assert.deepEqual(await facturar(JOB, { gastoIds: [16], presupuestoId: Q, lines: DEL_EDITOR }),
    { code: 409, body: { error: 'gasto_no_seleccionable', gastoId: 16 } });
  assert.equal(nuevas().length, 0);
  assert.equal(gasto(16).invoiceId, null);
  // Sin el presupuesto, ese gasto SÍ se elige (como hasta hoy: un presupuesto no cobra).
  const r = await facturar(JOB, { gastoIds: [16], lines: [{ concept: 'Tubería cobre 22 mm', qty: 1, price: 60, tax: 0.21 }] });
  assert.equal(r.code, 201, JSON.stringify(r.body));
});

test('SCRUM-2014f · ⑤ presupuestoId en el modo de siempre, o mal formado → invalid_body', async () => {
  assert.deepEqual(await facturar(JOB, { parteIds: [1], gastos: [], presupuestoId: Q }), { code: 400, body: { error: 'invalid_body' } });
  // (`-1` cabe en la columna: no es «mal formado», es un presupuesto que no es el suyo → 409, arriba.)
  for (const presupuestoId of ['seiscientos', 1.5, 2 ** 31]) {
    assert.deepEqual(await facturar(JOB, { presupuestoId, lines: DEL_EDITOR }), { code: 400, body: { error: 'invalid_body' } }, String(presupuestoId));
  }
  assert.equal(nuevas().length, 0);
});
