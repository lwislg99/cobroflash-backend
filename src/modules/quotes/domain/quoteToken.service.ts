// src/modules/quotes/domain/quoteToken.service.ts — SCRUM-95
// Token OPACO público del presupuesto (patrón ensureChargeReceiptToken, SCRUM-74;
// Quote.id es autoincremental y NUNCA debe usarse como identificador público). Generado
// perezosamente la primera vez que se necesita un enlace (WhatsApp, email, bot, portal);
// estable en llamadas siguientes (mismo presupuesto → mismo token).
import crypto from 'crypto';
import type { PrismaClient } from '@prisma/client';

export async function ensureQuoteDecisionToken(
  quoteId: number,
  prisma: PrismaClient,
): Promise<string> {
  const leer = () => prisma.quote.findUnique({
    where: { id: quoteId },
    select: { decisionToken: true },
  });
  const quote = await leer();
  if (!quote) throw new Error('quote_not_found');
  if (quote.decisionToken) return quote.decisionToken;

  // SCRUM-2202d · la condición va en la escritura, como en `ensurePortalToken`: una llave puesta no se cambia,
  // y quien no la ha puesto devuelve la que quedó, que es la que abre.
  const token = crypto.randomBytes(16).toString('hex');
  const escrito = await prisma.quote.updateMany({
    where: { id: quoteId, decisionToken: null },
    data: { decisionToken: token },
  });
  if (escrito.count === 1) return token;
  const puesta = (await leer())?.decisionToken;
  if (!puesta) throw new Error('quote_not_found');
  return puesta;
}
