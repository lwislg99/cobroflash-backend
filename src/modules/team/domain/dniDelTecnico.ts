// src/modules/team/domain/dniDelTecnico.ts — SCRUM-2198n
//
// EL DNI O NIE DE UN MIEMBRO DEL EQUIPO: leerlo y guardarlo. Va en los partes de mantenimiento.
//
// Es un dato personal, así que tiene su sitio propio: no va en la lista del equipo ni en su edición. El cliente de
// Prisma lo omite en toda consulta que no lo nombre (`core/db/prisma.ts`), y aquí se nombra.
import { prisma } from '../../../core/db/prisma';
import { normalizarNif, validarNifEspanol } from '../../../core/validation/nifEspanol';
import { recordAuditOrThrow, type AuditClient } from '../../system/audit.service';

/** `undefined` = no hay tal miembro en esta empresa; `null` = lo hay y no tiene DNI guardado. */
export async function leerDni(id: number, merchantId: number): Promise<string | null | undefined> {
  const miembro = await prisma.teamMember.findFirst({ where: { id, merchantId }, select: { identityDoc: true } });
  return miembro ? miembro.identityDoc : undefined;
}

/**
 * Lo que se guarda, a partir de lo que llega. Vacío o `null` = quitarlo. Sólo DNI y NIE: un CIF tiene la letra bien
 * y no es de una persona. Que la clave falte NO es quitarlo: es una petición mal hecha.
 */
export function dniQueSeGuarda(valor: unknown): { ok: true; dni: string | null } | { ok: false } {
  if (valor === null) return { ok: true, dni: null };
  if (typeof valor !== 'string' || valor.length > 40) return { ok: false };
  const dni = normalizarNif(valor);
  if (!valor.trim()) return { ok: true, dni: null };
  const { valido, tipo } = validarNifEspanol(dni);
  return valido && (tipo === 'DNI' || tipo === 'NIE') ? { ok: true, dni } : { ok: false };
}

/**
 * Lo guarda y apunta QUE cambió, en la misma transacción. El apunte dice si había y si hay, nunca cuál: la auditoría
 * no se borra al suprimir a nadie. `false` = no hay tal miembro en esta empresa.
 */
export async function guardarDni(p: {
  id: number; merchantId: number; dni: string | null; teamMemberId: number | null; ip: string | null;
}): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const antes = await tx.teamMember.findFirst({ where: { id: p.id, merchantId: p.merchantId }, select: { identityDoc: true } });
    if (!antes) return false;
    if (antes.identityDoc === p.dni) return true;
    await tx.teamMember.updateMany({ where: { id: p.id, merchantId: p.merchantId }, data: { identityDoc: p.dni } });
    await recordAuditOrThrow({
      merchantId: p.merchantId, teamMemberId: p.teamMemberId, action: 'dni_tecnico_cambiado', entityType: 'team_member', entityId: p.id,
      meta: { habia: antes.identityDoc !== null, hay: p.dni !== null }, ip: p.ip,
    }, tx as unknown as AuditClient);
    return true;
  });
}
