// tests/scrum2198o-filtros-en-el-servidor.test.mjs — SCRUM-2198o
//
// Los filtros de lo que vence y de las instalaciones, por la ruta REAL y con tablas de mentira: el `where` se evalúa.
// Las mismas rutas contra Postgres, en `scrum2198f-postgres` y `scrum2198h-postgres`.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);
delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide el negocio del banco

export const MUTACIONES_QUE_ME_TUMBAN = [
  // ── la empresa ──
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'customerSite.findMany({ where: { merchantId: where.merchantId }', a: 'customerSite.findMany({ where: {}', cae: 'SCRUM-2198o O1' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'teamMember.findMany({ where: { merchantId }', a: 'teamMember.findMany({ where: {}', cae: 'SCRUM-2198o O1' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'maintenanceChecklist.findMany({ where: { merchantId }', a: 'maintenanceChecklist.findMany({ where: {}', cae: 'SCRUM-2198o O1' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'where: { merchantId, maintenancePlanId: { not: null }', a: 'where: { maintenancePlanId: { not: null }', cae: 'SCRUM-2198o O1' },
  // ── los filtros y sus cuentas ──
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'puesto.estado ?? SIN_PAUSADAS', a: 'puesto.estado', cae: 'SCRUM-2198o O2' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'fallos === 0 || (fallos === 1 && falla[i])', a: 'fallos === 0', cae: 'SCRUM-2198o O2' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'if (!cuentaAqui && !puestos[k]?.has(v.valor)) continue;', a: 'if (!cuentaAqui) continue;', cae: 'SCRUM-2198o O2' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'van?.length === 0', a: '!van?.length', cae: 'SCRUM-2198o O3' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 't.assignedUserId ?? []', a: '[]', cae: 'SCRUM-2198o O3' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'sitio?.trim() || cliente?.trim()', a: 'sitio?.trim()', cae: 'SCRUM-2198o O4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "suyas[0].slice(clave.length + 1).split(',').map((v) => decodeURIComponent(v.replace(/\\+/g, ' ')))", a: "decodeURIComponent(suyas[0].slice(clave.length + 1)).split(',')", cae: 'SCRUM-2198o O4' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'y - x || ordenEs', a: 'x - y || ordenEs', cae: 'SCRUM-2198o O4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'max(200).transform(sinTildes)', a: 'max(200)', cae: 'SCRUM-2198o O5' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: "customer.name, f.contractRef ?? '']", a: 'customer.name]', cae: 'SCRUM-2198o O5' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: "if (puesto.orden === 'cliente')", a: 'if (false)', cae: 'SCRUM-2198o O5' },
  // ── lo mal escrito ──
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'const buscarSchema = z.strictObject({', a: 'const buscarSchema = z.object({', cae: 'SCRUM-2198o O6' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'const instalacionesSchema = z.strictObject({', a: 'const instalacionesSchema = z.object({', cae: 'SCRUM-2198o O6' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'id >= minimo && id <= INT_COLUMNA_MAX', a: 'id >= minimo', cae: 'SCRUM-2198o O6' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'suyas.length === 1 && ', a: '', cae: 'SCRUM-2198o O6' },
  // ── las instalaciones ──
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'const where = { merchantId, parentId: null,', a: 'const where: any = { merchantId,', cae: 'SCRUM-2198o O7' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: '...(puesto.customerId && { customerId: puesto.customerId })', a: '', cae: 'SCRUM-2198o O7' },
  // ── el estado, las fechas y lo escrito ──
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'router.get(\'/revisiones/buscar\', soloConMantenimientos, requireRole(\'admin\'),', a: 'router.get(\'/revisiones/buscar\', requireRole(\'admin\'), soloConMantenimientos,', cae: 'SCRUM-2198o O1' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'p.limitOn < hoy', a: 'p.nextDueOn > p.limitOn', cae: 'SCRUM-2198o O8' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: "[codigo(f.estado), codigo('vencida')]", a: '[codigo(f.estado)]', cae: 'SCRUM-2198o O8' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'p.nextDueOn <= aPuntoHasta', a: 'p.nextDueOn < aPuntoHasta', cae: 'SCRUM-2198o O8' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'p.nextDueOn < hoy', a: 'p.nextDueOn <= hoy', cae: 'SCRUM-2198o O8' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'f.vence >= puesto.desde', a: 'f.vence > puesto.desde', cae: 'SCRUM-2198o O9' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'f.vence <= puesto.hasta', a: 'f.vence < puesto.hasta', cae: 'SCRUM-2198o O9' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'f.desde <= f.hasta', a: 'true', cae: 'SCRUM-2198o O9' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'marcadas?.has(v.valor) || (!!texto && llano(v.nombre).includes(texto))', a: '(!marcadas || marcadas.has(v.valor)) && (!texto || llano(v.nombre).includes(texto))', cae: 'SCRUM-2198o O10' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'llano(v.nombre).includes(texto)', a: 'v.nombre.includes(texto)', cae: 'SCRUM-2198o O10' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: "if (puesto.orden === 'poblacion')", a: 'if (false)', cae: 'SCRUM-2198o O5' },
];

