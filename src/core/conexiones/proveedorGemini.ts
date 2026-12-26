// src/core/conexiones/proveedorGemini.ts — SCRUM-2151 · GEMINI CON LA CLAVE DE CADA EMPRESA.
//
// No usa `integrations/gemini.ts` ni su clave única (`GEMINI_API_KEY`, nivel gratuito): aquella puerta
// sigue cerrada (SCRUM-1919). Aquí la clave llega de fuera en cada llamada y no se guarda en ningún sitio.
// Va en la cabecera y no en la dirección, y no se siguen redirecciones: la cabecera no se va a otro servidor.
import type { ClaveSecreta } from './cifradoDeClaves';
import { ErrorDeIa, type CodigoDeIa, type PeticionDeIa, type ProveedorIa, type RespuestaDeIa } from './proveedorIa';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const PLAZO_MS = 20_000;

/** De pago los dos y con visión. El segundo se retira a partir del 7-may-2027 (página de Google, 23-dic-2026). */
export const MODELOS_GEMINI: readonly string[] = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

/** Lo que puede curar otro modelo con la misma clave. */
const SE_PRUEBA_OTRO = new Set<CodigoDeIa>(['sin_cuota', 'modelo_no_disponible', 'caida_pasajera', 'respuesta_vacia']);

/** El código sale del número HTTP y, sólo para afinar, de si el cuerpo menciona la clave o la cuota gratis. */
export function codigoDelFallo(status: number, cuerpo: string): CodigoDeIa {
  if (status === 401 || status === 403) return 'clave_rechazada';
  if (status === 400 && /API[ _]key/i.test(cuerpo)) return 'clave_rechazada';
  if (status === 402) return 'sin_saldo';
  if (status === 404) return 'modelo_no_disponible';
  if (status === 429) return cuerpo.includes('FreeTier') ? 'clave_gratuita' : 'sin_cuota';
  if (status === 500 || status === 502 || status === 503 || status === 504) return 'caida_pasajera';
  return 'error_proveedor';
}

async function pedir(clave: ClaveSecreta, url: string, cuerpoPedido?: unknown): Promise<any> {
  let respuesta: Response;
  try {
    respuesta = await fetch(url, {
      method: cuerpoPedido === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': clave.paraLaCabecera() },
      body: cuerpoPedido === undefined ? undefined : JSON.stringify(cuerpoPedido),
      redirect: 'error',
      signal: AbortSignal.timeout(PLAZO_MS),
    });
  } catch {
    // Sin el error original: un fallo de red puede arrastrar la petición entera, cabeceras incluidas.
    throw new ErrorDeIa('no_contesta');
  }
  if (!respuesta.ok) {
    const cuerpo = await respuesta.text().catch(() => '');
    throw new ErrorDeIa(codigoDelFallo(respuesta.status, cuerpo), respuesta.status);
  }
  return respuesta.json().catch(() => null);
}

const entero = (v: unknown): number | null => (Number.isInteger(v) ? (v as number) : null);

async function completarCon(modelo: string, clave: ClaveSecreta, p: PeticionDeIa): Promise<RespuestaDeIa> {
  const datos = await pedir(clave, `${BASE}/${modelo}:generateContent`, {
    systemInstruction: { parts: [{ text: p.system }] },
    contents: [{
      role: 'user',
      parts: [...(p.images ?? []).map((i) => ({ inline_data: { mime_type: i.mimeType, data: i.data } })), { text: p.user }],
    }],
    generationConfig: {
      maxOutputTokens: p.maxTokens ?? 1024,
      temperature: p.temperature ?? 0.4,
      ...(p.jsonSchema ? { responseMimeType: 'application/json', responseSchema: p.jsonSchema } : {}),
    },
  });
  const partes = datos?.candidates?.[0]?.content?.parts;
  const texto = Array.isArray(partes) ? partes.map((x: any) => x?.text || '').join('').trim() : '';
  if (!texto) throw new ErrorDeIa('respuesta_vacia');
  const uso = datos.usageMetadata;
  const visible = entero(uso?.candidatesTokenCount);
  // Lo que «piensa» se cobra como salida: se suma, o el gasto apuntado saldría corto.
  return {
    texto,
    modelo,
    tokensEntrada: entero(uso?.promptTokenCount),
    tokensSalida: visible === null ? null : visible + (entero(uso?.thoughtsTokenCount) ?? 0),
  };
}

export const proveedorGemini: ProveedorIa = {
  id: 'gemini',

  async probar(clave) {
    await pedir(clave, `${BASE}?pageSize=1`);
  },

  async completar(clave, peticion) {
    let ultimo = new ErrorDeIa('modelo_no_disponible');
    for (const modelo of MODELOS_GEMINI) {
      try {
        return await completarCon(modelo, clave, peticion);
      } catch (err) {
        ultimo = err instanceof ErrorDeIa ? err : new ErrorDeIa('error_proveedor');
        console.error(`[conexion-ia:${modelo}] ${ultimo.codigo} HTTP ${ultimo.httpStatus ?? '-'}`);
        if (!SE_PRUEBA_OTRO.has(ultimo.codigo)) break;
      }
    }
    throw ultimo;
  },
};
