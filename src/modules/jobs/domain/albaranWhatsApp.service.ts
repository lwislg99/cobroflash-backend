// src/modules/jobs/domain/albaranWhatsApp.service.ts — SCRUM-47 / SCRUM-49
// Envío de la copia FIRMADA del albarán por WhatsApp (plantilla albaran_firmado_es con el PDF
// en la cabecera de documento). Extraído del endpoint POST /:id/enviar-whatsapp (SCRUM-47) para
// reutilizarlo también en el AUTO-ENVÍO tras la firma REMOTA (SCRUM-49).
//
// NO decide tenancy: el caller ya autorizó (endpoint manual = sesión+merchant vía findAlbaran;
// firma remota = token opaco del albarán). El merchantId sale del propio albarán. Guards completos
// vía sendWhatsAppTemplate (merchantId + log{customerId, relatedType:'albaran', relatedId}): V0-2,
// J3, A3.2, J6 (tope 3/cliente/día), J7, dry-run, WA-0b. Sin ventana 24h (SCRUM-50).
import crypto from 'crypto';
import fs from 'fs';
import { prisma } from '../../../core/db/prisma';
import { canalDeWhatsApp } from '../../../core/contacto/canalDeWhatsApp'; // SCRUM-590 (CONT-19)
import { sendWhatsAppTemplate, sendWhatsAppWindowFirst, uploadWhatsAppMedia } from '../../../integrations/whatsapp';
import { BASE_URL } from '../../../core/config/env'; // SCRUM-62
import { buildAlbaranFirmado, buildAlbaranParaFirmar } from '../../../integrations/whatsappTemplates';
import { ensureAlbaranPdf } from './albaran.service';
import { ALBARAN_DEL_PAPEL, contenidoDelAlbaranFirmado, NEGOCIO_DEL_PAPEL, PRESUPUESTO_DEL_PAPEL, TRABAJO_DEL_PAPEL } from './contenidoDelAlbaran'; // SCRUM-2202
import { soltarPdfDeUnSoloUso } from '../infra/albaranFirmadoGuardado'; // SCRUM-1762aq
import { clienteDelDocumento } from '../../invoicing/domain/clienteCongelado'; // SCRUM-1650c
import { SEND_FAILURE_MESSAGES, type SendFailureReason } from '../../../lib/sendOutcome';
import { comoAcaboElWhatsApp, ENVIO_SIN_CONFIRMAR, unEnvioCadaVez, type ResultadoDeUnEnvio } from '../../messaging/domain/unEnvioCadaVez'; // SCRUM-2202
import { corteDeEnvioACliente, registrarCorteDeWhatsApp, type MotivoDeCorte } from '../../../core/envios/puertaDeEnvio'; // SCRUM-1915

/**
 * SCRUM-1915 · un envío cortado por la puerta (botón de emergencia o cliente silenciado): fila failed
 * con su motivo y la respuesta de «el envío no salió» de siempre (200, `whatsapp_send_failed` y su
 * texto ya aprobado). Sin texto nuevo: el motivo va en la fila, como `baja_no_comprobable`.
 */
async function envioCortado(p: {
  albaranId: number; merchantId: number; customerId: number | null; to: string;
  motivo: MotivoDeCorte; type: 'template' | 'service';
}): Promise<AlbaranFirmadoSendResult> {
  await registrarCorteDeWhatsApp({
    merchantId: p.merchantId, customerId: p.customerId, to: p.to, motivo: p.motivo, type: p.type,
    relatedType: 'albaran', relatedId: p.albaranId,
  });
  return { ok: false, reason: 'whatsapp_send_failed', message: SEND_FAILURE_MESSAGES.whatsapp_send_failed, status: 200 };
}

// SCRUM-126: `status` distingue PRECONDICIÓN (nunca se intentó el envío — 404/409, el
// caller no debe leer `sent`) de ENVÍO INTENTADO que no salió (siempre 200 — el caller
// traduce esto a `sent:false`). El caller (albaranes.routes.ts) hace esa traducción.
export type AlbaranFirmadoSendResult =
  | { ok: true }
  | { ok: false; reason: string; message: string; status: number };

