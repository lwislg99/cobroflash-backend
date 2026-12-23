// tests/scrum2016b-falta-contra-lo-facturado.test.mjs — SCRUM-2016, punto 2.
//
// 🔴 «LO QUE TE FALTA POR COBRAR» SE MIDE CONTRA EL MAYOR DE LO ACEPTADO Y LO FACTURADO.
//
// Decidido por el fundador: opción A (SCRUM-2016 c.23713; propuesta de S4 en c.23712). Medido en
// +qa/46, trabajo 77: aceptado 1,21 €, facturado y cobrado 72,60 € (la F260006, una «Factura del
// trabajo» sin presupuesto). La ficha decía «Cobrado del todo 1,21 €» y además «Has cobrado 71,39 € más
// de lo aceptado»: el aviso saltaba aunque lo cobrado era EXACTAMENTE lo facturado.
//
// La misma regla en los tres sitios que nombra el encargo, para que no se contradigan:
//   · la ficha (`jobDetailView.js`, la franja del dinero), que lee `importesDeCobro`;
//   · el aviso de cobro de más (`jobCobroHuecos.js`), que deja de saltar si lo cobrado cabe en lo facturado;
//   · la lista (`importeDeReferencia`, job.service.ts), por `importeReferencia` y `estadoCobro`.
//
// «Facturado» es lo VIGENTE: sin las anuladas, y la R1 netea su original (SCRUM-1272). Una anulada no
// sube lo que falta. Y cuenta toda factura del trabajo, venga de su presupuesto, de su parte o de su gasto:
// desde SCRUM-2016 p.1 el COBRADO también las suma (`recalcJobCobradoForJob`), que era la condición que
// SCRUM-2015 dejó escrita para meterlas en el eje.
//
// El aviso sigue diciendo «más de lo aceptado», literal firmado (SCRUM-887 c.15697): cuando salta, su
// importe es lo cobrado MENOS LO ACEPTADO, para que la frase siga siendo verdad. Lo que cambia es CUÁNDO
// salta: solo si lo cobrado tampoco cabe en lo facturado. Cero textos nuevos.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const require_ = createRequire(import.meta.url);
const G5 = require_(path.join(RAIZ, 'public/dashboard/js/jobCobroHuecos.js'));

/** Un trabajo de la pantalla: lo aceptado, lo cobrado y sus facturas. */
const trabajo = (aceptado, cobrado, facturas = []) => ({
  totalAceptado: aceptado, totalCobrado: cobrado, albaranes: [], invoices: facturas,
});
const pagada = (id, total) => ({ id, total, status: 'paid', type: 'F1', rectifiesId: null });

// SCRUM-1731 · cada mutación, aplicada SOLA, tumba el test que nombra `cae`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobCobroHuecos.js',
    cae: 'SCRUM-2016b · 🔴 el trabajo 77: con lo facturado y cobrado, no falta nada y no hay cobro de más',
    de: 'const referencia = Math.max(aceptado, facturado);', a: 'const referencia = aceptado;' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    cae: 'SCRUM-2016b · 🔴 la ficha montada del trabajo 77: «Cobrado del todo 72,60 €» y sin aviso',
    de: 'const referencia = dineroDeLaFicha.referencia;', a: 'const referencia = aceptado;' },
  { fichero: 'src/modules/jobs/domain/job.service.ts',
    cae: 'SCRUM-2016b · 🔴 el eje del servidor es el MAYOR de lo aceptado y lo facturado',
    de: 'if (ref === null || f > ref) ref = f;', a: 'if (ref === null) ref = f;' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    cae: 'SCRUM-2016b · 🔴 ficha y lista del trabajo 77: el mismo eje, 72,60 €, y «Pagado»',
    de: 'totalFacturadoDe(facturasDelTrabajo), // SCRUM-2016b: el eje', a: 'totalFacturadoDe(facturasDePresupuesto), // SCRUM-2016b: el eje' },
  { fichero: 'src/modules/jobs/domain/facturasPorSuDocumento.ts',
    cae: 'SCRUM-2016b · CONTROL del servidor: aceptado y sin facturar, el eje es lo aceptado; una anulada no lo sube',
    de: "if (String(inv?.status ?? '').toLowerCase() === 'annulled') continue;", a: '' },
  { fichero: 'public/dashboard/js/jobCobroHuecos.js',
    cae: 'SCRUM-2016b · 🔴 el trabajo 77: con lo facturado y cobrado, no falta nada y no hay cobro de más',
    de: 'const tope = referencia > aceptado ? referencia : aceptado;', a: 'const tope = aceptado;' },
];

