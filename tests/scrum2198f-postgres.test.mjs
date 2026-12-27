// tests/scrum2198f-postgres.test.mjs — SCRUM-2198f
//
// Instalaciones y planes contra un Postgres DESECHABLE (`LIBRO_PG_URL`): dos toques a la vez dan un plan, dos cruces a
// la vez no hacen un ciclo, los días van y vuelven, y una revisión vencida no entra en el aviso diario.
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
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '          proposeQuote: false, //', a: '          //', cae: 'CONTRA POSTGRES' },
  { fichero: 'src/modules/maintenance/domain/agendaRevisiones.ts', de: 'const where = { merchantId, active: true,', a: 'const where = { active: true,', cae: 'CONTRA POSTGRES' },
];

const cargar = () => import('../dist/core/db/prisma.js');
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

test('CONTRA POSTGRES: un plan aunque se toque dos veces a la vez, ningún ciclo, los días van y vuelven y el aviso diario no los ve',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
    const { prisma } = await cargar();
    const express = requiere('express');
    const router = requiere('../dist/modules/maintenance/app/routes/maintenance.routes.js').default;
    const { seleccionarLotes } = requiere('../dist/modules/maintenance/domain/maintenance.service.js');
    const { borrarEquipo } = requiere('../dist/modules/system/customerAdmin.js');
    const sello = `${process.pid}-${Date.now()}`;
    const alta = (n) => ({ name: `QA 2198f ${n}`, email: `qa-2198f-${n}-${sello}@test.local`, country: 'ES', flags: { MAINTENANCE_ENABLED: true } });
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
    /** Tiene el cerrojo de la ruta (1759) y algo escrito SIN confirmar mientras llega la petición: sin depender de la suerte. */
    const mientras = async (empresa, escribir, peticion) => {
      let segundo;
      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(1759::int, ${empresa}::int)`;
        await escribir(tx);
        segundo = pedir(empresa, ...peticion);
        await new Promise((ok) => setTimeout(ok, 700));
      });
      return segundo;
    };
    try {
      await withMerchant(prisma, alta('a'), (a) => withMerchant(prisma, alta('b'), async (b) => {
        const cli = await prisma.customer.create({ data: { merchantId: a.id, name: 'Cliente' } });
        const lista = (await pedir(a.id, 'POST', '/listas', { clave: 'alarma_anual' })).cuerpo;
        const nueva = async (name) => (await pedir(a.id, 'POST', '/instalaciones', { customerId: cli.id, type: 'alarma', name, installedOn: '2024-02-29' })).cuerpo;
        const [una, dos] = [await nueva('Una'), await nueva('Dos')];
        assert.equal(una.installedOn, '2024-02-29');

        // Dos toques: el segundo espera al primero y se lleva SU plan.
        const datos = { merchantId: a.id, customerId: cli.id, equipmentId: una.id, checklistId: lista.id, title: 'El primero', intervalMonths: 12, nextDueAt: new Date(), proposeQuote: false };
        const segundo = await mientras(a.id, (tx) => tx.maintenancePlan.create({ data: datos }), ['POST', '/planes', { equipmentId: una.id, checklistId: lista.id, nextDueOn: '2027-01-10' }]);
        assert.deepEqual([segundo.status, segundo.cuerpo.title], [200, 'El primero'], '🔴 el segundo toque ha creado otro plan');

        // Cruzadas: «Tres cuelga de Dos» sin confirmar, y llega «Dos cuelga de Tres». Sin esperar, se harían un ciclo.
        const tres = await nueva('Tres');
        const cruce = await mientras(a.id, (tx) => tx.equipment.update({ where: { id: tres.id }, data: { parentId: dos.id } }), ['PUT', `/instalaciones/${dos.id}`, { parentId: tres.id }]);
        assert.deepEqual([cruce.status, cruce.cuerpo.details?.motivo], [400, 'padre_es_un_elemento'], '🔴 ciclo');

        const det = await pedir(a.id, 'POST', `/instalaciones/${dos.id}/elementos`, { type: 'detector', name: 'Pasillo' });
        assert.equal(det.status, 201);
        const plan = (await pedir(a.id, 'POST', '/planes', { equipmentId: dos.id, checklistId: lista.id, lastDoneOn: '2024-02-29' })).cuerpo;
        assert.deepEqual([plan.lastDoneOn, plan.nextDueOn, plan.limitOn], ['2024-02-29', '2025-02-28', '2025-04-29']);
        const ver = async (empresa) => (await pedir(empresa, 'GET', '/revisiones')).cuerpo;
        const deA = await ver(a.id);
        assert.deepEqual([deA.totales.vencidas, deA.revisiones[0].id, deA.revisiones[0].installation.customerName, deA.totales.este_mes], [1, plan.id, 'Cliente', 1]);
        const deB = await ver(b.id);
        assert.deepEqual([deB.total, deB.totales, deB.opciones.clientes], [0, { vencidas: 0, este_mes: 0, proximas: 0, en_pausa: 0 }, []], '🔴 otra empresa ve lo que vence');
        assert.equal((await pedir(b.id, 'PUT', `/planes/${plan.id}`, { active: false })).status, 404);

        // El aviso diario: con un plan de los de antes delante, para saber que el lote mira.
        const viejo = await prisma.maintenancePlan.create({ data: { merchantId: a.id, customerId: cli.id, title: 'De antes', intervalMonths: 12, nextDueAt: new Date(0) } });
        const lote = (await seleccionarLotes(new Date(), { soloDe: [a.id] })).aProponer.map((p) => p.id);
        assert.deepEqual(lote, [viejo.id], '🔴 una revisión vencida entra en el lote de presupuestos');

        assert.equal((await pedir(a.id, 'PUT', `/planes/${plan.id}`, { active: false })).cuerpo.active, false);
        assert.equal((await ver(a.id)).totales.vencidas, 0, 'pausada no sale');
        const ficha = (await pedir(a.id, 'GET', `/instalaciones/${dos.id}`)).cuerpo;
        assert.deepEqual([ficha.elements.map((e) => e.name), ficha.plans.map((p) => p.id)], [['Tres', 'Pasillo'], [plan.id]]);
        const listado = (await pedir(a.id, 'GET', '/instalaciones')).cuerpo.instalaciones;
        assert.deepEqual(listado.map((i) => `${i.name}: ${i.elementCount}`), ['Una: 0', 'Dos: 2']);
        assert.equal(await borrarEquipo(a.id, cli.id, dos.id), true);
        assert.deepEqual((await prisma.equipment.findMany({ where: { merchantId: a.id } })).map((e) => e.name), ['Una'], 'el borrado se lleva los detectores y termina');
      }));
    } finally { await new Promise((ok) => srv.close(ok)); }
  });
