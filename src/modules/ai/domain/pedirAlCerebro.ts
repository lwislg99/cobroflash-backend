// src/modules/ai/domain/pedirAlCerebro.ts — SCRUM-1926 · LAS RUTAS DE `/admin/ai`, POR NUESTRO CEREBRO.
//
// Lo común a las rutas que piden LÍNEAS: preguntar si la tarea se sirve y pedirla sin que un fallo se
// pierda. El cerebro lo trae QUIEN LLAMA, de `cerebroDelComercio(merchantId)` (la única puerta,
// SCRUM-1951): aquí no se elige adaptador, no hay red y no hay interruptores.
//
// El cerebro nunca lanza: devuelve su fallo como VALOR. Estas rutas ya traducían errores a HTTP en
// `aiErrorResponse`, así que aquí el valor se vuelve un error con un código que esa función conoce, y
// la pantalla ve las respuestas de siempre: ningún texto nuevo (regla 39).
import { completarSinLanzar, type Cerebro, type EsquemaJson, type MotivoFallo, type TareaId } from '../../../core/cerebro/cerebro';

/** ¿Contestaría ahora este cerebro a esta tarea? Con «ninguno» (producción), siempre `false`. */
export function cerebroSirve(cerebro: Cerebro, tarea: TareaId): boolean {
  return cerebro.disponibles().some((t) => t.tarea === tarea);
}

/**
 * El esquema que se le pedía a Gemini (`type: 'ARRAY'`…), en JSON Schema (`type: 'array'`…). Se DERIVA:
 * dos copias del esquema de una línea acabarían pidiendo cosas distintas según quién conteste.
 */
export function aJsonSchema(esquema: EsquemaJson): EsquemaJson {
  const convertir = (v: unknown, clave?: string): unknown => {
    if (clave === 'type' && typeof v === 'string') return v.toLowerCase();
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, convertir(x, k)]));
    }
    return v;
  };
  return convertir(esquema) as EsquemaJson;
}

/** Motivo del cerebro → código que `aiErrorResponse` (ai.routes.ts) traduce a HTTP. */
const CODIGO_POR_MOTIVO: Readonly<Record<MotivoFallo, string>> = {
  no_disponible: 'ai_not_configured',
  esquema_invalido: 'ai_invalid_format',
  tiempo_agotado: 'ai_provider_error',
  presupuesto_agotado: 'ai_provider_error',
  error: 'ai_provider_error',
};

/** La salida CRUDA del cerebro: es una sugerencia, y la sanea quien llama con su código de siempre. */
export async function pedirAlCerebro<E>(
  cerebro: Cerebro,
  p: { tarea: TareaId; entrada: E; esquemaSalida: EsquemaJson },
): Promise<unknown> {
  const r = await completarSinLanzar<E, unknown>(cerebro, {
    ...p,
    presupuesto: { msMax: 10_000, tokensSalidaMax: 4096 },
  });
  if (!r.ok) throw new Error(CODIGO_POR_MOTIVO[r.motivo]);
  return r.salida;
}
