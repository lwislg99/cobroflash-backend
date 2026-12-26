// src/modules/whatsappBot/domain/botFlow.service.ts
// BOT-1 (K1) — bot entrante SIN IA: botones y flujos cerrados.
// Flag: BOT_INBOUND_ENABLED (Parte P, default OFF). Todas las respuestas del
// bot son SERVICE MESSAGES (responden a un entrante → ventana abierta → coste 0);
// el bot JAMÁS inicia con plantilla.
//
// El bot NUNCA (K1, regla 30): da/negocia precios · promete plazos · modifica/
// acepta/rechaza presupuestos · responde dudas fiscales/legales · pide datos de
// pago · conversación libre (texto fuera de flujo → reenseñar menú; 2ª vez →
// handoff). Estados CERRADOS: menu|choosing_merchant|asking_description|
// asking_zone|confirming_request|done|handoff (regla 27).
//
// A18 (7-jul, cambio de master K1 aprobado por el fundador): la captación de
// "pedir presupuesto" ahora (1) VALIDA cada respuesta (no guarda saludos ni
// basura tipo "Zona: Hola"), (2) CONFIRMA con botones [✅ Enviar]/[✏️ Reescribir]
// antes de crear la solicitud, y (3) admite "cancelar" en cualquier paso. Consta en: SCRUM-1502 comentario 20834.
import { prisma } from '../../../core/db/prisma';
import { BASE_URL } from '../../../core/config/env';
import { normalizePhone, formatMoneyEs } from '../../../core/utils/utils';
import { sendWhatsAppText, sendWhatsAppList, sendWhatsAppButtons, sendWhatsAppCtaUrl, sendWhatsAppLocationRequest, downloadWhatsAppMedia } from '../../../integrations/whatsapp';
import { notifyMerchantAlert } from '../../../integrations/whatsappNotifications';
import { recordCustomerEvent } from '../../system/customerEvents.service';
import { saveQuoteRequestPhoto } from '../../quoteRequests/domain/attachment.service';
import { isFlagEnabled } from '../../../core/flags';
import { sinTildes } from '../../../core/texto/sinTildes';
import { ensureChargeReceiptToken } from '../../../lib/invoicing';
import { cobroDeFacturaAnulada } from '../../billing/domain/cobroDeFacturaAnulada'; // SCRUM-2191
import { ensureQuoteDecisionToken } from '../../quotes/domain/quoteToken.service'; // SCRUM-95
import { reservarNumeroDeCliente } from '../../system/numeroDeCliente'; // SCRUM-1906

const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // K1: expiresAt = +24h

export interface BotInput {
  /** Texto libre del mensaje (si type=text) */
  text?: string | null;
  /** id de la fila elegida en una lista interactiva (si type=interactive) */
  listReplyId?: string | null;
}

type SessionRow = {
  id: number;
  phone: string;
  merchantId: number | null;
  state: string;
  data: any;
  expiresAt: Date;
};

async function getSession(phone: string): Promise<SessionRow | null> {
  return prisma.botSession.findFirst({
    where: { phone, expiresAt: { gt: new Date() } },
    orderBy: { id: 'desc' },
  }) as any;
}

async function setSession(
  phone: string,
  patch: { merchantId?: number | null; state?: string; data?: any },
  existing?: SessionRow | null,
): Promise<SessionRow> {
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  if (existing) {
    return prisma.botSession.update({
      where: { id: existing.id },
      data: { ...patch, expiresAt },
    }) as any;
  }
  return prisma.botSession.create({
    data: {
      phone,
      merchantId: patch.merchantId ?? null,
      state: patch.state ?? 'menu',
      data: patch.data ?? {},
      expiresAt,
    },
  }) as any;
}

function merchantDisplayName(m: { legalName?: string | null; name?: string | null }): string {
  return m.legalName || m.name || 'el negocio';
}

// ── A18: validación mínima de la captación (sin IA, solo descartar basura) ──
// SCRUM-1325: las expresiones de este fichero que miran lo que ESCRIBE el cliente van en ASCII y se
// aplican a `sinTildes(texto)`, nunca al texto crudo (el porqué, en `core/texto/sinTildes.ts`).
// Saludos/cortesías sueltas que NO son ni una descripción ni una zona.
const GREETING_ONLY_RE = /^(hola|buenas|buenos dias|buenas tardes|buenas noches|menu|opciones|hey|hi|hello|holi|gracias|ok|okay|okey|vale|si|no|👋)[\s!.,👋🙂🙋‍♂️🙋‍♀️]*$/iu;
// Petición explícita de abandonar el flujo.
const CANCEL_RE = /^(cancelar|cancela|salir|dejalo|dejarlo|olvidalo|olvida|nada|volver|atras|menu)[\s!.]*$/iu;
// Respuestas de zona "sin zona concreta" que SÍ son válidas.
// ⚠️ REDUNDANTE, medido en SCRUM-1325: todo lo que casa aquí pasa también por la otra rama de
// `isValidZone` (no es un saludo y tiene 2 letras o más). No decide nada; se conserva como estaba.
const NO_ZONE_RE = /^(no lo se|no se|a domicilio|domicilio|cualquiera|donde sea|indiferente)\b/i;

