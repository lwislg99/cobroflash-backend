// src/modules/maintenance/domain/visitaDelTrabajo.ts — SCRUM-2198af
//
// LA VISITA DE UNA REVISIÓN, VISTA DESDE SU TRABAJO: qué le falta al darlo por terminado, de qué instalación es, y que al
// volver a ponerlo en curso no queden dos visitas abiertas de la misma revisión.
//
// Todo devuelve `null` si el trabajo no es de una revisión o la empresa no tiene los mantenimientos encendidos.
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../core/db/prisma';
import { listaDelParte, listaParaLaVisita } from '../../jobs/domain/listaComprobacion';
import { sinContestar } from '../../jobs/domain/listasDeAlarmas';
import { instalacionesConNombres, visitasAbiertas } from './agendaRevisiones';
import { mantenimientosEncendidos } from './mantenimientosEncendidos';

type TrabajoDeRevision = { id: number; merchantId: number; maintenancePlanId: number | null; maintenanceCompletedOn: Date | null };

/**
 * Lo que le falta a la revisión para contar como hecha: puntos sin contestar de los `total`. Cuenta lo contestado en
 * cualquiera de sus partes, firmado o no: con `faltan` a cero, lo que falta es la firma del técnico.
 */
export async function loQueFaltaDeLaRevision(job: TrabajoDeRevision): Promise<{ faltan: number; total: number } | null> {
  if (job.maintenancePlanId == null || job.maintenanceCompletedOn != null) return null;
  if (!(await mantenimientosEncendidos(job.merchantId))) return null;
  const partes = await prisma.parteTrabajo.findMany({
    where: { merchantId: job.merchantId, jobId: job.id }, orderBy: { id: 'asc' }, select: { checklist: true },
  });
  const listas = partes.map(listaDelParte).filter((l) => l !== null);
  if (listas.length === 0) {
    // Nadie ha abierto un parte con su lista: faltan todos.
    const entera = await prisma.$transaction((tx) => listaParaLaVisita(tx, job.merchantId, job));
    return entera && { faltan: entera.casillas.length, total: entera.casillas.length };
  }
  const { lista, elementos } = listas[0];
  const ids = elementos.map((e) => e.id);
  return {
    faltan: sinContestar(lista.items, ids, listas.flatMap((l) => l.respuestas)).length,
    total: sinContestar(lista.items, ids, []).length,
  };
}

/** De qué instalación es: su nombre, su sitio y dónde está. Con dos alarmas del mismo cliente, es lo que las distingue. */
export async function instalacionDelTrabajo(job: { merchantId: number; equipmentId?: number | null }) {
  if (job.equipmentId == null || !(await mantenimientosEncendidos(job.merchantId))) return null;
  const [i] = await instalacionesConNombres({ merchantId: job.merchantId, id: job.equipmentId });
  return i ? { id: i.id, nombre: i.name, sitio: i.site ? i.site.name || i.site.address : null, ubicacion: i.location } : null;
}

/** Cerrojo por empresa (1759): quién cuelga de quién, qué plan hay y qué visita tiene se mira y se escribe sin que otro cambie entre medias. */
export const INSTALACIONES_LOCK_NS = 1759;

/**
 * Al volver a poner en curso una visita terminada: ¿se ha creado otra mientras tanto? Coge el MISMO cerrojo que «Crear
 * visita», así que quien llama tiene que escribir dentro de esta transacción.
 */
export async function hayOtraVisitaAbierta(tx: Prisma.TransactionClient, job: TrabajoDeRevision): Promise<boolean> {
  if (job.maintenancePlanId == null || job.maintenanceCompletedOn != null) return false;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${INSTALACIONES_LOCK_NS}::int, ${job.merchantId}::int)`;
  const abierta = (await visitasAbiertas(tx, job.merchantId, [job.maintenancePlanId])).get(job.maintenancePlanId);
  return !!abierta && abierta.jobId !== job.id;
}

export const MSG_OTRA_VISITA_ABIERTA = 'esta revisión ya tiene otra visita creada.'; // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25303)
