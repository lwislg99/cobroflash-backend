// src/integrations/whatsapp.ts
import axios from 'axios';
import { maskPhone } from '../core/utils/utils'; // A11.2 (S3): PII fuera de logs
import { config } from '../core/config/env';
import { prisma } from '../core/db/prisma';
import { normalizePhone } from '../core/utils/utils';
import { numerosDelContacto } from '../core/contacto/canalDeWhatsApp'; // SCRUM-590 (CONT-19)
// SCRUM-1953 (J2): la puerta de envíos de S1 (SCRUM-1915), consultada en las ocho vías de aquí abajo.
import { corteDeEnvioACliente, registrarCorteDeWhatsApp, type MotivoDeCorte } from '../core/envios/puertaDeEnvio';
import { validateTemplateComponents } from './whatsappTemplates';
import { demoSendBlocked, salidaAMetaBloqueada, MOTIVO_SALIDA_BLOQUEADA } from './whatsappPolicy';
import type { MotivoExencionDemo } from './whatsappPolicy';
import {
  recordWaMessage,
  reservarPlantilla,
  resolverReservaDePlantilla,
  extractWaMessageId,
  isServiceWindowOpen,
  type WaRelatedType,
} from '../modules/messaging/domain/whatsappLog.service';

const BASE_URL = 'https://graph.facebook.com/v21.0';

// A5.5/A8.4 — MODO DRY-RUN (SOLO tests/CI, no es flag de producto): con
// WHATSAPP_DRY_RUN=1 los senders pasan TODOS los guards (optOut, demo, topes,
// validación J7) pero NO llaman a Meta: devuelven un wamid simulado y registran
// el log WA-0b igual. Permite probar flujos completos sin gastar mensajes.
const isDryRun = () => process.env.WHATSAPP_DRY_RUN === '1';
const dryRunData = () => ({ messages: [{ id: `wamid.dryrun.${Date.now()}.${Math.random().toString(36).slice(2, 8)}` }] });
// Buzón de salida SOLO para tests (A8.4): si la suite define
// globalThis.__waDryRunOutbox (array), cada envío dry-run se apunta ahí para
// poder asertar QUÉ respondió el bot sin tocar Meta. En prod no existe y no hace nada.
const dryRunRecord = (entry: any) => { try { (globalThis as any).__waDryRunOutbox?.push(entry); } catch { /* test-only */ } };

// SCRUM-180 — PUNTO ÚNICO DE SALIDA HACIA META.
//
// Antes había DIEZ llamadas sueltas a graph.facebook.com repartidas por este fichero (7
// `axios.post` de senders, 2 `axios.get` de descarga de media, 1 `fetch` de subida). Un guard
// repartido en diez sitios es un guard que el sender número once se salta sin enterarse —
// exactamente el patrón que SCRUM-128 está persiguiendo en los endpoints de envío. Así que en
// vez de diez comprobaciones hay una: TODO el tráfico hacia Meta pasa por `metaHttp`, y el
// interceptor decide. Lo sostiene un ratchet (tests/scrum180-fixtures-nunca-a-meta.test.mjs)
// que falla si vuelve a aparecer una llamada suelta de axios en este fichero.
//
// El interceptor LANZA en vez de devolver un error suave a propósito: cada call-site de aquí
// ya envuelve su llamada en try/catch y degrada a `{ok:false}` o `null`, así que la excepción
// se convierte sola en "no se envió" sin romper el flujo — pero deja el motivo escrito en el
// log de errores. Un fallo silencioso aquí sería peor que el problema.
export function asegurarSalidaAMetaPermitida(): void {
  if (!salidaAMetaBloqueada({ dryRun: isDryRun() })) return;
  console.error(`[WhatsApp] BLOQUEADO ${MOTIVO_SALIDA_BLOQUEADA}`);
  throw new Error(MOTIVO_SALIDA_BLOQUEADA);
}

const metaHttp = axios.create();
metaHttp.interceptors.request.use((cfg) => {
  asegurarSalidaAMetaPermitida();
  return cfg;
});

// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-1477 · QUÉ PASÓ CON LA LLAMADA A META, CON NOMBRE
//
// Los siete envíos acababan igual cuando la llamada fallaba: `{ ok: false, error }`, sin decir
// cuál de estas tres cosas había pasado. Para quien envía son distintas, y dos son opuestas:
//
//   rechazado      · Meta CONTESTÓ que no (un 4xx). El mensaje NO ha salido.
//   sin_respuesta  · la petición salió y no hay un «no» de Meta: plazo vencido, conexión
//                    cortada, o un 5xx. El mensaje PUEDE haber salido. Decir «no ha salido» aquí
//                    es como el profesional acaba mandándolo dos veces.
//   no_enviado     · la petición NO llegó a salir: la paró `asegurarSalidaAMetaPermitida`.
//
// Los nombres son los de `sif.client.ts` (SCRUM-1112), que ya separa lo mismo hacia la AEAT.
//
// VA EN UN CAMPO NUEVO, `desenlace`, y no en `reason`, a propósito. `reason` es el motivo que el
// envío decide ANTES de llamar a Meta, y hay quien lo lee tal cual: lo compara con el diccionario
// (`SEND_FAILURE_MESSAGES`) o lo escribe en una nota. `error` tampoco cambia. Quien no lea
// `desenlace` recibe exactamente lo de antes.
//
// Todo lo que no es un «no» claro cae en `sin_respuesta`, que es el lado que no duplica. El 408
// es un 4xx y va ahí también: dice que el plazo venció, no que el mensaje se rechazara.
// ─────────────────────────────────────────────────────────────────────────────────────────
export type DesenlaceDeMeta = 'rechazado' | 'sin_respuesta' | 'no_enviado';

function desenlaceDeMeta(err: any): DesenlaceDeMeta {
  if (err?.message === MOTIVO_SALIDA_BLOQUEADA) return 'no_enviado';
  const status = Number(err?.response?.status);
  if (status >= 400 && status < 500 && status !== 408) return 'rechazado';
  return 'sin_respuesta';
}

// WA-0b: metadata opcional para el log de mensajes (chip de entrega). No afecta al envío.
export interface WaLogMeta {
  customerId?: number | null;
  relatedType?: WaRelatedType | null;
  relatedId?: number | null;
}

// SCRUM-227: un envío sin merchantId NO puede dejar rastro (WhatsAppMessage.merchantId es
// OBLIGATORIO en el schema). Antes, un llamador que omitiera merchantId no registraba y nadie
// se enteraba — el mismo fallo mudo que este ticket cierra, una capa más abajo. Ahora AVISA con
// el sender y el relatedType. NO lanza a propósito: reventar un envío por telemetría ausente es
// peor que el problema (el envío sigue; lo único que se pierde es su fila de rastro).
function avisoSinRastro(origen: string, log?: WaLogMeta): void {
  console.error(
    `[WA-0b] ${origen}: envío SIN merchantId → no deja rastro en WhatsAppMessage ` +
      `(relatedType=${log?.relatedType ?? 'null'}). El llamador debe pasar merchantId.`,
  );
}


// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-245 FASE 2 · QUIÉN MANDA EL MENSAJE — y por qué es un tipo y no una convención
//
// Hasta aquí el parámetro era `merchantId?: number`, y esa interrogación mentía: **omitirlo era
// indistinguible de olvidarlo**. Y omitirlo no es gratis — sin merchant no hay rastro
// (`logFailure` hace `return` sin él) y NO se aplica la guarda del demo (`demoSendBlocked`
// compara contra el id del demo, así que sin id devuelve `false` y no bloquea nada).
//
// Ahora hay que declarar una de las dos cosas, y olvidarlas **no compila** — la línea de
// SCRUM-207: imposible es mejor que vigilado.
// ─────────────────────────────────────────────────────────────────────────────────────────

/** Los únicos casos en los que NO existe un merchant que pasar. Cerrado a propósito. */
export type MotivoSinMerchant =
  /** El número que escribe no es cliente de nadie: no hay merchant al que atribuir el envío. */
  | 'remitente-desconocido'
  /** El cliente lo es de VARIOS negocios y la acción vale para todos (p. ej. la baja del canal). */
  | 'multi-merchant'
  /** Se está preguntando de qué negocio se trata: el merchant es lo que aún no se sabe. */
  | 'seleccion-de-negocio';

/**
 * O el merchant, o el motivo de que no lo haya. Nunca los dos, nunca ninguno.
 *
 * Los `?: never` son lo que hace que sean excluyentes: sin ellos, TypeScript aceptaría un objeto
 * con las dos propiedades y volveríamos a no saber cuál manda.
 */
export type DestinoDeEnvio =
  | { merchantId: number; sinMerchant?: never }
  | { merchantId?: never; sinMerchant: MotivoSinMerchant };

