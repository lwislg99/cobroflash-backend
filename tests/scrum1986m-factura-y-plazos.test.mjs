// tests/scrum1986m-factura-y-plazos.test.mjs — SCRUM-1986 (m)
//
// LA FACTURA DE UN TRABAJO Y LOS PLAZOS DE COBRO DE SU PRESUPUESTO SIEMPRE CUADRAN. Los dos se deciden bajo el
// mismo cerrojo, el de serie: quien emite desde el panel (el trabajo, el siguiente tramo, cobrar el resto y la
// factura entera a mano) relee los plazos, y guardar los plazos relee las facturas.
//
// Por los routers REALES (`dist/`) y con `emitInvoice` de verdad, sobre el banco con estado de la casa. Corre
// siempre, sin base. 🔴 LO QUE NO PRUEBA: que Postgres serialice las dos operaciones; eso va en
// `scrum1986m-factura-y-plazos-postgres.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { banco, reiniciar, requiere, rutaDe, M_ES, asentar, prisma as prismaDelBanco } from './_banco-emision-con-estado.mjs';
import { casa, filaNoEncontrada } from './_where-como-prisma.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

/** Lo que el meta-guard muta (scripts/meta-guard-mutaciones.mjs, `aplicarUna`). `cae`, literal. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La factura deja de mirar los plazos.
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'if (!plazos || resolveBillingPlan(plazos).length > 1) throw',
    a: 'if (false) throw',
    cae: 'SCRUM-1986m · factura del trabajo: con el presupuesto ya por plazos → 409 trabajo_cambiado, sin gastar número',
  },
  {
    // Los mira fuera de la transacción.
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'const plazos = await tx.quote.findFirst(',
    a: 'const plazos = await prisma.quote.findFirst(',
    cae: 'SCRUM-1986m · control: nada cambia → la factura de siempre, y los plazos se leyeron bajo el cerrojo',
  },
  {
    // Los plazos se validan contra las facturas de antes del cerrojo.
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'const { ocupados } = tramosDelPlan(quote, suyas, rectificadas);\n      const val',
    a: 'const { ocupados } = tramosDelPlan(quote, quote.Invoice, rectificadas);\n      const val',
    cae: 'SCRUM-1986m · plazos: el tramo ya está facturado → 409 y el plan no cambia',
  },
  {
    // La serie se toma antes que la fila del presupuesto.
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'await tx.$queryRaw`SELECT "id" FROM "quotes" WHERE "id" = ${quote.id} AND "merchantId" = ${quote.merchantId} FOR NO KEY UPDATE`;\n      await tomarCerrojoDeSerie(tx, quote.merchantId);',
    a: 'await tomarCerrojoDeSerie(tx, quote.merchantId);\n      await tx.$queryRaw`SELECT "id" FROM "quotes" WHERE "id" = ${quote.id} AND "merchantId" = ${quote.merchantId} FOR NO KEY UPDATE`;',
    cae: 'SCRUM-1986m · control: sin facturas, los plazos se guardan, y todo bajo el cerrojo',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json({ error: cuerpoCerrojoSaturado().error });',
    a: '',
    cae: 'SCRUM-1986m · si no llega su turno, guardar los plazos y la factura a mano → 503 serie_ocupada, sin escribir nada',
  },
  {
    // Se guardan fuera de la transacción que tiene el cerrojo.
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'const actualizado = await tx.quote.update({',
    a: 'const actualizado = await prisma.quote.update({',
    cae: 'SCRUM-1986m · control: sin facturas, los plazos se guardan, y todo bajo el cerrojo',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'await exigirPlazosVigentes(tx, quote, plan); // SCRUM-1986m\n',
    a: '\n',
    cae: 'SCRUM-1986m · siguiente tramo: los plazos ya son otros → 409, sin gastar número; después sale con los nuevos',
  },
  {
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: 'await exigirPlazosVigentes(tx, quote, plan); // SCRUM-1986m',
    a: '',
    cae: 'SCRUM-1986m · cobrar el resto: los plazos ya son otros → 409, sin gastar número; después sale con los nuevos',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'await exigirPlazosVigentes(tx, quote, plan); // SCRUM-1986m · sigue sin plan de tramos',
    a: '',
    cae: 'SCRUM-1986m · factura entera a mano: el presupuesto ya tiene plazos → el 409 de siempre, sin gastar número',
  },
  {
    // Sin plan propio, lo facturado se mira con las facturas de antes del cerrojo.
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'propio.length > 0) && facturasQueValen(suyas, rectificadas).length > 0) {',
    a: 'propio.length > 0) && facturasQueValen(quote.Invoice, rectificadas).length > 0) {',
    cae: 'SCRUM-1986m · plazos sin plan propio: con una factura que vale → 409 y no se guardan',
  },
  {
    // Cuentan también las que ya no valen.
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'propio.length > 0) && facturasQueValen(suyas, rectificadas).length > 0) {',
    a: 'propio.length > 0) && suyas.length > 0) {',
    cae: 'SCRUM-1986m · control, plazos sin plan propio: sin ninguna factura que valga, se guardan',
  },
  {
    // Solo se cuenta cuántos plazos hay, no cuáles son.
    fichero: 'src/modules/quotes/domain/plazosVigentes.repo.ts',
    de: 'if (!ahora || JSON.stringify(resolveBillingPlan(ahora)) !== JSON.stringify(plan)) throw',
    a: 'if (!ahora || resolveBillingPlan(ahora).length !== plan.length) throw',
    cae: 'SCRUM-1986m · siguiente tramo: los plazos ya son otros → 409, sin gastar número; después sale con los nuevos',
  },
];

const CLIENTE = 7996;
const JOB = 1996;
const Q = 600;
const UNO = [{ label: 'Al terminar', percentage: 1 }];
const DOS = [{ label: 'Anticipo', percentage: 0.3 }, { label: 'Final', percentage: 0.7 }];
const SESENTA = [{ label: 'Anticipo', percentage: 0.6 }, { label: 'Final', percentage: 0.4 }];
const LINEAS = [{ concept: 'Reforma del baño', qty: 1, price: 1000, tax: 0.21 }];

let T;
let pasos = [];
const presupuesto = () => banco.tablas.quote[0];
const facturas = () => banco.tablas.invoice;
const sel = (f, select) => structuredClone(select ? Object.fromEntries(Object.keys(select).map((k) => [k, f[k] ?? null])) : f);

const tabla = (nombre) => {
  const filas = (a) => T[nombre].filter((x) => casa(x, a?.where));
  return {
    findFirst: async (a) => { const f = filas(a)[0]; return f ? sel(f, a?.select) : null; },
    findMany: async (a) => filas(a).map((x) => sel(x, a?.select)),
    count: async (a) => filas(a).length,
    updateMany: async (a) => { const ff = filas(a); for (const f of ff) Object.assign(f, a.data); return { count: ff.length }; },
  };
};
/** El presupuesto: la tabla del banco, con sus facturas en el `include` y `@updatedAt` al escribir. */
const modeloQuote = (donde) => {
  // `casa` compara las fechas por identidad; la versión se compara por su instante, como la base.
  const filas = (a) => {
    const { updatedAt, ...where } = a?.where ?? {};
    return banco.tablas.quote.filter((q) => casa(q, where) && (!updatedAt || +updatedAt === +q.updatedAt));
  };
  const conLoSuyo = (q, a) => {
    const f = sel(q, a?.select);
    if (a?.include?.Invoice) f.Invoice = facturas().filter((i) => i.quoteId === q.id).map((i) => ({ ...i }));
    if (a?.include?.merchant) f.merchant = { ...banco.tablas.merchant.find((m) => m.id === q.merchantId) };
    if (a?.include?.customer) f.customer = { ...banco.tablas.customer.find((c) => c.id === q.customerId) };
    return f;
  };
  const lee = async (a) => {
    pasos.push(`lee presupuesto:${donde}`);
    const q = filas(a)[0];
    if (!q) return null;
    return conLoSuyo(q, a);
  };
  return {
    findFirst: lee,
    findUnique: lee,
    // `dondeEstanValorados` pregunta por las líneas de gasto: aquí no hay ninguna.
    findMany: async (a) => (a?.where?.OR?.some((c) => c.lines || c.tiers) ? [] : filas(a).map((q) => conLoSuyo(q, a))),
    count: async (a) => filas(a).length,
    update: async (a) => {
      pasos.push(`guarda plazos:${donde}`);
      const q = filas(a)[0];
      if (!q) throw filaNoEncontrada();
      Object.assign(q, structuredClone(a.data), { updatedAt: new Date(q.updatedAt.getTime() + 1000) });
      return sel(q);
    },
  };
};
const MODELOS = { job: 'job', parteTrabajo: 'parte', albaran: 'albaran', albaranLineaFacturada: 'libro', expense: 'gasto' };
const envolver = (base, donde) => new Proxy({}, {
  get: (_t, prop) => {
    if (MODELOS[prop]) return tabla(MODELOS[prop]);
    if (prop === 'quote') return modeloQuote(donde);
    if (prop === '$executeRaw') return async (...a) => { const r = await base.$executeRaw(...a); pasos.push('cerrojo'); return r; };
    if (prop === '$queryRaw') {
      return async (trozos, ...valores) => {
        assert.equal(trozos.join('?'), 'SELECT "id" FROM "quotes" WHERE "id" = ? AND "merchantId" = ? FOR NO KEY UPDATE', '🔴 el banco no sabe este SQL');
        assert.deepEqual([donde, ...valores], ['tx', Q, M_ES]);
        pasos.push('fila');
        return [{ id: Q }];
      };
    }
    if (prop === '$transaction') {
      const tr = base.$transaction;
      return tr === undefined ? undefined : (cb) => tr((tx) => cb(envolver(tx, 'tx')));
    }
    return base[prop];
  },
});
const fPrisma = rutaDe('dist/core/db/prisma.js');
requiere.cache[fPrisma] = { id: fPrisma, filename: fPrisma, loaded: true, exports: { prisma: envolver(prismaDelBanco, 'fuera') } };
const trabajos = requiere(rutaDe('dist/modules/jobs/app/routes/jobs.routes.js')).default;
const presupuestos = requiere(rutaDe('dist/modules/system/app/routes/quotesAdmin.routes.js')).default;

