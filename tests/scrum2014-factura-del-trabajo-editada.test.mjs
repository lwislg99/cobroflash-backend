// tests/scrum2014-factura-del-trabajo-editada.test.mjs — SCRUM-2014 Pieza 2, tramo SERVIDOR (S1)
//
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// LA FACTURA DEL TRABAJO CON LO EDITADO: `POST /admin/jobs/:id/facturar` en su MODO EDITADO
// (`{ parteIds, gastoIds, lines, payMethods?, dueDate? }`), montada en el router REAL de trabajos y con
// `emitInvoice` DE VERDAD (`dist/`) sobre el banco con estado de la casa, igual que `scrum1980b`.
//
// GO del fundador (regla 40), con su localizador: `panel-yaqu/eventos.log`, tarjeta `go-emision-2014`,
// respuesta «go», 2026-12-11T07:16:53.401Z. D1 = opción 1 (`decision-2014-facturar`, 07:02:39Z): en
// el editor se puede cambiar TODO, como en una factura suelta.
//
// Lo que este test fija (las cuatro del encargo, más los portones):
//   ① LA LÍNEA EDITADA LLEGA A LA FACTURA: concepto, precio, descuento, descripción, líneas quitadas y
//     añadidas, formas de pago y vencimiento. Las líneas del parte NO se reconstruyen.
//   ② LO NO ELEGIDO SIGUE LIBRE: solo se marcan los partes y gastos elegidos, aunque una línea
//     editada se parezca a la de otro parte (la marca sigue a la ELECCIÓN, no al texto de la línea).
//   ③ EL DOBLE COBRO SE RECHAZA: lo ya facturado → 409 y nada emitido; dos envíos iguales → una sola
//     factura; y el candado sigue siendo el WHERE dentro de la tx (lecturas viejas).
//   ④ LO AJENO SE RECHAZA: trabajo de otro negocio 404, gasto ajeno, parte de otro trabajo, y un
//     cliente distinto del del trabajo.
//   ⑤ PORTONES: los de la factura suelta (líneas, vencimiento, formas de pago, IVA) y los de la del
//     trabajo (modo receipt, nada elegido); mezclar los dos modos es `invalid_body`; y una línea con
//     `causa` (ISP) se rechaza, porque el editor no la manda y el portón ISP no tiene GO aquí.
// El modo de siempre (`gastos: [{ id, precio, tipoIva }]` sin `lines`) lo sigue fijando `scrum1980b`.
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
    de: 'const invoiceLines: LineaEntrada[] = pedido.modo === \'editado\' ? lineasEditadas! : lineasDeLoElegido(facturable, pedido);',
    a: 'const invoiceLines: LineaEntrada[] = lineasDeLoElegido(facturable, { ...pedido, modo: \'siempre\', gastos: [] } as any);',
    cae: 'SCRUM-2014 · ① la línea editada llega a la factura (concepto, precio, dto, descripción, quitadas y añadidas)',
  },
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'if (pedido.customerId !== undefined && pedido.customerId !== customerId) return { ok: false, status: 409, error: \'cliente_distinto_del_trabajo\' };',
    a: '',
    cae: 'SCRUM-2014 · ④ un cliente distinto del del trabajo → 409, nada emitido',
  },
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'if (body?.gastos !== undefined) return \'invalid_body\';',
    a: '',
    cae: 'SCRUM-2014 · ⑤ mezclar los dos modos, o gastoIds sin líneas → invalid_body',
  },
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'if (val.lineas.some((l) => l.causa !== undefined)) return { ok: false, status: 409, error: ERROR_CAUSA_LINEA_NO_EMITIBLE };',
    a: '',
    cae: 'SCRUM-2014 · ⑤ una línea con causa (S2, ISP) no entra por este camino: 409, falla cerrado',
  },
];

// ── LAS TABLAS DEL TRABAJO, envolviendo al prisma del banco (las mismas que scrum1980b) ─────────
let T;
let viejos;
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
  albaran: () => ({ ...tabla('albaran'), findMany: async (a) => T.albaran.filter((x) => !viejos.albaran.has(x.id) && casa(x, a?.where)).map((x) => sel(x, a?.select)) }),
  albaranLineaFacturada: () => tabla('libro'),
  expense: () => tabla('gasto', { foto: (f) => (viejos.gasto.has(f.id) ? { ...f, invoiceId: null } : f) }),
  quote: () => ({ findMany: async () => [] }),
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

