// SCRUM-2191 · ¿Este cobro es de una factura ANULADA?
//
// Anular escribe sólo el estado de la factura: su cobro sigue `pending`, y con él el enlace de pago que
// el cliente ya tenía. Lo preguntan las puertas donde EMPIEZA un pago. Las que registran uno que ya ha
// llegado (`/webhooks/*`, `confirm-bizum`, `/pay/bizum/:token/claimed`) no lo miran a propósito: el
// dinero que entró no se esconde, y que la factura no vuelva de anulada lo guarda SCRUM-502.
//
// Sólo es anulada si hay alguna factura y NINGUNA vive: un cobro sin factura todavía, o con otra
// pendiente, se paga igual que siempre. Manda la factura enlazada al cobro; si no hay, la que cuelga del
// presupuesto de ese cobro y no tiene otro (los dos caminos por los que `psp.routes.ts` la encuentra).
import { prisma } from '../../../core/db/prisma';
import { ESTADO_ANULADA } from '../../system/invoiceAdmin';

/** `null` = no hay ninguna factura ahí. */
async function anuladas(where: { merchantId: number; chargeId: number | null; quoteId?: number }): Promise<boolean | null> {
  if (await prisma.invoice.findFirst({ where: { ...where, status: { not: ESTADO_ANULADA } }, select: { id: true } })) return false;
  return (await prisma.invoice.findFirst({ where: { ...where, status: ESTADO_ANULADA }, select: { id: true } })) ? true : null;
}

export async function cobroDeFacturaAnulada(cobro: { id: number; merchantId: number }): Promise<boolean> {
  const { id: chargeId, merchantId } = cobro; // regla 2: siempre con el comercio del cobro
  const directas = await anuladas({ chargeId, merchantId });
  if (directas !== null) return directas;
  const presupuesto = await prisma.quote.findFirst({ where: { chargeId, merchantId }, select: { id: true } });
  if (!presupuesto) return false;
  return (await anuladas({ quoteId: presupuesto.id, merchantId, chargeId: null })) === true;
}
