// tests/scrum2198ar-postgres.test.mjs — SCRUM-2198ar
//
// La lista de cuotas contra un Postgres DESECHABLE (`LIBRO_PG_URL`), por las rutas reales. Aquí va lo que la base en memoria no puede decir:
// que lo que da la lista (fechas, importes y versión, ya pasados por el motor) es justo lo que acepta quien factura. EMITE facturas: crea
// y borra sus empresas. Las reglas de la lista, en `scrum2198ar-servidor`.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { reqDeSesion } from './_arnes-de-router.mjs';
import { abrirElCandado } from './_candado-de-la-cuota.mjs';

/** Se comprueban con un banco delante: sin `LIBRO_PG_URL` estas pruebas se saltan. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: 'updatedAt: cuota.updatedAt,\n', a: 'updatedAt: new Date(0).toISOString(),\n', cae: 'SCRUM-2198ar P1' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: 'total: (base + iva).toFixed(2)', a: 'total: base.toFixed(2)', cae: 'SCRUM-2198ar P1' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: 'type: REVISION_DE_FUERA }', a: "type: 'otra' }", cae: 'SCRUM-2198ar P2' },
];

const cargar = () => import('../dist/core/db/prisma.js');
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

let serie = 0;
async function conEmpresa(hacer) {
  const { prisma } = await cargar();
  abrirElCandado();
  const rutas = await import('../dist/modules/maintenance/app/routes/maintenance.routes.js').then((m) => (m.default.default ? m.default : m).default);
  const alta = {
    name: 'QA 2198ar', email: `qa-2198ar-${process.pid}-${Date.now()}-${++serie}@test.local`, country: 'ES', llevaLibrosPorSii: false,
    flags: { MAINTENANCE_ENABLED: true, INVOICING_ES_ENABLED: true },
  };
  await withMerchant(prisma, alta, async ({ id: merchantId }) => {
    const instalacion = async (name, cuota) => {
      const { id: customerId } = await prisma.customer.create({ data: { merchantId, name: `Cliente de ${name}`, billingCity: 'Getafe' } });
      const { id } = await prisma.equipment.create({ data: { merchantId, customerId, type: 'alarma', name } });
      await prisma.maintenanceFee.create({ data: { merchantId, equipmentId: id, lines: [{ concept: 'Cuota', qty: 1, price: 33.335, tax: 0.21 }, { concept: 'Conexión', qty: 3, price: 10.1, tax: 0.1 }], intervalMonths: 12, firstPeriodStart: haceMeses(30), billWhen: 'al_empezar', ...cuota } });
      return { id, customerId };
    };
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId })); next(); });
    app.use('/m', rutas);
    const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
    const pedir = (method, path, cuerpo) => new Promise((ok, ko) => {
      const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/m${path}`, method, agent: false, headers: { 'content-type': 'application/json' } }, (res) => {
        let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => ok({ status: res.statusCode, cuerpo: t && JSON.parse(t) }));
      });
      pet.on('error', ko);
      pet.end(cuerpo && JSON.stringify(cuerpo));
    });
    const lista = async (que = '') => { const r = await pedir('GET', '/cuotas' + que); assert.equal(r.status, 200, JSON.stringify(r.cuerpo)); return r.cuerpo; };
    try { await hacer({ prisma, merchantId, instalacion, pedir, lista }); } finally { await new Promise((ok) => srv.close(ok)); }
  });
}
const haceMeses = (n) => { const h = new Date(); return new Date(Date.UTC(h.getUTCFullYear(), h.getUTCMonth() - n, 1)); };

test('SCRUM-2198ar P1 · 🔴 lo que da la lista es lo que acepta quien factura: se emite cada una con eso, y sale la siguiente',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, merchantId, instalacion, pedir, lista }) => {
    const a = await instalacion('Tienda'), b = await instalacion('Nave', { firstPeriodStart: haceMeses(8) });
    const antes = await lista();
    assert.deepEqual([antes.blockedBy, antes.cuotas.map((c) => [c.id, c.alsoDue])], [null, [[a.id, 2], [b.id, 0]]]);
    for (const c of antes.cuotas) {
      const visto = { periodStart: c.periodStart, periodEnd: c.periodEnd, total: c.amount.total, updatedAt: c.updatedAt };
      const r = await pedir('POST', `/instalaciones/${c.id}/cuota/facturar`, visto);
      assert.equal(r.status, 201, JSON.stringify(r.cuerpo));
      assert.equal(Number(r.cuerpo.factura.total).toFixed(2), c.amount.total);
      const otra = await pedir('POST', `/instalaciones/${c.id}/cuota/facturar`, visto);
      assert.deepEqual([otra.status, otra.cuerpo.details.invoice.number], [409, r.cuerpo.factura.number], 'repetirla no hace dos');
    }
    assert.equal(await prisma.invoice.count({ where: { merchantId } }), 2);
    const despues = await lista();
    assert.deepEqual(despues.cuotas.map((c) => [c.id, c.estado, c.alsoDue]), [[a.id, 'toca', 1], [b.id, 'aun_no', 0]]);
    assert.ok(despues.cuotas[0].periodStart > antes.cuotas[0].periodEnd);
  }));

test('SCRUM-2198ar P2 · la que espera la revisión toca cuando consta hecha, también en papel; y al marcarla fuera deja de salir',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, merchantId, instalacion, pedir, lista }) => {
    const { id, customerId } = await instalacion('Oficina', { billWhen: 'tras_revision', firstPeriodStart: haceMeses(6) });
    const plan = await prisma.maintenancePlan.create({ data: { merchantId, customerId, equipmentId: id, title: 'Revisión', intervalMonths: 12, nextDueAt: haceMeses(-6), proposeQuote: false } });
    const estado = async () => (await lista()).cuotas.map((c) => [c.id, c.state]);
    assert.deepEqual(await estado(), [[id, 'esperando_revision']]);
    const doneOn = haceMeses(2).toISOString().slice(0, 10);
    await prisma.customerEvent.create({ data: { merchantId, customerId, type: 'revision_de_fuera', title: 'Revisión', meta: {
      planId: plan.id, doneOn, how: 'paper', doneBy: { kind: 'owner', id: null, name: null }, claveEnvio: 'k', antes: { lastDoneOn: null, nextDueAt: haceMeses(2).toISOString() }, despues: { nextDueAt: haceMeses(-10).toISOString() },
    } } });
    assert.deepEqual(await estado(), [[id, 'toca']]);
    const [c] = (await lista('?estado=toca')).cuotas;
    assert.equal((await pedir('PUT', `/instalaciones/${id}/cuota/periodos`, { periodStart: c.periodStart, periodEnd: c.periodEnd, closedAs: 'fuera_de_yaqu' })).status, 200);
    assert.deepEqual((await estado()).filter(([, s]) => s === 'toca'), []);
    assert.equal(await prisma.invoice.count({ where: { merchantId } }), 0);
  }));
