// src/modules/system/domain/importadorCatalogo/motor.ts — SCRUM-2050 (parte A)
//
// EL PLAN de una importación de productos o de proveedores desde un Excel o un CSV. No escribe nada.
//
// Es lo común a las dos fichas (`productos.ts`, `proveedores.ts`): encontrar la fila de títulos, proponer
// qué es cada columna y clasificar CADA fila con su motivo. El lector del fichero es el de clientes
// (`leerFichero`); su motor no se reutiliza porque sus columnas y sus datos son los de un cliente.
//
// Lo que el código no reconoce no se adivina: la columna queda en `ignorar` y lo decide la persona.
// Los motivos y las dudas son CÓDIGOS: los textos de pantalla los firma el fundador (regla 39).
import type { Tabla } from '../importadorClientes/motor';
import { normalizarCabecera } from '../importarClientes.service';

export type Rol<R extends string> = R | 'ignorar';
export type Duda = { motivo: string; valor?: string };
export type Lectura<D> = { datos: D; dudas: Duda[] } | { motivo: string; dudas: Duda[] };
export type Mapeo<R extends string> = { filaCabecera: number | null; columnas: Rol<R>[] };

export type Ficha<R extends string, D> = {
  roles: readonly R[];
  /** Los títulos de columna que se reconocen, ya normalizados (`normalizarCabecera`). */
  titulos: Readonly<Record<R, readonly string[]>>;
  /** Títulos que se reconocen pero cuyo significado tiene que decir la persona → código de la pregunta. */
  preguntas: ReadonlyMap<string, string>;
  /** Último retoque de la propuesta (p. ej. «Descripción» es el nombre si no hay otro). */
  ajustar: (roles: Rol<R>[]) => Rol<R>[];
  /** ¿Están las columnas sin las que no se puede crear nada? */
  basta: (roles: readonly Rol<R>[]) => boolean;
  /** Recibe las columnas enteras y devuelve cómo se lee una fila. */
  lector: (columna: (rol: R) => string[]) => (celda: (rol: R) => string) => Lectura<D>;
  /** Con qué se sabe que dos filas del fichero son lo mismo. */
  claves: (datos: D) => string[];
};

export type Columna<R extends string> = {
  indice: number;
  cabecera: string;
  rol: Rol<R>;
  origen: 'diccionario' | 'ninguno' | 'persona';
  pregunta: string | null;
  muestras: string[];
};
export type EstadoFila = 'importar' | 'rechazada' | 'ignorada';
export type FilaPlan<D> = { fila: number; estado: EstadoFila; motivo: string | null; datos: D | null; dudas: Duda[] };
export type Recuento = { entrada: number; importar: number; rechazadas: number; ignoradas: number };
export type Plan<R extends string, D> = {
  origen: Tabla['origen'];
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

/** La fila con más títulos conocidos (mínimo dos); a igualdad, la primera. */
function filaDeTitulos<R extends string, D>(tabla: Tabla, ficha: Ficha<R, D>): number | null {
  const conocidos = diccionario(ficha);
  let mejor: number | null = null;
  let puntos = 1;
  tabla.filas.forEach((f, i) => {
    const p = new Set(f.map(normalizarCabecera).filter((c) => conocidos.has(c) || ficha.preguntas.has(c))).size;
    if (p > puntos) { puntos = p; mejor = i + 1; }
  });
  return mejor;
}

/** Por qué una fila no es un dato, o `null` si hay que leerla. */
function motivoPrevio(tabla: Tabla, filaCabecera: number | null): (string | null)[] {
  const cabecera = filaCabecera === null ? null : firma(tabla.filas[filaCabecera - 1]);
  return tabla.filas.map((f, i) => {
    const llenas = escritas(f);
    if (llenas.length === 0) return 'fila_vacia';
    if (i + 1 === filaCabecera) return 'cabecera';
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
  const previos = motivoPrevio(tabla, mapeo.filaCabecera);
  const titulos = mapeo.filaCabecera === null ? [] : tabla.filas[mapeo.filaCabecera - 1];
  const celdas = (j: number) => tabla.filas.filter((_, i) => previos[i] === null).map((f) => (f[j] ?? '').trim()).filter((c) => c !== '');
  const donde = (rol: R) => mapeo.columnas.indexOf(rol);
  const leer = ficha.lector((rol) => (donde(rol) < 0 ? [] : celdas(donde(rol))));
  const fuera = new Set(excluidas);
  const vistas = new Set<string>();

  const filas = tabla.filas.map((f, i): FilaPlan<D> => {
    const fila = i + 1;
    if (fuera.has(fila)) return { fila, estado: 'ignorada', motivo: 'excluida_por_la_persona', datos: null, dudas: [] };
    if (previos[i] !== null) return { fila, estado: 'ignorada', motivo: previos[i], datos: null, dudas: [] };
    const r = leer((rol) => (donde(rol) < 0 ? '' : f[donde(rol)] ?? '').trim());
    if ('motivo' in r) return { fila, estado: 'rechazada', motivo: r.motivo, datos: null, dudas: r.dudas };
    const claves = ficha.claves(r.datos);
    if (claves.some((k) => vistas.has(k))) return { fila, estado: 'ignorada', motivo: 'duplicada_en_el_fichero', datos: null, dudas: r.dudas };
    for (const k of claves) vistas.add(k);
    return { fila, estado: 'importar', motivo: null, datos: r.datos, dudas: r.dudas };
  });
  const n = (e: EstadoFila) => filas.filter((x) => x.estado === e).length;
  return {
    origen: tabla.origen,
    mapeo,
    columnas: mapeo.columnas.map((rol, j) => ({ indice: j, cabecera: (titulos[j] ?? '').trim(), rol, ...origen(j), muestras: celdas(j).slice(0, 5) })),
    filas,
    recuento: { entrada: filas.length, importar: n('importar'), rechazadas: n('rechazada'), ignoradas: n('ignorada') },
  };
}

/** El plan que propone el código: cada columna por su título, y la que se repite, solo la primera vez. */
export function analizarCatalogo<R extends string, D>(tabla: Tabla, ficha: Ficha<R, D>): Plan<R, D> {
  const conocidos = diccionario(ficha);
  const filaCabecera = filaDeTitulos(tabla, ficha);
  const titulos = filaCabecera === null ? [] : tabla.filas[filaCabecera - 1].map(normalizarCabecera);
  const puestos = new Set<R>();
  const propuestas = Array.from({ length: anchoDe(tabla) }, (_, j): Rol<R> => {
    const rol = conocidos.get(titulos[j] ?? '');
    if (rol === undefined || puestos.has(rol)) return 'ignorar';
    puestos.add(rol);
    return rol;
  });
  const columnas = ficha.ajustar(propuestas);
  return construir(tabla, ficha, { filaCabecera, columnas }, [], (j) => ({
    origen: columnas[j] === 'ignorar' ? 'ninguno' : 'diccionario',
    pregunta: ficha.preguntas.get(titulos[j] ?? '') ?? null,
  }));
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
