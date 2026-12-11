// tests/scrum1980b-factura-del-trabajo.test.mjs — SCRUM-1980 Fase 2, tramo SERVIDOR (S1)
//
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// LA FACTURA DEL TRABAJO: `POST /admin/jobs/:id/facturar` con los partes y gastos elegidos, montada
// en el router REAL de trabajos (`jobs.routes.ts`, con su `requireRole('admin')`) y con `emitInvoice`
// DE VERDAD (`dist/`) sobre el banco con estado de la casa (`_banco-emision-con-estado.mjs`: dobla la
// base, el PDF y el correo, y nada más).
//
// Lo que este test fija:
//   ① PUERTA: solo admin (técnico 403); trabajo ajeno 404; id fuera de la columna 400. Nada emitido.
//   ② CASO FELIZ: UNA factura F1 con las líneas de los partes (por fecha; mano de obra y luego
//     materiales) y después los gastos, con el precio y el IVA que puso el profesional; origen
//     `C7-trabajo`; sin cobro; partes y gastos marcados con su `invoiceId`.
//   ③ PORTONES: modo `receipt` (regla 24), nada pedido, cuerpo mal formado, gasto sin precio, IVA no
//     emitible. Ninguno emite.
//   ④ LO NO ELEGIBLE SEGÚN LA REGLA (`facturableDelTrabajo`, la misma que pinta la pantalla): parte sin
//     firmar, de otro trabajo, ya facturado, en un albarán (SCRUM-1986); gasto facturado o ajeno.
//   ⑤ 🔴 EL CANDADO ES EL WHERE (lecturas viejas, READ COMMITTED): lo que se leyó libre y al reclamarlo
//     ya no lo estaba → 409 `trabajo_algo_ya_facturado`, y la marca de la otra factura intacta.
//
// 🔴 LÍMITES DEL BANCO (dichos por el propio banco): no deshace una tx que lanza y no aísla. Aquí se ve
// que el WHERE CUENTA menos y que la ruta contesta 409 sin pisar la marca ajena; que Postgres deshaga la
// factura y su número lo prueba el gemelo con base de verdad de 1780 (`scrum1780c-simultanea-postgres`),
// con el mismo patrón (emitir y enlazar en la misma tx). La CARRERA real de esta ruta contra Postgres
// queda por escribir: necesita la columna `expenses.invoice_id` en el banco desechable (ALTER pendiente).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import { banco, reiniciar, requiere, rutaDe, M_ES, M_PT, asentar, prisma as prismaDelBanco } from './_banco-emision-con-estado.mjs';
import { casa } from './_where-como-prisma.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

