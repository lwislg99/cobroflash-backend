// WA-0b (master J4) — Log y estados de entrega de mensajes de WhatsApp.
// TOLERANTE: si la tabla `whatsapp_messages` aún no existe en prod (db push pendiente),
// cada función captura el error y la app sigue funcionando (patrón ENT-3). Así el código
// se puede desplegar ANTES de aplicar la migración, sin romper el envío de mensajes.
import { prisma } from '../../../core/db/prisma';
import { normalizePhone } from '../../../core/utils/utils';
import { canalDeWhatsApp } from '../../../core/contacto/canalDeWhatsApp';
import { rescatarSiVentanaCerrada } from './rescateDeAvisos';
import { sinReservasDeEnvio } from './unEnvioCadaVez'; // SCRUM-2202
import { zonaDelMerchant, diaNaturalEn, mesNaturalEn, inicioDelDiaEn } from '../../../core/zonaDelMerchant';
import { WA_TEMPLATES } from '../../../integrations/whatsappTemplates';
import { getEntitlements } from '../../../core/entitlements';

// Coste estimado por plantilla Utility en España (tarifas Meta 2026, master J1 ~0,023 €).
// Los service messages (dentro de ventana 24h) son gratis.
export const WA_UTILITY_COST_ES = 0.023;

// 'template' = plantilla pagada · 'service' = texto/interactivo en ventana (0 €) ·
// 'inbound' = mensaje ENTRANTE del cliente (A5.2: abre/renueva la ventana de 24 h)
export type WaMsgType = 'template' | 'service' | 'inbound';
export type WaRelatedType = 'quote' | 'invoice' | 'charge' | 'albaran' | 'review' | 'parte'; // SCRUM-47: albarán firmado · SCRUM-227: petición de reseña Google · SCRUM-1688: parte firmado

export interface RecordWaMessageInput {
  merchantId: number;
  customerId?: number | null;
  /**
   * SCRUM-529 · El número al que se mandó, TAL CUAL se le dio al proveedor (`to`). No sale de la
   * ficha del cliente: la ficha se corrige, y con ella se perdía a dónde fue el envío anterior.
   * OBLIGATORIO en el tipo a propósito: un envío nuevo que no lo pase no compila. `null` sólo si
   * de verdad no hay número.
   */
  toPhone: string | null;
  type: WaMsgType;
  templateName?: string | null;
  waMessageId?: string | null;
  status?: string;            // default 'sent' al registrar un envío OK
  error?: string | null;
  relatedType?: WaRelatedType | null;
  relatedId?: number | null;
  costEstimate?: number | null;
}

/** Registra un mensaje enviado (o fallido). Nunca lanza. El fallo se espera (SCRUM-1631); lo que salió, no. */
export async function recordWaMessage(input: RecordWaMessageInput): Promise<void> {
  try {
    await prisma.whatsAppMessage.create({
      data: {
        merchantId: input.merchantId,
        customerId: input.customerId ?? null,
        toPhone: input.toPhone ?? null,
        type: input.type,
        templateName: input.templateName ?? null,
        waMessageId: input.waMessageId ?? null,
        status: input.status ?? 'sent',
        error: input.error ?? null,
        relatedType: input.relatedType ?? null,
        relatedId: input.relatedId ?? null,
        costEstimate:
          input.costEstimate ??
          (input.type === 'template' ? WA_UTILITY_COST_ES : 0),
      },
    });
  } catch (err: any) {
    // Tabla aún no migrada en prod, u otro fallo: no romper el flujo de envío
    console.error('[WA-0b] recordWaMessage omitido:', err?.message || err);
  }
}

