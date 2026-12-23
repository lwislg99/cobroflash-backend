// tests/scrum2032-de-que-esta-hecho-por-cobrar.test.mjs — SCRUM-2032
//
// 🔴 «POR COBRAR» VALÍA UNA CIFRA EN EL INICIO Y OTRA EN TRABAJOS, CON EL MISMO NOMBRE.
//
// Medido en +qa/46 (c.24055): Inicio 18,15 €, Trabajos 1.574,21 €. Las dos son correctas: el Inicio cuenta
// facturas pendientes y Trabajos suma además lo aceptado que aún no se ha facturado. Opción A (c.24058):
// los totales NO cambian; cada pantalla dice de qué está hecha su cifra.
//
//   · Trabajos: «{x} en facturas · {y} aceptado sin facturar · {n} trabajos sin importe» («1 trabajo sin importe»)
//   · Inicio:   «{x} en facturas por cobrar ({n})»
//
// Lo que se fija: el total es el de antes, al céntimo; {x} + {y} = el total que se pinta; lo facturado lo manda
// el servidor (`totalFacturado`, el mismo valor que ya entra en el eje) y al operario no le llega.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { trabajo } from '../scripts/_trabajos-917.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const normal = (s) => String(s || '').replace(/[\s\xa0]+/g, ' ').trim();
const centimos = (s) => Number(normal(s).replace(/[^\d,-]/g, '').replace(',', ''));

/** Pinta las cifras de la lista de verdad y devuelve la de «Por cobrar» (o `null` si no sale). */
const { ctx, mk } = cargarDashboard(RAIZ);
function porCobrar(jobs) {
  const zona = mk('div');
  ctx.pintarCifrasDeLaLista(zona, jobs, true);
  const caja = todos(zona).find((n) => /jobs-cifra-dinero/.test(String(n.className || '')));
  if (!caja) return null;
  const de = (c) => { const n = todos(caja).find((x) => String(x.className || '') === c); return n ? normal(n.textContent) : null; };
  return { rotulo: de('jobs-cifra-rotulo'), valor: de('jobs-cifra-valor'), pie: de('jobs-cifra-pie') };
}
const T = (id, o) => ({ ...trabajo(id, 'Cliente ' + id, { status: 'en_curso', ...o }), totalFacturado: o.facturado ?? 0 });

// Las mismas proporciones que +qa: facturas pendientes sueltas, un aceptado sin facturar y uno sin importe.
const COMO_QA = [
  T(94, { ref: 12.1, facturado: 12.1 }),
  T(95, { ref: 6.05, facturado: 6.05, status: 'terminado' }),
  T(112, { ref: 1556.06 }),
  T(77, { ref: 72.6, cobrado: 72.6, facturado: 72.6 }), // cobrado entero: no suma en ninguna parte
  T(130, {}),
  T(131, {}),
  T(140, { ref: 999, facturado: 999, status: 'cerrado' }), // cerrado: no entra, como antes
];

test('SCRUM-2032 · 🔴 Trabajos dice de qué está hecho «Por cobrar», y el total es el de siempre', () => {
  assert.deepEqual(porCobrar(COMO_QA), {
    rotulo: 'Por cobrar',
    valor: '1.574,21 €',
    pie: '18,15 € en facturas · 1.556,06 € aceptado sin facturar · 2 trabajos sin importe',
  });
});

test('SCRUM-2032 · singular firmado: «1 trabajo sin importe» (c.24060)', () => {
  assert.equal(porCobrar([T(1, { ref: 10 }), T(2, {})]).pie, '10,00 € aceptado sin facturar · 1 trabajo sin importe');
});

test('SCRUM-2032 · la parte que vale cero no se pinta', () => {
  assert.equal(porCobrar([T(1, { ref: 10, facturado: 10 })]).pie, '10,00 € en facturas');
  assert.equal(porCobrar([T(1, { ref: 10 })]).pie, '10,00 € aceptado sin facturar');
  assert.equal(porCobrar([T(1, { ref: 10, facturado: 10, cobrado: 10 })]).pie, null);
});

test('SCRUM-2032 · 🔴 una factura que no sale del presupuesto también cuenta «en facturas» (c.24057)', () => {
  // 100 € aceptados y una factura de parte de 50 € sin cobrar: son 50 y 50, no 0 y 100.
  const j = { ...T(1, { ref: 100, facturado: 50 }), remaining: { amount: 100, currency: 'EUR' } };
  assert.equal(porCobrar([j]).pie, '50,00 € en facturas · 50,00 € aceptado sin facturar');
  // Con lo cobrado por encima de lo facturado, «en facturas» se queda en cero: nunca negativo.
  assert.equal(porCobrar([T(1, { ref: 100, cobrado: 30, facturado: 20 })]).pie, '70,00 € aceptado sin facturar');
  // Y nunca pasa de lo que falta, aunque el servidor mandara un importe de referencia menor que lo facturado.
  assert.equal(porCobrar([T(1, { ref: 100, facturado: 150 })]).pie, '100,00 € en facturas');
  // Facturado de más: todo lo que falta está en facturas.
  assert.equal(porCobrar([T(1, { ref: 150, cobrado: 50, facturado: 150 })]).pie, '100,00 € en facturas');
});

