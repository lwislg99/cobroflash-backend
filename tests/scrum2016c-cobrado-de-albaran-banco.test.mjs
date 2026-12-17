// tests/scrum2016c-cobrado-de-albaran-banco.test.mjs — SCRUM-2016 punto 3 (S1), la mitad CON base
//
// De punta a punta por las rutas de verdad, en el banco desechable: una recapitulativa de TRES trabajos
// emitida con `POST /admin/albaranes/consolidar`, una parcial con `POST /admin/albaranes/:id/facturar-parcial`,
// y las dos cobradas con `PUT /admin/invoices/:id/status`. Lo que se mide es `Job.totalCobrado` en la base.
// Los dobles de la mitad sin base fijan las reglas; aquí se mide que el total lo pone la EMISIÓN y que aun
// así las partes de los tres trabajos suman esa factura al céntimo.
import './_staging-db.mjs'; // SCRUM-60: fuerza staging (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // el banco desechable; asigna DATABASE_URL antes de cualquier dist/
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

const ENABLED = URL_BANCO !== '';

// Lo que me tumba (meta-guard, SCRUM-1387): el catálogo vive en la mitad sin base,
// scrum2016c-cobrado-de-albaran.test.mjs. Aquí, con el caso SALTADO, las mutaciones saldrían CIEGAS (#3544).

/** `node:http` sin agente y no `fetch` (SCRUM-1218d). */
const pedir = (base, metodo, ruta, cookie, body) => new Promise((ok, mal) => {
  const u = new URL(base + ruta);
  const datos = body === undefined ? undefined : JSON.stringify(body);
  const headers = { ...(cookie ? { cookie } : {}), ...(datos ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(datos) } : {}) };
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method: metodo, headers, agent: false }, (r) => {
    let d = ''; r.setEncoding('utf8');
    r.on('data', (t) => { d += t; });
    r.on('end', () => ok({ status: r.statusCode, cookie: [].concat(r.headers['set-cookie'] ?? []).join(', '), texto: d }));
  });
  req.on('error', mal);
  req.end(datos);
});

const L = (cantidad, precioUnitario, tipoIva) => ({ concepto: 'Trabajo', cantidad, unidad: 'h', precioUnitario, tipoIva });

