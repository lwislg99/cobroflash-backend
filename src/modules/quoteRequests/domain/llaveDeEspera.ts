// src/modules/quoteRequests/domain/llaveDeEspera.ts — SCRUM-2063 paso ④ · la llave de `/espera/:token`.
//
// Una solicitud apuntada a mano nace con su llave (`POST /admin/quote-requests`). Las que llegan por el bot,
// por el portal o por un sembrador nacen SIN ella, y se la pone esto la primera vez que el profesional pide
// el enlace: es su camino de curación, el mismo papel que `ensurePortalToken` con el portal (SCRUM-793).
//
// Una vez puesta NO cambia: el enlace que ya se mandó sigue valiendo. Por eso la condición
// `esperaToken: null` va en el `WHERE` de la escritura y no en un `if` previo: dos peticiones a la vez no
// pueden dejar un enlace muerto. Si gana la otra, se devuelve la suya.
import { prisma } from '../../../core/db/prisma';
import { generarLlaveDeEspera } from './listaDeEspera';

/** La llave de la solicitud `id` de ESTE comercio, creándola si no tenía. `null` si no es suya o no existe. */
export async function asegurarLlaveDeEspera(merchantId: number, id: number): Promise<string | null> {
  const fila = await prisma.quoteRequest.findFirst({
    where: { id, merchantId },
    select: { esperaToken: true },
  });
  if (!fila) return null;
  if (fila.esperaToken) return fila.esperaToken;

  const nueva = generarLlaveDeEspera();
  const escrito = await prisma.quoteRequest.updateMany({
    where: { id, merchantId, esperaToken: null },
    data: { esperaToken: nueva },
  });
  if (escrito.count === 1) return nueva;

  const yaPuesta = await prisma.quoteRequest.findFirst({
    where: { id, merchantId },
    select: { esperaToken: true },
  });
  return yaPuesta?.esperaToken ?? null;
}