test('SCRUM-2032 · 🔴 {x} + {y} = el total pintado, al céntimo, en 400 listas', () => {
  // Semilla fija: importes con céntimos que en coma flotante no suman exacto.
  let s = 2032;
  const azar = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
  let conLasDos = 0;
  for (let i = 0; i < 400; i++) {
    const jobs = Array.from({ length: 1 + azar(30) }, (_, k) => {
      const ref = azar(500000) / 100;
      return T(k + 1, { ref, cobrado: azar(3) ? 0 : azar(Math.round(ref * 100) + 1) / 100, facturado: azar(Math.round(ref * 100) + 1) / 100 });
    });
    // El total esperado, en céntimos ENTEROS y por separado de lo que hace la pantalla.
    const total = jobs.reduce((a, j) => a + Math.max(0, Math.round(j.importeReferencia * 100) - Math.round(j.totalCobrado * 100)), 0);
    const c = porCobrar(jobs);
    assert.equal(centimos(c.valor), total, `🔴 lista ${i}: el total de «Por cobrar» ha cambiado`);
    const partes = (c.pie || '').split(' · ').filter(Boolean);
    if (partes.length === 2) conLasDos++;
    assert.equal(partes.reduce((a, p) => a + centimos(p), 0), total, `🔴 lista ${i}: «${c.pie}» no suma ${c.valor}`);
  }
  assert.ok(conLasDos > 200, `🔴 CIEGO: solo ${conLasDos} listas de 400 pintan las dos partes`);
});

test('SCRUM-2032 · si el servidor no manda lo facturado, la cifra sale y el reparto se calla', () => {
  const sin = T(1, { ref: 100 }); delete sin.totalFacturado;
  assert.deepEqual(porCobrar([sin, T(2, {})]), { rotulo: 'Por cobrar', valor: '100,00 €', pie: '1 trabajo sin importe' });
});

// ── EL INICIO ───────────────────────────────────────────────────────────────────────────────

function heroe(data) {
  const { ctx, mk } = cargarDashboard(RAIZ);
  const el = mk('div'); el.id = 'home-hero';
  ctx.document.body.appendChild(el);
  ctx.renderHero(data);
  const m = /home-hero-sub">([^<]*)</.exec(String(el.innerHTML || ''));
  const t = /home-hero-amount">([^<]*)</.exec(String(el.innerHTML || ''));
  assert.ok(m && t, '🔴 CIEGO: el héroe no se ha pintado');
  return { total: normal(t[1]), sub: normal(m[1]) };
}

test('SCRUM-2032 · 🔴 el Inicio dice «en facturas por cobrar», con el mismo total', () => {
  assert.deepEqual(heroe({ pendingAmount: 18.15, pendingCount: 6, awaitingAmount: 0, quotesAwaiting: 0 }),
    { total: '18,15 €', sub: '18,15 € en facturas por cobrar (6)' });
  assert.deepEqual(heroe({ pendingAmount: 10, pendingCount: 1, awaitingAmount: 5, quotesAwaiting: 2 }),
    { total: '15,00 €', sub: '10,00 € en facturas por cobrar (1) · 5,00 € esperando el sí (2 presupuestos)' });
});

// ── EL SERVIDOR: el campo añadido, y quién no lo ve ───────────────────────────────────────────

