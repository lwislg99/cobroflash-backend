// src/modules/system/domain/importadorClientes/motor.ts — SCRUM-1905
//
// EL IMPORTADOR DE CLIENTES «DE CUALQUIER EXCEL»: el MOTOR. Lee el fichero, propone un mapeo y
// clasifica CADA fila. No escribe nada en la base (eso es `ejecutar.ts`).
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LAS TRES LEYES (SCRUM-1879 c.23151, prueba real del 3-dic) Y DÓNDE VIVE CADA UNA
//
//   ① EL CÓDIGO DETERMINISTA MANDA; EL MODELO SOLO SUGIERE, A LA VISTA.
//      `proponerColumnas` decide con un diccionario CERRADO de cabeceras y con comprobaciones de
//      contenido (correo, teléfono, NIF, CP: cosas que se pueden COMPROBAR). Lo que no reconoce
//      se queda en `ignorar` con origen `ninguno`, con sus muestras, para que lo decida la persona.
//      `sugerenciasDelCerebro` pide UNA vez por fichero (≤ 15 filas) una sugerencia; la comprueba
//      contra el contenido y, si sobrevive, la PEGA a la columna como `sugerencia`. Nunca cambia
//      `rol` ni el mapeo: el plan con cerebro y sin cerebro clasifica las filas igual.
//   ② LA VISTA PREVIA ES EDITABLE. `planConMapeo` rehace el plan con el mapeo que mande la
//      persona (cualquier rol en cualquier columna, cualquier fila de cabecera, filas excluidas).
//   ③ GARANTÍA DE RECUENTO. Cada fila de entrada sale en el plan UNA vez, como `importar`,
//      `rechazada` o `ignorada`, y las dos últimas SIEMPRE con motivo. `comprobarRecuento` lo
//      exige y se llama en `construirPlan` antes de devolver: un plan descuadrado no sale.
//
// 🔴 LO QUE NO SE ADIVINA: una cabecera que no está en el diccionario («Tfno», «Domic.»,
// «NOMBRE COMUNIDAD») NO se interpreta por parecido. La v4 congelada lo hacía y metió basura (una
// columna con UNA nota interna acabó siendo `nombre`). Las columnas SIN cabecera solo se deciden
// por contenido COMPROBABLE: un correo se comprueba con una celda; un nombre, nunca. Desde SCRUM-1956e,
// una cabecera fuera del diccionario tampoco se lee, pero su columna se decide por contenido si la
// MAYORÍA de sus celdas se comprueba y no compite por el campo con otra (ver `proponerColumnas`).
// Desde SCRUM-1956i (decisión del fundador, 11-dic-2026: «que las muy claras las adivine, pero que se pueda
// modificar»), una abreviatura MUY CLARA de un rol de TEXTO («NOM.», «Domic.», «Pobl.») sí se adivina, con la
// regla estrecha de `abreviaturaClara` y origen `abreviatura`. «Tfno» sigue sin leerse (lo decide el contenido) y
// «NOMBRE COMUNIDAD» también (dos palabras no son una abreviatura).
//
// Los motivos son CÓDIGOS estables, no textos de pantalla (los textos los firma el fundador).

import { readSheet } from 'read-excel-file/node';
import { decodificarCsv, pareceXlsx, normalizarCabecera, type Codificacion } from '../importarClientes.service';
import { validarNifEspanol, normalizarNif, sugerirNif } from '../../../../core/validation/nifEspanol';
import { completarSinLanzar, type Cerebro } from '../../../../core/cerebro/cerebro';
import { sinTildes } from '../../../../core/texto/sinTildes';
import { CABECERAS_EN_OTROS_IDIOMAS } from './cabecerasOtrosIdiomas';
import { FicheroIlegible, FormatoNoAdmitido, leerOdsODocx, nombresDeHojasXlsx } from './odsYDocx';

// ── Tipos ──────────────────────────────────────────────────────────────────────

/** Los roles que puede tener una columna. CERRADOS: la vista previa ofrece exactamente estos. */
export const ROLES = [
  'nombre', 'apellidos', 'telefono', 'correo', 'contacto', 'nif',
  'direccion', 'cp', 'ciudad', 'provincia', 'notas', 'ignorar',
] as const;
export type Rol = (typeof ROLES)[number];

export type Tabla = {
  origen: 'csv' | 'xlsx' | 'ods' | 'docx';
  codificacion: Codificacion | null;
  /** Todas las filas del fichero, en orden; la fila N de la hoja es `filas[N-1]`. */
  filas: string[][];
  /** SCRUM-2099 · De un libro (.xlsx, .ods): la hoja leída y cuántas tiene. Solo para decirlo; no decide nada. */
  hoja?: HojaLeida | null;
};

export type HojaLeida = { nombre: string; total: number };

export type Mapeo ={ filaCabecera: number | null; columnas: Rol[]; nifs?: NifAMano[] };

/**
 * SCRUM-1956u · Un NIF que la PERSONA escribió (o aceptó) en la vista previa para una celda que no valía. `de` es lo
 * que la celda traía: si hoy la celda no dice eso, la corrección es de otro fichero o de otra fila y no se aplica.
 */
export type NifAMano = { fila: number; columna: number; de: string; nif: string };

/** SCRUM-1956u · Una celda de NIF que no valía, y cómo está: con sugerencia, corregida, o con otro que tampoco vale. */
export type NifDeFila = {
  columna: number;
  de: string;
  sugerencia: { nif: string; cambia: 'letra' | 'digito' } | null;
  /** Lo que escribió la persona, si tampoco vale. */
  escrito?: string;
  /** El NIF bueno que escribió la persona: es el que lleva el cliente. */
  corregido?: string;
};

/** SCRUM-1956i · `abreviatura`: el código la ADIVINÓ por una abreviatura muy clara de la cabecera (`abreviaturaClara`). */
export type OrigenColumna = 'diccionario' | 'contenido' | 'abreviatura' | 'ninguno' | 'persona';

export type Sugerencia = { rol: Rol; origen: 'modelo'; modelo: string; discrepa: boolean };

export type Columna = {
  indice: number;
  cabecera: string;
  rol: Rol;
  origen: OrigenColumna;
  /** Hasta 5 valores de datos, para que la vista previa enseñe QUÉ hay en la columna. */
  muestras: string[];
  correccion?: { de: Rol; a: Rol; motivo: 'contenido_no_casa' };
  sugerencia?: Sugerencia;
};

export type ClienteImportable = {
  name: string;
  mobile: string | null;
  phone: string | null;
  email: string | null;
  taxId: string | null;
  billingAddress: string | null;
  billingPostalCode: string | null;
  billingCity: string | null;
  billingProvince: string | null;
  notes: string | null;
};

export type Duda = { motivo: string; columna?: number; valor?: string };

export type EstadoFila = 'importar' | 'rechazada' | 'ignorada';

export type FilaPlan = {
  fila: number;
  estado: EstadoFila;
  /** `null` solo en `importar`; en las otras dos, SIEMPRE un código. */
  motivo: string | null;
  cliente: ClienteImportable | null;
  dudas: Duda[];
  /** Claves de idempotencia (ver `clavesDe`); vacío si la fila no se importa. */
  claves: string[];
  /** SCRUM-1956u · Las celdas de NIF que no valían y se pueden escribir a mano; ausente si no hay ninguna. */
  nifs?: NifDeFila[];
};

export type Recuento = { entrada: number; importar: number; rechazadas: number; ignoradas: number };

/**
 * SCRUM-1925 · `origen`: 'ia' SOLO si el cerebro contestó algo válido (sus sugerencias pasaron por
 * aquí); en cualquier otro caso, 'codigo'. `tareaVersion`: la del registro cuando contestó; si no, null.
 */
export type EstadoCerebro = {
  adaptador: string; consultado: boolean; ok: boolean; motivo: string | null; modelo: string | null;
  origen: 'ia' | 'codigo'; tareaVersion: string | null;
};

export type Plan = {
  origen: Tabla['origen'];
  /** SCRUM-2099 · la hoja leída de un libro; `null` en un CSV o un Word. */
  hoja: HojaLeida | null;
  ncol: number;
  mapeo: Mapeo;
  columnas: Columna[];
  filas: FilaPlan[];
  recuento: Recuento;
  cerebro: EstadoCerebro;
};

// ── Lectura ────────────────────────────────────────────────────────────────────

/**
 * Lee un .xlsx, un .ods, un .docx (por el CONTENIDO, no por la extensión) o un CSV/texto, sin perder ninguna
 * fila. Lanza `FormatoNoAdmitido` con lo que no es una tabla que sepamos leer (SCRUM-1956t) y `FicheroIlegible`
 * con lo que sí lo es y está roto (SCRUM-2085): quien llama no confunde un fichero malo con un fallo nuestro.
 */
export async function leerFichero(bytes: Buffer, codificacion?: Codificacion, sirve: (filas: string[][]) => boolean = sirveParaClientes): Promise<Tabla> {
  try {
    return await leerTabla(bytes, codificacion, sirve);
  } catch (err) {
    if (err instanceof FormatoNoAdmitido) throw err;
    throw new FicheroIlegible((err as Error)?.message);
  }
}

/** Hasta cuántas hojas se mira un libro buscando la de la lista (SCRUM-2096). */
const MAX_HOJAS = 50;

async function leerTabla(bytes: Buffer, codificacion: Codificacion | undefined, sirve: (filas: string[][]) => boolean): Promise<Tabla> {
  const otro = leerOdsODocx(bytes);
  if (otro) {
    const hojas = otro.hojas.map(recortarCola);
    const leida = await hojaQueSirve(hojas[0] ?? [], async (i) => hojas[i] ?? null, sirve);
    const hoja = otro.origen === 'ods' ? { nombre: otro.nombres[leida.indice] ?? '', total: hojas.length } : null;
    return { origen: otro.origen, codificacion: null, filas: leida.filas, hoja };
  }
  if (pareceXlsx(bytes)) {
    const hoja = async (i: number): Promise<string[][] | null> => {
      try {
        return recortarCola((await readSheet(bytes, i + 1)).map((fila) => fila.map(celdaXlsx)));
      } catch (err) {
        if ((err as Error)?.name === 'SheetNotFoundError') return null;
        throw err;
      }
    };
    const leida = await hojaQueSirve((await hoja(0)) ?? [], hoja, sirve);
    const nombres = nombresDeHojasXlsx(bytes);
    return { origen: 'xlsx', codificacion: null, filas: leida.filas, hoja: nombres ? { nombre: nombres[leida.indice] ?? '', total: nombres.length } : null };
  }
  const d = decodificarCsv(bytes, codificacion);
  return { origen: 'csv', codificacion: d.codificacion, filas: trocearTexto(d.texto) };
}

function celdaXlsx(v: unknown): string {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v);
}

/**
 * SCRUM-2096 · La hoja que se lee de un libro con varias. La PRIMERA, como siempre, salvo que no haya en ella ninguna
 * lista (`esLista`) ni nada que el importador sepa leer (`sirve`): una portada, o una hoja vacía. Entonces, la primera
 * de las siguientes que sirva; si ninguna, la primera. Una primera hoja con una lista que no se entiende NO se cambia
 * por otra: puede ser la buena con títulos raros, y la otra, la tarifa del año pasado.
 * Depende solo del fichero y de quién lo lee, no de lo que diga la persona: «ejecutar» lee la misma que «analizar».
 */
