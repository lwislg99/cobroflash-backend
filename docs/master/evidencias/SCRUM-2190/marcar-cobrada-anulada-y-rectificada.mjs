// SCRUM-2190i · qué hacen HOY las dos puertas de «marcar como cobrada» con una anulada y con una rectificada por el total.
// Uso: LIBRO_PG_URL=<Postgres desechable, loopback y base terminada en _test> node <este fichero>
// Las filas se escriben a mano en un comercio propio y se borran al acabar: no llama a nada que emita, anule ni envíe.
import path from 'node:path';
import { createRequire } from 'node:module';
const url = new URL(process.env.LIBRO_PG_URL ?? 'http://falta');
if (!['127.0.0.1', 'localhost'].includes(url.hostname) || !url.pathname.endsWith('_test')) {
  console.error('Solo un Postgres desechable: loopback y base terminada en _test.');
  process.exit(2);
}
process.env.DATABASE_URL = process.env.LIBRO_PG_URL;
const RAIZ = path.resolve(import.meta.dirname, '../../../..');
const requiere = createRequire(import.meta.url);
const { prisma } = requiere(path.join(RAIZ, 'dist/core/db/prisma.js'));
const rutas = requiere(path.join(RAIZ, 'dist/modules/system/app/routes/invoicesAdmin.routes.js'));
const router = Object.values(rutas).find((v) => Array.isArray(v?.stack));

const sello = `z2190i-${Date.now()}`;
const m = await prisma.merchant.create({ data: { name: sello, country: 'ES', defaultCurrency: 'EUR' } });
const llamar = async (metodo, ruta, params, body) => {
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route.methods[metodo]);
  let estado = 200; let cuerpo = null;
  const res = { status(s) { estado = s; return res; }, json(b) { cuerpo = b; return res; } };
  const req = { merchantId: m.id, role: 'admin', teamMemberId: null, params, body, query: {}, headers: {}, ip: '127.0.0.1', socket: {}, get: () => undefined };
  await capa.route.stack.at(-1).handle(req, res);
  return { estado, respuesta: cuerpo?.error ?? (cuerpo?.updated != null ? `updated ${cuerpo.updated}` : cuerpo?.status) };
};
try {
  const c = await prisma.customer.create({ data: { merchantId: m.id, name: sello } });
  let n = 0;
  const alta = (d) => prisma.invoice.create({
    data: { merchantId: m.id, customerId: c.id, number: `${sello}-${++n}`, currency: 'EUR', lines: [], pdfUrl: '', qrData: '', ...d },
  });
  for (const puerta of ['PUT /:id/status', 'POST /bulk-paid']) {
    for (const caso of ['control: pendiente', 'anulada', 'rectificada por el total', 'rectificada en parte']) {
      const cobro = await prisma.charge.create({ data: { merchantId: m.id, amount: '121.00', currency: 'EUR', status: 'pending', method: 'bizum', concept: sello } });
      const q = await prisma.quote.create({ data: { merchantId: m.id, customerId: c.id, total: '121.00', currency: 'EUR', status: 'accepted', lines: [], chargeId: cobro.id } });
      const job = await prisma.job.create({ data: { merchantId: m.id, customerId: c.id, quoteId: q.id, totalAceptado: '121.00' } });
      await prisma.quote.update({ where: { id: q.id }, data: { jobId: job.id } });
      const f = await alta({ type: 'F1', status: caso === 'anulada' ? 'annulled' : 'pending', total: '121.00', quoteId: q.id, chargeId: cobro.id });
      if (caso.startsWith('rectificada')) {
        await alta({ type: 'R1', status: 'paid', paidAt: new Date(), total: caso.endsWith('total') ? '-121.00' : '-40.00', rectifiesId: f.id, quoteId: q.id });
      }
      const r = puerta.startsWith('PUT')
        ? await llamar('put', '/:id/status', { id: String(f.id) }, { status: 'paid' })
        : await llamar('post', '/bulk-paid', {}, { ids: [f.id] });
      await new Promise((ok) => setTimeout(ok, 400)); // el recálculo del trabajo va sin esperar
      const f2 = await prisma.invoice.findUnique({ where: { id: f.id } });
      const ch2 = await prisma.charge.findUnique({ where: { id: cobro.id } });
      const j2 = await prisma.job.findUnique({ where: { id: job.id } });
      const apuntes = await prisma.invoicePayment.count({ where: { invoiceId: f.id } });
      console.log(JSON.stringify({ puerta, caso, ...r, factura: f2.status, charge: ch2.status, cobradoDelTrabajo: Number(j2.totalCobrado ?? 0), apuntesDeCobro: apuntes }));
    }
  }
} finally {
  const deEste = { where: { merchantId: m.id } };
  await prisma.invoicePayment.deleteMany(deEste);
  await prisma.invoice.deleteMany({ where: { merchantId: m.id, rectifiesId: { not: null } } });
  await prisma.invoice.deleteMany(deEste);
  await prisma.quote.updateMany({ ...deEste, data: { jobId: null, chargeId: null } });
  await prisma.event.deleteMany({ where: { charge: { merchantId: m.id } } });
  await prisma.job.deleteMany(deEste);
  await prisma.quote.deleteMany(deEste);
  await prisma.charge.deleteMany(deEste);
  await prisma.auditLog.deleteMany(deEste).catch(() => {});
  await prisma.customer.deleteMany(deEste);
  await prisma.merchant.delete({ where: { id: m.id } });
  await prisma.$disconnect();
}