async function llamar(router, metodo, ruta, id, body) {
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route?.methods?.[metodo]);
  assert.ok(capa, `🔴 el router no tiene ${metodo} ${ruta}`);
  let salida = null;
  const res = {
    status(c) { this._c = c; return this; },
    json(b) { salida = { code: this._c ?? 200, body: JSON.parse(JSON.stringify(b)) }; return this; },
    setHeader() { return this; },
  };
  pasos = [];
  const req = reqDeSesion({ rol: 'admin', merchantId: M_ES, params: { id: String(id) }, query: {}, body, headers: {} });
  for (const l of capa.route.stack) {
    let siguio = false;
    await l.handle(req, res, () => { siguio = true; });
    if (!siguio || salida) break;
  }
  await asentar();
  return salida;
}
const facturar = (extra = {}) => llamar(trabajos, 'post', '/:id/facturar', JOB, {
  parteIds: [1], gastoIds: [], presupuestoId: Q, customerId: CLIENTE, lines: LINEAS, ...extra,
});
const guardarPlazos = (customBillingPlan) => llamar(presupuestos, 'patch', '/:id/billing-plan', Q, {
  customBillingPlan, version: presupuesto().updatedAt.toISOString(),
});
const siguienteTramo = () => llamar(presupuestos, 'post', '/:id/invoice', Q, {});
const facturaEntera = () => llamar(presupuestos, 'post', '/:id/invoice-manual', Q, {});
const cobrarElResto = () => llamar(trabajos, 'post', '/:id/collect-rest', JOB, {});
const siguienteNumero = () => banco.tablas.merchant.find((m) => m.id === M_ES).nextInvoiceNumber;
const totales = () => facturas().map((f) => [Number(f.total), f.stageLabel]);
/** Lo que ya está confirmado cuando se consigue el cerrojo. */
const antesDelCerrojo = (f) => { banco.alPedirCerrojoDeSerie = async () => f(); };
const suFactura = () => facturas().push({
  id: 960, merchantId: M_ES, customerId: CLIENTE, quoteId: Q, number: 'F-0960', type: 'F1', total: '1210.00',
  status: 'pending', currency: 'EUR', stageLabel: null, rectifiesId: null,
});

