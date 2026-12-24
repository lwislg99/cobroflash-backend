// src/modules/billing/domain/invoiceWhatsApp.service.ts
// Envío de la factura por WhatsApp (plantilla payment_request_es).
// Lógica de dominio reutilizable: la usan el endpoint admin (resend-whatsapp)
// y el flujo público de aceptación de presupuesto (sin auth), evitando llamadas
// HTTP internas a rutas /admin que fallarían por falta de sesión.
// Spec de la plantilla: docs/WHATSAPP_TEMPLATES.md
import fetch from 'node-fetch';
import { prisma } from '../../../core/db/prisma';
import { BASE_URL } from '../../../core/config/env';
import { internalHeaders } from '../../../core/http/internalAuth';
import { formatMoneyEs } from '../../../core/utils/utils';
import { canalDeWhatsApp, tieneNumeroDeContacto } from '../../../core/contacto/canalDeWhatsApp'; // SCRUM-590 (CONT-19)
import { nombreQueFirma } from '../../../core/contacto/nombreQueFirma'; // SCRUM-2049
import { sendWhatsAppWindowFirst } from '../../../integrations/whatsapp';
import { buildPaymentRequest } from '../../../integrations/whatsappTemplates';
import { recordCustomerEvent } from '../../system/customerEvents.service';
import { recordAudit } from '../../system/audit.service'; // SCRUM-1429e
import { puedeCobrarPorPasarela } from '../../system/invoiceAdmin'; // SCRUM-2190
import { rectificadasSinCobrar } from './rectificadaEntera'; // SCRUM-2190d
import { isReceiptNumber, appendStageLabel } from '../../invoicing/domain/invoiceNumber.service';
import { ensureChargeReceiptToken } from '../../../lib/invoicing';
import { CreateQuoteSchema } from '../../../core/validation/schemas'; // SCRUM-1787p: el conjunto cerrado de formas de pago

export type SendInvoiceWAResult = {
  ok: boolean;
  reason?: string; motivoDelEnvio?: string; // SCRUM-1478: `reason` aplana el fallo del envío (lo lee collect-rest); el motivo real va aparte
  chargeId?: number;
  payToken?: string; // SCRUM-85: token opaco para /pay/invoice — el que debe usar cualquier link público
  to?: string;
};

/**
 * Asegura un cobro para la factura (lo crea si no existe) y envía
 * payment_request_es al cliente. No lanza: devuelve {ok,reason}.
 *
 * SCRUM-1514 (regla 2): `soloDelComercio` lo pasa quien llama CON SESIÓN (resend-whatsapp). Con
 * él, la factura se busca por id Y por comercio: la de otro contesta lo mismo que la que no
 * existe. Los caminos sin sesión (aceptación pública, collect-rest) acaban de crear o de leer la
 * factura con su comercio y siguen llamando sólo con el id.
 */