async function hojaQueSirve(primera: string[][], hoja: (i: number) => Promise<string[][] | null>, sirve: (filas: string[][]) => boolean): Promise<{ filas: string[][]; indice: number }> {
  if (esLista(primera) || sirve(primera)) return { filas: primera, indice: 0 };
  for (let i = 1; i < MAX_HOJAS; i++) {
    const h = await hoja(i);
    if (h === null) break;
    if (sirve(h)) return { filas: h, indice: i };
  }
  return { filas: primera, indice: 0 };
}

/** Un número escrito como tal («3», «2.5», «1.234,50»): no es un dato comprobable, pero dos en una columna son una lista. */
const esNumero = (c: string): boolean => c.trim() !== '' && Number.isFinite(Number(c.trim().replace(/\./g, '').replace(',', '.')));

/**
 * SCRUM-2096 · ¿Hay una LISTA en la hoja, la entienda o no el importador? Dos filas de tres celdas escritas o más, o
 * una columna con dos datos (teléfono, correo, NIF, CP, un nombre con su teléfono) o con dos números. Una portada
 * («Fecha · 12/11/2026», «Hecha por · Oficina») no lo es.
 */
function esLista(filas: string[][]): boolean {
  if (filas.filter((f) => noVacias(f).length >= 3).length >= 2) return true;
  const ancho = filas.reduce((m, f) => Math.max(m, f.length), 0);
  return Array.from({ length: ancho }, (_, j) => filas.filter((f) => traeDato(f[j] ?? '') || esNumero(f[j] ?? '')).length)
    .some((n) => n >= 2);
}

/** SCRUM-2096 · Lo que el importador de CLIENTES sabe leer: una fila de títulos y alguien que entra. */
function sirveParaClientes(filas: string[][]): boolean {
  const tabla: Tabla = { origen: 'xlsx', codificacion: null, filas };
  const filaCabecera = filaDeTitulos(filas);
  if (filaCabecera === null) return false;
  const { columnas } = proponerColumnas(tabla, filaCabecera, clasificarPrevia(tabla, filaCabecera));
  return construirPlan(tabla, filaCabecera, columnas, [], SIN_CEREBRO).recuento.importar > 0;
}
const SIN_CEREBRO: EstadoCerebro = { adaptador: 'ninguno', consultado: false, ok: false, motivo: 'sin_cerebro', modelo: null, origen: 'codigo', tareaVersion: null };

/** Quita las celdas vacías del final de cada fila (Excel rellena hasta la última columna usada). */
function recortarCola(filas: string[][]): string[][] {
  return filas.map((f) => {
    let n = f.length;
    while (n > 0 && f[n - 1].trim() === '') n--;
    return f.slice(0, n);
  });
}

/**
 * Trocea el texto entero (no línea a línea: una celda entre comillas puede llevar un salto). A
 * diferencia de `trocearCsv`, NO tira las líneas vacías: cuentan en el recuento como `fila_vacia`.
 */
function trocearTexto(texto: string): string[][] {
  const t = texto.startsWith('﻿') ? texto.slice(1) : texto;
  if (t === '') return [];
  const sep = elegirSeparador(t);
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = '';
  let comillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"') {
        if (t[i + 1] === '"') { celda += '"'; i++; } else comillas = false;
      } else celda += c;
      continue;
    }
    if (c === '"' && celda === '') comillas = true;
    else if (c === sep) { fila.push(celda); celda = ''; }
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      fila.push(celda); filas.push(fila); fila = []; celda = '';
    } else celda += c;
  }
  // Un salto final no abre una fila más: así lo guarda cualquier editor.
  if (celda !== '' || fila.length > 0) { fila.push(celda); filas.push(fila); }
  return filas;
}

/**
 * El separador, mirado FUERA de comillas. `;` y tabulador, primero (lo de antes, que manda). SCRUM-1956m: si no hay
 * ninguno, la barra («|») cuando hay MÁS barras que comas; si no, la coma, como hasta hoy. Antes un fichero con «|»
 * salía en UNA columna y ninguna edición de la vista previa lo partía.
 * SCRUM-1956p · `;` y tabulador mandan salvo que estén SUELTOS: en la mitad de las líneas escritas o menos, y otro
 * separador (el otro de los dos, o la barra o la coma elegida como arriba) en MÁS líneas que ellos. Antes una barra (o una coma) con un
 * `;` en una celda («bajo; puerta 2») se partía por el `;`. Un `;` de verdad está en (casi) todas las líneas.
 */
function elegirSeparador(t: string): string {
  const fuera = t.replace(/"[^"]*"/g, '');
  const barras = fuera.split('|').length - 1;
  const comas = fuera.split(',').length - 1;
  const otro = barras > comas ? '|' : ',';
  const lineas = fuera.split(/\r\n|\r|\n/).filter((l) => l.trim() !== '');
  const enLineas = (s: string): number => lineas.filter((l) => l.includes(s)).length;
  const masLineas = Math.max(...[';', '\t', otro].map(enLineas));
  const suelto = (s: string): boolean => enLineas(s) * 2 <= lineas.length && masLineas > enLineas(s);
  if (fuera.includes(';') && !suelto(';')) return ';';
  if (fuera.includes('\t') && !suelto('\t')) return '\t';
  if (barras > comas) return '|';
  return ',';
}

// ── El diccionario CERRADO de cabeceras ────────────────────────────────────────
// Igualdad EXACTA sobre la cabecera normalizada (minúsculas, sin tildes, sin separadores). Nada de
// «se parece a»: lo que no está aquí lo decide la persona (salvo la abreviatura MUY CLARA de SCRUM-1956i).
// SCRUM-1956i · Las formas de DOS o más palabras se escriben con su espacio («razon social»): la cabecera se
// compara sin él (`normalizarCabecera`), así que el diccionario EXACTO no cambia; el espacio solo le dice a
// `abreviaturaClara` qué formas son de una palabra.
const DICCIONARIO: Record<Exclude<Rol, 'ignorar'>, string[]> = {
  // SCRUM-1956 · «NOMBRE PARTICULAR» (H4b del banco): forma EXACTA, como las demás. «NOMBRE COMUNIDAD»
  // sigue fuera a propósito (SCRUM-1905): un prefijo no es un nombre.
  // SCRUM-1956s · Los títulos de las dos cosas juntas («Nombre y teléfono», «Cliente / Teléfono») son los del nombre:
  // `separarNombre` saca el teléfono de la celda.
  nombre: ['nombre', 'name', 'cliente', 'razon social', 'nombre completo', 'nombre y apellidos', 'nombre cliente', 'nombre particular', 'nombre fiscal',
    'nombre y telefono', 'nombre telefono', 'nombre y movil', 'cliente y telefono', 'cliente telefono'],
  apellidos: ['apellidos', 'apellido', 'surname', 'last name'],
  telefono: ['telefono', 'telefonos', 'phone', 'tel', 'telefono 1', 'telefono 2', 'tlf', 'fijo', 'movil', 'mobile', 'celular', 'telefono movil', 'telefono fijo'],
  correo: ['email', 'correo', 'mail', 'correo electronico', 'emails'],
  contacto: ['contacto', 'datos de contacto', 'contact'],
  nif: ['nif', 'cif', 'dni', 'nie', 'tax id', 'nif cif', 'cif nif', 'dni nif', 'nif dni', 'identificacion fiscal'],
  direccion: ['direccion', 'direccion fiscal', 'domicilio', 'calle', 'address'],
  cp: ['cp', 'codigo postal', 'cod postal', 'postal', 'postal code', 'zip'],
  ciudad: ['ciudad', 'localidad', 'poblacion', 'municipio', 'city'],
  provincia: ['provincia', 'province'],
  notas: ['notas', 'notes', 'nota', 'observaciones', 'comentarios', 'obs'],
};
/** [forma normalizada, rol, ¿es UNA palabra?] */
type Forma = readonly [string, Rol, boolean];
const FORMAS: readonly Forma[] = Object.entries(DICCIONARIO).flatMap(([rol, formas]) =>
  formas.map((f): Forma => [normalizarCabecera(f), rol as Rol, !f.includes(' ')]));
const ROL_POR_CABECERA = new Map<string, Rol>(FORMAS.map(([f, rol]) => [f, rol] as const));

function rolDeCabecera(celda: string): Rol | null {
  const n = normalizarCabecera(celda);
  return n ? ROL_POR_CABECERA.get(n) ?? ROL_EN_OTRO_IDIOMA.get(n) ?? null : null;
}

/**
 * SCRUM-1956i · ¿Es la cabecera una abreviatura MUY CLARA de un rol de texto? Decisión del fundador (11-dic-2026,
 * tarjeta decision-ia-abreviaturas): «que las muy claras las adivine, pero que se pueda modificar». Muy clara es
 * TODO esto a la vez:
 *   ① UNA palabra de 3 letras o más, con punto final o sin él («NOM.», «Domic», «Pobl.»);
 *   ③ todas las formas del diccionario que empiezan así son del MISMO rol (dos roles: ambigua, no se adivina);
 *   ② y alguna de ellas es de UNA palabra («Razón» solo empieza «razon social»: no);
 *   ④ el rol es de TEXTO (nombre, apellidos, dirección, ciudad, provincia). Teléfono, correo, NIF y CP los decide
 *      el contenido (SCRUM-1956e); notas y contacto se lo tragan todo y sus abreviaturas chocan («Com.», «Cont.»).
 * Lo que mira el CONTENIDO (⑤) y la competencia (⑥) van en `proponerColumnas`. `formas` existe para probar ③ con
 * un diccionario de ensayo: con el de hoy ningún principio de 3+ letras es de dos roles.
 */
export function abreviaturaClara(cabecera: string, formas: readonly Forma[] = FORMAS): Rol | null {
  const limpia = String(cabecera ?? '').trim();
  if (!/^\p{L}{3,}\.?$/u.test(limpia)) return null;
  const n = normalizarCabecera(limpia);
  if (n.length < 3) return null;
  const empiezan = formas.filter(([f]) => f.length > n.length && f.startsWith(n));
  const roles = new Set(empiezan.map(([, rol]) => rol));
  if (roles.size !== 1) return null;
  if (!empiezan.some(([, , unaPalabra]) => unaPalabra)) return null;
  const [rol] = roles;
  return ROLES_DE_TEXTO.includes(rol) ? rol : null;
}

// ── Lectores de datos COMPROBABLES ─────────────────────────────────────────────

const RE_CORREO = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const RE_TELEFONO = /(?:\+|\b00)?\d[\d \t.()-]{6,}\d/g;

function correosDe(celda: string): string[] {
  return (celda.match(RE_CORREO) ?? []).map((c) => c.toLowerCase());
}

type Telefono = { numero: string; movil: boolean };

