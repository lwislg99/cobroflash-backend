// tests/scrum2198h-postgres.test.mjs — SCRUM-2198h
//
// «Crear visita» contra un Postgres DESECHABLE (`LIBRO_PG_URL`): dos toques a la vez dan un trabajo, y nada más se escribe.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);

/** Piden el banco: no las ve el meta-guard. Se corren a mano con `LIBRO_PG_URL`. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${INSTALACIONES_LOCK_NS}::int, ${merchantId}::int)`;\n', a: '', cae: 'CONTRA POSTGRES' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "if (abierta) throw new Rechazo(409, { error: 'visit_already_open', details: abierta });", a: '', cae: 'CONTRA POSTGRES' },
];

const cargar = () => import('../dist/core/db/prisma.js');
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

test('CONTRA POSTGRES: dos toques a la vez crean un solo trabajo, se ve en la agenda y no sale presupuesto ni aviso',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
    const { prisma } = await cargar();
    const express = requiere('express');
    const router = requiere('../dist/modules/maintenance/app/routes/maintenance.routes.js').default;
    const { listaParaLaVisita } = requiere('../dist/modules/jobs/domain/listaComprobacion.js');
    const sello = `${process.pid}-${Date.now()}`;
    const alta = (n) => ({ name: `QA 2198h ${n}`, email: `qa-2198h-${n}-${sello}@test.local`, country: 'ES', flags: { MAINTENANCE_ENABLED: true } });
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: Number(req.headers['x-empresa']) })); next(); });
    app.use('/admin/maintenance', router);
    const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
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
    try {
      await withMerchant(prisma, alta('a'), async (a) => {
        const cli = await prisma.customer.create({ data: { merchantId: a.id, name: 'Cliente' } });
        const ana = await prisma.teamMember.create({ data: { merchantId: a.id, name: 'Ana', email: `qa-2198h-ana-${sello}@test.local`, status: 'active' } });
        const lista = (await pedir(a.id, 'POST', '/listas', { clave: 'alarma_anual' })).cuerpo;
        const inst = (await pedir(a.id, 'POST', '/instalaciones', { customerId: cli.id, type: 'alarma', name: 'Central' })).cuerpo;
        const plan = (await pedir(a.id, 'POST', '/planes', { equipmentId: inst.id, checklistId: lista.id, nextDueOn: '2026-01-10' })).cuerpo;
        const cuerpo = { scheduledAt: '2027-01-12T09:00:00+01:00', assignedUserIds: [ana.id] };

        // El primero tiene el cerrojo de la ruta (1759) y su trabajo escrito SIN confirmar; llega el segundo.
        let segundo;
        const primero = await prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(1759::int, ${a.id}::int)`;
          const job = await tx.job.create({ data: { merchantId: a.id, customerId: cli.id, maintenancePlanId: plan.id, status: 'agendado' } });
          segundo = pedir(a.id, 'POST', `/planes/${plan.id}/visitas`, cuerpo);
          await new Promise((ok) => setTimeout(ok, 700));
          return job;
        });
        const r2 = await segundo;
        assert.deepEqual([r2.status, r2.cuerpo.error, r2.cuerpo.details?.jobId], [409, 'visit_already_open', primero.id], '🔴 el segundo toque ha creado otro trabajo');
        await prisma.job.update({ where: { id: primero.id }, data: { archivedAt: new Date() } });

        // Y por la ruta los tres: uno crea y los otros dicen cuál es.
        const tres = await Promise.all([1, 2, 3].map(() => pedir(a.id, 'POST', `/planes/${plan.id}/visitas`, cuerpo)));
        assert.deepEqual(tres.map((r) => r.status).sort(), [201, 409, 409]);
        const { jobId } = tres.find((r) => r.status === 201).cuerpo;
        assert.deepEqual(tres.filter((r) => r.status === 409).map((r) => r.cuerpo.details.jobId), [jobId, jobId]);
        const job = await prisma.job.findUnique({ where: { id: jobId }, include: { assignees: true } });
        assert.deepEqual([job.status, job.equipmentId, job.maintenancePlanId, job.maintenanceDueOn.toISOString().slice(0, 10), job.scheduledAt.toISOString(), job.quoteId, job.totalAceptado, job.assignees.map((x) => x.teamMemberId)],
          ['agendado', inst.id, plan.id, '2026-01-10', '2027-01-12T08:00:00.000Z', null, null, [ana.id]]);
        // Y el parte de esa visita nacerá con la lista de su plan (2198g): es lo que lo distingue de un trabajo cualquiera.
        const suLista = await listaParaLaVisita(prisma, a.id, job);
        assert.deepEqual([suLista?.lista.id, suLista?.instalacion?.id], [lista.id, inst.id], '🔴 la visita no trae su lista');
        const agenda = (await pedir(a.id, 'GET', '/revisiones')).cuerpo;
        assert.deepEqual(agenda.revisiones.map((x) => [x.cuando, x.openVisit.jobId, x.technicians]), [['vencidas', jobId, [{ id: ana.id, name: 'Ana' }]]], 'sigue vencida: crear la visita no la hace');

        const suyo = { where: { merchantId: a.id } };
        const nada = { presupuestos: await prisma.quote.count(suyo), whatsapp: await prisma.whatsAppMessage.count(suyo), correos: await prisma.emailMessage.count(suyo), avisos: await prisma.customerEvent.count(suyo) };
        assert.deepEqual(nada, { presupuestos: 0, whatsapp: 0, correos: 0, avisos: 0 });
      });
    } finally { await new Promise((ok) => srv.close(ok)); }
  });
