// src/modules/jobs/domain/listaComprobacion.ts — SCRUM-2198g
//
// LA LISTA DE COMPROBACIÓN DENTRO DEL PARTE: la copia que se lleva cada visita, lo que se contesta y lo que falta.
//
// El parte guarda la lista ENTERA de la revisión (puntos, versión y norma) y, en `casillas`, lo que le toca a ESTA
// visita. La segunda visita copia la lista de la primera, no la de la empresa: editarla entre medias no cambia una
// revisión empezada. Qué vale como contestado lo decide `listasDeAlarmas.ts`; aquí no se repite.
//
// La lista entra en lo que se firma (`contenidoCanonicoParte`, versión 3).
import { createHash } from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import { isFlagEnabled } from '../../../core/flags';
import {
  estaCompleta,
  sinContestar,
  validarContestada,
  type Casilla,
  type ListaContestada,
  type PuntoDeLista,
  type Validado,
} from './listasDeAlarmas';
import { PARTE_CONTENIDO_VERSION_ACTUAL } from './parteTrabajo';

/** Lo que se copia de la instalación y de cada detector: si luego se borra, el parte sigue diciendo cuál era. */
type EquipoCopiado = { id: number; nombre: string; ubicacion: string | null };

/** La forma de `ParteTrabajo.checklist`. */
export type ListaDelParte = ListaContestada & {
  lista: { id: number; nombre: string; version: number; norma: string | null; fechaNorma: string | null; items: PuntoDeLista[] };
  instalacion: EquipoCopiado | null;
  elementos: EquipoCopiado[];
  /** Lo que se contesta en esta visita: en la primera, todo; después, solo lo que quedó pendiente. */
  casillas: Casilla[];
};

/** La lista de un parte, o `null` si no lleva: todos los de antes, y los que no son de una revisión. */
export const listaDelParte = (parte: { checklist?: unknown }): ListaDelParte | null =>
  (parte.checklist ?? null) as ListaDelParte | null;

/** La versión con la que se sella ESTE parte: la 3 si lleva lista; si no, la de siempre. */
export const versionDeContenido = (parte: { checklist?: unknown }): number =>
  (listaDelParte(parte) ? 3 : PARTE_CONTENIDO_VERSION_ACTUAL);

const misma = (a: Casilla, b: Casilla) => a.puntoId === b.puntoId && a.elementoId === b.elementoId;
const idsDe = (equipos: readonly EquipoCopiado[]) => equipos.map((e) => e.id);

/** ¿Está hecha la revisión ENTERA con lo contestado en estas visitas? */
export const revisionCompleta = (l: ListaDelParte, visitas: readonly { checklist?: unknown }[]): boolean =>
  estaCompleta(l.lista.items, idsDe(l.elementos), visitas.flatMap((v) => listaDelParte(v)?.respuestas ?? []));

/**
 * La lista con la que nace un parte de este trabajo, o `null` si no lleva: no es una revisión, ya está completa, su
 * plan no tiene lista o el interruptor está apagado. Solo cuenta lo que firmó el técnico: un parte a medias puede cambiar.
 */
export async function listaParaLaVisita(
  tx: Prisma.TransactionClient,
  merchantId: number,
  job: { id: number; maintenancePlanId: number | null; maintenanceCompletedOn: Date | null },
): Promise<ListaDelParte | null> {
  if (job.maintenancePlanId == null || job.maintenanceCompletedOn != null) return null;
  const merchant = await tx.merchant.findUnique({ where: { id: merchantId }, select: { id: true, country: true, flags: true } });
  if (!merchant || !isFlagEnabled('MAINTENANCE_ENABLED', { merchant })) return null;

  const visitas = await tx.parteTrabajo.findMany({
    where: { merchantId, jobId: job.id }, orderBy: { id: 'asc' }, select: { checklist: true, firmadoTecnicoAt: true },
  });
  const primera = visitas.map(listaDelParte).find((l) => l !== null);
  if (primera) {
    const contestado = visitas.flatMap((v) => (v.firmadoTecnicoAt ? listaDelParte(v)?.respuestas ?? [] : []));
    return { ...primera, casillas: sinContestar(primera.lista.items, idsDe(primera.elementos), contestado), respuestas: [], piezas: [] };
  }

  const plan = await tx.maintenancePlan.findFirst({
    where: { id: job.maintenancePlanId, merchantId }, select: { checklistId: true, equipmentId: true },
  });
  if (plan?.checklistId == null) return null;
  // Si el plan dice una lista y no está, falla: un parte sin ella parecería una visita normal y no se completaría nunca.
  const fila = await tx.maintenanceChecklist.findFirstOrThrow({ where: { id: plan.checklistId, merchantId } });
  const equipos = plan.equipmentId === null ? [] : await tx.equipment.findMany({
    where: { merchantId, OR: [{ id: plan.equipmentId }, { parentId: plan.equipmentId }] },
    orderBy: { id: 'asc' },
    select: { id: true, parentId: true, name: true, location: true },
  });
  const copiar = (e: (typeof equipos)[number]): EquipoCopiado => ({ id: e.id, nombre: e.name, ubicacion: e.location });
  const instalacion = equipos.find((e) => e.id === plan.equipmentId);
  const lista: ListaDelParte = {
    lista: {
      id: fila.id, nombre: fila.name, version: fila.version, norma: fila.standardRef,
      fechaNorma: fila.standardDate?.toISOString().slice(0, 10) ?? null,
      items: fila.items as unknown as PuntoDeLista[],
    },
    instalacion: instalacion ? copiar(instalacion) : null,
    elementos: equipos.filter((e) => e !== instalacion).map(copiar),
    casillas: [], respuestas: [], piezas: [],
  };
  return { ...lista, casillas: sinContestar(lista.lista.items, idsDe(lista.elementos), []) };
}

