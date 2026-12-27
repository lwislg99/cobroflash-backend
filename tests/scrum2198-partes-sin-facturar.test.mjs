// SCRUM-2198 (pieza a) · LOS PARTES FIRMADOS, CON IMPORTE Y SIN FACTURA TIENEN SU LISTA.
//
// La RUTA de verdad, con su puerta de rol, y la base doblada (`_envio-doblado.mjs`). El doble EVALÚA cada
// `where` —tenencia, `in`, `OR`— sobre unas tablas: uno que devolviera todas las filas daría por buena una
// consulta sin negocio. Qué hace Postgres con ellas no se mide aquí.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';
const OTRO = MERCHANT + 1;
const linea = (precioUnitario, tipoIva = 21, unds = 1) => ({ id: 'l1', bloque: 'mano_obra', unds, descripcion: 'Revisión', precioUnitario, tipoIva });
const parte = (id, extra = {}) => ({
  id, merchantId: MERCHANT, jobId: 500 + id, customerId: 7, numero: `PT-2026-${id}`, obra: 'Garaje', estado: 'firmado',
  firmadoAt: new Date(`2026-12-${String(id).padStart(2, '0')}T23:30:00.000Z`), invoiceId: null, lineas: [linea(100)], ...extra,
});
const trabajo = (id, extra = {}) => ({ id, merchantId: MERCHANT, quoteId: null, ...extra });
const factura = (id, quoteId, extra = {}) => ({ id, merchantId: MERCHANT, quoteId, status: 'pending', type: 'F1', rectifiesId: null, total: '121.00', stageLabel: null, ...extra });
const ESPANOL = { id: MERCHANT, email: 'x@ejemplo.invalid', country: 'ES', timezone: null, flags: { INVOICING_ES_ENABLED: true }, llevaLibrosPorSii: false };

const casa = (fila, where) => Object.entries(where).every(([k, v]) => {
  if (k === 'OR') return v.some((w) => casa(fila, w));
  assert.ok(k in fila, `🔴 CIEGO: el doble no tiene la columna «${k}»`);
  return v && typeof v === 'object' ? v.in.includes(fila[k]) : fila[k] === v;
});

async function pedir({ vista = 'sin-facturar', abrir = null, partes = [], jobs = [], quotes = [], facturas = [], albaranes = [], merchant = ESPANOL, rol = 'admin' } = {}) {
  const tabla = (filas) => ({ where }) => {
    assert.ok('merchantId' in where, '🔴 regla 2: una consulta sin negocio');
    return structuredClone(filas.filter((f) => casa(f, where)));
  };
  const leidas = [];
  const base = {
    'merchant.findUnique': () => merchant,
    'parteTrabajo.findMany': tabla(partes),
    'parteTrabajo.findFirst': (a) => tabla(partes)(a)[0] ?? null,
    'albaran.findMany': typeof albaranes === 'function' ? albaranes : tabla(albaranes),
    'job.findMany': tabla(jobs.length ? jobs : partes.flatMap((p) => (p.jobId == null ? [] : [trabajo(p.jobId)]))),
    'quote.findMany': tabla(quotes),
    'invoice.findMany': tabla(facturas),
    'customer.findMany': tabla([{ id: 7, merchantId: MERCHANT, name: 'Comunidad Los Olivos' }, { id: 8, merchantId: OTRO, name: 'AJENO' }]),
    'customer.findFirst': () => null,
  };
  inyectarBase(Object.fromEntries(Object.entries(base).map(([k, f]) => [k, (a) => { leidas.push(k); return f(a); }])), [RUTAS]);
  const ruta = abrir ? '/:id/oficina' : '/oficina/pendientes';
  const capa = moduloDeDist(RUTAS).default.stack.find((l) => l.route?.path === ruta && l.route.methods.get);
  assert.ok(capa, '🔴 CIEGO: no existe GET /admin/partes' + ruta);
  const r = { status: 200, data: undefined, leidas };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = JSON.parse(JSON.stringify(j)); return res; } };
  const req = reqDeSesion({ rol, merchantId: MERCHANT, query: vista ? { vista } : {}, params: abrir ? { id: String(abrir) } : {} });
  // La pila ENTERA de la ruta: sacar solo el último manejador se saltaría `requireRole`.
  for (const { handle } of capa.route.stack) {
    let sigue = false;
    await handle(req, res, () => { sigue = true; });
    if (!sigue) break;
  }
  return r;
}
const ids = (r) => r.data.partes.map((p) => p.id);

