// public/consultoria/particulas.js — SCRUM-2002 (v3, fase B): motor de partículas propio en WebGL 1.
// Sin three.js ni modelos que descargar: la forma de cada escena se CALCULA aquí (cerebro, cúmulos,
// campo, esfera), así el peso de la escena es este fichero y nada más (techos de SCRUM-2004 c.23341).
// Cada partícula lleva cuatro posiciones (una por «estado») y el sombreador las mezcla con cuatro
// pesos que manda la página según el scroll. `build` revela la forma desde el estado 3 (la nube suelta):
// es lo que hace que el cerebro «se complete» en la intro y que la esfera se condense al llegar.
(function () {
  var VS = [
    'attribute vec3 aP0; attribute vec3 aP1; attribute vec3 aP2; attribute vec3 aP3; attribute vec4 aR;',
    'uniform vec4 uW; uniform float uT; uniform vec2 uRot; uniform float uAsp; uniform float uEsc;',
    'uniform vec2 uCen; uniform float uBuild; uniform float uAlpha; uniform float uPx; uniform float uSz; uniform float uDeriva;',
    'varying float vA; varying float vB;',
    'void main() {',
    '  vec3 p = aP0 * uW.x + aP1 * uW.y + aP2 * uW.z + aP3 * uW.w;',
    '  float r = smoothstep(aR.z, aR.z + 0.14, uBuild);',
    '  p = mix(aP3, p, r);',
    '  float f = aR.y * 6.2831;',
    '  p += uDeriva * vec3(sin(uT * 0.53 + f), cos(uT * 0.41 + f * 1.7), sin(uT * 0.37 + f * 2.3));',
    '  float cy = cos(uRot.x), sy = sin(uRot.x), cx = cos(uRot.y), sx = sin(uRot.y);',
    '  p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);',
    '  p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);',
    '  float z = 4.2 - p.z;',
    '  if (z < 0.4) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; return; }',
    '  vec2 s = p.xy * (3.0 / z);',
    '  gl_Position = vec4(s.x * uEsc / uAsp + uCen.x, s.y * uEsc + uCen.y, 0.0, 1.0);',
    '  float tw = 0.62 + 0.38 * sin(uT * 2.1 + aR.y * 41.0);',
    '  float hondo = clamp(1.6 - z * 0.16, 0.3, 1.0);',
    '  gl_PointSize = max(1.6, aR.x * uPx * uSz * (4.6 / z));',
    '  vA = min(1.0, uAlpha * (0.55 + 0.9 * aR.w) * tw * hondo * (0.15 + 0.85 * r));',
    '  vB = step(0.965, aR.w);',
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

  /**
   * motor(canvas, { n, estados: [f0,f1,f2,f3], umbral, semilla, color })
   * Cada `f(i, rnd, o)` escribe en `o` la posición [x,y,z] de la partícula i en ese estado.
   * `umbral(i, p0)` da cuándo se revela (0..1) al subir `build`.
   */
  function motor(cv, op) {
    var gl = cv.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) return null;
    var pr = gl.createProgram();
    gl.attachShader(pr, sombreador(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sombreador(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);

    var n = op.n, rnd = azar(op.semilla), o = [0, 0, 0];
    var P = [new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 3)];
    var R = new Float32Array(n * 4);
    for (var i = 0; i < n; i++) {
      for (var k = 0; k < 4; k++) { op.estados[k](i, rnd, o); P[k][i * 3] = o[0]; P[k][i * 3 + 1] = o[1]; P[k][i * 3 + 2] = o[2]; }
      var w = rnd();
      R[i * 4] = 0.7 + 1.5 * rnd() * rnd();
      R[i * 4 + 1] = rnd();
      R[i * 4 + 2] = op.umbral ? op.umbral(i, P[0][i * 3], P[0][i * 3 + 1], P[0][i * 3 + 2], rnd) : 0;
      R[i * 4 + 3] = w;
    }
    function atributo(nombre, datos, tam) {
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, datos, gl.STATIC_DRAW);
      var l = gl.getAttribLocation(pr, nombre); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, tam, gl.FLOAT, false, 0, 0);
    }
    atributo('aP0', P[0], 3); atributo('aP1', P[1], 3); atributo('aP2', P[2], 3); atributo('aP3', P[3], 3); atributo('aR', R, 4);
    var U = {};
    ['uW', 'uT', 'uRot', 'uAsp', 'uEsc', 'uCen', 'uBuild', 'uAlpha', 'uPx', 'uSz', 'uDeriva', 'uC'].forEach(function (u) { U[u] = gl.getUniformLocation(pr, u); });
    var col = op.color || [0.275, 1.0, 0.65];
    gl.uniform3f(U.uC, col[0], col[1], col[2]);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    var dpr = 1, ancho = 1, alto = 1;

    return {
      tam: function () {
        dpr = Math.min(window.devicePixelRatio || 1, op.dprMax || 1.5);
        var r = cv.getBoundingClientRect();
        ancho = Math.max(1, Math.round(r.width * dpr)); alto = Math.max(1, Math.round(r.height * dpr));
        if (cv.width !== ancho || cv.height !== alto) { cv.width = ancho; cv.height = alto; }
        gl.viewport(0, 0, ancho, alto);
      },
      pinta: function (u) {
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform4f(U.uW, u.w[0], u.w[1], u.w[2], u.w[3]);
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
        gl.drawArrays(gl.POINTS, 0, n);
      }
    };
  }

  /* ── las formas ─────────────────────────────────────────────────────────────────────── */
  var d = [0, 0, 0];

  /** Cerebro: dos hemisferios con circunvoluciones, cisura entre ellos, cerebelo y tronco. +z = frente. */
  function cerebro(i, rnd, o) {
    var t = rnd();
    if (t < 0.1) { // cerebelo, con sus láminas horizontales
      rnd.dir(d);
      var lam = 1 + 0.06 * Math.sin(d[1] * 26);
      o[0] = d[0] * 0.5 * lam; o[1] = -0.5 + d[1] * 0.27 * lam; o[2] = -0.72 + d[2] * 0.32 * lam;
      if (o[1] > -0.32) o[1] = -0.32 - (o[1] + 0.32) * 0.3;
      return o;
    }
    if (t < 0.115) { // tronco
      var a = rnd() * 6.2831853, h = rnd();
      o[0] = Math.cos(a) * 0.1; o[2] = -0.28 + Math.sin(a) * 0.1 - h * 0.1; o[1] = -0.36 - h * 0.36;
      return o;
    }
    var lado = (i & 1) ? 1 : -1;
    rnd.dir(d);
    d[0] = Math.abs(d[0]) * lado;
    var g = 0.075 * Math.sin(9 * d[0] + 3.1 * Math.sin(7 * d[2])) * Math.sin(8 * d[1] + 2.3 * Math.cos(6 * d[2] + d[0] * 4))
          + 0.035 * Math.sin(17 * d[2] + 5 * d[1]);
    var dentro = t > 0.93 ? 0.35 + 0.5 * rnd() : 1 - Math.abs(rnd.gauss()) * 0.035;
    var rr = (1 + g) * dentro;
    var y = d[1] * 0.74 * rr;
    if (y < -0.28) y = -0.28 + (y + 0.28) * 0.45; // la base, aplanada
    o[0] = d[0] * 0.74 * rr + lado * 0.055;
    o[1] = y + 0.08;
    o[2] = d[2] * 1.04 * rr;
    return o;
  }

  /** Seis cúmulos (los departamentos) en anillo, unidos por hilos a un núcleo común. */
  function cumulos(i, rnd, o) {
    var k = i % 7, t = rnd();
    if (k === 6) { // el núcleo y los hilos hacia él
      if (t < 0.45) { rnd.dir(d); var q = Math.cbrt(rnd()) * 0.22; o[0] = d[0] * q; o[1] = d[1] * q; o[2] = d[2] * q; return o; }
      var j = Math.floor(rnd() * 6), a = j / 6 * 6.2831853 + 0.3, u = rnd();
      o[0] = Math.cos(a) * 1.55 * u; o[1] = Math.sin(j * 2.1) * 0.35 * u; o[2] = Math.sin(a) * 1.15 * u;
      return o;
    }
    var b = k / 6 * 6.2831853 + 0.3, s = 0.2;
    o[0] = Math.cos(b) * 1.55 + rnd.gauss() * s; o[1] = Math.sin(k * 2.1) * 0.35 + rnd.gauss() * s * 0.8; o[2] = Math.sin(b) * 1.15 + rnd.gauss() * s;
    return o;
  }

  /** Campo: polvo de estrellas ancho y tenue. */
  function campo(i, rnd, o) { o[0] = (rnd() - 0.5) * 9; o[1] = (rnd() - 0.5) * 5.6; o[2] = (rnd() - 0.5) * 5 - 0.5; return o; }

  /** Nube suelta, de donde nace todo. */
  function nube(i, rnd, o) { rnd.dir(d); var q = 3 + rnd() * 5; o[0] = d[0] * q; o[1] = d[1] * q * 0.7; o[2] = d[2] * q * 0.5 - 1; return o; }

  /** Esfera llena (la IA propia), más densa en el centro, con un ecuador marcado. */
  function esfera(i, rnd, o) {
    rnd.dir(d);
    var q = rnd() < 0.7 ? Math.pow(rnd(), 0.22) : Math.cbrt(rnd());
    o[0] = d[0] * q; o[1] = d[1] * q * 0.96; o[2] = d[2] * q;
    return o;
  }

  window.Particulas = { motor: motor, formas: { cerebro: cerebro, cumulos: cumulos, campo: campo, nube: nube, esfera: esfera } };
})();
