// SCRUM-2190 · qué cuenta HOY el servidor como pendiente en una original que ya tiene su R1.
// Uso: LIBRO_PG_URL=<Postgres desechable, loopback y base terminada en _test> node <este fichero>
// Crea sus filas en un comercio propio y las borra al acabar. No llama a ninguna ruta: no emite nada.
const url = new URL(process.env.LIBRO_PG_URL ?? 'http://falta');
if (!['127.0.0.1', 'localhost'].includes(url.hostname) || !url.pathname.endsWith('_test')) {
  console.error('Solo un Postgres desechable: loopback y base terminada en _test.');
  process.exit(2);
}
process.env.DATABASE_URL = process.env.LIBRO_PG_URL;
const RAIZ = new URL('../../../../dist/', import.meta.url);
const { prisma } = await import(new URL('core/db/prisma.js', RAIZ));
const { getHomeMetrics } = await import(new URL('modules/metrics/domain/metrics.service.js', RAIZ));
const { getDigestPreview } = await import(new URL('modules/messaging/domain/weeklyDigest.service.js', RAIZ));
const { saldosPendientesPorCliente } = await import(new URL('modules/system/domain/saldoPendiente.js', RAIZ));

const sello = `z2190-${Date.now()}`;
const m = await prisma.merchant.create({ data: { name: sello, country: 'ES', defaultCurrency: 'EUR' } });
try {
  const c = await prisma.customer.create({ data: { merchantId: m.id, name: sello } });
  let n = 0;
  const alta = (d) => prisma.invoice.create({
    data: { merchantId: m.id, customerId: c.id, number: `${sello}-${++n}`, currency: 'EUR', lines: [], pdfUrl: '', qrData: '', ...d },
  });
  const mide = async (caso) => {
    const casa = await getHomeMetrics(m.id);
    const semana = await getDigestPreview(m.id);
    const saldo = (await saldosPendientesPorCliente(m.id)).get(c.id) ?? null;
    console.log(JSON.stringify({ caso, inicio: { pendiente: casa.pendingAmount, facturas: casa.pendingCount }, cobradoDelMes: casa.paidThisMonth ?? casa.paidAmount ?? null, fichaDelCliente: saldo, resumenSemanal: semana.stats }));
  };
  const original = await alta({ type: 'F1', status: 'pending', total: '121.00' });
  await mide('control: original de 121 sin R1');
  const total = await alta({ type: 'R1', status: 'paid', paidAt: new Date(), total: '-121.00', rectifiesId: original.id });
  await mide('R1 por el total, -121 (la única que emite YaQu)');
  await prisma.invoice.update({ where: { id: total.id }, data: { total: '-40.00' } });
  await mide('R1 por diferencias parcial, -40 (YaQu no la emite)');
  await prisma.invoice.update({ where: { id: total.id }, data: { total: '81.00' } });
  await mide('R1 por sustitución, 81 en positivo (YaQu no la emite)');
} finally {
  await prisma.invoice.deleteMany({ where: { merchantId: m.id, rectifiesId: { not: null } } });
  await prisma.invoice.deleteMany({ where: { merchantId: m.id } });
  await prisma.customer.deleteMany({ where: { merchantId: m.id } });
  await prisma.merchant.delete({ where: { id: m.id } });
  await prisma.$disconnect();
}