test('SCRUM-2198 · 🔴 el parte firmado, con precio y sin factura sale, con el total de su ficha y el día del negocio', async () => {
  const r = await pedir({ partes: [parte(3, { lineas: [linea(100), linea(10, 10, 2)] })] });
  assert.equal(r.status, 200);
  assert.deepEqual(r.data, {
    // Sin IVA, como al abrirlo. Firmado a las 23:30 UTC del 3: en Madrid ya es el 4.
    partes: [{ id: 3, numero: 'PT-2026-3', clienteNombre: 'Comunidad Los Olivos', obra: 'Garaje', firmadoDia: '2026-12-04', total: 120 }],
    conPresupuesto: 0,
  });
});

test('SCRUM-2198 · 🔴 el total de la fila es, al céntimo, el que enseña el parte al abrirlo', async () => {
  // Tres líneas que se redondean por separado: 0,335 → 0,34 cada una. Sumar antes de redondear daría 1,01.
  const p = parte(1, { lineas: [linea(0.335), linea(0.335), linea(0.335)] });
  const lista = await pedir({ partes: [p] });
  const abierto = await pedir({ partes: [p], abrir: 1 });
  assert.equal(abierto.status, 200, '🔴 CIEGO: el parte no se abre');
  assert.equal(abierto.data.totalBase, 1.02, '🔴 CIEGO: el caso ya no distingue los dos redondeos');
  assert.equal(lista.data.partes[0].total, abierto.data.totalBase);
});

test('SCRUM-2198 · 🔴 sin el parámetro, la ruta responde lo de siempre y no lee facturas ni presupuestos', async () => {
  const r = await pedir({ partes: [parte(1), parte(2, { lineas: [linea(null, null)] })], vista: null });
  assert.deepEqual([Object.keys(r.data).sort(), r.data.pendientes.map((p) => p.id), r.data.firmadosLeidos], [['firmadosLeidos', 'pendientes'], [2], 2]);
  assert.deepEqual(r.leidas.filter((q) => /merchant|quote|invoice|job/.test(q)), [], '🔴 el recuento del menú hace consultas de más');
});

test('SCRUM-2198 · 🔴 fuera: el facturado, el borrador, el de importe 0 y el que aún no tiene todos los precios', async () => {
  const r = await pedir({
    partes: [
      parte(1), parte(2, { invoiceId: 90 }), parte(3, { estado: 'borrador' }), parte(4, { lineas: [linea(0)] }),
      parte(5, { lineas: [linea(100), linea(null, null)] }), parte(6, { lineas: [linea(100, null)] }), parte(7, { lineas: [] }),
    ],
  });
  assert.deepEqual(ids(r), [1]);
});

test('SCRUM-2198 · 🔴 el que ya está en un albarán no sale: se cobra por él', async () => {
  const partes = [parte(1), parte(2)];
  assert.deepEqual(ids(await pedir({ partes })), [1, 2], '🔴 CIEGO: sin albarán no salen los dos');
  assert.deepEqual(ids(await pedir({ partes, albaranes: [{ merchantId: MERCHANT, parteId: 1 }] })), [2]);
});