// ── LA PANTALLA (jobCobroHuecos.js) ──────────────────────────────────────────────────────────

test('SCRUM-2016b · 🔴 el trabajo 77: con lo facturado y cobrado, no falta nada y no hay cobro de más', () => {
  const i = G5.importesDeCobro(trabajo(1.21, 72.6, [pagada(225, 72.6)]));
  assert.equal(i.referencia, 72.6, '🔴 lo que falta se mide contra lo aceptado (1,21 €) y no contra lo facturado (72,60 €)');
  assert.equal(i.faltaPorCobrar, 0);
  assert.equal(i.cobradoDeMas, 0, '🔴 «Has cobrado 71,39 € más de lo aceptado» con lo cobrado igual a lo facturado');
  assert.equal(G5.seccionCobroVisible(trabajo(1.21, 72.6, [pagada(225, 72.6)])), false,
    '🔴 la sección «Qué falta para cobrar» se abre solo para el aviso de un cobro de más que ya no lo es');
});

test('SCRUM-2016b · CONTROL: aceptado y sin facturar sigue mostrando lo que falta', () => {
  const i = G5.importesDeCobro(trabajo(853.05, 0));
  assert.equal(i.referencia, 853.05);
  assert.equal(i.faltaPorCobrar, 853.05);
  assert.equal(i.cobradoDeMas, 0);
  // Y facturado MENOS de lo aceptado: manda lo aceptado, como siempre.
  const p = G5.importesDeCobro(trabajo(500, 100, [pagada(1, 100)]));
  assert.equal(p.faltaPorCobrar, 400, '🔴 una factura parcial rebaja lo que falta: manda el MAYOR, no lo facturado');
});

test('SCRUM-2016b · facturado de más y cobrado a medias: falta contra lo facturado', () => {
  const i = G5.importesDeCobro(trabajo(100, 50, [pagada(1, 50), { id: 2, total: 100, status: 'pending', type: 'F1' }]));
  assert.equal(i.referencia, 150);
  assert.equal(i.faltaPorCobrar, 100);
  assert.equal(i.cobradoDeMas, 0);
});

test('SCRUM-2016b · el aviso sigue saltando si lo cobrado tampoco cabe en lo facturado, y su cifra sigue siendo «más de lo aceptado»', () => {
  // Aceptado 100, facturado 150, cobrado 200: sobra contra los dos. El literal dice «de lo aceptado».
  const i = G5.importesDeCobro(trabajo(100, 200, [pagada(1, 150)]));
  assert.equal(i.cobradoDeMas, 100, '🔴 la cifra del aviso no es lo cobrado menos lo aceptado: la frase firmada mentiría');
  assert.equal(i.faltaPorCobrar, 0);
  // Margen de redondeo (SCRUM-141): 2 céntimos por encima de lo facturado NO avisan; 3 sí.
  assert.equal(G5.importesDeCobro(trabajo(100, 150.02, [pagada(1, 150)])).cobradoDeMas, 0);
  assert.equal(G5.importesDeCobro(trabajo(100, 150.03, [pagada(1, 150)])).cobradoDeMas, 50.03);
  // Sin aceptado no hay «más de lo aceptado» que decir (SCRUM-907: misma regla que antes).
  assert.equal(G5.importesDeCobro(trabajo(0, 300, [pagada(1, 100)])).cobradoDeMas, 0);
});

