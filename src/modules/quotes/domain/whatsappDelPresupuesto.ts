// src/modules/quotes/domain/whatsappDelPresupuesto.ts — SCRUM-2155
//
// ¿Salió por WhatsApp este presupuesto, alguna vez? `getDeliveryStatus` da solo el ÚLTIMO mensaje: con uno
// entregado y un reenvío fallido, contesta «fallido». Solo lectura. Qué estados cuentan como «salió» lo dice
// `SENT_OR_MORE`, la misma regla que la ficha de la factura.

import { prisma } from '../../../core/db/prisma';
import { SENT_OR_MORE } from '../../messaging/domain/whatsappLog.service';

export async function whatsappDelPresupuestoSalio(merchantId: number, quoteId: number): Promise<boolean> {
  const uno = await prisma.whatsAppMessage.findFirst({
    where: { merchantId, relatedType: 'quote', relatedId: quoteId, status: { in: [...SENT_OR_MORE] } },
    select: { id: true },
  });
  return uno !== null;
}
