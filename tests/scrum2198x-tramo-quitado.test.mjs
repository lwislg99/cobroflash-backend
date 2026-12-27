// tests/scrum2198x-tramo-quitado.test.mjs — SCRUM-2198x
//
// Un tiempo quitado de un parte deja rastro, y su envío repetido no lo vuelve a apuntar. Con la base de mentira y las rutas
// REALES; lo que decide el motor va en `scrum2198x-postgres.test.mjs`. Datos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "where: { merchantId, action: 'tramo_quitado', meta:", a: "where: { action: 'tramo_quitado', meta:", cae: 'SCRUM-2198x Q2' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "where: { merchantId, action: 'tramo_quitado', meta:", a: 'where: { merchantId, meta:', cae: 'SCRUM-2198x Q2' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '    return suParte === parteId\n', a: '    return (true as boolean)\n', cae: 'SCRUM-2198x Q2' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '      if (r.count === 0) return false;\n', a: '', cae: 'SCRUM-2198x Q1' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'meta: tramo?.claveEnvio ? { claveEnvio: tramo.claveEnvio } : null,', a: 'meta: null,', cae: 'SCRUM-2198x Q1' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "teamMemberId: req.teamMemberId ?? null, action: 'tramo_quitado'", a: "teamMemberId: null, action: 'tramo_quitado'", cae: 'SCRUM-2198x Q1' },
];

const A = 7, B = 8, PARTES = '../dist/modules/jobs/app/routes/partes.routes.js';
let T;
const casa = (f, where) => Object.entries(where).every(([k, v]) => (k === 'meta' ? f.meta?.[v.path[0]] === v.equals : f[k] === v));
inyectarBase({
  'parteTrabajo.findFirst': ({ where }) => T.parte.find((p) => casa(p, where)) ?? null,
  'merchant.findUnique': () => ({ country: 'ES', timezone: 'Europe/Madrid' }),
  'parteTramo.findMany': ({ where }) => T.tramo.filter((t) => casa(t, where)),
  'parteTramo.findFirst': ({ where }) => T.tramo.find((t) => casa(t, where)) ?? null,
  'parteTramo.create': ({ data }) => {
    const ahora = new Date(), t = { id: 100 + T.tramo.length, inicio: null, fin: null, minutos: null, dia: null, claveEnvio: null, createdAt: ahora, updatedAt: ahora, ...data };
    T.tramo.push(t);
    return t;
  },
  'parteTramo.deleteMany': ({ where }) => { const antes = T.tramo.length; T.tramo = T.tramo.filter((t) => !casa(t, where)); return { count: antes - T.tramo.length }; },
  'auditLog.create': ({ data }) => { T.rastro.push(data); return { id: T.rastro.length }; },
  'auditLog.findFirst': ({ where }) => T.rastro.find((f) => casa(f, where)) ?? null,
  'parteTrabajo.updateMany': ({ where }) => ({ count: T.parte.filter((p) => casa(p, where)).length }),
}, [PARTES]);
const { default: partes } = moduloDeDist(PARTES);

async function pedir(metodo, ruta, { params, body = {}, teamMemberId = null }) {
  const r = { status: 200 };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = JSON.parse(JSON.stringify(j)); return res; } };
  const capa = partes.stack.find((l) => l.route?.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `CIEGO: no encuentro ${metodo} ${ruta}`);
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: A, teamMemberId, params, body, headers: {} }), res);
  return r;
}
const apuntar = (body, id = 1) => pedir('post', '/:id/tramos', { params: { id: String(id) }, body });
const quitar = (tramoId, teamMemberId) => pedir('delete', '/:id/tramos/:tramoId', { params: { id: '1', tramoId: String(tramoId) }, teamMemberId });
const CLAVE = 'envio-que-se-quita-1', RATO = { minutos: 30, claveEnvio: CLAVE };

test.beforeEach(() => {
  const parte = (id) => ({ id, merchantId: A, jobId: null, customerId: null, estado: 'borrador', lineas: [] });
  T = { parte: [parte(1), parte(2)], tramo: [], rastro: [] };
});

test('SCRUM-2198x Q1 · quitar deja quién, de qué parte y la clave si la traía; nada más. Lo que no está no deja rastro', async () => {
  await apuntar(RATO); await apuntar({ de: '09:00', a: '10:00' });
  const [conClave, sinClave] = T.tramo.map((t) => t.id);
  const r = await quitar(conClave, 21);
  assert.deepEqual([r.status, r.data.tiempo.tramos.map((t) => t.id)], [200, [sinClave]]);
  assert.deepEqual([(await quitar(sinClave)).status, (await quitar(999)).status, (await quitar(conClave)).status], [200, 404, 404]);
  const fila = { merchantId: A, action: 'tramo_quitado', entityType: 'parte', entityId: 1, ip: null };
  assert.deepEqual(T.rastro, [{ ...fila, teamMemberId: 21, meta: { claveEnvio: CLAVE } }, { ...fila, teamMemberId: null, meta: undefined }]);
});

test('SCRUM-2198x Q2 · repetido un envío que se quitó: 201 y el tiempo como está, también firmado; en otro parte, 409', async () => {
  // Ni el rastro de otra empresa con la misma clave ni otra acción que la lleve cuentan.
  T.rastro.push({ merchantId: B, action: 'tramo_quitado', entityId: 1, meta: { claveEnvio: CLAVE } }, { merchantId: A, action: 'albaran_editado', entityId: 1, meta: { claveEnvio: CLAVE } });
  assert.equal((await apuntar(RATO)).status, 201);
  assert.equal(T.tramo.length, 1, 'el primero sí se apunta');
  await apuntar({ minutos: 5 });
  await quitar(T.tramo[0].id);
  for (const estado of ['borrador', 'firmado']) {
    T.parte[0].estado = estado;
    const r = await apuntar(RATO);
    assert.deepEqual([r.status, r.data.tiempo?.tramos.map((t) => t.minutos)], [201, [5]], `🔴 ${estado}: ha vuelto lo quitado`);
  }
  T.parte[0].estado = 'borrador';
  assert.deepEqual((({ status, data }) => [status, data])(await apuntar(RATO, 2)), [409, { error: 'tramo_clave_repetida' }]);
  assert.equal(T.tramo.length, 1);
  assert.equal((await apuntar({ ...RATO, claveEnvio: 'otro-envio-1' })).status, 201);
  assert.equal(T.tramo.length, 2, 'otro envío igual sí se apunta');
});
