// tests/scrum2198ar-servidor.test.mjs — SCRUM-2198ar
//
// LAS CUOTAS QUE TOCA FACTURAR, DE TODA LA EMPRESA: `GET /admin/maintenance/cuotas` por la ruta de `dist/`, sobre la base en memoria de
// `_banco-volver-a-facturar.mjs`. La regla de cada estado es la de `scrum2198an-factura-de-la-cuota`; aquí se comprueba que la lista diga
// LO MISMO que la ficha de cada instalación, y que no se deje ninguna ni enseñe las de otra empresa. El reloj está en el 28-dic-2026.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { AJENO, NEGOCIO, base, empezar } from './_banco-volver-a-facturar.mjs';
import { requiere, rutaDe } from './_banco-emision-con-estado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { abrirElCandado } from './_candado-de-la-cuota.mjs';

abrirElCandado();

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.get('/cuotas', soloConMantenimientos, requireRole('admin'),", a: "router.get('/cuotas', requireRole('admin'), soloConMantenimientos,", cae: 'SCRUM-2198ar S1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.get('/cuotas', soloConMantenimientos, requireRole('admin'),", a: "router.get('/cuotas', soloConMantenimientos,", cae: 'SCRUM-2198ar S1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '!desde || !hasta || desde <= hasta', a: 'true', cae: 'SCRUM-2198ar S1' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'zona), instalacionesParaFiltrar({ merchantId, parentId: null })', a: 'zona), instalacionesParaFiltrar({ parentId: null } as any)', cae: 'SCRUM-2198ar S2' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: "'toca', 'de_otro_ritmo', 'esperando_revision',", a: "'esperando_revision', 'de_otro_ritmo', 'toca',", cae: 'SCRUM-2198ar S3' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: 'if (!elegido && !cuota.faltaElPrimerDia) return null;', a: 'if (!elegido) return null;', cae: 'SCRUM-2198ar S3' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: "p.state === 'toca' && p !== elegido", a: "p.state === 'toca'", cae: 'SCRUM-2198ar S3' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: 'return ERROR_TIPO_IVA_NO_EMITIBLE;', a: 'return null;', cae: 'SCRUM-2198ar S3' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: 'exigirLineasFacturables(lineas); // el portón de quien emite, no otra cuenta', a: '', cae: 'SCRUM-2198ar S3' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: "c.billWhen === 'tras_revision'", a: "c.billWhen === 'al_acabar'", cae: 'SCRUM-2198ar S3' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: 'throw new Error(`cuotasPorFacturar: no entiende la condición de ${k}`);', a: 'return true;', cae: 'SCRUM-2198ar S5' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: 'if (!(k in f)) throw new Error(`cuotasPorFacturar: no se ha leído la columna ${k}`);', a: '', cae: 'SCRUM-2198ar S5' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: '(!desde || dia >= desde)', a: '(!desde || dia > desde)', cae: 'SCRUM-2198ar S6' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: '(!hasta || dia <= hasta)', a: '(!hasta || dia < hasta)', cae: 'SCRUM-2198ar S6' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: '(dia !== null && ', a: '(dia === null || ', cae: 'SCRUM-2198ar S6' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: 'ESTADO_DE_CUOTA.indexOf(a.estado) - ESTADO_DE_CUOTA.indexOf(b.estado) || ', a: '', cae: 'SCRUM-2198ar S7' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: 'DE_UNA_CUOTA.includes(dice.blockedBy) ? null : dice.blockedBy', a: 'dice.blockedBy', cae: 'SCRUM-2198ar S8' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: 'flatMap((id) => porPlan.get(id) ?? [])', a: 'flatMap((id) => (porPlan.has(id) ? deFuera : []))', cae: 'SCRUM-2198ar S9' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: 'if (e.status === 404) return null; throw e;', a: 'throw e;', cae: 'SCRUM-2198ar S10' },
  { fichero: 'src/modules/maintenance/domain/cuotasPorFacturar.ts', de: 'if (dice?.amount) return', a: 'if (dice) return', cae: 'SCRUM-2198ar S10' },
];

