// public/consultoria/particulas.js — SCRUM-2002 (v3): motor de partículas propio en WebGL 1.
// Sin three.js: la forma de cada escena se CALCULA aquí (techos de peso de SCRUM-2004 c.23341).
// Ronda 8 (S7, 11-dic; el fundador: «¿le va a pasar a la gente? ¿no habría que hacerlo menos pesado?»): el motor
// pinta un PREFIJO de los puntos calculados (la página decide cuántos según los fps), el bloom se prepara solo si
// se pide y se suelta al apagarlo, cada fallo lleva su motivo y hay sondas para el diagnóstico (?diag).
// Ronda 7 (S7, 11-dic; el fundador, tarjeta mira-cerebro-r6: «la forma… hecha como estaba antes… en verde con
// puntitos… un modelo 3d»): el cerebro en reposo es SOLO puntos, sacados de ref-obj4 con volumen (cúpulas por
// parte, relieve por la luz y capa trasera tenue), en tres tonos, con resplandor y un cursor que lo deshace.
// La imagen queda solo como respaldo: sin WebGL y con movimiento reducido.
// Ronda 6 (S7, 11-dic; el fundador, tarjeta mira-cerebro-r5: «que quede más real»): el cerebro del principio
// es SU imagen (ref-obj4, suya: sin licencia de terceros), recortada y fundida con el negro. En reposo se ve
// tal cual —con respiración de brillo y chispas que cruzan los surcos—, y sus partículas salen de los
// píxeles de esa misma imagen, con profundidad según la luz: son las que estallan al clic. La malla del
// atlas de la ronda 5 queda retirada. Sin la imagen, el cerebro calculado de la ronda 4.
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
    // aG = (grupo + capa, y ronda 6: luz y blancura del píxel de la imagen): en el mismo atributo para no
    // pasar de 8 (el mínimo que garantiza WebGL 1). aG.y ≥ 2 = punto de la imagen (2 + luz); 0 = los demás
    'attribute vec4 aR; attribute vec4 aG;',
    'uniform float uW[6]; uniform float uT; uniform vec2 uRot; uniform float uAsp; uniform float uEsc;',
    'uniform vec2 uCen; uniform float uBuild; uniform float uAlpha; uniform float uPx; uniform float uSz; uniform float uDeriva;',
    // ronda 7: uM[4] = el cursor vivo (mientras está, aparta los puntos del cerebro; al irse, vuelven)
    'uniform vec3 uM[5]; uniform float uMR; uniform vec2 uSel; uniform vec2 uLit;',
    // ronda 4: uCapa = cuánto pesa la IA propia (se construye por capas, con su propio umbral);
    // uOk = examen aprobado (anillos y borde encendidos); uBoom = explosión (x, y, fase 0..1, activa)
    'uniform float uCapa; uniform float uOk; uniform vec4 uBoom;',
    // ronda 6: uImg = cuánto se ve la imagen (1 en reposo: sus puntos se apagan; 0 al estallar: solo puntos);
    // uPulso = fuerza de las chispas (0 con movimiento reducido); uDen: con menos puntos (móvil) cada uno
    // brilla algo más
    'uniform float uImg; uniform float uPulso; uniform float uDen;',
    // ronda 10: uOtra = brillo de las formas que NO son el cerebro de puntos, compensado por cuántos puntos se pintan
    // (se diseñaron con 16.000 y la calidad adaptativa sube a 60.000: salían 3,7 veces más encendidas);
    // uAlphaI = brillo del cerebro de puntos (también cuando va dentro de la oficina o de la IA propia);
    // uRB = su giro propio (lo pinta siempre de cara, como el del principio); uBoomR = radio de la explosión
    // (0 = toda la figura); uLlega = destello de los puntos que llegan a su sitio (la intro)
    'uniform float uOtra; uniform float uAlphaI; uniform vec2 uRB; uniform float uBoomR; uniform float uLlega;',
    'varying float vA; varying float vB; varying float vC; varying float vS; varying float vK; varying vec3 vCo;',
    'vec3 gira(vec3 p, float cy, float sy, float cx, float sx) { p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy); return vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx); }',
    // ronda 10: el giro inverso de `gira` (primero deshace el cabeceo y después la guiñada)
    'vec3 desgira(vec3 p, float cy, float sy, float cx, float sx) { p = vec3(p.x, p.y * cx + p.z * sx, -p.y * sx + p.z * cx); return vec3(p.x * cy - p.z * sy, p.y, p.x * sy + p.z * cy); }',
    'void main() {',
    // aG = grupo + 0,9 × umbral de capa: decenas = nudo del cable, unidades = departamento, decimales = capa
    '  float kn = floor(aG.x / 10.0 + 0.01); float og = floor(aG.x - kn * 10.0 + 0.01); float t2 = fract(aG.x) / 0.9;',
    // los hilos de la oficina: paquetes que viajan del núcleo a cada departamento
    '  vec3 q2 = aP2;',
    '  if (og > 6.5) { float u = clamp(length(q2.xz) / 1.25, 0.001, 1.0); q2 = q2 / u * (0.08 + 0.92 * fract(u + uT * 0.11)); }',
    '  vec3 p = aP0 * uW[0] + aP1 * uW[1] + q2 * uW[2] + aP3 * uW[3] + aP4 * uW[4] + aP5 * uW[5];',
    // ronda 10 (el fundador: «el cerebro que está en el medio es el antiguo, no el nuevo»): el centro de la oficina
    // (grupo 6) y el cerebro de la IA propia (aG.w ≥ 2) son el cerebro de puntos. Se pintan de cara con su propio
    // giro (uRB): se deshace el giro de la escena para su parte, así no se ve de canto ni desde arriba
    '  float esI = step(1.5, aG.y);',
    '  float bbO = esI * step(abs(og - 6.0), 0.5) * uW[2], bbA = esI * step(1.5, aG.w) * uW[3];',
    '  float cy = cos(uRot.x), sy = sin(uRot.x), cx = cos(uRot.y), sx = sin(uRot.y);',
    '  if (bbO + bbA > 0.0005) { vec3 pb = q2 * bbO + aP3 * bbA; p += desgira(gira(pb, cos(uRB.x), sin(uRB.x), cos(uRB.y), sin(uRB.y)), cy, sy, cx, sx) - pb; }',
    '  float a1 = aR.y * 43.98, b1 = (fract(aR.y * 7.31) - 0.5) * 3.1, rq = 3.0 + 5.0 * fract(aR.y * 13.7 + aR.w);',
    '  vec3 nube = vec3(cos(b1) * cos(a1) * rq, sin(b1) * rq * 0.7, cos(b1) * sin(a1) * rq * 0.5 - 1.0);',
    '  float um = mix(aR.z, t2, uCapa);',
    '  float r = smoothstep(um, um + 0.14, uBuild);',
    '  p = mix(nube, p, r);',
    '  float f = aR.y * 6.2831;',
    // en el cerebro la deriva casi se apaga: 6 px de vaivén borraban surcos de 2 px
    '  p += uDeriva * (1.0 - 0.85 * (uW[0] + uW[3])) * vec3(sin(uT * 0.53 + f), cos(uT * 0.41 + f * 1.7), sin(uT * 0.37 + f * 2.3));',
    '  p = gira(p, cy, sy, cx, sx);',
    '  float bw = uW[0] + uW[3];',
    // ronda 6: los puntos de la imagen (aG.y = 2 + luz del píxel; aG.z = blancura); img = cuánto pesan ahora
    // (ronda 10: también dentro de la oficina y de la IA propia)
    '  float img = esI * uW[0] + bbO + bbA, lum = clamp(aG.y - 2.0, 0.0, 1.0);',
    // ronda 7: aG.w = 1 en la capa trasera (la cara de atrás del sólido, tenue); pz = profundidad ya girada.
    // Ronda 10: aG.w lleva +2 en los puntos del cerebro de la IA propia
    '  float atras = aG.w - 2.0 * step(1.5, aG.w), pz = p.z;',
    // ronda 10: los que están llegando a su sitio (r a medias) destellan; solo en la intro
    '  float vuela = r * (1.0 - r) * 4.0 * uLlega;',
    // el borde que brilla en el cerebro CALCULADO (respaldo, oficina e IA propia): normal de un elipsoide
    '  vec3 nn = gira(normalize((aP0 * uW[0] + aP3 * uW[3]) / vec3(0.75, 0.66, 1.0) + vec3(0.0, 0.0001, 0.0)), cy, sy, cx, sx);',
    '  float rim = bw * (1.0 - esI) * pow(1.0 - abs(nn.z), 3.0);',
    // la cara de atrás, apagada: si no, se suma a la de delante y los pliegues se emborronan
    '  float cara = mix(1.0, 0.22 + 0.78 * smoothstep(-0.45, 0.35, nn.z), bw * (1.0 - esI));',
    // chispas: dos frentes finos cruzan la imagen (de delante atrás y de abajo arriba) y encienden a su paso
    // los puntos de los surcos más brillantes; van sobre la imagen, cada una en el sitio de su píxel
    '  float da = aP0.x * 0.36 + 0.5 - fract(uT * 0.085), db = aP0.y * 0.42 + 0.5 - fract(uT * 0.065 + 0.5);',
    '  float chispa = uPulso * img * step(0.6, lum) * step(0.6, fract(aR.y * 23.0)) * (exp(-da * da / 0.0008) + exp(-db * db / 0.0008));',
    '  float z = 4.2 - p.z;',
    '  if (z < 0.4) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; vB = 0.0; vC = 0.0; vS = 0.0; vK = 0.0; vCo = vec3(0.0); return; }',
    '  vec2 s = p.xy * (3.0 / z) * uEsc;',
    '  vec2 sc = vec2(s.x + uCen.x * uAsp, s.y + uCen.y);',
    // la estela del ratón: aparta, difumina y agranda; cuando se apaga, cada punto vuelve.
    // Ronda 7: la quinta entrada es el cursor mismo: el cerebro se deshace a su alrededor mientras está
    '  float dis = 0.0; vec2 em = vec2(0.0);',
    '  for (int k = 0; k < 5; k++) {',
    '    vec2 dv = sc - vec2(uM[k].x * uAsp, uM[k].y);',
    '    float fm = uM[k].z * exp(-dot(dv, dv) / (uMR * uMR));',
    '    dis += fm; em += dv / (length(dv) + 0.03) * fm;',
    '  }',
    '  dis = min(dis, 1.0);',
    '  sc += em * 0.13 + vec2(sin(aR.y * 91.0 + uT * 2.3), cos(aR.y * 57.0 + uT * 1.9)) * dis * 0.05;',
    // la explosión: salen disparadas desde el clic, algunas como moneda que gira; caen y vuelven.
    // Ronda 5 (el fundador: «explota demasiado»): se abre poco —un tercio de lo de antes— y vuelve antes
    '  float mon = 0.0; vS = 0.0;',
    '  if (uBoom.w > 0.5) {',
    '    float pp = clamp((uBoom.z - 0.1 * fract(aR.y * 29.0)) / 0.9, 0.0, 1.0);',
    '    float kb = pp < 0.22 ? 1.0 - pow(1.0 - pp / 0.22, 3.0) : 1.0 - smoothstep(0.0, 1.0, (pp - 0.22) / 0.78);',
    '    vec2 dv = sc - vec2(uBoom.x * uAsp, uBoom.y); float an = aR.y * 131.9;',
    // ronda 10 (el fundador: «que explote solo la zona que has dado si el modelo es muy grande»): con radio,
    // solo se abre lo que rodea al clic; sin él (figura pequeña), toda
    '    if (uBoomR > 0.0) kb *= exp(-dot(dv, dv) / (uBoomR * uBoomR));',
    '    vec2 dir = normalize(dv / (length(dv) + 0.05) * 1.1 + vec2(cos(an), sin(an)) * 0.95 + vec2(0.0, 0.3));',
    '    sc += dir * (0.1 + 0.42 * fract(aR.y * 17.31 + aR.w)) * kb - vec2(0.0, 0.22 * pp * pp * kb);',
    '    mon = kb * step(0.9, fract(aR.y * 11.3));',
    '    vS = uT * (3.0 + 5.0 * fract(aR.y * 7.7)) + aR.y * 20.0;',
    '  }',
    '  vC = mon;',
    '  gl_Position = vec4(sc.x / uAsp, sc.y, 0.0, 1.0);',
    '  vK = img;',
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
    '  float tamA = max(1.6, aR.x * uPx * uSz * (4.6 / z) * (1.0 + 1.6 * dis + 0.35 * sel + 0.4 * luz) * (1.0 + 3.2 * mon));',
    // ronda 6, los puntos de la imagen: finos (1-2 px CSS), mayores cuanta más luz tenía su píxel; la chispa, ~3 px
    // ronda 7: sin la imagen debajo, el cuerpo de cada circunvolución lo rellenan puntos más gordos y tenues
    // (2,3 px); las crestas, finos y vivos (1,2 px)
    '  float tamI = uPx * (mix(2.3, 1.2, smoothstep(0.22, 0.55, lum)) + 1.4 * chispa) * (1.0 - 0.3 * atras) * clamp(uEsc * 1.1, 0.6, 1.2) * (1.0 + 1.6 * dis) * (1.0 + 3.2 * mon);',
    '  gl_PointSize = max(1.0, mix(tamA, tamI, img) * (1.0 + 0.7 * vuela));',
    '  vA = min(1.0, uAlpha * (0.55 + 0.9 * aR.w) * tw * hondo * cara * (0.15 + 0.85 * r) * brillo * (1.0 - 0.72 * dis));',
    // los de la imagen brillan según su píxel y se apagan mientras la imagen se ve (uImg, solo ya con movimiento
    // reducido); la chispa, encima. Ronda 7: la capa trasera, a un tercio, y lo que el giro aleja, más apagado
    // (la luz de ref-obj4 vive casi toda entre 0,1 y 0,35: se estira, para que el cuerpo de cada circunvolución
    // se lea y los surcos, a oscuras, la separen)
    '  float gl2 = smoothstep(0.05, 0.6, lum);',
    // ronda 10: con su propio brillo (uAlphaI) y, en la IA propia aprobada, la base encendida
    '  float aI = uAlphaI * (0.5 + 2.2 * gl2 * gl2) * (0.15 + 0.85 * r) * (1.0 - 0.6 * dis) * uDen * (1.0 - 0.66 * atras) * (0.5 + 0.5 * smoothstep(-0.85, 0.75, pz)) * (1.0 + anillo);',
    // ronda 10: las demás formas, compensadas por densidad (uOtra)
    '  vA = mix(vA * uOtra, min(1.0, aI * (1.0 - uImg) + 0.8 * chispa * uAlphaI), img);',
    '  vA = min(1.0, vA * (1.0 + 1.4 * vuela));',
    '  vA = mix(vA, 0.9, mon);',
    '  vB = mix(max(step(0.965, aR.w), max(sel * 0.55, max(luz * 0.45, max(nucleo * 0.35, max(rim * 0.5, anillo * 0.6))))), chispa, img);',
    '  vB = max(vB, 0.75 * vuela);',
    // ronda 7, el color de ref-obj4 por la luz del píxel: sombra #10392F → cuerpo #47E6AA → crestas #82FFD1
    // (las crestas también donde el píxel era blanquecino)
    '  vCo = mix(vec3(0.035, 0.180, 0.090), vec3(0.133, 0.773, 0.369), smoothstep(0.07, 0.3, lum));',
    '  vCo = mix(vCo, vec3(0.290, 0.870, 0.500), max(smoothstep(0.42, 0.8, lum), aG.z * step(0.4, lum)));',
    // ronda 10: el que llega, blanquecino (el realce del fragmento lo mezcla con vB)
    '  vCo = mix(vCo, vec3(0.525, 0.937, 0.675), 0.6 * vuela);',
    '}'
  ].join('\n');
  var FS = [
    'precision mediump float;',
    'uniform vec3 uC; uniform vec3 uC2; uniform vec3 uAcc;',
    'varying float vA; varying float vB; varying float vC; varying float vS; varying float vK; varying vec3 vCo;',
    'void main() {',
    '  vec2 q = gl_PointCoord - vec2(0.5);',
    // en los puntos de la imagen, núcleo nítido + halo tenue (el brillo de la imagen, hecho puntos)
    '  float rq = length(q);',
    // ronda 7: el núcleo, de radio 0,3 (era 0,2): en un punto de 1-2 px el centro del píxel cae a ~0,3 del
    // centro del punto y con el núcleo de antes apenas pintaba (con la imagen debajo no se notaba)
    '  float a = mix(1.0 - smoothstep(0.12, 0.5, rq), (1.0 - smoothstep(0.1, 0.36, rq)) + 0.25 * (1.0 - smoothstep(0.2, 0.5, rq)), vK) * vA;',
    // el realce: blanco verdoso en las demás formas; en los de la imagen, del verde al acento (#82FFD1) según
    // la blancura de su píxel
    '  vec3 c = mix(uC, mix(vec3(0.525, 0.937, 0.675), uAcc, vK), vB * mix(0.8, 1.0, vK));',
    // ronda 7: los de la imagen llevan su tono (sombra, cuerpo o cresta); la chispa los blanquea
    '  c = mix(c, mix(vCo, vec3(0.525, 0.937, 0.675), vB * 0.6), vK);',
    // la moneda: disco con canto, que gira (se estrecha) y deja un destello
    '  if (vC > 0.01) {',
    '    vec2 m = vec2(q.x / max(0.16, abs(cos(vS))), q.y); float d = length(m);',
    '    float disco = 1.0 - smoothstep(0.4, 0.47, d), canto = smoothstep(0.29, 0.35, d) * disco;',
    '    float destello = (1.0 - smoothstep(0.0, 0.12, abs(m.x + 0.6 * m.y - 0.12 * sin(vS)))) * disco;',
    '    vec3 cm = mix(uC2 * 0.5, uC2, canto) + vec3(0.55) * destello;',
    '    float am = disco * (0.6 + 0.4 * canto) * vA;',
    '    a = mix(a, am, vC); c = mix(c, cm, vC);',
    '  }',
    // mezcla aditiva: luz que se suma; la imagen, que va debajo, pone su propio alfa.
    // Ronda 9 (medido en el Chrome real del fundador): con alfa 0 el color era «luz» premultiplicada INVÁLIDA
    // (rgb > alfa). Con el perfil sRGB forzado el compositor la sumaba; con el perfil de color del monitor la
    // convierte y la TIRA: lienzo vacío con todo en verde. Ahora el alfa es el canal más brillante (válida)
    '  gl_FragColor = vec4(c * a, max(c.r, max(c.g, c.b)) * a);',
    '}'
  ].join('\n');

  /* ── ronda 6: la imagen del cerebro, en su sitio de la escena ─────────────────────────────────
   * Un rectángulo de uMed (semiancho, semialto, en unidades de la escena) en el plano z = 0, con la misma
   * proyección, escala y centro que los puntos: cada punto de la imagen cae encima de su píxel. La imagen ya
   * viene fundida a negro por los bordes; aquí se compone como luz (alfa = su canal más brillante), así el
   * negro no tapa el fondo de la página y no se ve el recorte. uGan = respiración del brillo. */
  var IV = [
    'attribute vec2 aQ; uniform vec2 uMed; uniform float uEsc; uniform vec2 uCen; uniform float uAsp; varying vec2 vU;',
    'void main() {',
    '  vU = vec2(aQ.x * 0.5 + 0.5, 0.5 - aQ.y * 0.5);',
    '  vec2 s = aQ * uMed * (3.0 / 4.2) * uEsc;',
    '  gl_Position = vec4((s.x + uCen.x * uAsp) / uAsp, s.y + uCen.y, 0.0, 1.0);',
    '}'
  ].join('\n');
  var IF = [
    'precision mediump float; varying vec2 vU; uniform sampler2D uTx; uniform float uA; uniform float uGan;',
    'void main() {',
    '  vec3 c = min(texture2D(uTx, vU).rgb * uGan, vec3(1.0)) * uA;',
    '  gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));',
    '}'
  ].join('\n');

  /* ── ronda 7: resplandor (bloom), recuperado del trabajo anulado de la ronda 6 ──────────────────
   * La escena se pinta en una textura; de ella sale lo brillante a ¼ de resolución, se desenfoca en dos
   * pasadas (horizontal y vertical: desenfoque separable de 9 muestras), se repite a ⅛ para un halo ancho,
   * y se compone encima de la escena. Sin librerías: WebGL 1, texturas RGBA de 8 bits. */
  var QV = 'attribute vec2 aQ; varying vec2 vU; void main() { vU = aQ * 0.5 + 0.5; gl_Position = vec4(aQ, 0.0, 1.0); }';
  // lo brillante: media de 4 muestras (reduce de golpe) y umbral suave sobre el máximo del color
  var QBR = [
    'precision mediump float; varying vec2 vU; uniform sampler2D uTx; uniform vec2 uPaso; uniform float uUm;',
    'void main() {',
    '  vec4 c = 0.25 * (texture2D(uTx, vU + uPaso * vec2(-1.0, -1.0)) + texture2D(uTx, vU + uPaso * vec2(1.0, -1.0)) + texture2D(uTx, vU + uPaso * vec2(-1.0, 1.0)) + texture2D(uTx, vU + uPaso * vec2(1.0, 1.0)));',
    '  float l = max(c.r, max(c.g, c.b));',
    '  gl_FragColor = c * smoothstep(uUm, uUm + 0.25, l);',
    '}'
  ].join('\n');
  // desenfoque gaussiano de 9 muestras en la dirección uPaso (horizontal o vertical)
  var QBL = [
    'precision mediump float; varying vec2 vU; uniform sampler2D uTx; uniform vec2 uPaso;',
    'void main() {',
    '  vec4 c = texture2D(uTx, vU) * 0.2270270;',
    '  c += (texture2D(uTx, vU + uPaso) + texture2D(uTx, vU - uPaso)) * 0.1945946;',
    '  c += (texture2D(uTx, vU + 2.0 * uPaso) + texture2D(uTx, vU - 2.0 * uPaso)) * 0.1216216;',
    '  c += (texture2D(uTx, vU + 3.0 * uPaso) + texture2D(uTx, vU - 3.0 * uPaso)) * 0.0540541;',
    '  c += (texture2D(uTx, vU + 4.0 * uPaso) + texture2D(uTx, vU - 4.0 * uPaso)) * 0.0162162;',
    '  gl_FragColor = c;',
    '}'
  ].join('\n');
  // composición: escena + resplandor cercano + resplandor ancho. Ronda 9: el alfa, el de la escena o el del halo
  // si es mayor (antes los puntos dejaban 0, y eso el compositor podía tirarlo: ver FS)
  var QCO = [
    'precision mediump float; varying vec2 vU; uniform sampler2D uTx; uniform sampler2D uB1; uniform sampler2D uB2; uniform vec2 uFz;',
    'void main() {',
    '  vec4 s = texture2D(uTx, vU);',
    '  vec3 b = texture2D(uB1, vU).rgb * uFz.x + texture2D(uB2, vU).rgb * uFz.y;',
    // ronda 9: alfa ≥ cada canal (premultiplicado válido), también donde solo llega el halo
    '  vec3 r = min(s.rgb + b, vec3(1.0));',
    '  gl_FragColor = vec4(r, max(s.a, max(r.r, max(r.g, r.b))));',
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

  // ronda 8: cada fallo lleva su motivo, que la página enseña con ?diag (antes salía el registro del driver a secas)
  function sombreador(gl, tipo, src) {
    var s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('sombreador que no compila: ' + (gl.getShaderInfoLog(s) || 'sin registro'));
    return s;
  }
  function enlaza(gl, p) {
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('programa que no enlaza: ' + (gl.getProgramInfoLog(p) || 'sin registro'));
  }

  /** Grupo de la partícula i: departamento de la oficina (0-5), núcleo (6), hilo (7); nudo del cable (1-5) en las decenas. */
  function grupo(i) { var r = i % 20; return (i % 8) + 10 * (r >= 15 ? r - 14 : 0); }

  /**
   * motor(canvas, { n, estados: [f0..f5], umbral, semilla, color })
   * Cada `f(i, rnd, o)` escribe en `o` la posición [x,y,z] de la partícula i en ese estado.
   */
  function motor(cv, op) {
    // ronda 8: si el lienzo ya tiene contexto (se restauró tras perderse), getContext devuelve ESE mismo: la
    // página nunca tiene más de uno
    var gl = cv.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('sin contexto WebGL (getContext devolvió null)');
    if (gl.getParameter(gl.MAX_VERTEX_ATTRIBS) < 8) throw new Error('la GPU da menos de 8 atributos de vértice');
    var pr = gl.createProgram();
    gl.attachShader(pr, sombreador(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sombreador(gl, gl.FRAGMENT_SHADER, FS));
    enlaza(gl, pr);
    gl.useProgram(pr);

    var n = 0, o = [0, 0, 0, 1, -1, 0, 0, 0, 0], k; // ronda 10: o[8] = 1 si el punto de la IA propia es su cerebro de puntos
    var ATA = []; // ronda 6: los atributos de los puntos, para volver a atarlos tras pintar la imagen
    function atributo(nombre, datos, tam) {
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, datos, gl.STATIC_DRAW);
      var l = gl.getAttribLocation(pr, nombre); if (l < 0) return;
      gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, tam, gl.FLOAT, false, 0, 0);
      ATA = ATA.filter(function (a) { if (a.l === l) gl.deleteBuffer(a.b); return a.l !== l; }); ATA.push({ l: l, b: b, tam: tam });
    }
    /* ronda 6: el programa de la imagen. Su único atributo (aQ) va en la posición 0, que también usa un atributo
       de los puntos: tras pintarla se vuelven a atar (reata). Si no enlaza, no hay imagen y quedan los puntos. */
    var IM = null;
    try {
      var pi = gl.createProgram();
      gl.attachShader(pi, sombreador(gl, gl.VERTEX_SHADER, IV)); gl.attachShader(pi, sombreador(gl, gl.FRAGMENT_SHADER, IF));
      gl.bindAttribLocation(pi, 0, 'aQ'); enlaza(gl, pi);
      IM = { p: pi, u: {}, tex: null, med: [1, 1], q: gl.createBuffer() };
      ['uMed', 'uEsc', 'uCen', 'uAsp', 'uTx', 'uA', 'uGan'].forEach(function (nm) { IM.u[nm] = gl.getUniformLocation(pi, nm); });
      gl.bindBuffer(gl.ARRAY_BUFFER, IM.q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    } catch (e) { IM = null; }
    gl.useProgram(pr);
    function reata() {
      ATA.forEach(function (a) { gl.bindBuffer(gl.ARRAY_BUFFER, a.b); gl.vertexAttribPointer(a.l, a.tam, gl.FLOAT, false, 0, 0); });
    }

    /* ronda 7: el bloom. Si algo falla (un móvil sin texturas de ese tamaño, un programa que no enlaza), se
       queda sin él y se pinta directo al lienzo, como en la ronda 6.
       Ronda 8 (cerebro ligero): se prepara SOLO cuando la página lo pide (la calidad adaptativa lo enciende si
       la máquina va sobrada) y sus texturas se sueltan al apagarlo. BL: undefined = sin preparar; null = no hay. */
    var BL, BLerr = '';
    function preparaBloom() {
      try {
        var progQ = function (fs) {
          var q = gl.createProgram();
          gl.attachShader(q, sombreador(gl, gl.VERTEX_SHADER, QV)); gl.attachShader(q, sombreador(gl, gl.FRAGMENT_SHADER, fs));
          gl.bindAttribLocation(q, 0, 'aQ'); enlaza(gl, q);
          var u = {}; ['uTx', 'uPaso', 'uUm', 'uB1', 'uB2', 'uFz'].forEach(function (nm) { u[nm] = gl.getUniformLocation(q, nm); });
          return { p: q, u: u };
        };
        var tri = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tri);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // un triángulo que cubre la pantalla
        BL = { br: progQ(QBR), bl: progQ(QBL), co: progQ(QCO), tri: tri, w: 0, h: 0, f: [] };
      } catch (e) { BL = null; BLerr = 'bloom: ' + String(e && e.message || e).slice(0, 140); }
      gl.useProgram(pr); reata();
    }
    function sueltaBloom() {
      if (!BL || !BL.f.length) return;
      BL.f.forEach(function (d) { gl.deleteTexture(d.t); gl.deleteFramebuffer(d.f); });
      BL.f = []; BL.w = 0; BL.h = 0;
    }
    function destino(w, h) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!ok) throw new Error('bloom: framebuffer');
      return { t: t, f: f, w: w, h: h };
    }
    /** Rehace los destinos del bloom al tamaño del lienzo: escena entera, ¼ y ⅛ (dos de cada, ida y vuelta). */
    function medidaBloom(w, h) {
      if (!BL || (BL.w === w && BL.h === h)) return;
      BL.f.forEach(function (d) { gl.deleteTexture(d.t); gl.deleteFramebuffer(d.f); });
      try {
        var w4 = Math.max(1, Math.round(w / 4)), h4 = Math.max(1, Math.round(h / 4)), w8 = Math.max(1, Math.round(w / 8)), h8 = Math.max(1, Math.round(h / 8));
        BL.f = [destino(w, h), destino(w4, h4), destino(w4, h4), destino(w8, h8), destino(w8, h8)];
        BL.w = w; BL.h = h;
      } catch (e) { BL = null; BLerr = String(e && e.message || e).slice(0, 140); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    }
    function pasada(P, d) { // pinta el triángulo de pantalla con el programa P en el destino d
      gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function tex(unidad, d) { gl.activeTexture(gl.TEXTURE0 + unidad); gl.bindTexture(gl.TEXTURE_2D, d.t); }
    function bloom(fz) {
      var F = BL.f, S = F[0], A4 = F[1], B4 = F[2], A8 = F[3], B8 = F[4];
      gl.disable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, BL.tri); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      // lo brillante, a ¼
      gl.useProgram(BL.br.p); tex(0, S); gl.uniform1i(BL.br.u.uTx, 0);
      gl.uniform2f(BL.br.u.uPaso, 1 / S.w, 1 / S.h); gl.uniform1f(BL.br.u.uUm, 0.03);
      pasada(BL.br, A4);
      // desenfoque a ¼ (horizontal → vertical), con paso de 1,5 texels: un halo de ~25 px de pantalla
      gl.useProgram(BL.bl.p); gl.uniform1i(BL.bl.u.uTx, 0);
      tex(0, A4); gl.uniform2f(BL.bl.u.uPaso, 1.5 / A4.w, 0); pasada(BL.bl, B4);
      tex(0, B4); gl.uniform2f(BL.bl.u.uPaso, 0, 1.5 / A4.h); pasada(BL.bl, A4);
      // a ⅛, desde el ¼ ya desenfocado: el halo ancho
      gl.useProgram(BL.br.p); tex(0, A4); gl.uniform2f(BL.br.u.uPaso, 0.5 / A4.w, 0.5 / A4.h); gl.uniform1f(BL.br.u.uUm, 0.0);
      pasada(BL.br, A8);
      gl.useProgram(BL.bl.p);
      tex(0, A8); gl.uniform2f(BL.bl.u.uPaso, 1.5 / A8.w, 0); pasada(BL.bl, B8);
      tex(0, B8); gl.uniform2f(BL.bl.u.uPaso, 0, 1.5 / A8.h); pasada(BL.bl, A8);
      // composición en el lienzo
      gl.useProgram(BL.co.p);
      tex(0, S); tex(1, A4); tex(2, A8);
      gl.uniform1i(BL.co.u.uTx, 0); gl.uniform1i(BL.co.u.uB1, 1); gl.uniform1i(BL.co.u.uB2, 2);
      // los puntos miden 1-3 px: al reducir a ¼ su luz se reparte en 16 píxeles, de ahí la ganancia
      gl.uniform2f(BL.co.u.uFz, fz * 3.2, fz * 4.5);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, ancho, alto);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE0);
      // de vuelta al estado de los puntos
      gl.useProgram(pr); reata(); gl.enable(gl.BLEND);
    }
    /** Calcula las seis formas para `cuantas` partículas. Va aparte porque la página espera a la imagen del
     *  cerebro (o a su respaldo) antes de llamarla; mientras, el motor pinta cero puntos. */
    function genera(cuantas) {
      var rnd = azar(op.semilla), i, peso0, capa;
      var P = []; for (k = 0; k < N; k++) P.push(new Float32Array(cuantas * 3));
      var R = new Float32Array(cuantas * 4), G = new Float32Array(cuantas * 4);
      for (i = 0; i < cuantas; i++) {
        capa = 0;
        for (k = 0; k < N; k++) {
          o[3] = 1; o[4] = -1; o[5] = 0; o[6] = 0; o[7] = 0; o[8] = 0; op.estados[k](i, rnd, o); P[k][i * 3] = o[0]; P[k][i * 3 + 1] = o[1]; P[k][i * 3 + 2] = o[2];
          // la primera forma (el cerebro) da la luz y la blancura de su píxel, si sale de la imagen (o[5..7])
          if (k === 0) { peso0 = o[3]; G[i * 4 + 1] = o[5]; G[i * 4 + 2] = o[6]; G[i * 4 + 3] = o[7]; }
          if (k === 3 && o[8]) G[i * 4 + 3] += 2; // ronda 10: cerebro de puntos de la IA propia
          if (o[4] >= 0) capa = Math.min(1, o[4]); // una forma puede declarar su orden de construcción por capas (la IA propia)
        }
        // la primera forma puede pedir más o menos protagonismo por punto (o[3]): los surcos del cerebro, más
        R[i * 4] = (0.7 + 1.5 * rnd() * rnd()) * (0.55 + 0.45 * peso0);
        R[i * 4 + 1] = rnd();
        R[i * 4 + 2] = op.umbral ? op.umbral(i, P[0][i * 3], P[0][i * 3 + 1], P[0][i * 3 + 2], rnd) : 0;
        R[i * 4 + 3] = Math.min(1, rnd() * (0.35 + 0.65 * peso0));
        G[i * 4] = grupo(i) + 0.9 * capa;
      }
      for (k = 0; k < N; k++) atributo('aP' + k, P[k], 3);
      atributo('aR', R, 4); atributo('aG', G, 4);
      n = cuantas; P0 = P[0]; // ronda 9: la primera forma (el cerebro), para la sonda de forma
    }
    var P0 = null;
    /** Ronda 9: lee el último fotograma del lienzo (RGBA, de abajo arriba). Solo vale justo después de pintar. */
    function lee() {
      var tam = ancho * alto * 4;
      if (!lux || lux.length !== tam) lux = new Uint8Array(tam);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, ancho, alto, gl.RGBA, gl.UNSIGNED_BYTE, lux);
      return lux;
    }
    if (op.n) genera(op.n);
    var U = {};
    ['uW', 'uT', 'uRot', 'uAsp', 'uEsc', 'uCen', 'uBuild', 'uAlpha', 'uPx', 'uSz', 'uDeriva', 'uC', 'uC2', 'uM', 'uMR', 'uSel', 'uLit', 'uCapa', 'uOk', 'uBoom',
      'uImg', 'uPulso', 'uAcc', 'uDen', 'uOtra', 'uAlphaI', 'uRB', 'uBoomR', 'uLlega'].forEach(function (u) { U[u] = gl.getUniformLocation(pr, u); });
    // ronda 5: los colores del brief del fundador (11-dic): verde #47E6AA y acento #82FFD1
    var col = op.color || [0.133, 0.773, 0.369];
    gl.uniform3f(U.uC, col[0], col[1], col[2]);
    gl.uniform3f(U.uAcc, 0.290, 0.870, 0.500);
    // las monedas: Verde Vivo de DESIGN.md (#22c55e, «momentos de celebración»)
    gl.uniform3f(U.uC2, 0.133, 0.773, 0.369);
    gl.enable(gl.BLEND);
    // color: los puntos SUMAN luz; la imagen va «encima» con su alfa. Alfa del lienzo: se acumula, para que la
    // página lo componga bien. Ronda 9: los puntos ya escriben alfa (ver FS), así que su mezcla de color pasa a
    // ser aditiva explícita (antes lo era porque su alfa era 0); la imagen cambia a la suya y vuelve
    var MEZCLA_PUNTOS = function () { gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE); };
    MEZCLA_PUNTOS();
    gl.disable(gl.DEPTH_TEST);
    var dpr = 1, ancho = 1, alto = 1, cssW = 1, cssH = 1, ultimo = null, M0 = new Float32Array(15);
    // ronda 8: cuántos de los `n` calculados se pintan (la calidad adaptativa lo mueve). Las formas se calculan
    // una vez para el tope y se pinta un prefijo: los puntos de la imagen van repartidos (paso 7919), así que
    // cualquier prefijo es una muestra pareja y al subir de nivel solo se AÑADEN puntos, sin saltos
    var nDib = Infinity, lux = null;

    return {
      genera: genera,
      cuantas: function () { return n; },
      /** Ronda 8: cuántos puntos se pintan (como mucho los calculados). */
      puntos: function (k) { nDib = Math.max(0, Math.floor(k)); },
      dibujados: function () { return Math.min(n, nDib); },
      sueltaBloom: sueltaBloom,
      /** Ronda 8, para el diagnóstico: la GPU que pinta (sin máscara si el navegador lo deja). */
      renderer: function () {
        try {
          var ex = gl.getExtension('WEBGL_debug_renderer_info');
          return String(ex ? gl.getParameter(ex.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
        } catch (e) { return '?'; }
      },
      perdido: function () { return gl.isContextLost(); },
      bloomFallo: function () { return BLerr; },
      /** Ronda 8: ¿el último fotograma dejó luz en el lienzo? Se lee justo después de pintar (antes de que el
       *  navegador lo componga). Es caro (lee el lienzo entero): la página lo usa solo hasta la primera vez que
       *  da sí. */
      hayLuz: function () {
        if (gl.isContextLost()) return false;
        var px = lee(), tam = px.length;
        // ronda 9: solo cuenta la luz con alfa (la de alfa 0 es la que el Chrome del fundador no enseñaba)
        for (var i = 0; i < tam; i += 4) if ((px[i] | px[i + 1] | px[i + 2]) && px[i + 3]) { lux = null; return true; }
        lux = null;
        return false;
      },
      /** Ronda 9, la sonda de FORMA. caja = [x0, y0, x1, y1] en px CSS: dónde debe caer el cerebro. Mide dos
       *  cosas: (1) una muestra de ~2000 puntos del cerebro proyectados en la CPU con los últimos uniformes
       *  (cuántos NaN y cuántos caen en la caja); (2) el último fotograma leído de la GPU, en rejilla de 2 px:
       *  píxeles con luz, cuántos con alfa válido (≥ su canal más brillante, ±2 por redondeo) y cuántos de esos
       *  caen en la caja. Cara (lee el lienzo entero): la página la llama pocas veces. */
      forma: function (caja) {
        var r = { muestra: 0, nan: 0, dentroP: 0, luz: 0, visibles: 0, dentroL: 0 };
        if (gl.isContextLost() || !P0 || !n) return r;
        var paso = Math.max(1, Math.floor(n / 2000)), i, q;
        for (i = 0; i < n; i += paso) {
          r.muestra++;
          var x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2];
          q = (x === x && y === y && z === z) ? this.proyecta(x, y, z) : null;
          if (!q || q[0] !== q[0] || q[1] !== q[1]) { r.nan++; continue; }
          if (q[0] >= caja[0] && q[0] <= caja[2] && q[1] >= caja[1] && q[1] <= caja[3]) r.dentroP++;
        }
        var px = lee(), fx, fy, k, m;
        for (fy = 0; fy < alto; fy += 2) for (fx = 0; fx < ancho; fx += 2) {
          k = (fy * ancho + fx) * 4; m = Math.max(px[k], px[k + 1], px[k + 2]);
          if (m < 8) continue; // lo casi negro no cuenta (el velo de la nube, el halo lejano)
          r.luz++;
          if (px[k + 3] + 2 < m) continue;
          r.visibles++;
          var cxp = fx / dpr, cyp = (alto - 1 - fy) / dpr; // readPixels empieza por abajo
          if (cxp >= caja[0] && cxp <= caja[2] && cyp >= caja[1] && cyp <= caja[3]) r.dentroL++;
        }
        lux = null;
        return r;
      },
      /** Ronda 6: sube la imagen del cerebro como textura; med = su semiancho y semialto en la escena. */
      imagen: function (el, med) {
        if (!IM) return false;
        try {
          if (IM.tex) gl.deleteTexture(IM.tex);
          var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, el);
          IM.tex = t; IM.med = med; return true;
        } catch (e) { IM.tex = null; return false; }
      },
      tam: function () {
        dpr = Math.min(window.devicePixelRatio || 1, op.dprMax || 1.5);
        var r = cv.getBoundingClientRect(); cssW = Math.max(1, r.width); cssH = Math.max(1, r.height);
        ancho = Math.max(1, Math.round(cssW * dpr)); alto = Math.max(1, Math.round(cssH * dpr));
        if (cv.width !== ancho || cv.height !== alto) { cv.width = ancho; cv.height = alto; }
        if (BL && BL.f.length) medidaBloom(ancho, alto);
        gl.viewport(0, 0, ancho, alto);
      },
      pinta: function (u) {
        ultimo = u;
        // ronda 7: con bloom, la escena se pinta en su textura y se compone al final; sin él, directo al lienzo
        // ronda 8: el bloom se prepara la primera vez que se pide (y si no se puede, se sigue sin él)
        var quiere = n && u.bloom > 0 ? u.bloom : 0;
        if (quiere) { if (BL === undefined) preparaBloom(); if (BL) medidaBloom(ancho, alto); }
        var fz = quiere && BL && BL.f.length ? quiere : 0;
        var nd = Math.min(n, nDib);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fz > 0 ? BL.f[0].f : null); gl.viewport(0, 0, ancho, alto);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        if (!n) return;
        // ronda 6: primero la imagen (en reposo, el cerebro ES la imagen), después los puntos encima
        var ia = IM && IM.tex ? (u.img || 0) * Math.min(1, u.alpha == null ? 1 : u.alpha) : 0;
        if (ia > 0.003) {
          gl.useProgram(IM.p);
          gl.bindBuffer(gl.ARRAY_BUFFER, IM.q); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, IM.tex);
          gl.uniform1i(IM.u.uTx, 0); gl.uniform2f(IM.u.uMed, IM.med[0], IM.med[1]);
          gl.uniform1f(IM.u.uEsc, u.esc || 1); gl.uniform2f(IM.u.uCen, u.cx || 0, u.cy || 0); gl.uniform1f(IM.u.uAsp, ancho / alto);
          gl.uniform1f(IM.u.uA, ia); gl.uniform1f(IM.u.uGan, u.respira || 1);
          gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          MEZCLA_PUNTOS();
          gl.useProgram(pr); reata();
        }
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
        // ronda 10: brillo de las demás formas, brillo y giro del cerebro de puntos, radio de la explosión, destello
        gl.uniform1f(U.uOtra, u.otra == null ? 1 : u.otra);
        gl.uniform1f(U.uAlphaI, u.alphaI == null ? (u.alpha == null ? 1 : u.alpha) : u.alphaI);
        gl.uniform2f(U.uRB, u.rb ? u.rb[0] : 0, u.rb ? u.rb[1] : 0);
        gl.uniform1f(U.uBoomR, bm && bm[3] ? bm[3] : 0);
        gl.uniform1f(U.uLlega, u.llega || 0);
        gl.uniform1f(U.uPulso, u.pulso || 0);
        // ronda 7: referencia 70.000 (antes 45.000); ronda 8: con los que se PINTAN, no con los calculados
        gl.uniform1f(U.uDen, Math.min(1.8, Math.sqrt(70000 / Math.max(1, nd))));
        // cuánto tapa la imagen a sus puntos: lo que se ve de ella, sin el brillo de la pose
        gl.uniform1f(U.uImg, IM && IM.tex ? Math.min(1, u.img || 0) : 0);
        if (nd > 0) gl.drawArrays(gl.POINTS, 0, nd);
        if (fz > 0) bloom(fz);
      },
      /** Ronda 7: si el bloom está en marcha (para el registro y el banco). */
      conBloom: function () { return !!(BL && BL.f.length); },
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
    // ronda 5: tres anillos finos, un foco donde la médula toca la base y un velo tenue
    var k = rnd(), rr = k < 0.3 ? 0.62 : (k < 0.54 ? 0.45 : (k < 0.72 ? 0.29 : (k < 0.8 ? 0.07 * Math.sqrt(rnd()) : 0.08 + 0.6 * Math.sqrt(rnd()))));
    var an = rnd() * 6.2831853;
    o[0] = x0 + Math.cos(an) * rr * s; o[1] = y0 + rnd.gauss() * 0.004; o[2] = z0 + Math.sin(an) * rr * s;
    o[3] = 0.6;
    return o;
  }
  /* ── ronda 6: el cerebro, desde la imagen del fundador ──────────────────────────────────────
   * ref-obj4 (suya, sin licencia de terceros), recortada al cerebro y fundida a negro por los bordes:
   * cerebro-1120.webp en escritorio y cerebro-640.webp en móvil. Los puntos salen de SUS píxeles: más donde
   * hay más luz, cada uno con la luz y la blancura de su píxel. La profundidad se deduce: una cúpula sobre la
   * silueta del cerebro más un poco de relieve por la luz (lo brillante, delante). Cada punto se coloca de modo
   * que, sin giro, caiga exactamente sobre su píxel de la imagen (se corrige la perspectiva de su z). */
  var IMG = null;
  var Y_BASE = -1.02; // la base de anillos del cerebro calculado (respaldo, oficina e IA propia)
  var IMG_ALTO = 2.2; // alto de la imagen en unidades de la escena (el ancho sale de su proporción)
  function muestreaImagen(el, cuantas) {
    var W = el.naturalWidth, H = el.naturalHeight, f = Math.min(1, 560 / W);
    var w = Math.max(1, Math.round(W * f)), h = Math.max(1, Math.round(H * f));
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var g = cv.getContext('2d'); g.drawImage(el, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h).data, peso = new Float32Array(w * h), suma = 0, i, x, y;
    // ronda 7: densidad ponderada por brillo (luz^1,5): los surcos encendidos se llenan de puntos
    // y el cuerpo, más oscuro, queda en trama más suelta, como en ref-obj4; lo casi negro (los fondos de los
    // surcos), vacío. Los anillos de la base son líneas finas y tenues: pesan ×2,5 para que se lean
    for (i = 0; i < w * h; i++) {
      var l = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) / 255;
      peso[i] = l < 0.09 ? 0 : Math.pow(l, 1.5) * (i / w > 0.84 * h ? 2.5 : 1); suma += peso[i];
    }
    if (suma <= 0) throw new Error('imagen: sin luz');
    // ronda 7: el 80 % es la cara de delante; el resto, la de atrás (solo donde hay sólido: corteza y cerebelo)
    var SH = IMG_ALTO, SW = SH * W / H, rnd = azar(5), k = 0.97 * 0.8 * cuantas / suma;
    var P = new Float32Array(cuantas * 3), L = new Float32Array(cuantas), B = new Float32Array(cuantas), A = new Float32Array(cuantas), Y = new Float32Array(cuantas), n = 0;
    var hz = [0, 0];
    function pon(px, py, Z, lu, bl, atras) {
      var cz = (4.2 - Z) / 4.2; // sin giro, proyecta justo encima de su píxel
      P[n * 3] = (px - 0.5) * SW * cz; P[n * 3 + 1] = (0.5 - py) * SH * cz; P[n * 3 + 2] = Z;
      L[n] = lu; B[n] = bl; A[n] = atras; Y[n] = py; n++; // ronda 10: Y = altura en la imagen (la IA propia se construye de abajo arriba)
    }
    for (y = 0; y < h && n < cuantas; y++) for (x = 0; x < w && n < cuantas; x++) {
      i = y * w + x; var q = k * peso[i], c = Math.floor(q) + (rnd() < q - Math.floor(q) ? 1 : 0);
      if (!c) continue;
      var r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), lu = mx / 255;
      var bl = mx > 0 ? Math.min(1, Math.max(0, (mn / mx - 0.3) / 0.6)) : 0;
      for (; c > 0 && n < cuantas; c--) {
        var px = (x + rnd()) / w, py = (y + rnd()) / h;
        hondura(px, py, SW, rnd, hz);
        // la cara de delante: la cúpula más el relieve por la luz (lo encendido, algo más cerca)
        pon(px, py, hz[0] + (hz[1] ? 0.12 * (lu - 0.4) : 0), lu, bl, 0);
        // y su reflejo detrás, uno de cada tres, más tenue: al girar se lee un sólido y no una lámina
        if (hz[1] && n < cuantas && rnd() < 0.33) pon(px, py, -0.9 * hz[0] - 0.04, lu, bl, 1);
      }
    }
    if (n % 7919 === 0) n--; // deImagen recorre los puntos con paso 7919: n no puede ser múltiplo suyo
    return { n: n, P: P, L: L, B: B, A: A, Y: Y, med: [SW / 2, SH / 2] };
  }
  /** Ronda 7: la profundidad de un píxel de ref-obj4 (recorte de 1120×860; px, py en 0..1). Cada parte de la
   *  figura es un sólido sencillo medido sobre la imagen: la corteza y el cerebelo, cúpulas (elipsoides) sobre
   *  su silueta; el tronco, un cilindro inclinado; la base, un disco horizontal visto algo desde arriba (lo de
   *  abajo en la imagen, delante). Lo demás (las estelas del fondo), una capa fina. out = [Z, ¿sólido?]. */
  function hondura(px, py, SW, rnd, out) {
    var z = -1e9, solido = 0;
    var ex = (px - 0.49) / 0.43, ey = (py - 0.355) / 0.315, c1 = 1 - ex * ex - ey * ey; // corteza
    if (c1 > 0) { z = 0.85 * Math.pow(c1, 0.45); solido = 1; }
    var bx = (px - 0.705) / 0.135, by = (py - 0.665) / 0.1, c2 = 1 - bx * bx - by * by; // cerebelo
    if (c2 > 0) { z = Math.max(z, 0.45 * Math.sqrt(c2) - 0.1); solido = 1; }
    if (!solido && py > 0.58 && py < 0.885) { // tronco: baja inclinado de (0,55, 0,6) a (0,61, 0,88)
      var tx = (px - (0.55 + (py - 0.6) / 0.28 * 0.06)) / 0.04;
      if (tx * tx < 1) z = 0.04 * SW * Math.sqrt(1 - tx * tx);
    }
    if (z < -1e8 && py > 0.835) { // la base: v = posición en el disco, delante-detrás
      var v = (py - 0.893) / 0.055; v = v < -1.2 ? -1.2 : (v > 1.2 ? 1.2 : v);
      z = v * 0.3 * SW * 0.98;
    }
    if (z < -1e8) z = (rnd() - 0.5) * 0.3;
    out[0] = z; out[1] = solido;
    return out;
  }
  /** Carga la imagen del cerebro y saca de ella `cuantas` partículas. Promesa: { n, el, med } si queda lista;
   *  false si algo falla — la página sigue entonces con el cerebro calculado. */
  function cargaImagen(url, cuantas) {
    return new Promise(function (listo) {
      var el = new Image();
      el.decoding = 'async';
      el.onload = function () {
        try { IMG = muestreaImagen(el, cuantas); listo({ n: IMG.n, el: el, med: IMG.med }); } catch (e) { IMG = null; listo(false); }
      };
      el.onerror = function () { listo(false); };
      el.src = url;
    });
  }
  /** Punto i de la imagen: siempre el mismo para la misma partícula, repartidos (paso 7919) para que el
   *  orden de la trama no se note al construirse. o[5] = 2 + luz, o[6] = blancura. */
  function deImagen(i, rnd, o) {
    var M = IMG, j = (i * 7919) % M.n;
    o[0] = M.P[j * 3]; o[1] = M.P[j * 3 + 1]; o[2] = M.P[j * 3 + 2];
    o[3] = 1; o[5] = 2 + M.L[j]; o[6] = M.B[j]; o[7] = M.A[j]; // ronda 7: o[7] = 1 en la capa trasera
    return o;
  }
  /** Cerebro con su base de anillos (la figura del principio). */
  function cerebro(i, rnd, o) {
    if (IMG) return deImagen(i, rnd, o); // ronda 6: la imagen ya trae su base de anillos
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
  var OFI_R = 1.25, OFI_Y = -0.3, OFI_CER = 0.46; // ronda 10: escala del cerebro de puntos en el centro
  function centroDep(k, o) { var a = k / 6 * 6.2831853 + Math.PI / 6; o[0] = OFI_R * Math.cos(a); o[1] = OFI_Y; o[2] = OFI_R * Math.sin(a); return o; }
  function oficina(i, rnd, o) {
    var g = i % 8, t = rnd();
    if (g === 6) { // YaQu IA: un cerebro sobre su base de anillos (F4)
      // ronda 10: el cerebro de puntos (la imagen trae su base de anillos), pequeño y apoyado en el suelo de la
      // oficina. El sombreador lo pinta de cara (sin el giro de la oficina)
      if (IMG) { deImagen(i, rnd, o); o[0] *= OFI_CER; o[1] = o[1] * OFI_CER + OFI_Y + 0.02 + 0.99 * OFI_CER; o[2] *= OFI_CER; return o; }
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
  var IA_CER = 0.82, IA_DY = -0.2; // ronda 10: escala y altura del cerebro de puntos de la IA propia
  function iaPropia(i, rnd, o) {
    var t = rnd(), u, v;
    // ronda 10 (el fundador: «sigue el cerebro antiguo»): con la imagen, el 88 % es el cerebro de puntos, de cara
    // (el sombreador deshace el perfil de la escena para él). Se construye de abajo arriba: base de anillos,
    // tronco, corteza; o[8] lo marca para el sombreador
    if (IMG && t < 0.88) {
      deImagen(i, rnd, o);
      var py = IMG.Y[(i * 7919) % IMG.n];
      o[0] *= IA_CER; o[1] = o[1] * IA_CER + IA_DY; o[2] *= IA_CER;
      o[4] = py > 0.835 ? 0.06 * rnd() : 0.1 + 0.8 * acota01((0.835 - py) / 0.795) + rnd.gauss() * 0.015;
      o[8] = 1;
      return o;
    }
    // el resto (t ≥ 0,88), los tres pictogramas; la base de anillos ya la trae la imagen
    if (t < 0.07) { anillos(rnd, o, 0, Y_BASE, -0.2, 1.05); o[4] = 0.06 * rnd(); return o; }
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
      x = -0.43 + rnd() * 0.86 * largo; y = 0.5 - f * 0.15 - (rnd() < 0.5 ? 0 : P);
      if (f % 3 === 2) y += 0.03;
    } else { var izq = rnd() < 0.5; x = izq ? -0.43 + rnd() * 0.3 : 0.2 + rnd() * 0.23; y = -0.74 + rnd() * 0.06; }
    // ronda 10: las filas tenían 1 celda de alto y con 58k puntos apilaban ~175 por celda (quemado
    // aunque bajara el alfa); ahora 2 celdas de alto y un temblor dentro de la celda
    o[0] = trama(x, P) + (rnd() - 0.5) * P * 0.4; o[1] = trama(y, P) + (rnd() - 0.5) * P * 0.4; o[2] = rnd.gauss() * 0.01;
    return o;
  }

  window.Particulas = {
    motor: motor,
    formas: { cerebro: cerebro, cable: cable, oficina: oficina, ia: iaPropia, erp: erp, recibo: recibo },
    cargaImagen: cargaImagen,
    centroDep: centroDep, IA_RY: IA_RY
  };
})();
