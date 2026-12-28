// src/modules/messaging/domain/unEnvioCadaVez.ts — SCRUM-2202
//
// Un envío cada vez: el mismo documento, al mismo destino y por la misma vía sale UNA vez cada dos
// minutos. Pasados, «Reenviar» vuelve a salir.
//
// Es el modelo de `parteWhatsApp.service.ts` (SCRUM-1688) para los demás envíos: antes de mandar se
// reserva una fila en `whatsapp_messages` bajo un cerrojo CORTO por negocio, y se habla con el
// proveedor ya fuera de él. Según lo que conteste:
//   · salió         → la reserva pasa a `sent`: la repetición contesta que salió y no manda nada. Salvo que el
//                     proveedor haya avisado después de que NO llegó: entonces deja de contar y se manda.
//   · no salió      → pasa a `failed`: se puede volver a intentar en el momento.
//   · no se sabe    → se queda en `queued`: la repetición dice que no está confirmado.
//   · murió a medias → igual que «no se sabe», y a los dos minutos deja de contar.
//
// LA RESERVA NO ES UN ENVÍO Y NADIE LA LEE COMO TAL. La fila del envío la sigue dejando quien manda.
// Por eso nace SIN cliente, SIN documento y SIN número en sus columnas: las listas, el chip de entrega,
// la ficha del cliente y el paquete de disputa buscan por ellas. No es `template`, así que no gasta tope
// ni entra en la tasa de entrega; las métricas de ventana la apartan con `sinReservasDeEnvio`. Lo que
// reserva va en `error`, que en estas filas nadie enseña. No se borra ninguna: la que ya no cuenta la vuelve
// a usar el siguiente envío del mismo negocio, y así no se acumulan.
//
// EL CONTENIDO FORMA PARTE DE LA CLAVE (`contenido`): si el documento ha cambiado, es otro envío y sale.
// ⚠️ Ahí NO puede ir nada que cambie por el propio envío ni que se cree al enviar (estado, fechas de
// envío, llaves del enlace): dos peticiones a la vez tendrían claves distintas y saldrían las dos.
import crypto from 'crypto';
import { prisma } from '../../../core/db/prisma';
import { WA_TEMPLATES } from '../../../integrations/whatsappTemplates';

/** 1748-1759 están cogidos. Uno por negocio: la reserva es corta y así dos envíos no reutilizan la misma fila. */
const UN_ENVIO_LOCK_NS = 1760;

const VENTANA_MS = 2 * 60 * 1000;

/** Cuánto se espera al primer envío, contado desde que empezó, antes de decir que no está confirmado. */
const ESPERA_AL_PRIMERO_MS = 6_000;
const PASO_MS = 150;

const MARCA_DE_RESERVA = 'reserva_de_envio';

/** El texto ya aprobado del parte (`parteWhatsApp.service.ts`), palabra por palabra. */
export const ENVIO_SIN_CONFIRMAR = 'Este envío todavía no está confirmado. Espera unos minutos y vuelve a mirar.';

/** Aparta las reservas de una consulta de mensajes. Las filas sin nombre SÍ cuentan (NULL <> x no es verdad en SQL). */
export function sinReservasDeEnvio<T extends object>(filtro: T) {
  return { ...filtro, AND: [{ OR: [{ templateName: null }, { templateName: { not: MARCA_DE_RESERVA } }] }] };
}

export type EnvioReservado = {
  merchantId: number;
  /** Qué se manda y por dónde. Dos envíos distintos del mismo documento no se estorban. */
  tipo: 'presupuesto_whatsapp' | 'presupuesto_correo' | 'albaran_para_firmar' | 'albaran_firmado';
  documentoId: number;
  destino: string;
  contenido: unknown;
};

export type ComoAcabo = 'salio' | 'no_salio' | 'sin_respuesta';

export type ResultadoDeUnEnvio<T> =
  | { repetido: false; resultado: T }
  /** No se ha mandado nada: ya había uno igual. Dice cómo acabó aquél. */
  | { repetido: true; elPrimero: ComoAcabo };

type ClienteDeLaBase = Pick<typeof prisma, '$transaction' | 'whatsAppMessage'>;

function claveDe(e: EnvioReservado): string {
  const huella = crypto.createHash('sha256').update(JSON.stringify([e.destino, e.contenido])).digest('hex');
  return `${e.tipo}:${e.documentoId}:${huella}`;
}

type Reserva = { id: number; merchantId: number; error: string; createdAt: Date };

/** Cómo se reconoce la fila que deja cada WhatsApp. El de ventana lleva el nombre de la plantilla que ahorra. */
const FILA_DEL_WHATSAPP = {
  presupuesto_whatsapp: { relatedType: 'quote', templateName: WA_TEMPLATES.quoteDecision },
  albaran_para_firmar: { relatedType: 'albaran', templateName: WA_TEMPLATES.albaranParaFirmar },
  albaran_firmado: { relatedType: 'albaran', templateName: WA_TEMPLATES.albaranFirmado },
} as const;

/**
 * El proveedor lo aceptó y DESPUÉS avisó de que no llegó. Se lee en la fila del envío, no en la reserva.
 * Sólo vale un fallo con identificador del proveedor: sin él es un intento que no salió (el botón que se
 * rechaza antes de la plantilla). Y si hay otra fila viva, alguien ya lo ha mandado: no cuenta como perdido.
 */