/** SCRUM-2202 · lo que se contesta tras hablar con Meta, con las frases de siempre. */
function respuestaDelEnvio(result: any): AlbaranFirmadoSendResult {
  if (result?.ok) return { ok: true };
  if (comoAcaboElWhatsApp(result) === 'sin_respuesta') return sinConfirmar();
  // SCRUM-126: reason conocido (opt-out/tope/etc.) → su mensaje canónico. Cualquier otra
  // cosa (Meta rechazó con texto libre, excepción) → whatsapp_send_failed genérico.
  // Guard/Meta rechazó: el endpoint manual devuelve 200 (sent:false) con mensaje legible
  // (mismo vocabulario que el resto de los 9 endpoints de envío). El auto-envío (SCRUM-49)
  // lo trata como best-effort.
  const reason: SendFailureReason =
    result?.reason && result.reason in SEND_FAILURE_MESSAGES ? result.reason : 'whatsapp_send_failed';
  return { ok: false, reason, message: SEND_FAILURE_MESSAGES[reason], status: 200 };
}

/** No se sabe si salió: no se dice que ha fallado. Va en 200 para que las pantallas enseñen su frase. */
const sinConfirmar = (): AlbaranFirmadoSendResult =>
  ({ ok: false, reason: 'envio_sin_confirmar', message: ENVIO_SIN_CONFIRMAR, status: 200 });

/** Del envío reservado a la respuesta: la repetición contesta como acabó el primero. */
function respuestaDe(envio: ResultadoDeUnEnvio<AlbaranFirmadoSendResult>): AlbaranFirmadoSendResult {
  if (!envio.repetido) return envio.resultado;
  if (envio.elPrimero === 'salio') return { ok: true };
  if (envio.elPrimero === 'sin_respuesta') return sinConfirmar();
  return respuestaDelEnvio({ reason: envio.motivo });
}

/**
 * Envía la copia firmada del albarán `albaranId` al WhatsApp de su cliente. Idempotente en el
 * sentido de que no muta estado: solo lee el albarán, sube el PDF y manda la plantilla.
 * Devuelve `{ ok:true }` o `{ ok:false, reason, message, status }` (status = el HTTP que debe
 * devolver el endpoint manual; el auto-envío de la firma remota ignora el status y NO falla la
 * firma pase lo que pase — SCRUM-49, la firma nunca falla por el envío).
 */
