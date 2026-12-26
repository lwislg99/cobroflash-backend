// tests/scrum2016c-facturas-de-albaran-en-la-ficha.test.mjs — SCRUM-2016, punto 3 (la parte de LISTAR).
//
// 🔴 LAS FACTURAS DE ALBARÁN SIN PRESUPUESTO SALEN EN LA FICHA DE SU TRABAJO, Y UNA RECAPITULATIVA CUENTA
// EN CADA TRABAJO SOLO SU PARTE.
//
// Decidido por el fundador: opción A (SCRUM-2016 c.23713). Hasta aquí la ficha juntaba las de presupuesto, las
// de parte y las de gasto (SCRUM-2015), y dejaba fuera las dos que salen de un albarán con `quoteId: null`:
//   · la PARCIAL (`C7-parcial`), que solo deja rastro en el libro (`AlbaranLineaFacturada`);
//   · la RECAPITULATIVA (`C7-recapitulativa`), que marca `Albaran.invoiceId` en albaranes de VARIOS trabajos.
//
// ── EL BANCO ──────────────────────────────────────────────────────────────────────────────
// Las RUTAS de verdad (`GET /` y `GET /:id`) con la base doblada, que EVALÚA cada `where` (el de
// `scrum2015-factura-en-la-ficha`). El reparto lo hace el módulo de verdad, `facturasDeAlbaran.ts`.
//
//   600 · recapitulativa de 363,00 €: albarán 300 (trabajo 90, 121,00 €) + albarán 301 (trabajo 91, 242,00 €)
//   601 · parcial de 24,20 €: 2 de las 5 unidades del albarán 302 (trabajo 90), solo en el libro
//   603 · recapitulativa de 60,50 €: albarán 303 (trabajo 92) …
//   604 · … y su R1, de −60,50 €: solo la ata `rectifiesId`
//   606 · del presupuesto 206 (trabajo 93) Y en el libro de su albarán 304: la misma factura por dos caminos
//   699 · de OTRO merchant, apuntada por un albarán de OTRO con el `jobId` 90 ← nunca aparece (regla 2)
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const G5 = createRequire(import.meta.url)(path.join(RAIZ, 'public/dashboard/js/jobCobroHuecos.js'));
const RUTAS = '../dist/modules/jobs/app/routes/jobs.routes.js';
const OTRO = MERCHANT + 1;
const d = (n) => new Date(Date.UTC(2026, 11, n, 9, 0, 0));

const linea = (cantidad, precioUnitario) => ({ concepto: 'Mano de obra', cantidad, unidad: 'h', precioUnitario, tipoIva: 21 });
const ALBARAN = (id, jobId, lineas, extra = {}) => ({
  id, merchantId: MERCHANT, jobId, parteId: null, numero: `ALB-2026-${id}`, fecha: d(1), fechaEntrega: null,
  lugarEntrega: null, modoValoracion: 'VALORADO', estado: 'firmado', version: 1, invoiceId: null, lineas,
  createdAt: d(1), updatedAt: d(1), ...extra,
});
const ALBARANES = [
  ALBARAN(300, 90, [linea(1, 100)], { invoiceId: 600 }),
  ALBARAN(301, 91, [linea(1, 200)], { invoiceId: 600 }),
  ALBARAN(302, 90, [linea(5, 10)]),
  ALBARAN(303, 92, [linea(1, 50)], { invoiceId: 603 }),
  ALBARAN(304, 93, [linea(1, 10)]),
  ALBARAN(399, 90, [linea(1, 99)], { merchantId: OTRO, invoiceId: 699 }),
];
const LIBRO = [
  { id: 1, merchantId: MERCHANT, albaranId: 302, lineaIndex: 0, invoiceId: 601, cantidad: '2.000' },
  { id: 2, merchantId: MERCHANT, albaranId: 304, lineaIndex: 0, invoiceId: 606, cantidad: '1.000' },
].map((l) => ({ createdAt: d(1), ...l }));