test.beforeEach(() => {
  reiniciar();
  banco.tablas.merchant.find((m) => m.id === M_ES).llevaLibrosPorSii = false; // como scrum1980b
  banco.tablas.customer.push({ id: CLIENTE, merchantId: M_ES, name: 'Clienta de Lugo', legalName: null, taxId: null, email: null, phone: null });
  banco.tablas.quote.push({
    id: Q, merchantId: M_ES, customerId: CLIENTE, jobId: JOB, status: 'accepted', quoteNumber: 18, revision: 0,
    lines: structuredClone(LINEAS), tiers: null, discountGlobalAmount: null, total: '1210.00', currency: 'EUR',
    paymentTerms: null, customBillingPlan: structuredClone(UNO), docFooterText: null, chargeId: null,
    updatedAt: new Date('2026-12-27T10:00:00.000Z'),
  });
  T = {
    job: [{ id: JOB, merchantId: M_ES, quoteId: Q, customerId: CLIENTE, operarioId: null, status: 'terminado' }],
    parte: [{ id: 1, merchantId: M_ES, jobId: JOB, customerId: CLIENTE, numero: 'PT-1', fecha: new Date('2026-12-01'), estado: 'firmado', invoiceId: null, notas: null, lineas: [{ bloque: 'mano_obra', descripcion: 'Extra', unds: 1, precioUnitario: 40, tipoIva: 21 }] }],
    albaran: [], libro: [], gasto: [],
  };
});