/** Nº de caracteres "útiles" (letras/números Unicode); ignora espacios/emojis/signos. */
function usefulLen(text: string): number {
  const m = (text || '').match(/[\p{L}\p{N}]/gu);
  return m ? m.length : 0;
}
function isGreetingOnly(text: string): boolean { return GREETING_ONLY_RE.test(sinTildes(text || '').trim()); }
function isCancel(text: string): boolean { return CANCEL_RE.test(sinTildes(text || '').trim()); }
/** Descripción válida = no es un saludo suelto y tiene algo de sustancia. */
function isValidDescription(text: string): boolean {
  return !isGreetingOnly(text) && usefulLen(text) >= 4;
}
/** Zona válida = "no lo sé"/"a domicilio", o algo que no sea un saludo suelto. */
function isValidZone(text: string): boolean {
  if (NO_ZONE_RE.test(sinTildes(text || '').trim())) return true;
  return !isGreetingOnly(text) && usefulLen(text) >= 2;
}

/**
 * B1 (7-jul): ¿el número está a mitad de la captación de presupuesto? El router
 * de entrantes lo usa para NO dejar que "vale/ok/no" dentro del flujo se
 * interprete como Acepto/No sobre un presupuesto enviado (secuestro de decisión).
 */
export async function isMidIntake(phone: string): Promise<boolean> {
  const p = normalizePhone(phone);
  if (!p) return false;
  const session = await getSession(p);
  const s = session?.state;
  return s === 'asking_description' || s === 'asking_zone' || s === 'confirming_request';
}

/** Botones de la confirmación (A18). Reutilizados al re-mostrar. */
const CONFIRM_BUTTONS = [
  { id: 'bot_confirm_send', title: '✅ Enviar' },
  { id: 'bot_confirm_edit', title: '✏️ Reescribir' },
];

/** Menú oficial K1 (lista) — copy v2 aprobado por el fundador (5-jul-2026). */
async function sendMenu(from: string, merchantId: number, businessName: string, customerId: number | null) { // `from`, no `to`: el menú SIEMPRE contesta a quien escribió, y por eso puede declararse respuesta
  await sendWhatsAppList({
    to: from,
    merchantId, exentoDeLaBaja: 'respuesta-a-entrante',
    log: { customerId }, // SCRUM-1960: sin él, la puerta no ve el silencio de este cliente
    bodyText: `Hola 👋 Soy el asistente de ${businessName}. Dime qué necesitas:`,
    buttonText: 'Ver opciones',
    rows: [
      { id: 'bot_quotes', title: '📄 Mis presupuestos', description: 'Pendientes de ver o firmar' },
      { id: 'bot_pay', title: '💳 Pagar pendiente', description: 'Tus cobros abiertos, con enlace seguro' },
      { id: 'bot_request', title: '🛠 Pedir presupuesto', description: 'Te lo pido en 2 preguntas' },
      { id: 'bot_human', title: `💬 Hablar con ${businessName}`.slice(0, 24), description: 'Te escribirá personalmente' },
    ],
  });
}

/**
 * A8.2 (#15): mensaje NO soportado (audio, imagen, vídeo, documento, sticker,
 * ubicación…) → respuesta amable + menú si no hay un flujo a medias. El copy
 * es el oficial v2.1 (master K1). Nunca crashea: cualquier error se traga.
 */
export async function handleUnsupportedMedia(from: string): Promise<void> {
  try {
    const phone = normalizePhone(from);
    if (!phone) return;
    const session = await getSession(phone);
    if (session?.state === 'handoff') return; // mudo 24h también para media

    // SCRUM-1960: con el negocio de la sesión, la ficha de quien escribe, para que la puerta le aplique su silencio.
    const clienteDelMensaje = session?.merchantId ? await clienteEnElNegocio(session.merchantId, phone) : null;
    await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId: session?.merchantId ?? undefined,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
      to: from,
      text: '🙏 De momento solo entiendo texto. ¿Me lo escribes en un mensaje?',
    });

    // Menú solo si NO hay flujo a medias (en mitad de "pedir presupuesto" el
    // menú despistaría) y si sabemos con qué negocio habla.
    const midFlow = session?.state === 'asking_description' || session?.state === 'asking_zone';
    if (!midFlow && session?.merchantId) {
      const merchant = await prisma.merchant.findUnique({
        where: { id: session.merchantId },
        select: { id: true, name: true, legalName: true },
      });
      if (merchant) await sendMenu(from, merchant.id, merchantDisplayName(merchant), clienteDelMensaje);
    }
  } catch (err: any) {
    console.error('[bot] handleUnsupportedMedia:', err?.message || err);
  }
}