export async function sendInvoicePaymentRequest(
  invoiceId: number,
  soloDelComercio?: { merchantId: number | undefined },
): Promise<SendInvoiceWAResult> {
  // Si se pide acotar y el comercio no viene, NO se busca sin él: se contesta que no está.
  if (soloDelComercio && !Number.isInteger(soloDelComercio.merchantId)) return { ok: false, reason: 'invoice_not_found' };
  const invoice = await prisma.invoice.findUnique({
    where: soloDelComercio ? { id: invoiceId, merchantId: soloDelComercio.merchantId } : { id: invoiceId },
    include: { merchant: true, customer: true },
  });
  if (!invoice) return { ok: false, reason: 'invoice_not_found' };
  // SCRUM-2190: una anulada ni crea cobro ni manda nada. Antes del teléfono: el motivo de verdad es éste.
  if (!puedeCobrarPorPasarela(invoice)) return { ok: false, reason: 'invoice_annulled' };
  // SCRUM-2190d: rectificada por el importe entero y sin cobrar, tampoco se debe.
  if ((await rectificadasSinCobrar([invoice.merchantId], invoice.id)).length) return { ok: false, reason: 'invoice_rectified' };
  // SCRUM-126: "customer_missing_phone" (no "customer_without_phone") — mismo código que
  // usan albaranWhatsApp.service.ts y sendQuote.service.ts para la misma condición.
  // SCRUM-590 (CONT-19): móvil si consta, fijo si no. Los dos guards siguen diciendo cosas distintas.
  if (!tieneNumeroDeContacto(invoice.customer)) return { ok: false, reason: 'customer_missing_phone' };

  const to = canalDeWhatsApp(invoice.customer);
  if (!to) return { ok: false, reason: 'invalid_phone_format' };

  // Asegurar cobro (idempotente): reutiliza el existente o crea uno nuevo.
  // SCRUM-1429d: lo LEÍDO se guarda aparte; el enlace de abajo solo escribe si la factura sigue así.
  const chargeIdLeido: number | null = invoice.chargeId ?? null;
  let chargeId: number | null = chargeIdLeido;
  // SCRUM-1532d (decisión 2 de SCRUM-1532 c.22430): un cobro CANCELADO no se reutiliza —su enlace ya no
  // cobra—: la factura sigue pendiente y el reenvío le crea otro. Solo `cancelled`; los demás, como hoy.
  if (chargeId) {
    const cobroVigente = await prisma.charge.findFirst({
      where: { id: chargeId, merchantId: invoice.merchantId }, // regla 2
      select: { status: true },
    });
    if (cobroVigente?.status === 'cancelled') chargeId = null;
  }
  if (!chargeId) {
    try {
      // SCRUM-1787p (GO c.22362): si la factura congeló sus formas de pago (1787i), el cobro nace
      // con ellas y la página de pago (que lee `charge.payMethods`) solo enseña esas. Se validan con
      // el MISMO conjunto cerrado del presupuesto, sin segunda lista: vacías o fuera de él → como hoy.
      const formasDeLaFactura = CreateQuoteSchema.shape.payMethods.safeParse(invoice.payMethods);
      const facturaPayMethods = formasDeLaFactura.success && formasDeLaFactura.data?.length ? [...formasDeLaFactura.data] : null;
      // A2.1: si no, heredar los métodos de pago del presupuesto de origen (selector al crear)
      const quotePayMethods = invoice.quoteId
        ? await prisma.quote
            .findUnique({ where: { id: invoice.quoteId }, select: { payMethods: true } })
            .then((q) => (Array.isArray(q?.payMethods) ? q!.payMethods : null))
            .catch(() => null)
        : null;
      // La factura manda; el presupuesto, solo si la factura no congeló ninguna.
      const formasDelCobro = facturaPayMethods ?? quotePayMethods;

      const chargeResp = await fetch(`${BASE_URL}/charges`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...internalHeaders() },
        body: JSON.stringify({
          merchant_id: invoice.merchantId,
          customer_id: invoice.customerId, // cliente real de la factura (no duplicar)
          // Regla 24/26: un J-… es JUSTIFICANTE — el copy jamás dice "factura"
          // SCRUM-33: etiqueta del tramo (SCRUM-27) tras el número — el cliente ve QUÉ
          // tramo es este cobro (Anticipo/Hito 1/…). null en presets → se omite.
          concept: `${isReceiptNumber(invoice.number) ? 'Justificante' : 'Factura'} ${appendStageLabel(invoice.number, invoice.stageLabel)}`,
          amount: Number(invoice.total),
          currency: invoice.currency || 'EUR',
          method_preference: 'card',
          ...(formasDelCobro ? { pay_methods: formasDelCobro } : {}),
          meta: { invoice_id: invoice.id, quote_id: invoice.quoteId },
        }),
      });
      if (!chargeResp.ok) return { ok: false, reason: 'charge_creation_failed' };
      const cj: any = await chargeResp.json().catch(() => null);
      if (!cj?.id) return { ok: false, reason: 'charge_creation_invalid_response' };
      chargeId = Number(cj.id);
      // SCRUM-1429d (GO del fundador, SCRUM-1429 c.22630): al enlazar el cobro con la factura, solo gana
      // el primero. Escritura CONDICIONAL sobre lo que se LEYÓ —null, o el cobro cancelado de 1532d—, no
      // solo sobre null: dos envíos a la vez leen lo mismo, crean dos cobros y solo casa un enlace.
      const enlace = await prisma.invoice.updateMany({
        where: { id: invoice.id, merchantId: invoice.merchantId, chargeId: chargeIdLeido }, // regla 2
        data: { chargeId },
      });
      if (enlace.count === 0) {
        // Llegó tarde: su cobro se cancela al momento —su enlace no lo ha recibido nadie— y el envío
        // usa el del primero. La misma transición y la misma barrera que `POST /admin/charges/:id/cancel`
        // (SCRUM-1532b): `pending → cancelled` con el estado DENTRO del `where`.
        const cobroQueLlegoTarde = chargeId;
        const ganador = await prisma.invoice.findUnique({
          where: { id: invoice.id, merchantId: invoice.merchantId },
          select: { chargeId: true },
        });
        let cancelado = false;
        try {
          const r = await prisma.charge.updateMany({
            where: { id: cobroQueLlegoTarde, merchantId: invoice.merchantId, status: 'pending' },
            data: { status: 'cancelled' },
          });
          cancelado = r.count > 0;
        } catch (e: any) {
          console.error('[invoiceWhatsApp] cobro que llegó tarde sin cancelar:', cobroQueLlegoTarde, e?.message || e);
        }
        // SCRUM-1429e · su fila `cobro_cancelado`, la misma forma que `POST /admin/charges/:id/cancel`
        // (SCRUM-1532c): SÓLO si se canceló de verdad, y fire-safe —el `try` no deja que un fallo del
        // registro tumbe el envío—. No lo cancela una persona: actor `sistema`, motivo la carrera.
        if (cancelado) {
          try {
            recordAudit({
              merchantId: invoice.merchantId,
              teamMemberId: null,
              action: 'cobro_cancelado',
              entityType: 'charge',
              entityId: cobroQueLlegoTarde,
              meta: {
                actor: { tipo: 'sistema', ref: 'invoiceWhatsApp:carrera_de_envio' },
                motivo: 'carrera_de_envio',
                cobroGanador: ganador?.chargeId ?? null,
              },
            });
          } catch (e: any) {
            console.error('[invoiceWhatsApp] auditoría cobro_cancelado', cobroQueLlegoTarde, e?.message || e);
          }
        }
        if (!ganador?.chargeId) return { ok: false, reason: 'charge_creation_failed' };
        chargeId = ganador.chargeId;
      }
    } catch (err: any) {
      console.error('[invoiceWhatsApp] charge error:', err?.message || err);
      return { ok: false, reason: 'charge_creation_failed' };
    }
  }

  const businessName = nombreQueFirma(invoice.merchant); // SCRUM-2049: el mismo que en sus recordatorios
  // SCRUM-931 · UN solo importe para los tres caminos de este envío. Antes esta línea daba
  // `419.87 EUR` y alimentaba el texto de ventana, mientras el botón de ventana —dos líneas más
  // abajo, con su comentario «dinero es-ES»— ya llamaba a `formatMoneyEs`. La misma factura, al
  // mismo cliente, en dos formatos según el camino; y la diferencia no la decidía nadie.
  const importe = formatMoneyEs(invoice.total, invoice.currency);
  // Regla 24/26: en el texto de ventana (copy nuestro, no de Meta) un J-… es "justificante"
  const docLabel = isReceiptNumber(invoice.number) ? 'justificante' : 'factura';
  // SCRUM-85: token OPACO del cobro (Charge.receiptToken) — NUNCA el chargeId en la URL pública.
  const payToken = await ensureChargeReceiptToken(chargeId, prisma);
  // A5.2: ventana-first — si el cliente interactuó hace <24 h, el enlace de pago
  // viaja como texto gratis; si no, plantilla payment_request_es como siempre.
  const result = await sendWhatsAppWindowFirst({
    to,
    merchantId: invoice.merchantId, // J3: respeta waOptOut
    customerId: invoice.customerId,
    windowText:
      `Hola ${invoice.customer.name || 'Cliente'} 👋\n` +
      `${businessName} te envía el ${docLabel} ${appendStageLabel(invoice.number, invoice.stageLabel)}.\n` +
      `A pagar: ${importe}\n` +
      `Paga de forma segura desde aquí 👇\n` +
      `${BASE_URL}/pay/invoice/${payToken}`,
    // A23: en ventana → botón-enlace "Pagar" (sin URL cruda, dinero es-ES)
    windowCta: {
      bodyText:
        `Hola ${invoice.customer.name || 'Cliente'} 👋\n` +
        `*${businessName}* te envía el ${docLabel} ${appendStageLabel(invoice.number, invoice.stageLabel)}.\n` +
        `A pagar: *${importe}*`,
      buttonText: `Pagar ${importe}`,
      url: `${BASE_URL}/pay/invoice/${payToken}`,
    },
    // SCRUM-33: sin variable nueva en la plantilla Meta (ya aprobada) — el label del
    // tramo viaja DENTRO del valor de "invoiceNumber", que ya es una variable propia.
    template: buildPaymentRequest({
      customerName: invoice.customer.name || 'Cliente',
      businessName,
      invoiceNumber: appendStageLabel(invoice.number, invoice.stageLabel),
      amount: Number(invoice.total), // SCRUM-931: en bruto; la forma la da el builder
      currency: invoice.currency,
      urlToken: payToken,
    }),
    log: { customerId: invoice.customerId, relatedType: 'invoice', relatedId: invoice.id }, // WA-0b
  });

  if (!result.ok) return { ok: false, reason: 'whatsapp_send_failed', motivoDelEnvio: (result as { reason?: string }).reason, chargeId: chargeId ?? undefined, payToken, to };

  // ENT-3: historial
  recordCustomerEvent({
    merchantId: invoice.merchantId,
    customerId: invoice.customerId,
    type: 'invoice_issued',
    title: `Factura ${invoice.number} enviada por WhatsApp`,
    detail: importe, // SCRUM-1436: el mismo importe que acaba de leer el cliente, no «419.87 EUR»
  });

  return { ok: true, chargeId: chargeId ?? undefined, payToken, to };
}
