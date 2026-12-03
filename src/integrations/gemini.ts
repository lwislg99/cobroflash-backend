// src/integrations/gemini.ts — asistente IA vía Google Gemini (tier gratuito).
// REST directo (sin SDK ni dependencia nueva): mismo patrón system+user que
// usábamos con Claude. Se usa para "Sugerir con IA" (líneas de presupuesto y
// mensaje de WhatsApp). Modelo por defecto: gemini-2.5-flash, con respaldo
// gemini-2.5-flash-lite y gemini-flash-latest (SCRUM-952: los tres con cupo
// gratis medido > 0; gratis hasta el límite diario del free tier de cada uno).
import { config, MODELOS_PRESUPUESTOS_POR_DEFECTO } from '../core/config/env';

// SCRUM-952 · re-exportada para quien la importaba desde aquí: la fuente única vive en env.ts
// (config.GEMINI_MODEL YA la usa como fallback, así que duplicarla aquí es el defecto original).
export { MODELOS_PRESUPUESTOS_POR_DEFECTO };

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * SCRUM-1919 · LA PUERTA DE GEMINI, CERRADA (hotfix del piloto, SCRUM-1893).
 *
 * Decisión del fundador: la lectura de ticket por foto se apaga (SCRUM-1898 c.23115, «venga si lo
 * encendemos con lo nuestro») y también las líneas (SCRUM-1919 c.23123, «apaga tambien el gemini
 * de lineas»), dentro de «la IA NO se usa con datos reales de clientes» (SCRUM-1879 c.23091 ④:
 * los términos del nivel gratuito excluyen a usuarios del EEE). Se re-enciende con el cerebro
 * PROPIO, no con esta puerta.
 *
 * POR QUÉ AQUÍ y no en cada ruta: es el único sitio por el que sale una petición a Google. Cerrar
 * aquí apaga las cinco que había (foto del ticket, «Sugerir con IA», mensaje de WhatsApp, líneas de
 * albarán y dictado del parte) y la sexta que alguien añada, sin depender de que se acuerde. Y cada
 * una cae en el camino que YA tenía para «sin clave»: ningún texto nuevo y nada que se espere.
 *
 * POR QUÉ PARA TODOS, demo incluido: el encargo dejaba la IA al demo SOLO si el máster lo
 * especificaba, y no lo hace (la regla 8 dice quién es el demo, no qué IA lleva).
 *
 * Es un objeto y no una constante para que los tests del MECANISMO (respaldo de modelos, 503,
 * cuotas) la abran dentro de su propio caso, como ya ponen una clave de mentira. En producción
 * nadie la abre: lo vigila `tests/scrum1919-ninguna-llamada-a-gemini.test.mjs`.
 */
export const PUERTA_GEMINI: { abierta: boolean } = { abierta: false };

export function isGeminiConfigured(): boolean {
  return PUERTA_GEMINI.abierta && !!config.GEMINI_API_KEY;
}

// Error con el MOTIVO exacto que devuelve Google, para diagnosticar sin adivinar.
export class GeminiError extends Error {
  constructor(
    public code: string,
    public providerDetail?: string,
    public httpStatus?: number,
    // SCRUM-912: en un 429, QUÉ cuota se agotó (`…PerDay…` o `…PerMinute…`), leído de
    // `error.details[].violations[].quotaId`. Es lo que distingue «mañana» de «en un minuto».
    public quotaIds: string[] = [],
  ) {
    super(code);
  }
}

/**
 * SCRUM-912 · Los `quotaId` de un 429 de Google. Vacío si el cuerpo no los trae: entonces NO se
 * sabe si el corte es diario o por minuto, y quien lo lea tiene que decir «no se sabe».
 */
export function cuotasDelError(cuerpo: string): string[] {
  try {
    const detalles = JSON.parse(cuerpo)?.error?.details;
    if (!Array.isArray(detalles)) return [];
    const ids: string[] = [];
    for (const d of detalles) {
      for (const v of Array.isArray(d?.violations) ? d.violations : []) {
        if (typeof v?.quotaId === 'string') ids.push(v.quotaId);
      }
    }
    return ids;
  } catch {
    return [];
  }
}

