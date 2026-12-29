// src/modules/system/domain/importadorClientes/odsYDocx.ts — SCRUM-1956t
//
// Los ficheros que no son ni .xlsx ni texto: una hoja de LibreOffice (.ods) y un Word (.docx) se LEEN; un .xls,
// un .doc, un PDF, una foto, una página HTML con nombre de .xls o cualquier otro ZIP se RECHAZAN
// (`FormatoNoAdmitido`), en vez de leerse como texto y enseñar basura. Se mira el contenido, no la extensión.
//
// Los dos son un ZIP con un XML dentro. El ZIP se abre con el zlib de Node y el XML se recorre con `saxen`
// (regla 36: sí del fundador, tarjeta formatos-importador-17dic, 17-dic-2026 17:58:36Z).
/// <reference path="./saxen.d.ts" />
import { inflateRawSync } from 'node:zlib';
import { Parser } from 'saxen';

/** No es un fichero de los que sabemos leer. */
export class FormatoNoAdmitido extends Error {}
/** Es de los que sabemos leer, pero está ROTO: cortado al bajarlo, dañado o demasiado grande al abrirlo. */
export class FicheroIlegible extends Error {}

// Topes contra un fichero pequeño que se hincha al abrirlo. Las rutas no admiten más de 5.000 filas: con 6.000
// leídas ya contestan `demasiadas_filas`.
const MAX_XML = 64 * 1024 * 1024;
const MAX_FILAS_LEIDAS = 6000;
const MAX_COLUMNAS = 1024;

// OLE (.xls, .doc y cualquier Office con contraseña) · PDF · RTF · JPEG · PNG · GIF · TIFF.
const FIRMAS = ['\xd0\xcf\x11\xe0', '%PDF', '{\\rtf', '\xff\xd8\xff', '\x89PNG', 'GIF87a', 'GIF89a', 'II*\x00', 'MM\x00*'];

// El «.xls» que exportan algunos programas es por dentro una página HTML, o la hoja XML de Excel 2003. Se mira cómo
// EMPIEZA y solo con etiquetas conocidas: un CSV puede empezar por «<» («<Nombre>») o llevar HTML en una celda.
const ES_MARCADO = /^\s*<(?:!doctype|!--|\?xml|(?:html|head|body|meta|style|table|div|center|font)[\s>])/i;

export function esDeOtroPrograma(bytes: Buffer): boolean {
  const s = bytes.toString('latin1', 0, 12);
  return FIRMAS.some((f) => s.startsWith(f))
    || (s.startsWith('RIFF') && s.slice(8) === 'WEBP')
    || (s.startsWith('\x00') && s.slice(4, 8) === 'ftyp') // HEIC: la foto del iPhone
    || (s.startsWith('BM') && s.slice(6, 10) === '\x00\x00\x00\x00') // mapa de bits (un CSV puede empezar por «BM»)
    || ES_MARCADO.test(bytes.toString('utf8', 0, 1024)); // `\s` se salta también el BOM
}

export type Entrada = { metodo: number; comprimido: number; posicion: number };

/** El índice del ZIP, por nombre; `null` si no se deja leer. */
export function indiceDelZip(b: Buffer): Map<string, Entrada> | null {
  const fin = b.lastIndexOf('PK\x05\x06', undefined, 'latin1');
  if (fin < 0) return null;
  try {
    const entradas = new Map<string, Entrada>();
    let p = b.readUInt32LE(fin + 16);
    for (let n = b.readUInt16LE(fin + 10); n > 0; n--) {
      if (b.toString('latin1', p, p + 4) !== 'PK\x01\x02') return null;
      const nombre = b.toString('utf8', p + 46, p + 46 + b.readUInt16LE(p + 28));
      entradas.set(nombre, { metodo: b.readUInt16LE(p + 10), comprimido: b.readUInt32LE(p + 20), posicion: b.readUInt32LE(p + 42) });
      p += 46 + b.readUInt16LE(p + 28) + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
    }
    return entradas;
  } catch {
    return null; // apunta fuera del fichero
  }
}

export function contenido(b: Buffer, e: Entrada, tope = MAX_XML): string {
  const ini = e.posicion + 30 + b.readUInt16LE(e.posicion + 26) + b.readUInt16LE(e.posicion + 28);
  const crudo = b.subarray(ini, ini + e.comprimido);
  return (e.metodo === 0 ? crudo : inflateRawSync(crudo, { maxOutputLength: tope })).toString('utf8');
}

/**
 * Las filas de un .ods o un .docx. `null` = no es cosa de este lector (texto, .xlsx, o un ZIP que no se deja
 * mirar): lo lee el de siempre. Lanza `FormatoNoAdmitido` si no es ninguno de los que sabemos leer.
 */
