// scripts/_margen-tanda.mjs — SCRUM-265: el margen de cada hijo de la tanda.
//
// ── EL PROBLEMA ───────────────────────────────────────────────────────────────
// El bloque QA terminó en ~28 min con un límite de 30. Nadie lo sabía: se descubrió de
// casualidad, persiguiendo otra cosa. Un hijo que acaba al 93 % de su límite y sale VERDE es
// indistinguible de uno que acaba al 10 %, porque el recibo solo guardaba
// `{exit, tests, pass, fail}` y la duración se imprimía en consola y se tiraba.
//
// Y subir el límite «a ojo» no arregla eso: deja el margen igual de invisible, solo que más
// ancho. Lo que hacía falta primero era MEDIRLO.
//
// ── CRUDO EN EL RECIBO, DERIVADO EN PANTALLA ──────────────────────────────────
// Se guardan `durMs` y `limiteMs`. El porcentaje se calcula al leer. Guardar solo el % pierde
// información y no se puede recomponer; guardar los dos permite calcular cualquier cosa después.
// Pero la CONSOLA sí imprime el porcentaje: un dato que no se ve por defecto es otra vez el dato
// que nadie mira, que es justo el defecto que este ticket viene a cerrar.
//
// ── POR QUÉ ESTE MÓDULO EXISTE (y no vive dentro del runner) ─────────────────
// `staging-gated.mjs` se ejecuta ENTERO al importarlo: es un script, no una librería. Un
// test que lo importara lanzaría una tanda. Sacando aquí las piezas puras se pueden ejercitar en
// `npm test` sin BD, sin turno y sin lanzar nada — que es la única forma de que este código
// tenga red (SCRUM-161: un artefacto que no corre en `npm test` no existe).

// ── SCRUM-2070 · EL LÍMITE POR DEFECTO, TAMBIÉN EN CRUDO ──────────────────────
// Con `limiteMs` solo, el porcentaje se mide contra el límite EFECTIVO, que incluye el override
// (GATED_CHILD_TIMEOUT_MS). La tanda real del 30-nov-2026 corrió con override a 180 min: el hijo
// QA tardó 3.669.468 ms y el recibo dijo «34 %», cuando contra su límite por defecto de entonces
// (45 min) iba al 136 %. Quien sube el override lo hace porque el defecto se quedó corto, y es
// justo entonces cuando el detector de crecimiento callaba. Por eso el recibo guarda también
// `limitePorDefectoMs` (el que tendría el hijo SIN override) y de él sale un segundo porcentaje.
// Un recibo anterior a SCRUM-2070 no lo trae: eso es un hueco declarado (`null`), no un 0 ni el
// efectivo disfrazado de defecto.

/**
 * SCRUM-265 · el margen de UN hijo, en crudo.
 * @param {number} t0Ms      instante en que se lanzó (Date.now())
 * @param {number} limiteMs  límite EFECTIVO de ese hijo (incluye GATED_CHILD_TIMEOUT_MS si lo hay)
 * @param {number} [ahoraMs] inyectable para poder probarlo sin depender del reloj
 * @param {number} [limitePorDefectoMs] SCRUM-2070 · el límite de ese hijo SIN override. Solo se
 *   escribe si es un número: quien llama con dos o tres argumentos recibe lo mismo que antes.
 */
export function medirMargen(t0Ms, limiteMs, ahoraMs = Date.now(), limitePorDefectoMs) {
  const margen = { durMs: Math.max(0, ahoraMs - t0Ms), limiteMs };
  if (typeof limitePorDefectoMs === 'number') margen.limitePorDefectoMs = limitePorDefectoMs;
  return margen;
}

/**
 * Porcentaje del límite consumido. `null` si no se puede calcular (sin margen, o límite ≤ 0):
 * mejor un hueco declarado que un 0 que se lee como «tardó nada».
 */
export function porcentajeDeLimite(margen) {
  if (!margen || typeof margen.durMs !== 'number' || typeof margen.limiteMs !== 'number') return null;
  if (!(margen.limiteMs > 0)) return null;
  return Math.round((margen.durMs / margen.limiteMs) * 100);
}

/**
 * SCRUM-2070 · porcentaje del límite POR DEFECTO consumido. `null` si el recibo no trae el campo
 * (recibo anterior a SCRUM-2070) o no se puede calcular: el mismo hueco declarado que arriba.
 */
export function porcentajeDelDefecto(margen) {
  if (!margen || typeof margen.durMs !== 'number' || typeof margen.limitePorDefectoMs !== 'number') return null;
  if (!(margen.limitePorDefectoMs > 0)) return null;
  return Math.round((margen.durMs / margen.limitePorDefectoMs) * 100);
}

/**
 * Lo que se añade a la línea de consola de cada hijo. Vacío si no hay margen que enseñar.
 * SCRUM-2070: si el límite por defecto es otro que el efectivo (hay override), imprime LOS DOS.
 */
export function textoDeMargen(margen) {
  const pct = porcentajeDeLimite(margen);
  if (pct === null) return '';
  const pctDefecto = porcentajeDelDefecto(margen);
  if (pctDefecto === null || margen.limitePorDefectoMs === margen.limiteMs) return ` · ${pct}% del límite`;
  return ` · ${pct}% del límite · ${pctDefecto}% del límite por defecto`;
}

