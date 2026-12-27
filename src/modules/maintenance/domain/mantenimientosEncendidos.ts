// SCRUM-2198n · ¿Tiene esta empresa encendidos los mantenimientos? Para lo que sólo existe con ellos fuera de su router.
import { prisma } from '../../../core/db/prisma';
import { isFlagEnabled } from '../../../core/flags';

export async function mantenimientosEncendidos(merchantId: number): Promise<boolean> {
  const merchant = await prisma.merchant.findUnique({
    where: { id: merchantId },
    select: { id: true, country: true, flags: true },
  });
  return !!merchant && isFlagEnabled('MAINTENANCE_ENABLED', { merchant });
}