/** Lo que el meta-guard muta (scripts/meta-guard-mutaciones.mjs). `cae`, literal. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: "where: { id: { in: parteIds }, merchantId, jobId: job.id, estado: 'firmado', invoiceId: null },",
    a: "where: { id: { in: parteIds }, merchantId, jobId: job.id, estado: 'firmado' },",
    cae: 'SCRUM-1980b · ⑤ 🔴 parte leído libre y ya facturado al reclamarlo → 409, y su factura intacta',
  },
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'where: { id: { in: gastoIds }, merchantId, invoiceId: null },',
    a: 'where: { id: { in: gastoIds }, merchantId },',
    cae: 'SCRUM-1980b · ⑤ 🔴 gasto leído libre y ya facturado al reclamarlo → 409, y su factura intacta',
  },
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'if (enAlbaran !== 0) throw new Error(ALGO_YA_FACTURADO_EN_LA_TX);',
    a: 'if (false) throw new Error(ALGO_YA_FACTURADO_EN_LA_TX);',
    cae: 'SCRUM-1980b · ⑤ 🔴 parte que sale hacia un albarán mientras tanto → 409 (SCRUM-1986)',
  },
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: "origen: 'C7-trabajo',",
    a: "origen: 'C7-parte',",
    cae: 'SCRUM-1980b · ② caso feliz: UNA factura con partes y gastos, origen C7-trabajo, todo marcado',
  },
];

// ── LAS TABLAS DEL TRABAJO, envolviendo al prisma del banco ───────────────────────────────────
let T;
/** Ids cuya LECTURA previa a la tx ve la foto de antes (la fila real ya está marcada). */
let viejos;
const sel = (f, select) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, f[k] ?? null])) : { ...f });
/** `orderBy` como Prisma (objeto o lista de objetos, asc/desc). Lo que no sepa, LANZA. */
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
const tabla = (nombre, { foto = (f) => f } = {}) => ({
  findFirst: async (a) => { const f = T[nombre].find((x) => casa(x, a?.where)); return f ? sel(foto(f), a?.select) : null; },
  findMany: async (a) => ordenar(T[nombre].filter((x) => casa(foto(x), a?.where)), a?.orderBy).map((x) => sel(foto(x), a?.select)),
  count: async (a) => T[nombre].filter((x) => casa(x, a?.where)).length,
  updateMany: async (a) => {
    const filas = T[nombre].filter((x) => casa(x, a?.where));
    for (const f of filas) Object.assign(f, a.data ?? {});
    return { count: filas.length };
  },
});
const MODELOS = {
  job: () => tabla('job'),
  parteTrabajo: () => tabla('parte', { foto: (f) => (viejos.parte.has(f.id) ? { ...f, invoiceId: null } : f) }),
  // `findMany` es la LECTURA de la regla; `count` es el de dentro de la tx: el tardío solo lo ve la tx.
  albaran: () => ({ ...tabla('albaran'), findMany: async (a) => T.albaran.filter((x) => !viejos.albaran.has(x.id) && casa(x, a?.where)).map((x) => sel(x, a?.select)) }),
  albaranLineaFacturada: () => tabla('libro'),
  expense: () => tabla('gasto', { foto: (f) => (viejos.gasto.has(f.id) ? { ...f, invoiceId: null } : f) }),
  quote: () => ({ findMany: async () => [] }), // ningún presupuesto en este banco: nada valorado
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

async function facturar({ merchantId = M_ES, rol = 'admin', jobId, body, tm = null }) {
  const capa = router.stack.find((l) => l.route?.path === '/:id/facturar' && l.route?.methods?.post);
  assert.ok(capa, '🔴 el router de trabajos no tiene POST /:id/facturar');
  let salida = null;
  const res = {
    status(c) { this._c = c; return this; },
    json(b) { salida = { code: this._c ?? 200, body: JSON.parse(JSON.stringify(b)) }; return this; },
    setHeader() { return this; },
  };
  const req = reqDeSesion({ rol, merchantId, teamMemberId: tm, params: { id: String(jobId) }, body, headers: {} });
  for (const l of capa.route.stack) {
    let siguio = false;
    await l.handle(req, res, () => { siguio = true; });
    if (!siguio || salida) break;
  }
  await asentar();
  return salida;
}

// ── LOS DATOS ────────────────────────────────────────────────────────────────────────────────
const CLIENTE = 7404;
const M_OFF = 8404; // España SIN el flag: `getEmissionMode` → 'receipt'
const JOB = 70;
const TEC = 11;
const L = (bloque, descripcion, unds, precioUnitario, tipoIva) => ({ bloque, descripcion, unds, precioUnitario, tipoIva });
const facturas = () => banco.tablas.invoice;

test.beforeEach(() => {
  reiniciar();
  viejos = { parte: new Set(), gasto: new Set(), albaran: new Set() };
  const es = banco.tablas.merchant.find((m) => m.id === M_ES);
  es.llevaLibrosPorSii = false; // como scrum1780c: sin SII declarado «No», el flag ON sigue en 'receipt'
  banco.tablas.merchant.push({ ...es, id: M_OFF, flags: null, name: 'Fontanería sin flag' });
  banco.tablas.customer.push(
    { id: CLIENTE, merchantId: M_ES, name: 'Clienta de Lugo', legalName: null, taxId: null, email: null, phone: null },
    { id: CLIENTE + 1, merchantId: M_OFF, name: 'Cliente sin flag', legalName: null, taxId: null, email: null, phone: null },
  );
  T = {
    job: [
      { id: JOB, merchantId: M_ES, quoteId: null, customerId: CLIENTE, operarioId: TEC, assignedUserId: null },
      { id: JOB + 1, merchantId: M_ES, quoteId: null, customerId: CLIENTE },
      { id: JOB + 2, merchantId: M_PT, quoteId: null, customerId: CLIENTE },
      { id: JOB + 3, merchantId: M_OFF, quoteId: null, customerId: CLIENTE + 1 },
    ],
    parte: [
      // El 2.º por fecha va PRIMERO en la tabla: la factura los ordena por fecha, no por inserción.
      { id: 2, merchantId: M_ES, jobId: JOB, customerId: CLIENTE, numero: 'PT-2', fecha: new Date('2026-12-05'), estado: 'firmado', invoiceId: null,
        lineas: [L('mano_obra', 'Revisión', 1, 50, 21)] },
      { id: 1, merchantId: M_ES, jobId: JOB, customerId: CLIENTE, numero: 'PT-1', fecha: new Date('2026-12-03'), estado: 'firmado', invoiceId: null,
        lineas: [L('materiales', 'Tubo multicapa 16mm', 2, 12.5, 10), L('mano_obra', 'Cambio de grifo', 1, 80, 21)] },
      { id: 3, merchantId: M_ES, jobId: JOB, customerId: CLIENTE, numero: 'PT-3', fecha: new Date('2026-12-06'), estado: 'borrador', invoiceId: null,
        lineas: [L('mano_obra', 'Sin firmar', 1, 10, 21)] },
      { id: 4, merchantId: M_ES, jobId: JOB, customerId: CLIENTE, numero: 'PT-4', fecha: new Date('2026-12-07'), estado: 'firmado', invoiceId: 900,
        lineas: [L('mano_obra', 'Ya facturado', 1, 10, 21)] },
      { id: 5, merchantId: M_ES, jobId: JOB, customerId: CLIENTE, numero: 'PT-5', fecha: new Date('2026-12-08'), estado: 'firmado', invoiceId: null,
        lineas: [L('mano_obra', 'Salió a un albarán', 1, 10, 21)] },
      { id: 6, merchantId: M_ES, jobId: JOB + 1, customerId: CLIENTE, numero: 'PT-6', fecha: new Date('2026-12-08'), estado: 'firmado', invoiceId: null,
        lineas: [L('mano_obra', 'De otro trabajo', 1, 10, 21)] },
      { id: 7, merchantId: M_OFF, jobId: JOB + 3, customerId: CLIENTE + 1, numero: 'PT-7', fecha: new Date('2026-12-08'), estado: 'firmado', invoiceId: null,
        lineas: [L('mano_obra', 'Sin flag', 1, 10, 21)] },
    ],
    albaran: [{ id: 30, merchantId: M_ES, jobId: JOB, parteId: 5, numero: 'A-30', invoiceId: null }],
    libro: [],
    gasto: [
      { id: 16, merchantId: M_ES, jobId: JOB, quoteId: null, concept: 'Tubería cobre 22 mm', amount: 55.66, baseAmount: 46, date: new Date('2026-12-04'), invoiceId: null },
      { id: 17, merchantId: M_ES, jobId: JOB, quoteId: null, concept: 'Desplazamiento', amount: 15, baseAmount: null, date: new Date('2026-12-04'), invoiceId: null },
      { id: 18, merchantId: M_ES, jobId: JOB, quoteId: null, concept: 'Ya cobrado', amount: 9, baseAmount: null, date: new Date('2026-12-04'), invoiceId: 900 },
      { id: 19, merchantId: M_PT, jobId: JOB, quoteId: null, concept: 'De otro negocio', amount: 9, baseAmount: null, date: new Date('2026-12-04'), invoiceId: null },
    ],
  };
  // La factura 900 existe (de este negocio): la que ya cobró PT-4 y el gasto 18.
  banco.tablas.invoice.push({ id: 900, merchantId: M_ES, customerId: CLIENTE, number: 'F-2026-0900', total: '12.10', status: 'pending', currency: 'EUR' });
});

const nuevas = () => facturas().filter((f) => f.id !== 900);
const parte = (id) => T.parte.find((p) => p.id === id);
const gasto = (id) => T.gasto.find((g) => g.id === id);

// ── ① LA PUERTA ─────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1980b · ① el técnico recibe 403 aunque el trabajo sea suyo, y no se emite nada', async () => {
  const r = await facturar({ rol: 'tecnico', tm: TEC, jobId: JOB, body: { parteIds: [1] } });
  assert.equal(r.code, 403, JSON.stringify(r.body));
  assert.equal(nuevas().length, 0);
  assert.equal(parte(1).invoiceId, null);
});

