// tests/scrum2202f-solo-el-plazo-que-se-ve-postgres.test.mjs — SCRUM-2202 (f)
//
// EL PLAZO QUE SE ESTÁ VIENDO, CONTRA POSTGRES DE VERDAD: dos peticiones a la vez del mismo plazo dan una factura, y si
// los plazos cambian entre verlos y pulsar no sale ninguna. Que una petición espere a la otra lo hace el motor; la
// base en memoria de `scrum2202f-solo-el-plazo-que-se-ve.test.mjs` no lo hace.
//
// GATEADO por `LIBRO_PG_URL`: un Postgres DESECHABLE (loopback, base terminada en `_test`; receta en
// `docs/RUNBOOKS.md`). CI lo pone en el paso de tests del check obligatorio. Sin la variable, los casos se SALTAN
// con su motivo; con una que no sea un banco desechable, el fichero LANZA y no toca nada (este test EMITE FACTURAS).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

// ANTES de cargar `dist/`: WhatsApp en dry-run, el cobro a un puerto donde no escucha nadie, y nada sale de aquí.
process.env.WHATSAPP_DRY_RUN = '1';
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1:1';
const conectar = net.Socket.prototype.connect;
net.Socket.prototype.connect = function soloAqui(...a) {
  const o = Array.isArray(a[0]) ? a[0][0] : a[0];
  const host = o && typeof o === 'object' ? o.host : a[1];
  assert.ok(!host || ['127.0.0.1', 'localhost', '::1'].includes(host), `🔴 SALE A LA RED: ${host}`);
  return conectar.apply(this, a);
};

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
  dirPdf = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-2202f-'));
  process.env.RAILWAY_VOLUME_MOUNT_PATH = dirPdf;
}

const NS_SERIE = 1749; // `SERIE_LOCK_NS`
const LINEAS = [{ concept: 'Reforma del baño', qty: 1, price: 1000, tax: 0.21 }];
const MITADES = [{ label: 'Anticipo', percentage: 0.5 }, { label: 'Final', percentage: 0.5 }];
const TREINTA = [{ label: 'Anticipo', percentage: 0.3 }, { label: 'Final', percentage: 0.7 }];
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

/** Un trabajo terminado con 1.210 € aceptados, 605 + 605. Lo que se manda es lo que dan las lecturas de verdad. */
async function conObra(fn) {
  const { prisma, trabajos, presupuestos } = await cargar();
  await withMerchant(prisma, { name: 'QA SCRUM-2202f', email: `qa-2202f-${crypto.randomUUID()}@test.local`, taxId: 'B12345678', flags: { INVOICING_ES_ENABLED: true }, llevaLibrosPorSii: false }, async (m) => {
    const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Clienta de Lugo' } });
    const q = await prisma.quote.create({ data: {
      merchantId: m.id, customerId: cliente.id, status: 'accepted', currency: 'EUR', total: '1210.00', lines: LINEAS, customBillingPlan: MITADES,
    } });
    const job = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, quoteId: q.id, status: 'terminado' } });
    await fn({
      prisma, m,
      presupuesto: {
        ve: async () => { const { nextStage: n } = (await llamar(presupuestos, 'get', '/:id', m.id, q.id)).body; return { tramo: n.index, importe: n.amount }; },
        factura: (visto) => llamar(presupuestos, 'post', '/:id/invoice', m.id, q.id, visto), exito: 201, codigo: 'version_superada',
      },
      trabajo: {
        ve: async () => (await llamar(trabajos, 'get', '/:id', m.id, job.id)).body.siguienteCobro,
        factura: (visto) => llamar(trabajos, 'post', '/:id/collect-rest', m.id, job.id, visto), exito: 200, codigo: 'trabajo_cambiado',
      },
      guardarPlazos: async (nuevo) => {
        const { updatedAt } = await prisma.quote.findUnique({ where: { id: q.id }, select: { updatedAt: true } });
        return llamar(presupuestos, 'patch', '/:id/billing-plan', m.id, q.id, { customBillingPlan: nuevo, version: updatedAt.toISOString() });
      },
      totales: async () => (await prisma.invoice.findMany({ where: { quoteId: q.id }, orderBy: { id: 'asc' }, select: { total: true } })).map((f) => Number(f.total)),
      siguienteNumero: async () => (await prisma.merchant.findUnique({ where: { id: m.id }, select: { nextInvoiceNumber: true } })).nextInvoiceNumber,
    });
  });
}

