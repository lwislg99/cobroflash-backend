// SCRUM-1233u · «Facturado en F-…» TAMBIÉN DICE SI ESA FACTURA ESTÁ ANULADA. `GET /admin/jobs/:id/facturable` lo manda en
// `documento.anulada` del parte y del presupuesto. Solo lo dice: lo que se puede elegir no cambia. Si no lo está, el
// campo no viaja. Ruta REAL de `dist/`, con la base doblada: solo lee.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { casa } from './_where-como-prisma.mjs';

const RUTAS = '../dist/modules/jobs/app/routes/jobs.routes.js';
const FACTURABLE = '../dist/modules/jobs/domain/facturableDelTrabajo.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: "where: { id: { in: idsDeFactura }, merchantId: req.merchantId, status: 'annulled' }, // regla 2", a: 'where: { id: { in: idsDeFactura }, merchantId: req.merchantId },', cae: 'SCRUM-1233u · el parte y el presupuesto dicen si su factura está anulada' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'partes: facturable.partes.map(conAnulada),', a: '', cae: 'SCRUM-1233u · el parte y el presupuesto dicen si su factura está anulada' },
  { // SCRUM-2195 · la anulada vuelve a contar como facturada para su presupuesto.
    fichero: 'src/modules/jobs/domain/facturableDelTrabajo.ts', de: 'facturasQueValen(delPresupuesto, await rectificadasEntre(merchantId, delPresupuesto))', a: 'delPresupuesto', cae: 'SCRUM-1233u · con la factura anulada, el parte que aún lleva su marca sigue sin poderse elegir; el presupuesto sí (SCRUM-2195)' },
];

async function facturable({ facturas = [], partes = [], albaranes = [], quoteId = 60 } = {}) {
  const M = (x) => ({ merchantId: MERCHANT, ...x });
  const T = {
    job: [M({ id: 7, quoteId, customerId: 3 })],
    parteTrabajo: partes.map((p) => M({ jobId: 7, customerId: 3, estado: 'firmado', invoiceId: null, fecha: new Date('2026-12-01'), lineas: [], ...p })),
    albaran: albaranes.map((a) => M({ jobId: 7, invoiceId: null, parteId: null, ...a })),
    albaranLineaFacturada: [], expense: [],
    quote: [M({ id: 60, jobId: 7, customerId: 3, status: 'accepted', quoteNumber: 60, revision: 0, lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0.21 }], tiers: null, total: '121.00', discountGlobalAmount: null, paymentTerms: null, customBillingPlan: null })],
    invoice: facturas.map((f) => M({ status: 'pending', quoteId: null, rectifiesId: null, total: '121.00', type: 'F1', createdAt: new Date('2026-12-02'), ...f })),
  };
  const consultas = [];
  const respuestas = {};
  for (const [tabla, filas] of Object.entries(T)) {
    respuestas[`${tabla}.findMany`] = (a) => { if (tabla === 'invoice') consultas.push(a.where); return filas.filter((f) => casa(f, a?.where)).map((f) => ({ ...f })); };
    respuestas[`${tabla}.findFirst`] = (a) => { const f = filas.find((x) => casa(x, a?.where)); return f ? { ...f } : null; };
  }
  inyectarBase(respuestas, [RUTAS, FACTURABLE]);
  const capa = moduloDeDist(RUTAS).default.stack.find((l) => l.route?.path === '/:id/facturable' && l.route.methods.get);
  assert.ok(capa, '🔴 CIEGO: no existe GET /:id/facturable');
  let estado = 200; let cuerpo;
  const res = { status(n) { estado = n; return res; }, json(j) { cuerpo = JSON.parse(JSON.stringify(j)); return res; }, setHeader() { return res; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '7' }, query: {}, headers: {}, teamMemberId: null }), res);
  assert.equal(estado, 200, JSON.stringify(cuerpo));
  return { cuerpo, consultas };
}
const parte = (o) => ({ id: 1, numero: 'PT-1', ...o });

test('SCRUM-1233u · el parte y el presupuesto dicen si su factura está anulada', async () => {
  const con = async (status) => (await facturable({
    partes: [parte({ invoiceId: 90 })],
    facturas: [{ id: 90, number: 'F-90', status }, { id: 91, number: 'F-91', quoteId: 60, status }],
  })).cuerpo;
  const anuladas = await con('annulled');
  assert.deepEqual(anuladas.partes[0].documento, { tipo: 'factura', id: 90, numero: 'F-90', anulada: true });
  // SCRUM-2195 · el presupuesto de una anulada se vuelve a facturar: ya no hay documento que lo cierre. Permiso del
  // fundador, 24-dic-2026: «y cambia las pruebas que lo impiden» (uuid 870eaa32, SCRUM-1656 c.24898).
  assert.equal(anuladas.presupuesto.documento, undefined);
  for (const status of ['pending', 'paid']) {
    const vivas = await con(status);
    assert.deepEqual(vivas.partes[0].documento, { tipo: 'factura', id: 90, numero: 'F-90' }, status);
    assert.deepEqual(vivas.presupuesto.documento, { tipo: 'factura', id: 91, numero: 'F-91' }, status);
  }
});

test('SCRUM-1233u · con la factura anulada, el parte que aún lleva su marca sigue sin poderse elegir; el presupuesto sí (SCRUM-2195)', async () => {
  const { cuerpo } = await facturable({
    partes: [parte({ invoiceId: 90 })],
    facturas: [{ id: 90, number: 'F-90', status: 'annulled' }, { id: 91, number: 'F-91', quoteId: 60, status: 'annulled' }],
  });
  assert.deepEqual([cuerpo.partes[0].seleccionable, cuerpo.partes[0].motivo], [false, 'facturado']);
  // Pedía [false, 'facturado']: «y cambia las pruebas que lo impiden» (fundador, uuid 870eaa32, SCRUM-1656 c.24898).
  assert.deepEqual([cuerpo.presupuesto.seleccionable, cuerpo.presupuesto.motivo], [true, undefined]);
});

test('SCRUM-1233u · un albarán con el mismo número que una factura anulada no se marca; sin documentos, ni se pregunta', async () => {
  const { cuerpo, consultas } = await facturable({
    partes: [parte()], albaranes: [{ id: 90, numero: 'A-90', parteId: 1 }], quoteId: null,
    facturas: [{ id: 90, number: 'F-90', status: 'annulled' }],
  });
  assert.deepEqual(cuerpo.partes[0].documento, { tipo: 'albaran', id: 90, numero: 'A-90' });
  assert.equal(consultas.some((w) => w.status === 'annulled'), false, '🔴 se ha preguntado por facturas anuladas sin tener ninguna');
});