const A = 7, B = 8, APAGADA = 9, ANA = 51, LUIS = 52, ANUAL = 21, TRIM = 22;
let T;
const cumple = (v, c) => {
  if (c === null || typeof c !== 'object') return v === c;
  return Object.entries(c).every(([op, x]) => ({ in: () => x.includes(v), not: () => v !== x })[op]());
};
const casa = (f, where) => Object.entries(where).every(([k, c]) => c === undefined || cumple(f[k], c));
const RELACION = {
  customer: (f) => T.customer.find((c) => c.id === f.customerId),
  assignees: (f) => T.jobAssignee.filter((x) => x.jobId === f.id),
};
const doble = {
  'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', timezone: null, flags: where.id === APAGADA ? {} : { MAINTENANCE_ENABLED: true } }),
  'equipment.groupBy': ({ where }) => [...Map.groupBy(T.equipment.filter((x) => casa(x, where)), (f) => f.parentId)].map(([parentId, fs]) => ({ parentId, _count: { _all: fs.length } })),
};
for (const tabla of ['customerSite', 'equipment', 'maintenanceChecklist', 'maintenancePlan', 'teamMember', 'job']) {
  doble[`${tabla}.findMany`] = ({ where, select, orderBy }) => {
    const filas = T[tabla].filter((f) => casa(f, where));
    if (Array.isArray(orderBy)) filas.sort((x, y) => x.nextDueAt - y.nextDueAt || x.id - y.id);
    return filas.map((f) => Object.fromEntries(Object.keys(select).map((k) => [k, RELACION[k] ? RELACION[k](f) : f[k] ?? null])));
  };
}
inyectarBase(doble);
const router = moduloDeDist('../dist/modules/maintenance/app/routes/maintenance.routes.js').default;
const { buscarRevisiones } = moduloDeDist('../dist/modules/maintenance/domain/filtrosDeMantenimiento.js');
const express = requiere('express');

