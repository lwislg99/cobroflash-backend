// tests/scrum2198af-postgres.test.mjs — SCRUM-2198af
//
// Contra un Postgres DESECHABLE (`LIBRO_PG_URL`): una revisión terminada a medias deja crear otra visita, y con dos personas a la
// vez —una vuelve a poner en curso la vieja y otra crea la nueva— queda UNA abierta.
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
  { fichero: 'src/modules/maintenance/domain/visitaDelTrabajo.ts', de: '  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${INSTALACIONES_LOCK_NS}::int, ${job.merchantId}::int)`;\n', a: '', cae: 'CONTRA POSTGRES' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: "const vuelve = data.status === 'en_curso' && job.status === 'terminado' && job.maintenancePlanId != null;", a: 'const vuelve = false;', cae: 'CONTRA POSTGRES' },
  { fichero: 'src/modules/maintenance/domain/agendaRevisiones.ts', de: "t.status !== 'terminado' && t.status !== 'cerrado'", a: 'true', cae: 'CONTRA POSTGRES' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'trabajos.filter(sigueAbierta).map(', a: 'trabajos.map(', cae: 'CONTRA POSTGRES' },
];

const cargar = () => import('../dist/core/db/prisma.js');
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

test('CONTRA POSTGRES: terminada a medias se puede crear otra visita, y nunca quedan dos abiertas',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
    const { prisma } = await cargar();
    const express = requiere('express');
    const sello = `${process.pid}-${Date.now()}`;
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: Number(req.headers['x-empresa']) })); next(); });
    app.use('/admin/maintenance', requiere('../dist/modules/maintenance/app/routes/maintenance.routes.js').default);
    app.use('/admin/jobs', requiere('../dist/modules/jobs/app/routes/jobs.routes.js').default);
    const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
    try {
      await withMerchant(prisma, { name: 'QA 2198af', email: `qa-2198af-${sello}@test.local`, country: 'ES', flags: { MAINTENANCE_ENABLED: true } }, async (a) => {
        const pedir = (metodo, ruta, cuerpo) => new Promise((ok, ko) => {
          const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin${ruta}`, method: metodo, agent: false,
            headers: { 'content-type': 'application/json', 'x-empresa': String(a.id) } }, (res) => {
            const trozos = [];
            res.on('data', (c) => trozos.push(c));
            res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
          });
          pet.on('error', ko);
          pet.end(cuerpo && JSON.stringify(cuerpo));
        });
        const cli = await prisma.customer.create({ data: { merchantId: a.id, name: 'Cliente' } });
        const ana = await prisma.teamMember.create({ data: { merchantId: a.id, name: 'Ana', email: `qa-2198af-ana-${sello}@test.local`, status: 'active' } });
        const lista = (await pedir('POST', '/maintenance/listas', { clave: 'alarma_anual' })).cuerpo;
        const inst = (await pedir('POST', '/maintenance/instalaciones', { customerId: cli.id, type: 'alarma', name: 'Central' })).cuerpo;
        const plan = (await pedir('POST', '/maintenance/planes', { equipmentId: inst.id, checklistId: lista.id, nextDueOn: '2026-01-10' })).cuerpo;
        const crear = () => pedir('POST', `/maintenance/planes/${plan.id}/visitas`, { scheduledAt: '2027-01-12T09:00:00+01:00', assignedUserIds: [ana.id] });
        const poner = (id, status, mas = {}) => pedir('PATCH', `/jobs/${id}`, { status, ...mas });
        const abiertas = () => prisma.job.count({ where: { merchantId: a.id, maintenancePlanId: plan.id, status: { notIn: ['terminado', 'cerrado'] }, archivedAt: null } });

        const vieja = (await crear()).cuerpo.jobId;
        assert.equal((await crear()).status, 409, 'CONTROL: con una abierta no se crea otra');
        await poner(vieja, 'en_curso');
        // Dos toques a la vez en «terminar»: los dos avisan y ninguno termina.
        const dos = await Promise.all([poner(vieja, 'terminado'), poner(vieja, 'terminado')]);
        assert.deepEqual(dos.map((r) => [r.status, r.cuerpo.error, r.cuerpo.faltan === r.cuerpo.total && r.cuerpo.total > 0]), [[409, 'revision_incompleta', true], [409, 'revision_incompleta', true]]);
        assert.equal((await poner(vieja, 'terminado', { aunqueFalten: true })).status, 200);
        const suPlan = await prisma.maintenancePlan.findUnique({ where: { id: plan.id } });
        assert.equal(suPlan.lastDoneOn, null, '🔴 a medias, la revisión consta como hecha');
        assert.deepEqual((await pedir('GET', '/maintenance/revisiones')).cuerpo.vencidas.revisiones.map((r) => [r.id, r.openVisit]), [[plan.id, null]], '🔴 enseña la vieja como si alguien fuera a ir');

        // Uno vuelve a poner en curso la vieja MIENTRAS otro está creando la nueva (tiene el cerrojo y aún no ha confirmado).
        let vuelve;
        const nueva = await prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(1759::int, ${a.id}::int)`;
          const j = await tx.job.create({ data: { merchantId: a.id, customerId: cli.id, maintenancePlanId: plan.id, status: 'agendado' } });
          vuelve = poner(vieja, 'en_curso');
          await new Promise((ok) => setTimeout(ok, 700));
          return j;
        });
        const r = await vuelve;
        assert.deepEqual([r.status, r.cuerpo.error, await abiertas()], [409, 'visit_already_open', 1], '🔴 dos visitas abiertas de la misma revisión');
        await prisma.job.update({ where: { id: nueva.id }, data: { archivedAt: new Date() } });

        // Y las dos cosas a la vez por la ruta, varias veces: siempre gana una y solo una.
        for (let i = 0; i < 8; i += 1) {
          const [c, v] = await Promise.all([crear(), poner(vieja, 'en_curso')]);
          assert.deepEqual([[c.status, v.status].sort(), await abiertas()], [[c.status === 201 ? 201 : 200, 409], 1], `vuelta ${i}`);
          if (c.status === 201) await prisma.job.update({ where: { id: c.cuerpo.jobId }, data: { archivedAt: new Date() } });
          else assert.equal((await poner(vieja, 'terminado', { aunqueFalten: true })).status, 200);
        }

        // Se cierra la vieja cuando ya hay otra: la agenda, el buscador y la ficha enseñan la nueva, y al terminarla la vieja no vuelve a estorbar.
        const otra = (await crear()).cuerpo.jobId;
        assert.equal((await poner(vieja, 'cerrado')).status, 200);
        const visto = async () => [
          (await pedir('GET', '/maintenance/revisiones')).cuerpo.vencidas.revisiones[0].openVisit?.jobId ?? null,
          ...(await pedir('GET', '/maintenance/revisiones/buscar')).cuerpo.revisiones.flatMap((x) => [x.openVisit?.jobId ?? null, x.technicians.map((t) => t.id).join()]),
          (await pedir('GET', `/maintenance/instalaciones/${inst.id}`)).cuerpo.plans[0].openVisit?.jobId ?? null,
        ];
        assert.deepEqual(await visto(), [otra, otra, String(ana.id), otra], '🔴 enseña la vieja cerrada');
        await poner(otra, 'en_curso');
        assert.equal((await poner(otra, 'terminado', { aunqueFalten: true })).status, 200);
        assert.deepEqual(await visto(), [null, null, '', null], '🔴 la vieja cerrada vuelve a salir');
        assert.equal((await poner(otra, 'cerrado')).status, 200);
        assert.equal((await crear()).status, 201, '🔴 cerradas las dos, no deja crear otra');
      });
    } finally { await new Promise((ok) => srv.close(ok)); }
  });
