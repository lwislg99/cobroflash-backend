// tests/scrum2198au-archivar.test.mjs — SCRUM-2198au
//
// Archivar una lista de revisión que nadie usa, y cuántas instalaciones usa cada una. Por la ruta REAL y con tablas de mentira que
// evalúan el `where`. Lo que decide el motor (archivar y crear un plan a la vez) va en `scrum2198au-postgres.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);
delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide el negocio del banco

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/listas/:id/archivar', soloConMantenimientos, requireRole('admin'),", a: "router.post('/listas/:id/archivar', requireRole('admin'),", cae: 'SCRUM-2198au A1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/listas/:id/archivar', soloConMantenimientos, requireRole('admin'),", a: "router.post('/listas/:id/archivar', soloConMantenimientos,", cae: 'SCRUM-2198au A1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'if (!suya) throw noEncontrado();\n      if (suya.archivedAt)', a: 'if (suya?.archivedAt)', cae: 'SCRUM-2198au A2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'findFirst({ where: { id, merchantId }, select: { archivedAt: true } })', a: 'findFirst({ where: { id }, select: { archivedAt: true } })', cae: 'SCRUM-2198au A2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'if (suya.archivedAt) return suya; // el segundo toque, o el reintento de uno que sí llegó\n', a: '', cae: 'SCRUM-2198au A3' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "if (uso.installations > 0) throw new Rechazo(409, { error: 'lista_en_uso', details: uso });", a: '', cae: 'SCRUM-2198au A4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'if (uso.installations > 0) throw', a: 'if (uso.installations - uso.paused > 0) throw', cae: 'SCRUM-2198au A4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { merchantId, checklistId: { in: ids }, equipmentId', a: 'where: { checklistId: { in: ids }, equipmentId', cae: 'SCRUM-2198au A5' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'checklistId: { in: ids }, equipmentId: { not: null } }', a: 'checklistId: { in: ids } }', cae: 'SCRUM-2198au A4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'usedBy: uso(l.id)', a: 'usedBy: uso(listas[0].id)', cae: 'SCRUM-2198au A5' },
];

const A = 7, B = 8, APAGADA = 9;
let T, borrados;
const casa = (f, where) => Object.entries(where).every(([k, c]) => (c !== null && typeof c === 'object' ? ('in' in c ? c.in.includes(f[k]) : f[k] !== c.not) : f[k] === c));
const elige = (f, select) => f && Object.fromEntries(Object.keys(select).map((k) => [k, structuredClone(f[k] ?? null)]));
const doble = {
  'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', timezone: null, flags: where.id === APAGADA ? {} : { MAINTENANCE_ENABLED: true } }),
  $executeRaw: (trozos) => { assert.match(trozos.join('?'), /pg_advisory_xact_lock/); return 0; },
};
for (const tabla of ['maintenanceChecklist', 'maintenancePlan']) {
  doble[`${tabla}.findMany`] = ({ where, select }) => T[tabla].filter((f) => casa(f, where)).map((f) => elige(f, select));
  doble[`${tabla}.findFirst`] = ({ where, select }) => elige(T[tabla].find((f) => casa(f, where)), select) ?? null;
  doble[`${tabla}.updateMany`] = ({ where, data }) => { const suyas = T[tabla].filter((f) => casa(f, where)); suyas.forEach((f) => Object.assign(f, data)); return { count: suyas.length }; };
  for (const borra of ['delete', 'deleteMany']) doble[`${tabla}.${borra}`] = () => { borrados += 1; return { count: 0 }; };
}
inyectarBase(doble);
const router = moduloDeDist('../dist/modules/maintenance/app/routes/maintenance.routes.js').default;
const express = requiere('express');

