// SCRUM-50: el webhook entrante adaptado a los albaranes. Contra el webhook real, dry-run:
//   (1) «👍 Recibido» (msg.type='button', quick-reply de plantilla) → acuse digno, SIN menú.
//   (2) texto de un cliente SIN albarán reciente y sin presupuesto → mensaje clásico.
//   (3) texto de un cliente CON albarán reciente (WA-0b) → aviso al pro + acuse digno, NO el clásico.
//
// ⚠️ GATEADO (crea/BORRA un merchant efímero; levanta la app; dry-run):
//   QA_DB_TEST=1 WHATSAPP_DRY_RUN=1 npm run test:staging
import './_staging-db.mjs'; // SCRUM-60/64: fuerza la BD de staging cuando QA_DB_TEST=1 (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // SCRUM-876g: segundo destino (LIBRO_PG_URL), inerte con el gate de staging
import { cortarSalida } from './_sin-salida.mjs'; // SCRUM-876g: el hecho, no la bandera
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import http from 'node:http';
import { telefonoPorReloj } from './_telefono-por-reloj.mjs'; // SCRUM-1923: 11 cifras siempre, rango de prueba

// `node:http` sin agente y no `fetch` (SCRUM-1218d): `fetch` contra un servidor propio puede
// abortar el proceso al salir (SCRUM-560). Devuelve lo que este fichero lee de la respuesta de `fetch`
// (status, headers.get, text, json). No sigue redirecciones: medido, las únicas 3xx son las de /auth/verify, que ya iban con `redirect: 'manual'`.
const pedirSinAgente = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cabeceras = { ...headers };
  if (body !== undefined) cabeceras['content-length'] = Buffer.byteLength(body);
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    let d = ''; r.setEncoding('utf8');
    r.on('data', (t) => { d += t; });
    r.on('end', () => ok({
      status: r.statusCode,
      headers: { get: (n) => { const v = r.headers[n.toLowerCase()]; return v === undefined ? null : [].concat(v).join(', '); } },
      text: async () => d,
      json: async () => JSON.parse(d),
    }));
  });
  req.on('error', mal);
  req.end(body);
});

// ANTES de importar dist (config se congela al cargar). El fallback handleIncomingText
// (donde vive la PIEZA 3) corre directo con el bot OFF.
process.env.WHATSAPP_DRY_RUN = '1';
process.env.BOT_INBOUND_ENABLED = 'false';
// SCRUM-122: SCRUM-99 puso el webhook en fail-closed (rechaza sin X-Hub-Signature-256 válida);
// este test posteaba sin firmar y colaba solo porque, sin secreto configurado, el webhook
// ANTES aceptaba cualquier payload. Fijamos un secreto de prueba y firmamos cada POST (mismo
// HMAC-SHA256 que isValidSignature, ver whatsappIncoming.routes.ts).
process.env.WHATSAPP_APP_SECRET = 'wa-test-secret-scrum122';

const CON_BANCO = URL_BANCO !== '';
const ENABLED = process.env.QA_DB_TEST === '1' || CON_BANCO;

