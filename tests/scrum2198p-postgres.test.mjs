// tests/scrum2198p-postgres.test.mjs — SCRUM-2198p
//
// Dos guardados de la lista que han LEÍDO lo mismo y escriben a la vez, contra un Postgres DESECHABLE (`LIBRO_PG_URL`):
// que el segundo no case con una lista que ya cambió lo decide el motor comparando el `jsonb`, y un doble no lo prueba.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setTimeout as esperar } from 'node:timers/promises';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);
const cargar = () => import('../dist/core/db/prisma.js');

/** Piden el banco: no las ve el meta-guard. Se corren a mano con `LIBRO_PG_URL`. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'estado: parte.estado, checklist: laMismaLista }', a: 'estado: parte.estado }', cae: 'CONTRA POSTGRES' },
];

test('CONTRA POSTGRES: tres móviles guardan a la vez puntos distintos y no se pierde ninguno',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
    const { prisma } = await cargar();
    const router = requiere('../dist/modules/jobs/app/routes/partes.routes.js').default;
    const manejar = router.stack.find((l) => l.route?.path === '/:id' && l.route.methods.patch).route.stack.at(-1).handle;
    const PUNTOS = ['red', 'sirena', 'teclado'];
    const casillas = PUNTOS.map((puntoId) => ({ puntoId, elementoId: null }));
    const checklist = {
      lista: { id: 1, nombre: 'x', version: 1, norma: null, fechaNorma: null, items: PUNTOS.map((id) => ({ id, seccion: 'Uso', texto: id, ambito: 'instalacion' })) },
      instalacion: null, elementos: [], casillas, respuestas: [], piezas: [{ elementoId: null, descripcion: 'Cable', cantidad: 1.5 }],
    };
    await withMerchant(prisma, { name: 'QA 2198p', email: `qa-2198p-${process.pid}-${Date.now()}@test.local`, country: 'ES' }, async (m) => {
      const parte = await prisma.parteTrabajo.create({ data: { merchantId: m.id, numero: 'PT-1', fecha: new Date(), lineas: [], checklist } });
      const guardar = (c) => new Promise((ok) => {
        let status = 200;
        const res = { status(s) { status = s; return res; }, json(j) { ok({ status, j }); return res; }, setHeader() {} };
        manejar(reqDeSesion({ rol: 'admin', merchantId: m.id, params: { id: String(parte.id) }, headers: {},
          body: { checklist: { respuestas: [{ ...c, resultado: 'bien', nota: null, fotos: [], antes: null }] } } }), res);
      });
      // La fila está cogida mientras llegan: los tres leen lo mismo y se quedan esperando para escribir.
      let envios;
      await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM partes_trabajo WHERE id = ${parte.id} FOR UPDATE`;
        envios = casillas.map(guardar);
        // Solo las que espera ESTA transacción, y las que esperan detrás: en la misma base puede haber otras pruebas.
        const [{ yo }] = await tx.$queryRaw`SELECT pg_backend_pid() AS yo`;
        for (let i = 0; ; i += 1) {
          const [{ n }] = await prisma.$queryRaw`WITH RECURSIVE cola AS (SELECT ${yo}::int AS pid UNION
            SELECT a.pid FROM pg_stat_activity a JOIN cola c ON c.pid = ANY(pg_blocking_pids(a.pid)) WHERE a.wait_event_type = 'Lock')
            SELECT count(*)::int - 1 AS n FROM cola`;
          if (n === 3) break;
          assert.ok(i < 500, `CIEGO: esperan ${n} de 3`);
          await esperar(20);
        }
      }, { timeout: 30000 });
      for (const r of await Promise.all(envios)) assert.equal(r.status, 200, JSON.stringify(r.j));
      const fila = await prisma.parteTrabajo.findUnique({ where: { id: parte.id } });
      assert.deepEqual(fila.checklist.respuestas.map((r) => r.puntoId), PUNTOS, '🔴 un guardado ha pisado a otro');
    });
    await prisma.$disconnect();
  });