export function leerOdsODocx(bytes: Buffer): { origen: 'ods' | 'docx'; hojas: string[][][]; nombres: string[] } | null {
  if (esDeOtroPrograma(bytes)) throw new FormatoNoAdmitido();
  if (bytes.toString('latin1', 0, 4) !== 'PK\x03\x04') return null;
  const zip = indiceDelZip(bytes);
  if (!zip) return null;
  const nombres = [...zip.keys()];
  if (zip.has('xl/workbook.bin')) throw new FormatoNoAdmitido(); // .xlsb, el Excel binario
  if (nombres.some((n) => n.toLowerCase().startsWith('xl/'))) return null;

  // Word en la web numera el documento («word/document2.xml»).
  const word = nombres.find((n) => n.startsWith('word/document') && n.endsWith('.xml'));
  if (word) {
    const filas = filasDeDocx(contenido(bytes, zip.get(word)!));
    if (filas.length === 0) throw new FormatoNoAdmitido(); // un Word sin ninguna tabla
    return { origen: 'docx', hojas: [filas], nombres: [] };
  }
  const tipo = zip.get('mimetype');
  const hoja = zip.get('content.xml');
  const esOds = tipo && hoja && contenido(bytes, tipo).startsWith('application/vnd.oasis.opendocument.spreadsheet');
  if (!esOds) throw new FormatoNoAdmitido();
  const nombresDeHojas: string[] = [];
  return { origen: 'ods', hojas: hojasDeOds(contenido(bytes, hoja), nombresDeHojas), nombres: nombresDeHojas };
}

/**
 * SCRUM-2099 · Los nombres de las hojas de un .xlsx, en el orden de `xl/workbook.xml`: el mismo que numera
 * `readSheet(bytes, n)`. Solo para DECIR cuál se leyó; no decide nada. `null` si no se dejan leer.
 */
export function nombresDeHojasXlsx(bytes: Buffer): string[] | null {
  const zip = indiceDelZip(bytes);
  const libro = zip?.get('xl/workbook.xml');
  if (!libro) return null;
  const nombres: string[] = [];
  const p = new Parser();
  // `decodificar`: saxen entrega el atributo tal cual está en el XML; «P&L» viene como «P&amp;L».
  p.on('openTag', (nombre, attrs, decodificar) => {
    if (nombre === 'sheet' || nombre.endsWith(':sheet')) nombres.push(decodificar(String(attrs().name ?? '')));
  });
  try { p.parse(contenido(bytes, libro)); } catch { return null; }
  return nombres;
}

// Lo que cuelga de una celda sin ser su texto: el comentario (.ods) y la copia para programas viejos (.docx).
export const MUDAS = new Set(['office:annotation', 'mc:Fallback']);
export const veces = (v: string | undefined): number => Math.max(1, Math.trunc(Number(v)) || 1);

/**
 * Filas y celdas con sus repeticiones. Lo VACÍO se apunta y solo se escribe si detrás hay algo: LibreOffice
 * rellena con «16.380 celdas vacías» cada fila y con un millón de filas vacías la hoja.
 */
function cuaderno() {
  const filas: string[][] = [];
  let fila: string[] = [];
  let huecos = 0;
  let filasVacias = 0;
  return {
    filas,
    celda(valor: string, veces: number) {
      if (valor.trim() === '') { huecos += veces; return; }
      if (fila.length + huecos + veces > MAX_COLUMNAS) throw new Error('demasiadas columnas');
      for (; huecos > 0; huecos--) fila.push('');
      for (let i = 0; i < veces; i++) fila.push(valor);
    },
    finDeFila(veces: number) {
      if (fila.length === 0) filasVacias += veces;
      else {
        for (; filasVacias > 0 && filas.length < MAX_FILAS_LEIDAS; filasVacias--) filas.push([]);
        for (let i = 0; i < veces && filas.length < MAX_FILAS_LEIDAS; i++) filas.push(fila);
      }
      fila = [];
      huecos = 0;
    },
  };
}

/**
 * TODAS las hojas, en orden: cuál se lee lo decide `hojaQueSirve` (SCRUM-2096), como en un .xlsx. De un número o una
 * fecha manda el valor guardado, no cómo se ve. Una tabla DENTRO de una celda no es una hoja: no se lee.
 */