async function pedir(metodo, ruta, { de = A, rol = 'admin' } = {}) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol, merchantId: de })); next(); });
  app.use('/admin/maintenance', router);
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  try {
    return await new Promise((ok, ko) => {
      const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/maintenance${ruta}`, method: metodo, agent: false }, (res) => {
        let d = '';
        res.setEncoding('utf8').on('data', (t) => { d += t; }).on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(d) }));
      });
      pet.on('error', ko);
      pet.end();
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}
const archivar = async (id, quien) => { const r = await pedir('POST', `/listas/${id}/archivar`, quien); return [r.status, r.cuerpo]; };
const lista = (id, merchantId = A) => ({
  id, merchantId, name: `Lista ${id}`, equipmentType: null, intervalMonths: 12, maxIntervalMonths: null, standardRef: null, standardDate: null, version: 1,
  items: [{ id: 'uno', seccion: 'Equipo', texto: 'Se mira', ambito: 'instalacion' }], archivedAt: null, updatedAt: new Date(0),
});
const plan = (checklistId, active = true, merchantId = A) => ({ id: 100 + T.maintenancePlan.length, merchantId, checklistId, active, equipmentId: 500 + T.maintenancePlan.length });
const archivada = (id) => T.maintenanceChecklist.find((l) => l.id === id).archivedAt;

test.beforeEach(() => {
  borrados = 0;
  T = { maintenanceChecklist: [lista(1), lista(2), lista(3, B)], maintenancePlan: [] };
});

test('SCRUM-2198au A1 · apagado no existe para nadie; encendido, solo el administrador', async () => {
  T.maintenanceChecklist.push(lista(4, APAGADA));
  for (const rol of ['admin', 'tecnico']) assert.deepEqual(await archivar(4, { de: APAGADA, rol }), [404, { error: 'not_found' }], rol);
  assert.equal((await archivar(1, { rol: 'tecnico' }))[0], 403);
  assert.deepEqual([archivada(1), archivada(4)], [null, null]);
  assert.equal((await archivar(1))[0], 200, 'CONTROL');
});

test('SCRUM-2198au A2 · 🔴 la de otra empresa no existe, y no se toca', async () => {
  assert.deepEqual(await archivar(3), [404, { error: 'not_found' }]);
  assert.deepEqual(await archivar(999), [404, { error: 'not_found' }]);
  assert.equal((await archivar('x'))[0], 400);
  assert.deepEqual(T.maintenanceChecklist.map((l) => l.archivedAt), [null, null, null]);
});

test('SCRUM-2198au A3 · 🔴 archivar pone la fecha y no borra nada; la segunda vez contesta lo mismo; deja de salir', async () => {
  const antes = structuredClone(T.maintenanceChecklist[0]);
  const [status, cuerpo] = await archivar(1);
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(cuerpo), ['id', 'archivedAt']);
  assert.ok(archivada(1) instanceof Date);
  assert.equal(cuerpo.archivedAt, archivada(1).toISOString());
  assert.deepEqual({ ...T.maintenanceChecklist[0], archivedAt: null }, antes, '🔴 ha cambiado algo más que la fecha');
  T.maintenanceChecklist[0].archivedAt = new Date(5);
  assert.deepEqual(await archivar(1), [200, { id: 1, archivedAt: new Date(5).toISOString() }], '🔴 repetir ha cambiado la fecha');
  assert.deepEqual((await pedir('GET', '/listas')).cuerpo.listas.map((l) => l.id), [2]);
  assert.deepEqual([T.maintenanceChecklist.length, borrados, archivada(2)], [3, 0, null]);
});

test('SCRUM-2198au A4 · 🔴 si la usa una instalación, 409 y dice cuántas; una en pausa también cuenta', async () => {
  T.maintenancePlan = [];
  T.maintenancePlan.push(plan(1), plan(1), plan(1, false));
  assert.deepEqual(await archivar(1), [409, { error: 'lista_en_uso', details: { installations: 3, paused: 1 } }]);
  T.maintenancePlan = T.maintenancePlan.filter((p) => !p.active);
  assert.deepEqual(await archivar(1), [409, { error: 'lista_en_uso', details: { installations: 1, paused: 1 } }]);
  assert.equal(archivada(1), null);
  T.maintenancePlan = [plan(2), { ...plan(1, false), equipmentId: null }]; // otra lista, y la revisión que se conserva de una instalación borrada
  assert.equal((await archivar(1))[0], 200);
});

test('SCRUM-2198au A5 · cada lista dice cuántas instalaciones la usan, sin contar las de otra empresa', async () => {
  T.maintenancePlan.push(plan(2), plan(2, false), plan(1, true, B));
  const { cuerpo } = await pedir('GET', '/listas');
  assert.deepEqual(cuerpo.listas.map((l) => [l.id, l.usedBy]), [[1, { installations: 0, paused: 0 }], [2, { installations: 2, paused: 1 }]]);
  assert.ok(cuerpo.deSerie.length > 0 && cuerpo.deSerie.every((l) => !('usedBy' in l)), 'las de serie no las usa nadie: se usan sus copias');
});