const enFactura = (alb, qty, price) => ({ concept: `Albarán ${alb} (1/12/2026): Mano de obra`, qty, price, tax: 0.21 });
const ref = (albaranId) => ({ albaranId, numero: `ALB-2026-${albaranId}`, fecha: d(1) });
const FACTURA = (id, total, extra = {}) => ({
  id, merchantId: MERCHANT, quoteId: null, customerId: 55, number: `F26${String(id).padStart(4, '0')}`, total, currency: 'EUR',
  createdAt: d(id - 590), pdfUrl: '', type: 'F1', status: 'pending', paidAt: null, chargeId: null,
  stageLabel: null, rectifiesId: null, lines: [], albaranRefs: null, ...extra,
});
const FACTURAS = [
  FACTURA(600, '363.00', { lines: [enFactura('ALB-2026-300', 1, 100), enFactura('ALB-2026-301', 1, 200)], albaranRefs: [ref(300), ref(301)] }),
  FACTURA(601, '24.20', { lines: [enFactura('ALB-2026-302', 2, 10)], albaranRefs: [ref(302)] }),
  FACTURA(603, '60.50', { lines: [enFactura('ALB-2026-303', 1, 50)], albaranRefs: [ref(303)] }),
  FACTURA(604, '-60.50', { type: 'R1', status: 'paid', rectifiesId: 603, lines: [enFactura('ALB-2026-303', -1, 50)] }),
  FACTURA(606, '12.10', { quoteId: 206, lines: [enFactura('ALB-2026-304', 1, 10)], albaranRefs: [ref(304)] }),
  FACTURA(699, '119.79', { merchantId: OTRO }),
];
const JOB = (id, extra = {}) => ({
  id, merchantId: MERCHANT, quoteId: null, customerId: null, operarioId: null, assignedUserId: null,
  titulo: null, status: 'en_curso', scheduledAt: null, totalAceptado: null, totalCobrado: '0',
  createdAt: d(1), updatedAt: d(1), ...extra,
});
const JOBS = [JOB(90), JOB(91), JOB(92), JOB(93, { quoteId: 206, totalAceptado: '12.10' })];
const QUOTE_206 = () => ({
  id: 206, quoteNumber: 206, revision: 0, status: 'accepted', total: '12.10', currency: 'EUR',
  paymentTerms: 'FULL', customBillingPlan: null, discountGlobalAmount: null, jobId: 93,
  lines: [{ concept: 'L0', qty: 1, unitPrice: 10, vatRate: 21 }], Invoice: FACTURAS.filter((f) => f.quoteId === 206),
});

// SCRUM-1731 · cada mutación, aplicada SOLA, tumba el test que nombra `cae`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    cae: 'SCRUM-2016c · 🔴 la recapitulativa sale en la ficha y en la lista de CADA trabajo, entera como documento y con su parte',
    de: 'juntarFacturas<FacturaDelDinero>(facturasDePresupuesto, facturasPorDocumento, facturasDeAlbaranes)',
    a: 'juntarFacturas<FacturaDelDinero>(facturasDePresupuesto, facturasPorDocumento)' },
  { fichero: 'src/modules/jobs/domain/facturasPorSuDocumento.ts',
    cae: 'SCRUM-2016c · 🔴 el eje del trabajo suma SU parte, no la recapitulativa entera, en la ficha y en la lista',
    de: 'total = total.plus(inv?.parteDelTrabajo ?? inv?.total ?? 0);', a: 'total = total.plus(inv?.total ?? 0);' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    cae: 'SCRUM-2016c · 🔴 la recapitulativa sale en la ficha y en la lista de CADA trabajo, entera como documento y con su parte',
    de: 'parteDelTrabajo: parteDe.get(inv.id) ?? Number(inv.total),', a: 'parteDelTrabajo: Number(inv.total),' },
  { fichero: 'public/dashboard/js/jobCobroHuecos.js',
    cae: 'SCRUM-2016c · 🔴 la pantalla: lo facturado y «sin cobrar» suman la parte del trabajo, no la factura entera',
    de: 'facturado += importeEnElTrabajo(inv);', a: 'facturado += num(inv && inv.total);' },
  { fichero: 'public/dashboard/js/jobCobroHuecos.js',
    cae: 'SCRUM-2016c · 🔴 la pantalla: lo facturado y «sin cobrar» suman la parte del trabajo, no la factura entera',
    de: 'const t = importeEnElTrabajo(inv);', a: 'const t = num(inv.total);' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    cae: 'SCRUM-2016c · 🔴 la fila de una recapitulativa dice cuánto es de este trabajo, y la de una factura normal no dice nada',
    de: 'notaVariosTrabajos +', a: "'' +" },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    cae: 'SCRUM-2016c · 🔴 la fila de una recapitulativa dice cuánto es de este trabajo, y la de una factura normal no dice nada',
    de: 'const notaVariosTrabajos = juntaVariosTrabajos(inv)', a: 'const notaVariosTrabajos = true' },
];

