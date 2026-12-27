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
// ⚠️ LA ZONA: se pinta con la del negocio, nunca con el reloj del proceso (Railway va en UTC) ni con el
// del móvil. Lo que se guarda es un instante (TIMESTAMPTZ).
//
// 🔴 SCRUM-2187d · Y SON DOS (`ZonasDeTramos`), que solo difieren en un negocio de España sin zona guardada:
//   · `pintar` (`zonaAlPintar`): lo FICHADO, un instante de verdad. Sale en la hora de Madrid, como la firma;
//   · `aMano` (`zonaDelMerchant`): lo ESCRITO a mano. Se guardó leyendo la pared en esa zona (UTC) y con ella
//     se vuelve a pintar: un «09:00» sale «09:00», también los que ya estaban guardados.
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
  /** SCRUM-2198u · de qué día es, si se dijo al apuntarlo. Prisma da un `DATE` como las 00:00 UTC de ese día. */
  dia?: Date | null;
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

/** SCRUM-2198u · Hasta cuántos días atrás se apunta tiempo a mano: lo que un parte puede tardar en encontrar red. */
const DIAS_ATRAS = 7;

/** `'YYYY-MM-DD'`, de hoy a `DIAS_ATRAS` días atrás. Cualquier otra cosa → `null`. */
export function leerDiaDelTiempo(v: unknown, hoy: string): string | null {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || !diaExiste(v)) return null;
  const hace = diasEntre(v, hoy);
  return hace >= 0 && hace <= DIAS_ATRAS ? v : null;
}

/** La clave que pone el móvil para no apuntar dos veces lo mismo: letras, cifras y guiones, de 8 a 64. */
export function claveDeEnvioValida(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(v);
}

/** El día de un tramo en la zona dada: el de su inicio, el que se dijo al apuntarlo o, sin ninguno, el de cuando se apuntó. */
export function diaDelTramo(t: Pick<TramoFila, 'inicio' | 'createdAt' | 'dia'>, zona: string): string {
  return t.inicio === null && t.dia ? t.dia.toISOString().slice(0, 10) : diaNaturalEn(t.inicio ?? t.createdAt, zona);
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
  /** Día natural del tramo EN la zona del merchant. «Un rato» cae en el día que se dijo o, si no, en el que se apuntó. */
  dia: string;
  inicioHora: string | null;
  finHora: string | null;
  /** `'YYYY-MM-DDTHH:MM'` en la zona: el mínimo del selector de la hora real de fin. */
  inicioPared: string | null;
  corriendo: boolean;
  /** Duración de lo CERRADO, calculada aquí: dos sitios haciendo la misma resta acaban discrepando. */
  duracionMin: number | null;
}

/** Con qué zona se pinta lo fichado y con cuál lo escrito a mano (ver la cabecera). */
export interface ZonasDeTramos {
  pintar: string;
  aMano: string;
}

/** La zona de la pared de UN tramo. «Un rato» no tiene horas: su día es el de cuando se apuntó, un instante de verdad. */
export function zonaDelTramo(t: { origen: string; inicio: Date | null }, zonas: ZonasDeTramos): string {
  return t.origen === 'manual' && t.inicio ? zonas.aMano : zonas.pintar;
}

export interface VistaDeTramos {
  /** La zona de lo fichado: con ella pinta el móvil un «Parar» que aún no ha subido (SCRUM-2187d). */
  zona: string;
  /** Hoy, en la zona del merchant. */
  hoy: string;
  tramos: TramoVisto[];
  /** Suma de lo cerrado; lo que corre lo suma la pantalla en vivo. */
  totalCerradosMin: number;
}

export function vistaDeTramos(filas: TramoFila[], zona: string | ZonasDeTramos, ahora: Date): VistaDeTramos {
  const zonas = typeof zona === 'string' ? { pintar: zona, aMano: zona } : zona;
  // Un rato de otro día se pone al final de ESE día: dentro de él no se sabe a qué hora fue.
  const instante = (t: TramoFila) => {
    const dia = diaDelTramo(t, zonas.pintar);
    return t.inicio ?? (dia === diaNaturalEn(t.createdAt, zonas.pintar) ? t.createdAt : instanteEnPared(dia, 1439, zonas.pintar));
  };
  const orden = (t: TramoFila) => instante(t).getTime();
  // Con dos zonas se ordena por la hora que se VE: por el instante, un «17:30» a mano saldría detrás de un «18:00» fichado.
  const pared = (t: TramoFila) => {
    if (zonas.pintar === zonas.aMano) return '';
    const d = instante(t);
    const suya = zonaDelTramo(t, zonas);
    return `${diaNaturalEn(d, suya)}T${horaEn(d, suya)}`;
  };
  const tramos = [...filas].sort((a, b) => pared(a).localeCompare(pared(b)) || orden(a) - orden(b) || a.id - b.id).map((t): TramoVisto => {
    const suya = zonaDelTramo(t, zonas);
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
      dia: diaDelTramo(t, suya),
      inicioHora: t.inicio ? horaEn(t.inicio, suya) : null,
      finHora: t.fin ? horaEn(t.fin, suya) : null,
      inicioPared: t.inicio ? `${diaNaturalEn(t.inicio, suya)}T${horaEn(t.inicio, suya)}` : null,
      corriendo,
      duracionMin: corriendo ? null : duracionMin,
    };
  });
  return {
    zona: zonas.pintar,
    hoy: diaNaturalEn(ahora, zonas.pintar),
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
