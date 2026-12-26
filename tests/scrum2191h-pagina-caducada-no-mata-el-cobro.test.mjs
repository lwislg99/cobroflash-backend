// tests/scrum2191h-pagina-caducada-no-mata-el-cobro.test.mjs — SCRUM-2191h
//
// Que caduque una PÁGINA de Stripe es el fin de un intento de pago, no del cobro: el mismo enlace vuelve a
// ofrecer todas las formas de pago. El aviso recorre su camino entero —firma HMAC de verdad, `/webhooks/stripe`,
// `axios` a `/webhooks/psp`, y las puertas de pago, todo de `dist/`—. Lo doblado: la base (en memoria, con el
// `where` evaluado) y abrir la página en Stripe. Ni red de fuera, ni claves, ni se cobra nada.
// Contra Postgres se midió a mano (`docs/master/SCRUM-2191.md`, tramo 2191h).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { casaFactura } from './_banco-rectificada.mjs';
import { dobleDeLaBase } from './_envio-doblado.mjs';

// Mutaciones que lee `scripts/meta-guard-mutaciones.mjs` por AST. Cada campo, LITERAL.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/billing/app/routes/psp.routes.ts', de: "if (body.event === 'payment.expired' && body.method === 'card:stripe') {", a: 'if (false) {', cae: 'SCRUM-2191h · caduca la página: el cobro sigue pendiente y el mismo enlace vuelve a ofrecer todas las formas de pago' },
  { fichero: 'src/modules/billing/app/routes/psp.routes.ts', de: "data: { chargeId, type: 'card_session_expired', payload: body as any },", a: "data: { chargeId, type: 'expired', payload: body as any },", cae: 'SCRUM-2191h · caduca la página: el cobro sigue pendiente y el mismo enlace vuelve a ofrecer todas las formas de pago' },
  { fichero: 'src/modules/billing/app/routes/psp.routes.ts', de: 'if (!yaApuntada) {', a: 'if (true) {', cae: 'SCRUM-2191h · el mismo aviso repetido se apunta una sola vez' },
  { fichero: 'src/modules/billing/app/routes/psp.routes.ts', de: "payload: { path: ['bank_ref'], equals: body.bank_ref } },", a: '},', cae: 'SCRUM-2191h · dos páginas caducadas del mismo cobro son dos apuntes' },
  { fichero: 'src/modules/billing/app/routes/stripe.routes.ts', de: "method: 'card:stripe', bank_ref: s.id,", a: 'bank_ref: s.id,', cae: 'SCRUM-2191h · caduca la página: el cobro sigue pendiente y el mismo enlace vuelve a ofrecer todas las formas de pago' },
  { fichero: 'src/modules/billing/app/routes/payCard.routes.ts', de: '    if (await cobroDeFacturaAnulada(charge)) return res.status(404).send(documentNotFoundHtml()); // SCRUM-2191\n', a: '', cae: 'SCRUM-2191h · con la factura anulada, la página caducada no devuelve el pago' },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));
const R = (p) => require_.resolve(`./dist/${p}.js`);
const M = 2191;
const VIAS = ['invoice', 'card', 'bank', 'bizum'];

let servidor; let firmador; let base; let secreto;

