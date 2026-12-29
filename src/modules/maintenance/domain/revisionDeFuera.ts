// src/modules/maintenance/domain/revisionDeFuera.ts — SCRUM-2198am
//
// UNA REVISIÓN QUE NO SE HIZO CON UN PARTE DE YAQU: a distancia, o en papel. Se apunta a mano, mueve la fecha del plan igual
// que una firmada, y se puede deshacer mientras nada venga detrás.
//
// Vive en `CustomerEvent`, como las notas del cliente (SCRUM-1036), y no en un trabajo: nadie va a ir, así que no puede salir
// en la agenda ni en el portal del cliente. Se va con el cliente al borrarlo y lo sigue al fusionarlo. Lo que se apunta NO
// lleva firma, ni lista contestada, ni parte, y `historialDelPlan` lo dice en cada fila.
//
// Aquí se decide y se escribe; el cerrojo por empresa lo pone la ruta. Sin frases: códigos, y el texto es de la pantalla.
import { Prisma } from '@prisma/client';
import { prisma } from '../../../core/db/prisma';
import { diaNaturalEn } from '../../../core/zonaDelMerchant';
import { recordAuditOrThrow, type AuditClient } from '../../system/audit.service';
import { REVISION_DE_FUERA } from '../../system/customerEvents.service';
import { aFecha, COLUMNAS_DE_PLAN, planParaFuera, SOLO_REVISIONES, sumarMeses, venceElDia, visitasAbiertas } from './agendaRevisiones';

export const COMO = ['remote', 'paper'] as const;
type Como = (typeof COMO)[number];
/** Quién la hizo, con su nombre de ese día. `owner` es el propietario, que no tiene ficha de técnico; `other`, alguien que no está en el equipo. */
export type QuienLaHizo = { kind: 'owner' | 'member' | 'other'; id: number | null; name: string | null };
export type RevisionDeFuera = { doneOn: string; how: Como; doneBy: QuienLaHizo; note: string | null; claveEnvio: string };

/** Lo que se guarda en `meta`. `antes` es a lo que vuelve el plan al deshacer; `despues`, lo que dejó. */
type Apunte = {
  planId: number; doneOn: string; how: Como; doneBy: QuienLaHizo; claveEnvio: string; apuntadaPor: number | null;
  antes: { lastDoneOn: string | null; nextDueAt: string }; despues: { nextDueAt: string };
  deshecha?: { el: string; por: number | null };
};
type FilaDeApunte = { id: number; detail: string | null; createdAt: Date; apunte: Apunte };
type Lector = Pick<typeof prisma, 'customerEvent' | 'job' | 'maintenancePlan'>;
type PlanLeido = Prisma.MaintenancePlanGetPayload<{ select: typeof COLUMNAS_DE_PLAN }>;
type NoSePuede = { error: string; details?: unknown };

const enDia = (f: Date | null) => f?.toISOString().slice(0, 10) ?? null;

const leerPlan = (db: Pick<typeof prisma, 'maintenancePlan'>, merchantId: number, id: number) =>
  db.maintenancePlan.findFirst({ where: { id, merchantId, ...SOLO_REVISIONES }, select: COLUMNAS_DE_PLAN });

/**
 * El plan, con su fila cogida hasta el final: firmar un parte lo mueve sin pasar por el cerrojo de esta ruta. O firma antes, y aquí
 * se ve su revisión, o firma después, y encuentra ya lo que se haya escrito.
 */
