// tests/scrum2198e-rutas-de-listas.test.mjs — SCRUM-2198e
//
// Las rutas de las listas de comprobación, por la ruta REAL y con una tabla de mentira CON ESTADO: el `where` se
// evalúa y el `count` es el de verdad. Lo que decide el motor (el cerrojo, el JSON, la fecha) va en
// `scrum2198e-listas-postgres.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);
delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide el negocio del banco

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { merchantId: req.merchantId, archivedAt: null },', a: 'where: { archivedAt: null },', cae: 'SCRUM-2198e R2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'const laSuya = { id, merchantId: req.merchantId, archivedAt: null };', a: 'const laSuya = { id, archivedAt: null };', cae: 'SCRUM-2198e R2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { merchantId: req.merchantId, standardRef: plantilla.standardRef, archivedAt: null },', a: 'where: { standardRef: plantilla.standardRef, archivedAt: null },', cae: 'SCRUM-2198e R2' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'if (await maintenanceEnabled(req.merchantId)) return next();', a: 'return next();', cae: 'SCRUM-2198e R1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.put('/listas/:id', soloConMantenimientos, requireRole('admin'),", a: "router.put('/listas/:id', requireRole('admin'), soloConMantenimientos,", cae: 'SCRUM-2198e R1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/listas', soloConMantenimientos, requireRole('admin'),", a: "router.post('/listas', soloConMantenimientos,", cae: 'SCRUM-2198e R3' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'if (ya) return { fila: ya, nueva: false };', a: '', cae: 'SCRUM-2198e R4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'where: { ...laSuya, version },', a: 'where: laSuya,', cae: 'SCRUM-2198e R5' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: ', version: { increment: 1 } },', a: ' },', cae: 'SCRUM-2198e R5' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "if (puntos && !puntos.ok) return res.status(400).json({ error: 'validation_error', details: { motivo: puntos.error, donde: puntos.donde } });", a: "if (puntos && !puntos.ok) return res.status(400).json({ error: 'validation_error' });", cae: 'SCRUM-2198e R6' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'if (maxIntervalMonths !== null && maxIntervalMonths < intervalMonths) {\n      return res', a: 'if (false) {\n      return res', cae: 'SCRUM-2198e R6' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'const editarListaSchema = z.strictObject({', a: 'const editarListaSchema = z.object({', cae: 'SCRUM-2198e R6' },
];

const A = 7, B = 8, APAGADA = 9;
let filas = [];
let otrosAccesos = [];
const casa = (f, where) => Object.entries(where).every(([k, v]) => f[k] === v);
const elige = (f, select) => Object.fromEntries(Object.keys(select).map((k) => [k, structuredClone(f[k])]));
inyectarBase({
  'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', flags: where.id === APAGADA ? {} : { MAINTENANCE_ENABLED: true } }),
  'maintenanceChecklist.findMany': ({ where, select }) => filas.filter((f) => casa(f, where)).map((f) => elige(f, select)),
  'maintenanceChecklist.findFirst': ({ where, select }) => { const f = filas.find((x) => casa(x, where)); return f ? elige(f, select) : null; },
  'maintenanceChecklist.create': ({ data, select }) => {
    const f = { id: 100 + filas.length, version: 1, equipmentType: null, archivedAt: null, updatedAt: new Date(0), ...structuredClone(data) };
    filas.push(f);
    return elige(f, select);
  },
  'maintenanceChecklist.updateMany': ({ where, data }) => {
    const suyas = filas.filter((f) => casa(f, where));
    for (const f of suyas) for (const [k, v] of Object.entries(data)) if (v !== undefined) f[k] = v?.increment ? f[k] + v.increment : structuredClone(v);
    return { count: suyas.length };
  },
  'parteTrabajo.updateMany': (a) => { otrosAccesos.push(a); return { count: 0 }; },
  'maintenancePlan.updateMany': (a) => { otrosAccesos.push(a); return { count: 0 }; },
});
const router = moduloDeDist('../dist/modules/maintenance/app/routes/maintenance.routes.js').default;
const express = requiere('express');

