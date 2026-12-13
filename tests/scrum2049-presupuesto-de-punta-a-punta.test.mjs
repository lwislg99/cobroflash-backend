// tests/scrum2049-presupuesto-de-punta-a-punta.test.mjs — SCRUM-2049
//
// El presupuesto por WhatsApp, entero y por HTTP, con la app compilada y Postgres de verdad:
//   crear → enviar por WhatsApp (plantilla con botón) → abrir el enlace → firmar y aceptar → aviso al
//   profesional. Y después el cliente escribe y el siguiente presupuesto sale por la ventana, gratis.
// El cliente tiene SÓLO móvil, que es el caso que fallaba (D1).
//
// Es la mitad que NO se puede hacer en producción: en la cuenta QA aceptar emitiría una factura (modo
// fiscal), así que allí el envío real se probó hasta la entrega y la aceptación se prueba aquí.
// WhatsApp va en dry-run y se corta toda salida que no sea de esta máquina.
//
// Regla 38: sólo LEE el camino de emisión. El comercio es de España sin `INVOICING_ES_ENABLED`: aceptar
// no puede emitir nada, y se comprueba.
import './_staging-db.mjs'; // SCRUM-60: fail-closed anti-prod
import { URL_BANCO } from './_banco-libro.mjs'; // asigna DATABASE_URL antes de cualquier dist/
import { cortarSalida } from './_sin-salida.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import zlib from 'node:zlib';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { telefonoPorReloj } from './_telefono-por-reloj.mjs';
import { interceptarWaLog } from './_wa-log-sync.mjs';

process.env.WHATSAPP_DRY_RUN = '1'; // ANTES de cargar dist/

const ENABLED = URL_BANCO !== '';

// `node:http` sin agente (SCRUM-1218g / SCRUM-560), como `scrum1871-caminos-11-en-banco`.
const pedir = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cabeceras = { ...headers };
  const cuerpo = body === undefined ? undefined : JSON.stringify(body);
  if (cuerpo !== undefined) { cabeceras['content-type'] = 'application/json'; cabeceras['content-length'] = Buffer.byteLength(cuerpo); }
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    const trozos = [];
    r.on('data', (t) => { trozos.push(t); });
    r.on('end', () => {
      const texto = Buffer.concat(trozos).toString('utf8');
      let json = null;
      try { json = JSON.parse(texto); } catch { /* no es JSON */ }
      ok({ status: r.statusCode, cookie: [].concat(r.headers['set-cookie'] || []).join(';'), json, texto });
    });
  });
  req.on('error', mal);
  req.end(cuerpo);
});

/** Un PNG con un trazo en diagonal: el servidor rechaza la firma en blanco (`firmaTieneTrazo`). */
function firmaConTrazo() {
  const w = 60; const h = 30;
  const crudo = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    if (Math.abs(x - y * 2) <= 2) crudo[y * (1 + w * 4) + 1 + x * 4 + 3] = 255; // negro opaco
  }
  const trozo = (tipo, datos) => {
    const t = Buffer.concat([Buffer.from(tipo), datos]);
    const largo = Buffer.alloc(4); largo.writeUInt32BE(datos.length);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(t));
    return Buffer.concat([largo, t, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), trozo('IHDR', ihdr), trozo('IDAT', zlib.deflateSync(crudo)), trozo('IEND', Buffer.alloc(0))]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

