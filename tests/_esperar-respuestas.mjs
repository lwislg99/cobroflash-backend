// tests/_esperar-respuestas.mjs — SCRUM-1762af
//
// Esperar A QUE PASE, no a un reloj. Guardar y releer son dos esperas seguidas del servidor de mentira, y se comparaban con UN
// `setTimeout` fijo: en una máquina cargada `setTimeout(5)` tarda 32 ms de mediana y hasta 65, y la cadena llegaba después.
import assert from 'node:assert/strict';

const TOPE_MS = 15000; // solo para no colgarse: nadie espera esto

/** Envuelve `ctx.fetch`. Llamar cuando ya es el del banco. */
export function vigilarPeticiones(ctx) {
  const pedir = ctx.fetch;
  let enElAire = 0;
  let pedidas = 0;
  let alPedir = () => {};
  ctx.fetch = async (...a) => {
    enElAire += 1;
    pedidas += 1;
    alPedir();
    try { return await pedir(...a); } finally { enElAire -= 1; }
  };
  /** Hasta que no quede ninguna respuesta por llegar y la vista haya hecho lo suyo con la última (que puede ser pedir otra). */
  async function quieto() {
    const tope = Date.now() + TOPE_MS;
    for (let seguidas = 0; seguidas < 3;) {
      await new Promise((r) => setTimeout(r, 0));
      seguidas = enElAire ? 0 : seguidas + 1;
      assert.ok(Date.now() < tope, '🔴 CIEGO: el servidor del banco no acaba de contestar');
    }
  }
  /** Hasta que salga la petición `n` contando desde ahora: el momento justo de «está releyendo», antes de que le contesten. Si no llega
   * a salir (guardar ha fallado y no se relee), hasta que esté quieto. */
  function hastaPedir(n) {
    const desde = pedidas;
    const sale = new Promise((r) => { alPedir = () => { if (pedidas - desde >= n) r(); }; });
    return Promise.race([sale, quieto()]);
  }
  return { quieto, hastaPedir };
}
