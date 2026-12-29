// tests/scrum2198as-postgres.test.mjs — SCRUM-2198as · F1, contra un Postgres DESECHABLE (`LIBRO_PG_URL`)
//
// Borrar una instalación y crearle una visita a la vez: gana una de las dos, y nunca queda una visita de una revisión que ya no está.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { withMerchant } from './_merchant-fixture.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);

/** Piden el banco: no las ve el meta-guard. Se corren a mano con `LIBRO_PG_URL`. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: '  await conElCerrojo(tx, merchantId);\n  const suya', a: '  const suya', cae: 'CONTRA POSTGRES' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'hasHistory: hecho.has(p.id)', a: 'hasHistory: false', cae: 'CONTRA POSTGRES' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: ", req.query.historial === '1')", a: ', true)', cae: 'CONTRA POSTGRES' },
];

const cargar = () => import('../dist/core/db/prisma.js');
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

test('CONTRA POSTGRES: borrar una instalación contra «Crear visita», en los dos órdenes, y borrar después al cliente',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
    const { prisma } = await cargar();
    const express = requiere('express');
    const mant = requiere('../dist/modules/maintenance/app/routes/maintenance.routes.js').default;
    const clientes = requiere('../dist/modules/system/app/routes/customersAdmin.routes.js').default;
    const sello = `${process.pid}-${Date.now()}`;
    await withMerchant(prisma, { name: 'QA 2198as', email: `qa-2198as-${sello}@test.local`, country: 'ES', flags: { MAINTENANCE_ENABLED: true } }, async ({ id: merchantId }) => {
      const app = express();
      app.use(express.json());
      app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId })); next(); });
      app.use('/admin/maintenance', mant);
      app.use('/admin/customers', clientes);
      const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
      const pedir = (method, path, cuerpo) => new Promise((ok, ko) => {
        const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path, method, agent: false, headers: { 'content-type': 'application/json' } }, (res) => {
          const t = []; res.on('data', (c) => t.push(c)); res.on('end', () => { const s = Buffer.concat(t).toString('utf8'); ok({ status: res.statusCode, cuerpo: s ? JSON.parse(s) : null }); });
        });
        pet.on('error', ko);
        pet.end(cuerpo && JSON.stringify(cuerpo));
      });
      /** Tiene el cerrojo cogido hasta que las dos peticiones esperan en él, en el orden en que llegan. */
      const enFila = async (...peticiones) => {
        const van = [];
        await prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(1759::int, ${merchantId}::int)`;
          for (const p of peticiones) {
            van.push(p());
            await new Promise((r) => setTimeout(r, 400));
          }
        }, { timeout: 15000 });
        return Promise.all(van);
      };
      const lista = await prisma.maintenanceChecklist.create({ data: { merchantId, name: 'Anual', intervalMonths: 12, items: [{ id: 'a' }] } });
      const montar = async (n) => {
        const cli = await prisma.customer.create({ data: { merchantId, name: `Cliente ${n}` } });
        const inst = await prisma.equipment.create({ data: { merchantId, customerId: cli.id, type: 'Alarma', name: n } });
        await prisma.equipment.create({ data: { merchantId, customerId: cli.id, parentId: inst.id, type: 'Detector', name: 'PIR' } });
        const plan = await prisma.maintenancePlan.create({
          data: { merchantId, customerId: cli.id, title: 'Anual', intervalMonths: 12, nextDueAt: new Date(), equipmentId: inst.id, checklistId: lista.id, proposeQuote: false } });
        return {
          cli, inst, plan,
          borrar: () => pedir('DELETE', `/admin/customers/${cli.id}/equipos/${inst.id}`),
          visita: () => pedir('POST', `/admin/maintenance/planes/${plan.id}/visitas`, { scheduledAt: '2027-01-11T09:00:00+01:00', assignedUserIds: [] }),
        };
      };
      try {
        const una = await montar('Una');
        /** Lo que dice la ficha de sus revisiones, pidiéndoselo o sin pedírselo. */
        const historial = async ({ inst }, q = '') => (await pedir('GET', `/admin/maintenance/instalaciones/${inst.id}${q}`)).cuerpo.plans.map((p) => p.hasHistory);
        assert.deepEqual([await historial(una, '?historial=1'), await historial(una)], [[false], [undefined]]);
        const [borrada, tarde] = await enFila(una.borrar, una.visita);
        assert.deepEqual([borrada.status, tarde.status], [204, 404]);
        assert.deepEqual([await prisma.maintenancePlan.count({ where: { merchantId } }), await prisma.job.count({ where: { merchantId } }), await prisma.equipment.count({ where: { merchantId } })], [0, 0, 0]);
        assert.equal((await pedir('DELETE', `/admin/customers/${una.cli.id}`)).status, 204, '🔴 el cliente se queda fijo para siempre');

        const dos = await montar('Dos');
        const [creada, frenada] = await enFila(dos.visita, dos.borrar);
        assert.deepEqual([creada.status, frenada.status, frenada.cuerpo.error], [201, 409, 'instalacion_con_visita'], '🔴 se borra con una visita recién creada');
        assert.equal(await prisma.equipment.count({ where: { merchantId } }), 2);

        // Terminada la visita, la revisión se conserva cancelada y no sale en ninguna lista.
        await prisma.job.update({ where: { id: creada.cuerpo.jobId }, data: { status: 'terminado' } });
        assert.deepEqual([await historial(dos, '?historial=1'), await historial(dos)], [[true], [undefined]], '🔴 la pregunta diría que se borra lo que se conserva');
        assert.equal((await dos.borrar()).status, 204);
        const queda = await prisma.maintenancePlan.findUnique({ where: { id: dos.plan.id } });
        assert.deepEqual([queda.active, queda.equipmentId], [false, null]);
        const buscado = (await pedir('GET', '/admin/maintenance/revisiones/buscar?estado=pasa_del_maximo,vencida,a_punto,mas_adelante,en_pausa')).cuerpo;
        const agenda = (await pedir('GET', '/admin/maintenance/revisiones')).cuerpo;
        assert.deepEqual([buscado.total, agenda.vencidas.total, agenda.esteMes.total, agenda.proximas.total], [0, 0, 0, 0], '🔴 sale una revisión de una instalación que no está');
        assert.deepEqual((await pedir('DELETE', `/admin/customers/${dos.cli.id}`)).cuerpo.motivos, ['tiene_trabajos', 'tiene_mantenimientos']);
      } finally { await new Promise((ok) => srv.close(ok)); }
    });
  });
