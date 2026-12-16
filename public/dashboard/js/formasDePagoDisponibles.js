/**
 * public/dashboard/js/formasDePagoDisponibles.js — SCRUM-2025
 *
 * «FORMAS DE PAGO QUE VERÁ EL CLIENTE» SÓLO ENSEÑA LAS QUE EL NEGOCIO PUEDE COBRAR.
 *
 * LA VÍCTIMA: el profesional sin Stripe Connect que ve ☑ Tarjeta en el editor, con la nota del
 * 0,9 % debajo, y le promete a su cliente un medio de pago que no tiene (reglas 8, 18 y 23).
 *
 * 🔴 EL CRITERIO NO VIVE AQUÍ. Qué vías tiene el negocio lo decide el servidor UNA vez, en
 * `viasDeCobro` (SCRUM-519), y llega en `GET /admin/merchant`. Esta pieza sólo lo traduce a
 * casillas; si algún día alguien quiere «afinar» aquí cuándo hay Bizum, el sitio es el servidor.
 *
 * Decisiones del orquestador (16-dic-2026, firma delegada, a las preguntas de SCRUM-2025 c.23622):
 *   · Tarjeta sin Connect → la casilla se QUITA, sin texto nuevo. A10: «Un control que no se puede
 *     usar y no puede explicar por qué, no se deshabilita: se quita.» Y sin Tarjeta, fuera también
 *     la nota del 0,9 %.
 *   · Bizum se rige por `viasDeCobro.bizum`. `false` o `null` (teléfono ilegible) → se quita, por
 *     la misma A10: no hay un literal firmado para explicarlo en el editor (c.23622 ④). `null` cae
 *     del lado seguro, igual que en el servidor.
 *   · Transferencia, por `viasDeCobro.transferencia`. Ésta SÍ tiene su motivo firmado en pantalla
 *     («(añade tu IBAN en Configuración)»), así que se queda DESACTIVADA con él, como hasta hoy.
 *   · Sin `viasDeCobro` (el perfil reducido del técnico no lo trae) → como antes de este ticket: las
 *     tres marcadas, y la transferencia con el criterio de antes (sólo si `iban` VIENE vacío y no
 *     hay CLABE), que es el del bloque «métodos HONESTOS» de `quotesView.js`.
 *
 * Pura y sin DOM, para que la suite la EJECUTE sin navegador (patrón `formaDePagoPorDefecto.js`).
 */
(function (root) {
  'use strict';

  /** Las tres casillas del editor, en su orden. Las mismas claves que `payMethods`. */
  var METODOS = ['card', 'bizum', 'transfer'];

  function esObjeto(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  /**
   * Cómo sale cada casilla para ESTE merchant: 'marcada' | 'desactivada' | 'quitada', y si se ve
   * la nota de la comisión de tarjeta.
   */
  function casillasPara(merchant) {
    var m = esObjeto(merchant) ? merchant : {};
    var vias = m.viasDeCobro;

    if (!esObjeto(vias)) {
      // Como antes de SCRUM-2025: no hay criterio del servidor y la pantalla no se lo inventa.
      var sinBanco = ('iban' in m) && !m.iban && !m.clabe;
      return { card: 'marcada', bizum: 'marcada', transfer: sinBanco ? 'desactivada' : 'marcada', notaComision: true };
    }

    var card = vias.tarjeta === true ? 'marcada' : 'quitada';
    return {
      card: card,
      bizum: vias.bizum === true ? 'marcada' : 'quitada',
      transfer: vias.transferencia === true ? 'marcada' : 'desactivada',
      notaComision: card === 'marcada',
    };
  }

  /**
   * Lo que viaja en `payMethods`, a partir de lo marcado. NUNCA una vía que no esté disponible.
   *
   * `undefined` = «sin límite» (el cliente ve todas las que el negocio tenga activas); es lo que se
   * mandaba hasta hoy con las tres marcadas, y con ninguna. Por eso sólo se manda `undefined`
   * cuando están las TRES y las tres están disponibles: con una quitada, «todas las que se pueden»
   * se manda como lista, y la tarjeta no puede colarse por el «sin límite». Nunca la lista vacía:
   * el servidor la rechaza (`payMethods` lleva `.min(1)`).
   */
  function paraElEnvio(marcadas, casillas) {
    var c = esObjeto(casillas) ? casillas : casillasPara(null);
    var lista = Array.isArray(marcadas) ? marcadas : [];
    var sel = METODOS.filter(function (k) { return lista.indexOf(k) >= 0 && c[k] === 'marcada'; });
    if (sel.length === 0 || sel.length === METODOS.length) return undefined;
    return sel;
  }

  root.formasDePagoDisponibles = {
    METODOS: METODOS,
    casillasPara: casillasPara,
    paraElEnvio: paraElEnvio,
  };
  // Para la suite, que carga este fichero con `require`.
  if (typeof module !== 'undefined' && module.exports) module.exports = root.formasDePagoDisponibles;
}(typeof window !== 'undefined' ? window : globalThis));
