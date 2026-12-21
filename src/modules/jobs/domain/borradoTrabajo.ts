// src/modules/jobs/domain/borradoTrabajo.ts — SCRUM-2007 (1.ª mitad) · ELIMINAR UN TRABAJO VACÍO
//
// Decisión del fundador D3-A (SCRUM-2006 c.23354): se borra DE VERDAD solo un trabajo VACÍO; uno con
// documentos se archiva (2.ª mitad, con el ALTER `jobs.archived_at`). Solo el jefe (`requireRole('admin')`,
// en la ruta).
//
// ── QUÉ ES «VACÍO» — LISTA CERRADA, medida sobre `prisma/schema.prisma` ─────────────────────────────
// Un trabajo NO está vacío si tiene CUALQUIERA de estas cosas:
//   ① presupuesto — `Job.quoteId` (el original) o un `Quote.jobId` (los adicionales, SCRUM-195);
//   ② parte       — `ParteTrabajo.jobId` (los fichajes, `ParteTramo`, cuelgan del parte: van con él);
//   ③ albarán     — `Albaran.jobId`;
//   ④ gasto ligado — `Expense.jobId` (SCRUM-1898). NO se desvincula: es un apunte del profesional que
//                    puede estar valorado en una factura (`valoradoEn`), y tocarlo para poder borrar es
//                    editar contabilidad por la puerta de atrás;
//   ⑤ cobro       — `Job.totalCobrado > 0`. Todo cobro llega por un presupuesto (①), así que esto es el
//                    cinturón: la columna vive en la fila que tenemos bajo cerrojo;
//   ⑥ factura     — `Invoice` NO tiene columna hacia el trabajo: llega por ① (`Invoice.quoteId`), ②
//                    (`ParteTrabajo.invoiceId`), ③ (`Albaran.invoiceId`) o ④ (el gasto facturado). Las
//                    cuatro ya bloquean, así que una factura no entra nunca por aquí (regla 29).
// Lo que SE VA con el trabajo: sus fotos (`Attachment` con `entityType: 'job'`, T4 «con sus fotos») y sus
// asignados (`JobAssignee`, por la cascada de su FK). Lo que SE QUEDA: el registro de auditoría (las filas
// de `trabajo_creado` y la nueva de `trabajo_eliminado`), que es el rastro de que existió.
//
// ── EL CERROJO, Y LO QUE NO CUBRE (medido, no supuesto) ──────────────────────────────────────────────
// `SELECT … FOR UPDATE` sobre la fila del trabajo, con el comercio en el WHERE, y TODOS los recuentos
// DESPUÉS del cerrojo (otra sentencia, otra foto en READ COMMITTED): lo que otro confirmó mientras
// esperábamos se ve, y gana el 409. Lo que escribe la FILA del trabajo (PATCH, asignar, la FK de
// `JobAssignee`) espera a que soltemos y luego no la encuentra.
// ⚠️ Los hijos (parte, albarán, gasto, presupuesto, foto) NO tienen FK hacia `jobs`. Desde SCRUM-2013 sus
// creadores toman `FOR KEY SHARE` sobre el trabajo en su transacción (`cerrojoDelTrabajo.ts`), que choca con
// nuestro `FOR UPDATE`: o confirmaron antes y los contamos, o esperan y luego no encuentran el trabajo.
// La excepción, por la regla 40: el adicional de `convertir-en-factura` (boca de emisión) no lo toma. No abre
// la carrera: cuelga de `albaran.jobId`, y ese albarán ya es hijo de este trabajo (aquí: 409). Detalle en
// docs/master/SCRUM-2013.md.
//
// El servidor contesta un CÓDIGO y el texto FIRMADO T5 (SCRUM-2006 c.23354); la pantalla es de S2/S4.
import { Prisma } from '@prisma/client';
import { prisma } from '../../../core/db/prisma';
import { recordAuditOrThrow, type AuditClient } from '../../system/audit.service';

export const ERROR_TRABAJO_CON_DOCUMENTOS = 'trabajo_con_documentos';
/**
 * T5, firmado por el fundador (SCRUM-2006 c.23354, D6). SCRUM-2007c: sin «Puedes archivarlo.», porque archivar
 * aún no existe y el 409 ofrecía una acción imposible. Firmado por el orquestador con la delegación general
 * (SCRUM-1656) en SCRUM-2007 c.23846, 21-dic-2026. La frase vuelve cuando exista archivar, con su propio cambio.
 */
