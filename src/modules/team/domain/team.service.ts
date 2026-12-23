import { prisma } from '../../../core/db/prisma';
import { inviteTeamMember } from '../../auth/domain/auth.service';

export async function listTeamMembers(merchantId: number) {
  const members = await prisma.teamMember.findMany({
    where: { merchantId },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      createdAt: true,
    },
  });
  return members;
}

export async function createTeamMember(params: {
  merchantId: number;
  name: string;
  email: string;
  role: 'admin' | 'tecnico';
  merchantName: string;
}) {
  const { merchantId, name, email, role, merchantName } = params;

  // Comprobar que el email no pertenece ya al merchant owner
  const owner = await prisma.merchant.findFirst({
    where: { id: merchantId, email },
  });
  if (owner) throw new Error('email_is_owner');

  // Upsert: si ya existe en este merchant (suspendido o invited), reactivar
  const existing = await prisma.teamMember.findFirst({
    where: { merchantId, email },
  });

  // SCRUM-2042 · al volver a invitar a un suspendido, lo de antes no revive: solo entra con el enlace
  // nuevo. Alcanza también a los que se suspendieron cuando sus enlaces no se borraban.
  if (existing?.status === 'suspended') {
    await borrarSusAccesos(existing.id);
  }

  let member;
  if (existing) {
    member = await prisma.teamMember.update({
      where: { id: existing.id },
      data: { name, role, status: 'invited' },
    });
  } else {
    member = await prisma.teamMember.create({
      data: { merchantId, name, email, role, status: 'invited' },
    });
  }

  // SCRUM-131: `sent` viaja junto al miembro — el alta puede ser correcta y el email no salir.
  // El miembro queda creado igualmente (su invitación es válida 7 días); lo que cambia es que
  // ahora se puede DECIR que no se entregó, en vez de responder ok a secas.
  const { sent, reason } = await inviteTeamMember({ merchantId, teamMemberId: member.id, memberName: name, memberEmail: email, merchantName });

  return { ...member, sent, sendError: reason ?? null };
}

export async function updateTeamMember(params: {
  id: number;
  merchantId: number;
  name?: string;
  role?: 'admin' | 'tecnico';
}) {
  const { id, merchantId, ...data } = params;

  const member = await prisma.teamMember.findFirst({ where: { id, merchantId } });
  if (!member) throw new Error('member_not_found');

  return prisma.teamMember.update({
    where: { id },
    data,
  });
}

export async function suspendTeamMember(id: number, merchantId: number) {
  const member = await prisma.teamMember.findFirst({ where: { id, merchantId } });
  if (!member) throw new Error('member_not_found');

  // SCRUM-2042 · el ESTADO se escribe primero: así un canje simultáneo espera por la fila y ve la
  // suspensión, y el que acabó antes ya dejó su sesión a la vista del borrado (`abrirSesionDesde`).
  const [suspendido] = await prisma.$transaction([
    prisma.teamMember.update({ where: { id }, data: { status: 'suspended' } }),
    borrarSusAccesos(id),
  ]);
  return suspendido;
}

/**
 * SCRUM-2042 · Todo lo que hoy dejaría entrar a este operario: sus sesiones y sus enlaces sin gastar,
 * los de acceso (y su código, que sale del enlace) y los de invitación. Los ya gastados se quedan.
 */
function borrarSusAccesos(teamMemberId: number) {
  return prisma.authSession.deleteMany({
    where: {
      teamMemberId,
      OR: [
        { type: 'session' },
        { type: 'magic_link', usedAt: null },
      ],
    },
  });
}

export async function resendInvite(id: number, merchantId: number) {
  const member = await prisma.teamMember.findFirst({ where: { id, merchantId } });
  if (!member) throw new Error('member_not_found');
  if (member.status === 'suspended') throw new Error('member_suspended');

  const merchant = await prisma.merchant.findUnique({
    where: { id: merchantId },
    select: { name: true },
  });

  // SCRUM-131: se PROPAGA el desenlace real del envío en vez de devolver un {ok:true} fijo.
  const { sent, reason } = await inviteTeamMember({
    merchantId,
    teamMemberId: member.id,
    memberName: member.name,
    memberEmail: member.email,
    merchantName: merchant?.name ?? 'YaQu',
  });

  return { ok: true, sent, reason };
}
