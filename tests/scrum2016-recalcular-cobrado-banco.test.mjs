// tests/scrum2016-recalcular-cobrado-banco.test.mjs — SCRUM-2016 punto 1 (S1), la mitad CON base
//
// Las piezas de `scripts/_recalcular-cobrado.mjs` contra el banco desechable, con la función REAL
// (`dist/…/job.service.js`) y el AuditLog real. Un comercio con tres trabajos:
//   J1 · factura de parte COBRADA y «Cobrado» viejo a 0      → sale a tocar: 0.00 → 72.60
//   J2 · factura de parte cobrada y «Cobrado» ya bien (50)   → diferencia 0, no se toca
//   J3 · factura de parte SIN cobrar, «Cobrado» 0            → diferencia 0, no se toca
// y se mide:
//   ① en seco: la lista sale bien y NO se escribe nada (ni el trabajo ni el AuditLog);
//   ② la transacción en seco es READ ONLY de verdad: una escritura que no sea el `job.update` apuntado la rechaza
//      Postgres, y el trabajo sale con error;
//   ③ escribir con un `--confirmar` que no cuadra: PARADA y nada escrito;
//   ④ escribir con el que cuadra: J1 queda en 72.60 con su fila de AuditLog; J2 y J3 intactos; y medido después, 0.
// El merchant 47 NO se usa aquí (el banco es compartido y su id 47 sería de otro test): su exclusión se mide en
// la propia consulta, en la mitad sin base, y esta mitad ejecuta esa misma consulta.
import './_staging-db.mjs'; // SCRUM-60: fuerza staging (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // el banco desechable; asigna DATABASE_URL antes de cualquier dist/
import test from 'node:test';
import assert from 'node:assert/strict';
import { withMerchant } from './_merchant-fixture.mjs';

const ENABLED = URL_BANCO !== '';

// Lo que me tumba (meta-guard, SCRUM-1387): el catálogo vive en la mitad sin base,
// scrum2016-recalcular-cobrado.test.mjs. Aquí, con los casos SALTADOS en la pasada limpia, las mutaciones saldrían
// CIEGAS (#3544).

async function piezas() {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { recalcJobCobradoForJob } = await import('../dist/modules/jobs/domain/job.service.js');
  const { recordAuditOrThrow } = await import('../dist/modules/system/audit.service.js');
  const m = await import('../scripts/_recalcular-cobrado.mjs');
  return { prisma, recalc: recalcJobCobradoForJob, recordAuditOrThrow, m };
}

/** Un trabajo con un parte marcado con una factura suelta (sin presupuesto) del total y estado dados. */
async function trabajoConFacturaDeParte(prisma, merchantId, customerId, { total, status, cobradoGuardado }) {
  const job = await prisma.job.create({ data: { merchantId, customerId, totalCobrado: cobradoGuardado } });
  const inv = await prisma.invoice.create({
    data: { merchantId, customerId, number: `T2016-${job.id}-${Date.now()}`, total, currency: 'EUR', pdfUrl: 'PENDIENTE', qrData: '', status },
  });
  await prisma.parteTrabajo.create({
    data: { merchantId, jobId: job.id, invoiceId: inv.id, numero: `PT-2016-${job.id}`, fecha: new Date(), lineas: [], estado: 'firmado' },
  });
  return job.id;
}

const cobradoDe = async (prisma, id) => {
  const j = await prisma.job.findUnique({ where: { id }, select: { totalCobrado: true, updatedAt: true } });
  return { cobrado: Number(j.totalCobrado).toFixed(2), updatedAt: j.updatedAt.toISOString() };
};
const auditDe = (prisma, merchantId) => prisma.auditLog.findMany({
  where: { merchantId, action: 'trabajo_cobrado_recalculado' }, select: { entityType: true, entityId: true, meta: true },
});

