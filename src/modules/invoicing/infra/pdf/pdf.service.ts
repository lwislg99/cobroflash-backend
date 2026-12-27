// src/modules/invoicing/infra/pdf/pdf.service.ts
import path from 'path';
import fs from 'fs';
import axios from 'axios';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { invoicesDir } from '../../../../core/storage/dirs';
import { cantidadDeLinea, calcVatBreakdown } from '../../domain/vat.service'; // SCRUM-504: una sola cantidad · SCRUM-624e
import { getLocale } from '../../../../core/i18n/locales';
import { formatImporteEs, tipoEnPorcentaje, rotuloDeTipo, calcTotal } from '../../../../core/utils/utils'; // SCRUM-636: el sitio unico
import { nombreParaDocumento } from '../../../../core/documentos/nombreParaDocumento'; // SCRUM-577
import { partirConceptoYDescripcion } from './conceptoLinea'; // SCRUM-603 (DOC-13)
// SCRUM-656 (T7): CÓMO se presenta el IVA de un PRESUPUESTO y sus cláusulas de cierre. El cálculo sigue siendo `calcVatBreakdown`; estos módulos solo deciden qué se pinta.
import { capitulos as capitulosDelDominio } from '../../../quotes/domain/apartados'; // SCRUM-1807c · el recorrido cabecera → subpartidas (antes, SCRUM-1786f1 lo hacía aquí)
import { pieDePresupuesto, leerModoIva } from '../../../quotes/domain/presentacionIva';
import { clausulasParaDocumento } from '../../../quotes/domain/clausulas';
// SCRUM-688 · el número con su revisión lo forma el DOMINIO, no este documento.
import { numeroConRevision } from '../../../quotes/domain/revision';
import { zonaDelMerchant, diaNaturalEn } from '../../../../core/zonaDelMerchant'; // SCRUM-1470 · 1470c
import { exigirImagenLegible } from '../../../../core/imagenes/imagenLegible'; // SCRUM-2196
import { CAJA_DEL_LOGO, TOPE_DEL_LOGO, pintarLogoElegido } from '../../../../core/documentos/tamanoDelLogo'; // SCRUM-1921
import { pintarHojaDeFotos, type FotoDelPdf } from './hojaDeFotos'; // SCRUM-1999: solo el presupuesto
import { selloTemporal } from '../../domain/selloTemporal'; // SCRUM-1726 · pieza 1
// SCRUM-602 (DOC-12) · el resolvedor de los tres modos y el rótulo, del dominio: la maqueta no decide.
import { COPY_ISP_LEYENDA } from '../../domain/destinatarioIsp'; // SCRUM-1051g · P1
import { resolverDireccionObra, ROTULO_DIRECCION_OBRA_PDF, type ClienteConFacturacion } from '../../../../core/documentos/direccionObra';

/**
 * Un importe, con sus dos decimales. SCRUM-604 (DOC-14) · RESUELTO en SCRUM-636.
 *
 * ⚠️ ESTE BLOQUE DECÍA LO CONTRARIO Y SE REESCRIBE EN VEZ DE BORRARSE. Decía que `fmtImporte` y el
 * `fmt` de dentro de la factura «no se han unificado A PROPÓSITO», y declaraba —bien— que la misma
 * expresión estaba copiada en seis sitios más y que **no existía un formateador de dinero
 * compartido en `src/`**. Las dos cosas ya no son ciertas, y dejarlas escritas mandaría a quien las
 * lea a resolver un problema que ya está resuelto.
 *
 * Lo que pasó: SCRUM-604 dijo «la factura NO se toca» y `scrum604b` vigiló la divergencia, que era
 * lo que se podía hacer entonces. SCRUM-636 midió lo que aquello ocultaba — que
 * `toLocaleString('es-ES')` NO agrupa los enteros de cuatro cifras (CLDR), así que el documento
 * escribía `1000,00` y `12.345,67`, incoherente consigo mismo justo en la banda del importe
 * corriente de un trabajo— y el fundador decidió la convención española en LOS CINCO sitios.
 *
 * El sitio único es `formatImporteEs` (`core/utils/utils.ts`), el mismo algoritmo que SCRUM-436
 * fijó para el front: medido, 10/10 salidas idénticas sobre los valores de borde de SCRUM-625.
 */
/**
 * SCRUM-623 · El rótulo de la columna de BASES del desglose por tipo.
 *
 * La FORMA la decidió el fundador (una fila por tipo, con su base y su cuota); la PALABRA no
 * está escrita, y no me toca escribirla (regla 30). Sale con marcador A PROPÓSITO: es la única
 * forma de que nadie encienda por descuido un rótulo sin firmar en un documento fiscal.
 *
 * ⚠️ SE VE EN EL PDF. Sólo en facturas de MÁS DE UN TIPO, y hoy eso no llega a un cliente real:
 * `INVOICING_ES_ENABLED` está OFF para merchants ES (regla 24) y la demo lleva marca de agua.
 * Aun así, esto hay que apagarlo escribiendo la palabra, no dejándolo correr.
 */
export const MARCADOR_MICROCOPY_DESGLOSE = 'Base imponible por tipo';

/**
 * SCRUM-593 (DOC-03) · El título del bloque FINAL del documento.
 *
 * ✅ APROBADO por el fundador el 2-sep-2026: «Observaciones», literal y sin variantes, en los tres
 * documentos. **NO lleva marcador**: marcar texto firmado obligaría a refirmarlo.
 */
export const TITULO_OBSERVACIONES = 'Observaciones';

/**
 * SCRUM-593 (DOC-03) · EL BLOQUE DE CABECERA NO LLEVA RÓTULO. Decisión del fundador, 2-sep-2026.
 *
 * Aquí vivía un `MARCADOR_MICROCOPY_CABECERA_DOC` esperando a que se firmara un rótulo. Lo que se
 * firmó fue **que no hay rótulo**: en el documento se imprime sólo el texto del profesional. El
 * rótulo aprobado —«Añadir texto en el documento»— es del FORMULARIO, no del papel, y por eso vive
 * en `public/dashboard/js/textoDelDocumento.js` y no aquí.
 *
 * ⚠️ EL PDF QUEDA ASIMÉTRICO A PROPÓSITO: arriba, texto sin rótulo; abajo, «Observaciones» con el
 * suyo. Es lo pedido, no un descuido — queda registrado en `docs/master/SCRUM-593.md` para que
 * dentro de seis meses nadie lo lea como incoherencia y lo «arregle».
 */

/**
 * SCRUM-623 (enmienda) · EL NOMBRE DEL IMPUESTO ES UN DATO, NO UNA CONSTANTE DE LA MAQUETA.
 *
 * Canarias es mercado, y un profesional canario NO repercute IVA: repercute **IGIC**, con tipos
 * propios. En Ceuta y Melilla, **IPSI**. Si el nombre estuviera grabado en la forma del
 * desglose, abrirle la puerta después obligaría a rehacer el bloque de totales de un documento
 * ya emitido — caro, y con la regla 29 delante. Hoy sale gratis: se recibe por parámetro.
 *
 * 🔴 Y POR QUÉ ESTE VALOR NO SE RESUELVE AQUÍ, que es la parte que importa:
 *
 * Existe `locale.vatName` (`core/i18n/locales.ts`), que ya vale `IGV` en Perú y que el desglose
 * del PRESUPUESTO de este mismo fichero ya consume. **NO se reutiliza, y no es por capricho:
 * está indexado por PAÍS, y Canarias es `ES`.** Resolver el nombre desde el país le daría `IVA`
 * a un canario — o sea, una forma que PARECE neutral y no lo es, que es justo lo que no puede
 * pasar. Y medido: `Merchant` no tiene ningún campo de territorio fiscal; su única columna
 * geográfica es `country`. Con el dato de hoy, QUÉ IMPUESTO APLICA NO ES RESOLUBLE.
 *
 * Así que esto abre la puerta y no la cruza: la MAQUETA queda neutral y quien sepa el impuesto
 * lo pasa. Mientras nadie lo pase, el papel sale exactamente igual que hasta hoy.
 *
 * ⚠️ Este valor por defecto es el de la España peninsular y NO es una decisión fiscal: es lo
 * que el documento ya imprimía. El día que alguien resuelva el territorio, se pasa y ya está.
 */
export const NOMBRE_IMPUESTO_POR_DEFECTO = 'IVA';

export function fmtImporte(v: number): string {
  // SCRUM-636 · DELEGA en el sitio único del dinero. Lo que había aquí NO era una política: era un
  // artefacto de CLDR. `toLocaleString('es-ES')` no agrupa los enteros de CUATRO cifras, así que
  // este documento escribía `1000,00` y `12.345,67` — incoherente CONSIGO MISMO, y fallando justo
  // en la banda 1.000–9.999 €, que es el importe corriente de un trabajo. Medido en SCRUM-636.
  return formatImporteEs(v);
}

/**
 * 🔴 SCRUM-1446g · EN UNA F1, LA COLUMNA SIN IVA SUMA LA BASE: MÉTODO DEL MAYOR RESTO.
 * Decisión del fundador: SCRUM-1446 comentario 20945 (opción B de c.20944), con GO de la regla 40,
 * y comentario 20964 (1446h, Q1): vale para TODA F1 cuya columna no sume la base, haya tramos o no.
 *
 * Las líneas de un tramo guardan fracciones de céntimo (2,11 al 50 % es 1,055), cada una se
 * redondeaba al imprimirse y la base se redondea una vez: 1,06 + 1,67 = 2,73 sobre una base de
 * 2,72. Aquí, dentro de cada grupo del desglose (tipo y causa, los de `calcVatBreakdown`), todas
 * bajan al céntimo y los céntimos que faltan para su base van a las de mayor fracción. Desempate,
 * escrito aquí porque c.20944 no lo fija: el primero en orden de línea. Y un grupo que ya suma
 * como se imprimía no se toca: es el desempate «que respete el redondeo de hoy» de c.20944.
 *
 * Aceptado por el fundador en ese comentario: la línea que recibe el céntimo deja de coincidir
 * exacta con cantidad × precio impreso. ⛔ Sólo cambia lo IMPRESO: ni las líneas guardadas, ni la
 * base, la cuota o el total, ni el XML (regla 29).
 *
 * Devuelve el importe a imprimir por línea, o `null` si nada se mueve. Entra toda factura con algún
 * importe con fracción de céntimo: un tramo (2,11 al 50 %), un descuento por línea (3,33 con un
 * 10 % guarda 2,997) o un precio de tres decimales (la API admite cuatro, SCRUM-712). Sin ninguna
 * fracción, `null`: la columna sale como hasta hoy. Lo fija `tests/scrum1446e-la-columna-sin-iva.test.mjs`
 * (⑤ a ⑨).
 */
