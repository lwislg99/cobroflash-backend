// tests/scrum2198au-postgres.test.mjs — SCRUM-2198au
//
// Archivar una lista A LA VEZ que alguien la pone en una instalación, contra un Postgres DESECHABLE (`LIBRO_PG_URL`) y por las rutas
// de verdad. Lo que no puede pasar: una instalación con una lista archivada. Todos los datos son inventados.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);

/** Piden el banco: no las ve el meta-guard. Se corren a mano con `LIBRO_PG_URL`. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'const archivada = await conCerrojo(merchantId, async (tx: Prisma.TransactionClient) => {', a: 'const archivada = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {', cae: 'mientras se crea' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "if (uso.installations > 0) throw new Rechazo(409, { error: 'lista_en_uso', details: uso });", a: '', cae: 'mientras se crea' },
];

let prisma; let srv;
before(async () => {
  if (!URL_BANCO) return;
  ({ prisma } = await import('../dist/core/db/prisma.js'));
  const express = requiere('express');
  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: Number(req.headers['x-empresa']) })); next(); });
  app.use('/admin/maintenance', requiere('../dist/modules/maintenance/app/routes/maintenance.routes.js').default);
  srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
});
after(async () => {
  if (!URL_BANCO) return;
  await new Promise((ok) => srv.close(ok));
  await prisma.$disconnect();
});

const pedir = (empresa, metodo, ruta, cuerpo) => new Promise((ok, ko) => {
  const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/maintenance${ruta}`, method: metodo, agent: false,
    headers: { 'content-type': 'application/json', 'x-empresa': String(empresa) } }, (res) => {
    let d = '';
    res.setEncoding('utf8').on('data', (t) => { d += t; }).on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(d) }));
  });
  pet.on('error', ko);
  pet.end(cuerpo && JSON.stringify(cuerpo));
});
const bien = async (promesa, status = 200) => { const r = await promesa; assert.equal(r.status, status, JSON.stringify(r.cuerpo)); return r.cuerpo; };
let serie = 0;
const conEmpresa = (fn) => {
  const sello = `${process.pid}-${Date.now()}-${serie += 1}`;
  return withMerchant(prisma, { name: `QA 2198au ${sello}`, email: `qa-2198au-${sello}@test.local`, country: 'ES', flags: { MAINTENANCE_ENABLED: true } }, fn);
};
const nuevaLista = (m, name) => bien(pedir(m.id, 'POST', '/listas/propias', { name, intervalMonths: 12, items: [{ id: 'uno', seccion: 'Equipo', texto: 'Se mira', ambito: 'instalacion' }] }), 201);
const archivar = (m, id) => pedir(m.id, 'POST', `/listas/${id}/archivar`);
const fechaDe = async (id) => (await prisma.maintenanceChecklist.findUnique({ where: { id } })).archivedAt;
async function nuevaInstalacion(m, name) {
  const cliente = await prisma.customer.findFirst({ where: { merchantId: m.id } }) || await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente Inventado' } });
  return bien(pedir(m.id, 'POST', '/instalaciones', { customerId: cliente.id, type: 'Alarma', name }), 201);
}
/** Sin depender de la suerte: otro tiene el cerrojo de los planes (1759) y lo suyo escrito SIN confirmar cuando llega la petición. */
async function mientras(m, escribir, pedirla) {
  let r;
  let antesDeTiempo = false;
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(1759::int, ${m.id}::int)`;
    await escribir(tx);
    r = pedirla();
    antesDeTiempo = await Promise.race([r.then(() => true), new Promise((ok) => setTimeout(() => ok(false), 700))]);
  });
  return { ...(await r), antesDeTiempo };
}

test('CONTRA POSTGRES: archivar mientras se crea una revisión con esa lista no la deja archivada y en uso',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async (a) => {
  const lista = await nuevaLista(a, 'La disputada');
  const inst = await nuevaInstalacion(a, 'Nave');
  const elPlan = { merchantId: a.id, customerId: inst.customerId, equipmentId: inst.id, checklistId: lista.id, title: 'La disputada', intervalMonths: 12, nextDueAt: new Date('2027-01-10') };

  // ① El alta de la revisión va primero: archivar espera, la ve y dice que no.
  const r = await mientras(a, (tx) => tx.maintenancePlan.create({ data: elPlan }), () => archivar(a, lista.id));
  assert.deepEqual([r.status, r.cuerpo, r.antesDeTiempo], [409, { error: 'lista_en_uso', details: { installations: 1, paused: 0 } }, false], '🔴 se ha archivado una lista que se estaba usando');
  assert.equal(await fechaDe(lista.id), null);

  // ② Archivar va primero: el alta espera, ya no la encuentra y no crea nada.
  const otra = await nuevaLista(a, 'La que se va');
  const alta = await mientras(a, (tx) => tx.maintenanceChecklist.update({ where: { id: otra.id }, data: { archivedAt: new Date() } }),
    () => pedir(a.id, 'POST', '/planes', { equipmentId: inst.id, checklistId: otra.id, nextDueOn: '2027-01-10' }));
  assert.deepEqual([alta.status, alta.cuerpo.error, alta.antesDeTiempo], [404, 'checklist_not_found', false], '🔴 una revisión nueva cuelga de una lista archivada');
  assert.equal(await prisma.maintenancePlan.count({ where: { merchantId: a.id } }), 1);
}));

test('CONTRA POSTGRES: archivar y traer un Excel, o crear revisiones, a la vez y muchas veces: nunca queda en uso y archivada',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async (a) => {
  await nuevaInstalacion(a, 'La primera'); // con esto existe «Cliente Inventado»
  const dijo = { archivar: {}, altas: {}, excel: {} };
  const apuntar = (cual, r) => { dijo[cual][r.status] = (dijo[cual][r.status] || 0) + 1; };
  for (let i = 0; i < 8; i++) {
    const lista = await nuevaLista(a, `Vuelta ${i}`);
    const inst = await nuevaInstalacion(a, `Local ${i}`);
    const fichero = Buffer.from(`Cliente;Alarma;Última revisión;Periodicidad\nCliente Inventado;Del Excel ${i};15/03/2026;anual`, 'utf8').toString('base64');
    const listas = [{ meses: 12, checklistId: lista.id }];
    const v = await bien(pedir(a.id, 'POST', '/import/analizar', { fichero, listas }));
    const porExcel = i % 2 === 1;
    const conElla = () => (porExcel ? pedir(a.id, 'POST', '/import/ejecutar', { fichero, huella: v.huella, mapeo: v.mapeo, listas })
      : pedir(a.id, 'POST', '/planes', { equipmentId: inst.id, checklistId: lista.id, nextDueOn: '2027-01-10' }));
    // Una vuelta sale primero una, y la siguiente la otra.
    const [x, y] = i % 4 < 2 ? await Promise.all([archivar(a, lista.id), conElla()]) : (await Promise.all([conElla(), archivar(a, lista.id)])).reverse();
    apuntar('archivar', x);
    apuntar(porExcel ? 'excel' : 'altas', y);
    const usan = await prisma.maintenancePlan.count({ where: { merchantId: a.id, checklistId: lista.id } });
    const archivada = await fechaDe(lista.id) !== null;
    assert.equal(archivada, x.status === 200, JSON.stringify(x.cuerpo));
    assert.equal(archivada && usan > 0, false, `🔴 vuelta ${i}: archivada y con ${usan} instalaciones`);
    assert.ok(archivada || usan > 0, `vuelta ${i}: ni una cosa ni la otra (${JSON.stringify([x, y])})`);
    if (!archivada) await prisma.maintenancePlan.deleteMany({ where: { merchantId: a.id, checklistId: lista.id } }).then(() => archivar(a, lista.id)); // que la siguiente vuelta no la encuentre
  }
  assert.equal(await prisma.maintenanceChecklist.count({ where: { merchantId: a.id, archivedAt: null } }), 0, JSON.stringify(dijo));

  // Dos veces a la vez: una fecha, y las dos contestan que sí.
  const doble = await nuevaLista(a, 'Dos toques');
  const [una, dos] = await Promise.all([archivar(a, doble.id), archivar(a, doble.id)]);
  assert.deepEqual([una.status, dos.status, una.cuerpo.archivedAt], [200, 200, dos.cuerpo.archivedAt]);
}));

test('CONTRA POSTGRES: archivar deja sitio para otra y no borra la fila',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa((a) => conEmpresa(async (b) => {
  const listas = [];
  for (let i = 1; i <= 20; i++) listas.push(await nuevaLista(a, `Lista ${i}`));
  const cuerpo = { name: 'La veintiuna', intervalMonths: 12, items: listas[0].items };
  assert.equal((await pedir(a.id, 'POST', '/listas/propias', cuerpo)).status, 409, 'CONTROL: está lleno');
  assert.equal((await archivar(b, listas[0].id)).status, 404, '🔴 B archiva la lista de A');
  await bien(archivar(a, listas[0].id));
  await bien(pedir(a.id, 'POST', '/listas/propias', cuerpo), 201);
  assert.equal(await prisma.maintenanceChecklist.count({ where: { merchantId: a.id } }), 21, 'la archivada sigue ahí');
  assert.equal((await pedir(a.id, 'PUT', `/listas/${listas[0].id}`, { version: 1, name: 'Otro' })).status, 404, 'y ya no se edita');
})));
