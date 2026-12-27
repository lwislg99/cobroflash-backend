// tests/scrum1986n-plazos-al-aceptar.test.mjs — SCRUM-1986 (n)
//
// AL ACEPTAR EL CLIENTE, LA FACTURA SALE CON LOS PLAZOS DE ESE MOMENTO. `POST /quote/:token/decision` relee los
// plazos con el cerrojo de serie tomado y antes de pedir número, y con ellos se hacen la factura, las formas de
// pago, el cobro que se manda y la respuesta. El cliente no ve ningún error.
//
// Por el router REAL (`dist/`), sobre el banco con estado de la casa. El envío del cobro se dobla: se apunta la
// factura con la que se llama. 🔴 LO QUE NO PRUEBA: que Postgres serialice las dos operaciones; eso va en
// `scrum1986n-plazos-al-aceptar-postgres.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { banco, reiniciar, requiere, rutaDe, M_ES, asentar, prisma as prismaDelBanco } from './_banco-emision-con-estado.mjs';
import { casa, filaNoEncontrada } from './_where-como-prisma.mjs';

/** Lo que el meta-guard muta (scripts/meta-guard-mutaciones.mjs, `aplicarUna`). `cae`, literal. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Se relee, pero no se usa.
    fichero: 'src/modules/quotes/app/routes/quotes.routes.ts',
    de: 'updatedQuote = { ...updatedQuote, ...plazos };',
    a: '',
    cae: 'SCRUM-1986n · los plazos ya son otros → la factura, el cobro y la respuesta salen con los nuevos',
  },
  {
    // Se relee fuera de la transacción.
    fichero: 'src/modules/quotes/app/routes/quotes.routes.ts',
    de: 'const plazos = await tx.quote.findFirst({',
    a: 'const plazos = await prisma.quote.findFirst({',
    cae: 'SCRUM-1986n · control: nada cambia → el primer tramo de siempre, y los plazos se leyeron bajo el cerrojo',
  },
  {
    // La búsqueda pierde el negocio.
    fichero: 'src/modules/quotes/app/routes/quotes.routes.ts',
    de: 'where: { id: quote.id, merchantId: quote.merchantId }, // regla 2: scoped\n            select: { paymentTerms',
    a: 'where: { id: quote.id }, select: { paymentTerms',
    cae: 'SCRUM-1986n · control: nada cambia → el primer tramo de siempre, y los plazos se leyeron bajo el cerrojo',
  },
  {
    // Las líneas y el importe, los de antes.
    fichero: 'src/modules/quotes/app/routes/quotes.routes.ts',
    de: 'scaledLines = lineasDelTramo(vigente.plan, vigente.stage);',
    a: '',
    cae: 'SCRUM-1986n · los plazos ya son otros → la factura, el cobro y la respuesta salen con los nuevos',
  },
  {
    // El rótulo del tramo, el de antes.
    fichero: 'src/modules/quotes/app/routes/quotes.routes.ts',
    de: 'stageLabel: isCustomPlan ? vigente.stage.label : null,',
    a: 'stageLabel: isCustomPlan ? stage.label : null,',
    cae: 'SCRUM-1986n · los plazos ya son otros → la factura, el cobro y la respuesta salen con los nuevos',
  },
  {
    // Sin plazos que facturar se trata como una emisión fallida.
    fichero: 'src/modules/quotes/app/routes/quotes.routes.ts',
    de: 'if (!vigente.stage) return null;',
    a: 'if (!vigente.stage) throw new Error();',
    cae: 'SCRUM-1986n · el presupuesto ya no tiene plazos → aceptado, sin factura, sin número y sin aviso',
  },
  {
    // Mandar o no el cobro, según las condiciones de antes.
    fichero: 'src/modules/quotes/app/routes/quotes.routes.ts',
    de: "if ((updatedQuote.paymentTerms || 'FULL_UPFRONT') === 'FULL_UPFRONT' && createdInvoice) {",
    a: "if (((quote as any).paymentTerms || 'FULL_UPFRONT') === 'FULL_UPFRONT' && createdInvoice) {",
    cae: 'SCRUM-1986n · cambian las condiciones de pago → el cobro se manda o no según las nuevas',
  },
  {
    // Un tramo sin importe se queda en «factura en proceso».
    fichero: 'src/modules/quotes/app/routes/quotes.routes.ts',
    de: 'if (esErrorSinLineas(e)) throw e;',
    a: '',
    cae: 'SCRUM-1986n · con los plazos nuevos no hay nada que facturar → el 409 de siempre, sin gastar número',
  },
  {
    fichero: 'src/modules/quotes/app/routes/quotes.routes.ts',
    de: 'exigirLineasFacturables(scaledLines);\n          const invoiceAmount',
    a: 'const invoiceAmount',
    cae: 'SCRUM-1986n · con los plazos nuevos no hay nada que facturar → el 409 de siempre, sin gastar número',
  },
];

const CLIENTE = 7996;
const Q = 600;
const TOKEN = 'd'.repeat(32);
const TREINTA = [{ label: 'Anticipo', percentage: 0.3 }, { label: 'Final', percentage: 0.7 }];
const SESENTA = [{ label: 'Señal', percentage: 0.6 }, { label: 'Resto', percentage: 0.4 }];
const LINEAS = [{ concept: 'Reforma del baño', qty: 1, price: 1000, tax: 0.21 }];
const OPCIONES = [
  { id: 'basico', name: 'Básico', lines: LINEAS },
  { id: 'completo', name: 'Completo', lines: [{ concept: 'Reforma completa', qty: 1, price: 2000, tax: 0.21 }, { concept: 'Pintura', qty: 1, price: 500, tax: 0.1 }] },
];

let pasos = [];
let cobros = [];
let alLeerElEnlace = null;
const presupuesto = () => banco.tablas.quote[0];
const facturas = () => banco.tablas.invoice;
const negocio = () => banco.tablas.merchant.find((m) => m.id === M_ES);

const modeloQuote = (donde) => {
  const filas = (a) => banco.tablas.quote.filter((q) => casa(q, a?.where));
  const sel = (f, select) => structuredClone(select ? Object.fromEntries(Object.keys(select).map((k) => [k, f[k] ?? null])) : f);
  const lee = async (a) => {
    const q = filas(a)[0];
    pasos.push(`lee ${donde}:${Object.keys(a.where).sort()}`);
    if (!q) return null;
    const f = sel(q, a.select);
    if (a.include?.Invoice) f.Invoice = facturas().filter((i) => i.quoteId === q.id).map((i) => ({ ...i }));
    if (a.include?.merchant) f.merchant = { ...negocio() };
    if (a.include?.customer) f.customer = { ...banco.tablas.customer.find((c) => c.id === q.customerId) };
    if (a.where.decisionToken && alLeerElEnlace) { alLeerElEnlace(); alLeerElEnlace = null; }
    return f;
  };
  return {
    findFirst: lee,
    findUnique: lee,
    findMany: async (a) => filas(a).map((q) => sel(q, a?.select)),
    count: async (a) => filas(a).length,
    update: async (a) => {
      const q = filas(a)[0];
      if (!q) throw filaNoEncontrada();
      Object.assign(q, structuredClone(a.data));
      return sel(q);
    },
  };
};
const envolver = (base, donde) => new Proxy({}, {
  get: (_t, prop) => {
    if (prop === 'quote') return modeloQuote(donde);
    if (prop === '$executeRaw') return async (...a) => { const r = await base.$executeRaw(...a); pasos.push('cerrojo'); return r; };
    if (prop === '$transaction') {
      const tr = base.$transaction;
      return tr === undefined ? undefined : (cb) => tr((tx) => cb(envolver(tx, 'tx')));
    }
    return base[prop];
  },
});
for (const [r, exports] of [
  ['dist/core/db/prisma.js', { prisma: envolver(prismaDelBanco, 'fuera') }],
  ['dist/modules/billing/domain/invoiceWhatsApp.service.js', {
    sendInvoicePaymentRequest: async (id) => {
      const f = facturas().find((x) => x.id === id);
      cobros.push([Number(f.total), f.stageLabel, f.payMethods]);
      return { ok: true };
    },
  }],
]) {
  const f = rutaDe(r);
  requiere.cache[f] = { id: f, filename: f, loaded: true, exports };
}
const router = requiere(rutaDe('dist/modules/quotes/app/routes/quotes.routes.js')).default;

async function aceptar(body = {}) {
  const capa = router.stack.find((l) => l.route?.path === '/:token/decision');
  let salida = null;
  const res = {
    status(c) { this._c = c; return this; },
    json(b) { salida = { code: this._c ?? 200, body: JSON.parse(JSON.stringify(b)) }; return this; },
    setHeader() { return this; },
  };
  pasos = [];
  await capa.route.stack.at(-1).handle({ params: { token: TOKEN }, body: { decision: 'accept', ...body }, headers: {}, ip: '127.0.0.1', socket: {} }, res);
  await asentar();
  return salida;
}
/** Lo que ya está guardado cuando la aceptación consigue el cerrojo. */
const antesDelCerrojo = (cambio) => { banco.alPedirCerrojoDeSerie = async () => { Object.assign(presupuesto(), structuredClone(cambio)); }; };
const emitido = () => facturas().map((f) => [Number(f.total), f.stageLabel]);
const suma = (f) => Math.round(f.lines.reduce((s, l) => s + l.qty * l.price * (1 + l.tax), 0) * 100) / 100;
/** Aceptado, 200, y sin el aviso de «tu factura está en proceso». */
const aceptadoSinAviso = (r) => {
  assert.deepEqual([r.code, r.body.ok, r.body.quote?.status, r.body.facturaPendiente, r.body.avisoFactura], [200, true, 'accepted', undefined, undefined], JSON.stringify(r.body));
  assert.equal(presupuesto().status, 'accepted');
};

