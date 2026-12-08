// src/modules/system/domain/importadorClientes/ejecutar.ts — SCRUM-1905
//
// EJECUTAR UN PLAN: crea los clientes `importar` y devuelve un recuento que CUADRA con la entrada.
//
// ── CADA ALTA, EN SU PROPIA TRANSACCIÓN, Y DENTRO DE ELLA, EN ESTE ORDEN ─────────────────────────
//   1. `pg_advisory_xact_lock(IMPORTADOR_LOCK_NS, merchantId)`: dos «ejecutar» del mismo merchant a
//      la vez (doble clic, dos pestañas) se ponen en fila. Sin cerrojo, los dos leerían «no existe»
//      y crearían el mismo cliente dos veces.
//   2. ¿Existe ya? Por la LLAVE DE IDEMPOTENCIA aprobada (teléfono/móvil en sus formas buscables
//      —cruzadas entre los dos campos—, correo sin mayúsculas o NIF; sin ninguno, nombre+dirección
//      o nombre+CP), SIEMPRE dentro del merchant (regla 2). Si existe: `ignorada · ya_existe`.
//   3. `reservarNumeroDeCliente` (SCRUM-1906) y `create` con ese `numero`: la misma transacción, así
//      que un fallo no deja hueco en la serie.
//
// Una alta que falla se RECHAZA con `error_al_guardar` y no tumba las demás: las que ya entraron,
// entraron, y el recuento lo dice. Repetir el MISMO plan no duplica: lo creado sale `ya_existe`.

import type { Prisma } from '@prisma/client';
import type { Plan, ClienteImportable } from './motor';
import { formasBuscables } from '../identificadoresDuplicados';
import { reservarNumeroDeCliente } from '../../numeroDeCliente';
import { generatePortalToken } from '../../customerAdmin';
import { randomUUID } from 'node:crypto';

/** Espacio de nombres del cerrojo (los demás: 1748-1753). */
const IMPORTADOR_LOCK_NS = 1754;

export type EstadoEjecucion = 'creada' | 'rechazada' | 'ignorada';
export type FilaEjecutada = { fila: number; estado: EstadoEjecucion; motivo: string | null; clienteId?: number };
export type ResultadoEjecucion = {
  recuento: { entrada: number; creadas: number; rechazadas: number; ignoradas: number };
  porMotivo: Record<string, number>;
  filas: FilaEjecutada[];
  /** SCRUM-1941 · el lote de esta ejecución (`customers.import_lote`); `null` si no creó ninguno. */
  lote: string | null;
};

/**
 * Lo único que se pide de la base: abrir una transacción. En producción es `prisma`; un banco
 * inyecta un `$transaction` que entrega su propio doble de la transacción.
 */
export type BaseDeDatos = { $transaction: <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) => Promise<T> };

const sinMayusculas = (v: string) => ({ equals: v, mode: 'insensitive' as const });

/** Las condiciones `OR` de la llave para buscar un cliente ya guardado. */
function condicionesDeLlave(c: ClienteImportable): Record<string, unknown>[] {
  const or: Record<string, unknown>[] = [];
  const formas = new Set<string>();
  for (const t of [c.mobile, c.phone]) if (t) for (const f of formasBuscables(t)) formas.add(f);
  for (const f of formas) or.push({ phone: f }, { mobile: f });
  if (c.email) or.push({ email: sinMayusculas(c.email) });
  if (c.taxId) or.push({ taxId: sinMayusculas(c.taxId) });
  if (or.length === 0) {
    if (c.billingAddress) or.push({ name: sinMayusculas(c.name), billingAddress: sinMayusculas(c.billingAddress) });
    if (c.billingPostalCode) or.push({ name: sinMayusculas(c.name), billingPostalCode: c.billingPostalCode });
  }
  return or;
}

/**
 * EL CAMINO ÚNICO DE ALTA DE LOS IMPORTADORES (el nuevo y el `/import` viejo): cerrojo del merchant,
 * ¿existe ya por la llave?, número por empresa y `create`, todo en UNA transacción. Devuelve el id
 * creado, o `null` si ya existía. Con `or` vacío no busca (el `/import` viejo lo permite).
 */
export async function altaConNumero(
  db: BaseDeDatos, merchantId: number, or: Record<string, unknown>[], data: Record<string, unknown>,
): Promise<{ id: number } | null> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${IMPORTADOR_LOCK_NS}::int, ${merchantId}::int)`;
    if (or.length) {
      const existe = await tx.customer.findFirst({ where: { merchantId, OR: or as Prisma.CustomerWhereInput[] }, select: { id: true } });
      if (existe) return null;
    }
    const numero = await reservarNumeroDeCliente(tx, merchantId);
    // Como el alta real (`createCustomer`): número por empresa Y enlace de portal (SCRUM-767).
    return tx.customer.create({ data: { ...(data as Omit<Prisma.CustomerUncheckedCreateInput, 'merchantId'>), merchantId, numero, portalToken: generatePortalToken() }, select: { id: true } });
  });
}

export async function ejecutarImportacion(merchantId: number, plan: Plan, db: BaseDeDatos): Promise<ResultadoEjecucion> {
  const filas: FilaEjecutada[] = [];
  // SCRUM-1941 · UN lote por ejecución, en cada alta: «Deshacer esta importación» borra los de ESTE lote.
  const lote = randomUUID();
  for (const f of plan.filas) {
    if (f.estado !== 'importar' || !f.cliente) {
      filas.push({ fila: f.fila, estado: f.estado === 'rechazada' ? 'rechazada' : 'ignorada', motivo: f.motivo });
      continue;
    }
    const or = condicionesDeLlave(f.cliente);
    // El motor no deja pasar una fila sin llave; si alguna llegara, no se crea a ciegas.
    if (or.length === 0) { filas.push({ fila: f.fila, estado: 'rechazada', motivo: 'sin_llave' }); continue; }
    try {
      const r = await altaConNumero(db, merchantId, or, { ...f.cliente, importLote: lote });
      filas.push(r
        ? { fila: f.fila, estado: 'creada', motivo: null, clienteId: r.id }
        : { fila: f.fila, estado: 'ignorada', motivo: 'ya_existe' });
    } catch (e) {
      // Sin datos del cliente en el log: solo la fila y el error.
      console.error(`[importador SCRUM-1905] fila ${f.fila}:`, (e as Error)?.message ?? e);
      filas.push({ fila: f.fila, estado: 'rechazada', motivo: 'error_al_guardar' });
    }
  }

  const n = (e: EstadoEjecucion) => filas.filter((x) => x.estado === e).length;
  const recuento = { entrada: plan.recuento.entrada, creadas: n('creada'), rechazadas: n('rechazada'), ignoradas: n('ignorada') };
  if (filas.length !== recuento.entrada || recuento.creadas + recuento.rechazadas + recuento.ignoradas !== recuento.entrada) {
    throw new Error('recuento_descuadrado: la ejecución no cuadra con la entrada');
  }
  const porMotivo: Record<string, number> = {};
  for (const x of filas) if (x.motivo) porMotivo[x.motivo] = (porMotivo[x.motivo] ?? 0) + 1;
  return { recuento, porMotivo, filas, lote: recuento.creadas > 0 ? lote : null };
}
