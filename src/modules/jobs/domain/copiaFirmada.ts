// src/modules/jobs/domain/copiaFirmada.ts — SCRUM-1762bu
//
// ¿LE LLEGÓ AL CLIENTE SU COPIA DEL ALBARÁN FIRMADO? Hermano de `entregaParaFirmar.ts` (SCRUM-49b): aquí también sólo se LEE.
//
// La firma en remoto manda la copia sola y tira el resultado (`albaranPublic.routes.ts`): si no salió, el profesional no se
// enteraba. El dato ya estaba en `whatsapp_messages`; esto lo lleva a la ficha.
import { prisma } from '../../../core/db/prisma';
import { WA_TEMPLATES } from '../../../integrations/whatsappTemplates';

export type CopiaFirmada = {
  /**
   * `salio`: alguna copia salió, aunque un reenvío posterior fallara: el cliente ya la tiene.
   * `fallo`: ninguna salió y la última falló. `sin_rastro`: no hay fila que lo diga (cliente sin teléfono, o aún en vuelo).
   * `no_se_pudo_leer`: la lectura falló. No es «no hay nada»: la ficha lo dice.
   */
  estado: 'salio' | 'fallo' | 'sin_rastro' | 'no_se_pudo_leer';
  /** Sólo con `fallo`. `tope_del_cliente`: ese día ya había recibido el máximo de mensajes (J6). */
  motivo: 'tope_del_cliente' | 'otro' | null;
};

/** Cómo acabó la copia firmada de un albarán. `null` si no está firmado: todavía no hay copia que mandar. Nunca lanza. */
export async function leerCopiaFirmada(
  merchantId: number,
  albaran: { id: number; estado: string },
): Promise<CopiaFirmada | null> {
  if (albaran.estado !== 'firmado') return null;
  try {
    const salio = await prisma.whatsAppMessage.findFirst({
      where: {
        merchantId, relatedType: 'albaran', relatedId: albaran.id, templateName: WA_TEMPLATES.albaranFirmado,
        status: { in: ['sent', 'delivered', 'read'] },
      },
      select: { id: true },
    });
    if (salio) return { estado: 'salio', motivo: null };
    const ultima = await prisma.whatsAppMessage.findFirst({
      where: {
        merchantId, relatedType: 'albaran', relatedId: albaran.id,
        // La puerta de envíos (SCRUM-1915) corta ANTES de elegir plantilla y deja su fila sin nombre. La del envío «para
        // firmar» es `service`; la de la copia, `template` (`envioCortado`, `albaranWhatsApp.service.ts`).
        OR: [{ templateName: WA_TEMPLATES.albaranFirmado }, { templateName: null, type: 'template' }],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { status: true, error: true },
    });
    if (ultima?.status !== 'failed') return { estado: 'sin_rastro', motivo: null };
    return { estado: 'fallo', motivo: ultima.error === 'customer_daily_cap' ? 'tope_del_cliente' : 'otro' };
  } catch (err: any) {
    console.error('[SCRUM-1762bu] leerCopiaFirmada:', err?.message || err);
    return { estado: 'no_se_pudo_leer', motivo: null };
  }
}