export type GeminiParams = {
  system: string; user: string; maxTokens?: number; temperature?: number;
  // Si se pasa un esquema, Gemini DEVUELVE JSON válido garantizado (structured
  // output): nada de markdown ni texto alrededor. Se usa para las líneas.
  jsonSchema?: unknown;
  // SCRUM-912: imágenes en línea (la foto del ticket de gasto). ADITIVO: sin `images` el cuerpo
  // sale exactamente como antes, solo texto — `scrum683b` vigila que el dictado no mande otra cosa.
  // `data` es el base64 SIN el prefijo `data:…;base64,`.
  images?: Array<{ mimeType: string; data: string }>;
  // SCRUM-912: lista de modelos PROPIA de quien llama, en vez de `GEMINI_MODEL`. Google cuenta la
  // cuota por proyecto Y POR MODELO: una lista propia no gasta el cupo de los presupuestos.
  models?: string[];
};

/** Las partes del turno del usuario. Exportada para el test: sin imágenes, UNA parte de texto. */
export function partesDelUsuario(params: Pick<GeminiParams, 'user' | 'images'>): unknown[] {
  const imagenes = (params.images ?? []).map((i) => ({ inline_data: { mime_type: i.mimeType, data: i.data } }));
  // La imagen delante del texto: es el orden que recomienda Google para una sola imagen.
  return [...imagenes, { text: params.user }];
}

// Una sola llamada a un modelo concreto.
async function callGeminiModel(model: string, params: GeminiParams): Promise<string> {
  // SCRUM-1919 · segunda cerradura, junto al `fetch`: si un día alguien llama aquí sin pasar por
  // `geminiCompleteConModelo`, la puerta cerrada sigue sin dejar salir nada.
  if (!isGeminiConfigured()) throw new GeminiError('gemini_not_configured');
  const url =`${BASE}/${model}:generateContent?key=${encodeURIComponent(config.GEMINI_API_KEY)}`;

  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: params.maxTokens ?? 1024,
    temperature: params.temperature ?? 0.4,
  };
  if (params.jsonSchema) {
    generationConfig.responseMimeType = 'application/json';
    generationConfig.responseSchema = params.jsonSchema;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: params.system }] },
        contents: [{ role: 'user', parts: partesDelUsuario(params) }],
        generationConfig,
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err: any) {
    // SCRUM-105: nunca el objeto err crudo — la API key de Gemini viaja en la URL (línea
    // 30) y un error de fetch/axios puede arrastrar la request (headers/URL) completa.
    console.error(`[gemini:${model}] red/timeout:`, err?.message || 'error desconocido');
    throw new GeminiError('gemini_unreachable');
  }

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    let detail = bodyText.slice(0, 300);
    try { detail = JSON.parse(bodyText)?.error?.message || detail; } catch { /* texto plano */ }
    console.error(`[gemini:${model}] HTTP ${response.status}: ${detail}`);
    // 429 (cuota) y 404 (modelo no disponible) son RECUPERABLES con otro modelo.
    if (response.status === 429) {
      // SCRUM-1856a · QUÉ cuota (diaria o por minuto) va también al LOG: antes sólo viajaba en el
      // error, y quien lee Railway no podía distinguir «mañana» de «en un minuto».
      const cuotas = cuotasDelError(bodyText);
      console.error(`[gemini:${model}] 429 quotaId: ${cuotas.length ? cuotas.join(', ') : 'el cuerpo no trae quotaId (no se sabe si es diaria o por minuto)'}`);
      throw new GeminiError('gemini_rate_limited', detail, 429, cuotas);
    }
    if (response.status === 404) throw new GeminiError('gemini_model_unavailable', detail, 404);
    if (response.status === 400 && /API key/i.test(detail)) throw new GeminiError('gemini_bad_key', detail, 400);
    throw new GeminiError('gemini_http_error', detail, response.status);
  }

  const data: any = await response.json().catch(() => null);
  const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text || '').join('').trim();
  if (!text) {
    const reason = data?.candidates?.[0]?.finishReason || data?.promptFeedback?.blockReason;
    console.error(`[gemini:${model}] respuesta vacía, finishReason:`, reason);
    throw new GeminiError('gemini_empty', `finishReason: ${reason || 'desconocido'}`);
  }
  return text;
}

