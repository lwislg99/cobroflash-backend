// src/modules/expenses/domain/gastosYaFacturados.ts — SCRUM-2018 (S1) · la SEGUNDA barrera contra cobrar un gasto dos veces
//
// SCRUM-2017 arregló la pantalla: el panel «+ Gastos de este trabajo» ya no ofrece un gasto con `invoiceId`. Pero una
// línea con `gastoId` de un gasto YA FACTURADO podía llegar al servidor por otro camino (una pestaña vieja, un presupuesto
// guardado antes de facturar el gasto, una llamada directa), y el servidor la guardaba y la emitía. Esto es la barrera del
// servidor, en DOS puertas:
//   · al EMITIR: `crearFacturaEmitida` (el único `invoice.create` de `src/`, por donde nacen las 13 bocas del censo
//     `tests/_bocas-de-emision.mjs`) llama a `exigirGastosSinFacturar` dentro de la tx y ANTES del INSERT: si lanza, la tx
//     se deshace entera y el número no se consume. Las R1 quedan fuera: copian A PROPÓSITO las líneas de la factura que
//     rectifican, y esa factura es justo la que facturó el gasto.
//   · al GUARDAR: `POST /quote/create`, el único sitio del servidor que guarda líneas que manda el cliente (no hay
//     borradores de factura en el servidor; las revisiones copian las de su origen y las para la puerta de emisión).
//
// «Facturado» es `Expense.invoiceId` no nulo: lo que escribe la factura del trabajo (`facturaDelTrabajo.ts`) y lo mismo
// que mira la pantalla de SCRUM-2017. El `gastoId` de una línea se lee con `gastoIdDeLaLinea`, la MISMA regla con la que
// «valorado en» lee los presupuestos: número entero, o su texto en dígitos.
//
// Regla 2: solo cuentan los gastos de ESTE comercio. El id de un gasto ajeno en una línea no bloquea ni se delata.
// Sin `gastoId` en ninguna línea: CERO consultas (la reserva de número no gana viajes, SCRUM-728).
import { gastoIdDeLaLinea } from './accesoAlGasto';

/** Código único del rechazo. Se ramifica por CÓDIGO, nunca por el texto (SCRUM-151). */
export const ERROR_GASTO_YA_FACTURADO = 'gasto_ya_facturado';

/**
 * Lo que lee el profesional cuando GUARDA un presupuesto con un gasto ya facturado (`POST /quote/create`).
 * Al emitir no se usa: allí el rechazo va sin `message`, como lo acordado para las bocas de admin.
 */
// APROBADO por el orquestador por delegación del fundador el 15-dic-2026 (SCRUM-2018 comentario 23670; delegación registrada en SCRUM-1656)
export const COPY_GUARDAR_GASTO_YA_FACTURADO =
  'No se puede guardar: este gasto ya está facturado. Quítalo del presupuesto para no cobrarlo dos veces.';

class GastoYaFacturadoError extends Error {
  constructor(public readonly gastoIds: number[]) {
    super(`gastos ya facturados: ${gastoIds.join(', ')}`);
    this.name = 'GastoYaFacturadoError';
  }
}

export function esErrorGastoYaFacturado(e: unknown): e is GastoYaFacturadoError {
  return e instanceof GastoYaFacturadoError;
}

/**
 * Los `gastoId` de una o varias listas de líneas (las `lines` de una factura o de un presupuesto, o las de cada
 * `tiers[]`), sin repetir y en orden. Lo que no es una lista no aporta nada.
 */
function gastoIdsDeLasLineas(...listas: unknown[]): number[] {
  const ids = new Set<number>();
  for (const lista of listas) {
    if (!Array.isArray(lista)) continue;
    for (const linea of lista) {
      const id = gastoIdDeLaLinea(linea);
      if (id !== null) ids.add(id);
    }
  }
  return [...ids].sort((a, b) => a - b);
}

/** Lo mínimo que se necesita de la base: el cliente de Prisma o el `tx` de una transacción. */
export interface LectorDeGastos {
  expense: { findMany(args: { where: Record<string, unknown>; select: { id: true }; orderBy: { id: 'asc' } }): Promise<{ id: number }[]> };
}

/** De esos ids, los gastos de ESTE comercio que ya tienen factura. */
async function gastosYaFacturados(db: LectorDeGastos, merchantId: number, gastoIds: number[]): Promise<number[]> {
  if (gastoIds.length === 0) return [];
  const filas = await db.expense.findMany({
    where: { merchantId, id: { in: gastoIds }, invoiceId: { not: null } }, // regla 2
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  return filas.map((f) => f.id);
}

/** Lanza `GastoYaFacturadoError` si alguna línea lleva un gasto de este comercio que ya está facturado. */
export async function exigirGastosSinFacturar(db: LectorDeGastos, merchantId: number, ...listas: unknown[]): Promise<void> {
  const ya = await gastosYaFacturados(db, merchantId, gastoIdsDeLasLineas(...listas));
  if (ya.length) throw new GastoYaFacturadoError(ya);
}
