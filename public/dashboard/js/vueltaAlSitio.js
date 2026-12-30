// SCRUM-1762bx · «ATRÁS» TE DEJA DONDE ESTABAS, TAMBIÉN SI LA LISTA TARDA EN LLEGAR.
//
// El navegador recoloca la página ANTES de que se pinte la pantalla a la que vuelves, y solo lo intenta una vez: el sitio se recorta a lo que
// mide la que dejas. Con una ficha corta, Trabajos a 600 volvía a 0. Aquí se apunta el sitio al salir y, al volver, se repone cada vez que la
// página cambia de alto. Si ya no llega a esa altura, se queda lo más abajo posible.
//
// Se suelta en cuanto la persona toca algo, otra pieza mueve la página o se va a otra pantalla. Solo cuenta moverse por el historial entre dos
// pantallas: una nueva empieza arriba (SCRUM-1762br, en app.js), y los pasos dentro de una misma pantalla son cosa suya.
(function () {
  const GESTOS = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'click'];
  // Con esto cada parada del historial tiene su sitio. Un navegador que no lo trae usa la dirección, y app.js avisa al salir (`apuntarSitio`).
  const historial = window.navigation && typeof window.navigation.addEventListener === 'function' ? window.navigation : null;
  const pantallaDe = (direccion) => (String(direccion || '').split('#')[1] || '').split('?')[0];
  const sitios = new Map();
  let sujeto = null; // mientras se repone: cómo se pone en su sitio, y con qué alto se puso por última vez

  const alto = () => document.body.offsetHeight; // lo mismo que se vigila; `scrollHeight` baila unos píxeles con la animación de entrada

  function reponer() {
    sujeto.alto = alto();
    sujeto.poner();
    sujeto.puesto = window.scrollY;
  }
  // Con el mismo alto que se dejó, si la página está en otro sitio es que la ha movido alguien. Con otro alto, o si se ha quedado más arriba
  // porque ahí se acaba, es el recorte del navegador.
  function alMoverse() {
    const final = document.documentElement.scrollHeight - window.innerHeight;
    const recorte = window.scrollY < sujeto.puesto && window.scrollY >= final - 2;
    if (sujeto.alto === alto() && !recorte && Math.abs(window.scrollY - sujeto.puesto) > 2) soltar();
  }
  function soltar() {
    if (!sujeto) return;
    sujeto.vigia.disconnect();
    GESTOS.forEach((g) => window.removeEventListener(g, soltar, true));
    document.removeEventListener('scroll', alMoverse);
    sujeto = null;
  }
  function sujetar(poner) {
    soltar();
    if (typeof ResizeObserver !== 'function') { poner(); return; }
    // Avisa al empezar y en cada cambio de alto, siempre antes de que se vea: no hay salto.
    sujeto = { poner, alto: null, puesto: null, vigia: new ResizeObserver(reponer) };
    sujeto.vigia.observe(document.body);
    GESTOS.forEach((g) => window.addEventListener(g, soltar, { capture: true, passive: true }));
    document.addEventListener('scroll', alMoverse, { passive: true });
  }
  // `instant` porque la hoja lleva `scroll-behavior: smooth`. Si no llega a esa altura, el navegador lo recorta.
  function volverA(y) {
    if (typeof y !== 'number') { soltar(); return; }
    sujetar(() => window.scrollTo({ top: y, behavior: 'instant' }));
  }
  // Lo mismo para un campo al que se acaba de llevar a la persona: en Configuración llega después una tarjeta encima y lo empujaba fuera.
  window.tenerALaVista = (nodo) => { if (nodo && nodo.scrollIntoView) sujetar(() => nodo.scrollIntoView({ block: 'center', behavior: 'instant' })); };

  if (historial) {
    let aqui = pantallaDe(window.location.hash);
    historial.addEventListener('currententrychange', (e) => {
      const antes = aqui;
      aqui = pantallaDe(window.location.hash);
      if (antes === aqui) { if (e.navigationType !== 'replace') soltar(); return; }
      // Aún no se ha movido nada. Si se estaba reponiendo, el sitio bueno es el que ya estaba apuntado.
      if (!sujeto && e.from && e.navigationType !== 'replace') sitios.set(e.from.key, window.scrollY);
      if (e.navigationType === 'traverse') volverA(sitios.get(historial.currentEntry.key));
      else soltar();
    });
    return;
  }
  window.apuntarSitio = () => { sitios.set(pantallaDe(window.location.hash), window.scrollY); soltar(); };
  window.addEventListener('hashchange', () => {
    const pantalla = pantallaDe(window.location.hash);
    volverA(sitios.get(pantalla));
    sitios.delete(pantalla);
  });
})();