test('SCRUM-50: webhook — Recibido→acuse sin menú · texto sobre albarán→aviso+acuse · sin-albarán→clásico', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async (t) => {
  // SCRUM-876g · con el banco como destino este fichero corre en la tanda de CI. La bandera se
  // asierta (el sender la lee en cada envío: `scrum876f-el-seco-se-decide-al-enviar`), pero lo que
  // decide no es la bandera: se corta toda conexión que no sea de esta máquina, con su control
  // positivo ANTES de la primera petición, y al acabar lo apuntado tiene que ser nada.
  assert.equal(process.env.WHATSAPP_DRY_RUN, '1', 'este test exige WHATSAPP_DRY_RUN=1');
  const corte = CON_BANCO ? cortarSalida() : null;
  if (corte) {
    await corte.controlPositivo();
    t.after(() => {
      const ajenos = corte.ajenos();
      corte.restaurar();
      assert.equal(corte.controlado, true, '🔴 CIEGO: el corte de salida no pasó su control');
      assert.deepEqual(ajenos, [], '🔴 el test INTENTÓ salir de esta máquina con WHATSAPP_DRY_RUN=1 y el banco como destino');
    });
  }
  const { app } = await import('../dist/app.js');
  const { prisma } = await import('../dist/core/db/prisma.js');

  const outbox = [];
  globalThis.__waDryRunOutbox = outbox;
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;

  const stamp = Date.now();
  const phone = telefonoPorReloj(0, stamp);
  const proPhone = '34600111222';
  let seq = 0;
  const wamid = () => `wamid.s50.${stamp}.${++seq}`;
  const envelope = (msg) => ({ object: 'whatsapp_business_account', entry: [{ id: '0', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', messages: [msg] } }] }] });
  // SCRUM-122: firma HMAC-SHA256 del body EXACTO que viaja (mismo criterio que isValidSignature,
  // que valida contra req.rawBody — los bytes tal cual del body, no un re-stringify).
  const sign = (bodyStr) => 'sha256=' + crypto.createHmac('sha256', process.env.WHATSAPP_APP_SECRET).update(bodyStr).digest('hex');
  const post = (msg) => {
    const body = JSON.stringify(envelope(msg));
    return pedirSinAgente(`${base}/webhooks/whatsapp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sign(body) },
      body,
    });
  };
  const waitOutbox = async (minLen, ms = 6000) => { const t = Date.now(); while (outbox.length < minLen && Date.now() - t < ms) await new Promise((r) => setTimeout(r, 100)); };
  const settle = () => new Promise((r) => setTimeout(r, 900));
  const textTo = (to) => outbox.filter((e) => e.kind === 'text' && e.to === to).map((e) => e.text);

  // SCRUM-113: el merchant y su cliente dentro de withMerchant; antes nacían fuera del try.
  try {
    await withMerchant(prisma, {
      name: 'QA S50', email: `qa-s50-${stamp}@test.local`, whatsappPhone: proPhone,
    }, async (merchant) => {
    const customer = await prisma.customer.create({ data: { merchantId: merchant.id, name: 'Cliente 50', phone } });

    // (1) «👍 Recibido» (type button) → acuse, SIN menú genérico
    outbox.length = 0;
    await post({ from: phone, id: wamid(), type: 'button', button: { text: '👍 Recibido' } });
    await waitOutbox(1); await settle();
    assert.ok(textTo(phone).some((t) => /Gracias por confirmar/i.test(t)), 'acuse del «Recibido»');
    assert.ok(!outbox.some((e) => /presupuesto|men[úu]|Acepto/i.test(e.text || e.bodyText || '')), 'NO sale el menú genérico');

    // (2) texto SIN albarán reciente y sin presupuesto → mensaje clásico
    outbox.length = 0;
    await post({ from: phone, id: wamid(), type: 'text', text: { body: 'hola, una pregunta' } });
    await waitOutbox(1); await settle();
    assert.ok(textTo(phone).some((t) => /no tienes presupuestos pendientes/i.test(t)), 'mensaje clásico sin albarán');

    // (3) con un albarán ENVIADO reciente (WA-0b) → aviso al pro + acuse digno, NO el clásico
    await prisma.whatsAppMessage.create({
      data: { merchantId: merchant.id, customerId: customer.id, type: 'template', templateName: 'albaran_firmado_es', relatedType: 'albaran', relatedId: 1, status: 'sent' },
    });
    outbox.length = 0;
    await post({ from: phone, id: wamid(), type: 'text', text: { body: 'no puedo abrir el pdf del albarán' } });
    await waitOutbox(1); await settle();
    assert.ok(textTo(phone).some((t) => /Se lo hemos pasado a tu profesional/i.test(t)), 'acuse digno al cliente');
    assert.ok(textTo(proPhone).some((t) => /escrito sobre un albar[áa]n/i.test(t)), 'aviso al pro (notifyMerchantAlert)');
    assert.ok(!textTo(phone).some((t) => /no tienes presupuestos pendientes/i.test(t)), 'NO el mensaje clásico cuando hay albarán');

    console.log('✔ SCRUM-50: Recibido→acuse sin menú · sin-albarán→clásico · texto sobre albarán→aviso al pro + acuse.');
    });
  } finally {
    // Solo lo que NO es del merchant: el borrado de datos lo garantiza withMerchant.
    server.close();
    delete globalThis.__waDryRunOutbox;
    await prisma.$disconnect();
  }
});
