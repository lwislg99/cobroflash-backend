// src/core/envios/silencio.ts — SCRUM-1915 ②
//
// SILENCIAR A UN CLIENTE: el jefe decide que a este cliente no le sale nada (WhatsApp ni correo,
// humano ni automático) hasta que lo quite. Lo corta `puertaDeEnvio.ts`; aquí solo se escribe y se lee.
//
// DÓNDE SE GUARDA (diseño firmado, SCRUM-1656 c.23150, uso nº38): SIN ALTER, en `merchants.flags`
// bajo la clave `CLIENTES_SILENCIADOS: [{ id, desde }]`. No es un flag (no es booleano y
// `isFlagEnabled` no lo lee).
//
// 🔴 SE ESCRIBE SOLO ESA CLAVE, Y DE UNA VEZ: `jsonb_set` en UNA sentencia. Leer los flags, tocarlos en
//    Node y escribirlos enteros pisaría un flag que otro cambiara entre medias (el botón de emergencia
//    incluido). La lista nunca se reescribe desde fuera de la base.
//
// ⚠️ COSTE DECLARADO: la fusión de clientes (J2, `fusionClientes.ts`) NO arrastra el silencio del
//    absorbido al que queda. Va en docs/master/SCRUM-1915.md para la fila de J2.
//
// Distinto de la BAJA (`waOptOut`, la pide el propio cliente, J3): las dos puertas se comprueban.
import { CLAVE_DE_SILENCIADOS, silenciadosDe, type Silenciado } from './puertaDeEnvio';

/** El cliente mínimo de base. Se inyecta para poder probarlo sin Postgres. */
export interface BaseDelSilencio {
  customer: { findFirst: (args: any) => Promise<{ id: number } | null> };
  merchant: { findUnique: (args: any) => Promise<{ flags: unknown } | null> };
  $executeRaw: (trozos: TemplateStringsArray, ...valores: unknown[]) => Promise<number>;
}

export type EstadoDeSilencio =
  | { ok: true; silenciado: boolean; desde: string | null }
  | { ok: false; motivo: 'not_found' | 'no_comprobable' };

/** ¿El cliente es de ESTE merchant? (regla 2: nada se lee ni se escribe de otro). */
async function esDelMerchant(db: BaseDelSilencio, merchantId: number, customerId: number): Promise<boolean> {
  const c = await db.customer.findFirst({ where: { id: customerId, merchantId }, select: { id: true } });
  return !!c;
}

/** Lo que dice HOY la lista, leído de la base. Ilegible → `no_comprobable` (no «no silenciado»). */
export async function estadoDeSilencio(db: BaseDelSilencio, merchantId: number, customerId: number): Promise<EstadoDeSilencio> {
  if (!Number.isInteger(customerId) || customerId <= 0) return { ok: false, motivo: 'not_found' };
  if (!(await esDelMerchant(db, merchantId, customerId))) return { ok: false, motivo: 'not_found' };
  const m = await db.merchant.findUnique({ where: { id: merchantId }, select: { flags: true } });
  if (!m) return { ok: false, motivo: 'no_comprobable' };
  const lista: Silenciado[] | null = silenciadosDe(m.flags);
  if (lista === null) return { ok: false, motivo: 'no_comprobable' };
  const fila = lista.find((s) => s.id === customerId);
  return { ok: true, silenciado: !!fila, desde: fila?.desde || null };
}

/**
 * Silencia al cliente. Idempotente: si ya estaba, no se toca (y su `desde` se conserva).
 * `flags` SQL NULL o `null` JSON cuentan como `{}`; cualquier otra forma ilegible hace fallar la
 * sentencia, que es lo correcto: no se «arregla» en silencio una columna que no se entiende.
 */
export async function silenciarCliente(
  db: BaseDelSilencio, merchantId: number, customerId: number, ahora: Date = new Date(),
): Promise<EstadoDeSilencio> {
  if (!Number.isInteger(customerId) || customerId <= 0) return { ok: false, motivo: 'not_found' };
  if (!(await esDelMerchant(db, merchantId, customerId))) return { ok: false, motivo: 'not_found' };
  const desde = ahora.toISOString();
  const idTexto = String(customerId);
  await db.$executeRaw`
    UPDATE merchants
       SET flags = jsonb_set(
             CASE WHEN flags IS NULL OR jsonb_typeof(flags) = 'null' THEN '{}'::jsonb ELSE flags END,
             ${[CLAVE_DE_SILENCIADOS]}::text[],
             COALESCE(flags -> ${CLAVE_DE_SILENCIADOS}::text, '[]'::jsonb)
               || jsonb_build_array(jsonb_build_object('id', ${customerId}::int, 'desde', ${desde}::text)),
             true)
     WHERE id = ${merchantId}::int
       AND NOT EXISTS (
             SELECT 1 FROM jsonb_array_elements(COALESCE(flags -> ${CLAVE_DE_SILENCIADOS}::text, '[]'::jsonb)) e
              WHERE e ->> 'id' = ${idTexto}::text)`;
  return estadoDeSilencio(db, merchantId, customerId);
}

/** Quita el silencio. Idempotente: si no estaba, no cambia nada. */
export async function quitarSilencio(db: BaseDelSilencio, merchantId: number, customerId: number): Promise<EstadoDeSilencio> {
  if (!Number.isInteger(customerId) || customerId <= 0) return { ok: false, motivo: 'not_found' };
  if (!(await esDelMerchant(db, merchantId, customerId))) return { ok: false, motivo: 'not_found' };
  const idTexto = String(customerId);
  await db.$executeRaw`
    UPDATE merchants
       SET flags = jsonb_set(
             flags,
             ${[CLAVE_DE_SILENCIADOS]}::text[],
             (SELECT COALESCE(jsonb_agg(e), '[]'::jsonb)
                FROM jsonb_array_elements(flags -> ${CLAVE_DE_SILENCIADOS}::text) e
               WHERE (e ->> 'id') IS DISTINCT FROM ${idTexto}::text),
             false)
     WHERE id = ${merchantId}::int
       AND jsonb_typeof(flags -> ${CLAVE_DE_SILENCIADOS}::text) = 'array'`;
  return estadoDeSilencio(db, merchantId, customerId);
}