async function pedir(metodo, ruta, { de = A, rol = 'admin', cuerpo } = {}) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol, merchantId: de })); next(); });
  app.use('/admin/maintenance', router);
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  try {
    return await new Promise((ok, ko) => {
      const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/maintenance/listas${ruta}`, method: metodo, agent: false,
        headers: { 'content-type': 'application/json' } }, (res) => {
        const trozos = [];
        res.on('data', (c) => trozos.push(c));
        res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
      });
      pet.on('error', ko);
      pet.end(cuerpo && JSON.stringify(cuerpo));
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}
const copiar = async (de = A, clave = 'alarma_anual') => (await pedir('POST', '', { de, cuerpo: { clave } })).cuerpo;
const TODAS = (id) => [['GET', ''], ['POST', '', { clave: 'alarma_anual' }], ['PUT', `/${id}`, { version: 1, name: 'x' }]];
test.beforeEach(() => { filas = []; otrosAccesos = []; });

test('SCRUM-2198e R1 · con el interruptor apagado las rutas no existen para nadie, tampoco para el operario', async () => {
  for (const [metodo, ruta, cuerpo] of TODAS(100)) {
    for (const rol of ['admin', 'tecnico']) {
      const r = await pedir(metodo, ruta, { de: APAGADA, rol, cuerpo });
      assert.deepEqual([r.status, r.cuerpo], [404, { error: 'not_found' }], `${metodo} ${ruta} como ${rol}`);
    }
  }
  assert.equal(filas.length, 0);
});

test('SCRUM-2198e R2 · una empresa no ve ni edita la lista de otra, ni se lleva su copia', async () => {
  const deA = await copiar(A);
  const deB = await copiar(B);
  assert.notEqual(deB.id, deA.id, '🔴 a B le ha llegado la copia de A');
  assert.deepEqual((await pedir('GET', '', { de: B })).cuerpo.listas.map((l) => l.id), [deB.id]);
  const antes = structuredClone(filas[0]);
  const r = await pedir('PUT', `/${deA.id}`, { de: B, cuerpo: { version: 1, name: 'De B' } });
  assert.deepEqual([r.status, r.cuerpo], [404, { error: 'not_found' }]);
  assert.deepEqual(filas[0], antes);
});

test('SCRUM-2198e R3 · encendido, solo el administrador', async () => {
  const { id } = await copiar();
  for (const [metodo, ruta, cuerpo] of TODAS(id)) {
    assert.equal((await pedir(metodo, ruta, { rol: 'tecnico', cuerpo })).status, 403, `${metodo} ${ruta}`);
    assert.equal((await pedir(metodo, ruta, { cuerpo })).status, 200, `CONTROL: ${metodo} ${ruta} como admin`);
  }
});

test('SCRUM-2198e R4 · las de serie se ven sin copiar nada; copiar dos veces da una sola copia', async () => {
  const vacio = (await pedir('GET', '')).cuerpo;
  assert.deepEqual(vacio.listas, []);
  assert.deepEqual(vacio.deSerie.map((l) => [l.clave, l.intervalMonths, l.maxIntervalMonths, l.standardDate]),
    [['alarma_anual', 12, 14, '2020-09-09'], ['alarma_trimestral', 3, 4, '2020-09-09']]);
  const una = await pedir('POST', '', { cuerpo: { clave: 'alarma_anual' } });
  const dos = await pedir('POST', '', { cuerpo: { clave: 'alarma_anual' } });
  assert.deepEqual([una.status, dos.status, dos.cuerpo.id], [201, 200, una.cuerpo.id]);
  const { clave, ...serie } = vacio.deSerie[0];
  assert.deepEqual(Object.fromEntries(Object.keys(serie).map((k) => [k, una.cuerpo[k]])), serie);
  assert.equal((await pedir('POST', '', { cuerpo: { clave: 'alarma_trimestral' } })).status, 201, 'la otra es otra');
  assert.equal((await pedir('POST', '', { cuerpo: { clave: 'caldera' } })).status, 404);
  assert.equal((await pedir('POST', '', { cuerpo: { clave: 'alarma_anual', merchantId: B } })).status, 400);
});

test('SCRUM-2198e R5 · editar sube la versión, no pisa a quien guardó antes y no toca la de serie ni lo ya hecho', async () => {
  const { id, items } = await copiar();
  const nuevos = [{ ...items[0], texto: 'Aviso  dado a la central ' }, ...items.slice(2)];
  const r = await pedir('PUT', `/${id}`, { cuerpo: { version: 1, items: nuevos } });
  assert.deepEqual([r.status, r.cuerpo.version, r.cuerpo.items.length, r.cuerpo.items[0].texto], [200, 2, items.length - 1, 'Aviso dado a la central']);
  assert.equal(r.cuerpo.name, 'Revisión anual de alarma', 'lo que no se manda no cambia');
  const tarde = await pedir('PUT', `/${id}`, { cuerpo: { version: 1, name: 'Llego tarde' } });
  assert.deepEqual([tarde.status, tarde.cuerpo], [409, { error: 'version_conflict' }]);
  assert.equal(filas[0].name, 'Revisión anual de alarma');
  assert.deepEqual((await pedir('GET', '')).cuerpo.deSerie[0].items, items, '🔴 editar la copia ha cambiado la de serie');
  assert.deepEqual(otrosAccesos, []);
});

test('SCRUM-2198e R6 · lo que no vale se rechaza y no escribe', async () => {
  const { id } = await copiar();
  const antes = structuredClone(filas);
  const con = async (cuerpo, ruta = `/${id}`) => { const r = await pedir('PUT', ruta, { cuerpo: { version: 1, ...cuerpo } }); return [r.status, r.cuerpo.error, r.cuerpo.details?.motivo]; };
  const MAL = [400, 'validation_error', undefined];
  assert.deepEqual(await con({}), MAL, 'nada que cambiar');
  assert.deepEqual(await con({ name: ' ' }), MAL);
  assert.deepEqual(await con({ name: 'x', standardRef: 'La que yo diga' }), MAL, 'la norma en la que se basa no se edita');
  assert.deepEqual(await con({ intervalMonths: 0 }), MAL);
  assert.deepEqual(await con({ version: '1', name: 'x' }), MAL);
  assert.deepEqual(await con({ items: [] }), [400, 'validation_error', 'items_no_validos']);
  assert.deepEqual(await con({ items: null }), [400, 'validation_error', 'items_no_validos']);
  assert.deepEqual(await con({ intervalMonths: 15 }), [400, 'validation_error', 'maximo_menor_que_intervalo'], 'contra el máximo guardado');
  assert.deepEqual(await con({ name: 'x' }, '/abc'), [400, 'invalid_id', undefined]);
  assert.deepEqual(filas, antes);
  assert.equal((await con({ maxIntervalMonths: null, intervalMonths: 15 }))[0], 200, 'sin máximo, cabe');
});