test.beforeEach(() => {
  reiniciar();
  cobros = [];
  alLeerElEnlace = null;
  Object.assign(negocio(), { llevaLibrosPorSii: false });
  banco.tablas.customer.push({ id: CLIENTE, merchantId: M_ES, name: 'Clienta de Lugo', legalName: null, taxId: null, email: null, phone: null });
  banco.tablas.quote.push({
    id: Q, merchantId: M_ES, customerId: CLIENTE, jobId: null, status: 'sent', quoteNumber: 18, revision: 0, decisionToken: TOKEN,
    lines: structuredClone(LINEAS), tiers: null, discountGlobalAmount: null, total: '1210.00', currency: 'EUR', payMethods: null,
    paymentTerms: null, customBillingPlan: structuredClone(SESENTA), docFooterText: null, chargeId: null,
    validUntil: new Date(Date.now() + 864e6), createdAt: new Date(), updatedAt: new Date(), acceptedAt: null, rejectedAt: null, rejectionReason: null,
  });
});

test('SCRUM-1986n · control: nada cambia → el primer tramo de siempre, y los plazos se leyeron bajo el cerrojo', async () => {
  const r = await aceptar();
  aceptadoSinAviso(r);
  assert.deepEqual([emitido(), Number(r.body.invoice.total)], [[[726, 'Señal']], 726]);
  assert.deepEqual(cobros.map((c) => c.slice(0, 2)), [[726, 'Señal']]);
  const relee = pasos.indexOf('lee tx:id,merchantId');
  assert.ok(relee > 0 && pasos.indexOf('cerrojo') < relee, `🔴 los plazos no se leen dentro, detrás del cerrojo y en su negocio: ${pasos}`);
});