// ── SCRUM-1513 · El tope de plantillas se decide y se apunta en el MISMO instante ──────────
// Medido contra PostgreSQL 16 (Jira c.18973): con el tope en 100, una entrega del webhook con 120
// mensajes sacaba de 113 a 120 plantillas, y 120 peticiones a la vez, 120. El tope era un `count`
// y la fila que ese `count` cuenta se escribía DESPUÉS de hablar con el proveedor: todas las
// preguntas se contestaban antes de la primera fila.
//
// Lo que cierra (opción C, GO del fundador en c.18988): un cerrojo CORTO por comercio, y dentro
// de él la pregunta y la fila. La fila nace en `queued` —estado que ya está en el máster y que
// hasta hoy no escribía nadie— y se resuelve al volver del proveedor, ya FUERA del cerrojo: no se
// retiene ninguna conexión mientras el proveedor contesta.
//
// Qué cuenta para el tope: lo que tiene identificador del proveedor O sigue en `queued`.
//   · el proveedor dijo que NO  → `failed`: devuelve el hueco (P1).
//   · no se sabe si salió       → se queda en `queued`: OCUPA hueco hasta la medianoche del comercio (P2). Es
//     mandar de menos a propósito: un solo número para todos los comercios, y pasarse cuesta más
//     que quedarse corto.
//
// La reserva nace SIN documento asociado, y sólo lo recibe cuando deja de estar en `queued`. El
// paquete de disputa (`invoicesAdmin.routes.ts`) imprime el estado de cada mensaje del documento
// tal cual: así no llega a imprimir un estado sin resolver.
//
// El espacio del cerrojo es propio: 1748, 1749 y 1750 son de la emisión y no se comparten.
const TOPE_WA_LOCK_NS = 1751;

// ── SCRUM-1596b · Los avisos al PROFESIONAL tienen su tope, y no gastan el de los clientes ──────
// Decisión del fundador (SCRUM-1596 c.20602, «Tope propio, fuera del cupo»): la plantilla
// `merchant_alert_es` va al profesional, no a un cliente. Medido en c.20601: compartía el cupo de
// comercio, y con 99 gastadas el aviso se llevaba la última y la siguiente al cliente ya no salía.
// Ahora cuenta sólo contra los suyos (30 por comercio y día) y el cupo de comercio no la cuenta.
// El que no cabe se pierde y queda anotado como `daily_cap`. Sin esquema: se cuenta por el nombre.
// Los avisos por texto (ventana abierta) no pasan por aquí: siguen gastando 0.
const TOPE_AVISOS_AL_PROFESIONAL = 30;
const PLANTILLA_AVISO_AL_PROFESIONAL = WA_TEMPLATES.merchantAlert;

export type ReservaDePlantilla =
  | { ok: true; id: number }
  | { ok: false; reason: 'daily_cap' | 'customer_daily_cap'; cuenta: number; tope: number };

/**
 * Pregunta los dos topes y, si cabe, deja la fila apuntada en `queued`. Todo bajo el cerrojo del
 * comercio. LANZA si la base no contesta: qué se hace entonces lo decide quien llama.
 */
/** El cliente de la base lo pasa quien llama: es el suyo, y es el que un test dobla. */
type ClienteDeLaBase = typeof prisma;

/**
 * Qué es una «plantilla de hoy» de un comercio. Lo preguntan DOS: el tope (`reservarPlantilla`) y el
 * «Hoy» del panel (`getWhatsAppMetrics`), y los dos lo piden aquí (SCRUM-1522, Jira c.19157): con
 * una definición cada uno, el panel enseñaba 87 mientras el tope contaba 100 y bloqueaba el envío.
 *
 * «Hoy» es el día del COMERCIO (c.19001), no el del servidor: con el reloj del proceso, que va en
 * UTC, a un profesional de la península el cupo se le reiniciaba a la 01:00 o a las 02:00 de su
 * madrugada. Y cuenta lo que tiene identificador del proveedor o sigue en `queued`: un rechazo
 * devuelve el hueco, así que no es una plantilla de hoy para ninguno de los dos.
 */
function plantillasDeHoy(merchantId: number, zona: string, ahora: Date) {
  return plantillasDesde(merchantId, inicioDelDiaEn(diaNaturalEn(ahora, zona), zona));
}

