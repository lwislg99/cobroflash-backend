// tests/_telefono-por-reloj.mjs — SCRUM-1923 · el teléfono de prueba que cambia con cada corrida.
//
// EL DEFECTO, medido el 3-dic-2026: diecisiete ficheros de `tests/` fabricaban el teléfono del cliente
// como `34600${stamp % 1000000}`, SIN rellenar. Cuando el reloj cae en un segundo de época múltiplo de
// 1000 y en sus primeros 100 ms, el resto sale de una o dos cifras y el número queda en 6 o 7 dígitos.
// `normalizePhone` exige de 8 a 15, devuelve '' y el webhook de WhatsApp CALLA: ni acuse, ni mensaje,
// ni su `[WA in]` en el log. Así cayó `scrum50-bot-albaranes` en el run de main 47118891305 a las
// 13:53:20Z (= 1796306000 s de época). Una vez cada 10.000 corridas, y sin tocar nada.
//
// De paso, el número era de rango de móvil español ORDINARIO (`+34 600…`): justo lo que SCRUM-262
// prohíbe en un dato de prueba, y su guard no lo veía porque sólo mira literales entre comillas.
//
// LA SALIDA: el rango imposible de SCRUM-262 (`telefonoDePrueba`, 11 cifras SIEMPRE) y, dentro de él,
// el bloque 340 9X XXX XXX para estos teléfonos de reloj: `9` + un dígito de CARRIL (el que cada
// fichero usaba como `34600`, `34601`… sigue separándolos) + las 6 cifras bajas del reloj, rellenas.
// Los teléfonos fijos de otros tests (`telefonoDePrueba(1003)`, `(20000002)`…) están por debajo de
// 90.000.000 el 3-dic-2026, así que no se pisan con éstos.
import { telefonoDePrueba } from '../scripts/_telefonos-prueba.mjs';

/** Primer número del bloque de reloj dentro de `telefonoDePrueba` (8 cifras). */
export const BLOQUE_DE_RELOJ = 90_000_000;

/**
 * Teléfono de prueba de 11 cifras, distinto en cada corrida.
 * @param {number} carril 0-9: separa ficheros o merchants que corren en el mismo milisegundo.
 * @param {number} n un entero ≥ 0 que cambia con la corrida (normalmente `Date.now()`); se usan sus 6 cifras bajas.
 */
export function telefonoPorReloj(carril, n) {
  if (!Number.isInteger(carril) || carril < 0 || carril > 9) throw new Error(`telefonoPorReloj: carril ${carril} fuera de 0-9`);
  if (!Number.isInteger(n) || n < 0) throw new Error(`telefonoPorReloj: ${n} no es un entero ≥ 0`);
  return telefonoDePrueba(BLOQUE_DE_RELOJ + carril * 1_000_000 + (n % 1_000_000));
}
