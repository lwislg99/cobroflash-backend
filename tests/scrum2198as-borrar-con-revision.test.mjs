// tests/scrum2198as-borrar-con-revision.test.mjs — SCRUM-2198as · F1
//
// BORRAR UNA INSTALACIÓN O UN CLIENTE CON SU REVISIÓN DETRÁS, por las rutas de verdad y con una base en memoria. La carrera con
// «Crear visita» se mide en `scrum2198as-postgres.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: '  await borrarPlanes(tx, merchantId, customerId, planes.filter((id) => !hecho.has(id)));\n', a: '', cae: 'SCRUM-2198as B1' },
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: 'data: { active: false } });', a: 'data: {} });', cae: 'SCRUM-2198as B2' },
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: '    ...visitas.map((v) => v.maintenancePlanId),\n', a: '', cae: 'SCRUM-2198as B2' },
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: 'm && !m.deshecha', a: 'm', cae: 'SCRUM-2198as B2' },
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: '.map((m) => m!.planId)', a: '.map(() => 0)', cae: 'SCRUM-2198as B2' },
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: '  if ((await visitasAbiertas(tx, merchantId, planes)).size > 0) throw new InstalacionConVisita();\n', a: '', cae: 'SCRUM-2198as B3' },
  { fichero: 'src/modules/system/app/routes/customersAdmin.routes.ts', de: ' || err instanceof InstalacionConVisita', a: '', cae: 'SCRUM-2198as B3' },
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: '  if (!suya) return false;\n', a: '', cae: 'SCRUM-2198as B4' },
  { fichero: 'src/modules/system/customerAdmin.ts', de: '  if (await mantenimientosEncendidos(merchantId)) {', a: '  if (true) {', cae: 'SCRUM-2198as B5' },
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: '  if (!(await mantenimientosEncendidos(merchantId, tx))) return [];\n', a: '', cae: 'SCRUM-2198as B5' },
  { fichero: 'src/modules/system/customerAdmin.ts', de: '  cuenta.mantenimientos -= cancelados.length;\n', a: '', cae: 'SCRUM-2198as B6' },
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: 'customerId, active: false }, select', a: 'customerId }, select', cae: 'SCRUM-2198as B6' },
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: '  return planes.filter((id) => !hecho.has(id));\n', a: '  return planes;\n', cae: 'SCRUM-2198as B6' },
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: '  if (!planes.every((id) => siguen.has(id))) return false;\n', a: '', cae: 'SCRUM-2198as B7' },
  { fichero: 'src/modules/maintenance/domain/borrarRevisiones.ts', de: 'deleteMany({ where: { merchantId, customerId, id:', a: 'deleteMany({ where: { merchantId, id:', cae: 'SCRUM-2198as B8' },
  { fichero: 'src/modules/system/customerAdmin.ts', de: ' throw new YaNoEsSuya();', a: ' return false;', cae: 'SCRUM-2198as B8' },
];

const A = 7, B = 8, CLI = 31, OTRO = 32;
let db = {}, log = [], alBloquear = null, alLeerEventos = null, encendido = true;
const casa = (f, where = {}) => Object.entries(where).every(([k, v]) => {
  if (v && typeof v === 'object' && 'in' in v) return v.in.includes(f[k]);
  if (v && typeof v === 'object' && 'not' in v) return (f[k] ?? null) !== v.not;
  return (f[k] ?? null) === v;
});
const TABLAS = ['customer', 'equipment', 'maintenancePlan', 'job', 'albaran', 'parteTrabajo', 'maintenanceFee', 'maintenanceFeePeriod', 'customerEvent',
  'customerSite', 'quoteRequest', 'quote', 'invoice', 'attachment', 'whatsAppMessage', 'emailMessage'];