const HOY = '2026-12-28';
const V1 = '2026-12-01T10:00:00.000Z';
const APAGADA = 9197;
const d = (dia) => dia && new Date(`${dia}T00:00:00.000Z`);
const LINEAS = [{ concept: 'Mantenimiento', qty: 1, price: 100, tax: 0.21 }, { concept: 'Conexión', qty: 1, price: 50.125, tax: 0.21 }];

let srv;
test.before(async () => {
  const express = requiere('express');
  const app = express();
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: req.headers.rol || 'admin', merchantId: Number(req.headers.de) || NEGOCIO })); next(); });
  app.use('/m', requiere(rutaDe('dist/modules/maintenance/app/routes/maintenance.routes.js')).default);
  srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
});
test.after(() => new Promise((ok) => srv.close(ok)));
const pedir = (ruta, headers = {}) => new Promise((ok, ko) => {
  http.get({ host: '127.0.0.1', port: srv.address().port, path: `/m${ruta}`, agent: false, headers }, (res) => {
    let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(t) }));
  }).on('error', ko);
});
const lista = async (que = '', quien) => { const r = await pedir(`/cuotas${que}`, quien); assert.equal(r.status, 200, JSON.stringify(r.cuerpo)); return r.cuerpo; };
const ids = (r) => r.cuotas.map((c) => c.id);

let n;
/** Una instalación con su cuota. `planes`, `trabajos` y `fuera`, para las que se facturan tras la revisión. */
function instalacion({ nombre, cliente = 'Los Olivos', ciudad = 'Getafe', de = NEGOCIO, periodos = [], planes = [], trabajos = [], fuera = [], delCliente, ...cuota } = {}) {
  const id = ++n, T = base.tablas, customerId = delCliente ?? 50000 + id;
  if (!delCliente) T.customer.push({ id: customerId, merchantId: de, name: cliente, billingCity: ciudad });
  T.equipment.push({ id, merchantId: de, customerId, customerSiteId: null, parentId: null, name: nombre ?? `Central ${id}`, type: 'alarma', contractRef: `C-${id}`, customer: { name: cliente, billingCity: ciudad } });
  if (cuota.sinCuota) return id;
  const c = { lines: LINEAS, intervalMonths: 12, firstPeriodStart: '2026-01-01', billWhen: 'al_empezar', batteryIncluded: null, endsOn: null, ...cuota };
  T.maintenanceFee.push({ ...c, id: id + 1000, merchantId: de, equipmentId: id, firstPeriodStart: d(c.firstPeriodStart), endsOn: d(c.endsOn), updatedAt: new Date(V1) });
  periodos.forEach(([a, b, mas], i) => T.maintenanceFeePeriod.push({ id: id * 100 + i, merchantId: de, feeId: id + 1000, periodStart: d(a), periodEnd: d(b), invoiceId: null, closedAs: null, ...mas }));
  planes.forEach((cada, i) => T.maintenancePlan.push({
    id: id * 10 + i, merchantId: de, customerId, equipmentId: id, checklistId: 1, title: 'Revisión', intervalMonths: cada, maxIntervalMonths: null, lastDoneOn: null, nextDueAt: d('2027-03-01'), active: true, proposeQuote: false,
  }));
  trabajos.forEach(([tocaba, hecha, estado = 'terminado'], i) => T.job.push({
    id: id * 1000 + i, merchantId: de, customerId, maintenancePlanId: id * 10, status: estado, scheduledAt: null, maintenanceDueOn: d(tocaba), maintenanceCompletedOn: d(hecha), archivedAt: null, createdAt: d(tocaba),
  }));
  fuera.forEach((hecha, i) => T.customerEvent.push({
    id: id * 1000 + i, merchantId: de, customerId, type: 'revision_de_fuera', title: 'R', detail: null, createdAt: d(hecha),
    meta: { planId: id * 10, doneOn: hecha, how: 'paper', doneBy: { kind: 'owner', id: null, name: null }, claveEnvio: `k${id}`, antes: { lastDoneOn: null, nextDueAt: `${hecha}T10:00:00.000Z` }, despues: { nextDueAt: '2027-05-01T10:00:00.000Z' } },
  }));
  return id;
}
test.afterEach(() => mock.timers.reset());
test.beforeEach(() => {
  mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 28, 11) });
  empezar();
  n = 100;
  base.tablas.merchant.push({ ...base.tablas.merchant[0], id: APAGADA });
  for (const m of base.tablas.merchant) m.flags = m.id === APAGADA ? {} : { INVOICING_ES_ENABLED: true, MAINTENANCE_ENABLED: true };
});

