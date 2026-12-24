// SCRUM-2191c · AL ANULAR UNA FACTURA SE CIERRAN LAS PÁGINAS DE STRIPE QUE SU COBRO TUVIERA ABIERTAS.
//
// La puerta de SCRUM-2191 impide EMPEZAR un pago; quien ya estaba dentro de la página de Stripe podía
// terminarlo. Se llama DESPUÉS de anular y fuera de su transacción, y NUNCA lanza: si Stripe falla, la
// factura queda anulada igual, el fallo va al log, y la página caduca sola (`payCard.routes.ts`).
import { prisma } from '../../../core/db/prisma';
import { stripe } from '../../../integrations/stripe';
import { cobroDeFacturaAnulada } from './cobroDeFacturaAnulada';

/** Lo más que Stripe deja viva una página de pago: más atrás ya no puede quedar ninguna abierta. */
const VIDA_MAXIMA_MS = 24 * 60 * 60 * 1000;

type Factura = { id: number; merchantId: number; number: string; chargeId: number | null; quoteId: number | null };

export async function cerrarPagosDeStripe(factura: Factura): Promise<void> {
  if (!stripe) return;
  const { merchantId } = factura; // regla 2: todo lo que se lee va con el comercio de la factura
  const apuntar = (que: string, e: unknown) =>
    console.error(`[annul] SCRUM-2191c ${factura.number}: no se pudo cerrar ${que} en Stripe:`, (e as Error)?.message || e);
  try {
    // El cobro de la factura o, si no tiene, el de su presupuesto: los dos caminos de `cobroDeFacturaAnulada`.
    const chargeId = factura.chargeId ?? (factura.quoteId === null ? null
      : (await prisma.quote.findFirst({ where: { id: factura.quoteId, merchantId }, select: { chargeId: true } }))?.chargeId ?? null);
    if (chargeId === null) return;
    // Con otra factura viva en el mismo cobro, ese pago se sigue debiendo: no se cierra.
    if (!(await cobroDeFacturaAnulada({ id: chargeId, merchantId }))) return;

    const abiertas = await prisma.event.findMany({
      where: { chargeId, type: 'card_session_created', charge: { merchantId }, ts: { gte: new Date(Date.now() - VIDA_MAXIMA_MS) } },
      select: { payload: true },
    });
    if (abiertas.length === 0) return;
    const comercio = await prisma.merchant.findUnique({ where: { id: merchantId }, select: { stripeAccountId: true } });

    for (const { payload } of abiertas) {
      const { session_id: sesion, connect } = (payload ?? {}) as { session_id?: string; connect?: boolean };
      if (!sesion) continue;
      try {
        // La página vive en la cuenta donde se creó (SCRUM-923): pedirla a otra da `resource_missing`.
        if (connect && !comercio?.stripeAccountId) throw new Error('el comercio ya no tiene cuenta conectada');
        const cuenta = connect ? { stripeAccount: comercio!.stripeAccountId! } : undefined;
        const { status } = await stripe.checkout.sessions.retrieve(sesion, cuenta);
        if (status !== 'open') continue; // ya caducó, o ya se pagó: ese pago lo registra su aviso, como siempre
        await stripe.checkout.sessions.expire(sesion, cuenta);
      } catch (e) {
        apuntar(`la página ${sesion}`, e); // y se sigue con las demás
      }
    }
  } catch (e) {
    apuntar('las páginas de pago', e);
  }
}