test('SCRUM-2016b · una anulada no es facturado, y la R1 netea su original (SCRUM-1272)', () => {
  const anulada = G5.importesDeCobro(trabajo(1.21, 0, [{ id: 9, total: 72.6, status: 'annulled', type: 'F1' }]));
  assert.equal(anulada.referencia, 1.21, '🔴 una factura ANULADA sube lo que falta por cobrar');
  assert.equal(anulada.faltaPorCobrar, 1.21);
  const rect = G5.importesDeCobro(trabajo(1.21, 0, [
    { id: 9, total: 72.6, status: 'pending', type: 'F1' },
    { id: 10, total: -72.6, status: 'paid', type: 'R1', rectifiesId: 9 },
  ]));
  assert.equal(rect.referencia, 1.21, '🔴 una factura RECTIFICADA sube lo que falta por cobrar');
});

// ── LA FICHA MONTADA (jobDetailView.js) ─────────────────────────────────────────────────────

const JOB_BASE = {
  id: 77, status: 'en_curso', createdAt: '2026-10-14T17:31:33Z', titulo: 'Cliente de pruebas QA',
  customer: { id: 83, name: 'Cliente de pruebas QA' }, asignados: [], operario: null,
  albaranes: [], gastos: [], notes: '', quote: { currency: 'EUR' }, direccion: null, invoices: [],
};
async function montarDetalle(job) {
  const banco = cargarDashboard(RAIZ);
  banco.ctx.apiRequest = async (u) => {
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/merchant/.test(u)) return { name: 'PruebaQA' };
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    if (/gastos/.test(u)) return [];
    return job;
  };
  banco.ctx.appUserRole = 'admin';
  const r = await pintarVista(banco, 'renderJobDetailView');
  assert.equal(r.error, null, `🔴 SUELO: la vista no monta (${r.error && r.error.message})`);
  return r;
}
const normal = (s) => String(s || '').replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();
const foco = (r) => {
  const n = todos(r.contenedor).find((x) => /detail-dinero__grande/.test(String(x.className || '')));
  const rot = todos(r.contenedor).find((x) => /detail-dinero__rotulo/.test(String(x.className || '')));
  return { rotulo: normal(rot && rot.textContent), cifra: normal(n && n.textContent) };
};

test('SCRUM-2016b · 🔴 la ficha montada del trabajo 77: «Cobrado del todo 72,60 €» y sin aviso', async () => {
  const r = await montarDetalle({ ...JOB_BASE, totalAceptado: 1.21, totalCobrado: 72.6, estadoCobro: 'Pagado',
    importeReferencia: 72.6, invoices: [pagada(225, 72.6)] });
  assert.deepEqual(foco(r), { rotulo: 'Cobrado del todo', cifra: '72,60 €' },
    '🔴 la franja mide contra lo aceptado (1,21 €) y no contra lo facturado (72,60 €)');
  assert.ok(!todos(r.contenedor).some((n) => /Has cobrado/.test(String(n.textContent || ''))),
    '🔴 la ficha avisa de un cobro de más cuando lo cobrado es lo facturado');
});

test('SCRUM-2016b · CONTROL de la ficha: aceptado y sin facturar dice lo que falta', async () => {
  const r = await montarDetalle({ ...JOB_BASE, totalAceptado: 853.05, totalCobrado: 0, estadoCobro: 'Pendiente',
    importeReferencia: 853.05 });
  assert.deepEqual(foco(r), { rotulo: 'Te falta por cobrar', cifra: '853,05 €' });
});

// ── EL SERVIDOR: ficha y lista (jobs.routes.ts + importeDeReferencia) ─────────────────────────