/** SCRUM-2070 · ¿tardó más que su límite por defecto? `null` si el recibo no trae el dato. */
export function superaElDefecto(margen) {
  if (porcentajeDelDefecto(margen) === null) return null;
  return margen.durMs > margen.limitePorDefectoMs;
}

/**
 * SCRUM-2070 · el informe de márgenes de un recibo, para quien LO LEE
 * (`scripts/verificar-evidencia-tanda.mjs`). Hasta este ticket el porcentaje solo lo imprimía la
 * consola del runner y nadie lo volvía a leer.
 *
 * Es AVISO y no rojo: una tanda verde con override sigue siendo evidencia de que los tests pasan.
 * Lo que dice el aviso es otra cosa: que sin el override ese hijo habría muerto por tiempo, y que
 * el límite por defecto (`HEAVY_MS`/`LIGHT_MS`, en `scripts/_timeouts-tanda.mjs`) se ha quedado corto.
 *
 * Nunca devuelve vacío: sin recibo, sin márgenes o sin el campo nuevo, lo dice.
 * @param {object|null} recibo  el JSON del recibo ya parseado, o null si no hay recibo legible
 */
export function informeDeMargenes(recibo) {
  const cab = 'MÁRGENES de la tanda (SCRUM-265 · SCRUM-2070)';
  if (!recibo || typeof recibo !== 'object') return `\n${cab}: sin recibo que leer.\n`;
  const margenes = recibo.margenes;
  if (!margenes || typeof margenes !== 'object') {
    return `\n${cab}: el recibo no trae márgenes (es anterior a SCRUM-265): no sé cuánto le faltó a cada hijo.\n`;
  }
  const claves = Object.keys(margenes);
  const lineas = [`\n${cab} · ${claves.length} ${claves.length === 1 ? 'hijo' : 'hijos'} en el recibo`];
  const avisos = [];
  for (const clave of claves) {
    const m = margenes[clave];
    if (m === MARGEN_SIN_ARRANCAR) { lineas.push(`  · ${clave}: no se lanzó`); continue; }
    if (porcentajeDeLimite(m) === null) { lineas.push(`  · ${clave}: margen ilegible en el recibo`); continue; }
    const durS = Math.round(m.durMs / 1000);
    const conDefecto = porcentajeDelDefecto(m) !== null;
    lineas.push(`  · ${clave}: ${durS} s${conDefecto ? textoDeMargenCompleto(m) : textoDeMargen(m)}` +
      (conDefecto ? '' : ' · sin límite por defecto en el recibo (anterior a SCRUM-2070): no sé si el override lo tapó'));
    if (superaElDefecto(m)) {
      const defS = Math.round(m.limitePorDefectoMs / 1000);
      avisos.push(m.limiteMs > m.limitePorDefectoMs
        ? `  ⚠️  AVISO ${clave}: tardó ${durS} s, MÁS que su límite por defecto (${defS} s). El override lo cubrió; ` +
          'sin él habría muerto por tiempo. El límite por defecto se ha quedado corto (scripts/_timeouts-tanda.mjs).'
        : `  ⚠️  AVISO ${clave}: tardó ${durS} s, MÁS que su límite por defecto (${defS} s): agotó su límite.`);
    }
  }
  return `${lineas.concat(avisos).join('\n')}\n`;
}

/** Los dos porcentajes siempre (el informe del lector los quiere aunque coincidan). */
function textoDeMargenCompleto(margen) {
  return ` · ${porcentajeDeLimite(margen)}% del límite · ${porcentajeDelDefecto(margen)}% del límite por defecto`;
}

/**
 * ¿El hijo murió por agotar su límite?
 *
 * Vive aquí, y no inline en el runner, para que la rama del timeout se pueda probar con un
 * resultado REAL de `spawnSync` desde un test — que es el caso que motiva el ticket entero y el
 * más fácil de dar por bueno sin verlo.
 *
 * Los tres síntomas, MEDIDOS en Windows (no supuestos): al vencer el límite `spawnSync` mata al
 * hijo con `killSignal` y devuelve `status=null`, `signal='SIGTERM'` y `error.code='ETIMEDOUT'`.
 */
export function esAbortadoPorTiempo(res) {
  if (!res) return false;
  return res.error?.code === 'ETIMEDOUT' || (res.status === null && res.signal != null);
}

/**
 * ── EL CASO DEL HIJO QUE NO ARRANCÓ, DECLARADO ────────────────────────────────
 *
 * `null` significa **no llegó a lanzarse** (la tanda abortó antes de su turno: turno perdido,
 * preflight en rojo…). Un hijo que SÍ se lanzó tiene SIEMPRE su entrada con los dos números,
 * incluso si murió por timeout o crasheó — porque `durMs` se puede medir en cuanto `spawnSync`
 * devuelve, pase lo que pase.
 *
 * O sea que no existe el estado intermedio «arrancó pero no sé cuánto tardó», y por eso NO hace
 * falta un cero que signifique dos cosas: el hueco es `null` y lo medido es un objeto. Se
 * distinguen por su forma, no por su valor.
 */
export const MARGEN_SIN_ARRANCAR = null;

/** Mapa inicial: todos los hijos declarados, ninguno arrancado todavía. */
export function margenesVacios(claves) {
  return Object.fromEntries(claves.map((c) => [c, MARGEN_SIN_ARRANCAR]));
}
