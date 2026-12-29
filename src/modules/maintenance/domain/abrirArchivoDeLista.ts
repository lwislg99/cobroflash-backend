// src/modules/maintenance/domain/abrirArchivoDeLista.ts — SCRUM-2198av
//
// Abre el archivo con la lista de revisión de una empresa y lo entrega en líneas y filas, en su orden. Qué es cada cosa lo
// dice `leerListaTraida.ts`. Aparte del lector de los importadores, que busca UNA tabla: aquí también cuenta lo escrito fuera
// de ella. Se mira el contenido, no la extensión.
//
// El archivo viene de fuera: todo lo que se abre sale de un mismo presupuesto, y lo que no cabe se dice, no se recorta.
/// <reference path="../../system/domain/importadorClientes/saxen.d.ts" />
import { Parser } from 'saxen';
import { sinTildes } from '../../../core/texto/sinTildes';
import { leerFichero } from '../../system/domain/importadorClientes/motor';
import {
  contenido, esDeOtroPrograma, FormatoNoAdmitido, indiceDelZip, leerOdsODocx, MUDAS, veces, type Entrada,
} from '../../system/domain/importadorClientes/odsYDocx';
import { decodificarCsv } from '../../system/domain/importarClientes.service';
import { abrirPdf } from './abrirPdf';
import { leerLista, limpia, trozosDeTexto, type Borrador, type Trozo } from './leerListaTraida';

/** Las filas de traer instalaciones. En una lista caben 100 puntos: sobra. */
const LINEAS_MAX = 2500;
const LETRAS_MAX = 200_000;
/** Lo que puede ocupar abierto TODO lo que se lee del archivo. */
const XML_MAX = 16 * 1024 * 1024;
const COLUMNAS_MAX = 256;
const HOJAS_MAX = 50;

/** No se puede leer, y por qué: el código va tal cual en la respuesta. */
export class ListaIlegible extends Error {
  constructor(readonly codigo: string, readonly max?: number) { super(codigo); }
  /** No es culpa del archivo: vale volver a probar. */
  get esNuestro() { return this.codigo === 'lector_ocupado' || this.codigo === 'lector_no_disponible'; }
}

// ── Qué archivo es ───────────────────────────────────────────────────────────────────────────────────

/** El motivo de cada formato que no se lee, para poder decir qué hacer con él. `null`: hay que intentarlo. */
function formatoQueNoSeLee(b: Buffer): string | null {
  const s = b.toString('latin1', 0, 12);
  const lleva = (nombre: string) => b.includes(Buffer.from(nombre, 'utf16le'));
  if (s.startsWith('\xd0\xcf\x11\xe0')) {
    if (lleva('EncryptedPackage')) return 'archivo_con_contrasena';
    if (lleva('WordDocument')) return 'word_antiguo';
    return lleva('Workbook') || lleva('Book') ? 'excel_antiguo' : 'formato_no_admitido';
  }
  const esFoto = ['\xff\xd8\xff', '\x89PNG', 'GIF8', 'II*\x00', 'MM\x00*', 'BM'].some((f) => s.startsWith(f)) || s.slice(8) === 'WEBP' || s.slice(4, 8) === 'ftyp';
  if (!esDeOtroPrograma(b)) return null;
  return esFoto ? 'foto_no_se_lee' : 'formato_no_admitido';
}

// ── Las piezas de un ZIP ─────────────────────────────────────────────────────────────────────────────

type Zip = { nombres: string[]; leer: (nombre: string) => string | null };
function abrirZip(b: Buffer): Zip | null {
  const indice: Map<string, Entrada> | null = indiceDelZip(b);
  if (!indice) return null;
  let queda = XML_MAX;
  return {
    nombres: [...indice.keys()],
    leer(nombre) {
      const e = indice.get(nombre);
      if (!e) return null;
      const texto = contenido(b, e, queda);
      queda = Math.max(1, queda - texto.length); // `inflateRawSync` no admite un tope de cero
      return texto;
    },
  };
}
const sinPrefijo = (nombre: string) => nombre.slice(nombre.indexOf(':') + 1);

/** Va contando lo leído: una celda repetida mil veces también ocupa. */
function contador() {
  let letras = 0, lineas = 0;
  return {
    letras(n: number) { if ((letras += n) > LETRAS_MAX) throw new ListaIlegible('demasiado_texto', LETRAS_MAX); },
    linea() { if (++lineas > LINEAS_MAX) throw new ListaIlegible('demasiadas_filas', LINEAS_MAX); },
  };
}
type Contador = ReturnType<typeof contador>;

