// A12.5 (EXT3 Ola 12) — Suite de PDFs: presupuesto FIRMADO, justificante
// (serie J, sin QR), watermark de demo y regeneración on-demand (R8).
// Sin factura fiscal: eso vive tras INVOICING_ES_ENABLED (no se toca).
// Los unit generan ficheros reales en /invoices y los BORRAN al acabar.
import './_staging-db.mjs'; // SCRUM-60: fuerza la BD de staging cuando QA_DB_TEST=1 (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // SCRUM-1599i: segundo destino (LIBRO_PG_URL), inerte con el gate de staging
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import http from 'node:http';
import { telefonoPorReloj } from './_telefono-por-reloj.mjs'; // SCRUM-1923: 11 cifras siempre, rango de prueba

// `node:http` sin agente y no `fetch` (SCRUM-1218g): `fetch` contra un servidor propio puede
// abortar el proceso al salir (SCRUM-560). Devuelve lo que este fichero lee de la respuesta de `fetch`
// (status, headers.get, text, json, arrayBuffer) y, como el `redirect: 'manual'` de antes, no sigue
// redirecciones. El cuerpo se guarda en bytes: `text()` lo decodifica como `fetch` (TextDecoder).
const pedirSinAgente = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cabeceras = { ...headers };
  if (body !== undefined) cabeceras['content-length'] = Buffer.byteLength(body);
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    const trozos = [];
    r.on('data', (t) => { trozos.push(t); });
    r.on('end', () => {
      const buf = Buffer.concat(trozos);
      ok({
        status: r.statusCode,
        headers: { get: (n) => { const v = r.headers[n.toLowerCase()]; return v === undefined ? null : [].concat(v).join(', '); } },
        text: async () => new TextDecoder().decode(buf),
        json: async () => JSON.parse(new TextDecoder().decode(buf)),
        arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
      });
    });
  });
  req.on('error', mal);
  req.end(body);
});

const DB = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

// PNG 1x1 transparente — firma mínima válida para el canvas
const SIG_1PX =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function assertPdf(outPath, minBytes, label) {
  assert.ok(fs.existsSync(outPath), `${label}: el fichero no existe`);
  const buf = fs.readFileSync(outPath);
  assert.ok(buf.subarray(0, 5).toString() === '%PDF-', `${label}: no es un PDF`);
  assert.ok(buf.length > minBytes, `${label}: PDF sospechosamente pequeño (${buf.length}b)`);
  return buf;
}

test('A12.5a: presupuesto FIRMADO → PDF válido con la firma dentro', async () => {
  const { generateQuotePdf } = await import('../dist/lib/pdf.js');
  const { outPath } = await generateQuotePdf({
    quoteId: 99999901,
    quoteNumber: 901,
    merchant: { name: 'QA Fontanería', legalName: 'QA SL', taxId: 'B00000000', address: 'C/ Test 1', whatsappPhone: '34000000001' },
    customer: { name: 'Cliente QA', phone: '34000000003' },
    currency: 'EUR',
    total: '9999.99', // AB6: importes grandes
    lines: [{ concept: 'Trabajo de prueba con un concepto razonablemente largo para el ancho', qty: 1, price: 9999.99, tax: 0 }],
    signatureData: SIG_1PX,
    signedAt: new Date(),
    country: 'ES',
  });
  const signed = assertPdf(outPath, 2000, 'quote firmado');
  // el mismo doc SIN firma debe ser distinto (la firma añade contenido)
  const { outPath: outPath2 } = await (await import('../dist/lib/pdf.js')).generateQuotePdf({
    quoteId: 99999902, quoteNumber: 902,
    merchant: { name: 'QA Fontanería' }, customer: { name: 'Cliente QA' },
    currency: 'EUR', total: '9999.99',
    lines: [{ concept: 'Trabajo de prueba con un concepto razonablemente largo para el ancho', qty: 1, price: 9999.99, tax: 0 }],
    signatureData: null, country: 'ES',
  });
  const unsigned = assertPdf(outPath2, 1500, 'quote sin firma');
  assert.ok(signed.length !== unsigned.length, 'firmado y sin firmar no pueden ser idénticos');
  fs.rmSync(outPath, { force: true }); fs.rmSync(outPath2, { force: true });
});

test('A12.5b: justificante serie J — sin QR, copy de justificante', async () => {
  const { generateInvoicePdf } = await import('../dist/lib/pdf.js');
  const num = 'J-2026-QA' + crypto.randomBytes(3).toString('hex');
  const { outPath } = await generateInvoicePdf({
    number: num,
    merchant: { name: 'QA Fontanería', legalName: 'QA SL', address: 'C/ Test 1' },
    customer: { name: 'Cliente QA' },
    currency: 'EUR', total: '150.00',
    qrData: 'no-debe-usarse', // JUST → isReceipt → sin QR (el generador lo ignora)
    type: 'JUST',
    lines: [{ concept: 'Cobro de prueba', qty: 1, price: 150, tax: 0 }],
  });
  assertPdf(outPath, 1500, 'justificante');
  fs.rmSync(outPath, { force: true });
});

