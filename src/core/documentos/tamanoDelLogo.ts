// src/core/documentos/tamanoDelLogo.ts — SCRUM-1921 · EL TAMAÑO DEL LOGO EN LOS DOCUMENTOS.
//
// Un porcentaje de la caja que cada documento ya tenía. 100 es la de siempre y la sigue pintando el documento,
// con su línea de siempre: aquí sólo se pinta lo que no es 100. Sin dato, o con uno que no vale, es 100: así
// nada cambia de aspecto hasta que alguien mueve la barra.
//
// 🔴 LO YA CERRADO NO CAMBIA (regla 29). El tamaño se guarda con la fecha en que se eligió, y un documento
// emitido o firmado ANTES de esa fecha se pinta al 100. La factura, además, tiene su PDF fijo desde que
// se emite (SCRUM-665e y SCRUM-2117): esto cubre las que se emitieron antes de que el PDF quedara fijo.

import { exigirImagenLegible } from '../imagenes/imagenLegible';

/** De hasta dónde se puede mover. Al 150 % el logo mide 180 × 66 pt en la factura: más ancho tapa el título. */
export const LOGO_TAMANO = { minimo: 70, normal: 100, maximo: 150, paso: 5 } as const;

/** La caja de siempre [ancho, alto], en puntos: el `fit` de cada documento. */
export const CAJA_DEL_LOGO = { documento: [110, 40], factura: [120, 44] } as const;
/** Lo que se avanza bajo el logo en los cuatro documentos: nunca menos, y con un logo alto, su alto más el aire. */
const HUECO_DEL_LOGO = 46;
const AIRE = 6;
const SEPARACION = 12;

/** Lo que hay guardado, leído. Lo que no sea un entero dentro de los límites es 100. */
export function leerTamanoDelLogo(v: unknown): number {
  return typeof v === 'number' && Number.isInteger(v) && v >= LOGO_TAMANO.minimo && v <= LOGO_TAMANO.maximo ? v : LOGO_TAMANO.normal;
}

/**
 * El tamaño con el que se pinta UN documento. `cerradoEl` es cuándo se emitió o se firmó; `null` si sigue
 * abierto, y entonces manda lo elegido hoy.
 */
export function tamanoDelLogoEnDocumento(
  negocio: { logoTamano?: number | null; logoTamanoDesde?: Date | null } | null | undefined,
  cerradoEl: Date | null | undefined,
): number {
  const elegido = leerTamanoDelLogo(negocio?.logoTamano);
  if (!cerradoEl) return elegido;
  const desde = negocio?.logoTamanoDesde;
  return desde && desde.getTime() <= cerradoEl.getTime() ? elegido : LOGO_TAMANO.normal;
}

/**
 * Pinta el logo si el tamaño elegido NO es 100, sin deformarlo, y dice lo que ocupa: cuánto bajar y desde
 * qué x puede escribir la columna de la derecha. Con eso el texto se parte antes que montarse encima del logo.
 * Si es 100 (`enNormal`), no pinta: lo hace el documento, con su línea de siempre.
 */
export function pintarLogoElegido(
  doc: PDFKit.PDFDocument,
  logo: Buffer | null | undefined,
  tamano: number | undefined,
  caja: readonly [number, number],
  x: number,
  y: number,
): { enNormal: boolean; hueco: number; xTexto: number } {
  const deSiempre = { hueco: logo ? HUECO_DEL_LOGO : 0, xTexto: x };
  const pct = leerTamanoDelLogo(tamano);
  if (!logo || pct === LOGO_TAMANO.normal) return { enNormal: true, ...deSiempre };
  try {
    exigirImagenLegible(logo); // SCRUM-2196
    const [w, h] = [(caja[0] * pct) / 100, (caja[1] * pct) / 100];
    // `openImage` existe en pdfkit y no está en sus tipos.
    const img = (doc as unknown as { openImage(b: Buffer): { width: number; height: number } }).openImage(logo);
    const k = Math.min(w / img.width, h / img.height);
    doc.image(logo, x, y, { fit: [w, h] });
    return { enNormal: false, hueco: Math.max(HUECO_DEL_LOGO, img.height * k + AIRE), xTexto: x + img.width * k + SEPARACION };
  } catch { return { enNormal: false, ...deSiempre }; } // el que no se puede leer no sale, como al 100
}
