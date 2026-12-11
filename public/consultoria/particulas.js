// public/consultoria/particulas.js — SCRUM-2002 (v3): motor de partículas propio en WebGL 1.
// Sin three.js ni modelos que descargar: la forma de cada escena se CALCULA aquí, así el peso de la
// escena es este fichero y nada más (techos de SCRUM-2004 c.23341).
// Ronda 4 (S7, 11-dic): la esfera pasa a «IA propia» (cerebro por capas con tres pictogramas), el cerebro
// gana base de anillos, cerebelo en abanico y borde que brilla, y el clic hace estallar la figura en monedas.
// Fase C: seis formas (cerebro · cable · oficina · IA propia · ERP · recibo) mezcladas por pesos que manda
// la página según el scroll; la «nube» de la que nace todo se calcula en el sombreador. El ratón deja
// una estela: las partículas cercanas se apartan y se difuminan, y al apagarse la estela vuelven a su
// sitio (referencia de la fase A: particle-self). Cada partícula lleva un grupo (departamento de la
// oficina / nudo del cable) para poder encender uno.
(function () {
  var N = 6;
  var VS = [
    'attribute vec3 aP0; attribute vec3 aP1; attribute vec3 aP2; attribute vec3 aP3; attribute vec3 aP4; attribute vec3 aP5;',
    'attribute vec4 aR; attribute float aG;',
    'uniform float uW[6]; uniform float uT; uniform vec2 uRot; uniform float uAsp; uniform float uEsc;',
    'uniform vec2 uCen; uniform float uBuild; uniform float uAlpha; uniform float uPx; uniform float uSz; uniform float uDeriva;',
    'uniform vec3 uM[4]; uniform float uMR; uniform vec2 uSel; uniform vec2 uLit;',
    // ronda 4: uCapa = cuánto pesa la IA propia (se construye por capas, con su propio umbral);
    // uOk = examen aprobado (anillos y borde encendidos); uBoom = explosión (x, y, fase 0..1, activa)
    'uniform float uCapa; uniform float uOk; uniform vec4 uBoom;',
    'varying float vA; varying float vB; varying float vC; varying float vS;',
    'vec3 gira(vec3 p, float cy, float sy, float cx, float sx) { p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy); return vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx); }',
    'void main() {',
    // aG = grupo + 0,9 × umbral de capa: decenas = nudo del cable, unidades = departamento, decimales = capa
    '  float kn = floor(aG / 10.0 + 0.01); float og = floor(aG - kn * 10.0 + 0.01); float t2 = fract(aG) / 0.9;',
    // los hilos de la oficina: paquetes que viajan del núcleo a cada departamento
    '  vec3 q2 = aP2;',
    '  if (og > 6.5) { float u = clamp(length(q2.xz) / 1.25, 0.001, 1.0); q2 = q2 / u * (0.08 + 0.92 * fract(u + uT * 0.11)); }',
    '  vec3 p = aP0 * uW[0] + aP1 * uW[1] + q2 * uW[2] + aP3 * uW[3] + aP4 * uW[4] + aP5 * uW[5];',
    '  float a1 = aR.y * 43.98, b1 = (fract(aR.y * 7.31) - 0.5) * 3.1, rq = 3.0 + 5.0 * fract(aR.y * 13.7 + aR.w);',
    '  vec3 nube = vec3(cos(b1) * cos(a1) * rq, sin(b1) * rq * 0.7, cos(b1) * sin(a1) * rq * 0.5 - 1.0);',
    '  float um = mix(aR.z, t2, uCapa);',
    '  float r = smoothstep(um, um + 0.14, uBuild);',
    '  p = mix(nube, p, r);',
    '  float f = aR.y * 6.2831;',
    // en el cerebro la deriva casi se apaga: 6 px de vaivén borraban surcos de 2 px
    '  p += uDeriva * (1.0 - 0.85 * (uW[0] + uW[3])) * vec3(sin(uT * 0.53 + f), cos(uT * 0.41 + f * 1.7), sin(uT * 0.37 + f * 2.3));',
    '  float cy = cos(uRot.x), sy = sin(uRot.x), cx = cos(uRot.y), sx = sin(uRot.y);',
    '  p = gira(p, cy, sy, cx, sx);',
    // el borde que brilla: la normal aproximada del cerebro, girada igual; de canto, más luz
    '  vec3 nn = gira(normalize((aP0 * uW[0] + aP3 * uW[3]) / vec3(0.75, 0.66, 1.0) + vec3(0.0, 0.0001, 0.0)), cy, sy, cx, sx);',
    '  float rim = (uW[0] + uW[3]) * pow(1.0 - abs(nn.z), 3.0);',
    // la cara de atrás, apagada: si no, se suma a la de delante y los pliegues se emborronan
    '  float cara = mix(1.0, 0.22 + 0.78 * smoothstep(-0.45, 0.35, nn.z), uW[0] + uW[3]);',
    '  float z = 4.2 - p.z;',
    '  if (z < 0.4) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; vB = 0.0; vC = 0.0; vS = 0.0; return; }',
    '  vec2 s = p.xy * (3.0 / z) * uEsc;',
    '  vec2 sc = vec2(s.x + uCen.x * uAsp, s.y + uCen.y);',
    // la estela del ratón: aparta, difumina y agranda; cuando se apaga, cada punto vuelve
    '  float dis = 0.0; vec2 em = vec2(0.0);',
    '  for (int k = 0; k < 4; k++) {',
    '    vec2 dv = sc - vec2(uM[k].x * uAsp, uM[k].y);',
    '    float fm = uM[k].z * exp(-dot(dv, dv) / (uMR * uMR));',
    '    dis += fm; em += dv / (length(dv) + 0.03) * fm;',
    '  }',
    '  dis = min(dis, 1.0);',
    '  sc += em * 0.13 + vec2(sin(aR.y * 91.0 + uT * 2.3), cos(aR.y * 57.0 + uT * 1.9)) * dis * 0.05;',
    // la explosión: salen disparadas desde el clic, una de cada cinco como moneda que gira; caen y vuelven
    '  float mon = 0.0; vS = 0.0;',
    '  if (uBoom.w > 0.5) {',
    '    float pp = clamp((uBoom.z - 0.12 * fract(aR.y * 29.0)) / 0.88, 0.0, 1.0);',
    '    float kb = pp < 0.26 ? 1.0 - pow(1.0 - pp / 0.26, 3.0) : 1.0 - smoothstep(0.0, 1.0, (pp - 0.26) / 0.74);',
    '    vec2 dv = sc - vec2(uBoom.x * uAsp, uBoom.y); float an = aR.y * 131.9;',
    '    vec2 dir = normalize(dv / (length(dv) + 0.05) * 1.1 + vec2(cos(an), sin(an)) * 0.95 + vec2(0.0, 0.4));',
    '    sc += dir * (0.45 + 1.9 * fract(aR.y * 17.31 + aR.w)) * kb * 1.15 - vec2(0.0, 1.1 * pp * pp * kb);',
    '    mon = kb * step(0.8, fract(aR.y * 11.3));',
    '    vS = uT * (3.0 + 5.0 * fract(aR.y * 7.7)) + aR.y * 20.0;',
    '  }',
    '  vC = mon;',
    '  gl_Position = vec4(sc.x / uAsp, sc.y, 0.0, 1.0);',
    '  float sel = uSel.y * step(og, 5.5) * step(abs(og - uSel.x), 0.5);',
    '  float apaga = uSel.y * step(-0.5, uSel.x) * step(og, 5.5) * (1.0 - step(abs(og - uSel.x), 0.5));',
    '  float nucleo = uSel.y * step(abs(og - 6.0), 0.5);',
    '  float nudo = step(0.5, kn);',
    '  float luz = uLit.y * nudo * step(kn, uLit.x + 0.01);',
    '  float sombra = uLit.y * nudo * (1.0 - step(kn, uLit.x + 0.01));',
    '  float tw = 0.62 + 0.38 * sin(uT * 2.1 + aR.y * 41.0);',
    '  float hondo = clamp(1.0 - (z - 3.8) * 0.45, 0.25, 1.0);',
    '  float anillo = uOk * uCapa * step(t2, 0.08);',
    '  float brillo = 1.0 + 1.2 * sel + 0.5 * nucleo + 1.2 * luz - 0.5 * apaga - 0.6 * sombra + rim * (0.8 + 0.8 * uOk) + 1.3 * anillo;',
    '  gl_PointSize = max(1.6, aR.x * uPx * uSz * (4.6 / z) * (1.0 + 1.6 * dis + 0.35 * sel + 0.4 * luz) * (1.0 + 3.2 * mon));',
    '  vA = min(1.0, uAlpha * (0.55 + 0.9 * aR.w) * tw * hondo * cara * (0.15 + 0.85 * r) * brillo * (1.0 - 0.72 * dis));',
    '  vA = mix(vA, 0.9, mon);',
    '  vB = max(step(0.965, aR.w), max(sel * 0.55, max(luz * 0.45, max(nucleo * 0.35, max(rim * 0.5, anillo * 0.6)))));',
    '}'
  ].join('\n');
  var FS = [
    'precision mediump float;',
    'uniform vec3 uC; uniform vec3 uC2; varying float vA; varying float vB; varying float vC; varying float vS;',
    'void main() {',
    '  vec2 q = gl_PointCoord - vec2(0.5);',
    '  float a = (1.0 - smoothstep(0.12, 0.5, length(q))) * vA;',
    '  vec3 c = mix(uC, vec3(0.92, 1.0, 0.96), vB * 0.8);',
    // la moneda: disco con canto, que gira (se estrecha) y deja un destello
    '  if (vC > 0.01) {',
    '    vec2 m = vec2(q.x / max(0.16, abs(cos(vS))), q.y); float d = length(m);',
    '    float disco = 1.0 - smoothstep(0.4, 0.47, d), canto = smoothstep(0.29, 0.35, d) * disco;',
    '    float destello = (1.0 - smoothstep(0.0, 0.12, abs(m.x + 0.6 * m.y - 0.12 * sin(vS)))) * disco;',
    '    vec3 cm = mix(uC2 * 0.5, uC2, canto) + vec3(0.55) * destello;',
    '    float am = disco * (0.6 + 0.4 * canto) * vA;',
    '    a = mix(a, am, vC); c = mix(c, cm, vC);',
    '  }',
    '  gl_FragColor = vec4(c * a, a);',
    '}'
  ].join('\n');

  /** Generador con semilla: la misma forma en cada visita (y en cada foto del banco). */
  function azar(semilla) {
    var s = semilla || 7;
    var r = function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
    r.gauss = function () { var u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * v); };
    r.dir = function (o) { var z = 2 * r() - 1, a = 6.2831853 * r(), q = Math.sqrt(1 - z * z); o[0] = q * Math.cos(a); o[1] = z; o[2] = q * Math.sin(a); return o; };
    return r;
  }

  function sombreador(gl, tipo, src) {
    var s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  /** Grupo de la partícula i: departamento de la oficina (0-5), núcleo (6), hilo (7); nudo del cable (1-5) en las decenas. */
  function grupo(i) { var r = i % 20; return (i % 8) + 10 * (r >= 15 ? r - 14 : 0); }

  /**
   * motor(canvas, { n, estados: [f0..f5], umbral, semilla, color })
   * Cada `f(i, rnd, o)` escribe en `o` la posición [x,y,z] de la partícula i en ese estado.
   */
  function motor(cv, op) {
    var gl = cv.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl || gl.getParameter(gl.MAX_VERTEX_ATTRIBS) < 8) return null;
    var pr = gl.createProgram();
    gl.attachShader(pr, sombreador(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sombreador(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);

    var n = op.n, rnd = azar(op.semilla), o = [0, 0, 0, 1, -1], k, i, peso0, capa;
    var P = []; for (k = 0; k < N; k++) P.push(new Float32Array(n * 3));
    var R = new Float32Array(n * 4), G = new Float32Array(n);
    for (i = 0; i < n; i++) {
      capa = 0;
      for (k = 0; k < N; k++) {
        o[3] = 1; o[4] = -1; op.estados[k](i, rnd, o); P[k][i * 3] = o[0]; P[k][i * 3 + 1] = o[1]; P[k][i * 3 + 2] = o[2];
        if (k === 0) peso0 = o[3];
        if (o[4] >= 0) capa = Math.min(1, o[4]); // una forma puede declarar su orden de construcción por capas (la IA propia)
      }
      // la primera forma puede pedir más o menos protagonismo por punto (o[3]): los surcos del cerebro, más
      R[i * 4] = (0.7 + 1.5 * rnd() * rnd()) * (0.55 + 0.45 * peso0);
      R[i * 4 + 1] = rnd();
      R[i * 4 + 2] = op.umbral ? op.umbral(i, P[0][i * 3], P[0][i * 3 + 1], P[0][i * 3 + 2], rnd) : 0;
      R[i * 4 + 3] = Math.min(1, rnd() * (0.35 + 0.65 * peso0));
      G[i] = grupo(i) + 0.9 * capa;
    }
    function atributo(nombre, datos, tam) {
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, datos, gl.STATIC_DRAW);
      var l = gl.getAttribLocation(pr, nombre); if (l < 0) return;
      gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, tam, gl.FLOAT, false, 0, 0);
    }
    for (k = 0; k < N; k++) atributo('aP' + k, P[k], 3);
    atributo('aR', R, 4); atributo('aG', G, 1);
    var U = {};
    ['uW', 'uT', 'uRot', 'uAsp', 'uEsc', 'uCen', 'uBuild', 'uAlpha', 'uPx', 'uSz', 'uDeriva', 'uC', 'uC2', 'uM', 'uMR', 'uSel', 'uLit', 'uCapa', 'uOk', 'uBoom'].forEach(function (u) { U[u] = gl.getUniformLocation(pr, u); });
    var col = op.color || [0.275, 1.0, 0.65];
    gl.uniform3f(U.uC, col[0], col[1], col[2]);
    // las monedas: Verde Vivo de DESIGN.md (#22c55e, «momentos de celebración»)
    gl.uniform3f(U.uC2, 0.133, 0.773, 0.369);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    var dpr = 1, ancho = 1, alto = 1, cssW = 1, cssH = 1, ultimo = null, M0 = new Float32Array(12);

    return {
      tam: function () {
        dpr = Math.min(window.devicePixelRatio || 1, op.dprMax || 1.5);
        var r = cv.getBoundingClientRect(); cssW = Math.max(1, r.width); cssH = Math.max(1, r.height);
        ancho = Math.max(1, Math.round(cssW * dpr)); alto = Math.max(1, Math.round(cssH * dpr));
        if (cv.width !== ancho || cv.height !== alto) { cv.width = ancho; cv.height = alto; }
        gl.viewport(0, 0, ancho, alto);
      },
      pinta: function (u) {
        ultimo = u;
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1fv(U.uW, u.w);
        gl.uniform1f(U.uT, u.t || 0);
        gl.uniform2f(U.uRot, u.rotY || 0, u.rotX || 0);
        gl.uniform1f(U.uAsp, ancho / alto);
        gl.uniform1f(U.uEsc, u.esc || 1);
        gl.uniform2f(U.uCen, u.cx || 0, u.cy || 0);
        gl.uniform1f(U.uBuild, u.build == null ? 2 : u.build);
        gl.uniform1f(U.uAlpha, u.alpha == null ? 1 : u.alpha);
        gl.uniform1f(U.uPx, dpr);
        gl.uniform1f(U.uSz, u.sz || 1);
        gl.uniform1f(U.uDeriva, u.deriva == null ? 0.02 : u.deriva);
        gl.uniform3fv(U.uM, u.estela || M0);
        gl.uniform1f(U.uMR, u.radio || 0.16);
        gl.uniform2f(U.uSel, u.sel == null ? -1 : u.sel, u.selW || 0);
        gl.uniform2f(U.uLit, u.lit || 0, u.litW || 0);
        gl.uniform1f(U.uCapa, u.capa || 0);
        gl.uniform1f(U.uOk, u.ok || 0);
        var bm = u.boom; gl.uniform4f(U.uBoom, bm ? bm[0] : 0, bm ? bm[1] : 0, bm ? bm[2] : 0, bm ? 1 : 0);
        gl.drawArrays(gl.POINTS, 0, n);
      },
      /** Dónde cae en pantalla (px CSS) un punto [x,y,z] de la escena con los últimos uniformes; null si no hay. */
      proyecta: function (x, y, z) {
        var u = ultimo; if (!u) return null;
        var cy = Math.cos(u.rotY || 0), sy = Math.sin(u.rotY || 0), cx = Math.cos(u.rotX || 0), sx = Math.sin(u.rotX || 0);
        var px = x * cy + z * sy, pz = -x * sy + z * cy, py = y * cx - pz * sx; pz = y * sx + pz * cx;
        var zz = 4.2 - pz, asp = cssW / cssH;
        var sxn = px * (3 / zz) * (u.esc || 1) / asp + (u.cx || 0), syn = py * (3 / zz) * (u.esc || 1) + (u.cy || 0);
        return [(sxn + 1) / 2 * cssW, (1 - syn) / 2 * cssH];
      }
    };
  }

  /* ── las formas ─────────────────────────────────────────────────────────────────────── */
  var d = [0, 0, 0], e = [0, 0, 0];
  function liso(a, b, x) { x = (x - a) / (b - a); x = x < 0 ? 0 : (x > 1 ? 1 : x); return x * x * (3 - 2 * x); }
  /** Rejilla: los puntos se asientan en una trama fina, que es lo que da el aspecto «de puntitos». */
  function trama(v, paso) { return Math.round(v / paso) * paso; }

  /** Circunvoluciones: un patrón de pliegues sobre la dirección d. */
  function pliegue(x, y, z) {
    // ronda 4: frecuencias más bajas — circunvoluciones grandes y legibles, como en F2/F3 (antes eran rizos)
    return Math.sin(8.6 * x + 2.9 * Math.sin(5 * z + 1.3)) * Math.cos(7.9 * y + 2.4 * Math.sin(5.3 * z + 1.9 * x))
         + 0.42 * Math.sin(12.2 * z + 3.7 * y + 1.8 * Math.sin(6.8 * x));
  }

  /** Cerebro: dos hemisferios con pliegues marcados por densidad, lóbulo temporal, cerebelo, tronco y
   *  algunas conexiones por dentro. +z = frente. */
  /** Base holográfica: tres anillos concéntricos y un velo de puntos en el suelo (referencias F2/F4). */
  function anillos(rnd, o, x0, y0, z0, s) {
    var k = rnd(), rr = k < 0.34 ? 0.64 : (k < 0.62 ? 0.46 : (k < 0.82 ? 0.28 : 0.08 + 0.62 * Math.sqrt(rnd())));
    var an = rnd() * 6.2831853;
    o[0] = x0 + Math.cos(an) * rr * s; o[1] = y0 + rnd.gauss() * 0.004; o[2] = z0 + Math.sin(an) * rr * s;
    o[3] = 0.6;
    return o;
  }
  /** Cerebro con su base de anillos (la figura del principio). */
  function cerebro(i, rnd, o) {
    if (rnd() < 0.06) return anillos(rnd, o, 0, -1.02, -0.2, 1);
    return cerebroCuerpo(i, rnd, o);
  }
  /** El cuerpo: corteza con circunvoluciones y cisura lateral, cerebelo con láminas en abanico,
   *  tronco que baja hasta la base y conexiones por dentro. +z = frente. */
  function cerebroCuerpo(i, rnd, o) {
    var t = rnd();
    if (t < 0.1) { // cerebelo: las láminas salen en abanico desde delante-abajo (F2), dibujadas con puntos
      var lamina = rnd() < 0.68;
      for (var j = 0; j < 60; j++) {
        rnd.dir(d);
        var fr = Math.atan2(d[1] + 0.85, 0.9 - d[2]) * 7.5 / Math.PI; fr -= Math.floor(fr);
        if (!lamina || Math.abs(fr - 0.5) > 0.4) break;
      }
      var hund = lamina ? 1 : 0.97 + 0.03 * rnd();
      o[0] = d[0] * 0.5 * hund; o[1] = -0.5 + d[1] * 0.27 * hund; o[2] = -0.62 + d[2] * 0.36 * hund;
      if (o[1] > -0.3) o[1] = -0.3 - (o[1] + 0.3) * 0.3;
      o[3] = lamina ? 1.4 : 0.6;
      return o;
    }
    if (t < 0.13) { // tronco: se estrecha y baja hasta la base
      var a = rnd() * 6.2831853, h = Math.pow(rnd(), 0.8), rt = 0.1 - 0.045 * h;
      o[0] = Math.cos(a) * rt; o[2] = -0.26 + Math.sin(a) * rt - 0.1 * h + 0.06 * h * h; o[1] = -0.32 - h * 0.68;
      o[3] = 1.1;
      return o;
    }
    if (t < 0.15) { // conexiones: tramos rectos entre dos puntos del interior
      rnd.dir(d); rnd.dir(e);
      var u = rnd(), q1 = 0.55 * Math.cbrt(rnd()), q2 = 0.55 * Math.cbrt(rnd());
      o[0] = (d[0] * q1 * (1 - u) + e[0] * q2 * u) * 0.7; o[1] = (d[1] * q1 * (1 - u) + e[1] * q2 * u) * 0.55 + 0.08; o[2] = d[2] * q1 * (1 - u) + e[2] * q2 * u;
      return o;
    }
    var lado = (i & 1) ? 1 : -1, g = 0, surco = rnd() < 0.7;
    o[3] = surco ? 1.5 : 0.4;
    // los pliegues se DIBUJAN: dos tercios de la corteza son puntos sobre las líneas de surco (g ≈ 0),
    // un laberinto de trazos de puntitos; el resto rellena la superficie, más suelto
    // 90 intentos: con 40, uno de cada cuatro puntos «de surco» no encontraba su línea y quedaba suelto (ruido)
    // y el punto se lleva a SU hemisferio ANTES de medir el pliegue: en la ronda 3 se reflejaba después, y
    // cada hemisferio mezclaba su patrón con el reflejado del otro — dos laberintos cruzados = ruido
    for (var k = 0; k < 90; k++) {
      rnd.dir(d); d[0] = Math.abs(d[0]) * lado;
      g = pliegue(d[0], d[1], d[2]);
      if (!surco || Math.abs(g) < 0.07) break;
    }
    var rr = (surco ? 0.985 : 1 + 0.03 * Math.abs(g)) * (1 - Math.abs(rnd.gauss()) * (surco ? 0.006 : 0.02));
    // la cisura lateral (Silvio): sube de delante-abajo hacia atrás por los costados; hundida y con luz
    var silvio = Math.abs(d[1] - (-0.1 - 0.3 * d[2]));
    if (Math.abs(d[0]) > 0.42 && d[2] > -0.45 && d[2] < 0.6) {
      if (silvio < 0.035) { rr *= 0.94; o[3] = 1.7; } else if (silvio < 0.07 && !surco) rr *= 1.02;
    }
    var ax = 0.7, ay = 0.62, az = 1.0;
    if (d[2] < -0.45) ax *= 1 - (-0.45 - d[2]) * 0.35;          // el occipital, más estrecho
    if (d[2] > 0.2) ay *= 1 + (d[2] - 0.2) * 0.12;               // el frontal, un poco más alto
    var x = d[0] * ax * rr, y = d[1] * ay * rr, z = d[2] * az * rr;
    if (d[1] < -0.05 && d[2] > -0.35 && d[2] < 0.6) {           // el lóbulo temporal, que abulta abajo y a los lados
      var tb = liso(-0.35, 0.05, d[2]) * (1 - liso(0.35, 0.6, d[2])) * liso(-0.05, -0.5, d[1]);
      x *= 1 + 0.1 * tb; y -= 0.06 * tb;
    }
    if (y < -0.3) y = -0.3 + (y + 0.3) * 0.4; // la base, aplanada
    o[0] = x + lado * 0.05; o[1] = y + 0.1; o[2] = z;
    return o;
  }

  /** El cable del método: doble hélice con peldaños y cinco nudos (las fases) en su eje. */
  function cable(i, rnd, o) {
    var r = i % 20;
    if (r >= 15) { // nudo k
      var kk = r - 14, yk = 1.15 - (kk - 0.5) / 5 * 2.3;
      rnd.dir(d); var q = rnd() < 0.7 ? 0.13 : 0.13 * Math.cbrt(rnd());
      o[0] = d[0] * q; o[1] = yk + d[1] * q; o[2] = d[2] * q;
      return o;
    }
    var t = rnd(), R = 0.34, giro = 6.2831853 * 1.55;
    if (r < 2) { // peldaños entre las dos hebras
      t = (Math.floor(t * 26) + 0.5) / 26;
      var u = rnd(), an = t * giro;
      o[0] = R * Math.cos(an) * (2 * u - 1); o[2] = R * Math.sin(an) * (2 * u - 1); o[1] = 1.25 - 2.5 * t;
      return o;
    }
    var fase = (r & 1) ? Math.PI : 0, an2 = t * giro + fase;
    o[0] = R * Math.cos(an2) + rnd.gauss() * 0.014; o[1] = 1.25 - 2.5 * t + rnd.gauss() * 0.01; o[2] = R * Math.sin(an2) + rnd.gauss() * 0.014;
    return o;
  }

  /** La oficina: seis departamentos en anillo alrededor de YaQu IA, unidos por hilos. */
  var OFI_R = 1.25, OFI_Y = -0.3;
  function centroDep(k, o) { var a = k / 6 * 6.2831853 + Math.PI / 6; o[0] = OFI_R * Math.cos(a); o[1] = OFI_Y; o[2] = OFI_R * Math.sin(a); return o; }
  function oficina(i, rnd, o) {
    var g = i % 8, t = rnd();
    if (g === 6) { // YaQu IA: un cerebro sobre su base de anillos (F4)
      if (t < 0.22) return anillos(rnd, o, 0, OFI_Y + 0.02, 0, 0.62);
      cerebroCuerpo(i, rnd, o); o[0] *= 0.36; o[1] = 0.1 + o[1] * 0.36; o[2] *= 0.36;
      return o;
    }
    if (g === 7) { // hilos: paquetes repartidos en tramos (el sombreador los hace viajar)
      centroDep(Math.floor(rnd() * 6), e);
      var u = (Math.floor(rnd() * 6) + 0.5 + rnd.gauss() * 0.07) / 6;
      u = u < 0.05 ? 0.05 : (u > 1 ? 1 : u);
      o[0] = e[0] * u; o[1] = e[1] * u; o[2] = e[2] * u;
      return o;
    }
    centroDep(g, e);
    var a = g / 6 * 6.2831853 + Math.PI / 6, cr = Math.cos(a), sr = Math.sin(a), L = 0.31, lu, lv, ly = 0;
    if (t < 0.44) { // la sala como caja de cristal: contorno del suelo, del techo y las cuatro aristas (F4)
      var s = rnd() * 4, f = s % 1, lado = Math.floor(s), cual = rnd();
      lu = lado === 0 ? -L + 2 * L * f : (lado === 1 ? L : (lado === 2 ? L - 2 * L * f : -L));
      lv = lado === 0 ? -L : (lado === 1 ? -L + 2 * L * f : (lado === 2 ? L : L - 2 * L * f));
      lu = trama(lu, 0.03); lv = trama(lv, 0.03);
      if (cual > 0.84) { lu = (lado & 1) ? L : -L; lv = (lado & 2) ? L : -L; ly = trama(rnd() * 0.27, 0.03); }
      else if (cual > 0.62) ly = 0.27;
    } else if (t < 0.58) { // el suelo, en trama
      lu = trama((rnd() * 2 - 1) * L * 0.92, 0.062); lv = trama((rnd() * 2 - 1) * L * 0.92, 0.062);
    } else if (t < 0.86) { // dos mesas con su pantalla
      var m = rnd() < 0.5 ? -1 : 1, w = rnd();
      lu = m * 0.13 + (rnd() * 2 - 1) * 0.08; lv = 0.06 + (rnd() * 2 - 1) * 0.05; ly = 0.1;
      if (w < 0.4) { lv = 0.13; ly = 0.12 + rnd() * 0.1; }           // la pantalla
      else if (w < 0.55) { lv = 0.06; ly = rnd() * 0.1; lu = m * 0.13 + (rnd() < 0.5 ? -0.08 : 0.08); } // las patas
    } else { // una persona
      lu = -0.05 + rnd.gauss() * 0.012; lv = -0.12 + rnd.gauss() * 0.012; ly = rnd() * 0.17;
      if (rnd() < 0.4) { rnd.dir(d); lu = -0.05 + d[0] * 0.04; lv = -0.12 + d[2] * 0.04; ly = 0.22 + d[1] * 0.04; }
    }
    // la sala mira al centro: u = radial, v = tangencial
    o[0] = e[0] + lu * cr - lv * sr; o[1] = OFI_Y + ly; o[2] = e[2] + lu * sr + lv * cr;
    return o;
  }

  /** Tu IA propia (ronda 4, decisión de S7): un cerebro que se construye POR CAPAS al ritmo de las tres
   *  tarjetas — base y tronco (tus datos), corteza de abajo arriba (tus reglas), cierre y anillos encendidos
   *  (su examen) — con tres pictogramas de puntos SIN texto que aparecen cuando su capa se completa.
   *  o[4] = orden de construcción (0..1). Se mira de perfil: IA_RY es el giro con que la pinta la página. */
  var IA_RY = 1.25, IA_C = Math.cos(IA_RY), IA_S = Math.sin(IA_RY);
  var IA_ICO = [[-1.3, 0.58, 0.34], [1.32, 0.66, 0.64], [1.26, -0.5, 0.93]]; // [x, y] en pantalla, capa
  function acota01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }
  function iaPropia(i, rnd, o) {
    var t = rnd(), u, v;
    if (t < 0.07) { anillos(rnd, o, 0, -1.02, -0.2, 1.05); o[4] = 0.06 * rnd(); return o; }
    if (t < 0.88) { cerebroCuerpo(i, rnd, o); o[4] = 0.1 + 0.8 * acota01((o[1] + 1) / 1.75) + rnd.gauss() * 0.015; return o; }
    var k = Math.min(2, Math.floor((t - 0.88) / 0.04)), s = rnd(), W = 0.21, H = 0.18, a = rnd() * 6.2831853;
    if (s < 0.42) { // la tarjeta: un marco
      var per = rnd() * (4 * W + 4 * H);
      if (per < 2 * W) { u = -W + per; v = H; } else if (per < 2 * W + 2 * H) { u = W; v = H - (per - 2 * W); }
      else if (per < 4 * W + 2 * H) { u = W - (per - 2 * W - 2 * H); v = -H; } else { u = -W; v = -H + (per - 4 * W - 2 * H); }
    } else if (k === 0) { // tus datos: un cilindro de base de datos
      var c = rnd();
      if (c < 0.3) { u = Math.cos(a) * 0.085; v = 0.065 + Math.sin(a) * 0.025; }
      else if (c < 0.6) { u = Math.cos(a / 2) * 0.085; v = (c < 0.45 ? 0 : -0.065) - Math.abs(Math.sin(a / 2)) * 0.025; }
      else { u = c < 0.8 ? -0.085 : 0.085; v = -0.065 + rnd() * 0.13; }
    } else if (k === 1) { // tus reglas: tres reguladores
      var f = Math.floor(rnd() * 3), pos = [-0.04, 0.05, -0.01][f];
      if (rnd() < 0.62) { u = -0.095 + rnd() * 0.19; v = 0.065 - f * 0.065; } else { u = pos + Math.cos(a) * 0.02; v = 0.065 - f * 0.065 + Math.sin(a) * 0.02; }
    } else { // su examen: un círculo con su visto bueno
      if (rnd() < 0.55) { u = Math.cos(a) * 0.09; v = Math.sin(a) * 0.09; }
      else { var w = rnd(); if (w < 0.35) { u = -0.045 + w / 0.35 * 0.03; v = -w / 0.35 * 0.035; } else { var w2 = (w - 0.35) / 0.65; u = -0.015 + w2 * 0.065; v = -0.035 + w2 * 0.077; } }
    }
    var p = IA_ICO[k], x = p[0] + u, y = p[1] + v;
    // en el plano de la pantalla para el giro IA_RY: el vector «derecha» del mundo es (cos, 0, sin)
    o[0] = x * IA_C; o[1] = y; o[2] = x * IA_S; o[3] = 1;
    o[4] = p[2] + rnd() * 0.02;
    return o;
  }

  /** YaQu ERP: una ventana de panel en trama de puntos (barra, menú, tres cifras, barras y una curva). */
  var BARRAS = [0.32, 0.5, 0.42, 0.66, 0.58, 0.8, 0.72];
  function erp(i, rnd, o) {
    var t = rnd(), x, y, P = 0.034;
    if (t < 0.2) { // el marco
      var s = rnd() * 2 * (2.6 + 1.7), lado;
      if (s < 2.6) { x = -1.3 + s; y = 0.85; } else if (s < 4.3) { x = 1.3; y = 0.85 - (s - 2.6); }
      else if (s < 6.9) { x = 1.3 - (s - 4.3); y = -0.85; } else { x = -1.3; y = -0.85 + (s - 6.9); }
      lado = 0;
    } else if (t < 0.26) { // la barra de arriba y sus tres puntos
      if (rnd() < 0.6) { x = -1.3 + rnd() * 2.6; y = 0.7; } else { rnd.dir(d); var b = Math.floor(rnd() * 3); x = -1.18 + b * 0.1 + d[0] * 0.03; y = 0.78 + d[1] * 0.03; }
    } else if (t < 0.36) { // el menú lateral
      var f = Math.floor(rnd() * 6); x = -1.18 + rnd() * (f === 0 ? 0.24 : 0.3); y = 0.5 - f * 0.2; if (x > -0.86) x = -0.86;
    } else if (t < 0.5) { // tres tarjetas de cifra
      var c = Math.floor(rnd() * 3), x0 = -0.68 + c * 0.66, w = 0.56, s2 = rnd() * 2 * (w + 0.36);
      if (s2 < w) { x = x0 + s2; y = 0.56; } else if (s2 < w + 0.36) { x = x0 + w; y = 0.56 - (s2 - w); }
      else if (s2 < 2 * w + 0.36) { x = x0 + w - (s2 - w - 0.36); y = 0.2; } else { x = x0; y = 0.2 + (s2 - 2 * w - 0.36); }
      if (rnd() < 0.3) { x = x0 + 0.08 + rnd() * 0.22; y = 0.38; }
    } else if (t < 0.76) { // el gráfico de barras
      var k = Math.floor(rnd() * BARRAS.length); x = -0.62 + k * 0.14 + rnd() * 0.08; y = -0.74 + rnd() * BARRAS[k];
    } else if (t < 0.9) { // una curva
      var u = rnd(); x = 0.42 + u * 0.8; y = -0.42 + 0.22 * Math.sin(u * 5.2 + 0.6) + u * 0.18;
    } else { // líneas de lista
      var fl = Math.floor(rnd() * 3); x = 0.42 + rnd() * 0.7; y = 0.02 - fl * 0.09; if (fl === 2 && x > 0.85) x = 0.85;
    }
    o[0] = trama(x, P); o[1] = trama(y, P); o[2] = rnd.gauss() * 0.012;
    return o;
  }

  /** El recibo del diagnóstico: papel con filas de puntos, cabecera, total y borde de sierra. */
  function recibo(i, rnd, o) {
    var t = rnd(), x, y, P = 0.032, W = 0.55, H = 0.95;
    if (t < 0.26) {
      var s = rnd();
      if (s < 0.36) { x = -W; y = -H + rnd() * 2 * H; } else if (s < 0.72) { x = W; y = -H + rnd() * 2 * H; }
      else if (s < 0.84) { x = -W + rnd() * 2 * W; y = H; }
      else { x = -W + rnd() * 2 * W; var zz = (x + W) / 0.11; y = -H - 0.05 + Math.abs((zz % 1) - 0.5) * 0.1; }
    } else if (t < 0.36) { x = -0.26 + rnd() * 0.52; y = 0.74 + rnd() * 0.07; }
    else if (t < 0.84) {
      var f = Math.floor(rnd() * 8), largo = 0.5 + 0.45 * ((f * 0.618) % 1);
      x = -0.43 + rnd() * 0.86 * largo; y = 0.5 - f * 0.15;
      if (f % 3 === 2) y += 0.03;
    } else { var izq = rnd() < 0.5; x = izq ? -0.43 + rnd() * 0.3 : 0.2 + rnd() * 0.23; y = -0.74 + rnd() * 0.06; }
    o[0] = trama(x, P); o[1] = trama(y, P); o[2] = rnd.gauss() * 0.01;
    return o;
  }

  window.Particulas = {
    motor: motor,
    formas: { cerebro: cerebro, cable: cable, oficina: oficina, ia: iaPropia, erp: erp, recibo: recibo },
    centroDep: centroDep, IA_RY: IA_RY
  };
})();
