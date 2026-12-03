// src/core/cerebro/cerebro.ts — SCRUM-1905 · EL CONTRATO DEL «CEREBRO ENCHUFABLE», Y NADA MÁS.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// QUÉ ES ESTO
//
// La interfaz por la que un llamador (hoy, solo el importador de clientes) puede pedir una
// SUGERENCIA a un modelo, y el único adaptador que existe en producción: «ninguno».
// El contrato es el que S5 dejó medido fuera del repo (CEREBRO-ENCHUFABLE.md y su cerebro.d.ts,
// 3-dic-2026; SCRUM-1879 c.23118), reescrito aquí con lo mínimo que usa el importador.
//
// 🔴 LO QUE ESTE FICHERO NO HACE, A PROPÓSITO
//   · NO lee ninguna variable de entorno. Los interruptores (`CEREBRO_ADAPTADOR`, `CEREBRO_TAREAS`…)
//     son una PROPUESTA (§2.5bis del contrato) y un interruptor nuevo es un cambio de máster
//     (reglas 27 y 30). Hasta que alguien lo firme, no existen.
//   · NO trae adaptador de red. En producción nada llama a ningún modelo: el camino sin IA ES el
//     producto (SCRUM-1879 c.23091, decisión del fundador del 2-dic). Un adaptador local (Ollama)
//     lo podrá inyectar un banco en sus tests; aquí no vive.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LAS DOS REGLAS DEL CONTRATO QUE SÍ SE CUMPLEN AQUÍ
//   ① NUNCA LANZA: el fallo es un VALOR (`ok: false`). Quien llama sigue por su camino sin IA, y el
//      compilador le obliga a tratar los dos casos. Fail-closed por tipo, no por disciplina.
//   ② LO QUE DEVUELVE ES UNA SUGERENCIA: no es determinista ni con temperatura 0 y semilla (medido
//      en el banco híbrido). El dominio la comprueba con su propio código antes de enseñarla.

/** Tareas CERRADAS: nadie pasa un prompt libre. Añadir una es un cambio revisado. */
export type TareaId = 'importador.mapeo_columnas';

/** JSON Schema (el subconjunto que la gramática de un modelo local sabe imponer). */
export type EsquemaJson = Record<string, unknown>;

export interface PresupuestoDeLlamada {
  /** Tiempo de pared máximo. Medido en el banco: el mapeo tarda 1-8 s. */
  msMax: number;
  /** Tope de tokens de salida. */
  tokensSalidaMax: number;
}

export interface Peticion<E> {
  tarea: TareaId;
  /** Datos MÍNIMOS (en el importador, ≤ 15 filas; nunca el fichero entero). No van a los logs. */
  entrada: E;
  esquemaSalida: EsquemaJson;
  presupuesto: PresupuestoDeLlamada;
}

export interface Coste {
  msPared: number;
  tokensEntrada: number | null;
  tokensSalida: number | null;
  euros: number;
}

export type MotivoFallo = 'no_disponible' | 'esquema_invalido' | 'tiempo_agotado' | 'presupuesto_agotado' | 'error';

export type Resultado<S> =
  | { ok: true; salida: S; modelo: string; tareaVersion: string; coste: Coste }
  | { ok: false; motivo: MotivoFallo; modelo: string | null; coste: Coste };

export interface Cerebro {
  /** 'ninguno' en producción; un banco puede inyectar otro. */
  readonly adaptador: string;
  completar<E, S>(p: Peticion<E>): Promise<Resultado<S>>;
}

const SIN_COSTE: Coste = { msPared: 0, tokensEntrada: null, tokensSalida: null, euros: 0 };

/**
 * El adaptador de PRODUCCIÓN. No toca la red: contesta en el acto que no hay modelo, y el llamador
 * sigue por su camino determinista.
 */
export function crearCerebroNinguno(): Cerebro {
  return {
    adaptador: 'ninguno',
    async completar<E, S>(_p: Peticion<E>): Promise<Resultado<S>> {
      return { ok: false, motivo: 'no_disponible', modelo: null, coste: { ...SIN_COSTE } };
    },
  };
}

/**
 * Llama al cerebro SIN poder lanzar, aunque el adaptador inyectado lo incumpla. El contrato dice
 * «nunca lanza», pero quien lo garantiza es el que llama: un adaptador de banco que revienta no
 * puede tumbar una importación.
 */
export async function completarSinLanzar<E, S>(cerebro: Cerebro, p: Peticion<E>): Promise<Resultado<S>> {
  try {
    return await cerebro.completar<E, S>(p);
  } catch {
    return { ok: false, motivo: 'error', modelo: null, coste: { ...SIN_COSTE } };
  }
}
