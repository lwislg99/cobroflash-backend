// src/modules/quotes/domain/importeDeLaProximaFactura.ts — SCRUM-2163
//
// ¿Por cuánto saldrá la próxima factura de este presupuesto? Es la cifra que se enseña ANTES de
// emitir, con el aviso «Repasa el importe antes de seguir», así que tiene que ser la de la factura.
//
// El `total` guardado del presupuesto no lo es siempre: sin tramos, `invoice-manual` emite la suma de
// las líneas y no lo mira. Esas líneas las arma `lineasDeLaFacturaDelPresupuesto`, la pieza que ya las
// ofrece en «Factura del trabajo» con las funciones de esa ruta: ni un consumidor más (SCRUM-887). Solo lectura.
import { resolveBillingPlan } from './billingPlan';
import type { BillingPlanStageView } from './billingPlanView';
import { lineasDeLaFacturaDelPresupuesto } from '../../jobs/domain/facturableDelTrabajo';
import {
  grossOfLines, lineasParaFacturar, tieneDescuentoGlobalConVariosIva,
} from '../../invoicing/domain/invoiceLines.service';

export interface PresupuestoAFacturar {
  status: string;
  lines?: unknown;
  discountGlobalAmount?: unknown;
  customBillingPlan?: unknown;
  paymentTerms?: string | null;
}

/**
 * `null` = no hay próxima factura (sin aceptar, ya facturado, sin líneas, o un caso que las rutas
 * rechazan). No es un cero: la pantalla no debe pintar un importe con él.
 */
export function importeDeLaProximaFactura(
  quote: PresupuestoAFacturar, facturas: number, nextStage: BillingPlanStageView | null,
): number | null {
  if (quote.status !== 'accepted' || tieneDescuentoGlobalConVariosIva(quote)) return null;
  if (lineasParaFacturar(quote).length === 0) return null;
  // Con tramos, el importe ya lo calcula la vista del plan con las líneas de la emisión (SCRUM-141).
  if (resolveBillingPlan(quote as Parameters<typeof resolveBillingPlan>[0]).length > 0) {
    return nextStage?.amount || null;
  }
  if (facturas > 0) return null; // sin tramos hay UNA factura por presupuesto
  return grossOfLines(lineasDeLaFacturaDelPresupuesto(quote, 0)) || null;
}
