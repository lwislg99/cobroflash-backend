// src/modules/jobs/domain/parteWhatsApp.service.ts — SCRUM-1688
//
// LA COPIA DEL PARTE FIRMADO, AL CLIENTE, POR WHATSAPP. La manda una PERSONA desde la ficha del parte, con
// la confirmación delante. Firmar un parte no manda nada (decisión del fundador del 23-dic-2026).
//
// Un parte no se manda dos veces al mismo teléfono, y no hace falta columna: lo dicen las filas de
// `whatsapp_messages`. Dos toques o dos pestañas se cierran con un cerrojo CORTO por parte: dentro van la
// pregunta y una fila `queued`; la conversación con Meta va fuera (como la reserva de plantillas, SCRUM-1513).
//
// Plantilla `albaran_firmado_es`, que ya dice «parte de trabajo»: ni plantilla ni texto nuevos hacia el
// cliente. Dentro de la ventana de 24 h va el PDF como documento, sin gastarla.
//
// Sin franja horaria: J6 (máster) la pide a los automatismos, y esto lo pulsa una persona.
import { prisma } from '../../../core/db/prisma';
import { canalDeWhatsApp } from '../../../core/contacto/canalDeWhatsApp';
import { corteDeEnvioACliente, registrarCorteDeWhatsApp } from '../../../core/envios/puertaDeEnvio';
import { sendWhatsAppDocument, sendWhatsAppTemplate, uploadWhatsAppMedia } from '../../../integrations/whatsapp';
import { buildAlbaranFirmado } from '../../../integrations/whatsappTemplates';
import { SEND_FAILURE_MESSAGES, type SendFailureReason } from '../../../lib/sendOutcome';
import { extractWaMessageId, isServiceWindowOpen } from '../../messaging/domain/whatsappLog.service';
import { fechaYHoraDeFirma } from './firmasDelParte';

/** El espacio del cerrojo es propio: 1748 a 1751 ya tienen dueño. */
const ENVIO_DEL_PARTE_LOCK_NS = 1752;
/** Lo que un envío sin resolver impide otro. Más de lo que tarda el peor envío (tres plazos de Meta). */
const SIN_CONFIRMAR_MS = 10 * 60 * 1000;

// APROBADO por el orquestador por delegación del fundador el 23-dic-2026 (SCRUM-1656 comentario 21978 · SCRUM-1688)
const SIN_CONFIRMAR = 'Este envío todavía no está confirmado. Espera unos minutos y vuelve a mirar.';
const SIN_WHATSAPP = 'Este cliente no tiene WhatsApp guardado.'; // el del albarán (SCRUM-47)

/** `status`: 4xx = no se intentó; 200 = se intentó y no salió (contrato de `lib/sendOutcome.ts`). */
export type ParteFirmadoSendResult =
  | { ok: true }
  | { ok: false; reason: string; message: string; status: number };

export interface ParteFirmado {
  id: number;
  merchantId: number;
  jobId: number | null;
  customerId: number | null;
  numero: string;
  obra: string | null;
  firmadoAt: Date | null;
}

const noSalio = (reason?: string): ParteFirmadoSendResult => {
  const r = (reason && reason in SEND_FAILURE_MESSAGES ? reason : 'whatsapp_send_failed') as SendFailureReason;
  return { ok: false, reason: r, message: SEND_FAILURE_MESSAGES[r], status: 200 };
};
const sinConfirmar = (): ParteFirmadoSendResult => ({ ok: false, reason: 'envio_sin_confirmar', message: SIN_CONFIRMAR, status: 409 });

/**
 * A quién va la copia. UNA función para lo que enseña la pregunta y para lo que se manda. `null` = no hay a
 * quién: sin cliente, o el parte y su trabajo dicen clientes distintos (el PDF nombra al del parte).
 */
async function destinatarioDelParte(merchantId: number, parte: ParteFirmado) {
  const job = parte.jobId == null ? null : await prisma.job.findFirst({
    where: { id: parte.jobId, merchantId },
    select: { customerId: true, titulo: true },
  });
  if (job && parte.customerId != null && job.customerId !== parte.customerId) return null;
  const customerId = parte.customerId ?? job?.customerId ?? null;
  const customer = customerId === null ? null : await prisma.customer.findFirst({
    where: { id: customerId, merchantId },
    select: { id: true, name: true, phone: true, mobile: true },
  });
  if (!customer) return null;
  return { customerId: customer.id, nombre: (customer.name || '').trim(), telefono: canalDeWhatsApp(customer), titulo: (job?.titulo || '').trim() };
}

