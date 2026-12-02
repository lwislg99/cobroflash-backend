// src/modules/quotes/domain/borradoPresupuesto.ts — SCRUM-1897 · ELIMINAR UN PRESUPUESTO
//
// Un presupuesto NO es documento fiscal: se puede borrar. Lo que cuelga de él decide cómo:
//
//   · Factura hija → NO se borra (`presupuesto_facturado`). La factura JAMÁS se toca (regla 29).
//   · Gastos imputados (`Expense.quoteId`) y planes de mantenimiento (`MaintenancePlan.quoteId`)
//     se DESVINCULAN: son del profesional y sobreviven al presupuesto.
//   · Asignados (`QuoteAssignee`): se van por la cascada de su FK.
//
// ── 🔴 POR QUÉ EL CERROJO NO ES ADORNO ──────────────────────────────────────────────────────────
// La FK de `invoices.quoteId` es `ON DELETE SET NULL` (la acción por defecto de Prisma para una
// relación opcional). Mirar «¿tiene factura?» y luego borrar deja una ventana: una factura emitida
// entre las dos cosas NO frena el DELETE — la base le pondría `quoteId = NULL` en silencio, que es
// editar una factura emitida. Con `FOR UPDATE` sobre la fila del presupuesto:
//   · si la factura entra DESPUÉS del cerrojo, su INSERT espera (la FK pide `KEY SHARE` sobre la
//     fila) y, al soltarse, el presupuesto ya no existe: el INSERT falla y nada se toca;
//   · si entra ANTES, el cerrojo espera a que confirme, y la cuenta que viene detrás (otra sentencia,
//     otra foto en READ COMMITTED) la ve: 409.
//
// El servidor contesta CÓDIGOS, nunca frases (regla 39): la confirmación de pantalla es de S2.
import { Prisma } from '@prisma/client';
import { prisma } from '../../../core/db/prisma';

export const ERROR_PRESUPUESTO_FACTURADO = 'presupuesto_facturado';

export type ResultadoBorrado = 'borrado' | 'no_existe' | 'facturado';

export async function eliminarPresupuesto(merchantId: number, id: number): Promise<ResultadoBorrado> {
  return prisma.$transaction(async (tx) => {
    // ① El cerrojo, con el dueño en el WHERE (regla 2): de otro comercio es «no existe».
    const filas = await tx.$queryRaw<{ id: number }[]>(
      Prisma.sql`SELECT "id" FROM "quotes" WHERE "id" = ${id} AND "merchantId" = ${merchantId} FOR UPDATE`,
    );
    if (filas.length === 0) return 'no_existe';

    // ② Con factura hija no se borra. Se cuenta sin filtrar por comercio A PROPÓSITO: la FK no lo
    //    filtra, y una factura que apuntara aquí desde otro comercio también quedaría tocada.
    const facturas = await tx.invoice.count({ where: { quoteId: id } });
    if (facturas > 0) return 'facturado';

    // ③ Desvincular lo que es del profesional. `MaintenancePlan.quoteId` no tiene FK: sin esta línea
    //    quedaría apuntando a un id que ya no existe, y nada protestaría. `Expense.quoteId` sí la
    //    tiene (SET NULL), pero se dice aquí para no depender de una acción que nadie eligió.
    await tx.maintenancePlan.updateMany({ where: { merchantId, quoteId: id }, data: { quoteId: null } });
    await tx.expense.updateMany({ where: { merchantId, quoteId: id }, data: { quoteId: null } });

    // ④ Y sólo entonces borrar. Los asignados caen por su cascada.
    const r = await tx.quote.deleteMany({ where: { id, merchantId } });
    return r.count === 1 ? 'borrado' : 'no_existe';
  });
}
