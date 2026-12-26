// src/modules/jobs/domain/albaranDesdeParte.ts — SCRUM-1740
//
// EL ALBARÁN QUE NACE DE UN TRABAJO CON PARTE FIRMADO TRAE LAS LÍNEAS DEL PARTE. Puro: sin BD.
//
// Forma decidida en SCRUM-1740 c.21982 (delegación general del fundador, SCRUM-1656 c.21978): al
// crear un albarán desde un trabajo cuyo ÚLTIMO parte está FIRMADO, el borrador nace PRE-CARGADO con
// las líneas de ese parte —concepto y cantidad, SIN precios: nace sin valorar, como hoy—. Las líneas
// son editables en el borrador (el PATCH de siempre). Sin parte firmado, todo como hoy (vacío).
// Nada se escribe en el parte; ningún esquema cambia; ningún texto nuevo.
//
// Quien lee el parte es el alta (`POST /admin/jobs/:id/albaranes`, `jobs.routes.ts`): el último por
// id, del merchant y del trabajo que la puerta por rol ya abrió. Aquí se decide qué se hace con él.
//
// 🔴 SIN PRECIOS, Y POR CONSTRUCCIÓN. La línea del albarán se ESCRIBE campo a campo (concepto,
// cantidad, unidad) y nunca se copia la del parte con un spread: el parte guarda los precios que pone
// la oficina (`precioUnitario`, `tipoIva`) y el albarán nace SIN_VALORAR, que los RECHAZA
// (`validarLineas`). Un spread los arrastraría en cuanto alguien añada un campo al parte.
//
// «ÚLTIMO PARTE» = el de id MAYOR del trabajo (el último que se creó), y precarga SÓLO si ESE está
// `firmado`. Si después de uno firmado hay otro en borrador, el último no está firmado → vacío.
// `facturado` no cuenta: la decisión dice FIRMADO, y precargar un parte ya facturado es el camino a
// cobrar dos veces lo mismo. (MI LECTURA de «último», contada a S2 al casar el contrato.)
import { validarLineas, type AlbaranLinea } from './albaran.service';

/** El tope de `validarLineas`: un albarán no lleva más. */
const MAX_LINEAS_ALBARAN = 200;

/**
 * Las líneas de un parte, traducidas a líneas de albarán SIN VALORAR.
 *
 * concepto = `descripcion` · cantidad = `unds` · unidad = '' (el parte no la tiene, y no se inventa).
 * Cada línea pasa por el MISMO validador que el alta (`validarLineas`, modo SIN_VALORAR): la que no
 * cabe en un albarán (unidades ≤ 0 o ilegibles, descripción vacía o de más de 300) se OMITE y se
 * CUENTA en `omitidas` —no rompe la precarga ni pasa en silencio—.
 */
export function lineasDelParteParaAlbaran(lineasParte: unknown): { lineas: AlbaranLinea[]; omitidas: number; origen: any[] } {
  if (!Array.isArray(lineasParte)) return { lineas: [], omitidas: 0, origen: [] };
  const lineas: AlbaranLinea[] = [];
  const origen: any[] = []; // SCRUM-1695 · la línea del parte de la que salió cada una (misma posición)
  let omitidas = 0;
  for (const l of lineasParte as any[]) {
    if (lineas.length >= MAX_LINEAS_ALBARAN) { omitidas++; continue; }
    const candidata = {
      concepto: typeof l?.descripcion === 'string' ? l.descripcion : '',
      cantidad: typeof l?.unds === 'number' ? l.unds : Number.NaN,
      unidad: '',
    };
    const v = validarLineas([candidata], 'SIN_VALORAR');
    if (v.ok) { lineas.push(v.lineas[0]); origen.push(l); }
    else omitidas++;
  }
  return { lineas, omitidas, origen };
}

/** Lo que el alta lee del último parte del trabajo (o `null` si no tiene ninguno). */
export interface UltimoParte {
  id: number;
  numero: string;
  estado: string;
  /**
   * SCRUM-1914 · «facturado» es esto no nulo (el parte facturado sigue `firmado`: B1, SCRUM-1780).
   * OBLIGATORIO a propósito: opcional, un lector que no lo pida compilaría y volvería a precargar
   * partes facturados — que es exactamente el defecto.
   */
  invoiceId: number | null;
  /**
   * SCRUM-1914 ④ · ¿alguno de los albaranes que SALIERON de este parte (`Albaran.parteId`) está facturado?
   * Por el libro de lo facturado (`convertir-en-factura`, también parcial) o por `Albaran.invoiceId` (la
   * recapitulativa). La factura sale del albarán y el parte no se entera: sin esto, precargaría otra vez.
   * Obligatorio por lo mismo que `invoiceId`. ⚠️ Solo ve los albaranes con `parteId`, que se escribe
   * desde SCRUM-1914: los anteriores no son detectables (protección completa solo hacia adelante).
   */
  albaranFacturado: boolean;
  lineas: unknown;
}