async function seSabeQueNoLlego(tx: Pick<typeof prisma, 'whatsAppMessage' | 'emailMessage'>, e: EnvioReservado, desde: Date): Promise<boolean> {
  if (e.tipo === 'presupuesto_correo') {
    const correos = await tx.emailMessage.findMany({
      where: { merchantId: e.merchantId, relatedType: 'quote', relatedId: e.documentoId, toEmail: e.destino, createdAt: { gte: desde } },
      select: { status: true, providerId: true },
    });
    const perdido = (estado: string) => estado === 'rebotado' || estado === 'fallo_envio';
    return correos.some((c) => perdido(c.status) && c.providerId) && correos.every((c) => perdido(c.status));
  }
  const { relatedType, templateName } = FILA_DEL_WHATSAPP[e.tipo];
  const filas = await tx.whatsAppMessage.findMany({
    where: { merchantId: e.merchantId, relatedType, relatedId: e.documentoId, toPhone: e.destino, templateName, createdAt: { gte: desde } },
    select: { status: true, waMessageId: true },
  });
  return filas.some((f) => f.status === 'failed' && f.waMessageId) && !filas.some((f) => f.status !== 'failed');
}

/** Reserva el envío, o devuelve la reserva que ya lo ocupa. LANZA si la base no contesta: entonces no se manda. */
async function reservar(db: ClienteDeLaBase, e: EnvioReservado): Promise<Reserva & { mia: boolean }> {
  const { merchantId } = e;
  const error = claveDe(e);
  const createdAt = new Date();
  const caducaron = new Date(createdAt.getTime() - VENTANA_MS);
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${UN_ENVIO_LOCK_NS}::int, ${merchantId}::int)`;
    const [otra] = await tx.whatsAppMessage.findMany({
      where: { merchantId, templateName: MARCA_DE_RESERVA, error, status: { not: 'failed' }, createdAt: { gt: caducaron } },
      select: { id: true, createdAt: true, status: true },
      take: 1,
    });
    if (otra && !(otra.status === 'sent' && await seSabeQueNoLlego(tx, e, otra.createdAt))) return { mia: false, id: otra.id, merchantId, error, createdAt: otra.createdAt };

    const nueva = { status: 'queued', error, createdAt };
    const [libre] = otra ? [otra] : await tx.whatsAppMessage.findMany({
      where: { merchantId, templateName: MARCA_DE_RESERVA, OR: [{ status: 'failed' }, { createdAt: { lte: caducaron } }] },
      select: { id: true },
      take: 1,
    });
    const { id } = libre
      ? await tx.whatsAppMessage.update({ where: { id: libre.id }, data: nueva, select: { id: true } })
      : await tx.whatsAppMessage.create({
        data: { ...nueva, merchantId, templateName: MARCA_DE_RESERVA, type: 'service', costEstimate: 0 },
        select: { id: true },
      });
    return { mia: true, id, merchantId, error, createdAt };
  });
}

/** Cómo acabó el primero. Si sigue en marcha se le espera un poco: dos toques seguidos contestan lo mismo. */
async function comoAcaboElPrimero(db: ClienteDeLaBase, { id, merchantId, error, createdAt }: Reserva): Promise<ComoAcabo> {
  for (;;) {
    const fila = await db.whatsAppMessage.findFirst({ where: { id, merchantId, error }, select: { status: true } });
    if (!fila || fila.status === 'failed') return 'no_salio';
    if (fila.status === 'sent') return 'salio';
    if (Date.now() - createdAt.getTime() >= ESPERA_AL_PRIMERO_MS) return 'sin_respuesta';
    await new Promise((r) => setTimeout(r, PASO_MS));
  }
}

/**
 * Nunca lanza: aquí ya se ha hablado con el proveedor, y un apunte que falla no cambia lo que pasó. Pide
 * la reserva TAL COMO la hizo: si tardó tanto que otro envío ya usa la fila, no la toca.
 */
async function cerrar(db: ClienteDeLaBase, { id, merchantId, error, createdAt }: Reserva, como: ComoAcabo): Promise<void> {
  if (como === 'sin_respuesta') return;
  try {
    await db.whatsAppMessage.updateMany({
      where: { id, merchantId, error, createdAt },
      data: { status: como === 'salio' ? 'sent' : 'failed' },
    });
  } catch (err) {
    console.error('[un-envio] la reserva no se ha podido cerrar; caduca sola:', (err as Error)?.message || err);
  }
}

/**
 * Manda con `enviar` si no hay ya un envío igual en los últimos dos minutos. Lo que haya que preparar
 * para el envío (llaves del enlace, PDF, marcas) va DENTRO de `enviar`: así sólo lo hace el que manda.
 * Si `enviar` lanza, se entiende que no llegó a salir: quien hable con un proveedor que lanza sin
 * haber dicho que no, que lo recoja y devuelva `sin_respuesta`.
 */
export async function unEnvioCadaVez<T>(
  envio: EnvioReservado,
  enviar: () => Promise<{ como: ComoAcabo; resultado: T }>,
  db: ClienteDeLaBase = prisma,
): Promise<ResultadoDeUnEnvio<T>> {
  const reserva = await reservar(db, envio);
  if (!reserva.mia) return { repetido: true, elPrimero: await comoAcaboElPrimero(db, reserva) };
  let como: ComoAcabo = 'no_salio';
  try {
    const hecho = await enviar();
    como = hecho.como;
    return { repetido: false, resultado: hecho.resultado };
  } finally {
    await cerrar(db, reserva, como);
  }
}

/** Traduce lo que contesta `whatsapp.ts` (`ok` y `desenlace`, SCRUM-1477). */
export function comoAcaboElWhatsApp(r: { ok?: boolean; desenlace?: string } | null | undefined): ComoAcabo {
  if (r?.ok) return 'salio';
  return r?.desenlace === 'sin_respuesta' ? 'sin_respuesta' : 'no_salio';
}
