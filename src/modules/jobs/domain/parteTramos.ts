// src/modules/jobs/domain/parteTramos.ts — SCRUM-1939 · LOS TRAMOS DE TIEMPO DEL PARTE.
//
// «Empezar a trabajar» ⇄ «Parar», y el tiempo apuntado a mano. Es el registro de tiempo DEL PARTE,
// para valorar el trabajo y facturarlo bien. 🔴 NO es control horario laboral, y nada de aquí lo
// insinúa (encuadre duro del diseño, SCRUM-1939 c.23183).
//
// Lo que decide este módulo, y SOLO esto (sin base, sin Express):
//   · leer lo que manda la pantalla (horas, minutos, la hora real de fin) y rechazar lo que no es;
//   · pasar un reloj de pared en la zona del merchant a un instante, y al revés;
//   · la VISTA que viaja al móvil: cada tramo con su día y sus horas YA en la zona del merchant,
//     y el total de lo cerrado. El cronómetro del tramo abierto lo calcula la pantalla desde
//     `inicio`, nunca de un contador local: cerrar la app no pierde nada.
//
// ⚠️ LA ZONA: se pinta con `Merchant.timezone` (`zonaDelMerchant`, SCRUM-643), nunca con el reloj
// del proceso (Railway va en UTC) ni con el del móvil. Lo que se guarda es un instante (TIMESTAMPTZ).
import { diaNaturalEn, inicioDelDiaEn, diaExiste, diasEntre } from '../../../core/zonaDelMerchant';

const ORIGENES_TRAMO = ['fichaje', 'manual'] as const;
export type OrigenTramo = (typeof ORIGENES_TRAMO)[number];

/** «Un rato» no pasa de un día entero: más que eso no es un rato, es un error de tecleo. */
const MINUTOS_MAX_UN_RATO = 24 * 60;

export interface TramoFila {
  id: number;
  inicio: Date | null;
  fin: Date | null;
  minutos: number | null;
  origen: string;
  createdAt: Date;
}

const HH_MM = /^([01]\d|2[0-3]):([0-5]\d)$/;
const PARED = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/;

/** `'HH:MM'` → minutos del día. Cualquier otra cosa → `null` (no se adivina). */
export function leerHora(v: unknown): number | null {
  const m = typeof v === 'string' ? HH_MM.exec(v.trim()) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** `'YYYY-MM-DDTHH:MM'` (lo que da un `<input type="datetime-local">`) → día y minutos. */
export function leerPared(v: unknown): { dia: string; minutos: number } | null {
  const m = typeof v === 'string' ? PARED.exec(v.trim()) : null;
  if (!m || !diaExiste(m[1])) return null;
  return { dia: m[1], minutos: Number(m[2]) * 60 + Number(m[3]) };
}

/** Minutos de «un rato»: entero, de 1 al tope. */
export function leerMinutos(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  if (!Number.isInteger(n) || n < 1 || n > MINUTOS_MAX_UN_RATO) return null;
  return n;
}

// ── El reloj de pared de la zona ────────────────────────────────────────────────────────────
// `zonaDelMerchant.ts` tiene el cálculo inverso (`instanteDe`) pero PRIVADO, y ese módulo lo leen
// los cálculos fiscales del art. 13: exportar algo de él sería tocar ese camino (regla 38). Aquí se
// hace con sus funciones PÚBLICAS: el principio del día en la zona (que ya resuelve el horario de
// verano de ese día) más los minutos, y se corrige con lo que marca la pared, por si el día tiene
// un cambio de hora antes de esa hora.

const FORMATO = new Map<string, Intl.DateTimeFormat>();
function formato(zona: string): Intl.DateTimeFormat {
  let f = FORMATO.get(zona);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: zona, hour12: false, hour: '2-digit', minute: '2-digit' });
    FORMATO.set(zona, f);
  }
  return f;
}

/** «HH:MM» que marca la pared de `zona` en ese instante. */
function horaEn(instante: Date, zona: string): string {
  const p: Record<string, string> = {};
  for (const x of formato(zona).formatToParts(instante)) p[x.type] = x.value;
  return `${String(Number(p.hour) % 24).padStart(2, '0')}:${p.minute}`;
}

