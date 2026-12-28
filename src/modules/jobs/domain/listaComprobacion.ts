// src/modules/jobs/domain/listaComprobacion.ts — SCRUM-2198g
//
// LA LISTA DE COMPROBACIÓN DENTRO DEL PARTE: la copia que se lleva cada visita, lo que se contesta y lo que falta.
//
// El parte guarda la lista ENTERA de la revisión (puntos, versión y norma) y, en `casillas`, lo que le toca a ESTA
// visita. La segunda visita copia la lista de la primera, no la de la empresa: editarla entre medias no cambia una
// revisión empezada. Qué vale como contestado lo decide `listasDeAlarmas.ts`; aquí no se repite.
//
// La lista entra en lo que se firma (`contenidoCanonicoParte`): versión 4, con la marca, el modelo y el nº de serie de cada
// aparato y el nº de autorización de la empresa (SCRUM-2198ai); versión 3 en los partes que se abrieron sin esos datos.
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
type EquipoCopiado = {
  id: number; nombre: string; ubicacion: string | null;
  // SCRUM-2198ai · faltan en los partes abiertos antes, y ahí se quedan sin ellos. `null` = la ficha no lo dice.
  marca?: string | null; modelo?: string | null; serie?: string | null;
};

/** La forma de `ParteTrabajo.checklist`. */
export type ListaDelParte = ListaContestada & {
  lista: { id: number; nombre: string; version: number; norma: string | null; fechaNorma: string | null; items: PuntoDeLista[] };
  instalacion: EquipoCopiado | null;
  elementos: EquipoCopiado[];
  /** SCRUM-2198ai · el nº de autorización de la empresa. Si la clave está, la copia lleva los datos de las fichas. */
  autorizacion?: string | null;
  /** Lo que se contesta en esta visita: en la primera, todo; después, solo lo que quedó pendiente. */
  casillas: Casilla[];
};

/** La lista de un parte, o `null` si no lleva: todos los de antes, y los que no son de una revisión. */
export const listaDelParte = (parte: { checklist?: unknown }): ListaDelParte | null =>
  (parte.checklist ?? null) as ListaDelParte | null;

/** SCRUM-2198ai · ¿la copia lleva los datos de las fichas? Los partes abiertos antes no, firmados o no: no se rellenan. */
export const llevaLosDatosDeLasFichas = (parte: { checklist?: unknown }): boolean => listaDelParte(parte)?.autorizacion !== undefined;

/** La versión con la que se sella ESTE parte: la dice su copia. 4 con los datos de las fichas; 3 con lista sin ellos; si no, la de siempre. */
export const versionDeContenido = (parte: { checklist?: unknown }): number =>
  llevaLosDatosDeLasFichas(parte) ? 4 : (listaDelParte(parte) ? 3 : PARTE_CONTENIDO_VERSION_ACTUAL);

const misma = (a: Casilla, b: Casilla) => a.puntoId === b.puntoId && a.elementoId === b.elementoId;
const idsDe = (equipos: readonly EquipoCopiado[]) => equipos.map((e) => e.id);

/** ¿Está hecha la revisión ENTERA con lo contestado en estas visitas? */
export const revisionCompleta = (l: ListaDelParte, visitas: readonly { checklist?: unknown }[]): boolean =>
  estaCompleta(l.lista.items, idsDe(l.elementos), visitas.flatMap((v) => listaDelParte(v)?.respuestas ?? []));

type Lector = Pick<PrismaClient, 'parteTrabajo' | 'equipment' | 'merchant'>;
type ParteConFicha = { id: number; merchantId: number; jobId: number | null; estado: string; checklist?: unknown };

const FICHA = { brand: true, modelName: true, serialNumber: true } as const;
const deSuFicha = (e: { brand: string | null; modelName: string | null; serialNumber: string | null }) => ({
  marca: e.brand?.trim() || null, modelo: e.modelName?.trim() || null, serie: e.serialNumber?.trim() || null,
});

