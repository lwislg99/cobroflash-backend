// scripts/_medir-en-reposo.mjs — SCRUM-2084: medir una página cuando ha TERMINADO de moverse.
//
// `guard-contraste` esperaba 600 ms fijos y medía. En /consultoria, sin intro (que es como carga un
// navegador sin WebGL, el del CI), las cifras pasan de blanco a `transparent` con una transición de
// 700 ms: el reloj caía dentro del fundido y el guard leía un alfa de 0,004, ratio 1,01. Un rojo
// falso, y sólo a veces. Subir los 600 ms movería el sitio donde falla; no lo quitaría.
//
// QUÉ ES «EN REPOSO»: `ventanaMs` SEGUIDOS sin ninguna animación o transición finita en marcha. Con una
// sola comprobación no basta: entre el final de una animación y el principio de la siguiente hay un
// hueco, y ahí la cifra está transparente — no se mediría, en silencio.
//
// 🔴 LA COMPROBACIÓN Y LA MEDIDA VAN EN LA MISMA TAREA. Si volvieran a Node entre medias, podría
// empezar un fundido justo después de decir «quieta», y el rojo falso volvería, sólo que más raro.
//
// 🔴 ANTES DE ESPERAR SE RECORRE LA PÁGINA ENTERA. Los bloques que se revelan al bajar hasta ellos están en
// opacidad 0 mientras nadie baja, y lo invisible no se mide. Con los 600 ms fijos se medían por casualidad, a
// medio apagar: en reposo y sin recorrer, /consultoria perdía 15 textos. Después se vuelve arriba.
//
// LO QUE NO SE ESPERA: lo que no termina nunca (iteraciones infinitas) y lo que no avanza con el
// tiempo (animaciones ligadas al scroll). Esperarlas sería quedarse siempre en el tope.
//
// SI NO LLEGA AL REPOSO, LANZA: el guard lo apunta como CIEGO de esa página («no supe mirar»), nunca
// como verde ni como hallazgo.
//
// ⚠️ LÍMITE: ve animaciones y transiciones CSS y las de `element.animate()`. Un color que cambie un
// `requestAnimationFrame` a mano, sin transición, no figura en `getAnimations()`.

/** Corre DENTRO de la página: se serializa. Los globales, de `globalThis` (SCRUM-258). */
async function esperarYMedir(medir, { ventanaMs, topeMs, pasoMs }) {
  const { document, innerHeight, performance, requestAnimationFrame, scrollTo, setTimeout } = globalThis;
  const enMarcha = () => document.getAnimations().filter((a) => a.playState === 'running'
    && a.timeline === document.timeline
    && a.effect && a.effect.getComputedTiming().endTime !== Infinity);
  const empieza = performance.now();
  // Dos fotogramas: con uno no está garantizado que los IntersectionObserver ya hayan mirado. Con tope,
  // porque una página que no pinta no da fotogramas.
  const pintar = () => Promise.race([
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    new Promise((r) => setTimeout(r, 1000)),
  ]);
  while (document.readyState === 'loading' && performance.now() - empieza < topeMs) await new Promise((r) => setTimeout(r, pasoMs));
  const alto = () => document.documentElement.scrollHeight;
  for (let y = 0; y < alto() && performance.now() - empieza < topeMs; y += Math.max(1, innerHeight * 0.8)) {
    scrollTo({ top: y, behavior: 'instant' });
    await pintar();
  }
  scrollTo({ top: 0, behavior: 'instant' });
  await pintar();
  let quietaDesde = performance.now();
  for (;;) {
    const moviendose = enMarcha();
    const ahora = performance.now();
    if (moviendose.length) quietaDesde = ahora;
    else if (ahora - quietaDesde >= ventanaMs) return { medida: medir() };
    if (ahora - empieza >= topeMs) {
      return { sinReposo: moviendose.map((a) => a.animationName || a.transitionProperty || a.id || 'sin nombre') };
    }
    await new Promise((r) => setTimeout(r, pasoMs));
  }
}

/** El documento se fue a otra dirección mientras se miraba (el panel sin sesión se va a la entrada). */
const SE_FUE_A_OTRA_PAGINA = /Execution context was destroyed|Cannot find context|Execution context is not available/;

/**
 * Devuelve lo que devuelva `medir` (una función autónoma, que corre en la página) con la página en reposo.
 * Acepta la función o su texto. Lanza si en `topeMs` no hubo `ventanaMs` seguidos de quietud.
 * Si la página navega mientras se espera, se empieza de nuevo en el documento al que fue, hasta que venza
 * el mismo tope. No se cuentan intentos: una sola navegación puede tumbar dos seguidos, y cuántos depende
 * de lo rápida que sea la máquina.
 */
export async function medirEnReposo(page, medir, { ventanaMs = 600, topeMs = 20000, pasoMs = 50 } = {}) {
  const guion = `(${esperarYMedir})(${medir}, ${JSON.stringify({ ventanaMs, topeMs, pasoMs })})`;
  const vence = Date.now() + topeMs;
  let r;
  while (!r) {
    try {
      r = await page.evaluate(guion);
    } catch (e) {
      if (Date.now() >= vence || !SE_FUE_A_OTRA_PAGINA.test(String(e?.message))) throw e;
      await new Promise((sigue) => setTimeout(sigue, pasoMs));
    }
  }
  if (r.sinReposo) {
    const nombres = [...new Set(r.sinReposo)].join(', ') || 'ninguna en el último instante';
    throw new Error(`la página no se quedó quieta en ${topeMs} ms (en marcha: ${nombres})`);
  }
  return r.medida;
}