const deLaTabla = (t) => {
  const pone = (metodo, hacer) => [`${t}.${metodo}`, (args = {}) => { log.push(`${t}.${metodo}`); if (t === 'customerEvent' && metodo === 'findMany') alLeerEventos?.(); return hacer(args); }];
  const filas = (where) => db[t].filter((f) => casa(f, where));
  return Object.fromEntries([
    pone('findFirst', ({ where }) => filas(where)[0] ?? null), pone('findMany', ({ where }) => filas(where)), pone('count', ({ where }) => filas(where).length),
    pone('updateMany', ({ where, data }) => { const van = filas(where); van.forEach((f) => Object.assign(f, data)); return { count: van.length }; }),
    pone('deleteMany', ({ where }) => { const van = filas(where); db[t] = db[t].filter((f) => !van.includes(f)); return { count: van.length }; }),
  ]);
};
inyectarBase(Object.assign({
  'merchant.findUnique': ({ where, select }) => { log.push('merchant.findUnique'); return select.flags ? { id: where.id, country: 'ES', flags: { MAINTENANCE_ENABLED: encendido } } : { id: where.id }; },
  $executeRaw: async (trozos, ...valores) => { if (/pg_advisory_xact_lock/.test(trozos.join('?')) && valores[0] === 1759) { log.push('cerrojo 1759'); alBloquear?.(); } return 1; },
}, ...TABLAS.map(deLaTabla)), ['../dist/modules/system/customerAdmin.js', '../dist/modules/system/app/routes/customersAdmin.routes.js']);
// O todo o nada: si lo de dentro lanza, vuelve la foto.
const modPrisma = requiere.cache[requiere.resolve('../dist/core/db/prisma.js')].exports;
const doble = modPrisma.prisma;
modPrisma.prisma = new Proxy(doble, { get: (t, p) => (p !== '$transaction' ? t[p] : async (cb) => {
  const foto = structuredClone(db);
  try { return await t.$transaction(cb); } catch (e) { db = foto; throw e; }
}) });
const express = requiere('express');
const router = moduloDeDist('../dist/modules/system/app/routes/customersAdmin.routes.js').default;

const plan = (id, equipmentId, extra = {}) => ({ id, merchantId: A, customerId: CLI, equipmentId, active: true, proposeQuote: false, ...extra });
const visita = (id, maintenancePlanId, status, extra = {}) => ({ id, merchantId: A, customerId: CLI, equipmentId: 1, maintenancePlanId, status, maintenanceCompletedOn: null, archivedAt: null, ...extra });
/** Una instalación (1) con dos detectores y su plan; otra (5) del mismo cliente, y el plan de otra empresa con el mismo número. */
function sembrar(extra = {}) {
  db = Object.fromEntries(TABLAS.map((t) => [t, []]));
  db.customer = [{ id: CLI, merchantId: A, name: 'Bar' }, { id: OTRO, merchantId: A, name: 'Otro' }];
  db.equipment = [
    { id: 1, merchantId: A, customerId: CLI, parentId: null }, { id: 2, merchantId: A, customerId: CLI, parentId: 1 }, { id: 3, merchantId: A, customerId: CLI, parentId: 1 },
    { id: 5, merchantId: A, customerId: CLI, parentId: null },
  ];
  db.maintenancePlan = [plan(10, 1), plan(11, 5), plan(12, 1, { merchantId: B })];
  Object.assign(db, structuredClone(extra));
  log = []; alBloquear = null; alLeerEventos = null; encendido = true;
}
async function pedir(metodo, ruta) {
  const app = express();
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: A })); next(); });
  app.use('/', router);
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const callar = console.error; console.error = () => {};
  try {
    return await new Promise((ok, ko) => {
      http.request({ host: '127.0.0.1', port: srv.address().port, path: ruta, method: metodo, agent: false }, (res) => {
        const t = []; res.on('data', (c) => t.push(c)); res.on('end', () => { const s = Buffer.concat(t).toString(); ok({ status: res.statusCode, json: s ? JSON.parse(s) : null }); });
      }).on('error', ko).end();
    });
  } finally { console.error = callar; await new Promise((ok) => srv.close(ok)); }
}
const quitar = (id = 1, cliente = CLI) => pedir('DELETE', `/${cliente}/equipos/${id}`);
const planes = () => db.maintenancePlan.map((p) => [p.id, p.equipmentId, p.active]);

