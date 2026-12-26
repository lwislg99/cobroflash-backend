// tests/scrum2191-anulada-no-se-paga.test.mjs — SCRUM-2191
//
// Con la factura ANULADA, el enlace de pago que el cliente ya tiene no deja empezar un pago. Las
// puertas se levantan REALES desde `dist/`, con dobles de prisma, Stripe y MP en `require.cache` (el
// patrón de `scrum1573b`): ni base, ni red, ni claves. Cada puerta se pide con la factura pendiente y
// con la vencida —control positivo: tiene que ofrecer cobro, o el caso no mide nada— y con la anulada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { casaFactura } from './_banco-rectificada.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));
const R = (p) => require_.resolve(`./dist/${p}.js`);
process.env.MP_ACCESS_TOKEN = 'TEST-2191-falso'; // antes de cargar `config`
const { documentNotFoundHtml } = require_(R('core/http/publicNotFound'));

// Mutaciones que lee `scripts/meta-guard-mutaciones.mjs` por AST. Cada campo, LITERAL.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/billing/app/routes/payInvoice.routes.ts', de: '  if (await cobroDeFacturaAnulada(charge)) return res.status(404).send(documentNotFoundHtml()); // SCRUM-2191\n', a: '', cae: 'GET /pay/invoice: con la factura anulada, el 404 de siempre' },
  { fichero: 'src/modules/billing/app/routes/payBank.routes.ts', de: '  if (await cobroDeFacturaAnulada(charge)) return res.status(404).send(documentNotFoundHtml()); // SCRUM-2191\n', a: '', cae: 'GET /pay/bank: con la factura anulada, el 404 de siempre' },
  { fichero: 'src/modules/billing/app/routes/payCard.routes.ts', de: '    if (await cobroDeFacturaAnulada(charge)) return res.status(404).send(documentNotFoundHtml()); // SCRUM-2191\n', a: '', cae: 'GET /pay/card: con la factura anulada no se abre Checkout' },
  { fichero: 'src/modules/billing/app/routes/payBizum.routes.ts', de: '  if (await cobroDeFacturaAnulada(charge)) return res.status(404).send(documentNotFoundHtml()); // SCRUM-2191\n', a: '', cae: 'GET /pay/bizum: con la factura anulada, el 404 de siempre' },
  { fichero: 'src/modules/billing/app/routes/payMp.routes.ts', de: '  if (await cobroDeFacturaAnulada(charge)) return res.status(404).send(documentNotFoundHtml()); // SCRUM-2191\n', a: '', cae: 'GET /pay/mp: con la factura anulada no se crea preferencia' },
  { fichero: 'src/modules/billing/app/routes/receipt.routes.ts', de: "  if (ch.status !== 'paid' && (await cobroDeFacturaAnulada(ch))) {\n", a: '  if (false) {\n', cae: 'GET /recibo: con el cobro pendiente y la factura anulada, sin botones de pago' },
  { fichero: 'src/modules/billing/domain/cobroDeFacturaAnulada.ts', de: '  if (await prisma.invoice.findFirst({ where: { chargeId, merchantId, status: viva, id: { notIn: noViven } }, select })) return false;\n', a: '', cae: 'un cobro con otra factura viva se sigue pagando' },
];

const comercio = () => ({
  id: 42, name: 'Fontanería Ruiz', legalName: 'Fontanería Ruiz SL', country: 'ES', logoUrl: null, timezone: null,
  iban: 'ES9121000418450200051332', clabe: null, bizumPhone: '+34000111222', whatsappPhone: '+34000111222',
  connectStatus: 'active', stripeAccountId: 'acct_TEST2191', status: 'active',
  flags: { PAYMENTS_CONNECT_ENABLED: true, BIZUM_MANUAL_ENABLED: true },
});