/**
 * Lo mismo desde el instante que se pida. Lo usan «hoy» y «este mes» (el uso razonable de W2,
 * SCRUM-2120): una sola definición de qué plantilla cuenta, para que las dos cuentas no se separen.
 */
function plantillasDesde(merchantId: number, desde: Date) {
  return {
    merchantId,
    type: 'template',
    createdAt: { gte: desde },
    OR: [{ waMessageId: { not: null } }, { status: 'queued' }],
  };
}

/**
 * Lo mismo, sin los avisos al profesional: es lo que gasta el cupo de los clientes (SCRUM-1596b). Lo
 * piden el tope y el «Hoy» del panel, para que los dos sigan contando lo mismo (SCRUM-1597 c.20635).
 * Las filas sin nombre SÍ cuentan: `{ not }` a secas las dejaría fuera en SQL (NULL <> x no es verdad).
 */
function sinLosAvisosAlProfesional<T extends object>(filtro: T) {
  return {
    ...filtro,
    AND: [{ OR: [{ templateName: null }, { templateName: { not: PLANTILLA_AVISO_AL_PROFESIONAL } }] }],
  };
}

export async function reservarPlantilla(db: ClienteDeLaBase, input: {
  merchantId: number;
  customerId?: number | null;
  /** SCRUM-529 · La reserva nace ANTES de hablar con el proveedor: si no lo lleva ella, no lo lleva nadie. */
  toPhone: string | null;
  templateName?: string | null;
  topeComercio: number;
  topeCliente: number;
}): Promise<ReservaDePlantilla> {
  return db.$transaction(
    async (tx) => {
      // La zona la resuelve `zonaDelMerchant` y nadie más: no sale del país (dentro de `ES` hay dos
      // husos), y sin declarar cae a UTC, que es lo que ya se hacía.
      // Se lee ANTES de pedir el cerrojo: es una lectura que no necesita turno.
      const comercio = await tx.merchant.findUnique({ where: { id: input.merchantId }, select: { timezone: true } });
      const cuentaParaElTope = plantillasDeHoy(input.merchantId, zonaDelMerchant(comercio), new Date());

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${TOPE_WA_LOCK_NS}::int, ${input.merchantId}::int)`;

      if (input.templateName === PLANTILLA_AVISO_AL_PROFESIONAL) {
        const avisosHoy = await tx.whatsAppMessage.count({
          where: { ...cuentaParaElTope, templateName: PLANTILLA_AVISO_AL_PROFESIONAL },
        });
        if (avisosHoy >= TOPE_AVISOS_AL_PROFESIONAL) {
          return { ok: false as const, reason: 'daily_cap' as const, cuenta: avisosHoy, tope: TOPE_AVISOS_AL_PROFESIONAL };
        }
      } else {
        const sinLosAvisos = sinLosAvisosAlProfesional(cuentaParaElTope);
        const sentToday = await tx.whatsAppMessage.count({ where: sinLosAvisos });
        if (sentToday >= input.topeComercio) {
          return { ok: false as const, reason: 'daily_cap' as const, cuenta: sentToday, tope: input.topeComercio };
        }

        if (input.customerId) {
          const toCustomerToday = await tx.whatsAppMessage.count({ where: { ...sinLosAvisos, customerId: input.customerId } });
          if (toCustomerToday >= input.topeCliente) {
            return { ok: false as const, reason: 'customer_daily_cap' as const, cuenta: toCustomerToday, tope: input.topeCliente };
          }
        }
      }

      const fila = await tx.whatsAppMessage.create({
        data: {
          merchantId: input.merchantId,
          customerId: input.customerId ?? null,
          toPhone: input.toPhone ?? null,
          type: 'template',
          templateName: input.templateName ?? null,
          status: 'queued',
          costEstimate: WA_UTILITY_COST_ES,
        },
        select: { id: true },
      });
      return { ok: true as const, id: fila.id };
    },
    // SIN opciones propias, a propósito (SCRUM-728 ③): valen las de Prisma, 2 s para conseguir turno
    // y 5 s de transacción. Medido el 8-oct-2026 contra PostgreSQL 16.13 en loopback
    // (docs/master/evidencias/SCRUM-1513f): una reserva sola tarda unos 2 ms; 2.000 a la vez del
    // mismo comercio caben; con 4.000, las que no consiguen turno LANZAN a los 2 s — y qué hace el
    // envío entonces lo decide quien llama. Subir la espera no cierra eso: sólo lo aleja.
  );
}

/**
 * Resuelve una reserva al volver del proveedor. Nunca lanza.
 *   · `enviada`       → `sent`, con el identificador del proveedor y su documento.
 *   · `rechazada`     → `failed`, con su documento: devuelve el hueco.
 *   · `sin_respuesta` → se queda en `queued` y sin documento: ocupa el hueco. Sólo se anota el motivo.
 */
export async function resolverReservaDePlantilla(
  db: ClienteDeLaBase,
  id: number,
  desenlace:
    | { como: 'enviada'; waMessageId: string | null; relatedType?: WaRelatedType | null; relatedId?: number | null }
    | { como: 'rechazada'; error: string; relatedType?: WaRelatedType | null; relatedId?: number | null }
    | { como: 'sin_respuesta'; error: string },
): Promise<void> {
  try {
    if (desenlace.como === 'sin_respuesta') {
      await db.whatsAppMessage.update({ where: { id }, data: { error: desenlace.error } });
      return;
    }
    await db.whatsAppMessage.update({
      where: { id },
      data: {
        ...(desenlace.como === 'enviada'
          ? { status: 'sent', waMessageId: desenlace.waMessageId }
          : { status: 'failed', error: desenlace.error }),
        relatedType: desenlace.relatedType ?? null,
        relatedId: desenlace.relatedId ?? null,
      },
    });
  } catch (err: any) {
    console.error('[WA-0b] resolverReservaDePlantilla omitido:', err?.message || err);
  }
}

// ── A5.2 · Ventana de servicio de 24 h (estrategia de coste ~0, Ola 5) ──────
// Cada mensaje ENTRANTE (texto, tap de quick reply/lista, audio…) abre o renueva la
// ventana de 24 h de ese número. Se registra una fila `type:'inbound'` por CADA
// merchant que tenga ese teléfono como cliente: el número de WhatsApp es compartido,
// así que la ventana es del PAR número↔cliente, no de un merchant concreto.

/** Margen de seguridad: tratamos la ventana como abierta solo hasta 23,5 h (no 24)
 *  para no intentar textos al filo del cierre; si aun así falla, hay fallback a plantilla. */
export const WA_WINDOW_SAFETY_MS = 23.5 * 3600 * 1000;

/** Registra un entrante del cliente (fire-and-forget: nunca lanza). */
export async function recordInboundWaMessage(rawPhone: string): Promise<void> {
  try {
    const phone = normalizePhone(rawPhone);
    if (!phone) return;
    // Mismo patrón de variantes que la identidad del bot (BD puede guardar con "+")
    // SCRUM-2049 · se busca por los DOS campos, como las cuatro búsquedas del bot (`dondePuedeEstarElNumero`):
    // sólo por `phone`, quien tiene únicamente móvil no abría la ventana nunca. Y cuenta sólo si es el
    // número AL QUE SE LE ESCRIBE: la ventana de Meta es de ese número, y si el cliente escribe desde
    // el otro, un texto gratis al suyo no llegaría.
    const grafias = [phone, `+${phone}`];
    const customers = (await prisma.customer.findMany({
      where: { OR: [{ phone: { in: grafias } }, { mobile: { in: grafias } }] },
      select: { id: true, merchantId: true, phone: true, mobile: true },
    })).filter((c) => canalDeWhatsApp(c) === phone);
    if (!customers.length) return; // número sin cliente asociado: nada que abrir
    // SCRUM-529: SIN `toPhone`, y no es un olvido. Es un mensaje ENTRANTE: no se mandó a ningún
    // número, así que la columna se queda a NULL.
    await prisma.whatsAppMessage.createMany({
      data: customers.map((c) => ({
        merchantId: c.merchantId,
        customerId: c.id,
        type: 'inbound',
        status: 'received',
        costEstimate: 0,
      })),
    });
  } catch (err: any) {
    console.error('[A5.2] recordInboundWaMessage omitido:', err?.message || err);
  }
}

/** ¿Está abierta la ventana de servicio con este cliente? (último inbound < 23,5 h) */
export async function isServiceWindowOpen(
  merchantId: number,
  customerId: number,
  now = new Date(),
): Promise<boolean> {
  try {
    const since = new Date(now.getTime() - WA_WINDOW_SAFETY_MS);
    const last = await prisma.whatsAppMessage.findFirst({
      where: { merchantId, customerId, type: 'inbound', createdAt: { gte: since } },
      select: { id: true },
    });
    return !!last;
  } catch (err: any) {
    console.error('[A5.2] isServiceWindowOpen omitido:', err?.message || err);
    return false; // ante la duda: plantilla (la entrega manda sobre el ahorro)
  }
}

const STATUS_RANK: Record<string, number> = { queued: 0, sent: 1, delivered: 2, read: 3 };

/**
 * ¿Debe aplicarse la transición de `current` a `next`? Solo avanza (un `delivered` que llega
 * tras un `read` no degrada el estado, y Meta puede entregar los callbacks fuera de orden).
 * SCRUM-1601 (Parte L, regla 27): `failed` solo desde `queued|sent`, y de `failed`, `received`
 * o un estado desconocido no se sale. SCRUM-1601c: el único salto firmado es `sent → read`
 * (c.20673); desde `queued` sólo se va a `sent` (o a `failed`), decisión c.20709. Pura → testeable sin BD.
 */
export function shouldApplyStatus(current: string, next: string): boolean {
  const cur = STATUS_RANK[current] ?? -1;
  if (cur < 0) return false;
  if (next === 'failed') return cur <= STATUS_RANK.sent;
  if (cur === STATUS_RANK.queued) return next === 'sent';
  const nxt = STATUS_RANK[next] ?? -1;
  return nxt > cur;
}

/**
 * Actualiza el estado de un mensaje por su waMessageId (webhook `statuses` de Meta).
 * Nunca retrocede el estado; qué transiciones aplica lo decide `shouldApplyStatus`.
 */
export async function updateWaMessageStatus(
  waMessageId: string,
  status: string,
  error?: string | null,
): Promise<void> {
  if (!waMessageId) return;
  // SCRUM-2049: ANTES de mirar la fila — el texto del aviso al profesional no deja fila si sale bien.
  await rescatarSiVentanaCerrada(waMessageId, status, error);
  try {
    const existing = await prisma.whatsAppMessage.findUnique({
      where: { waMessageId },
      select: { id: true, status: true },
    });
    if (!existing) return; // mensaje no logueado (p. ej. enviado antes de WA-0b)

    if (!shouldApplyStatus(existing.status, status)) return;

    await prisma.whatsAppMessage.update({
      where: { waMessageId },
      data: { status, error: error ?? null },
    });
  } catch (err: any) {
    console.error('[WA-0b] updateWaMessageStatus omitido:', err?.message || err);
  }
}

export type EntregaWa = { status: string; templateName: string | null; at: Date };

// SCRUM-986 · «el último» envío de un documento se decide en UN sitio. El detalle lo lee con
// `getDeliveryStatus` (de uno en uno) y la lista con `getDeliveryStatusMany` (una página de ids en
// una sola consulta): si cada una ordenara a su manera, el chip de la lista y el del detalle
// podrían contar dos estados distintos del mismo presupuesto. `id` desempata dos envíos del mismo
// milisegundo, para que «el último» sea el mismo con cualquiera de las dos lecturas.
const ORDEN_DEL_ULTIMO_ENVIO: Array<{ createdAt: 'desc' } | { id: 'desc' }> = [
  { createdAt: 'desc' },
  { id: 'desc' },
];

/** Estado de entrega del último mensaje WhatsApp de un documento (chip de entrega, J4). */
export async function getDeliveryStatus(
  merchantId: number,
  relatedType: WaRelatedType,
  relatedId: number,
): Promise<EntregaWa | null> {
  try {
    const last = await prisma.whatsAppMessage.findFirst({
      where: { merchantId, relatedType, relatedId },
      orderBy: ORDEN_DEL_ULTIMO_ENVIO,
      select: { status: true, templateName: true, updatedAt: true },
    });
    return last ? { status: last.status, templateName: last.templateName, at: last.updatedAt } : null;
  } catch (err: any) {
    console.error('[WA-0b] getDeliveryStatus omitido:', err?.message || err);
    return null;
  }
}

/**
 * SCRUM-986 · El estado de entrega del último WhatsApp de CADA documento de una página de ids, en
 * UNA consulta (no una por documento). Sirve la lista de presupuestos; el detalle sigue con
 * `getDeliveryStatus` y las dos comparten `ORDEN_DEL_ULTIMO_ENVIO`.
 *
 * Un documento sin envío NO aparece en el mapa (= sin chip). Si la lectura falla, el mapa sale
 * vacío y la lista se pinta sin chips: el chip es información añadida y no puede tumbar la lista
 * (el mismo criterio que `getDeliveryStatus`, que devuelve null).
 *
 * El plan se midió antes de construirla: `whatsapp_messages` ya tiene el índice
 * `(related_type, related_id)` y una página de 100 ids sobre 950.000 filas resuelve en ~0,8 ms
 * con 414 buffers; sin ese índice, 5,9 ms y ~2.000 bloques (`docs/master/SCRUM-986.md`).
 */
export async function getDeliveryStatusMany(
  merchantId: number,
  relatedType: WaRelatedType,
  relatedIds: number[],
): Promise<Map<number, EntregaWa>> {
  const ultimo = new Map<number, EntregaWa>();
  const ids = [...new Set(relatedIds)];
  if (ids.length === 0) return ultimo; // sin ids no hay consulta que hacer
  try {
    const filas = await prisma.whatsAppMessage.findMany({
      where: { merchantId, relatedType, relatedId: { in: ids } },
      orderBy: ORDEN_DEL_ULTIMO_ENVIO,
      select: { relatedId: true, status: true, templateName: true, updatedAt: true },
    });
    for (const f of filas) {
      // Llegan ordenadas de la más reciente a la más antigua: la primera de cada documento es «la última».
      if (f.relatedId == null || ultimo.has(f.relatedId)) continue;
      ultimo.set(f.relatedId, { status: f.status, templateName: f.templateName, at: f.updatedAt });
    }
    return ultimo;
  } catch (err: any) {
    console.error('[SCRUM-986] getDeliveryStatusMany omitido:', err?.message || err);
    return new Map();
  }
}

/** Extrae el waMessageId (wamid.*) de la respuesta de Meta al enviar. */
export function extractWaMessageId(data: any): string | null {
  return data?.messages?.[0]?.id ?? null;
}

// ── J8 · Métricas de coste y entrega (F2-spec) ──────────────────────────────
// Por merchant/mes: enviados/entregados/leídos/fallidos + coste €; por plantilla:
// tasa de entrega; alerta si la tasa de entrega de los últimos 7 días < 90 %.
// La tabla guarda el ÚLTIMO estado de cada mensaje; el funnel se deriva: read⊃delivered⊃sent.

export interface WhatsAppMetrics {
  month: { sent: number; delivered: number; read: number; failed: number; total: number; costEur: number };
  byTemplate: Array<{ templateName: string; enviados: number; entregados: number; deliveryRate: number | null }>;
  alert: { active: boolean; deliveryRate7d: number | null; sample: number; minimo: number };
  // A5.4: plantilla (pagada) vs ventana (0 €) — el ahorro es argumento de venta interno
  channel: { templateToday: number; windowToday: number; windowMonth: number; savedEurMonth: number };
  /**
   * W2 · uso razonable del mes contra el tope del PLAN (SCRUM-2120). Es para AVISAR: nadie corta con
   * esto. `null` = no se pudo contar, que no es «0 usadas». Incluye los avisos al profesional, que
   * también se pagan (SCRUM-1597 c.20635).
   */
  fairUse: { used: number; limit: number } | null;
}

/**
 * Muestra mínima para que la tasa de 7 días signifique algo: con 2 envíos y 1 fallo el 50 % no
 * dice nada, así que exigir población es CORRECTO. Lo que estaba mal (SCRUM-530) era CALLAR
 * cuando no se llega — una alerta que nunca se activa y una que no tiene datos se leen igual.
 * ⛔ No se exporta: nadie lo importa, y un export sin llamador es lo que caza SCRUM-411.
 */
const MIN_MUESTRA_ALERTA = 10;

export const DELIVERED_OR_MORE = new Set(['delivered', 'read']);
export const SENT_OR_MORE = new Set(['sent', 'delivered', 'read']);

/**
 * 🔴 SCRUM-862 · EL DENOMINADOR DE UNA TASA DE ENTREGA SON LOS INTENTOS, NO LOS QUE NO FALLARON.
 *
 * `SENT_OR_MORE` no incluye `failed`, así que usarlo de denominador daba una tasa que **no puede
 * bajar por culpa de un fallo** — que es lo único que debería hacerla bajar. Medido antes de
 * tocar nada: con 1 entregado y 9 fallidos la pantalla enseñaba **100 %** y la alerta callaba.
 *
 * ⛔ Y POR ESO ESTO ES UNA FUNCIÓN APARTE Y NO UN `failed` DENTRO DE `SENT_OR_MORE`: ese conjunto
 * también alimenta `aggregateWaRows`, que es quien calcula el KPI `month.sent`. Metiendo el fallo
 * ahí, la tarjeta pasaría a enseñar «Enviados 10 · Fallidos 9» contando los mismos nueve DOS
 * VECES. Esa cifra hoy es correcta; el arreglo va sólo en el denominador de las dos tasas.
 */
function esIntentoDeEntrega(estado: string): boolean {
  return SENT_OR_MORE.has(estado) || estado === 'failed';
}

/** Pura (testeable): funnel derivado + coste a partir de filas {status, costEstimate}.
 *  `costEstimate` acepta number, Prisma Decimal o string (se normaliza con Number(String())). */
export function aggregateWaRows(
  rows: Array<{ status: string; costEstimate?: number | { toString(): string } | null }>,
) {
  const m = { sent: 0, delivered: 0, read: 0, failed: 0, total: rows.length, costEur: 0 };
  for (const r of rows) {
    if (r.status === 'failed') m.failed++;
    if (r.status === 'read') m.read++;
    if (DELIVERED_OR_MORE.has(r.status)) m.delivered++;
    if (SENT_OR_MORE.has(r.status)) m.sent++;
    m.costEur += Number(String(r.costEstimate ?? 0));
  }
  m.costEur = Math.round(m.costEur * 1000) / 1000;
  return m;
}

export async function getWhatsAppMetrics(merchantId: number, now = new Date()): Promise<WhatsAppMetrics> {
  const empty: WhatsAppMetrics = {
    month: { sent: 0, delivered: 0, read: 0, failed: 0, total: 0, costEur: 0 },
    byTemplate: [],
    alert: { active: false, deliveryRate7d: null, sample: 0, minimo: MIN_MUESTRA_ALERTA },
    channel: { templateToday: 0, windowToday: 0, windowMonth: 0, savedEurMonth: 0 },
    fairUse: null, // SCRUM-2120
  };
  try {
    // El día y el mes son los del COMERCIO, como en el tope (SCRUM-1522, c.19157): con el reloj del
    // proceso, lo enviado en la primera hora o dos del día —y del mes— caía en el anterior.
    const comercio = await prisma.merchant.findUnique({ where: { id: merchantId }, select: { timezone: true, plan: true } });
    const zona = zonaDelMerchant(comercio);
    const monthStart = inicioDelDiaEn(`${mesNaturalEn(now, zona)}-01`, zona);
    const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
    const dayStart = inicioDelDiaEn(diaNaturalEn(now, zona), zona);

    const rows = await prisma.whatsAppMessage.findMany({
      where: { merchantId, type: 'template', createdAt: { gte: monthStart } },
      select: { status: true, templateName: true, costEstimate: true, createdAt: true },
    });

    // A5.4: envíos por ventana (type:'service', 0 €) del mes — cada uno es una
    // plantilla que NO se pagó (ventana-first A5.2/A5.3)
    const windowRows = await prisma.whatsAppMessage.findMany({
      where: sinReservasDeEnvio({ merchantId, type: 'service', createdAt: { gte: monthStart } }), // SCRUM-2202: una reserva no es un envío
      select: { createdAt: true },
    });
    const channel = {
      // Lo mismo que cuenta el tope, pedido con su mismo filtro: sin las rechazadas (c.19157 ③) y sin
      // los avisos al profesional, que no gastan el cupo de los clientes (SCRUM-1597 c.20635).
      templateToday: await prisma.whatsAppMessage.count({
        where: sinLosAvisosAlProfesional(plantillasDeHoy(merchantId, zona, now)),
      }),
      windowToday: windowRows.filter((r) => r.createdAt >= dayStart).length,
      windowMonth: windowRows.length,
      savedEurMonth: Math.round(windowRows.length * WA_UTILITY_COST_ES * 1000) / 1000,
    };

    const fairUse = {
      used: await prisma.whatsAppMessage.count({ where: plantillasDesde(merchantId, monthStart) }),
      limit: getEntitlements(comercio?.plan, { merchantId }).waFairUseMonthly,
    };

    const m = aggregateWaRows(rows); // funnel + coste del mes
    const perTpl: Record<string, { enviados: number; entregados: number }> = {};
    let week = { enviados: 0, entregados: 0 };

    for (const r of rows) {
      const s = r.status;
      const tpl = r.templateName || '(desconocida)';
      if (!perTpl[tpl]) perTpl[tpl] = { enviados: 0, entregados: 0 };
      if (esIntentoDeEntrega(s)) perTpl[tpl].enviados++;
      if (DELIVERED_OR_MORE.has(s)) perTpl[tpl].entregados++;

      if (r.createdAt >= weekAgo) {
        if (esIntentoDeEntrega(s)) week.enviados++;
        if (DELIVERED_OR_MORE.has(s)) week.entregados++;
      }
    }

    const byTemplate = Object.entries(perTpl).map(([templateName, t]) => ({
      templateName,
      enviados: t.enviados,
      entregados: t.entregados,
      deliveryRate: t.enviados > 0 ? Math.round((t.entregados / t.enviados) * 100) : null,
    })).sort((a, b) => b.enviados - a.enviados);

    const rate7d = week.enviados > 0 ? Math.round((week.entregados / week.enviados) * 100) : null;
    // Alerta solo con muestra significativa para no avisar en vacío. El umbral NO se duplica en
    // la vista: viaja en el DTO (`minimo`), porque la misma regla escrita dos veces es cómo una
    // de las dos se queda atrás.
    const alert = {
      active: rate7d !== null && week.enviados >= MIN_MUESTRA_ALERTA && rate7d < 90,
      deliveryRate7d: rate7d,
      sample: week.enviados,
      minimo: MIN_MUESTRA_ALERTA,
    };

    return { month: m, byTemplate, alert, channel, fairUse };
  } catch (err: any) {
    console.error('[WA-0b/J8] getWhatsAppMetrics omitido:', err?.message || err);
    return empty;
  }
}