test('SCRUM-1986m · factura del trabajo: con el presupuesto ya por plazos → 409 trabajo_cambiado, sin gastar número', async () => {
  const es = banco.tablas.merchant.find((m) => m.id === M_ES);
  const numero = es.nextInvoiceNumber;
  for (const plazos of [{ customBillingPlan: DOS }, { customBillingPlan: null, paymentTerms: 'FIFTY_FIFTY' }]) {
    Object.assign(presupuesto(), { customBillingPlan: UNO, paymentTerms: null });
    antesDelCerrojo(() => Object.assign(presupuesto(), plazos));
    assert.deepEqual(await facturar(), { code: 409, body: { error: 'trabajo_cambiado' } }, JSON.stringify(plazos));
  }
  assert.equal(facturas().length, 0);
  assert.equal(es.nextInvoiceNumber, numero, '🔴 se ha gastado un número en una factura que no sale');
  assert.equal(T.parte[0].invoiceId, null);
});

test('SCRUM-1986m · control: nada cambia → la factura de siempre, y los plazos se leyeron bajo el cerrojo', async () => {
  const r = await facturar();
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(facturas().length, 1);
  const f = facturas()[0];
  assert.deepEqual([f.quoteId, Number(f.total), f.lines, f.stageLabel], [Q, 1210, LINEAS, null]);
  assert.equal(T.parte[0].invoiceId, f.id);
  const enLaTx = pasos.indexOf('lee presupuesto:tx');
  assert.ok(enLaTx > 0 && pasos.indexOf('cerrojo') < enLaTx, `🔴 los plazos no se leen dentro y detrás del cerrojo: ${pasos}`);
});

test('SCRUM-1986m · control: los plazos cambian pero sigue siendo un solo pago → se factura igual', async () => {
  antesDelCerrojo(() => { presupuesto().customBillingPlan = [{ label: 'Todo al final', percentage: 1 }]; });
  assert.equal((await facturar()).code, 201);
});

test('SCRUM-1986m · control: sin presupuesto en la factura, sus plazos no se miran', async () => {
  presupuesto().customBillingPlan = DOS;
  assert.equal((await facturar({ presupuestoId: undefined })).code, 201);
  assert.deepEqual(pasos.filter((p) => p.startsWith('lee presupuesto')), [], 'los plazos se releen sin hacer falta');
});

test('SCRUM-1986m · plazos: el tramo ya está facturado → 409 y el plan no cambia', async () => {
  antesDelCerrojo(suFactura);
  const r = await guardarPlazos(DOS);
  assert.deepEqual([r.code, r.body.error], [409, 'tramo_emitido_intocable'], JSON.stringify(r.body));
  assert.ok(r.body.message, 'lleva la frase que ya enseña la pantalla');
  assert.deepEqual(presupuesto().customBillingPlan, UNO);
});

test('SCRUM-1986m · control: sin facturas, los plazos se guardan, y todo bajo el cerrojo', async () => {
  const r = await guardarPlazos(DOS);
  assert.deepEqual(r, { code: 200, body: { ok: true, customBillingPlan: DOS, emitidas: 0, version: '2026-12-27T10:00:01.000Z' } });
  assert.deepEqual(pasos, ['lee presupuesto:fuera', 'fila', 'cerrojo', 'guarda plazos:tx']);
});

