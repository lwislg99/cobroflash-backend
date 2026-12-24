// src/modules/quotes/domain/billingPlanView.ts — SCRUM-34
// Vista del plan de cobro para los serializers de quote-detail y job-detail.
// PURO y testeable: reutiliza resolveBillingPlan (SCRUM-27) SIN tocarlo. `nextStage` usa la
// MISMA regla de CONTEO que las rutas de cobro (plan[emittedCount]) → el label de la UI nunca
// diverge de lo que emitiría el endpoint.
//
// SCRUM-141: el IMPORTE de cada tramo también deja de divergir. Desde que el total de una
// factura se DERIVA de sus líneas (ver invoiceLines.service.ts), calcularlo aquí con
// `distributeStageAmounts` prometería al usuario hasta 2 céntimos de diferencia con lo que
// acabará en su factura. Con las líneas del presupuesto disponibles se usa la MISMA función que
// la emisión (`stageAmountsFromLines`); sin ellas se mantiene el reparto aritmético de SCRUM-32
// como respaldo (presupuestos sin líneas guardadas).
import { resolveBillingPlan, distributeStageAmounts, type BillingStage } from './billingPlan';
import { stageAmountsFromLines, lineasParaFacturar } from '../../invoicing/domain/invoiceLines.service';

export interface BillingPlanStageView {
  index: number;
  label: string;      // interno en presets; el del pro en planes custom
  percent: number;    // fracción 0-1 (igual que BillingStage.percentage)
  amount: number;     // importe EXACTO del tramo (SCRUM-32: el último absorbe el resto)
  currency: string;
}

/** El importe de cada tramo del plan. SCRUM-2195: lo usa también quien coloca cada factura en su tramo. */
export function importesDelPlan(
  quote: { total: number | string | { toString(): string }; lines?: unknown; discountGlobalAmount: unknown },
  plan: BillingStage[],
): number[] {
  // SCRUM-887: las MISMAS líneas que factura la emisión, con el dto de línea ya aplicado.
  const quoteLines = Array.isArray(quote.lines) ? lineasParaFacturar(quote) : null;
  const aritmeticos = distributeStageAmounts(quote.total, plan);
  // SCRUM-141: EXACTAMENTE el mismo cálculo que la emisión (mismas líneas, mismos objetivos),
  // para que la UI no pueda prometer un importe distinto del que acabará en la factura.
  return quoteLines && quoteLines.length > 0
    ? stageAmountsFromLines(quoteLines, plan, aritmeticos)
    : aritmeticos;
}

export function buildBillingPlanView(
  quote: {
    customBillingPlan?: unknown;
    paymentTerms?: string | null;
    total: number | string | { toString(): string };
    currency: string;
    /** SCRUM-141: si vienen, el importe de cada tramo se deriva de ellas (lo que se emitirá). */
    lines?: unknown;
    /** SCRUM-887: obligatorio — sin él no se sabe si el `dto` de línea entra en la factura. */
    discountGlobalAmount: unknown;
  },
  /** Cuántas facturas valen o, si alguna dejó de valer, qué tramos ocupan (`tramosDelPlan`, SCRUM-2195). */
  emittedCount: number | readonly number[]
): {
  billingPlan: BillingPlanStageView[];
  nextStage: BillingPlanStageView | null;
  pendingStagesCount: number;
  hasCustomPlan: boolean;
} {
  const plan = resolveBillingPlan(quote);
  const amounts = importesDelPlan(quote, plan);
  const billingPlan = plan.map((s, i) => ({
    index: s.index,
    label: s.label,
    percent: s.percentage,
    amount: amounts[i],
    currency: quote.currency,
  }));
  const ocupado = typeof emittedCount === 'object'
    ? (i: number) => emittedCount.includes(i)
    : (i: number) => i < Math.max(0, Number(emittedCount) || 0);
  const libres = billingPlan.filter((_, i) => !ocupado(i));
  return {
    billingPlan,
    nextStage: libres[0] ?? null, // el mismo tramo que emitirán las rutas (`tramoQueToca`)
    pendingStagesCount: libres.length,
    hasCustomPlan: Array.isArray((quote as any).customBillingPlan) && (quote as any).customBillingPlan.length > 0,
  };
}
