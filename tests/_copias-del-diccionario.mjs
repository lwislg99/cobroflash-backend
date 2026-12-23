// tests/_copias-del-diccionario.mjs — el barrido de SCRUM-820, en su propio fichero desde SCRUM-2125.
//
// Cuenta las veces que un texto TRADUCE POR SU CUENTA un estado de presupuesto: el par que define un
// diccionario —una clave `accepted` con un valor de texto en castellano— sobre el código SIN COMENTARIOS
// (si no, los párrafos que explican el defecto contarían como copias).
//
// Vive aparte para que el control positivo de `scrum820-estados-en-castellano` corra ESTE mismo barrido
// sobre un texto sembrado, y para que su mutación caiga aquí y no en el test que la caza.
import fs from 'node:fs';
import path from 'node:path';
import { soloCodigo } from './_solo-codigo.mjs';

/** Cuántas copias del diccionario hay en `texto`. */
export function copiasEnTexto(texto) {
  return [...soloCodigo(texto).matchAll(/accepted\s*:\s*['"](Aceptad[oa])['"]/g)].length;
}

/** Barre los `.js` de `dir` menos la pieza oficial. Devuelve las copias Y cuántos ficheros ha mirado. */
export function barrerCopias(dir) {
  const fuera = new Set(['api.js']); // la pieza oficial: ahí es donde TIENE que estar
  const ficheros = fs.readdirSync(dir).filter((n) => n.endsWith('.js') && !fuera.has(n));
  const copias = [];
  for (const f of ficheros) {
    const n = copiasEnTexto(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (n) copias.push([f, n]);
  }
  return { copias, mirados: ficheros.length };
}