export const COPY_TRABAJO_CON_DOCUMENTOS = 'Este trabajo ya tiene documentos y no se puede eliminar.';

/** Qué documento lo frena. Viaja en el 409 para que la pantalla (y quien depure) sepa por qué. */
export type DocumentoQueFrena = 'presupuesto' | 'parte' | 'albaran' | 'gasto' | 'cobro';

export type ResultadoBorradoTrabajo =
  | { resultado: 'borrado'; fotos: number }
  | { resultado: 'no_existe' }
  | { resultado: 'con_documentos'; documentos: DocumentoQueFrena[] };

/**
 * Lo mínimo de un cliente de Prisma que necesita `eliminarTrabajoVacio`. Existe para que la mitad
 * DETERMINISTA del test pueda pasarle una `tx` de mentira (las mutaciones sobre los casos con banco
 * salen CIEGAS en la pasada limpia del meta-guard, #3544). En producción va siempre el `prisma` de la app.
 */
export type ClienteDeBorradoTrabajo = Pick<typeof prisma, '$transaction'>;

export async function eliminarTrabajoVacio(
  merchantId: number,
  id: number,
  teamMemberId: number | null,
  cliente: ClienteDeBorradoTrabajo = prisma,
): Promise<ResultadoBorradoTrabajo> {
  return cliente.$transaction(async (tx) => {
    // ① El cerrojo, con el dueño en el WHERE (regla 2): de otro comercio es «no existe».
    const filas = await tx.$queryRaw<{ id: number }[]>(
      Prisma.sql`SELECT "id" FROM "jobs" WHERE "id" = ${id} AND "merchant_id" = ${merchantId} FOR UPDATE`,
    );
    if (filas.length === 0) return { resultado: 'no_existe' };

    // ② La fila, leída DESPUÉS del cerrojo.
    const job = await tx.job.findFirst({ where: { id, merchantId }, select: { quoteId: true, totalCobrado: true } });
    if (!job) return { resultado: 'no_existe' };

    // ③ Los hijos. Se cuentan SIN filtrar por comercio A PROPÓSITO (como `eliminarPresupuesto`): ninguno
    //    tiene FK, y una fila que apuntara aquí desde otro comercio también quedaría huérfana. Filtrar
    //    solo puede hacer que se borre MÁS; sin filtro, a lo sumo se niega de más.
    const [adicionales, partes, albaranes, gastos] = await Promise.all([
      tx.quote.count({ where: { jobId: id } }),
      tx.parteTrabajo.count({ where: { jobId: id } }),
      tx.albaran.count({ where: { jobId: id } }),
      tx.expense.count({ where: { jobId: id } }),
    ]);
    const documentos: DocumentoQueFrena[] = [];
    if (job.quoteId != null || adicionales > 0) documentos.push('presupuesto');
    if (partes > 0) documentos.push('parte');
    if (albaranes > 0) documentos.push('albaran');
    if (gastos > 0) documentos.push('gasto');
    if (new Prisma.Decimal(job.totalCobrado ?? 0).gt(0)) documentos.push('cobro');
    if (documentos.length > 0) return { resultado: 'con_documentos', documentos };

    // ④ Vacío: sus fotos primero (T4 «con sus fotos»), con el comercio. Sin esto quedarían bytes en
    //    `attachments` apuntando a un trabajo que ya no existe, y nada protestaría (no hay FK).
    const fotos = await tx.attachment.deleteMany({ where: { merchantId, entityType: 'job', entityId: id } });

    // ⑤ El trabajo. Los asignados caen por la cascada de su FK.
    const r = await tx.job.deleteMany({ where: { id, merchantId } });
    if (r.count !== 1) return { resultado: 'no_existe' };

    // ⑥ El rastro, DENTRO de la transacción: o constan el borrado y su registro, o ninguno.
    await recordAuditOrThrow(
      { merchantId, teamMemberId, action: 'trabajo_eliminado', entityType: 'job', entityId: id, meta: { fotos: fotos.count } },
      tx as unknown as AuditClient,
    );
    return { resultado: 'borrado', fotos: fotos.count };
  });
}
