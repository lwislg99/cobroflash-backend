// public/consultoria/particulas.js — SCRUM-2002 (v3): motor de partículas propio en WebGL 1.
// Sin three.js ni modelos que descargar: la forma de cada escena se CALCULA aquí, así el peso de la
// escena es este fichero y nada más (techos de SCRUM-2004 c.23341).
// Fase C: seis formas (cerebro · cable · oficina · esfera · ERP · recibo) mezcladas por pesos que manda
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
    'varying float vA; varying float vB;',
    'void main() {',
    '  float kn = floor(aG / 10.0 + 0.01); float og = aG - kn * 10.0;',
    // los hilos de la oficina: paquetes que viajan del núcleo a cada departamento
    '  vec3 q2 = aP2;',
    '  if (og > 6.5) { float u = clamp(length(q2.xz) / 1.25, 0.001, 1.0); q2 = q2 / u * (0.08 + 0.92 * fract(u + uT * 0.11)); }',
    '  vec3 p = aP0 * uW[0] + aP1 * uW[1] + q2 * uW[2] + aP3 * uW[3] + aP4 * uW[4] + aP5 * uW[5];',
    '  float a1 = aR.y * 43.98, b1 = (fract(aR.y * 7.31) - 0.5) * 3.1, rq = 3.0 + 5.0 * fract(aR.y * 13.7 + aR.w);',
    '  vec3 nube = vec3(cos(b1) * cos(a1) * rq, sin(b1) * rq * 0.7, cos(b1) * sin(a1) * rq * 0.5 - 1.0);',
    '  float r = smoothstep(aR.z, aR.z + 0.14, uBuild);',
    '  p = mix(nube, p, r);',
    '  float f = aR.y * 6.2831;',
    '  p += uDeriva * vec3(sin(uT * 0.53 + f), cos(uT * 0.41 + f * 1.7), sin(uT * 0.37 + f * 2.3));',
    '  float cy = cos(uRot.x), sy = sin(uRot.x), cx = cos(uRot.y), sx = sin(uRot.y);',
    '  p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);',
    '  p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);',
    '  float z = 4.2 - p.z;',
    '  if (z < 0.4) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; vB = 0.0; return; }',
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
    '  gl_Position = vec4(sc.x / uAsp, sc.y, 0.0, 1.0);',
    '  float sel = uSel.y * step(og, 5.5) * step(abs(og - uSel.x), 0.5);',
    '  float apaga = uSel.y * step(-0.5, uSel.x) * step(og, 5.5) * (1.0 - step(abs(og - uSel.x), 0.5));',
    '  float nucleo = uSel.y * step(abs(og - 6.0), 0.5);',
    '  float nudo = step(0.5, kn);',
    '  float luz = uLit.y * nudo * step(kn, uLit.x + 0.01);',
    '  float sombra = uLit.y * nudo * (1.0 - step(kn, uLit.x + 0.01));',
    '  float tw = 0.62 + 0.38 * sin(uT * 2.1 + aR.y * 41.0);',
    '  float hondo = clamp(1.0 - (z - 3.8) * 0.45, 0.25, 1.0);',
    '  float brillo = 1.0 + 1.2 * sel + 0.5 * nucleo + 1.2 * luz - 0.5 * apaga - 0.6 * sombra;',
    '  gl_PointSize = max(1.6, aR.x * uPx * uSz * (4.6 / z) * (1.0 + 1.6 * dis + 0.35 * sel + 0.4 * luz));',
    '  vA = min(1.0, uAlpha * (0.55 + 0.9 * aR.w) * tw * hondo * (0.15 + 0.85 * r) * brillo * (1.0 - 0.72 * dis));',
    '  vB = max(step(0.965, aR.w), max(sel * 0.55, max(luz * 0.45, nucleo * 0.35)));',
    '}'
  ].join('\n');
  var FS = [
    'precision mediump float;',
    'uniform vec3 uC; varying float vA; varying float vB;',
    'void main() {',
    '  float d = length(gl_PointCoord - vec2(0.5));',
    '  float a = (1.0 - smoothstep(0.12, 0.5, d)) * vA;',
    '  vec3 c = mix(uC, vec3(0.92, 1.0, 0.96), vB * 0.8);',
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

    var n = op.n, rnd = azar(op.semilla), o = [0, 0, 0, 1], k, i, peso0;
    var P = []; for (k = 0; k < N; k++) P.push(new Float32Array(n * 3));
    var R = new Float32Array(n * 4), G = new Float32Array(n);
    for (i = 0; i < n; i++) {
      for (k = 0; k < N; k++) { o[3] = 1; op.estados[k](i, rnd, o); P[k][i * 3] = o[0]; P[k][i * 3 + 1] = o[1]; P[k][i * 3 + 2] = o[2]; if (k === 0) peso0 = o[3]; }
      // la primera forma puede pedir más o menos protagonismo por punto (o[3]): los surcos del cerebro, más
      R[i * 4] = (0.7 + 1.5 * rnd() * rnd()) * (0.55 + 0.45 * peso0);
      R[i * 4 + 1] = rnd();
      R[i * 4 + 2] = op.umbral ? op.umbral(i, P[0][i * 3], P[0][i * 3 + 1], P[0][i * 3 + 2], rnd) : 0;
      R[i * 4 + 3] = Math.min(1, rnd() * (0.35 + 0.65 * peso0));
      G[i] = grupo(i);
    }
    function atributo(nombre, datos, tam) {
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, datos, gl.STATIC_DRAW);
      var l = gl.getAttribLocation(pr, nombre); if (l < 0) return;
      gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, tam, gl.FLOAT, false, 0, 0);
    }
    for (k = 0; k < N; k++) atributo('aP' + k, P[k], 3);
    atributo('aR', R, 4); atributo('aG', G, 1);
    var U = {};
    ['uW', 'uT', 'uRot', 'uAsp', 'uEsc', 'uCen', 'uBuild', 'uAlpha', 'uPx', 'uSz', 'uDeriva', 'uC', 'uM', 'uMR', 'uSel', 'uLit'].forEach(function (u) { U[u] = gl.getUniformLocation(pr, u); });
    var col = op.color || [0.275, 1.0, 0.65];
    gl.uniform3f(U.uC, col[0], col[1], col[2]);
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
    return Math.sin(10.5 * x + 3.2 * Math.sin(5.7 * z + 1.3)) * Math.cos(9.3 * y + 2.7 * Math.sin(6.1 * z + 2.1 * x))
         + 0.45 * Math.sin(15.1 * z + 4.3 * y + 2 * Math.sin(8 * x));
  }

  /** Cerebro: dos hemisferios con pliegues marcados por densidad, lóbulo temporal, cerebelo, tronco y
   *  algunas conexiones por dentro. +z = frente. */
  function cerebro(i, rnd, o) {
    var t = rnd();
    if (t < 0.085) { // cerebelo, con sus láminas horizontales
      rnd.dir(d);
      var lam = 1 + 0.07 * Math.sin(d[1] * 28);
      o[0] = d[0] * 0.52 * lam; o[1] = -0.46 + d[1] * 0.24 * lam; o[2] = -0.7 + d[2] * 0.3 * lam;
      if (o[1] > -0.3) o[1] = -0.3 - (o[1] + 0.3) * 0.3;
      return o;
    }
    if (t < 0.1) { // tronco
      var a = rnd() * 6.2831853, h = rnd();
      o[0] = Math.cos(a) * 0.09; o[2] = -0.26 + Math.sin(a) * 0.09 - h * 0.12; o[1] = -0.34 - h * 0.4;
      return o;
    }
    if (t < 0.15) { // conexiones: tramos rectos entre dos puntos del interior
      rnd.dir(d); rnd.dir(e);
      var u = rnd(), q1 = 0.55 * Math.cbrt(rnd()), q2 = 0.55 * Math.cbrt(rnd());
      o[0] = (d[0] * q1 * (1 - u) + e[0] * q2 * u) * 0.7; o[1] = (d[1] * q1 * (1 - u) + e[1] * q2 * u) * 0.55 + 0.08; o[2] = d[2] * q1 * (1 - u) + e[2] * q2 * u;
      return o;
    }
    var lado = (i & 1) ? 1 : -1, g = 0, surco = rnd() < 0.74;
    o[3] = surco ? 1.5 : 0.4;
    // los pliegues se DIBUJAN: dos tercios de la corteza son puntos sobre las líneas de surco (g ≈ 0),
    // un laberinto de trazos de puntitos; el resto rellena la superficie, más suelto
    for (var k = 0; k < 40; k++) {
      rnd.dir(d);
      g = pliegue(d[0], d[1], d[2]);
      if (!surco || Math.abs(g) < 0.075) break;
    }
    d[0] = Math.abs(d[0]) * lado;
    var rr = (surco ? 0.985 : 1 + 0.03 * Math.abs(g)) * (1 - Math.abs(rnd.gauss()) * (surco ? 0.006 : 0.02));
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
    if (g === 6) { // YaQu IA: esfera y un anillo
      if (t < 0.72) { rnd.dir(d); var q = rnd() < 0.75 ? 0.26 : 0.26 * Math.cbrt(rnd()); o[0] = d[0] * q; o[1] = 0.05 + d[1] * q; o[2] = d[2] * q; return o; }
      var an = rnd() * 6.2831853; o[0] = Math.cos(an) * 0.44; o[1] = 0.05 + rnd.gauss() * 0.008; o[2] = Math.sin(an) * 0.44; return o;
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
    if (t < 0.38) { // el contorno de la sala
      var s = rnd() * 4, f = s % 1, lado = Math.floor(s);
      lu = lado === 0 ? -L + 2 * L * f : (lado === 1 ? L : (lado === 2 ? L - 2 * L * f : -L));
      lv = lado === 0 ? -L : (lado === 1 ? -L + 2 * L * f : (lado === 2 ? L : L - 2 * L * f));
      lu = trama(lu, 0.03); lv = trama(lv, 0.03);
    } else if (t < 0.56) { // el suelo, en trama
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

  /** Esfera llena (la IA propia), más densa en el centro, con dos órbitas. */
  function esfera(i, rnd, o) {
    var t = rnd();
    if (t < 0.18) {
      var an = rnd() * 6.2831853, rr = t < 0.1 ? 1.32 : 1.12, inc = t < 0.1 ? 0.32 : -0.5;
      var x = Math.cos(an) * rr, z = Math.sin(an) * rr;
      o[0] = x; o[1] = z * Math.sin(inc) + rnd.gauss() * 0.006; o[2] = z * Math.cos(inc);
      return o;
    }
    rnd.dir(d);
    var q = rnd() < 0.7 ? Math.pow(rnd(), 0.22) : Math.cbrt(rnd());
    o[0] = d[0] * q * 0.85; o[1] = d[1] * q * 0.82; o[2] = d[2] * q * 0.85;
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
    formas: { cerebro: cerebro, cable: cable, oficina: oficina, esfera: esfera, erp: erp, recibo: recibo },
    centroDep: centroDep
  };
})();
