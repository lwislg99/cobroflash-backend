// tests/scrum2198e-listas-postgres.test.mjs — SCRUM-2198e
//
// Las rutas de las listas contra un Postgres DESECHABLE (`LIBRO_PG_URL`): dos toques a la vez, dos ediciones a la vez,
// el aislamiento entre empresas y el parte que ya llevaba su copia. Lo decide el motor; un doble no lo prueba.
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
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${COPIA_DE_LISTA_LOCK_NS}::int, ${req.merchantId}::int)`;\n', a: '', cae: 'CONTRA POSTGRES' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { ...laSuya, version },', a: 'where: laSuya,', cae: 'CONTRA POSTGRES' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'const laSuya = { id, merchantId: req.merchantId, archivedAt: null };', a: 'const laSuya = { id, archivedAt: null };', cae: 'CONTRA POSTGRES' },
];

const cargar = () => import('../dist/core/db/prisma.js');
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

test('CONTRA POSTGRES: una copia aunque se toque dos veces a la vez, una edición gana, otra empresa no entra y el parte hecho no cambia',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
    const { prisma } = await cargar();
    const express = requiere('express');
    const router = requiere('../dist/modules/maintenance/app/routes/maintenance.routes.js').default;
    const sello = `${process.pid}-${Date.now()}`;
    const alta = (n) => ({ name: `QA 2198e ${n}`, email: `qa-2198e-${n}-${sello}@test.local`, flags: { MAINTENANCE_ENABLED: true } });
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: Number(req.headers['x-empresa']) })); next(); });
    app.use('/admin/maintenance', router);
    const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
    const pedir = (empresa, metodo, ruta, cuerpo) => new Promise((ok, ko) => {
      const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/maintenance/listas${ruta}`, method: metodo, agent: false,
        headers: { 'content-type': 'application/json', 'x-empresa': String(empresa) } }, (res) => {
        const trozos = [];
        res.on('data', (c) => trozos.push(c));
        res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
      });
      pet.on('error', ko);
      pet.end(cuerpo && JSON.stringify(cuerpo));
    });
    try {
      await withMerchant(prisma, alta('a'), (a) => withMerchant(prisma, alta('b'), async (b) => {
        const lista = (await pedir(a.id, 'POST', '', { clave: 'alarma_anual' })).cuerpo;
        // Dos toques a la vez, sin depender de la suerte: el primero tiene el cerrojo de la ruta (1758) y su copia escrita
        // SIN confirmar. El segundo tiene que esperarle y encontrarla; sin cerrojo no la ve, y crea otra.
        let segundo;
        await prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(1758::int, ${b.id}::int)`;
          await tx.maintenanceChecklist.create({ data: { merchantId: b.id, name: 'La primera', intervalMonths: 12, standardRef: lista.standardRef, items: lista.items } });
          segundo = pedir(b.id, 'POST', '', { clave: 'alarma_anual' });
          await new Promise((ok) => setTimeout(ok, 700));
        });
        assert.deepEqual([(await segundo).status, (await segundo).cuerpo.name], [200, 'La primera'], '🔴 el segundo toque ha creado otra copia');
        assert.equal(await prisma.maintenanceChecklist.count({ where: { merchantId: b.id } }), 1);
        assert.equal(await prisma.maintenanceChecklist.count({ where: { merchantId: a.id } }), 1, '🔴 hay copias repetidas');
        assert.equal(lista.standardDate, '2020-09-09');

        // Una revisión hecha, con su copia de los puntos, y un plan que usa la lista.
        const cli = await prisma.customer.create({ data: { merchantId: a.id, name: 'Cliente' } });
        const job = await prisma.job.create({ data: { merchantId: a.id, customerId: cli.id } });
        const checklist = { lista: { id: lista.id, version: 1, items: lista.items }, respuestas: [] };
        const parte = await prisma.parteTrabajo.create({ data: { merchantId: a.id, jobId: job.id, numero: 'PT-1', fecha: new Date(0), lineas: [], checklist } });
        const plan = await prisma.maintenancePlan.create({ data: { merchantId: a.id, customerId: cli.id, title: 'Anual', intervalMonths: 12, maxIntervalMonths: 14, nextDueAt: new Date(0), checklistId: lista.id, proposeQuote: false } });
        const hecho = async () => [await prisma.parteTrabajo.findUnique({ where: { id: parte.id } }), await prisma.maintenancePlan.findUnique({ where: { id: plan.id } })];
        const antes = await hecho();

        const ajena = await pedir(b.id, 'PUT', `/${lista.id}`, { version: 1, name: 'De otro' });
        assert.deepEqual([ajena.status, (await pedir(b.id, 'GET', '')).cuerpo.listas.map((l) => l.name)], [404, ['La primera']], '🔴 la lista de otra empresa');

        const ediciones = await Promise.all(['Uno', 'Dos', 'Tres'].map((name) =>
          pedir(a.id, 'PUT', `/${lista.id}`, { version: 1, name, intervalMonths: 6, items: lista.items.slice(0, 2) })));
        assert.deepEqual(ediciones.map((r) => r.status).sort(), [200, 409, 409]);
        const [final] = (await pedir(a.id, 'GET', '')).cuerpo.listas;
        assert.deepEqual([final.version, final.items], [2, lista.items.slice(0, 2)]);
        assert.equal(final.name, ediciones.find((r) => r.status === 200).cuerpo.name);
        assert.deepEqual(await hecho(), antes, '🔴 editar la lista ha cambiado algo ya guardado');
      }));
    } finally { await new Promise((ok) => srv.close(ok)); }
  });