/** El instante en que la pared de `zona` marca `minutos` del día `dia`. Lanza si el día no existe. */
export function instanteEnPared(dia: string, minutos: number, zona: string): Date {
  const base = inicioDelDiaEn(dia, zona).getTime();
  let ts = base + minutos * 60_000;
  for (let i = 0; i < 2; i++) {
    const d = new Date(ts);
    // Lo que marca la pared, contado desde las 00:00 de `dia` (puede caer el día de al lado).
    const enPared = (leerHora(horaEn(d, zona)) ?? 0) + 1440 * diasEntre(dia, diaNaturalEn(d, zona));
    const falta = minutos - enPared;
    if (falta === 0) break;
    ts += falta * 60_000;
  }
  return new Date(ts);
}

// ── La vista que viaja al móvil ─────────────────────────────────────────────────────────────

export interface TramoVisto {
  id: number;
  origen: string;
  /** ISO. El cronómetro se calcula desde aquí (`ahora − inicio`). */
  inicio: string | null;
  fin: string | null;
  minutos: number | null;
  /** Día natural del tramo EN la zona del merchant. «Un rato» cae en el día en que se apuntó. */
  dia: string;
  inicioHora: string | null;
  finHora: string | null;
  /** `'YYYY-MM-DDTHH:MM'` en la zona: el mínimo del selector de la hora real de fin. */
  inicioPared: string | null;
  corriendo: boolean;
  /** Duración de lo CERRADO, calculada aquí: dos sitios haciendo la misma resta acaban discrepando. */
  duracionMin: number | null;
}

export interface VistaDeTramos {
  /** Hoy, en la zona del merchant. */
  hoy: string;
  tramos: TramoVisto[];
  /** Suma de lo cerrado; lo que corre lo suma la pantalla en vivo. */
  totalCerradosMin: number;
}

export function vistaDeTramos(filas: TramoFila[], zona: string, ahora: Date): VistaDeTramos {
  const orden = (t: TramoFila) => (t.inicio ?? t.createdAt).getTime();
  const tramos = [...filas].sort((a, b) => orden(a) - orden(b) || a.id - b.id).map((t): TramoVisto => {
    const corriendo = t.inicio !== null && t.fin === null;
    const duracionMin = t.minutos !== null
      ? t.minutos
      : t.inicio && t.fin ? Math.max(0, Math.round((t.fin.getTime() - t.inicio.getTime()) / 60_000)) : null;
    return {
      id: t.id,
      origen: t.origen,
      inicio: t.inicio ? t.inicio.toISOString() : null,
      fin: t.fin ? t.fin.toISOString() : null,
      minutos: t.minutos,
      dia: diaNaturalEn(t.inicio ?? t.createdAt, zona),
      inicioHora: t.inicio ? horaEn(t.inicio, zona) : null,
      finHora: t.fin ? horaEn(t.fin, zona) : null,
      inicioPared: t.inicio ? `${diaNaturalEn(t.inicio, zona)}T${horaEn(t.inicio, zona)}` : null,
      corriendo,
      duracionMin: corriendo ? null : duracionMin,
    };
  });
  return {
    hoy: diaNaturalEn(ahora, zona),
    tramos,
    totalCerradosMin: tramos.reduce((s, t) => s + (t.duracionMin ?? 0), 0),
  };
}

/**
 * SCRUM-307 (T4) · cuándo se pulsó «Parar» si se subió después: `haceMs`, lo que el móvil dice que hace, restado
 * del reloj del SERVIDOR. Así da igual que el del móvil vaya adelantado o atrasado. Lo que no sea un entero
 * de cero en adelante → `null` (no se adivina).
 */
export function instanteDelParo(haceMs: unknown, ahora: Date): Date | null {
  if (typeof haceMs !== 'number' || !Number.isInteger(haceMs) || haceMs < 0) return null;
  const d = new Date(ahora.getTime() - haceMs);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** ¿El tramo abierto empezó otro día? Entonces «Parar» pide la hora real (opción (a) del diseño). */
export function abiertoDeOtroDia(t: TramoFila, zona: string, ahora: Date): boolean {
  return t.inicio !== null && t.fin === null && diaNaturalEn(t.inicio, zona) !== diaNaturalEn(ahora, zona);
}
