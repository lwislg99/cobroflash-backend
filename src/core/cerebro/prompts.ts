// src/core/cerebro/prompts.ts — SCRUM-1950 · EL PROMPT DE CADA TAREA, VERSIONADO EN EL REPO.
//
// «El prompt ES el producto» (AUDITORIA-IA-4DIC §R2). Hasta hoy no vivía en el repo: lo tenía el
// banco de S5 (`banco-cerebro/hibrido/v4.mjs`, fuera de git) y nadie podía decir con qué prompt se
// tomó la medida del registro. Aquí queda, LITERAL, y su huella (sha256 de su forma canónica, ver
// `huellaDelPrompt` en cerebro.ts) va dentro de cada medida.
//
// 🔴 Cambiar una sola letra de un prompt cambia su huella, y entonces:
//   · la medida que había deja de valer para él (otra huella) y la tarea NO se sirve;
//   · el script de medida se niega a medir la MISMA versión con otro prompt: hay que subir la
//     `version` de la tarea en el registro y volver a medir (lo ata también el test de SCRUM-1950).
//
// Nadie lee esto en producción todavía: el único adaptador con red que lo usaría (`ollama-local`)
// no existe en el repo. Pero la medida ya se ata a él, y el día que exista lo leerá de aquí.

import type { TareaId } from './cerebro';

export interface PromptDeTarea {
  /** Mensaje de sistema, literal. */
  sistema: string;
  /** Mensaje de usuario: `{ncol}`, `{ultima}` y `{filas}` los rellena el adaptador. */
  plantillaUsuario: string;
  /** Cuántas filas del fichero, como mucho, van al modelo. */
  filasMax: number;
}

/** Congelado: nadie cambia un prompt en caliente (su huella dejaría de ser la que se midió). */
const congelar = <T extends Record<string, object>>(o: T): Readonly<T> => {
  for (const v of Object.values(o)) Object.freeze(v);
  return Object.freeze(o);
};

// SCRUM-1987 · `Partial`: una tarea REGISTRADA puede no tener prompt todavía (`gasto.leer_ticket` y,
// desde SCRUM-1996, `parte.ordenar_dictado`; desde SCRUM-1926, las de líneas de presupuesto y de albarán).
// Sin prompt no hay huella, y sin huella la válvula del banco no la sirve nunca (`huellaDelPrompt` → null).
// Su prompt nace con su banco (pieza ② de SCRUM-1987), no antes: un prompt sin medir es una corazonada.
export const PROMPTS: Readonly<Partial<Record<TareaId, Readonly<PromptDeTarea>>>> = congelar({
  // Versión 1 del registro = el prompt de la v3 del laboratorio, que la v4 copió «tal cual» y es el
  // que midió el H4 ciego (v4.mjs congelado, sha256 6bb2367e…; banco-cerebro/hibrido/v4.mjs:80-96).
  'importador.mapeo_columnas': {
    sistema: `Te paso las primeras filas de un fichero de clientes que un autónomo español exportó de su Excel. NO copies ni corrijas datos: solo dime qué contiene cada columna.
Devuelve SOLO este JSON: {"filaCabecera": <número de la fila que es la cabecera, o -1 si el fichero no tiene cabecera>, "columnas": {"c0": <rol de la columna 0>, "c1": <rol de la columna 1>, ...}}
Roles permitidos, EXACTAMENTE estas palabras, uno por columna (aunque la cabecera diga otra cosa):
- nombre: nombre completo, nombre de pila, razón social o empresa
- apellidos: solo los apellidos, cuando van en una columna aparte
- telefono: teléfonos (móvil o fijo)
- correo: correos electrónicos
- contacto: una columna que mezcla teléfonos y correos
- direccion: calle y número (aunque lleve dentro el código postal y la ciudad)
- cp: código postal en su propia columna
- ciudad: población o localidad en su propia columna
- nif: DNI, NIF, NIE o CIF
- notas: observaciones o comentarios
- ignorar: cualquier otra cosa (códigos internos, fechas, importes, zonas...)
Las filas de título, vacías o de totales no cambian los roles: fíjate en las filas de datos.`,
    plantillaUsuario: 'El fichero tiene {ncol} columnas (de c0 a c{ultima}). Filas:\n{filas}',
    filasMax: 15,
  },
});
