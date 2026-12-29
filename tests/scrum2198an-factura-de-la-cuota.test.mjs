// tests/scrum2198an-factura-de-la-cuota.test.mjs — SCRUM-2198an
//
// LA FACTURA DE UNA CUOTA DE MANTENIMIENTO: qué periodo toca, que salga una y con lo que se veía, y que anularla lo suelte.
//
// Las rutas de `dist/` sobre la base en memoria con estado que DESHACE la transacción que falla (`_banco-volver-a-facturar.mjs`). El reloj
// está parado en el 28-dic-2026. Dos a la vez y las esperas las decide el motor: `scrum2198an-postgres.test.mjs`.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { AJENO, CLIENTE, NEGOCIO, base, empezar, pedir } from './_banco-volver-a-facturar.mjs';
import { requiere, rutaDe } from './_banco-emision-con-estado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { abrirElCandado } from './_candado-de-la-cuota.mjs';

abrirElCandado();

const { conceptoConPeriodo, leerPeriodos } = requiere(rutaDe('dist/modules/maintenance/domain/periodosDeCuota.js'));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'periodStart: sumarMeses(desde, meses * n), periodEnd: masDias(sumarMeses(desde, meses * (n + 1)), -1)', a: 'periodStart: sumarMeses(desde, meses * n), periodEnd: masDias(sumarMeses(sumarMeses(desde, meses * n), meses), -1)', cae: 'SCRUM-2198an A1' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'escrito(masDias(p.periodEnd, 1))', a: 'escrito(p.periodEnd)', cae: 'SCRUM-2198an A2' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'masDias(p.periodStart, -DIAS_ANTES_DE_EMPEZAR)', a: 'p.periodStart', cae: 'SCRUM-2198an A3' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: "'al_acabar' ? masDias(p.periodEnd, 1)", a: "'al_acabar' ? p.periodEnd", cae: 'SCRUM-2198an A3' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'if (cuota.endsOn && p.periodStart > cuota.endsOn)', a: 'if (false)', cae: 'SCRUM-2198an A3' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'dentro(r.hecha) || dentro(r.tocaba)', a: 'dentro(r.hecha)', cae: 'SCRUM-2198an A4' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'candidatos.filter((p) => p.intervalMonths === cuenta)', a: 'candidatos', cae: 'SCRUM-2198an A4' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: '(await historialDelPlan(db, merchantId, id, zona))?.done ?? []', a: '((await historialDelPlan(db, merchantId, id, zona))?.done ?? []).filter((h) => h.signed)', cae: 'SCRUM-2198an A4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/instalaciones/:id/cuota/facturar', soloConMantenimientos, requireRole('admin'),", a: "router.post('/instalaciones/:id/cuota/facturar', soloConMantenimientos,", cae: 'SCRUM-2198an B1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.get('/instalaciones/:id/cuota/periodos', soloConMantenimientos, requireRole('admin'),", a: "router.get('/instalaciones/:id/cuota/periodos', requireRole('admin'), soloConMantenimientos,", cae: 'SCRUM-2198an B1' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: 'where: { id: equipmentId, merchantId, parentId: null }', a: 'where: { id: equipmentId, parentId: null }', cae: 'SCRUM-2198an B1' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: 'if (!(await tomarPeriodo(tx, merchantId, feeId, periodo, inv.id)))', a: 'if (false)', cae: 'SCRUM-2198an B2' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: 'dueDate: vencimientoDeLaSuelta(undefined, new Date()),', a: '', cae: 'SCRUM-2198an B2' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: ' || importeDe(cuota.lines).total !== visto.total', a: '', cae: 'SCRUM-2198an B3' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: ' || cuota.updatedAt !== new Date(visto.updatedAt).toISOString()', a: '', cae: 'SCRUM-2198an B3' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: "if (periodo.state !== 'toca')", a: 'if (false)', cae: 'SCRUM-2198an B3' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: "if (getEmissionMode(empresa) === 'receipt')", a: 'if (false)', cae: 'SCRUM-2198an B4' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: 'exigirTiposDeIvaEmitibles(cuota.lines as Linea[]);', a: '', cae: 'SCRUM-2198an B4' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: 'if ((cuota.lines as Array<{ causa?: unknown }>).some((l) => l.causa != null))', a: 'if (false)', cae: 'SCRUM-2198an B4' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'where: { merchantId, ...suya, invoiceId: null }, data: { closedAs }', a: 'where: { merchantId, ...suya }, data: { closedAs }', cae: 'SCRUM-2198an C1' },
  { fichero: 'src/modules/jobs/domain/soltarLoFacturado.ts', de: '...(await soltarPeriodosDeCuota(tx, merchantId, invoiceId)),', a: '', cae: 'SCRUM-2198an C2' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: "updateMany({ where: { merchantId, invoiceId }, data: { invoiceId: null } })", a: "updateMany({ where: { invoiceId }, data: { invoiceId: null } })", cae: 'SCRUM-2198an C2' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'for (const p of seQuedan) await conFila(tx, merchantId, feeId, p);', a: '', cae: 'SCRUM-2198an D1' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'if (elPedido < desde) {', a: 'if (false) {', cae: 'SCRUM-2198an D1' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: ' || filas.some((f) => deFecha(f.periodStart) < primero)', a: '', cae: 'SCRUM-2198an D2' },
  { fichero: 'src/modules/maintenance/domain/cuotaDeInstalacion.ts', de: 'if (!r.conHistoria && c.firstPeriodStart', a: 'if (c.firstPeriodStart', cae: 'SCRUM-2198an D2' },
  { fichero: 'src/modules/system/customerAdmin.ts', de: 'throw new InstalacionConFacturas();', a: 'void 0;', cae: 'SCRUM-2198an D3' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: 'dueOn: diaNaturalEn(new Date(f.apunte.antes.nextDueAt), zona)', a: 'dueOn: null', cae: 'SCRUM-2198an A5' },
  { fichero: 'src/modules/maintenance/domain/revisionDeFuera.ts', de: 'dueOn: diaNaturalEn(new Date(f.apunte.antes.nextDueAt), zona)', a: 'dueOn: f.apunte.antes.nextDueAt.slice(0, 10)', cae: 'SCRUM-2198an A5' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'candidatos.some((p) => p.intervalMonths === cadaCuanto) ? cadaCuanto : ', a: '', cae: 'SCRUM-2198an A6' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'mes(masDias(p.periodEnd, 1)) - mes(p.periodStart) === intervalMonths', a: 'periodoNumero(p.periodStart, intervalMonths, 0).periodEnd === p.periodEnd', cae: 'SCRUM-2198an A7' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: "if (!esDeEsteRitmo(p, cuota.intervalMonths)) return sinDia('de_otro_ritmo');", a: '', cae: 'SCRUM-2198an D4' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: 'payMethods: formasDePagoACongelar({ presupuesto: null, merchant: empresa, importe: Number(total), moneda: currency }) ?? undefined,', a: '', cae: 'SCRUM-2198an B6' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: "currency: empresa.defaultCurrency || 'EUR'", a: "currency: 'EUR'", cae: 'SCRUM-2198an B6' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: '(await sellarTrasEmision(factura, empresa, prisma)).estado === SELLADO_HECHO', a: 'Boolean(SELLADO_HECHO && sellarTrasEmision)', cae: 'SCRUM-2198an B6' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: 'zona: zonaAlPintar(empresa)', a: "zona: zonaAlPintar && 'UTC'", cae: 'SCRUM-2198an B7' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'elMayor([hoy, ...cogidas.map((f) => deFecha(f.periodStart))])', a: 'hoy', cae: 'SCRUM-2198an D7' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: '...suyos.map((p) => p.periodEnd), ...finDeLoCogido]', a: '...suyos.map((p) => p.periodEnd)]', cae: 'SCRUM-2198an D7' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: '.filter((p) => !antes.endsOn || p.periodStart <= antes.endsOn)', a: '', cae: 'SCRUM-2198an D7' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'await quitar(filas.filter((f) => deFecha(f.periodStart) >= corte));', a: '', cae: 'SCRUM-2198an D7' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'if (cogidoHasta !== null && elPedido <= cogidoHasta)', a: 'if (false)', cae: 'SCRUM-2198an D5' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'if (partido) return { noAntesDe: masDias(partido.periodEnd, 1) };', a: '', cae: 'SCRUM-2198an D5' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'const corte = elPedido < desde ? elPedido : desde;', a: 'const corte = desde;', cae: 'SCRUM-2198an D5' },
  { fichero: 'src/modules/maintenance/domain/periodosDeCuota.ts', de: 'conHistoria: seQuedan.length > 0 || filas.some((f) => deFecha(f.periodStart) < corte) };', a: 'conHistoria };', cae: 'SCRUM-2198an D6' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'await conLaCuotaSujeta(tx, merchantId, [cuota.id], async (tx: Prisma.TransactionClient) => {', a: 'await ((_t: unknown, _m: number, _c: number[], hacer: (t: Prisma.TransactionClient) => Promise<void>) => hacer(tx))(tx, merchantId, [cuota.id], async (tx: Prisma.TransactionClient) => {', cae: 'SCRUM-2198an E1' },
];