/** Un número a la forma con la que el alta lo guarda tras SCRUM-884, con prefijo 34 si es español. */
function normalizarTelefono(crudo: string): Telefono | null {
  let d = crudo.replace(/[\s.()-]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  // `00` es prefijo internacional solo si detrás queda un número con país (≥ 10 cifras): un
  // `000 000 001` (9 cifras, rango de prueba) no lo lleva.
  else if (d.startsWith('00') && d.length > 11) d = d.slice(2);
  if (!/^\d+$/.test(d)) return null;
  // `0` es el rango imposible de los datos de prueba (SCRUM-262, `scripts/_telefonos-prueba.mjs`):
  // ningún abonado empieza por 0, así que aceptarlo no confunde a nadie; cuenta como fijo.
  if (d.length === 9 && /^[06789]/.test(d)) d = `34${d}`;
  if (d.length === 11 && /^34[06789]/.test(d)) return { numero: d, movil: /^34[67]/.test(d) };
  if (d.length >= 10 && d.length <= 15 && !d.startsWith('34')) return { numero: d, movil: false };
  return null;
}

/**
 * Los teléfonos de UN trozo de cifras. SCRUM-1956s · Dos (o tres) pegados con un espacio o un guion («600… 700…»)
 * casan como un solo trozo de 18 cifras, que no es ningún teléfono, y antes se perdían los dos. Se parten solo si cada
 * 9 cifras son un teléfono español Y entre ellas hay un hueco: una cuenta o una referencia larga no se parte.
 */
function telefonosDelTrozo(trozo: string): Telefono[] {
  const uno = normalizarTelefono(trozo);
  if (uno) return [uno];
  const partes = /^(\d(?:[ \t.()-]*\d){8})[ \t.()-]+(\d(?:[ \t.()-]*\d){8})(?:[ \t.()-]+(\d(?:[ \t.()-]*\d){8}))?$/.exec(trozo);
  if (!partes) return [];
  const pegados = partes.slice(1).filter((p) => p !== undefined).map(normalizarTelefono);
  return pegados.every((t) => t !== null) ? pegados : [];
}

export function telefonosDe(celda: string): Telefono[] {
  const sinCorreos = celda.replace(RE_CORREO, ' ');
  return (sinCorreos.match(RE_TELEFONO) ?? []).flatMap(telefonosDelTrozo);
}

// ── SCRUM-1956s · El nombre con su teléfono (o su correo) en la misma celda ─────

/** Ocupa el sitio del dato que se ha sacado, para poder quitar también su etiqueta («Tel:») y sus paréntesis. */
const MARCA = '\x01';
/** La palabra pegada delante del dato, con sus puntos: puede ser su etiqueta («Tel:»). La raya es por «e-mail». */
const RE_PALABRA_ANTES_DEL_DATO = /(?<![\p{L}\p{M}\p{N}])(\p{L}\p{M}*-?[\p{L}\p{M}]+)(\s*[.:]*\s*)(?=[(<[]*\x01)/gu;
const RE_ETIQUETA = /^(?:tel|telefono|telf|tlf|tfno?)$/i;
const RE_ETIQUETA_O_NOMBRE = /^(?:movil|fijo|correo|e-?mail)$/i;

/**
 * ¿Es una etiqueta? Las que solo son eso («tel», «tlf», «teléfono»), siempre; las que también pueden ser parte de un
 * nombre («Tienda Móvil 600…»), solo en minúscula o con dos puntos.
 */
function esEtiquetaDeDato(palabra: string, cola: string): boolean {
  if (RE_ETIQUETA.test(sinTildes(palabra))) return true;
  return RE_ETIQUETA_O_NOMBRE.test(sinTildes(palabra)) && (palabra === palabra.toLowerCase() || cola.trim() === ':');
}

/**
 * Los teléfonos de un trozo de cifras que va DENTRO de un texto, y lo que sobra. Ahí, el número de la calle o el CP
 * pegado con un espacio («Mayor 15 600…», «600… 28001») no es parte del teléfono: si el trozo no es español entero ni
 * lleva prefijo internacional escrito, se busca un teléfono español al final o al principio, separado por un hueco.
 */
function telefonosEntreTexto(trozo: string): { telefonos: Telefono[]; antes: string; despues: string } {
  const telefonos = telefonosDelTrozo(trozo);
  const entero = { telefonos, antes: '', despues: '' };
  if (/^(?:\+|00[1-9])/.test(trozo) || (telefonos.length > 0 && telefonos.every((t) => t.numero.startsWith('34')))) return entero;
  const alFinal = /^(.*\d[ \t.()-]+)(\d(?:[ \t.()-]*\d){8})$/.exec(trozo); // el hueco se queda fuera: «(portal 2) 600…»
  const f = alFinal && normalizarTelefono(alFinal[2]);
  if (f) return { telefonos: [f], antes: alFinal[1], despues: '' };
  const alPrincipio = /^(\d(?:[ \t.()-]*\d){8})([ \t.()-]+\d.*)$/.exec(trozo);
  const p = alPrincipio && normalizarTelefono(alPrincipio[1]);
  if (p) return { telefonos: [p], antes: '', despues: alPrincipio[2] };
  return entero;
}

/**
 * El nombre limpio de una celda que trae también un teléfono o un correo, con lo que trae. `null` si no trae ninguno, o
 * si sin ellos no queda ninguna letra (una celda con solo un teléfono no tiene nombre): entonces la celda se queda como
 * está. Lo que no es teléfono, correo, su etiqueta ni su puntuación se conserva: «Ana (portal 2) 600…» → «Ana (portal 2)».
 */
function separarNombre(celda: string): { nombre: string; telefonos: Telefono[]; correos: string[] } | null {
  const telefonos: Telefono[] = [];
  const correos = correosDe(celda);
  const marcada = celda
    .replace(RE_CORREO, MARCA)
    .replace(RE_TELEFONO, (m) => {
      const t = telefonosEntreTexto(m);
      telefonos.push(...t.telefonos);
      return t.telefonos.length > 0 ? `${t.antes} ${MARCA} ${t.despues}` : m;
    });
  if (telefonos.length === 0 && correos.length === 0) return null;
  const nombre = marcada
    .replace(RE_PALABRA_ANTES_DEL_DATO, (todo: string, palabra: string, cola: string) => (esEtiquetaDeDato(palabra, cola) ? MARCA : todo))
    .replace(/\x01/g, ' ')
    .replace(/[(<[]\s*[)>\]]/g, ' ')
    .replace(/\s+([,;:)\]])/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:/|·–—>)\]-]+|[\s,;:/|·–—<([-]+$/g, '');
  return /\p{L}/u.test(nombre) ? { nombre, telefonos, correos } : null;
}

export function esCeldaTelefono(celda: string): boolean {
  return /^[\s+\d.()/,;-]+$/.test(celda) && telefonosDe(celda).length > 0;
}

/** CP español: 5 dígitos con provincia 01-52. Un CP numérico de Excel (8001) recupera su cero. */
function cpDe(celda: string): string | null {
  const s = celda.trim();
  if (!/^\d{4,5}$/.test(s)) return null;
  const cp = s.padStart(5, '0');
  const prov = Number(cp.slice(0, 2));
  return prov >= 1 && prov <= 52 ? cp : null;
}

/**
 * SCRUM-2096 · El NIF limpio y válido de una celda, o `null` (también si está vacía: aquí se reconoce, no se valida un
 * campo opcional). El «ES» de delante es el del NIF europeo («ESB47301213»): el NIF es el mismo y se guarda sin él.
 */
export function nifDe(celda: string): string | null {
  const n = sinPrefijoEs(celda);
  return n !== '' && validarNifEspanol(n).valido ? n : null;
}

function sinPrefijoEs(celda: string): string {
  return normalizarNif(celda).replace(/^ES(?=[A-Z0-9]{9}$)/, '');
}

function esNif(celda: string): boolean {
  return nifDe(celda) !== null;
}

const COMPROBADORES: Partial<Record<Rol, (celda: string) => boolean>> = {
  correo: (c) => correosDe(c).length > 0,
  telefono: esCeldaTelefono,
  nif: esNif,
  cp: (c) => cpDe(c) !== null,
};
const COMPROBABLES = Object.keys(COMPROBADORES) as Rol[];

function proporcion(celdas: string[], rol: Rol): number {
  const f = COMPROBADORES[rol];
  if (!f || celdas.length === 0) return 0;
  return celdas.filter(f).length / celdas.length;
}

// ── Clasificación previa de filas (no depende de los roles) ────────────────────

const vacia = (f: string[]) => f.every((c) => c.trim() === '');
const noVacias = (f: string[]) => f.filter((c) => c.trim() !== '');
const RE_TOTALES = /^\s*(total|totales|suma|suma total)\s*:?\s*$/i;

function firmaDeCabecera(f: string[]): string {
  return f.map((c) => normalizarCabecera(c)).join('|').replace(/\|+$/, '');
}

/**
 * La fila con más cabeceras del diccionario (mínimo dos); a igualdad, la primera. Si no la hay, la fila de títulos
 * ABREVIADA de SCRUM-1956j (`cabeceraAbreviada`). Lo de antes manda: si hay una fila con dos exactas, no se mira más.
 * SCRUM-1956n · Una fila con un DATO (teléfono, correo, NIF o CP) no cuenta, como en los otros dos pases: es de un
 * cliente. Con los títulos de otras lenguas hay más palabras exactas, y en un fichero sin títulos una fila de datos
 * con dos («Customer», «Mobile») se tomaba por la de títulos y se ignoraba con su teléfono y su correo.
 * SCRUM-1956q · Por debajo de DOS filas con datos o más, una celda cuyo texto se REPITE en su columna es un valor, no
 * un título: no cuenta. En un fichero sin títulos con columnas de tipo y etiqueta de agenda, una fila de cliente SIN
 * datos («Marta Vidal;;España;Customer;Mobile») se tomaba por la de títulos y los de alrededor entraban con «Customer»
 * de nombre. Una fila de títulos debajo de clientes (SCRUM-1905, H3a) no repite sus títulos y se sigue encontrando; la
 * de arriba del todo no se mira así (puede repetirse más abajo, en un salto de página); y dos, no una, para que una
 * línea de señas del que exporta encima de los títulos no cambie nada.
 */
function detectarCabecera(filas: string[][]): number | null {
  let mejor: number | null = null;
  let puntos = 1;
  const veces = new Map<string, number>();
  filas.forEach((f) => f.forEach((c, j) => { const k = `${j}|${normalizarCabecera(c)}`; veces.set(k, (veces.get(k) ?? 0) + 1); }));
  const repetida = (c: string, j: number): boolean => (veces.get(`${j}|${normalizarCabecera(c)}`) ?? 0) >= 2;
  let conDatosEncima = 0;
  filas.forEach((f, i) => {
    const bajoDatos = conDatosEncima >= 2; // SCRUM-1956q
    if (f.some(esDato)) conDatosEncima++;
    if (f.some(esDato)) return; // SCRUM-1956n
    const p = f.filter((c, j) => rolDeCabecera(c) !== null && !(bajoDatos && repetida(c, j))).length;
    if (p > puntos) { puntos = p; mejor = i + 1; }
  });
  return mejor ?? cabeceraAbreviada(filas) ?? cabeceraQueRotula(filas);
}

/**
 * SCRUM-1956m · La fila de títulos aunque el diccionario no conozca NINGUNO («Izena;Telefonoa;Posta elektronikoa»).
 * Solo corre si no la encontró lo de antes. Antes esa fila se quedaba como una fila de DATOS, estropeaba el «todo el
 * contenido a favor» de las columnas sin título y no se decidía ninguna. Es la fila de títulos si TODO esto:
 *   ① es la PRIMERA fila con dos celdas escritas o más (las de una, como el título del listado, se saltan);
 *   ② ni ella ni ninguna de encima tiene un DATO: si lo hay, el fichero empieza por clientes y no hay fila de títulos;
 *   ③ debajo hay DOS columnas de datos o más (`validaComoDato`, por mayoría estricta);
 *   ④ y tiene algo escrito encima de TODAS ellas; o encima de alguna, si además TITULA el nombre (SCRUM-2037).
 * No LEE los títulos: dice dónde están. Las columnas las decide el contenido (SCRUM-1956e) y el nombre, la persona.
 */
