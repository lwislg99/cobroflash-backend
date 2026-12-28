// src/modules/system/domain/importadorCatalogo/motor.ts — SCRUM-2050 (parte A)
//
// EL PLAN de una importación de productos o de proveedores desde un Excel o un CSV. No escribe nada.
//
// Es lo común a las dos fichas (`productos.ts`, `proveedores.ts`): encontrar la fila de títulos, proponer
// qué es cada columna y clasificar CADA fila con su motivo. El lector del fichero es el de clientes
// (`leerFichero`); su motor no se reutiliza porque sus columnas y sus datos son los de un cliente.
//
// Una columna se reconoce por su título o, si la ficha lo permite (`comprobables`), por lo que hay dentro (SCRUM-2090).
// Lo que el código no reconoce no se adivina: la columna queda en `ignorar` y lo decide la persona.
// Los motivos y las dudas son CÓDIGOS: los textos de pantalla los firma el fundador (regla 39).
import { completaLosTitulos, titulosEnDosFilas, type HojaLeida, type Tabla } from '../importadorClientes/motor';
import { normalizarCabecera } from '../importarClientes.service';

export type Rol<R extends string> = R | 'ignorar';
/** SCRUM-2198ah · `roles`: de qué columnas habla. Es de dentro: quien lo use lo cambia por las columnas del archivo. */
export type Duda = { motivo: string; valor?: string; roles?: readonly string[] };
export type Lectura<D> = { datos: D; dudas: Duda[] } | { motivo: string; dudas: Duda[]; roles?: readonly string[] };
export type Mapeo<R extends string> = { filaCabecera: number | null; columnas: Rol<R>[] };

export type Ficha<R extends string, D> = {
  roles: readonly R[];
  /** Los títulos de columna que se reconocen, ya normalizados (`normalizarCabecera`). */
  titulos: Readonly<Record<R, readonly string[]>>;
  /** Títulos que se reconocen pero cuyo significado tiene que decir la persona → código de la pregunta. */
  preguntas: ReadonlyMap<string, string>;
  /** SCRUM-2090 · Lo que se reconoce también por CONTENIDO → ¿vale esta celda? Sin esto, solo por el título. */
  comprobables?: Readonly<Partial<Record<R, (celda: string) => boolean>>>;
  /** Último retoque de la propuesta (p. ej. «Descripción» es el nombre si no hay otro). */
  ajustar: (roles: Rol<R>[]) => Rol<R>[];
  /** ¿Están las columnas sin las que no se puede crear nada? */
  basta: (roles: readonly Rol<R>[]) => boolean;
  /**
   * Recibe las columnas enteras y el título de cada una (normalizado; '' si no lo tiene) y devuelve cómo se lee una
   * fila. SCRUM-2096: el título dice cómo leer lo de dentro («Descatalogado: Sí» es lo contrario de «Activo: Sí»).
   */
  lector: (columna: (rol: R) => string[], titulo: (rol: R) => string) => (celda: (rol: R) => string) => Lectura<D>;
  /** Con qué se sabe que dos filas del fichero son lo mismo. */
  claves: (datos: D) => string[];
  /** SCRUM-2099 · ¿Este título (normalizado) dice su columna AL REVÉS? Solo para DECIRLO en la vista previa. */
  alReves?: (titulo: string) => boolean;
};

export type Columna<R extends string> = {
  indice: number;
  cabecera: string;
  rol: Rol<R>;
  origen: 'diccionario' | 'contenido' | 'ninguno' | 'persona';
  pregunta: string | null;
  muestras: string[];
  /** SCRUM-2099 · Si esta columna es la de «activo», se lee al revés («Descatalogado: Sí» = no activo). */
  alReves: boolean;
};
export type EstadoFila = 'importar' | 'rechazada' | 'ignorada';
export type FilaPlan<D> = { fila: number; estado: EstadoFila; motivo: string | null; datos: D | null; dudas: Duda[]; roles?: readonly string[] };
/** SCRUM-2185e · La fila de títulos no es un producto ni un proveedor: sigue en `filas`, pero no en el recuento. */
export const seCuenta = (f: { motivo: string | null }): boolean => f.motivo !== 'cabecera';
export type Recuento = { entrada: number; importar: number; rechazadas: number; ignoradas: number };
export type Plan<R extends string, D> = {
  origen: Tabla['origen'];
  /** SCRUM-2099 · la hoja leída de un libro; `null` en un CSV o un Word. */
  hoja: HojaLeida | null;
  mapeo: Mapeo<R>;
  columnas: Columna<R>[];
  filas: FilaPlan<D>[];
  recuento: Recuento;
};

