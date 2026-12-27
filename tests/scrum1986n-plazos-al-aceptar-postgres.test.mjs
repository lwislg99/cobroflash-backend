// tests/scrum1986n-plazos-al-aceptar-postgres.test.mjs — SCRUM-1986 (n)
//
// LA ACEPTACIÓN DEL CLIENTE Y LOS PLAZOS DE COBRO, CONTRA POSTGRES DE VERDAD: en cualquier orden, la factura que sale
// al aceptar es la del plan que queda guardado. Que una espere a la otra lo hace el motor; el banco en memoria de
// `scrum1986n-plazos-al-aceptar.test.mjs` no lo hace.
//
// GATEADO por `LIBRO_PG_URL`: un Postgres DESECHABLE (loopback, base terminada en `_test`; receta en
// `docs/RUNBOOKS.md`). CI lo pone en el paso de tests del check obligatorio. Sin la variable, los casos se SALTAN
// con su motivo; con una que no sea un banco desechable, el fichero LANZA y no toca nada (este test EMITE FACTURAS).
//
// Nada sale fuera: WhatsApp en dry-run (se lee su buzón) y el cobro se pide a un servidor de este mismo fichero.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

process.env.WHATSAPP_DRY_RUN = '1'; // ANTES de cargar `dist/`

const URL_BANCO = process.env.LIBRO_PG_URL || '';
const CON_BASE = URL_BANCO !== '';
let dirPdf = null;
if (CON_BASE) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO + (URL_BANCO.includes('?') ? '&' : '?') + 'connection_limit=8';
  // Los PDF, a un temporal del sistema y nunca al árbol (SCRUM-824). `dirs.js` lo lee al cargarse.
  dirPdf = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-1986n-'));
  process.env.RAILWAY_VOLUME_MOUNT_PATH = dirPdf;
}

const NS_SERIE = 1749; // `SERIE_LOCK_NS`
const TEL_CLIENTE = '34000001279'; // rango imposible (SCRUM-262)
const LINEAS = [{ concept: 'Reforma del baño', qty: 1, price: 1000, tax: 0.21 }];
const TREINTA = [{ label: 'Anticipo', percentage: 0.3 }, { label: 'Final', percentage: 0.7 }];
const SESENTA = [{ label: 'Señal', percentage: 0.6 }, { label: 'Resto', percentage: 0.4 }];
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

let base = null;
async function cargar() {
  if (base) return base;
  let prisma;
  // `BASE_URL/charges`: apunta lo que se pide y crea el cobro, como la ruta de verdad.
  const cobros = [];
  const servidor = http.createServer(async (req, res) => {
    let t = '';
    for await (const d of req) t += d;
    const c = JSON.parse(t);
    cobros.push(c);
    const fila = await prisma.charge.create({ data: { merchantId: c.merchant_id, customerId: c.customer_id, concept: c.concept, amount: c.amount, currency: c.currency, method: 'card', status: 'pending' } });
    res.setHeader('content-type', 'application/json').end(JSON.stringify({ id: fila.id }));
  });
  await new Promise((r) => { servidor.listen(0, '127.0.0.1', r); });
  process.env.PUBLIC_BASE_URL = `http://127.0.0.1:${servidor.address().port}`; // ANTES de cargar `dist/`
  ({ prisma } = await import('../dist/core/db/prisma.js'));
  const de = async (f) => { const m = await import(f); return m.default?.default ?? m.default; };
  base = {
    prisma, cobros, servidor,
    publicas: await de('../dist/modules/quotes/app/routes/quotes.routes.js'),
    presupuestos: await de('../dist/modules/system/app/routes/quotesAdmin.routes.js'),
  };
  return base;
}
after(async () => {
  if (base) { base.servidor.close(); base.servidor.closeAllConnections(); await base.prisma.$disconnect(); }
  if (dirPdf) fs.rmSync(dirPdf, { recursive: true, force: true });
});

/** El último eslabón de la ruta: el límite por minuto de la página pública no es de aquí. */
async function llamar(router, metodo, ruta, req) {
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route?.methods?.[metodo]);
  assert.ok(capa, `🔴 el router no tiene ${metodo} ${ruta}`);
  let salida = null;
  const res = {
    status(c) { this._c = c; return this; },
    json(b) { salida = { code: this._c ?? 200, body: JSON.parse(JSON.stringify(b)) }; return this; },
    setHeader() { return this; },
  };
  await capa.route.stack.at(-1).handle(req, res);
  return salida;
}