/**
 * SCRUM-1856a · Los 5xx de Google que se curan con OTRO modelo: 500 INTERNAL, 502, 503 UNAVAILABLE
 * («This model is currently experiencing high demand», ocho veces en Railway el 25-nov-2026 tirando
 * el dictado con los otros dos modelos libres) y 504 DEADLINE_EXCEEDED. El código del error NO
 * cambia (`gemini_http_error`): si fallan todos, la pantalla ve lo mismo que antes.
 */
const HTTP_TRANSITORIOS = new Set([500, 502, 503, 504]);
function esTransitorio(e: GeminiError): boolean {
  return e.code === 'gemini_http_error' && HTTP_TRANSITORIOS.has(e.httpStatus ?? 0);
}

/**
 * SCRUM-1856b · ¿Lo que llega al final (ya agotada la lista de modelos) es una caída TRANSITORIA de
 * Google? Lo pregunta la ruta del dictado del parte para que la pantalla diga «inténtalo de nuevo en
 * unos segundos» en vez de «no se ha podido sacar ninguna línea». Mismo conjunto que el salto de
 * modelo de arriba, sin copiarlo. Sólo un `GeminiError` de verdad: cuota, red o sin clave dicen NO.
 */
export function esCaidaTransitoria(err: unknown): boolean {
  return err instanceof GeminiError && esTransitorio(err);
}

/**
 * Instrucción de sistema + entrada del usuario → texto. Prueba los modelos de
 * GEMINI_MODEL (lista separada por comas) EN ORDEN: si el primero da cuota
 * agotada o no existe, pasa al siguiente. Así una clave nueva funciona aunque
 * un modelo concreto tenga la cuota gratis a 0.
 */
export async function geminiComplete(params: GeminiParams): Promise<string> {
  return (await geminiCompleteConModelo(params)).texto;
}

/**
 * SCRUM-912 · Lo mismo, diciendo QUÉ modelo contestó. Con una lista de respaldo, el texto solo no
 * dice si leyó el primero o el tercero, y sin eso no se puede juzgar la calidad de cada uno.
 */
export async function geminiCompleteConModelo(params: GeminiParams): Promise<{ texto: string; modelo: string }> {
  if (!isGeminiConfigured()) throw new GeminiError('gemini_not_configured'); // SCRUM-1919: clave Y puerta

  const models = params.models?.length
    ? params.models
    : (config.GEMINI_MODEL || MODELOS_PRESUPUESTOS_POR_DEFECTO)
      .split(',').map((m) => m.trim()).filter(Boolean);

  let lastErr: GeminiError | undefined;
  for (const model of models) {
    try {
      return { texto: await callGeminiModel(model, params), modelo: model };
    } catch (err) {
      const e = err as GeminiError;
      lastErr = e;
      // Probamos otro modelo si: cuota agotada, no existe, respuesta vacía (p. ej. un modelo que
      // "piensa" agotó el margen de tokens) o un 5xx TRANSITORIO de Google (SCRUM-1856a).
      if (e.code === 'gemini_rate_limited' || e.code === 'gemini_model_unavailable' || e.code === 'gemini_empty' || esTransitorio(e)) {
        console.error(`[gemini:${model}] no contestó (${e.code}${e.httpStatus ? ` ${e.httpStatus}` : ''}): se prueba el siguiente modelo de la lista`);
        continue;
      }
      throw e; // red, key inválida, etc. → no tiene sentido reintentar
    }
  }
  throw lastErr ?? new GeminiError('gemini_http_error');
}