test('SCRUM-1986n · los plazos ya son otros → la factura, el cobro y la respuesta salen con los nuevos', async () => {
  antesDelCerrojo({ customBillingPlan: TREINTA });
  const r = await aceptar();
  aceptadoSinAviso(r);
  assert.deepEqual([emitido(), Number(r.body.invoice.total), suma(facturas()[0])], [[[363, 'Anticipo']], 363, 363]);
  assert.deepEqual(cobros.map((c) => c.slice(0, 2)), [[363, 'Anticipo']]);
  assert.equal(negocio().nextInvoiceNumber, 2, 'un número, el de su factura');
});

test('SCRUM-1986n · de condiciones de la casa a plazos propios, y al revés', async () => {
  for (const [antes, despues, sale] of [
    [{ customBillingPlan: null, paymentTerms: 'FULL_UPFRONT' }, { customBillingPlan: TREINTA }, [363, 'Anticipo']],
    [{ customBillingPlan: null, paymentTerms: 'FIFTY_FIFTY' }, { customBillingPlan: SESENTA }, [726, 'Señal']],
    [{ customBillingPlan: SESENTA, paymentTerms: 'FIFTY_FIFTY' }, { customBillingPlan: null }, [605, null]],
    [{ customBillingPlan: SESENTA, paymentTerms: null }, { customBillingPlan: null }, [1210, null]],
  ]) {
    facturas().length = 0;
    Object.assign(presupuesto(), { status: 'sent' }, structuredClone(antes));
    antesDelCerrojo(despues);
    aceptadoSinAviso(await aceptar());
    assert.deepEqual(emitido(), [sale], JSON.stringify([antes, despues]));
  }
});