test('SCRUM-2198ar S1 · apagado no existe, ni para quien no es admin; encendido, solo el admin; y un filtro mal escrito no se adivina', async () => {
  assert.deepEqual([(await pedir('/cuotas', { de: APAGADA })).status, (await pedir('/cuotas', { de: APAGADA, rol: 'tecnico' })).status], [404, 404]);
  assert.equal((await pedir('/cuotas', { rol: 'tecnico' })).status, 403);
  for (const mala of ['?estado=vencida', '?desde=2026-02-30', '?desde=2026-03-02&hasta=2026-03-01', '?listas=1', '?pagina=0', '?orden=precio']) assert.equal((await pedir('/cuotas' + mala)).status, 400, mala);
  assert.equal((await pedir('/cuotas?desde=2026-03-01&hasta=2026-03-01')).status, 200);
});

test('SCRUM-2198ar S2 · 🔴 solo las de la empresa, también si se pide la instalación o el cliente de otra', async () => {
  const mia = instalacion();
  const ajena = instalacion({ de: AJENO, cliente: 'De otra' });
  assert.deepEqual([ids(await lista()), ids(await lista('', { de: AJENO }))], [[mia], [ajena]]);
  assert.deepEqual([(await lista('?clientes=' + (50000 + ajena))).total, (await lista('?q=otra')).total], [0, 0]);
  // Una cuota de otra empresa que señale a una instalación de aquí (dato roto a propósito) no se cuela.
  const suelta = instalacion({ sinCuota: true });
  base.tablas.maintenanceFee.push({ ...base.tablas.maintenanceFee[1], id: 9999, equipmentId: suelta });
  assert.deepEqual(ids(await lista()), [mia]);
  // Ni una de aquí que señale a la de allí.
  base.tablas.maintenanceFee.push({ ...base.tablas.maintenanceFee[0], id: 9998, equipmentId: instalacion({ de: AJENO, sinCuota: true }) });
  assert.deepEqual(ids(await lista()), [mia]);
});

test('SCRUM-2198ar S3 · 🔴 de cada instalación sale UN periodo: el más atrasado de los que tocan, y si no toca ninguno, qué le pasa', async () => {
  const con = async (caso) => { empezarDeNuevo(); instalacion(caso); const c = (await lista()).cuotas[0]; return c ? [c.estado, c.state, c.periodStart, c.alsoDue] : null; };
  assert.deepEqual(await con({ firstPeriodStart: '2024-06-01' }), ['toca', 'toca', '2024-06-01', 2]);
  assert.deepEqual(await con({ firstPeriodStart: '2024-06-01', periodos: [['2024-06-01', '2025-05-31', { invoiceId: 5 }], ['2025-06-01', '2026-05-31', { closedAs: 'no_se_cobra' }]] }), ['toca', 'toca', '2026-06-01', 0]);
  assert.deepEqual(await con({ firstPeriodStart: '2027-05-01' }), ['aun_no', 'aun_no', '2027-05-01', 0]);
  assert.deepEqual(await con({ firstPeriodStart: null }), ['falta_algo', 'falta_primer_dia', null, 0]);
  assert.deepEqual(await con({ lines: [{ ...LINEAS[0], price: 0 }] }), ['falta_algo', 'factura_sin_lineas', '2026-01-01', 1]);
  assert.deepEqual(await con({ lines: [{ ...LINEAS[0], tax: 0.37 }] }), ['falta_algo', 'tipo_iva_no_emitible', '2026-01-01', 1]);
  assert.deepEqual(await con({ lines: [{ ...LINEAS[0], causa: 'isp' }] }), ['falta_algo', 'causa_linea_no_emitible', '2026-01-01', 1]);
  assert.deepEqual(await con({ billWhen: 'tras_revision', firstPeriodStart: '2025-01-01', planes: [12], trabajos: [['2026-02-01', '2026-02-10']] }), ['toca', 'toca', '2026-01-01', 0], 'la de 2025 espera, pero la de 2026 ya se puede facturar');
  assert.equal(await con({ endsOn: '2026-06-01', periodos: [['2026-01-01', '2026-12-31', { invoiceId: 5 }]] }), null, 'todo cobrado y de baja: no sale');
  assert.equal(await con({ sinCuota: true }), null);
});
function empezarDeNuevo() { for (const t of ['equipment', 'maintenanceFee', 'maintenanceFeePeriod', 'maintenancePlan', 'job', 'customerEvent']) base.tablas[t] = []; }

