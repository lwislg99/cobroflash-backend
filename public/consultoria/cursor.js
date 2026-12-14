// public/consultoria/cursor.js · SCRUM-2056: el cursor de puntitos de /consultoria/ (antes ⑦ de consultoria.js, SCRUM-2002),
// en su propio fichero para que la demo de QA autónomo lleve el mismo (el fundador, 14-dic 12:25:48Z: «el cursor tiene
// que tener el mismo efecto»). El código es el mismo, sin cambios. Necesita un <canvas id="cursor"> en la página.
// Nada en táctil ni con movimiento reducido: ahí el lienzo se quita.
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finoPuntero = matchMedia('(hover: hover) and (pointer: fine)').matches;
  /* ── ⑦ el cursor: puntitos que nacen a su paso y se unen entre sí (nada en táctil ni con movimiento reducido) ─ */
  var curCv = document.getElementById('cursor');
  if (curCv && !reduce && finoPuntero && curCv.getContext) {
    var cx2 = curCv.getContext('2d'), puntos = [], cdpr = 1, corre = false, px = -1e4, py = -1e4, ultX = -1e4, ultY = -1e4;
    var tamCur = function () { cdpr = Math.min(devicePixelRatio || 1, 2); curCv.width = Math.round(innerWidth * cdpr); curCv.height = Math.round(innerHeight * cdpr); };
    tamCur(); window.addEventListener('resize', tamCur);
    var dibuja = function (t) {
      cx2.setTransform(cdpr, 0, 0, cdpr, 0, 0); cx2.clearRect(0, 0, innerWidth, innerHeight);
      puntos = puntos.filter(function (q) { return t - q.n < q.v; });
      if (!puntos.length) { corre = false; return; }
      var i, j, q, r, dx, dy, dd, vi;
      for (i = 0; i < puntos.length; i++) { q = puntos[i]; q.x += q.vx; q.y += q.vy; q.vx *= 0.985; q.vy *= 0.985; q.a = 1 - (t - q.n) / q.v; }
      cx2.lineWidth = 1; cx2.lineCap = 'round'; cx2.setLineDash([0.5, 4.5]);
      for (i = 0; i < puntos.length; i++) {
        q = puntos[i];
        for (j = i + 1; j < puntos.length; j++) {
          r = puntos[j]; dx = q.x - r.x; dy = q.y - r.y; dd = dx * dx + dy * dy;
          if (dd < 8100) { vi = (1 - Math.sqrt(dd) / 90) * Math.min(q.a, r.a) * 0.75; cx2.strokeStyle = 'rgba(70,255,166,' + vi.toFixed(3) + ')'; cx2.beginPath(); cx2.moveTo(q.x, q.y); cx2.lineTo(r.x, r.y); cx2.stroke(); }
        }
        dx = q.x - px; dy = q.y - py; dd = dx * dx + dy * dy;
        if (dd < 14400) { vi = (1 - Math.sqrt(dd) / 120) * q.a * 0.6; cx2.strokeStyle = 'rgba(70,255,166,' + vi.toFixed(3) + ')'; cx2.beginPath(); cx2.moveTo(q.x, q.y); cx2.lineTo(px, py); cx2.stroke(); }
      }
      cx2.setLineDash([]);
      for (i = 0; i < puntos.length; i++) { q = puntos[i]; cx2.fillStyle = 'rgba(70,255,166,' + (q.a * 0.9).toFixed(3) + ')'; cx2.beginPath(); cx2.arc(q.x, q.y, q.r, 0, 6.2832); cx2.fill(); }
      requestAnimationFrame(dibuja);
    };
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      px = e.clientX; py = e.clientY;
      var dx = px - ultX, dy = py - ultY;
      if (dx * dx + dy * dy < 196) return;
      ultX = px; ultY = py;
      var t = performance.now();
      puntos.push({ x: px + (Math.random() - 0.5) * 26, y: py + (Math.random() - 0.5) * 26, vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.5, n: t, v: 1000 + Math.random() * 800, r: 1.2 + Math.random() * 1.3, a: 1 });
      if (puntos.length > 44) puntos.shift();
      if (!corre) { corre = true; requestAnimationFrame(dibuja); }
    }, { passive: true });
    document.addEventListener('pointerleave', function () { px = py = -1e4; });
  } else if (curCv) curCv.remove();
})();