// Las facturas se filtran con el `where` que llegue: una consulta sin comercio o sin cobro se nota.
const casa = (fila, where, todas = [fila]) => casaFactura(fila, where, todas);
function prismaDe({ facturas, presupuesto = null, cobro = {} }, espia) {
  const ch = {
    id: 7, receiptToken: 'tok2191', status: 'pending', amount: 250, currency: 'EUR', concept: 'Reparación de bajante',
    reference: 'REF-7', payMethods: null, intentId: null, createdAt: new Date(), paidAt: null, merchantId: 42,
    merchant: comercio(), customer: { id: 3, name: 'Ana', email: 'ana@ejemplo.test' }, events: [], reconciliations: [], ...cobro,
  };
  const filas = facturas.map((f, i) => ({ id: 11 + i, number: `F-2026-000${i + 1}`, merchantId: 42, chargeId: 7, quoteId: null, total: 250, lines: [], dueDate: null, pdfUrl: null, currency: 'EUR', ...f }));
  const tablas = {
    charge: { findUnique: async () => ch, findFirst: async () => ch, update: async () => ch },
    invoice: {
      findFirst: async ({ where }) => { espia.where.push(where); return filas.find((f) => casa(f, where, filas)) ?? null; },
      findUnique: async ({ where }) => filas.find((f) => casa(f, where, filas)) ?? null,
      // SCRUM-2190d: las R1 enteras de una original sin cobrar.
      findMany: async ({ where }) => {
        espia.where.push(where);
        return filas.filter((f) => casa(f, where, filas)).map((f) => ({ ...f, rectifies: filas.find((o) => o.id === f.rectifiesId) ?? null }));
      },
    },
    quote: { findFirst: async ({ where }) => (presupuesto && casa(presupuesto, where) ? presupuesto : null) },
    event: { findFirst: async () => null, create: async ({ data }) => { espia.eventos.push(data.type); return { id: 1 }; } },
  };
  return new Proxy(tablas, { get: (t, k) => t[k] ?? new Proxy({}, { get: () => async () => null }) });
}
function poner(ruta, exports) { require_.cache[ruta] = { id: ruta, filename: ruta, loaded: true, exports }; }

async function pedir({ modulo, montaje, url, metodo = 'GET' }, estado) {
  const espia = { where: [], eventos: [], avisos: 0 };
  const ruta = R(`modules/billing/app/routes/${modulo}.routes`);
  delete require_.cache[ruta];
  delete require_.cache[require_.resolve('./dist/modules/system/invoiceAdmin.js')];
  delete require_.cache[R('modules/billing/domain/cobroDeFacturaAnulada')];
  delete require_.cache[R('modules/billing/domain/rectificadaEntera')];
  poner(R('core/db/prisma'), { prisma: prismaDe(estado, espia) });
  poner(R('integrations/stripe'), { stripeEnabled: true, stripe: { checkout: { sessions: { create: async () => {
    espia.checkout = true;
    return { id: 'cs_test_2191', url: 'https://checkout.stripe.test/2191' };
  } } } } });
  poner(R('integrations/mercadopago'), { createMpPreference: async () => { espia.mp = true; return { preferenceId: 'pref2191', checkoutUrl: 'https://mp.test/2191' }; } });
  poner(R('integrations/whatsappNotifications'), { notifyMerchantAlert: async () => { espia.avisos += 1; } });
  const app = require_('express')();
  app.use(montaje, require_(ruta).default);
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const res = await new Promise((ok, mal) => {
      const req = http.request({ host: '127.0.0.1', port: server.address().port, path: url, method: metodo, agent: false }, (r) => {
        let d = ''; r.setEncoding('utf8');
        r.on('data', (t) => { d += t; });
        r.on('end', () => ok({ status: r.statusCode, cuerpo: d, location: r.headers.location ?? null }));
      });
      req.on('error', mal); req.end();
    });
    return { ...res, espia };
  } finally {
    await new Promise((r) => server.close(r));
  }
}

const OFERTA = /Copiar IBAN|Copiar móvil|\/pay\/(card|bank|bizum)\/|checkout\.stripe\.test|mp\.test/;
const ofrece = (r) => OFERTA.test(r.cuerpo) || OFERTA.test(r.location ?? '');

// La original (id 11) sigue `pending`; su R1 (id 12) nace pagada, en negativo y sin cobro.
const RECTIFICADA = [{ status: 'pending' }, { status: 'paid', type: 'R1', rectifiesId: 11, chargeId: null, total: -250 }];