export async function sendAlbaranFirmadoWhatsApp(albaranId: number): Promise<AlbaranFirmadoSendResult> {
  const albaran = await prisma.albaran.findUnique({
    where: { id: albaranId },
    select: ALBARAN_DEL_PAPEL, // SCRUM-1650c: con el nombre congelado
  });
  if (!albaran) return { ok: false, reason: 'not_found', message: 'Albarán no encontrado.', status: 404 };
  if (albaran.estado !== 'firmado') {
    return { ok: false, reason: 'albaran_no_firmado', message: 'Solo se puede enviar un albarán firmado.', status: 409 };
  }
  if (!albaran.jobId) return { ok: false, reason: 'albaran_sin_trabajo', message: 'El albarán no tiene trabajo asociado.', status: 409 };

  // Cliente vía el Trabajo, scopeado al merchant del albarán (regla 2, tenancy).
  const job = await prisma.job.findFirst({
    where: { id: albaran.jobId, merchantId: albaran.merchantId },
    select: TRABAJO_DEL_PAPEL,
  });
  if (!job) return { ok: false, reason: 'job_not_found', message: 'El trabajo del albarán no existe.', status: 404 };
  const customer = await prisma.customer.findFirst({
    where: { id: job.customerId, merchantId: albaran.merchantId },
    select: { id: true, name: true, phone: true, mobile: true, legalName: true, taxId: true }, // SCRUM-590 (CONT-19): sin mobile el envío se iría al fijo
  });
  const to = canalDeWhatsApp(customer);
  // SCRUM-126: "customer_missing_phone" (no "sin_telefono") — mismo código que usan
  // invoiceWhatsApp.service.ts y sendQuote.service.ts para la misma condición.
  if (!to) return { ok: false, reason: 'customer_missing_phone', message: 'Este cliente no tiene WhatsApp guardado.', status: 409 };

  // SCRUM-1915 · la puerta de envíos, ANTES de preparar el adjunto. Esta vía no tenía el merchant
  // leído: la puerta lo lee (y si no puede, corta).
  const corte = await corteDeEnvioACliente({ merchantId: albaran.merchantId, customerId: customer?.id ?? null });
  if (corte) return await envioCortado({ albaranId: albaran.id, merchantId: albaran.merchantId, customerId: customer?.id ?? null, to, motivo: corte, type: 'template' });

  // SCRUM-2202 · lo que el PDF firmado lee además del albarán (`ensureAlbaranPdf`), para saber si es el mismo envío.
  const [negocio, presupuesto] = await Promise.all([
    prisma.merchant.findUnique({ where: { id: albaran.merchantId }, select: NEGOCIO_DEL_PAPEL }),
    job.quoteId ? prisma.quote.findFirst({ where: { id: job.quoteId, merchantId: albaran.merchantId }, select: PRESUPUESTO_DEL_PAPEL }) : null,
  ]);
  const obra = (job.titulo || '').trim() || 'tu trabajo'; // {{3}} = Job.titulo (fallback no vacío: J7 rechaza var vacía)
  // SCRUM-1650c · «Hola {{1}}» nombra al cliente que quedó ESCRITO en el albarán al emitirlo, no la
  // ficha de hoy (regla de `clienteDelDocumento`: columnas a NULL = anterior al escritor → ficha).
  // Sólo el NOMBRE: el número sigue saliendo de la ficha (`canalDeWhatsApp`, arriba). GO del
  // fundador del 10-nov-2026 (docs/master/SCRUM-1650.md, tramo c).
  const nombreDelDocumento = albaran.customerName != null || customer ? clienteDelDocumento(albaran, customer).name : '';
  const nombreCliente = (nombreDelDocumento || '').trim() || 'cliente';
  // SCRUM-2202 · un envío cada vez: el automático tras firmar y el del botón son el MISMO envío.
  return respuestaDe(await unEnvioCadaVez<AlbaranFirmadoSendResult>({
    merchantId: albaran.merchantId, tipo: 'albaran_firmado', documentoId: albaran.id, destino: to,
    contenido: [nombreCliente, obra, contenidoDelAlbaranFirmado({ albaran, job, negocio, cliente: customer, presupuesto })],
  }, async (empiezaASalir) => {
    // PDF firmado → bytes → media_id. Con la 48 el PDF es auth-only, por eso media_id y no link.
    const pdf = await ensureAlbaranPdf(albaran.id);
    const { numero } = pdf;
    const buffer = await fs.promises.readFile(pdf.diskPath);
    await soltarPdfDeUnSoloUso(pdf); // SCRUM-1762aq: si no se pudo guardar, no se deja suelto
    const mediaId = await uploadWhatsAppMedia({ buffer, filename: `${numero}.pdf`, mime: 'application/pdf' });
    if (!mediaId) {
      // SCRUM-126: 200, no 502 — no se pudo preparar el adjunto, pero es "el envío no
      // salió" desde la perspectiva del merchant, igual que un opt-out o un tope.
      return { como: 'no_salio', motivo: 'media_upload_failed', resultado: { ok: false, reason: 'media_upload_failed', message: SEND_FAILURE_MESSAGES.media_upload_failed, status: 200 } };
    }

    const msg = buildAlbaranFirmado({
      customerName: nombreCliente,
      albaranNumber: numero,
      obra,
      mediaId,
      filename: `${numero}.pdf`,
    });
    empiezaASalir();
    const result: any = await sendWhatsAppTemplate({
      to,
      merchantId: albaran.merchantId,
      templateName: msg.templateName,
      languageCode: msg.languageCode,
      components: msg.components,
      log: { customerId: customer?.id ?? null, relatedType: 'albaran', relatedId: albaran.id },
    });
    return { como: comoAcaboElWhatsApp(result), motivo: result?.reason, resultado: respuestaDelEnvio(result) };
  }));
}