/**
 * J3: ¿el destinatario se dio de baja de WhatsApp para este merchant?
 *
 * 🔴 COMPARA CONTRA **LOS DOS** NÚMEROS DEL CLIENTE — SCRUM-590 (CONT-19).
 *
 * Esta función ya estaba atada al NÚMERO y no al registro: no mira el `waOptOut` del cliente al
 * que se envía, sino si el DESTINO coincide con el de alguien dado de baja. Eso era correcto y
 * no cambia. Lo que cambia es que un cliente tiene ahora dos números, y mirar sólo `phone`
 * abría un agujero exacto y mudo:
 *
 *   el cliente pide la baja · su ficha tiene el fijo en `phone` y el móvil en `mobile` ·
 *   el documento sale al MÓVIL (que es el canal) · aquí se compara el móvil contra los `phone`
 *   de los dados de baja · no coincide · **el envío pasa**.
 *
 * O sea: partir el teléfono en dos, sin tocar esto, habría convertido una baja respetada en una
 * baja ignorada, sin error, sin log y sin que nadie se enterara. El opt-out protege a un
 * DESTINATARIO, y un destinatario es un número: enviar mira UNO —al que toca—, proteger mira
 * LOS DOS (`numerosDelContacto`).
 *
 * (Los números guardados pueden venir con separadores/prefijos sucios: por eso se normalizan
 * los dos lados antes de comparar, igual que antes.)
 */
