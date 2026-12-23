// src/modules/quotes/domain/correoDelPresupuesto.ts — SCRUM-2155 y SCRUM-1558 b
//
// ¿Salió por correo este presupuesto, y qué fue del último intento? Lee las filas que `sendQuoteEmail`
// deja en `email_messages` por cada intento. Solo lectura. Qué estados cuentan como «salió» lo dice
// `correoDelDocumentoSalio`, la misma regla que la ficha de la factura.
//
// No devuelve ni la dirección ni el motivo del proveedor: el motivo puede llevar la dirección dentro.

import { prisma } from '../../../core/db/prisma';
import { correoDelDocumentoSalio } from '../../billing/domain/envioDelDocumento';

export type CorreoDelPresupuesto = {
  /** Algún intento salió. Puede ser `true` con el ÚLTIMO rebotado. */
  correoEnviado: boolean;
  /** El intento más reciente: su estado (`ESTADOS_CORREO`) y cuándo se hizo. `null` = ninguno. */
  ultimoCorreo: { status: string; at: Date } | null;
};

export async function correoDelPresupuesto(merchantId: number, quoteId: number): Promise<CorreoDelPresupuesto> {
  const filas = await prisma.emailMessage.findMany({
    where: { merchantId, relatedType: 'quote', relatedId: quoteId },
    select: { status: true, createdAt: true },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
  const ultima = filas[0];
  return {
    correoEnviado: correoDelDocumentoSalio(filas),
    ultimoCorreo: ultima ? { status: ultima.status, at: ultima.createdAt } : null,
  };
}