test('SCRUM-2049 · presupuesto de punta a punta: enviar, abrir, firmar y avisar; y el siguiente, por la ventana', {
  skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md',
}, async (t) => {
  const corte = cortarSalida();
  await corte.controlPositivo();
  t.after(() => {
    const ajenos = corte.ajenos();
    corte.restaurar();
    assert.deepEqual(ajenos, [], '🔴 el test INTENTÓ salir de esta máquina con WHATSAPP_DRY_RUN=1');
  });

  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');
  const log = (await import('../dist/modules/messaging/domain/whatsappLog.service.js')).default;
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const stamp = Date.now();
  const movil = telefonoPorReloj(1, stamp);
  const telPro = telefonoPorReloj(2, stamp);
  const buzon = [];
  globalThis.__waDryRunOutbox = buzon;
  const esperarBuzon = async (n) => { for (let i = 0; i < 100 && buzon.length < n; i += 1) await new Promise((r) => setTimeout(r, 20)); };

  try {
    await withMerchant(prisma, {
      name: 'QA 2049', email: `qa-2049-${stamp}@test.local`, country: 'ES', whatsappPhone: telPro,
      planExpiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
    }, async (merchant) => {
      const cliente = await prisma.customer.create({ data: { merchantId: merchant.id, name: 'Ana 2049', phone: null, mobile: movil } });
      const token = `qa2049-${crypto.randomBytes(12).toString('hex')}`;
      await prisma.authSession.create({ data: { merchantId: merchant.id, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
      const cookie = (await pedir(`${base}/auth/verify?token=${token}`)).cookie.split(';')[0];
      assert.ok(cookie.startsWith('pf_session='), 'no se obtuvo sesión');
      const yo = { cookie };

      const crear = async (concepto) => {
        const r = await pedir(`${base}/quote/create`, { method: 'POST', headers: yo, body: {
          merchant_id: merchant.id, customer_id: cliente.id, currency: 'EUR', lines: [{ concept: concepto, qty: 1, price: 10, tax: 0.21 }],
        } });
        assert.equal(r.status, 201, `crear: ${r.status} ${r.texto.slice(0, 200)}`);
        return r.json.id;
      };
      const enviar = async (id) => {
        const wa = interceptarWaLog({ log, prisma });
        try {
          const r = await pedir(`${base}/admin/quotes/${id}/send-whatsapp`, { method: 'POST', headers: yo });
          assert.equal(r.status, 200, `enviar: ${r.status} ${r.texto.slice(0, 200)}`);
          assert.equal(r.json.sent, true, `el envío no salió: ${r.texto.slice(0, 200)}`);
        } finally { wa.restaurar(); }
      };

      // 1 · Sale la plantilla, al móvil
      const id = await crear('Revisión 2049');
      await enviar(id);
      assert.equal(buzon.length, 1);
      assert.equal(buzon[0].templateName, 'quote_decision_es');
      assert.equal(buzon[0].to, movil, 'al móvil');
      const fila = await prisma.quote.findUnique({ where: { id }, select: { status: true, decisionToken: true } });
      assert.equal(fila.status, 'sent');
      assert.ok(fila.decisionToken, 'el botón de la plantilla necesita el token');

      // 2 · El cliente abre el enlace del botón
      const pagina = await pedir(`${base}/pay/quote/${fila.decisionToken}`);
      assert.equal(pagina.status, 200);
      assert.ok(pagina.texto.includes('Revisión 2049'), 'la página enseña el presupuesto');

      // 3 · Firma y acepta
      const d = await pedir(`${base}/quote/${fila.decisionToken}/decision`, { method: 'POST', body: { decision: 'accept', signatureData: firmaConTrazo() } });
      assert.equal(d.status, 200, `aceptar: ${d.status} ${d.texto.slice(0, 300)}`);
      const tras = await prisma.quote.findUnique({ where: { id }, select: { status: true, acceptedAt: true, signatureUrl: true } });
      assert.equal(tras.status, 'accepted');
      assert.ok(tras.acceptedAt && tras.signatureUrl, 'queda la fecha y la firma');
      assert.equal(await prisma.invoice.count({ where: { merchantId: merchant.id } }), 0, 'sin SIF-1 aceptar no emite nada');

      // 4 · El profesional se entera
      await esperarBuzon(2);
      assert.equal(buzon.length, 2, `sólo dos mensajes: el presupuesto y el aviso (${JSON.stringify(buzon.map((m) => m.kind))})`);
      assert.equal(buzon[1].to, telPro);
      assert.match(buzon[1].text, /Ana 2049 aceptó tu presupuesto/);

      // 5 · El cliente escribe: su ventana se abre y el siguiente sale por texto, sin plantilla
      await log.recordInboundWaMessage(movil);
      const segundo = await crear('Segundo 2049');
      await enviar(segundo);
      assert.equal(buzon.length, 3);
      assert.equal(buzon[2].to, movil);
      assert.equal(buzon[2].kind, 'cta_url', 'con la ventana abierta tenía que salir el botón gratis, no la plantilla de pago');
      // …y queda apuntado a su nombre: antes la fila se quedaba sin cliente ni presupuesto (D4).
      const apunte = () => prisma.whatsAppMessage.findFirst({ where: { merchantId: merchant.id, relatedType: 'quote', relatedId: segundo }, select: { type: true, status: true, customerId: true } });
      let fila2 = await apunte();
      for (let i = 0; i < 100 && !fila2; i += 1) { await new Promise((r) => setTimeout(r, 20)); fila2 = await apunte(); }
      assert.deepEqual(fila2, { type: 'service', status: 'sent', customerId: cliente.id }, 'el envío por la ventana no quedó en el historial del cliente');
    });
  } finally {
    delete globalThis.__waDryRunOutbox;
    server.close();
    await prisma.$disconnect();
  }
});
