// src/modules/system/domain/borradoEnBloque.ts — SCRUM-1941
//
// BORRAR CLIENTES EN BLOQUE y DESHACER UNA IMPORTACIÓN. Las dos cosas son la misma operación sobre
// dos listas distintas de clientes: la que marca el profesional en la tabla, o la del lote de una
// importación (`customers.import_lote`).
//
// ── NO HAY CRITERIO NUEVO ────────────────────────────────────────────────────────────────────────
// Qué impide borrar un cliente lo decide `contarLoQueSeBorra` (SCRUM-1868: facturas, presupuestos,
// trabajos, partes y mantenimientos), y el borrado lo hace `borrarClienteYSusDocumentos`, con sus
// sitios, equipos, historial, solicitudes y documentos. Aquí sólo se recorre la lista.
//
// ── UNA TRANSACCIÓN POR CLIENTE, A PROPÓSITO ─────────────────────────────────────────────────────
// Un cliente en uso no puede tumbar a los demás: el profesional pidió borrar los que se pueda y que
// se le diga cuáles no. Cada cliente cae entero o no cae (la transacción de `deleteCustomer`), y el
// resultado dice qué pasó con cada uno.
//
// El comercio va en TODAS las lecturas y escrituras (regla 2): un id de otro comercio sale como
// «no encontrado» y no se nombra. El servidor contesta CÓDIGOS (`motivos`), nunca frases (regla 39).

import { prisma } from '../../../core/db/prisma';
import { BorradoBloqueado, borrarClienteYSusDocumentos, contarLoQueSeBorra, type MotivoDeBloqueo } from '../customerAdmin';

/** El tope de una petición: el mismo que el alta masiva vieja. */
export const MAX_IDS_EN_BLOQUE = 500;

const LOTE_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type ClienteEnUso = { id: number; nombre: string; motivos: MotivoDeBloqueo[] };
export type PreviaEnBloque = { seBorran: Array<{ id: number; nombre: string }>; enUso: ClienteEnUso[]; noEncontrados: number };
export type ResultadoEnBloque = { borrados: number[]; enUso: ClienteEnUso[]; noEncontrados: number[] };

/** Lo que llega en `ids`, validado: enteros positivos que caben en la columna, sin repetir. `null` si no vale. */
export function idsValidos(crudo: unknown): number[] | null {
  if (!Array.isArray(crudo) || crudo.length === 0 || crudo.length > MAX_IDS_EN_BLOQUE) return null;
  if (!crudo.every((n) => Number.isInteger(n) && n > 0 && n <= 2147483647)) return null;
  return Array.from(new Set(crudo as number[]));
}

export function loteValido(crudo: unknown): crudo is string {
  return typeof crudo === 'string' && LOTE_RE.test(crudo);
}

/** Los ids de los clientes del lote, de ESTE comercio. Vacío si el lote no es suyo o ya no queda nadie. */
export async function idsDelLote(merchantId: number, lote: string): Promise<number[]> {
  const filas: Array<{ id: number }> = await prisma.customer.findMany({
    where: { merchantId, importLote: lote },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  return filas.map((f) => f.id);
}

/** La lectura previa: qué se borraría y qué no, y por qué. No escribe nada. */
export async function previaEnBloque(merchantId: number, ids: number[]): Promise<PreviaEnBloque> {
  const r: PreviaEnBloque = { seBorran: [], enUso: [], noEncontrados: 0 };
  for (const id of ids) {
    const c = await prisma.customer.findFirst({ where: { id, merchantId }, select: { id: true, name: true } });
    if (!c) { r.noEncontrados++; continue; }
    const { motivos } = await contarLoQueSeBorra(prisma as any, merchantId, id);
    if (motivos.length > 0) r.enUso.push({ id, nombre: c.name, motivos });
    else r.seBorran.push({ id, nombre: c.name });
  }
  return r;
}

/** Borra los que se pueda, cada uno en su transacción; los demás se quedan y se dicen. */
export async function borrarEnBloque(merchantId: number, ids: number[]): Promise<ResultadoEnBloque> {
  const r: ResultadoEnBloque = { borrados: [], enUso: [], noEncontrados: [] };
  for (const id of ids) {
    // El nombre se lee ANTES: después del borrado ya no está, y el bloqueo hay que decirlo con él.
    const c = await prisma.customer.findFirst({ where: { id, merchantId }, select: { id: true, name: true } });
    if (!c) { r.noEncontrados.push(id); continue; }
    try {
      const { count } = await prisma.$transaction((tx) => borrarClienteYSusDocumentos(tx as any, merchantId, id));
      if (count > 0) r.borrados.push(id);
      else r.noEncontrados.push(id); // otro lo borró entre la lectura y la transacción
    } catch (e) {
      if (e instanceof BorradoBloqueado) { r.enUso.push({ id, nombre: c.name, motivos: e.motivos }); continue; }
      throw e;
    }
  }
  return r;
}