test('SCRUM-2198as B1 · sin historial, la revisión se va con su instalación; la de la otra y la de otra empresa, no', async () => {
  sembrar();
  assert.equal((await quitar()).status, 204);
  assert.deepEqual(planes(), [[11, 5, true], [12, 1, true]], '🔴 queda una revisión sin instalación, o se ha llevado otra');
  assert.deepEqual(db.equipment.map((e) => e.id), [5]);
  assert.ok(log.indexOf('cerrojo 1759') < log.indexOf('equipment.findFirst'), 'el cerrojo, antes de mirar nada');
});

test('SCRUM-2198as B2 · con historial se cancela y se conserva; una revisión de fuera deshecha no cuenta', async () => {
  const deFuera = (planId, extra) => [{ id: 1, merchantId: A, customerId: CLI, type: 'revision_de_fuera', meta: { planId, ...extra } }];
  for (const [que, extra] of [
    ['una visita terminada', { job: [visita(90, 10, 'terminado')] }], ['una visita archivada', { job: [visita(90, 10, 'agendado', { archivedAt: new Date() })] }],
    ['una revisión de fuera', { customerEvent: deFuera(10) }],
  ]) {
    sembrar(extra);
    assert.equal((await quitar()).status, 204, que);
    assert.deepEqual(planes(), [[10, null, false], [11, 5, true], [12, 1, true]], `🔴 ${que}: se pierde lo hecho, o sigue venciendo`);
  }
  for (const extra of [{ customerEvent: deFuera(10, { deshecha: { el: 'x' } }) }, { customerEvent: deFuera(11) }]) {
    sembrar(extra);
    await quitar();
    assert.deepEqual(planes(), [[11, 5, true], [12, 1, true]]);
  }
});

test('SCRUM-2198as B3 · con una visita sin hacer no se borra nada, y lo dice con su código', async () => {
  for (const status of ['agendado', 'en_curso']) {
    sembrar({ job: [visita(90, 10, status)] });
    const antes = structuredClone(db);
    assert.deepEqual(await quitar(), { status: 409, json: { error: 'instalacion_con_visita' } });
    assert.deepEqual(db, antes, '🔴 se ha tocado algo');
  }
  // Un trabajo que no es la visita de una revisión se suelta como siempre.
  sembrar({ job: [visita(90, null, 'agendado')] });
  assert.equal((await quitar()).status, 204);
  assert.equal(db.job[0].equipmentId, null);
});

test('SCRUM-2198as B4 · pedirla por la ficha de otro cliente es un 404 y su revisión sigue', async () => {
  sembrar();
  assert.equal((await quitar(1, OTRO)).status, 404);
  assert.ok(!log.some((l) => /(update|delete)Many$/.test(l)), 'ni se intenta');
  assert.deepEqual(planes(), [[10, 1, true], [11, 5, true], [12, 1, true]]);
});

test('SCRUM-2198as B5 · con los mantenimientos apagados, lo de siempre y las mismas consultas', async () => {
  const DE_SIEMPRE = ['equipment.findFirst', 'equipment.findMany', 'job.updateMany', 'maintenancePlan.updateMany', 'albaran.updateMany', 'parteTrabajo.updateMany', 'equipment.deleteMany', 'maintenanceFee.findFirst'];
  sembrar({ job: [visita(90, 11, 'agendado', { equipmentId: 5 })] });
  encendido = false;
  assert.equal((await quitar(5)).status, 204, '🔴 apagado, la visita lo impide');
  assert.deepEqual(log, ['merchant.findUnique', ...DE_SIEMPRE], 'la única de más es leer el interruptor');
  assert.deepEqual(planes().find(([id]) => id === 11), [11, null, true], 'el plan se queda como hoy');

  sembrar({ equipment: [], maintenancePlan: [plan(10, null, { active: false })] });
  encendido = false;
  assert.deepEqual((await pedir('DELETE', `/${CLI}`)).json.motivos, ['tiene_mantenimientos'], '🔴 apagado, un plan cancelado deja de impedirlo');
  // Sin planes ni se pregunta por el interruptor.
  sembrar({ equipment: [], maintenancePlan: [] });
  assert.equal((await pedir('GET', `/${CLI}/borrado-previa`)).json.bloqueado, false);
  assert.ok(!log.includes('merchant.findUnique'));
});

