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

import type { Plan, ClienteImportable } from './motor';
import { formasBuscables } from '../identificadoresDuplicados';
import { reservarNumeroDeCliente } from '../../numeroDeCliente';

/** Espacio de nombres del cerrojo (los demás: 1748-1753). */
export const IMPORTADOR_LOCK_NS = 1754;

export type EstadoEjecucion = 'creada' | 'rechazada' | 'ignorada';
export type FilaEjecutada = { fila: number; estado: EstadoEjecucion; motivo: string | null; clienteId?: number };
export type ResultadoEjecucion = {
  recuento: { entrada: number; creadas: number; rechazadas: number; ignoradas: number };
  porMotivo: Record<string, number>;
  filas: FilaEjecutada[];
};

/** Lo mínimo de Prisma que hace falta: así un banco puede inyectar el suyo. */
type Tx = {
  $executeRaw: (...args: any[]) => Promise<unknown>;
  merchant: { update: (a: any) => Promise<{ nextCustomerNumber: number }> };
  customer: { findFirst: (a: any) => Promise<unknown>; create: (a: any) => Promise<{ id: number }> };
};
export type BaseDeDatos = { $transaction: <T>(fn: (tx: any) => Promise<T>) => Promise<T> };

const sinMayusculas = (v: string) => ({ equals: v, mode: 'insensitive' as const });

/** Las condiciones `OR` de la llave para buscar un cliente ya guardado. */
export function condicionesDeLlave(c: ClienteImportable): Record<string, unknown>[] {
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

export async function ejecutarImportacion(merchantId: number, plan: Plan, db: BaseDeDatos): Promise<ResultadoEjecucion> {
  const filas: FilaEjecutada[] = [];
  for (const f of plan.filas) {
    if (f.estado !== 'importar' || !f.cliente) {
      filas.push({ fila: f.fila, estado: f.estado === 'rechazada' ? 'rechazada' : 'ignorada', motivo: f.motivo });
      continue;
    }
    const cliente = f.cliente;
    const or = condicionesDeLlave(cliente);
    try {
      const r = await db.$transaction(async (tx: Tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${IMPORTADOR_LOCK_NS}::int, ${merchantId}::int)`;
        if (or.length === 0) return null; // el motor no deja pasar una fila sin llave; por si acaso
        const existe = await tx.customer.findFirst({ where: { merchantId, OR: or }, select: { id: true } });
        if (existe) return null;
        const numero = await reservarNumeroDeCliente(tx as any, merchantId);
        return tx.customer.create({ data: { ...cliente, merchantId, numero }, select: { id: true } });
      });
      filas.push(r
        ? { fila: f.fila, estado: 'creada', motivo: null, clienteId: r.id }
        : { fila: f.fila, estado: 'ignorada', motivo: or.length ? 'ya_existe' : 'sin_llave' });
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
  return { recuento, porMotivo, filas };
}