/** Una fila con una sola celda escrita, y unida a las de al lado, suele ser un título. */
const conTitulo = (celdas: string[], unida: boolean) => (unida && celdas.filter((c) => c.trim() !== '').length === 1 ? { titulo: 'fila_unida' as const } : {});

// ── Excel ────────────────────────────────────────────────────────────────────────────────────────────

/** Los textos compartidos de un libro. `rPh` es la lectura fonética, que no se ve en la celda. */
function textosDe(xml: string | null): string[] {
  const textos: string[] = [];
  if (xml === null) return textos;
  let texto = '', dentro = false, mudo = 0;
  const p = new Parser();
  p.on('openTag', (nombre) => {
    const n = sinPrefijo(nombre);
    if (n === 'si') texto = '';
    else if (n === 'rPh') mudo++;
    else if (n === 't') dentro = true;
  });
  p.on('text', (v, decodificar) => { if (dentro && mudo === 0) texto += decodificar(v); });
  p.on('closeTag', (nombre) => {
    const n = sinPrefijo(nombre);
    if (n === 'si') textos.push(texto);
    else if (n === 'rPh') mudo--;
    else if (n === 't') dentro = false;
  });
  p.parse(xml);
  return textos;
}

/** «C7» → 2. `null` si no lo dice: va detrás de la anterior. */
function columnaDe(ref: string | undefined): number | null {
  const letras = /^\p{Lu}+/u.exec(ref ?? '')?.[0];
  return letras && letras.length <= 3 ? [...letras].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : null;
}

function filasDeExcel(xml: string, textos: string[], cuenta: Contador): Trozo[] {
  const trozos: Trozo[] = [];
  const unidas = new Set<string>();
  let fila: string[] = [], n = 0, columna = -1, tipo = '', valor = '', leyendo = false;
  const p = new Parser();
  p.on('openTag', (nombre, attrs) => {
    const t = sinPrefijo(nombre);
    if (t === 'row') { fila = []; columna = -1; n = Number(attrs().r) || n + 1; }
    else if (t === 'c') { const a = attrs(); columna = columnaDe(a.r) ?? columna + 1; tipo = a.t ?? ''; valor = ''; }
    else if (t === 'v' || t === 't') leyendo = true;
    else if (t === 'mergeCell') {
      const [de, a] = (attrs().ref ?? '').split(':');
      if (a && columnaDe(de) !== columnaDe(a)) unidas.add(de);
    }
  });
  p.on('text', (v, decodificar) => { if (leyendo) valor += decodificar(v); });
  p.on('closeTag', (nombre) => {
    const t = sinPrefijo(nombre);
    if (t === 'v' || t === 't') leyendo = false;
    else if (t === 'c') {
      const texto = tipo === 's' ? textos[Number(valor)] ?? '' : tipo === 'b' ? (valor === '1' ? '☑' : '☐') : valor;
      if (texto.trim() === '') return;
      if (columna >= COLUMNAS_MAX) throw new ListaIlegible('fichero_ilegible');
      cuenta.letras(texto.length);
      while (fila.length < columna) fila.push('');
      fila[columna] = texto;
    } else if (t === 'row' && fila.length > 0) { cuenta.linea(); trozos.push({ n, celdas: fila, tabla: 1 }); }
  });
  p.parse(xml);
  const letra = (j: number): string => (j < 26 ? '' : letra(Math.floor(j / 26) - 1)) + String.fromCharCode(65 + (j % 26));
  // Las celdas unidas vienen detrás de las filas.
  return trozos.map((t) => ({ ...t, ...conTitulo(t.celdas, unidas.has(`${letra(t.celdas.findIndex((c) => c.trim() !== ''))}${t.n}`)) }));
}

type Hoja = { nombre: string; leer: () => Trozo[] };