/**
 * SCRUM-2198ai · EL PARTE CON LO QUE DICEN HOY LAS FICHAS: marca, modelo y nº de serie de cada aparato, y el nº de
 * autorización. Solo mientras nadie lo ha firmado y es la única visita con lista; después, lo que se copió. No escribe
 * nada: lo guarda la firma (`guardarLaFicha`). Un aparato que ya no está conserva lo copiado.
 */
export async function conLaFichaDeAhora<P extends ParteConFicha>(db: Lector, parte: P): Promise<P> {
  const l = listaDelParte(parte);
  if (!l || !llevaLosDatosDeLasFichas(parte) || parte.estado !== 'borrador') return parte;
  const { merchantId, jobId } = parte;
  const otras = jobId == null ? [] : await db.parteTrabajo.findMany({ where: { merchantId, jobId, id: { not: parte.id } }, select: { checklist: true } });
  if (otras.some((o) => listaDelParte(o))) return parte;
  const ids = idsDe([...(l.instalacion ? [l.instalacion] : []), ...l.elementos]);
  const [empresa, fichas] = await Promise.all([
    db.merchant.findUnique({ where: { id: merchantId }, select: { licenseNumber: true } }),
    ids.length === 0 ? [] : db.equipment.findMany({ where: { merchantId, id: { in: ids } }, select: { id: true, ...FICHA } }),
  ]);
  const poner = (e: EquipoCopiado): EquipoCopiado => {
    const ficha = fichas.find((f) => f.id === e.id);
    return ficha ? { ...e, ...deSuFicha(ficha) } : e;
  };
  const checklist: ListaDelParte = {
    ...l, instalacion: l.instalacion && poner(l.instalacion), elementos: l.elementos.map(poner), autorizacion: empresa?.licenseNumber?.trim() || null,
  };
  return { ...parte, checklist };
}

/**
 * SCRUM-2198ai · deja escrito en el parte lo que se copió de las fichas (`ahora`), dentro de la transacción de quien llama.
 * `false` si entre medias alguien firmó con otra cosa o guardó una respuesta: entonces no se ha escrito nada.
 */