/** ¿Se contestó algo de esta visita? Entonces el parte dice qué se hizo, aunque no lleve material ni horas. */
export function algoContestado(parte: { checklist?: unknown }): boolean {
  const l = listaDelParte(parte);
  if (!l) return false;
  const pendientes = sinContestar(l.lista.items, idsDe(l.elementos), l.respuestas);
  return l.casillas.some((c) => !pendientes.some((p) => misma(p, c)));
}

/** Lo que ve la pantalla: los puntos y detectores de ESTA visita. Sin lista no añade ninguna clave. */
export function listaParaVer(parte: { checklist?: unknown }) {
  const l = listaDelParte(parte);
  if (!l) return {};
  const { items, ...cabecera } = l.lista;
  const pendientes = sinContestar(items, idsDe(l.elementos), l.respuestas);
  return {
    checklist: {
      ...cabecera,
      instalacion: l.instalacion,
      items: items.filter((p) => l.casillas.some((c) => c.puntoId === p.id)),
      elementos: l.elementos.filter((e) => l.casillas.some((c) => c.elementoId === e.id)),
      casillas: l.casillas,
      // Las fotos salen como entran en el PATCH: por su número.
      respuestas: l.respuestas.map((r) => ({ ...r, fotos: r.fotos.map((f) => f.id) })),
      piezas: l.piezas,
      faltan: l.casillas.filter((c) => pendientes.some((p) => misma(p, c))),
    },
  };
}

/** ¿Hay algún punto de la lista que use esta foto? */
export const usaLaFoto = (parte: { checklist?: unknown }, fotoId: number): boolean =>
  !!listaDelParte(parte)?.respuestas.some((r) => r.fotos.some((f) => f.id === fotoId));

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Lo contestado en el PATCH: `{ respuestas: [{ puntoId, elementoId, resultado, nota, fotos: [id] }], piezas }`, entero.
 * La huella de cada foto la pone el servidor con los bytes guardados en ESE parte: una que no esté no vale.
 */
export async function contestarLista(
  db: Pick<PrismaClient, 'attachment'>,
  parte: { id: number; merchantId: number; checklist?: unknown },
  bruto: unknown,
): Promise<Validado<ListaDelParte>> {
  const l = listaDelParte(parte) as ListaDelParte;
  const respuestas = esObjeto(bruto) && Array.isArray(bruto.respuestas) ? bruto.respuestas : [];
  const pedidas = new Set(respuestas.flatMap((r) => (esObjeto(r) && Array.isArray(r.fotos) ? r.fotos : [])));

  const huellas = new Map<unknown, string>();
  if (pedidas.size > 0) {
    const suyas = { merchantId: parte.merchantId, entityType: 'parte', entityId: parte.id };
    const ids = (await db.attachment.findMany({ where: suyas, select: { id: true } })).map((f) => f.id).filter((id) => pedidas.has(id));
    // Los bytes de una foto no cambian: solo se leen los de las que se ponen ahora.
    const deAntes = new Map(l.respuestas.flatMap((r) => r.fotos).map((f) => [f.id, f.sha256]));
    const nuevas = ids.filter((id) => !deAntes.has(id));
    const bytes = nuevas.length === 0 ? [] : await db.attachment.findMany({ where: { ...suyas, id: { in: nuevas } }, select: { id: true, data: true } });
    for (const id of ids) if (deAntes.has(id)) huellas.set(id, deAntes.get(id) as string);
    for (const f of bytes) if (f.data) huellas.set(f.id, createHash('sha256').update(f.data).digest('hex'));
  }
  const conHuellas = esObjeto(bruto) && Array.isArray(bruto.respuestas)
    ? {
      ...bruto,
      respuestas: respuestas.map((r) => (esObjeto(r) && Array.isArray(r.fotos)
        ? { ...r, fotos: r.fotos.map((id) => ({ id, sha256: huellas.get(id) })) }
        : r)),
    }
    : bruto;

  const v = validarContestada(conHuellas, l.lista.items, idsDe(l.elementos));
  if (!v.ok) return v;
  if (!v.valor.respuestas.every((r) => l.casillas.some((c) => misma(c, r)))) return { ok: false, error: 'casilla_no_valida', donde: 'respuestas' };
  return { ok: true, valor: { ...l, ...v.valor } };
}