/**
 * Token OPACO (128 bits) perezoso. SCRUM-2202c · la condición va en la escritura, como en `ensureQuoteDecisionToken`:
 * una llave puesta no se cambia, y quien no la ha puesto devuelve la que quedó, que es la que abre.
 */
async function ponerLlaveDeFirma(id: number, merchantId: number): Promise<string> {
  const token = crypto.randomBytes(16).toString('hex');
  const escrito = await prisma.albaran.updateMany({ where: { id, merchantId, firmaToken: null }, data: { firmaToken: token } });
  if (escrito.count === 1) return token;
  const puesta = await prisma.albaran.findFirst({ where: { id, merchantId }, select: { firmaToken: true } });
  if (!puesta?.firmaToken) throw new Error('albaran_not_found');
  return puesta.firmaToken;
}

/**
 * SCRUM-49 — envío MANUAL del link "para firmar" a distancia (plantilla albaran_para_firmar_es
 * con botón URL → /albaran/{{token}}). Solo desde 'emitido'. Genera el token opaco perezosamente
 * (patrón ensurePortalToken) y marca `enviadoParaFirmaAt`. Guards completos vía sendWhatsAppTemplate
 * (V0-2/J3/A3.2/J6/J7/dry-run/WA-0b). Tenancy la decide el caller (endpoint admin = findAlbaran).
 */
