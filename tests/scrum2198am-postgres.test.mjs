// tests/scrum2198am-postgres.test.mjs — SCRUM-2198am
//
// La revisión de fuera contra un Postgres DESECHABLE (`LIBRO_PG_URL`): lo que llega a la vez. El mismo envío tres veces, dos
// envíos distintos del mismo día, «Crear visita» y «Deshacer» a la vez, y un parte que se firma entre medias.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);

/** Piden el banco: no las ve el meta-guard. Se corren a mano con `LIBRO_PG_URL`. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${INSTALACIONES_LOCK_NS}::int, ${merchantId}::int)`;\n', a: '', cae: 'crear la visita' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: '  await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "maintenance_plans" WHERE "id" = ${id} AND "merchant_id" = ${merchantId} FOR NO KEY UPDATE`);\n', a: '', cae: 'firma' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: '  }, tx as unknown as AuditClient);\n  return {\n    nueva', a: '  }, tx as unknown as AuditClient).catch(() => undefined);\n  return {\n    nueva', cae: 'todo o nada' },
];

const cargar = () => import('../dist/core/db/prisma.js');
let prisma; let srv;
before(async () => {
  if (!URL_BANCO) return;
  ({ prisma } = await cargar());
  const express = requiere('express');
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: Number(req.headers['x-empresa']) })); next(); });
  app.use('/admin/maintenance', requiere('../dist/modules/maintenance/app/routes/maintenance.routes.js').default);
  srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
});
after(async () => {
  if (!URL_BANCO) return;
  await new Promise((ok) => srv.close(ok));
  await prisma.$disconnect();
});
const pedir = (empresa, metodo, ruta, cuerpo) => new Promise((ok, ko) => {
  const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/maintenance${ruta}`, method: metodo, agent: false,
    headers: { 'content-type': 'application/json', 'x-empresa': String(empresa) } }, (res) => {
    const trozos = [];
    res.on('data', (c) => trozos.push(c));
    res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
  });
  pet.on('error', ko);
  pet.end(cuerpo && JSON.stringify(cuerpo));
});
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const dia = (f) => f?.toISOString().slice(0, 10) ?? null;

/** Una empresa con su instalación y su plan anual, hecho por última vez el 1-oct-2025. */
async function conPlan(nombre, hacer) {
  const sello = `${process.pid}-${Date.now()}`;
  await withMerchant(prisma, { name: `QA 2198am ${nombre}`, email: `qa-2198am-${nombre}-${sello}@test.local`, country: 'ES', flags: { MAINTENANCE_ENABLED: true } }, async (m) => {
    const cli = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente' } });
    const lista = (await pedir(m.id, 'POST', '/listas', { clave: 'alarma_anual' })).cuerpo;
    const inst = (await pedir(m.id, 'POST', '/instalaciones', { customerId: cli.id, type: 'alarma', name: 'Central' })).cuerpo;
    const plan = (await pedir(m.id, 'POST', '/planes', { equipmentId: inst.id, checklistId: lista.id, lastDoneOn: '2025-10-01' })).cuerpo;
    const apuntar = (mas) => pedir(m.id, 'POST', `/planes/${plan.id}/revisiones-de-fuera`, { doneOn: '2026-12-10', how: 'remote', doneById: null, note: 'Todo bien', claveEnvio: 'clave-0001', ...mas });
    const deshacer = (id) => pedir(m.id, 'DELETE', `/planes/${plan.id}/revisiones-de-fuera/${id}`);
    const fechas = async () => { const p = await prisma.maintenancePlan.findUnique({ where: { id: plan.id } }); return [dia(p.lastDoneOn), dia(p.nextDueAt)]; };
    const cuantas = () => prisma.customerEvent.count({ where: { merchantId: m.id } });
    await hacer({ m, cli, plan, apuntar, deshacer, fechas, cuantas });
  });
}