test('SCRUM-1980b · ① trabajo de OTRO negocio o inexistente: 404 · id fuera de la columna: 400 · nada emitido', async () => {
  assert.deepEqual(await facturar({ jobId: JOB + 2, body: { parteIds: [1] } }), { code: 404, body: { error: 'not_found' } });
  assert.deepEqual(await facturar({ jobId: 424242, body: { parteIds: [1] } }), { code: 404, body: { error: 'not_found' } });
  assert.deepEqual(await facturar({ jobId: 2 ** 31, body: { parteIds: [1] } }), { code: 400, body: { error: 'invalid_id' } });
  assert.equal(nuevas().length, 0);
});

// ── ② EL CASO FELIZ ──────────────────────────────────────────────────────────────────────────────
test('SCRUM-1980b · ② caso feliz: UNA factura con partes y gastos, origen C7-trabajo, todo marcado', async () => {
  const r = await facturar({ jobId: JOB, body: { parteIds: [2, 1], gastos: [{ id: 17, precio: 20, tipoIva: 21 }, { id: 16, precio: 60, tipoIva: 21 }] } });
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(nuevas().length, 1, 'UNA factura');
  const f = nuevas()[0];
  assert.equal(f.type, 'F1');
  assert.equal(f.merchantId, M_ES);
  assert.equal(f.customerId, CLIENTE, 'el cliente es el del trabajo');
  assert.equal(f.quoteId ?? null, null);
  assert.deepEqual(
    (f.lines ?? []).map((l) => [l.concept, Number(l.qty), Number(l.price), Number(l.tax)]),
    [
      // PT-1 (3-dic) antes que PT-2 (5-dic); dentro de PT-1, mano de obra antes que materiales.
      ['Cambio de grifo', 1, 80, 0.21], ['Tubo multicapa 16mm', 2, 12.5, 0.1],
      ['Revisión', 1, 50, 0.21],
      // Los gastos al final, en el orden del trabajo (fecha, id), con el PRECIO AL CLIENTE, no el coste.
      ['Tubería cobre 22 mm', 1, 60, 0.21], ['Desplazamiento', 1, 20, 0.21],
    ],
  );
  // base 80 + 25 + 50 + 60 + 20 = 235; cuota 16,80 + 2,50 + 10,50 + 12,60 + 4,20 = 46,60 → 281,60
  assert.equal(String(f.total), '281.60');
  assert.equal(banco.tablas.charge.length, 0, 'la factura nace SIN cobro, como la del parte');
  assert.ok(JSON.stringify(banco.tablas.auditLog).includes('C7-trabajo'), 'la auditoría lleva el origen C7-trabajo');
  assert.deepEqual([parte(1).invoiceId, parte(2).invoiceId], [f.id, f.id], 'los dos partes, marcados');
  assert.equal(parte(1).estado, 'firmado', '«facturado» no es un estado (B1): es invoiceId');
  assert.deepEqual([gasto(16).invoiceId, gasto(17).invoiceId], [f.id, f.id], 'los dos gastos, marcados');
  assert.equal(parte(3).invoiceId, null, 'lo NO pedido no se toca');
  assert.equal(r.body.factura.id, f.id);
  assert.equal(r.body.message, undefined, 'ningún texto de usuario (regla 39)');
});

