// src/modules/jobs/domain/pasarTrabajo.ts — SCRUM-2008 · EL TÉCNICO ASIGNADO PASA EL TRABAJO A UN COMPAÑERO.
//
// Petición del PILOTO-1 (SCRUM-2006): «si un trabajo se le asigna un técnico este podría reasignárselo a otro?».
// Lo decidido, y de quién:
//   · D4-B del fundador (SCRUM-2008 c.23359, evento `go-y-d4b` del 10-dic 18:50:27Z): sí, con un interruptor del
//     jefe en Ajustes, ENCENDIDO de fábrica (`Merchant.tecnicosPuedenPasarTrabajos`). Apagado, solo el jefe
//     reasigna, y lo sigue haciendo por el PATCH de siempre (SCRUM-2012 cerró esa puerta a los demás).
//   · Diseño de S4 (c.23351) y corrección del orquestador (c.23684): solo el ASIGNADO, y solo se cambia A SÍ
//     MISMO por un compañero. Sin agendar, agendado y en curso; terminado y cerrado, no. Con un parte en
//     borrador, SÍ (T7: «El parte que hayas empezado se queda en el trabajo»). Con SU fichaje en marcha, 409 (T9).
//   · Aviso solo dentro de la app: el trabajo le sale en su lista y en su Inicio porque ya es suyo. Ningún
//     envío automático (J6, regla 28).
//
// PURO: sin base de datos, para que cada «no» se pruebe enumerando casos. La ruta lee y escribe; esto decide.
// No hay aquí ni un texto de pantalla: se devuelven claves. Los textos firmados viven en la pantalla.

/** Los estados en los que un trabajo todavía se puede pasar. Terminado y cerrado, no (c.23351). */
export const ESTADOS_QUE_SE_PUEDEN_PASAR = ['pendiente_agendar', 'agendado', 'en_curso'] as const;

/** Las claves de los «no», con el código HTTP que les toca. */
export const NO_SE_PUEDE_PASAR = Object.freeze({
  /** El dueño apagó el interruptor de Ajustes. */
  pasar_desactivado: 403,
  /** Quien lo pide no está entre los asignados: solo el asignado se cambia a sí mismo. */
  no_eres_asignado: 403,
  /** Terminado o cerrado. */
  estado_no_permite_pasar: 409,
  /** Su propio fichaje sigue corriendo en un parte de este trabajo (T9). */
  fichaje_en_marcha: 409,
  /** `a` no es un compañero activo de este negocio, o es él mismo. */
  companero_invalido: 400,
} as const);
export type MotivoNoSePuedePasar = keyof typeof NO_SE_PUEDE_PASAR;

export interface CasoDePaso {
  /** `Merchant.tecnicosPuedenPasarTrabajos`. */
  interruptor: boolean;
  estado: string;
  /** Los asignados de AHORA (tabla puente, o la columna si el trabajo es viejo: `leerAsignados`). */
  asignados: readonly number[];
  /** El `teamMemberId` de quien lo pide. `null` = el propietario, que no es un técnico asignado. */
  yo: number | null;
  /** A quién se lo pasa (ya leído como entero, o `null` si no lo era). */
  a: number | null;
  /** ¿Es `a` un compañero ACTIVO de este negocio? (lo mira la ruta, con `merchantId`). */
  aEsCompanero: boolean;
  /** ¿Tiene `yo` un tramo corriendo (`fin` NULL, con `inicio`) en algún parte de este trabajo? */
  fichajeMioEnMarcha: boolean;
}

export type DecisionDePaso =
  | { ok: true; despues: number[] }
  | { ok: false; status: number; error: MotivoNoSePuedePasar };

const no = (error: MotivoNoSePuedePasar): DecisionDePaso => ({ ok: false, status: NO_SE_PUEDE_PASAR[error], error });

/**
 * ¿Se puede pasar, y cómo queda la lista? El orden de las comprobaciones es el que ve quien lo pide: primero
 * lo que no depende de él (el interruptor, si es suyo, el estado), después lo que puede arreglar (su fichaje)
 * y al final a quién lo pasa.
 *
 * La lista nueva es la de antes SIN él y CON el compañero, sin repetir: si el compañero ya estaba, pasarlo es
 * quitarse. El resto de asignados se queda donde estaba: no es suyo tocarlo.
 */
export function decidirPaso(c: CasoDePaso): DecisionDePaso {
  if (!c.interruptor) return no('pasar_desactivado');
  if (c.yo === null || !c.asignados.includes(c.yo)) return no('no_eres_asignado');
  if (!(ESTADOS_QUE_SE_PUEDEN_PASAR as readonly string[]).includes(c.estado)) return no('estado_no_permite_pasar');
  if (c.fichajeMioEnMarcha) return no('fichaje_en_marcha');
  if (c.a === null || c.a === c.yo || !c.aEsCompanero) return no('companero_invalido');
  const yo = c.yo;
  const despues = [...new Set([...c.asignados.filter((id) => id !== yo), c.a])];
  return { ok: true, despues };
}

/** El `a` del cuerpo, como entero positivo, o `null`. No se adivina: «7» sí, «7a», 7.5 o -1 no. */
export function leerCompanero(valor: unknown): number | null {
  const n = typeof valor === 'string' && /^\d+$/.test(valor.trim()) ? Number(valor.trim()) : valor;
  return typeof n === 'number' && Number.isInteger(n) && n > 0 && n <= 2147483647 ? n : null;
}

/**
 * Lo que la pantalla necesita para decidir si PINTA la opción, sin texto: si el interruptor está encendido,
 * si el estado lo permite y si quien mira es asignado. El fichaje no va aquí: lo dice el 409 con T9, que es
 * un «todavía no» que se arregla, no un «no».
 */
export function puedePasarlo(c: Pick<CasoDePaso, 'interruptor' | 'estado' | 'asignados' | 'yo'>): boolean {
  return c.interruptor
    && c.yo !== null && c.asignados.includes(c.yo)
    && (ESTADOS_QUE_SE_PUEDEN_PASAR as readonly string[]).includes(c.estado);
}
