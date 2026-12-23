// public/dashboard/js/cuerpoDelDocumentoSuelto.js — SCRUM-600 (DOC-10)
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// EL CUERPO QUE VIAJA A `POST /admin/invoices`. UN SOLO SITIO, Y ES EL PUNTO DEL FICHERO.
//
// DOC-10 le da a la factura suelta el front del presupuesto. En cuanto hay DOS pantallas que
// emiten el mismo documento, la pregunta que decide el ticket es «¿producen exactamente la
// misma factura?» — mismo cuerpo, mismo total, mismos datos guardados.
//
// 🔴 Esa pregunta NO se responde con un guard que compare dos implementaciones: se responde
// haciendo que no haya dos. Aquí vive la única composición del cuerpo, y la llaman las dos
// pantallas. Divergencia IMPOSIBLE por construcción, que gana a divergencia vigilada.
//
// ── LA REGLA DE LA FILA VACÍA ES LA DEL MODAL, Y SE CONSERVA LITERAL ──────────────────
// `!concept && !precio` (el precio TAL COMO SE ESCRIBIÓ, no su número): una fila sin concepto y
// sin precio se ignora, una fila con sólo precio VIAJA y el servidor la rechaza nombrando lo que
// falta. Es la regla que la factura suelta lleva teniendo desde A0.3, y se conserva porque el
// control que decide DOC-10 es que la pantalla nueva emita lo mismo que la vieja: «mejorarla»
// aquí haría que las dos pantallas produjeran cuerpos distintos con la misma entrada.
//
// ⚠️ HALLAZGO ARRASTRADO, NO INTRODUCIDO NI ARREGLADO (regla 37): `Number('1,5')` es `NaN`, así
// que una coma decimal en cantidad o precio manda `NaN` y el servidor la rechaza. El formulario
// del presupuesto sí acepta la coma (`parseFloat(String(v).replace(',', '.'))`). Se conserva el
// trato del modal a propósito —cambiarlo rompería la equivalencia que este ticket verifica— y
// queda declarado para que se arregle en los DOS sitios a la vez, que es donde se decide.
//
// 🔴 ESTO NO ES CAMINO DE EMISIÓN (regla 38). Compone el cuerpo de una petición en el navegador;
// quién numera la serie, quién sella y qué se guarda sigue siendo del servidor, intacto. La
// forma del cuerpo que aquí se compone es la que `validarFacturaSuelta` ya exigía.
//
// ⚠️ El IVA entra en PORCENTAJE (lo que teclea un profesional) y sale en FRACCIÓN (0.21), que es
// la convención de `Invoice.lines` en todo el árbol. La conversión vive AQUÍ y en ningún otro
// sitio: confundirlas multiplicaría el IVA por cien sin que nada fallara.
(function () {
  /**
   * SCRUM-1805 ① (1787k) · el descuento de la línea, con el criterio de `descuentoParaPayload`
   * (`quoteDescuentos.js`): vacío, ilegible o ≤ 0 → la clave NO viaja; por encima de 100, 100. Se
   * escribe aquí y no se llama a aquél porque este fichero se carga SOLO (la suite lo ejecuta sin
   * `window.quoteDescuentos`). La coma decimal se acepta, como en el campo del presupuesto. El
   * servidor quiere un NÚMERO con dos decimales como máximo: una cadena sería un 400.
   */
  function dtoParaElCuerpo(valor) {
    var t = String(valor == null ? '' : valor).trim().replace(',', '.');
    if (!t) return null;
    var n = Number(t);
    if (!isFinite(n) || n <= 0) return null;
    return Math.min(100, n);
  }

  /**
   * @param {string|number} cliente  el `value` del selector de cliente, tal cual.
   * @param {Array<{concepto:string, cantidad:string, precio:string, iva:string, descripcion?:string, dto?:string}>} filas
   *        las filas TAL COMO SE ESCRIBIERON. Cadenas, no números ya convertidos: la regla de la
   *        fila vacía mira el precio ESCRITO, y un `0` y un campo en blanco no son lo mismo.
   * @param {{payMethods?:string[], dueDate?:string}} [condiciones] SCRUM-1805 ① (1787f): lo del paso
   *        «Condiciones» de la factura. Sin este parámetro el cuerpo sale EXACTAMENTE como antes.
   * @returns {{customerId:number, lines:Array<{concept:string, qty:number, price:number, tax:number, description?:string, dto?:number}>, payMethods?:string[], dueDate?:string}}
   */
  function cuerpoDelDocumentoSuelto(cliente, filas, condiciones) {
    var lines = [];
    var todas = Array.isArray(filas) ? filas : [];
    for (var i = 0; i < todas.length; i++) {
      var f = todas[i] || {};
      var concept = String(f.concepto == null ? '' : f.concepto).trim();
      var precioEscrito = String(f.precio == null ? '' : f.precio);
      if (!concept && !precioEscrito) continue; // fila vacía se ignora
      var linea = {
        concept: concept,
        qty: Number(f.cantidad),
        price: Number(precioEscrito),
        tax: Number(f.iva) / 100,
      };
      // SCRUM-1805 ① (1787k) · la descripción y el descuento viajan como claves propias, y sólo si
      // hay algo: una línea sin ellas sigue siendo el mismo objeto de antes. La descripción NO se
      // pega al `concept` (decisión (a), registro de SCRUM-1805): el concepto que se sella no cambia.
      var descripcion = String(f.descripcion == null ? '' : f.descripcion).trim();
      if (descripcion) linea.description = descripcion;
      var dto = dtoParaElCuerpo(f.dto);
      if (dto !== null) linea.dto = dto;
      lines.push(linea);
    }
    var cuerpo = { customerId: Number(cliente), lines: lines };
    if (condiciones) {
      // `undefined` = todas las activas (el criterio de `selectedPayMethods` y de `Invoice.payMethods`).
      if (Array.isArray(condiciones.payMethods) && condiciones.payMethods.length) {
        cuerpo.payMethods = condiciones.payMethods.slice();
      }
      if (typeof condiciones.dueDate === 'string' && condiciones.dueDate) cuerpo.dueDate = condiciones.dueDate;
    }
    return cuerpo;
  }

  /**
   * EL MENSAJE DEL SERVIDOR, SI ES PRESENTABLE. La segunda pieza que las dos pantallas comparten.
   *
   * Devuelve la frase que manda la ruta del documento suelto —«Falta el cliente de la factura.»,
   * «La factura necesita al menos una línea.»: castellano, escrito para leerse— o CADENA VACÍA
   * cuando no hay nada que enseñar. Una sola decisión para las dos pantallas.
   *
   * 🔴 DEVUELVE '' Y NO EL RESPALDO, Y ESO ES EL PUNTO ENTERO DE SU FORMA. Se escribió primero
   * al revés —recibiendo `rotulosDelDocumento` y devolviendo ya el texto final— y METÍA UN NIVEL
   * entre el rótulo aprobado y el sitio donde se pinta. Medido: el censo de SCRUM-601 sigue UN
   * nivel de indirección, así que los DOS textos de `errorAlEmitir()` desaparecían del censo
   * entero —16 literales que dependen del flag pasaban a 14— y con ellos la vigilancia de que
   * un merchant en modo justificante no lea «factura». Los textos seguían siendo correctos y
   * seguían llegando a la pantalla: lo que se perdía era quien los mira.
   *
   * Así, el respaldo `rotulosDelDocumento.errorAlEmitir()` se queda ESCRITO EN CADA PANTALLA,
   * pegado a su `setAlert`/`textContent`, que es la forma que el censo sabe leer. Un envoltorio
   * no es neutral si esconde el texto de quien lo vigila (la lección literal de SCRUM-776).
   *
   * ⚠️ Y el `.message` del servidor se queda AQUÍ DENTRO, lejos de todo pintor: el trinquete de
   * SCRUM-644 prohíbe pintar un `.message` crudo, y lo que sale de aquí ya no lo es.
   *
   * SCRUM-1233m · qué es presentable lo decide `mensajeParaPersona` (api.js), que index.html carga
   * antes. Se busca AL LLAMAR y no al cargar: la suite ejecuta este fichero solo, sin api.js.
   *
   * @param {any} e el error de `apiRequest`.
   * @returns {string} la frase para la persona, o '' si no hay ninguna.
   */
  function mensajeDelServidor(e) {
    return window.mensajeParaPersona(e, '');
  }

  var api = {
    cuerpoDelDocumentoSuelto: cuerpoDelDocumentoSuelto,
    mensajeDelServidor: mensajeDelServidor,
  };

  // El `typeof window` es lo que permite que la suite CARGUE este fichero y EJECUTE la
  // composición de verdad, en vez de auditarla leyéndola. Mismo idioma que `tiposDeIva.js`.
  if (typeof window !== 'undefined') window.documentoSuelto = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}());