/** Las filas de este parte a este teléfono. */
const deEsteParteA = (merchantId: number, parteId: number, toPhone: string) =>
  ({ merchantId, relatedType: 'parte', relatedId: parteId, toPhone });
/** …que constan como salidas: ni fallidas ni a medias. */
const SALIDO = { notIn: ['failed', 'queued'] };

export interface EnvioDelParteParaVer {
  nombre: string | null;
  telefono: string | null;
  /** Cuándo salió hacia ESE teléfono, en la zona del negocio. `null` = no ha salido, o Meta lo dio por fallido. */
  enviado: { fecha: string; hora: string } | null;
}

/** Lo que la ficha necesita para el botón, la pregunta y la constancia. `null` sin la firma del cliente. */
export async function envioDelParteParaVer(merchantId: number, parte: ParteFirmado, zona: string): Promise<EnvioDelParteParaVer | null> {
  if (!parte.firmadoAt) return null;
  const d = await destinatarioDelParte(merchantId, parte);
  if (!d?.telefono) return { nombre: d?.nombre || null, telefono: null, enviado: null };
  const fila = await prisma.whatsAppMessage.findFirst({
    where: { ...deEsteParteA(merchantId, parte.id, d.telefono), status: SALIDO },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  });
  return { nombre: d.nombre || null, telefono: d.telefono, enviado: fila ? fechaYHoraDeFirma(fila.createdAt, zona) : null };
}

