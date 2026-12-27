// src/modules/quotes/domain/plazosVigentes.repo.ts — SCRUM-1986m
//
// Los plazos con los que se preparó una factura tienen que ser los del presupuesto EN EL MOMENTO de emitirla.
// Se mira con el cerrojo de serie ya tomado, que es el mismo que toma quien guarda los plazos
// (`PATCH /admin/quotes/:id/billing-plan`), y antes de pedir número. Solo lee, dentro de su negocio (regla 2).
import type { Prisma } from '@prisma/client';
import { resolveBillingPlan, type BillingStage } from './billingPlan';

class PlazosCambiadosError extends Error {
  constructor() { super('plazos_cambiados_en_la_tx'); }
}

export const sonPlazosCambiados = (e: unknown): boolean => e instanceof PlazosCambiadosError;

/** Lanza si el plan efectivo ya no es `plan`; la transacción se deshace sin haber escrito nada. */
export async function exigirPlazosVigentes(
  tx: Pick<Prisma.TransactionClient, 'quote'>,
  quote: { id: number; merchantId: number },
  plan: readonly BillingStage[],
): Promise<void> {
  const ahora = await tx.quote.findFirst({
    where: { id: quote.id, merchantId: quote.merchantId },
    select: { paymentTerms: true, customBillingPlan: true },
  });
  if (!ahora || JSON.stringify(resolveBillingPlan(ahora)) !== JSON.stringify(plan)) throw new PlazosCambiadosError();
}
