// src/modules/jobs/domain/soltarLoFacturado.ts — SCRUM-2195
//
// LO QUE LLEVABA UNA FACTURA ANULADA O RECTIFICADA ENTERA VUELVE A ESTAR SIN FACTURAR, y queda escrito
// qué era. Decisión del fundador (24-dic-2026): «que al anular o rectificar entera una factura se pueda
// volver a facturar lo mismo».
//
// Se sueltan las MARCAS (`invoiceId` de partes, gastos y albaranes, y las filas del libro de lo
// parcial), no se toca la factura (regla 29). Soltarlas de verdad y no «darlas por libres» al leer es lo
// que mantiene en pie los candados de todas las puertas que emiten: siguen siendo un
// `updateMany where invoiceId: null`, y dos peticiones a la vez siguen sacando una sola factura.
//
// 🔴 Las marcas eran lo ÚNICO que ataba la factura a su trabajo cuando no viene de un presupuesto. Por eso
// lo soltado se escribe en la auditoría de la anulación o la rectificación, en la MISMA transacción: si no
// se puede escribir, no se suelta ni se anula. `facturasSoltadas` lo lee para que la factura vieja y su
// rectificativa sigan en la ficha.
import { Prisma, type PrismaClient } from '@prisma/client';
import { pesoDelAlbaran, repartirEntreTrabajos, type FacturaDeAlbaran, SELECT_FACTURA_DE_ALBARAN } from './facturasDeAlbaran';
import { soltarPeriodosDeCuota } from '../../maintenance/domain/periodosDeCuota'; // SCRUM-2198an

/** Lo soltado, tal como se guarda en `meta.soltado`. `trabajos`: cuánto pesaba cada uno en la factura. */
export interface LoSoltado {
  partes: number[];
  gastos: number[];
  albaranes: number[];
  lineasLibro: Array<{ albaranId: number; lineaIndex: number; cantidad: string }>;
  trabajos: Array<{ jobId: number; peso: string }>;
  /** SCRUM-2198an · el periodo de la cuota que cobraba. Solo si lo era. */
  periodosDeCuota?: Array<{ feeId: number; periodStart: string; periodEnd: string }>;
}

/** Suelta todo lo que lleva la marca de esa factura, de ese negocio (regla 2). Dentro de la transacción de quien anula o rectifica. */
export async function soltarLoFacturado(tx: Prisma.TransactionClient, merchantId: number, invoiceId: number): Promise<LoSoltado> {
  const suyo = { merchantId, invoiceId };
  const partes = await tx.parteTrabajo.findMany({ where: suyo, select: { id: true, jobId: true } });
  const gastos = await tx.expense.findMany({ where: suyo, select: { id: true, jobId: true, quoteId: true } });
  const albaranes = await tx.albaran.findMany({ where: suyo, select: { id: true, jobId: true, lineas: true } });
  const libro = await tx.albaranLineaFacturada.findMany({ where: suyo, select: { albaranId: true, lineaIndex: true, cantidad: true } });

  // ── De qué trabajos era. Solo una recapitulativa junta varios, y se reparte por lo que pesa cada albarán.
  const pesos = new Map<number, Prisma.Decimal>();
  const apuntar = (jobId: number, peso: Prisma.Decimal) => pesos.set(jobId, (pesos.get(jobId) ?? new Prisma.Decimal(0)).plus(peso));
  for (const a of albaranes) apuntar(a.jobId, pesoDelAlbaran(a.lineas));
  if (libro.length > 0) {
    const susAlbaranes = await tx.albaran.findMany({
      where: { merchantId, id: { in: libro.map((l) => l.albaranId) } }, select: { jobId: true },
    });
    for (const jobId of new Set(susAlbaranes.map((a) => a.jobId))) if (!pesos.has(jobId)) apuntar(jobId, new Prisma.Decimal(1));
  }
  if (pesos.size === 0) {
    const uno = new Prisma.Decimal(1);
    for (const d of [...partes, ...gastos]) if (d.jobId != null && !pesos.has(d.jobId)) apuntar(d.jobId, uno);
    // Un gasto histórico no lleva trabajo: llega por su presupuesto (SCRUM-1898).
    const porPresupuesto = gastos.flatMap((g) => (g.jobId == null && g.quoteId != null ? [g.quoteId] : []));
    if (pesos.size === 0 && porPresupuesto.length > 0) {
      const quotes = await tx.quote.findMany({ where: { merchantId, id: { in: porPresupuesto } }, select: { jobId: true } });
      for (const q of quotes) if (q.jobId != null && !pesos.has(q.jobId)) apuntar(q.jobId, uno);
    }
  }

  if (partes.length > 0) await tx.parteTrabajo.updateMany({ where: suyo, data: { invoiceId: null } });
  if (gastos.length > 0) await tx.expense.updateMany({ where: suyo, data: { invoiceId: null } });
  // P10 (SCRUM-153): los albaranes que consolidó vuelven a estar pendientes.
  await tx.albaran.updateMany({ where: suyo, data: { invoiceId: null } });
  // SCRUM-170: y lo facturado por la vía PARCIAL deja de contar. Borrar sus filas equivale a excluirlas de
  // la suma y no deja dos fuentes de verdad conviviendo.
  await tx.albaranLineaFacturada.deleteMany({ where: suyo });

  return {
    partes: partes.map((p) => p.id),
    gastos: gastos.map((g) => g.id),
    albaranes: albaranes.map((a) => a.id),
    lineasLibro: libro.map((l) => ({ albaranId: l.albaranId, lineaIndex: l.lineaIndex, cantidad: String(l.cantidad) })),
    trabajos: [...pesos].map(([jobId, peso]) => ({ jobId, peso: peso.toString() })),
    ...(await soltarPeriodosDeCuota(tx, merchantId, invoiceId)), // SCRUM-2198an · su periodo vuelve a tocar, con las mismas fechas
  };
}