test('SCRUM-1980b · ② solo gastos (sin partes) también es una factura del trabajo', async () => {
  const r = await facturar({ jobId: JOB, body: { gastos: [{ id: 17, precio: 20, tipoIva: 21 }] } });
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(String(nuevas()[0].total), '24.20');
  assert.equal(gasto(17).invoiceId, nuevas()[0].id);
});

// ── ③ LOS PORTONES ───────────────────────────────────────────────────────────────────────────────
test('SCRUM-1980b · ③ modo receipt (regla 24) → 409 facturacion_no_disponible, nada emitido', async () => {
  const r = await facturar({ merchantId: M_OFF, jobId: JOB + 3, body: { parteIds: [7] } });
  assert.deepEqual(r, { code: 409, body: { error: 'facturacion_no_disponible' } });
  assert.equal(nuevas().length, 0);
  assert.equal(parte(7).invoiceId, null);
});

test('SCRUM-1980b · ③ nada pedido, cuerpo mal formado, gasto sin precio o IVA no emitible: nada emitido', async () => {
  assert.deepEqual(await facturar({ jobId: JOB, body: {} }), { code: 409, body: { error: 'nada_que_facturar' } });
  assert.deepEqual(await facturar({ jobId: JOB, body: { parteIds: [1, 1] } }), { code: 400, body: { error: 'invalid_body' } });
  assert.deepEqual(await facturar({ jobId: JOB, body: { parteIds: 'todos' } }), { code: 400, body: { error: 'invalid_body' } });
  assert.deepEqual(await facturar({ jobId: JOB, body: { gastos: [{ id: 17, precio: '', tipoIva: 21 }] } }), { code: 400, body: { error: 'gasto_sin_precio' } });
  assert.deepEqual(await facturar({ jobId: JOB, body: { gastos: [{ id: 17, tipoIva: 21 }] } }), { code: 400, body: { error: 'gasto_sin_precio' } });
  // 7 % no existe en España; y 0.21 es el IVA en FRACCIÓN, que aquí sería un 0,21 %: los dos, fuera.
  for (const tipoIva of [7, 0.21]) {
    const r = await facturar({ jobId: JOB, body: { gastos: [{ id: 17, precio: 20, tipoIva }] } });
    assert.deepEqual(r, { code: 409, body: { error: 'tipo_iva_no_emitible' } }, `tipoIva ${tipoIva}`);
  }
  assert.equal(nuevas().length, 0);
  assert.equal(gasto(17).invoiceId, null);
});