test('SCRUM-2016b · 🔴 el eje del servidor es el MAYOR de lo aceptado y lo facturado', () => {
  const { importeDeReferencia, estadoCobroFor } = moduloDeDist('../dist/modules/jobs/domain/job.service.js');
  assert.equal(importeDeReferencia(1.21, 72.6), 72.6, '🔴 con aceptado, lo facturado de más no cuenta');
  assert.equal(importeDeReferencia(200, 100), 200, 'CONTROL: facturado de menos, manda lo aceptado');
  assert.equal(importeDeReferencia(0, 100), 100, 'CONTROL: sin aceptado, lo facturado (SCRUM-363)');
  assert.equal(importeDeReferencia(0, 0), null, 'CONTROL: sin ninguno, no hay eje (SCRUM-363)');
  assert.equal(estadoCobroFor(72.6, 1.21, 72.6), 'Pagado');
  assert.equal(estadoCobroFor(1.21, 1.21, 72.6), 'Parcial', '🔴 cobrado lo aceptado con más facturado se lee «Pagado»');
});

const RUTAS = '../dist/modules/jobs/app/routes/jobs.routes.js';
const d = (n) => new Date(Date.UTC(2026, 11, n, 9, 0, 0));
const FACTURA = (id, extra = {}) => ({
  id, merchantId: MERCHANT, quoteId: null, number: `F26${String(id).padStart(4, '0')}`, total: '10.00', currency: 'EUR',
  createdAt: d(1), pdfUrl: '', type: 'F1', status: 'pending', paidAt: null, chargeId: null,
  stageLabel: null, rectifiesId: null, lines: [], ...extra,
});
// 77: aceptado 1,21; la F260006 (72,60, pagada) le llega por su parte 13. Su presupuesto 203 no tiene facturas.
// 81: aceptado 1,21; su única factura (72,60) está ANULADA. 79: aceptado 853,05 y nada facturado.
const FACTURAS = [
  FACTURA(502, { number: 'F260006', total: '72.60', status: 'paid' }),
  FACTURA(510, { total: '72.60', status: 'annulled' }),
];
const PARTES = [
  { id: 13, merchantId: MERCHANT, jobId: 77, invoiceId: 502 },
  { id: 19, merchantId: MERCHANT, jobId: 81, invoiceId: 510 },
].map((p) => ({ numero: `PT-${p.id}`, fecha: d(1), estado: 'facturado', lineas: [], ...p }));
const JOB = (id, extra = {}) => ({
  id, merchantId: MERCHANT, quoteId: null, customerId: null, operarioId: null, assignedUserId: null,
  titulo: null, status: 'en_curso', scheduledAt: null, totalAceptado: null, totalCobrado: '0',
  createdAt: d(1), updatedAt: d(1), ...extra,
});
const QUOTES = { 203: 77, 204: 81, 205: 79 };
const TOTAL = { 203: '1.21', 204: '1.21', 205: '853.05' };
const JOBS = [
  JOB(77, { quoteId: 203, totalAceptado: '1.21', totalCobrado: '72.60' }),
  JOB(81, { quoteId: 204, totalAceptado: '1.21' }),
  JOB(79, { quoteId: 205, totalAceptado: '853.05' }),
];
const QUOTE = (id) => ({
  id, quoteNumber: id, revision: 0, status: 'accepted', total: TOTAL[id], currency: 'EUR',
  paymentTerms: 'FULL', customBillingPlan: null, discountGlobalAmount: null, jobId: QUOTES[id],
  lines: [{ concept: 'L0', qty: 1, unitPrice: 1, vatRate: 21 }], Invoice: [],
});

function casa(fila, where) {
  for (const [k, v] of Object.entries(where ?? {})) {
    if (k === 'OR') { if (!v.some((w) => casa(fila, w))) return false; continue; }
    if (k === 'AND') { if (!v.every((w) => casa(fila, w))) return false; continue; }
    if (!(k in fila)) throw new Error(`🔴 EL DOBLE NO SABE LEER \`${k}\` en ${JSON.stringify(where)}`);
    if (v !== null && typeof v === 'object' && !(v instanceof Date)) {
      for (const [op, x] of Object.entries(v)) {
        if (op === 'in') { if (!x.includes(fila[k])) return false; }
        else if (op === 'not') { if (fila[k] === x) return false; }
        else throw new Error(`🔴 EL DOBLE NO SABE EL OPERADOR \`${op}\``);
      }
    } else if (fila[k] !== v) return false;
  }
  return true;
}
const filtrar = (tabla) => ({ where }) => tabla.filter((f) => casa(f, where)).map((f) => ({ ...f }));