export async function sendAlbaranParaFirmarWhatsApp(albaranId: number): Promise<AlbaranFirmadoSendResult> {
  const albaran = await prisma.albaran.findUnique({
    where: { id: albaranId },
    select: { id: true, estado: true, jobId: true, merchantId: true, numero: true, firmaToken: true, customerName: true, version: true }, // SCRUM-1650c
  });
  if (!albaran) return { ok: false, reason: 'not_found', message: 'Albarán no encontrado.', status: 404 };
  if (albaran.estado !== 'emitido') {
    return { ok: false, reason: 'albaran_no_emitido', message: 'Solo se puede enviar para firmar un albarán emitido.', status: 409 };
  }
  if (!albaran.jobId) return { ok: false, reason: 'albaran_sin_trabajo', message: 'El albarán no tiene trabajo asociado.', status: 409 };

  const [job, merchant] = await Promise.all([
    prisma.job.findFirst({ where: { id: albaran.jobId, merchantId: albaran.merchantId }, select: { customerId: true } }),
    // SCRUM-1915: `flags` y `country` para la puerta de envíos.
    prisma.merchant.findUnique({ where: { id: albaran.merchantId }, select: { name: true, legalName: true, flags: true, country: true } }),
  ]);
  if (!job) return { ok: false, reason: 'job_not_found', message: 'El trabajo del albarán no existe.', status: 404 };
  const customer = await prisma.customer.findFirst({
    where: { id: job.customerId, merchantId: albaran.merchantId },
    select: { id: true, name: true, phone: true, mobile: true }, // SCRUM-590 (CONT-19): sin mobile el envío se iría al fijo
  });
  const to = canalDeWhatsApp(customer);
  // SCRUM-126: "customer_missing_phone" (no "sin_telefono") — mismo código que usan
  // invoiceWhatsApp.service.ts y sendQuote.service.ts para la misma condición.
  if (!to) return { ok: false, reason: 'customer_missing_phone', message: 'Este cliente no tiene WhatsApp guardado.', status: 409 };

  // SCRUM-1915 · la puerta de envíos, ANTES de marcar `enviadoParaFirmaAt`: un envío cortado no puede
  // dejar el albarán como «enviado para firmar». `merchant` null (no se pudo leer) corta.
  const corte = await corteDeEnvioACliente({ merchantId: albaran.merchantId, customerId: customer?.id ?? null, merchant });
  if (corte) return await envioCortado({ albaranId: albaran.id, merchantId: albaran.merchantId, customerId: customer?.id ?? null, to, motivo: corte, type: 'service' });

  const businessName = (merchant?.legalName || merchant?.name || '').trim() || 'Tu proveedor';
  // SCRUM-1650c · el nombre del ALBARÁN (congelado al emitir), no el de la ficha de hoy: es el que
  // saluda en la plantilla y en el texto de ventana, y el mismo que la página de firma propone
  // firmar (SCRUM-1650b). Columnas a NULL = anterior al escritor → ficha. El número, de la ficha.
  const nombreDelDocumento = albaran.customerName != null || customer ? clienteDelDocumento(albaran, customer).name : '';
  const nombreCliente = (nombreDelDocumento || '').trim() || 'cliente';
  // SCRUM-2202 · un envío cada vez. El token se crea y se guarda DENTRO: si dos peticiones guardaran
  // cada una el suyo, el enlace que ya salió dejaría de abrir.
  return respuestaDe(await unEnvioCadaVez<AlbaranFirmadoSendResult>({
    merchantId: albaran.merchantId, tipo: 'albaran_para_firmar', documentoId: albaran.id, destino: to,
    contenido: [albaran.version, albaran.numero, nombreCliente, businessName],
  }, async (empiezaASalir) => {
    const token = albaran.firmaToken || await ponerLlaveDeFirma(albaran.id, albaran.merchantId);
    await prisma.albaran.update({ where: { id: albaran.id }, data: { enviadoParaFirmaAt: new Date() } }); // marca de envío

    const msg = buildAlbaranParaFirmar({
      customerName: nombreCliente,
      businessName,
      albaranNumber: albaran.numero,
      token,
    });
    /**
     * SCRUM-62 · VENTANA PRIMERO. Esto mandaba SIEMPRE plantilla (~0,023 EUR cada envío) aunque la
     * ventana de servicio de 24 h estuviera abierta, donde el mismo mensaje es GRATIS. La
     * detección de ventana ya existía y se puebla sola (`recordInboundWaMessage` con cada
     * entrante, incluido el toque de "Recibido"): no hace falta tracking nuevo.
     *
     * Se reutiliza `sendWhatsAppWindowFirst` ENTERA en vez de re-implementar el criterio: dentro
     * viven el respeto al opt-out (J3), `isServiceWindowOpen`, el fallback a plantilla si el texto
     * falla y el registro en WA-0b con `costEstimate: 0`. Es el mismo camino que ya usan
     * presupuesto, factura y recordatorio — así esta vía y `a55-window-quote` NO PUEDEN discrepar,
     * porque no hay dos criterios: hay uno.
     *
     * El texto de ventana es K1 OFICIAL; SCRUM-62 c.11200 (27-jul-2026) dice que lo aprobó el fundador, sin sus palabras (SCRUM-1652):
     * calcado en estructura al del presupuesto y con las MISMAS tres variables que la plantilla ya
     * aprobada en Meta (cliente, empresa, número), sin añadir información que la plantilla no diga.
     */
    const enlaceFirma = `${BASE_URL}/albaran/${token}`;
    const cuerpoVentana =
      `Hola ${nombreCliente} 👋
` +
      `*${businessName}* te ha preparado el parte de trabajo:
` +
      `📄 *Albarán ${albaran.numero}*`;

    empiezaASalir();
    const result: any = await sendWhatsAppWindowFirst({
      to,
      merchantId: albaran.merchantId,
      customerId: customer?.id ?? null,
      // Sin botón (camino de reserva de la propia función): el enlace va dentro del texto.
      windowText: `${cuerpoVentana}
${enlaceFirma}`,
      // Con botón-enlace, que es la vía normal: nada de URL cruda en el cuerpo (A23).
      windowCta: { bodyText: cuerpoVentana, buttonText: 'Ver y firmar', url: enlaceFirma },
      template: { templateName: msg.templateName, languageCode: msg.languageCode, components: msg.components },
      log: { customerId: customer?.id ?? null, relatedType: 'albaran', relatedId: albaran.id },
    });
    return { como: comoAcaboElWhatsApp(result), motivo: result?.reason, resultado: respuestaDelEnvio(result) };
  }));
}
