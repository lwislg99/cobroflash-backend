// public/dashboard/js/distintivoIA.js
// SCRUM-1927 · EL DISTINTIVO ✦ DE PROCEDENCIA — pieza P6 de «Tu IA» (versión 1.2, SCRUM-1936).
//
// Marca lo que PROPUSO la IA para que la persona lo revise. Es el ÚNICO sitio del panel que escribe
// su marcado y sus textos: una pantalla que quiera el ✦ llama a `distintivoIA.procedencia(origen)`
// y pega lo que devuelve. Nada más.
//
// Textos: lienzo D5 firmado (firma nº46, SCRUM-1656 c.23172) — T5 a la vista, T6 de aria-label, T7
// de tooltip. NO reformular. Ficha: docs/microcopy/2026-12-04-SCRUM-1927-distintivo-ia.md.
//
// LOS CUATRO CANDADOS (SCRUM-1927; los ata tests/scrum1927-distintivo-ia.test.mjs):
//   ① jamás en un documento que sale del negocio (PDF, presupuesto del cliente, factura, WhatsApp):
//      este fichero solo lo carga el panel interno;
//   ② jamás junto a nada fiscal: los consumidores van declarados en el test, uno a uno;
//   ③ un solo componente, con tokens de DESIGN.md («Distintivo ✦ de procedencia»); el significado va
//      en texto y en aria-label, nunca solo en el color ni solo en el glifo;
//   ④ un ✦ sin `origen: 'ia'` detrás es mentira de pantalla: con cualquier otro origen devuelve ''.
//      El candado vive AQUÍ, no en cada llamada.
//
// Si la persona edita o elige lo sugerido, el ✦ se va: eso lo hace la pantalla dejando de llamar.
(function () {
  'use strict';

  const GLIFO = '✦';
  const T5_PALABRA = 'sugerido'; // T5 = «✦ sugerido»: el glifo (aria-hidden) + esta palabra
  const T6_ARIA = 'Sugerido por la IA YaQu. Revísalo.';
  const T7_AYUDA = 'Es una sugerencia de la IA YaQu. Revísala.';

  /**
   * El ✦ de procedencia, como HTML. `origen` es el que trae la respuesta del servidor; solo con
   * exactamente `'ia'` se pinta algo.
   */
  function procedencia(origen) {
    if (origen !== 'ia') return '';
    return '<span class="ia-procedencia" role="img" tabindex="0" aria-label="' + T6_ARIA + '">'
      + '<span class="ia-procedencia__glifo" aria-hidden="true">' + GLIFO + '</span> '
      + '<span class="ia-procedencia__texto">' + T5_PALABRA + '</span>'
      + '<span class="ia-procedencia__ayuda" aria-hidden="true">' + T7_AYUDA + '</span>'
      + '</span>';
  }

  // El tooltip se cierra con Escape sin mover el ratón ni el foco (WCAG 1.4.13). Uno para todo el panel.
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      const activo = document.activeElement;
      if (activo && activo.classList && activo.classList.contains('ia-procedencia')) activo.setAttribute('data-ayuda-cerrada', '');
    });
    document.addEventListener('focusout', function (e) {
      const t = e.target;
      if (t && t.classList && t.classList.contains('ia-procedencia')) t.removeAttribute('data-ayuda-cerrada');
    });
  }

  window.distintivoIA = Object.freeze({ procedencia: procedencia });
})();
