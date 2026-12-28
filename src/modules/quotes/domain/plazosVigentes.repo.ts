// src/modules/quotes/domain/plazosVigentes.repo.ts — SCRUM-1986m
//
// Los plazos con los que se preparó una factura tienen que ser los del presupuesto EN EL MOMENTO de emitirla.
// Se mira con el cerrojo de serie ya tomado, que es el mismo que toma quien guarda los plazos
// (`PATCH /admin/quotes/:id/billing-plan`), y antes de pedir número. Solo lee, dentro de su negocio (regla 2).
import type { Prisma } from '@prisma/client';
import { resolveBillingPlan, type BillingStage } from './billingPlan';
import { importesDelPlan } from './billingPlanView';
import { cabeEnColumnaInt } from '../../../core/validation/enteroDeColumna';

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

/** SCRUM-2202f · el plazo que la pantalla está enseñando. `tramo` es su posición en el plan. */
export interface PlazoVisto { quoteId?: number; tramo: number; importe?: number }

/**
 * Lo que manda la pantalla: `{ tramo, importe }` y, desde el trabajo, también `quoteId`.
 * `null` = no lo manda (una pestaña abierta de antes): vale. `undefined` = viene mal formado.
 */
export function leerPlazoVisto(body: unknown, conPresupuesto = false): PlazoVisto | null | undefined {
  const { quoteId, tramo, importe } = (body ?? {}) as Record<string, unknown>;
  if (tramo === undefined && importe === undefined && (!conPresupuesto || quoteId === undefined)) return null;
  if (typeof tramo !== 'number' || !Number.isInteger(tramo) || tramo < 0) return undefined;
  if (importe !== undefined && (typeof importe !== 'number' || !Number.isFinite(importe))) return undefined;
  if (!conPresupuesto) return { tramo, importe };
  if (typeof quoteId !== 'number' || !cabeEnColumnaInt(quoteId)) return undefined;
  return { quoteId, tramo, importe };
}

const centimos = (v: number): number => Math.round(v * 100);

/**
 * Lanza si el plazo que toca no es el que se está viendo. Se llama con el cerrojo de serie tomado, después de
 * recontar y antes de pedir número. El importe se compara con la misma función que lo puso en la pantalla.
 */
export function exigirPlazoVisto(
  visto: PlazoVisto | null,
  quote: Parameters<typeof importesDelPlan>[0] & { id: number },
  plan: BillingStage[],
  tramo: number,
): void {
  if (!visto) return;
  if (visto.quoteId !== undefined && visto.quoteId !== quote.id) throw new PlazosCambiadosError();
  if (visto.tramo !== tramo) throw new PlazosCambiadosError();
  if (visto.importe !== undefined && centimos(visto.importe) !== centimos(importesDelPlan(quote, plan)[tramo])) throw new PlazosCambiadosError();
}
