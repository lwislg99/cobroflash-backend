// public/dashboard/js/quoteMargen.js — SCRUM-229
//
// EL MARGEN AGREGADO DEL PIE DE TOTALES, en dos funciones PURAS.
//
// Por qué viven aquí y no dentro de `recalcTotals()`: el rojo que justifica este ticket es de
// COMPORTAMIENTO —«una línea con markup no numérico produce “· 1 línea sin calcular”»— y
// `quotesView.js` es un módulo de navegador que `node:test` no puede importar (por eso sus
// guards históricos son estructurales sobre la fuente, ver `scrum139-cuadernillo.test.mjs`).
// Un guard de forma puede pasar mientras el comportamiento está mal, que es justo lo que este
// ticket viene a impedir. Extraídas, se prueban de verdad.
//
// Misma disciplina que SCRUM-228 con `desgloseEmpleado.ts`: la pieza que sostiene el invariante
// se saca a función pura para poder exigirla, y quien la usa la LLAMA en vez de reimplementarla.
//
// ⚠️ EL RECORRIDO SIGUE SIENDO UNO. `margenDeLinea` se invoca DENTRO del bucle que ya existe en
// `recalcTotals()`, sobre la línea que se está procesando. No hay segundo recorrido: dos
// recorridos distintos acaban dando dos cifras distintas.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LO QUE ESTE MÓDULO **NO** CAMBIA
//
// `safeMarkup` en `quotesView.js` sigue tratando un markup ilegible como 0 para el TOTAL, igual
// que hoy. Cambiar eso es otra decisión y otro ticket. Lo único que cambia es que el pie **lo
// dice**: el importe agregado sale solo de las líneas calculables, y las que no lo eran se
// cuentan aparte para poder nombrarlas.
(function (root) {
  'use strict';

  /** ¿Es un número de verdad? Mismo criterio que `Number.isFinite` de `quotesView.js:1003`. */
  function aNumero(valor) {
    return parseFloat(String(valor ?? '').replace(',', '.'));
  }

  /**
   * El margen de UNA línea, y si se pudo calcular.
   *
   * `calculable: false` significa **falta el dato**, no «margen cero». Son cosas distintas y la
   * pantalla no las distinguía: un markup ilegible entraba como 0 y se leía como una decisión
   * del profesional. Por eso se devuelven separados.
   *
   * El campo vacío NO es ilegible: `quotesView.js` lo normaliza a `"0"` antes de leerlo, así que
   * una línea sin margen escrito es margen 0 — deliberado, no perdido. Solo cuenta como no
   * calculable un valor que existe y no es un número (`"abc"`, `"--"`, `"1,2,3"`).
   */
  function margenDeLinea(entrada) {
    const markupCrudo = entrada && entrada.markupRaw;
    // Igual que el origen: ausencia/vacío → "0". Lo que llega aquí como texto no numérico es
    // texto que alguien escribió y no se puede interpretar.
    const markup = aNumero(String(markupCrudo ?? '').trim() === '' ? '0' : markupCrudo);
    if (!Number.isFinite(markup)) return { importe: 0, coste: 0, calculable: false };

    const qty = aNumero(entrada.qtyRaw);
    const price = aNumero(entrada.priceRaw);
    const safeQty = Number.isFinite(qty) ? qty : 0;
    const safePrice = Number.isFinite(price) ? price : 0;

    // El «margen» de YaQu es el markup que ya existe: lo que el markup añade sobre el precio
    // base. NO es beneficio real ni coste por línea — eso está fuera de alcance por decisión
    // explícita del fundador.
    const coste = safeQty * safePrice;
    return { importe: coste * (markup / 100), coste, calculable: true };
  }

  /**
   * El valor de la fila «Margen» del pie. Microcopy APROBADO por el fundador (29-jul-2026),
   * literal y no reformulable (regla 30):
   *
   *   · normal                → `18,00 € (18 %)`   importe primero, % entre paréntesis
   *   · con líneas ilegibles  → `18,00 € · 2 líneas sin calcular`
   *
   * «SIN CALCULAR», no «sin margen»: lo segundo se leería como margen cero, que es exactamente
   * la confusión que el hallazgo del `safeMarkup` demuestra que ya existe.
   *
   * Con líneas sin calcular **se omite el porcentaje** a propósito: un porcentaje agregado
   * calculado sobre una parte de las líneas se leería como si fuera el del presupuesto entero.
   */
  function textoMargen(entrada, fmt) {
    const importe = (entrada && entrada.importe) || 0;
    const coste = (entrada && entrada.coste) || 0;
    const sinCalcular = (entrada && entrada.sinCalcular) || 0;
    const dinero = fmt(importe);

    if (sinCalcular > 0) {
      const plural = sinCalcular === 1 ? '1 línea' : sinCalcular + ' líneas';
      return dinero + ' · ' + plural + ' sin calcular';
    }
    // Mismo redondeo que la fila del IVA de al lado (`effVat`), para que las dos se lean igual.
    const perc = coste > 0 ? Math.round((importe / coste) * 100) : 0;
    return dinero + ' (' + perc + ' %)';
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-1902 · EL MARGEN EN VIVO del editor, solo para el dueño (`puedeVerEconomia`).
  //
  // Plan y literales firmados por delegación: uso nº37 (SCRUM-1656 c.23145); el singular, uso nº39.
  // Este margen SÍ es coste real (el `costeUnitario` de la línea), a diferencia del de arriba, que es
  // el markup. Vive fuera del pie del documento (DOC-08 / SCRUM-598: el pie es papel del cliente), y
  // sus cifras salen del MISMO recorrido de `recalcTotals` (disciplina SCRUM-229): estas funciones se
  // LLAMAN desde ese bucle, no recorren nada por su cuenta.
  // ═══════════════════════════════════════════════════════════════════════════════════════════

  /** Semáforo firmado en el nº37 (SCRUM-1656 c.23145): ROJO <0 % · ÁMBAR 0–15 % · VERDE ≥15 %. */
  const UMBRALES_MARGEN_EN_VIVO_N37_C23145 = Object.freeze({ rojoPorDebajoDe: 0, verdeDesde: 15 });

  /**
   * El coste de UNA línea: coste unitario × cantidad, y si se sabe.
   * 🔴 Vacío, ilegible o negativo es `conocido: false`, NUNCA cero: una línea sin coste no es una
   * línea que costó cero (mismo criterio que `costeParaPayload`, SCRUM-661). Un 0 escrito sí es coste.
   */
  function costeDeLineaEnVivo(entrada) {
    const crudo = String((entrada && entrada.costeRaw) ?? '').trim();
    if (crudo === '') return { coste: 0, conocido: false };
    const unitario = Number(crudo.replace(',', '.'));
    if (!Number.isFinite(unitario) || unitario < 0) return { coste: 0, conocido: false };
    const qty = aNumero(entrada.qtyRaw);
    const safeQty = Number.isFinite(qty) ? qty : 0;
    return { coste: unitario * safeQty, conocido: true };
  }

  /** El tono del semáforo para un margen en % (el que se LEE, ya redondeado). */
  function tonoDelMargen(pct) {
    const u = UMBRALES_MARGEN_EN_VIVO_N37_C23145;
    if (pct < u.rojoPorDebajoDe) return 'rojo';
    if (pct < u.verdeDesde) return 'ambar';
    return 'verde';
  }

  /**
   * El margen del documento: `(documento − costes) / documento`, en % entero.
   * · Sin base del documento (>0) devuelve `null`: no hay panel (nº39).
   * · Con costes que faltan, `tono: null`: sin color, porque la cifra sale inflada (nº39, fail-closed).
   * · El tono se decide sobre el % redondeado, para que el color diga lo mismo que la cifra.
   */
  function margenEnVivo(entrada) {
    const costes = (entrada && entrada.costes) || 0;
    const documento = (entrada && entrada.documento) || 0;
    const faltan = (entrada && entrada.faltan) || 0;
    if (!(documento > 0)) return null;
    const margenPct = Math.round(((documento - costes) / documento) * 100) || 0;
    return { costes, documento, faltan, margenPct, tono: faltan > 0 ? null : tonoDelMargen(margenPct) };
  }

  /**
   * Los literales firmados: «Costes {X} · Documento {Y} · Margen {Z}%» (nº37) y, si faltan costes,
   * «faltan costes en {N} líneas» (nº37) o, con N=1, «falta el coste en 1 línea» (nº39).
   */
  function textosMargenEnVivo(m, fmt) {
    const resumen = 'Costes ' + fmt(m.costes) + ' · Documento ' + fmt(m.documento) + ' · Margen ' + m.margenPct + '%';
    let aviso = null;
    if (m.faltan === 1) aviso = 'falta el coste en 1 línea';
    else if (m.faltan > 1) aviso = 'faltan costes en ' + m.faltan + ' líneas';
    return { resumen, aviso };
  }

  root.margenDeLinea = margenDeLinea;
  root.textoMargen = textoMargen;
  root.UMBRALES_MARGEN_EN_VIVO_N37_C23145 = UMBRALES_MARGEN_EN_VIVO_N37_C23145;
  root.costeDeLineaEnVivo = costeDeLineaEnVivo;
  root.tonoDelMargen = tonoDelMargen;
  root.margenEnVivo = margenEnVivo;
  root.textosMargenEnVivo = textosMargenEnVivo;
})(typeof window !== 'undefined' ? window : globalThis);
