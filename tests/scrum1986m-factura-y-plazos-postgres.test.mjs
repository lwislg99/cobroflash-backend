// tests/scrum1986m-factura-y-plazos-postgres.test.mjs — SCRUM-1986 (m)
//
// LA FACTURA Y LOS PLAZOS DE COBRO DE UN PRESUPUESTO, CONTRA POSTGRES DE VERDAD: pase lo que pase con el orden,
// solo sale una de las dos cosas y la otra recibe su 409. Que se esperen la una a la otra lo hace el motor; el
// banco en memoria de `scrum1986m-factura-y-plazos.test.mjs` no lo hace.
//
// GATEADO por `LIBRO_PG_URL`: un Postgres DESECHABLE (loopback, base terminada en `_test`; receta en
// `docs/RUNBOOKS.md`). CI lo pone en el paso de tests del check obligatorio. Sin la variable, los casos se SALTAN
// con su motivo; con una que no sea un banco desechable, el fichero LANZA y no toca nada (este test EMITE FACTURAS).
//
// El orden lo fija una tercera transacción, como en `scrum1780c-simultanea-postgres`, y cada caso exige haberla
// visto esperar (`pg_blocking_pids`): sin espera no se ha medido nada, y el caso CAE diciéndolo.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

// ANTES de cargar `dist/`: ningún aviso sale hacia Meta (`whatsapp.ts`, dry-run). Cobrar el resto manda uno.
process.env.WHATSAPP_DRY_RUN = '1';

const URL_BANCO = process.env.LIBRO_PG_URL || '';
const CON_BASE = URL_BANCO !== '';
let dirPdf = null;
if (CON_BASE) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO + (URL_BANCO.includes('?') ? '&' : '?') + 'connection_limit=8';
  // Los PDF de las facturas, a un temporal del sistema y nunca al árbol (SCRUM-824). `dirs.js` lo lee al cargarse.
  dirPdf = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-1986m-'));
  process.env.RAILWAY_VOLUME_MOUNT_PATH = dirPdf;
}

const NS_SERIE = 1749; // `SERIE_LOCK_NS`
const FISCAL_ON = { flags: { INVOICING_ES_ENABLED: true }, llevaLibrosPorSii: false };
const LINEAS = [{ concept: 'Reforma del baño', qty: 1, price: 1000, tax: 0.21 }];
const UNO = [{ label: 'Al terminar', percentage: 1 }];
const TREINTA = [{ label: 'Anticipo', percentage: 0.3 }, { label: 'Final', percentage: 0.7 }];
const SESENTA = [{ label: 'Anticipo', percentage: 0.6 }, { label: 'Final', percentage: 0.4 }];
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

let base = null;
async function cargar() {
  if (base) return base;
  const { prisma } = await import('../dist/core/db/prisma.js');
  const de = async (f) => { const m = await import(f); return m.default?.default ?? m.default; };
  base = {
    prisma,
    trabajos: await de('../dist/modules/jobs/app/routes/jobs.routes.js'),
    presupuestos: await de('../dist/modules/system/app/routes/quotesAdmin.routes.js'),
  };
  return base;
}
after(async () => {
  if (base) await base.prisma.$disconnect();
  if (dirPdf) fs.rmSync(dirPdf, { recursive: true, force: true });
});

async function llamar(router, metodo, ruta, merchantId, id, body) {
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route?.methods?.[metodo]);
  assert.ok(capa, `🔴 el router no tiene ${metodo} ${ruta}`);
  let salida = null;
  const res = {
    status(c) { this._c = c; return this; },
    json(b) { salida = { code: this._c ?? 200, body: JSON.parse(JSON.stringify(b)) }; return this; },
    setHeader() { return this; },
  };
  const req = reqDeSesion({ rol: 'admin', merchantId, params: { id: String(id) }, query: {}, body, headers: {} });
  for (const l of capa.route.stack) {
    let siguio = false;
    await l.handle(req, res, () => { siguio = true; });
    if (!siguio || salida) break;
  }
  return salida;
}