// ── el evaluador del `where`: lo que no sabe leer, LANZA ──────────────────────────────────
function casa(fila, where, facturas = FACTURAS) {
  for (const [k, v] of Object.entries(where ?? {})) {
    if (k === 'OR') { if (!v.some((w) => casa(fila, w, facturas))) return false; continue; }
    if (k === 'AND') { if (!v.every((w) => casa(fila, w, facturas))) return false; continue; }
    // SCRUM-2190f · la relación con la factura original: `{ is: {…} }` y nada más, con este mismo evaluador.
    if (k === 'rectifies' && Object.keys(v ?? {}).join() === 'is') {
      const original = fila.rectifiesId ? facturas.find((x) => x.id === fila.rectifiesId) : null;
      if (!original || !casa(original, v.is, facturas)) return false;
      continue;
    }
    if (!(k in fila)) throw new Error(`🔴 EL DOBLE NO SABE LEER \`${k}\` en ${JSON.stringify(where)}`);
    if (v !== null && typeof v === 'object' && !(v instanceof Date)) {
      for (const [op, x] of Object.entries(v)) {
        if (op === 'in') { if (!x.includes(fila[k])) return false; }
        else if (op === 'not') { if (fila[k] === x) return false; }
        else throw new Error(`🔴 EL DOBLE NO SABE EL OPERADOR \`${op}\` en ${JSON.stringify(where)}`);
      }
    } else if (fila[k] !== v) return false;
  }
  return true;
}
const filtrar = (tabla) => ({ where }) => tabla.filter((f) => casa(f, where)).map((f) => ({ ...f }));

function base(jobs) {
  const consultas = [];
  const anotar = (nombre, fn) => (args) => { consultas.push({ nombre, args }); return fn(args); };
  inyectarBase({
    'job.findFirst': ({ where }) => jobs.find((j) => j.id === where.id && j.merchantId === where.merchantId) ?? null,
    'job.findMany': () => jobs.map((j) => ({ ...j })),
    'quote.findUnique': ({ where }) => (where.id === 206 ? QUOTE_206() : null),
    'quote.findMany': ({ where, select }) => {
      if (where?.jobId !== undefined || !(where?.id?.in ?? []).includes(206)) return [];
      return [select?.charge ? { id: 206, charge: null, Invoice: QUOTE_206().Invoice } : QUOTE_206()];
    },
    'parteTrabajo.findMany': () => [],
    'expense.findMany': () => [],
    'albaran.findMany': anotar('albaran.findMany', filtrar(ALBARANES)),
    'albaranLineaFacturada.findMany': anotar('albaranLineaFacturada.findMany', filtrar(LIBRO)),
    'invoice.findMany': anotar('invoice.findMany', filtrar(FACTURAS)),
  }, [RUTAS]);
  return { router: moduloDeDist(RUTAS).default, consultas };
}
async function llamar(router, ruta, req) {
  const capa = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods.get);
  assert.ok(capa, `🔴 CIEGO: no encuentro GET ${ruta}`);
  const h = capa.route.stack[capa.route.stack.length - 1].handle;
  const r = { status: 200, data: undefined };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = j; return res; } };
  const errores = [];
  const callar = console.error; console.error = (...a) => errores.push(a.join(' '));
  try { await h(req, res); } finally { console.error = callar; }
  assert.equal(r.status, 200, `🔴 CIEGO: GET ${ruta} → ${r.status}: ${errores.join(' | ')}`);
  return r.data;
}
const trabajo = (id) => JOBS.find((j) => j.id === id);
async function ficha(id, rol = 'admin') {
  const { router, consultas } = base([trabajo(id)]);
  const data = await llamar(router, '/:id',
    reqDeSesion({ rol, merchantId: MERCHANT, params: { id: String(id) }, teamMemberId: null }));
  return { data, consultas };
}
async function lista(jobs = JOBS) {
  const { router, consultas } = base(jobs);
  const data = await llamar(router, '/', reqDeSesion({ rol: 'admin', merchantId: MERCHANT, query: {}, teamMemberId: null }));
  assert.ok(Array.isArray(data) && data.length === jobs.length, `🔴 CIEGO: la lista no trae los trabajos: ${JSON.stringify(data)}`);
  return { filas: new Map(data.map((f) => [f.id, f])), consultas };
}
const ids = (invoices) => (invoices ?? []).map((i) => i.id);

