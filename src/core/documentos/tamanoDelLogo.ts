// src/core/documentos/tamanoDelLogo.ts — SCRUM-1921 · EL TAMAÑO DEL LOGO EN LOS DOCUMENTOS.
//
// Tres medidas: `pequeno`, `normal` y `grande`. «Normal» es la caja que cada documento ya tenía y la sigue
// pintando él, con su línea de siempre: aquí sólo viven las otras dos. Sin dato, o con uno que no se conoce,
// es «normal»: así nada cambia de aspecto hasta que alguien elige.
//
// 🔴 LO YA CERRADO NO CAMBIA (regla 29). El tamaño se guarda con la fecha en que se eligió, y un documento
// emitido o firmado ANTES de esa fecha se pinta en «normal». La factura, además, tiene su PDF fijo desde que
// se emite (SCRUM-665e y SCRUM-2117): esto cubre las que se emitieron antes de que el PDF quedara fijo.

import { exigirImagenLegible } from '../imagenes/imagenLegible';

export const TAMANOS_DEL_LOGO = ['pequeno', 'normal', 'grande'] as const;
export type TamanoDelLogo = (typeof TAMANOS_DEL_LOGO)[number];

/** Caja máxima [ancho, alto] en puntos. La del «normal» es de cada documento. */
export const CAJA_DEL_LOGO: Readonly<Record<Exclude<TamanoDelLogo, 'normal'>, readonly [number, number]>> = {
  pequeno: [76, 28],
  grande: [180, 70],
};
/** Lo que se avanza bajo el logo en los cuatro documentos: nunca menos, y con un logo alto, su alto más el aire. */
const HUECO_DEL_LOGO = 46;
const AIRE = 6;
const SEPARACION = 12;

/** Lo que hay guardado, leído. Lo desconocido es «normal». */
export function leerTamanoDelLogo(v: unknown): TamanoDelLogo {
  return (TAMANOS_DEL_LOGO as readonly unknown[]).includes(v) ? (v as TamanoDelLogo) : 'normal';
}

/**
 * El tamaño con el que se pinta UN documento. `cerradoEl` es cuándo se emitió o se firmó; `null` si sigue
 * abierto, y entonces manda lo elegido hoy.
 */
export function tamanoDelLogoEnDocumento(
  negocio: { logoTamano?: string | null; logoTamanoDesde?: Date | null } | null | undefined,
  cerradoEl: Date | null | undefined,
): TamanoDelLogo {
  const elegido = leerTamanoDelLogo(negocio?.logoTamano);
  if (!cerradoEl) return elegido;
  const desde = negocio?.logoTamanoDesde;
  return desde && desde.getTime() <= cerradoEl.getTime() ? elegido : 'normal';
}

/**
 * Pinta el logo si el tamaño elegido NO es «normal», sin deformarlo, y dice lo que ocupa: cuánto bajar y desde
 * qué x puede escribir la columna de la derecha. Con eso el texto se parte antes que montarse encima del logo.
 * Si es «normal» (`enNormal`), no pinta: lo hace el documento, con su línea de siempre.
 */
export function pintarLogoElegido(
  doc: PDFKit.PDFDocument,
  logo: Buffer | null | undefined,
  tamano: TamanoDelLogo | undefined,
  x: number,
  y: number,
): { enNormal: boolean; hueco: number; xTexto: number } {
  const deSiempre = { hueco: logo ? HUECO_DEL_LOGO : 0, xTexto: x };
  if (!logo || !tamano || tamano === 'normal') return { enNormal: true, ...deSiempre };
  try {
    exigirImagenLegible(logo); // SCRUM-2196
    const [w, h] = CAJA_DEL_LOGO[tamano];
    // `openImage` existe en pdfkit y no está en sus tipos.
    const img = (doc as unknown as { openImage(b: Buffer): { width: number; height: number } }).openImage(logo);
    const k = Math.min(w / img.width, h / img.height);
    doc.image(logo, x, y, { fit: [w, h] });
    return { enNormal: false, hueco: Math.max(HUECO_DEL_LOGO, img.height * k + AIRE), xTexto: x + img.width * k + SEPARACION };
  } catch { return { enNormal: false, ...deSiempre }; } // el que no se puede leer no sale, como en «normal»
}