/**
 * Una transacción que toma un bloqueo y lo guarda hasta `soltar()`. `hanLlegado(n)` espera a que haya `n`
 * sesiones detrás de ella, directas o detrás de otra que la espera.
 */
async function reten(prisma, bloquear) {
  let soltar; const suelto = new Promise((r) => { soltar = r; });
  let listo; const conPid = new Promise((r) => { listo = r; });
  const tx = prisma.$transaction(async (h) => {
    const [{ pid }] = await h.$queryRaw`SELECT pg_backend_pid()::int AS pid`;
    await bloquear(h);
    listo(pid);
    await suelto;
  }, { timeout: 30000, maxWait: 10000 });
  const pid = await Promise.race([conPid, tx.then(() => { throw new Error('🔴 el retén no llegó a bloquear'); })]);
  const cuantas = async () => {
    const [{ n }] = await prisma.$queryRaw`
      WITH d AS (SELECT pid FROM pg_stat_activity WHERE ${pid}::int = ANY(pg_blocking_pids(pid)))
      SELECT ((SELECT count(*) FROM d) + (SELECT count(*) FROM pg_stat_activity s
        WHERE s.pid NOT IN (SELECT pid FROM d) AND pg_blocking_pids(s.pid) && ARRAY(SELECT pid FROM d)))::int AS n`;
    return n;
  };
  return {
    /** `true` si llegan a esperar; `false` si `acaba` termina antes o se pasa el plazo. */
    async hanLlegado(n, acaba = new Promise(() => {})) {
      let fin = false; acaba.then(() => { fin = true; }, () => { fin = true; });
      for (const limite = Date.now() + 4000; Date.now() < limite && !fin; await esperar(20)) if (await cuantas() >= n) return true;
      return false;
    },
    async soltar() { soltar(); await tx; },
  };
}
const serieDe = (m) => (h) => h.$executeRaw`SELECT pg_advisory_xact_lock(${NS_SERIE}::int, ${m.id}::int)`;
const filaDe = (q) => (h) => h.$queryRaw`SELECT id FROM quotes WHERE id = ${q.id} FOR NO KEY UPDATE`;

/** Un trabajo con su presupuesto aceptado de 1.210 €, y las tres peticiones que se cruzan. */
async function conObra(plan, fn, paymentTerms = null) {
  const { prisma, trabajos, presupuestos } = await cargar();
  await withMerchant(prisma, { name: 'QA SCRUM-1986m', email: `qa-1986m-${Date.now()}-${Math.random()}@test.local`, taxId: 'B12345678', ...FISCAL_ON }, async (m) => {
    const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Clienta de Lugo' } });
    const q = await prisma.quote.create({ data: {
      merchantId: m.id, customerId: cliente.id, status: 'accepted', currency: 'EUR', total: '1210.00', lines: LINEAS, paymentTerms, ...(plan ? { customBillingPlan: plan } : {}),
    } });
    const job = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, quoteId: q.id, status: 'terminado' } });
    await fn({
      prisma, m, q,
      facturarTrabajo: () => llamar(trabajos, 'post', '/:id/facturar', m.id, job.id, { parteIds: [], gastoIds: [], presupuestoId: q.id, customerId: cliente.id, lines: LINEAS }),
      facturarTramo: (id = q.id) => llamar(presupuestos, 'post', '/:id/invoice', m.id, id, {}),
      cobrarElResto: () => llamar(trabajos, 'post', '/:id/collect-rest', m.id, job.id, {}),
      facturarEntera: () => llamar(presupuestos, 'post', '/:id/invoice-manual', m.id, q.id, {}),
      guardarPlazos: async (nuevo) => {
        const { updatedAt } = await prisma.quote.findUnique({ where: { id: q.id }, select: { updatedAt: true } });
        return llamar(presupuestos, 'patch', '/:id/billing-plan', m.id, q.id, { customBillingPlan: nuevo, version: updatedAt.toISOString() });
      },
      totales: async () => (await prisma.invoice.findMany({ where: { quoteId: q.id }, orderBy: { id: 'asc' }, select: { total: true } })).map((f) => Number(f.total)),
      plan: async () => (await prisma.quote.findUnique({ where: { id: q.id }, select: { customBillingPlan: true } })).customBillingPlan,
      siguienteNumero: async () => (await prisma.merchant.findUnique({ where: { id: m.id }, select: { nextInvoiceNumber: true } })).nextInvoiceNumber,
    });
  });
}

