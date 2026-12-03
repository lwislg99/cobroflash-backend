// src/modules/quotes/domain/archivado.ts — SCRUM-1273 · ARCHIVAR UN PRESUPUESTO
//
// Archivar es quitarlo de la lista de Presupuestos, NO un estado: `Quote.archivedAt` (NULL = no
// archivado). No toca `status`, ni el sello, ni el documento; desarchivar es volver a NULL.
// Decisiones en SCRUM-1273: c.17511 (sólo borrador, rechazado o caducado) y c.19605 (contrato,
// texto del 409, y que una decisión del cliente lo desarchiva).
//
// 🔴 SCRUM-1917 · EL ARCHIVADO SE ENSANCHA. Es la salida firmada por el fundador para los presupuestos
// que no se pueden BORRAR (SCRUM-1897: aceptados, con factura o con cobro): ahora se archivan también
// los enviados, los pendientes de aprobación y los ACEPTADOS, tengan factura o cobro. Archivar sólo los
// quita de la lista: la factura y el cobro no se tocan (regla 29) — la ruta escribe `archivedAt` y nada
// más —, el enlace público (`/pay/quote/:token`) sigue vivo porque ningún lector público mira
// `archivedAt` (medido en `src/` el 3-dic-2026: sólo la lista lo filtra), y una decisión del cliente
// sobre uno archivado lo devuelve a la lista (c.19605). Plan aprobado y literal firmado en SCRUM-1656
// c.23122 (uso nº31 de la delegación).

/** Los estados de la fila en los que se puede archivar: los de la FSM de la Parte L (SCRUM-1917). */
const ESTADOS_ARCHIVABLES = ['draft', 'sent', 'pending_approval', 'accepted', 'rejected', 'expired'] as const;

export const ERROR_NO_ARCHIVABLE = 'no_archivable';
/** Firmado en SCRUM-1656 c.23122 (uso nº31, SCRUM-1917). Sustituye al T10 de SCRUM-1273 c.19605. */
export const COPY_NO_ARCHIVABLE = 'Este presupuesto no se puede archivar.';

/**
 * ¿Se puede archivar? Desde SCRUM-1917, cualquier estado de la FSM, con o sin cobro. Lo que queda
 * fuera es un valor que la FSM no conoce (`paid`, `invoiced` de filas viejas): mejor un 409 que
 * esconder algo que nadie ha mirado.
 */
export function puedeArchivarse(status: unknown): boolean {
  const s = typeof status === 'string' ? status.toLowerCase() : '';
  return (ESTADOS_ARCHIVABLES as readonly string[]).includes(s);
}