/** Bajo el cerrojo del parte: ¿ya salió, está saliendo, o le toca a esta petición (`id` de su fila)? */
async function reservarEnvio(merchantId: number, parteId: number, customerId: number, to: string): Promise<'enviado' | 'sin_confirmar' | { id: number }> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ENVIO_DEL_PARTE_LOCK_NS}::int, ${parteId}::int)`;
    const filas = await tx.whatsAppMessage.findMany({
      where: { ...deEsteParteA(merchantId, parteId, to), status: { not: 'failed' } },
      select: { status: true, createdAt: true },
    });
    if (filas.some((f) => f.status !== 'queued')) return 'enviado' as const;
    if (filas.some((f) => Date.now() - f.createdAt.getTime() < SIN_CONFIRMAR_MS)) return 'sin_confirmar' as const;
    // `service` y a coste 0: esta fila no gasta el cupo de plantillas; la del envío la escribe el sender.
    return tx.whatsAppMessage.create({
      data: { merchantId, customerId, toPhone: to, type: 'service', status: 'queued', relatedType: 'parte', relatedId: parteId, costEstimate: 0 },
      select: { id: true },
    });
  });
}

const soltarReserva = (id: number) => prisma.whatsAppMessage.deleteMany({ where: { id, status: 'queued' } });

/**
 * El proveedor lo aceptó: la reserva sobra en cuanto consta la fila del sender, que se escribe sin esperarla. Si no
 * llega a constar, la constancia es la propia reserva, con el identificador del mensaje: sin ella, otra pestaña lo
 * mandaría otra vez, y sin él, el aviso de que no llegó no encontraría a quién apuntárselo.
 * Contesta si sigue constando como salido: `false` = ya han avisado de que no llegó (SCRUM-2202c).
 */
async function cerrarReservaEnviada(id: number, merchantId: number, parteId: number, to: string, waMessageId: string | null): Promise<boolean> {
  // La de ESTE envío nace después de la reserva. Un fallo sin identificador es un intento anterior que no salió.
  const suFila = async () => (await prisma.whatsAppMessage.findMany({
    where: { ...deEsteParteA(merchantId, parteId, to), status: { not: 'queued' } },
    select: { id: true, status: true, waMessageId: true },
  })).find((f) => f.id > id && (f.status !== 'failed' || f.waMessageId));

  let fila = await suFila();
  for (let i = 0; !fila && i < 10; i += 1) {
    await new Promise((r) => setTimeout(r, 100));
    fila = await suFila();
  }
  if (!fila) {
    try {
      await prisma.whatsAppMessage.update({ where: { id }, data: { status: 'sent', waMessageId } });
      return true;
    } catch (e) {
      // El identificador es único: si ya lo tiene otra, la fila del sender ha llegado mientras tanto.
      fila = await suFila();
      if (!fila) throw e;
    }
  }
  await soltarReserva(id);
  return fila.status !== 'failed';
}

/**
 * Manda la copia. Nunca toca el parte. Quien llama ya ha comprobado de quién es (`findParte`).
 * `pdf` da el MISMO papel que descarga el profesional.
 */
export async function sendParteFirmadoWhatsApp(p: {
  merchantId: number;
  parte: ParteFirmado;
  pdf: () => Promise<Buffer>;
}): Promise<ParteFirmadoSendResult> {
  const { merchantId, parte } = p;
  const noProcede = (reason: string, status: number): ParteFirmadoSendResult =>
    ({ ok: false, reason, message: SEND_FAILURE_MESSAGES.whatsapp_send_failed, status });
  if (parte.merchantId !== merchantId) return noProcede('not_found', 404);
  if (!parte.firmadoAt) return noProcede('parte_sin_firma_del_cliente', 409);

  const d = await destinatarioDelParte(merchantId, parte);
  if (!d?.telefono) return { ok: false, reason: 'customer_missing_phone', message: SIN_WHATSAPP, status: 409 };
  const to = d.telefono;
  const log = { customerId: d.customerId, relatedType: 'parte' as const, relatedId: parte.id };

  // La puerta de envíos ANTES de preparar el adjunto (SCRUM-1915).
  const corte = await corteDeEnvioACliente({ merchantId, customerId: d.customerId });
  if (corte) {
    await registrarCorteDeWhatsApp({ merchantId, to, motivo: corte, type: 'template', ...log });
    return noSalio();
  }

  const reserva = await reservarEnvio(merchantId, parte.id, d.customerId, to);
  if (reserva === 'enviado') return { ok: true };
  if (reserva === 'sin_confirmar') return sinConfirmar();

  let hablandoConMeta = false;
  try {
    const filename = `${parte.numero}.pdf`;
    // El PDF sólo se sirve con sesión: a Meta va subido (`media_id`), nunca como enlace.
    const mediaId = await uploadWhatsAppMedia({ buffer: await p.pdf(), filename, mime: 'application/pdf' });
    if (!mediaId) { await soltarReserva(reserva.id); return noSalio('media_upload_failed'); }

    const ventana = await isServiceWindowOpen(merchantId, d.customerId);
    hablandoConMeta = true;
    let r: any = ventana ? await sendWhatsAppDocument({ to, mediaId, filename, merchantId, log }) : null;
    // A la plantilla sólo se cae si consta que el documento NO salió: sin respuesta, pudo salir, y serían dos.
    if (!r || (!r.ok && (r.desenlace === 'rechazado' || r.desenlace === 'no_enviado'))) {
      const msg = buildAlbaranFirmado({
        customerName: d.nombre || 'cliente',
        albaranNumber: parte.numero,
        obra: d.titulo || (parte.obra || '').trim() || 'tu trabajo', // J7 rechaza una variable vacía
        mediaId,
        filename,
      });
      r = await sendWhatsAppTemplate({ to, merchantId, ...msg, log });
    }
    if (r?.ok) {
      const consta = await cerrarReservaEnviada(reserva.id, merchantId, parte.id, to, extractWaMessageId(r.data));
      return consta ? { ok: true } : noSalio();
    }
    // Sin respuesta de Meta no se sabe si salió: la reserva se queda e impide otro durante un rato.
    if (r?.desenlace === 'sin_respuesta') return sinConfirmar();
    await soltarReserva(reserva.id);
    return noSalio(r?.reason);
  } catch (e: any) {
    console.error(`[SCRUM-1688] parte ${parte.id}: el envío por WhatsApp ha fallado:`, e?.message || e);
    if (hablandoConMeta) return sinConfirmar();
    await soltarReserva(reserva.id);
    return noSalio('media_upload_failed');
  }
}
