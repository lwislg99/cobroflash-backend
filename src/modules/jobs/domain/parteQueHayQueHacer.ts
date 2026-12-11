// SCRUM-1940 · LOS «QUÉ HAY QUE HACER» PROPIOS DEL PARTE.
//
// El parte ya HEREDA la tarea de su trabajo (`Job.queHayQueHacer`, SCRUM-1662): el GET la lee en vivo y
// no la copia. Esto es lo OTRO: puntos que el admin o el operario apuntan en el propio parte y que solo
// son de ese parte (columna `partes_trabajo.que_hay_que_hacer_propio`, JSONB, default '[]').
//
//   · Una lista de TEXTOS, sin más forma: nada los referencia desde fuera del parte.
//   · Se escriben con el PATCH del parte, entera (la pantalla manda la lista que quiere ver), y la
//     cierra el candado del contenido (`permisoDeCampos`): firmado = solo lectura.
//   · NO entran en el sello (`contenidoCanonicoParte`) ni en el PDF: ayuda de pantalla, como la tarea.

/** Tope de puntos por parte: una lista de la obra, no un documento. */
export const MAX_PUNTOS_PROPIOS = 30;
/** Tope de cada punto (caracteres, tras recortar). */
export const MAX_LARGO_PUNTO = 500;

export type LecturaPuntos =
  | { ok: true; puntos: string[] }
  | { ok: false; error: 'que_hay_que_hacer_invalido'; message: string };

/**
 * Lo que llega en `PATCH /admin/partes/:id` como `queHayQueHacerPropio`.
 * Recorta cada punto y quita los vacíos; rechaza (sin aplicar nada) lo que no es una lista de textos
 * o se pasa de los topes. `null` vacía la lista.
 */
export function leerQueHayQueHacerPropio(entrada: unknown): LecturaPuntos {
  if (entrada === null) return { ok: true, puntos: [] };
  if (!Array.isArray(entrada)) {
    return { ok: false, error: 'que_hay_que_hacer_invalido', message: 'Los puntos vienen en una lista.' };
  }
  const puntos: string[] = [];
  for (const p of entrada) {
    if (typeof p !== 'string') {
      return { ok: false, error: 'que_hay_que_hacer_invalido', message: 'Cada punto es un texto.' };
    }
    const t = p.trim();
    if (!t) continue;
    if (t.length > MAX_LARGO_PUNTO) {
      return { ok: false, error: 'que_hay_que_hacer_invalido', message: `Un punto no puede pasar de ${MAX_LARGO_PUNTO} caracteres.` };
    }
    puntos.push(t);
  }
  if (puntos.length > MAX_PUNTOS_PROPIOS) {
    return { ok: false, error: 'que_hay_que_hacer_invalido', message: `Como mucho ${MAX_PUNTOS_PROPIOS} puntos por parte.` };
  }
  return { ok: true, puntos };
}

/**
 * Lo que sale hacia la pantalla desde la fila: SIEMPRE una lista de textos no vacíos. Una fila anterior
 * al ALTER (sin la clave) o con algo raro dentro se sirve como lista vacía o filtrada, nunca rompe el GET.
 */
export function puntosDelParte(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];
  return valor.filter((p): p is string => typeof p === 'string' && p.trim() !== '').map((p) => p.trim());
}