function conBase({ cobro = 'pending', factura = 'pending' } = {}) {
  const comercio = {
    id: M, name: 'Fontanería Ruiz', legalName: 'Fontanería Ruiz SL', country: 'ES', status: 'active', timezone: 'Europe/Madrid',
    iban: 'ES9121000418450200051332', bizumPhone: '+34000111222', connectStatus: 'active', stripeAccountId: 'acct_TEST2191h',
    flags: { PAYMENTS_CONNECT_ENABLED: true, BIZUM_MANUAL_ENABLED: true },
  };
  const ch = {
    id: 7, receiptToken: 'abc2191', status: cobro, amount: 250, currency: 'EUR', concept: 'Reparación', reference: 'REF-7', method: 'card',
    payMethods: null, intentId: null, createdAt: new Date(), paidAt: null, merchantId: M, merchant: comercio, customer: null, customerId: null,
  };
  const facturas = [{ id: 11, number: 'F-11', merchantId: M, chargeId: 7, quoteId: null, rectifiesId: null, type: 'F1', status: factura, total: 250, lines: [], dueDate: null, pdfUrl: null, currency: 'EUR' }];
  const eventos = []; const avisos = new Map(); const abiertas = [];
  const casaEvento = (e, w) => Object.entries(w).every(([k, v]) => {
    if (k !== 'payload') { assert.ok(v === null || typeof v !== 'object', `🔴 EL BANCO NO SABE ${k}`); return e[k] === v; }
    return v.path.reduce((x, p) => x?.[p], e.payload) === v.equals;
  });
  const clave = (w) => w.provider_eventId.eventId;
  const doble = dobleDeLaBase({
    'charge.findUnique': ({ where }) => (where.id === ch.id || where.receiptToken === ch.receiptToken ? { ...ch, events: eventos, reconciliations: [] } : null),
    'charge.update': ({ where, data }) => {
      if (where.id !== ch.id || (where.status?.in && !where.status.in.includes(ch.status))) throw Object.assign(new Error('no casa'), { code: 'P2025' });
      const { events, ...campos } = data;
      Object.assign(ch, campos);
      if (events?.create) eventos.push({ chargeId: ch.id, ...events.create });
      return { ...ch };
    },
    'merchant.findUnique': () => comercio,
    'invoice.findFirst': ({ where }) => facturas.find((f) => casaFactura(f, where, facturas)) ?? null,
    'invoice.findMany': ({ where }) => facturas.filter((f) => casaFactura(f, where, facturas)),
    'event.create': ({ data }) => { eventos.push(data); return data; },
    'event.findFirst': ({ where }) => eventos.find((e) => casaEvento(e, where)) ?? null,
    'gatewayEvent.create': ({ data }) => {
      if (avisos.has(data.eventId)) throw Object.assign(new Error('unique'), { code: 'P2002' });
      avisos.set(data.eventId, { ...data, processedAt: null }); return data;
    },
    'gatewayEvent.findUnique': ({ where }) => avisos.get(clave(where)) ?? null,
    'gatewayEvent.update': ({ where, data }) => Object.assign(avisos.get(clave(where)), data),
  });
  base = { ch, eventos, avisos, abiertas, doble };
  return base;
}

before(async () => {
  let app;
  servidor = http.createServer((req, res) => app(req, res));
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  // Antes de cargar nada de `dist/`: `config` se congela al importarse.
  secreto = 'whsec_' + crypto.randomBytes(12).toString('hex');
  process.env.PUBLIC_BASE_URL = `http://127.0.0.1:${servidor.address().port}`;
  process.env.STRIPE_SECRET_KEY = 'sk_test_' + 'f'.repeat(24);
  process.env.STRIPE_WEBHOOK_SECRET = secreto;
  process.env.INTERNAL_API_SECRET = 'secreto-de-juguete-2191h';
  // La base de cada caso se cambia por debajo: los módulos la leen a través de este objeto.
  const prisma = new Proxy({}, { get: (_t, k) => base.doble[k] });
  const fPrisma = R('core/db/prisma');
  for (const f of Object.keys(require_.cache)) if (f.startsWith(path.join(RAIZ, 'dist'))) delete require_.cache[f];
  require_.cache[fPrisma] = { id: fPrisma, filename: fPrisma, loaded: true, exports: { prisma } };
  const { stripe } = require_(R('integrations/stripe'));
  stripe.checkout.sessions.create = async () => {
    const id = `cs_${base.abiertas.length + 1}`;
    base.abiertas.push(id);
    return { id, url: `https://checkout.stripe.test/${id}` };
  };
  firmador = stripe;
  const ruta = (m) => require_(R(`modules/billing/app/routes/${m}.routes`));
  const express = require_('express');
  const { requireInternalSecret } = require_(R('core/http/internalAuth'));
  app = express();
  app.use('/webhooks/stripe', ruta('stripe').rawBody, ruta('stripe').router);
  app.use(express.json());
  app.use('/webhooks/psp', requireInternalSecret, ruta('psp').default);
  for (const m of ['payInvoice', 'payCard', 'payBank', 'payBizum']) app.use('/pay', ruta(m).default);
  app.use('/recibo', ruta('receipt').default);
});
after(() => new Promise((ok) => servidor.close(ok)));

function pedir(url, { metodo = 'GET', cabeceras = {}, cuerpo } = {}) {
  return new Promise((ok, mal) => {
    const req = http.request({ host: '127.0.0.1', port: servidor.address().port, path: url, method: metodo, headers: cabeceras, agent: false }, (r) => {
      let d = ''; r.setEncoding('utf8');
      r.on('data', (t) => { d += t; });
      r.on('end', () => ok({ estado: r.statusCode, cuerpo: d, destino: r.headers.location ?? null }));
    });
    req.on('error', mal); req.end(cuerpo);
  });
}

