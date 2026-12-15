// src/modules/jobs/domain/cerrojoDelTrabajo.ts — SCRUM-2013 · LA CARRERA BORRAR-CONTRA-CREAR
//
// `DELETE /admin/jobs/:id` (SCRUM-2007, `borradoTrabajo.ts`) toma `FOR UPDATE` sobre la fila del trabajo y
// cuenta sus hijos DESPUÉS. Los hijos (parte, albarán, gasto, presupuesto adicional, foto) NO tienen FK hacia
// `jobs`, así que su INSERT no espera a nadie: uno que confirme entre aquellos recuentos y aquel COMMIT queda
// apuntando a un trabajo que ya no existe.
//
// Este cerrojo lo toma cada CREADOR de hijo, dentro de SU transacción y ANTES de escribir:
//   · `FOR KEY SHARE` choca con `FOR UPDATE` (y con nada más que toque la CLAVE). Dos creadores a la vez no se
//     esperan entre sí, y un PATCH del trabajo (que toma `FOR NO KEY UPDATE`) tampoco los frena.
//   · Si el creador llega primero, el borrado espera; al soltarse cuenta otra vez (READ COMMITTED, otra
//     sentencia) y ve el hijo → 409.
//   · Si el borrado llega primero, el creador espera; al soltarse la fila ya no está y el SELECT devuelve
//     CERO filas → `TrabajoDesaparecidoError`, la transacción se deshace y la ruta contesta su «no existe» de
//     siempre. Por eso se COMPRUEBA la cuenta: un cerrojo cuyo resultado no se mira no frena nada.
//
// Con el comercio en el WHERE (regla 2): un trabajo de otro comercio es, también aquí, «no existe».
//
// ⚠️ Quién NO lo toma, dicho aquí: el adicional que nace en `POST /admin/albaranes/:id/convertir-en-factura`
// es una boca de emisión (llama a `emitInvoice`) y no se toca (regla 40). No abre la carrera: cuelga de
// `albaran.jobId`, y ese albarán ya es hijo del trabajo, así que el borrado contesta 409. Tampoco lo toman
// los que HEREDAN el trabajo de un origen que ya es su hijo (duplicar un albarán, revisar un presupuesto).
// La lista cerrada, en `tests/scrum2013-borrar-contra-crear-determinista.test.mjs`.
import { Prisma } from '@prisma/client';

/** Lo único que necesita: una transacción abierta que admita SQL crudo. */
export type TxConCerrojo = Pick<Prisma.TransactionClient, '$queryRaw'>;

/** El trabajo no existe (o no es de este comercio) cuando el creador consigue su cerrojo. */
export class TrabajoDesaparecidoError extends Error {
  constructor(public readonly jobId: number) {
    super(`trabajo ${jobId} no existe al tomar su cerrojo`);
    this.name = 'TrabajoDesaparecidoError';
  }
}

/**
 * `SELECT … FOR KEY SHARE` sobre ESTE trabajo y con su comercio. Lanza `TrabajoDesaparecidoError` si no hay
 * fila: quien la llame lo traduce a su propio «no existe», sin texto nuevo.
 */
export async function bloquearTrabajoParaHijo(tx: TxConCerrojo, jobId: number, merchantId: number): Promise<void> {
  const filas = await tx.$queryRaw<{ id: number }[]>(
    Prisma.sql`SELECT "id" FROM "jobs" WHERE "id" = ${jobId} AND "merchant_id" = ${merchantId} FOR KEY SHARE`,
  );
  if (filas.length !== 1) throw new TrabajoDesaparecidoError(jobId);
}