test('CONTRA POSTGRES: el mismo envío tres veces a la vez se apunta una; dos envíos del mismo día, uno; y deshacer dos veces a la vez, una',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
    await conPlan('repetido', async ({ m, plan, apuntar, deshacer, fechas, cuantas }) => {
      const tres = await Promise.all([1, 2, 3].map(() => apuntar()));
      assert.deepEqual(tres.map((r) => r.status).sort(), [200, 200, 201]);
      assert.equal(new Set(tres.map((r) => r.cuerpo.revision.id)).size, 1);
      assert.deepEqual([await cuantas(), await fechas()], [1, ['2026-12-10', '2027-12-10']]);
      const { id } = tres[0].cuerpo.revision;
      assert.deepEqual((await Promise.all([deshacer(id), deshacer(id)])).map((r) => r.status), [200, 200]);
      assert.deepEqual(await fechas(), ['2025-10-01', '2026-10-01']);

      const dos = await Promise.all(['clave-000a', 'clave-000b'].map((claveEnvio) => apuntar({ claveEnvio })));
      assert.deepEqual(dos.map((r) => r.status).sort(), [201, 409]);
      assert.equal(dos.find((r) => r.status === 409).cuerpo.error, 'later_revision_exists');
      const rastro = await prisma.auditLog.findMany({ where: { merchantId: m.id, entityType: 'maintenance_plan', entityId: plan.id }, orderBy: { id: 'asc' } });
      assert.deepEqual(rastro.map((a) => a.action), ['revision_de_fuera_apuntada', 'revision_de_fuera_deshecha', 'revision_de_fuera_apuntada']);
      const suyo = { where: { merchantId: m.id } };
      assert.deepEqual([await prisma.job.count(suyo), await prisma.parteTrabajo.count(suyo), await prisma.whatsAppMessage.count(suyo), await prisma.emailMessage.count(suyo)], [0, 0, 0, 0]);
    });
  });

test('CONTRA POSTGRES: crear la visita y apuntarla de fuera a la vez no dejan las dos',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
    await conPlan('visita', async ({ m, cli, plan, apuntar, fechas, cuantas }) => {
      let segundo;
      const { id } = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(1759::int, ${m.id}::int)`;
        const job = await tx.job.create({ data: { merchantId: m.id, customerId: cli.id, maintenancePlanId: plan.id, status: 'agendado' } });
        segundo = apuntar();
        await espera(700);
        return job;
      });
      const r = await segundo;
      assert.deepEqual([r.status, r.cuerpo.error, r.cuerpo.details?.jobId], [409, 'visit_already_open', id]);
      assert.deepEqual([await cuantas(), await fechas()], [0, ['2025-10-01', '2026-10-01']]);
    });
  });

test('CONTRA POSTGRES: un parte que se firma entre medias no se pierde, ni al apuntar ni al deshacer',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
    await conPlan('firma', async ({ m, cli, plan, apuntar, deshacer, fechas }) => {
      // Lo que hace la firma (`firmarYCompletarRevision`), sin confirmar: no coge el cerrojo de esta ruta. La visita se dio por terminada a medias.
      const mientrasSeFirma = async (elDia, pedirlo) => {
        const job = await prisma.job.create({ data: { merchantId: m.id, customerId: cli.id, maintenancePlanId: plan.id, status: 'terminado' } });
        let otro;
        await prisma.$transaction(async (tx) => {
          await tx.job.update({ where: { id: job.id }, data: { maintenanceCompletedOn: new Date(elDia) } });
          await tx.maintenancePlan.update({ where: { id: plan.id }, data: { lastDoneOn: new Date(elDia), nextDueAt: new Date(`${Number(elDia.slice(0, 4)) + 1}${elDia.slice(4)}T11:00:00Z`) } });
          otro = pedirlo();
          await espera(700);
        });
        return otro;
      };
      const r = await mientrasSeFirma('2026-12-12', () => apuntar());
      assert.deepEqual([r.status, r.cuerpo.error, await fechas()], [409, 'later_revision_exists', ['2026-12-12', '2027-12-12']]);
      const { id } = (await apuntar({ doneOn: '2026-12-15' })).cuerpo.revision;
      const d = await mientrasSeFirma('2026-12-15', () => deshacer(id)); // el mismo día: solo el trabajo dice que hay otra
      assert.deepEqual([d.status, d.cuerpo.details?.motivo, await fechas()], [409, 'revision_posterior', ['2026-12-15', '2027-12-15']]);
      const h = (await pedir(m.id, 'GET', `/planes/${plan.id}/historial`)).cuerpo;
      assert.deepEqual(h.done.map((x) => [x.origin, x.doneOn, x.signed, x.canUndo]).sort(), [['remote', '2026-12-15', false, false], ['visit', '2026-12-12', true, false], ['visit', '2026-12-15', true, false]]);
    });
  });

test('CONTRA POSTGRES: todo o nada: si el rastro no se puede escribir, ni se apunta ni se mueve la fecha',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
    await conPlan('rastro', async ({ m, apuntar, fechas, cuantas }) => {
      const nombre = `no_rastro_${m.id}`;
      await prisma.$executeRawUnsafe(`ALTER TABLE audit_log ADD CONSTRAINT ${nombre} CHECK (merchant_id <> ${m.id} OR action <> 'revision_de_fuera_apuntada') NOT VALID`);
      try { assert.equal((await apuntar()).status, 500); } finally { await prisma.$executeRawUnsafe(`ALTER TABLE audit_log DROP CONSTRAINT ${nombre}`); }
      assert.deepEqual([await cuantas(), await fechas()], [0, ['2025-10-01', '2026-10-01']]);
      assert.equal((await apuntar()).status, 201, 'CONTROL');
    });
  });
