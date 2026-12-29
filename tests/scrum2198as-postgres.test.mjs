// tests/scrum2198as-postgres.test.mjs — SCRUM-2198as · F1, contra un Postgres DESECHABLE (`LIBRO_PG_URL`)
//
// Borrar una instalación y crearle una visita a la vez: gana una de las dos, y nunca queda una visita de una revisión que ya no está.
// Y a la vez que se firma un parte suyo, o que se fusiona su cliente: ninguna de las dos pasa por el cerrojo.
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
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: '  await conElCerrojo(tx, merchantId);\n  await sujetar', a: '  await sujetar', cae: 'borrar una instalación contra «Crear visita»' },
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: '    ) ORDER BY id FOR NO KEY UPDATE`;', a: '    )`;', cae: 'se firma un parte' },
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: '  await sujetar(tx, merchantId, equipmentId);\n', a: '', cae: 'se firma un parte' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'hasHistory: hecho.has(p.id)', a: 'hasHistory: false', cae: 'CONTRA POSTGRES' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: ", req.query.historial === '1')", a: ', true)', cae: 'CONTRA POSTGRES' },
];

const cargar = () => import('../dist/core/db/prisma.js');
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

/** Una empresa con los mantenimientos encendidos, las rutas de verdad y con qué montar cada caso. */
async function conEmpresa(hacer) {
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
    try { await hacer({ prisma, merchantId, pedir, enFila, montar }); } finally { await new Promise((ok) => srv.close(ok)); }
  });
}

test('CONTRA POSTGRES: borrar una instalación contra «Crear visita», en los dos órdenes, y borrar después al cliente',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, merchantId, pedir, enFila, montar }) => {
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
    const cancelada = await prisma.maintenancePlan.findUnique({ where: { id: dos.plan.id } });
    assert.deepEqual([cancelada.active, cancelada.equipmentId], [false, null]);
    const buscado = (await pedir('GET', '/admin/maintenance/revisiones/buscar?estado=pasa_del_maximo,vencida,a_punto,mas_adelante,en_pausa')).cuerpo;
    const agenda = (await pedir('GET', '/admin/maintenance/revisiones')).cuerpo;
    assert.deepEqual([buscado.total, agenda.vencidas.total, agenda.esteMes.total, agenda.proximas.total], [0, 0, 0, 0], '🔴 sale una revisión de una instalación que no está');
    assert.deepEqual((await pedir('DELETE', `/admin/customers/${dos.cli.id}`)).cuerpo.motivos, ['tiene_trabajos', 'tiene_mantenimientos']);
  }));

test('CONTRA POSTGRES: se firma un parte de esa instalación mientras se borra: ni se esperan el uno al otro ni se pierde lo firmado',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, merchantId, montar }) => {
    // La firma del parte coge el trabajo y luego el plan, sin este cerrojo. La visita se dio por terminada sin firmar.
    const tres = await montar('Tres');
    const { jobId } = (await tres.visita()).cuerpo;
    await prisma.job.update({ where: { id: jobId }, data: { status: 'terminado' } });
    const { firmarYCompletarRevision } = requiere('../dist/modules/jobs/domain/job.service.js');
    const punto = { puntoId: 'red', elementoId: null };
    const lista = {
      lista: { id: 1, nombre: 'Anual', version: 1, norma: null, fechaNorma: null, items: [{ id: 'red', seccion: 'A', texto: 'Llega corriente', ambito: 'instalacion' }] },
      instalacion: { id: tres.inst.id, nombre: 'Tres', ubicacion: null }, elementos: [], casillas: [punto], respuestas: [{ ...punto, resultado: 'bien', nota: null, fotos: [] }], piezas: [],
    };
    await prisma.parteTrabajo.create({ data: { merchantId, customerId: tres.cli.id, jobId, numero: 'PT-1', fecha: new Date(), tipo: 'mantenimiento', lineas: [], checklist: lista, firmadoTecnicoAt: new Date() } });
    let borrando;
    const firma = prisma.$transaction((tx) => firmarYCompletarRevision(tx, { merchantId, jobId, lista, firmadoEl: new Date('2026-12-29T12:00:00Z'), zona: 'Europe/Madrid' }, async () => {
      borrando = tres.borrar();
      await new Promise((ok) => setTimeout(ok, 700));
    }), { timeout: 15000 });
    const [firmada] = await Promise.allSettled([firma]);
    assert.deepEqual([firmada.status, (await borrando).status], ['fulfilled', 204], '🔴 ABRAZO MORTAL: firmar un parte y borrar su instalación se esperan el uno al otro');
    const hecha = await prisma.maintenancePlan.findUnique({ where: { id: tres.plan.id } });
    assert.deepEqual([hecha.active, hecha.equipmentId, hecha.lastDoneOn?.toISOString().slice(0, 10)], [false, null, '2026-12-29'], '🔴 se pierde la revisión recién firmada');
  }));

test('CONTRA POSTGRES: el cliente se fusiona con otro mientras se borra su instalación: no se pierde ninguna revisión',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, merchantId, montar }) => {
    // La fusión lo ha movido todo y le falta confirmar.
    const cuatro = await montar('Cuatro');
    await prisma.customerEvent.create({ data: { merchantId, customerId: cuatro.cli.id, type: 'revision_de_fuera', title: 'x', meta: { planId: cuatro.plan.id } } });
    const sinNada = await prisma.maintenancePlan.create({
      data: { merchantId, customerId: cuatro.cli.id, title: 'Trimestral', intervalMonths: 3, nextDueAt: new Date(), equipmentId: cuatro.inst.id, proposeQuote: false } });
    const queda = await prisma.customer.create({ data: { merchantId, name: 'El que queda' } });
    const { fusionarClientes } = requiere('../dist/modules/system/domain/fusionClientes.js');
    let fusion, tardio;
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM customers WHERE id = ${queda.id}::int AND merchant_id = ${merchantId}::int FOR NO KEY UPDATE`; // lo último que toca la fusión
      fusion = fusionarClientes(merchantId, queda.id, cuatro.cli.id);
      await new Promise((ok) => setTimeout(ok, 500));
      tardio = cuatro.borrar();
      await new Promise((ok) => setTimeout(ok, 500));
    }, { timeout: 15000 });
    await fusion;
    assert.equal((await tardio).status, 404, 'ya no es de ese cliente');
    const siguen = await prisma.maintenancePlan.findMany({ where: { id: { in: [cuatro.plan.id, sinNada.id] } }, orderBy: { id: 'asc' } });
    assert.deepEqual(siguen.map((p) => [p.active, p.equipmentId, p.customerId]), [[true, cuatro.inst.id, queda.id], [true, cuatro.inst.id, queda.id]],
      '🔴 dice que no la ha borrado y se ha llevado sus revisiones');
  }));