test('SCRUM-1986m · control: un plan mal formado sigue siendo 400, y una versión vieja, 409', async () => {
  const mal = await guardarPlazos([{ label: 'Anticipo', percentage: 0.3 }]);
  assert.deepEqual([mal.code, mal.body.error], [400, 'plan_invalido']);
  antesDelCerrojo(() => { presupuesto().updatedAt = new Date('2026-12-27T11:00:00.000Z'); });
  assert.deepEqual(await guardarPlazos(DOS), { code: 409, body: { error: 'version_superada' } });
  assert.deepEqual(presupuesto().customBillingPlan, UNO);
});

/** Los plazos ya no son los leídos: 409 `codigo` sin factura ni número, y después sale el primer tramo de los nuevos. */
async function conOtrosPlazos(emitir, codigo, exito) {
  presupuesto().customBillingPlan = structuredClone(SESENTA);
  const numero = siguienteNumero();
  antesDelCerrojo(() => { presupuesto().customBillingPlan = structuredClone(DOS); });
  assert.deepEqual(await emitir(), { code: 409, body: { error: codigo } });
  assert.deepEqual([facturas().length, siguienteNumero()], [0, numero]);
  assert.equal((await emitir()).code, exito);
  assert.deepEqual(totales(), [[363, 'Anticipo']]);
}

/** Nada cambia: salen los dos tramos de siempre, y los plazos se leyeron dentro y detrás del cerrojo. */
async function conLosDeSiempre(emitir, exito) {
  presupuesto().customBillingPlan = structuredClone(SESENTA);
  for (let i = 0; i < 2; i += 1) {
    assert.equal((await emitir()).code, exito);
    const enLaTx = pasos.indexOf('lee presupuesto:tx');
    assert.ok(enLaTx > 0 && pasos.indexOf('cerrojo') < enLaTx, `🔴 los plazos no se leen dentro y detrás del cerrojo: ${pasos}`);
  }
  assert.deepEqual(totales(), [[726, 'Anticipo'], [484, 'Final']]);
}

test('SCRUM-1986m · siguiente tramo: los plazos ya son otros → 409, sin gastar número; después sale con los nuevos', () => conOtrosPlazos(siguienteTramo, 'version_superada', 201));

test('SCRUM-1986m · control, siguiente tramo: nada cambia → los tramos de siempre, y los plazos se leyeron bajo el cerrojo', () => conLosDeSiempre(siguienteTramo, 201));

test('SCRUM-1986m · cobrar el resto: los plazos ya son otros → 409, sin gastar número; después sale con los nuevos', () => conOtrosPlazos(cobrarElResto, 'trabajo_cambiado', 200));

test('SCRUM-1986m · control, cobrar el resto: nada cambia → los tramos de siempre, y los plazos se leyeron bajo el cerrojo', () => conLosDeSiempre(cobrarElResto, 200));

test('SCRUM-1986m · factura entera a mano: el presupuesto ya tiene plazos → el 409 de siempre, sin gastar número', async () => {
  Object.assign(presupuesto(), { customBillingPlan: null, paymentTerms: 'MANUAL' });
  const numero = siguienteNumero();
  antesDelCerrojo(() => { presupuesto().customBillingPlan = structuredClone(DOS); });
  const mientras = await facturaEntera();
  assert.deepEqual([mientras.code, mientras.body.error], [409, 'has_billing_plan'], JSON.stringify(mientras.body));
  assert.deepEqual([facturas().length, siguienteNumero()], [0, numero]);
  assert.deepEqual(await facturaEntera(), mientras, 'y es la misma respuesta que con el plan puesto desde el principio');
});

test('SCRUM-1986m · control, factura entera a mano: nada cambia → una factura por el total', async () => {
  Object.assign(presupuesto(), { customBillingPlan: null, paymentTerms: 'MANUAL' });
  assert.equal((await facturaEntera()).code, 201);
  assert.deepEqual(totales(), [[1210, null]]);
});

const SIN_PLAN = [{ paymentTerms: 'MANUAL' }, { paymentTerms: 'FULL_UPFRONT' }, { paymentTerms: 'FIFTY_FIFTY' }, { paymentTerms: null }, { paymentTerms: 'MANUAL', customBillingPlan: [] }];

