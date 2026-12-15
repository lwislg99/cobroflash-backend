// src/modules/system/domain/apunteDeImportacion.ts — SCRUM-2050 (parte A)
//
// El rastro de una importación: quién, cuándo, de qué y con qué resultado. UNA fila por importación.
// ⛔ `meta` se arma campo a campo: el resultado de ejecutar trae también las filas, y ahí hay datos de
// clientes. Aquí solo entran la huella del fichero, las cifras y el lote.
import type { Request } from 'express';
import { recordAudit, requestIp } from '../audit.service';

export type LoImportado = 'customer' | 'product' | 'provider';
type Resultado = {
  recuento: { entrada: number; creadas: number; rechazadas: number; ignoradas: number };
  lote?: string | null;
};

/**
 * No lanza NUNCA, tampoco al montar la fila: la importación ya está hecha, y contestar «error» por el
 * apunte haría que la persona la repitiera.
 */
export function apuntarImportacion(req: Request, deQue: LoImportado, huella: string, r: Resultado): void {
  try {
    const { entrada, creadas, rechazadas, ignoradas } = r.recuento;
    recordAudit({
      merchantId: req.merchantId,
      teamMemberId: req.teamMemberId ?? null,
      action: 'importacion_ejecutada',
      entityType: deQue,
      meta: { huella, entrada, creadas, rechazadas, ignoradas, lote: r.lote ?? null },
      ip: requestIp(req),
    });
  } catch (e) {
    console.error(`[audit] no se pudo apuntar la importación (${deQue}, merchant ${req.merchantId}):`, (e as Error)?.message ?? e);
  }
}