test('SCRUM-2016 p.3 · banco: recapitulativa de tres trabajos y una parcial, emitidas y cobradas por sus rutas',
  { skip: !ENABLED && 'sin LIBRO_PG_URL: necesita banco desechable (emite facturas y borra filas)' },
  async () => {
    const { prisma } = await import('../dist/core/db/prisma.js');
    const { app } = await import('../dist/app.js');
    const { recalcJobCobradoForInvoice } = await import('../dist/modules/jobs/domain/job.service.js');
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const stamp = Date.now();
    try {
      await withMerchant(prisma, {
        name: 'QA S2016c', email: `qa-s2016c-${stamp}@test.local`, country: 'ES', taxId: 'B12345678',
        flags: { INVOICING_ES_ENABLED: true }, llevaLibrosPorSii: false, // documento fiscal: con el flag OFF la ruta rechaza
      }, async (merchant) => {
        const cliente = await prisma.customer.create({ data: { merchantId: merchant.id, name: 'Cliente S2016c' } });
        const mkJob = () => prisma.job.create({
          data: { merchantId: merchant.id, customerId: cliente.id, status: 'en_curso', titulo: 'T', tipoOperacion: 'OPERACIONES_SUELTAS' },
        });
        const mkAlb = (jobId, sufijo, lineas) => prisma.albaran.create({
          data: {
            merchantId: merchant.id, jobId, numero: `ALB-QA2016-${sufijo}-${stamp % 100000}`, fecha: new Date('2026-01-10T10:00:00Z'),
            estado: 'firmado', modoValoracion: 'VALORADO', lineas,
          },
        });
        const [a, b, c] = [await mkJob(), await mkJob(), await mkJob()];
        const albaranes = [
          await mkAlb(a.id, 'A', [L(3, 33.33, 21)]),                     // 120,9879 con IVA
          await mkAlb(b.id, 'B1', [L(1, 100, 21)]),                      // 121,00
          await mkAlb(b.id, 'B2', [L(2.5, 10, 10)]),                     //  27,50
          await mkAlb(c.id, 'C', [L(7, 12.345, 21)]),                    // 104,56215
        ];
        const aMedias = await mkAlb(a.id, 'P', [L(4, 25, 21)]);

        const token = `qa2016c-${crypto.randomBytes(12).toString('hex')}`;
        await prisma.authSession.create({ data: { merchantId: merchant.id, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
        const cookie = (await pedir(base, 'GET', `/auth/verify?token=${token}`)).cookie.split(';')[0];
        assert.ok(cookie.startsWith('pf_session='), 'no se obtuvo cookie de sesión');

        const cobrados = async () => Promise.all([a, b, c].map(async (j) =>
          Number((await prisma.job.findUnique({ where: { id: j.id }, select: { totalCobrado: true } })).totalCobrado).toFixed(2)));
        /** El recálculo del cobro sale sin `await` en la ruta: se espera al valor, con tope. */
        const esperar = async (queremos, cuando) => {
          let visto;
          for (let i = 0; i < 100; i++) {
            visto = await cobrados();
            if (visto.join() === queremos.join()) return;
            await new Promise((r) => setTimeout(r, 50));
          }
          assert.deepEqual(visto, queremos, cuando);
        };

        // ① EMITIR: nadie ha cobrado nada todavía.
        const r1 = await pedir(base, 'POST', '/admin/albaranes/consolidar', cookie, { customerId: cliente.id, albaranIds: albaranes.map((x) => x.id) });
        assert.equal(r1.status, 201, r1.texto);
        const r2 = await pedir(base, 'POST', `/admin/albaranes/${aMedias.id}/facturar-parcial`, cookie, { lineas: [{ index: 0, cantidad: 1 }] });
        assert.equal(r2.status, 201, r2.texto);
        const facturas = await prisma.invoice.findMany({ where: { merchantId: merchant.id }, orderBy: { id: 'asc' } });
        assert.deepEqual(facturas.map((f) => [f.total.toFixed(2), f.quoteId]), [['374.06', null], ['30.25', null]]);
        const [recap, parcial] = facturas;
        assert.deepEqual(await cobrados(), ['0.00', '0.00', '0.00']);

        // ② COBRAR la recapitulativa: cada trabajo, su parte, y las tres suman la factura.
        const p1 = await pedir(base, 'PUT', `/admin/invoices/${recap.id}/status`, cookie, { status: 'paid', paidVia: 'transfer' });
        assert.equal(p1.status, 200, p1.texto);
        // 🔴 Redondeando cada trabajo por su lado (120,99 + 148,50 + 104,56) saldría 374,05: un céntimo menos que la factura.
        await esperar(['120.99', '148.50', '104.57'], '🔴 la recapitulativa no se repartió entre sus tres trabajos');
        assert.equal((120.99 + 148.50 + 104.57).toFixed(2), recap.total.toFixed(2), 'las partes suman la factura emitida');

        // ③ COBRAR la parcial: solo su trabajo.
        const p2 = await pedir(base, 'PUT', `/admin/invoices/${parcial.id}/status`, cookie, { status: 'paid', paidVia: 'transfer' });
        assert.equal(p2.status, 200, p2.texto);
        await esperar(['151.24', '148.50', '104.57'], '🔴 la parcial no llegó a su trabajo');

        // ④ RECTIFICAR la recapitulativa: cada trabajo pierde justo lo suyo y al A le queda la parcial.
        const r3 = await pedir(base, 'POST', `/admin/invoices/${recap.id}/rectify`, cookie, {});
        assert.equal(r3.status, 201, r3.texto);
        await recalcJobCobradoForInvoice(JSON.parse(r3.texto).id, prisma);
        assert.deepEqual(await cobrados(), ['30.25', '0.00', '0.00']);

        await prisma.albaranLineaFacturada.deleteMany({ where: { merchantId: merchant.id } });
        await prisma.invoice.deleteMany({ where: { merchantId: merchant.id, rectifiesId: { not: null } } }); // la R1, antes que su original
      });
    } finally {
      await new Promise((r) => server.close(r));
      await prisma.$disconnect();
    }
  });