test('SCRUM-2198ar S4 · 🔴 dice lo mismo que la ficha de cada una: periodo, estado, día, importe y versión', async () => {
  for (const billWhen of ['al_empezar', 'al_acabar', 'tras_revision']) for (const intervalMonths of [1, 3, 12]) for (const firstPeriodStart of ['2024-01-31', '2026-01-01', '2026-12-30', '2027-03-01']) {
    for (const caso of [{}, { planes: [12] }, { planes: [12, 3], trabajos: [['2026-02-01', '2026-02-10'], ['2026-08-01', null, 'agendado']] }, { planes: [intervalMonths], fuera: ['2026-05-01'] }, { endsOn: '2026-06-30' }, { periodos: [['2025-01-01', '2025-06-14']] }]) {
      instalacion({ billWhen, intervalMonths, firstPeriodStart, ...caso });
    }
  }
  const r = await lista();
  const filas = new Map(r.cuotas.map((c) => [c.id, c]));
  const vistos = new Set();
  assert.ok(base.tablas.equipment.length > 200 && r.total <= r.porPagina * 2, 'CIEGO: pocas');
  for (const c of (await lista('?pagina=2')).cuotas) filas.set(c.id, c);
  assert.equal(filas.size, r.total);
  for (const { id } of base.tablas.equipment) {
    const f = (await pedir(`/instalaciones/${id}/cuota/periodos`)).cuerpo;
    const c = filas.get(id);
    const abiertos = f.periods.filter((p) => ['toca', 'de_otro_ritmo', 'esperando_revision', 'sin_plan_de_revision', 'aun_no'].includes(p.state));
    if (!c) { assert.deepEqual(abiertos, [], `la ${id} tiene algo pendiente y no sale`); continue; }
    const suyo = f.periods.find((p) => p.periodStart === c.periodStart && p.periodEnd === c.periodEnd);
    assert.deepEqual([c.state, c.dueOn, c.updatedAt, c.amount], [suyo.state, suyo.dueOn, f.updatedAt, { base: f.amount.base, vat: f.amount.vat, total: f.amount.total }], `la ${id}`);
    const tocan = f.periods.filter((p) => p.state === 'toca');
    if (tocan.length) assert.deepEqual([c.periodStart, c.alsoDue], [tocan[0].periodStart, tocan.length - 1], `la ${id}`);
    vistos.add(c.state);
  }
  assert.deepEqual([...vistos].sort(), ['aun_no', 'de_otro_ritmo', 'esperando_revision', 'sin_plan_de_revision', 'toca'], 'SUELO: la matriz pasa por todos los estados');
});

