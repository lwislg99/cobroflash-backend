// src/modules/maintenance/domain/borrarRevisiones.ts — SCRUM-2198as
//
// QUÉ PASA CON LA REVISIÓN DE UNA INSTALACIÓN QUE SE BORRA. Sin historial se va con ella. Con historial (una visita, y con ella sus
// partes, o una revisión de fuera) se cancela y se conserva: deja de vencer y sigue diciendo qué se hizo. Con una visita abierta, no
// se borra nada: hay alguien que tiene que ir.
//
// Solo se llama con los mantenimientos encendidos. Lo llama `customerAdmin.ts` dentro de SU transacción: o se hace todo o nada.
import type { Prisma } from '@prisma/client';
import type { prisma } from '../../../core/db/prisma';
import { REVISION_DE_FUERA } from '../../system/customerEvents.service';
import { SOLO_REVISIONES, visitasAbiertas } from './agendaRevisiones';
import { mantenimientosEncendidos } from './mantenimientosEncendidos';
import { INSTALACIONES_LOCK_NS } from './visitaDelTrabajo';

/** La instalación tiene una visita sin hacer. La ruta contesta 409 con este código. */
export class InstalacionConVisita extends Error {
  readonly code = 'instalacion_con_visita';
  constructor() { super('instalacion_con_visita'); }
}

/** El MISMO cerrojo que «Crear visita», las altas y la importación: ninguna nace mientras se borra, ni al revés. */
const conElCerrojo = (tx: Prisma.TransactionClient, merchantId: number) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(${INSTALACIONES_LOCK_NS}::int, ${merchantId}::int)`;

/**
 * Lo que se va a tocar, sujeto hasta el final y en el orden en que lo cogen quienes no pasan por el cerrojo: los trabajos, los planes y la
 * instalación. Firmar un parte coge su trabajo y luego su plan, y fusionar dos clientes mueve los tres. En otro orden se esperarían el uno
 * al otro. Lo que se lea después ya no cambia.
 */
async function sujetar(tx: Prisma.TransactionClient, merchantId: number, equipmentId: number) {
  await tx.$executeRaw`SELECT id FROM jobs WHERE merchant_id = ${merchantId}::int AND (
      equipment_id IN (SELECT id FROM equipments WHERE merchant_id = ${merchantId}::int AND (id = ${equipmentId}::int OR parent_id = ${equipmentId}::int))
      OR maintenance_plan_id IN (SELECT id FROM maintenance_plans WHERE merchant_id = ${merchantId}::int AND equipment_id = ${equipmentId}::int)
    ) ORDER BY id FOR NO KEY UPDATE`;
  await tx.$executeRaw`SELECT id FROM maintenance_plans WHERE merchant_id = ${merchantId}::int AND equipment_id = ${equipmentId}::int ORDER BY id FOR UPDATE`;
  await tx.$executeRaw`SELECT id FROM equipments WHERE merchant_id = ${merchantId}::int AND id = ${equipmentId}::int FOR UPDATE`;
}

/** De estos planes de un cliente, los que tienen algo hecho: cualquier visita, o una revisión de fuera que no se deshizo. */
export async function conHistorial(tx: Pick<typeof prisma, 'job' | 'customerEvent'>, merchantId: number, customerId: number, planes: number[]) {
  const visitas = await tx.job.findMany({ where: { merchantId, maintenancePlanId: { in: planes } }, select: { maintenancePlanId: true } });
  const deFuera = await tx.customerEvent.findMany({ where: { merchantId, customerId, type: REVISION_DE_FUERA }, select: { meta: true } });
  return new Set([
    ...visitas.map((v) => v.maintenancePlanId),
    ...deFuera.map((e) => e.meta as { planId?: number; deshecha?: unknown } | null).filter((m) => m && !m.deshecha).map((m) => m!.planId),
  ]);
}

/** Antes de borrar la instalación. `false` si no es de este cliente de esta empresa: no se ha tocado nada. */
export async function retirarSusRevisiones(tx: Prisma.TransactionClient, merchantId: number, customerId: number, equipmentId: number): Promise<boolean> {
  await conElCerrojo(tx, merchantId);
  await sujetar(tx, merchantId, equipmentId);
  const suya = await tx.equipment.findFirst({ where: { id: equipmentId, merchantId, customerId }, select: { id: true } });
  if (!suya) return false;
  const planes = (await tx.maintenancePlan.findMany({ where: { merchantId, ...SOLO_REVISIONES, equipmentId }, select: { id: true } })).map((p) => p.id);
  if (planes.length === 0) return true;
  if ((await visitasAbiertas(tx, merchantId, planes)).size > 0) throw new InstalacionConVisita();
  const hecho = await conHistorial(tx, merchantId, customerId, planes);
  await tx.maintenancePlan.updateMany({ where: { merchantId, id: { in: planes.filter((id) => hecho.has(id)) } }, data: { active: false } });
  await borrarPlanes(tx, merchantId, customerId, planes.filter((id) => !hecho.has(id)));
  return true;
}

/** Los planes cancelados de un cliente que nunca llegaron a nada: no impiden borrarlo. Con los mantenimientos apagados, ninguno. */
export async function canceladosSinHistorial(tx: Pick<Prisma.TransactionClient, 'merchant' | 'maintenancePlan' | 'job' | 'customerEvent'>, merchantId: number, customerId: number): Promise<number[]> {
  if (!(await mantenimientosEncendidos(merchantId, tx))) return [];
  const planes = (await tx.maintenancePlan.findMany({ where: { merchantId, customerId, active: false }, select: { id: true } })).map((p) => p.id);
  if (planes.length === 0) return [];
  const hecho = await conHistorial(tx, merchantId, customerId, planes);
  return planes.filter((id) => !hecho.has(id));
}

/** Se vuelven a mirar con el cerrojo puesto: si alguno se ha reanudado o ya tiene visita, `false`, y quien llama no borra al cliente. */
export async function quitarCancelados(tx: Prisma.TransactionClient, merchantId: number, customerId: number, planes: number[]): Promise<boolean> {
  await conElCerrojo(tx, merchantId);
  const siguen = new Set(await canceladosSinHistorial(tx, merchantId, customerId));
  if (!planes.every((id) => siguen.has(id))) return false;
  await borrarPlanes(tx, merchantId, customerId, planes);
  return true;
}

/** Planes de REVISIÓN de una instalación, no el plan de la cuenta (scrum337). Solo los que siguen siendo de ese cliente: una fusión se los lleva al que queda. */
const borrarPlanes = (tx: Prisma.TransactionClient, merchantId: number, customerId: number, ids: number[]) =>
  tx.maintenancePlan.deleteMany({ where: { merchantId, customerId, id: { in: ids } } });
