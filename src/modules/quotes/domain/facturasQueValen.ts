// src/modules/quotes/domain/facturasQueValen.ts — SCRUM-2195
//
// QUÉ FACTURAS DE UN PRESUPUESTO SIGUEN VALIENDO, y qué tramo de su plan toca facturar.
//
// «que al anular o rectificar entera una factura se pueda volver a facturar lo mismo» (fundador,
// 24-dic-2026). Hasta aquí todas las puertas CONTABAN las facturas del presupuesto (`plan[n]`), y una
// anulada o una rectificada entera —más su rectificativa— ocupaban un tramo para siempre.
//
// LA REGLA VIVE AQUÍ Y SOLO AQUÍ: la usan las puertas que emiten, la edición del plan y las pantallas.
//   · Una ANULADA no vale.
//   · Una RECTIFICADA ENTERA no vale, ni su R1, estuviera o no cobrada (SCRUM-1656 c.24903). Qué es «entera»
//     lo decide `rectificadaEntera.ts` (SCRUM-2190); aquí se recibe la respuesta, no se copia.
//   · Todo lo demás vale: una R1 PARCIAL y su original siguen contando como contaban. No libera nada.
//
// Funciones PURAS: lo que hay que leer de la base lo lee `facturasQueValen.repo.ts`.
//
// ⛔ SOLO LECTURA. La factura vieja, su registro, su PDF y su número no se tocan (regla 29).
// 🔴 FALLA CERRADO: ante una factura sin estado, o una R1 que no se sabe si es entera, cuenta.
import { resolveBillingPlan, type BillingStage } from './billingPlan';
import { importesDelPlan } from './billingPlanView';

/** Lo que la regla necesita de cada factura. Solo `status` y `id` deciden si vale; el resto, su tramo. */
export interface FacturaDelPlan {
  id: number;
  merchantId?: number;
  status?: string | null;
  type?: string | null;
  rectifiesId?: number | null;
  total?: unknown;
  stageLabel?: string | null;
}

/** El `select` de `FacturaDelPlan`, para que nadie lo escriba a mano y se deje una columna. */
export const SELECT_FACTURA_DEL_PLAN = {
  id: true, merchantId: true, status: true, type: true, rectifiesId: true, total: true, stageLabel: true,
} as const;

type PresupuestoConPlan = Parameters<typeof resolveBillingPlan>[0] & {
  total?: unknown;
  lines?: unknown;
  discountGlobalAmount?: unknown;
};

const NINGUNA: ReadonlySet<number> = new Set();

/** Las que siguen valiendo, en el orden recibido. `rectificadas`: ids de las originales rectificadas enteras. */
export function facturasQueValen<T extends Partial<FacturaDelPlan>>(
  facturas: readonly T[] | null | undefined,
  rectificadas: ReadonlySet<number> = NINGUNA,
): T[] {
  return (facturas ?? []).filter((f) => {
    if (f.status === 'annulled') return false;
    if (f.id != null && rectificadas.has(f.id)) return false;
    return !(f.type === 'R1' && f.rectifiesId != null && rectificadas.has(f.rectifiesId));
  });
}

export interface TramosDelPlan {
  /** Índices del plan que ya tienen una factura que vale, ascendentes. */
  ocupados: number[];
  /** El primer tramo libre, o `null` si no queda ninguno (o el plan está vacío). */
  siguiente: number | null;
  /** Los que quedan por facturar, ascendentes. */
  libres: number[];
}

const centimos = (v: unknown): number => Math.round(Number(v) * 100);

/**
 * QUÉ TRAMO TIENE CADA FACTURA. La base no lo guarda (`stageLabel` solo existe en los planes a medida).
 *
 * Si todas valen, es el recuento de siempre: la n-ésima factura es el n-ésimo tramo. Si alguna dejó de
 * valer, contar ya no basta —anulado el anticipo y vivo el resto, «una emitida» señalaría el resto otra
 * vez—, así que cada una se coloca por lo que ES (su etiqueta y su importe) y, si no casa con ninguno,
 * por el puesto en que se emitió. Ninguna se queda sin tramo mientras los haya: nunca salen más libres
 * de los que corresponden a las que valen.
 */
export function tramosDelPlan(
  quote: PresupuestoConPlan,
  facturas: readonly FacturaDelPlan[] | null | undefined,
  rectificadas: ReadonlySet<number> = NINGUNA,
  plan: BillingStage[] = resolveBillingPlan(quote),
): TramosDelPlan {
  const todas = facturas ?? [];
  const valen = facturasQueValen(todas, rectificadas);
  const ocupados = new Set<number>();

  if (valen.length === todas.length) {
    for (let i = 0; i < Math.min(valen.length, plan.length); i++) ocupados.add(i);
  } else if (valen.length > 0 && plan.length > 0) {
    const importes = importesDelPlan(quote as Parameters<typeof importesDelPlan>[0], plan).map(centimos);
    const aMedida = Array.isArray((quote as any)?.customBillingPlan) && (quote as any).customBillingPlan.length > 0;
    // El puesto en que se emitió, sin contar las rectificativas: no son ningún tramo.
    const puesto = new Map([...todas].filter((f) => f.type !== 'R1').sort((a, b) => a.id - b.id).map((f, i) => [f.id, i]));
    const libre = (i: number) => i >= 0 && i < plan.length && !ocupados.has(i);
    const preferido = (candidatos: number[], f: FacturaDelPlan) =>
      candidatos.includes(puesto.get(f.id) ?? -1) ? puesto.get(f.id)! : candidatos[0];

    let porColocar = [...valen].sort((a, b) => a.id - b.id);
    // Primero el importe exacto; luego con 2 céntimos de margen, los del redondeo del reparto.
    for (const margen of [0, 2]) {
      porColocar = porColocar.filter((f) => {
        const candidatos = plan.map((_, i) => i).filter((i) => libre(i)
          && Math.abs(centimos(f.total) - importes[i]) <= margen
          && (!aMedida || String(f.stageLabel ?? '').trim() === plan[i].label.trim()));
        if (candidatos.length === 0) return true;
        ocupados.add(preferido(candidatos, f));
        return false;
      });
    }
    for (const f of porColocar) {
      const libres = plan.map((_, i) => i).filter(libre);
      if (libres.length > 0) ocupados.add(preferido(libres, f));
    }
  }

  const libres = plan.map((_, i) => i).filter((i) => !ocupados.has(i));
  return { ocupados: [...ocupados].sort((a, b) => a - b), siguiente: libres[0] ?? null, libres };
}
