// src/modules/quotes/domain/entregaPorEnlace.ts — SCRUM-1297
//
// Copiar el enlace de un presupuesto cuenta como entregarlo (fundador, 27-nov-2026, «4-A», SCRUM-1297 c.22935).
//
// Qué presupuestos se entregaron así se sabe por el HISTORIAL, sin columna nueva: cada envío deja un
// `customer_events` de tipo `quote_sent`, y desde este ticket su `meta` dice de qué presupuesto es y por qué
// canal salió. Los envíos anteriores no llevan `meta`: esos presupuestos no tienen línea de enlace y siguen
// exactamente como estaban.
import { prisma } from '../../../core/db/prisma';
import { numeroVisibleDelPresupuesto } from './revision';

export type CanalDeEntrega = 'whatsapp' | 'email' | 'enlace';

/** El `meta` de una línea `quote_sent`. WhatsApp y correo lo escriben con esto; el enlace, a mano y con la misma forma, aquí abajo. */
export function metaDeEntrega(quoteId: number, canal: CanalDeEntrega) {
  return { quoteId, canal };
}

type PresupuestoParaEntregar = {
  id: number; merchantId: number; customerId: number; quoteNumber: number | null; revision: number;
};

/**
 * Borrador → enviado, con UNA línea en el historial. Devuelve si lo ha cambiado esta llamada.
 *
 * El `status: 'draft'` del `where` es lo que impide dos líneas con dos pulsaciones a la vez: la segunda
 * espera a la primera y ya no encuentra un borrador. Estado y línea van en la MISMA transacción, y no con
 * `recordCustomerEvent` (que se traga el fallo): un `sent` sin su línea recibiría el recordatorio de
 * WhatsApp, que es justo lo que este ticket prohíbe.
 *
 * La línea va sin importe: no hay nada que recortarle al Técnico.
 */
export async function entregarPorEnlace(quote: PresupuestoParaEntregar): Promise<boolean> {
  const documento = ['Presupuesto', numeroVisibleDelPresupuesto(quote)].filter(Boolean).join(' ');
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.quote.updateMany({
      where: { id: quote.id, merchantId: quote.merchantId, status: 'draft' },
      data: { status: 'sent' },
    });
    if (count !== 1) return false;
    await tx.customerEvent.create({
      data: {
        merchantId: quote.merchantId,
        customerId: quote.customerId,
        type: 'quote_sent',
        title: `${documento}: enlace copiado para enviárselo al cliente`,
        meta: { quoteId: quote.id, canal: 'enlace' },
      },
    });
    return true;
  });
}

type Entrega = { quoteId: number; canal: string; at: Date };

/**
 * Las entregas con canal de estos presupuestos. Por cliente y no por dentro del JSON (mismo criterio que
 * `existeEventoDePlan`): al fusionar clientes, presupuestos y eventos se mueven juntos.
 * Si la consulta falla, LANZA: «no he podido mirar» no es «no hay enlace».
 */
async function entregasDe(quotes: { id: number; merchantId: number; customerId: number }[]): Promise<Entrega[]> {
  const ids = new Set(quotes.map((q) => q.id));
  const eventos = await prisma.customerEvent.findMany({
    where: {
      merchantId: { in: [...new Set(quotes.map((q) => q.merchantId))] },
      customerId: { in: [...new Set(quotes.map((q) => q.customerId))] },
      type: 'quote_sent',
    },
    select: { meta: true, createdAt: true },
  });
  return eventos
    .map((e) => {
      const meta = e.meta as { quoteId?: unknown; canal?: unknown } | null;
      return { quoteId: Number(meta?.quoteId), canal: String(meta?.canal), at: e.createdAt };
    })
    .filter((e) => ids.has(e.quoteId));
}

/** ¿Se entregó este presupuesto copiando su enlace? Lo pregunta la ficha, para pintar «Enviada». */
export async function seEntregoPorEnlace(quote: { id: number; merchantId: number; customerId: number }): Promise<boolean> {
  return (await entregasDe([quote])).some((e) => e.canal === 'enlace');
}

/**
 * De estos presupuestos, los que NO deben recibir el recordatorio automático: se entregaron copiando el
 * enlace y no consta ningún envío de verdad (WhatsApp o correo) anterior a `corte`. El corte es el de
 * siempre, 24 h: copiar el enlace no pone en marcha ese reloj, lo pone el envío.
 */
export async function sinRecordatorioPorEnlace(
  quotes: { id: number; merchantId: number; customerId: number }[], corte: Date,
): Promise<Set<number>> {
  if (!quotes.length) return new Set();
  const entregas = await entregasDe(quotes);
  const enviadosDeVerdad = new Set(
    entregas.filter((e) => e.canal !== 'enlace' && e.at.getTime() <= corte.getTime()).map((e) => e.quoteId),
  );
  return new Set(
    entregas.filter((e) => e.canal === 'enlace' && !enviadosDeVerdad.has(e.quoteId)).map((e) => e.quoteId),
  );
}