/**
 * MEDIA-1 (FASE 3): foto entrante → se adjunta a la solicitud de presupuesto
 * más reciente (<48 h) de ese cliente y se confirma. Si no hay solicitud
 * reciente (o falla la descarga), cae al mensaje amable de handleUnsupportedMedia.
 * Solo mensajes de servicio (responde a un entrante → ventana abierta → 0 €).
 */
export async function handleIncomingPhoto(from: string, mediaId: string): Promise<void> {
  try {
    const phone = normalizePhone(from);
    if (!phone || !mediaId) return;

    const session = await getSession(phone);
    if (session?.state === 'handoff') return; // mudo 24 h también para fotos

    // Clientes con este número (cross-merchant); si la sesión fija merchant, se prioriza.
    const customers = await prisma.customer.findMany({
      where: { phone: { in: [phone, `+${phone}`] } },
      select: { id: true },
    });
    if (!customers.length) { await handleUnsupportedMedia(from); return; }

    const since = new Date(Date.now() - 48 * 60 * 60 * 1000);
    const request = await prisma.quoteRequest.findFirst({
      where: {
        customerId: { in: customers.map((c) => c.id) },
        createdAt: { gte: since },
        ...(session?.merchantId ? { merchantId: session.merchantId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, merchantId: true, customerId: true }, // SCRUM-1960: customerId, para la puerta
    });
    if (!request) { await handleUnsupportedMedia(from); return; }

    const media = await downloadWhatsAppMedia(mediaId);
    if (!media || !String(media.mime).startsWith('image/')) { await handleUnsupportedMedia(from); return; }

    await saveQuoteRequestPhoto({
      merchantId: request.merchantId,
      quoteRequestId: request.id,
      buffer: media.buffer,
      mime: media.mime,
    });

    const merchant = await prisma.merchant.findUnique({
      where: { id: request.merchantId },
      select: { name: true, legalName: true },
    });
    const businessName = merchant ? merchantDisplayName(merchant) : 'tu profesional';
    await sendWhatsAppText({
      log: { customerId: request.customerId }, // SCRUM-1960
      merchantId: request.merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
      to: from,
      text: `📎 ¡Foto recibida! La he añadido a tu solicitud para que *${businessName}* la vea al preparar el presupuesto.`,
    });
  } catch (err: any) {
    console.error('[bot] handleIncomingPhoto:', err?.message || err);
    try { await handleUnsupportedMedia(from); } catch { /* best-effort */ }
  }
}

/**
 * SCRUM-1960: la ficha de quien escribe EN ESTE negocio (teléfono con y sin '+', como el resto del
 * bot). La usan la entrada por QR, para no duplicar la ficha, y los envíos sin cliente a mano, para
 * que la puerta de envíos de S1 aplique su silencio (`cliente_silenciado` exige customerId).
 */
async function clienteEnElNegocio(merchantId: number, phone: string): Promise<number | null> {
  const ficha = await prisma.customer.findFirst({
    where: { merchantId, phone: { in: [phone, `+${phone}`] } },
    select: { id: true },
  });
  return ficha?.id ?? null;
}

/** Extrae el slug del merchant del texto del QR (URL /p/<slug> o "ref:<slug>"). */
function qrSlugFromText(text: string): string | null {
  const m = /(?:\/p\/|ref:\s*)([a-z0-9][a-z0-9-]{1,40})/i.exec(String(text || ''));
  return m ? m[1].toLowerCase() : null;
}

/**
 * Entrada por QR del perfil público (feature fundador): un mensaje con el slug del
 * merchant (prerelleno del botón del perfil, /p/<slug>) asocia al remitente con ESE
 * merchant, crea su ficha si no existe y arranca la solicitud (estado asking_description).
 * Solo negocios con el perfil público ACTIVO (flag PUBLIC_PROFILE_ENABLED). Devuelve
 * false si el slug no resuelve (para caer al flujo normal). Esta es la ÚNICA captación
 * de desconocidos permitida en K1, y solo ocurre con un QR/enlace explícito del negocio.
 */
async function handleQrEntry(from: string, phone: string, slug: string, session: SessionRow | null): Promise<boolean> {
  const merchant = await prisma.merchant.findUnique({
    where: { slug },
    select: { id: true, name: true, legalName: true, status: true, country: true, flags: true },
  });
  if (!merchant || merchant.status !== 'active') return false;
  if (!isFlagEnabled('PUBLIC_PROFILE_ENABLED', { merchant: { id: merchant.id, country: merchant.country, flags: merchant.flags } })) {
    return false; // solo negocios con su perfil público encendido
  }
  // Crear/asociar el cliente en ESTE merchant (sin duplicar por teléfono).
  let clienteDelMensaje = await clienteEnElNegocio(merchant.id, phone);
  if (clienteDelMensaje == null) {
    // SCRUM-1906 · el número por empresa se reserva en la MISMA transacción que crea la fila.
    // SCRUM-1960 · su id, para la puerta de envíos (una ficha recién creada no puede estar silenciada,
    // pero su fila de envío queda atribuida a ella).
    clienteDelMensaje = (await prisma.$transaction(async (tx) => tx.customer.create({
      data: { merchantId: merchant.id, numero: await reservarNumeroDeCliente(tx, merchant.id), phone, name: 'Cliente nuevo' },
    }))).id;
  }
  const businessName = merchantDisplayName(merchant);
  await setSession(phone, { merchantId: merchant.id, state: 'asking_description', data: { lastAction: 'request', via: 'qr' } }, session);
  await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId: merchant?.id,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
    to: from,
    text: `👋 ¡Hola! Te paso con *${businessName}*. Cuéntame en una frase qué necesitas y les envío tu solicitud de presupuesto.`,
  });
  return true;
}