/** Lo mínimo de un cliente de Prisma que necesita `algunAlbaranDelParteFacturado`. */
export interface ClienteDeAlbaranesDelParte {
  albaran: { findMany(args: any): Promise<Array<{ id: number; invoiceId: number | null }>> };
  albaranLineaFacturada: { count(args: any): Promise<number> };
}

/**
 * SCRUM-1914 ④ · ¿alguno de los albaranes que salieron de este parte ya está facturado? Por las DOS
 * vías: la recapitulativa (`Albaran.invoiceId`) y el libro de lo facturado (`convertir-en-factura`,
 * también parcial). Siempre por merchant (regla 2). Vive aquí, y no en la ruta, para que la mitad
 * DETERMINISTA del test la mida con un cliente de mentira (con banco, el meta-guard salía ciego).
 */
export async function algunAlbaranDelParteFacturado(
  cliente: ClienteDeAlbaranesDelParte,
  args: { merchantId: number; parteId: number },
): Promise<boolean> {
  const albaranesDelParte = await cliente.albaran.findMany({
    where: { merchantId: args.merchantId, parteId: args.parteId },
    select: { id: true, invoiceId: true },
  });
  if (albaranesDelParte.length === 0) return false;
  if (albaranesDelParte.some((a) => a.invoiceId != null)) return true;
  const enElLibro = await cliente.albaranLineaFacturada.count({
    where: { merchantId: args.merchantId, albaranId: { in: albaranesDelParte.map((a) => a.id) } },
  });
  return enElLibro > 0;
}

/** Lo mínimo de un cliente de Prisma que necesita `partesYaFacturados`. */
export interface ClienteDePartes {
  parteTrabajo: { findMany(args: any): Promise<Array<{ id: number }>> };
}

/**
 * SCRUM-1986 · LA OTRA MITAD DE 1914 ④: de los partes de los que salieron estos albaranes, ¿cuáles
 * están YA facturados (`ParteTrabajo.invoiceId` no nulo; el parte facturado sigue `firmado`, B1)?
 * Sin esto, el albarán que salió de un parte se facturaba aunque el parte ya lo estuviera: medido en
 * banco el 8-dic-2026 por `convertir-en-factura`, `facturar-parcial` y `consolidar` (201 y una
 * segunda factura del mismo trabajo). Siempre por merchant (regla 2). Los `parteId` nulos (albarán
 * sin parte, o anterior a SCRUM-1914) no preguntan nada: protección solo hacia adelante, como 1914.
 */
export async function partesYaFacturados(
  cliente: ClienteDePartes,
  args: { merchantId: number; parteIds: ReadonlyArray<number | null | undefined> },
): Promise<Set<number>> {
  const ids = [...new Set(args.parteIds.filter((p): p is number => typeof p === 'number'))];
  if (ids.length === 0) return new Set();
  const facturados = await cliente.parteTrabajo.findMany({
    where: { merchantId: args.merchantId, id: { in: ids }, invoiceId: { not: null } },
    select: { id: true },
  });
  return new Set(facturados.map((p) => p.id));
}

/**
 * SCRUM-1986 · lo que se lanza dentro de la transacción cuando el parte del albarán se facturó después
 * de la primera comprobación: deshace la factura y su número. La ruta lo traduce a `albaran_ya_facturado`.
 */
export const PARTE_FACTURADO_EN_LA_TX = 'parte_facturado_en_la_tx';
/** Ídem, cuando lo que se facturó entre medias es el PROPIO albarán (recapitulativa o libro). */
export const ALBARAN_FACTURADO_EN_LA_TX = 'albaran_facturado_en_la_tx';

export interface PrecargaDelParte {
  parteId: number;
  numero: string;
  lineas: AlbaranLinea[];
  omitidas: number;
}

/** La precarga que sale del último parte del trabajo, o `null` si ese último no está firmado (o no hay). */
export function precargaDelParte(ultimo: UltimoParte | null): PrecargaDelParte | null {
  if (!ultimo || ultimo.estado !== 'firmado') return null;
  // 🔴 SCRUM-1914 · YA FACTURADO → no se precarga. El comentario de cabecera ya lo decía («`facturado`
  // no cuenta… es el camino a cobrar dos veces»), pero se miraba el ESTADO, y el parte facturado no
  // cambia de estado: lo que cambia es `invoiceId`. El alta ni lo leía. Vacío, como sin parte.
  if (ultimo.invoiceId != null) return null;
  // ④ La misma regla, «lo ya facturado no se precarga», cuando la factura salió de su albarán.
  if (ultimo.albaranFacturado) return null;
  const { lineas, omitidas } = lineasDelParteParaAlbaran(ultimo.lineas);
  return { parteId: ultimo.id, numero: ultimo.numero, lineas, omitidas };
}
