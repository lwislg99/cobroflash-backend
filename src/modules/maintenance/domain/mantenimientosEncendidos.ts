// SCRUM-2198n · ¿Tiene esta empresa encendidos los mantenimientos? Para lo que sólo existe con ellos fuera de su router.
import { prisma } from '../../../core/db/prisma';
import { isFlagEnabled } from '../../../core/flags';

/** `db`: la transacción de quien pregunta, si está dentro de una. */
export async function mantenimientosEncendidos(merchantId: number, db: Pick<typeof prisma, 'merchant'> = prisma): Promise<boolean> {
  const merchant = await db.merchant.findUnique({
    where: { id: merchantId },
    select: { id: true, country: true, flags: true },
  });
  return !!merchant && isFlagEnabled('MAINTENANCE_ENABLED', { merchant });
}