test('SCRUM-1986n · cambian las condiciones de pago → el cobro se manda o no según las nuevas', async () => {
  for (const [antes, despues, factura, mandado] of [
    ['FULL_UPFRONT', 'FIFTY_FIFTY', 605, 0],
    ['FIFTY_FIFTY', 'FULL_UPFRONT', 1210, 1],
    ['FIFTY_FIFTY', null, 1210, 1],
  ]) {
    facturas().length = 0;
    cobros = [];
    Object.assign(presupuesto(), { status: 'sent', customBillingPlan: null, paymentTerms: antes });
    antesDelCerrojo({ paymentTerms: despues });
    const r = await aceptar();
    aceptadoSinAviso(r);
    assert.deepEqual([emitido(), cobros.length, r.body.quote.paymentTerms], [[[factura, null]], mandado, despues], `${antes} → ${despues}`);
  }
});

test('SCRUM-1986n · el presupuesto ya no tiene plazos → aceptado, sin factura, sin número y sin aviso', async () => {
  for (const paymentTerms of ['MANUAL', 'SIN_CONDICIONES']) {
    Object.assign(presupuesto(), { status: 'sent', customBillingPlan: structuredClone(SESENTA), paymentTerms });
    antesDelCerrojo({ customBillingPlan: null });
    const r = await aceptar();
    aceptadoSinAviso(r);
    assert.deepEqual([r.body.invoice, facturas().length, negocio().nextInvoiceNumber, cobros], [null, 0, 1, []]);
  }
});

test('SCRUM-1986n · sin plazos al abrir el enlace y con ellos al aceptar → sale su primer tramo', async () => {
  Object.assign(presupuesto(), { customBillingPlan: null, paymentTerms: 'MANUAL' });
  alLeerElEnlace = () => Object.assign(presupuesto(), { customBillingPlan: structuredClone(TREINTA) });
  aceptadoSinAviso(await aceptar());
  assert.deepEqual(emitido(), [[363, 'Anticipo']]);
});

test('SCRUM-1986n · control: sin plazos y nada cambia → aceptado, sin factura y sin tomar el cerrojo', async () => {
  Object.assign(presupuesto(), { customBillingPlan: null, paymentTerms: 'MANUAL' });
  aceptadoSinAviso(await aceptar());
  assert.deepEqual([facturas().length, pasos.filter((p) => p === 'cerrojo')], [0, []]);
});

