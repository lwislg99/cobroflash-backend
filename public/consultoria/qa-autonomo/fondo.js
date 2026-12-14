/* public/consultoria/qa-autonomo/fondo.js · SCRUM-2056: el holograma de fondo de la demo de QA autónomo.
 *
 * El mismo motor de partículas de /consultoria/ (particulas.js) con la forma de la ventana del ERP (un panel de
 * puntos): a la derecha del título y, al bajar, detrás de la ventana de la demo, más tenue. Como en /consultoria/:
 * el ratón la gira y deja su estela (los puntos se apartan y vuelven), y el scroll la mueve y la gira.
 * Táctil: sin ratón, solo el scroll. Movimiento reducido: quieta (se pinta una vez y al hacer scroll).
 * Sin WebGL, o si el motor falla, el lienzo se quita y la página queda como estaba. */
(function () {
  'use strict';
  var cv = document.getElementById('fondo');
  var P = window.Particulas;
  if (!cv) return;
  function quita() { try { cv.remove(); } catch (e) {} }
  if (!P) { quita(); return; }
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fino = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var movil = function () { return innerWidth < 900; };
  var N = movil() ? 7000 : 14000;
  var m;
  try {
    m = P.motor(cv, { semilla: 23, dprMax: 1.5, estados: [P.formas.cerebro, P.formas.cable, P.formas.oficina, P.formas.ia, P.formas.erp, P.formas.recibo] });
    m.genera(N); m.puntos(N); m.tam();
  } catch (e) { quita(); return; }
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); vivo = false; quita(); });

  var W = [0, 0, 0, 0, 1, 0];
  var raton = { x: 0, y: 0, ax: 0, ay: 0 }, estela = new Float32Array(15), k = 0, ult = { x: 9, y: 9, t: 0 };
  if (fino && !reduce) {
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      raton.x = e.clientX / innerWidth - 0.5; raton.y = e.clientY / innerHeight - 0.5;
      var nx = e.clientX / innerWidth * 2 - 1, ny = 1 - e.clientY / innerHeight * 2, ahora = performance.now();
      if (Math.abs(nx - ult.x) + Math.abs(ny - ult.y) > 0.05 || ahora - ult.t > 140) {
        estela[k * 3] = nx; estela[k * 3 + 1] = ny; estela[k * 3 + 2] = 1; k = (k + 1) % 4; ult = { x: nx, y: ny, t: ahora };
      }
    }, { passive: true });
  }
  function avance() { var max = document.documentElement.scrollHeight - innerHeight; return max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0; }
  function suave(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  var tPrev = 0;
  function pinta(t) {
    var dt = tPrev ? Math.min(0.05, (t - tPrev) / 1000) : 0; tPrev = t;
    var mv = movil(), p = avance(), q = suave(p * 3); // el primer tercio del scroll la lleva de la cabecera al fondo
    raton.ax += (raton.x - raton.ax) * 0.05; raton.ay += (raton.y - raton.ay) * 0.05;
    for (var i = 0; i < 4; i++) estela[i * 3 + 2] = reduce ? 0 : Math.max(0, estela[i * 3 + 2] - dt * 1.05);
    // cabecera: a la derecha del título · más abajo: centrada detrás de la ventana, más grande y más tenue
    var cx = mv ? 0.35 - 0.35 * q : 0.52 - 0.52 * q, cy = mv ? 0.5 - 0.5 * q : 0.32 - 0.32 * q;
    var esc = mv ? 0.34 + 0.16 * q : 0.5 + 0.3 * q, alfa = (mv ? 0.5 : 0.62) - 0.24 * q;
    m.pinta({
      w: W, t: t / 1000, build: 2, alpha: alfa, esc: esc, cx: cx, cy: cy,
      deriva: reduce ? 0 : 0.02, sz: mv ? 1 : 1.05,
      rotY: -0.45 + 0.9 * p + (reduce ? 0 : raton.ax * 0.4), rotX: -0.1 + (reduce ? 0 : raton.ay * 0.14),
      estela: estela, radio: mv ? 0.2 : 0.15, pulso: reduce ? 0 : 1, bloom: 0,
      otra: Math.min(1, Math.pow(16000 / Math.max(1, N), 0.8)), alphaI: alfa
    });
  }
  window.addEventListener('resize', function () { m.tam(); if (reduce) pinta(0); });
  var vivo = true;
  if (reduce) {
    var pend = false;
    pinta(0);
    window.addEventListener('scroll', function () { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; pinta(0); }); }, { passive: true });
  } else {
    requestAnimationFrame(function marco(t) { if (!vivo) return; if (!document.hidden) pinta(t); requestAnimationFrame(marco); });
  }
})();