const RUTAS = '../dist/modules/jobs/app/routes/jobs.routes.js';
const DIA = new Date(Date.UTC(2026, 11, 1, 9));
// Trabajo 1: 100 € aceptados; una factura de PARTE de 50 € pendiente y otra de 30 € anulada.
const FACTURAS = [[501, '50.00', 'pending'], [502, '30.00', 'annulled']].map(([id, total, status]) => ({
  id, merchantId: MERCHANT, quoteId: null, number: 'F' + id, total, currency: 'EUR', createdAt: DIA, pdfUrl: '',
  type: 'F1', status, paidAt: null, chargeId: null, stageLabel: null, rectifiesId: null, lines: [],
}));
const JOB = {
  id: 1, merchantId: MERCHANT, quoteId: 201, customerId: null, operarioId: null, assignedUserId: 7, titulo: null,
  status: 'en_curso', scheduledAt: null, totalAceptado: '100.00', totalCobrado: '0', createdAt: DIA, updatedAt: DIA,
};
const QUOTE = {
  id: 201, quoteNumber: 201, revision: 0, status: 'accepted', total: '100.00', currency: 'EUR', paymentTerms: 'FULL',
  customBillingPlan: null, discountGlobalAmount: null, jobId: 1, lines: [{ concept: 'L', qty: 1, unitPrice: 1, vatRate: 21 }], Invoice: [],
};
async function filaDeLaLista(rol) {
  inyectarBase({
    'job.findMany': () => [{ ...JOB }],
    'quote.findUnique': () => ({ ...QUOTE }),
    'quote.findMany': ({ where, select }) => (where?.jobId !== undefined ? [] : select?.charge ? [{ id: 201, charge: null, Invoice: [] }] : [{ ...QUOTE }]),
    'parteTrabajo.findMany': () => FACTURAS.map((f, i) => ({ id: 13 + i, merchantId: MERCHANT, jobId: 1, invoiceId: f.id, numero: 'PT-' + i, fecha: DIA, estado: 'facturado', lineas: [] })),
    'expense.findMany': () => [],
    'invoice.findMany': ({ where }) => FACTURAS.filter((f) => !where?.id?.in || where.id.in.includes(f.id)).map((f) => ({ ...f })),
  }, [RUTAS]);
  const capa = moduloDeDist(RUTAS).default.stack.find((l) => l.route && l.route.path === '/' && l.route.methods.get);
  const out = {};
  const res = { status(s) { out.status = s; return res; }, json(j) { out.data = j; return res; } };
  await capa.route.stack[capa.route.stack.length - 1].handle(
    reqDeSesion({ rol, merchantId: MERCHANT, query: {}, teamMemberId: rol === 'admin' ? null : 7 }), res);
  assert.ok(Array.isArray(out.data) && out.data.length === 1, `🔴 CIEGO: la lista no trae el trabajo: ${JSON.stringify(out)}`);
  return out.data[0];
}

test('SCRUM-2032 · 🔴 la lista manda lo facturado del trabajo, sin las anuladas y sin mover las otras cifras', async () => {
  const j = await filaDeLaLista('admin');
  assert.equal(j.totalFacturado, 50, '🔴 la lista no manda lo facturado del trabajo');
  assert.equal(j.importeReferencia, 100);
  assert.equal(j.totalCobrado, 0);
  // Y de punta a punta: lo que contesta el servidor, pintado.
  assert.deepEqual(porCobrar([j]), { rotulo: 'Por cobrar', valor: '100,00 €', pie: '50,00 € en facturas · 50,00 € aceptado sin facturar' });
});

test('SCRUM-2032 · 🔴 al operario lo facturado le llega vacío (SCRUM-1707)', async () => {
  const j = await filaDeLaLista('tecnico');
  assert.ok('totalFacturado' in j, '🔴 la forma del trabajo cambia para el operario');
  assert.equal(j.totalFacturado, null, '🔴 lo facturado le llega al operario');
  assert.equal(j.importeReferencia, 100, 'CONTROL: el importe de su trabajo lo sigue viendo');
});

// SCRUM-1731 · cada mutación, aplicada SOLA, tumba el test que nombra `cae`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobsView.js',
    cae: 'SCRUM-2032 · 🔴 una factura que no sale del presupuesto también cuenta «en facturas» (c.24057)',
    de: 'Math.min(falta, Math.max(0, facturado - cobrado))', a: 'Math.max(0, facturado - cobrado)' },
  { fichero: 'public/dashboard/js/jobsView.js',
    cae: 'SCRUM-2032 · 🔴 {x} + {y} = el total pintado, al céntimo, en 400 listas',
    de: 'total - enFacturasCts', a: 'total - enFacturasCts - 1' },
  { fichero: 'public/dashboard/js/jobsView.js',
    cae: 'SCRUM-2032 · si el servidor no manda lo facturado, la cifra sale y el reparto se calla',
    de: 'if (facturado === null) seSabeElReparto = false;', a: '' },
  { fichero: 'public/dashboard/js/homeView.js',
    cae: 'SCRUM-2032 · 🔴 el Inicio dice «en facturas por cobrar», con el mismo total',
    de: 'en facturas por cobrar (${count})', a: 'por cobrar (${count})' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    cae: 'SCRUM-2032 · 🔴 la lista manda lo facturado del trabajo, sin las anuladas y sin mover las otras cifras',
    de: 'totalFacturado: totalFacturadoDe(facturasDelTrabajo.filter(cuentaEnFacturas)),', a: 'totalFacturado: 0,' },
  { fichero: 'src/modules/jobs/domain/trabajoParaElRol.ts',
    cae: 'SCRUM-2032 · 🔴 al operario lo facturado le llega vacío (SCRUM-1707)',
    de: "if ('totalFacturado' in trabajo) out.totalFacturado = null;", a: '' },
];
