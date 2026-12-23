// src/core/conexiones/proveedorIa.ts — SCRUM-2151 · LO QUE TIENE QUE SABER HACER UN PROVEEDOR DE IA.
//
// Una interfaz para Gemini (hoy) y para OpenAI y Claude (después), por HTTP y sin SDK (regla 36).
// 🔴 `ErrorDeIa` sólo lleva NUESTRO código y el número HTTP. Lo que dice el proveedor no viaja: puede
// citar la clave o lo que se le mandó, y de un error se acaba escribiendo en el registro o en la pantalla.
import type { ClaveSecreta } from './cifradoDeClaves';

export type ProveedorId = 'gemini';

export type CodigoDeIa =
  | 'clave_rechazada'     // el proveedor no la acepta
  | 'clave_gratuita'      // el error delata la cuota gratis: no la queremos (exige servicios de pago)
  | 'sin_saldo'
  | 'sin_cuota'
  | 'modelo_no_disponible'
  | 'no_contesta'         // red caída o fuera de plazo
  | 'caida_pasajera'      // 5xx que se cura con otro modelo o reintentando
  | 'respuesta_vacia'
  | 'error_proveedor'
  | 'tope_alcanzado'      // el nuestro, en la incluida
  | 'intentos_agotados'   // el nuestro, en la incluida: demasiados intentos este mes, contando los fallidos
  | 'sin_registro';       // no se pudo apuntar el uso: no se llama

export class ErrorDeIa extends Error {
  constructor(readonly codigo: CodigoDeIa, readonly httpStatus: number | null = null) {
    super(codigo);
    this.name = 'ErrorDeIa';
  }
}

export interface PeticionDeIa {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
  /** Con esquema, la respuesta es JSON con esa forma. */
  jsonSchema?: unknown;
  /** `data` es el base64 sin el prefijo `data:…;base64,`. */
  images?: Array<{ mimeType: string; data: string }>;
}

export interface RespuestaDeIa {
  texto: string;
  modelo: string;
  tokensEntrada: number | null;
  tokensSalida: number | null;
}

export interface ProveedorIa {
  readonly id: ProveedorId;
  /** Pregunta algo que no gasta. Lanza `ErrorDeIa` si la clave no vale. */
  probar(clave: ClaveSecreta): Promise<void>;
  completar(clave: ClaveSecreta, peticion: PeticionDeIa): Promise<RespuestaDeIa>;
}