async function isWaOptedOut(merchantId: number, to: string): Promise<boolean> {
  // SCRUM-1262: aquí NO se captura el error. Antes devolvía `false` si la consulta fallaba
  // («ante la duda no bloquear»), y eso convertía «no lo sé» en «no se dio de baja». Qué hacer
  // cuando no se puede saber lo decide `corteDeLaBaja`, que es su único llamador.
  const optedOut = await prisma.customer.findMany({
    where: { merchantId, waOptOut: true, OR: [{ phone: { not: null } }, { mobile: { not: null } }] },
    select: { phone: true, mobile: true },
  });
  return optedOut.some((c) => numerosDelContacto(c).includes(to));
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-1262 · EL CORTE DE LA BAJA — uno, para las ocho vías, y que falla CERRADO
//
// Hasta aquí la baja (J3) sólo se miraba en 2 de los 8 senders (`Template` y `WindowFirst`), y
// en esos dos dejaba pasar si la consulta reventaba. Son dos defectos distintos:
//
//   ① COBERTURA: por texto, botones, lista, botón-enlace, documento y ubicación, un número dado
//     de baja recibía. Medido: 4 llamadas escribían así a un CLIENTE por iniciativa nuestra
//     (el recordatorio manual y el del cron en su rama de texto, y la petición de reseña de los
//     dos webhooks de pago).
//   ② FAIL-OPEN: una comprobación que no puede responder no es un permiso. Si no se sabe si
//     alguien pidió que no se le escriba, no se le escribe.
// ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * El único motivo por el que la baja NO corta: contestar a quien ACABA DE ESCRIBIR. La baja
 * corta lo que nace de nosotros; una respuesta la ha pedido el destinatario al escribir. Sin
 * esto, un cliente de baja que escribe «hola» recibiría silencio.
 *
 * 🔴 Tipo propio: NO se hereda de `MotivoExencionDemo` aunque hoy se escriban igual. Una protege
 * una cuenta pública y la otra un consentimiento; quien declare una no declara la otra sin
 * escribirlo. Sólo la declara quien PROCESA el entrante, y hacia quien escribió
 * (`tests/scrum1262-la-baja-corta-todas-las-vias.test.mjs`, por AST).
 */
export type MotivoExencionBaja = 'respuesta-a-entrante';

/**
 * SCRUM-1953 · El único motivo por el que la PUERTA de envíos (S1, `puertaDeEnvio.ts`) NO corta: el
 * mensaje no va a un cliente final, va AL MERCHANT o a su equipo. La fila P de
 * `OUTBOUND_TO_CUSTOMERS_ENABLED` (SCRUM-1656 c.23102) dice que el OFF «no corta avisos al merchant».
 *
 * 🔴 Tipo propio, APARTE de `MotivoExencionBaja`: son dos políticas. La baja la pide el cliente y no
 * corta una respuesta a quien acaba de escribir; la puerta la decide el merchant (su botón o su
 * silencio) y SÍ corta esa respuesta («Silenciado: no se le envía nada», c.23150). Quien exime de una
 * no exime de la otra sin escribirlo. Sólo la declara quien escribe AL MERCHANT, y por defecto no
 * la lleva nadie: un aviso al merchant que la olvide se ve cortado en su fila; un envío a cliente
 * que saliera por olvido no se vería.
 */
export type MotivoExencionPuerta = 'aviso-al-merchant';

/**
 * Motivo de un envío que no salió porque NO SE PUDO COMPROBAR la baja. No es `wa_opt_out` a
 * propósito: ese motivo le dice al profesional que su cliente se dio de baja, y aquí no se sabe.
 * No está en `SEND_FAILURE_MESSAGES`, así que los llamadores lo llevan al genérico de «no se
 * pudo enviar por WhatsApp» — sin texto nuevo.
 */
export const MOTIVO_BAJA_NO_COMPROBABLE = 'baja_no_comprobable';

/**
 * SCRUM-1509g · Motivo de una plantilla que no salió porque NO SE PUDO COMPROBAR el tope (la reserva
 * de SCRUM-1513 lanzó). No es `daily_cap` ni `customer_daily_cap`: no se sabe si el tope está
 * alcanzado. Mismo trato que la baja sin comprobar: fuera de `SEND_FAILURE_MESSAGES`, sin texto nuevo.
 */
export const MOTIVO_TOPE_NO_COMPROBABLE = 'tope_no_comprobable';

/**
 * ¿Hay que cortar este envío por la baja del canal? Devuelve el motivo, o `null` si puede salir.
 *
 * Sin `merchantId` no corta, y no es un descuido: la baja se guarda POR merchant, así que sin él
 * no hay contra qué preguntarla. Es el caso de la confirmación de la propia baja («Hecho ✅…»),
 * que sale con `sinMerchant: 'multi-merchant'` justo después de marcarla.
 */
async function corteDeLaBaja(p: {
  via: string;
  to: string;
  merchantId?: number;
  exentoDeLaBaja?: MotivoExencionBaja;
}): Promise<'wa_opt_out' | typeof MOTIVO_BAJA_NO_COMPROBABLE | null> {
  if (p.exentoDeLaBaja || !p.merchantId) return null;
  try {
    if (!(await isWaOptedOut(p.merchantId, p.to))) return null;
    console.warn(`[WhatsApp] ${maskPhone(p.to)} dado de baja (waOptOut) para merchant ${p.merchantId}; ${p.via} bloqueado`);
    return 'wa_opt_out';
  } catch (err: any) {
    console.error(
      `[WhatsApp] NO se pudo comprobar la baja de ${maskPhone(p.to)} para merchant ${p.merchantId}; ` +
        `${p.via} bloqueado (fail-closed, SCRUM-1262):`,
      err?.message || err,
    );
    return MOTIVO_BAJA_NO_COMPROBABLE;
  }
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-1953 · LA PUERTA DE ENVÍOS (S1) EN EL SUMIDERO — las ocho vías, y falla CERRADA
//
// La pregunta y la respuesta son de S1 (`corteDeEnvioACliente`, SCRUM-1915): el botón de emergencia
// del merchant (`OUTBOUND_TO_CUSTOMERS_ENABLED`) y su lista de clientes silenciados. Aquí sólo se
// hace la pregunta en cada vía, DESPUÉS de la baja: un número de baja sigue diciendo `wa_opt_out`.
//
// 🔴 NO honra `exentoDeLaBaja`: una respuesta a quien acaba de escribir también se corta con el OFF o
//    con el silencio (gana el literal firmado de c.23150: «Silenciado: no se le envía nada»).
// ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * ¿Hay que cortar este envío por la puerta de S1? Devuelve el motivo, o `null` si puede salir.
 *
 * Sin `merchantId` no corta: la puerta se guarda POR merchant (vías `sinMerchant`), igual que la baja.
 * Con `exentoDeLaPuerta` no pregunta: el mensaje va al merchant, no a un cliente final.
 */
async function corteDeLaPuerta(p: {
  via: string;
  merchantId?: number;
  customerId?: number | null;
  exentoDeLaPuerta?: MotivoExencionPuerta;
}): Promise<MotivoDeCorte | null> {
  if (p.exentoDeLaPuerta || !p.merchantId) return null;
  try {
    // Con el `prisma` de ESTE módulo, como `reservarPlantilla(prisma, …)`: en producción es el mismo
    // cliente, y así la puerta lee la misma base que el resto del envío.
    return await corteDeEnvioACliente({ merchantId: p.merchantId, customerId: p.customerId ?? null }, prisma);
  } catch (err: any) {
    console.error(
      `[WhatsApp] NO se pudo consultar la puerta de envíos del merchant ${p.merchantId}; ` +
        `${p.via} bloqueado (fail-closed, SCRUM-1953):`,
      err?.message || err,
    );
    return 'puerta_no_comprobable';
  }
}

/**
 * MEDIA-1 (FASE 3): descarga un adjunto entrante de WhatsApp por su media_id.
 * Dos pasos (Cloud API): GET /{media_id} → { url, mime_type } (url temporal,
 * ~5 min) y luego GET de esa url con el token → bytes. Devuelve null ante
 * cualquier fallo (el bot cae al comportamiento amable). En dry-run (tests)
 * devuelve un buffer simbólico para poder asertar el flujo sin tocar Meta.
 */
export async function downloadWhatsAppMedia(
  mediaId: string,
): Promise<{ buffer: Buffer; mime: string } | null> {
  if (isDryRun()) return { buffer: Buffer.from(`dryrun-media-${mediaId}`), mime: 'image/jpeg' };
  const token = config.WHATSAPP_ACCESS_TOKEN;
  if (!token || !mediaId) return null;
  try {
    const meta = await metaHttp.get(`${BASE_URL}/${mediaId}`, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 15000,
    });
    const mediaUrl = meta.data?.url;
    const mime = String(meta.data?.mime_type || 'application/octet-stream');
    if (!mediaUrl) return null;
    const bin = await metaHttp.get(mediaUrl, {
      headers: { Authorization: `Bearer ${token}` },
      responseType: 'arraybuffer',
      timeout: 20000,
      maxContentLength: 12 * 1024 * 1024, // 12 MB de guarda
    });
    return { buffer: Buffer.from(bin.data), mime };
  } catch (err: any) {
    console.error('[WhatsApp] downloadWhatsAppMedia error:', err?.response?.status, err?.message);
    return null;
  }
}

/**
 * SCRUM-47: sube un documento (PDF de albarán) a Meta y devuelve su `media_id` para
 * usarlo en la cabecera de documento de una plantilla. `POST /{PHONE_NUMBER_ID}/media`
 * (multipart: messaging_product + type + file). El id vale ~30 días; se sube EN EL
 * MOMENTO del envío (no se cachea). Espejo de downloadWhatsAppMedia, con dry-run. Usa
 * fetch+FormData globales (Node 18+) para el multipart sin dependencias nuevas. Con la 48
 * el PDF es auth-only → media_id es la ÚNICA vía (un `link` sería inaccesible para Meta).
 * Devuelve null ante cualquier fallo (el call-site responde 502 y no gasta plantilla).
 */
export async function uploadWhatsAppMedia(params: {
  buffer: Buffer;
  filename: string;
  mime?: string;
}): Promise<string | null> {
  if (isDryRun()) return `dryrun-media-${Date.now()}`;
  const phoneNumberId = config.WHATSAPP_PHONE_NUMBER_ID;
  const token = config.WHATSAPP_ACCESS_TOKEN;
  if (!phoneNumberId || !token) return null;
  try {
    const mime = params.mime || 'application/pdf';
    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('type', mime);
    form.append('file', new Blob([new Uint8Array(params.buffer)], { type: mime }), params.filename);
    // SCRUM-180: este es el ÚNICO camino a Meta que no es axios (multipart con fetch global),
    // así que no lo cubre el interceptor de `metaHttp` y necesita la llamada explícita.
    asegurarSalidaAMetaPermitida();
    const res = await fetch(`${BASE_URL}/${phoneNumberId}/media`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    if (!res.ok) {
      console.error('[WhatsApp] uploadWhatsAppMedia error:', res.status, await res.text().catch(() => ''));
      return null;
    }
    const data: any = await res.json();
    return data?.id ? String(data.id) : null;
  } catch (err: any) {
    console.error('[WhatsApp] uploadWhatsAppMedia error:', err?.message);
    return null;
  }
}

// SCRUM-1631: la fila de un envío que no salió se ESPERA antes de devolver. Lanzada sin `await`,
// la función volvía antes de que existiera (174 de 200 envíos, Postgres 16) y un proceso que moría
// en ese momento la perdía entera (30 de 30): es lo mismo que «el fallo no se registra» de SCRUM-115.
// Esperar no cambia lo que se devuelve ni detiene nada: el envío ya no va a salir, y
// `recordWaMessage` y `resolverReservaDePlantilla` no lanzan. Este `.catch` no debería correr
// nunca; si corre, lo dice en el log, y el resultado del envío sigue sin depender de la fila.
function filaDelFalloPerdida(err: any): void {
  console.error('[WA-0b] la fila del fallo no se escribió:', err?.message || err);
}

export async function sendWhatsAppTemplate(params: {
  to: string;
  templateName: string;
  languageCode?: string;
  components?: any[];
  // J3: si se indica, se respeta la baja (waOptOut) de ese número para ese merchant
  merchantId?: number;
  // WA-0b: si se indica merchantId, se registra el mensaje en el log de entrega
  log?: WaLogMeta;
  /** SCRUM-1953: el aviso va AL MERCHANT, no a un cliente final: la puerta no lo corta. Ver `MotivoExencionPuerta`. */
  exentoDeLaPuerta?: MotivoExencionPuerta;
}) {
  const phoneNumberId = config.WHATSAPP_PHONE_NUMBER_ID;
  const token = config.WHATSAPP_ACCESS_TOKEN;

  // SCRUM-115: un envío que nunca llegó a Meta (guard o credencial) no debe desaparecer
  // sin rastro — WA-0b registraba SOLO el camino de éxito, así que un fallo no dejaba
  // fila que consultar (el ticket "el fallo no se registra en ningún sitio"). No cuenta
  // para los topes A3.2/J6 porque esas queries filtran por waMessageId (no lo tiene).
  const logFailure = async (reason: string): Promise<void> => {
    if (!params.merchantId) return;
    await recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId: params.log?.customerId ?? null,
      type: 'template',
      templateName: params.templateName,
      status: 'failed',
      error: reason,
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
  };

  // SCRUM-227 (extiende WA-0b de SCRUM-115): sin merchantId ningún log dejará rastro — avisar (sin romper el envío).
  if (!params.merchantId) avisoSinRastro('sendWhatsAppTemplate', params.log);

  if ((!phoneNumberId || !token) && !isDryRun()) {
    console.warn('[WhatsApp] Credenciales no configuradas, mensaje omitido');
    await logFailure('not_configured');
    return { ok: false, reason: 'not_configured' };
  }

  // V0-2: modo demo seguro — el demo solo envía a DEMO_SAFE_NUMBERS
  if (demoSendBlocked(params.merchantId, params.to, config.DEMO_SAFE_NUMBERS)) {
    console.warn(`[WhatsApp] V0-2: envío desde el merchant demo a ${maskPhone(params.to)} BLOQUEADO (no está en DEMO_SAFE_NUMBERS)`);
    await logFailure('demo_safe_numbers');
    return { ok: false, reason: 'demo_safe_numbers' };
  }

  // J3: baja del canal — bloqueo de plantillas a ese número para ese merchant
  const corte = await corteDeLaBaja({ via: 'sendWhatsAppTemplate', to: params.to, merchantId: params.merchantId });
  if (corte) {
    await logFailure(corte);
    return { ok: false, reason: corte };
  }
  // SCRUM-1953: la puerta de envíos (S1). Antes de validar y de reservar: un envío cortado no ocupa hueco del tope.
  const cortePuerta = await corteDeLaPuerta({
    via: 'sendWhatsAppTemplate', merchantId: params.merchantId, customerId: params.log?.customerId ?? null,
    exentoDeLaPuerta: params.exentoDeLaPuerta,
  });
  if (cortePuerta) {
    await registrarCorteDeWhatsApp({
      merchantId: params.merchantId!, customerId: params.log?.customerId ?? null, to: params.to, motivo: cortePuerta,
      type: 'template', templateName: params.templateName,
      relatedType: params.log?.relatedType ?? null, relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
    return { ok: false, reason: cortePuerta };
  }

  // J7: validar contra la spec aprobada ANTES de llamar a Meta (evita #132000/#132001).
  // SCRUM-1513: va DELANTE de los topes, porque ahora el tope APUNTA una fila: una plantilla que
  // no va a salir no puede ocupar hueco.
  const invalid = validateTemplateComponents(params.templateName, params.components);
  if (invalid) {
    console.error('[WhatsApp] Plantilla inválida, envío abortado:', invalid);
    await logFailure(`template_invalid: ${invalid}`);
    return { ok: false, error: `template_invalid: ${invalid}` };
  }

  // A3.2 (PV-WA-CAPS) y J6: topes anti-abuso del número compartido, contados sobre el log WA-0b
  // (WhatsAppMessage). SCRUM-1513: la pregunta y la fila van juntas, bajo el cerrojo del comercio
  // (`reservarPlantilla`). Si cabe, la fila queda apuntada en `queued` ANTES de hablar con Meta, y
  // se resuelve al volver. SCRUM-1509g (fundador, c.19620: «Ok que el tope bloquee»): si la reserva
  // no se puede hacer —la base no contesta al leer o al apuntar—, la plantilla NO sale. Antes era
  // best-effort y salía: con la base rota, 10 recordatorios eran 10 plantillas.
  let reservaId: number | null = null;
  if (params.merchantId) {
    try {
      const customerId = params.log?.customerId ?? null;
      const reserva = await reservarPlantilla(prisma, {
        merchantId: params.merchantId,
        customerId,
        toPhone: params.to,
        templateName: params.templateName,
        topeComercio: config.WA_DAILY_TEMPLATE_CAP,
        topeCliente: config.WA_CUSTOMER_DAILY_CAP,
      });
      if (!reserva.ok && reserva.reason === 'daily_cap') {
        // Alerta interna de gasto/uso diario (visible en logs de Railway)
        console.error(
          `[WhatsApp][ALERTA] merchant ${params.merchantId} alcanzó el tope diario de plantillas ` +
          `(${reserva.cuenta}/${reserva.tope}); envío BLOQUEADO (A3.2)`,
        );
        await logFailure('daily_cap');
        return { ok: false, reason: 'daily_cap' };
      }
      if (!reserva.ok) {
        // J6: tope duro de mensajes-iniciados-por-negocio por CLIENTE y día
        console.warn(
          `[WhatsApp] J6: cliente ${customerId} ya recibió ${reserva.cuenta} plantillas hoy ` +
          `del merchant ${params.merchantId}; envío BLOQUEADO`,
        );
        await logFailure('customer_daily_cap');
        return { ok: false, reason: 'customer_daily_cap' };
      }
      reservaId = reserva.id;
    } catch (err: any) {
      console.error(
        `[WhatsApp] NO se pudo comprobar el tope de plantillas del merchant ${params.merchantId}; ` +
          'envío BLOQUEADO (fail-closed, SCRUM-1509g):',
        err?.message || err,
      );
      await logFailure(MOTIVO_TOPE_NO_COMPROBABLE);
      return { ok: false, reason: MOTIVO_TOPE_NO_COMPROBABLE };
    }
  }

  // WA-0b: el envío que salió. Con reserva, la fila ya existe y pasa a `sent`; sin ella, se crea.
  const registrarEnviado = (data: any) => {
    if (!params.merchantId) return;
    const waMessageId = extractWaMessageId(data);
    if (reservaId !== null) {
      resolverReservaDePlantilla(prisma, reservaId, {
        como: 'enviada',
        waMessageId,
        relatedType: params.log?.relatedType ?? null,
        relatedId: params.log?.relatedId ?? null,
      }).catch(() => {});
      return;
    }
    recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId: params.log?.customerId ?? null,
      type: 'template',
      templateName: params.templateName,
      waMessageId,
      status: 'sent',
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(() => {});
  };

  // A5.5/A8.4: dry-run — guards pasados, Meta no se toca, log igual
  if (isDryRun()) {
    const data = dryRunData();
    dryRunRecord({ kind: 'template', to: params.to, templateName: params.templateName });
    registrarEnviado(data);
    return { ok: true, data, dryRun: true } as any;
  }

  try {
    const response = await metaHttp.post(
      `${BASE_URL}/${phoneNumberId}/messages`,
      {
        messaging_product: 'whatsapp',
        to: params.to,
        type: 'template',
        template: {
          name: params.templateName,
          language: { code: params.languageCode ?? 'es' },
          components: params.components ?? [],
        },
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        timeout: 10_000,
      },
    );

    // WA-0b: registrar el envío con el waMessageId que devuelve Meta
    registrarEnviado(response.data);

    return { ok: true, data: response.data };
  } catch (err: any) {
    console.error('[WhatsApp] Error enviando mensaje:', err?.response?.data || err?.message);
    const errMsg = err?.response?.data ? JSON.stringify(err.response.data) : String(err?.message ?? 'error');
    if (reservaId === null) {
      await logFailure(errMsg);
    } else if (desenlaceDeMeta(err) === 'sin_respuesta') {
      // P2: no se sabe si salió. La reserva se queda como está y sigue ocupando su hueco.
      await resolverReservaDePlantilla(prisma, reservaId, { como: 'sin_respuesta', error: errMsg }).catch(filaDelFalloPerdida);
    } else {
      // P1: Meta dijo que no, o la petición no llegó a salir. Devuelve el hueco.
      await resolverReservaDePlantilla(prisma, reservaId, {
        como: 'rechazada',
        error: errMsg,
        relatedType: params.log?.relatedType ?? null,
        relatedId: params.log?.relatedId ?? null,
      }).catch(filaDelFalloPerdida);
    }
    return { ok: false, error: err?.response?.data || err?.message, desenlace: desenlaceDeMeta(err) };
  }
}

/**
 * A5.2 — Envío VENTANA-FIRST (Ola 5, estrategia de coste ~0):
 * si la ventana de servicio de 24 h del cliente está abierta (hubo un entrante
 * hace <23,5 h), envía `windowText` como texto libre (0 €) y lo registra como
 * `type:'service'` guardando en `templateName` la plantilla que se AHORRÓ (métrica
 * A5.4). Si la ventana está cerrada, o el texto falla pese a todo, cae a la
 * plantilla pagada de siempre. Guards: waOptOut (J3) se comprueba aquí para el
 * texto; V0-2 (demo) y los topes A3.2 se reaplican dentro de cada sender de base.
 */
export async function sendWhatsAppWindowFirst(params: {
  to: string;
  merchantId: number;
  customerId?: number | null;
  windowText: string;
  windowCta?: { bodyText: string; buttonText: string; url: string }; // A23: si se pasa, la vía ventana usa botón-enlace (sin URL cruda)
  /** SCRUM-195: con la ventana cerrada, NO caer a plantilla — ver el porqué abajo. */
  sinPlantilla?: boolean;
  template: { templateName: string; languageCode?: string; components?: any[] };
  log?: WaLogMeta;
}): Promise<{ ok: boolean; via: 'window' | 'template' | 'none'; reason?: string; error?: any; data?: any; desenlace?: DesenlaceDeMeta }> {
  const customerId = params.customerId ?? params.log?.customerId ?? null;

  // J3: la baja del canal manda también sobre los textos de ventana
  const corte = await corteDeLaBaja({ via: 'sendWhatsAppWindowFirst', to: params.to, merchantId: params.merchantId });
  if (corte) {
    // SCRUM-126: este early-return no registraba nada en WA-0b (a diferencia del fallback
    // a sendWhatsAppTemplate, que sí lo hace desde SCRUM-115). El único llamador fire-and-
    // forget de esta función (el auto-envío tras decisión de presupuesto, quotes.routes.ts)
    // no tiene NINGÚN otro sitio donde ver este fallo si no queda aquí.
    await recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId,
      type: 'service',
      templateName: params.template.templateName,
      status: 'failed',
      error: corte,
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
    return { ok: false, via: 'none', reason: corte };
  }
  // SCRUM-1953: la puerta de envíos (S1). Sin exención: esta vía sólo escribe a clientes.
  const cortePuerta = await corteDeLaPuerta({ via: 'sendWhatsAppWindowFirst', merchantId: params.merchantId, customerId });
  if (cortePuerta) {
    await registrarCorteDeWhatsApp({
      merchantId: params.merchantId, customerId, to: params.to, motivo: cortePuerta,
      type: 'service', templateName: params.template.templateName,
      relatedType: params.log?.relatedType ?? null, relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
    return { ok: false, via: 'none', reason: cortePuerta };
  }
  // SCRUM-1436: lo que devolvió el envío por ventana cuando la ventana estaba ABIERTA y aun así
  // no salió. `null` = no se llegó a intentar (ventana cerrada, o sin cliente al que mirársela).
  let falloEnVentana: { reason?: string; error?: any; desenlace?: DesenlaceDeMeta } | null = null;
  if (customerId && (await isServiceWindowOpen(params.merchantId, customerId))) {
    // A23: si el llamador da windowCta, la ventana viaja como BOTÓN-ENLACE (sin URL cruda);
    // si no, texto libre como siempre. En ambos casos = service message (0 €).
    const text = params.windowCta
      ? await sendWhatsAppCtaUrl({
          to: params.to,
          merchantId: params.merchantId,
          bodyText: params.windowCta.bodyText,
          buttonText: params.windowCta.buttonText,
          url: params.windowCta.url,
          elExitoLoApunta: 'quien-llama', // SCRUM-2049: se apunta aquí abajo, con cliente y documento
        }).catch(() => ({ ok: false as const, data: undefined as any }))
      : await sendWhatsAppText({
          to: params.to,
          merchantId: params.merchantId,
          text: params.windowText,
        }).catch(() => ({ ok: false as const, data: undefined as any }));

    if (text.ok) {
      recordWaMessage({
        merchantId: params.merchantId,
        toPhone: params.to,
        customerId,
        type: 'service',
        templateName: params.template.templateName, // la plantilla que NO se pagó
        waMessageId: extractWaMessageId((text as any).data),
        status: 'sent',
        relatedType: params.log?.relatedType ?? null,
        relatedId: params.log?.relatedId ?? null,
        costEstimate: 0,
      }).catch(() => {});
      return { ok: true, via: 'window' };
    }
    falloEnVentana = text as { reason?: string; error?: any; desenlace?: DesenlaceDeMeta };
    console.warn('[WhatsApp] A5.2: ventana abierta pero el texto falló; fallback a plantilla');
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // SCRUM-195 (rebanada 3) · SIN CAÍDA A PLANTILLA, cuando el llamador lo pide.
  //
  // POR QUÉ EXISTE, y no es preferencia de canal: `quote_decision_es` es «la ÚNICA plantilla
  // del ciclo — la que abre la conversación» (`docs/WHATSAPP_TEMPLATES.md`). Volver a mandarla
  // le llega al cliente como el mensaje de antes, y eso es **la receta del «pero si esto ya lo
  // firmé»** — justo la disputa que el presupuesto adicional viene a evitar.
  //
  // Con la ventana cerrada es MEJOR NO MANDAR y decírselo al pro, que mandar algo que parece
  // lo de antes. Decisión 3 del ticket (fundador, 28-jul-2026), que además evita el STOP de
  // Meta entero: no hace falta plantilla nueva.
  //
  // OPCIONAL y por defecto NO cambia nada: quien no lo pide sigue cayendo a plantilla como
  // siempre. Aquí NO se decide quién lo pide — eso depende del ROL del presupuesto, que es
  // schema del fundador y está pendiente.
  //
  // SCRUM-1436 · LA DECISIÓN ES LA MISMA; LO QUE CAMBIA ES EL MOTIVO QUE SE CUENTA. Aquí se llega
  // por dos caminos y antes los dos decían `ventana_cerrada`: con la ventana cerrada (cierto) y
  // con la ventana ABIERTA y el texto fallido. En el segundo el profesional leía «Tu cliente no
  // ha escrito en 24 h» de un cliente que acababa de escribirle. `sinPlantilla` es una opción del
  // llamador, no el estado de la ventana: el estado es `falloEnVentana`. Si el envío trae su
  // propio motivo (demo, baja, sin configurar) sube ése; si no, el genérico que ya existía.
  if (params.sinPlantilla) {
    if (falloEnVentana) {
      return {
        ok: false, via: 'none', reason: falloEnVentana.reason ?? 'whatsapp_send_failed', error: falloEnVentana.error,
        ...(falloEnVentana.desenlace ? { desenlace: falloEnVentana.desenlace } : {}), // SCRUM-1477
      };
    }
    return { ok: false, via: 'none', reason: 'ventana_cerrada' };
  }

  const result = await sendWhatsAppTemplate({
    to: params.to,
    merchantId: params.merchantId,
    log: { ...(params.log ?? {}), customerId },
    templateName: params.template.templateName,
    languageCode: params.template.languageCode,
    components: params.template.components,
  });
  // SCRUM-1477: aquí puede haber habido DOS intentos, el de ventana y el de plantilla. Si el de
  // ventana quedó sin respuesta, ese mensaje puede haber salido, y que después Meta rechace la
  // plantilla (o que la pare un tope) no lo cambia: el conjunto no puede decir «no ha salido».
  if (!result.ok && falloEnVentana?.desenlace === 'sin_respuesta') {
    return { ...result, via: 'template', desenlace: 'sin_respuesta' };
  }
  return { ...result, via: 'template' };
}

export async function sendWhatsAppText(params: {
  to: string;
  text: string;
  // V0-2: si se indica, el merchant demo solo puede enviar a DEMO_SAFE_NUMBERS
  merchantId?: number;
  // SCRUM-245 · TRANSITORIO. Esta vía NO puede llevar todavía `& DestinoDeEnvio` —la unión que
  // hace que olvidarlo no compile— porque 30 de sus 38 llamadores aún no declaran nada y el
  // arreglo de 21 de ellos es la FASE 3, que va en un PR propio por cambiar comportamiento
  // (pasar `merchantId` activa `demoSendBlocked`). Mientras tanto `sinMerchant` se acepta como
  // opcional para que los casos legítimos QUEDEN DECLARADOS ya, y el guard del llamador
  // (tests/scrum245-llamador-declara-merchant.test.mjs) sostiene la regla con un ratchet.
  // Cuando la FASE 3 cierre, estas dos líneas se sustituyen por `& DestinoDeEnvio`.
  sinMerchant?: MotivoSinMerchant;
  /**
   * SCRUM-245 · Exime del freno del demo (V0-2), y SOLO existe en esta vía a propósito: un
   * texto libre es lo único que puede ser una RESPUESTA. Las plantillas las inicia el negocio
   * por definición, así que no pueden acogerse a esto — y no pueden ni intentarlo, porque el
   * parámetro no está en su firma. La decisión es del fundador (2-ago-2026): el demo es una
   * cuenta pública y sus clientes sembrados llevan teléfonos del rango de móvil español real.
   */
  exentoDelDemo?: MotivoExencionDemo;
  /**
   * SCRUM-1262: la baja (J3) no corta una RESPUESTA a quien acaba de escribir. Se declara
   * APARTE de `exentoDelDemo` aunque el motivo se escriba igual: son dos políticas, y quien
   * exime del freno del demo no está eximiendo de un consentimiento sin escribirlo.
   */
  exentoDeLaBaja?: MotivoExencionBaja;
  /** SCRUM-1953: el aviso va AL MERCHANT, no a un cliente final: la puerta no lo corta. Ver `MotivoExencionPuerta`. */
  exentoDeLaPuerta?: MotivoExencionPuerta;
  // WA-0b: metadata opcional para el registro de un FALLO (SCRUM-115). No se usa en éxito:
  // sendWhatsAppWindowFirst ya registra el éxito de su propio texto de ventana — duplicaría
  // la fila si esta función también lo hiciera aquí.
  log?: WaLogMeta;
}) {
  const phoneNumberId = config.WHATSAPP_PHONE_NUMBER_ID;
  const token = config.WHATSAPP_ACCESS_TOKEN;

  // SCRUM-115: esta función nunca registraba nada en WA-0b, ni éxito ni fallo. Aquí solo
  // se añade el registro de FALLO (ver comentario del param `log`), que es lo que el
  // ticket pedía: que un envío que no salió deje rastro consultable.
  const logFailure = async (reason: string): Promise<void> => {
    if (!params.merchantId) return;
    await recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId: params.log?.customerId ?? null,
      type: 'service',
      status: 'failed',
      error: reason,
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
  };

  // SCRUM-227 (extiende WA-0b de SCRUM-115): sin merchantId ningún log dejará rastro — avisar (sin romper el envío).
  if (!params.merchantId) avisoSinRastro('sendWhatsAppText', params.log);

  if ((!phoneNumberId || !token) && !isDryRun()) {
    console.warn('[WhatsApp] Credenciales no configuradas, mensaje omitido');
    await logFailure('not_configured');
    return { ok: false, reason: 'not_configured' };
  }

  // V0-2: modo demo seguro (los textos libres además solo entregan en ventana 24h — J2)
  if (demoSendBlocked(params.merchantId, params.to, config.DEMO_SAFE_NUMBERS, params.exentoDelDemo)) {
    console.warn(`[WhatsApp] V0-2: texto desde el merchant demo a ${maskPhone(params.to)} BLOQUEADO (no está en DEMO_SAFE_NUMBERS)`);
    await logFailure('demo_safe_numbers');
    return { ok: false, reason: 'demo_safe_numbers' };
  }
  // SCRUM-1262 (J3): la baja del canal corta TAMBIÉN esta vía, y falla cerrado.
  const corte = await corteDeLaBaja({ via: 'sendWhatsAppText', to: params.to, merchantId: params.merchantId, exentoDeLaBaja: params.exentoDeLaBaja });
  if (corte) {
    await logFailure(corte);
    return { ok: false, reason: corte };
  }
  // SCRUM-1953: la puerta de envíos (S1). `exentoDeLaBaja` NO la levanta: sólo `exentoDeLaPuerta`.
  const cortePuerta = await corteDeLaPuerta({
    via: 'sendWhatsAppText', merchantId: params.merchantId, customerId: params.log?.customerId ?? null,
    exentoDeLaPuerta: params.exentoDeLaPuerta,
  });
  if (cortePuerta) {
    await registrarCorteDeWhatsApp({
      merchantId: params.merchantId!, customerId: params.log?.customerId ?? null, to: params.to, motivo: cortePuerta,
      type: 'service',
      relatedType: params.log?.relatedType ?? null, relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
    return { ok: false, reason: cortePuerta };
  }

  // A5.5/A8.4: dry-run — Meta no se toca (quien registre el log usa este wamid)
  if (isDryRun()) { dryRunRecord({ kind: 'text', to: params.to, text: params.text }); return { ok: true, data: dryRunData(), dryRun: true } as any; }

  try {
    const response = await metaHttp.post(
      `${BASE_URL}/${phoneNumberId}/messages`,
      {
        messaging_product: 'whatsapp',
        to: params.to,
        type: 'text',
        text: { body: params.text },
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        timeout: 10_000,
      },
    );

    return { ok: true, data: response.data };
  } catch (err: any) {
    console.error('[WhatsApp] Error enviando texto:', err?.response?.data || err?.message);
    const errMsg = err?.response?.data ? JSON.stringify(err.response.data) : String(err?.message ?? 'error');
    await logFailure(errMsg);
    return { ok: false, error: err?.response?.data || err?.message, desenlace: desenlaceDeMeta(err) };
  }
}

/**
 * A15.2 (MANT-1): mensaje interactivo de BOTONES de respuesta (máx 3, límite
 * de Meta). Service message: solo entrega con la ventana 24h abierta — se usa
 * para la propuesta de mantenimiento AL PRO ([Aprobar y enviar] [Posponer 30d]
 * [Cancelar plan]); fuera de ventana el ciclo degrada con dignidad (el draft
 * queda visible en el BO y el fallo se registra).
 */
export async function sendWhatsAppButtons(params: {
  to: string;
  bodyText: string;
  buttons: Array<{ id: string; title: string }>; // title máx 20 chars (Meta)
  log?: WaLogMeta;     // WA-0b (SCRUM-227): rastro del envío (éxito y fallo)
  /** SCRUM-1262: la baja (J3) no corta una RESPUESTA a quien acaba de escribir. Ver `MotivoExencionBaja`. */
  exentoDeLaBaja?: MotivoExencionBaja;
  /** SCRUM-1953: el aviso va AL MERCHANT, no a un cliente final: la puerta no lo corta. Ver `MotivoExencionPuerta`. */
  exentoDeLaPuerta?: MotivoExencionPuerta;
} & DestinoDeEnvio) { // SCRUM-245: merchantId o sinMerchant. Omitir los dos no compila.
  const phoneNumberId = config.WHATSAPP_PHONE_NUMBER_ID;
  const token = config.WHATSAPP_ACCESS_TOKEN;

  // SCRUM-227: toda vía deja rastro (forma de sendWhatsAppTemplate). Estos botones van AL PRO,
  // así que `customerId` suele ir null — WhatsAppMessage.customerId es opcional, cabe sin schema.
  const logFailure = async (reason: string): Promise<void> => {
    if (!params.merchantId) return;
    await recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId: params.log?.customerId ?? null,
      type: 'service',
      status: 'failed',
      error: reason,
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
  };
  const logSent = (waMessageId: string | null) => {
    if (!params.merchantId) return;
    recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId: params.log?.customerId ?? null,
      type: 'service',
      waMessageId,
      status: 'sent',
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(() => {});
  };

  // SCRUM-227: sin merchantId ningún log de abajo dejará rastro — avisar (sin romper el envío).
  if (!params.merchantId) avisoSinRastro('sendWhatsAppButtons', params.log);

  if ((!phoneNumberId || !token) && !isDryRun()) {
    console.warn('[WhatsApp] Credenciales no configuradas, botones omitidos');
    await logFailure('not_configured');
    return { ok: false, reason: 'not_configured' };
  }
  if (demoSendBlocked(params.merchantId, params.to, config.DEMO_SAFE_NUMBERS)) {
    console.warn(`[WhatsApp] V0-2: botones desde el merchant demo a ${maskPhone(params.to)} BLOQUEADOS`);
    await logFailure('demo_safe_numbers');
    return { ok: false, reason: 'demo_safe_numbers' };
  }
  // SCRUM-1262 (J3): la baja del canal corta TAMBIÉN esta vía, y falla cerrado.
  const corte = await corteDeLaBaja({ via: 'sendWhatsAppButtons', to: params.to, merchantId: params.merchantId, exentoDeLaBaja: params.exentoDeLaBaja });
  if (corte) {
    await logFailure(corte);
    return { ok: false, reason: corte };
  }
  // SCRUM-1953: la puerta de envíos (S1). `exentoDeLaBaja` NO la levanta: sólo `exentoDeLaPuerta`.
  const cortePuerta = await corteDeLaPuerta({
    via: 'sendWhatsAppButtons', merchantId: params.merchantId, customerId: params.log?.customerId ?? null,
    exentoDeLaPuerta: params.exentoDeLaPuerta,
  });
  if (cortePuerta) {
    await registrarCorteDeWhatsApp({
      merchantId: params.merchantId!, customerId: params.log?.customerId ?? null, to: params.to, motivo: cortePuerta,
      type: 'service',
      relatedType: params.log?.relatedType ?? null, relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
    return { ok: false, reason: cortePuerta };
  }

  // A5.5/A8.4: dry-run — Meta no se toca
  if (isDryRun()) {
    const data = dryRunData();
    dryRunRecord({ kind: 'buttons', to: params.to, bodyText: params.bodyText, buttons: params.buttons.map((b) => b.id) });
    logSent(extractWaMessageId(data));
    return { ok: true, data, dryRun: true } as any;
  }

  try {
    const response = await metaHttp.post(
      `${BASE_URL}/${phoneNumberId}/messages`,
      {
        messaging_product: 'whatsapp',
        to: params.to,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: params.bodyText },
          action: {
            buttons: params.buttons.slice(0, 3).map((b) => ({
              type: 'reply',
              reply: { id: b.id, title: b.title.slice(0, 20) },
            })),
          },
        },
      },
      {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        timeout: 10_000,
      },
    );
    logSent(extractWaMessageId(response.data));
    return { ok: true, data: response.data };
  } catch (err: any) {
    console.error('[WhatsApp] Error enviando botones:', err?.response?.data || err?.message);
    await logFailure(err?.response?.data ? JSON.stringify(err.response.data) : String(err?.message ?? 'error'));
    return { ok: false, error: err?.response?.data || err?.message, desenlace: desenlaceDeMeta(err) };
  }
}

/**
 * BOT-1 (K1): mensaje interactivo de LISTA (service message — solo llega con
 * la ventana 24h abierta, que es exactamente el caso del bot: SIEMPRE responde
 * a un entrante → coste 0). Máx 10 filas por sección (límite de Meta).
 */
export async function sendWhatsAppList(params: {
  to: string;
  bodyText: string;
  buttonText: string; // texto del botón que despliega la lista (máx 20 chars)
  rows: Array<{ id: string; title: string; description?: string }>;
  log?: WaLogMeta;     // WA-0b (SCRUM-227): rastro del envío (éxito y fallo)
  /** SCRUM-1262: la baja (J3) no corta una RESPUESTA a quien acaba de escribir. Ver `MotivoExencionBaja`. */
  exentoDeLaBaja?: MotivoExencionBaja;
} & DestinoDeEnvio) { // SCRUM-245: merchantId o sinMerchant. Omitir los dos no compila.
  const phoneNumberId = config.WHATSAPP_PHONE_NUMBER_ID;
  const token = config.WHATSAPP_ACCESS_TOKEN;

  // SCRUM-227: toda vía de envío deja rastro (misma forma que sendWhatsAppTemplate).
  const logFailure = async (reason: string): Promise<void> => {
    if (!params.merchantId) return;
    await recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId: params.log?.customerId ?? null,
      type: 'service',
      status: 'failed',
      error: reason,
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
  };
  const logSent = (waMessageId: string | null) => {
    if (!params.merchantId) return;
    recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId: params.log?.customerId ?? null,
      type: 'service',
      waMessageId,
      status: 'sent',
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(() => {});
  };

  // SCRUM-227: sin merchantId ningún log de abajo dejará rastro — avisar (sin romper el envío).
  if (!params.merchantId) avisoSinRastro('sendWhatsAppList', params.log);

  if ((!phoneNumberId || !token) && !isDryRun()) {
    console.warn('[WhatsApp] Credenciales no configuradas, lista omitida');
    await logFailure('not_configured');
    return { ok: false, reason: 'not_configured' };
  }
  if (demoSendBlocked(params.merchantId, params.to, config.DEMO_SAFE_NUMBERS)) {
    console.warn(`[WhatsApp] V0-2: lista desde el merchant demo a ${maskPhone(params.to)} BLOQUEADA`);
    await logFailure('demo_safe_numbers');
    return { ok: false, reason: 'demo_safe_numbers' };
  }
  // SCRUM-1262 (J3): la baja del canal corta TAMBIÉN esta vía, y falla cerrado.
  const corte = await corteDeLaBaja({ via: 'sendWhatsAppList', to: params.to, merchantId: params.merchantId, exentoDeLaBaja: params.exentoDeLaBaja });
  if (corte) {
    await logFailure(corte);
    return { ok: false, reason: corte };
  }
  // SCRUM-1953: la puerta de envíos (S1). Sin exención: hoy esta vía no tiene llamador que escriba al merchant.
  const cortePuerta = await corteDeLaPuerta({ via: 'sendWhatsAppList', merchantId: params.merchantId, customerId: params.log?.customerId ?? null });
  if (cortePuerta) {
    await registrarCorteDeWhatsApp({
      merchantId: params.merchantId!, customerId: params.log?.customerId ?? null, to: params.to, motivo: cortePuerta,
      type: 'service',
      relatedType: params.log?.relatedType ?? null, relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
    return { ok: false, reason: cortePuerta };
  }

  // A5.5/A8.4: dry-run — Meta no se toca
  if (isDryRun()) {
    const data = dryRunData();
    dryRunRecord({ kind: 'list', to: params.to, bodyText: params.bodyText, rows: params.rows.map((r) => r.id) });
    logSent(extractWaMessageId(data));
    return { ok: true, data, dryRun: true } as any;
  }

  try {
    const response = await metaHttp.post(
      `${BASE_URL}/${phoneNumberId}/messages`,
      {
        messaging_product: 'whatsapp',
        to: params.to,
        type: 'interactive',
        interactive: {
          type: 'list',
          body: { text: params.bodyText },
          action: {
            button: params.buttonText.slice(0, 20),
            sections: [
              {
                rows: params.rows.slice(0, 10).map((r) => ({
                  id: r.id,
                  title: r.title.slice(0, 24), // límites de Meta
                  ...(r.description ? { description: r.description.slice(0, 72) } : {}),
                })),
              },
            ],
          },
        },
      },
      {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        timeout: 10_000,
      },
    );
    logSent(extractWaMessageId(response.data));
    return { ok: true, data: response.data };
  } catch (err: any) {
    console.error('[WhatsApp] Error enviando lista:', err?.response?.data || err?.message);
    await logFailure(err?.response?.data ? JSON.stringify(err.response.data) : String(err?.message ?? 'error'));
    return { ok: false, error: err?.response?.data || err?.message, desenlace: desenlaceDeMeta(err) };
  }
}

/**
 * A23 (K1): mensaje interactivo con BOTÓN DE ENLACE (`cta_url`). Muestra un botón que
 * ABRE la URL — sin enseñar el enlace crudo. Service message: solo entrega con la ventana
 * 24 h abierta (Meta rechaza fuera de ventana → ok:false, ideal para el patrón ventana-first).
 */
export async function sendWhatsAppCtaUrl(params: {
  to: string;
  bodyText: string;
  buttonText: string;   // display_text (máx 30 chars — límite de Meta)
  url: string;
  header?: string;      // texto de cabecera (máx 60)
  footer?: string;      // texto de pie (máx 60)
  log?: WaLogMeta;      // WA-0b (SCRUM-227): rastro del envío (éxito y fallo)
  /** SCRUM-2049: quien llama apunta el éxito con el cliente y el documento. Dos apuntes del mismo mensaje chocan (`wa_message_id` es único) y se perdía el bueno. */
  elExitoLoApunta?: 'quien-llama';
  /** SCRUM-1262: la baja (J3) no corta una RESPUESTA a quien acaba de escribir. Ver `MotivoExencionBaja`. */
  exentoDeLaBaja?: MotivoExencionBaja;
  /** SCRUM-1953: el aviso va AL MERCHANT, no a un cliente final: la puerta no lo corta. Ver `MotivoExencionPuerta`. */
  exentoDeLaPuerta?: MotivoExencionPuerta;
} & DestinoDeEnvio) { // SCRUM-245: merchantId o sinMerchant. Omitir los dos no compila.
  const phoneNumberId = config.WHATSAPP_PHONE_NUMBER_ID;
  const token = config.WHATSAPP_ACCESS_TOKEN;

  // SCRUM-227: toda vía de envío deja rastro (misma forma que sendWhatsAppTemplate). Era la vía
  // de la reseña Google, que se enviaba sin dejar constancia consultable.
  const logFailure = async (reason: string): Promise<void> => {
    if (!params.merchantId) return;
    await recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId: params.log?.customerId ?? null,
      type: 'service',
      status: 'failed',
      error: reason,
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
  };
  const logSent = (waMessageId: string | null) => {
    if (!params.merchantId || params.elExitoLoApunta === 'quien-llama') return;
    recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId: params.log?.customerId ?? null,
      type: 'service',
      waMessageId,
      status: 'sent',
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(() => {});
  };

  // SCRUM-227: sin merchantId ningún log de abajo dejará rastro — avisar (sin romper el envío).
  if (!params.merchantId) avisoSinRastro('sendWhatsAppCtaUrl', params.log);

  if ((!phoneNumberId || !token) && !isDryRun()) {
    console.warn('[WhatsApp] Credenciales no configuradas, cta_url omitido');
    await logFailure('not_configured');
    return { ok: false, reason: 'not_configured' };
  }
  if (demoSendBlocked(params.merchantId, params.to, config.DEMO_SAFE_NUMBERS)) {
    console.warn(`[WhatsApp] V0-2: cta_url desde el merchant demo a ${maskPhone(params.to)} BLOQUEADO`);
    await logFailure('demo_safe_numbers');
    return { ok: false, reason: 'demo_safe_numbers' };
  }
  // SCRUM-1262 (J3): la baja del canal corta TAMBIÉN esta vía, y falla cerrado.
  const corte = await corteDeLaBaja({ via: 'sendWhatsAppCtaUrl', to: params.to, merchantId: params.merchantId, exentoDeLaBaja: params.exentoDeLaBaja });
  if (corte) {
    await logFailure(corte);
    return { ok: false, reason: corte };
  }
  // SCRUM-1953: la puerta de envíos (S1). `exentoDeLaBaja` NO la levanta: sólo `exentoDeLaPuerta`.
  const cortePuerta = await corteDeLaPuerta({
    via: 'sendWhatsAppCtaUrl', merchantId: params.merchantId, customerId: params.log?.customerId ?? null,
    exentoDeLaPuerta: params.exentoDeLaPuerta,
  });
  if (cortePuerta) {
    await registrarCorteDeWhatsApp({
      merchantId: params.merchantId!, customerId: params.log?.customerId ?? null, to: params.to, motivo: cortePuerta,
      type: 'service',
      relatedType: params.log?.relatedType ?? null, relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
    return { ok: false, reason: cortePuerta };
  }
  if (isDryRun()) {
    const data = dryRunData();
    dryRunRecord({ kind: 'cta_url', to: params.to, bodyText: params.bodyText, buttonText: params.buttonText, url: params.url });
    logSent(extractWaMessageId(data));
    return { ok: true, data, dryRun: true } as any;
  }
  try {
    const interactive: any = {
      type: 'cta_url',
      body: { text: params.bodyText },
      action: { name: 'cta_url', parameters: { display_text: params.buttonText.slice(0, 30), url: params.url } },
    };
    if (params.header) interactive.header = { type: 'text', text: params.header.slice(0, 60) };
    if (params.footer) interactive.footer = { text: params.footer.slice(0, 60) };
    const response = await metaHttp.post(
      `${BASE_URL}/${phoneNumberId}/messages`,
      { messaging_product: 'whatsapp', to: params.to, type: 'interactive', interactive },
      { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, timeout: 10_000 },
    );
    logSent(extractWaMessageId(response.data));
    return { ok: true, data: response.data };
  } catch (err: any) {
    console.error('[WhatsApp] Error enviando cta_url:', err?.response?.data || err?.message);
    await logFailure(err?.response?.data ? JSON.stringify(err.response.data) : String(err?.message ?? 'error'));
    return { ok: false, error: err?.response?.data || err?.message, desenlace: desenlaceDeMeta(err) };
  }
}

/**
 * A23 (K1): enviar un DOCUMENTO (p. ej. el PDF del recibo/factura) en el chat. `link` debe
 * ser una URL pública que Meta pueda descargar; un PDF que sólo se sirve con sesión va por
 * `mediaId` (SCRUM-1688). Uno de los dos. Service message (solo en ventana 24 h).
 */
export async function sendWhatsAppDocument(params: {
  to: string;
  filename?: string;
  caption?: string;
  merchantId?: number;
  log?: WaLogMeta; // WA-0b (SCRUM-227): rastro del envío (éxito y fallo)
} & ({ link: string; mediaId?: undefined } | { mediaId: string; link?: undefined })) {
  const phoneNumberId = config.WHATSAPP_PHONE_NUMBER_ID;
  const token = config.WHATSAPP_ACCESS_TOKEN;

  // SCRUM-227: toda vía de envío deja rastro. Misma forma que sendWhatsAppTemplate: FALLO en
  // cada rama que no llega a Meta y en el catch; ÉXITO con el wamid tras el POST. `service`
  // (documento en ventana, coste 0). Todo `.catch(()=>{})`: el log JAMÁS rompe el envío.
  const logFailure = async (reason: string): Promise<void> => {
    if (!params.merchantId) return;
    await recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId: params.log?.customerId ?? null,
      type: 'service',
      status: 'failed',
      error: reason,
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
  };
  const logSent = (waMessageId: string | null) => {
    if (!params.merchantId) return;
    recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId: params.log?.customerId ?? null,
      type: 'service',
      waMessageId,
      status: 'sent',
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(() => {});
  };

  // SCRUM-227: sin merchantId ningún log de abajo dejará rastro — avisar (sin romper el envío).
  if (!params.merchantId) avisoSinRastro('sendWhatsAppDocument', params.log);

  if ((!phoneNumberId || !token) && !isDryRun()) {
    console.warn('[WhatsApp] Credenciales no configuradas, documento omitido');
    await logFailure('not_configured');
    return { ok: false, reason: 'not_configured' };
  }
  if (demoSendBlocked(params.merchantId, params.to, config.DEMO_SAFE_NUMBERS)) {
    console.warn(`[WhatsApp] V0-2: documento desde el merchant demo a ${maskPhone(params.to)} BLOQUEADO`);
    await logFailure('demo_safe_numbers');
    return { ok: false, reason: 'demo_safe_numbers' };
  }
  // SCRUM-1262 (J3): la baja del canal corta TAMBIÉN esta vía, y falla cerrado.
  const corte = await corteDeLaBaja({ via: 'sendWhatsAppDocument', to: params.to, merchantId: params.merchantId });
  if (corte) {
    await logFailure(corte);
    return { ok: false, reason: corte };
  }
  // SCRUM-1953: la puerta de envíos (S1). Sin exención: un documento va al cliente.
  const cortePuerta = await corteDeLaPuerta({ via: 'sendWhatsAppDocument', merchantId: params.merchantId, customerId: params.log?.customerId ?? null });
  if (cortePuerta) {
    await registrarCorteDeWhatsApp({
      merchantId: params.merchantId!, customerId: params.log?.customerId ?? null, to: params.to, motivo: cortePuerta,
      type: 'service',
      relatedType: params.log?.relatedType ?? null, relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
    return { ok: false, reason: cortePuerta };
  }
  if (isDryRun()) {
    const data = dryRunData();
    dryRunRecord({ kind: 'document', to: params.to, link: params.link, filename: params.filename });
    logSent(extractWaMessageId(data));
    return { ok: true, data, dryRun: true } as any;
  }
  try {
    const document: any = params.mediaId ? { id: params.mediaId } : { link: params.link };
    if (params.filename) document.filename = params.filename;
    if (params.caption) document.caption = params.caption;
    const response = await metaHttp.post(
      `${BASE_URL}/${phoneNumberId}/messages`,
      { messaging_product: 'whatsapp', to: params.to, type: 'document', document },
      { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, timeout: 10_000 },
    );
    logSent(extractWaMessageId(response.data));
    return { ok: true, data: response.data };
  } catch (err: any) {
    console.error('[WhatsApp] Error enviando documento:', err?.response?.data || err?.message);
    await logFailure(err?.response?.data ? JSON.stringify(err.response.data) : String(err?.message ?? 'error'));
    return { ok: false, error: err?.response?.data || err?.message, desenlace: desenlaceDeMeta(err) };
  }
}

/**
 * A23 (K1): pedir la UBICACIÓN al cliente (interactive `location_request_message`). Muestra
 * un botón "Enviar ubicación"; el cliente puede tocarlo o escribir la zona. Service message.
 */
export async function sendWhatsAppLocationRequest(params: {
  to: string;
  bodyText: string;
  log?: WaLogMeta; // WA-0b (SCRUM-227): rastro del envío (éxito y fallo)
  /** SCRUM-1262: la baja (J3) no corta una RESPUESTA a quien acaba de escribir. Ver `MotivoExencionBaja`. */
  exentoDeLaBaja?: MotivoExencionBaja;
} & DestinoDeEnvio) { // SCRUM-245: merchantId o sinMerchant. Omitir los dos no compila.
  const phoneNumberId = config.WHATSAPP_PHONE_NUMBER_ID;
  const token = config.WHATSAPP_ACCESS_TOKEN;

  // SCRUM-227: toda vía de envío deja rastro (misma forma que sendWhatsAppTemplate).
  const logFailure = async (reason: string): Promise<void> => {
    if (!params.merchantId) return;
    await recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId: params.log?.customerId ?? null,
      type: 'service',
      status: 'failed',
      error: reason,
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
  };
  const logSent = (waMessageId: string | null) => {
    if (!params.merchantId) return;
    recordWaMessage({
      merchantId: params.merchantId,
      toPhone: params.to,
      customerId: params.log?.customerId ?? null,
      type: 'service',
      waMessageId,
      status: 'sent',
      relatedType: params.log?.relatedType ?? null,
      relatedId: params.log?.relatedId ?? null,
    }).catch(() => {});
  };

  // SCRUM-227: sin merchantId ningún log de abajo dejará rastro — avisar (sin romper el envío).
  if (!params.merchantId) avisoSinRastro('sendWhatsAppLocationRequest', params.log);

  if ((!phoneNumberId || !token) && !isDryRun()) {
    console.warn('[WhatsApp] Credenciales no configuradas, location_request omitido');
    await logFailure('not_configured');
    return { ok: false, reason: 'not_configured' };
  }
  if (demoSendBlocked(params.merchantId, params.to, config.DEMO_SAFE_NUMBERS)) {
    console.warn(`[WhatsApp] V0-2: location_request desde el merchant demo a ${maskPhone(params.to)} BLOQUEADO`);
    await logFailure('demo_safe_numbers');
    return { ok: false, reason: 'demo_safe_numbers' };
  }
  // SCRUM-1262 (J3): la baja del canal corta TAMBIÉN esta vía, y falla cerrado.
  const corte = await corteDeLaBaja({ via: 'sendWhatsAppLocationRequest', to: params.to, merchantId: params.merchantId, exentoDeLaBaja: params.exentoDeLaBaja });
  if (corte) {
    await logFailure(corte);
    return { ok: false, reason: corte };
  }
  // SCRUM-1953: la puerta de envíos (S1). Sin exención: se le pide la ubicación a un cliente.
  const cortePuerta = await corteDeLaPuerta({ via: 'sendWhatsAppLocationRequest', merchantId: params.merchantId, customerId: params.log?.customerId ?? null });
  if (cortePuerta) {
    await registrarCorteDeWhatsApp({
      merchantId: params.merchantId!, customerId: params.log?.customerId ?? null, to: params.to, motivo: cortePuerta,
      type: 'service',
      relatedType: params.log?.relatedType ?? null, relatedId: params.log?.relatedId ?? null,
    }).catch(filaDelFalloPerdida);
    return { ok: false, reason: cortePuerta };
  }
  if (isDryRun()) {
    const data = dryRunData();
    dryRunRecord({ kind: 'location_request', to: params.to, bodyText: params.bodyText });
    logSent(extractWaMessageId(data));
    return { ok: true, data, dryRun: true } as any;
  }
  try {
    const response = await metaHttp.post(
      `${BASE_URL}/${phoneNumberId}/messages`,
      {
        messaging_product: 'whatsapp',
        to: params.to,
        type: 'interactive',
        interactive: { type: 'location_request_message', body: { text: params.bodyText }, action: { name: 'send_location' } },
      },
      { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, timeout: 10_000 },
    );
    logSent(extractWaMessageId(response.data));
    return { ok: true, data: response.data };
  } catch (err: any) {
    console.error('[WhatsApp] Error enviando location_request:', err?.response?.data || err?.message);
    await logFailure(err?.response?.data ? JSON.stringify(err.response.data) : String(err?.message ?? 'error'));
    return { ok: false, error: err?.response?.data || err?.message, desenlace: desenlaceDeMeta(err) };
  }
}

/**
 * A23: marcar el ENTRANTE como leído (doble check azul) y mostrar "escribiendo…" al cliente
 * antes de responder — hace que el bot se sienta instantáneo y humano. Best-effort total:
 * el bot funciona igual sin esto. Si el campo `typing_indicator` no está soportado, reintenta
 * solo el "read".
 */
export async function markInboundRead(messageId: string): Promise<void> {
  const phoneNumberId = config.WHATSAPP_PHONE_NUMBER_ID;
  const token = config.WHATSAPP_ACCESS_TOKEN;
  if (!phoneNumberId || !token || isDryRun() || !messageId) return;
  const url = `${BASE_URL}/${phoneNumberId}/messages`;
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  try {
    await metaHttp.post(url, { messaging_product: 'whatsapp', status: 'read', message_id: messageId, typing_indicator: { type: 'text' } }, { headers, timeout: 8_000 });
  } catch {
    try { await metaHttp.post(url, { messaging_product: 'whatsapp', status: 'read', message_id: messageId }, { headers, timeout: 8_000 }); } catch { /* best-effort */ }
  }
}