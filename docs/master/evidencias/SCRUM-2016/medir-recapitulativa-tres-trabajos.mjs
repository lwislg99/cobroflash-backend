// SCRUM-2016 p.3 · las cifras de la ficha con una recapitulativa de TRES trabajos, antes y después.
//
//   LIBRO_PG_URL=postgresql://postgres@127.0.0.1:<puerto>/<base>_test DISABLE_CRONS=true \
//     node docs/master/evidencias/SCRUM-2016/medir-recapitulativa-tres-trabajos.mjs <raíz del árbol compilado>
//
// Solo corre contra un banco desechable (loopback y base «*_test»: lo exige `_banco-libro.mjs`). Emite con
// `POST /admin/albaranes/consolidar`, cobra con `PUT /admin/invoices/:id/status` y lee `GET /admin/jobs/:id`, que es lo
// que lee la ficha. La raíz es un argumento para medir con el MISMO guion dos árboles distintos.
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';

const raiz = path.resolve(process.argv[2] ?? '.');
const de = (r) => import(pathToFileURL(path.join(raiz, r)).href);
const { URL_BANCO } = await de('tests/_banco-libro.mjs');
if (!URL_BANCO) { console.error('CIEGO: sin LIBRO_PG_URL no hay nada que medir.'); process.exit(2); }
const { withMerchant } = await de('tests/_merchant-fixture.mjs');
const { prisma } = await de('dist/core/db/prisma.js');
const { app } = await de('dist/app.js');

const server = app.listen(0);
await new Promise((r) => server.once('listening', r));
const pedir = (metodo, ruta, cookie, body) => new Promise((ok, mal) => {
  const datos = body === undefined ? undefined : JSON.stringify(body);
  const headers = { ...(cookie ? { cookie } : {}), ...(datos ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(datos) } : {}) };
  const req = http.request({ host: '127.0.0.1', port: server.address().port, path: ruta, method: metodo, headers, agent: false }, (r) => {
    let d = ''; r.setEncoding('utf8'); r.on('data', (t) => { d += t; });
    r.on('end', () => ok({ status: r.statusCode, cookie: [].concat(r.headers['set-cookie'] ?? []).join(', '), texto: d }));
  });
  req.on('error', mal); req.end(datos);
});
const exigir = (r, status) => { if (r.status !== status) throw new Error(`esperaba ${status} y dio ${r.status}: ${r.texto.slice(0, 300)}`); return JSON.parse(r.texto); };
const L = (cantidad, precioUnitario, tipoIva) => ({ concepto: 'Trabajo', cantidad, unidad: 'h', precioUnitario, tipoIva });
const eur = (n) => (n == null ? '—' : Number(n).toFixed(2).replace('.', ','));

const stamp = Date.now();
await withMerchant(prisma, {
  name: 'Medida S2016c', email: `medida-s2016c-${stamp}@test.local`, country: 'ES', taxId: 'B12345678',
  flags: { INVOICING_ES_ENABLED: true }, llevaLibrosPorSii: false,
}, async (merchant) => {
  const merchantId = merchant.id;
  const cliente = await prisma.customer.create({ data: { merchantId, name: 'Cliente de prueba' } });
  const mkJob = () => prisma.job.create({ data: { merchantId, customerId: cliente.id, status: 'en_curso', titulo: 'T', tipoOperacion: 'OPERACIONES_SUELTAS' } });
  const mkAlb = (jobId, s, lineas) => prisma.albaran.create({
    data: { merchantId, jobId, numero: `ALB-M2016-${s}-${stamp % 100000}`, fecha: new Date('2026-01-10T10:00:00Z'), estado: 'firmado', modoValoracion: 'VALORADO', lineas },
  });
  const a = await mkJob(); const b = await mkJob(); const c = await mkJob();
  await prisma.quote.create({ data: { merchantId, customerId: cliente.id, jobId: b.id, status: 'accepted', total: '200.00', currency: 'EUR', lines: [], quoteNumber: 1, seriesYear: 2026 } });
  const albs = [await mkAlb(a.id, 'A', [L(3, 33.33, 21)]), await mkAlb(b.id, 'B1', [L(1, 100, 21)]), await mkAlb(b.id, 'B2', [L(2.5, 10, 10)]), await mkAlb(c.id, 'C', [L(7, 12.345, 21)])];
  const token = `m2016c-${randomBytes(12).toString('hex')}`;
  await prisma.authSession.create({ data: { merchantId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
  const cookie = (await pedir('GET', `/auth/verify?token=${token}`)).cookie.split(';')[0];

  const foto = async (cuando) => {
    console.log(`\n${cuando}`);
    console.log('trabajo | aceptado | importe de referencia | cobrado | falta por cobrar | facturas en la ficha');
    const suma = { cobrado: 0 };
    for (const [nombre, j] of [['A', a], ['B (presupuesto aceptado)', b], ['C', c]]) {
      const r = exigir(await pedir('GET', `/admin/jobs/${j.id}`, cookie), 200);
      const ficha = r.job ?? r;
      const falta = ficha.importeReferencia == null ? null : ficha.importeReferencia - ficha.totalCobrado;
      suma.cobrado += ficha.totalCobrado;
      console.log(`${nombre} | ${eur(ficha.totalAceptado)} | ${eur(ficha.importeReferencia)} | ${eur(ficha.totalCobrado)} | ${eur(falta)} | ${(ficha.invoices ?? []).length}`);
    }
    console.log(`suma de lo cobrado en los tres trabajos: ${eur(suma.cobrado)}`);
  };

  exigir(await pedir('POST', '/admin/albaranes/consolidar', cookie, { customerId: cliente.id, albaranIds: albs.map((x) => x.id) }), 201);
  const f = await prisma.invoice.findFirst({ where: { merchantId } });
  console.log(`árbol: ${raiz}\nfactura recapitulativa de 3 trabajos: ${eur(f.total)} €`);
  await foto('① emitida, sin cobrar');
  exigir(await pedir('PUT', `/admin/invoices/${f.id}/status`, cookie, { status: 'paid', paidVia: 'transfer' }), 200);
  await new Promise((r) => setTimeout(r, 1500)); // el recálculo del cobro sale sin `await` en la ruta
  await foto('② cobrada');
}, { after: () => {} });
server.close();
await prisma.$disconnect();
process.exit(0);