/**
 * Punto de entrada del bot. Devuelve true si el bot GESTIONÓ el mensaje
 * (el caller no debe hacer nada más); false si el bot no aplica.
 */
export async function handleBotMessage(from: string, input: BotInput): Promise<boolean> {
  const phone = normalizePhone(from);
  if (!phone) return false;

  const text = (input.text || '').trim();
  const listId = (input.listReplyId || '').trim();

  const session = await getSession(phone);

  // Entrada por QR del perfil público: si el mensaje trae el slug del merchant
  // (/p/<slug> del prefill), lo asociamos a ESE merchant y arrancamos la solicitud,
  // aunque sea un número desconocido (feature fundador). Solo con QR/enlace explícito.
  const qrSlug = text ? qrSlugFromText(text) : null;
  if (qrSlug) {
    const handled = await handleQrEntry(from, phone, qrSlug, session);
    if (handled) return true;
  }

  // K1: handoff = bot MUDO 24h (el pro responde desde su número personal)
  if (session?.state === 'handoff') return true;

  // A8.2: doble tap del MISMO botón en <90 s → idempotente (se ignora en
  // silencio; la primera respuesta ya está en su chat). Un re-tap tardío
  // (minutos después) vuelve a responder con normalidad.
  if (listId && session?.data?.lastListId === listId) {
    const lastAt = Number(session.data?.lastListAt || 0);
    if (Date.now() - lastAt < 90_000) return true;
  }

  // ── Identidad (número COMPARTIDO entre merchants) ──────────────────────
  // Las fichas guardan el teléfono con o sin '+' según cómo se creó el
  // cliente; buscamos ambas variantes para no perder merchants (K1: si hay
  // varios, se pregunta con lista).
  const customers = await prisma.customer.findMany({
    where: { phone: { in: [phone, `+${phone}`] } },
    select: { id: true, merchantId: true, name: true },
  });

  if (!customers.length) {
    // K1: desconocido → respuesta única, SIN captura, fin (throttle 24h vía sesión)
    if (session?.state === 'done') return true;
    await sendWhatsAppText({
      sinMerchant: 'remitente-desconocido', // SCRUM-245: el numero que escribe no es cliente de ningun negocio
      to: from,
      text: '👋 Este número lo usan profesionales que trabajan con YaQu para enviar presupuestos y cobros a sus clientes. Si esperas un presupuesto, pídele a tu profesional que te lo mande por aquí.',
    });
    await setSession(phone, { state: 'done' }, session);
    return true;
  }

  const merchantIds = [...new Set(customers.map((c) => c.merchantId))];
  let merchantId = session?.merchantId ?? (merchantIds.length === 1 ? merchantIds[0] : null);

  // Varios negocios → elegir con lista (state choosing_merchant)
  if (!merchantId) {
    if (session?.state === 'choosing_merchant' && listId.startsWith('bot_m_')) {
      const chosen = Number(listId.slice('bot_m_'.length));
      if (merchantIds.includes(chosen)) {
        merchantId = chosen;
      }
    }
    if (!merchantId) {
      const merchants = await prisma.merchant.findMany({
        where: { id: { in: merchantIds } },
        select: { id: true, name: true, legalName: true, trade: true },
      });
      const TRADE_LABEL: Record<string, string> = {
        electricista: 'Electricista', fontanero: 'Fontanero', reformista: 'Reformas',
        pintor: 'Pintor', cerrajero: 'Cerrajero', climatizacion: 'Climatización',
      };
      await sendWhatsAppList({
        sinMerchant: 'seleccion-de-negocio', // SCRUM-245: se esta preguntando DE QUE negocio se trata: el merchant es lo que falta
        to: from,
        bodyText: '👋 Este número atiende a varios negocios. ¿Con cuál quieres hablar?',
        buttonText: 'Elegir negocio',
        rows: merchants.map((m) => ({
          id: `bot_m_${m.id}`,
          title: merchantDisplayName(m).slice(0, 24),
          ...(m.trade && TRADE_LABEL[m.trade] ? { description: TRADE_LABEL[m.trade] } : {}),
        })),
      });
      await setSession(phone, { state: 'choosing_merchant' }, session);
      return true;
    }
  }

  const merchant = await prisma.merchant.findUnique({
    where: { id: merchantId },
    select: { id: true, name: true, legalName: true, whatsappPhone: true },
  });
  if (!merchant) return false;
  const businessName = merchantDisplayName(merchant);
  const customer = customers.find((c) => c.merchantId === merchantId) || customers[0];
  // SCRUM-1960: el cliente de ESTE negocio, para que la puerta de envíos (S1) le aplique su silencio
  // (`cliente_silenciado` exige customerId). Si el `|| customers[0]` de arriba cayó en la ficha de
  // OTRO negocio, no se pasa: sería un cliente ajeno y su fila quedaría en el negocio equivocado.
  const clienteDelMensaje = customer.merchantId === merchantId ? customer.id : null;

  // ── Flujo "pedir presupuesto": describir → zona → CONFIRMAR (A18, K1) ───
  // Cancelar en cualquier paso vuelve al menú sin crear nada.
  const inIntake = session?.state === 'asking_description'
    || session?.state === 'asking_zone'
    || session?.state === 'confirming_request';
  if (inIntake && text && isCancel(text)) {
    await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante', to: from, text: 'Sin problema, lo dejamos 👍' });
    await sendMenu(from, merchantId, businessName, clienteDelMensaje);
    await setSession(phone, { merchantId, state: 'menu', data: { offMenuCount: 0 } }, session);
    return true;
  }

  // Paso 1: descripción — se VALIDA (no guardar saludos ni basura).
  if (session?.state === 'asking_description' && text) {
    if (!isValidDescription(text)) {
      await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
        to: from,
        text: '🙂 ¿Me cuentas un poco más? Por ejemplo: "se me ha roto un grifo en la cocina y pierde agua".\n\n(o escribe *cancelar* para salir)',
      });
      return true; // seguimos en asking_description
    }
    await setSession(phone, {
      merchantId,
      state: 'asking_zone',
      data: { ...(session.data || {}), description: text.slice(0, 1000) },
    }, session);
    // A23: ofrecer compartir ubicación (botón) o escribir la zona. Si el interactivo
    // falla por lo que sea, cae a texto para no dejar al cliente sin pregunta.
    const locReq = await sendWhatsAppLocationRequest({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      to: from,
      merchantId, exentoDeLaBaja: 'respuesta-a-entrante',
      bodyText: '📍 ¿En qué zona está el trabajo? Comparte tu ubicación con el botón, o escribe el barrio o municipio (si no aplica, escribe "a domicilio").',
    });
    if (!locReq.ok) {
      await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
        to: from,
        text: '📍 ¿En qué zona está el trabajo? (barrio o municipio). Si no aplica, escribe "a domicilio".',
      });
    }
    return true;
  }

  // Paso 2: zona — se VALIDA y se pasa a CONFIRMAR (no se crea aún).
  if (session?.state === 'asking_zone' && text) {
    if (!isValidZone(text)) {
      await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
        to: from,
        text: '📍 Dime la zona (barrio o municipio), por ejemplo "Chamberí". Si no aplica, escribe "a domicilio".\n\n(o *cancelar*)',
      });
      return true; // seguimos en asking_zone
    }
    const description = String(session.data?.description || '').trim() || '(sin descripción)';
    const zone = text.slice(0, 120);
    await setSession(phone, {
      merchantId,
      state: 'confirming_request',
      data: { ...(session.data || {}), description, zone, lastListId: undefined, lastListAt: undefined },
    }, session);
    await sendWhatsAppButtons({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      to: from,
      merchantId, exentoDeLaBaja: 'respuesta-a-entrante',
      bodyText: `📋 Voy a enviar esto a ${businessName}:\n\n• Necesito: "${description}"\n• Zona: ${zone}\n\n¿Lo envío?`,
      buttons: CONFIRM_BUTTONS,
    });
    return true;
  }

  // Paso 3: confirmación — [✅ Enviar] crea la solicitud; [✏️ Reescribir] reinicia.
  if (session?.state === 'confirming_request') {
    const t = sinTildes(text || '').trim();
    const wantsSend = listId === 'bot_confirm_send'
      || /^(si|envia(?:r|lo|la)?|vale|ok(?:ay|ey)?|correcto|confirmo?|adelante|dale|perfecto)\b/.test(t);
    const wantsEdit = listId === 'bot_confirm_edit'
      || /^(no|edita(?:r|lo)?|reescrib|cambia(?:r|lo)?|corrige|corregir)\b/.test(t);

    if (wantsEdit) {
      await setSession(phone, {
        merchantId,
        state: 'asking_description',
        data: { ...(session.data || {}), description: undefined, zone: undefined, lastAction: 'request' },
      }, session);
      await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante', to: from, text: '✏️ Vale, empezamos de nuevo. Cuéntame qué necesitas.' });
      return true;
    }

    if (wantsSend) {
      const description = String(session.data?.description || '').trim() || '(sin descripción)';
      const zone = String(session.data?.zone || '').trim() || '(sin zona)';
      const request = await prisma.quoteRequest.create({
        data: {
          merchantId,
          customerId: customer.id,
          description,
          zone,
          source: 'whatsapp_bot', // K1
          status: 'pending',
        },
      });
      recordCustomerEvent({
        merchantId,
        customerId: customer.id,
        type: 'quote_requested',
        title: `Solicitud de presupuesto por WhatsApp (bot) #${request.id}`,
        detail: `${description.slice(0, 120)} · Zona: ${zone}`,
      });
      // Aviso al PRO con resumen + link al BO (texto libre → fallback plantilla)
      notifyMerchantAlert({
        merchantId,
        merchantPhone: merchant.whatsappPhone,
        customerName: customer.name || 'Un cliente',
        action: 'te ha pedido un presupuesto por WhatsApp',
        detail: `${description.slice(0, 80)} · Zona: ${zone}`,
        freeText:
          `🛠 *${customer.name || 'Un cliente'}* te ha pedido un presupuesto por WhatsApp:\n` +
          `"${description.slice(0, 300)}"\nZona: ${zone}`,
        cta: { text: 'Abrir en YaQu', url: `${BASE_URL}/dashboard/` },
      }).catch((e) => console.error('[bot] aviso solicitud:', e?.message || e));

      await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
        to: from,
        text: `✅ ¡Listo! ${businessName} ya tiene tu solicitud y te responderá pronto con el presupuesto por aquí.`,
      });
      // lastListId marca el envío para que un re-tap inmediato sea idempotente (A8.2)
      await setSession(phone, { merchantId, state: 'done', data: { lastListId: 'bot_confirm_send', lastListAt: Date.now() } }, session);
      return true;
    }

    // Ni enviar ni reescribir ni cancelar → recordar los botones (sin crear nada).
    await sendWhatsAppButtons({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      to: from,
      merchantId, exentoDeLaBaja: 'respuesta-a-entrante',
      bodyText: 'Cuando quieras, elige una opción para tu solicitud 👇',
      buttons: CONFIRM_BUTTONS,
    });
    return true;
  }

  // ── Opciones del menú (respuesta de lista) ─────────────────────────────
  if (listId === 'bot_quotes') {
    const quotes = await prisma.quote.findMany({
      where: { customerId: customer.id, merchantId, status: 'sent' },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: { id: true, quoteNumber: true, total: true, currency: true },
    });
    if (!quotes.length) {
      await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
        to: from,
        text: `No tienes presupuestos pendientes con ${businessName}. Si necesitas uno nuevo, toca "🛠 Pedir presupuesto" en el menú 👇`,
      });
      await sendMenu(from, merchantId, businessName, clienteDelMensaje);
    } else {
      // A23: un botón-enlace "Ver y firmar" por presupuesto (sin URL cruda). Dinero es-ES.
      await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
        to: from,
        text: quotes.length === 1
          ? `Esto tienes pendiente de decidir con *${businessName}* 👇`
          : `Tienes *${quotes.length}* presupuestos pendientes con *${businessName}* 👇`,
      });
      for (const q of quotes) {
        // SCRUM-95: token opaco (Quote.decisionToken), NUNCA el id — sexta puerta
        // de la misma fuga (SCRUM-72/74/85/87/90).
        const decisionToken = await ensureQuoteDecisionToken(q.id, prisma);
        await sendWhatsAppCtaUrl({
          log: { customerId: clienteDelMensaje }, // SCRUM-1960
          to: from,
          merchantId, exentoDeLaBaja: 'respuesta-a-entrante',
          bodyText: `📄 *Presupuesto #${q.quoteNumber ?? q.id}*\nTotal: *${formatMoneyEs(q.total, q.currency)}*`,
          buttonText: 'Ver y firmar',
          url: `${BASE_URL}/pay/quote/${decisionToken}`,
        });
      }
    }
    await setSession(phone, { merchantId, state: 'menu', data: { lastAction: 'quotes', lastListId: listId, lastListAt: Date.now() } }, session);
    return true;
  }

  if (listId === 'bot_pay') {
    const pendientes = await prisma.charge.findMany({
      where: { customerId: customer.id, merchantId, status: 'pending' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, amount: true, currency: true, concept: true },
    });
    // SCRUM-2191 · el de una factura anulada no se ofrece: su enlace ya no deja pagar.
    const charges: typeof pendientes = [];
    for (const c of pendientes) {
      if (charges.length === 3) break;
      if (!(await cobroDeFacturaAnulada({ id: c.id, merchantId }))) charges.push(c);
    }
    if (!charges.length) {
      // A8.1: tras «no me consta», el menú — que la conversación nunca muera. No dice «estás al día»:
      // aquí solo se ven los cobros hechos en YaQu (SCRUM-1236).
      await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante', to: from, text: `Por aquí no me consta ningún pago pendiente con ${businessName}.` });
      await sendMenu(from, merchantId, businessName, clienteDelMensaje);
    } else {
      // A23: un botón-enlace "Pagar [importe]" por cobro (pago seguro y cifrado en la página).
      await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
        to: from,
        text: charges.length === 1
          ? `Esto tienes pendiente de pago con *${businessName}* 👇`
          : `Estos son tus últimos pagos pendientes con *${businessName}* 👇`,
      });
      for (const c of charges) {
        const amount = formatMoneyEs(c.amount, c.currency);
        // SCRUM-85: token OPACO del cobro — NUNCA el chargeId en la URL pública.
        const payToken = await ensureChargeReceiptToken(c.id, prisma);
        await sendWhatsAppCtaUrl({
          log: { customerId: clienteDelMensaje }, // SCRUM-1960
          to: from,
          merchantId, exentoDeLaBaja: 'respuesta-a-entrante',
          bodyText: `💳 *${amount}*${c.concept ? `\n${c.concept}` : ''}`,
          buttonText: `Pagar ${amount}`,
          url: `${BASE_URL}/pay/invoice/${payToken}`,
        });
      }
    }
    await setSession(phone, { merchantId, state: 'menu', data: { lastAction: 'pay', lastListId: listId, lastListAt: Date.now() } }, session);
    return true;
  }

  if (listId === 'bot_request') {
    await setSession(phone, { merchantId, state: 'asking_description', data: { lastAction: 'request', lastListId: listId, lastListAt: Date.now() } }, session);
    // Copy v2 (fundador 5-jul): sin invitar al audio hasta MEDIA-1, con ejemplo
    await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
      to: from,
      text: '📝 Cuéntame qué necesitas — cuanto más detalle, mejor.\n\nPor ejemplo: "cambiar 3 enchufes y poner un foco en la cocina".',
    });
    return true;
  }

  if (listId === 'bot_human') {
    // A8.3/A8.1: CONTEXTO para el pro — en qué estaba el cliente al pedir humano
    const CONTEXT_LABEL: Record<string, string> = {
      quotes: 'estaba viendo sus presupuestos',
      pay: 'estaba mirando sus pagos pendientes',
      request: 'estaba pidiendo un presupuesto',
    };
    const context = CONTEXT_LABEL[String(session?.data?.lastAction || '')] || 'estaba en el menú';
    // SCRUM-1543: la sesión pasa a `handoff` ANTES de enviar nada. Guardada después, la respuesta del
    // cliente a «le he avisado» podía entrar antes del UPDATE y procesarse en `menu`, no en silencio.
    // `sendWhatsAppText` no lanza (un fallo devuelve `ok:false`), así que con un envío fallido la
    // sesión ya acababa en `handoff`: el orden nuevo no abre ningún estado. Si el UPDATE falla, ahora
    // no sale ningún aviso que prometa un silencio que no se ha guardado.
    await setSession(phone, { merchantId, state: 'handoff', data: { lastAction: session?.data?.lastAction } }, session);
    notifyMerchantAlert({
      merchantId,
      merchantPhone: merchant.whatsappPhone,
      customerName: customer.name || 'Un cliente',
      action: 'quiere hablar contigo por WhatsApp',
      detail: `Su número: +${phone}`,
      freeText:
        `💬 *${customer.name || 'Un cliente'}* (+${phone}) quiere hablar contigo.\n` +
        `Contexto: ${context}.\n` +
        `Escríbele desde tu número personal — el asistente queda en silencio 24 h.`,
    }).catch((e) => console.error('[bot] handoff aviso:', e?.message || e));
    await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
      to: from,
      text: `✅ Hecho, le he avisado. ${businessName} te escribirá en cuanto pueda desde su número personal.`,
    });
    // A8.3: registro permanente en el timeline del cliente (las sesiones caducan a 24 h)
    recordCustomerEvent({
      merchantId,
      customerId: customer.id,
      type: 'handoff',
      title: '💬 Pidió hablar contigo por WhatsApp (bot)',
      detail: `Contexto: ${context}`,
    });
    return true;
  }

  // ── A8.2 (#16/17): botón de un menú VIEJO o incoherente con el estado
  // (p. ej. un bot_m_* con negocio ya fijado, o un id que ya no existe) →
  // respuesta idempotente digna: menú fresco, sin contar como texto libre.
  if (listId) {
    await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante', to: from, text: 'Ese menú ya caducó — te dejo el de ahora 👇' });
    await sendMenu(from, merchantId, businessName, clienteDelMensaje);
    await setSession(phone, {
      merchantId,
      state: 'menu',
      data: { offMenuCount: Number(session?.data?.offMenuCount || 0), lastListId: listId, lastListAt: Date.now() },
    }, session);
    return true;
  }

  // ── Saludos: son una petición explícita de menú, NO "texto fuera de
  // flujo" (los clientes dicen "hola" siempre; sin esto, dos holas seguidos
  // disparaban el handoff K1 y el bot enmudecía 24h). Resetea el contador.
  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|menu|opciones|hey|hi|hello|empezar|inicio)[\s!.👋🙂🙋]*$/iu.test(sinTildes(text))) {
    await sendMenu(from, merchantId, businessName, clienteDelMensaje);
    await setSession(phone, { merchantId, state: 'menu', data: { offMenuCount: 0 } }, session);
    return true;
  }

  // ── Texto fuera de flujo (K1): reenseñar menú; 2ª vez → handoff ────────
  const offMenuCount = Number(session?.data?.offMenuCount || 0);
  if (offMenuCount >= 1) {
    // SCRUM-1543: `handoff` se guarda ANTES de los envíos, por lo mismo que en `bot_human` (arriba).
    await setSession(phone, { merchantId, state: 'handoff', data: { lastAction: session?.data?.lastAction } }, session);
    notifyMerchantAlert({
      merchantId,
      merchantPhone: merchant.whatsappPhone,
      customerName: customer.name || 'Un cliente',
      action: 'te ha escrito por WhatsApp',
      detail: `"${text.slice(0, 80)}" · Su número: +${phone}`,
      freeText: `💬 *${customer.name || 'Un cliente'}* (+${phone}) te ha escrito: "${text.slice(0, 300)}".\nRespóndele desde tu número personal — el asistente queda en silencio 24 h.`,
    }).catch((e) => console.error('[bot] handoff 2ª vez:', e?.message || e));
    await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
      to: from,
      text: `✅ Te paso con ${businessName}: le he avisado y te escribirá en cuanto pueda desde su número personal.`,
    });
    // A8.3: registro permanente en el timeline del cliente
    recordCustomerEvent({
      merchantId,
      customerId: customer.id,
      type: 'handoff',
      title: '💬 Te escribió por WhatsApp y pasó a humano (bot)',
      detail: `"${text.slice(0, 120)}"`,
    });
    return true;
  }

  // 1ª vez: explicar con honestidad qué sabe hacer (sin precios/plazos, K1)
  await sendWhatsAppText({
      log: { customerId: clienteDelMensaje }, // SCRUM-1960
      merchantId,
      exentoDelDemo: 'respuesta-a-entrante', exentoDeLaBaja: 'respuesta-a-entrante',
    to: from,
    text: `🙈 Eso no lo sé responder — soy un asistente sencillo (los precios y los plazos te los da ${businessName}). Esto sí puedo hacerlo:`,
  });
  await sendMenu(from, merchantId, businessName, clienteDelMensaje);
  await setSession(phone, { merchantId, state: 'menu', data: { offMenuCount: offMenuCount + 1 } }, session);
  return true;
}
