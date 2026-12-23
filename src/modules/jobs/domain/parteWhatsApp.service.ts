// src/modules/jobs/domain/parteWhatsApp.service.ts — SCRUM-1688
//
// LA COPIA DEL PARTE FIRMADO, AL CLIENTE, POR WHATSAPP. Decisión del fundador (SCRUM-1688 c.24118).
//
// La llama la ruta de la firma del CLIENTE, después de guardarla. «Una sola vez por parte» no necesita
// columna: esa ruta escribe con `where: { firmadoAt: null }`, así que una sola petición gana la ranura y
// sólo ésa llega aquí; el reintento y la segunda petición salen antes, con 409. La firma del técnico no
// manda nada: la copia es del documento que ha firmado el cliente.
//
// Plantilla `albaran_firmado_es`, que ya dice «parte de trabajo»: ni plantilla ni texto nuevos. Dentro de la
// ventana de 24 h va el PDF como documento, sin gastarla.
//
// NUNCA lanza y nunca toca el parte: la firma ya está hecha. Lo que no sale teniendo a quién mandarlo deja
// su fila `failed` en WA-0b, que es donde la ficha del cliente enseña sus mensajes.
import { prisma } from '../../../core/db/prisma';
import { canalDeWhatsApp } from '../../../core/contacto/canalDeWhatsApp';
import { decidirCorte } from '../../../core/envios/puertaDeEnvio';
import { zonaDeLaFranja } from '../../../core/envios/zonaDeLaFranja';
import { sendWhatsAppDocument, sendWhatsAppTemplate, uploadWhatsAppMedia } from '../../../integrations/whatsapp';
import { buildAlbaranFirmado } from '../../../integrations/whatsappTemplates';
import { isQuietHours } from '../../maintenance/domain/maintenance.service'; // la franja de J6
import { isServiceWindowOpen, recordWaMessage } from '../../messaging/domain/whatsappLog.service';

export type ParteFirmadoSendResult = { ok: true; via: 'documento' | 'plantilla' } | { ok: false; reason: string };

/** Lo que se lee del parte ya firmado. */
export interface ParteFirmado {
  id: number;
  merchantId: number;
  jobId: number | null;
  customerId: number | null;
  numero: string;
  obra: string | null;
  firmadoAt: Date | null;
}

const fallo = (reason?: string): ParteFirmadoSendResult => ({ ok: false, reason: reason ?? 'whatsapp_send_failed' });

export async function sendParteFirmadoWhatsApp(p: {
  merchantId: number;
  parte: ParteFirmado;
  /** El MISMO PDF que descarga el profesional. Se pide sólo si el envío va a salir. */
  pdf: () => Promise<Buffer>;
  ahora?: Date;
}): Promise<ParteFirmadoSendResult> {
  const { merchantId, parte } = p;
  try {
    if (parte.merchantId !== merchantId) return fallo('parte_de_otro_negocio');
    if (!parte.firmadoAt) return fallo('parte_sin_firma_del_cliente');

    const job = parte.jobId == null ? null : await prisma.job.findFirst({
      where: { id: parte.jobId, merchantId },
      select: { customerId: true, titulo: true },
    });
    const customerId = parte.customerId ?? job?.customerId ?? null;
    const customer = customerId === null ? null : await prisma.customer.findFirst({
      where: { id: customerId, merchantId },
      select: { id: true, name: true, phone: true, mobile: true },
    });
    const to = canalDeWhatsApp(customer);
    if (!customer || !to) return fallo('customer_missing_phone');

    const log = { customerId: customer.id, relatedType: 'parte' as const, relatedId: parte.id };
    // Lo que no llega a los senders (que apuntan lo suyo) se apunta aquí, con su motivo y a coste 0.
    const noSale = async (motivo: string): Promise<ParteFirmadoSendResult> => {
      await recordWaMessage({ merchantId, toPhone: to, type: 'template', status: 'failed', error: motivo, costEstimate: 0, ...log });
      return fallo(motivo);
    };

    // El PDF nombra al cliente del parte. Si su trabajo dice otro, no se le manda a ninguno.
    if (job && parte.customerId != null && job.customerId !== parte.customerId) return await noSale('cliente_no_coincide');

    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantId },
      select: { country: true, flags: true, timezone: true },
    });
    // La puerta de envíos ANTES de preparar el adjunto (SCRUM-1915), y la franja de J6: 9-21 del negocio.
    // Una firma hecha sin cobertura puede subir de noche.
    const corte = decidirCorte(merchant, customer.id);
    if (corte) return await noSale(corte);
    if (isQuietHours(p.ahora ?? new Date(), zonaDeLaFranja(merchant))) return await noSale('fuera_de_franja');

    const filename = `${parte.numero}.pdf`;
    let buffer: Buffer;
    try {
      buffer = await p.pdf();
    } catch (e: any) {
      console.error(`[SCRUM-1688] parte ${parte.id}: el PDF no se pudo generar:`, e?.message || e);
      return await noSale('pdf_no_generado');
    }
    // El PDF sólo se sirve con sesión: a Meta va subido (`media_id`), nunca como enlace.
    const mediaId = await uploadWhatsAppMedia({ buffer, filename, mime: 'application/pdf' });
    if (!mediaId) return await noSale('media_upload_failed');

    if (await isServiceWindowOpen(merchantId, customer.id)) {
      const enVentana: any = await sendWhatsAppDocument({ to, mediaId, filename, merchantId, log });
      if (enVentana.ok) return { ok: true, via: 'documento' };
      // A la plantilla sólo se cae si consta que el documento NO salió: sin respuesta, pudo salir, y serían dos.
      if (enVentana.desenlace !== 'rechazado' && enVentana.desenlace !== 'no_enviado') return fallo(enVentana.reason);
    }

    const msg = buildAlbaranFirmado({
      customerName: (customer.name || '').trim() || 'cliente',
      albaranNumber: parte.numero,
      obra: (job?.titulo || '').trim() || (parte.obra || '').trim() || 'tu trabajo', // J7 rechaza una variable vacía
      mediaId,
      filename,
    });
    const r: any = await sendWhatsAppTemplate({ to, merchantId, ...msg, log });
    return r?.ok ? { ok: true, via: 'plantilla' } : fallo(r?.reason);
  } catch (e: any) {
    console.error(`[SCRUM-1688] el parte ${parte.id} no se ha podido mandar por WhatsApp:`, e?.message || e);
    return fallo();
  }
}