test('SCRUM-1986n · con la opción que eligió el cliente, los plazos nuevos se aplican a su importe', async () => {
  Object.assign(presupuesto(), { tiers: structuredClone(OPCIONES) });
  antesDelCerrojo({ customBillingPlan: TREINTA });
  const r = await aceptar({ tierId: 'completo' });
  aceptadoSinAviso(r);
  assert.deepEqual([Number(r.body.quote.total), emitido()], [2970, [[891, 'Anticipo']]]); // 2.420 + 550, al 30 %
  assert.deepEqual(facturas()[0].lines.map((l) => [l.tax, l.price * l.qty]), [[0.21, 600], [0.1, 150]]);
});

test('SCRUM-1986n · las formas de pago se deciden con el importe nuevo', async () => {
  const { formasDePagoACongelar } = requiere(rutaDe('dist/modules/invoicing/domain/formasDePagoACongelar.js'));
  Object.assign(negocio(), { iban: 'PT50000201231234567890154', bizumPhone: '600000000', connectStatus: 'active', stripeAccountId: 'acct_x', flags: { INVOICING_ES_ENABLED: true, PAYMENTS_CONNECT_ENABLED: true, BIZUM_MANUAL_ENABLED: true } });
  // El Bizum a mano llega hasta 1.000 €: el 60 % de 2.420 € lo pasa y el 30 %, no.
  Object.assign(presupuesto(), { lines: [{ concept: 'Reforma', qty: 1, price: 2000, tax: 0.21 }], total: '2420.00' });
  const con = (importe) => formasDePagoACongelar({ presupuesto: presupuesto(), merchant: negocio(), importe, moneda: 'EUR' });
  assert.deepEqual([con(1452).includes('bizum'), con(726).includes('bizum'), con(726).includes('card')], [false, true, true], '🔴 el caso no distingue');
  antesDelCerrojo({ customBillingPlan: TREINTA });
  aceptadoSinAviso(await aceptar());
  assert.deepEqual([Number(facturas()[0].total), facturas()[0].payMethods], [726, con(726)]);
});

test('SCRUM-1986n · con los plazos nuevos no hay nada que facturar → el 409 de siempre, sin gastar número', async () => {
  // Un tramo al 0 % no se puede guardar por la ruta: es el suelo, por si un plan así llega de otro lado.
  antesDelCerrojo({ customBillingPlan: [{ label: 'Anticipo', percentage: 0 }, { label: 'Final', percentage: 1 }] });
  const r = await aceptar();
  assert.deepEqual([r.code, r.body.error, facturas().length, negocio().nextInvoiceNumber], [409, 'factura_sin_lineas', 0, 1], JSON.stringify(r.body));
  assert.equal(presupuesto().status, 'accepted');
});

test('SCRUM-1986n · control: si otra petición ya facturó, no se emite otra aunque los plazos cambien', async () => {
  banco.alPedirCerrojoDeSerie = async () => {
    presupuesto().customBillingPlan = structuredClone(TREINTA);
    facturas().push({ id: 960, merchantId: M_ES, customerId: CLIENTE, quoteId: Q, number: 'F-0960', type: 'F1', total: '726.00', status: 'pending', currency: 'EUR', stageLabel: 'Señal', rectifiesId: null });
  };
  const r = await aceptar();
  aceptadoSinAviso(r);
  assert.deepEqual([r.body.invoice, emitido(), cobros], [null, [[726, 'Señal']], []]);
});

test('SCRUM-1986n · control: con la facturación apagada, ni factura ni aviso', async () => {
  negocio().flags = {};
  aceptadoSinAviso(await aceptar());
  assert.deepEqual([facturas().length, pasos.filter((p) => p === 'cerrojo')], [0, []]);
});