function cabeceraQueRotula(filas: string[][]): number | null {
  const ancho = filas.reduce((m, f) => Math.max(m, f.length), 0);
  for (let i = 0; i < filas.length; i++) {
    const f = filas[i];
    if (f.some(esDato))
      return null; // ②
    if (noVacias(f).length < 2) continue; // ①
    const debajo = filas.slice(i + 1);
    const deDatos = Array.from({ length: ancho }, (_, j) => j)
      .filter((j) => validaComoDato(debajo.map((g) => (g[j] ?? '').trim()).filter((d) => d !== '')));
    const escrita = (j: number): boolean => (f[j] ?? '').trim() !== '';
    if (deDatos.length < 2 || (!deDatos.every(escrita) && !(deDatos.some(escrita) && titulaElNombre(f, debajo)))) return null; // ③ ④
    return i + 1;
  }
  return null;
}

/**
 * SCRUM-2037 · ¿Titula esta fila la columna del nombre («NOM.», «Nombre»)? Con un título vacío encima de unos datos
 * («NOM.;xx;yy;»), es lo que la distingue de un primer cliente sin teléfono («Rosa Vidal;;sin correo;Toledo»): nadie se
 * llama «Nombre». Solo ese rol: «Local» o «Pro» abrevian una localidad o una provincia y pueden ser el valor de un
 * cliente. Un texto que se repite debajo en su columna es un valor, no un título (SCRUM-1956q).
 */
function titulaElNombre(f: string[], debajo: string[][]): boolean {
  return f.some((c, j) => rolQueNombra(c) === 'nombre'
    && !debajo.some((g) => normalizarCabecera(g[j] ?? '') === normalizarCabecera(c)));
}

/**
 * SCRUM-2037 · Sin fila de títulos, la fila que PODRÍA serlo: la primera con dos celdas escritas o más, si no trae ningún
 * DATO («yy;xx;;zz»). No se distingue de un cliente sin datos, así que se queda como fila, a la vista de la persona; pero
 * no puede impedir que el contenido de debajo decida su columna. Con un dato es de un cliente: no hay fila dudosa.
 */
function filaDudosa(filas: string[][]): number | null {
  const i = filas.findIndex((f) => noVacias(f).length >= 2);
  return i < 0 || filas[i].some(esDato) ? null : i;
}

/** ¿Es la celda un DATO comprobable (teléfono, correo, NIF o CP)? */
function esDato(celda: string): boolean {
  const c = celda.trim();
  return c !== '' && COMPROBABLES.some((r) => COMPROBADORES[r]!(c));
}

/**
 * SCRUM-1956j · La fila de títulos aunque venga abreviada («NOM.;TLF.;DOMIC.;POBL.» solo tiene una exacta). Solo
 * corre si `detectarCabecera` no encontró dos exactas. Una fila es la de títulos si TODO esto:
 *   ② nombra DOS roles distintos o más, contando las exactas y las abreviaturas MUY CLARAS de 1956i (`abreviaturaClara`,
 *      la misma definición, sin ampliarla);
 *   ③ ni ella ni ninguna fila de encima tiene un DATO: una fila con datos es de un cliente, y los títulos van antes
 *      que los datos (una fila sin datos a media lista no pasa);
 *   ④ ROTULA datos: alguna celda suya escrita tiene debajo, por mayoría, datos (`validaComoDato`). Sin eso, una fila
 *      de palabras sueltas («Dom;Local;Pro») en una lista sin datos no se distingue de unos títulos.
 * Entre las que cumplen, la que nombra más roles; a igualdad, la primera.
 */
function cabeceraAbreviada(filas: string[][]): number | null {
  if (!filas.some((f) => f.some(esDato))) return null; // ④ no hay datos que rotular (y así no se recorre en vano)
  let mejor: number | null = null;
  let puntos = 1;
  for (let i = 0; i < filas.length; i++) {
    const f = filas[i];
    if (f.some(esDato)) break;
    const roles = new Set(f.map((c) => rolDeCabecera(c) ?? abreviaturaClara(c)).filter((r) => r !== null));
    const p = roles.size;
    if (p <= puntos) continue;
    const rotulaDatos = f.some((c, j) => c.trim() !== ''
      && validaComoDato(filas.slice(i + 1).map((g) => (g[j] ?? '').trim()).filter((d) => d !== '')));
    if (!rotulaDatos) continue;
    puntos = p;
    mejor = i + 1;
  }
  return mejor;
}

/**
 * SCRUM-1956s · ¿Es un título GENÉRICO, el que pone el programa cuando la columna no tiene ninguno («Columna1»,
 * «Column 2», «COLUMNA A», «Campo3», «Unnamed: 0»)? No dice nada de la columna, pero sí que la fila es de títulos.
 */
const RE_TITULO_GENERICO = /^(?:(?:columna|coluna|column|zutabea|unnamed)[\s_.:-]*\d{1,4}|(?:columna|coluna|column|zutabea)[\s_.:-]+[a-z]|(?:col|campo|field)\d{1,4})$/;
const esTituloGenerico = (celda: string): boolean => RE_TITULO_GENERICO.test(sinTildes(celda).trim().toLowerCase());

/** Una fila con un título genérico y sin ningún dato: ni comprobable (`esDato`) ni un nombre con su teléfono. */
const esFilaGenerica = (f: string[]): boolean => f.some(esTituloGenerico) && !f.some(traeDato);
const traeDato = (celda: string): boolean => esDato(celda) || separarNombre(celda) !== null;

/**
 * SCRUM-1956s · La fila de títulos genéricos. Solo corre si no la encontró lo de antes. Va antes que los clientes: si
 * encima hay una fila con datos, no hay fila de títulos. Basta UN título genérico («Listado de clientes;Columna1»:
 * Excel, al convertir una hoja en tabla, pone el rótulo de A1 de primer título y rellena los demás).
 */
function cabeceraGenerica(filas: string[][]): number | null {
  for (let i = 0; i < filas.length; i++) {
    if (esFilaGenerica(filas[i])) return i + 1;
    if (filas[i].some(traeDato)) return null;
  }
  return null;
}

type Previa = { motivo: string | null; antesDeCabecera: boolean };

/** El rol que NOMBRA una celda como título: forma exacta del diccionario o abreviatura MUY CLARA (SCRUM-1956i). */
const rolQueNombra = (c: string): Rol | null => rolDeCabecera(c) ?? abreviaturaClara(c);

/**
 * SCRUM-1956l · ¿Es esta fila de ENCIMA de la de títulos otra fila de títulos de las MISMAS columnas («NOM.;TLF.;DOMIC.»
 * sobre «Nombre;Teléfono;Dirección»)? Antes entraba como un cliente llamado «NOM.». Lo es si TODO esto:
 *   ① no tiene ningún DATO (teléfono, correo, NIF o CP): una fila con datos es de un cliente;
 *   ② nombra DOS roles distintos o más (`rolQueNombra`, la misma definición de 1956i/1956j, sin ampliarla);
 *   ③ y cada uno de esos, en la columna en que la fila de títulos nombra ESE MISMO rol. Una fila de datos con palabras
 *      que empiezan como un título no las trae justo debajo de su título («Dom.;;Nom.» sobre «Nombre;…;Dirección»).
 * Sale con el motivo de siempre, `cabecera_repetida`: ni estados ni textos nuevos.
 */
function repiteLosTitulos(f: string[], rolesCab: (Rol | null)[]): boolean {
  if (f.some(esDato)) return false; // ①
  const roles = new Set(f.map((c, j) => {
    const rol = rolQueNombra(c);
    return rol !== null && rol === rolesCab[j] ? rol : null; // ③
  }).filter((r) => r !== null));
  return roles.size >= 2; // ②
}

// ── SCRUM-1956r · Títulos partidos en dos filas ────────────────────────────────
// Decisión del orquestador (SCRUM-1656 c.23457): dos filas de títulos seguidas se leen como UN título cuando su unión
// da un título conocido («Dirección / electrónica», «Adreça / electrònica», «Enderezo / electrónico»). Antes la primera
// mitad sola era la forma exacta de OTRO campo (dirección, no correo) y la segunda fila entraba como un cliente.

/**
 * ¿Continúa la fila `n + 1` los títulos de la fila `n` (1-based)? Sí si MÁS DE LA MITAD de sus celdas escritas, unidas
 * a la de encima, dan un título del diccionario EXACTO (`rolDeCabecera`, sin ampliarlo). Una fila de cliente con
 * «móvil» debajo de «Teléfono» une una celda de varias, y no pasa.
 */
function continuaLosTitulos(filas: string[][], n: number): boolean {
  const arriba = filas[n - 1];
  const abajo = filas[n];
  if (!arriba || !abajo) return false;
  const escritas = abajo.map((_, j) => j).filter((j) => (abajo[j] ?? '').trim() !== '');
  if (escritas.length === 0) return false;
  // Un trozo de título lleva alguna letra o cifra: «---» (la separadora de una tabla con «|») no une nada, aunque
  // «Nombre ---» se normalice a «nombre».
  const unidas = escritas.filter((j) => (arriba[j] ?? '').trim() !== '' && /[\p{L}\p{N}]/u.test(abajo[j])
    && rolDeCabecera(`${arriba[j].trim()} ${abajo[j].trim()}`) !== null);
  return unidas.length * 2 > escritas.length;
}

// ── SCRUM-2096 · Cabecera en dos filas: el grupo arriba y el campo debajo ───────

/**
 * ¿Completa la fila `abajo` los títulos de la fila `arriba`? Es la cabecera en DOS filas de un Excel con celdas
 * combinadas: un grupo arriba («Contacto», «Dirección») con sus campos debajo («Móvil», «Email», «Calle»), y los que
 * no tienen grupo, solo arriba («Cliente», «NIF»). Lo es si TODO esto:
 *   ① ninguna de las dos trae un DATO (`esDato`): una fila con datos es de alguien;
 *   ② la de abajo nombra DOS campos distintos o más, con el diccionario EXACTO (`rolDe`, sin ampliarlo);
 *   ③ donde arriba hay un título conocido, abajo no hay nada u otro título conocido. Un cliente sin datos debajo de
 *      los títulos («Marta Vidal» bajo «Nombre») no pasa;
 *   ④ y a la de abajo le falta algún campo que solo está arriba.
 * Lo usan los dos importadores (clientes y catálogo), cada uno con su diccionario.
 */
export function completaLosTitulos(arriba: readonly string[], abajo: readonly string[], rolDe: (celda: string) => string | null, esDato: (celda: string) => boolean): boolean {
  if ([...arriba, ...abajo].some((c) => (c ?? '').trim() !== '' && esDato(c))) return false; // ①
  const campos = new Set<string>();
  let leFaltaba = false;
  for (let j = 0; j < Math.max(arriba.length, abajo.length); j++) {
    if ((abajo[j] ?? '').trim() === '') {
      if (rolDe(arriba[j] ?? '') !== null) leFaltaba = true; // ④
      continue;
    }
    const rol = rolDe(abajo[j]);
    if (rolDe(arriba[j] ?? '') !== null && rol === null) return false; // ③
    if (rol !== null) campos.add(rol);
  }
  return campos.size >= 2 && leFaltaba; // ②
}

