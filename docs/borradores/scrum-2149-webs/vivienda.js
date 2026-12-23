// SCRUM-2149 · aspecto B: el holograma del arranque es una vivienda con su instalación (PRUEBA PRIVADA).
// Hecho como los demás de la página: puntos sobre un lienzo, sin librerías ni modelos. La casa va apagada y la
// instalación encendida: placas → inversor → cuadro → luz y enchufes; bomba de calor → depósito → suelo radiante.
(function () {
  'use strict';
  var hero = document.getElementById('hero');
  if (!hero) return;
  var cv = document.createElement('canvas'); cv.id = 'vivienda'; cv.setAttribute('aria-hidden', 'true');
  hero.insertBefore(cv, hero.firstChild);
  var g = cv.getContext('2d'); if (!g) { cv.remove(); return; }
  var menos = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Cada punto: x, y, z, tono (0 casa · 1 instalación · 2 superficie tenue), orden de aparición 0..1
  var P = [];
  function pon(p, tono, orden) { P.push([p[0], p[1], p[2], tono, orden]); }
  function linea(a, b, tono, paso, o0, o1) {
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], n = Math.max(1, Math.round(Math.sqrt(dx * dx + dy * dy + dz * dz) / paso));
    for (var i = 0; i <= n; i++) { var k = i / n; pon([a[0] + dx * k, a[1] + dy * k, a[2] + dz * k], tono, o0 + (o1 - o0) * k); }
  }
  function camino(pts, tono, paso, o0, o1) {
    for (var i = 1; i < pts.length; i++) linea(pts[i - 1], pts[i], tono, paso, o0 + (o1 - o0) * (i - 1) / (pts.length - 1), o0 + (o1 - o0) * i / (pts.length - 1));
  }
  function marco(a, b, c, d, tono, paso, o) { camino([a, b, c, d, a], tono, paso, o, o + 0.04); }
  function caja(x0, x1, y0, y1, z0, z1, tono, paso, o) {
    marco([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], tono, paso, o);
    marco([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], tono, paso, o);
    [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(function (e) { linea([e[0], y0, e[1]], [e[0], y1, e[1]], tono, paso, o, o + 0.04); });
  }
  function aro(cx, cy, cz, r, plano, tono, paso, o) {
    var n = Math.round(6.2832 * r / paso);
    for (var i = 0; i < n; i++) { var a = i / n * 6.2832, u = r * Math.cos(a), v = r * Math.sin(a); pon(plano === 'y' ? [cx + u, cy, cz + v] : [cx + u, cy + v, cz], tono, o); }
  }
  var X = 1.05, Z = 0.72, H = 0.86, C = 1.42, F = 0.017, V = 0.09;
  // ── la casa ──
  caja(-X, X, -0.07, 0, -Z, Z, 0, F, 0);
  [[-X, -Z], [X, -Z], [X, Z], [-X, Z]].forEach(function (e) { linea([e[0], 0, e[1]], [e[0], H, e[1]], 0, F, 0.04, 0.2); });
  marco([-X, H, -Z], [X, H, -Z], [X, H, Z], [-X, H, Z], 0, F, 0.18);
  [-X, X].forEach(function (x) { camino([[x, H, -Z], [x, C, 0], [x, H, Z]], 0, F, 0.22, 0.32); });
  linea([-X, C, 0], [X, C, 0], 0, F, 0.3, 0.34);
  linea([0.12, 0, -Z], [0.12, 0, Z * 0.35], 0, F, 0.12, 0.16); linea([0.12, H, -Z], [0.12, H, Z * 0.35], 0, F, 0.16, 0.2); linea([0.12, 0, Z * 0.35], [0.12, H, Z * 0.35], 0, F, 0.12, 0.2);
  marco([-0.2, 0, -Z], [-0.2, 0.62, -Z], [-0.48, 0.62, -Z], [-0.48, 0, -Z], 0, F, 0.2); // puerta, al fondo
  marco([-0.92, 0.32, -Z], [-0.92, 0.66, -Z], [-0.62, 0.66, -Z], [-0.62, 0.32, -Z], 0, F, 0.2);
  // paredes del fondo y del lateral: una trama muy tenue, para que se lea el volumen
  for (var x = -X + V; x < X; x += V) for (var y = V; y < H; y += V) pon([x, y, -Z], 2, 0.2);
  for (var z = -Z + V; z < Z; z += V) for (var y2 = V; y2 < H; y2 += V) pon([-X, y2, z], 2, 0.2);
  // ── las placas, sobre el faldón de delante: 2 filas de 4 ──
  function faldon(px, k) { return [px, C + (H - C) * k + 0.03, Z * k + 0.02]; }
  for (var fila = 0; fila < 2; fila++) for (var col = 0; col < 4; col++) {
    var x0 = -0.86 + col * 0.44, x1 = x0 + 0.4, k0 = 0.1 + fila * 0.43, k1 = k0 + 0.39, o = 0.36 + 0.03 * (fila * 4 + col);
    marco(faldon(x0, k0), faldon(x1, k0), faldon(x1, k1), faldon(x0, k1), 1, F * 0.85, o);
    for (var a = 1; a < 10; a++) for (var b = 1; b < 8; b++) pon(faldon(x0 + (x1 - x0) * a / 10, k0 + (k1 - k0) * b / 8), 2.5, o + 0.03);
  }
  // ── la electricidad ──
  camino([faldon(0.86, 0.5), [0.98, 1.12, 0.36], [0.98, H, 0.36], [0.98, 0.72, 0.36]], 1, F, 0.6, 0.66);
  caja(0.92, X, 0.5, 0.72, 0.26, 0.46, 1, F, 0.66);                                   // inversor
  camino([[0.98, 0.5, 0.36], [0.98, 0.4, 0.36], [0.98, 0.4, -0.02], [0.98, 0.5, -0.02]], 1, F, 0.68, 0.72);
  caja(0.95, X, 0.36, 0.7, -0.2, 0.02, 1, F, 0.72);                                   // cuadro
  for (var m = 0; m < 4; m++) linea([0.95, 0.42 + m * 0.07, -0.17], [0.95, 0.42 + m * 0.07, -0.01], 1, F, 0.73, 0.74);
  camino([[0.98, 0.7, -0.09], [0.98, H - 0.02, -0.09], [-0.46, H - 0.02, -0.09], [-0.46, 0.7, -0.09]], 1, F, 0.74, 0.82);
  aro(-0.46, 0.7, -0.09, 0.1, 'y', 1, F * 0.8, 0.83); aro(-0.46, 0.7, -0.09, 0.05, 'y', 1, F * 0.8, 0.83);
  camino([[0.56, H - 0.02, -0.09], [0.56, 0.72, -0.09]], 1, F, 0.8, 0.82); aro(0.56, 0.72, -0.09, 0.08, 'y', 1, F * 0.8, 0.83);
  // ── la climatización ──
  caja(1.36, 1.86, 0, 0.56, -0.12, 0.16, 1, F, 0.62);                                 // bomba de calor, fuera
  aro(1.6, 0.28, 0.16, 0.19, 'z', 1, F, 0.66); aro(1.6, 0.28, 0.16, 0.05, 'z', 1, F * 0.8, 0.66);
  for (var q = 0; q < 6; q++) { var an = q / 6 * 6.2832; linea([1.6 + 0.05 * Math.cos(an), 0.28 + 0.05 * Math.sin(an), 0.16], [1.6 + 0.18 * Math.cos(an + 0.5), 0.28 + 0.18 * Math.sin(an + 0.5), 0.16], 1, F, 0.67, 0.68); }
  [0.1, 0.17].forEach(function (h) { camino([[1.36, h, -0.02], [1.16, h, -0.02], [1.16, h, -0.46], [0.74, h, -0.46]], 1, F, 0.7, 0.78); });
  [0, 0.14, 0.28, 0.42, 0.56, 0.64].forEach(function (h) { aro(0.56, h, -0.46, 0.18, 'y', 1, F, 0.78); }); // depósito
  for (var e = 0; e < 8; e++) { var ae = e / 8 * 6.2832; linea([0.56 + 0.18 * Math.cos(ae), 0, -0.46 + 0.18 * Math.sin(ae)], [0.56 + 0.18 * Math.cos(ae), 0.64, -0.46 + 0.18 * Math.sin(ae)], 1, F * 1.6, 0.78, 0.82); }
  var s = [[0.38, 0.02, -0.4], [0.02, 0.02, -0.56]];                                  // suelo radiante
  for (var v = 0; v < 8; v++) { var zv = -0.56 + v * 0.155; s.push(v % 2 ? [-0.94, 0.02, zv] : [0.02, 0.02, zv], v % 2 ? [0.02, 0.02, zv] : [-0.94, 0.02, zv]); }
  for (var w = 1, limpio = [s[0], s[1]]; w < 8; w++) { var zw = -0.56 + w * 0.155, lado = w % 2 ? -0.94 : 0.02; limpio.push([lado, 0.02, zw - 0.155], [lado, 0.02, zw]); }
  limpio.push([limpio[limpio.length - 1][0] === 0.02 ? -0.94 : 0.02, 0.02, -0.56 + 7 * 0.155]);
  camino(limpio, 1, F * 1.15, 0.82, 1);

  var W = 0, Al = 0, dpr = 1, t0 = 0, raf = 0, visto = true, ult = 0;
  function mide() { var r = cv.getBoundingClientRect(); dpr = Math.min(1.75, devicePixelRatio || 1); W = cv.width = Math.round(r.width * dpr); Al = cv.height = Math.round(r.height * dpr); }
  var TONOS = { 0: 'rgba(160,190,172,', 1: 'rgba(34,197,94,', 2: 'rgba(160,190,172,', 2.5: 'rgba(34,197,94,' };
  var FUERZA = { 0: 0.62, 1: 1, 2: 0.2, 2.5: 0.42 };
  function pinta(t) {
    g.clearRect(0, 0, W, Al);
    var k = menos ? 1 : Math.min(1, (t - t0) / 3200), giro = -0.5 + (menos ? 0 : 0.13 * Math.sin(t / 1000 * 6.2832 / 14));
    var cy = Math.cos(giro), sy = Math.sin(giro), cx = Math.cos(0.36), sx = Math.sin(0.36), esc = Math.min(W / 3.15, Al / 2.35);
    var lotes = {};
    for (var i = 0; i < P.length; i++) {
      var p = P[i], nace = (k * 1.12 - p[4]) / 0.12; if (nace <= 0) continue;
      var a = p[0] - 0.3, b = p[1] - 0.62, c = p[2], x1 = a * cy + c * sy, z1 = -a * sy + c * cy, y1 = b * cx - z1 * sx, z2 = b * sx + z1 * cx, d = 6 / (6 - z2);
      var alfa = Math.min(1, nace) * FUERZA[p[3]] * Math.max(0.45, Math.min(1, 0.8 + z2 * 0.28));
      var clave = p[3] + '|' + Math.round(alfa * 10); (lotes[clave] || (lotes[clave] = [])).push(W / 2 + x1 * d * esc, Al / 2 - y1 * d * esc);
    }
    for (var l in lotes) {
      var tr = l.split('|'), tono = +tr[0], tam = (tono === 1 ? 1.75 : 1.3) * dpr, q = lotes[l]; g.fillStyle = TONOS[tono] + (tr[1] / 10) + ')';
      for (var j = 0; j < q.length; j += 2) g.fillRect(q[j] - tam / 2, q[j + 1] - tam / 2, tam, tam);
    }
  }
  function bucle(t) { raf = 0; if (!visto || document.hidden) return; if (t - ult > 30) { ult = t; pinta(t); } raf = requestAnimationFrame(bucle); }
  function anda() { if (menos) pinta(0); else if (!raf) raf = requestAnimationFrame(bucle); }
  addEventListener('resize', function () { mide(); anda(); });
  document.addEventListener('visibilitychange', anda);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visto = es[es.length - 1].isIntersecting; anda(); }).observe(cv);
  mide(); t0 = performance.now(); anda();
})();
