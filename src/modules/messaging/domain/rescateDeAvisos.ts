// src/modules/messaging/domain/rescateDeAvisos.ts — SCRUM-2049
//
// EL AVISO AL PROFESIONAL QUE META ACEPTA Y LUEGO NO ENTREGA
//
// `notifyMerchantAlert` manda primero un texto (gratis, sólo llega con la ventana de 24 h abierta) y,
// si Meta lo RECHAZA AL MOMENTO, cae a la plantilla `merchant_alert_es`. Pero Meta documenta que un
// error puede volver en la respuesta, por el webhook, o por los dos. Si el 131047 («ventana cerrada»)
// vuelve por el webhook, el texto contó como enviado, la plantilla no salía y el aviso se perdía.
//
// Aquí se guarda, por el identificador del mensaje, cómo repetir ESE aviso con su plantilla. Cuando el
// webhook dice que falló por ventana cerrada se usa, UNA vez. No es un envío nuevo (regla 28): es el
// plan B que `notifyMerchantAlert` ya tenía, con los mismos guards y el mismo tope (30 al día).
//
// ⚠️ LÍMITE: vive en memoria. Si el servidor se reinicia entre el envío y el webhook (segundos), ese
// aviso se pierde como antes. Guardarlo en la base pediría una columna (esquema, regla 40).

/** «Re-engagement message»: han pasado más de 24 h desde el último mensaje de esa persona. */
const VENTANA_CERRADA = '131047:'; // el webhook escribe el error como `<código>: <título>`

const CADUCA_MS = 60 * 60 * 1000; // el estado de Meta llega en segundos; una hora es de sobra
const MAXIMO = 500; // cota de memoria: al pasarse, se olvida el más antiguo

const pendientes = new Map<string, { hasta: number; repetir: () => Promise<unknown> }>();

/** Apunta cómo repetir este aviso si Meta dice más tarde que no llegó. */
export function apuntarRescate(waMessageId: string | null | undefined, repetir: () => Promise<unknown>): void {
  if (!waMessageId) return;
  const ahora = Date.now();
  for (const [id, p] of pendientes) if (p.hasta <= ahora) pendientes.delete(id);
  while (pendientes.size >= MAXIMO) pendientes.delete(pendientes.keys().next().value as string);
  pendientes.set(waMessageId, { hasta: ahora + CADUCA_MS, repetir });
}

/**
 * Un estado del webhook de Meta. Sólo actúa si ese mensaje está apuntado y falló por ventana cerrada.
 * Se quita ANTES de repetir: Meta puede entregar el mismo estado dos veces y el aviso sale una.
 */
export async function rescatarSiVentanaCerrada(waMessageId: string, status: string, error?: string | null): Promise<void> {
  const p = pendientes.get(waMessageId);
  if (!p || status !== 'failed') return;
  pendientes.delete(waMessageId);
  if (p.hasta <= Date.now() || !(error ?? '').startsWith(VENTANA_CERRADA)) return;
  try {
    await p.repetir();
  } catch (err: any) {
    console.error('[rescate de avisos] no se pudo repetir el aviso:', err?.message || err);
  }
}
