// src/modules/jobs/domain/albaranDeEsteParte.ts — SCRUM-1695 (S1, servidor)
//
// «HACER ALBARÁN CON ESTE PARTE»: la oficina elige UN parte y el albarán sale de ÉSE, no del último.
// Es la acción de la OFICINA (N5, «sólo oficina»); la precarga del último parte al crear desde la obra
// es SCRUM-1740 (`albaranDesdeParte.ts`) y aquí no se toca.
//
// PRECIOS (decisión del orquestador, SCRUM-1695 c.24035, delegación SCRUM-1656 c.21978; diseño D1):
//   · TODAS las líneas con precio e IVA → el albarán nace VALORADO, con los dos copiados;
//   · falta alguno → nace SIN_VALORAR y SIN NINGÚN precio. Nunca a medias, y el IVA jamás se inventa.
//
// ⛔ SIN TEXTO DE USUARIO (regla 39): motivos y errores viajan como CÓDIGO; los rótulos son del front.
// ⛔ NO ES UN ESTADO (Parte L): `sin_albaran | en_albaran` se DERIVA de `Albaran.parteId`, no se guarda.
import type { Prisma } from '@prisma/client';
import { validarLineas, type AlbaranLinea, type AlbaranModoValoracion } from './albaran.service';
import { lineasDelParteParaAlbaran, type PrecargaDelParte } from './albaranDesdeParte';
import { lineasSinValorar } from './parteTrabajo';

export type SituacionDelParte = 'sin_albaran' | 'en_albaran';
export type MotivoSinAlbaran = 'sin_trabajo' | 'sin_firmar' | 'facturado' | 'en_albaran';

export interface DatosDeAlbaranDelParte {
  situacionAlbaran: SituacionDelParte;
  puedeHacerAlbaran: { ok: boolean; motivo: MotivoSinAlbaran | null };
}

interface ParteQuePregunta { jobId: number | null; estado: string; invoiceId: number | null }

/**
 * LA REGLA, en un solo sitio: la leen las respuestas del parte y el alta del albarán. El primer motivo
 * que falla es el que se dice. Sin trabajo no hay albarán: `Albaran.jobId` es obligatorio (c.21536 b).
 */
export function datosDeAlbaranDelParte(parte: ParteQuePregunta, enAlbaran: boolean): DatosDeAlbaranDelParte {
  const situacionAlbaran: SituacionDelParte = enAlbaran ? 'en_albaran' : 'sin_albaran';
  const no = (motivo: MotivoSinAlbaran) => ({ situacionAlbaran, puedeHacerAlbaran: { ok: false, motivo } });
  if (parte.jobId == null) return no('sin_trabajo');
  if (parte.estado !== 'firmado') return no('sin_firmar');
  if (parte.invoiceId != null) return no('facturado');
  if (enAlbaran) return no('en_albaran');
  return { situacionAlbaran, puedeHacerAlbaran: { ok: true, motivo: null } };
}

/** El código de error del alta para cada motivo. `sin_trabajo` no llega: antes se para en `parte_de_otro_trabajo`. */
const ERROR_POR_MOTIVO: Record<MotivoSinAlbaran, string> = {
  sin_trabajo: 'parte_de_otro_trabajo',
  sin_firmar: 'parte_no_firmado',
  facturado: 'parte_ya_facturado',
  en_albaran: 'parte_ya_en_albaran',
};

/** El parte pedido no puede dar un albarán. La ruta lo traduce a su `status` y su código, sin texto. */
export class ParteNoDaAlbaranError extends Error {
  constructor(public readonly status: 404 | 409, public readonly codigo: string) {
    super(codigo);
    this.name = 'ParteNoDaAlbaranError';
  }
}

