// src/modules/system/domain/importadorCatalogo/actualizarPrecios.ts — SCRUM-2185
//
// Cambia el precio y el coste de los productos que la persona ha MARCADO, y deshace la última actualización.
// Son los precios del cliente, así que:
//  · solo cambia lo que siga teniendo el «antes» que la persona vio, y solo al «después» que vio;
//  · el apunte va en la MISMA transacción (`recordAuditOrThrow`): sin apunte no hay cambio, y sin él no se podría
//    deshacer, porque el apunte es donde quedan los importes de antes;
//  · deshacer respeta lo que alguien haya cambiado después.
// Los presupuestos, las facturas y las plantillas guardan su propia copia del precio: aquí no se tocan.
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../../core/db/prisma';
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna';
import { recordAuditOrThrow, type AuditClient } from '../../audit.service';
import { mismosImportes, type Importes, type PrecioEs, type Propuesta } from './compararPrecios';
import { IMPORTE_MAXIMO } from './productos';

/** Cada bloque es una transacción con su apunte. Si uno falla, los anteriores quedan hechos, apuntados y contados. */
const POR_BLOQUE = 200;
const PLAZO = { maxWait: 10_000, timeout: 30_000 };

export type Quien = { merchantId: number; teamMemberId: number | null; ip: string | null };
export type Marcado = { id: number; antes: Importes; despues: Importes };
export type ResultadoActualizar = {
  /** Con qué se deshace. `null` si no ha cambiado nada. */
  lote: string | null;
  actualizados: number;
  noActualizados: { id: number; motivo: 'cambio_entre_medias' | 'error_al_guardar' }[];
};
export type ResultadoDeshacer =
  | { ok: true; devueltos: number; noDevueltos: number }
  | { ok: false; error: 'no_es_la_ultima' | 'ya_deshecha' | 'error_al_guardar' };

const objeto = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null;
const esImporte = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= IMPORTE_MAXIMO;

function importes(v: unknown): Importes | null {
  const o = objeto(v);
  if (!o || !esImporte(o.precio) || !(o.coste === null || esImporte(o.coste))) return null;
  return { precio: o.precio, coste: o.coste };
}

/** Lo que manda la pantalla (y lo que se lee del apunte), comprobado entero; `null` si algo no es lo que tiene que ser. */
export function leerMarcados(v: unknown): Marcado[] | null {
  if (!Array.isArray(v)) return null;
  const marcados: Marcado[] = [];
  for (const m of v) {
    const o = objeto(m);
    const antes = importes(o?.antes);
    const despues = importes(o?.despues);
    if (!o || typeof o.id !== 'number' || !cabeEnColumnaInt(o.id) || !antes || !despues) return null;
    marcados.push({ id: o.id, antes, despues });
  }
  return new Set(marcados.map((m) => m.id)).size === marcados.length ? marcados : null;
}

const enBase = (v: number | null): string | null => (v === null ? null : v.toFixed(2));

/** Pone `a` SOLO si el producto sigue teniendo `de`. La condición va en la propia escritura: no hay hueco entre medias. */
async function cambiarSiSigueIgual(tx: Prisma.TransactionClient, merchantId: number, id: number, de: Importes, a: Importes): Promise<boolean> {
  const r = await tx.product.updateMany({
    where: { id, merchantId, price: enBase(de.precio)!, cost: enBase(de.coste) },
    data: { price: enBase(a.precio)!, cost: enBase(a.coste) },
  });
  return r.count === 1;
}

const seguidos = <T>(xs: readonly T[], n: number): T[][] =>
  Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, (i + 1) * n));