function hojasDeOds(xml: string, nombres: string[] = []): string[][][] {
  const hojas: string[][][] = [];
  let hoja = cuaderno();
  let estado: 'antes' | 'dentro' = 'antes';
  let anidadas = 0;
  let mudo = 0;
  let celda: string | null = null;
  let guardado: string | null = null;
  let parrafos = 0;
  let enParrafo = false;
  let vecesCelda = 1;
  let vecesFila = 1;
  const p = new Parser();
  p.on('openTag', (nombre, attrs, decodificar) => {
    if (MUDAS.has(nombre)) mudo++;
    if (mudo > 0) return;
    if (nombre === 'table:table') {
      if (estado === 'dentro') anidadas++;
      else { estado = 'dentro'; hoja = cuaderno(); nombres.push(decodificar(String(attrs()['table:name'] ?? ''))); }
      return;
    }
    if (estado !== 'dentro' || anidadas > 0) return;
    if (nombre === 'table:table-row') vecesFila = veces(attrs()['table:number-rows-repeated']);
    else if (nombre === 'table:table-cell' || nombre === 'table:covered-table-cell') {
      const a = attrs();
      vecesCelda = veces(a['table:number-columns-repeated']);
      celda = '';
      parrafos = 0;
      guardado = a['office:value'] !== undefined ? String(Number(a['office:value'])) : a['office:date-value']?.slice(0, 10) ?? null;
    } else if (celda !== null) {
      if (nombre === 'text:p') { if (parrafos++ > 0) celda += '\n'; enParrafo = true; }
      else if (nombre === 'text:s') celda += ' ';
      else if (nombre === 'text:tab') celda += ' ';
      else if (nombre === 'text:line-break') celda += '\n';
    }
  });
  p.on('text', (valor, decodificar) => { if (mudo === 0 && anidadas === 0 && enParrafo && celda !== null) celda += decodificar(valor); });
  p.on('closeTag', (nombre) => {
    if (MUDAS.has(nombre)) { mudo--; return; }
    if (mudo > 0 || estado !== 'dentro') return;
    if (nombre === 'table:table') {
      if (anidadas > 0) anidadas--;
      else { hojas.push(hoja.filas); estado = 'antes'; }
      return;
    }
    if (anidadas > 0) return;
    if (nombre === 'text:p') enParrafo = false;
    else if (nombre === 'table:table-cell' || nombre === 'table:covered-table-cell') {
      hoja.celda(guardado ?? celda ?? '', vecesCelda);
      celda = null;
    } else if (nombre === 'table:table-row') hoja.finDeFila(vecesFila);
  });
  p.parse(xml);
  return hojas;
}

/** TODAS las tablas del documento, una detrás de otra: un listado largo suele venir partido, o con membrete. */
function filasDeDocx(xml: string): string[][] {
  const tabla = cuaderno();
  let nivel = 0; // 1 = la tabla; más = una tabla dentro de una celda, que es texto de esa celda
  let mudo = 0;
  let celda: string | null = null;
  let ancho = 1;
  let parrafos = 0;
  let enTrozo = false;
  let enTexto = false;
  const p = new Parser();
  p.on('openTag', (nombre, attrs) => {
    if (MUDAS.has(nombre)) mudo++;
    if (mudo > 0) return;
    switch (nombre) {
      case 'w:tbl': nivel++; break;
      case 'w:gridBefore': if (nivel === 1) tabla.celda('', veces(attrs()['w:val'])); break;
      case 'w:tc': if (nivel === 1) { celda = ''; ancho = 1; parrafos = 0; } break;
      case 'w:gridSpan': if (nivel === 1) ancho = veces(attrs()['w:val']); break;
      case 'w:p': if (celda !== null && parrafos++ > 0) celda += '\n'; break;
      case 'w:r': enTrozo = true; break;
      case 'w:t': enTexto = true; break;
      case 'w:tab': if (enTrozo && celda !== null) celda += ' '; break; // fuera de un trozo es una parada, no texto
      case 'w:br': if (enTrozo && celda !== null) celda += '\n'; break;
    }
  });
  p.on('text', (valor, decodificar) => { if (mudo === 0 && enTexto && celda !== null) celda += decodificar(valor); });
  p.on('closeTag', (nombre) => {
    if (MUDAS.has(nombre)) { mudo--; return; }
    if (mudo > 0) return;
    if (nombre === 'w:t') enTexto = false;
    else if (nombre === 'w:r') enTrozo = false;
    else if (nombre === 'w:tc' && nivel === 1) {
      tabla.celda(celda ?? '', 1);
      if (ancho > 1) tabla.celda('', ancho - 1); // una celda combinada ocupa varias columnas
      celda = null;
    } else if (nombre === 'w:tr' && nivel === 1) tabla.finDeFila(1);
    else if (nombre === 'w:tbl') nivel--;
  });
  p.parse(xml);
  return tabla.filas;
}