/** Los títulos de las dos filas juntos: el de abajo y, donde no hay, el de arriba. */
export const titulosEnDosFilas = (arriba: readonly string[], abajo: readonly string[]): string[] =>
  Array.from({ length: Math.max(arriba.length, abajo.length) }, (_, j) => (abajo[j] ?? '').trim() || (arriba[j] ?? '').trim());

/** ¿Es la fila `n + 1` (1-based) la segunda de una cabecera en dos filas que empieza en `n`? */
const enDosFilas = (filas: string[][], n: number): boolean =>
  n >= 1 && n < filas.length && completaLosTitulos(filas[n - 1], filas[n], rolDeCabecera, esDato);

/** Los títulos de la fila `n`, con los de la fila de debajo pegados detrás cuando la continúa, o completados (SCRUM-2096). */
function titulosDe(filas: string[][], n: number | null): string[] {
  if (n == null) return [];
  const arriba = filas[n - 1] ?? [];
  if (!continuaLosTitulos(filas, n)) return enDosFilas(filas, n) ? titulosEnDosFilas(arriba, filas[n]) : arriba;
  const abajo = filas[n];
  return Array.from({ length: Math.max(arriba.length, abajo.length) },
    (_, j) => `${(arriba[j] ?? '').trim()} ${(abajo[j] ?? '').trim()}`.trim());
}

/** La fila de títulos (`detectarCabecera`); si la elegida es la SEGUNDA mitad de unos títulos partidos o en dos filas, la primera. */
function filaDeTitulos(filas: string[][]): number | null {
  const n = detectarCabecera(filas) ?? cabeceraGenerica(filas); // SCRUM-1956s
  return n != null && n >= 2 && (continuaLosTitulos(filas, n - 1) || enDosFilas(filas, n - 1)) ? n - 1 : n;
}

function clasificarPrevia(tabla: Tabla, filaCabecera: number | null): Previa[] {
  const cab = filaCabecera != null ? tabla.filas[filaCabecera - 1] ?? [] : null;
  const firmaCab = cab && !vacia(cab) ? firmaDeCabecera(cab) : null;
  const rolesCab = titulosDe(tabla.filas, filaCabecera).map(rolQueNombra); // SCRUM-1956r: con los títulos unidos
  return tabla.filas.map((f, i) => {
    const n = i + 1;
    if (vacia(f)) return { motivo: 'fila_vacia', antesDeCabecera: false };
    if (n === filaCabecera) return { motivo: 'cabecera', antesDeCabecera: false };
    // SCRUM-1956r · La segunda mitad de unos títulos partidos es la misma fila de títulos.
    if (filaCabecera != null && n === filaCabecera + 1 && (continuaLosTitulos(tabla.filas, filaCabecera) || enDosFilas(tabla.filas, filaCabecera))) {
      return { motivo: 'cabecera', antesDeCabecera: false };
    }
    if (firmaCab !== null && firmaDeCabecera(f) === firmaCab) return { motivo: 'cabecera_repetida', antesDeCabecera: false };
    const llenas = noVacias(f);
    if (RE_TOTALES.test(sinTildes(llenas[0]))) return { motivo: 'fila_de_totales', antesDeCabecera: false };
    const antes = filaCabecera != null && n < filaCabecera;
    if (antes && repiteLosTitulos(f, rolesCab)) return { motivo: 'cabecera_repetida', antesDeCabecera: false };
    // SCRUM-1956s · «Columna1;Columna2» encima de los títulos de verdad: otra fila de títulos.
    if (antes && esFilaGenerica(f)) return { motivo: 'cabecera_repetida', antesDeCabecera: false };
    // Un título: antes de la cabecera, UNA celda y nada comprobable en ella.
    if (antes && llenas.length === 1 && !COMPROBABLES.some((r) => COMPROBADORES[r]!(llenas[0]))) {
      return { motivo: 'titulo', antesDeCabecera: true };
    }
    return { motivo: null, antesDeCabecera: antes };
  });
}

// ── ① Propuesta de columnas (el código decide) ─────────────────────────────────

function celdasDeColumna(tabla: Tabla, previa: Previa[], j: number, desde = 0): string[] {
  const out: string[] = [];
  tabla.filas.forEach((f, i) => {
    if (i < desde || previa[i].motivo !== null) return;
    const v = (f[j] ?? '').trim();
    if (v !== '') out.push(v);
  });
  return out;
}

function anchoDe(tabla: Tabla): number {
  return tabla.filas.reduce((m, f) => Math.max(m, f.length), 0);
}

/** SCRUM-1956e · Más de la MITAD de las celdas no vacías valida (estricto: la mitad justa no basta). */
function validaLaMayoria(datos: string[], rol: Rol): boolean {
  return datos.length > 0 && proporcion(datos, rol) > 0.5;
}

/**
 * SCRUM-1956e · Qué CAMPOS del cliente llena una columna con ese rol. Una cabecera RECONOCIDA de teléfono
 * (o de contacto) los reclama todos los suyos: el motor reparte cada número en móvil o fijo, sea cual sea
 * la columna. Una columna decidida por contenido reclama lo que su contenido dice: móvil si la mayoría de
 * sus celdas trae un móvil, fijo si la trae de fijo; si no hay mayoría de ninguno, los dos.
 */
function camposQueLlena(rol: Rol, datos: string[], reconocida: boolean): string[] {
  switch (rol) {
    case 'correo': return ['email'];
    case 'nif': return ['taxId'];
    case 'cp': return ['billingPostalCode'];
    case 'contacto': return ['email', 'mobile', 'phone'];
    // La dirección también llena el CP cuando lo trae dentro («C/ Industria 5, 48001 Bilbao»): `extraerCliente`
    // lo saca de ahí. Por eso una columna de números con forma de CP («Expediente») no le disputa ese campo.
    // Solo la RECONOCIDA: una dirección que sugiere el modelo no le disputa el CP a una columna «CP» (SCRUM-1956g).
    case 'direccion': return reconocida ? ['billingAddress', 'billingPostalCode'] : ['billingAddress'];
    // SCRUM-1956g · Los campos de TEXTO, para la pista del modelo (`laPistaSeTira`). En la competencia de arriba no
    // cambian nada: una candidata por contenido solo reclama correo, teléfonos, NIF o CP. El nombre se compone de
    // «nombre» y «apellidos», así que los dos llenan `name`. «notas» no reclama nada: varias columnas se suman.
    case 'nombre': case 'apellidos': return ['name'];
    case 'ciudad': return ['billingCity'];
    case 'provincia': return ['billingProvince'];
    case 'telefono': {
      if (reconocida) return ['mobile', 'phone'];
      const tels = datos.map(telefonosDe);
      const moviles = tels.filter((t) => t.some((x) => x.movil)).length * 2 > datos.length;
      const fijos = tels.filter((t) => t.some((x) => !x.movil)).length * 2 > datos.length;
      if (moviles && !fijos) return ['mobile'];
      if (fijos && !moviles) return ['phone'];
      return ['mobile', 'phone'];
    }
    default: return [];
  }
}

/**
 * `decididasEnIgnorar` (SCRUM-1956g): las columnas que el CONTENIDO validaba pero se quedaron en `ignorar` porque
 * una columna de cabecera RECONOCIDA ya llena ese campo («gana la cabecera reconocida»). Eso también es una
 * decisión del código, y la pista del modelo no la contradice. Las que perdieron sin reconocida delante
 * (ninguna gana) NO entran: esas se quedan para la persona, y ahí la pista ayuda.
 */
type Propuesta = { columnas: Columna[]; decididasEnIgnorar: Set<number> };

function proponerColumnas(tabla: Tabla, filaCabecera: number | null, previa: Previa[]): Propuesta {
  const ncol = anchoDe(tabla);
  const cab = titulosDe(tabla.filas, filaCabecera); // SCRUM-1956r
  const datosDe = Array.from({ length: ncol }, (_, j) => celdasDeColumna(tabla, previa, j));
  const columnas = Array.from({ length: ncol }, (_, j): Columna => {
    const cabecera = (cab[j] ?? '').trim();
    const datos = datosDe[j];
    const muestras = datos.slice(0, 5);
    const delDiccionario = cabecera ? rolDeCabecera(cabecera) : null;

    if (delDiccionario) {
      // La cabecera dice X; si X es comprobable y el contenido NO casa, pero casa con otro rol
      // comprobable, se corrige y SE DICE (`correccion`).
      if (COMPROBADORES[delDiccionario] && datos.length > 0 && proporcion(datos, delDiccionario) < 0.5) {
        const otro = COMPROBABLES.find((r) => r !== delDiccionario && proporcion(datos, r) >= 0.5);
        if (otro) {
          return { indice: j, cabecera, rol: otro, origen: 'contenido', muestras, correccion: { de: delDiccionario, a: otro, motivo: 'contenido_no_casa' } };
        }
      }
      return { indice: j, cabecera, rol: delDiccionario, origen: 'diccionario', muestras };
    }
    if (!cabecera && datos.length > 0) {
      // Sin cabecera: solo lo COMPROBABLE, y con TODO el contenido a favor (una nota no es nada).
      const porContenido = COMPROBABLES.find((r) => proporcion(datos, r) === 1 && (r === 'correo' || r === 'nif' || datos.length >= 2));
      if (porContenido) return { indice: j, cabecera, rol: porContenido, origen: 'contenido', muestras };
    }
    return { indice: j, cabecera, rol: 'ignorar', origen: 'ninguno', muestras };
  });

  // SCRUM-1956e · Una cabecera que NO está en el diccionario («Mov», «E-mial», «C.Post») ya no deja la
  // columna en `ignorar` a ciegas. La cabecera sigue SIN leerse (ni abreviaturas ni «se parece a»):
  // decide el CONTENIDO. Si la MAYORÍA de sus celdas no vacías valida con UNO solo de los comprobadores
  // de arriba (teléfono, correo, NIF, CP), toma ese rol con origen `contenido`. Si con eso compite por un
  // campo del cliente con otra columna, gana la de cabecera RECONOCIDA y, si no la hay, NINGUNA: se queda
  // en `ignorar` para que decida la persona. Las columnas que ya estaban decididas no se tocan.
  // SCRUM-2037 · Sin fila de títulos entran también, y compiten igual, las columnas con TODO a favor por debajo de la
  // fila dudosa (`filaDudosa`).
  const dudosa = filaCabecera == null ? filaDudosa(tabla.filas) : null;
  const candidatas = columnas.flatMap((c) => {
    if (c.origen !== 'ninguno' || (!c.cabecera && dudosa === null)) return [];
    const bajo = dudosa === null ? [] : celdasDeColumna(tabla, previa, c.indice, dudosa + 1);
    const roles = COMPROBABLES.filter((r) => (c.cabecera ? validaLaMayoria(datosDe[c.indice], r) : bajo.length >= 2 && proporcion(bajo, r) === 1));
    return roles.length === 1 ? [{ j: c.indice, rol: roles[0], campos: camposQueLlena(roles[0], datosDe[c.indice], false) }] : [];
  });
  const cuantas = new Map<string, number>();
  const cuenta = (campos: string[]) => { for (const campo of campos) cuantas.set(campo, (cuantas.get(campo) ?? 0) + 1); };
  for (const c of columnas) if (c.rol !== 'ignorar') cuenta(camposQueLlena(c.rol, datosDe[c.indice], c.origen === 'diccionario'));
  for (const k of candidatas) cuenta(k.campos);
  const deReconocida = camposDeReconocidas(columnas, datosDe, -1);
  const decididasEnIgnorar = new Set<number>();
  for (const k of candidatas) {
    if (k.campos.every((campo) => cuantas.get(campo) === 1)) columnas[k.j] = { ...columnas[k.j], rol: k.rol, origen: 'contenido' };
    else if (k.campos.some((campo) => deReconocida.has(campo))) decididasEnIgnorar.add(k.j);
  }

  // SCRUM-1956i · Lo que sigue sin decidir y tiene una cabecera que es una abreviatura MUY CLARA (`abreviaturaClara`)
  // toma ese rol con origen `abreviatura`, DESPUÉS del contenido y sin pisarlo:
  //   ⑤ si la mayoría de sus celdas valida como teléfono, correo, NIF o CP, el contenido la contradice: no se adivina
  //     (y si el contenido ya la decidió, aquí no llega);
  //   ⑥ si otra columna ya tiene ese rol, u otra abreviatura lo adivina también, compiten y no se adivina ninguna.
  // La persona lo puede cambiar en la vista previa como cualquier columna (ley ②), y el modelo puede discrepar.
  const abreviadas = columnas.flatMap((c) => {
    if (c.origen !== 'ninguno') return [];
    const rol = abreviaturaClara(c.cabecera);
    const datos = datosDe[c.indice];
    if (!rol || datos.length === 0 || validaComoDato(datos)) return [];
    return [{ j: c.indice, rol }];
  });
  const yaTienen = new Set(columnas.filter((c) => c.rol !== 'ignorar').map((c) => c.rol));
  const compiten = new Set(abreviadas.map((k) => k.rol).filter((rol, i, todos) => yaTienen.has(rol) || todos.indexOf(rol) !== i));
  for (const k of abreviadas) {
    if (!compiten.has(k.rol)) columnas[k.j] = { ...columnas[k.j], rol: k.rol, origen: 'abreviatura' };
  }

  // SCRUM-1956s · Lo último: la columna del nombre, si lleva el teléfono (o el correo) en la misma celda.
  const j = columnaDeNombreConDatos(columnas, datosDe);
  if (j !== null) columnas[j] = { ...columnas[j], rol: 'nombre', origen: 'contenido' };
  return { columnas, decididasEnIgnorar };
}