test('SCRUM-2198as B6 · un plan cancelado y sin historial no impide borrar al cliente, y se va con él; activo o con historial, sí', async () => {
  sembrar({ equipment: [], maintenancePlan: [plan(10, null, { active: false }), plan(12, null, { merchantId: B, active: false })] });
  const previa = (await pedir('GET', `/${CLI}/borrado-previa`)).json;
  assert.deepEqual([previa.bloqueado, previa.cuenta.mantenimientos], [false, 0]);
  assert.equal((await pedir('DELETE', `/${CLI}`)).status, 204);
  assert.deepEqual(planes(), [[12, null, false]], '🔴 queda el plan de un cliente que ya no está');

  sembrar({ equipment: [], maintenancePlan: [plan(10, null), plan(13, null, { active: false })] });
  const conUno = await pedir('DELETE', `/${CLI}`);
  assert.deepEqual([conUno.status, conUno.json.motivos, conUno.json.cuenta.mantenimientos], [409, ['tiene_mantenimientos'], 1]);
  assert.equal(db.maintenancePlan.length, 2);

  const hecha = [{ id: 1, merchantId: A, customerId: CLI, type: 'revision_de_fuera', meta: { planId: 10 } }];
  sembrar({ equipment: [], customerEvent: hecha, maintenancePlan: [plan(10, null, { active: false })] });
  assert.deepEqual((await pedir('DELETE', `/${CLI}`)).json.motivos, ['tiene_mantenimientos']);
  assert.equal(db.customer.length, 2);
});

test('SCRUM-2198as B7 · si alguien reanuda el plan mientras se borra el cliente, no se borra', async () => {
  sembrar({ equipment: [], maintenancePlan: [plan(10, null, { active: false })] });
  alBloquear = () => { db.maintenancePlan[0].active = true; };
  const r = await pedir('DELETE', `/${CLI}`);
  assert.deepEqual([r.status, r.json.motivos, db.customer.length], [409, ['tiene_mantenimientos'], 2]);
});

test('SCRUM-2198as B8 · si el cliente se fusiona mientras se borra, sus revisiones se van al que queda y no se borra ninguna', async () => {
  const mover = () => { for (const t of ['maintenancePlan', 'equipment', 'customerEvent']) db[t].forEach((f) => { if (f.merchantId === A && f.customerId === CLI) f.customerId = OTRO; }); };
  // El cliente: la segunda vez que se miran, ya con el cerrojo, los planes se leyeron suyos y lo hecho ya es del otro.
  sembrar({ equipment: [], customerEvent: [], maintenancePlan: [plan(10, null, { active: false })] });
  let veces = 0;
  alLeerEventos = () => { if (++veces === 2) mover(); };
  await pedir('DELETE', `/${CLI}`);
  assert.deepEqual([veces, db.maintenancePlan.map((p) => [p.id, p.customerId])], [2, [[10, OTRO]]], '🔴 se borra la revisión de un cliente que ya es otro');
  // La instalación: si al ir a borrarla ya no es suya, se deshace todo.
  sembrar({ job: [visita(90, 10, 'terminado')] });
  alLeerEventos = mover;
  assert.equal((await quitar()).status, 404);
  assert.deepEqual(planes(), [[10, 1, true], [11, 5, true], [12, 1, true]], '🔴 dice que no la ha borrado y se ha llevado su revisión');
});
