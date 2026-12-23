// src/modules/jobs/domain/archivadoTrabajo.ts — SCRUM-2127 · ARCHIVAR UN TRABAJO
//
// D3-A del fundador (SCRUM-2006 c.23354; diseño, SCRUM-2007 c.23350): solo se borra un trabajo VACÍO
// (`borradoTrabajo.ts`); el que tiene papeles se archiva. Archivar es quitarlo de la LISTA, NO un estado:
// `Job.archivedAt` (NULL = no archivado). Se escribe esa fecha y nada más: ni el estado, ni la cita, ni el
// dinero, ni ningún documento (regla 29). Por eso vale en cualquier estado y con factura emitida.
//
// SOLO la lista (`GET /admin/jobs`) lo filtra. «Por cobrar», las métricas, el historial del cliente, los
// gastos y los albaranes lo siguen contando: un trabajo archivado con dinero pendiente se sigue debiendo.
import { prisma } from '../../../core/db/prisma';
import { recordAuditOrThrow, type AuditAction, type AuditClient } from '../../system/audit.service';

export type ResultadoArchivado =
  | { resultado: 'hecho'; archivedAt: Date | null }
  | { resultado: 'no_existe' };

/** Lo mínimo de Prisma que se necesita, para que la mitad determinista del test pase una `tx` de mentira. */
export type ClienteDeArchivado = Pick<typeof prisma, '$transaction'>;

/**
 * El filtro de la lista por `?archivados=`. Solo `1` pide los archivados; cualquier otra cosa, los que NO lo
 * están. Devuelve `null` y no `undefined`: en un `where` de Prisma, `undefined` es «sin filtro».
 */
export function filtroDeArchivados(pedido: unknown): { not: null } | null {
  return pedido === '1' ? { not: null } : null;
}

/** Archivar dos veces no mueve la fecha ni duplica el rastro. */
export function archivarTrabajo(
  merchantId: number, id: number, teamMemberId: number | null, cliente: ClienteDeArchivado = prisma,
): Promise<ResultadoArchivado> {
  const archivedAt = new Date();
  return cliente.$transaction(async (tx) => {
    const r = await tx.job.updateMany({
      where: { id, merchantId, archivedAt: null },
      data: { archivedAt },
    });
    if (r.count === 0) return comoEsta(tx, merchantId, id);
    await apuntar(tx, 'trabajo_archivado', merchantId, id, teamMemberId);
    return { resultado: 'hecho', archivedAt };
  });
}

/** Desarchivar uno que no lo está no escribe nada. */
export function desarchivarTrabajo(
  merchantId: number, id: number, teamMemberId: number | null, cliente: ClienteDeArchivado = prisma,
): Promise<ResultadoArchivado> {
  return cliente.$transaction(async (tx) => {
    const r = await tx.job.updateMany({
      where: { id, merchantId, archivedAt: { not: null } },
      data: { archivedAt: null },
    });
    if (r.count === 0) return comoEsta(tx, merchantId, id);
    await apuntar(tx, 'trabajo_desarchivado', merchantId, id, teamMemberId);
    return { resultado: 'hecho', archivedAt: null };
  });
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** No se escribió nada: o ya estaba así, o no existe, o es de otro comercio (no se distingue cuál). */
async function comoEsta(tx: Tx, merchantId: number, id: number): Promise<ResultadoArchivado> {
  const job = await tx.job.findFirst({ where: { id, merchantId }, select: { archivedAt: true } });
  return job ? { resultado: 'hecho', archivedAt: job.archivedAt } : { resultado: 'no_existe' };
}

/** El rastro, DENTRO de la transacción: o constan el cambio y quién lo hizo, o ninguno. */
async function apuntar(tx: Tx, action: AuditAction, merchantId: number, id: number, teamMemberId: number | null) {
  await recordAuditOrThrow({ merchantId, teamMemberId, action, entityType: 'job', entityId: id }, tx as unknown as AuditClient);
}
