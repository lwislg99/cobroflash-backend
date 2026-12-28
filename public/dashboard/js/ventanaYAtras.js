// SCRUM-1762bm · «ATRÁS» CON UNA VENTANA ABIERTA LA CIERRA, Y LA PANTALLA SE QUEDA.
//
// Las ventanas cuelgan del `body`, fuera del hueco donde el router pinta. Con «Atrás» cambiaba la pantalla de debajo y la ventana se quedaba
// encima de otra: «Cerrar trabajo» sobre Clientes. En el móvil ese gesto quiere decir «quita esto», no «vete».
//
//   · Sin nada escrito: se cierra con SU botón (✕ o Cancelar) y se sigue en la misma pantalla.
//   · Con algo escrito, una foto elegida o un trazo de firma: no se mueve nada. Para salir está su botón, que es quien lo tira.
//   · Con un envío en marcha: cerrar no lo para; el resultado se lee igual, como al cerrarla con su botón.
//
// Solo cuenta moverse por el historial («Atrás», «Adelante»). Un enlace, una dirección escrita a mano o el propio panel van a donde piden.
//
// No se apila nada en el historial al abrir: se deja que «Atrás» ocurra, se deshace y el router no se entera. Por eso este fichero
// se carga ANTES que `app.js` y que las vistas: su oyente de `hashchange` tiene que ser el primero.
(function () {
  // Facturas y clientes no entran aquí: la ventana de cliente ya se cierra sola con la dirección (SCRUM-2034).
  const APARTE = /^#(customers|customer-360|invoices|invoices-new|invoice-detail)([/?]|$)/;
  const apuntes = new WeakMap(); // ventana → lo que decían sus campos al abrirse, y si se ha tocado algo
  let volverA = null;
  let plazo = 0;

  const hijos = (n) => Array.from((n && n.children) || []);
  // Qué es una ventana lo dice `VENTANA_ABIERTA` (api.js). La hoja de los filtros, un `dialog`, ya la cierra el navegador.
  const esVentana = (n) => n.tagName !== 'DIALOG' && [n, ...hijos(n)].some((x) => x.matches(VENTANA_ABIERTA));
  const seVe = (n) => !(n.style && n.style.display === 'none');
  const laDeEncima = () => hijos(document.body).filter((n) => esVentana(n) && seVe(n)).pop() || null;
  const camposDeTexto = (n) => Array.from(n.querySelectorAll('input, textarea'))
    .filter((c) => !['checkbox', 'radio', 'file', 'hidden'].includes(c.type));

  function apuntar(ventana) {
    const nueva = !apuntes.has(ventana);
    apuntes.set(ventana, { tocada: false, antes: new Map(camposDeTexto(ventana).map((c) => [c, c.value || ''])) });
    if (!nueva) return;
    const tocar = () => { apuntes.get(ventana).tocada = true; };
    ventana.addEventListener('input', tocar);
    ventana.addEventListener('change', tocar);
    ventana.addEventListener('pointerdown', (e) => { if (e.target && e.target.tagName === 'CANVAS') tocar(); }, true);
  }

  // Lo dictado y lo que rellena el propio panel no avisan con `input`: por eso, además, se comparan los campos.
  function hayAlgoEscrito(ventana) {
    const a = apuntes.get(ventana);
    if (!a || a.tocada) return true;
    return camposDeTexto(ventana).some((c) => (c.value || '') !== (a.antes.has(c) ? a.antes.get(c) : (c.defaultValue || '')));
  }

  function alVolver() {
    clearTimeout(plazo);
    volverA = null;
    const ventana = laDeEncima();
    if (!ventana || hayAlgoEscrito(ventana)) return;
    const boton = ventana.querySelector('.modal-close, [data-cierra-ventana]');
    if (boton) boton.click();
  }

  // Cuánto se ha movido el historial en el último cambio: -1 es «Atrás», 0 es ir a un sitio nuevo. `null`: este navegador no lo dice.
  const historial = window.navigation && typeof window.navigation.addEventListener === 'function' ? window.navigation : null;
  let movido = null;
  let vuelta = 1;
  if (historial) {
    historial.addEventListener('currententrychange', (e) => {
      movido = e.navigationType === 'traverse' && e.from ? historial.currentEntry.index - e.from.index : 0;
    });
  }

  window.addEventListener('hashchange', (e) => {
    const ahora = window.location.hash;
    if (volverA === null) {
      const deDonde = String((e && e.oldURL) || '').split('#')[1];
      if (!deDonde || movido === 0 || APARTE.test('#' + deDonde) || !laDeEncima()) return;
      volverA = '#' + deDonde;
      vuelta = movido === null ? 1 : -movido;
      window.history.go(vuelta);
      // Si no hay a dónde volver, es que no era «Atrás»: que el router pinte la pantalla pedida.
      plazo = setTimeout(() => { volverA = null; window.dispatchEvent(new Event('hashchange')); }, 600);
    } else if (ahora === volverA) {
      alVolver();
    } else if (movido === null) {
      // Ha caído en otra pantalla y no se sabe hacia dónde se iba: se pinta la que dice la dirección.
      clearTimeout(plazo);
      volverA = null;
      return;
    } else if (movido * vuelta < 0) {
      window.history.go(-movido); // otro «Atrás» muy seguido: también se deshace
    }
    e.stopImmediatePropagation();
  });

  if (typeof MutationObserver !== 'function') return;
  // Se apunta al colgarla y cada vez que se enseña: las de productos y proveedores se esconden y se vuelven a usar.
  const alEnsenarla = new MutationObserver((cambios) => cambios.forEach((c) => { if (seVe(c.target) && c.oldValue && /display:\s*none/.test(c.oldValue)) apuntar(c.target); }));
  new MutationObserver((cambios) => cambios.forEach((c) => c.addedNodes.forEach((n) => {
    if (n.nodeType !== 1 || !esVentana(n)) return;
    apuntar(n);
    alEnsenarla.observe(n, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
  }))).observe(document.body, { childList: true });
})();