test('SCRUM-2198 · 🔴 el de un trabajo con presupuesto aceptado no se ofrece, y se cuenta; con uno sin aceptar, sale', async () => {
  const partes = [parte(1), parte(2), parte(3)];
  const r = await pedir({
    partes,
    jobs: [trabajo(501, { quoteId: 40 }), trabajo(502), trabajo(503, { quoteId: 42 })],
    quotes: [
      { id: 40, merchantId: MERCHANT, jobId: null, status: 'accepted' }, // el original del trabajo 501
      { id: 41, merchantId: MERCHANT, jobId: 502, status: 'accepted' }, // un adicional del 502
      { id: 42, merchantId: MERCHANT, jobId: null, status: 'sent' },
    ],
  });
  assert.deepEqual([ids(r), r.data.conPresupuesto], [[3], 2]);
});

test('SCRUM-2198 · 🔴 cubre la factura del presupuesto que sigue valiendo; anulada o rectificada entera, el parte vuelve', async () => {
  const con = async (facturas) => {
    const r = await pedir({
      partes: [parte(1)], jobs: [trabajo(501, { quoteId: 40 })],
      quotes: [{ id: 40, merchantId: MERCHANT, jobId: null, status: 'sent' }], facturas,
    });
    return [ids(r), r.data.conPresupuesto];
  };
  assert.deepEqual(await con([factura(90, 40)]), [[], 1]);
  assert.deepEqual(await con([factura(90, 40, { status: 'annulled' })]), [[1], 0]);
  assert.deepEqual(await con([factura(90, 40), factura(91, 40, { type: 'R1', rectifiesId: 90, status: 'paid', total: '-121.00' })]), [[1], 0]);
});

test('SCRUM-2198 · 🔴 regla 2: ni partes de otro negocio, ni sus albaranes, presupuestos o clientes deciden aquí', async () => {
  const r = await pedir({
    partes: [parte(1, { customerId: 8 }), parte(2, { merchantId: OTRO })],
    jobs: [trabajo(501, { quoteId: 40 })],
    quotes: [{ id: 40, merchantId: OTRO, jobId: 501, status: 'accepted' }],
    facturas: [factura(90, 40, { merchantId: OTRO })],
    albaranes: [{ merchantId: OTRO, parteId: 1 }],
  });
  assert.deepEqual([ids(r), r.data.conPresupuesto, r.data.partes[0].clienteNombre], [[1], 0, null]);
});

test('SCRUM-2198 · el parte suelto, sin trabajo, también sale', async () => {
  assert.deepEqual(ids(await pedir({ partes: [parte(1, { jobId: null })] })), [1]);
});

test('SCRUM-2198 · 🔴 al operario, 403; con las facturas del negocio apagadas, 409 y ninguna lista', async () => {
  const op = await pedir({ partes: [parte(1)], rol: 'tecnico' });
  assert.equal(op.status, 403);
  assert.equal(op.data.partes, undefined);
  const apagado = await pedir({ partes: [parte(1)], merchant: { ...ESPANOL, flags: {} } });
  assert.deepEqual([apagado.status, apagado.data], [409, { error: 'facturacion_no_disponible' }]);
});