async function cogerPlan(tx: Prisma.TransactionClient, merchantId: number, id: number) {
  await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "maintenance_plans" WHERE "id" = ${id} AND "merchant_id" = ${merchantId} FOR NO KEY UPDATE`);
  return leerPlan(tx, merchantId, id);
}

/** Todo lo apuntado de un plan, también lo deshecho. El plan va dentro de `meta`, y un cliente tiene pocas: se filtra aquí (`existeEventoDePlan`). */
async function apuntesDelPlan(db: Pick<typeof prisma, 'customerEvent'>, merchantId: number, plan: PlanLeido): Promise<FilaDeApunte[]> {
  const filas = await db.customerEvent.findMany({
    where: { merchantId, customerId: plan.customerId, type: REVISION_DE_FUERA }, orderBy: { id: 'asc' },
    select: { id: true, detail: true, createdAt: true, meta: true },
  });
  return filas.map(({ meta, ...f }) => ({ ...f, apunte: meta as unknown as Apunte })).filter((f) => f.apunte.planId === plan.id);
}

const completadasDelPlan = (db: Pick<typeof prisma, 'job'>, merchantId: number, planId: number) => db.job.findMany({
  where: { merchantId, maintenancePlanId: planId, maintenanceCompletedOn: { not: null } }, orderBy: { id: 'asc' },
  select: { id: true, maintenanceCompletedOn: true, maintenanceDueOn: true },
});

/**
 * Por qué no se puede deshacer, o `null`. Se mira también cada revisión firmada desde la de antes: una firmada el MISMO día deja
 * el plan con las mismas dos fechas, y volver atrás la borraría de la cuenta.
 */
function loQueVieneDetras(a: Apunte, plan: PlanLeido, completadas: { maintenanceCompletedOn: Date | null }[], hayVisita: boolean) {
  const { lastDoneOn: ultimaDeAntes } = a.antes;
  if (enDia(plan.lastDoneOn) !== a.doneOn) return 'revision_posterior';
  if (completadas.some((t) => ultimaDeAntes === null || (enDia(t.maintenanceCompletedOn) as string) > ultimaDeAntes)) return 'revision_posterior';
  if (hayVisita) return 'visita_abierta';
  return plan.nextDueAt.toISOString() === a.despues.nextDueAt ? null : 'fecha_cambiada';
}

/** Como sale fuera. `signed: false` va escrito y no se deduce: quien la pinte no puede enseñarla como un parte. */
const paraFuera = (f: FilaDeApunte) => ({
  id: f.id, planId: f.apunte.planId, origin: f.apunte.how, doneOn: f.apunte.doneOn, doneBy: f.apunte.doneBy, note: f.detail,
  signed: false as const, jobId: null, recordedAt: f.createdAt,
});

const esLaMisma = (f: FilaDeApunte, r: RevisionDeFuera) => f.apunte.doneOn === r.doneOn && f.apunte.how === r.how && f.detail === r.note
  && f.apunte.doneBy.kind === r.doneBy.kind && f.apunte.doneBy.id === r.doneBy.id && (r.doneBy.kind !== 'other' || f.apunte.doneBy.name === r.doneBy.name);

/** Apunta la revisión y mueve el plan: la última es ese día y la próxima se cuenta desde él, como al firmar un parte. */
export async function apuntarDeFuera(
  tx: Prisma.TransactionClient, merchantId: number, planId: number, revision: RevisionDeFuera, quien: { teamMemberId: number | null; zona: string },
) {
  const plan = await cogerPlan(tx, merchantId, planId);
  if (!plan) return null;
  const { doneOn, how, doneBy, note, claveEnvio } = revision;
  const ya = (await apuntesDelPlan(tx, merchantId, plan)).find((f) => f.apunte.claveEnvio === claveEnvio);
  if (ya) {
    if (ya.apunte.deshecha) return { no: { error: 'already_undone' } as NoSePuede };
    if (!esLaMisma(ya, revision)) return { no: { error: 'key_reused' } as NoSePuede };
    return { nueva: false, revision: paraFuera(ya), plan: planParaFuera(plan, quien.zona) };
  }
  const abierta = (await visitasAbiertas(tx, merchantId, [planId])).get(planId);
  if (abierta) return { no: { error: 'visit_already_open', details: abierta } as NoSePuede };
  const ultima = enDia(plan.lastDoneOn);
  if (ultima !== null && doneOn <= ultima) return { no: { error: 'later_revision_exists', details: { lastDoneOn: ultima } } as NoSePuede };

  const nextDueAt = venceElDia(sumarMeses(doneOn, plan.intervalMonths), quien.zona);
  await tx.maintenancePlan.updateMany({ where: { id: planId, merchantId }, data: { lastDoneOn: aFecha(doneOn), nextDueAt } });

  const apunte: Apunte = {
    planId, doneOn, how, doneBy, claveEnvio, apuntadaPor: quien.teamMemberId,
    antes: { lastDoneOn: ultima, nextDueAt: plan.nextDueAt.toISOString() }, despues: { nextDueAt: nextDueAt.toISOString() },
  };
  const fila = await tx.customerEvent.create({
    data: { merchantId, customerId: plan.customerId, type: REVISION_DE_FUERA, title: plan.title, detail: note, meta: apunte },
    select: { id: true, createdAt: true },
  });
  // Sin nombres ni la nota: ahí puede haber datos de personas.
  await recordAuditOrThrow({
    merchantId, teamMemberId: quien.teamMemberId, action: 'revision_de_fuera_apuntada', entityType: 'maintenance_plan', entityId: planId,
    meta: { revisionId: fila.id, doneOn, how, antes: apunte.antes, despues: apunte.despues },
  }, tx as unknown as AuditClient);
  return {
    nueva: true, revision: paraFuera({ ...fila, detail: note, apunte }),
    plan: planParaFuera({ ...plan, lastDoneOn: aFecha(doneOn), nextDueAt }, quien.zona),
  };
}

/** Deja el plan como estaba. La fila no se borra: queda como deshecha, así su envío no la vuelve a apuntar si llega otra vez. */
export async function deshacerDeFuera(
  tx: Prisma.TransactionClient, merchantId: number, planId: number, id: number, quien: { teamMemberId: number | null; zona: string },
) {
  const plan = await cogerPlan(tx, merchantId, planId);
  const fila = plan && (await apuntesDelPlan(tx, merchantId, plan)).find((f) => f.id === id);
  if (!plan || !fila) return null;
  const { apunte } = fila;
  if (apunte.deshecha) return { plan: planParaFuera(plan, quien.zona) };
  const [completadas, visitas] = await Promise.all([completadasDelPlan(tx, merchantId, planId), visitasAbiertas(tx, merchantId, [planId])]);
  const motivo = loQueVieneDetras(apunte, plan, completadas, visitas.has(planId));
  if (motivo) return { no: { error: 'cannot_undo', details: { motivo } } as NoSePuede };

  const antes = { lastDoneOn: apunte.antes.lastDoneOn === null ? null : aFecha(apunte.antes.lastDoneOn), nextDueAt: new Date(apunte.antes.nextDueAt) };
  await tx.maintenancePlan.updateMany({ where: { id: planId, merchantId }, data: antes });
  await tx.customerEvent.updateMany({
    where: { id, merchantId }, data: { meta: { ...apunte, deshecha: { el: new Date().toISOString(), por: quien.teamMemberId } } },
  });
  await recordAuditOrThrow({
    merchantId, teamMemberId: quien.teamMemberId, action: 'revision_de_fuera_deshecha', entityType: 'maintenance_plan', entityId: planId,
    meta: { revisionId: id, doneOn: apunte.doneOn, how: apunte.how, antes: apunte.despues, despues: apunte.antes },
  }, tx as unknown as AuditClient);
  return { plan: planParaFuera({ ...plan, ...antes }, quien.zona) };
}

/**
 * Las revisiones HECHAS de un plan, la más reciente primero: las firmadas en YaQu (`origin: 'visit'`, con su trabajo) y las de
 * fuera (`remote`, `paper`). La última que trajo el Excel no es una fila: solo consta su fecha, en `lastDoneOn`. `dueOn` es el día que
 * tocaba: en las de fuera, el que tenía el plan al apuntarlas, leído en la `zona` de la empresa (SCRUM-2198an).
 */
export async function historialDelPlan(db: Lector, merchantId: number, planId: number, zona: string) {
  const plan = await leerPlan(db, merchantId, planId);
  if (!plan) return null;
  const [apuntes, completadas, visitas] = await Promise.all([
    apuntesDelPlan(db, merchantId, plan), completadasDelPlan(db, merchantId, planId), visitasAbiertas(db, merchantId, [planId]),
  ]);
  const firmadas = completadas.map((t) => ({
    id: null, planId, origin: 'visit' as const, doneOn: enDia(t.maintenanceCompletedOn) as string, doneBy: null, note: null,
    signed: true as const, jobId: t.id, recordedAt: null, dueOn: enDia(t.maintenanceDueOn), canUndo: false,
  }));
  const deFuera = apuntes.filter((f) => !f.apunte.deshecha).map((f) => ({
    ...paraFuera(f), dueOn: diaNaturalEn(new Date(f.apunte.antes.nextDueAt), zona), canUndo: loQueVieneDetras(f.apunte, plan, completadas, visitas.has(planId)) === null,
  }));
  return { planId, lastDoneOn: enDia(plan.lastDoneOn), done: [...firmadas, ...deFuera].sort((a, b) => b.doneOn.localeCompare(a.doneOn)) };
}
