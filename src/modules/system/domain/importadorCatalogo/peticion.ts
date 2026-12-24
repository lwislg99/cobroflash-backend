// src/modules/system/domain/importadorCatalogo/peticion.ts — SCRUM-2050 (parte A)
//
// Del cuerpo de la petición al PLAN, con las mismas comprobaciones para «analizar» y para «ejecutar»:
// así lo que se ejecuta no puede ser otra cosa que lo que la persona vio. No escribe nada.
import { createHash } from 'node:crypto';
import { leerFichero, type Tabla } from '../importadorClientes/motor';
import { FormatoNoAdmitido } from '../importadorClientes/odsYDocx';
import type { Codificacion } from '../importarClientes.service';
import { analizarCatalogo, mapeoValido, planConMapeo, sirveParaCatalogo, type Ficha, type Plan } from './motor';
import type { OpcionesDeTarifa } from './productos';

const MAX_FILAS = 5000; // el mismo tope que el importador de clientes
type Cuerpo = Record<string, unknown>;
export type Preparada<R extends string, D> =
  | { ok: true; huella: string; tabla: Tabla; plan: Plan<R, D> }
  | { ok: false; status: number; error: string; max?: number };

const no = (status: number, error: string, max?: number) => ({ ok: false as const, status, error, ...(max ? { max } : {}) });

export async function prepararImportacion<R extends string, D, H = D>(
  body: unknown, fichaDe: (o: OpcionesDeTarifa) => Ficha<R, D>, para: 'analizar' | 'ejecutar',
  /** SCRUM-2185 · Con qué ficha se elige la HOJA de un libro. Si con ella no sirve ninguna, con `fichaDe`. */
  fichaDeLaHoja?: (o: OpcionesDeTarifa) => Ficha<R, H>,
): Promise<Preparada<R, D>> {
  const b = (body ?? {}) as Cuerpo;
  if (typeof b.fichero !== 'string' || b.fichero === '') return no(400, 'sin_fichero');
  const bytes = Buffer.from(b.fichero, 'base64');
  const huella = createHash('sha256').update(bytes).digest('hex');
  // La huella ata la ejecución al fichero que la persona VIO en la vista previa.
  if (para === 'ejecutar' && b.huella !== huella) return no(409, 'fichero_distinto');

  const { iva = null, decimal = null, excluidas = [], mapeo } = b;
  if (iva !== null && !(typeof iva === 'number' && iva > 0 && iva < 1)) return no(400, 'iva_no_valido');
  if (decimal !== null && decimal !== ',' && decimal !== '.') return no(400, 'decimal_no_valido');
  if (!Array.isArray(excluidas) || !excluidas.every((n) => Number.isInteger(n))) return no(400, 'excluidas_no_validas');

  let tabla: Tabla;
  // SCRUM-2096 · La hoja de un libro la elige el fichero, no las respuestas: se mira con la ficha sin opciones.
  const sirve = sirveParaCatalogo(fichaDe({ iva: null, decimal: null }));
  const sirveAntes = fichaDeLaHoja ? sirveParaCatalogo(fichaDeLaHoja({ iva: null, decimal: null })) : sirve;
  const leer = (s: typeof sirve) => leerFichero(bytes, b.codificacion as Codificacion | undefined, s);
  try {
    tabla = await leer(sirveAntes);
    if (fichaDeLaHoja && !sirveAntes(tabla.filas)) tabla = await leer(sirve);
  } catch (e) { return no(400, e instanceof FormatoNoAdmitido ? 'formato_no_admitido' : 'fichero_ilegible'); }
  if (tabla.filas.length === 0) return no(400, 'fichero_vacio');
  if (tabla.filas.length > MAX_FILAS) return no(400, 'demasiadas_filas', MAX_FILAS);

  const ficha = fichaDe({ iva, decimal });
  if (para === 'analizar' && mapeo === undefined) return { ok: true, huella, tabla, plan: analizarCatalogo(tabla, ficha) };
  if (!mapeoValido(tabla, ficha, mapeo)) return no(400, 'mapeo_no_valido');
  return { ok: true, huella, tabla, plan: planConMapeo(tabla, ficha, { filaCabecera: mapeo.filaCabecera, columnas: mapeo.columnas }, excluidas) };
}
