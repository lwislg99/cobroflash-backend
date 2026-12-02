// src/modules/system/numeroDeCliente.ts — SCRUM-1906
//
// El número que VE el profesional en su lista de clientes: 1, 2, 3… POR MERCHANT. Hasta hoy se
// pintaba el `id` global de la tabla, que hacía parecer global la numeración y delataba el volumen de
// la plataforma (el mismo defecto que SCRUM-592 quitó a los presupuestos con `quoteNumber`).
//
// ── POR QUÉ UN CONTADOR Y NO `ROW_NUMBER()` AL LEER ─────────────────────────────────────────────
// Los clientes se BORRAN de verdad (`desvincularYBorrar`). Numerar en la consulta correría todos los
// números de detrás de un borrado: el «cliente 12» que el profesional apuntó en papel pasaría a ser
// otro. Con el contador, un número borrado no vuelve.
//
// ── POR QUÉ `{ increment: 1 }` BASTA AQUÍ (y en los presupuestos dejó de bastar) ───────────────
// `quoteNumber.service.ts` necesita cerrojo porque su serie se REINICIA cada año: lee el año y
// decide. Este contador sólo sube, así que es un UPDATE atómico: el bloqueo de la fila del merchant
// serializa a quien compite hasta el final de la transacción, sin read-then-write. La red, por si
// alguien escribe un camino que no pase por aquí, es `@@unique([merchantId, numero])`.
import type { Prisma } from '@prisma/client';

/**
 * Reserva el siguiente número de cliente del merchant y avanza el contador.
 *
 * DEBE llamarse dentro de la MISMA transacción que crea el cliente: si el `create` falla, la reserva
 * se deshace con él y la serie no deja huecos por ese fallo.
 */
export async function reservarNumeroDeCliente(tx: Prisma.TransactionClient, merchantId: number): Promise<number> {
  const m = await tx.merchant.update({
    where: { id: merchantId },
    data: { nextCustomerNumber: { increment: 1 } },
    select: { nextCustomerNumber: true },
  });
  return m.nextCustomerNumber - 1;
}