/** Un presupuesto de 1.210 € enviado al cliente, y lo que se cruza con su aceptación. */
async function conPresupuesto(datos, fn) {
  const { prisma, cobros, publicas, presupuestos } = await cargar();
  await withMerchant(prisma, { name: 'QA SCRUM-1986n', email: `qa-1986n-${crypto.randomUUID()}@test.local`, taxId: 'B12345678', flags: { INVOICING_ES_ENABLED: true }, llevaLibrosPorSii: false }, async (m) => {
    const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Clienta de Lugo', phone: TEL_CLIENTE } });
    // Con la conversación abierta, el aviso sale con su texto (con plantilla, el buzón solo apunta su nombre).
    await prisma.whatsAppMessage.create({ data: { merchantId: m.id, customerId: cliente.id, type: 'inbound', status: 'received' } });
    const job = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'terminado' } });
    const token = crypto.randomBytes(16).toString('hex');
    const q = await prisma.quote.create({ data: {
      merchantId: m.id, customerId: cliente.id, jobId: job.id, status: 'sent', decisionToken: token, currency: 'EUR', total: '1210.00', lines: LINEAS, ...datos,
    } });
    const antes = cobros.length;
    globalThis.__waDryRunOutbox = [];
    const fila = () => prisma.quote.findUnique({ where: { id: q.id } });
    await fn({
      prisma, m, q, fila,
      aceptar: (body = {}) => llamar(publicas, 'post', '/:token/decision', { params: { token }, body: { decision: 'accept', ...body }, headers: {}, ip: '127.0.0.1', socket: {} }),
      aceptado: async () => { for (let i = 0; i < 400; i += 1) { if ((await fila()).status === 'accepted') return; await esperar(5); } throw new Error('🔴 no se ha aceptado'); },
      guardarPlazos: async (nuevo) => {
        const { updatedAt } = await fila();
        return llamar(presupuestos, 'patch', '/:id/billing-plan', reqDeSesion({ rol: 'admin', merchantId: m.id, params: { id: String(q.id) }, query: {}, body: { customBillingPlan: nuevo, version: updatedAt.toISOString() }, headers: {} }));
      },
      facturarTramo: () => llamar(presupuestos, 'post', '/:id/invoice', reqDeSesion({ rol: 'admin', merchantId: m.id, params: { id: String(q.id) }, query: {}, body: {}, headers: {} })),
      facturas: () => prisma.invoice.findMany({ where: { quoteId: q.id }, orderBy: { id: 'asc' } }),
      siguienteNumero: async () => (await prisma.merchant.findUnique({ where: { id: m.id } })).nextInvoiceNumber,
      /** Los cobros pedidos y los avisos de pago que le salen al cliente. */
      pedido: async (n) => {
        const avisos = () => globalThis.__waDryRunOutbox.filter((x) => x.to === TEL_CLIENTE);
        for (let i = 0; i < 100 && avisos().length < n; i += 1) await esperar(20);
        await esperar(50);
        return { cobros: cobros.slice(antes).filter((c) => c.merchant_id === m.id).map((c) => [c.amount, c.concept]), avisos: avisos().map((x) => JSON.stringify(x)) };
      },
    });
  });
}

/** Toma el cerrojo de serie del negocio, espera a que la aceptación llegue a él, corre `mientras` y suelta. */
async function conLaSerieTomada(o, mientras) {
  let aceptacion;
  let llego = false;
  const esperan = async (h, pid) => (await h.$queryRaw`SELECT count(*)::int AS n FROM pg_stat_activity WHERE ${pid}::int = ANY(pg_blocking_pids(pid))`)[0].n;
  await o.prisma.$transaction(async (h) => {
    const [{ pid }] = await h.$queryRaw`SELECT pg_backend_pid()::int AS pid`;
    await h.$executeRaw`SELECT pg_advisory_xact_lock(${NS_SERIE}::int, ${o.m.id}::int)`;
    aceptacion = o.aceptar();
    for (let i = 0; i < 200 && !llego; i += 1) { llego = await esperan(o.prisma, pid) > 0; await esperar(20); }
    await mientras(h);
  }, { timeout: 30000, maxWait: 10000 });
  const r = await aceptacion;
  assert.ok(llego, `🔴 NO HAY ESPERA: la aceptación no ha llegado a esperar. ${JSON.stringify(r)}`);
  return r;
}
const aceptadoSinAviso = (r) => assert.deepEqual([r.code, r.body.ok, r.body.quote?.status, r.body.facturaPendiente], [200, true, 'accepted', undefined], JSON.stringify(r));
const totales = async (o) => (await o.facturas()).map((f) => [Number(f.total), f.stageLabel]);

