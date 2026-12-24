// src/modules/maintenance/domain/pasadaDeMantenimiento.ts — SCRUM-2135
//
// J6 del máster (regla 28): «automatismos 09:00-21:00 hora del merchant». El ciclo de mantenimientos era diario, a las
// 10:00 UTC, y a un negocio de América esa pasada le cae siempre fuera de su franja: no se le proponía nunca. Ahora el
// cron pasa cada hora y a cada negocio le toca UNA pasada al día, con la misma pieza que las facturas (`leTocaAhora`,
// SCRUM-2133). Va aparte de `maintenance.service.ts` porque `invoiceReminder.service.ts` ya importa de él.
import { prisma } from '../../../core/db/prisma';
import { leTocaAhora } from '../../billing/domain/invoiceReminder.service';
import { runMaintenanceProposals } from './maintenance.service';

export async function pasadaDeMantenimiento(ahora: Date = new Date()): ReturnType<typeof runMaintenanceProposals> {
  // A quién le toca se resuelve ANTES de pedir los planes: filtrarlos después del `take` dejaría que un lote lleno de
  // negocios a los que no les toca tapara siempre a los demás.
  const negocios = await prisma.merchant.findMany({ select: { id: true, timezone: true, country: true } });
  const lesToca = negocios.filter((m) => leTocaAhora(m, ahora)).map((m) => m.id);
  if (!lesToca.length) return { due: 0, proposed: 0, skipped: [] };
  return runMaintenanceProposals(ahora, {}, lesToca);
}