export async function guardarLaFicha(tx: Prisma.TransactionClient, leido: ParteConFicha, ahora: ParteConFicha): Promise<boolean> {
  if (leido.checklist === ahora.checklist || JSON.stringify(leido.checklist) === JSON.stringify(ahora.checklist)) return true;
  const checklist = ahora.checklist as Prisma.InputJsonValue;
  const suyo = { id: leido.id, merchantId: leido.merchantId };
  const { count } = await tx.parteTrabajo.updateMany({
    where: { ...suyo, estado: 'borrador', checklist: { equals: leido.checklist as Prisma.InputJsonValue } }, data: { checklist },
  });
  // Las dos firmas a la vez: la otra ya lo dejó escrito igual.
  return count > 0 || (await tx.parteTrabajo.findFirst({ where: { ...suyo, checklist: { equals: checklist } }, select: { id: true } })) !== null;
}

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
  const merchant = await tx.merchant.findUnique({ where: { id: merchantId }, select: { id: true, country: true, flags: true, licenseNumber: true } });
  if (!merchant || !isFlagEnabled('MAINTENANCE_ENABLED', { merchant })) return null;

  const visitas = await tx.parteTrabajo.findMany({
    where: { merchantId, jobId: job.id }, orderBy: { id: 'asc' }, select: { id: true, merchantId: true, jobId: true, estado: true, checklist: true, firmadoTecnicoAt: true },
  });
  const primera = visitas.map(listaDelParte).find((l) => l !== null);
  if (primera) {
    const contestado = visitas.flatMap((v) => (v.firmadoTecnicoAt ? listaDelParte(v)?.respuestas ?? [] : []));
    // SCRUM-2198ai · desde la segunda visita ya no se vuelve a copiar de las fichas: la primera, si está sin firmar, se queda
    // con lo de hoy, y las dos dicen lo mismo. Si justo alguien la guarda o la firma, las dos se quedan con lo que tenía.
    const abierta = visitas.find((v) => listaDelParte(v) === primera)!;
    const alDia = await conLaFichaDeAhora(tx, abierta);
    const copiada = await guardarLaFicha(tx, abierta, alDia) ? listaDelParte(alDia) as ListaDelParte : primera;
    return { ...copiada, casillas: sinContestar(primera.lista.items, idsDe(primera.elementos), contestado), respuestas: [], piezas: [] };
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
    select: { id: true, parentId: true, name: true, location: true, ...FICHA },
  });
  const copiar = (e: (typeof equipos)[number]): EquipoCopiado => ({ id: e.id, nombre: e.name, ubicacion: e.location, ...deSuFicha(e) });
  const instalacion = equipos.find((e) => e.id === plan.equipmentId);
  const lista: ListaDelParte = {
    lista: {
      id: fila.id, nombre: fila.name, version: fila.version, norma: fila.standardRef,
      fechaNorma: fila.standardDate?.toISOString().slice(0, 10) ?? null,
      items: fila.items as unknown as PuntoDeLista[],
    },
    instalacion: instalacion ? copiar(instalacion) : null,
    elementos: equipos.filter((e) => e !== instalacion).map(copiar),
    autorizacion: merchant.licenseNumber?.trim() || null,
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

/**
 * SCRUM-2198ae · UNA FIRMA DADA CON RESPUESTAS QUE AÚN NO ESTABAN EN YAQU. El móvil manda la lista que tenía de YaQu
 * (`antes`) y la que enseñó al firmar (`vista`). Devuelve la de antes si lo que hay ahora es exactamente lo que se enseñó;
 * si no, `null`. Que el resto del parte siga igual lo comprueba la ruta, con esa lista y la huella que viaja con la firma.
 */
export async function listaDeAntesDeSubir(
  db: Pick<PrismaClient, 'attachment'>,
  parte: { id: number; merchantId: number; checklist?: unknown },
  crudo: unknown,
): Promise<ListaDelParte | null> {
  const hay = listaDelParte(parte);
  if (!hay || !esObjeto(crudo)) return null;
  const vacia = { ...parte, checklist: { ...hay, respuestas: [], piezas: [] } };
  const vista = await contestarLista(db, vacia, crudo.vista);
  // Las piezas se comparan sin su orden: al juntarlas, `sobreLoGuardado` pone seguidas las iguales.
  const dice = (l: ListaDelParte) => JSON.stringify([l.respuestas.map((r) => [r.puntoId, r.elementoId, r.resultado, r.nota, r.fotos.map((f) => [f.id, f.sha256])]), l.piezas.map(clavePieza).sort()]);
  if (!vista.ok || dice(vista.valor) !== dice(hay)) return null;
  const antes = await contestarLista(db, vacia, crudo.antes);
  return antes.ok ? antes.valor : null;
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

const VACIO = { resultado: null, nota: null, fotos: [] as number[] };
const clavePieza = (p: unknown): string => (esObjeto(p) ? JSON.stringify([p.elementoId, String(p.descripcion).replace(/\s+/g, ' ').trim(), p.cantidad]) : JSON.stringify(p));

/**
 * SCRUM-2198p · DOS MÓVILES CON EL MISMO PARTE. Lo que llega se pone SOBRE lo guardado, punto a punto; lo que no llega
 * se queda como está. `antes` es lo que ese móvil tenía de YaQu en ese punto (`null` = sin contestar): con él, de cada
 * punto solo cambia lo que tocó, y si otro contestó lo mismo de otra forma no se elige, se dice (`puntos`).
 * Repetir el mismo envío da lo mismo: con mala cobertura, el móvil no sabe si el anterior llegó.
 */
function sobreLoGuardado(l: ListaDelParte, bruto: Record<string, unknown> & { respuestas: unknown[] }) {
  const guardadas = l.respuestas.map((r) => ({ ...r, fotos: r.fotos.map((f) => f.id) }));
  const puntos: Casilla[] = [];
  let malFormado = '';
  const llegan = bruto.respuestas.map((r, i) => {
    if (!esObjeto(r) || !('antes' in r) || !Array.isArray(r.fotos)) return r;
    const { antes, ...nueva } = r;
    if (antes !== null && !(esObjeto(antes) && Array.isArray(antes.fotos))) { malFormado ||= `respuestas[${i}].antes`; return nueva; }
    const suya = r as unknown as Casilla;
    const de = { ...VACIO, ...(antes as Partial<typeof VACIO> | null) };
    const hay = guardadas.find((g) => misma(g, suya)) ?? VACIO;
    const campo = (c: 'resultado' | 'nota') => {
      if (nueva[c] === de[c]) return hay[c];
      if (hay[c] !== de[c] && hay[c] !== nueva[c] && !puntos.some((p) => misma(p, suya))) puntos.push({ puntoId: suya.puntoId, elementoId: suya.elementoId });
      return nueva[c];
    };
    const fotos = r.fotos as unknown[];
    const quitadas = de.fotos.filter((id) => !fotos.includes(id));
    const quedan = hay.fotos.filter((id) => !quitadas.includes(id));
    const puestas = fotos.filter((id) => !(de.fotos as unknown[]).includes(id) && !(quedan as unknown[]).includes(id));
    return { ...nueva, resultado: campo('resultado'), nota: campo('nota'), fotos: [...quedan, ...puestas] };
  });
  const noLlegan = guardadas.filter((g) => !llegan.some((r) => esObjeto(r) && misma(r as unknown as Casilla, g)));

  const { piezasAntes, ...resto } = bruto;
  if (piezasAntes !== undefined && !Array.isArray(piezasAntes)) malFormado ||= 'piezasAntes';
  let piezas = bruto.piezas === undefined ? l.piezas : bruto.piezas;
  if (Array.isArray(piezas) && Array.isArray(piezasAntes)) {
    // Por cuenta, no por suma: la misma pieza apuntada otra vez al reintentar no sale dos veces.
    const cuantas = (ps: readonly unknown[], k: string) => ps.filter((p) => clavePieza(p) === k).length;
    const todas = [...l.piezas, ...piezas] as unknown[];
    const vistas = [...new Set(todas.map(clavePieza))];
    piezas = vistas.flatMap((k) => {
      const [de, a, hay] = [piezasAntes, piezas as unknown[], l.piezas].map((ps) => cuantas(ps, k));
      const quedan = a === de ? hay : a > de ? Math.max(hay, a) : Math.min(hay, a);
      return Array<unknown>(quedan).fill(todas.find((p) => clavePieza(p) === k));
    });
  }
  return { malFormado, puntos, cuerpo: { ...resto, respuestas: [...llegan, ...noLlegan], piezas } };
}

/**
 * Lo contestado en el PATCH: `{ respuestas: [{ puntoId, elementoId, resultado, nota, fotos: [id], antes }], piezas, piezasAntes }`.
 * Basta con los puntos tocados, y `piezas` solo si cambian. Un punto se vacía mandándolo vacío.
 * La huella de cada foto la pone el servidor con los bytes guardados en ESE parte: una que no esté no vale.
 */
export async function contestarLista(
  db: Pick<PrismaClient, 'attachment'>,
  parte: { id: number; merchantId: number; checklist?: unknown },
  crudo: unknown,
): Promise<Validado<ListaDelParte> | { ok: false; error: 'punto_cambiado'; puntos: Casilla[] }> {
  const l = listaDelParte(parte) as ListaDelParte;
  let bruto = crudo;
  if (esObjeto(crudo) && Array.isArray(crudo.respuestas)) {
    const m = sobreLoGuardado(l, { ...crudo, respuestas: crudo.respuestas });
    if (m.malFormado) return { ok: false, error: 'forma_no_valida', donde: m.malFormado };
    if (m.puntos.length > 0) return { ok: false, error: 'punto_cambiado', puntos: m.puntos };
    bruto = m.cuerpo;
  }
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
  // Un punto vaciado no deja rastro: es lo mismo que no haberlo tocado.
  const contestadas = v.valor.respuestas.filter((r) => r.resultado !== null || r.nota !== null || r.fotos.length > 0);
  return { ok: true, valor: { ...l, ...v.valor, respuestas: contestadas } };
}
