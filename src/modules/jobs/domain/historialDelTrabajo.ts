// src/modules/jobs/domain/historialDelTrabajo.ts — SCRUM-2046 · EL HISTORIAL DEL TRABAJO.
//
// Petición del PILOTO-1: «una pestaña de histórico con los movimientos y qué cuenta lo ha hecho».
// Dos mitades, y las dos viven aquí para que hablen el mismo idioma:
//   · `cambiosDelTrabajo` — QUÉ se apunta cuando el PATCH cambia algo (puro, sin base);
//   · `historialDelTrabajo` — lo que devuelve `GET /admin/jobs/:id/historial`.
//
// Sin esquema nuevo: las filas son de `AuditLog` (`meta` es Json y el índice por entidad ya existe). Las
// cuatro acciones están firmadas en SCRUM-1656 c.23479 y ninguna más. Aquí no hay ni un texto de
// pantalla: se devuelven claves, ids, nombres y fechas, y las frases son de la pantalla.
//
// ⚠️ LO QUE ESTE HISTORIAL NO PROMETE. `recordAudit` es fire-safe: si una escritura falla, el trabajo se
// guarda igual y esa fila falta (queda en el log del servidor, SCRUM-1705). Vale para ENSEÑAR; nadie
// debe decidir nada con él. Y empieza el día que se despliega: de lo anterior solo consta la creación,
// los gastos y las horas.
import { nombreQueFirma } from '../../../core/contacto/nombreQueFirma'; // SCRUM-2046d
import { prisma } from '../../../core/db/prisma';
import { listExpenses, quoteIdsDelTrabajo } from '../../expenses/domain/expenses.service';
import { vistaDeTramos } from './parteTramos';

// ── Lo que se apunta ────────────────────────────────────────────────────────────────────────────

/** Un «antes → después» ya decidido. Sin el campo = el PATCH no lo tocaba. */
export interface CambiosPosibles {
  tecnicos?: { antes: readonly number[]; despues: readonly number[] };
  estado?: { antes: string; despues: string };
  cita?: { antes: Date | null; despues: Date | null };
}

export interface CambioDelTrabajo {
  action: 'trabajo_asignacion_cambiada' | 'trabajo_estado_cambiado' | 'trabajo_cita_cambiada';
  meta: { antes: unknown; despues: unknown };
}

const enOrden = (ids: readonly number[]): number[] => [...new Set(ids)].sort((a, b) => a - b);
const mismoConjunto = (a: readonly number[], b: readonly number[]): boolean => enOrden(a).join() === enOrden(b).join();
const instante = (d: Date | null): string | null => (d ? d.toISOString() : null);

/** Solo lo que CAMBIA de verdad. Reenviar lo que ya había no deja fila. */
export function cambiosDelTrabajo(p: CambiosPosibles): CambioDelTrabajo[] {
  const cambios: CambioDelTrabajo[] = [];
  if (p.tecnicos) {
    // El CONJUNTO: los mismos en otro orden no es una reasignación.
    if (!mismoConjunto(p.tecnicos.antes, p.tecnicos.despues)) {
      cambios.push({ action: 'trabajo_asignacion_cambiada', meta: { antes: enOrden(p.tecnicos.antes), despues: enOrden(p.tecnicos.despues) } });
    }
  }
  if (p.estado && p.estado.antes !== p.estado.despues) {
    cambios.push({ action: 'trabajo_estado_cambiado', meta: p.estado });
  }
  if (p.cita && instante(p.cita.antes) !== instante(p.cita.despues)) {
    cambios.push({ action: 'trabajo_cita_cambiada', meta: { antes: instante(p.cita.antes), despues: instante(p.cita.despues) } });
  }
  return cambios;
}

// ── Lo que se lee ───────────────────────────────────────────────────────────────────────────────

/** `teamMemberId: null` = el propietario. `nombre: null` = no hay nombre que dar (no se inventa). */
interface Quien { teamMemberId: number | null; nombre: string | null }
interface Tecnico { id: number; nombre: string | null }
interface Base { id: number; fecha: Date; quien: Quien }

export type Movimiento =
  /** `antes`/`despues`: lista de técnicos en la asignación; clave del estado; ISO (o null) en la cita. */
  | (Base & { tipo: 'cambio'; accion: string; antes: Tecnico[] | string | null; despues: Tecnico[] | string | null })
  | (Base & { tipo: 'gasto'; gasto: { concepto: string; importe: number; moneda: string } })
  /** `minutos: null` = el reloj sigue corriendo. */
  | (Base & { tipo: 'horas'; horas: { parteId: number; parteNumero: string; minutos: number | null; origen: string } });

/**
 * Del `meta` de una fila, uno de sus dos lados: ids de técnicos, un texto, o nada.
 *
 * SCRUM-2008 · `trabajo_pasado` guarda `{ de, a }` (un id cada uno): se lee como `antes: [de]` y `despues: [a]`,
 * para que los nombres salgan de la MISMA consulta que los de una asignación.
 */
