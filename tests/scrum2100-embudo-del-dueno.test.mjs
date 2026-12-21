// tests/scrum2100-embudo-del-dueno.test.mjs — SCRUM-2100
//
// EL BLOQUE DEL DUEÑO EN `/admin/metrics/platform-funnel`: activos por semana, minutos hasta el
// primer envío, quién paga y cobro antes del inicio del trabajo, sin las cuentas demo/QA/prueba.
//
// Definición FIRMADA (21-dic-2026, 00:57Z, tarjeta decisiones-piloto-21dic): «activo = envía al
// menos un presupuesto a un cliente real en la semana».
//
//   ① POR EFECTO, con la base doblada: `getPlatformFunnel(ahora)` REAL de `dist/` sobre filas
//      fijas; cada cifra se escribe a mano desde las filas, no desde el código.
//   ② LA CIFRA CUADRA CON SUS FILAS (aceptación del ticket): contra el banco desechable de
//      `LIBRO_PG_URL`, una cuenta de prueba creada por `withMerchant`; su fila del embudo se
//      compara con un `SELECT` crudo de las mismas tablas. Sin banco, SKIP con su motivo.
//
// Ninguna fila de un comercio real: todo son cuentas inventadas aquí.
import './_staging-db.mjs'; // SCRUM-60: fail-closed anti-prod (SCRUM-876e: el primero, antes del banco)
import { URL_BANCO } from './_banco-libro.mjs'; // pone DATABASE_URL al banco ANTES de cargar prisma
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const RAIZ = path.resolve(import.meta.dirname, '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));
const R_PRISMA = require_.resolve('./dist/core/db/prisma.js');
const R_SERVICIO = require_.resolve('./dist/modules/metrics/domain/metrics.service.js');

// ── ① LA BASE DOBLADA ──────────────────────────────────────────────────────────────────────────
// Lunes 21-dic-2026 a mediodía: la semana actual empieza el 21 y la anterior el 14.
const AHORA = new Date('2026-12-21T12:00:00.000Z');
const ALTA = new Date('2026-11-02T08:00:00.000Z');
const min = (d, m) => new Date(d.getTime() + m * 60_000);
const cuenta = (id, email, extra = {}) => ({
  id, name: `Cuenta ${id}`, email, createdAt: ALTA, acquisitionSource: null, plan: 'trial',
  isPlatformOwner: false, subscriptionStatus: null, stripeSubscriptionId: null, ...extra,
});
const CUENTAS = [
  cuenta(1, 'demo@yaqu.app'),                                   // fuera: demo
  cuenta(2, 'duena@example-plataforma.es', { isPlatformOwner: true }), // fuera: dueño
  cuenta(3, 'taller+qa@gmail.com'),                             // fuera: qa
  cuenta(4, 'ana@fontaneria-ana.es', { plan: 'pro', subscriptionStatus: 'active', stripeSubscriptionId: 'sub_x' }), // cercano, paga por Stripe
  cuenta(5, 'luis@reformas-luis.es', { plan: 'equipo' }),       // desconocido, plan sin Stripe
  cuenta(6, 'pepe@electricidad-pepe.es'),                       // desconocido, no paga, no envía
  cuenta(7, 'alguien@prueba.test'),                             // fuera: prueba
  cuenta(8, 'otro@carpinteria-otro.es'),                        // fuera: lista
];
const ENVIOS = [
  { merchantId: 4, createdAt: new Date('2026-12-21T09:00:00.000Z') },
  { merchantId: 4, createdAt: new Date('2026-12-15T10:00:00.000Z') },
  { merchantId: 5, createdAt: new Date('2026-12-16T10:00:00.000Z') },
  // La fila siguiente ES la del demo en la base doblada (sin BD): el caso mide que su envío no suma.
  { merchantId: 1, createdAt: new Date('2026-12-21T09:30:00.000Z') }, // MERCHANT DEMO A PROPOSITO (SCRUM-409): demo fuera del embudo
  { merchantId: 3, createdAt: new Date('2026-12-14T09:30:00.000Z') }, // qa: no cuenta
  { merchantId: 8, createdAt: new Date('2026-12-21T09:30:00.000Z') }, // lista: no cuenta
  { merchantId: 6, createdAt: new Date('2026-01-05T09:30:00.000Z') }, // fuera de la ventana
];
const PRIMEROS = [
  { merchantId: 4, _min: { createdAt: min(ALTA, 30) } },
  { merchantId: 5, _min: { createdAt: min(ALTA, 90) } },
  { merchantId: 3, _min: { createdAt: min(ALTA, 5) } },
];
const INICIO_100 = new Date('2026-12-10T08:00:00.000Z');
const INICIO_101 = new Date('2026-12-11T08:00:00.000Z');
const TRABAJOS = [
  { id: 100, merchantId: 5, quoteId: 500 },
  { id: 101, merchantId: 5, quoteId: 501 },
  { id: 102, merchantId: 4, quoteId: 502 }, // sin parte: sin inicio medible
  { id: 103, merchantId: 4, quoteId: 503 },
];
const PARTES = [
  { jobId: 100, _min: { createdAt: INICIO_100 } },
  { jobId: 101, _min: { createdAt: INICIO_101 } },
  { jobId: 103, _min: { createdAt: INICIO_101 } },
];
// Uno ANTES y dos DESPUÉS, a propósito: con uno y uno, «antes» y «después» darían la misma cifra.
const COBRO_CHARGE = [{ id: 500, charge: { paidAt: min(INICIO_100, -60) } }];           // antes
const COBRO_FACTURA = [
  { fechaCobro: min(INICIO_101, 24 * 60), invoice: { quoteId: 501 } },                  // después
  { fechaCobro: min(INICIO_101, 60), invoice: { quoteId: 503 } },                       // después
];

const llamadas = [];
const modelo = (nombre) => new Proxy({}, {
  get: (_t, metodo) => async (args) => {
    llamadas.push({ q: `${nombre}.${String(metodo)}`, args });
    const k = `${nombre}.${String(metodo)}`;
    if (k === 'merchant.findMany') return CUENTAS;
    if (k === 'customerEvent.findMany') {
      const desde = args?.where?.createdAt?.gte;
      return ENVIOS.filter((e) => !desde || e.createdAt >= desde);
    }
    if (k === 'customerEvent.groupBy') return PRIMEROS;
    if (k === 'job.findMany') return TRABAJOS;
    if (k === 'parteTrabajo.groupBy') return PARTES;
    if (k === 'quote.findMany') return COBRO_CHARGE;
    if (k === 'invoicePayment.findMany') return COBRO_FACTURA;
    if (metodo === 'groupBy' || metodo === 'findMany') return [];
    throw new Error(`🔴 el embudo pidió ${k}, que este doble no conoce`);
  },
});

async function embudoDoblado() {
  const anterior = require_.cache[R_PRISMA];
  const prisma = new Proxy({}, { get: (_t, nombre) => modelo(String(nombre)) });
  require_.cache[R_PRISMA] = { id: R_PRISMA, filename: R_PRISMA, loaded: true, exports: { prisma } };
  delete require_.cache[R_SERVICIO];
  const antes = { c: process.env.EMBUDO_CERCANOS, e: process.env.EMBUDO_EXCLUIDOS };
  process.env.EMBUDO_CERCANOS = '4, x, 0';
  process.env.EMBUDO_EXCLUIDOS = '8';
  try {
    return await require_(R_SERVICIO).getPlatformFunnel(AHORA);
  } finally {
    for (const [k, v] of [['EMBUDO_CERCANOS', antes.c], ['EMBUDO_EXCLUIDOS', antes.e]]) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
    delete require_.cache[R_SERVICIO];
    if (anterior) require_.cache[R_PRISMA] = anterior; else delete require_.cache[R_PRISMA];
  }
}

test('SCRUM-2100 ① activos por semana: sólo cuentas dentro del embudo, cercano aparte', async () => {
  const r = await embudoDoblado();
  assert.ok(r.dueno, '🔴 la respuesta no trae el bloque `dueno`');
  assert.equal(r.dueno.definicionActivo, 'quote_sent_en_la_semana');
  assert.equal(r.dueno.semanas.length, 12);
  assert.deepEqual(r.dueno.semanas.at(-1), { semana: '2026-12-21', activos: 1, cercano: 1, desconocido: 0 });
  assert.deepEqual(r.dueno.semanas.at(-2), { semana: '2026-12-14', activos: 2, cercano: 1, desconocido: 1 });
  assert.equal(r.dueno.semanas[0].semana, '2026-10-05');
  const resto = r.dueno.semanas.slice(0, -2).reduce((s, w) => s + w.activos, 0);
  assert.equal(resto, 0, 'ninguna otra semana tiene envíos de cuentas dentro');
  // La consulta de envíos pide la ventana: desde el lunes de la semana más antigua.
  const envios = llamadas.find((l) => l.q === 'customerEvent.findMany');
  assert.equal(envios.args.where.type, 'quote_sent');
  assert.equal(envios.args.where.createdAt.gte.toISOString(), '2026-10-05T00:00:00.000Z');
});

test('SCRUM-2100 ① minutos hasta el primer envío, quién paga y fuera del embudo', async () => {
  const r = await embudoDoblado();
  assert.deepEqual(r.dueno.minutosHastaPrimerEnvio, {
    cercano: { cuentas: 1, conEnvio: 1, medianaMinutos: 30 },
    desconocido: { cuentas: 2, conEnvio: 1, medianaMinutos: 90 },
  });
  assert.deepEqual(r.dueno.pago, { stripe_activa: 1, stripe_impagada: 0, plan_manual: 1, no_paga: 1 });
  assert.deepEqual(r.dueno.excluidas, { demo: 1, dueno: 1, lista: 1, qa: 1, prueba: 1 });
});

test('SCRUM-2100 ① cobro antes del inicio: el primer parte es el inicio; sin parte no cuenta', async () => {
  const r = await embudoDoblado();
  assert.deepEqual(r.dueno.senalAntesDelInicio, { trabajosConInicio: 3, cobroAntesDelInicio: 1 });
  const fila5 = r.merchants.find((m) => m.id === 5);
  assert.equal(fila5.trabajosConInicio, 2);
  assert.equal(fila5.cobroAntesDelInicio, 1);
  const fila4 = r.merchants.find((m) => m.id === 4);
  assert.equal(fila4.trabajosConInicio, 1, 'el trabajo 102 no tiene parte: no cuenta');
  assert.equal(fila4.cobroAntesDelInicio, 0);
});

test('SCRUM-2100 ① la fila de cada cuenta lleva su marca y no saca el correo', async () => {
  const r = await embudoDoblado();
  const porId = new Map(r.merchants.map((m) => [m.id, m]));
  assert.deepEqual(
    [...porId.values()].map((m) => [m.id, m.fueraDelEmbudo, m.cercania]),
    [[1, 'demo', 'desconocido'], [2, 'dueno', 'desconocido'], [3, 'qa', 'desconocido'], [4, null, 'cercano'],
      [5, null, 'desconocido'], [6, null, 'desconocido'], [7, 'prueba', 'desconocido'], [8, 'lista', 'desconocido']],
  );
  assert.equal(porId.get(4).enviosEnLaVentana, 2);
  assert.equal(porId.get(6).enviosEnLaVentana, 0, 'el envío de enero queda fuera de la ventana');
  assert.equal(porId.get(6).minutosHastaPrimerEnvio, null);
  assert.equal(porId.get(3).minutosHastaPrimerEnvio, 5, 'la fila de una cuenta fuera sí lleva su cifra');
  for (const m of r.merchants) assert.equal('email' in m, false, `la fila ${m.id} saca el correo`);
  // Lo de antes sigue igual: el embudo de V0-3 no cambia de forma.
  assert.deepEqual(Object.keys(r).sort(), ['bySource', 'dueno', 'merchants', 'paidVia', 'quoteCreatedVia', 'steps']);
});

// ── ② LA CIFRA CUADRA CON SUS FILAS (banco desechable) ────────────────────────────────────────
test('SCRUM-2100 ② una cuenta de prueba: su fila del embudo cuadra con sus filas en la base', {
  skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable: receta en docs/RUNBOOKS.md)',
}, async () => {
  const { withMerchant } = await import('./_merchant-fixture.mjs');
  const { prisma } = await import('../dist/core/db/prisma.js');
  delete require_.cache[R_SERVICIO];
  const { getPlatformFunnel } = require_(R_SERVICIO);
  const ahora = new Date();
  const hace = (dias) => new Date(ahora.getTime() - dias * 86_400_000);

  await withMerchant(prisma, { name: 'Cuadre 2100', email: `cuadre-2100-${Date.now()}@test.local`, country: 'ES', createdAt: hace(30) }, async (m) => {
    const alta = (await prisma.merchant.findUnique({ where: { id: m.id }, select: { createdAt: true } })).createdAt;
    const cli = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente cuadre', phone: '+34000000210' } });
    for (const [dias, tipo] of [[0, 'quote_sent'], [1, 'quote_sent'], [21, 'quote_sent'], [0, 'payment_received']]) {
      await prisma.customerEvent.create({
        data: { merchantId: m.id, customerId: cli.id, type: tipo, title: 't', createdAt: hace(dias) },
      });
    }
    const cobro = await prisma.charge.create({
      data: { merchantId: m.id, customerId: cli.id, concept: 'c', amount: 10, currency: 'EUR', method: 'manual', status: 'paid', paidAt: hace(3) },
    });
    const q = await prisma.quote.create({
      data: { merchantId: m.id, customerId: cli.id, status: 'accepted', total: 10, currency: 'EUR', lines: [], chargeId: cobro.id },
    });
    const job = await prisma.job.create({ data: { merchantId: m.id, customerId: cli.id, quoteId: q.id } });
    await prisma.parteTrabajo.create({
      data: { merchantId: m.id, jobId: job.id, numero: `P-2100-${m.id}`, fecha: hace(2), lineas: [] },
    });

    const r = await getPlatformFunnel(ahora);
    const fila = r.merchants.find((x) => x.id === m.id);
    assert.ok(fila, 'la cuenta de prueba no sale en el embudo');
    assert.equal(fila.fueraDelEmbudo, 'prueba', 'un correo @test.local es una cuenta de prueba');

    // Las filas, en SQL crudo y sin pasar por el servicio.
    const desde = new Date(`${r.dueno.semanas[0].semana}T00:00:00.000Z`);
    const [envios] = await prisma.$queryRaw`SELECT count(*)::int AS n FROM customer_events
      WHERE merchant_id = ${m.id} AND type = 'quote_sent' AND created_at >= ${desde}`;
    const [primero] = await prisma.$queryRaw`SELECT min(created_at) AS t FROM customer_events
      WHERE merchant_id = ${m.id} AND type = 'quote_sent'`;
    const [trab] = await prisma.$queryRaw`SELECT count(DISTINCT j.id)::int AS n FROM jobs j
      JOIN partes_trabajo p ON p.job_id = j.id WHERE j.merchant_id = ${m.id} AND j.quote_id IS NOT NULL`;
    const [antes] = await prisma.$queryRaw`SELECT count(*)::int AS n FROM jobs j
      JOIN quotes q ON q.id = j.quote_id JOIN charges c ON c.id = q."chargeId"
      WHERE j.merchant_id = ${m.id} AND c.status = 'paid'
        AND c.paid_at < (SELECT min(p.created_at) FROM partes_trabajo p WHERE p.job_id = j.id)`;

    assert.equal(fila.enviosEnLaVentana, envios.n);
    assert.equal(fila.minutosHastaPrimerEnvio, Math.round((new Date(primero.t) - alta) / 60_000));
    assert.equal(fila.trabajosConInicio, trab.n);
    assert.equal(fila.cobroAntesDelInicio, antes.n);
    // Y las filas son las que se sembraron: control de que el SELECT no cuadra por estar vacío.
    assert.deepEqual([envios.n, trab.n, antes.n], [3, 1, 1]);
  });
});
