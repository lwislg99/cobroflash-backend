// src/modules/quotes/domain/sendQuote.service.ts — A15.2 (EXT3)
// Envío de un presupuesto al CLIENTE por WhatsApp, extraído tal cual de
// POST /admin/quotes/:id/send-whatsapp para poder reutilizarlo desde el ciclo
// de mantenimientos ("Aprobar y enviar" = flujo normal, master MANT-1) sin
// duplicar el texto oficial K1 ni los guards. La ruta admin mapea los reasons
// a sus mismas respuestas de siempre (contrato intacto).
import { prisma } from '../../../core/db/prisma';
import { sendWhatsAppWindowFirst } from '../../../integrations/whatsapp';
import { buildQuoteDecision } from '../../../integrations/whatsappTemplates';
import { recordCustomerEvent } from '../../system/customerEvents.service';
import { formatMoneyEs } from '../../../core/utils/utils';
import { canalDeWhatsApp, tieneNumeroDeContacto } from '../../../core/contacto/canalDeWhatsApp'; // SCRUM-590 (CONT-19)
import { BASE_URL } from '../../../core/config/env';
import { ensureQuoteDecisionToken } from './quoteToken.service'; // SCRUM-95
import { numeroQueImprimeElPapel } from './revision'; // SCRUM-1444h
import { contenidoQueSeEnvia } from './contenidoQueSeEnvia'; // SCRUM-2202
import { estaSustituido, rechazoDelEnvioSustituido, type ERROR_VERSION_NO_VIGENTE } from './versionMasReciente'; // SCRUM-1444m
import { metaDeEntrega } from './entregaPorEnlace'; // SCRUM-1297
import { nombreQueFirma } from '../../../core/contacto/nombreQueFirma'; // SCRUM-2049
import { comoAcaboElWhatsApp, unEnvioCadaVez } from '../../messaging/domain/unEnvioCadaVez'; // SCRUM-2202
import { corteDeEnvioACliente, registrarCorteDeWhatsApp } from '../../../core/envios/puertaDeEnvio'; // SCRUM-1915

/** SCRUM-2202j · lo que la reserva guarda de un rechazo de WhatsApp, para que quien esperaba conteste lo mismo. */
const RECHAZADO = 'rechazado';

export type SendQuoteResult =
  | { ok: true; sent: true; to: string; quoteId: number }
  | { ok: false; sent: false; reason: typeof ERROR_VERSION_NO_VIGENTE; rechazo: ReturnType<typeof rechazoDelEnvioSustituido> } // SCRUM-1444m
  | { ok: false; sent: false; reason:
        | 'not_found' | 'customer_missing_phone' | 'invalid_phone_format'
        | 'pending_approval' | 'demo_safe_numbers' | 'wa_opt_out'
        | 'daily_cap' | 'customer_daily_cap' | 'whatsapp_send_failed'
        | 'ventana_cerrada'; // SCRUM-195: se decidió NO mandar, no es que fallara
      error?: unknown;
      seguroQueNo?: true }; // SCRUM-2202i y 2202j: se cortó antes, o WhatsApp lo rechazó. Sin esto, `whatsapp_send_failed` es «no se sabe»