/** SCRUM-1956s · ¿Trae la mayoría estricta de las celdas un teléfono o un correo y, aparte, un texto sin cifras? */
function esColumnaJunta(datos: string[]): boolean {
  return datos.filter((d) => /^\D+$/.test(separarNombre(d)?.nombre ?? '')).length * 2 > datos.length;
}

/** SCRUM-1956s · Una columna sin decidir que es texto a secas (letras y ninguna cifra, por mayoría): puede ser un nombre. */
function esTextoSinDecidir(c: Columna, datos: string[]): boolean {
  return c.rol === 'ignorar' && datos.filter((d) => /\p{L}/u.test(d) && !/\d/.test(d)).length * 2 > datos.length;
}

/**
 * SCRUM-1956s · La columna del NOMBRE que trae el teléfono o el correo en la misma celda («Ana Gómez 600…»), o `null`.
 * Un nombre a secas sigue sin adivinarse (SCRUM-1905); aquí hay algo que comprobar. Lo es si TODO esto:
 *   ① no tiene título, o es uno genérico. Con otro («Comercial», «Portero») la columna dice qué es, y lo ve la persona;
 *   ② no está decidida, o el contenido la dio por correo (que también valida con «Ana ana@…» y perdía el nombre);
 *   ③ la mayoría estricta de sus celdas se separa (`separarNombre`) en un teléfono o un correo y un texto SIN cifras
 *      (una dirección con su teléfono las lleva);
 *   ④ es la ÚNICA así, y ninguna columna está decidida ya como nombre o apellidos;
 *   ⑤ a su izquierda no hay un texto sin decidir: podría ser el nombre, y esto, una nota («llamar al 600…»).
 * Sin estados, dudas ni textos nuevos: sale con origen `contenido` y la persona la cambia como cualquiera (ley ②).
 */
function columnaDeNombreConDatos(columnas: Columna[], datosDe: string[][]): number | null {
  if (columnas.some((c) => c.rol === 'nombre' || c.rol === 'apellidos')) return null; // ④
  const juntas = columnas.filter((c) => (c.cabecera === '' || esTituloGenerico(c.cabecera)) // ①
    && (c.rol === 'ignorar' || (c.rol === 'correo' && c.origen === 'contenido')) // ②
    && esColumnaJunta(datosDe[c.indice])); // ③
  if (juntas.length !== 1) return null; // ④
  const j = juntas[0].indice;
  if (columnas.some((c) => c.indice < j && esTextoSinDecidir(c, datosDe[c.indice]))) return null; // ⑤
  return j;
}

/** SCRUM-1956g · Los campos del cliente que ya llenan las columnas de cabecera RECONOCIDA, salvo la `excepto`. */
function camposDeReconocidas(columnas: Columna[], datosDe: string[][], excepto: number): Set<string> {
  return new Set(columnas
    .filter((c) => c.indice !== excepto && c.origen === 'diccionario' && c.rol !== 'ignorar')
    .flatMap((c) => camposQueLlena(c.rol, datosDe[c.indice], true)));
}

// ── Construcción del cliente de UNA fila ───────────────────────────────────────

type Extraccion = { cliente: ClienteImportable; dudas: Duda[]; nifs: NifDeFila[] };

const RE_DIRECCION_CON_CP = /^(.*?\S)[\s,]+(\d{5})(?:[\s,]+(.+))?$/;

/**
 * SCRUM-1956n · El nombre, sin repetir lo que ya trae otra columna de NOMBRE. Una agenda exportada trae a la vez el
 * nombre entero y sus partes («Name», «Given Name», «Family Name»; «Nome» y «Nome completo»), y pegarlas todas daba
 * «Ana Gómez Ana Gómez». Una pieza (de nombre o de apellidos) sobra si TODAS sus palabras están en otra pieza de
 * NOMBRE más larga, o igual y anterior. Si ninguna contiene a otra («Ana» + «Gómez»), se pegan como siempre.
 */
