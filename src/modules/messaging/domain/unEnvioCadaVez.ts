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
// Por eso nace SIN cliente, SIN documento (`related_type` = `reserva`) y SIN número: las listas, el chip de entrega,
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

/** Va en `related_type`, con el negocio en `related_id`: no es ningún documento, y así se encuentran por su índice. */
const DE_QUIEN_ES_LA_RESERVA = 'reserva';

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
  | { repetido: true; elPrimero: ComoAcabo; motivo?: string };

type ClienteDeLaBase = Pick<typeof prisma, '$transaction' | 'whatsAppMessage'>;

const huella = (x: unknown) => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');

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
      where: { merchantId: e.merchantId, relatedType: 'quote', relatedId: e.documentoId, toEmail: e.destino, createdAt: { gt: desde } },
      select: { status: true, providerId: true },
    });
    const perdido = (estado: string) => estado === 'rebotado' || estado === 'fallo_envio';
    return correos.some((c) => perdido(c.status) && c.providerId) && correos.every((c) => perdido(c.status));
  }
  const { relatedType, templateName } = FILA_DEL_WHATSAPP[e.tipo];
  const filas = await tx.whatsAppMessage.findMany({
    where: { merchantId: e.merchantId, relatedType, relatedId: e.documentoId, toPhone: e.destino, templateName, createdAt: { gt: desde } },
    select: { status: true, waMessageId: true },
  });
  return filas.some((f) => f.status === 'failed' && f.waMessageId) && !filas.some((f) => f.status !== 'failed');
}

type Reserva = { id: number; merchantId: number; clave: string; createdAt: Date };

/**
 * Reserva el envío, o devuelve la reserva que ya lo ocupa. LANZA si la base no contesta: entonces no se manda.
 * Sólo cuenta la ÚLTIMA de ese documento, a ese destino y por esa vía: si después salió otro contenido, lo que
 * el cliente tiene delante es eso, y volver al de antes es otro envío.
 */
async function reservar(db: ClienteDeLaBase, e: EnvioReservado): Promise<Reserva & { mia: boolean }> {
  const { merchantId } = e;
  const deEste = `${e.tipo}:${e.documentoId}:${huella(e.destino)}:`;
  const clave = deEste + huella(e.contenido);
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${UN_ENVIO_LOCK_NS}::int, ${merchantId}::int)`;
    // Todas las del negocio, por el índice (related_type, related_id): son tantas como envíos caben en dos minutos.
    const filas = await tx.whatsAppMessage.findMany({
      where: { merchantId, relatedType: DE_QUIEN_ES_LA_RESERVA, relatedId: merchantId, templateName: MARCA_DE_RESERVA },
      select: { id: true, createdAt: true, status: true, error: true },
    });
    const caducaron = new Date(Date.now() - VENTANA_MS);
    const [ultima] = filas
      .filter((f) => f.status !== 'failed' && f.createdAt > caducaron && f.error?.startsWith(deEste))
      .sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime());
    if (ultima?.error === clave && !(ultima.status === 'sent' && await seSabeQueNoLlego(tx, e, ultima.createdAt))) {
      return { mia: false, id: ultima.id, merchantId, clave, createdAt: ultima.createdAt };
    }

    // Dentro del cerrojo, y siempre DESPUÉS de la anterior: el orden entre ellas es lo que decide.
    const createdAt = new Date(Math.max(Date.now(), (ultima?.createdAt.getTime() ?? 0) + 1));
    const nueva = { status: 'queued', error: clave, createdAt };
    const libre = filas.find((f) => f.createdAt <= caducaron);
    const { id } = libre
      ? await tx.whatsAppMessage.update({ where: { id: libre.id }, data: nueva, select: { id: true } })
      : await tx.whatsAppMessage.create({
        data: {
          ...nueva, merchantId, relatedType: DE_QUIEN_ES_LA_RESERVA, relatedId: merchantId, templateName: MARCA_DE_RESERVA, type: 'service', costEstimate: 0,
        },
        select: { id: true },
      });
    return { mia: true, id, merchantId, clave, createdAt };
  });
}

/** Cómo acabó el primero. Si sigue en marcha se le espera un poco: dos toques seguidos contestan lo mismo. */
async function comoAcaboElPrimero(db: ClienteDeLaBase, { id, merchantId, clave, createdAt }: Reserva): Promise<{ elPrimero: ComoAcabo; motivo?: string }> {
  for (;;) {
    const fila = await db.whatsAppMessage.findFirst({ where: { id, merchantId }, select: { status: true, error: true } });
    if (!fila || fila.status === 'failed') return { elPrimero: 'no_salio', motivo: fila?.error?.slice(clave.length + 1) || undefined };
    if (fila.status === 'sent') return { elPrimero: 'salio' };
    if (Date.now() - createdAt.getTime() >= ESPERA_AL_PRIMERO_MS) return { elPrimero: 'sin_respuesta' };
    await new Promise((r) => setTimeout(r, PASO_MS));
  }
}

/**
 * Nunca lanza: aquí ya se ha hablado con el proveedor, y un apunte que falla no cambia lo que pasó. Pide
 * la reserva TAL COMO la hizo: si tardó tanto que otro envío ya usa la fila, no la toca. El motivo de un
 * fallo se queda detrás de la clave, para que quien esperaba conteste el mismo.
 */
async function cerrar(db: ClienteDeLaBase, { id, merchantId, clave, createdAt }: Reserva, como: ComoAcabo, motivo?: string): Promise<void> {
  if (como === 'sin_respuesta') return;
  try {
    await db.whatsAppMessage.updateMany({
      where: { id, merchantId, error: clave, createdAt },
      data: como === 'salio' ? { status: 'sent' } : { status: 'failed', error: `${clave} ${motivo ?? ''}` },
    });
  } catch (err) {
    console.error('[un-envio] la reserva no se ha podido cerrar; caduca sola:', (err as Error)?.message || err);
  }
}

/**
 * Manda con `enviar` si no hay ya un envío igual en los últimos dos minutos. Lo que haya que preparar
 * para el envío (llaves del enlace, PDF, marcas) va DENTRO de `enviar`: así sólo lo hace el que manda.
 * Justo antes de hablar con el proveedor, `enviar` avisa con `empiezaASalir`. Si lanza antes de avisar, no
 * llegó a salir; si lanza después, no se sabe, aunque el fallo sea de otra cosa.
 */
export async function unEnvioCadaVez<T>(
  envio: EnvioReservado,
  enviar: (empiezaASalir: () => void) => Promise<{ como: ComoAcabo; resultado: T; motivo?: string }>,
  db: ClienteDeLaBase = prisma,
): Promise<ResultadoDeUnEnvio<T>> {
  const reserva = await reservar(db, envio);
  if (!reserva.mia) return { repetido: true, ...await comoAcaboElPrimero(db, reserva) };
  let como: ComoAcabo = 'no_salio';
  let motivo: string | undefined;
  try {
    const hecho = await enviar(() => { como = 'sin_respuesta'; });
    ({ como, motivo } = hecho);
    return { repetido: false, resultado: hecho.resultado };
  } finally {
    await cerrar(db, reserva, como, motivo);
  }
}

/** Traduce lo que contesta `whatsapp.ts` (`ok` y `desenlace`, SCRUM-1477). */
export function comoAcaboElWhatsApp(r: { ok?: boolean; desenlace?: string } | null | undefined): ComoAcabo {
  if (r?.ok) return 'salio';
  return r?.desenlace === 'sin_respuesta' ? 'sin_respuesta' : 'no_salio';
}