test('SCRUM-2190f · el doble sabe leer `rectifies: { is }`, y lo que no conoce sigue lanzando', () => {
  const con = (estado) => [
    FACTURA(9001, '121.00', { status: estado }),
    FACTURA(9002, '-121.00', { type: 'R1', status: 'paid', rectifiesId: 9001 }),
  ];
  const buscar = (facturas, rectifies) => ids(facturas.filter((f) => casa(f, { rectifies }, facturas)));
  assert.deepEqual(buscar(con('pending'), { is: { status: { not: 'paid' } } }), [9002], 'la R1 de una sin cobrar sale; la original, sin `rectifiesId`, no');
  assert.deepEqual(buscar(con('paid'), { is: { status: { not: 'paid' } } }), [], 'con la original cobrada, no sale');
  assert.throws(() => buscar(con('pending'), { iss: { status: 'pending' } }), /NO SABE LEER/);
  assert.throws(() => buscar(con('pending'), { is: {}, isNot: {} }), /NO SABE LEER/);
  assert.throws(() => buscar(con('pending'), { is: { status: { contains: 'x' } } }), /NO SABE EL OPERADOR/);
});

// ═══ ① SALEN, EN LA FICHA Y EN LA LISTA ═══════════════════════════════════════════════════

test('SCRUM-2016c · 🔴 la recapitulativa sale en la ficha y en la lista de CADA trabajo, entera como documento y con su parte', async () => {
  const { filas } = await lista();
  for (const [id, parte] of [[90, 121], [91, 242]]) {
    const { data } = await ficha(id);
    const f = (data.invoices ?? []).find((i) => i.id === 600);
    assert.ok(f, `🔴 la recapitulativa no sale en la ficha del trabajo ${id}: ${JSON.stringify(ids(data.invoices))}`);
    assert.equal(f.number, 'F260600', '🔴 la fila sale sin su número: la ficha no leyó la factura entera');
    assert.equal(f.total, 363, '🔴 el importe del DOCUMENTO ya no es el de la factura: «Marcar pagada» cobra la factura entera');
    assert.equal(f.parteDelTrabajo, parte, `🔴 la parte del trabajo ${id} no es la suya`);
    assert.ok(ids(filas.get(id).invoices).includes(600), `🔴 la lista no trae lo que trae la ficha del ${id} (SCRUM-816)`);
  }
});

test('SCRUM-2016c · 🔴 la parcial de un albarán, que solo está en el libro, también sale', async () => {
  const { data } = await ficha(90);
  assert.deepEqual(ids(data.invoices), [600, 601], '🔴 la ficha no trae exactamente las facturas del trabajo, por fecha');
  const f = data.invoices.find((i) => i.id === 601);
  assert.equal(f.total, 24.2);
  assert.equal(f.parteDelTrabajo, 24.2, '🔴 la parcial es toda de este trabajo');
});

test('SCRUM-2016c · 🔴 una factura que llega por su presupuesto Y por el libro del albarán sale UNA vez y cuenta entera', async () => {
  const { data } = await ficha(93);
  assert.deepEqual(ids(data.invoices), [606]);
  assert.equal(data.invoices[0].parteDelTrabajo, 12.1);
  assert.equal(data.importeReferencia, 12.1);
});

// ═══ ② EL DINERO ══════════════════════════════════════════════════════════════════════════

test('SCRUM-2016c · 🔴 el eje del trabajo suma SU parte, no la recapitulativa entera, en la ficha y en la lista', async () => {
  const { filas } = await lista();
  for (const [id, eje] of [[90, 145.2], [91, 242]]) {
    const { data } = await ficha(id);
    assert.equal(data.importeReferencia, eje, `🔴 el eje del trabajo ${id}`);
    assert.equal(data.estadoCobro, 'Pendiente');
    assert.equal(filas.get(id).importeReferencia, eje, `🔴 la lista y la ficha no dicen lo mismo del eje del ${id}`);
    assert.equal(filas.get(id).estadoCobro, 'Pendiente');
  }
});

test('SCRUM-2016c · 🔴 la R1 de una recapitulativa viaja con ella y deja el eje a cero', async () => {
  const { data } = await ficha(92);
  assert.deepEqual(ids(data.invoices), [603, 604], '🔴 sin la R1 la pantalla seguiría contando la original');
  assert.equal(data.invoices.find((i) => i.id === 604).rectifiesId, 603);
  assert.equal(data.importeReferencia, null, '🔴 una factura rectificada sigue contando como dinero que falta');
  assert.equal(G5.importesDeCobro(data).facturado, 0);
});