const TOTALES = new Set(['total', 'totales', 'suma', 'sumatotal']);
const anchoDe = (t: Tabla): number => t.filas.reduce((m, f) => Math.max(m, f.length), 0);
const escritas = (f: readonly string[]): string[] => f.filter((c) => c.trim() !== '');
const firma = (f: readonly string[]): string => f.map(normalizarCabecera).join('|');

function diccionario<R extends string, D>(ficha: Ficha<R, D>): Map<string, R> {
  return new Map(ficha.roles.flatMap((rol) => ficha.titulos[rol].map((t) => [t, rol] as const)));
}

/** ¿Es la celda algo que se comprueba por dentro (en proveedores: teléfono, correo o NIF)? */
const esDato = <R extends string, D>(celda: string, ficha: Ficha<R, D>): boolean => // la vacía no: es un NIF «válido»
  celda.trim() !== '' && ficha.roles.some((rol) => ficha.comprobables?.[rol]?.(celda.trim()) ?? false);

/**
 * SCRUM-2090 · Qué es una columna por lo que hay DENTRO, o `null`. Como en clientes (SCRUM-1956e): con título, la
 * MAYORÍA estricta de sus celdas escritas; sin él, todas y dos como mínimo. Si vale para dos cosas, no es ninguna.
 */
function rolPorContenido<R extends string, D>(datos: readonly string[], ficha: Ficha<R, D>, conTitulo: boolean): R | null {
  const valen = ficha.roles.filter((rol) => {
    const comprueba = ficha.comprobables?.[rol];
    if (!comprueba) return false;
    const validan = datos.filter(comprueba).length;
    return conTitulo ? validan * 2 > datos.length : datos.length >= 2 && validan === datos.length;
  });
  return valen.length === 1 ? valen[0] : null;
}

/**
 * SCRUM-2090 · La fila de títulos cuando no se conocen dos («Nom;Telèfon;Correu»). Es la primera con dos celdas
 * escritas si no hay datos en ella ni encima, si rotula TODAS las columnas que se reconocen por dentro, y si entre
 * ésas y los títulos conocidos suman dos. Dice dónde están los títulos; no los lee.
 */
function filaDeTitulosPorContenido<R extends string, D>(tabla: Tabla, ficha: Ficha<R, D>): number | null {
  const conocidos = diccionario(ficha);
  for (let i = 0; i < tabla.filas.length; i++) {
    const f = tabla.filas[i];
    if (f.some((c) => esDato(c, ficha))) return null;
    if (escritas(f).length < 2) continue;
    const debajo = tabla.filas.slice(i + 1);
    const deDatos = Array.from({ length: anchoDe(tabla) }, (_, j) => j)
      .filter((j) => rolPorContenido(escritas(debajo.map((g) => (g[j] ?? '').trim())), ficha, true) !== null);
    const porTitulo = f.filter((c, j) => !deDatos.includes(j) && conocidos.has(normalizarCabecera(c))).length;
    return deDatos.every((j) => (f[j] ?? '').trim() !== '') && deDatos.length + porTitulo >= 2 ? i + 1 : null;
  }
  return null;
}

/** SCRUM-2096 · ¿Es la fila `n + 1` (1-based) la segunda de una cabecera en DOS filas (el grupo arriba, el campo debajo)? */
function enDosFilas<R extends string, D>(tabla: Tabla, ficha: Ficha<R, D>, n: number | null): boolean {
  if (n === null || n < 1 || n >= tabla.filas.length) return false;
  const conocidos = diccionario(ficha);
  const rolDe = (c: string): string | null => { const t = normalizarCabecera(c); return conocidos.get(t) ?? (ficha.preguntas.has(t) ? t : null); };
  return completaLosTitulos(tabla.filas[n - 1], tabla.filas[n], rolDe, (c) => esDato(c, ficha));
}

/** Los títulos de la fila `n`, completados con los de debajo si la cabecera va en dos filas (SCRUM-2096). */
function titulosDe<R extends string, D>(tabla: Tabla, ficha: Ficha<R, D>, n: number | null): string[] {
  if (n === null) return [];
  return enDosFilas(tabla, ficha, n) ? titulosEnDosFilas(tabla.filas[n - 1], tabla.filas[n]) : tabla.filas[n - 1];
}

/**
 * La fila de títulos; si la elegida es la segunda de una cabecera en dos filas, la primera (SCRUM-2096).
 */
function filaDeTitulos<R extends string, D>(tabla: Tabla, ficha: Ficha<R, D>): number | null {
  const n = filaDeTitulosSuelta(tabla, ficha);
  return n !== null && enDosFilas(tabla, ficha, n - 1) ? n - 1 : n;
}