test('A12.5c: watermark de DEMO presente en el PDF', async () => {
  const { generateInvoicePdf } = await import('../dist/lib/pdf.js');
  const num = 'J-2026-QW' + crypto.randomBytes(3).toString('hex');
  const { outPath } = await generateInvoicePdf({
    number: num,
    merchant: { name: 'QA Demo' }, customer: { name: 'Cliente QA' },
    currency: 'EUR', total: '10.00', qrData: 'x', type: 'JUST',
    watermark: 'DEMO — no válida fiscalmente',
  });
  const withWm = assertPdf(outPath, 1200, 'con watermark');
  const { outPath: outPath2 } = await (await import('../dist/lib/pdf.js')).generateInvoicePdf({
    number: num + 'b',
    merchant: { name: 'QA Demo' }, customer: { name: 'Cliente QA' },
    currency: 'EUR', total: '10.00', qrData: 'x', type: 'JUST',
    watermark: null,
  });
  const without = assertPdf(outPath2, 1000, 'sin watermark');
  assert.ok(withWm.length > without.length, 'el watermark debe añadir contenido en cada página');
  fs.rmSync(outPath, { force: true }); fs.rmSync(outPath2, { force: true });
});

// P3-9 (SCRUM-80, 22-jul): antes usaba el merchant demo id=1 — SCRUM-42 lo quemó (0 filas)
// y el test revienta (TypeError sobre quote null). Datos EFÍMEROS propios (mismo patrón
// que SCRUM-78 en tenancy-permisos/webhooks-idempotencia): nada depende ya del demo.
test('A12.5d: regeneración on-demand (R8) — /admin/quotes/:id/pdf responde PDF SIEMPRE', { skip: !DB && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  const stamp = Date.now();

  // SCRUM-113: el merchant y su montaje dentro de withMerchant; antes nacían fuera del try.
  try {
    await withMerchant(prisma, { name: 'QA PDFs A12.5d', email: `qa-a125d-${stamp}@test.local` }, async (merchant) => {
    const customer = await prisma.customer.create({
      data: { merchantId: merchant.id, name: 'Cliente QA A12.5d', phone: telefonoPorReloj(4, stamp) },
    });
    const quote = await prisma.quote.create({
      data: {
        merchantId: merchant.id, customerId: customer.id, total: '100.00', currency: 'EUR',
        lines: [{ concept: 'Servicio QA A12.5d', qty: 1, price: 100 }], status: 'draft',
      },
    });

    const token = 'qa125-' + crypto.randomBytes(10).toString('hex');
    await prisma.authSession.create({
      data: { merchantId: merchant.id, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) },
    });
    const v = await pedirSinAgente(`${base}/auth/verify?token=${token}`, { redirect: 'manual' });
    const cookie = (v.headers.get('set-cookie') || '').split(';')[0];

    for (let i = 1; i <= 2; i++) { // dos veces: el fs de Railway es efímero (R8)
      const res = await pedirSinAgente(`${base}/admin/quotes/${quote.id}/pdf`, { headers: { cookie } });
      assert.equal(res.status, 200, `intento ${i}: status ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      assert.ok(buf.subarray(0, 5).toString() === '%PDF-', `intento ${i}: no devolvió PDF`);
    }
    });
  } finally {
    // Solo lo que NO es del merchant: el borrado de datos lo garantiza withMerchant.
    server.close();
    await prisma.$disconnect();
  }
});

// SCRUM-1599i (diseño B de SCRUM-1599) · la mutación que tumba el caso de base, CATALOGADA en SCRUM-1599i.
// Va aparte de `MUTACIONES_QUE_ME_TUMBAN` a propósito: el job del meta-guard corre SIN base, el caso sale
// SALTADO en su pasada limpia y eso es CIEGO (PUERTA 1a), no un veredicto. La ejecuta, con el banco PGlite,
// `docs/master/evidencias/SCRUM-1599/mutar-1599i.mjs` (forma de SCRUM-1390e). Cada campo, LITERAL.
export const MUTACIONES_CON_BASE = [
  { fichero: "src/modules/system/app/routes/quotesAdmin.routes.ts", de: "return res.sendFile(path.basename(pdf.outPath), { root: path.dirname(pdf.outPath) });", a: "return res.json({ pdfUrl: pdf.publicUrlPath });", cae: "A12.5d: regeneración on-demand (R8)" },
];