/** El modo y las líneas con las que nace el albarán de este parte. */
export function precargaDeEsteParte(
  parte: { id: number; numero: string; lineas: unknown },
): PrecargaDelParte & { modoValoracion: AlbaranModoValoracion } {
  const { lineas, omitidas, origen } = lineasDelParteParaAlbaran(parte.lineas);
  const comun = { parteId: parte.id, numero: parte.numero, omitidas };
  const todas = Array.isArray(parte.lineas) ? parte.lineas : [];
  if (lineas.length > 0 && !lineasSinValorar(todas)) {
    // Campo a campo, nunca un spread de la línea del parte (el motivo, en `albaranDesdeParte.ts`).
    const conPrecio: AlbaranLinea[] = lineas.map((l, i) => ({
      ...l, precioUnitario: origen[i].precioUnitario, tipoIva: origen[i].tipoIva,
    }));
    // El mismo validador que el alta. Si un precio no le vale, el albarán entero nace sin valorar.
    const v = validarLineas(conPrecio, 'VALORADO');
    if (v.ok) return { ...comun, lineas: v.lineas, modoValoracion: 'VALORADO' };
  }
  return { ...comun, lineas, modoValoracion: 'SIN_VALORAR' };
}

export interface ParteElegido { id: number; numero: string; jobId: number | null; estado: string; invoiceId: number | null; lineas: unknown; updatedAt: Date }

/**
 * El parte pedido, leído DENTRO de la transacción del alta. De otro negocio (regla 2) → 404; de otro
 * trabajo, o de ninguno → 409.
 *
 * No mira todavía si puede dar un albarán: eso va en `reclamarParteParaAlbaran`, DESPUÉS de la clave de
 * idempotencia, para que un reintento reciba su albarán y no un 409 por el que él mismo creó.
 */
export async function leerParteParaAlbaran(
  tx: Prisma.TransactionClient,
  args: { merchantId: number; jobId: number; parteId: number },
): Promise<ParteElegido> {
  const parte = await tx.parteTrabajo.findFirst({
    where: { id: args.parteId, merchantId: args.merchantId },
    select: { id: true, numero: true, jobId: true, estado: true, invoiceId: true, lineas: true, updatedAt: true },
  });
  if (!parte) throw new ParteNoDaAlbaranError(404, 'parte_not_found');
  if (parte.jobId !== args.jobId) throw new ParteNoDaAlbaranError(409, 'parte_de_otro_trabajo');
  return parte;
}

/**
 * Firmado, sin facturar y sin albarán, o `ParteNoDaAlbaranError`. Dos carreras, dos frenos:
 *   · otro alta del MISMO parte: quien llama ya tiene el cerrojo de serie del merchant, así que el segundo
 *     lee cuando el primero ha confirmado y ve su albarán;
 *   · una factura que reclama el parte A LA VEZ: el `updateMany` condicionado espera a su fila y, al
 *     soltarse, vuelve a evaluar el WHERE (como `facturaDesdeParte.ts`). Cero filas = ya está facturado.
 * Ese `updateMany` reescribe `updatedAt` con SU MISMO valor: bloquea la fila y no cambia nada del parte.
 */
export async function reclamarParteParaAlbaran(
  tx: Prisma.TransactionClient, merchantId: number, parte: ParteElegido,
): Promise<void> {
  const enAlbaran = (await partesEnAlbaran(tx, merchantId, [parte.id])).has(parte.id);
  const { motivo } = datosDeAlbaranDelParte(parte, enAlbaran).puedeHacerAlbaran;
  if (motivo) throw new ParteNoDaAlbaranError(409, ERROR_POR_MOTIVO[motivo]);
  const reclamado = await tx.parteTrabajo.updateMany({
    where: { id: parte.id, merchantId, estado: 'firmado', invoiceId: null },
    data: { updatedAt: parte.updatedAt },
  });
  if (reclamado.count !== 1) throw new ParteNoDaAlbaranError(409, ERROR_POR_MOTIVO.facturado);
}

/** Lo mínimo de un cliente de Prisma que necesita `partesEnAlbaran` (solo lee: vale con y sin transacción). */
export interface ClienteDeAlbaranes {
  albaran: { findMany(args: any): Promise<Array<{ parteId: number | null }>> };
}

/** De estos partes, cuáles tienen ya un albarán. Siempre por merchant (regla 2). */
export async function partesEnAlbaran(cliente: ClienteDeAlbaranes, merchantId: number, parteIds: number[]): Promise<Set<number>> {
  const filas = await cliente.albaran.findMany({
    where: { merchantId, parteId: { in: parteIds } },
    select: { parteId: true },
  });
  return new Set(filas.map((a) => a.parteId).filter((p): p is number => p != null));
}