test('SCRUM-2198ar S5 · 🔴 las consultas no crecen con las instalaciones, y si la lectura de periodos pide algo que aquí no se ha leído, falla', async () => {
  let cuantas = 0;
  base.fallar = () => { cuantas += 1; return false; };
  const contar = async () => { cuantas = 0; await lista(); return cuantas; };
  for (let i = 0; i < 3; i++) instalacion({ billWhen: 'tras_revision', planes: [12] });
  const conTres = await contar();
  for (let i = 0; i < 60; i++) instalacion({ billWhen: 'tras_revision', planes: [12] });
  assert.equal(await contar(), conTres);
  assert.ok(conTres < 20, `${conTres} consultas`);

  // Con la lectura de verdad cambiada a mano: una condición nueva y una columna que no se pide.
  const modulo = requiere(rutaDe('dist/modules/maintenance/domain/periodosDeCuota.js'));
  const deVerdad = modulo.leerPeriodos;
  const callar = console.error; console.error = () => {};
  try {
    for (const where of [{ merchantId: { gt: 1 } }, { batteryIncluded: null }]) {
      modulo.leerPeriodos = (db, ...x) => db.maintenanceFee.findFirst({ where }).then(() => deVerdad(db, ...x));
      if (modulo.leerPeriodos === deVerdad) assert.fail('CIEGO: no se ha podido cambiar');
      assert.equal((await pedir('/cuotas')).status, 500, JSON.stringify(where));
    }
  } finally { modulo.leerPeriodos = deVerdad; console.error = callar; }
  assert.equal((await pedir('/cuotas')).status, 200, 'SUELO');
});

test('SCRUM-2198ar S6 · filtra por fechas (también solo «desde»), por estado, por lo escrito y por población', async () => {
  const [marzo, abril, sinDia, bar] = [
    instalacion({ firstPeriodStart: '2026-03-01' }), instalacion({ firstPeriodStart: '2026-04-01', ciudad: 'Leganés' }), instalacion({ firstPeriodStart: null }),
    instalacion({ firstPeriodStart: '2027-06-01', cliente: 'Bar Ñandú', ciudad: null }),
  ];
  const da = async (que) => ids(await lista(que)).sort((a, b) => a - b);
  assert.deepEqual(await da('?desde=2026-04-01'), [abril, bar]);
  assert.deepEqual(await da('?hasta=2026-03-01'), [marzo]);
  assert.deepEqual(await da('?desde=2026-03-01&hasta=2026-04-01'), [marzo, abril]);
  assert.deepEqual(await da('?estado=falta_algo,aun_no'), [sinDia, bar]);
  assert.deepEqual([await da('?q=nandu'), await da('?q=c-' + abril), await da('?poblaciones='), await da('?poblacionTexto=lega')], [[bar], [abril], [bar], [abril]]);
  const cuentas = (await lista('?estado=toca&q=olivos')).opciones.estado.map((o) => [o.valor, o.n]);
  assert.deepEqual(cuentas, [
    ['toca', 2],
    ['falta_algo', 1],
    ['esperando_revision', 0],
    ['aun_no', 0],
  ], 'cada filtro cuenta con los demás, no consigo mismo');
});

test('SCRUM-2198ar S7 · primero lo que toca, y de eso lo más atrasado; o por cliente; de 200 en 200', async () => {
  const [luego, sinDia, antes, medio] = [
    instalacion({ firstPeriodStart: '2027-06-01', cliente: 'Ábaco' }), instalacion({ firstPeriodStart: null }), instalacion({ firstPeriodStart: '2025-02-01', cliente: 'Zeta' }), instalacion({ firstPeriodStart: '2026-02-01', cliente: 'Eñe' }),
  ];
  assert.deepEqual(ids(await lista()), [antes, medio, sinDia, luego]);
  assert.deepEqual(ids(await lista('?orden=cliente')), [luego, medio, sinDia, antes]);
  for (let i = 0; i < 200; i++) instalacion({ firstPeriodStart: '2026-05-01' });
  const [una, dos, tres] = [await lista(), await lista('?pagina=2'), await lista('?pagina=3')];
  assert.deepEqual([una.total, una.cuotas.length, dos.cuotas.length, tres.cuotas.length, new Set([...ids(una), ...ids(dos)]).size], [204, 200, 4, 0, 204]);
});