test('SCRUM-1986n · POSTGRES · los plazos se guardan antes de la factura → factura, cobro y aviso con los nuevos', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conPresupuesto({ customBillingPlan: SESENTA }, async (o) => {
  const r = await conLaSerieTomada(o, (h) => h.quote.update({ where: { id: o.q.id }, data: { customBillingPlan: TREINTA } }));
  aceptadoSinAviso(r);
  assert.deepEqual([await totales(o), Number(r.body.invoice.total)], [[[363, 'Anticipo']], 363]);
  const { cobros, avisos } = await o.pedido(1);
  assert.deepEqual([cobros.length, cobros[0][0], avisos.length], [1, 363, 1]);
  assert.match(cobros[0][1], /Anticipo/);
  assert.match(avisos[0], /Anticipo.*363,00/);
  assert.equal((await o.facturarTramo()).code, 201);
  assert.deepEqual(await totales(o), [[363, 'Anticipo'], [847, 'Final']]);
}));

test('SCRUM-1986n · POSTGRES · primero la aceptación → su factura es la de siempre y los plazos reciben su 409', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conPresupuesto({ customBillingPlan: SESENTA }, async (o) => {
  let plazos;
  const r = await conLaSerieTomada(o, async () => { plazos = o.guardarPlazos(TREINTA); await esperar(300); });
  const p = await plazos;
  aceptadoSinAviso(r);
  assert.deepEqual([p.code, p.body.error], [409, 'tramo_emitido_intocable'], JSON.stringify(p));
  assert.deepEqual([await totales(o), (await o.fila()).customBillingPlan], [[[726, 'Señal']], SESENTA]);
}));

test('SCRUM-1986n · POSTGRES · el presupuesto deja de tener plazos → aceptado, sin factura, sin número y sin cobro', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conPresupuesto({ paymentTerms: 'FULL_UPFRONT' }, async (o) => {
  const numero = await o.siguienteNumero();
  const r = await conLaSerieTomada(o, (h) => h.quote.update({ where: { id: o.q.id }, data: { paymentTerms: 'MANUAL' } }));
  aceptadoSinAviso(r);
  assert.deepEqual([r.body.invoice, r.body.quote.paymentTerms, await totales(o), await o.siguienteNumero(), await o.pedido(0)], [null, 'MANUAL', [], numero, { cobros: [], avisos: [] }]);
}));

test('SCRUM-1986n · POSTGRES · a la vez y sin fijar el orden → la factura es siempre la del plan que queda', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  for (let vuelta = 0; vuelta < 12; vuelta += 1) {
    await conPresupuesto({ customBillingPlan: SESENTA }, async (o) => {
      const numero = await o.siguienteNumero();
      const aceptacion = o.aceptar();
      if (vuelta % 3) await o.aceptado(); // dos de cada tres, en cuanto está aceptado; la otra, a la vez que el enlace
      const [r, p] = await Promise.all([aceptacion, o.guardarPlazos(TREINTA)]);
      aceptadoSinAviso(r);
      assert.ok([200, 409].includes(p.code), JSON.stringify(p));
      const plan = (await o.fila()).customBillingPlan;
      assert.deepEqual(plan, p.code === 200 ? TREINTA : SESENTA);
      const facturado = await totales(o);
      assert.deepEqual(facturado, [[p.code === 200 ? 363 : 726, plan[0].label]], `vuelta ${vuelta}: ${JSON.stringify(p)}`);
      assert.equal(await o.siguienteNumero(), numero + 1);
      await o.pedido(1);
    });
  }
});