/** La fila con más títulos conocidos (mínimo dos); a igualdad, la primera. Si no la hay, la que rotula datos. */
function filaDeTitulosSuelta<R extends string, D>(tabla: Tabla, ficha: Ficha<R, D>): number | null {
  const conocidos = diccionario(ficha);
  let mejor: number | null = null;
  let puntos = 1;
  tabla.filas.forEach((f, i) => {
    const p = new Set(f.map(normalizarCabecera).filter((c) => conocidos.has(c) || ficha.preguntas.has(c))).size;
    if (p > puntos) { puntos = p; mejor = i + 1; }
  });
  if (mejor !== null) return mejor;
  return filaDeTitulosPorContenido(tabla, ficha);
}

/** Por qué una fila no es un dato, o `null` si hay que leerla. */
function motivoPrevio(tabla: Tabla, filaCabecera: number | null, enDos = false): (string | null)[] {
  const cabecera = filaCabecera === null ? null : firma(tabla.filas[filaCabecera - 1]);
  return tabla.filas.map((f, i) => {
    const llenas = escritas(f);
    if (llenas.length === 0) return 'fila_vacia';
    if (i + 1 === filaCabecera || (enDos && i === filaCabecera)) return 'cabecera'; // SCRUM-2096: y su segunda fila
    if (firma(f) === cabecera) return 'cabecera_repetida';
    if (TOTALES.has(normalizarCabecera(llenas[0]))) return 'fila_de_totales';
    if (filaCabecera !== null && i + 1 < filaCabecera) return 'antes_de_la_cabecera';
    return null;
  });
}

function construir<R extends string, D>(
  tabla: Tabla, ficha: Ficha<R, D>, mapeo: Mapeo<R>, excluidas: readonly number[],
  origen: (j: number) => Pick<Columna<R>, 'origen' | 'pregunta'>,
): Plan<R, D> {
  const previos = motivoPrevio(tabla, mapeo.filaCabecera, enDosFilas(tabla, ficha, mapeo.filaCabecera));
  const titulos = titulosDe(tabla, ficha, mapeo.filaCabecera);
  const celdas = (j: number) => tabla.filas.filter((_, i) => previos[i] === null).map((f) => (f[j] ?? '').trim()).filter((c) => c !== '');
  const donde = (rol: R) => mapeo.columnas.indexOf(rol);
  const leer = ficha.lector((rol) => (donde(rol) < 0 ? [] : celdas(donde(rol))), (rol) => normalizarCabecera(titulos[donde(rol)] ?? ''));
  const fuera = new Set(excluidas);
  const vistas = new Set<string>();

  const filas = tabla.filas.map((f, i): FilaPlan<D> => {
    const fila = i + 1;
    if (fuera.has(fila) && previos[i] !== 'cabecera') return { fila, estado: 'ignorada', motivo: 'excluida_por_la_persona', datos: null, dudas: [] };
    if (previos[i] !== null) return { fila, estado: 'ignorada', motivo: previos[i], datos: null, dudas: [] };
    const r = leer((rol) => (donde(rol) < 0 ? '' : f[donde(rol)] ?? '').trim());
    if ('motivo' in r) return { fila, estado: 'rechazada', motivo: r.motivo, datos: null, dudas: r.dudas, ...(r.roles && { roles: r.roles }) };
    const claves = ficha.claves(r.datos);
    if (claves.some((k) => vistas.has(k))) return { fila, estado: 'ignorada', motivo: 'duplicada_en_el_fichero', datos: null, dudas: r.dudas };
    for (const k of claves) vistas.add(k);
    return { fila, estado: 'importar', motivo: null, datos: r.datos, dudas: r.dudas };
  });
  const contadas = filas.filter(seCuenta);
  const n = (e: EstadoFila) => contadas.filter((x) => x.estado === e).length;
  return {
    origen: tabla.origen,
    hoja: tabla.hoja ?? null,
    mapeo,
    columnas: mapeo.columnas.map((rol, j) => ({
      indice: j, cabecera: (titulos[j] ?? '').trim(), rol, ...origen(j), muestras: celdas(j).slice(0, 5),
      alReves: ficha.alReves?.(normalizarCabecera(titulos[j] ?? '')) ?? false,
    })),
    filas,
    recuento: { entrada: contadas.length, importar: n('importar'), rechazadas: n('rechazada'), ignoradas: n('ignorada') },
  };
}

/**
 * SCRUM-2090 · Las columnas de título DESCONOCIDO que se reconocen por dentro. Si ya hay una de título conocido para
 * eso, manda ella; si dos valen para lo mismo («Tel. fijo» y «Tel. oficina»), ninguna: lo dice la persona.
 */