test('SCRUM-1986m · POSTGRES · primero la factura del trabajo → sale entera, y los plazos reciben su 409', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conObra(UNO, (o) => primeroLaEntera(o, o.facturarTrabajo, UNO)));

/** Una factura por el total primero: sale, los plazos reciben su 409 y siguen como estaban. */
async function primeroLaEntera(o, emitir, plan) {
  const r = await reten(o.prisma, serieDe(o.m));
  const factura = emitir();
  const espera = await r.hanLlegado(1, factura);
  const plazos = o.guardarPlazos(TREINTA);
  const esperan = await r.hanLlegado(2, plazos);
  await r.soltar();
  const [f, p] = await Promise.all([factura, plazos]);
  assert.ok(espera, `🔴 NO HAY ESPERA: la factura no ha llegado a esperar. ${JSON.stringify(f)}`);
  assert.deepEqual([f.code, p.code, p.body.error], [201, 409, 'tramo_emitido_intocable'], JSON.stringify([f, p]));
  assert.deepEqual([await o.totales(), await o.plan()], [[1210], plan]);
  assert.ok(esperan, '🔴 los plazos se han decidido sin esperar a la factura');
  assert.equal((await o.facturarTramo()).code, 409, 'no queda ningún tramo por facturar');
  assert.deepEqual(await o.totales(), [1210]);
}

/** La factura primero: sale, los plazos reciben su 409, y el resto se cobra con los plazos de siempre. */
async function primeroLaFactura(o, emitir, exito) {
  const r = await reten(o.prisma, serieDe(o.m));
  const factura = emitir();
  const espera = await r.hanLlegado(1, factura);
  const plazos = o.guardarPlazos(TREINTA);
  const esperan = await r.hanLlegado(2, plazos);
  await r.soltar();
  const [f, p] = await Promise.all([factura, plazos]);
  assert.ok(espera, `🔴 NO HAY ESPERA: la factura no ha llegado a esperar. ${JSON.stringify(f)}`);
  assert.deepEqual([f.code, p.code, p.body.error], [exito, 409, 'tramo_emitido_intocable'], JSON.stringify([f, p]));
  assert.ok(esperan, '🔴 los plazos se han decidido sin esperar a la factura');
  assert.equal((await emitir()).code, exito);
  assert.deepEqual([await o.totales(), await o.plan()], [[726, 484], SESENTA]);
}

/** Los plazos primero: se guardan, la factura recibe su 409 sin gastar número, y después se cobra con los nuevos. */
async function primeroLosPlazos(o, emitir, codigo) {
  const numero = await o.siguienteNumero();
  const r = await reten(o.prisma, serieDe(o.m));
  const plazos = o.guardarPlazos(TREINTA);
  const espera = await r.hanLlegado(1, plazos);
  const factura = emitir();
  const esperan = await r.hanLlegado(2, factura);
  await r.soltar();
  const [f, p] = await Promise.all([factura, plazos]);
  assert.ok(espera, `🔴 NO HAY ESPERA: los plazos no han llegado a esperar. ${JSON.stringify(p)}`);
  assert.deepEqual([p.code, f.code, f.body.error], [200, 409, codigo], JSON.stringify([f, p]));
  assert.deepEqual([await o.totales(), await o.plan(), await o.siguienteNumero()], [[], TREINTA, numero]);
  assert.ok(esperan, '🔴 la factura se ha decidido sin esperar a los plazos');
  assert.deepEqual([(await o.facturarTramo()).code, (await o.facturarTramo()).code], [201, 201]);
  assert.deepEqual(await o.totales(), [363, 847]);
}

