// public/portada.js — SCRUM-2048 (ronda 2): los puntos de la portada.
// Pariente recortado de /consultoria/particulas.js (mismo lenguaje: WebGL 1 a pelo, sin librerías), pero con
// otra idea: aquí cada forma se DIBUJA en un lienzo 2D —el móvil, el presupuesto, el WhatsApp, la firma— y se
// muestrea en una retícula, así que los puntos se leen como una pantalla de matriz. No hay imágenes que bajar.
//
// Cómo se coloca: la página lleva huecos (`.hueco`) y el motor pinta la forma DENTRO del que esté a la vista.
// El tamaño y el sitio los manda el CSS; aquí no hay ni una medida de maquetación.
//
// Lo que aprendió la ronda 8 de la consultoría (S7), aplicado desde el principio:
//   · se pinta un PREFIJO de los puntos y se recorta si el móvil va justo (los puntos van barajados);
//   · sin nada que pintar a la vista, o con la pestaña oculta, el motor se para del todo;
//   · sin WebGL, la misma forma quieta en un lienzo 2D; con movimiento reducido, también quieta;
//   · el alfa del color premultiplicado nunca es menor que el color (SCRUM-2002, ronda 9).
(function () {
  'use strict';
  var lienzo = document.getElementById('puntos');
  var huecos = [].slice.call(document.querySelectorAll('.hueco'));
  if (!lienzo || !huecos.length) return;

  var quieto = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var fino = !!(window.matchMedia && matchMedia('(pointer: fine)').matches);
  var pequeno = Math.min(window.innerWidth, window.innerHeight) < 700;
  var N = pequeno ? 9000 : 20000;
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) N = 4500;

  /* ── el dibujo de cada forma ─────────────────────────────────────────────────────────────
   * Lienzo de 640×800; blanco = luz del punto, verde puro = señal. `z` es la profundidad de la capa. */
  var W = 640, H = 800, K = 0.003;
  var gris = function (l) { l = Math.round(l * 255); return 'rgb(' + l + ',' + l + ',' + l + ')'; };
  var VERDE = 'rgb(0,255,0)';
  var FIRMA = 'M8 74 C22 18 40 10 36 46 C33 74 20 104 34 92 C52 76 50 48 62 52 C72 56 58 84 72 80 C86 76 84 50 96 52 C106 54 94 82 106 80 C122 78 118 22 134 12 C146 6 138 60 130 84 C126 98 142 74 152 62 C162 52 160 82 172 78 C186 74 190 54 204 60 C214 64 222 70 236 58';

  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function caja(g, x, y, w, h, r, l) { rr(g, x, y, w, h, r); g.fillStyle = typeof l === 'string' ? l : gris(l); g.fill(); }
  function borde(g, x, y, w, h, r, l, grosor) { rr(g, x, y, w, h, r); g.strokeStyle = typeof l === 'string' ? l : gris(l); g.lineWidth = grosor; g.stroke(); }
  function texto(g, t, x, y, cuerpo, l, ancla) {
    g.font = '700 ' + cuerpo + 'px Inter, Arial, sans-serif'; g.textAlign = ancla || 'left'; g.textBaseline = 'middle';
    g.fillStyle = typeof l === 'string' ? l : gris(l); g.fillText(t, x, y);
  }
  function raya(g, x, y, w, l, alto) { caja(g, x, y, w, alto || 10, (alto || 10) / 2, l); }
  function filas(g, x, y, w, n, paso) {
    for (var i = 0; i < n; i++) {
      raya(g, x, y + i * paso, w * [0.52, 0.4, 0.46, 0.34][i % 4], 0.62, 13);
      raya(g, x + w - w * 0.2, y + i * paso, w * 0.2, 0.82, 13);
    }
  }
  function visto(g, x, y, s, grosor) {
    g.strokeStyle = VERDE; g.lineWidth = grosor; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * 0.25, y + s * 0.7); g.lineTo(x + s, y - s * 0.7); g.stroke();
  }
  /** El canto de un cuerpo plano: la misma silueta repetida en profundidad, que es lo que le da volumen. */
  function canto(x, y, w, h, r, z0, z1, parte) {
    return { parte: parte, pon: function (u, v, rnd) {
      var recto = 2 * (w + h - 4 * r), arco = 6.2832 * r, t = u * (recto + arco), px, py, a;
      var lados = [[w - 2 * r, 1, 0, x + r, y], [h - 2 * r, 0, 1, x + w, y + r], [w - 2 * r, -1, 0, x + w - r, y + h], [h - 2 * r, 0, -1, x, y + h - r]];
      var cen = [[x + w - r, y + r, -1.5708], [x + w - r, y + h - r, 0], [x + r, y + h - r, 1.5708], [x + r, y + r, 3.1416]];
      for (var i = 0; i < 4; i++) {
        if (t < lados[i][0]) { px = lados[i][3] + lados[i][1] * t; py = lados[i][4] + lados[i][2] * t; break; }
        t -= lados[i][0];
        if (t < arco / 4 || i === 3) { a = cen[i][2] + t / r; px = cen[i][0] + r * Math.cos(a); py = cen[i][1] + r * Math.sin(a); break; }
        t -= arco / 4;
      }
      var c = Math.round(v * 6) / 6;
      return [px, py, z0 + (z1 - z0) * c, c > 0.9 ? 1 : 0.34 + 0.2 * rnd()];
    } };
  }
  /** La firma: puntos a lo largo del trazo; cada uno sabe en qué momento se escribe (2 + avance). */
  function trazo(x, y, escala, z, parte, grosor) {
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', FIRMA);
    var largo = p.getTotalLength();
    return { parte: parte, pon: function (u, v, rnd) {
      var q = p.getPointAtLength(largo * u), a = rnd() * 6.2832, d = Math.sqrt(rnd()) * grosor;
      return [x + q.x * escala + Math.cos(a) * d, y + q.y * escala + Math.sin(a) * d, z + (rnd() - 0.5) * 0.02, 2 + u * 0.98];
    } };
  }
  /** Prisma macizo (para las barras): sus caras en retícula. */
  function prisma(x, y, w, h, fondo, l, parte) {
    return { parte: parte, pon: function (u, v, rnd) {
      var c = rnd(), z = fondo / 2, px = x + w * Math.round(u * 12) / 12, py = y + h * Math.round(v * 40) / 40;
      if (c < 0.5) return [px, py, z, l];
      if (c < 0.72) return [x + w, py, (rnd() - 0.5) * fondo, typeof l === 'number' && l > 1.5 ? l : l * 0.55];
      if (c < 0.9) return [px, y, (rnd() - 0.5) * fondo, l > 1.5 ? l : 1];
      return [x, py, (rnd() - 0.5) * fondo, l > 1.5 ? l : l * 0.4];
    } };
  }
  function ficha(g, x, y, titulo) { // una tarjeta con su nombre y tres renglones
    caja(g, x, y, 380, 250, 22, 0.12); borde(g, x, y, 380, 250, 22, 0.9, 5);
    texto(g, titulo, x + 30, y + 52, 44, 1);
    filas(g, x + 30, y + 110, 320, 3, 40);
  }

  var FORMAS = {
    /* el héroe: el móvil con el presupuesto dentro, y la firma que se escribe por delante */
    movil: { gira: [-0.42, 0.06], capas: [
      { z: 0.08, pinta: function (g) {
        caja(g, 164, 64, 312, 672, 46, 0.13);
        caja(g, 262, 82, 116, 24, 12, 0.5);
        texto(g, 'Presupuesto', 192, 156, 43, 1);
        raya(g, 192, 196, 170, 0.5, 11);
        raya(g, 192, 232, 256, 0.34, 4);
        filas(g, 192, 264, 256, 3, 38);
        raya(g, 192, 388, 256, 0.34, 4);
        texto(g, 'Total', 192, 424, 30, 0.7);
        texto(g, '961,95 €', 450, 470, 58, 1, 'right');
      } },
      { z: 0.3, pinta: function (g) { caja(g, 176, 634, 288, 76, 38, VERDE); texto(g, 'Firmado', 320, 674, 46, 0, 'center'); } }
    ], libres: [canto(160, 60, 320, 680, 50, -0.1, 0.1, 0.2), trazo(178, 512, 1.22, 0.34, 0.13, 5)] },

    /* paso 1: la hoja del presupuesto */
    hoja: { gira: [0.36, 0.1], capas: [
      { z: 0, pinta: function (g) {
        caja(g, 110, 70, 420, 620, 18, 0.11); borde(g, 110, 70, 420, 620, 18, 0.95, 5);
        texto(g, 'Presupuesto', 146, 134, 54, 1);
        raya(g, 146, 182, 200, 0.5, 12);
        raya(g, 146, 226, 348, 0.35, 4);
        filas(g, 146, 262, 348, 4, 48);
        raya(g, 146, 470, 348, 0.35, 4);
      } },
      { z: 0.26, pinta: function (g) { caja(g, 190, 520, 384, 112, 20, 0.1); borde(g, 190, 520, 384, 112, 20, VERDE, 5); texto(g, '961,95 €', 382, 578, 76, 1, 'center'); } }
    ], libres: [] },

    /* paso 2: el WhatsApp que le llega al cliente, y su firma */
    globo: { gira: [-0.3, 0.06], capas: [
      { z: 0, pinta: function (g) {
        caja(g, 70, 90, 470, 330, 34, 0.13); borde(g, 70, 90, 470, 330, 34, 0.95, 5);
        g.beginPath(); g.moveTo(96, 420); g.lineTo(60, 478); g.lineTo(168, 422); g.strokeStyle = gris(0.95); g.lineWidth = 5; g.stroke();
        texto(g, 'Tu presupuesto', 108, 158, 48, 1);
        raya(g, 108, 208, 330, 0.5, 12); raya(g, 108, 240, 250, 0.5, 12);
      } },
      { z: 0.22, pinta: function (g) { caja(g, 108, 296, 394, 92, 46, VERDE); texto(g, 'Ver y firmar', 305, 344, 50, 0, 'center'); } },
      { z: 0.24, pinta: function (g) { borde(g, 210, 490, 390, 210, 26, 0.75, 4); raya(g, 244, 652, 322, 0.5, 4); } }
    ], libres: [trazo(250, 530, 1.32, 0.34, 0.2, 5.5)] },

    /* paso 3: cada cosa en su ficha, una detrás de otra */
    orden: { gira: [0.62, 0.2], capas: [
      { z: -0.62, pinta: function (g) { ficha(g, 60, 90, 'Clientes'); } },
      { z: 0, pinta: function (g) { ficha(g, 130, 275, 'Gastos'); } },
      { z: 0.62, pinta: function (g) { ficha(g, 200, 460, 'Trabajos'); } }
    ], libres: [] },

    /* ── las seis de «todo en una app» ── */
    firma: { gira: [-0.24, 0.05], capas: [
      { z: 0, pinta: function (g) { caja(g, 50, 200, 540, 360, 26, 0.1); borde(g, 50, 200, 540, 360, 26, 0.9, 5); raya(g, 96, 480, 448, 0.6, 5); } }
    ], libres: [trazo(98, 258, 1.82, 0.26, 0.34, 7)] },
    parte: { gira: [0.36, 0.1], capas: [
      { z: 0, pinta: function (g) {
        caja(g, 130, 110, 380, 580, 24, 0.11); borde(g, 130, 110, 380, 580, 24, 0.95, 5);
        caja(g, 238, 82, 164, 56, 20, 0.95);
        for (var i = 0; i < 3; i++) raya(g, 246, 232 + i * 74, [210, 160, 190][i], 0.62, 14);
      } },
      { z: 0.2, pinta: function (g) {
        for (var i = 0; i < 3; i++) visto(g, 192, 238 + i * 74, 22, 10);
        caja(g, 176, 478, 288, 164, 18, 0.2); borde(g, 176, 478, 288, 164, 18, 0.95, 5);
        g.beginPath(); g.arc(320, 562, 46, 0, 6.3); g.strokeStyle = gris(1); g.lineWidth = 10; g.stroke();
      } }
    ], libres: [] },
    chat: { gira: [-0.32, 0.06], capas: [
      { z: -0.18, pinta: function (g) { caja(g, 60, 130, 380, 170, 34, 0.13); borde(g, 60, 130, 380, 170, 34, 0.95, 5); raya(g, 98, 182, 280, 0.75, 14); raya(g, 98, 226, 190, 0.6, 14); } },
      { z: 0.12, pinta: function (g) { caja(g, 200, 340, 380, 170, 34, VERDE); raya(g, 240, 388, 290, 0, 18); raya(g, 240, 440, 190, 0, 18); } },
      { z: 0.2, pinta: function (g) { caja(g, 60, 550, 220, 100, 34, 0.13); borde(g, 60, 550, 220, 100, 34, 0.95, 5); for (var i = 0; i < 3; i++) caja(g, 108 + i * 48, 588, 26, 26, 13, 1); } }
    ], libres: [] },
    gente: { gira: [0.34, 0.08], capas: [
      { z: -0.3, pinta: function (g) { [[160, 300], [480, 300]].forEach(function (c) { g.fillStyle = gris(0.5); g.beginPath(); g.arc(c[0], c[1], 62, 0, 6.3); g.fill(); caja(g, c[0] - 100, c[1] + 90, 200, 230, 90, 0.5); }); } },
      { z: 0.2, pinta: function (g) { g.fillStyle = gris(1); g.beginPath(); g.arc(320, 270, 84, 0, 6.3); g.fill(); caja(g, 188, 386, 264, 290, 120, 0.95); } },
      { z: 0.42, pinta: function (g) { visto(g, 320, 530, 50, 20); } }
    ], libres: [] },
    caja: { gira: [0.7, 0.42], capas: [], libres: [
      { parte: 0.86, pon: function (u, v, rnd) { // un cubo con sus aristas encendidas
        var f = Math.floor(rnd() * 6), a = Math.round(u * 26) / 26 - 0.5, b = Math.round(v * 26) / 26 - 0.5, s = 420, e = Math.abs(a) > 0.47 || Math.abs(b) > 0.47 ? 1 : 0.2;
        var p = [[a, b, 0.5], [a, b, -0.5], [0.5, b, a], [-0.5, b, a], [a, 0.5, b], [a, -0.5, b]][f];
        return [320 + p[0] * s, 400 + p[1] * s, p[2] * s * K, e];
      } },
      { parte: 0.14, pon: function (u, v, rnd) { return [320 + (Math.round(u * 8) / 8 - 0.5) * 90, 400 - 211, (v - 0.5) * 420 * K, 2]; } }
    ] },
    barras: { gira: [-0.5, 0.2], capas: [], libres: [
      prisma(70, 480, 92, 200, 0.28, 0.6, 0.15), prisma(206, 390, 92, 290, 0.28, 0.7, 0.2),
      prisma(342, 300, 92, 380, 0.28, 0.8, 0.27), prisma(478, 150, 92, 530, 0.28, 2, 0.38)
    ] }
  };

  /* ── del dibujo a los puntos ── */
  function azar(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  var SUELO = Math.round(N * 0.15); // la retícula del suelo: la misma en todas las formas
  var baraja = (function () { // una sola baraja para todas: así el prefijo que se pinta es una muestra justa
    var b = new Uint32Array(N), r = azar(11), i, j, t;
    for (i = 0; i < N; i++) b[i] = i;
    for (i = N - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = b[i]; b[i] = b[j]; b[j] = t; }
    return b;
  })();
  var hechas = {};
  function calcula(nombre) {
    if (hechas[nombre]) return hechas[nombre];
    var rnd = azar(7), pts = [], n = N - SUELO, paso = 5, i, f = FORMAS[nombre];
    if (nombre === 'nube') {
      for (i = 0; i < n; i++) pts.push([(rnd() - 0.5) * 5, (rnd() - 0.5) * 3, (rnd() - 0.5) * 2.4, 0.25 + 0.5 * rnd()]);
    } else {
      f.libres.forEach(function (L) {
        for (var q = Math.round(n * L.parte), k = 0; k < q; k++) {
          var p = L.pon(k / q, rnd(), rnd); pts.push([(p[0] - W / 2) * K, (H / 2 - p[1]) * K, p[2], p[3]]);
        }
      });
      var resto = n - pts.length, datos = [], area = 0, tenue = 0;
      f.capas.forEach(function (c) {
        var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        var g = cv.getContext('2d', { willReadFrequently: true }); c.pinta(g);
        var d = g.getImageData(0, 0, W, H).data; datos.push(d);
        for (var a = 1; a < d.length; a += 64) if (d[a] > 20) { if (d[a] < 64) tenue += 16; else area += 16; }
      });
      if (area) {
        // lo que se lee (letras, bordes, señal) va en la retícula fina y se lleva hasta el 80 % de los puntos; el
        // relleno tenue, con los que queden, en otra más suelta. Con tope: más fina que eso deja de leerse como puntos
        paso = Math.max(pequeno ? 4.2 : 3.3, Math.sqrt(area / (resto * 0.8)));
        var relleno = Math.max(paso * 1.4, Math.sqrt(tenue / Math.max(1, resto - area / (paso * paso))));
        var malla = [];
        datos.forEach(function (d, ci) {
          [paso, relleno].forEach(function (ps) {
          for (var y = ps / 2; y < H; y += ps) for (var x = ps / 2; x < W; x += ps) {
            var o = (Math.floor(y) * W + Math.floor(x)) * 4, G = d[o + 1];
            if (G > 20 && (G < 64) === (ps === relleno)) malla.push([(x - W / 2) * K, (H / 2 - y) * K, f.capas[ci].z, d[o] < G * 0.5 ? 2 : G / 255]);
          }
          });
        });
        for (i = malla.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = malla[i]; malla[i] = malla[j]; malla[j] = t; }
        for (i = 0; i < resto; i++) {
          var m = malla[i % malla.length];
          pts.push(i < malla.length ? m : [m[0], m[1], m[2] - 0.03, Math.min(m[3], 1) * 0.3]);
        }
      } else while (pts.length < n) { var m2 = pts[Math.floor(rnd() * pts.length)]; pts.push(m2); }
      pts.length = n;
    }
    // ordenados de izquierda a derecha (con algo de ruido): al cambiar de forma, los puntos fluyen en vez de cruzarse
    pts.forEach(function (p) { p[4] = p[0] + 0.35 * p[1] + rnd() * 0.5; });
    pts.sort(function (a, b) { return a[4] - b[4]; });
    var col = Math.round(Math.sqrt(SUELO * 1.7)), fil = Math.ceil(SUELO / col);
    var A = new Float32Array(N * 4);
    for (i = 0; i < N; i++) {
      var s = baraja[i], p;
      if (s < SUELO) p = [((s % col) / (col - 1) - 0.5) * 5.2, -1.34, (Math.floor(s / col) / fil - 0.5) * 3.2, 0.3];
      else p = pts[s - SUELO];
      A[i * 4] = p[0]; A[i * 4 + 1] = p[1]; A[i * 4 + 2] = p[2]; A[i * 4 + 3] = p[3];
    }
    return (hechas[nombre] = { datos: A, paso: paso * K, gira: f ? f.gira : [0, 0], buf: null });
  }

  /* ── el motor ── */
  var VS = [
    'attribute vec4 aA; attribute vec4 aB; attribute vec3 aR;',
    'uniform float uM, uT, uAsp, uEsc, uTam, uVida, uAlfa, uTr; uniform vec2 uRot, uCen; uniform vec4 uRat;',
    'varying float vA; varying vec3 vC;',
    'void main() {',
    '  float d = aR.x * 0.5, m = smoothstep(d, d + 0.5, uM), v = 4.0 * m * (1.0 - m);',
    '  vec3 p = mix(aA.xyz, aB.xyz, m);',
    '  p += v * 0.3 * vec3(sin(aR.y * 6.28 + uT * 0.5), cos(aR.z * 6.28), sin(aR.y * 12.0));',
    '  float suelo = step(p.y, -1.33) * (1.0 - step(0.001, v));',
    '  float onda = sin(length(p.xz) * 4.6 - uT * 1.3);',
    '  p.y += suelo * 0.045 * onda * uVida;',
    '  p += uVida * 0.0016 * vec3(sin(uT * 0.7 + aR.y * 6.28), cos(uT * 0.6 + aR.z * 6.28), 0.0);',
    '  float cy = cos(uRot.x), sy = sin(uRot.x), cx = cos(uRot.y), sx = sin(uRot.y);',
    '  p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);',
    '  p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);',
    '  float z = 4.2 - p.z; vec2 s = p.xy * (4.2 / z) * uEsc + vec2(uCen.x * uAsp, uCen.y);',
    // el cursor aparta los puntos que tiene cerca; al irse, vuelven
    '  vec2 dv = s - vec2(uRat.x * uAsp, uRat.y); float f = uRat.z * exp(-dot(dv, dv) / (uRat.w * uRat.w));',
    '  s += dv / (length(dv) + 0.02) * f * 0.09;',
    '  gl_Position = vec4(s.x / uAsp, s.y, 0.0, 1.0);',
    '  float w = m < 0.5 ? aA.w : aB.w, ve = step(1.5, w), lu = ve > 0.5 ? 1.0 : w, t = ve * (w - 2.0);',
    '  float escrito = 1.0 - ve * step(uTr, t) * step(0.001, t);',
    '  float punta = ve * step(0.001, t) * exp(-pow((t - uTr) * 26.0, 2.0)) * step(uTr, 0.999);',
    '  gl_PointSize = max(1.0, uTam * (4.2 / z) * (0.62 + 0.46 * lu + 0.5 * punta) * (1.0 + 0.5 * f));',
    '  vA = uAlfa * mix(0.16 + 0.84 * lu, ' + (pequeno ? '0.07 + 0.05' : '0.16 + 0.14') + ' * onda, suelo) * (0.04 + 0.96 * escrito) * (1.0 - 0.35 * v) * (1.0 - 0.5 * f);',
    '  vA *= mix(1.0, smoothstep(2.7, 0.9, length(p.xz)), suelo);',
    '  vC = mix(mix(vec3(0.97, 0.98, 0.98), vec3(0.133, 0.773, 0.369), ve), vec3(0.133, 0.773, 0.369), max(v * 0.8, suelo * 0.55));',
    '  vC = mix(vC, vec3(0.93, 1.0, 0.97), punta);',
    '}'
  ].join('\n');
  var FS = 'precision mediump float; varying float vA; varying vec3 vC; void main() { float r = length(gl_PointCoord - 0.5);'
    + ' float a = (1.0 - smoothstep(0.34, 0.5, r)) * vA; gl_FragColor = vec4(vC * a, a); }';

  function motorGL(cv) {
    var gl = cv.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) return null;
    function som(t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'sombreador'); return s; }
    var pr = gl.createProgram();
    gl.attachShader(pr, som(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, som(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('programa');
    gl.useProgram(pr); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    var u = {}; ['uM', 'uT', 'uAsp', 'uEsc', 'uTam', 'uVida', 'uAlfa', 'uTr', 'uRot', 'uCen', 'uRat'].forEach(function (n) { u[n] = gl.getUniformLocation(pr, n); });
    function sube(d) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; }
    var R = new Float32Array(N * 3), r = azar(23); for (var i = 0; i < R.length; i++) R[i] = r();
    var lR = gl.getAttribLocation(pr, 'aR'); sube(R); gl.enableVertexAttribArray(lR); gl.vertexAttribPointer(lR, 3, gl.FLOAT, false, 0, 0);
    function ata(attr, f) {
      if (!f.buf) f.buf = sube(f.datos); else gl.bindBuffer(gl.ARRAY_BUFFER, f.buf);
      var l = gl.getAttribLocation(pr, attr); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0);
    }
    return {
      pareja: function (a, b) { ata('aA', a); ata('aB', b); },
      pinta: function (e) {
        gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT);
        if (e.alfa < 0.01) return;
        gl.uniform1f(u.uM, e.m); gl.uniform1f(u.uT, e.t); gl.uniform1f(u.uAsp, cv.width / cv.height); gl.uniform1f(u.uEsc, e.esc);
        gl.uniform1f(u.uTam, e.tam); gl.uniform1f(u.uVida, quieto ? 0 : 1); gl.uniform1f(u.uAlfa, e.alfa); gl.uniform1f(u.uTr, e.tr);
        gl.uniform2f(u.uRot, e.ry, e.rx); gl.uniform2f(u.uCen, e.cx, e.cy); gl.uniform4f(u.uRat, e.mx, e.my, e.mf, 0.2);
        gl.drawArrays(gl.POINTS, 0, e.n);
      }
    };
  }
  /** Respaldo: la misma forma, quieta, en un lienzo 2D. Sin vuelos ni cursor. */
  function motor2D(cv) {
    var g = cv.getContext('2d'); if (!g) return null;
    var f = null;
    return { plano: true, pareja: function (a, b) { f = b; }, pinta: function (e) {
      var w = cv.width, h = cv.height, d = f.datos, cy = Math.cos(e.ry), sy = Math.sin(e.ry), cx = Math.cos(e.rx), sx = Math.sin(e.rx);
      g.clearRect(0, 0, w, h); if (e.alfa < 0.01) return;
      for (var i = 0; i < e.n; i++) {
        var x = d[i * 4], y = d[i * 4 + 1], z = d[i * 4 + 2], l = d[i * 4 + 3], ve = l > 1.5;
        var X = x * cy + z * sy, Z = -x * sy + z * cy, Y = y * cx - Z * sx; Z = y * sx + Z * cx;
        var q = 4.2 / (4.2 - Z) * e.esc * h / 2, t = Math.max(1, e.tam * (ve ? 1 : 0.6 + 0.4 * l));
        g.globalAlpha = e.alfa * (y < -1.33 ? (pequeno ? 0.06 : 0.14) : ve ? 1 : 0.16 + 0.84 * l); g.fillStyle = ve || y < -1.33 ? '#22c55e' : '#F7F8F8';
        g.fillRect((e.cx + 1) / 2 * w + X * q - t / 2, (1 - e.cy) / 2 * h - Y * q - t / 2, t, t);
      }
      g.globalAlpha = 1;
    } };
  }

  var motor = null, forzar = /[?&]puntos=2d/.test(location.search), todos = /[?&]puntos=todos/.test(location.search); // para mirar a mano: ?puntos=2d, el respaldo; ?puntos=todos, sin recorte de calidad
  function arranca() {
    if (!forzar) { try { motor = motorGL(lienzo); } catch (e) { motor = null; } }
    if (!motor) {
      var otro = lienzo.cloneNode(false); lienzo.parentNode.replaceChild(otro, lienzo); lienzo = otro; // un lienzo con contexto webgl no da 2d
      for (var k in hechas) hechas[k].buf = null;
      motor = motor2D(lienzo);
    }
    if (motor && !motor.plano) lienzo.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); motor = null; forzar = true; arranca(); mide(); de = a; motor && motor.pareja(a, a); pide(); }, { once: true });
  }

  /* ── la escena: qué forma y en qué hueco ── */
  var dpr = 1, cssW = 0, cssH = 0, cuantos = N;
  var de = null, a = null, nombreA = '', m = 1, inicio = 0, dura = 1500, destino = '';
  var pos = null, alfa = 0, trazoDesde = 0, raf = 0, antes = 0, malos = 0, vistos = 0;
  var raton = { x: 0, y: 0, f: 0, hasta: 0, gx: 0, gy: 0 };
  function mide() {
    cssW = document.documentElement.clientWidth; cssH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, pequeno ? 2 : 1.75);
    lienzo.width = Math.round(cssW * dpr); lienzo.height = Math.round(cssH * dpr);
  }
  /** El renglón más cercano al centro de la zona de lectura manda en la forma de su escena. */
  function activaRenglones() {
    huecos.forEach(function (h) {
      var sel = h.getAttribute('data-lista'); if (!sel) return;
      var rs = document.querySelectorAll(sel), c = h.getBoundingClientRect(), mejor = null, dist = 1e9;
      var foco = c.width > cssW * 0.7 ? (c.bottom + cssH) / 2 - cssH * 0.06 : cssH * 0.5; // en móvil se lee debajo del hueco
      [].forEach.call(rs, function (r) { var b = r.getBoundingClientRect(), d = Math.abs((b.top + b.bottom) / 2 - foco); if (d < dist) { dist = d; mejor = r; } });
      [].forEach.call(rs, function (r) { r.classList.toggle('activo', r === mejor); });
      if (mejor) h.setAttribute('data-forma', mejor.getAttribute('data-forma'));
    });
  }
  function elige() {
    var mejor = null, v = 0.12;
    huecos.forEach(function (h) {
      var b = h.getBoundingClientRect(); if (!b.height) return;
      var ve = (Math.min(b.bottom, cssH) - Math.max(b.top, 0)) / Math.min(b.height, cssH);
      if (ve > v) { v = ve; mejor = { h: h, b: b, ve: ve }; }
    });
    return mejor;
  }
  function cambia(nombre, ahora) {
    var f = calcula(nombre);
    de = a || calcula('nube'); a = f; nombreA = nombre; inicio = ahora;
    m = quieto || motor.plano ? 1 : 0; trazoDesde = ahora + (m ? -9999 : dura * 0.8);
    motor.pareja(de, a);
  }
  function cuadro(ahora) {
    raf = 0; if (!motor) return;
    var parado = quieto || motor.plano, e = elige();
    if (e) destino = e.h.getAttribute('data-forma');
    if (destino && destino !== nombreA && m >= 1) cambia(destino, ahora);
    if (m < 1) { m = Math.min(1, (ahora - inicio) / dura); if (m >= 1) dura = 900; }
    if (e) {
      var b = e.b, alto = Math.min(b.height / 2.55, b.width / 1.86);
      var q = { cx: (b.left + b.width / 2) / cssW * 2 - 1, cy: 1 - (b.top + b.height / 2) / cssH * 2, esc: alto * 2 / cssH };
      var k = !pos || parado ? 1 : alfa < 0.05 ? 1 : 0.16;
      if (!pos) pos = q;
      else { // el desplazamiento vertical se sigue casi pegado (va con la página); el cambio de hueco, con inercia
        pos.cx += (q.cx - pos.cx) * k; pos.esc += (q.esc - pos.esc) * k;
        pos.cy += (q.cy - pos.cy) * (Math.abs(q.cy - pos.cy) < 0.5 ? Math.max(k, 0.45) : k);
      }
    }
    var quiere = e ? Math.min(1, e.ve * 1.5) : 0;
    alfa += (quiere - alfa) * (parado ? 1 : 0.14);
    if (!pos || !a) return;
    var vuelta = parado ? 0 : Math.sin(ahora / 2600) * 0.13;
    raton.f += ((ahora < raton.hasta ? 1 : 0) - raton.f) * 0.1;
    var giro = [de.gira[0] + (a.gira[0] - de.gira[0]) * suave(m), de.gira[1] + (a.gira[1] - de.gira[1]) * suave(m)];
    var paso = de.paso + (a.paso - de.paso) * m;
    // la firma se escribe, espera y se vuelve a escribir
    var ciclo = (ahora - trazoDesde) % 9000, tr = parado ? 1.1 : ahora < trazoDesde ? 0 : Math.min(1.1, suave(Math.min(1, ciclo / 2200)) * 1.1);
    motor.pinta({
      m: m, t: ahora / 1000, esc: pos.esc, cx: pos.cx, cy: pos.cy, alfa: alfa, tr: tr, n: cuantos,
      ry: giro[0] + vuelta + raton.gx * 0.16, rx: giro[1] + raton.gy * 0.08,
      tam: Math.max(1.15, paso * Math.sqrt(N / cuantos) * pos.esc * cssH / 2 * 0.9) * dpr,
      mx: raton.x, my: raton.y, mf: raton.f
    });
    if (!parado) {
      // calidad: si 40 cuadros seguidos van lentos, se pintan menos puntos (nunca menos de un tercio)
      var dt = ahora - antes; antes = ahora;
      if (dt < 200) { vistos++; if (dt > 24) malos++; if (vistos >= 40) { if (!todos && malos > 22 && cuantos > N / 3) cuantos = Math.round(cuantos * 0.75); vistos = malos = 0; } }
      if (e || alfa > 0.01) pide();
    }
  }
  function suave(x) { return x * x * (3 - 2 * x); }
  function pide() { if (!raf && !document.hidden) raf = requestAnimationFrame(cuadro); }

  function empieza() {
    arranca(); if (!motor) return;
    mide(); activaRenglones(); pide();
    window.addEventListener('scroll', function () { activaRenglones(); pide(); }, { passive: true });
    window.addEventListener('resize', function () { mide(); activaRenglones(); pide(); });
    document.addEventListener('visibilitychange', function () { antes = performance.now(); pide(); });
    if (fino && !quieto) window.addEventListener('pointermove', function (ev) {
      raton.x = ev.clientX / cssW * 2 - 1; raton.y = 1 - ev.clientY / cssH * 2; raton.gx = raton.x; raton.gy = -raton.y; raton.hasta = performance.now() + 900; pide();
    }, { passive: true });
    // las demás formas se calculan en ratos libres, no al llegar a ellas
    var cola = Object.keys(FORMAS);
    (function otra() { var n = cola.shift(); if (!n) return; calcula(n); (window.requestIdleCallback || setTimeout)(otra, { timeout: 2000 }); })();
  }
  // los rótulos se dibujan con Inter: se espera a que esté (o a que pase un segundo)
  var listo = false, una = function () { if (!listo) { listo = true; empieza(); } };
  if (document.fonts && document.fonts.load) { document.fonts.load('700 40px Inter', 'Presupuesto 961,95 €').then(una, una); setTimeout(una, 1000); } else una();
})();
