// src/modules/quotes/domain/facturasQueValen.repo.ts — SCRUM-2195
//
// Las lecturas que necesita `facturasQueValen.ts`: qué facturas tiene un presupuesto y cuáles de ellas
// están rectificadas enteras. Solo lee, y siempre dentro de un negocio (regla 2).
import type { Prisma, PrismaClient } from '@prisma/client';
import { resolveBillingPlan } from './billingPlan';
import { prisma } from '../../../core/db/prisma';
import { esPorElImporteEntero } from '../../billing/domain/rectificadaEntera';
import { SELECT_FACTURA_DEL_PLAN, tramosDelPlan, type FacturaDelPlan } from './facturasQueValen';

/** Por encima de esto no es redondeo (SCRUM-1763) sino una rectificación parcial: ni se pregunta. */
const CENTIMOS_DE_REDONDEO = 0.1;

/**
 * De esas facturas, las originales rectificadas por su importe ENTERO, estén o no cobradas (fundador,
 * 24-dic-2026: la ya pagada también se puede volver a facturar). Casi nunca pregunta a la base: la pareja suele
 * venir entre ellas y su importe cuadra o no. Solo si baila algún céntimo hacen falta las líneas de la original.
 *
 * No es `rectificadasSinCobrar`: aquélla contesta «¿se debe?», y una cobrada no se debía. El criterio de
 * «entera» sí es el mismo, `esPorElImporteEntero`.
 */
export async function rectificadasEntre(
  merchantIds: number | number[],
  facturas: ReadonlyArray<Partial<FacturaDelPlan>> | null | undefined,
): Promise<ReadonlySet<number>> {
  const porId = new Map((facturas ?? []).map((f) => [f.id, f]));
  const enteras = new Set<number>();
  const r1s: number[] = [];
  for (const r1 of facturas ?? []) {
    if (r1.type !== 'R1' || r1.id == null || r1.rectifiesId == null) continue;
    const original = porId.get(r1.rectifiesId);
    if (!original || original.merchantId !== r1.merchantId) r1s.push(r1.id);
    else if (r1.status !== 'paid') continue;
    else if (esPorElImporteEntero({ total: original.total }, { total: r1.total })) enteras.add(r1.rectifiesId);
    else if (Math.abs(Number(original.total) + Number(r1.total)) < CENTIMOS_DE_REDONDEO) r1s.push(r1.id);
  }
  if (r1s.length === 0) return enteras;
  const leidas = await prisma.invoice.findMany({
    where: { id: { in: r1s }, merchantId: Array.isArray(merchantIds) ? { in: merchantIds } : merchantIds, type: 'R1', status: 'paid' }, // regla 2
    select: { merchantId: true, rectifiesId: true, total: true, rectifies: { select: { merchantId: true, total: true, lines: true } } },
  });
  for (const r of leidas) {
    if (r.rectifiesId != null && r.rectifies && r.rectifies.merchantId === r.merchantId && esPorElImporteEntero(r.rectifies, r)) enteras.add(r.rectifiesId);
  }
  return enteras;
}

type LectorDeFacturas = Pick<PrismaClient | Prisma.TransactionClient, 'invoice'>;

/** Las facturas de un presupuesto, de su negocio (regla 2). Con el `tx` de la emisión, ya bajo el cerrojo. */
export function facturasDelPresupuesto(db: LectorDeFacturas, merchantId: number, quoteId: number): Promise<FacturaDelPlan[]> {
  return db.invoice.findMany({
    where: { quoteId, merchantId },
    select: SELECT_FACTURA_DEL_PLAN,
    orderBy: { id: 'asc' },
  });
}

/**
 * DENTRO DE LA TRANSACCIÓN que emite: el índice del tramo que toca, dado el recuento que se acaba de
 * hacer bajo el cerrojo de serie. Fuera del plan (`plan[indice]` indefinido) = no queda ninguno.
 *
 * `rectificadas` se lee ANTES de abrir la transacción, para no pedir una segunda conexión con el cerrojo
 * cogido. Una pareja original + R1 no cambia; la que nazca entre medias no está en el conjunto y cuenta
 * como viva: esa petición no emite, y la siguiente sí.
 */
export async function tramoQueToca(
  tx: LectorDeFacturas,
  quote: Parameters<typeof tramosDelPlan>[0] & { id: number; merchantId: number },
  emitidas: number,
  rectificadas: ReadonlySet<number>,
): Promise<number> {
  if (emitidas === 0) return 0;
  const { siguiente } = tramosDelPlan(quote, await facturasDelPresupuesto(tx, quote.merchantId, quote.id), rectificadas);
  return siguiente ?? resolveBillingPlan(quote).length;
}
