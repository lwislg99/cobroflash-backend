/* public/consultoria/holo.js · SCRUM-2055: respaldo del brillo holográfico (holo.css) para navegadores sin
 * animaciones ligadas al scroll. Escribe el avance en propiedades CSS de los pocos elementos que lo usan:
 *   --sc y --fase en .iris-velo (avance de la página, 0 a 1) · --vc en cada .iris-caja (cuánto ha cruzado la pantalla).
 * Con movimiento reducido, o si el navegador ya lo hace con CSS, no hace nada. Un rAF por scroll, sin escribir layout. */
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()')) return;
  var velo = document.querySelector('.iris-velo');
  var cajas = Array.prototype.slice.call(document.querySelectorAll('.iris-caja'));
  if (!velo && !cajas.length) return;
  var pendiente = false;
  function acota(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function pinta() {
    pendiente = false;
    var alto = window.innerHeight;
    if (velo) {
      var max = document.documentElement.scrollHeight - alto;
      var p = max > 0 ? acota(window.scrollY / max) : 0;
      velo.style.setProperty('--sc', p.toFixed(4));
      velo.style.setProperty('--fase', (p < 1 ? (p * 2) % 1 : 1).toFixed(4));
    }
    cajas.forEach(function (c) {
      var r = c.getBoundingClientRect();
      c.style.setProperty('--vc', acota((alto - r.top) / (alto + r.height)).toFixed(4));
    });
  }
  function pide() { if (!pendiente) { pendiente = true; requestAnimationFrame(pinta); } }
  window.addEventListener('scroll', pide, { passive: true });
  window.addEventListener('resize', pide);
  pinta();
})();
