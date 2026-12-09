// src/modules/jobs/domain/dictadoConElCerebro.ts — SCRUM-1996 ① · EL DICTADO DEL PARTE, CON NUESTRO CEREBRO.
//
// Idea del fundador (9-dic): «al crear el parte de trabajo poder hablar o escribir todo lo que ha hecho
// malamente y que te lo ordene en líneas». Hasta hoy `POST /admin/partes/:id/dictado` se lo pedía al
// modelo externo (`suggestLineasDeParte`, Gemini, apagado por SCRUM-1919). Ahora se pide la tarea
// `parte.ordenar_dictado` al cerebro que le toca al comercio, y el cerebro lo trae QUIEN LLAMA, de
// `cerebroDelComercio(merchantId)` (la única puerta, SCRUM-1951): aquí no se elige adaptador.
//
// 🔴 LO QUE NO CAMBIA, Y ES LO QUE PROTEGE EL PARTE
//   · TODO pasa por `sanearDictadoDelParte` con el dictado ORIGINAL: una cantidad que el texto no dice
//     no aparece, venga del modelo que venga (SCRUM-683). El cerebro SUGIERE; el saneador decide.
//   · Sin cerebro que sirva la tarea (hoy: «ninguno», y aunque hubiera modelo, la válvula del banco la
//     cierra mientras no tenga banco aprobado), la propuesta sale VACÍA con su motivo de siempre y el
//     técnico sigue escribiendo a mano. Nunca lanza: `completarSinLanzar`.
//   · ⛔ Ni un importe: el esquema que se pide no tiene precio ni IVA.
//
// Devuelve el `fallo` del cerebro (o `null`) para que la RUTA decida qué decirle a la pantalla
// (`noContesto`, SCRUM-1856b): esa decisión vive en el handler, no aquí.
import { completarSinLanzar, type Cerebro, type MotivoFallo } from '../../../core/cerebro/cerebro';
import { sanearDictadoDelParte, type PropuestaDelDictado } from './parteDictado';

/** Lo que el cerebro recibe: el texto, y nada más (ni cliente, ni parte, ni catálogo). */
export interface EntradaOrdenarDictado {
  dictado: string;
}

/** El mismo esquema que se le pedía al modelo externo, en JSON Schema: sin precio ni IVA. */
const ESQUEMA_LINEAS_DEL_DICTADO = Object.freeze({
  type: 'array',
  items: {
    type: 'object',
    required: ['descripcion'],
    properties: {
      bloque: { enum: ['mano_obra', 'materiales'] },
      descripcion: { type: 'string' },
      // NULLABLE a propósito: es como el modelo dice «no se dijo». Obligatorio, se inventaría un número.
      unds: { type: ['number', 'null'] },
    },
  },
});

export async function ordenarDictadoConElCerebro(
  cerebro: Cerebro,
  dictado: string,
): Promise<{ propuesta: PropuestaDelDictado; fallo: MotivoFallo | null }> {
  // Un dictado vacío no gasta una llamada: el saneador ya sabe decir «dictado_vacio».
  if (String(dictado ?? '').trim() === '') return { propuesta: sanearDictadoDelParte(null, dictado), fallo: null };
  const r = await completarSinLanzar<EntradaOrdenarDictado, unknown>(cerebro, {
    tarea: 'parte.ordenar_dictado',
    entrada: { dictado },
    esquemaSalida: ESQUEMA_LINEAS_DEL_DICTADO,
    presupuesto: { msMax: 10_000, tokensSalidaMax: 2048 },
  });
  if (!r.ok) return { propuesta: sanearDictadoDelParte(null, dictado), fallo: r.motivo };
  return { propuesta: sanearDictadoDelParte(r.salida, dictado), fallo: null };
}
