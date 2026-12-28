// src/modules/maintenance/domain/agendaRevisiones.ts — SCRUM-2198f
//
// QUÉ REVISIÓN VENCE Y CUÁNDO. Las tres listas (vencidas, este mes, próximas) y las cuentas con días.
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
/** SCRUM-2198m · Así empieza la referencia que pone YaQu cuando el Excel no trae ninguna. Es interna: no se enseña. */
export const REFERENCIA_NUESTRA = 'yaqu:';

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
export function planParaFuera({ nextDueAt, lastDoneOn, ...plan }: FilaDePlan, zona: string, diaDe = diaNaturalEn) {
  const nextDueOn = diaDe(nextDueAt, zona);
  const ultima = deFecha(lastDoneOn);
  const limitOn = ultima && plan.maxIntervalMonths ? sumarMeses(ultima, plan.maxIntervalMonths) : null;
  return { ...plan, lastDoneOn: ultima, nextDueOn, limitOn, pastLimit: limitOn !== null && nextDueOn > limitOn };
}

/** Sin completar y sin archivar. Falta mirar su estado: `lasQueSiguenAbiertas`. */
export const VISITA_ABIERTA = { maintenanceCompletedOn: null, archivedAt: null } as const;
type Visita = { id: number; status: string; maintenancePlanId: number | null };
/**
 * SCRUM-2198af · De esas, las que cuentan como abiertas. A un trabajo terminado ya no va a ir nadie. Uno cerrado sí cuenta, pero solo si es el
 * último de su revisión: si después se creó otro, manda ese, y al terminarlo el viejo no vuelve a estorbar. Las cerradas van delante, para que
 * con una abierta de verdad gane ella.
 */
export async function lasQueSiguenAbiertas<T extends Visita>(db: Pick<typeof prisma, 'job'>, merchantId: number, visitas: T[]): Promise<T[]> {
  const cerradas = visitas.filter((t) => t.status === 'cerrado');
  const sinTerminar = visitas.filter((t) => t.status !== 'terminado' && t.status !== 'cerrado');
  if (cerradas.length === 0) return sinTerminar;
  const todas = await db.job.findMany({
    where: { merchantId, maintenancePlanId: { in: cerradas.map((t) => t.maintenancePlanId as number) } },
    orderBy: { id: 'asc' }, select: { id: true, maintenancePlanId: true },
  });
  const ultima = new Map(todas.map((t) => [t.maintenancePlanId, t.id]));
  return [...cerradas.filter((t) => ultima.get(t.maintenancePlanId) === t.id), ...sinTerminar];
}

/**
 * La visita ABIERTA de cada plan: el trabajo de esa revisión al que todavía hay que ir. Terminarlo a medias, o archivarlo, deja
 * crear otra, y no completa la revisión: eso solo lo hace contestar todos sus puntos y la firma del técnico (Parte L).
 */
export async function visitasAbiertas(db: Pick<typeof prisma, 'job'>, merchantId: number, planes: number[]) {
  const trabajos = await db.job.findMany({
    where: { merchantId, maintenancePlanId: { in: planes }, ...VISITA_ABIERTA },
    orderBy: { id: 'asc' }, select: { id: true, status: true, maintenancePlanId: true, scheduledAt: true, maintenanceDueOn: true },
  });
  return new Map((await lasQueSiguenAbiertas(db, merchantId, trabajos)).map((t) => [t.maintenancePlanId, { jobId: t.id, scheduledAt: t.scheduledAt, dueOn: deFecha(t.maintenanceDueOn) }]));
}

/** Cada plan como sale en una lista: con su instalación y la visita que tenga abierta. Lo usan la agenda y el buscador. */
export async function revisionesParaFuera(merchantId: number, planes: FilaDePlan[], zona: string) {
  // El plan guarda solo el número de la instalación (sin clave ajena): sus nombres se buscan aparte.
  const instalaciones = new Map((await instalacionesConNombres({ merchantId, id: { in: planes.map((p) => p.equipmentId as number) } })).map((i) => [i.id, i]));
  const visitas = await visitasAbiertas(prisma, merchantId, planes.map((p) => p.id));
  return new Map(planes.map((p) => [p.id, { ...planParaFuera(p, zona), openVisit: visitas.get(p.id) ?? null, installation: instalaciones.get(p.equipmentId as number) ?? null }]));
}

/**
 * Las tres listas, sin huecos ni repetidos: vencida es ANTES de hoy; este mes, de hoy al último día; próxima, después.
 * Lo pausado no sale. Cada lista trae su `total`, para que un corte de página no parezca el final.
 */
export async function agendaDeRevisiones(merchantId: number, ahora: Date, pagina: number) {
  const zona = await zonaDeLaEmpresa(merchantId);
  const hoy = diaNaturalEn(ahora, zona);
  const desdeHoy = inicioDelDiaEn(hoy, zona);
  const mesQueViene = inicioDelDiaEn(sumarMeses(`${hoy.slice(0, 7)}-01`, 1), zona);

  const lista = async (nextDueAt: Prisma.DateTimeFilter) => {
    const where = { merchantId, active: true, ...SOLO_REVISIONES, nextDueAt };
    const [total, planes] = await Promise.all([
      prisma.maintenancePlan.count({ where }),
      prisma.maintenancePlan.findMany({
        where, select: COLUMNAS_DE_PLAN, orderBy: [{ nextDueAt: 'asc' }, { id: 'asc' }],
        take: POR_PAGINA, skip: (pagina - 1) * POR_PAGINA,
      }),
    ]);
    return { total, planes };
  };
  const [vencidas, esteMes, proximas] = await Promise.all([
    lista({ lt: desdeHoy }), lista({ gte: desdeHoy, lt: mesQueViene }), lista({ gte: mesQueViene }),
  ]);

  const revision = await revisionesParaFuera(merchantId, [vencidas, esteMes, proximas].flatMap((l) => l.planes), zona);
  const paraFuera = ({ total, planes }: typeof vencidas) => ({ total, revisiones: planes.flatMap((p) => revision.get(p.id) ?? []) });
  return { hoy, porPagina: POR_PAGINA, vencidas: paraFuera(vencidas), esteMes: paraFuera(esteMes), proximas: paraFuera(proximas) };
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
    externalRef: f.externalRef?.startsWith(REFERENCIA_NUESTRA) ? null : f.externalRef,
    installedOn: deFecha(f.installedOn),
    warrantyUntil: deFecha(f.warrantyUntil),
    customerName: customer.name,
    site: sitios.find((s) => s.id === f.customerSiteId) ?? null,
  }));
}
