// src/core/http/topeDeElementos.ts — SCRUM-2036e
//
// UN TOPE GENERAL de elementos por petición, justo después de leer el JSON y antes de cualquier ruta. Se pone aquí y no
// lista a lista para que ninguna ruta, de hoy o de mañana, tenga que acordarse.
//
// Los importadores no lo rozan: mandan el fichero como TEXTO, no como lista. El censo, en docs/master/SCRUM-2036.md.
import type { NextFunction, Request, Response } from 'express';

/** Elementos de todas las listas del cuerpo, sumados. */
export const TOPE_DE_ELEMENTOS = 20_000;
/** Un objeto con más claves que éstas no es una ficha, es una lista con nombres: sus claves también cuentan. */
export const CLAVES_DE_UNA_FICHA = 1_000;

/**
 * ¿Suman las listas de `cuerpo`, anidadas incluidas, más de `tope`? Para en cuanto lo sabe.
 * Con pila propia y no recursivo: la profundidad la elige quien manda el cuerpo.
 */
export function pasaDelTope(cuerpo: unknown, tope: number = TOPE_DE_ELEMENTOS): boolean {
  const pendientes: object[] = [];
  const apuntar = (v: unknown) => {
    // Un cuerpo crudo (`Buffer`) son bytes, no una lista.
    if (typeof v === 'object' && v !== null && !ArrayBuffer.isView(v)) pendientes.push(v);
  };
  apuntar(cuerpo);
  let cuenta = 0;
  for (let actual = pendientes.pop(); actual !== undefined; actual = pendientes.pop()) {
    const dentro: unknown[] = Array.isArray(actual) ? actual : Object.values(actual);
    if (dentro === actual || dentro.length > CLAVES_DE_UNA_FICHA) cuenta += dentro.length;
    if (cuenta > tope) return true;
    for (const v of dentro) apuntar(v);
  }
  return false;
}

export function topeDeElementos(req: Request, res: Response, next: NextFunction) {
  // Con `rawBody` es un aviso firmado de Meta: lo juzga su firma, y un 413 aquí haría que lo reenviara sin fin.
  if ((req as { rawBody?: unknown }).rawBody !== undefined || !pasaDelTope(req.body)) return next();
  return res.status(413).json({
    error: 'demasiados_elementos',
    message: 'Has enviado demasiados datos de una vez. Divídelo en partes más pequeñas.',
  });
}