export async function actualizarPrecios(
  quien: Quien, propuestas: readonly Propuesta[], marcados: readonly Marcado[], archivo: { huella: string; precioEs: PrecioEs | null },
): Promise<ResultadoActualizar> {
  const { merchantId } = quien;
  const deHoy = new Map(propuestas.map((p) => [p.id, p]));
  const noActualizados: ResultadoActualizar['noActualizados'] = [];
  const valen: Marcado[] = [];
  for (const m of marcados) {
    // Lo que sale HOY del archivo y del catálogo tiene que ser lo que la persona vio, antes y después.
    const p = deHoy.get(m.id);
    if (p && mismosImportes(p.antes, m.antes) && mismosImportes(p.despues, m.despues)) valen.push(m);
    else noActualizados.push({ id: m.id, motivo: 'cambio_entre_medias' });
  }
  valen.sort((a, b) => a.id - b.id); // siempre en el mismo orden: dos a la vez no se bloquean entre sí

  const lote = randomUUID();
  let actualizados = 0;
  const bloques = seguidos(valen, POR_BLOQUE);
  for (let i = 0; i < bloques.length; i++) {
    try {
      const hechos = await prisma.$transaction(async (tx) => {
        const cambios: Marcado[] = [];
        for (const { id, antes, despues } of bloques[i]) {
          if (await cambiarSiSigueIgual(tx, merchantId, id, antes, despues)) cambios.push({ id, antes, despues });
        }
        if (cambios.length > 0) {
          await recordAuditOrThrow({
            ...quien, action: 'precios_actualizados', entityType: 'product', meta: { ...archivo, lote, cambios },
          }, tx as unknown as AuditClient);
        }
        return new Set(cambios.map((c) => c.id));
      }, PLAZO);
      actualizados += hechos.size;
      for (const m of bloques[i]) if (!hechos.has(m.id)) noActualizados.push({ id: m.id, motivo: 'cambio_entre_medias' });
    } catch (e) {
      console.error(`[actualizar precios] bloque ${i + 1} de ${bloques.length}:`, (e as { code?: string })?.code ?? (e as Error)?.name ?? typeof e);
      for (const m of bloques.slice(i).flat()) noActualizados.push({ id: m.id, motivo: 'error_al_guardar' });
      break;
    }
  }
  return { lote: actualizados > 0 ? lote : null, actualizados, noActualizados };
}

/**
 * Vuelve a los importes de antes de la ÚLTIMA actualización del negocio. Un producto que ya no tiene lo que dejó la
 * actualización, alguien lo ha cambiado después: se queda como está y se cuenta. Si se corta a medias se puede repetir:
 * cada bloque deshecho deja su apunte y no se vuelve a tocar.
 */
export async function deshacerActualizacion(quien: Quien, lote: string): Promise<ResultadoDeshacer> {
  const { merchantId } = quien;
  const ultima = await prisma.auditLog.findFirst({
    where: { merchantId, action: 'precios_actualizados' }, orderBy: { id: 'desc' }, select: { meta: true },
  });
  if (objeto(ultima?.meta)?.lote !== lote) return { ok: false, error: 'no_es_la_ultima' };

  const delLote = (action: string) => prisma.auditLog.findMany({
    where: { merchantId, action, meta: { path: ['lote'], equals: lote } }, orderBy: { id: 'asc' }, select: { id: true, meta: true },
  });
  const hechos = new Set((await delLote('precios_deshechos')).map((a) => objeto(a.meta)?.apunte));
  const quedan = (await delLote('precios_actualizados')).filter((a) => !hechos.has(a.id));
  if (quedan.length === 0) return { ok: false, error: 'ya_deshecha' };

  let devueltos = 0;
  let noDevueltos = 0;
  for (const a of quedan) {
    const cambios = leerMarcados(objeto(a.meta)?.cambios);
    if (cambios === null) return { ok: false, error: 'error_al_guardar' };
    try {
      const n = await prisma.$transaction(async (tx) => {
        const vueltos: Marcado[] = [];
        for (const c of cambios) {
          if (await cambiarSiSigueIgual(tx, merchantId, c.id, c.despues, c.antes)) vueltos.push({ id: c.id, antes: c.despues, despues: c.antes });
        }
        await recordAuditOrThrow({
          ...quien, action: 'precios_deshechos', entityType: 'product', meta: { lote, apunte: a.id, cambios: vueltos },
        }, tx as unknown as AuditClient);
        return vueltos.length;
      }, PLAZO);
      devueltos += n;
      noDevueltos += cambios.length - n;
    } catch (e) {
      console.error('[deshacer precios]', (e as { code?: string })?.code ?? (e as Error)?.name ?? typeof e);
      return { ok: false, error: 'error_al_guardar' };
    }
  }
  return { ok: true, devueltos, noDevueltos };
}