export function importesDeLaColumnaSinIva(
  lines: Array<{ qty: number; price: number; tax: number; causa?: string | null }>,
): number[] | null {
  const deTramo = lines.some((l) => {
    const c = (Number(l.price) || 0) * 100;
    return Math.abs(c - Math.round(c)) > 1e-6;
  });
  if (!deTramo) return null;
  const bases = lines.map((l) => cantidadDeLinea(l.qty) * (Number(l.price) || 0));
  // Los céntimos de lo que se IMPRIME («1.234,56» → 123456): se compara papel con papel, sin
  // una tercera forma de redondear en este fichero (`tests/scrum624-cuantos-sitios-calculan-dinero`).
  const impreso = (v: number) => Number(fmtImporte(v).replace(/[.,]/g, ''));
  const grupos = new Map<string, number[]>();
  lines.forEach((l, i) => {
    const clave = `${tipoEnPorcentaje(Number(l.tax) || 0)}|${l.causa ?? ''}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), i]);
  });
  const cents = bases.map(impreso);
  let movida = false;
  for (const idx of grupos.values()) {
    // `causa` al tipo de `VatLine` (sólo 'S2'; `null` → ausente). La base del grupo no depende de
    // ella: todas las líneas del grupo comparten la misma.
    const objetivo = impreso(calcVatBreakdown(idx.map((i) => ({
      ...lines[i], causa: lines[i].causa === 'S2' ? ('S2' as const) : undefined,
    }))).base);
    if (idx.reduce((a, i) => a + cents[i], 0) === objetivo) continue;
    const exactos = idx.map((i) => bases[i] * 100); // en céntimos, con su fracción
    const suelo = exactos.map((e) => Math.floor(e + 1e-6));
    // La fracción, a la millonésima de céntimo: dos 0,5 iguales empatan aunque el binario difiera.
    const restos = exactos.map((e, j) => Math.round((e - suelo[j]) * 1e6));
    const faltan = objetivo - suelo.reduce((a, s) => a + s, 0);
    if (faltan < 0 || faltan > idx.length) continue;
    const orden = idx.map((_, j) => j).sort((a, b) => restos[b] - restos[a] || a - b);
    const reciben = new Set(orden.slice(0, faltan));
    idx.forEach((i, j) => { cents[i] = suelo[j] + (reciben.has(j) ? 1 : 0); });
    movida = true;
  }
  return movida ? cents.map((c) => c / 100) : null;
}

/** Descarga el logo del merchant como Buffer para PDFKit.
 *  Acepta URL http/https o data URIs base64.
 *  Devuelve null si falla (no aborta la generación del PDF).
 *  Exportada (SCRUM-14): la reutiliza el PDF del albarán (albaranPdf.service). */
export async function loadLogoBuffer(logoUrl: string | null | undefined): Promise<Buffer | null> {
  if (!logoUrl) return null;
  try {
    if (logoUrl.startsWith('data:')) {
      const b64 = logoUrl.split(',')[1];
      if (!b64) return null;
      return Buffer.from(b64, 'base64');
    }
    if (logoUrl.startsWith('http')) {
      const resp = await axios.get(logoUrl, { responseType: 'arraybuffer', timeout: 5_000 });
      return Buffer.from(resp.data);
    }
    // Ruta local (empieza por /)
    if (logoUrl.startsWith('/')) {
      const filePath = path.join(process.cwd(), 'public', logoUrl);
      if (fs.existsSync(filePath)) return fs.readFileSync(filePath);
    }
  } catch {
    // logo no cargado — continuar sin él
  }
  return null;
}

// 🔴 SCRUM-734 · ESTE TIPO VIVE ANTES DE `generateInvoicePdf`, Y NO ES CAPRICHO DE ORDEN.
//
// El guard de SCRUM-603b —el que sostiene que una factura emitida no se toca— recorta «de
// `generateInvoicePdf` al siguiente `export` de nivel superior» y exige que ese trozo sea
// IDÉNTICO, byte a byte, al de la base de la rama.
// Puesto entre las dos funciones, este bloque caía DENTRO del recorte y ponía en rojo un guard de
// factura emitida por un cambio que no toca la factura. Aquí fuera, el recorte vuelve a medir
// exactamente lo que dice medir.
//
// Se movió el código, NO el guard: relajar la frontera de un guard que protege una factura ya
// emitida para que quepa un refactor de presupuestos sería pagar con la vigilancia equivocada.
/**
 * SCRUM-734 · TODO LO QUE UN PRESUPUESTO NECESITA PARA SER UN PDF, EN UN SOLO TIPO.
 *
 * Estaba escrito EN LÍNEA en la firma de `generateQuotePdf` y no se movía ni una letra al
 * sacarlo: es el mismo texto, con sus comentarios. Lo que cambia es que ahora TIENE NOMBRE, y
 * por eso se puede exigir desde fuera que alguien lo produzca ENTERO.
 *
 * De aquí cuelga `paramsDePresupuestoParaPdf`, que es el único sitio donde se decide qué lleva
 * el documento. Las tres puertas ya no arman el objeto: le piden el objeto a esa función.
 */
export type ParamsPdfPresupuesto = {
  quoteId: number;
  // A1.2: número visible por merchant (el fichero sigue nombrándose con el id
  // global para no romper pdfUrl existentes). Si falta, se muestra el id.
  quoteNumber?: number | null;
  // SCRUM-688 · LA REVISIÓN, COMO DATO PROPIO — y por eso `quoteNumber` sigue siendo `number`.
  //
  // El papel tenía que poder decir `#2004226.1`, y la salida fácil era ensanchar `quoteNumber` a
  // texto. Eso es lo que habría arrastrado a la FACTURA al cambio, porque un número que a veces
  // es texto deja de poder sumarse, ordenarse ni compararse en ningún sitio. Se pasa la revisión
  // aparte y el rótulo se compone abajo, dentro de `generateQuotePdf`.
  //
  // ⚠️ OPCIONAL AQUÍ, OBLIGATORIO PARA QUIEN CONSTRUYE LOS PARÁMETROS: `presupuestoParaPdf.ts`
  // deriva su tipo con `Completo<ParamsPdfPresupuesto>`, que quita el `?` de todas las claves. Así
  // que este campo no se puede olvidar en el constructor —no compila— y a la vez no rompe a nadie
  // que llame a este generador con un objeto de antes. La `?` es compatibilidad, no laxitud.
  revision?: number | null;
  merchant: {
    name: string | null;
    legalName?: string | null;
    taxId?: string | null;
    address?: string | null;
    whatsappPhone?: string | null;
    logoUrl?: string | null;
    logoTamano?: number; // SCRUM-1921 · % del de siempre; ausente = 100
    logoConTope?: boolean; // SCRUM-1921d · ausente = como antes del tope
  };
  customer: {
    name: string | null;
    phone?: string | null;
    email?: string | null;
    // A20.4: cliente empresa
    legalName?: string | null;
    taxId?: string | null;
  };
  // A20.4: qué datos del cliente se muestran (null/undefined = todos los presentes)
  // SCRUM-589 (CONT-18): `usarRazonSocial` NO es una casilla más — las otras cuatro dicen si un
  // campo se muestra; ésta dice CUÁL de los dos nombres del cliente sale. Ausente = como siempre.
  docFields?: { name?: boolean; phone?: boolean; taxId?: boolean; email?: boolean; usarRazonSocial?: boolean } | null;
  /**
   * SCRUM-594 (DOC-04) · el descuento GLOBAL del presupuesto, en euros.
   *
   * 🔴 SÓLO EN EL PRESUPUESTO. El PDF de FACTURA no lo recibe y no es un olvido: allí el total
   * se RECALCULA desde `lines` con un motor distinto del que alimenta el libro registro y
   * VeriFactu (SCRUM-624, abierto), así que meter descuentos en ese camino multiplicaría ese
   * defecto en vez de heredarlo. Aquí es seguro porque este documento imprime `params.total`,
   * el GUARDADO, y las filas del pie las decide el dominio.
   */
  discountGlobalAmount?: number | string | null;
  // SCRUM-593 (DOC-03) · los dos textos libres del documento. MULTILÍNEA: los saltos se respetan
  // (PDFKit los honra en `doc.text`), que es lo que exige SCRUM-655 (T6). Opcionales: sin ellos
  // el documento sale EXACTAMENTE como hasta hoy.
  docHeaderText?: string | null;
  docFooterText?: string | null;
  /**
   * SCRUM-602 (DOC-12) · LA DIRECCIÓN DE LA OBRA, en crudo. 🔴 LLEGAN LOS DATOS, NO LA
   * DECISIÓN: quién resuelve los tres modos es `resolverDireccionObra`, y se le llama UNA vez,
   * aquí dentro. Las tres puertas de este documento (crear, regenerar con firma, y el
   * `GET /admin/quotes/:id/pdf` que sirve el papel de verdad) sólo reenvían lo que tienen.
   *
   * El motivo está medido en este mismo fichero: `discountGlobalAmount` se pasa en DOS de las
   * tres puertas y no en la tercera, así que el mismo presupuesto sale con el pie del descuento
   * o sin él según por dónde se pida. Con la decisión aquí dentro, olvidarse de un dato deja el
   * bloque fuera —el suelo del albarán— en vez de imprimir una dirección distinta.
   *
   * Ausente = el documento sale EXACTAMENTE como salía.
   */
  direccionObra?: {
    modo: string | null;
    personalizada: string | null;
    cliente: ClienteConFacturacion | null;
  } | null;
  currency: string;
  total: string;
  lines: Array<{
    concept: string;
    qty: number;
    price: number;
    tax: number;
  }>;
  signatureData?: string | null;
  signedAt?: Date | null;
  // SCRUM-805 · el sobre sellado al firmar (`Quote.evidenciaFirma`). Opcional y nullable: los
  // presupuestos firmados ANTES de que esto existiera no lo tienen y su PDF sale como siempre.
  // ⚠️ `ip` y `ua` viven en el sobre pero NO se pintan nunca: son dato personal.
  evidencia?: {
    canal?: string | null;
    firmadoAt?: string | null;
    firmante?: string | null;
    contentHash?: string | null;
  } | null;
  country?: string | null;
  // SCRUM-647 · el NOMBRE del impuesto, igual que en la factura (SCRUM-623): un DATO, no una
  // constante de la maqueta. Sin él, el documento sale como hasta hoy.
  taxName?: string | null;
  // SCRUM-656 (T7) · CÓMO se presenta el IVA en ESTE presupuesto: `sumar` pinta el desglose,
  // `no_incluido` no pinta ninguna cuota y añade la leyenda. Ausente = como salía hasta hoy.
  modoIva?: string | null;
  // Las cláusulas de cierre del MERCHANT y las que este presupuesto excluye. El texto lo escribe
  // el profesional; aquí solo se pintan.
  clausulas?: Array<{ id: string; titulo: string; texto: string }> | null;
  clausulasExcluidas?: string[] | null;
  tiers?: Array<{ id: string; label: string; description?: string; lines: any[]; total: number; recommended?: boolean }> | null;
  /**
   * SCRUM-987 · LA LÍNEA DE VALIDEZ, YA COMPUESTA: «Válido hasta el 15 de octubre de 2026».
   *
   * 🔴 LLEGA EL TEXTO, NO LA DECISIÓN. Qué fecha es (la columna, o el respaldo de 30 días), en qué
   * zona se escribe y si el presupuesto YA FIRMADO la lleva o no lo decide `presupuestoParaPdf`, en
   * un solo sitio: aquí sólo se pinta. Con la decisión aquí dentro haría falta pasarle la zona del
   * merchant y el estado de la firma a un documento que no tiene por qué conocerlos.
   *
   * Ausente o `null` = el documento sale EXACTAMENTE como salía. Es lo que pasa con todo lo firmado.
   */
  validez?: string | null;
  /**
   * SCRUM-1470 · LA ZONA DEL NEGOCIO (`Merchant.timezone`, en crudo), para la fecha de la firma.
   *
   * La página pública de este mismo presupuesto dice «Ya aceptaste … el 03 de octubre» en la zona
   * del negocio desde SCRUM-633, y este papel decía «Firmado … el 02 de octubre» con el reloj del
   * proceso (Railway va en UTC): un presupuesto aceptado a las 00:30 se contradecía con su página.
   *
   * Ausente, `null` o una zona que `Intl` no conozca = UTC (`zonaDelMerchant`, decisión A del
   * fundador en SCRUM-643), que es lo que este papel ya imprimía en producción.
   */
  zona?: string | null;
  /** SCRUM-1999 · las fotos de la hoja aparte, ya leídas. Vacío o ausente = el papel sale como salía. */
  fotos?: FotoDelPdf[] | null;
};

/** SCRUM-1240d · literal FIRMADO por el fundador en SCRUM-1240 c.21776 (regla 39). Ni una palabra más. */
// ── SCRUM-1787w · LA TABLA DE LÍNEAS, COMPARTIDA por presupuesto y factura ─────────────────────
// Antes vivía dentro de `generateQuotePdf` (cerraba sobre su `doc`); la factura tenía otra, con otros
// rótulos y otra geometría (SCRUM-1787 c.22426 fila 8). Ahora las dos pintan la MISMA cabecera con las
// MISMAS columnas: una sola copia, para que no vuelvan a divergir. Rótulos firmados en c.22428 ④.
// El presupuesto no cambia: lo fija la huella de `tests/scrum1787w-pdf-factura-dibujo-del-presupuesto.test.mjs` ④.
const TABLA_DEL_DOCUMENTO = {
  X0: 50, W_CONCEPT: 240, X_QTY: 300, W_QTY: 40, X_PRICE: 350, W_PRICE: 70,
  X_VAT: 430, W_VAT: 40, X_TOTAL: 480, W_TOTAL: 80,
} as const;

function pintarCabeceraDeTabla(doc: PDFKit.PDFDocument, impuesto: string, rotuloImporte = 'IMPORTE') {
  const { X0, W_CONCEPT, X_QTY, W_QTY, X_PRICE, W_PRICE, X_VAT, W_VAT, X_TOTAL, W_TOTAL } = TABLA_DEL_DOCUMENTO;
  doc
    .fontSize(10)
    .text('Concepto', X0, doc.y, { width: W_CONCEPT })
    .text('Cant.', X_QTY, doc.y - 12, { width: W_QTY, align: 'right' })
    .text('Precio', X_PRICE, doc.y - 12, { width: W_PRICE, align: 'right' })
    .text(`${impuesto}%`, X_VAT, doc.y - 12, { width: W_VAT, align: 'right' })
    // SCRUM-1446f · la cabecera de la columna de cada línea, «IMPORTE»: literal firmado por el fundador
    // en SCRUM-1446 comentario 20939. La R1 y el justificante, con IVA, siguen rotulándola «TOTAL».
    .text(rotuloImporte, X_TOTAL, doc.y - 12, { width: W_TOTAL, align: 'right' });

  doc.moveDown(0.3);
  doc.moveTo(X0, doc.y).lineTo(560, doc.y).stroke();
  doc.moveDown(0.3);
}

const MENCION_CRITERIO_CAJA = 'Régimen especial del criterio de caja';

/**
 * SCRUM-1240d · ¿Lleva la factura la mención del criterio de caja? La MISMA condición que la clave
 * `07` del registro (c.21776): el valor CONGELADO es `true` (con NULL o false, no) y al menos un
 * tramo del desglose es `S1` —sin causa `S2` y a un tipo positivo, lo que `clasificarDetalleDesglose`
 * califica `S1`—. La inversión del sujeto pasivo queda fuera de la caja (LIVA 163 duodecies.Dos.d).
 *
 * ⚠️ No importa el builder a propósito: hacerlo metería este fichero en la población congelada de
 * `scrum523d` (camino de emisión). Que las dos decisiones no discrepen lo ata
 * `tests/scrum1240d-mencion-criterio-caja-pdf.test.mjs`, que compara las dos sobre las mismas líneas.
 */
function llevaMencionCriterioCaja(
  criterioCaja: boolean | null | undefined,
  lines: Array<{ qty: number; price: number; tax: number }>,
): boolean {
  if (criterioCaja !== true) return false;
  return calcVatBreakdown(lines).entries.some((e) => e.causa !== 'S2' && Number.isFinite(e.rate) && e.rate > 0);
}

export async function generateInvoicePdf(params: {
  number: string;
  // SCRUM-72: id para la URL del endpoint auth y merchantId para el nombre de fichero
  // (la serie es única POR merchant → sin el prefijo, dos merchants con "2026-CF-001"
  // se pisaban el PDF en disco).
  invoiceId: number;
  merchantId: number;
  // A2.4: datos del emisor completos (teléfono/email opcionales)
  merchant: { name: string; legalName?: string | null; taxId?: string | null; address?: string | null; logoUrl?: string | null; logoTamano?: number; logoConTope?: boolean; phone?: string | null; email?: string | null };
  // SCRUM-577 (CONT-04) · `legalName` ENTRA AQUÍ, y hasta hoy no estaba.
  //
  // 🔴 Medido antes de tocar: este tipo NO lo llevaba, así que **la factura sólo podía imprimir
  // `name`** — mientras el PDF de presupuesto sí prefería la denominación legal desde su
  // `legalName || name`. O sea, la asignación estaba al revés de lo que el ticket daba por hecho:
  // «la factura quiere la denominación legal».
  //
  // Opcional a propósito: quien no lo pase sigue funcionando exactamente igual que antes.
  customer: { name: string; legalName?: string | null; email?: string | null; phone?: string | null;
    // SCRUM-1787d (GO c.22303) · el NIF y la dirección del cliente, CONGELADOS en la factura: el
    // llamador pasa `direccionEnUnaLinea(direccionDeLaFactura(inv))`, nunca la ficha viva.
    taxId?: string | null }; customerAddress?: string | null;
  currency: string;
  total: string;
  qrData: string;
  vfHash?: string | null;
  createdAt?: Date | null;
  lines?: Array<{ concept: string; qty: number; price: number; tax: number }> | null;
  type?: string | null;            // 'F1' (default) | 'R1' rectificativa | 'JUST' justificante (V0-0)
  rectifiesNumber?: string | null; // nº de la factura original (solo R1)
  watermark?: string | null;       // texto diagonal en cada página (demo: "DEMO — no válida fiscalmente")
  stageLabel?: string | null;      // SCRUM-33: etiqueta del tramo (SCRUM-27), null en presets — se omite si no hay
  // SCRUM-623 (enmienda) · el NOMBRE del impuesto que se repercute: `IVA`, `IGIC` (Canarias),
  // `IPSI` (Ceuta y Melilla), `IGV`… Viene de FUERA porque la maqueta no puede saberlo: ver
  // `NOMBRE_IMPUESTO_POR_DEFECTO`. Sin él, el documento sale exactamente como hasta hoy.
  taxName?: string | null;
  // SCRUM-1470c · LA ZONA DEL NEGOCIO (`Merchant.timezone`, en crudo), para la «Fecha:» de la factura.
  // Obligatoria a propósito: un llamador que no la pase no compila, en vez de imprimir otra vez la
  // víspera. `null` = sin zona declarada = UTC (`zonaDelMerchant`, decisión A del 2-sep).
  zona: string | null;
  // SCRUM-1240d · el criterio de caja CONGELADO al sellar (`Invoice.merchantCriterioCaja`,
  // SCRUM-1129e), nunca el `Merchant` vivo: este PDF se regenera, y una factura emitida no cambia
  // (regla 29). Obligatorio a propósito, como `zona`: un llamador que no lo pase no compila.
  // NULL = sin mención, que es con lo que se selló.
  merchantCriterioCaja: boolean | null;
  // SCRUM-1787l (c.22345 ②) · las Observaciones del presupuesto, CONGELADAS en la factura
  // (`Invoice.docFooterText`). Obligatorio a propósito, como `zona`: un llamador que no lo pase no
  // compila. NULL o vacío = no se pinta nada, y el documento sale como hasta hoy (SCRUM-665).
  docFooterText: string | null;
  // SCRUM-1787m (GO de regla 40, c.22338 ③) · el vencimiento y las formas de pago CONGELADOS en la
  // factura (`Invoice.dueDate` e `Invoice.payMethods`, SCRUM-1787i), nunca los del comercio ni los
  // del presupuesto: este PDF se regenera, y una factura emitida no cambia (regla 29). Obligatorios
  // a propósito, como `zona`: un llamador que no los pase no compila. NULL = no consta = no se pinta.
  dueDate: Date | null;
  payMethods: unknown;
}) {
  const fileName = `${params.merchantId}-${params.number}.pdf`; // SCRUM-72
  const outPath  = path.join(invoicesDir, fileName);
  const isVF     = !!params.vfHash;
  // V0-0: justificante de cobro — sin numeración de factura, sin QR, copy sin "factura"
  const isReceipt = params.type === 'JUST';
  const hasLines = Array.isArray(params.lines) && params.lines.length > 0;

  const [qrBuf, logoBuf] = await Promise.all([
    // SCRUM-1779d · `qrData` vacío = factura sin sello: no se dibuja QR (`qrDelDocumento`).
    isReceipt || !params.qrData ? Promise.resolve(null) : QRCode.toBuffer(params.qrData, { type: 'png', width: 200 }),
    loadLogoBuffer(params.merchant.logoUrl),
  ]);

  // A2.4: tokens de DESIGN.md adaptados a papel — neutros CÁLIDOS (nunca el
  // gris azulado de oficina) y el verde de marca como acento escaso.
  // SCRUM-1787w: INK, BORDER, BG y el verde BRAND se fueron con la banda, la cebra y los filetes; el
  // justificante sigue usando estos dos.
  const BODY   = '#3f4a45';
  const MUTED  = '#6b756f';

  const doc    = new PDFDocument({ size: 'A4', margin: 50 });
  const stream = fs.createWriteStream(outPath);
  doc.pipe(stream);

  // SCRUM-1787w · sin banda de marca arriba: el presupuesto no la tiene (c.22426 fila 1; firmado c.22428 ⑥).
  // Lo fija `tests/scrum1787w-pdf-factura-dibujo-del-presupuesto.test.mjs` ⑤.

  // Marca de agua diagonal (V0-0: facturas del merchant demo) — bajo el contenido,
  // en cada página del documento.
  function drawWatermark() {
    if (!params.watermark) return;
    const px = doc.x, py = doc.y;
    doc.save();
    doc.rotate(-35, { origin: [doc.page.width / 2, doc.page.height / 2] });
    doc.font('Helvetica-Bold').fontSize(42).fillColor('#dc2626').opacity(0.13)
      .text(params.watermark, 0, doc.page.height / 2 - 24, { width: doc.page.width, align: 'center' });
    doc.opacity(1);
    doc.restore();
    doc.fillColor('#000');
    doc.x = px; doc.y = py;
  }
  drawWatermark();
  doc.on('pageAdded', drawWatermark);

  const M   = 50;
  const W   = doc.page.width - M * 2;   // 495
  const PB  = doc.page.height - M;      // bottom boundary

  // SCRUM-636 · la copia de la FACTURA delega tambien. Era el mismo cuerpo que `fmtImporte`
  // —`scrum604b` lo vigilaba— y ahora los dos salen del sitio unico.
  function fmt(v: number) {
    return fmtImporte(v);
  }

  // SCRUM-1470c (GO del fundador, SCRUM-1470 c.20530: «Sí, el mismo día») · el MISMO día natural que
  // la `FechaExpedicionFactura` de su registro, que `verifactu.service` saca de `createdAt` en la zona
  // del negocio. Con `getDate()` salía del reloj del proceso (UTC en Railway): una factura de las
  // 00:30 de Madrid imprimía la víspera de su registro.
  function dateStr(d: Date | null | undefined) {
    if (!d) return '—';
    const [a, m, dia] = diaNaturalEn(d, zonaDelMerchant({ timezone: params.zona })).split('-');
    return `${dia}/${m}/${a}`;
  }

  // ── 1. CABECERA SUPERIOR ─────────────────────────────────────────────────
  const headerY = doc.y;

  // Título "FACTURA" / "FACTURA RECTIFICATIVA" / "JUSTIFICANTE DE COBRO" + Nº/Ref + Fecha
  const isRect = params.type === 'R1';
  const docTitle = isReceipt ? 'JUSTIFICANTE DE COBRO' : isRect ? 'FACTURA RECTIFICATIVA' : 'FACTURA';
  const docNumero = isReceipt ? `Ref. ${params.number}` : `Nº ${params.number}`;
  const docFecha = `Fecha: ${dateStr(params.createdAt)}`;

  // Logo a la izquierda (si existe). SCRUM-1921: si se eligió otro tamaño, lo pinta la línea de abajo.
  const deLogo = pintarLogoElegido(doc, logoBuf, params.merchant.logoTamano, CAJA_DEL_LOGO.factura, M, headerY,
    { conTope: params.merchant.logoConTope, tope: TOPE_DEL_LOGO.factura, cabecera: [[18, docTitle], [11, docNumero], [11, docFecha]] });
  if (logoBuf && deLogo.enNormal) {
    try {
      exigirImagenLegible(logoBuf);
      doc.image(logoBuf, M, headerY, { height: 44, fit: [120, 44] });
    } catch { /* logo inválido, ignorar */ }
  }

  // SCRUM-623 (enmienda) · una sola vez y desde fuera. Tres sitios de este documento lo usan;
  // tres copias volverían a divergir, y la que divergiera sería la que nadie mira.
  const impuesto = params.taxName || NOMBRE_IMPUESTO_POR_DEFECTO;
  // SCRUM-1787w · tamaños y tinta del presupuesto (`generateQuotePdf`: título 18 pt, número 11 pt).
  doc.fontSize(18).font('Helvetica-Bold')
    .fillColor(isRect ? '#dc2626' : '#0f172a')
    .text(docTitle, deLogo.xTexto, headerY, { width: M + W - deLogo.xTexto, align: 'right' });
  doc.fontSize(11).font('Helvetica').fillColor('#64748b')
    .text(docNumero, { align: 'right' });
  doc.text(docFecha, { align: 'right' });
  // SCRUM-1787m · «Vence el» (firmado, c.22325 ①) con el formato y la zona de la «Fecha:», y «Formas
  // de pago» con los literales firmados en c.22345 ① —los de la ficha—, una por cada forma congelada.
  // Sólo si constan: una factura sin ellos sale como salía. Una clave que no esté firmada no se pinta.
  // SCRUM-1787t (decisión c.22390 ③; GO regla 40 c.22408) · SOLO esta línea pasa a la fecha LARGA es-ES,
  // con las opciones COPIADAS de la página de pago (`payInvoice.routes.ts`, 1787q), que las tiene en línea
  // y no exporta: si una cambia, `tests/scrum1787t-pdf-vence-fecha-larga.test.mjs` ⑤ lo caza. La «Fecha:» no cambia.
  // SCRUM-1787x (decisión c.22431, dentro del GO c.22408) · el día sin cero a la izquierda: «5 de diciembre».
  const fechaLargaDeVencimiento = (d: Date) =>
    d.toLocaleDateString('es-ES', { timeZone: zonaDelMerchant({ timezone: params.zona }), day: 'numeric', month: 'long', year: 'numeric' });
  if (params.dueDate) doc.text(`Vence el ${fechaLargaDeVencimiento(params.dueDate)}`, { align: 'right' });
  const FORMAS_DE_PAGO_FIRMADAS = { card: 'Tarjeta', bizum: 'Bizum', transfer: 'Transferencia' } as const;
  const formasDePago = (Array.isArray(params.payMethods) ? params.payMethods : [])
    .map((f) => (typeof f === 'string' && Object.hasOwn(FORMAS_DE_PAGO_FIRMADAS, f) ? FORMAS_DE_PAGO_FIRMADAS[f as keyof typeof FORMAS_DE_PAGO_FIRMADAS] : null))
    .filter((f): f is NonNullable<typeof f> => f !== null);
  if (formasDePago.length) doc.text(`Formas de pago: ${formasDePago.join(', ')}`, { align: 'right' });
  if (isRect && params.rectifiesNumber) {
    doc.text(`Rectifica a la factura Nº ${params.rectifiesNumber}`, { align: 'right' });
  }
  // SCRUM-33: etiqueta del tramo (Anticipo/Hito 1/…), solo si existe (null en presets).
  if (params.stageLabel) {
    doc.text(params.stageLabel, { align: 'right' });
  }
  doc.fillColor('#000');

  // Avanzar por debajo del logo (si lo hay) o del texto
  // SCRUM-1787w · el avance del presupuesto bajo el logo (46) y su `moveDown(0.6)`, sin filete.
  doc.y = Math.max(doc.y, headerY + deLogo.hueco);
  doc.moveDown(0.6);

  // ── 2. EMISOR / CLIENTE — SCRUM-1787w: UNA columna, como el presupuesto ──────────────────
  // Rótulos firmados en SCRUM-1787 c.22428 (①②), las MISMAS cadenas que `generateQuotePdf`:
  // «Emisor: », «NIF: », «Cliente: », «NIF: », «Email: » y «Dirección: » (la de facturación CONGELADA,
  // `customerAddress`). Lo que la factura imprimía SIN rótulo (teléfono y correo del emisor, teléfono del
  // cliente) sigue sin rótulo: un rótulo más sería texto sin firma (regla 39).
  // SCRUM-1788a: en una sola columna el emisor ya no puede montarse sobre la tabla: todo va en flujo.
  const emisor = params.merchant.legalName || params.merchant.name;
  doc.fontSize(12).font('Helvetica').fillColor('#000').text(`Emisor: ${emisor}`, M, doc.y);
  if (params.merchant.taxId)  doc.text(`NIF: ${params.merchant.taxId}`);
  if (params.merchant.address) doc.text(params.merchant.address);
  if (params.merchant.phone)  doc.text(params.merchant.phone);
  if (params.merchant.email)  doc.text(params.merchant.email);
  doc.moveDown();

  // SCRUM-577: el nombre sale del SITIO UNICO, el mismo criterio que ya usaba el presupuesto.
  // 🔴 El respaldo es `params.customer.name` y no `'—'`: aqui `name` es OBLIGATORIO en el tipo,
  // asi que un cliente SIN legalName imprime EXACTAMENTE lo que imprimia antes. Ese es el
  // control que manda en un cambio del camino de emision.
  const nombreCliente = nombreParaDocumento(params.customer, params.customer.name);
  doc.text(`Cliente: ${nombreCliente}`);
  // SCRUM-1787d · `NIF` y `Dirección` (c.22303 ③). Vacíos → no se pintan. Orden del presupuesto.
  if (params.customer.taxId) doc.text(`NIF: ${params.customer.taxId}`);
  if (params.customer.phone) doc.text(params.customer.phone);
  if (params.customer.email) doc.text(`Email: ${params.customer.email}`);
  if (params.customerAddress) doc.text(`Dirección: ${params.customerAddress}`);
  doc.moveDown();

  // SCRUM-1787w · «Detalle de la factura:» (firmado c.22428 ③), como «Detalle del presupuesto:». En el
  // justificante NO: ese papel no dice nunca «factura» (V0-0).
  function rotuloDelDetalle() {
    if (isReceipt) return;
    doc.font('Helvetica').fontSize(12).fillColor('#000').text('Detalle de la factura:', M, doc.y);
    doc.moveDown(0.5);
  }

  // ── 3. TABLA DE LÍNEAS ────────────────────────────────────────────────────
  if (hasLines) {
    const lines = params.lines!;

    // SCRUM-1787w · las columnas del presupuesto (`TABLA_DEL_DOCUMENTO`), no unas propias.
    const { X0: XC, W_CONCEPT: WC, X_QTY: XQ, W_QTY: WQ, X_PRICE: XP, W_PRICE: WP, X_VAT: XIV, W_VAT: WIV, X_TOTAL: XT, W_TOTAL: WT } = TABLA_DEL_DOCUMENTO;
    rotuloDelDetalle();

    // 🔴 SCRUM-1446e · EN UNA FACTURA F1 LA COLUMNA DE CADA LÍNEA VA SIN IVA. Decisión del fundador:
    // SCRUM-1446 comentario 20917 (P1). Con IVA, cada línea se redondeaba por su cuenta y la columna
    // no sumaba lo que dice el pie (15,13 + 15,13 = 30,26 con TOTAL 30,25); sin IVA suma la «Base
    // imponible», y el IVA queda sólo en el desglose por tipo. Ningún importe guardado cambia.
    // La cabecera de esa columna, «IMPORTE», es literal firmado por el fundador en SCRUM-1446
    // comentario 20917. ⛔ La R1 y el justificante, como hasta hoy: con IVA y «TOTAL» (su pie
    // sigue sumando las líneas, SCRUM-624e). Lo fija `tests/scrum1446e-la-columna-sin-iva.test.mjs`.
    const columnaSinIva = (params.type ?? 'F1') === 'F1';
    // SCRUM-1446g · en una F1 por tramos, el céntimo que falta va a la línea de mayor resto.
    const repartida = columnaSinIva ? importesDeLaColumnaSinIva(lines) : null;

    // Cabecera tabla — SCRUM-1787w: la del presupuesto (c.22428 ④). La R1 y el justificante, «TOTAL».
    doc.font('Helvetica').fillColor('#000');
    pintarCabeceraDeTabla(doc, impuesto, columnaSinIva ? 'IMPORTE' : 'TOTAL');

    // Filas — SCRUM-1787w: el dibujo de las filas del presupuesto (c.22426 filas 9 y 10): concepto en
    // negrita 10 pt, descripción 9 pt, cifras 10 pt, sin cebra ni filete por fila. Copiado de
    // `generateQuotePdf` y NO compartido: allí el bucle cierra sobre `params` y los apartados (1786f1).
    // Las CIFRAS son las de la factura, como hasta hoy (las líneas netas y `importesDeLaColumnaSinIva`).
    lines.forEach((l, i) => {
      const qty    = cantidadDeLinea(l.qty); // SCRUM-504
      const price  = Number(l.price) || 0;
      const taxR   = Number(l.tax)   || 0;
      const lineTotal = repartida?.[i] ?? qty * price * (1 + (columnaSinIva ? 0 : taxR));

      // ── SCRUM-603 (DOC-13): el concepto y su DESCRIPCIÓN, separados ──────────────────
      // La descripción viaja dentro del concepto, detrás de un salto de línea (lo compone el
      // editor cuando el profesional marca «Incluir descripción en el PDF»). Hasta hoy esta
      // tabla imprimía el concepto ENTERO de una vez: la descripción salía —el salto se
      // respeta— pero con el MISMO tamaño y peso, así que no se leía como una descripción.
      // El PDF de presupuesto ya la separaba; la partición es ahora la MISMA función para los
      // dos (`conceptoLinea.ts`), no una segunda copia.
      const { titulo: cTitulo, descripcion: cDesc } = partirConceptoYDescripcion(l.concept);
      const tituloVisible = cTitulo || '—';

      // Calcular altura de fila ANTES de dibujar (regla del presupuesto). La descripción se mide
      // CON SU PROPIO tamaño: medirla con el del concepto dejaría la fila corta.
      doc.font('Helvetica-Bold').fontSize(10);
      const conceptH = doc.heightOfString(tituloVisible, { width: WC });
      doc.font('Helvetica').fontSize(9);
      const descH = cDesc ? doc.heightOfString(cDesc, { width: WC }) : 0;
      const rowH = Math.max(12, conceptH + (cDesc ? 2 : 0) + descH) + 6;

      // Salto de página ANTES de pintar, y en la página nueva el rótulo y la cabecera otra vez.
      if (doc.y + rowH > PB) {
        doc.addPage();
        rotuloDelDetalle();
        doc.font('Helvetica').fillColor('#000');
        pintarCabeceraDeTabla(doc, impuesto, columnaSinIva ? 'IMPORTE' : 'TOTAL');
      }

      const rowY = doc.y;
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#000')
        .text(tituloVisible, XC, rowY, { width: WC });
      if (cDesc) {
        doc.font('Helvetica').fontSize(9).fillColor('#444')
          .text(cDesc, XC, rowY + conceptH + 2, { width: WC });
      }
      // Columnas numéricas alineadas a la primera línea. La cantidad, como en el presupuesto («2»).
      doc.font('Helvetica').fontSize(10).fillColor('#000')
        .text(String(qty),     XQ,  rowY, { width: WQ,  align: 'right' })
        .text(fmt(price),      XP,  rowY, { width: WP,  align: 'right' })
        .text(taxR > 0 ? `${rotuloDeTipo(tipoEnPorcentaje(taxR))}%` : '—', XIV, rowY, { width: WIV, align: 'right' })
        .text(fmt(lineTotal),  XT,  rowY, { width: WT,  align: 'right' });

      doc.y = rowY + rowH;
    });

    doc.moveDown();

    // ── 4. TOTALES ────────────────────────────────────────────────────────
    // 🔴 SCRUM-624e · EN UNA FACTURA F1 EL BLOQUE LEE EL REGISTRO, NO LO RECALCULA.
    // Decisión del fundador: SCRUM-624 c.20775 (el arreglo A) y c.20817 («A solo en facturas
    // normales»). Base y cuota por tipo salen de `calcVatBreakdown`, el mismo cálculo que lleva el
    // XML de VeriFactu, y el TOTAL es el GUARDADO, el que ese XML declara como `ImporteTotal`. Así
    // el papel y el registro coinciden por construcción. A no elige convención de redondeo: imprime
    // la que ya tiene el registro (cuál gobierna es pregunta del asesor, SCRUM-1264 c.20774).
    // 🔴 SCRUM-624y · Y DESDE EL GO DE SCRUM-624 c.22137 («A en la R1»), TAMBIÉN EN LA R1. Desde
    // SCRUM-1763 la R1 guarda Σ(base + cuota) de `calcVatBreakdown` de sus líneas negadas, así que
    // su total guardado y este desglose cuadran por construcción. Antes iba por la rama de abajo y
    // su papel no cuadraba: la R1 de staging imprimía IVA 10 % −3,71 y TOTAL −84,35 (c.22119).
    // Lo fija `tests/scrum624y-pdf-r1-total-del-desglose.test.mjs`.
    // ⛔ El justificante sigue sumando aquí abajo, como hasta hoy (`tests/scrum624e-a-solo-en-f1.test.mjs`).
    const tipoDoc = params.type ?? 'F1';
    const leeElRegistro = tipoDoc === 'F1' || tipoDoc === 'R1';
    // Agrupar IVA por tipo
    type VatGroup = { base: number; vat: number };
    const vatMap: Record<string, VatGroup> = {};
    let subtotal = 0;
    let grandTotal = 0;
    // SCRUM-1051g · la base de las líneas S2 (inversión del sujeto pasivo) va en su PROPIA fila,
    // rotulada con P1 (firmado, c.21750), y no se funde con la fila de su tipo. `null` = no hay S2:
    // entonces el papel sale exactamente como antes.
    let baseIsp: number | null = null;
    if (leeElRegistro) {
      const desglose = calcVatBreakdown(lines);
      // Una fila por TIPO, como hasta hoy. SCRUM-1051g: las entradas S2 salen de aquí y van a la
      // fila de P1, abajo (GO de regla 40, c.21750 punto 2).
      desglose.entries.forEach((e) => {
        // SCRUM-624y: la fila de P1 sigue siendo sólo de la F1; en la R1 la base S2 va en la fila
        // de su tipo, como iba antes (ningún texto nuevo en el papel de la R1, regla 39).
        if (e.causa === 'S2' && tipoDoc === 'F1') { baseIsp = (baseIsp ?? 0) + e.base; return; }
        const key = `${rotuloDeTipo(e.rate)}%`;
        if (!vatMap[key]) vatMap[key] = { base: 0, vat: 0 };
        vatMap[key].base += e.base;
        vatMap[key].vat  += e.cuota;
      });
      subtotal = desglose.base;
      grandTotal = Number(params.total);
    } else {
      lines.forEach((l) => {
        const qty  = cantidadDeLinea(l.qty); // SCRUM-504
        const p    = Number(l.price) || 0;
        const t    = Number(l.tax)   || 0;
        const base = qty * p;
        subtotal += base;
        const key = `${rotuloDeTipo(tipoEnPorcentaje(t))}%`;
        if (!vatMap[key]) vatMap[key] = { base: 0, vat: 0 };
        vatMap[key].base += base;
        vatMap[key].vat  += base * t;
      });
      const totalVat = Object.values(vatMap).reduce((a, b) => a + b.vat, 0);
      grandTotal = subtotal + totalVat;
    }

    const totalsX = M + W / 2;
    const totalsW = W / 2;

    // SCRUM-1787w · los totales con el cuerpo del presupuesto (10 pt, tinta negra, sin filetes de color).
    // Se queda la geometría de dos columnas: la necesita el bloque «Base imponible por tipo» (NECESARIO,
    // c.22428 ⑤), que el presupuesto no tiene. «Suma de líneas» y «Descuento» no salen: la factura no
    // lleva descuento global (c.22428 ⑤: «solo con descuento global»).
    // Subtotal
    const ty0 = doc.y;
    doc.fontSize(10).font('Helvetica').fillColor('#000')
      .text('Base imponible:', totalsX, ty0, { width: totalsW * 0.6 })
      .text(fmt(subtotal) + ' ' + params.currency, totalsX + totalsW * 0.6, ty0, { width: totalsW * 0.4, align: 'right' });
    doc.moveDown(0.4);

    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🔴 SCRUM-623 · UNA FILA POR TIPO, CON SU BASE Y SU CUOTA.
    //
    // LO QUE PASABA, medido leyendo el TEXTO del PDF (instrumento de SCRUM-604):
    //
    //     Base imponible: 105,00   IVA 21%: 12,60   TOTAL: 117,60
    //
    // El total CUADRA y el cliente paga bien. Lo que no se puede es cuadrarlo DESDE EL PAPEL:
    // 105 × 21 % = 22,05, no 12,60. Faltan 9,45 € que el documento no explica, porque la
    // segunda base —45 € al 0 %— no aparecía por ninguna parte.
    //
    // ⚠️ Y EL ENUNCIADO EXACTO NO ES «imprime una sola fila». Medido, son DOS defectos:
    //   ① `if (g.vat === 0) return` SALTABA el tipo cuya cuota es cero (0 %, exento, suplido),
    //      así que su base desaparecía del papel aunque estuviera sumada en «Base imponible».
    //   ② Y aun con dos tipos que SÍ tienen cuota —21 % y 10 %— se imprimían dos cuotas y UNA
    //      sola base agregada: tampoco se sabe qué base va con qué tipo.
    // O sea que la propiedad que falla en TODOS los casos mixtos es: **las BASES no se
    // imprimen por tipo**. Es lo que arregla esto.
    //
    // ── DE DÓNDE SALEN LAS CIFRAS, Y POR QUÉ NO DE `calcVatBreakdown` ──────────────────
    // 🛑 Existe `calcVatBreakdown` (vat.service), que YA devuelve `{rate, base, cuota}` por tipo
    // y que alimenta el libro, el modelo 303 y el XML de VeriFactu. Lo natural sería consumirla
    // aquí y borrar este mapa. NO SE HACE, y no es pereza: MEDIDO sobre 4.006 combinaciones,
    // **cambiaría alguna cifra impresa en 547 de ellas** (un céntimo en la cuota y en el total),
    // porque aquella redondea base y cuota POR SEPARADO y ésta no redondea hasta `fmt`.
    // Cambiar una cifra de una factura no es este ticket. Queda escrito en docs/master/SCRUM-623.md.
    // (SCRUM-624e: desde el GO de SCRUM-624 c.20817, en la F1 SÍ se consume —ver arriba—; esto
    // sigue valiendo para el justificante; SCRUM-624y, c.22137: la R1 ya no va por aquí.)
    //
    // Así que las cifras salen del MISMO `vatMap` de arriba, que ya venía acumulando `base` por
    // tipo sin imprimirla nunca. **Ni una operación aritmética nueva.**
    //
    // ── UN SOLO TIPO: EXACTAMENTE COMO HASTA HOY ──────────────────────────────────────
    // El desglose sólo aparece cuando hay MÁS DE UN TIPO. Con uno solo el papel ya era
    // reconstruible (base × tipo = cuota) y no había nada que arreglar; tocarlo sería mover algo
    // que estaba bien. Eso incluye la factura íntegramente al 0 %: sigue sin fila de IVA.
    //
    // ── Y POR QUÉ ESTA FORMA SIRVE A LAS DOS RESPUESTAS DE SCRUM-619 ──────────────────
    // Sigue abierta la pregunta a la asesoría de si el suplido va DENTRO de la base imponible
    // (hoy, como una base al 0 %) o FUERA (que es lo que dice `suplidos.ts`). Este bloque está
    // cerrado sobre TIPOS IMPOSITIVOS, no sobre la naturaleza de la línea:
    //   · si va DENTRO → el suplido ES la fila del 0 %, y «Base imponible» lo incluye;
    //   · si va FUERA  → esa fila desaparece de aquí y el suplido baja a una línea PROPIA fuera
    //     del bloque. La forma del bloque no cambia: tiene una fila menos.
    // 🔴 POR ESO LA FILA SE ROTULA POR SU TIPO Y NUNCA COMO «suplido». Si se etiquetara por la
    // naturaleza, la respuesta «FUERA» rompería la maqueta. Y además hoy el dato NO distingue un
    // suplido de una exención: los dos son una línea al 0 % (medido en SCRUM-619).
    // ═══════════════════════════════════════════════════════════════════════════════════
    const tiposDeIva = Object.entries(vatMap);

    if (tiposDeIva.length <= 1) {
      tiposDeIva.forEach(([rate, g]) => {
        if (g.vat === 0) return;
        const vy = doc.y;
        doc.text(`${impuesto} ${rate}:`, totalsX, vy, { width: totalsW * 0.6 })
          .text(fmt(g.vat) + ' ' + params.currency, totalsX + totalsW * 0.6, vy, { width: totalsW * 0.4, align: 'right' });
        doc.moveDown(0.4);
      });
    } else {
      // El rótulo de la columna de bases es TEXTO NUEVO y no me toca escribirlo (regla 30). Va
      // como marcador y UNA sola vez: la fila la describen el tipo y el importe, que son dato.
      doc.text(MARCADOR_MICROCOPY_DESGLOSE, totalsX, doc.y, { width: totalsW });
      doc.moveDown(0.3);

      // Orden descendente por tipo, igual que `calcVatBreakdown`, para que dos documentos con
      // las mismas líneas en distinto orden no salgan con las filas cambiadas de sitio.
      const wTipo = totalsW * 0.11;
      const wBase = totalsW * 0.32;
      const wRot  = totalsW * 0.21;
      const wCuota = totalsW * 0.32;
      [...tiposDeIva]
        .sort((a, b) => parseFloat(b[0].replace(',', '.')) - parseFloat(a[0].replace(',', '.')))
        .forEach(([rate, g]) => {
          const vy = doc.y;
          doc.text(rate, totalsX, vy, { width: wTipo })
            .text(fmt(g.base) + ' ' + params.currency, totalsX + wTipo, vy, { width: wBase, align: 'right' })
            .text(`${impuesto} ${rate}:`, totalsX + wTipo + wBase + 4, vy, { width: wRot })
            .text(fmt(g.vat) + ' ' + params.currency, totalsX + wTipo + wBase + 4 + wRot, vy, { width: wCuota, align: 'right' });
          doc.moveDown(0.4);
        });
    }

    // SCRUM-1051g · la fila S2, separada: P1 (la mención del ROF art. 6.1.m) y su base, sin cuota
    // (la autorrepercute el destinatario). Sólo si hay líneas S2 y sólo en la F1 (la que lee el
    // registro); la R1 y el justificante siguen como estaban.
    if (baseIsp !== null) {
      const iy = doc.y;
      doc.text(`${COPY_ISP_LEYENDA}:`, totalsX, iy, { width: totalsW * 0.6 })
        .text(fmt(baseIsp) + ' ' + params.currency, totalsX + totalsW * 0.6, iy, { width: totalsW * 0.4, align: 'right' });
      doc.moveDown(0.4);
    }

    // Total final — SCRUM-1787w: «Total factura:» (firmado c.22428 ⑤) a 12 pt como «Total presupuesto:»,
    // sin la regla verde. El justificante conserva su «TOTAL COBRADO:» (no es factura, V0-0).
    const tfY = doc.y;
    doc.fontSize(12).font('Helvetica').fillColor('#000')
      .text(isReceipt ? 'TOTAL COBRADO:' : 'Total factura:', totalsX, tfY, { width: totalsW * 0.6 })
      .text(fmt(grandTotal) + ' ' + params.currency, totalsX + totalsW * 0.6, tfY, { width: totalsW * 0.4, align: 'right' });
    doc.fillColor('#000');
    doc.moveDown(1.5);

  } else {
    // Fallback: sin líneas → solo el total
    doc.fontSize(14).font('Helvetica-Bold')
      .text(`Total: ${fmt(Number(params.total))} ${params.currency}`, { align: 'right' });
    doc.moveDown(1.5);
  }

  // ── 4bis. MENCIÓN DEL CRITERIO DE CAJA (SCRUM-1240d · ROF 6.1.p, RIVA 61 undecies) ──────
  // Literal FIRMADO en SCRUM-1240 c.21776 (regla 39), en su propia línea, debajo de los totales y
  // antes del bloque VERI*FACTU. Nunca en justificantes, que no son factura.
  if (!isReceipt && llevaMencionCriterioCaja(params.merchantCriterioCaja, params.lines ?? [])) {
    doc.fontSize(9).font('Helvetica').fillColor(BODY)
      .text(MENCION_CRITERIO_CAJA, M, doc.y, { width: W });
    doc.fillColor('#000').moveDown(0.8);
  }

  // ── 4ter. OBSERVACIONES (SCRUM-1787l · c.22345 ②) ───────────────────────────────────────────
  // El mismo bloque, rótulo y forma que el PDF del presupuesto (SCRUM-593, `generateQuotePdf`):
  // rótulo firmado `TITULO_OBSERVACIONES`, alineado a la izquierda y SOLO si hay texto. Las
  // emitidas antes del ALTER tienen NULL: al regenerarlas salen igual que hoy. Nunca en
  // justificantes, que no son factura.
  if (!isReceipt && params.docFooterText && String(params.docFooterText).trim() !== '') {
    doc.fontSize(10).font('Helvetica-Bold').fillColor('black')
      .text(TITULO_OBSERVACIONES, M, doc.y, { width: W, align: 'left' });
    doc.font('Helvetica')
      .text(String(params.docFooterText), M, doc.y, { width: W, align: 'left' });
    doc.fillColor('#000').moveDown(1);
  }

  // ── 5. VERIFACTU QR (nunca en justificantes — V0-0) ──────────────────────
  if (!isReceipt && qrBuf) {
    if (doc.y + 120 > PB) doc.addPage();

    const qrY   = doc.y;
    const qrSz  = 90;

    doc.image(qrBuf, M, qrY, { width: qrSz });

    const txX = M + qrSz + 14;
    const txW = W - qrSz - 14;

    if (isVF) {
      // Leyenda EXACTA exigida por el RRSIF para sistemas VERI*FACTU (auditoría S1-A)
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#166534')
        .text('Factura verificable en la sede electrónica de la AEAT', txX, qrY, { width: txW });
      doc.font('Helvetica').fontSize(8).fillColor('#555')
        .text('VERI*FACTU — escanea el QR para verificarla (RD 1007/2023).', txX, doc.y, { width: txW });
      const hashShort = params.vfHash!.slice(0, 32) + '…';
      doc.fontSize(7).fillColor('#888')
        .text(`Huella: ${hashShort}`, txX, doc.y + 2, { width: txW });
    } else {
      doc.fontSize(8).font('Helvetica').fillColor('#555')
        .text('Escanea el QR para validar la factura.', txX, qrY + 6, { width: txW });
    }

    doc.y = Math.max(doc.y, qrY + qrSz + 8);
    doc.fillColor('#000').moveDown(0.8);
  }

  // ── 6. FOOTER ────────────────────────────────────────────────────────────
  // SCRUM-1787w · como el presupuesto: `moveDown(1)` y sin filete.
  doc.moveDown(1);
  // x/width explícitos: los totales dejan el cursor en la media columna derecha
  if (isReceipt) {
    // A2.4: pie oficial del sprint doc — claro y con dignidad, jamás "factura"
    doc.fontSize(8.5).font('Helvetica-Bold').fillColor(BODY)
      .text('Justificante de cobro — este documento acredita el cobro recibido.', M, doc.y, { width: W, align: 'center' });
    doc.fontSize(7.5).font('Helvetica').fillColor(MUTED)
      .text('No constituye una factura. Generado con YaQu · yaqu.app', M, doc.y, { width: W, align: 'center' });
  } else {
    // SCRUM-1787w · el pie a 9 pt y con la tinta del presupuesto (c.22426 fila 19); el literal, el suyo.
    doc.fontSize(9).font('Helvetica').fillColor('#666')
      .text('Factura generada automáticamente por YaQu · yaqu.app', M, doc.y, { width: W, align: 'center' });
    if (isVF) {
      doc.text('Sistema de facturación verificable conforme al RD 1007/2023 (VeriFactu).', M, doc.y, { width: W, align: 'center' });
    }
  }

  doc.end();

  await new Promise<void>((resolve, reject) => {
    stream.on('finish', () => resolve());
    stream.on('error', reject);
  });

  // SCRUM-72: ya no es una URL pública. Se persiste en Invoice.pdfUrl la ruta del
  // endpoint AUTENTICADO, que es la que enlaza el dashboard (cookie de sesión).
  return { outPath, publicUrlPath: `/admin/invoices/${params.invoiceId}/pdf` };
}

/**
 * Generar PDF de PRESUPUESTO.
 * Usa el ID de quote para el nombre de fichero: QUOTE-<id>.pdf
 */
export async function generateQuotePdf(params: ParamsPdfPresupuesto) {
  // SCRUM-72: quoteId es el id GLOBAL (autoincrement) → ya único entre merchants, no hace
  // falta prefijo. El fichero vive en storage/invoices (fuera de public/), como la factura.
  const fileName = `QUOTE-${params.quoteId}.pdf`;
  const outPath = path.join(invoicesDir, fileName);

  const locale = getLocale(params.country);
  // ═══════════════════════════════════════════════════════════════════════════════════
  // SCRUM-647 · UN SOLO CRITERIO PARA EL NOMBRE DEL IMPUESTO, Y ES EL DE LA FACTURA.
  //
  // Este documento tenía LOS DOS A LA VEZ: la tabla de líneas con `IVA%` grabado y el bloque
  // de totales resolviéndolo por `locale.vatName`. El mismo papel, dos criterios — y es el que
  // más se envía: va por WhatsApp y es el primero que ve el cliente.
  //
  // 🔴 Y EL QUE SE VA ES `locale.vatName`, no el otro. Está indexado por PAÍS, y Canarias es
  // `ES`: un canario repercute IGIC y aquello le pondría «IVA». Dejarlo como respaldo dentro
  // del documento sería meter el defecto por la puerta de atrás.
  //
  // ⚠️ PERO NO SE BORRA SIN MÁS, y esto se midió antes de tocarlo: los tres llamantes SÍ pasan
  // `country`, y `locale.vatName` vale `IGV` en Perú. Quitarlo a secas habría hecho que un
  // presupuesto peruano dejara de decir IGV — una regresión en un mercado que el registro
  // declara. Así que la resolución por país NO desaparece: **se sube al llamante**, donde el
  // país ya está a la vista y donde SCRUM-646 la sustituirá el día que exista el territorio.
  // El documento deja de decidir; quien sabe, pasa.
  // ═══════════════════════════════════════════════════════════════════════════════════
  const impuesto = params.taxName || NOMBRE_IMPUESTO_POR_DEFECTO;
  // SCRUM-1302m · el modo se lee AQUÍ, antes de pintar el primer importe, y no en el pie: en
  // `no_incluido` todo importe del papel va SIN el impuesto —el de cada línea, el de cada opción
  // y el total—, porque la leyenda de abajo habla de todos. Lo cobrado no cambia: cambia lo que
  // este documento enseña, que es justo para lo que existe el modo.
  const modoDelDocumento = leerModoIva(params.modoIva).modo;
  const ivaFueraDelPapel = modoDelDocumento === 'no_incluido';
  const QUOTE_LABEL = locale.quote; // "Presupuesto" o "Cotización"

  // ═══════════════════════════════════════════════════════════════════════════════════
  // SCRUM-688 · EL NÚMERO QUE VE EL CLIENTE, CON SU REVISIÓN
  //
  // Antes esto era `params.quoteNumber ?? params.quoteId` a pelo, y el papel de una revisión
  // salía con el MISMO `#2004226` que el original. Medido el 16-sep-2026 generando los dos:
  // las dos hojas idénticas. El cliente recibía dos documentos que se llaman igual, que es
  // exactamente lo que las revisiones existen para evitar.
  //
  // 🔴 EL NÚMERO NO SE COMPONE AQUÍ: lo compone `numeroConRevision`, que es donde ya vivía.
  // Escribir `${base}.${revision}` en este fichero sería el segundo sitio que forma el mismo
  // número, y dos sitios que forman un número acaban formándolo distinto. La regla «sólo con
  // `revision > 0`» también es suya —devuelve el número pelado cuando no la hay—, así que el
  // original sigue siendo `#2004226` sin que este documento tenga que saber por qué.
  //
  // El respaldo al `quoteId` se conserva igual que estaba: un presupuesto sin número visible
  // sigue enseñando su id, y sobre un id NO se pinta revisión —no sería un número de documento
  // sino una clave interna con un sufijo pegado.
  // ═══════════════════════════════════════════════════════════════════════════════════
  const numeroVisible = params.quoteNumber == null
    ? String(params.quoteId)
    : numeroConRevision({ numero: String(params.quoteNumber), revision: Number(params.revision ?? 0) });

  const logoBuf = await loadLogoBuffer(params.merchant.logoUrl);

  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  const stream = fs.createWriteStream(outPath);
  doc.pipe(stream);

  // ── Cabecera: logo izquierda, título derecha ─────────────────────────────
  const M = 50;
  const W = doc.page.width - M * 2;
  const hY = doc.y;

  // SCRUM-1921 · con otro tamaño lo pinta esta línea; al 100, la de siempre.
  const deLogo = pintarLogoElegido(doc, logoBuf, params.merchant.logoTamano, CAJA_DEL_LOGO.documento, M, hY,
    { conTope: params.merchant.logoConTope, tope: TOPE_DEL_LOGO.presupuesto, cabecera: [[18, QUOTE_LABEL], [11, `${QUOTE_LABEL} #${numeroConRevision({ numero: String(params.quoteNumber ?? params.quoteId), revision: params.quoteNumber == null ? 0 : Number(params.revision ?? 0) })}`], [11, params.validez ?? '']] });
  if (logoBuf && deLogo.enNormal) {
    try { exigirImagenLegible(logoBuf); doc.image(logoBuf, M, hY, { height: 40, fit: [110, 40] }); }
    catch { /* logo inválido */ }
  }

  doc.fontSize(18).font('Helvetica-Bold').fillColor('#0f172a')
    .text(QUOTE_LABEL, deLogo.xTexto, hY, { width: M + W - deLogo.xTexto, align: 'right' });
  doc.fontSize(11).font('Helvetica').fillColor('#64748b')
    .text(`${QUOTE_LABEL} #${numeroVisible}`, { align: 'right' });
  // SCRUM-987 · «Válido hasta el …» debajo del número, con su mismo estilo. La frase llega COMPUESTA
  // (ver `validez` en `ParamsPdfPresupuesto`): sin ella —todo lo firmado— la cabecera no cambia.
  if (params.validez) doc.text(params.validez, { align: 'right' });
  doc.fillColor('#000');

  doc.x = M;
  doc.y = Math.max(doc.y, hY + deLogo.hueco);
  doc.moveDown(0.6);

  // Datos empresa / cliente (muy sencillos de momento)
  const merchantName =
    params.merchant.legalName || params.merchant.name || '—';
  doc.fontSize(12).text(`Emisor: ${merchantName}`);
  if (params.merchant.taxId) doc.text(`NIF: ${params.merchant.taxId}`);
  if (params.merchant.address) doc.text(params.merchant.address);
  // SCRUM-1785b · literal firmado (SCRUM-1785 c.22281): «WhatsApp de <nombre comercial>: <número>», con
  // el nombre COMERCIAL (`name`), no la razón social, que sigue en «Emisor:».
  // SCRUM-1785c · literal firmado (SCRUM-1785 c.22328): sin nombre comercial, «WhatsApp de <razón
  // social>: <número>». Sin ninguno de los dos, el rótulo de siempre, «WhatsApp <número>».
  const nombreComercial = String(params.merchant.name ?? '').trim();
  const nombreDelRotulo = nombreComercial || String(params.merchant.legalName ?? '').trim();
  if (params.merchant.whatsappPhone) {
    if (nombreDelRotulo) doc.text(`WhatsApp de ${nombreDelRotulo}: ${params.merchant.whatsappPhone}`);
    else doc.text(`WhatsApp ${params.merchant.whatsappPhone}`);
  }
  doc.moveDown();

  // A20.4: el pro elige qué datos del cliente van en el documento (docFields;
  // null = todos los presentes, comportamiento de siempre). Cliente empresa:
  // razón social manda sobre el nombre, y el NIF sale si se pide.
  const show = (k: 'name' | 'phone' | 'taxId' | 'email') =>
    !params.docFields || params.docFields[k] !== false;
  // SCRUM-577: misma regla, mismo sitio unico. El respaldo `'—'` se conserva: es lo que este
  // documento imprimia cuando no habia ninguno de los dos, y unificarlo cambiaria lo impreso.
  // SCRUM-589 · la elección del DOCUMENTO llega dentro del mismo `docFields` que ya decidía qué
  // campos salen. Se pasa TAL CUAL a la regla: aquí no se interpreta nada — si este fichero
  // mirara el booleano por su cuenta, habría dos sitios decidiendo el nombre.
  //
  // ⛔ `generateInvoicePdf` (más arriba) NO se toca: es camino de emisión y además la factura no
  // tiene `docFields`. Al no pasarle opciones, la regla le devuelve lo de siempre.
  const clientDisplay = nombreParaDocumento(params.customer, '—', params.docFields);
  if (show('name')) doc.text(`Cliente: ${clientDisplay}`);
  if (show('taxId') && params.customer.taxId) doc.text(`NIF: ${params.customer.taxId}`);
  if (show('phone') && params.customer.phone) doc.text(`Tel: ${params.customer.phone}`);
  if (show('email') && params.customer.email) doc.text(`Email: ${params.customer.email}`);

  // ── SCRUM-602 (DOC-12) · LA DIRECCIÓN DE LA OBRA ─────────────────────────────────────────
  // Va PEGADA al bloque del cliente y antes del `moveDown`, porque describe al mismo
  // interlocutor: dónde se hace el trabajo de quien acaba de nombrarse. El texto libre de
  // cabecera (SCRUM-593) sigue justo detrás, separado por su espacio.
  //
  // Se pinta SÓLO si hay texto. Un presupuesto sin modo —todos los anteriores a este ticket—
  // resuelve `null` y sale byte a byte como salía; un cliente sin dirección fiscal que eligió
  // «utilizar dirección de facturación» también, y eso es el suelo, no un fallo: una dirección
  // equivocada en un documento es peor que ninguna (SCRUM-300).
  //
  // 🔴 EL RÓTULO ES DATO DEL DOCUMENTO Y NO SE INVENTA AQUÍ: `ROTULO_DIRECCION_OBRA_PDF` vive
  // en el dominio, con las otras cuatro palabras de esta ranura.
  const direccionObra = resolverDireccionObra({
    modo: params.direccionObra?.modo,
    personalizada: params.direccionObra?.personalizada ?? null,
    cliente: params.direccionObra?.cliente ?? null,
  });
  if (direccionObra) doc.text(`${ROTULO_DIRECCION_OBRA_PDF}: ${direccionObra}`);

  doc.moveDown();

  // ── SCRUM-593 (DOC-03) · TEXTO LIBRE bajo la cabecera ─────────────────────────────────────
  // Va DESPUÉS de los datos del cliente y ANTES del detalle: es texto del documento, no de una
  // línea. Se pinta sólo si lo hay, para que un documento sin él salga byte a byte como siempre.
  if (params.docHeaderText && String(params.docHeaderText).trim() !== '') {
    // SIN RÓTULO (fundador, 2-sep-2026): sólo el texto. Se conserva `fontSize(10)` para que el
    // bloque tenga el mismo cuerpo que tenía, y `Helvetica` normal porque ya no hay título que
    // destacar.
    doc.fontSize(10).font('Helvetica').text(String(params.docHeaderText));
    doc.moveDown();
  }

  // ===== MODO TIERS: Good/Better/Best =====
  if (params.tiers && params.tiers.length > 0) {
    doc.fontSize(12).text('Opciones disponibles:', { underline: true });
    doc.moveDown(0.5);

    const tierW = 155;
    const tierGap = 10;
    const startX = 50;
    // SCRUM-1442c (2º GO, c.21717) · las tarjetas arrancan TODAS a la misma altura. Antes cada una
    // leía `doc.y`, que la anterior había dejado en su total: salían en escalera.
    const yTarjetas = doc.y;
    let yFinTarjetas = yTarjetas;

    params.tiers.forEach((tier, idx) => {
      const x = startX + idx * (tierW + tierGap);
      const yStart = yTarjetas;

      // Caja del tier
      doc.rect(x, yStart, tierW, 14).fill(tier.recommended ? '#22c55e' : '#f3f4f6');
      doc.fillColor(tier.recommended ? '#ffffff' : '#374151')
        .fontSize(9).font('Helvetica-Bold');
      if (tier.recommended) {
        // La ★ (U+2605) no existe en WinAnsi, la codificación de Helvetica: PDFKit la partía en
        // «&» + 0x05. Se DIBUJA, centrada con la etiqueta, como un polígono de diez puntas.
        const lado = 7;
        const hueco = 3;
        const ancho = Math.min(doc.widthOfString(tier.label) + 1, tierW - 8 - hueco - lado);
        const x0 = x + 4 + (tierW - 8 - ancho - hueco - lado) / 2;
        doc.text(tier.label, x0, yStart + 3, { width: ancho, align: 'center' });
        const cx = x0 + ancho + hueco + lado / 2;
        const cy = yStart + 7;
        const puntas: Array<[number, number]> = [];
        for (let k = 0; k < 10; k++) {
          const r = k % 2 === 0 ? lado / 2 : lado * 0.19;
          const a = -Math.PI / 2 + (k * Math.PI) / 5;
          puntas.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
        }
        doc.polygon(...puntas).fill('#ffffff');
      } else {
        doc.text(tier.label, x + 4, yStart + 3, { width: tierW - 8, align: 'center' });
      }

      doc.fillColor('black').font('Helvetica').fontSize(8);
      let lineY = yStart + 18;
      if (tier.description) {
        doc.text(tier.description, x + 4, lineY, { width: tierW - 8 });
        lineY += 12;
      }
      tier.lines.forEach((l: any) => {
        // SCRUM-1442c · una cabecera de apartado (SCRUM-655) llega sin `qty` ni `price`: pinta su
        // concepto y el importe vacío, la vía decidida el 18-oct-2026 que ya aplica la página
        // pública (1442b). Antes salía «Fase 1 × undefined» y «NaN EUR».
        // SCRUM-1737 · el importe de línea va SIN IVA, como en la tabla principal y en la página
        // pública; el IVA sale solo al final, en el total de la opción. Decisión de Javier
        // (16-nov-2026): «sin IVA como está, solo al final». Antes sumaba `l.tax` en `sumar`.
        const importe = l.qty * l.price;
        const conImporte = Number.isFinite(importe);
        const text = conImporte ? `${l.concept} × ${l.qty}` : String(l.concept ?? '');
        doc.text(text, x + 4, lineY, { width: tierW - 8 });
        lineY += 10;
        if (conImporte) doc.text(`${fmtImporte(importe)} ${params.currency}`, x + 4, lineY, { width: tierW - 8, align: 'right' });
        lineY += 12;
      });

      // Total del tier
      doc.rect(x, lineY, tierW, 14).fill(tier.recommended ? '#dcfce7' : '#e5e7eb');
      doc.fillColor('#111827').font('Helvetica-Bold').fontSize(9)
        .text(`Total: ${fmtImporte(ivaFueraDelPapel ? Number(tier.total) - ivaDentroDelImporte(tier.lines) : tier.total)} ${params.currency}`, x + 4, lineY + 3, { width: tierW - 8, align: 'center' });
      yFinTarjetas = Math.max(yFinTarjetas, lineY + 14);

      doc.fillColor('black').font('Helvetica');
    });

    // Lo que sigue va debajo de la tarjeta MÁS ALTA y vuelve al margen izquierdo: `doc.x` se había
    // quedado en la última tarjeta y el pie se centraba en su columna.
    doc.x = startX;
    doc.y = yFinTarjetas;
    doc.moveDown(1);
    doc.fontSize(9).fillColor('#6b7280')
      .text('El cliente puede elegir la opción que mejor se adapte a sus necesidades.', { align: 'center' });
    doc.fillColor('black').moveDown(1);

  } else {
  // ===== MODO CLÁSICO: líneas normales =====
  doc.fontSize(12).text(`Detalle del ${locale.quoteVerb}:`);
  doc.moveDown(0.5);

 


 // --- helpers tabla (para no descuadrar con textos largos) ---
// SCRUM-1787w · la geometría es la de `TABLA_DEL_DOCUMENTO`, compartida con la factura.
const { X0, W_CONCEPT, X_QTY, W_QTY, X_PRICE, W_PRICE, X_VAT, W_VAT, X_TOTAL, W_TOTAL } = TABLA_DEL_DOCUMENTO;

const PAGE_BOTTOM = doc.page.height - doc.page.margins.bottom;

// Inserta "puntos de corte" en palabras MUY largas sin espacios (wwwwww...)
function softBreakLongTokens(input: string, chunk = 18) {
  if (!input) return '';
  // rompe tokens largos (secuencias sin espacios) insertando \u200B (zero-width space)
  return input.replace(/\S{25,}/g, (tok) => {
    const parts: string[] = [];
    for (let i = 0; i < tok.length; i += chunk) parts.push(tok.slice(i, i + chunk));
    return parts.join('\u200B');
  });
}

// SCRUM-1787w · la cabecera es la COMPARTIDA con la factura (`pintarCabeceraDeTabla`). Las cajas de
// opciones no se tocan.
function drawTableHeader() {
  pintarCabeceraDeTabla(doc, impuesto);
}

drawTableHeader();

// ── SCRUM-1786f1 · «Total del apartado» bajo cada apartado ────────────────────────────────────
// Literal FIRMADO por el fundador en SCRUM-1786 c.22269; lanzado en c.22329. Una cabecera de
// apartado es la línea que `lineasQueSuman` deja fuera (el criterio vive en `apartados.ts` y no se
// copia aquí); sus líneas son las que la siguen hasta la próxima cabecera. La cifra es la suma de la
// columna IMPORTE de esas líneas (sin IVA y sin el `dto` de línea, SCRUM-1446e), y sale de
// `calcVatBreakdown(...).base`: la MISMA primitiva y el mismo redondeo que la base del pie. Sin
// cabeceras no entra nunca aquí, y el papel sale como salía. SCRUM-1807c: el recorrido (qué líneas
// son de qué apartado) ya no vive aquí, sale de `capitulos()` en `apartados.ts`, compartido con el
// portal; el orden de pintado es el mismo y el PDF sale idéntico byte a byte (medido, SCRUM-1807.md).
function pintarTotalDelApartado(lineasDelApartado: typeof params.lines) {
  const importe = calcVatBreakdown(lineasDelApartado as any).base;
  const rowH = 18;
  if (doc.y + rowH > PAGE_BOTTOM) {
    doc.addPage();
    doc.font('Helvetica').fontSize(12).fillColor('black').text(`Detalle del ${locale.quoteVerb}:`);
    doc.moveDown(0.5);
    drawTableHeader();
  }
  const y = doc.y;
  doc.font('Helvetica-Bold').fontSize(10).fillColor('black')
    .text('Total del apartado', X_QTY, y, { width: X_VAT + W_VAT - X_QTY, align: 'right' })
    .text(fmtImporte(importe), X_TOTAL, y, { width: W_TOTAL, align: 'right' });
  doc.font('Helvetica');
  doc.y = y + rowH;
}

function pintarFila(l: (typeof params.lines)[number]) {
  // SCRUM-1446e · la columna de cada línea va SIN IVA, como en la factura (decisión del fundador:
  // SCRUM-1446 comentario 20917, P4). Antes sólo en `no_incluido`; ahora en los dos modos, y así
  // las líneas suman lo que el pie llama base. El Total sigue siendo el guardado.
  const lineTotal = l.qty * l.price;

  const concept = softBreakLongTokens(String(l.concept || '').trim());

  // SCRUM-603: la partición se COMPARTE con el bloque de la FACTURA. Aquí vivía LA copia
  // original; al llevarla también a la factura habría habido DOS, y dos listas que se
  // sincronizan a mano divergen (la familia de SCRUM-617/620/625/627).
  const { titulo: title, descripcion: desc } = partirConceptoYDescripcion(concept);

  const qty = String(l.qty ?? '');
  const price = Number.isFinite(l.price) ? fmtImporte(l.price) : '';
  // SCRUM-1762ag · el título de un apartado no cobra, pero llega con `tax: 0` (lo pone el esquema): sin importe, tampoco IVA.
  const vat = Number.isFinite(lineTotal) && Number.isFinite(l.tax) ? rotuloDeTipo(tipoEnPorcentaje(l.tax)) + '%' : '';
  const total = Number.isFinite(lineTotal) ? fmtImporte(lineTotal) : '';

  const y0 = doc.y;

  // 🔎 calcular alturas ANTES de dibujar
  doc.font('Helvetica-Bold').fontSize(10);
  const hTitle = doc.heightOfString(title, { width: W_CONCEPT });

  doc.font('Helvetica').fontSize(9);
  const hDesc = desc ? doc.heightOfString(desc, { width: W_CONCEPT }) : 0;

  const rowH = Math.max(12, hTitle + (desc ? 2 : 0) + hDesc) + 6;

  // ✅ salto de página ANTES de pintar
  if (y0 + rowH > PAGE_BOTTOM) {
    doc.addPage();
    doc.font('Helvetica').fontSize(12).fillColor('black').text(`Detalle del ${locale.quoteVerb}:`);
    doc.moveDown(0.5);
    drawTableHeader();
  }

  const y = doc.y; // nuevo y0 real tras posible addPage

  // ✅ pintar título + descripción (sin duplicar)
  doc.font('Helvetica-Bold').fontSize(10).fillColor('black')
    .text(title, X0, y, { width: W_CONCEPT });

  let yAfter = y + hTitle;

  if (desc) {
    yAfter += 2;
    doc.font('Helvetica').fontSize(9).fillColor('#444')
      .text(desc, X0, yAfter, { width: W_CONCEPT });
    doc.fillColor('black'); // reset
    yAfter += hDesc;
  }

  // columnas numéricas alineadas a la primera línea (y)
  doc.font('Helvetica').fontSize(10).fillColor('black')
    .text(qty, X_QTY, y, { width: W_QTY, align: 'right' })
    .text(price, X_PRICE, y, { width: W_PRICE, align: 'right' })
    .text(vat, X_VAT, y, { width: W_VAT, align: 'right' })
    .text(total, X_TOTAL, y, { width: W_TOTAL, align: 'right' });

  // avanzar el cursor al final de la fila
  doc.y = y + rowH;
}

// Cada capítulo: su cabecera (una fila más, con las celdas vacías), sus líneas y, si es un
// apartado, su «Total del apartado» debajo. Lo de antes de la primera cabecera no lleva total.
for (const { cabecera, lineas: delApartado } of capitulosDelDominio(params.lines)) {
  if (cabecera) pintarFila(cabecera);
  delApartado.forEach(pintarFila);
  if (cabecera) pintarTotalDelApartado(delApartado);
}


doc.moveDown();

  } // fin else modo clásico

// Total y footer (valores literales para evitar scope de else)
const CONTENT_X = 50;
const CONTENT_W = 510;

/**
 * ── DESGLOSE DEL PRESUPUESTO · SCRUM-604 (DOC-14) ────────────────────────────────────────
 *
 * Hasta hoy este documento imprimía UNA sola línea —«Total presupuesto: 117.60 EUR»— y nada
 * más: sin base imponible y sin cuota. El PDF de FACTURA sí las pinta desde su bloque
 * «4. TOTALES»; el de presupuesto no. Esto construye lo que faltaba.
 *
 * 🔴 LAS FILAS SON DATOS, NO DIBUJO, y es el requisito explícito del encargo: la maqueta tiene
 * que admitir una CUARTA fila sin rehacerse. Está la pregunta abierta de si el suplido va
 * DENTRO de la base imponible (como hoy) o FUERA, sumándose aparte — y esa segunda hipótesis
 * necesita una fila propia (`desgloseConSuplidos` ya devuelve el campo `suplidos`, «fuera de la
 * base, dentro del total»). Aquí NO se construye: falta su etiqueta, que es del fundador. Pero
 * añadirla el día que se decida es empujar una entrada a este array, no tocar el pintado.
 *
 * MICROCOPY · CERO TEXTO NUEVO (regla 30). Los tres rótulos salen de sitios ya aprobados:
 *   · «Base imponible:» — el MISMO literal del bloque de totales de la factura.
 *   · el del impuesto   — `params.taxName`, resuelto arriba (SCRUM-647). Antes salía de
 *     `locale.vatName`, que resuelve por PAÍS y por tanto miente en Canarias.
 *                         Es MÁS correcto que el de la factura, que lo lleva escrito a mano.
 *   · «Total <quoteVerb>:» — el rótulo que este documento YA imprimía. No se toca.
 *
 * ⚠️ HEREDA A PROPÓSITO EL DEFECTO ① DE LA FACTURA: las filas con cuota CERO no se pintan, así
 * que una base al 0 % (el caso del suplido) no aparece en el desglose. Se hace igual que la
 * factura porque el encargo dice «construye la forma de TRES conceptos que hay hoy», y
 * divergir aquí inventaría una segunda forma de documento. El defecto es de SCRUM-623 y ahora
 * está en los DOS documentos: cuando se arregle, hay que arreglarlo en los dos.
 *
 * ⚠️ EL TOTAL SIGUE SALIENDO DE `params.total` —el guardado—, no de la suma de las líneas. Es
 * el comportamiento que este documento ya tenía y no se cambia aquí (en la factura es al revés,
 * y eso es el defecto ② / SCRUM-624). Si el guardado y la suma se separasen, este bloque no
 * cuadraría a la vista; hoy no se ha visto separarse.
 */
const lineasParaDesglose = Array.isArray(params.lines) ? params.lines : [];
const filasDeTotales: Array<{ etiqueta: string; importe: number }> = [];
// SCRUM-656 (T7) · las filas y la leyenda las decide el DOMINIO, no la maqueta. El cálculo
// sigue siendo `calcVatBreakdown` —dentro de `pieDePresupuesto`— y aquí no se suma nada: esta
// función solo pinta lo que le den. Es lo que impide que «una funcioncita para el IVA del pie»
// se convierta en la tercera copia de la aritmética (la segunda fue `calcTierTotal`, SCRUM-655).
const pie = pieDePresupuesto({
  lineas: lineasParaDesglose as any,
  modo: modoDelDocumento,
  nombreImpuesto: impuesto,
  // SCRUM-594 (DOC-04) · el descuento global. Las filas nuevas —«Suma de líneas», «Descuento»,
  // «Descuento global»— las decide el DOMINIO, igual que las de IVA: aquí no se suma nada, se
  // empuja una entrada más al array. Es exactamente lo que SCRUM-604b dejó preparado.
  descuentoGlobal: params.discountGlobalAmount ?? null,
});
filasDeTotales.push(...pie.filas);

for (const fila of filasDeTotales) {
  doc.fontSize(10).text(
    `${fila.etiqueta} ${fmtImporte(fila.importe)} ${params.currency}`,
    CONTENT_X,
    doc.y,
    { width: CONTENT_W, align: 'right' },
  );
}

// Total (sin partirse raro)
//
// 🔴 SCRUM-1302m · EN `no_incluido`, EL TOTAL VA SIN EL IVA QUE EL GUARDADO LLEVA DENTRO. Sigue
// saliendo de `params.total` —el guardado manda, como dice el bloque de arriba—, y se le resta
// lo que `calcTotal` dice que es impuesto. Antes se pintaba el guardado a secas y la leyenda de
// debajo lo desmentía: «Total presupuesto: 121,00» · «IVA NO INCLUIDO», con 21,00 de IVA dentro.
const totalDelPapel = ivaFueraDelPapel
  ? Number(params.total) - ivaDentroDelImporte(params.lines, params.discountGlobalAmount ?? null)
  : Number(params.total);
doc.fontSize(12).text(
  `Total ${locale.quoteVerb}: ${fmtImporte(totalDelPapel)} ${params.currency}`,
  CONTENT_X,
  doc.y,
  { width: CONTENT_W, align: 'right' },
);

// 🔴 SCRUM-656 · LA LEYENDA DEL MODO «IVA NO INCLUIDO», bajo el total y solo en ese modo.
// No es decoración: en ese modo el documento NO afirma cuánto será el impuesto, así que sin la
// leyenda el cliente lee el total como el precio final. Es lo que dice su presupuesto real.
if (pie.leyenda) {
  doc.fontSize(10).fillColor('#444').text(
    pie.leyenda,
    CONTENT_X,
    doc.y,
    { width: CONTENT_W, align: 'right' },
  );
  doc.fillColor('black');
}

doc.moveDown(2);

// ── SCRUM-593 (DOC-03) · OBSERVACIONES ──────────────────────────────────────────────────────
// El bloque FINAL, tras los totales y antes de la firma. El rótulo está aprobado (2-sep-2026) y
// va sin marcador. Alineado a la izquierda a propósito: los totales van a la derecha, y un texto
// libre en esa columna se leería como parte de la suma.
if (params.docFooterText && String(params.docFooterText).trim() !== '') {
  doc.fontSize(10).font('Helvetica-Bold').fillColor('black')
    .text(TITULO_OBSERVACIONES, CONTENT_X, doc.y, { width: CONTENT_W, align: 'left' });
  doc.font('Helvetica')
    .text(String(params.docFooterText), CONTENT_X, doc.y, { width: CONTENT_W, align: 'left' });
  doc.moveDown(1);
}

// Sección firma digital (si existe)
if (params.signatureData) {
  try {
    const base64 = params.signatureData.replace(/^data:image\/\w+;base64,/, '');
    const imgBuffer = Buffer.from(base64, 'base64');
    // SCRUM-1470 · la MISMA forma que la página pública (SCRUM-633): `timeZone` explícito, y la
    // zona la resuelve `zonaDelMerchant`. Sin él, este día salía del reloj del proceso.
    const zonaDelNegocio = zonaDelMerchant({ timezone: params.zona });
    const signDate = params.signedAt
      ? params.signedAt.toLocaleDateString('es', { timeZone: zonaDelNegocio, day: '2-digit', month: 'long', year: 'numeric' })
      : new Date().toLocaleDateString('es', { timeZone: zonaDelNegocio, day: '2-digit', month: 'long', year: 'numeric' });

    // Salto de página si no cabe
    if (doc.y + 120 > doc.page.height - doc.page.margins.bottom) doc.addPage();

    doc.moveTo(CONTENT_X, doc.y).lineTo(560, doc.y).stroke();
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor('black').text('Firma del cliente:', CONTENT_X, doc.y);
    doc.moveDown(0.3);
    // SCRUM-1470b: con `y` explícito pdfkit NO baja el cursor tras la imagen, y `moveDown(5)` a
    // 10 pt Helvetica son 57,8 pt: la caja mide 70, así que el trazo pisaba «Firmado digitalmente
    // por». Se baja a la caja ENTERA (el pad, ≤470×190, siempre la llena de alto) y un hueco fijo:
    // el mismo número que el gemelo del albarán (SCRUM-1589, `albaranPdf.service.ts`).
    const arribaFirma = doc.y;
    exigirImagenLegible(imgBuffer); // SCRUM-2196
    doc.image(imgBuffer, CONTENT_X, doc.y, { width: 180, height: 70, fit: [180, 70] });
    doc.y = arribaFirma + 70 + 4;
    doc.fontSize(8).fillColor('#444')
      .text(`Firmado digitalmente por ${params.customer.name || 'el cliente'} el ${signDate}`, CONTENT_X, doc.y);
    doc.moveDown(0.5);
  } catch (e) {
    // Si la imagen falla, continuamos sin firma
  }
}

// ── SCRUM-805 · Certificado de evidencias (solo si hay firma SELLADA) ─────────────────
//
// Prueba QUIÉN firmó, CUÁNDO (hora peninsular, o la del servidor sin zona: SCRUM-1726), por qué CANAL y sobre qué CONTENIDO (hash
// SHA-256 canónico, no del PDF). ⚠️ NUNCA se imprime ip/ua (dato personal): quedan solo en la BD
// para requerimiento legal. La fuerza probatoria final la valora la autoridad competente.
//
// 🔴 LOS LITERALES SON LOS DEL ALBARÁN, COPIADOS BYTE A BYTE (SCRUM-68, aprobados). No se
// reescriben, no se acortan, no se les cambia la puntuación: un literal aprobado que se «mejora»
// al copiarlo es un literal nuevo, y eso necesitaría firma del fundador (regla 30). Los ata el
// guard de `tests/scrum805-que-firmo-el-cliente.test.mjs`, que los compara contra
// `albaranPdf.service.ts` LEYENDO EL FICHERO — no contra una copia escrita de memoria.
//
// ⛔ Y NO ES VERIFACTU: la huella fiscal es la de la FACTURA, y a ésa no se le añade nada. Aquí
// se certifica un documento NO FISCAL que el cliente firma, igual que el albarán (regla 24).
if (params.evidencia && params.evidencia.contentHash) {
  const ev = params.evidencia;
  if (doc.y + 120 > doc.page.height - doc.page.margins.bottom) doc.addPage();
  doc.moveDown(0.8);
  const boxY = doc.y;
  // `firmadoAt` viene del sobre, que es Json: si faltara, `new Date(undefined)` daría «Invalid
  // Date» impreso en el papel. Se cae al vacío y el resto del certificado se pinta igual — un
  // sello sin fecha es un hueco, no una razón para tirar la prueba de integridad.
  // SCRUM-1726 (pieza 1, firmada en SCRUM-1656 c.21724): con la zona peninsular, en ESA zona y
  // «(hora peninsular)»; sin ella, «(hora del servidor)» como antes. La regla vive en `selloTemporal`.
  const canalTxt = ev.canal === 'remoto' ? 'Firma remota (enlace por WhatsApp)' : 'Firma presencial (in situ)';
  const rows: Array<[string, string]> = [
    ['Firmante', ev.firmante || 'Cliente'],
    ['Sello temporal', selloTemporal(ev.firmadoAt, params.zona)],
    ['Canal', canalTxt],
    ['Integridad', `SHA-256: ${ev.contentHash}`],
  ];
  doc.fontSize(9).font('Helvetica-Bold').fillColor('black').text('Certificado de evidencias de la firma', CONTENT_X, boxY);
  doc.moveDown(0.3);
  for (const [k, v] of rows) {
    const y = doc.y;
    doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#666').text(k, CONTENT_X, y, { width: 90 });
    doc.fontSize(7.5).font('Helvetica').fillColor('#444').text(v, CONTENT_X + 92, y, { width: CONTENT_W - 92 });
    doc.moveDown(0.15);
  }
  doc.moveDown(0.2);
  doc.fontSize(6.5).font('Helvetica-Oblique').fillColor('#666').text(
    'El hash certifica la integridad del contenido firmado (no del archivo PDF). YaQu conserva ' +
    'evidencias técnicas adicionales asociadas a esta firma, disponibles a requerimiento legal. ' +
    'La valoración de su fuerza probatoria corresponde a la autoridad competente.',
    CONTENT_X, doc.y, { width: CONTENT_W },
  );
  doc.fillColor('#000').font('Helvetica');
  doc.moveDown(0.5);

  // El rótulo de no-fiscalidad, EXACTO como el del albarán. Medido: el PDF del presupuesto no
  // tenía ninguno (el de la línea 668 es del justificante de cobro, otra función), así que aquí
  // no duplica nada — lo dice por primera vez.
  if (doc.y + 50 > doc.page.height - doc.page.margins.bottom) doc.addPage();
  doc.moveDown(1);
  doc.fontSize(9).font('Helvetica-Bold').fillColor('#666').text(
    'Documento sin validez fiscal. No es una factura.',
    CONTENT_X, doc.y, { width: CONTENT_W, align: 'center' },
  );
  doc.font('Helvetica').fillColor('black');
}

// ── SCRUM-656 (T7) · LAS CLÁUSULAS DE CIERRE ─────────────────────────────────────────
// Del MERCHANT, menos las que este presupuesto excluya. El texto lo escribe el profesional;
// aquí solo se pinta.
//
// 🔴 CON LA CONFIGURACIÓN VACÍA NO SE ABRE NADA: ni sección, ni título, ni un hueco. Un bloque
// «CONDICIONES» sin cláusulas dentro es peor que no ponerlo, y un título sin texto debajo
// —«GARANTÍA» y nada— se lee como que la garantía existe pero no dice cuál. Ausente y vacío no
// son lo mismo, y `clausulasParaDocumento` ya descarta las que no tienen las dos cosas.
const clausulasDelDocumento = clausulasParaDocumento(params.clausulas, params.clausulasExcluidas);
if (clausulasDelDocumento.length > 0) {
  if (doc.y + 80 > doc.page.height - doc.page.margins.bottom) doc.addPage();
  doc.moveDown(1);
  for (const c of clausulasDelDocumento) {
    if (doc.y + 60 > doc.page.height - doc.page.margins.bottom) doc.addPage();
    doc.fontSize(9).fillColor('black').text(c.titulo.toUpperCase(), CONTENT_X, doc.y, { width: CONTENT_W });
    doc.moveDown(0.2);
    doc.fontSize(8).fillColor('#444').text(c.texto, CONTENT_X, doc.y, { width: CONTENT_W, align: 'justify' });
    doc.moveDown(0.6);
  }
  doc.fillColor('black');
}

// Footer centrado bien (con ancho fijo)
doc.moveDown(1);
doc
  .fontSize(9)
  .fillColor('#666')
  .text(
    `${QUOTE_LABEL} generado automáticamente por YaQu — válido salvo indicación en contrario.`,
    CONTENT_X,
    doc.y,
    { width: CONTENT_W, align: 'center' },
  );

  pintarHojaDeFotos(doc, params.fotos); // SCRUM-1999: en hoja aparte, detrás de todo lo demás

  doc.end();

  await new Promise<void>((resolve, reject) => {
    stream.on('finish', () => resolve());
    stream.on('error', reject);
  });

  // SCRUM-72: ídem factura — Quote.pdfUrl guarda la ruta del endpoint AUTENTICADO
  // GET /admin/quotes/:id/pdf, no una ruta estática pública.
  return { outPath, publicUrlPath: `/admin/quotes/${params.quoteId}/pdf` };
}

/**
 * SCRUM-1302m · EL IVA QUE UN IMPORTE GUARDADO LLEVA DENTRO.
 *
 * `Quote.total` y `tier.total` se guardan SIEMPRE con el IVA de sus líneas sumado, en los dos
 * modos (`calcTotal`; el modo «no cambia ni un céntimo», `presentacionIva.ts`). Medido con el
 * PDF de verdad: una línea de 100,00 al 21 % en modo `no_incluido` salía «Total presupuesto:
 * 121,00» y, debajo, «IVA NO INCLUIDO». La leyenda es la del modo; la cifra era la de otro.
 *
 * Aquí no hay aritmética nueva: es `calcTotal`, la misma primitiva que produjo el guardado,
 * llamada dos veces —con el tipo de cada línea y con el tipo a cero—. La diferencia es el
 * impuesto que va dentro, con sus descuentos ya aplicados. Lo que NO sume (una cabecera de
 * apartado) lo filtra ella.
 *
 * Si no se puede saber —líneas ilegibles—, devuelve 0 y el papel sale como salía.
 */
function ivaDentroDelImporte(lineas: unknown, descuentoGlobal?: number | string | null): number {
  const conIva = (Array.isArray(lineas) ? lineas : []) as Parameters<typeof calcTotal>[0];
  const sinIva = conIva.map((l) => ({ ...l, tax: 0 }));
  const dentro = calcTotal(conIva, descuentoGlobal) - calcTotal(sinIva, descuentoGlobal);
  return Number.isFinite(dentro) ? Math.round(dentro * 100) / 100 : 0;
}