const HOY = '2026-12-28', INST = 31, DET = 32, INST_AJENA = 33;
const d = (dia) => new Date(`${dia}T00:00:00.000Z`);
const de = (f) => f.toISOString().slice(0, 10);
const LINEAS = [{ concept: 'Mantenimiento de la alarma', qty: 1, price: 100, tax: 0.21 }, { concept: 'Conexión con la central', qty: 1, price: 50.125, tax: 0.21 }];
const V1 = '2026-12-01T10:00:00.000Z';

test.afterEach(() => mock.timers.reset());
test.beforeEach(() => {
  mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 28, 11) });
  empezar();
  for (const m of base.tablas.merchant) m.flags = { INVOICING_ES_ENABLED: true, MAINTENANCE_ENABLED: true };
  const eq = (id, merchantId, parentId = null) => ({ id, merchantId, customerId: CLIENTE, parentId, name: `Nº ${id}`, type: 'alarma' });
  base.tablas.equipment.push(eq(INST, NEGOCIO), eq(DET, NEGOCIO, INST), eq(INST_AJENA, AJENO));
});
/** La cuota de la instalación, ya guardada. */
function cuota(extra = {}) {
  const c = { id: 70, merchantId: NEGOCIO, equipmentId: INST, lines: LINEAS, intervalMonths: 12, firstPeriodStart: '2026-01-01', billWhen: 'al_empezar', batteryIncluded: null, endsOn: null, ...extra };
  base.tablas.maintenanceFee.push({ ...c, firstPeriodStart: c.firstPeriodStart && d(c.firstPeriodStart), endsOn: c.endsOn && d(c.endsOn), updatedAt: new Date(V1) });
}
const RUTA = 'maintenance/app/routes/maintenance', FAC = 'system/app/routes/invoicesAdmin';
const DE = (id = INST) => ({ params: { id: String(id) } });
const ver = (id, o) => pedir(RUTA, 'get', '/instalaciones/:id/cuota/periodos', { ...DE(id), ...o });
const emitir = (body, o) => pedir(RUTA, 'post', '/instalaciones/:id/cuota/facturar', { ...DE(), body, ...o });
const cerrar = (body) => pedir(RUTA, 'put', '/instalaciones/:id/cuota/periodos', { ...DE(), body });
const guardar = (body) => pedir(RUTA, 'put', '/instalaciones/:id/cuota', { ...DE(), body });
const P = (periodStart, periodEnd) => ({ periodStart, periodEnd });
const DE_2026 = P('2026-01-01', '2026-12-31'), DE_2027 = P('2027-01-01', '2027-12-31');
const VISTO = { ...DE_2026, total: '181.66', updatedAt: V1 };
const facturas = () => base.tablas.invoice;
const filas = () => base.tablas.maintenanceFeePeriod.map((f) => [de(f.periodStart), de(f.periodEnd), f.invoiceId ?? null, f.closedAs ?? null]).sort();
const estados = (r) => r.cuerpo.periods.map((p) => [p.periodStart, p.state]);
const es = (r, estado, que) => { assert.equal(r.estado, estado, `${que ?? ''} ${JSON.stringify(r.cuerpo)}`); return r.cuerpo; };

/** Los periodos de una cuota a día `hoy`, sin nada facturado, por la misma lectura que usan las rutas. */
async function periodosA(hoy, { firstPeriodStart, endsOn = null, filas = [], ...c }) {
  mock.timers.setTime(d(hoy).getTime());
  const db = {
    maintenanceFee: { findFirst: async () => ({ id: 1, lines: [], updatedAt: new Date(0), billWhen: 'al_empezar', ...c, firstPeriodStart: firstPeriodStart && d(firstPeriodStart), endsOn: endsOn && d(endsOn) }) },
    maintenanceFeePeriod: { findMany: async () => filas },
  };
  return (await leerPeriodos(db, NEGOCIO, INST, 'Europe/Madrid')).periodos;
}

// ── A · QUÉ PERIODO Y CUÁNDO ─────────────────────────────────────────────────────────────────────────

