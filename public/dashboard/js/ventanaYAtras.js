// SCRUM-1762bm · «ATRÁS» CON UNA VENTANA ABIERTA LA CIERRA, Y LA PANTALLA SE QUEDA.
//
// Las ventanas cuelgan del `body`, fuera del hueco donde el router pinta. Con «Atrás» cambiaba la pantalla de debajo y la ventana se quedaba
// encima de otra: «Cerrar trabajo» sobre Clientes. En el móvil ese gesto quiere decir «quita esto», no «vete».
//
//   · Sin nada escrito: se cierra con SU botón (✕ o Cancelar) y se sigue en la misma pantalla.
//   · Con algo escrito, una foto elegida o un trazo de firma: no se mueve nada. Para salir está su botón, que es quien lo tira.
//   · Con un envío en marcha: cerrar no lo para; el resultado se lee igual, como al cerrarla con su botón.
//
// No se apila nada en el historial al abrir: se deja que «Atrás» ocurra, se vuelve hacia delante y el router no se entera. Por eso este fichero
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

  window.addEventListener('hashchange', (e) => {
    const ahora = window.location.hash;
    if (volverA === null) {
      const deDonde = String((e && e.oldURL) || '').split('#')[1];
      if (!deDonde || APARTE.test('#' + deDonde) || !laDeEncima()) return;
      volverA = '#' + deDonde;
      window.history.go(1);
      // Dos «Atrás» muy seguidos, o nada delante a lo que volver: se repone la dirección a mano.
      plazo = setTimeout(() => { window.history.pushState(null, '', volverA); alVolver(); }, 600);
    } else if (ahora === volverA) alVolver();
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