function hojasDeExcel(zip: Zip): Hoja[] {
  const donde = new Map<string, string>();
  const libro = zip.leer('xl/workbook.xml');
  const enlaces = zip.leer('xl/_rels/workbook.xml.rels');
  if (libro === null || enlaces === null) throw new ListaIlegible('fichero_ilegible');
  const r = new Parser();
  r.on('openTag', (nombre, attrs) => {
    if (sinPrefijo(nombre) !== 'Relationship') return;
    const a = attrs(), destino = a.Target ?? '';
    donde.set(a.Id ?? '', destino.startsWith('/') ? destino.slice(1) : `xl/${destino}`);
  });
  r.parse(enlaces);
  const hojas: { nombre: string; pieza: string }[] = [];
  const p = new Parser();
  p.on('openTag', (nombre, attrs, decodificar) => {
    if (sinPrefijo(nombre) !== 'sheet') return;
    const a = attrs(), id = Object.keys(a).find((k) => sinPrefijo(k) === 'id' && k !== 'id');
    hojas.push({ nombre: decodificar(a.name ?? ''), pieza: donde.get(a[id ?? ''] ?? '') ?? '' });
  });
  p.parse(libro);
  let textos: string[] | null = null;
  return hojas.map(({ nombre, pieza }) => ({
    nombre,
    leer() {
      textos ??= textosDe(zip.leer('xl/sharedStrings.xml'));
      const xml = zip.leer(pieza);
      return xml === null ? [] : filasDeExcel(xml, textos, contador()); // una hoja que es solo un gráfico
    },
  }));
}

// ── Word ─────────────────────────────────────────────────────────────────────────────────────────────

/** Como se llaman por dentro, en inglés y en español: Word guarda «Título 1» como «Ttulo1». */
const ESTILOS_DE_TITULO = ['heading', 'title', 'titulo', 'ttulo', 'subt'];

/**
 * Los párrafos y las tablas, en el orden del documento. Una tabla dentro de una celda es texto de esa celda, con cada línea por
 * su lado. Lo borrado con control de cambios (`w:delText`) no se lee.
 */
function trozosDeWord(xml: string, cuenta: Contador): Trozo[] {
  const trozos: Trozo[] = [];
  let tablas = 0, nivel = 0, mudo = 0, enTexto = false, enTrozo = false;
  let fila: string[] = [], celda: string[] | null = null, ancho = 1, unida = false;
  let texto = '', conVineta = false, estilo = false, negrita = false, trozoEnNegrita = false, algoSinNegrita = false;

  const cerrarParrafo = () => {
    if (texto.trim() !== '') {
      const t = `${conVineta ? '• ' : ''}${texto}`;
      cuenta.letras(t.length);
      if (celda) celda.push(t);
      else {
        cuenta.linea();
        const titulo = !conVineta && (estilo || (negrita && !algoSinNegrita));
        trozos.push({ n: trozos.length + 1, celdas: [t], ...(titulo && { titulo: 'estilo' as const }) });
      }
    }
    texto = ''; conVineta = false; estilo = false; negrita = false; algoSinNegrita = false;
  };
  const p = new Parser();
  p.on('openTag', (nombre, attrs) => {
    if (MUDAS.has(nombre)) mudo++;
    if (mudo > 0) return;
    switch (nombre) {
      case 'w:tbl': cerrarParrafo(); if (++nivel === 1) tablas++; break;
      case 'w:tr': if (nivel === 1) { fila = []; unida = false; } break;
      case 'w:gridBefore': if (nivel === 1) hueco(veces(attrs()['w:val'])); break;
      case 'w:tc': if (nivel === 1) { celda = []; ancho = 1; } break;
      case 'w:gridSpan': if (nivel === 1) ancho = veces(attrs()['w:val']); break;
      case 'w:p': cerrarParrafo(); break; // un cuadro de texto va DENTRO de un párrafo
      case 'w:numPr': conVineta = true; break;
      case 'w:pStyle': estilo = ESTILOS_DE_TITULO.some((e) => sinTildes(attrs()['w:val'] ?? '').startsWith(e)); break;
      case 'w:r': enTrozo = true; trozoEnNegrita = false; break;
      case 'w:b': if (enTrozo && !['0', 'false'].includes(attrs()['w:val'] ?? '')) trozoEnNegrita = true; break;
      case 'w:t': enTexto = true; break;
      case 'w:tab': if (enTrozo) texto += ' '; break;
      case 'w:br': case 'w:cr': if (enTrozo) texto += '\n'; break;
    }
  });
  const hueco = (cuantas: number) => {
    if (fila.length + cuantas > COLUMNAS_MAX) throw new ListaIlegible('fichero_ilegible');
    for (let i = 0; i < cuantas; i++) fila.push('');
  };
  p.on('text', (v, decodificar) => {
    if (mudo > 0 || !enTexto) return;
    const t = decodificar(v);
    if (t.trim() !== '') { if (trozoEnNegrita) negrita = true; else algoSinNegrita = true; }
    texto += t;
  });
  p.on('closeTag', (nombre) => {
    if (MUDAS.has(nombre)) { mudo--; return; }
    if (mudo > 0) return;
    if (nombre === 'w:t') enTexto = false;
    else if (nombre === 'w:r') enTrozo = false;
    else if (nombre === 'w:p') cerrarParrafo();
    else if (nombre === 'w:tc' && nivel === 1) {
      const suyo = (celda ?? []).join('\n');
      celda = null;
      hueco(ancho); // una celda combinada ocupa varias columnas
      fila[fila.length - ancho] = suyo;
      if (suyo !== '' && ancho > 1) unida = true;
    } else if (nombre === 'w:tr' && nivel === 1) {
      cuenta.linea();
      trozos.push({ n: trozos.length + 1, celdas: fila, tabla: tablas, ...conTitulo(fila, unida) });
    } else if (nombre === 'w:tbl') nivel--;
  });
  p.parse(xml);
  return trozos;
}