// ── ④ LO QUE LA REGLA NO DEJA ELEGIR ─────────────────────────────────────────────────────────────
test('SCRUM-1980b · ④ parte sin firmar o de otro trabajo → parte_no_seleccionable; ya facturado o en un albarán → trabajo_algo_ya_facturado', async () => {
  assert.deepEqual(await facturar({ jobId: JOB, body: { parteIds: [1, 3] } }),
    { code: 409, body: { error: 'parte_no_seleccionable', parteId: 3, motivo: 'sin_firmar' } });
  assert.deepEqual(await facturar({ jobId: JOB, body: { parteIds: [6] } }),
    { code: 409, body: { error: 'parte_no_seleccionable', parteId: 6 } });
  assert.deepEqual(await facturar({ jobId: JOB, body: { parteIds: [4] } }),
    { code: 409, body: { error: 'trabajo_algo_ya_facturado', parteId: 4 } });
  // SCRUM-1986: el parte que salió hacia un albarán cobra por ese albarán, AUNQUE el albarán no esté facturado.
  assert.deepEqual(await facturar({ jobId: JOB, body: { parteIds: [5] } }),
    { code: 409, body: { error: 'trabajo_algo_ya_facturado', parteId: 5 } });
  assert.equal(nuevas().length, 0);
  assert.equal(parte(1).invoiceId, null, 'el elegible que iba con ellos tampoco se marca');
});

test('SCRUM-1980b · ④ gasto ya facturado → trabajo_algo_ya_facturado · de otro negocio → gasto_no_seleccionable', async () => {
  assert.deepEqual(await facturar({ jobId: JOB, body: { gastos: [{ id: 18, precio: 9, tipoIva: 21 }] } }),
    { code: 409, body: { error: 'trabajo_algo_ya_facturado', gastoId: 18 } });
  assert.deepEqual(await facturar({ jobId: JOB, body: { gastos: [{ id: 19, precio: 9, tipoIva: 21 }] } }),
    { code: 409, body: { error: 'gasto_no_seleccionable', gastoId: 19 } });
  assert.equal(nuevas().length, 0);
  assert.equal(gasto(19).invoiceId, null, 'regla 2: el gasto ajeno no se toca');
});

// ── ⑤ EL CANDADO ES EL WHERE ─────────────────────────────────────────────────────────────────────
test('SCRUM-1980b · ⑤ 🔴 parte leído libre y ya facturado al reclamarlo → 409, y su factura intacta', async () => {
  parte(1).invoiceId = 900; // otra petición lo facturó…
  viejos.parte.add(1);      // …después de que ésta lo leyera libre
  const r = await facturar({ jobId: JOB, body: { parteIds: [1, 2] } });
  assert.deepEqual(r, { code: 409, body: { error: 'trabajo_algo_ya_facturado' } });
  assert.equal(parte(1).invoiceId, 900, 'el enlace de la otra factura no se pisa');
});

test('SCRUM-1980b · ⑤ 🔴 gasto leído libre y ya facturado al reclamarlo → 409, y su factura intacta', async () => {
  gasto(16).invoiceId = 900;
  viejos.gasto.add(16);
  const r = await facturar({ jobId: JOB, body: { gastos: [{ id: 16, precio: 60, tipoIva: 21 }] } });
  assert.deepEqual(r, { code: 409, body: { error: 'trabajo_algo_ya_facturado' } });
  assert.equal(gasto(16).invoiceId, 900, 'la marca de la otra factura no se pisa');
});

test('SCRUM-1980b · ⑤ 🔴 parte que sale hacia un albarán mientras tanto → 409 (SCRUM-1986)', async () => {
  T.albaran.push({ id: 31, merchantId: M_ES, jobId: JOB, parteId: 1, numero: 'A-31', invoiceId: null });
  viejos.albaran.add(31); // la lectura de la regla no lo vio; la tx sí
  const r = await facturar({ jobId: JOB, body: { parteIds: [1] } });
  assert.deepEqual(r, { code: 409, body: { error: 'trabajo_algo_ya_facturado' } });
});

test('SCRUM-1980b · ⑤ SUELO: el mismo pedido, sin nada que se cruce, SÍ factura (los 409 de arriba no son del banco)', async () => {
  const r = await facturar({ jobId: JOB, body: { parteIds: [1], gastos: [{ id: 16, precio: 60, tipoIva: 21 }] } });
  assert.equal(r.code, 201, JSON.stringify(r.body));
});
