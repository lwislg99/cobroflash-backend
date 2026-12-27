// src/modules/maintenance/domain/agendaRevisiones.ts — SCRUM-2198f
//
// QUÉ DÍA VENCE UNA REVISIÓN, las cuentas con días y qué visita tiene abierta. Las listas y sus filtros, en
// `filtrosDeMantenimiento.ts`.
//
// Una revisión vence un DÍA, y el día es el del calendario de la empresa (en España sin zona guardada, el de Madrid),
// no el del servidor, que va en UTC. `MaintenancePlan.nextDueAt` es un instante: aquí se guarda el MEDIODÍA de ese día,
// y así sigue siendo el mismo día aunque la empresa cambie luego de zona.
//
// Solo se lee: ver lo que vence no crea presupuestos ni manda nada a nadie.
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../core/db/prisma';
import { diaExiste, diaNaturalEn, inicioDelDiaEn } from '../../../core/zonaDelMerchant';
import { zonaAlPintar } from '../../../core/zonaAlPintar';

/** Un plan de REVISIÓN: de una instalación y sin propuesta de presupuesto. Los de antes (MANT-1) no entran. */
export const SOLO_REVISIONES = { equipmentId: { not: null }, proposeQuote: false } as const;
export const POR_PAGINA = 200;

const MEDIO_DIA_MS = 12 * 60 * 60 * 1000;
const dos = (n: number) => String(n).padStart(2, '0');

/** Un `@db.Date` entra y sale como `AAAA-MM-DD`, sin hora ni zona. */
export const aFecha = (dia: string) => new Date(`${dia}T00:00:00.000Z`);
const deFecha = (fecha: Date | null) => fecha?.toISOString().slice(0, 10) ?? null;

/** El instante que se guarda en `nextDueAt` para que la revisión venza ese día. */
export const venceElDia = (dia: string, zona: string) => new Date(inicioDelDiaEn(dia, zona).getTime() + MEDIO_DIA_MS);

/** Meses de calendario. Si el mes de llegada no tiene ese día, el último que tenga: 31-ene + 1 = 28-feb, no 3-mar. Un día que no existe falla: no se adivina. */
export function sumarMeses(dia: string, meses: number): string {
  const [y, m, d] = dia.split('-').map(Number);
  if (!diaExiste(dia)) throw new RangeError(`sumarMeses: día inválido ${JSON.stringify(dia)}`);
  const total = y * 12 + (m - 1) + meses;
  const anio = Math.floor(total / 12), mes = (total % 12) + 1;
  return `${anio}-${dos(mes)}-${dos(Math.min(d, new Date(Date.UTC(anio, mes, 0)).getUTCDate()))}`;
}

export async function zonaDeLaEmpresa(merchantId: number): Promise<string> {
  return zonaAlPintar(await prisma.merchant.findUnique({ where: { id: merchantId }, select: { timezone: true, country: true } }));
}

export const COLUMNAS_DE_PLAN = {
  id: true, customerId: true, equipmentId: true, checklistId: true, title: true, intervalMonths: true,
  maxIntervalMonths: true, lastDoneOn: true, nextDueAt: true, active: true,
} as const;
type FilaDePlan = Prisma.MaintenancePlanGetPayload<{ select: typeof COLUMNAS_DE_PLAN }>;

/** `limitOn` es el tope contado desde la última; `pastLimit`, que la próxima se pasa de él. Se avisa, no se impide. */
export function planParaFuera({ nextDueAt, lastDoneOn, ...plan }: FilaDePlan, zona: string) {
  const nextDueOn = diaNaturalEn(nextDueAt, zona);
  const ultima = deFecha(lastDoneOn);
  const limitOn = ultima && plan.maxIntervalMonths ? sumarMeses(ultima, plan.maxIntervalMonths) : null;
  return { ...plan, lastDoneOn: ultima, nextDueOn, limitOn, pastLimit: limitOn !== null && nextDueOn > limitOn };
}

/** Sin completar y sin archivar. */
export const VISITA_ABIERTA = { maintenanceCompletedOn: null, archivedAt: null } as const;

/**
 * La visita ABIERTA de cada plan: el trabajo de esa revisión, sin completar y sin archivar. Su estado de trabajo no cuenta:
 * firmar un parte no completa la revisión (Parte L). Archivarla es decir que no se hizo, y deja crear otra.
 */
export async function visitasAbiertas(db: Pick<typeof prisma, 'job'>, merchantId: number, planes: number[]) {
  const trabajos = await db.job.findMany({
    where: { merchantId, maintenancePlanId: { in: planes }, ...VISITA_ABIERTA },
    orderBy: { id: 'asc' }, select: { id: true, maintenancePlanId: true, scheduledAt: true, maintenanceDueOn: true },
  });
  return new Map(trabajos.map((t) => [t.maintenancePlanId, { jobId: t.id, scheduledAt: t.scheduledAt, dueOn: deFecha(t.maintenanceDueOn) }]));
}

const COLUMNAS_DE_EQUIPO = {
  id: true, customerId: true, customerSiteId: true, parentId: true, type: true, name: true, brand: true, modelName: true,
  serialNumber: true, installedOn: true, warrantyUntil: true, location: true, contractRef: true, externalRef: true,
} as const;

/** Instalaciones con el nombre de su cliente y de su sitio. El `where` lleva siempre la empresa. */
export async function instalacionesConNombres(
  where: Prisma.EquipmentWhereInput & { merchantId: number },
  pagina?: { take: number; skip: number },
) {
  const filas = await prisma.equipment.findMany({
    where, orderBy: { id: 'asc' }, ...pagina, select: { ...COLUMNAS_DE_EQUIPO, customer: { select: { name: true } } },
  });
  const sitios = await prisma.customerSite.findMany({
    where: { merchantId: where.merchantId, id: { in: filas.flatMap((f) => f.customerSiteId ?? []) } },
    select: { id: true, name: true, address: true, city: true },
  });
  return filas.map(({ customer, ...f }) => ({
    ...f,
    installedOn: deFecha(f.installedOn),
    warrantyUntil: deFecha(f.warrantyUntil),
    customerName: customer.name,
    site: sitios.find((s) => s.id === f.customerSiteId) ?? null,
  }));
}