// ── El archivo entero ────────────────────────────────────────────────────────────────────────────────

/** Un CSV de verdad tiene las mismas columnas casi siempre. Si no, es texto: una coma dentro de un punto no lo parte. */
function esTabla(filas: string[][]): boolean {
  const escritas = filas.filter((f) => f.some((c) => c.trim() !== ''));
  const cuantas = new Map<number, number>();
  for (const f of escritas) cuantas.set(f.length, (cuantas.get(f.length) ?? 0) + 1);
  const [ancho, veces] = [...cuantas].sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
  return escritas.length >= 2 && ancho >= 2 && veces >= escritas.length * 0.8;
}
const enFilas = (filas: string[][]): Trozo[] => {
  const cuenta = contador();
  return filas.map((celdas, i) => {
    cuenta.linea();
    if (celdas.length > COLUMNAS_MAX) throw new ListaIlegible('fichero_ilegible');
    for (const c of celdas) cuenta.letras(c.length);
    return { n: i + 1, celdas, tabla: 1 };
  });
};

type Origen = 'texto' | 'xlsx' | 'ods' | 'docx' | 'csv' | 'pdf';
export type HojaLeida = { numero: number; nombre: string; total: number; nombres: string[] };
/** De un PDF: cuántos renglones tiene el papel y cuántos no han acabado en ningún sitio (salen apartados, uno a uno). */
type Renglones = { leidos: number; sinColocar: number };
export type ListaLeida = Borrador & { origen: Origen; hoja: HojaLeida | null; renglones?: Renglones };

const cuantosPuntos = (b: Borrador) => b.bloques.reduce((n, x) => n + x.puntos.length, 0);

/** La hoja que se pide o, si no se dice, la primera que tenga una lista (dos puntos o más). Cuáles hay se dice siempre. */
function elegirHoja(hojas: Hoja[], pedida: number | undefined): Borrador & { hoja: HojaLeida } {
  const con = (i: number, b: Borrador) => ({ ...b, hoja: { numero: i + 1, nombre: hojas[i].nombre, total: hojas.length, nombres: hojas.slice(0, HOJAS_MAX).map((h) => h.nombre) } });
  if (hojas.length === 0) throw new ListaIlegible('fichero_vacio');
  if (pedida !== undefined) {
    if (pedida > hojas.length) throw new ListaIlegible('hoja_no_valida', hojas.length);
    return con(pedida - 1, leerLista(hojas[pedida - 1].leer()));
  }
  let mejor: { i: number; b: Borrador } | null = null;
  for (let i = 0; i < hojas.length && i < HOJAS_MAX; i++) {
    const b = leerLista(hojas[i].leer());
    if (cuantosPuntos(b) >= 2) return con(i, b);
    if (!mejor || cuantosPuntos(b) > cuantosPuntos(mejor.b)) mejor = { i, b };
  }
  return con(mejor!.i, mejor!.b);
}

/** Lo que va arriba y abajo de cada página de un Word. No es la lista, pero se enseña. */
function encabezadosYPies(zip: Zip): Borrador['apartado'] {
  const cuenta = contador();
  const textos = zip.nombres.filter((n) => (n.startsWith('word/header') || n.startsWith('word/footer')) && n.endsWith('.xml')).slice(0, HOJAS_MAX)
    .flatMap((n) => trozosDeWord(zip.leer(n) ?? '', cuenta).flatMap((t) => t.celdas))
    .flatMap((c) => c.split('\n')).map((c) => c.replace(/\s+/g, ' ').trim()).filter((c) => c !== '');
  return [...new Set(textos)].map((texto) => ({ motivo: 'encabezado_o_pie', lineas: [], texto }));
}