test('SCRUM-1986m · plazos sin plan propio: con una factura que vale → 409 y no se guardan', async () => {
  for (const condiciones of SIN_PLAN) {
    Object.assign(presupuesto(), { customBillingPlan: null }, structuredClone(condiciones));
    const antes = presupuesto().customBillingPlan;
    facturas().length = 0;
    antesDelCerrojo(suFactura);
    const mientras = await guardarPlazos(DOS);
    assert.deepEqual(mientras, { code: 409, body: {
      error: 'tramo_emitido_intocable',
      message: 'El tramo "1" ya está facturado y no se puede cambiar. Ajusta solo los que quedan por facturar.',
    } }, JSON.stringify(condiciones));
    antesDelCerrojo(() => {});
    assert.deepEqual(await guardarPlazos(DOS), mientras, 'y lo mismo con la factura de antes');
    assert.deepEqual(await guardarPlazos(UNO), mientras, 'y con un solo plazo');
    assert.deepEqual(presupuesto().customBillingPlan, antes);
  }
});

test('SCRUM-1986m · control, plazos sin plan propio: sin ninguna factura que valga, se guardan', async () => {
  const anulada = () => { suFactura(); facturas()[0].status = 'annulled'; };
  const rectificada = () => {
    suFactura();
    Object.assign(facturas()[0], { status: 'paid' });
    facturas().push({ ...facturas()[0], id: 961, number: 'R-0961', type: 'R1', total: '-1210.00', rectifiesId: 960 });
  };
  for (const condiciones of SIN_PLAN) {
    for (const [cual, poner] of [['ninguna', () => {}], ['anulada', anulada], ['rectificada entera', rectificada]]) {
      Object.assign(presupuesto(), { customBillingPlan: null }, structuredClone(condiciones));
      facturas().length = 0;
      poner();
      const r = await guardarPlazos(DOS);
      assert.deepEqual([r.code, r.body.emitidas, presupuesto().customBillingPlan], [200, 0, DOS], `${cual} · ${JSON.stringify([condiciones, r.body])}`);
    }
  }
});

test('SCRUM-1986m · plazos sin plan propio: con la factura rectificada solo en parte → 409', async () => {
  Object.assign(presupuesto(), { customBillingPlan: null, paymentTerms: 'MANUAL' });
  suFactura();
  facturas().push({ ...facturas()[0], id: 961, number: 'R-0961', type: 'R1', status: 'paid', total: '-100.00', rectifiesId: 960 });
  const r = await guardarPlazos(DOS);
  assert.deepEqual([r.code, r.body.error, presupuesto().customBillingPlan], [409, 'tramo_emitido_intocable', null]);
});

test('SCRUM-1986m · factura entera a mano y después los plazos → 409, y no sale ningún tramo más', async () => {
  Object.assign(presupuesto(), { customBillingPlan: null, paymentTerms: 'MANUAL' });
  assert.equal((await facturaEntera()).code, 201);
  assert.deepEqual([(await guardarPlazos(DOS)).code, (await siguienteTramo()).code], [409, 409]);
  assert.deepEqual([totales(), presupuesto().customBillingPlan], [[[1210, null]], null]);
});

test('SCRUM-1986m · si no llega su turno, guardar los plazos y la factura a mano → 503 serie_ocupada, sin escribir nada', async () => {
  const { Prisma } = requiere('@prisma/client');
  const sinTurno = () => { throw new Prisma.PrismaClientKnownRequestError('Transaction already closed', { code: 'P2028', clientVersion: 'x' }); };
  Object.assign(presupuesto(), { customBillingPlan: null, paymentTerms: 'MANUAL' });
  const numero = siguienteNumero();
  antesDelCerrojo(sinTurno);
  // Sin `message`: la pantalla pone el suyo, el de guardar el plan.
  assert.deepEqual(await guardarPlazos(DOS), { code: 503, body: { error: 'serie_ocupada' } });
  antesDelCerrojo(sinTurno);
  assert.deepEqual(await facturaEntera(), { code: 503, body: {
    error: 'serie_ocupada', message: 'No hemos podido crear el documento. Inténtalo otra vez en unos segundos.',
  } });
  assert.deepEqual([facturas().length, siguienteNumero(), presupuesto().customBillingPlan], [0, numero, null]);
});
