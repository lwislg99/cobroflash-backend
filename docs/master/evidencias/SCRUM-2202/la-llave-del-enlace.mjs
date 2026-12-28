// SCRUM-2202d · la llave del enlace del presupuesto, contra un Postgres DESECHABLE y con dos procesos.
// Uso (desde la raíz, con `dist/` compilado): LIBRO_PG_URL=… node docs/master/evidencias/SCRUM-2202/la-llave-del-enlace.mjs
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const requiere = createRequire(import.meta.url);
const YO = fileURLToPath(import.meta.url);
const dist = (r) => requiere(path.resolve(path.dirname(YO), '../../../../dist', r));

const url = new URL(process.env.LIBRO_PG_URL ?? 'postgresql://falta/LIBRO_PG_URL');
if (!['127.0.0.1', 'localhost'].includes(url.hostname) || !url.pathname.endsWith('_test')) {
  throw new Error('sólo contra un Postgres en loopback y con una base terminada en _test');
}
process.env.DATABASE_URL = process.env.LIBRO_PG_URL;
// De aquí no sale ninguna conexión que no sea a esta máquina. Y se comprueba antes de empezar.
const conecta = net.Socket.prototype.connect;
net.Socket.prototype.connect = function soloAqui(...a) {
  const { host } = Array.isArray(a[0]) ? a[0][0] : a[0];
  if (host && !['127.0.0.1', 'localhost'].includes(host)) throw new Error('red cortada');
  return conecta.apply(this, a);
};
try {
  net.connect({ host: '192.0.2.1', port: 443 });
  throw new Error('CIEGO: la red no está cortada');
} catch (e) {
  if (e.message !== 'red cortada') throw e;
}

const { prisma } = dist('core/db/prisma.js');
const { ensureQuoteDecisionToken } = dist('modules/quotes/domain/quoteToken.service.js');

if (process.argv[2] === 'uno') {
  const [, , , hora, ...ids] = process.argv;
  await prisma.$queryRaw`SELECT 1`;
  const llaves = [];
  for (const [i, id] of ids.entries()) {
    const cuando = +hora + i * 150;
    await new Promise((r) => setTimeout(r, Math.max(0, cuando - Date.now() - 20)));
    while (Date.now() < cuando); // los dos, en el mismo milisegundo
    llaves.push(await ensureQuoteDecisionToken(+id, prisma));
  }
  await prisma.$disconnect();
  process.stdout.write(JSON.stringify(llaves), () => process.exit(0));
} else {
  const { id: merchantId } = await prisma.merchant.create({ data: { name: 'QA 2202d', country: 'ES', email: `qa-2202d-${Date.now()}@test.local` } });
  let fallos = 0;
  const mira = (que, bien, hay) => { fallos += bien ? 0 : 1; console.log(`${bien ? 'bien' : 'MAL '} · ${que} · ${hay}`); };
  try {
    const cliente = await prisma.customer.create({ data: { merchantId, name: 'Clienta' } });
    const crea = (n, decisionToken) => prisma.quote.create({ data: { merchantId, customerId: cliente.id, quoteNumber: n, total: '100', currency: 'EUR', lines: [], decisionToken } });
    const TANTOS = 40;
    const ids = [];
    for (let n = 1; n <= TANTOS; n += 1) ids.push((await crea(n, null)).id);
    const antigua = `antigua-${merchantId}`;
    ids.push((await crea(TANTOS + 1, antigua)).id);
    const hora = Date.now() + 5_000;
    const [a, b] = await Promise.all([1, 2].map(() => new Promise((ok, no) => {
      const p = spawn(process.execPath, [YO, 'uno', hora, ...ids].map(String), { env: process.env });
      let fuera = '';
      p.stdout.on('data', (x) => { fuera += x; });
      p.stderr.on('data', (x) => process.stderr.write(x));
      p.on('close', (c) => (c === 0 ? ok(JSON.parse(fuera)) : no(new Error(`el proceso ha salido con ${c}`))));
    })));
    const filas = await prisma.quote.findMany({ where: { merchantId }, select: { id: true, decisionToken: true } });
    const guardadas = ids.map((id) => filas.find((f) => f.id === id).decisionToken);
    const nuevas = guardadas.slice(0, TANTOS);
    mira('todas tienen llave, y distinta', new Set(nuevas).size === TANTOS && nuevas.every((t) => /^[0-9a-f]{32}$/.test(t)), `${new Set(nuevas).size} de ${TANTOS}`);
    const abren = nuevas.filter((t, i) => a[i] === t && b[i] === t).length;
    mira('los dos procesos reciben la llave guardada', abren === TANTOS, `${abren} de ${TANTOS}`);
    mira('la que ya existía sigue igual', [a.at(-1), b.at(-1), guardadas.at(-1)].every((t) => t === antigua), 'antigua');
  } finally {
    await prisma.quote.deleteMany({ where: { merchantId } });
    await prisma.customer.deleteMany({ where: { merchantId } });
    await prisma.merchant.delete({ where: { id: merchantId } });
    await prisma.$disconnect();
  }
  console.log(fallos ? `${fallos} MAL` : 'todo bien');
  process.exit(fallos ? 1 : 0);
}
