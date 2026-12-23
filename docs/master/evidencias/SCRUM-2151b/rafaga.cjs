// SCRUM-2151d · ¿falla ABRIR conexiones en ráfaga, sin nada del producto? Desde la raíz del repo, contra el banco desechable:
//   LIBRO_PG_URL=… node docs/master/evidencias/SCRUM-2151b/rafaga.cjs <segundos> <fria|caliente>
const { PrismaClient } = require('@prisma/client');
const [seg, modo] = [Number(process.argv[2]), process.argv[3]];
(async () => {
  const fin = Date.now() + seg * 1000; let vueltas = 0, malas = 0, calentarMal = 0; const codigos = {};
  const rafaga = (p) => Promise.allSettled(Array.from({ length: 12 }, () => p.$transaction((tx) => tx.$queryRaw`SELECT 1 AS n, pg_sleep(0.02)::text`, { maxWait: 10000, timeout: 10000 })));
  while (Date.now() < fin) {
    const p = new PrismaClient({ datasources: { db: { url: process.env.LIBRO_PG_URL } } });
    if (modo === 'caliente') for (let i = 0; i < 5; i++) { const r = await rafaga(p); if (r.every((x) => x.status === 'fulfilled')) break; calentarMal++; }
    const r = await rafaga(p); vueltas++;
    const m = r.filter((x) => x.status === 'rejected');
    if (m.length) { malas++; for (const x of m) { const k = (x.reason.code || x.reason.errorCode || x.reason.name) + ' ' + x.reason.message.trim().split('\n').pop().slice(0, 60); codigos[k] = (codigos[k] || 0) + 1; } }
    await p.$disconnect();
  }
  console.log(modo, { vueltas, malas, calentarMal, codigos });
})();