function router(jobs) {
  inyectarBase({
    'job.findFirst': ({ where }) => jobs.find((j) => j.id === where.id && j.merchantId === where.merchantId) ?? null,
    'job.findMany': () => jobs.map((j) => ({ ...j })),
    'quote.findUnique': ({ where }) => (QUOTES[where.id] ? QUOTE(where.id) : null),
    'quote.findMany': ({ where, select }) => {
      if (where?.jobId !== undefined) return [];
      const ids = (where?.id?.in ?? []).filter((id) => QUOTES[id]);
      if (select?.charge) return ids.map((id) => ({ id, charge: null, Invoice: [] }));
      return ids.map(QUOTE);
    },
    'parteTrabajo.findMany': filtrar(PARTES),
    'expense.findMany': () => [],
    'invoice.findMany': filtrar(FACTURAS),
  }, [RUTAS]);
  return moduloDeDist(RUTAS).default;
}
async function llamar(r, ruta, req) {
  const capa = r.stack.find((l) => l.route && l.route.path === ruta && l.route.methods.get);
  assert.ok(capa, `🔴 CIEGO: no encuentro GET ${ruta}`);
  const h = capa.route.stack[capa.route.stack.length - 1].handle;
  const out = { status: 200, data: undefined };
  const res = { status(s) { out.status = s; return res; }, json(j) { out.data = j; return res; } };
  const errores = [];
  const callar = console.error; console.error = (...a) => errores.push(a.join(' '));
  try { await h(req, res); } finally { console.error = callar; }
  assert.equal(out.status, 200, `🔴 CIEGO: GET ${ruta} → ${out.status}: ${errores.join(' | ')}`);
  return out.data;
}
const ficha = (job) => llamar(router([job]), '/:id',
  reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: String(job.id) }, teamMemberId: null }));
async function lista() {
  const data = await llamar(router(JOBS), '/', reqDeSesion({ rol: 'admin', merchantId: MERCHANT, query: {}, teamMemberId: null }));
  assert.ok(Array.isArray(data) && data.length === JOBS.length, `🔴 CIEGO: la lista no trae los trabajos: ${JSON.stringify(data)}`);
  return new Map(data.map((f) => [f.id, f]));
}

test('SCRUM-2016b · 🔴 ficha y lista del trabajo 77: el mismo eje, 72,60 €, y «Pagado»', async () => {
  const f = await ficha(JOBS[0]);
  assert.deepEqual((f.invoices ?? []).map((i) => i.id), [502], '🔴 CIEGO: la F260006 no llega a la ficha');
  assert.equal(f.importeReferencia, 72.6, '🔴 la ficha mide el eje contra lo aceptado (1,21 €)');
  assert.equal(f.estadoCobro, 'Pagado');
  const l = (await lista()).get(77);
  assert.equal(l.importeReferencia, f.importeReferencia, '🔴 la lista y la ficha no dicen lo mismo del eje');
  assert.equal(l.estadoCobro, f.estadoCobro, '🔴 la lista y la ficha no dicen lo mismo del chip');
});

test('SCRUM-2016b · CONTROL del servidor: aceptado y sin facturar, el eje es lo aceptado; una anulada no lo sube', async () => {
  const filas = await lista();
  assert.equal(filas.get(79).importeReferencia, 853.05);
  assert.equal(filas.get(79).estadoCobro, 'Pendiente');
  assert.equal(filas.get(81).importeReferencia, 1.21, '🔴 una factura ANULADA sube el eje');
  assert.equal(filas.get(81).estadoCobro, 'Pendiente');
});
