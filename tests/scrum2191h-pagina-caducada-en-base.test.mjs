// tests/scrum2191h-pagina-caducada-en-base.test.mjs — SCRUM-2191h
//
// Lo de `scrum2191h-pagina-caducada-no-mata-el-cobro.test.mjs`, contra Postgres y la app entera: que la
// pregunta por el apunte repetido (un filtro dentro de `events.payload`) case en la base de verdad, y que el
// aviso firmado llegue por las rutas montadas en `app.ts`. La página de Stripe no se abre: se inventa su id.
// Solo corre con `LIBRO_PG_URL` (loopback y base «*_test») o con el gate de staging.
import './_staging-db.mjs'; // SCRUM-60
import { URL_BANCO } from './_banco-libro.mjs'; // SCRUM-876e
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';

const DB = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

test('SCRUM-2191h · en la base: caduca la página, el cobro sigue pendiente y se apunta una vez; pagado o anulada, no se paga', { skip: !DB && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  let app;
  const servidor = http.createServer((req, res) => app(req, res));
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  // Antes de cargar `dist/`: `config` se congela al importarse.
  const secreto = 'whsec_' + crypto.randomBytes(12).toString('hex');
  process.env.PUBLIC_BASE_URL = `http://127.0.0.1:${servidor.address().port}`;
  process.env.STRIPE_SECRET_KEY = 'sk_test_' + 'f'.repeat(24);
  process.env.STRIPE_WEBHOOK_SECRET = secreto;
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { stripe } = await import('../dist/integrations/stripe.js');
  ({ app } = await import('../dist/app.js'));

  const pedir = (url, { metodo = 'GET', cabeceras = {}, cuerpo } = {}) => new Promise((ok, mal) => {
    const req = http.request({ host: '127.0.0.1', port: servidor.address().port, path: url, method: metodo, headers: cabeceras, agent: false }, (r) => {
      let d = ''; r.setEncoding('utf8');
      r.on('data', (t) => { d += t; });
      r.on('end', () => ok({ estado: r.statusCode, cuerpo: d, destino: r.headers.location ?? null }));
    });
    req.on('error', mal); req.end(cuerpo);
  });
  const sello = crypto.randomBytes(8).toString('hex');
  const avisos = [];
  const merchant = await prisma.merchant.create({ data: { name: 'QA 2191h', country: 'ES', email: `qa-2191h-${sello}@test.local`, bizumPhone: '+34000111222', iban: 'ES9121000418450200051332' } });
  const cliente = await prisma.customer.create({ data: { merchantId: merchant.id, name: 'QA 2191h' } });
  try {
    const cobro = await prisma.charge.create({ data: { merchantId: merchant.id, concept: 'QA 2191h', amount: '10.00', currency: 'EUR', method: 'card', status: 'pending', receiptToken: sello } });
    const caduca = async (pagina, aviso) => {
      if (!avisos.includes(aviso)) avisos.push(aviso);
      const cuerpo = JSON.stringify({ id: aviso, object: 'event', type: 'checkout.session.expired', data: { object: { id: pagina, object: 'checkout.session', metadata: { charge_id: String(cobro.id) } } } });
      const firma = stripe.webhooks.generateTestHeaderString({ payload: cuerpo, secret: secreto });
      const r = await pedir('/webhooks/stripe', { metodo: 'POST', cuerpo, cabeceras: { 'content-type': 'application/json', 'stripe-signature': firma, 'content-length': Buffer.byteLength(cuerpo) } });
      assert.equal(r.estado, 200, r.cuerpo);
      const { processedAt } = await prisma.gatewayEvent.findUnique({ where: { provider_eventId: { provider: 'stripe', eventId: aviso } } });
      assert.ok(processedAt, '🔴 CIEGO: el aviso no llegó a procesarse');
    };
    const estado = async () => (await prisma.charge.findUnique({ where: { id: cobro.id } })).status;
    const apuntes = async () => (await prisma.event.findMany({ where: { chargeId: cobro.id }, orderBy: { id: 'asc' } })).map((e) => `${e.type}:${e.payload.bank_ref}`);
    const [p1, p2] = [`cs_1_${sello}`, `cs_2_${sello}`];

    await caduca(p1, `evt_1_${sello}`);
    assert.equal(await estado(), 'pending');
    // El intento murió antes de cerrarse: el mismo aviso vuelve a hacer su trabajo entero.
    await prisma.gatewayEvent.updateMany({ where: { eventId: `evt_1_${sello}` }, data: { processedAt: null } });
    await caduca(p1, `evt_1_${sello}`);
    await caduca(p2, `evt_2_${sello}`);
    assert.deepEqual(await apuntes(), [`card_session_expired:${p1}`, `card_session_expired:${p2}`]);
    assert.equal(await estado(), 'pending');
    const elegir = await pedir(`/pay/invoice/${sello}`);
    assert.equal(elegir.estado, 200, `el enlace contesta ${elegir.estado} → ${elegir.destino}`);
    assert.ok(elegir.cuerpo.includes(`/pay/bank/${sello}`));

    const factura = await prisma.invoice.create({ data: { merchantId: merchant.id, customerId: cliente.id, chargeId: cobro.id, number: `QA-${sello}`, total: '10.00', currency: 'EUR', status: 'annulled', lines: [], pdfUrl: 'PENDING_PDF', qrData: '' } });
    assert.equal((await pedir(`/pay/invoice/${sello}`)).estado, 404, 'una anulada no se paga');
    await prisma.invoice.delete({ where: { id: factura.id } });

    await prisma.charge.update({ where: { id: cobro.id }, data: { status: 'paid', paidAt: new Date() } });
    await caduca(`cs_3_${sello}`, `evt_3_${sello}`);
    assert.equal(await estado(), 'paid');
    assert.equal((await pedir(`/pay/invoice/${sello}`)).destino, `/recibo/${sello}`);
  } finally {
    await prisma.gatewayEvent.deleteMany({ where: { eventId: { in: avisos } } });
    await prisma.event.deleteMany({ where: { charge: { merchantId: merchant.id } } });
    await prisma.invoice.deleteMany({ where: { merchantId: merchant.id } });
    await prisma.charge.deleteMany({ where: { merchantId: merchant.id } });
    await prisma.customer.deleteMany({ where: { merchantId: merchant.id } });
    await prisma.merchant.delete({ where: { id: merchant.id } });
    await new Promise((ok) => servidor.close(ok));
    await prisma.$disconnect();
  }
});
