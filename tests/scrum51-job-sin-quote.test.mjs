// SCRUM-51: serializeJobDetail devuelve albaranes[] SIEMPRE (Job-owned vía jobId), también para
// un Job manual SIN quoteId. Antes el early-return del quote los dejaba invisibles (bug latente).
//   (a) Job SIN quoteId con un albarán → detail.albaranes tiene el albarán (invoices=[], charge=null).
//   (b) Regresión: Job CON quote + albarán → detail.albaranes sigue igual.
//
// ⚠️ GATEADO (crea/BORRA un merchant efímero; levanta la app):
//   QA_DB_TEST=1 npm test
//
// ── MIGRADO A withMerchant (SCRUM-113) ──────────────────────────────────────────────────
// Este fichero se escribió el 16-jul, SIETE DÍAS ANTES de que existiera el ratchet de
// SCRUM-113 (23-jul), y se mergeó a main el 27-jul: desde el punto de vista de main nació
// con el patrón viejo, y el guard lo cazó — correctamente — dejando main en rojo.
//
// Tenía los dos defectos que SCRUM-113 mide, no solo el de la lista:
//   · el merchant se creaba ANTES del `try`, así que un fallo montando fixtures (customer,
//     job, albarán, quote — todo lo que venía después) lo dejaba HUÉRFANO en staging sin
//     que el `finally` llegara a ejecutarse;
//   · la limpieza era una CADENA de seis `deleteMany` sin aislar: el primero que fallara
//     cancelaba los cinco siguientes y, con ellos, el borrado del merchant.
// Ahora todo el montaje vive dentro del callback de `withMerchant`, que borra pase lo que
// pase y aísla cada operación. Lo único que queda en un `finally` propio es el servidor.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs'; // SCRUM-1599h: segundo destino (LIBRO_PG_URL), inerte con el gate de staging
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { withMerchant } from './_merchant-fixture.mjs';
import http from 'node:http';
import { telefonoPorReloj } from './_telefono-por-reloj.mjs'; // SCRUM-1923: 11 cifras siempre, rango de prueba

// `node:http` sin agente y no `fetch` (SCRUM-1218d): `fetch` contra un servidor propio puede
// abortar el proceso al salir (SCRUM-560). Devuelve lo que este fichero lee de la respuesta de `fetch`
// (status, headers.get, text, json) y, como el `redirect: 'manual'` de antes, no sigue redirecciones.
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

const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

test('SCRUM-51: el detalle incluye albaranes[] en un Job sin quoteId (y sigue igual con quote)', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');

  const stamp = Date.now();

  await withMerchant(prisma, { name: 'QA S51', email: `qa-s51-${stamp}@test.local` }, async (merchant) => {
    const customer = await prisma.customer.create({
      data: { merchantId: merchant.id, name: 'Cliente 51', phone: telefonoPorReloj(0, stamp) },
    });

    // (a) Job MANUAL sin quoteId + su albarán
    const jobSinQuote = await prisma.job.create({
      data: { merchantId: merchant.id, customerId: customer.id, status: 'pendiente_agendar', titulo: 'Manual sin quote' },
    });
    await prisma.albaran.create({
      data: { merchantId: merchant.id, jobId: jobSinQuote.id, numero: `ALB-QA51A-${stamp}`, lineas: [{ concepto: 'Visita', cantidad: 1, unidad: 'ud' }], estado: 'emitido' },
    });

    // (b) Job CON quote + su albarán (regresión)
    const quote = await prisma.quote.create({
      data: { merchantId: merchant.id, customerId: customer.id, total: '100.00', currency: 'EUR', lines: [], status: 'accepted' },
    });
    const jobConQuote = await prisma.job.create({
      data: { merchantId: merchant.id, customerId: customer.id, quoteId: quote.id, status: 'terminado', titulo: 'Con quote', totalAceptado: '100.00' },
    });
    await prisma.albaran.create({
      data: { merchantId: merchant.id, jobId: jobConQuote.id, numero: `ALB-QA51B-${stamp}`, lineas: [{ concepto: 'Obra', cantidad: 1, unidad: 'ud' }], estado: 'emitido' },
    });

    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${server.address().port}`;

    const mkCookie = async () => {
      const token = 'qa51-' + crypto.randomBytes(12).toString('hex');
      await prisma.authSession.create({ data: { merchantId: merchant.id, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
      const res = await pedirSinAgente(`${base}/auth/verify?token=${token}`, { redirect: 'manual' });
      const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
      assert.ok(cookie.startsWith('pf_session='), 'no se obtuvo cookie de sesión');
      return cookie;
    };

    // El `finally` ya solo cierra el servidor: el merchant y todo lo suyo los borra
    // withMerchant, y sin encadenar (un borrado que falle no cancela los demás).
    try {
      const cookie = await mkCookie();

      // (a) Job SIN quote → albaranes[] presente (bug SCRUM-51 corregido); invoices=[]/charge=null
      const detailSin = await (await pedirSinAgente(`${base}/admin/jobs/${jobSinQuote.id}`, { headers: { cookie } })).json();
      assert.ok(Array.isArray(detailSin.albaranes) && detailSin.albaranes.length === 1, 'Job sin quote: el detalle incluye su albarán');
      assert.equal(detailSin.albaranes[0].numero, `ALB-QA51A-${stamp}`, 'es el albarán correcto');
      assert.deepEqual(detailSin.invoices, [], 'sin quote → sin facturas');
      assert.equal(detailSin.charge, null, 'sin quote → sin charge');

      // (b) Job CON quote → albaranes[] sigue presente (regresión)
      const detailCon = await (await pedirSinAgente(`${base}/admin/jobs/${jobConQuote.id}`, { headers: { cookie } })).json();
      assert.ok(Array.isArray(detailCon.albaranes) && detailCon.albaranes.length === 1, 'Job con quote: albaranes[] sin regresión');
      assert.equal(detailCon.albaranes[0].numero, `ALB-QA51B-${stamp}`);

      console.log('✔ SCRUM-51: albaranes[] presente en Job sin quote y con quote.');
    } finally {
      await new Promise((r) => server.close(r));
    }
  });
});

// SCRUM-1599h (diseño B de SCRUM-1599) · la mutación que tumba el caso de base, CATALOGADA en SCRUM-1599i.
// Va aparte de `MUTACIONES_QUE_ME_TUMBAN` a propósito: el job del meta-guard corre SIN base, el caso sale
// SALTADO en su pasada limpia y eso es CIEGO (PUERTA 1a), no un veredicto. La ejecuta, con el banco PGlite,
// `docs/master/evidencias/SCRUM-1599/mutar-1599i.mjs` (forma de SCRUM-1390e). Cada campo, LITERAL.
export const MUTACIONES_CON_BASE = [
  { fichero: "src/modules/jobs/app/routes/jobs.routes.ts", de: "const albaranesRaw = await prisma.albaran.findMany({", a: "const albaranesRaw = job.quoteId == null ? [] : await prisma.albaran.findMany({", cae: "SCRUM-51: el detalle incluye albaranes[] en un Job sin quoteId" },
];