/** Toma el cerrojo de serie, espera a ver detrás de él a las `n` peticiones de `lanzar`, y lo suelta. */
async function aLaVez(o, n, lanzar) {
  let peticiones;
  let visto = 0;
  await o.prisma.$transaction(async (h) => {
    await h.$executeRaw`SELECT pg_advisory_xact_lock(${NS_SERIE}::int, ${o.m.id}::int)`;
    peticiones = Promise.all(lanzar());
    for (let i = 0; i < 300 && visto < n; i += 1) {
      await esperar(20);
      [{ n: visto }] = await o.prisma.$queryRaw`SELECT count(*)::int AS n FROM pg_locks WHERE locktype = 'advisory' AND NOT granted
        AND classid = ${NS_SERIE}::int AND objid = ${o.m.id}::int AND database = (SELECT oid FROM pg_database WHERE datname = current_database())`;
    }
  }, { timeout: 30000, maxWait: 10000 });
  const r = await peticiones;
  assert.equal(visto, n, `🔴 NO HAY ESPERA: solo han llegado ${visto} de ${n}. ${JSON.stringify(r)}`);
  return r;
}
/** De esas respuestas, una factura y las demás dicen que el plazo ya es otro. */
const unaSola = (r, pares) => {
  const bien = r.filter((x, i) => x.code === pares[i].exito);
  assert.equal(bien.length, 1, JSON.stringify(r));
  r.forEach((x, i) => { if (!bien.includes(x)) assert.deepEqual([x.code, x.body], [409, { error: pares[i].codigo }]); });
};

test('SCRUM-2202f · POSTGRES · el mismo plazo pedido a la vez → una factura, y el siguiente se factura al verlo', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  for (const cuales of [['presupuesto', 'presupuesto'], ['trabajo', 'trabajo'], ['presupuesto', 'trabajo'], ['trabajo', 'presupuesto', 'trabajo', 'presupuesto']]) {
    await conObra(async (o) => {
      const caminos = cuales.map((c) => o[c]);
      const vistos = await Promise.all(caminos.map((c) => c.ve()));
      const numero = await o.siguienteNumero();
      const r = await aLaVez(o, cuales.length, () => caminos.map((c, i) => c.factura(vistos[i])));
      unaSola(r, caminos);
      assert.deepEqual([await o.totales(), await o.siguienteNumero()], [[605], numero + 1], `🔴 ${cuales}`);
      const otra = await caminos[0].factura(await caminos[0].ve());
      assert.equal(otra.code, caminos[0].exito, JSON.stringify(otra));
      assert.deepEqual(await o.totales(), [605, 605]);
    });
  }
});

test('SCRUM-2202f · POSTGRES · los plazos cambian entre verlos y pulsar → no sale factura, y sale con los nuevos al volver a verlos', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  for (const cual of ['presupuesto', 'trabajo']) {
    await conObra(async (o) => {
      const c = o[cual];
      const visto = await c.ve();
      const numero = await o.siguienteNumero();
      assert.equal((await o.guardarPlazos(TREINTA)).code, 200);
      const r = await c.factura(visto);
      assert.deepEqual([r.code, r.body, await o.totales(), await o.siguienteNumero()], [409, { error: c.codigo }, [], numero], `🔴 ${cual}`);
      const bien = await c.factura(await c.ve());
      assert.equal(bien.code, c.exito, JSON.stringify(bien));
      assert.deepEqual(await o.totales(), [363]);
    });
  }
});

test('SCRUM-2202f · POSTGRES · control: sin decir el plazo, dos a la vez facturan los dos que tocan', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, () => conObra(async (o) => {
  const r = await aLaVez(o, 2, () => [o.presupuesto.factura({}), o.trabajo.factura({})]);
  assert.deepEqual(r.map((x) => x.code), [201, 200]);
  assert.deepEqual(await o.totales(), [605, 605]);
}));