// ── LOS DATOS (los de scrum1980b) ───────────────────────────────────────────────────────────────
const CLIENTE = 7404;
const M_OFF = 8404;
const JOB = 70;
const TEC = 11;
const L = (bloque, descripcion, unds, precioUnitario, tipoIva) => ({ bloque, descripcion, unds, precioUnitario, tipoIva });
const facturas = () => banco.tablas.invoice;

test.beforeEach(() => {
  reiniciar();
  viejos = { parte: new Set(), gasto: new Set(), albaran: new Set() };
  const es = banco.tablas.merchant.find((m) => m.id === M_ES);
  es.llevaLibrosPorSii = false;
  banco.tablas.merchant.push({ ...es, id: M_OFF, flags: null, name: 'Fontanería sin flag' });
  banco.tablas.customer.push(
    { id: CLIENTE, merchantId: M_ES, name: 'Clienta de Lugo', legalName: null, taxId: null, email: null, phone: null, tipoDestinatario: null },
    { id: CLIENTE + 1, merchantId: M_OFF, name: 'Cliente sin flag', legalName: null, taxId: null, email: null, phone: null },
    { id: CLIENTE + 2, merchantId: M_ES, name: 'Otro cliente del mismo negocio', legalName: null, taxId: null, email: null, phone: null },
  );
  T = {
    job: [
      { id: JOB, merchantId: M_ES, quoteId: null, customerId: CLIENTE, operarioId: TEC, assignedUserId: null },
      { id: JOB + 1, merchantId: M_ES, quoteId: null, customerId: CLIENTE },
      { id: JOB + 2, merchantId: M_PT, quoteId: null, customerId: CLIENTE },
      { id: JOB + 3, merchantId: M_OFF, quoteId: null, customerId: CLIENTE + 1 },
    ],
    parte: [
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
  banco.tablas.invoice.push({ id: 900, merchantId: M_ES, customerId: CLIENTE, number: 'F-2026-0900', total: '12.10', status: 'pending', currency: 'EUR' });
});

const nuevas = () => facturas().filter((f) => f.id !== 900);
const parte = (id) => T.parte.find((p) => p.id === id);
const gasto = (id) => T.gasto.find((g) => g.id === id);
const lineasDe = (f) => (f.lines ?? []).map((l) => [l.concept, Number(l.qty), Number(l.price), Number(l.tax)]);

/** Lo que manda el editor (`cuerpoDelDocumentoSuelto`): las claves de la factura suelta. */
const LINEAS_EDITADAS = [
  // La de PT-1 «Cambio de grifo», con el concepto, el precio, la descripción y un 10 % de descuento CAMBIADOS.
  { concept: 'Cambio de grifo monomando', qty: 1, price: 100, tax: 0.21, description: 'Incluye retirada del viejo', dto: 10 },
  // «Tubo multicapa 16mm» (PT-1) QUITADA. El gasto 16 con el precio que puso el profesional.
  { concept: 'Tubería cobre 22 mm', qty: 1, price: 60, tax: 0.21 },
  // Una línea AÑADIDA que no viene de ningún parte ni gasto.
  { concept: 'Sellado de juntas', qty: 2, price: 5, tax: 0.21 },
];
const EDITADO = (extra = {}) => ({ parteIds: [1], gastoIds: [16], lines: LINEAS_EDITADAS, ...extra });

// ── ① LA LÍNEA EDITADA LLEGA A LA FACTURA ───────────────────────────────────────────────────────
test('SCRUM-2014 · ① la línea editada llega a la factura (concepto, precio, dto, descripción, quitadas y añadidas)', async () => {
  const r = await facturar({ jobId: JOB, body: EDITADO({ payMethods: ['bizum', 'transfer'], dueDate: '2027-01-15T23:59:59.000Z' }) });
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(nuevas().length, 1, 'UNA factura');
  const f = nuevas()[0];
  assert.equal(f.type, 'F1');
  assert.equal(f.customerId, CLIENTE, 'el cliente es el del trabajo');
  assert.deepEqual(lineasDe(f), [
    ['Cambio de grifo monomando', 1, 90, 0.21], // 100 con un 10 % de descuento: el precio sale NETO, como en la suelta
    ['Tubería cobre 22 mm', 1, 60, 0.21],
    ['Sellado de juntas', 2, 5, 0.21],
  ], 'las líneas son LAS DEL EDITOR, no las que el servidor reconstruye del parte');
  assert.equal(f.lines[0].description, 'Incluye retirada del viejo', 'la descripción viaja');
  assert.equal(f.lines[0].dto, undefined, 'el dto se aplica y no se guarda (como la suelta, SCRUM-887)');
  // base 90 + 60 + 10 = 160; cuota 18,90 + 12,60 + 2,10 = 33,60 → 193,60
  assert.equal(String(f.total), '193.60');
  assert.deepEqual([...(f.payMethods ?? [])], ['bizum', 'transfer'], 'las formas de pago del paso Condiciones');
  assert.equal(new Date(f.dueDate).toISOString(), '2027-01-15T23:59:59.000Z', 'el vencimiento del paso Condiciones');
  assert.ok(JSON.stringify(banco.tablas.auditLog).includes('C7-trabajo'), 'sigue siendo el camino C7-trabajo');
  assert.equal(banco.tablas.charge.length, 0, 'la factura nace SIN cobro, como la de siempre');
  assert.equal(parte(1).invoiceId, f.id, 'el parte elegido, marcado');
  assert.equal(gasto(16).invoiceId, f.id, 'el gasto elegido, marcado');
  assert.deepEqual(r.body, { ok: true, factura: r.body.factura, veriFactu: r.body.veriFactu }, 'ningún texto de usuario (regla 39)');
  assert.equal(r.body.factura.id, f.id);
});

test('SCRUM-2014 · ① sin Condiciones en el cuerpo, las de la suelta: vence a 30 días y las formas activas', async () => {
  const antes = Date.now();
  const r = await facturar({ jobId: JOB, body: EDITADO() });
  assert.equal(r.code, 201, JSON.stringify(r.body));
  const f = nuevas()[0];
  const dias = (new Date(f.dueDate).getTime() - antes) / 86_400_000;
  assert.ok(dias > 29.9 && dias < 30.1, `vence a 30 días (salen ${dias})`);
  // `dueDate: null` = el profesional lo vació: sin vencimiento. (Otro parte: el 1 ya quedó facturado.)
  const r2 = await facturar({ jobId: JOB, body: { parteIds: [2], lines: [{ concept: 'Revisión', qty: 1, price: 50, tax: 0.21 }], dueDate: null } });
  assert.equal(r2.code, 201, JSON.stringify(r2.body));
  assert.equal(nuevas()[1].dueDate, null);
});

// ── ② LO NO ELEGIDO SIGUE LIBRE ─────────────────────────────────────────────────────────────────
test('SCRUM-2014 · ② lo no elegido sigue libre, aunque una línea editada copie la de otro parte', async () => {
  const lines = [...LINEAS_EDITADAS, { concept: 'Revisión', qty: 1, price: 50, tax: 0.21 }]; // el texto de PT-2
  const r = await facturar({ jobId: JOB, body: { parteIds: [1], gastoIds: [16], lines } });
  assert.equal(r.code, 201, JSON.stringify(r.body));
  const f = nuevas()[0];
  assert.equal(parte(1).invoiceId, f.id);
  assert.equal(parte(2).invoiceId, null, 'PT-2 no se eligió: sigue libre');
  assert.equal(parte(3).invoiceId, null);
  assert.equal(parte(5).invoiceId, null);
  assert.equal(gasto(17).invoiceId, null, 'el gasto 17 no se eligió: sigue libre');
  assert.equal(gasto(18).invoiceId, 900, 'el ya facturado conserva su factura');
});

// ── ③ EL DOBLE COBRO SE RECHAZA ─────────────────────────────────────────────────────────────────
test('SCRUM-2014 · ③ parte o gasto ya facturado (o en un albarán) → 409 y no se emite nada', async () => {
  assert.deepEqual(await facturar({ jobId: JOB, body: { parteIds: [1, 4], gastoIds: [], lines: LINEAS_EDITADAS } }),
    { code: 409, body: { error: 'trabajo_algo_ya_facturado', parteId: 4 } });
  assert.deepEqual(await facturar({ jobId: JOB, body: { parteIds: [5], lines: LINEAS_EDITADAS } }),
    { code: 409, body: { error: 'trabajo_algo_ya_facturado', parteId: 5 } });
  assert.deepEqual(await facturar({ jobId: JOB, body: { parteIds: [1], gastoIds: [16, 18], lines: LINEAS_EDITADAS } }),
    { code: 409, body: { error: 'trabajo_algo_ya_facturado', gastoId: 18 } });
  assert.equal(nuevas().length, 0, 'nada emitido');
  assert.equal(parte(1).invoiceId, null, 'el elegible que iba con ellos tampoco se marca');
  assert.equal(gasto(16).invoiceId, null);
});

test('SCRUM-2014 · ③ el mismo envío dos veces: una factura, y el segundo 409', async () => {
  const a = await facturar({ jobId: JOB, body: EDITADO() });
  assert.equal(a.code, 201, JSON.stringify(a.body));
  const b = await facturar({ jobId: JOB, body: EDITADO() });
  assert.equal(b.code, 409, JSON.stringify(b.body));
  assert.equal(b.body.error, 'trabajo_algo_ya_facturado');
  assert.equal(nuevas().length, 1, 'UNA sola factura');
});

test('SCRUM-2014 · ③ 🔴 el candado sigue siendo el WHERE: leído libre y ya facturado al reclamarlo → 409, la otra factura intacta', async () => {
  parte(1).invoiceId = 900;
  viejos.parte.add(1);
  assert.deepEqual(await facturar({ jobId: JOB, body: EDITADO({ gastoIds: [] }) }), { code: 409, body: { error: 'trabajo_algo_ya_facturado' } });
  assert.equal(parte(1).invoiceId, 900, 'el enlace de la otra factura no se pisa');
  parte(1).invoiceId = null;
  viejos.parte.delete(1);
  gasto(16).invoiceId = 900;
  viejos.gasto.add(16);
  assert.deepEqual(await facturar({ jobId: JOB, body: EDITADO() }), { code: 409, body: { error: 'trabajo_algo_ya_facturado' } });
  assert.equal(gasto(16).invoiceId, 900, 'la marca de la otra factura no se pisa');
});

test('SCRUM-2014 · ③ SUELO: sin nada que se cruce, el mismo envío SÍ factura (los 409 de arriba no son del banco)', async () => {
  const r = await facturar({ jobId: JOB, body: EDITADO() });
  assert.equal(r.code, 201, JSON.stringify(r.body));
});

// ── ④ LO AJENO SE RECHAZA ───────────────────────────────────────────────────────────────────────
test('SCRUM-2014 · ④ trabajo de otro negocio 404 · gasto ajeno · parte de otro trabajo · técnico 403: nada emitido', async () => {
  assert.deepEqual(await facturar({ jobId: JOB + 2, body: EDITADO() }), { code: 404, body: { error: 'not_found' } });
  assert.deepEqual(await facturar({ jobId: JOB, body: EDITADO({ gastoIds: [19] }) }),
    { code: 409, body: { error: 'gasto_no_seleccionable', gastoId: 19 } });
  assert.deepEqual(await facturar({ jobId: JOB, body: EDITADO({ parteIds: [6] }) }),
    { code: 409, body: { error: 'parte_no_seleccionable', parteId: 6 } });
  const tec = await facturar({ rol: 'tecnico', tm: TEC, jobId: JOB, body: EDITADO() });
  assert.equal(tec.code, 403, JSON.stringify(tec.body));
  assert.equal(nuevas().length, 0);
  assert.equal(gasto(19).invoiceId, null, 'regla 2: el gasto ajeno no se toca');
  assert.equal(parte(6).invoiceId, null);
});

test('SCRUM-2014 · ④ un cliente distinto del del trabajo → 409, nada emitido', async () => {
  assert.deepEqual(await facturar({ jobId: JOB, body: EDITADO({ customerId: CLIENTE + 2 }) }),
    { code: 409, body: { error: 'cliente_distinto_del_trabajo' } });
  assert.equal(nuevas().length, 0);
  // El MISMO cliente, mandado por el editor, sí vale.
  const r = await facturar({ jobId: JOB, body: EDITADO({ customerId: CLIENTE }) });
  assert.equal(r.code, 201, JSON.stringify(r.body));
});

// ── ⑤ LOS PORTONES ──────────────────────────────────────────────────────────────────────────────
test('SCRUM-2014 · ⑤ mezclar los dos modos, o gastoIds sin líneas → invalid_body', async () => {
  assert.deepEqual(await facturar({ jobId: JOB, body: EDITADO({ gastos: [{ id: 16, precio: 60, tipoIva: 21 }] }) }),
    { code: 400, body: { error: 'invalid_body' } });
  assert.deepEqual(await facturar({ jobId: JOB, body: { parteIds: [1], gastoIds: [16] } }),
    { code: 400, body: { error: 'invalid_body' } });
  assert.deepEqual(await facturar({ jobId: JOB, body: EDITADO({ gastoIds: [16, 16] }) }),
    { code: 400, body: { error: 'invalid_body' } });
  assert.equal(nuevas().length, 0);
});

test('SCRUM-2014 · ⑤ los portones de la suelta: líneas, vencimiento, formas de pago e IVA', async () => {
  const casos = [
    [{ lines: [] }, 400, 'lineas_invalidas'],
    [{ lines: [{ concept: 'X', qty: 0, price: 1, tax: 0.21 }] }, 400, 'lineas_invalidas'],
    [{ lines: [{ concept: '', qty: 1, price: 1, tax: 0.21 }] }, 400, 'lineas_invalidas'],
    [{ lines: [{ concept: 'X', qty: 1, price: 1, tax: 21 }] }, 400, 'lineas_invalidas'], // porcentaje, no fracción
    [{ lines: 'todas' }, 400, 'lineas_invalidas'],
    [{ dueDate: 'mañana' }, 400, 'vencimiento_invalido'],
    [{ payMethods: ['cheque'] }, 400, 'formas_de_pago_invalidas'],
    [{ lines: [{ concept: 'X', qty: 1, price: 1, tax: 0.07 }] }, 409, 'tipo_iva_no_emitible'],
    [{ lines: [{ concept: 'X', qty: 1, price: 0, tax: 0.21 }] }, 409, 'factura_sin_lineas'],
  ];
  for (const [extra, code, error] of casos) {
    const r = await facturar({ jobId: JOB, body: EDITADO(extra) });
    assert.deepEqual(r, { code, body: { error } }, JSON.stringify(extra));
  }
  assert.equal(nuevas().length, 0);
  assert.equal(parte(1).invoiceId, null);
});

test('SCRUM-2014 · ⑤ una línea con causa (S2, ISP) no entra por este camino: 409, falla cerrado', async () => {
  // El editor no manda `causa`; admitirla pediría el portón ISP (lee `tipoDestinatario`, trinquete
  // SCRUM-615), sin GO en este alcance. Aunque el cliente FUERA empresario con NIF, no se emite.
  banco.tablas.customer.find((c) => c.id === CLIENTE).taxId = 'B12345674';
  banco.tablas.customer.find((c) => c.id === CLIENTE).tipoDestinatario = 'EMPRESARIO';
  for (const causa of ['S2', 'E1']) {
    const r = await facturar({ jobId: JOB, body: EDITADO({ lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0, causa }] }) });
    assert.deepEqual(r, { code: 409, body: { error: 'causa_linea_no_emitible' } }, causa);
  }
  assert.equal(nuevas().length, 0);
  assert.equal(parte(1).invoiceId, null);
});

test('SCRUM-2014 · ⑤ modo receipt (regla 24) y nada elegido: nada emitido', async () => {
  assert.deepEqual(await facturar({ merchantId: M_OFF, jobId: JOB + 3, body: { parteIds: [7], lines: LINEAS_EDITADAS } }),
    { code: 409, body: { error: 'facturacion_no_disponible' } });
  assert.deepEqual(await facturar({ jobId: JOB, body: { parteIds: [], gastoIds: [], lines: LINEAS_EDITADAS } }),
    { code: 409, body: { error: 'nada_que_facturar' } });
  assert.equal(nuevas().length, 0);
  assert.equal(parte(7).invoiceId, null);
});
