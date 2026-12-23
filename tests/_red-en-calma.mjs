// tests/_red-en-calma.mjs — SCRUM-2124b
//
// Esperar a que la pantalla haya acabado con la red, sin mirar el reloj. Con 30 ms fijos y la CPU cargada, el test
// miraba una pantalla a medias: el `change` de un desplegable no devuelve la promesa del recálculo, así que nadie la
// espera. Aquí se cuentan las peticiones EN VUELO del doble de red y se espera a que no quede ninguna.
//
// Vale mientras lo que hay entre la respuesta y el pintado sean promesas: `setImmediate` corre cuando ya se han vaciado.
// Una pantalla que pinte desde un `setTimeout` propio NO la cubre esto: ahí se espera a su condición.
import { esperarCondicion } from './_espera-quieta.mjs';

const giro = () => new Promise((r) => setImmediate(r));
/** Giros seguidos sin nada en vuelo: da sitio a la petición que nace de la respuesta anterior. */
const GIROS = 5;

export function vigilarRed() {
  let enVuelo = 0;
  return {
    /** Envuelve el `fetch` del doble. Resuelve o falla igual que el de dentro. */
    vigilar: (fetch) => async (...args) => {
      enVuelo++;
      try { return await fetch(...args); } finally { enVuelo--; }
    },
    /** Espera a que no quede nada en vuelo. Si el techo vence, LANZA «NO MEDIDO» (SCRUM-681). */
    async enCalma({ techoMs = 10000 } = {}) {
      for (let seguidos = 0; seguidos < GIROS;) {
        await giro();
        if (enVuelo === 0) { seguidos++; continue; }
        seguidos = 0;
        await esperarCondicion(() => enVuelo === 0, { que: 'la red en calma (ninguna petición en vuelo)', techoMs, pasoMs: 5 });
      }
    },
  };
}