async function pedir(ruta, { de = A, rol = 'admin' } = {}) {
  const app = express();
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol, merchantId: de })); next(); });
  app.use('/admin/maintenance', router);
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  try {
    return await new Promise((ok, ko) => {
      http.get({ host: '127.0.0.1', port: srv.address().port, path: `/admin/maintenance${ruta}`, agent: false }, (res) => {
        const trozos = [];
        res.on('data', (c) => trozos.push(c));
        res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
      }).on('error', ko);
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}
/** Por la ruta y con la hora de verdad: los planes del banco están a siglos de distancia de cualquier «hoy». */
const rev = async (consulta = '', quien) => { const r = await pedir(`/revisiones/buscar${consulta}`, quien); assert.equal(r.status, 200, consulta); return r.cuerpo; };
const inst = async (consulta = '', quien) => { const r = await pedir(`/instalaciones${consulta}`, quien); assert.equal(r.status, 200, consulta); return r.cuerpo; };
const ids = (r) => r.revisiones.map((x) => x.id);
const corto = (opciones) => Object.fromEntries(opciones.map((o) => [o.valor, o.n]));

const PASADO = new Date('2020-03-10T11:00:00Z'), FUTURO = new Date('2090-03-10T11:00:00Z');
test.beforeEach(() => {
  const eq = (id, merchantId, customerId, name, mas = {}) => ({ id, merchantId, customerId, type: 'alarma', name, parentId: null, installedOn: null, warrantyUntil: null, ...mas });
  const plan = (id, equipmentId, nextDueAt, mas = {}) => ({ id, merchantId: A, customerId: T.equipment.find((e) => e.id === equipmentId).customerId, equipmentId, checklistId: ANUAL, title: 'Revisión', intervalMonths: 12, maxIntervalMonths: null, lastDoneOn: null, nextDueAt, active: true, proposeQuote: false, ...mas });
  const visita = (id, maintenancePlanId, mas = {}) => ({ id, merchantId: A, maintenancePlanId, assignedUserId: null, scheduledAt: null, maintenanceDueOn: null, maintenanceCompletedOn: null, archivedAt: null, ...mas });
  T = {
    customer: [{ id: 1, merchantId: A, name: 'Peluquería Sol', billingCity: 'GETAFE' }, { id: 2, merchantId: A, name: 'Bar Luna', billingCity: null }, { id: 3, merchantId: B, name: 'De B', billingCity: 'Ciudad B' }],
    customerSite: [{ id: 11, merchantId: A, name: 'Local', city: 'Getafe', address: 'Calle Mayor 1' }, { id: 12, merchantId: A, name: 'Nave', city: 'Palmas, Las' }, { id: 13, merchantId: B, name: 'De B', city: 'Sitio de B' }],
    maintenanceChecklist: [{ id: ANUAL, merchantId: A, name: 'Anual' }, { id: TRIM, merchantId: A, name: 'Trimestral' }, { id: 23, merchantId: B, name: 'Lista de B' }],
    teamMember: [{ id: ANA, merchantId: A, name: 'Ana' }, { id: LUIS, merchantId: A, name: 'Luis' }, { id: 54, merchantId: B, name: 'Técnico de B' }],
    equipment: [
      eq(31, A, 1, 'Central tienda', { customerSiteId: 11, contractRef: 'C-900' }), // Getafe, por su sitio
      eq(32, A, 1, 'Almacén'), // Getafe, por la ficha del cliente
      eq(33, A, 2, 'Barra', { customerSiteId: 12, type: 'Cámaras' }), // Palmas, Las
      eq(34, A, 2, 'Terraza'), // sin población
      eq(35, A, 1, 'Detector', { parentId: 31, type: 'detector' }),
      eq(36, B, 3, 'De B', { customerSiteId: 13 }),
    ],
    jobAssignee: [{ jobId: 71, teamMemberId: LUIS }, { jobId: 71, teamMemberId: ANA }],
  };
  T.maintenancePlan = [
    plan(41, 31, PASADO), plan(42, 32, PASADO, { checklistId: TRIM }), plan(43, 33, FUTURO), plan(44, 34, FUTURO, { nextDueAt: new Date('2089-01-01T11:00:00Z') }),
    plan(45, 31, PASADO, { active: false }), plan(46, 36, PASADO, { merchantId: B, checklistId: 23 }), plan(47, 34, PASADO, { proposeQuote: true }),
  ];
  T.job = [
    visita(71, 41, { assignedUserId: LUIS }), // Luis, el principal, y Ana
    visita(72, 42), // el propietario
    visita(73, 43, { archivedAt: new Date() }), // archivada: no hay visita
  ];
});

test('SCRUM-2198o O1 · todo es de la empresa: ni filas, ni nombres, ni poblaciones, ni visitas de otra', async () => {
  assert.deepEqual([ids(await rev('', { de: B })), (await inst('', { de: B })).instalaciones.map((i) => i.id)], [[46], [36]]);
  assert.deepEqual([ids(await rev('?clientes=3')), ids(await rev('?listas=23')), ids(await rev('?poblaciones=Ciudad%20B'))], [[], [], []], 'pedir lo de otra empresa no da nada');
  // Datos rotos a propósito: un sitio, una lista, un técnico y una visita de B, señalados desde A.
  T.equipment[3].customerSiteId = 13;
  T.maintenancePlan[3].checklistId = 23;
  T.jobAssignee.push({ jobId: 72, teamMemberId: 54 });
  T.job.push({ ...T.job[1], id: 79, merchantId: B, maintenancePlanId: 44 });
  const r = await rev();
  const suyos = ['De B', 'Lista de B', 'Sitio de B'];
  const suyo = JSON.stringify(await rev('', { de: B }));
  assert.deepEqual(suyos.filter((t) => suyo.includes(t)), suyos, 'CONTROL: a B sí le salen');
  assert.deepEqual([...suyos, 'Técnico de B', 'Ciudad B'].filter((t) => JSON.stringify(r).includes(t)), [], '🔴 sale algo de otra empresa');
  assert.deepEqual(corto(r.opciones.visita), { sin: 2, con: 2 }, '🔴 cuenta la visita de otra empresa');
  for (const ruta of ['/revisiones/buscar', '/instalaciones']) {
    for (const rol of ['admin', 'tecnico']) assert.deepEqual(await pedir(`${ruta}?nada=1`, { de: APAGADA, rol }), { status: 404, cuerpo: { error: 'not_found' } }, `${ruta} apagado, ${rol}`);
    assert.equal((await pedir(ruta, { rol: 'tecnico' })).status, 403);
  }
});

test('SCRUM-2198o O2 · cada opción cuenta con los DEMÁS filtros, y sin decir cuándo no salen las pausadas', async () => {
  const todo = await rev();
  assert.deepEqual([ids(todo), todo.total, Object.keys(todo)], [[41, 42, 44, 43], 4, ['hoy', 'porPagina', 'total', 'revisiones', 'opciones']]);
  const estados = (pasa, vencida, a_punto, mas_adelante, en_pausa) => ({ pasa_del_maximo: pasa, vencida, a_punto, mas_adelante, en_pausa });
  assert.deepEqual([corto(todo.opciones.estado), todo.opciones.estado[1]], [estados(0, 2, 0, 2, 1), { valor: 'vencida', nombre: 'vencida', n: 2 }]);
  assert.deepEqual((await rev('?estado=a_punto')).opciones.estado, todo.opciones.estado, 'pulsar un estado no borra las cifras de los otros');
  assert.deepEqual(todo.opciones.clientes, [{ valor: '2', nombre: 'Bar Luna', n: 2 }, { valor: '1', nombre: 'Peluquería Sol', n: 2 }]);
  assert.deepEqual(todo.opciones.listas, [{ valor: '21', nombre: 'Anual', n: 3 }, { valor: '22', nombre: 'Trimestral', n: 1 }]);

  const uno = await rev('?clientes=1&estado=vencida');
  assert.deepEqual([ids(uno), corto(uno.opciones.estado)], [[41, 42], estados(0, 2, 0, 0, 1)]);
  assert.deepEqual(uno.opciones.clientes.map((o) => [o.valor, o.n]), [['1', 2]], 'el 2 no tiene vencidas');
  assert.deepEqual((await rev('?clientes=1')).opciones.clientes.map((o) => `${o.valor}: ${o.n}`), ['2: 2', '1: 2'], 'elegir uno no esconde los otros');

  const cruzado = await rev('?clientes=1&estado=mas_adelante');
  assert.deepEqual([cruzado.total, corto(cruzado.opciones.clientes)], [0, { 1: 0, 2: 2 }], 'el elegido sigue saliendo, con 0, para poder quitarlo');
  assert.deepEqual([ids(await rev('?estado=en_pausa')), ids(await rev('?estado=en_pausa,mas_adelante')), ids(await rev('?listas=21,22&clientes=1,2'))], [[45], [45, 44, 43], [41, 42, 44, 43]]);
  assert.deepEqual((await rev('?estado=en_pausa')).revisiones.map((x) => [x.estado, x.active]), [['en_pausa', false]]);
});

test('SCRUM-2198o O3 · técnicos y visita: 0 es el propietario, y sin visita no va nadie', async () => {
  const todo = await rev();
  assert.deepEqual(todo.revisiones.map((x) => [x.id, x.technicians, x.openVisit?.jobId ?? null]), [[41, [{ id: LUIS, name: 'Luis' }, { id: ANA, name: 'Ana' }], 71], [42, [], 72], [44, [], null], [43, [], null]]);
  assert.deepEqual(todo.opciones.tecnicos, [{ valor: '51', nombre: 'Ana', n: 1 }, { valor: '52', nombre: 'Luis', n: 1 }, { valor: '0', nombre: '', n: 1 }]);
  assert.deepEqual([ids(await rev('?tecnicos=0')), ids(await rev('?tecnicos=51')), ids(await rev('?tecnicos=51,52,0'))], [[42], [41], [41, 42]]);
  assert.deepEqual([ids(await rev('?visita=sin')), ids(await rev('?visita=con')), corto((await rev('?visita=con')).opciones.visita)], [[44, 43], [41, 42], { sin: 2, con: 2 }]);
  T.jobAssignee = []; // asignado solo por la columna
  assert.deepEqual([ids(await rev('?tecnicos=52')), ids(await rev('?tecnicos=0'))], [[41], [42]]);
});

test('SCRUM-2198o O4 · población: la del sitio, si no la del cliente, y si no ninguna; las formas de escribirla son una', async () => {
  const { opciones, revisiones } = await rev();
  assert.deepEqual(opciones.poblaciones, [{ valor: 'Getafe', nombre: 'Getafe', n: 2 }, { valor: 'Palmas, Las', nombre: 'Palmas, Las', n: 1 }, { valor: '', nombre: '', n: 1 }]);
  assert.deepEqual(revisiones.map((x) => [x.city, x.address]), [['Getafe', 'Calle Mayor 1'], ['GETAFE', null], [null, null], ['Palmas, Las', null]], 'la dirección es la del sitio, no la de facturar');
  for (const [consulta, esperado] of [['Getafe', [41, 42]], ['g%C3%A9tafe', [41, 42]], ['Palmas%2C%20Las', [43]], ['Palmas%2C+las,Getafe', [41, 42, 43]], ['Palmas,Las', []], ['', [44]], ['Getafe,', [41, 42, 44]], ['Parla', []]]) assert.deepEqual(ids(await rev(`?poblaciones=${consulta}`)), esperado, consulta);
  assert.deepEqual(corto((await rev('?poblaciones=Getafe&estado=mas_adelante')).opciones.poblaciones), { Getafe: 0, 'Palmas, Las': 1, '': 1 });
  for (const id of [48, 49]) T.maintenancePlan.push({ ...T.maintenancePlan[1], id });
  assert.equal((await rev()).opciones.poblaciones[0].nombre, 'GETAFE', 'la forma más usada');
});

test('SCRUM-2198o O5 · buscar sin tildes ni mayúsculas, ordenar por cliente y pasar de página', async () => {
  for (const [q, esperado] of [['PELUQUERIA', [41, 42]], ['almac%C3%A9n', [42]], ['almacen', [42]], ['c-900', [41]], ['zzz', []], ['', [41, 42, 44, 43]]]) assert.deepEqual(ids(await rev(`?q=${q}`)), esperado, q);
  assert.deepEqual(corto((await rev('?q=almacen')).opciones.clientes), { 1: 1 }, 'las opciones también miran lo buscado');
  assert.deepEqual([ids(await rev('?orden=cliente')), ids(await rev('?orden=vence')), ids(await rev('?orden=poblacion'))], [[44, 43, 41, 42], [41, 42, 44, 43], [41, 42, 43, 44]]);
  assert.deepEqual([(await rev('?pagina=2')).total, ids(await rev('?pagina=2'))], [4, []]);
});

test('SCRUM-2198o O6 · un filtro desconocido o mal escrito es un 400, nunca la lista entera', async () => {
  const comunes = ['cliente=1', 'clientes=', 'clientes=1,', 'clientes=a', 'clientes=0', 'clientes=-1', 'clientes=1.5', 'clientes=9999999999', 'clientes=1&clientes=2', 'clientes[]=1', 'poblaciones=a&poblaciones=b', 'poblaciones=%E9', 'pagina=0', 'pagina=x', `q=${'a'.repeat(201)}`];
  const deRevisiones = ['cuando=vencidas', 'estado=', 'estado=vencidas', 'estado=vencida,otra', `tecnicoTexto=${'a'.repeat(201)}`, 'listaTexto=a&listaTexto=b', 'listas=x', 'tecnicos=', 'tecnicos=-1', 'visita=', 'visita=sin,con', 'orden=fecha', 'tipos=alarma', 'customerId=1'];
  const deInstalaciones = ['tipos=', 'tipos=alarma,', 'tipos=alarma&tipos=alarma', 'customerId=x', 'estado=vencida', 'visita=sin', 'orden=vence', 'desde=2027-01-01', 'tecnicoTexto=a'];
  for (const [ruta, consultas] of [['/revisiones/buscar', [...comunes, ...deRevisiones]], ['/instalaciones', [...comunes, ...deInstalaciones]]]) {
    for (const c of consultas) {
      const r = await pedir(`${ruta}?${c}`);
      assert.deepEqual([r.status, r.cuerpo.error], [400, 'validation_error'], `${ruta}?${c}`);
    }
  }
});

test('SCRUM-2198o O7 · las instalaciones: sin detectores, con sus tres filtros, su búsqueda y su cuenta de elementos', async () => {
  const todo = await inst();
  assert.deepEqual([todo.total, todo.instalaciones.map((i) => [i.id, i.elementCount, i.city, i.customerName])], [4, [[31, 1, 'Getafe', 'Peluquería Sol'], [32, 0, 'GETAFE', 'Peluquería Sol'], [33, 0, 'Palmas, Las', 'Bar Luna'], [34, 0, null, 'Bar Luna']]]);
  assert.deepEqual(todo.opciones.tipos, [{ valor: 'alarma', nombre: 'alarma', n: 3 }, { valor: 'Cámaras', nombre: 'Cámaras', n: 1 }]);
  const con = async (c) => (await inst(c)).instalaciones.map((i) => i.id);
  assert.deepEqual([await con('?tipos=camaras'), await con('?tipos=C%C3%A1maras,alarma'), await con('?clientes=2&tipos=alarma'), await con('?poblaciones='), await con('?q=peluqueria&poblaciones=getafe'), await con('?pagina=2')], [[33], [31, 32, 33, 34], [34], [34], [31, 32], []]);
  assert.deepEqual([await con('?customerId=2'), await con('?clienteTexto=SOL'), await con('?clientes=2&clienteTexto=sol'), await con('?poblacionTexto=palmas'), await con('?clienteTexto=')], [[33, 34], [31, 32], [31, 32, 33, 34], [33], [31, 32, 33, 34]]);
  const cruzado = await inst('?clientes=2&tipos=alarma');
  assert.deepEqual([corto(cruzado.opciones.clientes), corto(cruzado.opciones.tipos), corto(cruzado.opciones.poblaciones)], [{ 1: 2, 2: 1 }, { alarma: 1, 'Cámaras': 1 }, { '': 1 }]);
});

/** Con el reloj parado: el 10 de marzo de 2027 en Madrid, que en UTC todavía es 9. */
const el10 = (mas = {}) => buscarRevisiones(A, new Date('2027-03-09T23:30:00Z'), { orden: 'vence', pagina: 1, ...mas });
const alMediodia = (dia) => new Date(`${dia}T11:00:00Z`);

test('SCRUM-2198o O8 · cada revisión en su estado, y las vencidas incluyen a las que pasan del máximo', async () => {
  const base = T.maintenancePlan[0];
  const con = (id, dia, mas = {}) => ({ ...base, id, nextDueAt: alMediodia(dia), ...mas });
  const tope = (ultima, max) => ({ lastDoneOn: new Date(ultima), maxIntervalMonths: max });
  T.maintenancePlan = [
    con(1, '2027-03-09'), con(2, '2027-03-10'), con(3, '2027-04-09'), con(4, '2027-04-10'), con(5, '2020-01-01', { active: false, ...tope('2019-01-01', 12) }),
    con(6, '2027-01-08', tope('2026-01-09', 14)), // tope el 9 de marzo: ayer
    con(7, '2027-01-10', tope('2026-01-10', 14)), // tope hoy: vencida, y todavía no pasa
    con(8, '2027-06-01', tope('2026-01-09', 14)), // fecha a mano, más allá del tope, y el tope ya ha pasado
    con(9, '2027-06-02', tope('2026-06-10', 11)), // la fecha pasa del tope, pero el tope aún no ha llegado
  ];
  const r = await el10({ estado: ['pasa_del_maximo', 'vencida', 'a_punto', 'mas_adelante', 'en_pausa'] });
  assert.equal(r.hoy, '2027-03-10');
  assert.deepEqual(Object.fromEntries(r.revisiones.map((x) => [x.id, x.estado])), {
    1: 'vencida', 2: 'a_punto', 3: 'a_punto', 4: 'mas_adelante', 5: 'en_pausa', 6: 'pasa_del_maximo', 7: 'vencida', 8: 'pasa_del_maximo', 9: 'mas_adelante',
  });
  assert.deepEqual(corto(r.opciones.estado), {
    pasa_del_maximo: 2,
    vencida: 4,
    a_punto: 2,
    mas_adelante: 2,
    en_pausa: 1,
  });
  assert.deepEqual([ids(await el10({ estado: ['vencida'] })), ids(await el10({ estado: ['pasa_del_maximo'] })), (await el10()).total], [[6, 7, 1, 8], [6, 8], 8]);
});

test('SCRUM-2198o O9 · desde y hasta: los dos días entran, vale uno solo, y al revés o imposible es un 400', async () => {
  T.maintenancePlan = ['2027-03-01', '2027-03-02', '2027-03-31', '2027-04-01'].map((d, i) => ({ ...T.maintenancePlan[0], id: i + 1, nextDueAt: alMediodia(d) }));
  const con = async (c) => ids(await rev(c));
  assert.deepEqual([await con('?desde=2027-03-02&hasta=2027-03-31'), await con('?desde=2027-03-31'), await con('?hasta=2027-03-01'), await con('?desde=2027-03-02&hasta=2027-03-02')], [[2, 3], [3, 4], [1], [2]]);
  assert.equal((await rev('?desde=2027-03-31')).opciones.clientes[0].n, 2, 'las cuentas miran las fechas');
  for (const c of ['desde=2027-02-30', 'hasta=01/03/2027', 'desde=', 'desde=2027-03-02&hasta=2027-03-01', 'desde=2027-3-1']) {
    const r = await pedir(`/revisiones/buscar?${c}`);
    assert.deepEqual([r.status, r.cuerpo.error], [400, 'validation_error'], c);
  }
});

test('SCRUM-2198o O10 · lo escrito y lo marcado de un campo se suman; entre campos, se cumplen todos', async () => {
  const con = async (c) => ids(await rev(c));
  assert.deepEqual([await con('?clienteTexto=PELUQUERIA'), await con('?clienteTexto=lun%C3%A1'), await con('?poblacionTexto=getaf'), await con('?listaTexto=trimes'), await con('?tecnicoTexto=an')], [[41, 42], [44, 43], [41, 42], [42], [41]]);
  assert.deepEqual(await con('?clientes=2&clienteTexto=sol'), [41, 42, 44, 43], 'cualquiera de los dos');
  assert.deepEqual(await con('?tecnicos=0&tecnicoTexto=luis'), [41, 42]);
  assert.deepEqual([await con('?clienteTexto=sol&listaTexto=anual'), await con('?clienteTexto=sol&poblacionTexto=palmas'), await con('?clienteTexto=%20')], [[41], [], [41, 42, 44, 43]]);
  const r = await rev('?clienteTexto=sol&listaTexto=anual');
  assert.deepEqual([corto(r.opciones.clientes), corto(r.opciones.listas)], [{ 1: 1, 2: 2 }, { 21: 1, 22: 1 }], 'cada campo se cuenta sin lo suyo, tampoco lo escrito');
});