function columnasPorContenido<R extends string, D>(
  tabla: Tabla, ficha: Ficha<R, D>, filaCabecera: number | null, titulos: readonly string[], columnas: readonly Rol<R>[],
): Map<number, R> {
  const conocidos = diccionario(ficha);
  const puestos = new Set<Rol<R>>(columnas);
  const previos = motivoPrevio(tabla, filaCabecera, enDosFilas(tabla, ficha, filaCabecera));
  const deDatos = tabla.filas.filter((_, i) => previos[i] === null);
  const candidatas = columnas.flatMap((_, j) => {
    const titulo = titulos[j] ?? '';
    if (conocidos.has(titulo) || ficha.preguntas.has(titulo)) return [];
    const rol = rolPorContenido(escritas(deDatos.map((f) => (f[j] ?? '').trim())), ficha, titulo !== '');
    return rol === null ? [] : [{ j, rol }];
  });
  const decididas = new Map<number, R>();
  for (const { j, rol } of candidatas) {
    if (puestos.has(rol) || candidatas.filter((k) => k.rol === rol).length > 1) continue;
    decididas.set(j, rol);
  }
  return decididas;
}

/** El plan que propone el código: cada columna por su título (la que se repite, solo la primera vez) y, si no, por dentro. */
export function analizarCatalogo<R extends string, D>(tabla: Tabla, ficha: Ficha<R, D>): Plan<R, D> {
  const conocidos = diccionario(ficha);
  const filaCabecera = filaDeTitulos(tabla, ficha);
  const titulos = titulosDe(tabla, ficha, filaCabecera).map(normalizarCabecera);
  const puestos = new Set<R>();
  const propuestas = Array.from({ length: anchoDe(tabla) }, (_, j): Rol<R> => {
    const rol = conocidos.get(titulos[j] ?? '');
    if (rol === undefined || puestos.has(rol)) return 'ignorar';
    puestos.add(rol);
    return rol;
  });
  const porTitulo = ficha.ajustar(propuestas);
  const porDentro = columnasPorContenido(tabla, ficha, filaCabecera, titulos, porTitulo);
  const columnas = porTitulo.map((rol, j) => porDentro.get(j) ?? rol);
  return construir(tabla, ficha, { filaCabecera, columnas }, [], (j) => ({
    origen: porDentro.has(j) ? 'contenido' : columnas[j] === 'ignorar' ? 'ninguno' : 'diccionario',
    pregunta: ficha.preguntas.get(titulos[j] ?? '') ?? null,
  }));
}

/**
 * SCRUM-2096 · Lo que este importador sabe leer de una hoja (`hojaQueSirve` del lector): una fila de títulos con las
 * columnas imprescindibles, o con la pregunta del IVA pendiente, y alguna fila debajo. No depende de lo que conteste
 * la persona (IVA, decimales): la hoja que se analiza y la que se ejecuta son la misma.
 */
export function sirveParaCatalogo<R extends string, D>(ficha: Ficha<R, D>): (filas: string[][]) => boolean {
  return (filas) => {
    const plan = analizarCatalogo({ origen: 'xlsx', codificacion: null, filas }, ficha);
    return plan.mapeo.filaCabecera !== null
      && (ficha.basta(plan.mapeo.columnas) || plan.columnas.some((c) => c.pregunta !== null))
      && plan.filas.some((f) => f.estado !== 'ignorada');
  };
}

/** El plan con las columnas que dejó puestas la PERSONA en la vista previa, y sin las filas que quitó. */
export function planConMapeo<R extends string, D>(tabla: Tabla, ficha: Ficha<R, D>, mapeo: Mapeo<R>, excluidas: readonly number[] = []): Plan<R, D> {
  return construir(tabla, ficha, mapeo, excluidas, () => ({ origen: 'persona', pregunta: null }));
}

/** ¿Se puede aplicar a esta tabla? Cada cosa en UNA columna, y las imprescindibles puestas. */
export function mapeoValido<R extends string, D>(tabla: Tabla, ficha: Ficha<R, D>, m: unknown): m is Mapeo<R> {
  if (!m || typeof m !== 'object') return false;
  const { filaCabecera, columnas } = m as Partial<Mapeo<R>>;
  if (!Array.isArray(columnas) || columnas.length !== anchoDe(tabla)) return false;
  const puestas = columnas.filter((c) => c !== 'ignorar');
  if (!puestas.every((c) => (ficha.roles as readonly string[]).includes(c))) return false;
  if (new Set(puestas).size !== puestas.length || !ficha.basta(columnas)) return false;
  if (filaCabecera === null) return true;
  return Number.isInteger(filaCabecera) && filaCabecera! >= 1 && filaCabecera! <= tabla.filas.length;
}