test('SCRUM-2016c · 🔴 la pantalla: lo facturado y «sin cobrar» suman la parte del trabajo, no la factura entera', async () => {
  const { data } = await ficha(91);
  const i = G5.importesDeCobro(data);
  assert.equal(i.facturado, 242, '🔴 lo facturado del trabajo es la recapitulativa entera');
  assert.equal(i.faltaPorCobrar, 242);
  const hueco = G5.huecosDeCobro(data).find((h) => h.id === 'sin-cobrar');
  assert.equal(hueco && hueco.importe, 242, '🔴 «facturados sin cobrar» reclama en este trabajo el dinero de otro');
});

test('SCRUM-2016c · CONTROL de la pantalla: una factura sin `parteDelTrabajo` cuenta por su total', () => {
  const job = { totalAceptado: null, totalCobrado: 0, albaranes: [], invoices: [{ id: 1, total: 50, status: 'pending', type: 'F1' }] };
  assert.equal(G5.importesDeCobro(job).facturado, 50);
  // Una parte de CERO es una parte, no un dato que falte: no cae al total.
  job.invoices[0].parteDelTrabajo = 0;
  assert.equal(G5.importesDeCobro(job).facturado, 0, '🔴 una parte de 0 € se lee como «sin dato» y cuenta la factura entera');
});

// ── LA FICHA MONTADA. El literal, firmado en SCRUM-1656 c.23750.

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
const normal = (s) => String(s || '').replace(/\s+/g, ' ').trim();

test('SCRUM-2016c · 🔴 la fila de una recapitulativa dice cuánto es de este trabajo, y la de una factura normal no dice nada', async () => {
  const { data } = await ficha(90); // la 600 (363,00 €, 121,00 € de este trabajo) y la 601 (24,20 €, entera)
  const r = await montarDetalle({ ...data, customer: { id: 55, name: 'Cliente' }, albaranes: [] });
  const filas = todos(r.contenedor).filter((n) => String(n.className || '') === 'job-doc-row')
    .map((n) => normal(String(n.innerHTML).replace(/<[^>]*>/g, ' '))); // la fila se escribe con marcado: se lee sin etiquetas
  const de = (num) => filas.find((t) => t.includes(num));
  assert.ok(de('F260600') && de('F260601'), `🔴 CIEGO: no encuentro las dos filas: ${JSON.stringify(filas)}`);
  assert.ok(de('F260600').includes('363,00 €'), '🔴 la fila ya no enseña el importe del documento');
  assert.ok(de('F260600').includes('Junta varios trabajos: 121,00 € son de este.'), `🔴 falta la nota firmada: ${de('F260600')}`);
  assert.ok(!de('F260601').includes('Junta varios trabajos'), '🔴 una factura que es entera de este trabajo dice que junta varios');
});

// ═══ ③ REGLA 2, ROL Y COSTE ═══════════════════════════════════════════════════════════════

test('SCRUM-2016c · 🔴 regla 2: la factura de otro merchant no sale, y toda lectura va acotada', async () => {
  const { data, consultas } = await ficha(90);
  assert.ok(!ids(data.invoices).includes(699), '🔴 sale una factura de OTRO merchant');
  const { filas, consultas: deLaLista } = await lista();
  assert.ok(!ids(filas.get(90).invoices).includes(699), '🔴 …en la lista');
  const todas = [...consultas, ...deLaLista];
  for (const n of ['albaran.findMany', 'albaranLineaFacturada.findMany', 'invoice.findMany']) {
    assert.ok(todas.some((c) => c.nombre === n), `🔴 CIEGO: nadie hizo ${n}`);
  }
  for (const c of todas) assert.ok(c.args?.where?.merchantId !== undefined, `🔴 ${c.nombre} sin merchantId: ${JSON.stringify(c.args?.where)}`);
});

test('SCRUM-2016c · al operario no le llega ninguna factura (trabajoParaElRol)', async () => {
  const { router } = base([trabajo(91)]);
  const data = await llamar(router, '/', reqDeSesion({ rol: 'tecnico', merchantId: MERCHANT, query: {}, teamMemberId: 7 }));
  assert.equal(data.length, 1, '🔴 CIEGO: la lista del operario no trae el trabajo');
  assert.deepEqual(data[0].invoices, []);
});

test('SCRUM-2016c · la lista no hace una consulta por trabajo (SCRUM-58)', async () => {
  const cuenta = async (jobs) => (await lista(jobs)).consultas.length;
  const con4 = await cuenta(JOBS);
  const con12 = await cuenta([...JOBS, ...Array.from({ length: 8 }, (_, i) => JOB(200 + i))]);
  assert.equal(con12, con4, '🔴 las lecturas crecen con la lista: N+1');
});