test('SCRUM-1986m · POSTGRES · primero los plazos → se guardan, y la factura del trabajo recibe su 409 sin gastar número', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conObra(UNO, (o) => primeroLosPlazos(o, o.facturarTrabajo, 'trabajo_cambiado')));

test('SCRUM-1986m · POSTGRES · siguiente tramo, primero la factura → los plazos reciben su 409 y los tramos suman el total', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conObra(SESENTA, (o) => primeroLaFactura(o, o.facturarTramo, 201)));

test('SCRUM-1986m · POSTGRES · siguiente tramo, primero los plazos → se guardan y se factura con los nuevos', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conObra(SESENTA, (o) => primeroLosPlazos(o, o.facturarTramo, 'version_superada')));

test('SCRUM-1986m · POSTGRES · cobrar el resto, primero la factura → los plazos reciben su 409 y los tramos suman el total', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conObra(SESENTA, (o) => primeroLaFactura(o, o.cobrarElResto, 200)));

test('SCRUM-1986m · POSTGRES · cobrar el resto, primero los plazos → se guardan y se factura con los nuevos', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conObra(SESENTA, (o) => primeroLosPlazos(o, o.cobrarElResto, 'trabajo_cambiado')));

test('SCRUM-1986m · POSTGRES · factura entera a mano, primero los plazos → se guardan y se factura con los nuevos', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conObra(null, (o) => primeroLosPlazos(o, o.facturarEntera, 'has_billing_plan'), 'MANUAL'));

test('SCRUM-1986m · POSTGRES · factura entera a mano, primero la factura → sale entera, y los plazos reciben su 409', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conObra(null, (o) => primeroLaEntera(o, o.facturarEntera, null), 'MANUAL'));

test('SCRUM-1986m · POSTGRES · con la factura entera anulada, los plazos se guardan y se factura con los nuevos', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conObra(null, async (o) => {
  assert.equal((await o.facturarEntera()).code, 201);
  assert.equal((await o.guardarPlazos(TREINTA)).code, 409);
  await o.prisma.invoice.updateMany({ where: { merchantId: o.m.id, quoteId: o.q.id }, data: { status: 'annulled' } });
  assert.equal((await o.guardarPlazos(TREINTA)).code, 200);
  assert.deepEqual([(await o.facturarTramo()).code, (await o.facturarTramo()).code, (await o.facturarTramo()).code], [201, 201, 409]);
  assert.deepEqual(await o.totales(), [1210, 363, 847]);
}, 'MANUAL'));

test('SCRUM-1986m · POSTGRES · mientras los plazos esperan a su presupuesto, el negocio puede facturar otro', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conObra(SESENTA, async (o) => {
  const otro = await o.prisma.quote.create({ data: {
    merchantId: o.m.id, customerId: o.q.customerId, status: 'accepted', currency: 'EUR', total: '1210.00', lines: LINEAS, customBillingPlan: UNO,
  } });
  const r = await reten(o.prisma, filaDe(o.q));
  const plazos = o.guardarPlazos(TREINTA);
  const espera = await r.hanLlegado(1, plazos);
  const factura = o.facturarTramo(otro.id);
  const antes = await Promise.race([factura.then((f) => f.code), esperar(2500).then(() => 'esperando')]);
  await r.soltar();
  const [p] = await Promise.all([plazos, factura]);
  assert.ok(espera, `🔴 NO HAY ESPERA: los plazos no han llegado a esperar. ${JSON.stringify(p)}`);
  assert.equal(antes, 201, '🔴 los plazos esperan a su presupuesto con la serie cogida');
  assert.deepEqual([p.code, await o.plan()], [200, TREINTA]);
}));