test('SCRUM-2016 · banco: en seco no escribe y es READ ONLY; escribir pide su número exacto, deja AuditLog y cuadra después',
  { skip: !ENABLED && 'sin LIBRO_PG_URL: necesita banco desechable (escribe y borra filas de jobs, invoices y audit_log)' },
  async () => {
    const { prisma, recalc, recordAuditOrThrow, m } = await piezas();
    await withMerchant(prisma, { name: 'banco 2016', email: `b2016-${Date.now()}@test.local` }, async (merchant) => {
      const c = await prisma.customer.create({ data: { merchantId: merchant.id, name: 'c' } });
      const j1 = await trabajoConFacturaDeParte(prisma, merchant.id, c.id, { total: '72.60', status: 'paid', cobradoGuardado: '0' });
      const j2 = await trabajoConFacturaDeParte(prisma, merchant.id, c.id, { total: '50.00', status: 'paid', cobradoGuardado: '50.00' });
      const j3 = await trabajoConFacturaDeParte(prisma, merchant.id, c.id, { total: '30.00', status: 'pending', cobradoGuardado: '0' });
      const solo = { soloMerchants: [merchant.id] };
      const antes = { j1: await cobradoDe(prisma, j1), j2: await cobradoDe(prisma, j2), j3: await cobradoDe(prisma, j3) };

      // ① EN SECO
      const seco = await m.enSeco(prisma, recalc, solo);
      const porId = new Map(seco.filas.map((f) => [f.jobId, f]));
      assert.deepEqual(porId.get(j1), { merchantId: merchant.id, jobId: j1, antes: '0.00', despues: '72.60', diferencia: '72.60', estado: 'ok' });
      assert.equal(porId.get(j2).diferencia, '0.00');
      assert.equal(porId.get(j3).diferencia, '0.00');
      assert.ok(Number.isInteger(seco.excluidos) && seco.excluidos >= 0, 'el recuento de la 47 se ejecuta y da un entero');
      assert.match(m.resumen(seco).join('\n'), /a tocar: 1\b/);
      assert.deepEqual(await cobradoDe(prisma, j1), antes.j1, '🔴 la pasada en seco ha escrito el trabajo');
      assert.equal((await auditDe(prisma, merchant.id)).length, 0, '🔴 la pasada en seco ha escrito AuditLog');

      // ② READ ONLY de verdad: una escritura por otro sitio la rechaza Postgres (la función real la tragaría: se imita).
      const escribeAEscondidas = async (id, cli) => {
        try { await cli.job.updateMany({ where: { id }, data: { totalCobrado: '999.00' } }); } catch (e) { console.error(e.message); }
      };
      const ro = await m.enSeco(prisma, escribeAEscondidas, solo);
      assert.ok(ro.filas.length >= 3 && ro.filas.every((f) => f.estado === 'error'), '🔴 la transacción en seco deja escribir');
      assert.match(ro.filas[0].error, /25006|read-only/i, 'el rechazo es el de Postgres a escribir en una transacción READ ONLY (25006)');
      assert.deepEqual(await cobradoDe(prisma, j1), antes.j1);

      // ③ CONFIRMAR QUE NO CUADRA
      await assert.rejects(() => m.escribir(prisma, recalc, recordAuditOrThrow, 2, solo), (e) => e instanceof m.Parada && /confirmas 2 y ahora salen 1/.test(e.message));
      assert.deepEqual(await cobradoDe(prisma, j1), antes.j1, '🔴 con el número equivocado ha escrito');
      assert.equal((await auditDe(prisma, merchant.id)).length, 0);

      // ④ CONFIRMAR QUE CUADRA
      const w = await m.escribir(prisma, recalc, recordAuditOrThrow, 1, solo);
      assert.deepEqual(w.aTocar.map((f) => f.jobId), [j1]);
      assert.equal((await cobradoDe(prisma, j1)).cobrado, '72.60');
      assert.deepEqual(await cobradoDe(prisma, j2), antes.j2, '🔴 ha tocado un trabajo que ya cuadraba');
      assert.deepEqual(await cobradoDe(prisma, j3), antes.j3, '🔴 ha tocado un trabajo sin cobro');
      assert.deepEqual(await auditDe(prisma, merchant.id), [{ entityType: 'job', entityId: j1, meta: { antes: '0.00', despues: '72.60', motivo: 'SCRUM-2016' } }]);
      const despues = await m.enSeco(prisma, recalc, solo);
      assert.ok(despues.filas.every((f) => f.estado === 'ok' && f.diferencia === '0.00'), '🔴 medido después, algo no cuadra');

      // Limpieza de lo que `withMerchant` no conoce (sin FK o con RESTRICT): partes, facturas, trabajos y su AuditLog.
      await prisma.parteTrabajo.deleteMany({ where: { merchantId: merchant.id } });
      await prisma.job.deleteMany({ where: { merchantId: merchant.id } });
      await prisma.invoice.deleteMany({ where: { merchantId: merchant.id } });
      await prisma.auditLog.deleteMany({ where: { merchantId: merchant.id } });
    });
  });
