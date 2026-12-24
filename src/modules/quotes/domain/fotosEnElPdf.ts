// src/modules/quotes/domain/fotosEnElPdf.ts — SCRUM-1999 · ¿VAN LAS FOTOS EN EL PDF DE ESTE PRESUPUESTO?
//
// La marca es `Quote.docFields.fotos`, sin columna nueva. Apagada por defecto: ninguna foto llega al cliente
// sin que el profesional lo elija. Diseño en SCRUM-1999 c.24849; sí y textos, en c.24850.
import type { FotoDelPdf } from '../../invoicing/infra/pdf/hojaDeFotos';
import { imagenLegible } from '../../../core/imagenes/imagenLegible';

/** Entre todas. El servidor no puede reducirlas sin una dependencia nueva, así que lo que pasa se rechaza. */
const FOTOS_DEL_PDF_MAX_BYTES = 5 * 1024 * 1024;

export const MENSAJE_FOTOS_QUE_NO_VALEN = 'No se han podido añadir las fotos al PDF: alguna tiene un formato que no vale o pesan demasiado entre todas. Quítalas y súbelas otra vez.'; // APROBADO por el orquestador por delegación del fundador · 24-dic-2026 · SCRUM-1999 comentario 24850

const comoObjeto = (docFields: unknown): Record<string, unknown> | null =>
  docFields && typeof docFields === 'object' && !Array.isArray(docFields) ? (docFields as Record<string, unknown>) : null;

export function pideFotosEnElPdf(docFields: unknown): boolean {
  return comoObjeto(docFields)?.fotos === true;
}

/**
 * ¿Se ha puesto o quitado alguna vez? Mientras nadie la toque, el correo hace lo de siempre. Quitarla la deja
 * en `false` y no la borra: es lo que dice que en disco puede quedar un PDF con las fotos.
 */
export function seHaTocadoLaMarcaDeFotos(docFields: unknown): boolean {
  return typeof comoObjeto(docFields)?.fotos === 'boolean';
}

export function conLaMarcaDeFotos(docFields: unknown, fotos: boolean): Record<string, unknown> {
  return { ...comoObjeto(docFields), fotos };
}

/** Todas se pueden pintar y entre todas no pasan del tope. Cero fotos vale: aún no se ha subido ninguna. */
export function fotosValenParaElPdf(fotos: ReadonlyArray<{ data: Uint8Array | null }>): boolean {
  const total = fotos.reduce((s, f) => s + (f.data?.length ?? 0), 0);
  if (total > FOTOS_DEL_PDF_MAX_BYTES) return false;
  return fotos.every((f) => imagenLegible(f.data));
}

interface LectorDeFotos {
  attachment: {
    findMany(args: {
      where: { merchantId: number; entityType: 'quote'; entityId: number };
      select: { data: true; texto: true };
      orderBy: { createdAt: 'asc' };
    }): Promise<FotoDelPdf[]>;
  };
}

/** Las fotos que lleva el PDF de este presupuesto, en orden de subida. Sin la marca no se pregunta a la base. */
export async function fotosParaElPdf(
  db: LectorDeFotos,
  quote: { id: number; merchantId: number; docFields?: unknown },
): Promise<FotoDelPdf[]> {
  if (!pideFotosEnElPdf(quote.docFields)) return [];
  return db.attachment.findMany({
    where: { merchantId: quote.merchantId, entityType: 'quote', entityId: quote.id },
    select: { data: true, texto: true },
    orderBy: { createdAt: 'asc' },
  });
}
