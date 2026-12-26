import { prisma } from '../../../core/db/prisma';
import { calcVatBreakdown } from '../../invoicing/domain/vat.service';

/**
 * SCRUM-2190c · LAS ORIGINALES SIN COBRAR QUE YA NO SE DEBEN: conservan su estado (una factura emitida no
 * se toca, regla 29) pero tienen una R1 pagada por su importe ENTERO. Ni son pendiente ni se recuerdan.
 *
 * SOLO LECTURA. Dos consultas y no un `rectifiedBy: { none: … }` porque Prisma no compara el total de la
 * R1 con el de su original, y una rectificación PARCIAL no salda nada: sigue contando como siempre.
 */
type Fila = { total: unknown; lines?: unknown };

const centimos = (v: unknown): number => Math.round(Number(v) * 100);

/** ¿La R1 se lleva el importe entero de su original? */
export function esPorElImporteEntero(original: Fila, r1: Fila): boolean {
  const deLaR1 = centimos(r1.total);
  const total = centimos(original.total);
  if (!Number.isFinite(deLaR1) || !Number.isFinite(total) || total <= 0) return false;
  if (deLaR1 === -total) return true;
  // SCRUM-1763 · la R1 nace con el total de SU desglose, que puede bailar un céntimo: 15,13 → −15,12.
  // Se rehace la misma cuenta con las líneas de la original, en vez de inventar una tolerancia.
  if (!Array.isArray(original.lines) || original.lines.length === 0) return false;
  const d = calcVatBreakdown((original.lines as any[]).map((l) => ({ ...l, price: -(Number(l?.price) || 0) })));
  return deLaR1 === centimos(d.base + d.cuota);
}

/** Las parejas original sin cobrar + su R1 entera, de esos negocios. La R1 de otro negocio no cuenta. */
export async function rectificadasSinCobrar(
  merchantIds: number[],
  originalId?: number,
): Promise<{ originalId: number; r1Id: number }[]> {
  const r1s = await prisma.invoice.findMany({
    where: {
      merchantId: merchantIds.length === 1 ? merchantIds[0] : { in: merchantIds },
      type: 'R1',
      status: 'paid',
      rectifiesId: originalId ?? { not: null },
      rectifies: { is: { status: { not: 'paid' } } },
    },
    select: { id: true, merchantId: true, rectifiesId: true, total: true, rectifies: { select: { merchantId: true, total: true, lines: true } } },
  });
  return r1s.flatMap((r) => (r.rectifiesId != null && r.rectifies && r.rectifies.merchantId === r.merchantId
    && esPorElImporteEntero(r.rectifies, r) ? [{ originalId: r.rectifiesId, r1Id: r.id }] : []));
}

/** Los ids que lo PENDIENTE deja fuera: `id: { notIn: … }`. Vacío no quita nada. */
export async function originalesRectificadas(merchantIds: number[]): Promise<number[]> {
  return (await rectificadasSinCobrar(merchantIds)).map((p) => p.originalId);
}

/**
 * Las R1 que lo COBRADO deja fuera: nacen `paid` y en negativo, y restarían un dinero que nunca entró.
 * En cuanto su original se cobra, vuelven a restar (121 − 121 = 0).
 */
export async function r1DeLoNoCobrado(merchantId: number): Promise<number[]> {
  return (await rectificadasSinCobrar([merchantId])).map((p) => p.r1Id);
}
