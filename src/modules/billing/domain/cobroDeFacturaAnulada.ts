// SCRUM-2191 · ¿Este cobro es de una factura ANULADA? SCRUM-2190d · ¿O de una RECTIFICADA por el importe
// entero y sin cobrar? Las dos se contestan igual: ya no se debe.
//
// Anular escribe sólo el estado de la factura: su cobro sigue `pending`, y con él el enlace de pago que
// el cliente ya tenía. Lo preguntan las puertas donde EMPIEZA un pago. Las que registran uno que ya ha
// llegado (`/webhooks/*`, `confirm-bizum`, `/pay/bizum/:token/claimed`) no lo miran a propósito: el
// dinero que entró no se esconde, y que la factura no vuelva de anulada lo guarda SCRUM-502.
//
// Sólo es anulada si hay alguna factura y NINGUNA vive: un cobro sin factura todavía, o con otra
// pendiente, se paga igual que siempre. Manda la factura enlazada al cobro; si no hay, la que cuelga del
// presupuesto de ese cobro y no tiene otro (los dos caminos por los que `psp.routes.ts` la encuentra).
//
// La R1 copia el presupuesto de su original y nace pagada y sin cobro: no cuenta como viva. Tampoco
// cierra nada por sí sola, porque su original puede ser de OTRO cobro del mismo presupuesto.
import { prisma } from '../../../core/db/prisma';
import { ESTADO_ANULADA } from '../../system/invoiceAdmin';
import { rectificadasSinCobrar } from './rectificadaEntera'; // SCRUM-2190d

export async function cobroDeFacturaAnulada(cobro: { id: number; merchantId: number }): Promise<boolean> {
  const { id: chargeId, merchantId } = cobro; // regla 2: siempre con el comercio del cobro
  const select = { id: true };
  const viva = { not: ESTADO_ANULADA };
  const parejas = await rectificadasSinCobrar([merchantId]);
  const noViven = parejas.flatMap((p) => [p.originalId, p.r1Id]);
  const rectificadas = parejas.map((p) => p.originalId);
  const muerta = [{ status: ESTADO_ANULADA }, { id: { in: rectificadas } }];
  if (await prisma.invoice.findFirst({ where: { chargeId, merchantId, status: viva, id: { notIn: noViven } }, select })) return false;
  if (await prisma.invoice.findFirst({ where: { chargeId, merchantId, OR: muerta }, select })) return true;

  const presupuesto = await prisma.quote.findFirst({ where: { chargeId, merchantId }, select });
  if (!presupuesto) return false;
  const quoteId = presupuesto.id;
  if (await prisma.invoice.findFirst({ where: { quoteId, chargeId: null, merchantId, status: viva, id: { notIn: noViven } }, select })) return false;
  return !!(await prisma.invoice.findFirst({ where: { quoteId, chargeId: null, merchantId, OR: muerta }, select }));
}
