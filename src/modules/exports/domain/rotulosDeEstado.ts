// src/modules/exports/domain/rotulosDeEstado.ts — SCRUM-2180
//
// Lo que dice la columna «Estado» de los CSV de facturas, cobros, trabajos y presupuestos: lo mismo que la
// pantalla, no la clave guardada. ÚNICO sitio del servidor con estos rótulos para las descargas.
//
// Es una copia forzada: el panel es JavaScript suelto de navegador y el servidor no puede importarlo.
// `tests/scrum2180-estado-legible-en-los-csv.test.mjs` cae si un rótulo o una clave se separan de `api.js`.
// Aquí no se estrena ningún texto (regla 30): un estado nuevo entra primero en la pantalla.
//
// Se traduce el estado GUARDADO. Lo que la pantalla calcula aparte no es un estado y no se mezcla: «Cita pasada»
// (Trabajos) es una marca junto a la fecha, y la fecha ya sale en su columna.
type Rotulos = Readonly<Record<string, string>>;

/** `invoiceStatusMeta` (public/dashboard/js/api.js). */
export const ROTULOS_FACTURA: Rotulos = {
  paid: 'PAGADA', pending: 'PENDIENTE', expired: 'VENCIDA', annulled: 'ANULADA',
};

/** `quoteStatusMeta` (public/dashboard/js/api.js). */
export const ROTULOS_PRESUPUESTO: Rotulos = {
  draft: 'Borrador', sent: 'Enviado', accepted: 'Aceptado', rejected: 'Rechazado', expired: 'Caducado',
  pending_approval: 'Pendiente de aprobación', paid: 'Pagado', pending: 'Pendiente',
};

/** `jobStatusMeta` (public/dashboard/js/api.js). Los dos primeros se ven igual desde SCRUM-2010. */
export const ROTULOS_TRABAJO: Rotulos = {
  pendiente_agendar: 'Por hacer', agendado: 'Por hacer', en_curso: 'En curso', terminado: 'Terminado', cerrado: 'Cerrado',
};

/**
 * Un cobro no tiene píldora propia en el panel. `paid`, `pending` y `expired` llevan el rótulo con que la lista de
 * Presupuestos pinta el estado de SU COBRO (`quoteAdmin.ts` → `quoteStatusMeta`); `cancelled`, el de la ficha de la
 * factura (`invoiceDetailView.js`); `failed`, el del recibo (`receipt.routes.ts`).
 */
export const ROTULOS_COBRO: Rotulos = {
  paid: 'Pagado', pending: 'Pendiente', expired: 'Caducado', cancelled: 'Cobro cancelado', failed: 'Pago fallido',
};

/** El rótulo del estado guardado. Lo que no se conoce sale TAL CUAL: ni en blanco ni disfrazado de otro estado. */
export function rotuloDeEstado(rotulos: Rotulos, guardado: string): string {
  return (Object.prototype.hasOwnProperty.call(rotulos, guardado) ? rotulos[guardado] : undefined) ?? guardado;
}