async function puerta(ruta) {
  for (const status of ['pending', 'expired']) {
    const viva = await pedir(ruta, { facturas: [{ status }] });
    assert.ok(ofrece(viva), `CIEGO: ${ruta.url} con la factura «${status}» ya no ofrece cobro (${viva.status})`);
  }
  // SCRUM-2190d: la rectificada entera contesta lo mismo que la anulada.
  for (const [nombre, facturas] of [['ANULADA', [{ status: 'annulled' }]], ['RECTIFICADA entera', RECTIFICADA]]) {
    const r = await pedir(ruta, { facturas });
    assert.equal(r.status, 404, `${ruta.url} con la factura ${nombre} contesta ${r.status} ${r.location ?? ''}`);
    assert.equal(r.cuerpo, documentNotFoundHtml());
    assert.equal(r.espia.checkout, undefined, `se abrió un Checkout de Stripe para una factura ${nombre}`);
    assert.equal(r.espia.mp, undefined, `se creó una preferencia de Mercado Pago para una factura ${nombre}`);
    assert.ok(r.espia.where.every((w) => w.merchantId === 42), 'una consulta de facturas va sin comercio (regla 2)');
  }
}
const PAY = (modulo, via) => ({ modulo, montaje: '/pay', url: `/pay/${via}/tok2191` });

test('GET /pay/invoice: con la factura anulada, el 404 de siempre', () => puerta(PAY('payInvoice', 'invoice')));
test('GET /pay/bank: con la factura anulada, el 404 de siempre', () => puerta(PAY('payBank', 'bank')));
test('GET /pay/card: con la factura anulada no se abre Checkout', () => puerta(PAY('payCard', 'card')));
test('GET /pay/bizum: con la factura anulada, el 404 de siempre', () => puerta(PAY('payBizum', 'bizum')));
test('GET /pay/mp: con la factura anulada no se crea preferencia', () => puerta(PAY('payMp', 'mp')));
test('GET /recibo: con el cobro pendiente y la factura anulada, sin botones de pago', () =>
  puerta({ modulo: 'receipt', montaje: '/recibo', url: '/recibo/tok2191' }));

test('GET /recibo: un cobro YA PAGADO se sigue enseñando aunque la factura esté anulada', async () => {
  const r = await pedir({ modulo: 'receipt', montaje: '/recibo', url: '/recibo/tok2191' },
    { facturas: [{ status: 'annulled' }], cobro: { status: 'paid', paidAt: new Date() } });
  assert.equal(r.status, 200);
  assert.match(r.cuerpo, /Pago confirmado/);
});

test('POST /pay/bizum/claimed: el aviso de un Bizum ya enviado no se pierde aunque se haya anulado', async () => {
  const r = await pedir({ ...PAY('payBizum', 'bizum'), url: '/pay/bizum/tok2191/claimed', metodo: 'POST' }, { facturas: [{ status: 'annulled' }] });
  assert.equal(r.status, 303);
  assert.deepEqual(r.espia.eventos, ['bizum_claimed']);
  assert.equal(r.espia.avisos, 1, 'el profesional no se entera de que le han pagado');
});

test('un cobro con otra factura viva se sigue pagando', async () => {
  const r = await pedir(PAY('payCard', 'card'), { facturas: [{ status: 'annulled' }, { status: 'pending' }] });
  assert.equal(r.espia.checkout, true);
});

test('un cobro sin factura, y el de otro comercio, se siguen pagando', async () => {
  assert.equal((await pedir(PAY('payCard', 'card'), { facturas: [] })).espia.checkout, true);
  assert.equal((await pedir(PAY('payCard', 'card'), { facturas: [{ status: 'annulled', merchantId: 99 }] })).espia.checkout, true);
});

test('la factura que cuelga del presupuesto del cobro también cuenta', async () => {
  const presupuesto = { id: 5, chargeId: 7, merchantId: 42 };
  const anulada = await pedir(PAY('payCard', 'card'), { facturas: [{ status: 'annulled', chargeId: null, quoteId: 5 }], presupuesto });
  assert.equal(anulada.status, 404);
  const viva = await pedir(PAY('payCard', 'card'), { facturas: [{ status: 'pending', chargeId: null, quoteId: 5 }], presupuesto });
  assert.equal(viva.espia.checkout, true);
});