export async function sendQuoteWhatsAppToCustomer(
  quoteId: number,
  merchantId?: number, // si viene, se exige pertenencia (multi-tenant)
  // SCRUM-195 (rebanada 3): con la ventana cerrada, NO caer a `quote_decision_es`. Reutilizar
  // la plantilla que ABRE la conversación le llega al cliente como el mensaje de antes — la
  // receta del «pero si esto ya lo firmé». Por defecto `false`: el envío normal no cambia.
  //
  // ⚠️ QUIÉN lo pone NO se decide aquí. Depende del ROL del presupuesto (`Quote.esAdicional`).
  // SCRUM-1190: la columna EXISTE (ALTER del «lote único» de `docs/MIGRATIONS_PENDING.md`,
  // aplicado en staging y producción el 10-ago-2026), pero NADIE la escribe todavía. Quién la pone está sin decidir, y deducirlo de otra cosa sería simular el rol.
  opciones: { sinPlantilla?: boolean } = {},
): Promise<SendQuoteResult> {
  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    include: { merchant: true, customer: true },
  });

  if (!quote || (merchantId != null && quote.merchantId !== merchantId)) {
    return { ok: false, sent: false, reason: 'not_found' };
  }
  // SCRUM-590 (CONT-19): el destino es el MÓVIL si consta y el fijo si no. Los DOS guards se conservan
  // porque son dos respuestas distintas del contrato de esta función: «no nos dio número»
  // e «invalid_phone_format» («nos dio uno que no se puede marcar»).
  if (!tieneNumeroDeContacto(quote.customer)) {
    return { ok: false, sent: false, reason: 'customer_missing_phone' };
  }
  if (quote.status === 'pending_approval') {
    return { ok: false, sent: false, reason: 'pending_approval' };
  }
  // SCRUM-1444m · con una versión más reciente no se manda. Aquí, antes de la llave y de la puerta de envíos: sin rastro.
  if (await estaSustituido(quote, quote.merchant)) {
    const rechazo = rechazoDelEnvioSustituido(quote.merchant);
    return { ok: false, sent: false, reason: rechazo.error, rechazo };
  }
  const to = canalDeWhatsApp(quote.customer);
  if (!to) {
    return { ok: false, sent: false, reason: 'invalid_phone_format' };
  }

  // SCRUM-1915 · el botón de emergencia del merchant y el silencio de este cliente, ANTES de nada que
  // prepare el envío. El merchant ya viene leído entero (con `flags`). Cortado → fila failed con su
  // motivo y el error genérico de siempre, marcado como un no seguro (SCRUM-2202i).
  const corte = await corteDeEnvioACliente({ merchantId: quote.merchantId, customerId: quote.customerId, merchant: quote.merchant });
  if (corte) {
    await registrarCorteDeWhatsApp({
      merchantId: quote.merchantId, customerId: quote.customerId, to, motivo: corte, type: 'service',
      relatedType: 'quote', relatedId: quote.id,
    });
    return { ok: false, sent: false, reason: 'whatsapp_send_failed', error: corte, seguroQueNo: true };
  }

  // A5.5 (ciclo cero-plantillas): ventana abierta → TEXTO de sesión (0 €, texto
  // oficial del master K1); si no, plantilla quote_decision_es como siempre.
  const businessName = nombreQueFirma(quote.merchant); // SCRUM-2049: el mismo que en el recordatorio
  const displayNum = numeroQueImprimeElPapel(quote); // SCRUM-1444h: el del papel, con su revisión
  // SCRUM-2202 · un envío cada vez. La llave del enlace se crea DENTRO: sólo la hace el que manda.
  const envio = await unEnvioCadaVez({
    merchantId: quote.merchantId, tipo: 'presupuesto_whatsapp', documentoId: quote.id, destino: to,
    contenido: [businessName, opciones.sinPlantilla === true, await contenidoQueSeEnvia(prisma, quote)],
  }, async (empiezaASalir) => {
    // SCRUM-95: token opaco (Quote.decisionToken), NUNCA el id — sexta puerta de la
    // misma fuga (SCRUM-72/74/85/87/90). Generado perezosamente aquí, en el primer
    // envío real del presupuesto.
    const decisionToken = await ensureQuoteDecisionToken(quote.id, prisma);
    empiezaASalir();
    const resultado = await sendWhatsAppWindowFirst({
      to,
      merchantId: quote.merchantId, // J3: respeta waOptOut
      customerId: quote.customerId,
      windowText:
        `Hola ${quote.customer.name ?? 'Cliente'} 👋\n` +
        `${businessName} te ha preparado tu presupuesto:\n` +
        `📄 *Presupuesto #${displayNum}* · *${formatMoneyEs(quote.total, quote.currency)}*\n` +
        `Ábrelo, revísalo y fírmalo desde aquí 👇\n` +
        `${BASE_URL}/pay/quote/${decisionToken}`,
      // A23: en ventana → botón-enlace "Ver y firmar" (sin URL cruda)
      windowCta: {
        bodyText:
          `Hola ${quote.customer.name ?? 'Cliente'} 👋\n` +
          `*${businessName}* te ha preparado tu presupuesto:\n` +
          `📄 *Presupuesto #${displayNum}* · *${formatMoneyEs(quote.total, quote.currency)}*`,
        buttonText: 'Ver y firmar',
        url: `${BASE_URL}/pay/quote/${decisionToken}`,
      },
      template: buildQuoteDecision({
        customerName: quote.customer.name ?? 'Cliente',
        businessName,
        quoteNumber: displayNum,
        // SCRUM-931: en bruto. La forma la da el builder, la misma que el texto libre de arriba —
        // antes esta línea mandaba `419.87 EUR` mientras `windowText` mandaba `419,87 €`, así que el
        // MISMO cliente leía el MISMO presupuesto en dos formatos según si su ventana estaba abierta.
        amount: Number(quote.total),
        currency: quote.currency,
        decisionToken, // SCRUM-95: token opaco, no el id global
      }),
      sinPlantilla: opciones.sinPlantilla === true, // SCRUM-195
      log: { customerId: quote.customerId, relatedType: 'quote', relatedId: quote.id }, // WA-0b
    });
    return { como: comoAcaboElWhatsApp(resultado), resultado, motivo: resultado.desenlace === RECHAZADO ? RECHAZADO : resultado.reason };
  });
  // Ya hay uno igual: si salió, se contesta lo mismo que contestó él, y su apunte ya está hecho.
  if (envio.repetido && envio.elPrimero === 'salio') return { ok: true, sent: true, to, quoteId: quote.id };
  const result = envio.repetido ? { ok: false, reason: envio.motivo, error: 'envio_repetido' } : envio.resultado;
  // SCRUM-2202j · sólo el rechazo de WhatsApp es un no seguro; la repetición lo sabe por el motivo que dejó el primero. Y con dos
  // intentos (texto y plantilla), si uno quedó sin respuesta la duda manda sobre el motivo del otro.
  const enDuda = !envio.repetido && comoAcaboElWhatsApp(envio.resultado) === 'sin_respuesta';
  const rechazado = (envio.repetido ? envio.motivo : envio.resultado.desenlace) === RECHAZADO;

  if (!result.ok) {
    const reason = (result as { reason?: string }).reason;
    if (!enDuda && (reason === 'demo_safe_numbers' || reason === 'wa_opt_out' ||
        reason === 'daily_cap' || reason === 'customer_daily_cap' ||
        reason === 'ventana_cerrada')) { // SCRUM-195: motivo propio, con su copy aprobado
      return { ok: false, sent: false, reason };
    }
    console.error('[sendQuote] Error de Meta API:', (result as { error?: unknown }).error);
    return { ok: false, sent: false, reason: 'whatsapp_send_failed', error: (result as { error?: unknown }).error, ...(rechazado ? { seguroQueNo: true as const } : {}) };
  }

  // SCRUM-1465 · EL MENSAJE YA SALIÓ. Lo que sigue es el apunte, y un apunte que falla no convierte
  // el envío en «no salió»: si esto lanzara, la ruta contestaría un error, el profesional
  // reintentaría y el cliente recibiría el presupuesto dos veces. Se deja escrito y se sigue.
  try {
    // Marcar como enviado si estaba en draft
    if (quote.status === 'draft') {
      await prisma.quote.update({ where: { id: quote.id }, data: { status: 'sent' } });
    }

    // ENT-3: historial
    recordCustomerEvent({
      merchantId: quote.merchantId,
      customerId: quote.customerId,
      type: 'quote_sent',
      title: `Presupuesto #${displayNum} enviado por WhatsApp`,
      detail: formatMoneyEs(quote.total, quote.currency), // SCRUM-1288: el historial, en es-ES como el resto del panel
      meta: metaDeEntrega(quote.id, 'whatsapp'),
    });
  } catch (err) {
    console.error(
      `[sendQuote] el presupuesto ${quote.id} SALIÓ por WhatsApp y no se pudo apuntar (sigue como «${quote.status}»):`,
      (err as Error)?.message || err,
    );
  }

  return { ok: true, sent: true, to, quoteId: quote.id };
}
