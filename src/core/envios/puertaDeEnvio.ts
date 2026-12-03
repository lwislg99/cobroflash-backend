// src/core/envios/puertaDeEnvio.ts — SCRUM-1915
//
// LA PUERTA DE LOS ENVÍOS AL CLIENTE FINAL: una pregunta, una respuesta, y falla CERRADA.
//
//   ¿Puede salir hoy un envío de este merchant hacia este cliente?
//
// Contesta `null` (sí) o el MOTIVO del corte. Dos puertas, y se comprueban LAS DOS:
//   ① `OUTBOUND_TO_CUSTOMERS_ENABLED` (Parte P; fila firmada por delegación, SCRUM-1656 c.23102,
//      uso nº26): el botón de emergencia del merchant. Precedencia merchant > env (`isFlagEnabled`).
//   ② `CLIENTES_SILENCIADOS` en `merchants.flags` (diseño firmado, SCRUM-1656 c.23150, uso nº38):
//      el jefe silencia a UN cliente. Es distinto de la BAJA (el opt-out que pide el propio cliente,
//      J3, que sigue en `whatsapp.ts`): esto lo decide el MERCHANT.
//
// 🔴 FALLA CERRADA. «No pude mirar» no es «está encendido» (LA FAMILIA, SCRUM-1262): si la base no
//    contesta, si el merchant no aparece o si la lista de silenciados no se puede leer, el motivo es
//    `puerta_no_comprobable` y el envío NO sale. Mismo trato que `baja_no_comprobable`: fuera de
//    `SEND_FAILURE_MESSAGES`, así que cada camino cae en su error genérico de siempre, sin texto nuevo.
//
// ⚠️ NO CORTA lo que no va al cliente final (avisos al merchant, magic-link, equipo): no se llama
//    desde allí, y así lo dice la fila P.
//
// ⚠️ DÓNDE SE LLAMA HOY (carril S): `sendQuote.service`, `reminder.service`, `albaranWhatsApp.service`
//    (las dos vías) y `email.service` (factura y presupuesto por correo). El sumidero `whatsapp.ts` y
//    las vías del equipo J quedan DECLARADOS en `docs/master/SCRUM-1915.md`: llaman a esta misma
//    función en su rama.
import { prisma } from '../db/prisma';
import { isFlagEnabled } from '../flags';
import { recordWaMessage, type WaRelatedType } from '../../modules/messaging/domain/whatsappLog.service';

export const FLAG_DEL_BOTON = 'OUTBOUND_TO_CUSTOMERS_ENABLED' as const;
export const CLAVE_DE_SILENCIADOS = 'CLIENTES_SILENCIADOS' as const;

export type MotivoDeCorte = 'envios_apagados' | 'cliente_silenciado' | 'puerta_no_comprobable';

/**
 * El merchant que la puerta necesita. `flags` es OBLIGATORIO en el tipo a propósito: un llamador que
 * ya leyó el merchant sin pedir `flags` no compila, en vez de pasar un merchant «sin flags» que se
 * leería como «todo encendido».
 */
export interface MerchantDeLaPuerta {
  country?: string | null;
  flags: unknown;
}

export interface Silenciado { id: number; desde: string }

/**
 * La lista de silenciados de `merchants.flags`. `[]` si la clave no está (nadie silenciado);
 * `null` si está y NO se puede leer — y `null` corta (falla cerrada).
 */
export function silenciadosDe(flags: unknown): Silenciado[] | null {
  if (flags === null || flags === undefined) return [];
  if (typeof flags !== 'object' || Array.isArray(flags)) return null;
  const crudo = (flags as Record<string, unknown>)[CLAVE_DE_SILENCIADOS];
  if (crudo === undefined || crudo === null) return [];
  if (!Array.isArray(crudo)) return null;
  const lista: Silenciado[] = [];
  for (const e of crudo) {
    const id = (e as { id?: unknown } | null)?.id;
    if (!Number.isInteger(id)) return null;
    const desde = (e as { desde?: unknown }).desde;
    lista.push({ id: id as number, desde: typeof desde === 'string' ? desde : '' });
  }
  return lista;
}

/** La decisión, pura: sin base. La usan los llamadores que ya tienen el merchant leído. */
export function decidirCorte(
  merchant: MerchantDeLaPuerta | null | undefined,
  customerId: number | null | undefined,
): MotivoDeCorte | null {
  if (!merchant) return 'puerta_no_comprobable';
  const flags = merchant.flags;
  if (flags !== null && flags !== undefined && (typeof flags !== 'object' || Array.isArray(flags))) {
    return 'puerta_no_comprobable';
  }
  // ① el botón de emergencia (precedencia merchant > env > default ON).
  if (!isFlagEnabled(FLAG_DEL_BOTON, { merchant: { country: merchant.country ?? null, flags } })) {
    return 'envios_apagados';
  }
  // ② el silencio de UN cliente.
  const silenciados = silenciadosDe(flags);
  if (silenciados === null) return 'puerta_no_comprobable';
  if (customerId != null && silenciados.some((s) => s.id === customerId)) return 'cliente_silenciado';
  return null;
}

/** El cliente mínimo que hace falta para leer el merchant. Se inyecta para poder probarlo. */
export interface BaseDeLaPuerta {
  merchant: { findUnique: (args: any) => Promise<any> };
}

/**
 * La puerta entera. Con `merchant` (ya leído por el llamador, CON `flags`) no toca la base; sin él,
 * lo lee. Cualquier fallo de lectura → `puerta_no_comprobable`.
 */
export async function corteDeEnvioACliente(
  p: { merchantId: number; customerId?: number | null; merchant?: MerchantDeLaPuerta | null },
  db: BaseDeLaPuerta = prisma,
): Promise<MotivoDeCorte | null> {
  let merchant = p.merchant;
  if (merchant === undefined) {
    try {
      merchant = await db.merchant.findUnique({ where: { id: p.merchantId }, select: { country: true, flags: true } });
    } catch (e) {
      console.error(`[puertaDeEnvio] no se pudo leer el interruptor del merchant ${p.merchantId}; el envío NO sale:`,
        (e as Error)?.message || e);
      return 'puerta_no_comprobable';
    }
  }
  const motivo = decidirCorte(merchant, p.customerId);
  if (motivo) console.warn(`[puertaDeEnvio] envío al cliente ${p.customerId ?? '—'} del merchant ${p.merchantId} CORTADO: ${motivo}`);
  return motivo;
}

/**
 * La fila failed-con-motivo de un WhatsApp cortado (el patrón de la baja: `whatsapp.ts`, `logFailure`).
 * `costEstimate: 0` porque no salió nada. No lanza: `recordWaMessage` ya se traga su propio fallo.
 */
export async function registrarCorteDeWhatsApp(p: {
  merchantId: number;
  customerId?: number | null;
  to: string | null;
  motivo: MotivoDeCorte;
  type: 'template' | 'service';
  templateName?: string | null;
  relatedType?: WaRelatedType | null;
  relatedId?: number | null;
}): Promise<void> {
  await recordWaMessage({
    merchantId: p.merchantId,
    customerId: p.customerId ?? null,
    toPhone: p.to,
    type: p.type,
    templateName: p.templateName ?? null,
    status: 'failed',
    error: p.motivo,
    relatedType: p.relatedType ?? null,
    relatedId: p.relatedId ?? null,
    costEstimate: 0,
  });
}
