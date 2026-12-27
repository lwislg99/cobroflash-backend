// src/core/documentos/tamanoDelLogo.ts — SCRUM-1921 · EL TAMAÑO DEL LOGO EN LOS DOCUMENTOS.
//
// Un porcentaje de la caja que cada documento ya tenía. 100 es la de siempre y la sigue pintando el documento,
// con su línea de siempre: aquí sólo se pinta lo que no es 100. Sin dato, o con uno que no vale, es 100: así
// nada cambia de aspecto hasta que alguien mueve la barra.
//
// 🔴 LO YA CERRADO NO CAMBIA (regla 29). Cada elección se guarda con su fecha, y un documento
// emitido o firmado se pinta siempre con el tamaño que regía entonces. La factura, además, tiene su PDF fijo desde que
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

/**
 * SCRUM-1921d · EL TOPE DE ANCHO, en puntos: los 495 de la hoja menos el texto más largo que cada documento escribe a la
 * derecha y la separación. Lo mide `tests/scrum1921d-logo-ancho.test.mjs`.
 */
export const TOPE_DEL_LOGO = { presupuesto: 280, factura: 250, albaran: 225, parte: 320 } as const;

/**
 * SCRUM-1921d · DESDE CUÁNDO rige el tope. 🔴 Tiene que ser POSTERIOR al despliegue (regla 29): hasta esta hora todo se
 * pinta como antes, y lo que se emita o firme antes se queda así para siempre. Una vez servido, no se toca.
 */
export const LOGO_CON_TOPE_DESDE = new Date('2026-12-27T19:00:00.000Z');

/** Si un documento se pinta con el tope: manda cuándo se cerró; si sigue abierto, ahora. */
export function logoConTope(cerradoEl: Date | null | undefined, ahora: Date = new Date()): boolean {
  return (cerradoEl ?? ahora).getTime() >= LOGO_CON_TOPE_DESDE.getTime();
}

/** Lo que cada documento escribe a la derecha, a la altura del logo: [cuerpo, texto]. La primera línea va en negrita. */
export type CabeceraDerecha = ReadonlyArray<readonly [number, string]>;

/** Lo que hay guardado, leído. Lo que no sea un entero dentro de los límites es 100. */
export function leerTamanoDelLogo(v: unknown): number {
  return typeof v === 'number' && Number.isInteger(v) && v >= LOGO_TAMANO.minimo && v <= LOGO_TAMANO.maximo ? v : LOGO_TAMANO.normal;
}

/** Una elección: desde cuándo (ISO) rige qué tamaño. */
export type EleccionDelLogo = { desde: string; tamano: number };

/** Tope del historial. Sólo cuentan las elecciones con algún documento cerrado en medio: no se llega usando la barra. */
export const MAXIMO_DE_ELECCIONES = 100;

/** El historial guardado, de más antiguo a más nuevo. Lo que no se entienda se salta: nunca lanza. */
export function leerHistorialDelLogo(v: unknown): EleccionDelLogo[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((e): e is EleccionDelLogo => !!e && typeof e.desde === 'string' && !Number.isNaN(Date.parse(e.desde))
      && typeof e.tamano === 'number' && leerTamanoDelLogo(e.tamano) === e.tamano)
    .map((e) => ({ desde: e.desde, tamano: e.tamano }))
    .sort((a, b) => Date.parse(a.desde) - Date.parse(b.desde));
}

/**
 * El historial con una elección más. Si desde la última no se ha cerrado ningún documento (`usada` = false), esa
 * última no la necesita nadie y la nueva ocupa su sitio. Pasado el tope se va la más antigua.
 */
export function anotarTamanoDelLogo(historial: EleccionDelLogo[], tamano: number, ahora: Date, usada: boolean): EleccionDelLogo[] {
  const h = usada ? [...historial] : historial.slice(0, -1);
  if ((h.at(-1)?.tamano ?? LOGO_TAMANO.normal) !== tamano) h.push({ desde: ahora.toISOString(), tamano });
  return h.slice(-MAXIMO_DE_ELECCIONES);
}

/**
 * El tamaño con el que se pinta UN documento. `cerradoEl` es cuándo se emitió o se firmó, y manda el que regía ese
 * día; `null` si sigue abierto, y entonces manda lo elegido hoy. Sin historial, o antes de la primera elección, 100.
 */
export function tamanoDelLogoEnDocumento(
  negocio: { logoTamano?: number | null; logoTamanoHistorial?: unknown } | null | undefined,
  cerradoEl: Date | null | undefined,
): number {
  if (!cerradoEl) return leerTamanoDelLogo(negocio?.logoTamano);
  const cuando = cerradoEl.getTime();
  return leerHistorialDelLogo(negocio?.logoTamanoHistorial).filter((e) => Date.parse(e.desde) <= cuando).at(-1)?.tamano
    ?? LOGO_TAMANO.normal;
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
  nuevo?: { conTope?: boolean; tope: number; cabecera: CabeceraDerecha },
): { enNormal: boolean; hueco: number; xTexto: number } {
  const deSiempre = { hueco: logo ? HUECO_DEL_LOGO : 0, xTexto: x };
  const pct = leerTamanoDelLogo(tamano);
  if (logo && nuevo?.conTope) return pintarConTope(doc, logo, pct, caja[1], x, y, nuevo.tope, nuevo.cabecera);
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

/**
 * SCRUM-1921d · EL TAMAÑO SOBRE LO QUE SE VE AL 100. La línea de siempre lleva `height` y `fit`, y pdfkit con `height` no
 * mira `fit`: al 100 el logo mide siempre 40 pt de alto (44 en la factura) y lo que dé de ancho. De ahí salen los demás
 * tamaños, sin tapar nunca lo de la derecha: si al 100 ya lo tapaba, su 100 pasa a ser el tope.
 */
function pintarConTope(
  doc: PDFKit.PDFDocument, logo: Buffer, pct: number, altoNormal: number, x: number, y: number, tope: number, cabecera: CabeceraDerecha,
): { enNormal: boolean; hueco: number; xTexto: number } {
  try {
    exigirImagenLegible(logo);
    // Abrirla solo la lee y le da número. Se devuelve el número: si no, al 100 el PDF dejaría de salir idéntico.
    const lector = doc as unknown as { _imageCount: number; openImage(b: Buffer): { width: number; height: number; orientation?: number } };
    const numero = lector._imageCount;
    const img = lector.openImage(logo);
    lector._imageCount = numero;
    const proporcion = (img.orientation ?? 1) > 4 ? img.height / img.width : img.width / img.height; // una foto girada
    const anchoNormal = altoNormal * proporcion;
    const textos = cabecera.map(([cuerpo, t], i) => doc.font(i ? 'Helvetica' : 'Helvetica-Bold').fontSize(cuerpo).widthOfString(t));
    const tapaba = anchoNormal > doc.page.width - 2 * x - Math.max(...textos);
    if (pct === LOGO_TAMANO.normal && !tapaba) return { enNormal: true, hueco: HUECO_DEL_LOGO, xTexto: x };
    const al100 = tapaba ? Math.min(anchoNormal, tope) : anchoNormal;
    const ancho = Math.min((al100 * pct) / 100, Math.max(tope, al100));
    const alto = ancho / proporcion;
    doc.image(logo, x, y, { fit: [ancho, alto] });
    return { enNormal: false, hueco: Math.max(HUECO_DEL_LOGO, alto + AIRE), xTexto: x + ancho + SEPARACION };
  } catch { return { enNormal: false, hueco: HUECO_DEL_LOGO, xTexto: x }; } // el que no se puede leer no sale
}