function nombreSinRepetir(nombres: string[], apellidos: string[]): string {
  const piezas = [...nombres, ...apellidos];
  const palabras = piezas.map((p) => sinTildes(p).toLowerCase().split(/\s+/).filter(Boolean));
  const sobra = (i: number) => palabras.some((q, k) => k !== i && k < nombres.length
    && palabras[i]!.every((w) => q.includes(w)) && (q.length > palabras[i]!.length || k < i));
  return piezas.filter((_, i) => !sobra(i)).join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * `separa` (SCRUM-1956s): ¿se saca de la celda del nombre el teléfono o el correo que trae?
 * `aMano` (SCRUM-1956u): columna → el NIF que la persona escribió para esa celda. Se valida aquí, como el del fichero.
 */
function extraerCliente(f: string[], roles: Rol[], separa: boolean, aMano: Map<number, string> = new Map()): Extraccion {
  const nifs: NifDeFila[] = [];
  const nombres: string[] = [];
  const apellidos: string[] = [];
  const moviles: string[] = [];
  const fijos: string[] = [];
  const correos: string[] = [];
  const notas: string[] = [];
  const dudas: Duda[] = [];
  let nif: string | null = null;
  let direccion: string | null = null;
  let cpDeDireccion: string | null = null;
  let ciudadDeDireccion: string | null = null;
  let cp: string | null = null;
  let ciudad: string | null = null;
  let provincia: string | null = null;

  const reparte = (tels: Telefono[]) => {
    for (const t of tels) (t.movil ? moviles : fijos).push(t.numero);
  };
  const telefonos = (celda: string) => reparte(telefonosDe(celda));
  // SCRUM-1956s · Lo que venía en la celda del nombre va DETRÁS de lo que traen sus propias columnas: manda la columna.
  const delNombre: { telefonos: Telefono[]; correos: string[] }[] = [];
  const nombreDe = (v: string): string => {
    const junto = separa ? separarNombre(v) : null;
    if (junto) delNombre.push(junto);
    return junto?.nombre ?? v;
  };

  roles.forEach((rol, j) => {
    const v = (f[j] ?? '').trim();
    if (v === '' || rol === 'ignorar') return;
    switch (rol) {
      case 'nombre': nombres.push(nombreDe(v)); break;
      case 'apellidos': apellidos.push(nombreDe(v)); break;
      case 'telefono': telefonos(v); break;
      case 'correo': correos.push(...correosDe(v)); break;
      case 'contacto': correos.push(...correosDe(v)); telefonos(v); break;
      case 'nif': {
        // SCRUM-1956 · Un NIF que no vale invalida EL CAMPO, no la fila: se descarta y SE DICE, como
        // el CP raro. Antes tumbaba al cliente entero (con su nombre, su móvil y su correo).
        const delFichero = nifDe(v); // SCRUM-2096: sin el «ES» de delante
        const escrito = aMano.get(j);
        const n = delFichero ?? (escrito === undefined ? null : nifDe(escrito));
        if (delFichero === null) {
          const sugerencia = sugerirNif(sinPrefijoEs(v));
          nifs.push({ columna: j, de: v, sugerencia, ...(escrito === undefined ? {} : n === null ? { escrito } : { corregido: n }) });
        }
        if (n === null) dudas.push({ motivo: 'nif_no_valido', columna: j, valor: v });
        else if (nif === null) nif = n;
        else if (nif !== n) dudas.push({ motivo: 'valor_de_mas', columna: j, valor: n });
        break;
      }
      case 'direccion': {
        const m = RE_DIRECCION_CON_CP.exec(v);
        if (m && cpDe(m[2])) {
          direccion ??= m[1].replace(/[\s,]+$/, '');
          cpDeDireccion ??= m[2];
          if (m[3]) ciudadDeDireccion ??= m[3].trim();
        } else direccion ??= v;
        break;
      }
      case 'cp': {
        const c = cpDe(v);
        if (c) cp ??= c;
        else dudas.push({ motivo: 'cp_no_valido', columna: j, valor: v });
        break;
      }
      case 'ciudad': ciudad ??= v; break;
      case 'provincia': provincia ??= v; break;
      case 'notas': notas.push(v); break;
    }
  });

  for (const d of delNombre) {
    reparte(d.telefonos);
    correos.push(...d.correos);
  }

  const unicos = (xs: string[]) => [...new Set(xs)];
  const [mobile = null, ...movilesDeMas] = unicos(moviles);
  const [phone = null, ...fijosDeMas] = unicos(fijos);
  const [email = null, ...correosDeMas] = unicos(correos);
  for (const valor of [...movilesDeMas, ...fijosDeMas, ...correosDeMas]) dudas.push({ motivo: 'valor_de_mas', valor });

  return {
    cliente: {
      name: nombreSinRepetir(nombres, apellidos),
      mobile, phone, email,
      taxId: nif,
      billingAddress: direccion,
      billingPostalCode: cp ?? cpDeDireccion,
      billingCity: ciudad ?? ciudadDeDireccion,
      billingProvince: provincia,
      notes: notas.length ? notas.join('\n') : null,
    },
    dudas,
    nifs,
  };
}

// ── La LLAVE DE IDEMPOTENCIA (aprobada en SCRUM-1905) ──────────────────────────
// Teléfono/móvil en sus formas buscables, correo sin mayúsculas o NIF normalizado. Sin ninguno de
// los tres: nombre + dirección, o nombre + CP. Dos filas (o una fila y un cliente que ya existe)
// son el MISMO cliente si comparten CUALQUIER clave. `name` solo nunca es clave (precisión 2 del
// fundador en SCRUM-578).
function clavesDe(c: ClienteImportable): string[] {
  const k: string[] = [];
  for (const t of [c.mobile, c.phone]) if (t) k.push(`tel:${t}`);
  if (c.email) k.push(`correo:${c.email.toLowerCase()}`);
  if (c.taxId) k.push(`nif:${normalizarNif(c.taxId)}`);
  if (k.length === 0) {
    const nombre = c.name.toLowerCase();
    if (c.billingAddress) k.push(`nombre+direccion:${nombre}|${c.billingAddress.toLowerCase()}`);
    if (c.billingPostalCode) k.push(`nombre+cp:${nombre}|${c.billingPostalCode}`);
  }
  return k;
}

// ── El plan ────────────────────────────────────────────────────────────────────

/** SCRUM-1956u · Tope de NIF a mano por petición, y de caracteres en cada uno. La pantalla enseña 200 filas. */
const MAX_NIFS_A_MANO = 1000;
const MAX_LARGO_NIF = 20;

/**
 * SCRUM-1956u · Los NIF a mano que se pueden aplicar, en el orden en que llegan. Vienen de fuera: lo que no tenga
 * forma, no sea de una celda de ESTA tabla, no case con lo que trae, o repita una ya vista, se ignora. Que la columna
 * siga siendo el NIF lo decide `extraerCliente`, que solo mira esto en las de NIF. Uno demasiado largo cuenta como
 * escrito y no válido, para que la pantalla lo diga.
 */
function nifsAplicables(tabla: Tabla, nifs: readonly unknown[]): NifAMano[] {
  const vistas = new Set<string>();
  const valen: NifAMano[] = [];
  for (const x of nifs) {
    if (!x || typeof x !== 'object') continue;
    const { fila, columna, de, nif } = x as Partial<NifAMano>;
    if (!Number.isInteger(fila) || !Number.isInteger(columna) || typeof de !== 'string' || typeof nif !== 'string') continue;
    const celda = (tabla.filas[fila! - 1]?.[columna!] ?? '').trim();
    if (celda === '' || celda !== de || vistas.has(`${fila}:${columna}`)) continue;
    vistas.add(`${fila}:${columna}`);
    valen.push({ fila: fila!, columna: columna!, de, nif: nif.length > MAX_LARGO_NIF ? '' : nif });
  }
  return valen;
}

/**
 * SCRUM-1956u · Aplica los NIF a mano sobre un plan YA hecho sin ellos. Solo cambia las filas corregidas: si el NIF
 * escrito es el de otra fila que se importa, cede la corregida («duplicada_en_el_fichero»). Entre dos corregidas cede
 * la última que se corrigió. Por eso se aplican en el orden de llegada y no en el del fichero.
 */
function aplicarNifsAMano(filas: FilaPlan[], nifs: NifAMano[], leer: (i: number, aMano: Map<number, string>) => Extraccion): FilaPlan[] {
  const salida = [...filas];
  const dueno = new Map<string, number>();
  for (const f of filas) for (const k of f.claves) dueno.set(k, f.fila);
  const porFila = new Map<number, Map<number, string>>();
  for (const n of nifs) {
    const suyos = porFila.get(n.fila) ?? new Map<number, string>();
    porFila.delete(n.fila); // la fila va donde su ÚLTIMA corrección
    porFila.set(n.fila, suyos.set(n.columna, n.nif));
  }
  for (const [fila, aMano] of porFila) {
    const antes = filas[fila - 1];
    if (!antes.nifs) continue; // no es una fila de cliente, o su NIF ya valía
    const { cliente, dudas, nifs: suyos } = leer(fila - 1, aMano);
    const nueva = { ...antes, dudas: [...antes.dudas.filter((d) => d.motivo === 'antes_de_la_cabecera'), ...dudas], nifs: suyos };
    salida[fila - 1] = nueva;
    if (cliente.taxId === null || antes.motivo === 'sin_nombre') continue;
    const claves = clavesDe(cliente);
    if (claves.some((k) => (dueno.get(k) ?? fila) !== fila)) {
      salida[fila - 1] = { ...nueva, estado: 'ignorada', motivo: 'duplicada_en_el_fichero', cliente: null, claves: [] };
      continue;
    }
    for (const k of claves) dueno.set(k, fila);
    salida[fila - 1] = { ...nueva, estado: 'importar', motivo: null, cliente, claves };
  }
  return salida;
}

function construirPlan(tabla: Tabla, filaCabecera: number | null, columnas: Columna[], excluidas: number[], cerebro: EstadoCerebro, nifs: readonly unknown[] = []): Plan {
  const roles = columnas.map((c) => c.rol);
  const previa = clasificarPrevia(tabla, filaCabecera);
  const fuera = new Set(excluidas);
  const vistas = new Set<string>();
  // SCRUM-1956s · «Exportado por soporte@…» encima de los títulos es una línea de señas, no un cliente con su correo: ahí
  // la celda del nombre no se separa, y la fila sigue saliendo `rechazada: solo_nombre`. Sin fila de títulos, lo mismo
  // con las filas de UNA celda de encima de la primera con dos, salvo que el nombre venga así en toda su columna.
  const juntas = roles.some((r, j) => (r === 'nombre' || r === 'apellidos') && esColumnaJunta(celdasDeColumna(tabla, previa, j)));
  const separaDesde = juntas ? 0 : tabla.filas.findIndex((f) => noVacias(f).length >= 2);

  const leer = (i: number, aMano?: Map<number, string>) => {
    const p = previa[i];
    return extraerCliente(tabla.filas[i], roles, !p.antesDeCabecera && i >= separaDesde, aMano);
  };
  const sinCorregir: FilaPlan[] = tabla.filas.map((_, i): FilaPlan => {
    const fila = i + 1;
    const base = { fila, cliente: null, dudas: [] as Duda[], claves: [] as string[] };
    if (fuera.has(fila)) return { ...base, estado: 'ignorada', motivo: 'excluida_por_la_persona' };
    const p = previa[i];
    if (p.motivo) return { ...base, estado: 'ignorada', motivo: p.motivo };

    const { cliente, dudas, nifs: nifsMalos } = leer(i);
    if (p.antesDeCabecera) dudas.unshift({ motivo: 'antes_de_la_cabecera' });
    const conDudas = { ...base, dudas, ...(nifsMalos.length ? { nifs: nifsMalos } : {}) };
    // SCRUM-1956m · Un «nombre» sin ninguna letra ni cifra («---», la fila separadora de una tabla con «|») no es un nombre.
    if (!/[\p{L}\p{N}]/u.test(cliente.name)) return { ...conDudas, estado: 'rechazada', motivo: 'sin_nombre' };
    const claves = clavesDe(cliente);
    if (claves.length === 0) return { ...conDudas, estado: 'rechazada', motivo: 'solo_nombre' };
    if (claves.some((k) => vistas.has(k))) return { ...conDudas, estado: 'ignorada', motivo: 'duplicada_en_el_fichero' };
    for (const k of claves) vistas.add(k);
    return { ...conDudas, estado: 'importar', motivo: null, cliente, claves };
  });
  const filas = aplicarNifsAMano(sinCorregir, nifsAplicables(tabla, nifs), leer);

  const plan: Plan = {
    origen: tabla.origen,
    hoja: tabla.hoja ?? null,
    ncol: columnas.length,
    mapeo: { filaCabecera, columnas: roles },
    columnas,
    filas,
    recuento: contar(filas),
    cerebro,
  };
  comprobarRecuento(plan);
  return plan;
}

function contar(filas: FilaPlan[]): Recuento {
  const n = (e: EstadoFila) => filas.filter((x) => x.estado === e).length;
  return { entrada: filas.length, importar: n('importar'), rechazadas: n('rechazada'), ignoradas: n('ignorada') };
}

/**
 * ③ LA GARANTÍA DE RECUENTO. Lanza `recuento_descuadrado` si falta una fila, sobra una, se repite
 * una, una no importada no trae motivo, o las cifras no salen de las filas.
 */
export function comprobarRecuento(plan: Pick<Plan, 'filas' | 'recuento'>): void {
  const mal = (por: string) => { throw new Error(`recuento_descuadrado: ${por}`); };
  const { filas, recuento } = plan;
  if (filas.length !== recuento.entrada) mal(`${filas.length} filas para una entrada de ${recuento.entrada}`);
  const numeros = new Set(filas.map((f) => f.fila));
  if (numeros.size !== filas.length) mal('fila repetida');
  for (let n = 1; n <= recuento.entrada; n++) if (!numeros.has(n)) mal(`falta la fila ${n}`);
  for (const f of filas) {
    if (f.estado !== 'importar' && !f.motivo) mal(`la fila ${f.fila} no trae motivo`);
    if (f.estado === 'importar' && !f.cliente) mal(`la fila ${f.fila} se importa sin cliente`);
  }
  const c = contar(filas);
  if (c.importar !== recuento.importar || c.rechazadas !== recuento.rechazadas || c.ignoradas !== recuento.ignoradas) mal('cifras que no salen de las filas');
  if (c.importar + c.rechazadas + c.ignoradas !== recuento.entrada) mal('entrada ≠ importar + rechazadas + ignoradas');
}

// ── ① El cerebro: UNA consulta, ≤ 15 filas, y su respuesta solo como sugerencia ─

const MAX_FILAS_AL_MODELO = 15;

type SalidaMapeo = { filaCabecera?: number | null; columnas: Record<string, string> };

function salidaValida(s: unknown): s is SalidaMapeo {
  if (!s || typeof s !== 'object') return false;
  const c = (s as { columnas?: unknown }).columnas;
  return !!c && typeof c === 'object' && !Array.isArray(c);
}

/** SCRUM-1956g · Los roles de TEXTO libre de la ficha: no se comprueban, y un teléfono, un correo, un NIF o un CP no
 * son ninguno de ellos. «notas» y «contacto» quedan fuera: pueden llevar teléfonos y correos dentro. */
const ROLES_DE_TEXTO: readonly Rol[] = ['nombre', 'apellidos', 'direccion', 'ciudad', 'provincia'];

// ── Los títulos en otras lenguas (SCRUM-1956n) ─────────────────────────────────
// Decisión SCRUM-1656 c.23441: la lista (`cabecerasOtrosIdiomas.ts`, escrita antes y en su propio commit) entra como
// forma EXACTA, igual que el diccionario de arriba. Va aquí, y no junto a él, porque ③ llama a `abreviaturaClara`, que
// necesita `ROLES_DE_TEXTO` ya escrito. Una forma de otra lengua entra SOLO si no es ambigua:
//   ① su forma normalizada no está ya en el diccionario. Con el mismo rol no añade nada; con OTRO rol es ambigua;
//   ② ninguna otra lengua le da otro rol;
//   ③ hoy no se adivina ya como abreviatura (SCRUM-1956i). Con otro rol sería ambigua. Con el mismo («nom», «client»,
//      «població», «municipi», «domicili») ya entra con su rol: como exacta, además, «NOM.» o «Client.» en castellano
//      (la misma forma normalizada) dejarían de salir como adivinadas y perderían su marca en la vista previa.
// No alimentan a `abreviaturaClara`: lo que se adivina por abreviatura es exactamente lo de antes.
// `lista` existe para probar ① y ② con una lista de ensayo: con la de hoy, ninguna forma cae por ellas.
type ListaDeOtrosIdiomas = Readonly<Record<string, Readonly<Partial<Record<Exclude<Rol, 'ignorar'>, readonly string[]>>>>>;
export function formasDeOtrosIdiomas(lista: ListaDeOtrosIdiomas = CABECERAS_EN_OTROS_IDIOMAS): Map<string, Rol> {
  const propias = new Set(FORMAS.map(([f]) => f));
  const roles = new Map<string, Set<Rol>>();
  const yaAdivinadas = new Set<string>();
  for (const campos of Object.values(lista)) {
    for (const [rol, titulos] of Object.entries(campos)) {
      for (const t of titulos ?? []) {
        const n = normalizarCabecera(t);
        if (!n) continue;
        if (!roles.has(n)) roles.set(n, new Set());
        roles.get(n)!.add(rol as Rol);
        if (abreviaturaClara(t) !== null) yaAdivinadas.add(n);
      }
    }
  }
  const salen = new Map<string, Rol>();
  for (const [n, r] of roles) {
    if (propias.has(n) || r.size !== 1 || yaAdivinadas.has(n)) continue;
    salen.set(n, [...r][0]!);
  }
  return salen;
}
const ROL_EN_OTRO_IDIOMA: ReadonlyMap<string, Rol> = formasDeOtrosIdiomas();

/** SCRUM-1956g · Más de la mitad de las celdas no vacías valida con ALGUNO de los comprobadores. */
function validaComoDato(datos: string[]): boolean {
  return datos.length > 0 && datos.filter((c) => COMPROBABLES.some((r) => COMPROBADORES[r]!(c))).length * 2 > datos.length;
}

/**
 * SCRUM-1956g · ¿Se tira la pista del modelo? El código COMPRUEBA; lo que ya decidió no lo discute el modelo.
 * Medido (banco de SCRUM-1949, cinta de Qwen): aceptar la pista RESTABA puntos (H 78→28, H4b 87→85).
 *   · Un rol comprobable que el contenido desmiente (desde SCRUM-1905).
 *   · (ii) Un rol de texto sobre una columna cuyas celdas, por mayoría, validan como teléfono, correo, NIF o CP.
 *   · (i) Una columna decidida por CONTENIDO (SCRUM-1956e), «ignorar» incluido: la que el contenido decidió y la
 *     que dejó en `ignorar` porque una cabecera reconocida ya llena su campo.
 *   · «ignorar» sobre una cabecera RECONOCIDA.
 * El resto sobre una columna del diccionario se queda, con `discrepa`, para preguntar (SCRUM-1905; decisión B
 * del orquestador sobre SCRUM-1956g). La regla 6 (`pisaUnCampoReconocido`) ya no tira: marca la duda (SCRUM-2098).
 */
function laPistaSeTira(j: number, rol: Rol, columnas: Columna[], datosDe: string[][], decididasEnIgnorar: Set<number>): boolean {
  const col = columnas[j];
  const datos = datosDe[j];
  if (COMPROBADORES[rol] && proporcion(datos, rol) < 0.5) return true;
  if (ROLES_DE_TEXTO.includes(rol) && validaComoDato(datos)) return true;
  if (col.origen === 'contenido' || decididasEnIgnorar.has(j)) return true;
  if (col.origen === 'diccionario' && rol === 'ignorar') return true;
  // SCRUM-1956i · Lo ADIVINADO por abreviatura, igual que lo reconocido: «ignorar» se tira (solo quita datos); otro
  // rol se queda con `discrepa: true`, a la vista, para que la persona vea que el modelo no está de acuerdo.
  if (col.origen === 'abreviatura' && rol === 'ignorar') return true;
  return false;
}

/**
 * SCRUM-1956g, regla 6 · En CUALQUIER columna, la competencia de 1956e («gana la cabecera reconocida»): un rol que
 * reclama un campo que ya llena OTRA columna de cabecera reconocida (H4b: «teléfono» sobre «TELEFONO PORTERO»).
 * SCRUM-2098 · Ya no se tira: la sugerencia se enseña con `discrepa: true` y decide la persona. Medido en SCRUM-2093,
 * tirarla le quitaba a Qwen 23 puntos en H6. Decisión del orquestador en SCRUM-2093 c.23774: la regla se queda.
 */
function pisaUnCampoReconocido(j: number, rol: Rol, columnas: Columna[], datosDe: string[][]): boolean {
  const datos = datosDe[j];
  const ocupados = camposDeReconocidas(columnas, datosDe, j);
  return camposQueLlena(rol, datos, false).some((campo) => ocupados.has(campo));
}

async function sugerenciasDelCerebro(cerebro: Cerebro, tabla: Tabla, propuesta: Propuesta, previa: Previa[]): Promise<EstadoCerebro> {
  const { columnas, decididasEnIgnorar } = propuesta;
  const estado: EstadoCerebro = { adaptador: cerebro.adaptador, consultado: false, ok: false, motivo: null, modelo: null, origen: 'codigo', tareaVersion: null };
  // Solo se pregunta si hay algo SIN decidir: un fichero que el código entiende entero no gasta. Lo ADIVINADO por
  // abreviatura cuenta como sin confirmar (SCRUM-1956i): antes eran columnas `ninguno` y se preguntaba igual.
  if (!columnas.some((c) => (c.origen === 'ninguno' || c.origen === 'abreviatura') && c.muestras.length > 0)) {
    estado.motivo = 'no_hace_falta';
    return estado;
  }
  estado.consultado = true;
  const r = await completarSinLanzar<{ ncol: number; roles: readonly Rol[]; filas: string[][] }, unknown>(cerebro, {
    tarea: 'importador.mapeo_columnas',
    entrada: { ncol: columnas.length, roles: ROLES, filas: tabla.filas.slice(0, MAX_FILAS_AL_MODELO) },
    esquemaSalida: {
      type: 'object',
      required: ['columnas'],
      properties: {
        filaCabecera: { type: ['integer', 'null'] },
        columnas: { type: 'object', additionalProperties: { enum: [...ROLES] } },
      },
    },
    presupuesto: { msMax: 10_000, tokensSalidaMax: 600 },
  });
  if (!r.ok) { estado.motivo = r.motivo; return estado; }
  if (!salidaValida(r.salida)) { estado.motivo = 'esquema_invalido'; estado.modelo = r.modelo; return estado; }
  estado.ok = true;
  estado.modelo = r.modelo;
  estado.origen = 'ia';
  estado.tareaVersion = typeof r.tareaVersion === 'string' ? r.tareaVersion : null;
  const sugeridas = r.salida.columnas;
  const datosDe = columnas.map((_, j) => celdasDeColumna(tabla, previa, j));
  columnas.forEach((col, j) => {
    const rol = sugeridas[`c${j}`];
    if (!(ROLES as readonly string[]).includes(rol) || rol === col.rol) return;
    // El código COMPRUEBA (`laPistaSeTira`): lo que el contenido desmiente o el código ya decidió no se sugiere.
    if (laPistaSeTira(j, rol as Rol, columnas, datosDe, decididasEnIgnorar)) return;
    // SCRUM-2098 · Lo que la regla 6 tumbaba sale como duda, también en una columna sin decidir.
    const duda = pisaUnCampoReconocido(j, rol as Rol, columnas, datosDe);
    col.sugerencia = { rol: rol as Rol, origen: 'modelo', modelo: r.modelo, discrepa: duda || col.origen !== 'ninguno' };
  });
  return estado;
}

// ── Las dos entradas públicas ──────────────────────────────────────────────────

/**
 * Propone el plan: fila de cabecera, rol de cada columna y estado de cada fila. Con `cerebro`, añade
 * SUGERENCIAS visibles en las columnas; el mapeo y las filas no cambian.
 *
 * SCRUM-1951 · El motor NO elige cerebro: lo trae quien llama, de `cerebroDelComercio(merchantId)`
 * (la única puerta; el tipo lo exige). Si un llamador en JS no lo pasa, no se consulta a nadie: antes
 * se creaba aquí un «ninguno» de reserva, y era una segunda puerta que D3 no habría encendido.
 */
export async function analizar(tabla: Tabla, opciones: { cerebro: Cerebro }): Promise<Plan> {
  const filaCabecera = filaDeTitulos(tabla.filas); // SCRUM-1956r
  const previa = clasificarPrevia(tabla, filaCabecera);
  const propuesta = proponerColumnas(tabla, filaCabecera, previa);
  const { columnas } = propuesta;
  const traido = (opciones as { cerebro?: Cerebro } | undefined)?.cerebro;
  const cerebro: EstadoCerebro = traido
    ? await sugerenciasDelCerebro(traido, tabla, propuesta, previa)
    : { adaptador: 'ninguno', consultado: false, ok: false, motivo: 'sin_cerebro', modelo: null, origen: 'codigo', tareaVersion: null };
  return construirPlan(tabla, filaCabecera, columnas, [], cerebro);
}

/** ② El plan con el mapeo que mandó la PERSONA en la vista previa (y las filas que excluyó). */
export function planConMapeo(tabla: Tabla, mapeo: Mapeo, excluidas: number[] = []): Plan {
  const previa = clasificarPrevia(tabla, mapeo.filaCabecera);
  const cab = titulosDe(tabla.filas, mapeo.filaCabecera); // SCRUM-1956r
  const columnas: Columna[] = mapeo.columnas.map((rol, j) => ({
    indice: j,
    cabecera: (cab[j] ?? '').trim(),
    rol,
    origen: 'persona',
    muestras: celdasDeColumna(tabla, previa, j).slice(0, 5),
  }));
  return construirPlan(tabla, mapeo.filaCabecera, columnas, excluidas, {
    adaptador: 'ninguno', consultado: false, ok: false, motivo: 'mapeo_de_la_persona', modelo: null,
    origen: 'codigo', tareaVersion: null,
  }, mapeo.nifs);
}

/** ¿Es este mapeo aplicable a esta tabla? Lo usa la ruta de ejecutar antes de tocar nada. */
export function mapeoValido(tabla: Tabla, m: unknown): m is Mapeo {
  if (!m || typeof m !== 'object') return false;
  const { filaCabecera, columnas, nifs } = m as Partial<Mapeo>;
  if (nifs !== undefined && (!Array.isArray(nifs) || nifs.length > MAX_NIFS_A_MANO)) return false; // SCRUM-1956u
  if (!Array.isArray(columnas) || columnas.length !== anchoDe(tabla)) return false;
  if (!columnas.every((r) => (ROLES as readonly string[]).includes(r as string))) return false;
  if (!columnas.includes('nombre')) return false;
  if (filaCabecera === null || filaCabecera === undefined) return true;
  return Number.isInteger(filaCabecera) && filaCabecera >= 1 && filaCabecera <= tabla.filas.length;
}