/** El aviso de Stripe, firmado como lo firma Stripe. */
function caduca(pagina, aviso = `evt_${pagina}`) {
  const cuerpo = JSON.stringify({ id: aviso, object: 'event', type: 'checkout.session.expired', data: { object: { id: pagina, object: 'checkout.session', status: 'expired', metadata: { charge_id: '7' } } } });
  const firma = firmador.webhooks.generateTestHeaderString({ payload: cuerpo, secret: secreto });
  return pedir('/webhooks/stripe', { metodo: 'POST', cuerpo, cabeceras: { 'content-type': 'application/json', 'stripe-signature': firma, 'content-length': Buffer.byteLength(cuerpo) } });
}
const abrir = (via) => pedir(`/pay/${via}/abc2191`);
const apuntes = () => base.eventos.filter((e) => e.type === 'card_session_expired').map((e) => e.payload.bank_ref);

async function ofreceTodo() {
  const elegir = await abrir('invoice');
  assert.equal(elegir.estado, 200, `/pay/invoice contesta ${elegir.estado} → ${elegir.destino}`);
  for (const via of ['card', 'bank', 'bizum']) assert.ok(elegir.cuerpo.includes(`/pay/${via}/abc2191`), `no ofrece ${via}`);
  assert.match((await abrir('bank')).cuerpo, /Copiar IBAN/);
  assert.match((await abrir('bizum')).cuerpo, /Copiar móvil/);
  assert.match((await abrir('card')).destino ?? '', /^https:\/\/checkout\.stripe\.test\/cs_/);
}

test('SCRUM-2191h · caduca la página: el cobro sigue pendiente y el mismo enlace vuelve a ofrecer todas las formas de pago', async () => {
  const { ch, avisos, abiertas } = conBase();
  await ofreceTodo(); // CONTROL: antes de caducar también, o el caso no mide nada
  assert.deepEqual(abiertas, ['cs_1']);
  assert.equal((await caduca('cs_1')).estado, 200);
  assert.ok(avisos.get('evt_cs_1')?.processedAt, '🔴 CIEGO: el aviso no llegó a procesarse');
  assert.equal(ch.status, 'pending', 'ha caducado una página y se ha llevado por delante el cobro entero');
  assert.deepEqual(apuntes(), ['cs_1'], 'la caducidad no ha dejado constancia');
  await ofreceTodo();
  assert.deepEqual(abiertas, ['cs_1', 'cs_2'], 'el enlace tiene que abrir otra página');
});

test('SCRUM-2191h · un cobro pagado, cancelado o fallido no cambia porque caduque una página', async () => {
  for (const cobro of ['paid', 'cancelled', 'failed']) {
    const { ch } = conBase({ cobro });
    assert.equal((await caduca('cs_1', `evt_${cobro}`)).estado, 200);
    assert.equal(ch.status, cobro);
    const r = await abrir('card');
    assert.equal(r.destino, '/recibo/abc2191', `con el cobro ${cobro} se ha abierto otro pago`);
  }
});

test('SCRUM-2191h · el mismo aviso repetido se apunta una sola vez', async () => {
  const { ch, avisos } = conBase();
  await caduca('cs_1');
  assert.match((await caduca('cs_1')).cuerpo, /"duplicate":true/);
  // El intento murió antes de cerrarse: Stripe lo vuelve a entregar y el trabajo se repite entero.
  avisos.get('evt_cs_1').processedAt = null;
  const r = await caduca('cs_1');
  assert.equal(r.estado, 200);
  assert.doesNotMatch(r.cuerpo, /duplicate/, '🔴 CIEGO: la repetición no ha llegado a /webhooks/psp');
  assert.equal(ch.status, 'pending');
  assert.deepEqual(apuntes(), ['cs_1']);
});

test('SCRUM-2191h · dos páginas caducadas del mismo cobro son dos apuntes', async () => {
  const { ch } = conBase();
  await caduca('cs_1');
  await caduca('cs_2');
  assert.deepEqual(apuntes(), ['cs_1', 'cs_2']);
  assert.equal(ch.status, 'pending');
});

test('SCRUM-2191h · con la factura anulada, la página caducada no devuelve el pago', async () => {
  const { abiertas } = conBase({ factura: 'annulled' });
  assert.equal((await caduca('cs_1')).estado, 200);
  for (const via of VIAS) assert.equal((await abrir(via)).estado, 404, `/pay/${via} deja pagar una anulada`);
  assert.equal((await pedir('/recibo/abc2191')).estado, 404);
  assert.deepEqual(abiertas, []);
});