async function leerPdf(bytes: Buffer): Promise<ListaLeida> {
  const { trozos, dudas, apartado, leidas } = await abrirPdf(bytes, LETRAS_MAX, (codigo, max) => new ListaIlegible(codigo, max));
  if (trozos.length > LINEAS_MAX) throw new ListaIlegible('demasiadas_filas', LINEAS_MAX);
  const b = leerLista(trozos);
  const puestas = new Set([...b.bloques.flatMap((x) => [x.lineas, ...x.puntos.map((p) => p.lineas)]), ...b.apartado.map((x) => x.lineas)].flat());
  for (const t of trozos) {
    const texto = limpia(t.celdas.join(' '));
    if (texto !== '' && !puestas.has(t.n)) apartado.push({ motivo: 'sin_colocar', lineas: [t.n], texto });
  }
  const renglones = { leidos: leidas, sinColocar: new Set(apartado.filter((x) => x.motivo === 'sin_colocar').flatMap((x) => x.lineas)).size };
  return { ...b, dudas: [...dudas, ...b.dudas], apartado: [...b.apartado, ...apartado], origen: 'pdf', hoja: null, renglones };
}

async function leerArchivo(bytes: Buffer, hoja: number | undefined): Promise<ListaLeida> {
  if (bytes.toString('latin1', 0, 4) === '%PDF') return leerPdf(bytes);
  const no = formatoQueNoSeLee(bytes);
  if (no) throw new ListaIlegible(no);
  if (bytes.toString('latin1', 0, 4) !== 'PK\x03\x04') {
    const { texto } = decodificarCsv(bytes);
    if (texto.includes('\0')) throw new ListaIlegible('formato_no_admitido');
    if (texto.length > LETRAS_MAX) throw new ListaIlegible('demasiado_texto', LETRAS_MAX);
    const { filas } = await leerFichero(bytes, undefined, () => true);
    return esTabla(filas) ? { ...leerLista(enFilas(filas)), origen: 'csv', hoja: null } : leerTexto(texto);
  }
  const zip = abrirZip(bytes);
  if (!zip) throw new ListaIlegible('fichero_ilegible');
  if (zip.nombres.includes('xl/workbook.xml')) return { ...elegirHoja(hojasDeExcel(zip), hoja), origen: 'xlsx' };
  const word = zip.nombres.find((n) => n.startsWith('word/document') && n.endsWith('.xml'));
  if (word) {
    const b = leerLista(trozosDeWord(zip.leer(word)!, contador()));
    return { ...b, apartado: [...b.apartado, ...encabezadosYPies(zip)], origen: 'docx', hoja: null };
  }
  // Un .ods lo abre el lector de siempre; antes se mira que lo que va a abrir quepa.
  zip.leer('mimetype');
  zip.leer('content.xml');
  const ods = leerOdsODocx(bytes);
  if (!ods) throw new ListaIlegible('formato_no_admitido');
  return { ...elegirHoja(ods.hojas.map((filas, i) => ({ nombre: ods.nombres[i] ?? '', leer: () => enFilas(filas) })), hoja), origen: 'ods' };
}

function leerTexto(texto: string): ListaLeida {
  if (texto.length > LETRAS_MAX) throw new ListaIlegible('demasiado_texto', LETRAS_MAX);
  const trozos = trozosDeTexto(texto);
  if (trozos.length > LINEAS_MAX) throw new ListaIlegible('demasiadas_filas', LINEAS_MAX);
  return { ...leerLista(trozos), origen: 'texto', hoja: null };
}

/** El borrador de la lista, de un texto pegado o de un archivo en base64. Lanza `ListaIlegible`. No guarda nada. */
export async function leerListaTraida(traido: { texto: string } | { fichero: string; hoja?: number }): Promise<ListaLeida> {
  let leida: ListaLeida;
  if ('texto' in traido) leida = leerTexto(traido.texto);
  else {
    try {
      leida = await leerArchivo(Buffer.from(traido.fichero, 'base64'), traido.hoja);
    } catch (err) {
      if (err instanceof ListaIlegible) throw err;
      throw new ListaIlegible(err instanceof FormatoNoAdmitido ? 'formato_no_admitido' : 'fichero_ilegible');
    }
  }
  if (leida.bloques.length === 0 && leida.apartado.length === 0) throw new ListaIlegible('fichero_vacio');
  return leida;
}