test('SCRUM-2198 · si los albaranes no se pueden leer, la lista falla: ni vacía ni a medias', async () => {
  const error = console.error;
  console.error = () => {};
  try {
    const r = await pedir({ partes: [parte(1)], albaranes: () => { throw new Error('sin base'); } });
    assert.deepEqual([r.status, r.data], [500, { error: 'internal_error' }]);
  } finally {
    console.error = error;
  }
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/partesSinFacturar.ts', de: "estado: 'firmado', invoiceId: null }", a: "estado: 'firmado' }", cae: 'SCRUM-2198 · 🔴 fuera: el facturado, el borrador, el de importe 0 y el que aún no tiene todos los precios' },
  { fichero: 'src/modules/jobs/domain/partesSinFacturar.ts', de: "{ merchantId, estado: 'firmado', invoiceId: null }", a: '{ merchantId, invoiceId: null }', cae: 'SCRUM-2198 · 🔴 fuera: el facturado, el borrador, el de importe 0 y el que aún no tiene todos los precios' },
  { fichero: 'src/modules/jobs/domain/partesSinFacturar.ts', de: 'return total > 0 ?', a: 'return total >= 0 ?', cae: 'SCRUM-2198 · 🔴 fuera: el facturado, el borrador, el de importe 0 y el que aún no tiene todos los precios' },
  { fichero: 'src/modules/jobs/domain/partesSinFacturar.ts', de: 'if (!lineasDelParteParaFactura(lineas)) return [];', a: '', cae: 'SCRUM-2198 · 🔴 fuera: el facturado, el borrador, el de importe 0 y el que aún no tiene todos los precios' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'serializeParteParaLaOficina(p).totalBase,', a: 'serializeParteParaLaOficina(p).totalBase * 1.21,', cae: 'SCRUM-2198 · 🔴 el total de la fila es, al céntimo, el que enseña el parte al abrirlo' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "if (req.query?.vista === 'sin-facturar')", a: 'if (req.query)', cae: 'SCRUM-2198 · 🔴 sin el parámetro, la ruta responde lo de siempre y no lee facturas ni presupuestos' },
  { fichero: 'src/modules/jobs/domain/partesSinFacturar.ts', de: 'conImporte.filter((p) => !enAlbaran.has(p.id))', a: 'conImporte', cae: 'SCRUM-2198 · 🔴 el que ya está en un albarán no sale: se cobra por él' },
  { fichero: 'src/modules/jobs/domain/partesSinFacturar.ts', de: "quotes.filter((q) => q.status === 'accepted')", a: 'quotes', cae: 'SCRUM-2198 · 🔴 el de un trabajo con presupuesto aceptado no se ofrece, y se cuenta; con uno sin aceptar, sale' },
  { fichero: 'src/modules/jobs/domain/partesSinFacturar.ts', de: ', { jobId: { in: jobIds } }]', a: ']', cae: 'SCRUM-2198 · 🔴 el de un trabajo con presupuesto aceptado no se ofrece, y se cuenta; con uno sin aceptar, sale' },
  { fichero: 'src/modules/jobs/domain/partesSinFacturar.ts', de: 'conPresupuesto: sueltos.length - partes.length', a: 'conPresupuesto: 0', cae: 'SCRUM-2198 · 🔴 el de un trabajo con presupuesto aceptado no se ofrece, y se cuenta; con uno sin aceptar, sale' },
  { fichero: 'src/modules/jobs/domain/partesSinFacturar.ts', de: 'facturasQueValen(facturas, await rectificadasEntre(merchantId, facturas)).length > 0', a: 'false', cae: 'SCRUM-2198 · 🔴 cubre la factura del presupuesto que sigue valiendo; anulada o rectificada entera, el parte vuelve' },
  { fichero: 'src/modules/jobs/domain/partesSinFacturar.ts', de: 'await rectificadasEntre(merchantId, facturas)', a: 'new Set()', cae: 'SCRUM-2198 · 🔴 cubre la factura del presupuesto que sigue valiendo; anulada o rectificada entera, el parte vuelve' },
  { fichero: 'src/modules/jobs/domain/partesSinFacturar.ts', de: "where: { merchantId, estado: 'firmado'", a: "where: { estado: 'firmado'", cae: 'SCRUM-2198 · 🔴 regla 2: ni partes de otro negocio, ni sus albaranes, presupuestos o clientes deciden aquí' },
  { fichero: 'src/modules/jobs/domain/partesSinFacturar.ts', de: 'merchantId, // regla 2\n      OR', a: 'OR', cae: 'SCRUM-2198 · 🔴 regla 2: ni partes de otro negocio, ni sus albaranes, presupuestos o clientes deciden aquí' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "'/oficina/pendientes', requireRole('admin'), ", a: "'/oficina/pendientes', ", cae: 'SCRUM-2198 · 🔴 al operario, 403; con las facturas del negocio apagadas, 409 y ninguna lista' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "if (!merchant || getEmissionMode(merchant) === 'receipt')", a: 'if (!merchant)', cae: 'SCRUM-2198 · 🔴 al operario, 403; con las facturas del negocio apagadas, 409 y ninguna lista' },
];