test('SCRUM-2198an A1 · los periodos van seguidos, sin huecos ni días repetidos, también a fin de mes y en bisiesto', async () => {
  const varios = async (firstPeriodStart, intervalMonths, n) => (await periodosA('2060-01-01', { firstPeriodStart, intervalMonths })).slice(0, n).map((p) => [p.periodStart, p.periodEnd]);
  assert.deepEqual(await varios('2026-01-01', 12, 2), [['2026-01-01', '2026-12-31'], ['2027-01-01', '2027-12-31']]);
  assert.deepEqual(await varios('2026-01-31', 1, 4), [['2026-01-31', '2026-02-27'], ['2026-02-28', '2026-03-30'], ['2026-03-31', '2026-04-29'], ['2026-04-30', '2026-05-30']], 'después de febrero vuelve al 31');
  assert.deepEqual((await varios('2028-02-29', 12, 5)).map(([a]) => a), ['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
  assert.deepEqual(await varios('2026-11-30', 3, 3), [['2026-11-30', '2027-02-27'], ['2027-02-28', '2027-05-29'], ['2027-05-30', '2027-08-29']]);
  for (const desde of ['2024-01-31', '2024-02-29', '2025-08-30', '2026-12-31']) for (const meses of [1, 2, 3, 6, 12, 60]) {
    const todos = await varios(desde, meses);
    assert.ok(todos.length > 5 && todos[0][0] === desde, `CIEGO: ${desde} cada ${meses}`);
    for (let n = 1; n < todos.length; n++) assert.equal(d(todos[n][0]) - d(todos[n - 1][1]), 86_400_000, `${desde} cada ${meses}, el ${n}`);
  }
});

test('SCRUM-2198an A2 · la línea dice el periodo, del mismo día al mismo día', async () => {
  const casos = [
    ['2026-07-01', 12, 0, 'Conexión, periodo del 01/07/2026 al 01/07/2027'],
    ['2028-02-29', 12, 0, 'Conexión, periodo del 29/02/2028 al 28/02/2029'],
    ['2027-02-28', 12, 0, 'Conexión, periodo del 28/02/2027 al 28/02/2028'],
    ['2026-01-31', 1, 0, 'Conexión, periodo del 31/01/2026 al 28/02/2026'],
    ['2026-01-31', 1, 1, 'Conexión, periodo del 28/02/2026 al 31/03/2026'],
    ['2026-11-15', 3, 0, 'Conexión, periodo del 15/11/2026 al 15/02/2027'],
  ];
  for (const [firstPeriodStart, intervalMonths, n, dice] of casos) assert.equal(conceptoConPeriodo('Conexión', (await periodosA('2030-01-01', { firstPeriodStart, intervalMonths }))[n]), dice);
  assert.equal(conceptoConPeriodo('Conexión \nCon tarjeta de datos', { periodStart: '2026-07-01', periodEnd: '2027-06-30' }), 'Conexión, periodo del 01/07/2026 al 01/07/2027\nCon tarjeta de datos', 'el periodo va en el título, no detrás de la descripción');
});

test('SCRUM-2198an A3 · cuándo toca: al empezar, desde siete días antes; al acabar, al día siguiente; y después de la baja, nunca', async () => {
  const ve = async (extra, hoy) => (await periodosA(hoy, { intervalMonths: 12, firstPeriodStart: '2026-01-10', ...extra })).map((p) => [p.periodStart, p.state, p.dueOn]);
  assert.deepEqual(await ve({}, '2026-01-02'), [['2026-01-10', 'aun_no', '2026-01-03']]);
  assert.deepEqual(await ve({}, '2026-01-03'), [['2026-01-10', 'toca', '2026-01-03']]);
  assert.deepEqual(await ve({}, '2027-01-03'), [['2026-01-10', 'toca', '2026-01-03'], ['2027-01-10', 'toca', '2027-01-03']]);
  assert.deepEqual((await ve({ billWhen: 'al_acabar' }, '2027-01-09'))[0], ['2026-01-10', 'aun_no', '2027-01-10']);
  assert.deepEqual((await ve({ billWhen: 'al_acabar' }, '2027-01-10'))[0], ['2026-01-10', 'toca', '2027-01-10']);
  assert.deepEqual((await ve({ endsOn: '2027-01-10' }, '2027-06-01')).map((x) => x[1]), ['toca', 'toca', 'baja'], 'el que empieza el último día con contrato sí se cobra');
  assert.deepEqual((await ve({ endsOn: '2027-01-09' }, '2027-06-01')).map((x) => x[1]), ['toca', 'baja', 'baja']);
  assert.deepEqual(await ve({ firstPeriodStart: null }, '2027-06-01'), []);
});

test('SCRUM-2198an A4 · tras la revisión: cuenta la del plan más largo, hecha en el periodo o la que tocaba en él; sin ella, espera', async () => {
  cuota({ billWhen: 'tras_revision', firstPeriodStart: '2025-01-01' });
  assert.deepEqual(estados(await ver()), [['2025-01-01', 'sin_plan_de_revision'], ['2026-01-01', 'sin_plan_de_revision'], ['2027-01-01', 'sin_plan_de_revision']]);
  const plan = (id, intervalMonths, extra) => ({ id, merchantId: NEGOCIO, customerId: CLIENTE, equipmentId: INST, intervalMonths, active: true, lastDoneOn: null, proposeQuote: false, ...extra });
  const visita = (id, maintenancePlanId, tocaba, hecha, merchantId = NEGOCIO) => ({ id, merchantId, maintenancePlanId, maintenanceDueOn: d(tocaba), maintenanceCompletedOn: hecha && d(hecha) });
  base.tablas.maintenancePlan.push(plan(1, 12), plan(2, 3, { lastDoneOn: d('2026-12-01') }), plan(3, 24, { active: false, lastDoneOn: d('2026-05-05') }));
  base.tablas.job.push(visita(1, 1, '2025-11-10', null), visita(2, 1, '2026-11-10', '2026-11-12', AJENO), visita(3, 2, '2026-03-01', '2026-03-01'));
  assert.deepEqual(estados(await ver()).map((x) => x[1]), ['esperando_revision', 'esperando_revision', 'esperando_revision'], 'ni la trimestral, ni la pausada, ni la de otra empresa');
  es(await emitir(VISTO), 409);
  // La que tocaba en noviembre de 2025 se hace el 20-dic-2026: cuenta para el año en que tocaba y para el año en que se hizo.
  base.tablas.job[0].maintenanceCompletedOn = d('2026-12-20');
  const { periods } = (await ver()).cuerpo;
  assert.deepEqual(periods.map((p) => [p.state, p.dueOn, p.sortOn]), [['toca', '2026-12-20', '2026-12-27'], ['toca', '2026-12-20', '2026-12-27'], ['esperando_revision', null, null]]);

  // Una hecha a distancia o en papel también cuenta, aunque después haya otra; una deshecha, no (SCRUM-2198am).
  const deFuera = (id, doneOn, mas) => ({ id, merchantId: NEGOCIO, customerId: CLIENTE, type: 'revision_de_fuera', title: 'Revisión', detail: null, createdAt: new Date(), meta: { planId: 1, doneOn, how: 'paper', doneBy: { kind: 'owner', id: null, name: null }, claveEnvio: String(id), antes: { lastDoneOn: null, nextDueAt: V1 }, despues: { nextDueAt: V1 }, ...mas } });
  Object.assign(base.tablas.job[0], { maintenanceDueOn: d('2026-12-20') });
  base.tablas.customerEvent.push(deFuera(1, '2025-06-01', { deshecha: { el: V1, por: null } }));
  assert.deepEqual(estados(await ver()).map((x) => x[1]), ['esperando_revision', 'toca', 'esperando_revision']);
  base.tablas.customerEvent.push(deFuera(2, '2025-06-02'));
  assert.deepEqual(estados(await ver()).map((x) => x[1]), ['toca', 'toca', 'esperando_revision']);
});

test('SCRUM-2198an A5 · tras la revisión: una de fuera hecha tarde cuenta también para el periodo en que tocaba, como la firmada', async () => {
  cuota({ billWhen: 'tras_revision', firstPeriodStart: '2025-01-01' });
  base.tablas.maintenancePlan.push({ id: 1, merchantId: NEGOCIO, customerId: CLIENTE, equipmentId: INST, intervalMonths: 12, active: true, lastDoneOn: d('2026-01-15'), nextDueAt: new Date(V1), proposeQuote: false });
  const apuntada = (nextDueAt) => { base.tablas.customerEvent = [{ id: 1, merchantId: NEGOCIO, customerId: CLIENTE, type: 'revision_de_fuera', title: 'Revisión', detail: null, createdAt: new Date(), meta: { planId: 1, doneOn: '2026-01-15', how: 'remote', doneBy: { kind: 'owner', id: null, name: null }, claveEnvio: 'a', antes: { lastDoneOn: null, nextDueAt }, despues: { nextDueAt: V1 } } }]; };
  apuntada('2025-11-10T11:00:00.000Z');
  assert.deepEqual(estados(await ver()).map((x) => x[1]), ['toca', 'toca', 'esperando_revision']);
  // El día que tocaba se lee en la hora de la empresa: esto ya es 1 de enero de 2025 en Madrid.
  apuntada('2024-12-31T23:30:00.000Z');
  assert.equal(estados(await ver())[0][1], 'toca');
  apuntada('2026-01-15T11:00:00.000Z');
  assert.equal(estados(await ver())[0][1], 'esperando_revision', 'SUELO: si tocaba en 2026, la de 2025 sigue sin hacer');
});

test('SCRUM-2198an A6 · tras la revisión, con dos planes: cuenta el que va al ritmo de la cuota, y si no lo hay el más largo', async () => {
  cuota({ billWhen: 'tras_revision', intervalMonths: 3, firstPeriodStart: '2026-01-01' });
  const plan = (id, intervalMonths) => ({ id, merchantId: NEGOCIO, customerId: CLIENTE, equipmentId: INST, intervalMonths, active: true, lastDoneOn: null, proposeQuote: false });
  const visita = (id, maintenancePlanId, dia) => ({ id, merchantId: NEGOCIO, maintenancePlanId, maintenanceDueOn: d(dia), maintenanceCompletedOn: d(dia) });
  base.tablas.maintenancePlan.push(plan(1, 12), plan(2, 3));
  base.tablas.job.push(visita(1, 1, '2026-05-05'), visita(2, 2, '2026-02-10'), visita(3, 2, '2026-08-10'), visita(4, 2, '2026-11-10'));
  assert.deepEqual(estados(await ver()).map((x) => x[1]), ['toca', 'esperando_revision', 'toca', 'toca', 'esperando_revision']);
  base.tablas.maintenancePlan[1].intervalMonths = 1;
  assert.deepEqual(estados(await ver()).map((x) => x[1]), ['esperando_revision', 'toca', 'esperando_revision', 'esperando_revision', 'esperando_revision'], 'sin uno trimestral, la anual');
});

test('SCRUM-2198an A7 · un periodo es «de otro ritmo» por sus meses, no por sus días: 31, febrero y bisiesto', async () => {
  let vistos = 0;
  for (const desde of ['2024-01-31', '2024-02-29', '2023-08-30', '2026-12-31', '2027-02-28', '2025-07-01']) for (const meses of [1, 2, 3, 6, 12, 24]) {
    const suyos = await periodosA('2032-01-01', { firstPeriodStart: desde, intervalMonths: meses });
    const filas = suyos.map((p) => ({ periodStart: d(p.periodStart), periodEnd: d(p.periodEnd), invoiceId: null, closedAs: null }));
    for (const ahora of [1, 2, 3, 6, 12, 24]) {
      const { length } = (await periodosA('2032-01-01', { firstPeriodStart: '2040-01-01', intervalMonths: ahora, filas })).filter((p) => p.periodStart < '2040-01-01' && (p.state === 'de_otro_ritmo') !== (ahora !== meses));
      assert.equal(length, 0, `desde ${desde}, de cada ${meses} a cada ${ahora}`);
      vistos += filas.length;
    }
  }
  assert.ok(vistos > 1000, '🔴 CIEGO');
});

// ── B · EMITIR ───────────────────────────────────────────────────────────────────────────────────────

test('SCRUM-2198an B1 · apagado no existe para nadie, encendido es solo del jefe, y la de otra empresa no existe', async () => {
  cuota();
  const router = requiere(rutaDe(`dist/modules/${RUTA}.routes.js`)).default;
  const contesta = async (metodo, ruta, rol) => {
    const capa = router.stack.find((l) => l.route?.path === ruta && l.route.methods[metodo]);
    let salida = null;
    const res = { statusCode: 200, status(n) { this.statusCode = n; return this; }, json(j) { salida = [this.statusCode, j.error]; return this; }, setHeader() { return this; } };
    for (const l of capa.route.stack) { let sigue = false; await l.handle(reqDeSesion({ rol, merchantId: NEGOCIO, params: { id: String(INST) }, query: {}, body: VISTO, headers: {} }), res, () => { sigue = true; }); if (!sigue || salida) break; }
    return salida;
  };
  const TRES = [['get', '/instalaciones/:id/cuota/periodos'], ['put', '/instalaciones/:id/cuota/periodos'], ['post', '/instalaciones/:id/cuota/facturar']];
  for (const [metodo, ruta] of TRES) assert.deepEqual(await contesta(metodo, ruta, 'tecnico'), [403, 'forbidden'], ruta);
  base.tablas.merchant[0].flags = { INVOICING_ES_ENABLED: true };
  for (const [metodo, ruta] of TRES) for (const rol of ['admin', 'tecnico']) assert.deepEqual(await contesta(metodo, ruta, rol), [404, 'not_found'], `${ruta} ${rol}`);
  base.tablas.merchant[0].flags = { INVOICING_ES_ENABLED: true, MAINTENANCE_ENABLED: true };
  for (const id of [INST_AJENA, DET, 999]) { es(await ver(id), 404); es(await emitir(VISTO, DE(id)), 404); }
  es(await emitir(VISTO, { merchantId: AJENO }), 404, 'la empresa de al lado, con el número de ésta');
  assert.equal(facturas().length, 0);
});

test('SCRUM-2198an B2 · 🔴 sale UNA factura con lo que se veía, el periodo queda cogido, y repetirlo dice cuál es', async () => {
  cuota();
  const antes = es(await ver(), 200);
  assert.deepEqual([antes.blockedBy, antes.amount, antes.updatedAt], [null, { base: '150.13', vat: '31.53', total: '181.66', currency: 'EUR' }, V1]);
  assert.deepEqual(antes.periods.map((p) => [p.periodStart, p.state]), [['2026-01-01', 'toca'], ['2027-01-01', 'toca']], 'el de enero toca desde el 25 de diciembre');
  const r = es(await emitir(VISTO), 201);
  const [f] = facturas();
  assert.deepEqual([facturas().length, r.factura.id, r.factura.total, f.number, f.type, f.status, f.customerId, f.quoteId, f.chargeId], [1, f.id, '181.66', 'F260001', 'F1', 'pending', CLIENTE, null, null]);
  assert.deepEqual(f.lines, [
    { concept: 'Mantenimiento de la alarma, periodo del 01/01/2026 al 01/01/2027', qty: 1, price: 100, tax: 0.21 },
    { concept: 'Conexión con la central, periodo del 01/01/2026 al 01/01/2027', qty: 1, price: 50.125, tax: 0.21 },
  ]);
  assert.equal(de(f.dueDate), '2027-01-27', 'el vencimiento de la factura suelta: treinta días');
  assert.equal(base.tablas.auditLog.find((a) => a.action === 'factura_emitida').meta.camino, 'C7-mantenimiento');
  assert.deepEqual(filas(), [['2026-01-01', '2026-12-31', f.id, null]]);
  assert.equal(globalThis.__waDryRunOutbox.length, 0, 'no avisa a nadie');

  const otra = es(await emitir(VISTO), 409);
  assert.deepEqual(otra, { error: 'periodo_ya_facturado', details: { invoice: { id: f.id, number: 'F260001', total: '181.66', currency: 'EUR', status: 'pending' } } });
  base.tablas.maintenanceFee[0].updatedAt = new Date();
  assert.equal(es(await emitir(VISTO), 409).error, 'periodo_ya_facturado', 'también si la cuota ha cambiado después');
  assert.deepEqual([facturas().length, base.tablas.merchant[0].nextInvoiceNumber], [1, 2]);
  assert.equal((await ver()).cuerpo.periods[0].invoice.number, 'F260001');
});

test('SCRUM-2198an B3 · 🔴 si lo que se veía ya no es lo que hay, o no toca, no se factura', async () => {
  cuota();
  const casos = [
    ['otro importe', { ...VISTO, total: '181.65' }, 'cuota_cambiada'], ['otra versión', { ...VISTO, updatedAt: '2026-12-01T10:00:00.001Z' }, 'cuota_cambiada'],
    ['otro final', { ...VISTO, periodEnd: '2026-12-30' }, 'cuota_cambiada'], ['un periodo que no existe', { ...VISTO, ...P('2026-02-01', '2027-01-31') }, 'cuota_cambiada'],
    ['uno de dentro de dos años', { ...VISTO, ...P('2028-01-01', '2028-12-31') }, 'cuota_cambiada'],
  ];
  for (const [que, cuerpo, error] of casos) assert.equal(es(await emitir(cuerpo), 409, que).error, error, que);
  for (const mal of [{}, { ...VISTO, total: 181.66 }, { ...VISTO, periodStart: '2026-02-30' }, { ...VISTO, updatedAt: undefined }]) assert.equal(es(await emitir(mal), 400).error, 'validation_error');
  base.tablas.maintenanceFee[0].billWhen = 'al_acabar';
  assert.deepEqual(es(await emitir(VISTO), 409), { error: 'periodo_no_facturable', details: { state: 'aun_no', dueOn: '2027-01-01' } });
  base.tablas.maintenanceFee[0].endsOn = d('2025-12-31');
  assert.equal(es(await emitir(VISTO), 409).details.state, 'baja');
  base.tablas.maintenanceFee = [];
  assert.equal(es(await emitir(VISTO), 409).error, 'sin_cuota');
  assert.deepEqual([facturas().length, base.tablas.merchant[0].nextInvoiceNumber, base.tablas.auditLog.length, filas()], [0, 1, 0, []]);
});

test('SCRUM-2198an B4 · 🔴 los portones de la factura suelta: interruptor de facturas, SII, líneas, IVA y primer día', async () => {
  cuota();
  const [m] = base.tablas.merchant, [c] = base.tablas.maintenanceFee;
  const no = async (error) => {
    const visto = (await ver()).cuerpo;
    assert.equal(visto.blockedBy, error);
    assert.equal(es(await emitir({ ...VISTO, total: visto.amount.total }), 409).error, error);
  };
  m.flags = { MAINTENANCE_ENABLED: true }; await no('facturacion_no_disponible');
  m.flags = { MAINTENANCE_ENABLED: true, INVOICING_ES_ENABLED: true };
  m.llevaLibrosPorSii = null; await no('sii_no_consta');
  m.llevaLibrosPorSii = true; await no('sii_declarado');
  m.llevaLibrosPorSii = false;
  c.lines = [{ ...LINEAS[0], price: 0 }]; await no('factura_sin_lineas');
  c.lines = [{ ...LINEAS[0], tax: 0.5 }]; await no('tipo_iva_no_emitible');
  c.lines = [{ ...LINEAS[0], tax: 0, causa: 'S2' }]; await no('causa_linea_no_emitible');
  c.lines = LINEAS;
  c.firstPeriodStart = null; await no('falta_primer_dia');
  assert.deepEqual([facturas().length, m.nextInvoiceNumber], [0, 1]);
  c.firstPeriodStart = d('2026-01-01');
  es(await emitir(VISTO), 201, 'SUELO: con todo bien, sale');
});

test('SCRUM-2198an B5 · 🔴 si falla a mitad no queda nada: ni factura, ni número, ni periodo', async () => {
  cuota();
  const cortes = {
    'al crear la factura': (que) => que === 'invoice.create', 'al crear el periodo': (que) => que === 'maintenanceFeePeriod.create',
    'al coger el periodo': (que) => que === 'maintenanceFeePeriod.updateMany', 'al apuntarla en la auditoría': (que) => que === 'auditLog.create',
  };
  for (const [cual, corte] of Object.entries(cortes)) {
    base.fallar = corte;
    es(await emitir(VISTO), 500, cual);
    assert.deepEqual([facturas().length, filas(), base.tablas.merchant[0].nextInvoiceNumber, base.tablas.auditLog.length], [0, [], 1, 0], `🔴 ${cual}: quedó algo a medias`);
  }
  base.fallar = null;
  assert.equal(es(await emitir(VISTO), 201).factura.number, 'F260001', 'SUELO: y la siguiente no deja hueco');
});

test('SCRUM-2198an B6 · 🔴 sale con las formas de pago de hoy, en la moneda de la empresa, y pasa por el sellado', async () => {
  cuota();
  Object.assign(base.tablas.merchant[0], { iban: 'ES9121000418450200051332', defaultCurrency: 'GBP' });
  assert.equal((await ver()).cuerpo.amount.currency, 'GBP');
  assert.equal(es(await emitir(VISTO), 201).factura.currency, 'GBP');
  const [f] = facturas();
  assert.deepEqual([f.payMethods, f.currency], [['transfer'], 'GBP']);
  assert.equal(f.vfEstado, 'no_aplica', 'nace pendiente de sellar: con el sellado apagado, acaba en «no aplica» y con su documento');
  assert.ok(f.pdfSha256, 'el documento queda guardado al emitir');
});

test('SCRUM-2198an B7 · 🔴 hoy es el día de la empresa, no el de UTC', async () => {
  cuota();
  mock.timers.setTime(Date.parse('2026-12-24T22:59:00Z'));
  assert.deepEqual([(await ver()).cuerpo.today, estados(await ver())[1]], ['2026-12-24', ['2027-01-01', 'aun_no']]);
  es(await emitir({ ...VISTO, ...DE_2027 }), 409);
  mock.timers.setTime(Date.parse('2026-12-24T23:01:00Z')); // en Madrid ya es 25
  assert.deepEqual([(await ver()).cuerpo.today, estados(await ver())[1]], ['2026-12-25', ['2027-01-01', 'toca']]);
  es(await emitir({ ...VISTO, ...DE_2027 }), 201);
});

// ── C · CERRAR SIN FACTURA, Y SOLTAR AL ANULAR ───────────────────────────────────────────────────────

test('SCRUM-2198an C1 · «facturado fuera» y «no se cobra» lo cierran, se pueden deshacer, y uno facturado no se toca', async () => {
  cuota();
  for (const closedAs of ['fuera_de_yaqu', 'fuera_de_yaqu', 'no_se_cobra']) {
    assert.equal(es(await cerrar({ ...DE_2026, closedAs }), 200).periods[0].state, closedAs);
    assert.deepEqual(filas(), [['2026-01-01', '2026-12-31', null, closedAs]], 'repetirlo no crea otra fila');
    assert.equal(es(await emitir(VISTO), 409).details.state, closedAs);
  }
  assert.equal(es(await cerrar({ ...DE_2026, closedAs: null }), 200).periods[0].state, 'toca');
  const { factura } = es(await emitir(VISTO), 201);
  for (const closedAs of ['no_se_cobra', null]) assert.equal(es(await cerrar({ ...DE_2026, closedAs }), 409).error, 'periodo_ya_facturado');
  assert.deepEqual(filas(), [['2026-01-01', '2026-12-31', factura.id, null]]);
  assert.equal(es(await cerrar({ ...P('2026-02-01', '2027-01-31'), closedAs: 'no_se_cobra' }), 409).error, 'cuota_cambiada');
  for (const mal of [{ ...DE_2027 }, { ...DE_2027, closedAs: 'facturado' }]) es(await cerrar(mal), 400);
});

test('SCRUM-2198an C2 · 🔴 anular o rectificar entera suelta el periodo con sus fechas, queda escrito, y se vuelve a facturar; en parte, no', async () => {
  const anular = (id) => pedir(FAC, 'post', '/:id/annul', { ...DE(id), body: { motivo: 'error_sin_operacion' } });
  const rectificar = (id) => pedir(FAC, 'post', '/:id/rectify', DE(id));
  cuota();
  // Un dato roto a propósito: un periodo de otra empresa que dice estar en la misma factura. No se toca.
  const { factura: una } = es(await emitir(VISTO), 201);
  base.tablas.maintenanceFeePeriod.push({ id: 1, merchantId: AJENO, feeId: 5, periodStart: d('2020-01-01'), periodEnd: d('2020-12-31'), invoiceId: una.id, closedAs: null });
  const deAjeno = ['2020-01-01', '2020-12-31', una.id, null];
  es(await anular(una.id), 200);
  assert.deepEqual(filas(), [deAjeno, ['2026-01-01', '2026-12-31', null, null]]);
  const escritoEn = (accion) => base.tablas.auditLog.find((a) => a.action === accion).meta.soltado.periodosDeCuota;
  assert.deepEqual(escritoEn('factura_anulada'), [{ feeId: 70, ...DE_2026 }]);

  const { factura: dos } = es(await emitir(VISTO), 201);
  assert.equal(dos.number, 'F260002', 'la anulada se queda con su número');
  es(await rectificar(dos.id), 201);
  assert.deepEqual([filas()[1], escritoEn('factura_rectificada')], [['2026-01-01', '2026-12-31', null, null], [{ feeId: 70, ...DE_2026 }]]);

  const { factura: tres } = es(await emitir(VISTO), 201);
  // YaQu rectifica siempre por el total: la que lo es en parte se pone a mano en la base.
  facturas().push({ ...facturas().find((f) => f.id === tres.id), id: 9001, number: 'R269001', type: 'R1', status: 'paid', rectifiesId: tres.id, total: '-50.00' });
  assert.equal(filas()[1][2], tres.id, 'rectificada en parte, sigue facturado');
  assert.equal(es(await emitir(VISTO), 409).error, 'periodo_ya_facturado');
});

// ── D · CAMBIAR LA CUOTA CON ALGO YA FACTURADO ───────────────────────────────────────────────────────

const PUT = (extra) => ({ lines: LINEAS, intervalMonths: 12, firstPeriodStart: '2025-01-01', billWhen: 'al_empezar', batteryIncluded: null, endsOn: null, updatedAt: base.tablas.maintenanceFee[0].updatedAt.toISOString(), ...extra });

test('SCRUM-2198an D1 · 🔴 con algo facturado, el intervalo nuevo empieza donde acaba lo viejo, y lo empezado sin facturar no se pierde', async () => {
  cuota({ firstPeriodStart: '2024-01-01' });
  es(await emitir({ ...VISTO, ...P('2025-01-01', '2025-12-31') }), 201);
  const una = facturas()[0].id;
  const pisa = es(await guardar(PUT({ intervalMonths: 3, firstPeriodStart: '2026-04-01' })), 409);
  assert.deepEqual(pisa, { error: 'fee_start_before_billed', details: { from: '2027-01-01' } });
  es(await guardar(PUT({ intervalMonths: 3, firstPeriodStart: null })), 409);
  assert.deepEqual([filas().length, base.tablas.maintenanceFee[0].intervalMonths], [1, 12], 'rechazado, no cambia nada');

  const { fee } = es(await guardar(PUT({ intervalMonths: 3, firstPeriodStart: '2024-01-01' })), 200, 'el primer día se deja como estaba');
  assert.deepEqual([fee.intervalMonths, fee.firstPeriodStart], [3, '2027-01-01']);
  assert.deepEqual(filas(), [['2024-01-01', '2024-12-31', null, null], ['2025-01-01', '2025-12-31', una, null], ['2026-01-01', '2026-12-31', null, null]]);
  assert.deepEqual((await ver()).cuerpo.periods.map((p) => [p.periodStart, p.periodEnd, p.state]), [
    ['2024-01-01', '2024-12-31', 'de_otro_ritmo'], ['2025-01-01', '2025-12-31', 'facturado'], ['2026-01-01', '2026-12-31', 'de_otro_ritmo'], ['2027-01-01', '2027-03-31', 'toca'],
  ]);
});

test('SCRUM-2198an D2 · sin nada facturado se empieza de cero; con historia, aunque se anule todo, no se pierde lo atrasado', async () => {
  cuota();
  es(await cerrar({ ...DE_2026, closedAs: 'no_se_cobra' }), 200); es(await cerrar({ ...DE_2026, closedAs: null }), 200);
  assert.equal(filas().length, 1);
  assert.equal(es(await guardar(PUT({ endsOn: '2024-12-31' })), 400).details.motivo, 'hasta_antes');
  assert.equal(es(await guardar(PUT({ intervalMonths: 6 })), 200).fee.firstPeriodStart, '2025-01-01');
  assert.deepEqual([filas(), estados(await ver()).length], [[], 5]);

  es(await cerrar({ ...P('2025-01-01', '2025-06-30'), closedAs: 'fuera_de_yaqu' }), 200);
  es(await guardar(PUT({ intervalMonths: 12 })), 200);
  es(await cerrar({ ...P('2025-01-01', '2025-06-30'), closedAs: null }), 200);
  es(await guardar(PUT({ intervalMonths: 3, firstPeriodStart: '2027-01-01' })), 200);
  assert.deepEqual(estados(await ver()).slice(0, 4).map((x) => x[0]), ['2025-01-01', '2025-07-01', '2026-01-01', '2026-07-01'], 'siguen los cuatro atrasados');
  // Y la baja puede caer dentro de lo ya facturado, antes del primer día de lo que venía.
  es(await guardar(PUT({ intervalMonths: 3, firstPeriodStart: '2027-01-01', endsOn: '2026-09-30' })), 200);
  assert.deepEqual(estados(await ver()).slice(-2), [['2026-07-01', 'de_otro_ritmo'], ['2027-01-01', 'baja']]);
});

test('SCRUM-2198an D4 · 🔴 un periodo de otro ritmo no se factura con el precio de ahora, tampoco si se anula su factura; se cierra, o vuelve con su ritmo', async () => {
  cuota({ firstPeriodStart: '2025-01-01' });
  const DE_2025 = P('2025-01-01', '2025-12-31');
  const { factura } = es(await emitir({ ...VISTO, ...DE_2025 }), 201);
  es(await guardar(PUT({ intervalMonths: 1, lines: [{ ...LINEAS[0], price: 15 }] })), 200);
  const visto = (p) => ({ ...p, total: '18.15', updatedAt: base.tablas.maintenanceFee[0].updatedAt.toISOString() });
  const NO = { error: 'periodo_no_facturable', details: { state: 'de_otro_ritmo', dueOn: null } };
  assert.deepEqual(es(await emitir(visto(DE_2026)), 409), NO);
  es(await pedir(FAC, 'post', '/:id/annul', { ...DE(factura.id), body: { motivo: 'error_sin_operacion' } }), 200);
  assert.deepEqual(es(await emitir(visto(DE_2025)), 409), NO, 'soltado por la anulación, tampoco');
  assert.equal(facturas().length, 1);
  assert.equal(es(await cerrar({ ...DE_2025, closedAs: 'fuera_de_yaqu' }), 200).periods[0].state, 'fuera_de_yaqu');
  assert.equal(es(await emitir(visto(P('2027-01-01', '2027-01-31'))), 201, 'SUELO: el del ritmo de ahora sí').factura.total, '18.15');
  es(await guardar(PUT({ intervalMonths: 12, firstPeriodStart: '2027-02-01' })), 200);
  assert.deepEqual(estados(await ver()).slice(0, 2), [['2025-01-01', 'fuera_de_yaqu'], ['2026-01-01', 'toca']], 'con su ritmo y su precio otra vez, sí');
});

test('SCRUM-2198an D5 · 🔴 un primer día puesto tarde por error se puede adelantar hasta lo último cobrado, sin pisar ni perder días', async () => {
  cuota({ firstPeriodStart: '2025-01-01' });
  es(await emitir({ ...VISTO, ...P('2025-01-01', '2025-12-31') }), 201);
  const una = facturas()[0].id;
  const DE_2025 = ['2025-01-01', '2025-12-31', una, null], LIBRE_2026 = ['2026-01-01', '2026-12-31', null, null];
  const pon = (firstPeriodStart, mas) => guardar(PUT({ firstPeriodStart, ...mas }));
  es(await pon('2028-01-01'), 200, 'más tarde vale: el hueco es a propósito');
  assert.deepEqual([filas(), estados(await ver())], [[DE_2025, LIBRE_2026], [['2025-01-01', 'facturado'], ['2026-01-01', 'toca'], ['2028-01-01', 'aun_no']]]);
  for (const pisa of ['2025-12-31', '2025-01-01', '2023-06-01']) assert.deepEqual(es(await pon(pisa), 409, pisa), { error: 'fee_start_before_billed', details: { from: '2026-01-01' } }, 'lo cobrado no se pisa ni se vuelve a contar');
  assert.deepEqual(es(await pon('2026-06-01'), 409).details, { from: '2027-01-01' }, 'en medio de uno sin cobrar dejaría sus primeros meses sin cobrar');
  assert.equal(es(await pon('2027-01-01'), 200).fee.firstPeriodStart, '2027-01-01');
  assert.deepEqual([filas(), estados(await ver())], [[DE_2025, LIBRE_2026], [['2025-01-01', 'facturado'], ['2026-01-01', 'toca'], ['2027-01-01', 'toca']]]);

  // Hasta el día siguiente a lo cobrado, y con otro ritmo: lo que estaba sin cobrar se cuenta otra vez, por trimestres.
  es(await pon('2028-01-01'), 200);
  es(await pon('2026-01-01', { intervalMonths: 3 }), 200);
  assert.deepEqual(filas(), [DE_2025]);
  const { periods } = (await ver()).cuerpo;
  assert.deepEqual(periods.map((p) => [p.periodStart, p.state]), [['2025-01-01', 'facturado'], ['2026-01-01', 'toca'], ['2026-04-01', 'toca'], ['2026-07-01', 'toca'], ['2026-10-01', 'toca'], ['2027-01-01', 'toca']]);
  for (let n = 1; n < periods.length; n++) assert.equal(d(periods[n].periodStart) - d(periods[n - 1].periodEnd), 86_400_000, 'seguidos');
});

test('SCRUM-2198an D6 · si al adelantar el primer día no queda nada de antes, la baja no puede ser anterior', async () => {
  cuota({ firstPeriodStart: '2025-01-01' });
  es(await cerrar({ ...P('2025-01-01', '2025-12-31'), closedAs: 'fuera_de_yaqu' }), 200);
  es(await guardar(PUT({ intervalMonths: 3 })), 200);
  es(await cerrar({ ...P('2025-01-01', '2025-12-31'), closedAs: null }), 200);
  assert.equal(es(await guardar(PUT({ intervalMonths: 3, firstPeriodStart: '2024-01-01', endsOn: '2023-12-31' })), 400).details.motivo, 'hasta_antes');
  es(await guardar(PUT({ intervalMonths: 3, firstPeriodStart: '2024-01-01' })), 200);
  assert.deepEqual([filas(), estados(await ver())[0]], [[], ['2024-01-01', 'toca']]);
});

test('SCRUM-2198an D7 · 🔴 al cambiar el ritmo cuentan los cerrados por adelantado, no los de después de la baja, y el libre que sobra se va', async () => {
  const una = ['2026-01-01', '2026-12-31', null, null], CERRADO_2027 = ['2027-01-01', '2027-12-31', null, 'fuera_de_yaqu'];
  const deCero = (extra) => { base.tablas.maintenanceFee = []; base.tablas.maintenanceFeePeriod = []; cuota(extra); };
  const pasaA = async (firstPeriodStart) => es(await guardar(PUT({ intervalMonths: 3, firstPeriodStart })), 200).fee.firstPeriodStart;
  cuota();
  es(await cerrar({ ...DE_2027, closedAs: 'fuera_de_yaqu' }), 200);
  assert.equal(await pasaA('2026-01-01'), '2028-01-01', 'el de 2027 ya estaba cerrado');
  assert.deepEqual(filas(), [una, CERRADO_2027]);

  // Con la baja puesta después: 2027 no se crea por ser posterior, pero está cerrado y sigue contando.
  deCero();
  es(await cerrar({ ...DE_2027, closedAs: 'fuera_de_yaqu' }), 200);
  base.tablas.maintenanceFee[0].endsOn = d('2026-06-30');
  assert.equal(await pasaA('2026-01-01'), '2028-01-01');

  // Cerrado y vuelto a abrir: es una fila libre que aún no ha empezado. Si se quedara, taparía el primer trimestre de 2027.
  deCero();
  es(await cerrar({ ...DE_2026, closedAs: 'no_se_cobra' }), 200);
  for (const closedAs of ['fuera_de_yaqu', null]) es(await cerrar({ ...DE_2027, closedAs }), 200);
  assert.equal(filas().length, 2);
  assert.equal(await pasaA('2026-01-01'), '2027-01-01');
  assert.deepEqual((await ver()).cuerpo.periods.map((p) => [p.periodStart, p.periodEnd]), [['2026-01-01', '2026-12-31'], ['2027-01-01', '2027-03-31']]);

  // Tras una baja en 2025 no se deja 2026 como atrasado: si el contrato vuelve, lo nuevo empieza donde acabó lo cobrado.
  deCero({ firstPeriodStart: '2025-01-01', endsOn: '2025-06-30' });
  es(await cerrar({ ...P('2025-01-01', '2025-12-31'), closedAs: 'fuera_de_yaqu' }), 200);
  assert.equal(await pasaA('2025-01-01'), '2026-01-01');
  assert.equal(filas().length, 1);

  // Una fila puesta a mano dos años por delante: lo de en medio también se queda, o dejaría un hueco sin cobrar.
  deCero();
  base.tablas.maintenanceFeePeriod.push({ id: 1, merchantId: NEGOCIO, feeId: 70, periodStart: d('2028-01-01'), periodEnd: d('2028-12-31'), invoiceId: null, closedAs: 'no_se_cobra' });
  assert.equal(await pasaA('2026-01-01'), '2029-01-01');
  assert.deepEqual(filas().map((f) => f[0]), ['2026-01-01', '2027-01-01', '2028-01-01']);
});

test('SCRUM-2198an D3 · no se borra una instalación con un periodo facturado; con la factura anulada, sí', async () => {
  cuota();
  const borrar = () => pedir('system/app/routes/customersAdmin', 'delete', '/:id/equipos/:equipoId', { params: { id: String(CLIENTE), equipoId: String(INST) } });
  const { factura } = es(await emitir(VISTO), 201);
  assert.equal(es(await borrar(), 409).error, 'instalacion_con_facturas');
  assert.deepEqual([base.tablas.equipment.length, filas().length, base.tablas.maintenanceFee.length], [3, 1, 1], 'se ha deshecho todo');
  es(await pedir(FAC, 'post', '/:id/annul', { ...DE(factura.id), body: { motivo: 'error_sin_operacion' } }), 200);
  await borrar().catch((e) => assert.match(e.message, /no contestó/)); // un 204 no lleva cuerpo, y el banco no sabe leerlo
  assert.deepEqual([base.tablas.equipment.map((e) => e.id), filas(), base.tablas.maintenanceFee], [[INST_AJENA], [], []]);
});

// ── E · LA PUERTA ────────────────────────────────────────────────────────────────────────────────────

test('SCRUM-2198an E1 · 🔴 nadie escribe periodos sin tener la cuota sujeta, ni llama sin ella a quien los escribe', () => {
  const raiz = path.resolve(import.meta.dirname, '..');
  /** Las que escriben, o llaman a otra que escribe, y dejan que la sujete quien las llama. */
  const LA_PIDEN_SUJETA = ['conFila', 'tomarPeriodo', 'cerrarPeriodo', 'recolocarPeriodos', 'guardarSujeta', 'quitarSujeta'];
  const escrituras = [];
  for (const rel of fs.readdirSync(path.join(raiz, 'src'), { recursive: true }).map(String).filter((f) => f.endsWith('.ts'))) {
    const texto = fs.readFileSync(path.join(raiz, 'src', rel), 'utf8');
    if (!/maintenanceFeePeriod|periodosDeCuota|cuotaDeInstalacion/.test(texto)) continue;
    const sf = ts.createSourceFile(rel, texto, ts.ScriptTarget.Latest, true);
    (function mira(n, sujeta, dentroDe) {
      if (ts.isFunctionDeclaration(n) && n.name) dentroDe = n.name.text;
      if (ts.isCallExpression(n)) {
        const que = n.expression.getText(sf);
        if (que === 'conLaCuotaSujeta' || que === 'conSuFila') sujeta = true;
        if (/\.maintenanceFeePeriod\.(create|update|upsert|delete)/.test(que) || LA_PIDEN_SUJETA.includes(que)) escrituras.push([rel.replaceAll('\\', '/').split('/').at(-1), dentroDe, sujeta]);
      }
      ts.forEachChild(n, (h) => mira(h, sujeta, dentroDe));
    })(sf, false, null);
  }
  const sueltas = [...new Set(escrituras.filter(([, , sujeta]) => !sujeta).map(([f, en]) => `${f}:${en}`))].sort();
  // Las que no la cogen ellas: su comentario dice que se llaman con la cuota sujeta, y quien las llama es quien la sujeta.
  // La de `customerAdmin` borra antes la cuota, y eso la sujeta igual (`scrum2198an-postgres`, P5).
  assert.deepEqual(sueltas, ['cuotaDeInstalacion.ts:guardarSujeta', 'cuotaDeInstalacion.ts:quitarSujeta', 'customerAdmin.ts:desligarYBorrarEquipo', 'periodosDeCuota.ts:cerrarPeriodo', 'periodosDeCuota.ts:conFila', 'periodosDeCuota.ts:recolocarPeriodos', 'periodosDeCuota.ts:tomarPeriodo']);
  assert.deepEqual(sueltas.map((s) => s.split(':')[1]).filter((f) => f !== 'desligarYBorrarEquipo').sort(), [...LA_PIDEN_SUJETA].sort(), 'cada una de ésas se vigila también donde la llaman');
  assert.ok(escrituras.some(([, , sujeta]) => sujeta), '🔴 CIEGO: no ve ninguna escritura con la cuota sujeta');
});