/** Los pesos guardados en una fila de auditoría. Una fila anterior a este cambio no los tiene: `null`. */
function pesosDe(meta: unknown): Map<number, Prisma.Decimal> | null {
  const trabajos = (meta as { soltado?: { trabajos?: unknown } } | null)?.soltado?.trabajos;
  if (!Array.isArray(trabajos) || trabajos.length === 0) return null;
  const pesos = new Map<number, Prisma.Decimal>();
  for (const t of trabajos) {
    if (!Number.isInteger(t?.jobId) || !Number.isFinite(Number(t?.peso))) return null; // ilegible: no se adivina
    pesos.set(t.jobId, new Prisma.Decimal(t.peso));
  }
  return pesos;
}

/** Los trabajos de los que era una factura cuyas marcas ya se soltaron. Sin constancia escrita, ninguno. */
export async function trabajosDeLaSoltada(
  db: Pick<PrismaClient, 'auditLog'>, invoiceId: number, merchantId: number,
): Promise<number[]> {
  const filas = await db.auditLog.findMany({
    where: { merchantId, action: { in: ['factura_anulada', 'factura_rectificada'] }, entityType: 'invoice', entityId: invoiceId }, // regla 2
    select: { meta: true },
  });
  return [...new Set(filas.flatMap((f) => [...(pesosDe(f.meta)?.keys() ?? [])]))].sort((a, b) => a - b);
}

/**
 * LAS FACTURAS VIEJAS DE CADA TRABAJO cuyas marcas se soltaron, y sus rectificativas: para ENSEÑARLAS en
 * la ficha. No entran en las sumas de dinero: una anulada no cuenta y una rectificada entera, con su R1,
 * es cero. Solo lee, y siempre del negocio del trabajo (regla 2). Una consulta casi siempre y tres como mucho,
 * crezca o no la lista. `yaEstan`: las que el trabajo enseña por otro camino (su presupuesto o su marca).
 */
export async function facturasSoltadas(
  db: Pick<PrismaClient, 'auditLog' | 'invoice'>,
  trabajos: Array<{ id: number; merchantId: number }>,
  yaEstan: ReadonlySet<number>,
): Promise<Map<number, FacturaDeAlbaran[]>> {
  const salida = new Map<number, FacturaDeAlbaran[]>();
  if (trabajos.length === 0) return salida;
  const pedidos = new Map(trabajos.map((t) => [t.id, t.merchantId]));
  const merchantId = { in: [...new Set(pedidos.values())] };
  const sinEfecto = await db.invoice.findMany({
    where: { merchantId, OR: [{ status: 'annulled' }, { type: 'R1' }] },
    select: { id: true, status: true, rectifiesId: true },
  });
  const candidatas = [...new Set(sinEfecto.flatMap((f) => (f.status === 'annulled' ? [f.id] : f.rectifiesId != null ? [f.rectifiesId] : [])))]
    .filter((id) => !yaEstan.has(id));
  if (candidatas.length === 0) return salida;
  const filas = await db.auditLog.findMany({
    where: { merchantId, action: { in: ['factura_anulada', 'factura_rectificada'] }, entityType: 'invoice', entityId: { in: candidatas } },
    select: { merchantId: true, entityId: true, meta: true },
  });
  const pesos = new Map<number, { merchantId: number; porTrabajo: Map<number, Prisma.Decimal> }>();
  for (const f of filas) {
    const porTrabajo = pesosDe(f.meta);
    if (f.entityId == null || !porTrabajo) continue;
    if ([...porTrabajo.keys()].some((id) => pedidos.get(id) === f.merchantId)) pesos.set(f.entityId, { merchantId: f.merchantId, porTrabajo });
  }
  if (pesos.size === 0) return salida;

  const viejas = [...pesos.keys()];
  const facturas = await db.invoice.findMany({
    where: { merchantId, OR: [{ id: { in: viejas } }, { rectifiesId: { in: viejas } }] },
    select: SELECT_FACTURA_DE_ALBARAN,
  });
  for (const f of facturas) {
    const suyo = pesos.get(f.id) ?? pesos.get(f.rectifiesId ?? -1);
    if (!suyo || suyo.merchantId !== f.merchantId) continue;
    for (const [jobId, parteDelTrabajo] of repartirEntreTrabajos(f.total, suyo.porTrabajo)) {
      if (pedidos.get(jobId) !== f.merchantId) continue;
      salida.set(jobId, [...(salida.get(jobId) ?? []), { ...f, parteDelTrabajo }]);
    }
  }
  return salida;
}