function lado(meta: unknown, cual: 'antes' | 'despues', action?: string): number[] | string | null {
  if (action === 'trabajo_pasado') {
    const id = (meta as Record<string, unknown> | null)?.[cual === 'antes' ? 'de' : 'a'];
    return typeof id === 'number' ? [id] : [];
  }
  const v = (meta as Record<string, unknown> | null)?.[cual];
  if (Array.isArray(v)) return v.filter((x): x is number => typeof x === 'number');
  return typeof v === 'string' ? v : null;
}

/**
 * Los movimientos de UN trabajo, del más nuevo al más viejo. El que llama ya ha comprobado que el trabajo
 * es de este negocio; aun así toda consulta lleva `merchantId` (regla 2), porque `AuditLog`, los tramos y
 * los gastos guardan el id del trabajo sin clave ajena.
 */
export async function historialDelTrabajo(
  merchantId: number,
  job: { id: number; quoteId: number | null },
): Promise<Movimiento[]> {
  const [filas, partes, quoteIds] = await Promise.all([
    prisma.auditLog.findMany({
      where: { merchantId, entityType: 'job', entityId: job.id },
      select: { id: true, teamMemberId: true, action: true, meta: true, createdAt: true },
    }),
    prisma.parteTrabajo.findMany({ where: { merchantId, jobId: job.id }, select: { id: true, numero: true } }),
    quoteIdsDelTrabajo(merchantId, job),
  ]);
  const [gastos, tramos] = await Promise.all([
    // La MISMA población que la pestaña «Gastos» (SCRUM-1898): los del trabajo y los de sus presupuestos.
    listExpenses(merchantId, { delTrabajo: { jobId: job.id, quoteIds } }),
    prisma.parteTramo.findMany({
      where: { merchantId, parteId: { in: partes.map((p) => p.id) } },
      select: { id: true, parteId: true, inicio: true, fin: true, minutos: true, origen: true, creadoPor: true, createdAt: true },
    }),
  ]);

  // Los nombres, en UNA consulta: quien lo hizo y los técnicos que salen en una asignación.
  const cambios = filas.map((f) => ({ ...f, antes: lado(f.meta, 'antes', f.action), despues: lado(f.meta, 'despues', f.action) }));
  const ids = [...new Set([
    ...cambios.flatMap((c) => [c.teamMemberId, ...(Array.isArray(c.antes) ? c.antes : []), ...(Array.isArray(c.despues) ? c.despues : [])]),
    ...gastos.map((g) => g.teamMemberId),
    ...tramos.map((t) => t.creadoPor),
  ].filter((x): x is number => x != null))];
  const [equipo, merchant] = await Promise.all([
    prisma.teamMember.findMany({ where: { merchantId, id: { in: ids } }, select: { id: true, name: true } }),
    prisma.merchant.findUnique({ where: { id: merchantId }, select: { name: true, legalName: true } }),
  ]);
  const nombres = new Map(equipo.map((e) => [e.id, e.name]));
  // SCRUM-2046d (c.23867): el nombre comercial y, si no lo hay, la razón social. El mismo que enseña la
  // actividad del equipo (`metrics.service.ts`), por la misma función.
  const propietario = nombreQueFirma(merchant, '') || null;
  const quien = (id: number | null): Quien => ({ teamMemberId: id, nombre: id == null ? propietario : nombres.get(id) ?? null });
  const conNombre = (v: number[] | string | null) => (Array.isArray(v) ? v.map((id) => ({ id, nombre: nombres.get(id) ?? null })) : v);

  // La duración la calcula `vistaDeTramos`, la misma que ve el técnico en su parte. La zona solo decide
  // el día y la hora de pared, que aquí no se usan.
  const duracion = new Map(vistaDeTramos(tramos, 'UTC', new Date()).tramos.map((t) => [t.id, t.duracionMin]));
  const numeroDelParte = new Map(partes.map((p) => [p.id, p.numero]));

  const movimientos: Movimiento[] = [
    ...cambios.map((c): Movimiento => ({
      tipo: 'cambio', id: c.id, fecha: c.createdAt, quien: quien(c.teamMemberId),
      accion: c.action, antes: conNombre(c.antes), despues: conNombre(c.despues),
    })),
    ...gastos.map((g): Movimiento => ({
      tipo: 'gasto', id: g.id, fecha: g.createdAt, quien: quien(g.teamMemberId),
      gasto: { concepto: g.concept, importe: Number(g.amount), moneda: g.currency },
    })),
    ...tramos.map((t): Movimiento => ({
      tipo: 'horas', id: t.id, fecha: t.createdAt, quien: quien(t.creadoPor),
      horas: { parteId: t.parteId, parteNumero: numeroDelParte.get(t.parteId) ?? '', minutos: duracion.get(t.id) ?? null, origen: t.origen },
    })),
  ];
  // A la misma hora, la última fila escrita primero: así dos cargas dan el mismo orden.
  return movimientos.sort((a, b) => b.fecha.getTime() - a.fecha.getTime() || b.id - a.id);
}