test('SCRUM-2198ar S8 · dice si la empresa no puede facturar, y no lo confunde con lo que le pasa a una cuota', async () => {
  instalacion({ firstPeriodStart: null });
  assert.deepEqual([(await lista()).blockedBy, (await lista()).currency], [null, 'EUR']);
  const empresa = base.tablas.merchant.find((m) => m.id === NEGOCIO);
  empresa.flags = { MAINTENANCE_ENABLED: true };
  assert.equal((await lista()).blockedBy, 'facturacion_no_disponible');
  empresa.flags = { INVOICING_ES_ENABLED: true, MAINTENANCE_ENABLED: true };
  empresa.llevaLibrosPorSii = true;
  assert.equal((await lista()).blockedBy, 'sii_declarado');
  assert.equal(base.tablas.invoice.length + base.tablas.maintenanceFeePeriod.length + base.tablas.auditLog.length, 0, 'solo lee');
  assert.equal((await lista()).hoy, HOY);
});

test('SCRUM-2198ar S9 · 🔴 con todas las instalaciones del mismo cliente, cada una mira solo sus revisiones de fuera, y sale lo mismo', async () => {
  const primera = instalacion({ billWhen: 'tras_revision', planes: [12], fuera: ['2026-05-01'] });
  const deUno = { delCliente: 50000 + primera, billWhen: 'tras_revision', planes: [12] };
  for (let i = 0; i < 20; i++) instalacion({ ...deUno, fuera: i % 2 ? ['2026-05-01'] : [] });
  const modulo = requiere(rutaDe('dist/modules/maintenance/domain/periodosDeCuota.js'));
  const deVerdad = modulo.leerPeriodos;
  const miradas = [];
  modulo.leerPeriodos = (db, ...x) => {
    if (!db.customerEvent?.findMany || db === requiere(rutaDe('dist/core/db/prisma.js')).prisma) return deVerdad(db, ...x);
    const customerEvent = { findMany: async (que) => { const filas = await db.customerEvent.findMany(que); miradas.push(filas.length); return filas; } };
    return deVerdad({ ...db, customerEvent }, ...x);
  };
  let r;
  try { r = await lista(); } finally { modulo.leerPeriodos = deVerdad; }
  assert.equal(miradas.length, 21, 'CIEGO');
  assert.equal(miradas.reduce((a, b) => a + b, 0), 11, 'tantas como hay, y no por cada instalación');
  assert.deepEqual(r.opciones.estado.map((o) => o.n), [11, 0, 10, 0]);
  for (const c of r.cuotas) {
    const suyo = (await pedir(`/instalaciones/${c.id}/cuota/periodos`)).cuerpo.periods.find((p) => p.periodStart === c.periodStart);
    assert.deepEqual([c.state, c.dueOn], [suyo.state, suyo.dueOn]);
  }
});

test('SCRUM-2198ar S10 · 🔴 si borran una instalación, o su cuota, mientras se lee la lista, sale igual y dice lo de la empresa', async () => {
  const modulo = requiere(rutaDe('dist/modules/invoicing/domain/facturaDeLaCuota.js'));
  const deVerdad = modulo.loQueTocaFacturar;
  base.tablas.merchant.find((m) => m.id === NEGOCIO).flags = { MAINTENANCE_ENABLED: true };
  const [una, otra] = [instalacion(), instalacion()];
  for (const que of ['equipment', 'maintenanceFee']) {
    const antes = base.tablas[que];
    modulo.loQueTocaFacturar = (...x) => { base.tablas[que] = antes.filter((f) => (que === 'equipment' ? f.id : f.equipmentId) !== una); return deVerdad(...x); };
    try {
      const r = await lista();
      assert.deepEqual([ids(r), r.blockedBy, r.currency], [[una, otra], 'facturacion_no_disponible', 'EUR'], que);
    } finally { modulo.loQueTocaFacturar = deVerdad; base.tablas[que] = antes; }
  }
});
