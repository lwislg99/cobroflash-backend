// public/consultoria/consultoria.js — SCRUM-1959: el script de la página de consultorías, fuera del HTML
// porque la CSP que se va a aplicar es `script-src 'self'` (SCRUM-1637/1866).
// SCRUM-2002 (v3, fase C): ① intro con el cerebro de luz · ② UNA figura de partículas detrás de toda la
// página que se convierte en lo de cada sección (cerebro → cable → oficina → esfera → ERP → recibo) y se
// difumina al pasar el ratón · ③ el método como cable vertical · ④ la oficina con YaQu IA en el centro ·
// ⑤ el faldón · ⑥ el recibo · ⑦ el cursor de puntitos. Movimiento reducido: cada sección, quieta.
// Ronda 4 (S7, 11-dic; firma del fundador en la tarjeta consultoria-v3-firma, 07:16:08Z): cifras que cuentan
// en holograma, recibo holográfico visible, IA propia por capas, pictograma de la oficina, carrusel sin
// huecos y explosión en monedas al tocar la figura (nada de esto con movimiento reducido).
// Ronda 5 (S7, 11-dic; brief del fundador del 11-dic): cerebro anatómico de perfil que oscila y flota (no
// gira), malla cargada tras el primer pintado con respaldo, explosión contenida (1,7 s, un tercio de abierta).
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finoPuntero = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var html = document.documentElement;
  if (/[?&]limpio\b/.test(location.search)) html.classList.add('limpio');
  // el aviso de vista previa, solo si queda texto SIN FIRMAR a la vista (los huecos viven en <template>, que
  // querySelector no recorre): con todo firmado, la página no lo enseña
  var tplPrevia = document.getElementById('marca-previa');
  if (tplPrevia && tplPrevia.content && document.querySelector('.sf')) document.body.appendChild(tplPrevia.content.cloneNode(true));
  if (!reduce) document.body.classList.add('anim');
  function acota(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function suave(x) { x = acota(x, 0, 1); return x * x * (3 - 2 * x); }
  var movil = function () { return innerWidth < 900; };
  var P = window.Particulas;

  /* ── el logo (fase C, elegido: la Q de puntos; «Ya» y «u» en un solo color, la Q con el degradado de la marca) ── */
  function logoSvg() {
    var mezcla = function (t) { var a = [34, 197, 94], b = [34, 211, 238]; return 'rgb(' + a.map(function (x, k) { return Math.round(x + (b[k] - x) * t); }).join(',') + ')'; };
    var s = '', k;
    for (k = 0; k < 16; k++) { var b = k / 16 * 6.2832 - 1.57; s += '<circle cx="' + (10 + 8 * Math.cos(b)).toFixed(2) + '" cy="' + (11 + 8 * Math.sin(b)).toFixed(2) + '" r="1.7" fill="' + mezcla(k / 15) + '"/>'; }
    s += '<circle cx="15.6" cy="16.8" r="1.5" fill="#22d3ee"/><circle cx="18.4" cy="19.6" r="1.25" fill="#22d3ee" opacity=".8"/><circle cx="21" cy="22.2" r="1" fill="#22d3ee" opacity=".55"/>';
    return '<span class="logo-w">Ya</span><svg class="logo-q" viewBox="0 0 23 23" aria-hidden="true">' + s + '</svg><span class="logo-w">u</span>';
  }
  document.querySelectorAll('.logo[data-logo], .intro-marca[data-logo]').forEach(function (el) { el.innerHTML = logoSvg(); });

  /* ── texto hecho de puntos: se dibuja el texto real, se muestrea en rejilla y cada muestra es un punto
     que vuela a su sitio; el ratón lo aparta y vuelve. Lo usan el «Qu» del título y el rótulo de la oficina. ── */
  function textoDePuntos(cv, op) {
    var cx = cv.getContext('2d'), pts = [], dpr = 1, W = 0, H = 0, t0 = 0, mx = -1e4, my = -1e4, vivo = false;
    var bT = 0, bX = 0, bY = 0; // ronda 10: la explosión (instante y sitio del clic)
    function anda(self) { if (!vivo && !reduce && pts.length) { vivo = true; requestAnimationFrame(function bucle(t) { if (self.pinta(t)) requestAnimationFrame(bucle); else vivo = false; }); } }
    function muestrea(texto, fuente, xs, base) { // xs: posición x de cada carácter (px CSS); base: línea base (px CSS)
      var o = document.createElement('canvas'); o.width = Math.max(1, Math.round(W)); o.height = Math.max(1, Math.round(H));
      var c = o.getContext('2d'); c.fillStyle = '#000'; c.font = fuente; c.textBaseline = 'alphabetic';
      for (var i = 0; i < texto.length; i++) c.fillText(texto[i], xs[i], base);
      var d = c.getImageData(0, 0, o.width, o.height).data, paso = op.paso, nuevos = [];
      for (var y = paso / 2; y < o.height; y += paso) for (var x = paso / 2; x < o.width; x += paso) {
        if (d[(Math.floor(y) * o.width + Math.floor(x)) * 4 + 3] > 120) nuevos.push({ x: x, y: y });
      }
      return nuevos;
    }
    return {
      /** forma(texto, fuente, xs, base): (re)hace el texto; los puntos salen de donde estaban o de una nube */
      forma: function (texto, fuente, xs, base) {
        dpr = Math.min(devicePixelRatio || 1, 2);
        var r = cv.getBoundingClientRect(); W = r.width; H = r.height;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        var dest = muestrea(texto, fuente, xs, base), viejos = pts;
        pts = dest.map(function (p, i) {
          var v = viejos.length ? viejos[i % viejos.length] : null;
          return { tx: p.x, ty: p.y, sx: v ? v.x : p.x + (Math.random() - 0.5) * W * 0.6, sy: v ? v.y : p.y + (Math.random() - 0.5) * H * 1.4, x: p.x, y: p.y, ox: 0, oy: 0, dl: Math.random() * 0.35, f: p.x / Math.max(1, W), q: Math.random(), an: Math.random() * 6.2832 };
        });
        t0 = performance.now();
        if (reduce) { pts.forEach(function (p) { p.sx = p.tx; p.sy = p.ty; }); this.pinta(t0 + 5000); }
        else if (!vivo) { vivo = true; var self = this; requestAnimationFrame(function bucle(t) { if (self.pinta(t)) requestAnimationFrame(bucle); else vivo = false; }); }
      },
      raton: function (x, y) { mx = x; my = y; anda(this); },
      /** Ronda 10: la «Qu» estalla desde (x, y) —px del lienzo— como el cerebro (1,7 s: se abre rápido, cae y vuelve). */
      estalla: function (x, y) { if (reduce) return; bT = performance.now(); bX = x; bY = y; anda(this); },
      pinta: function (t) {
        cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
        var sigue = false, R = op.radio, dur = op.dur || 900;
        var pb = bT ? (t - bT) / 1700 : 1; if (pb >= 1) bT = 0; else sigue = true;
        for (var i = 0; i < pts.length; i++) {
          var p = pts[i], k = acota(((t - t0) / dur - p.dl) / 0.65, 0, 1), e = 1 - Math.pow(1 - k, 3);
          if (k < 1) sigue = true;
          var bx = p.sx + (p.tx - p.sx) * e, by = p.sy + (p.ty - p.sy) * e;
          var dx = bx - mx, dy = by - my, dd = dx * dx + dy * dy, em = reduce ? 0 : Math.exp(-dd / (op.alcance * op.alcance));
          var gx = em * dx / (Math.sqrt(dd) + 1) * op.alcance * 0.7, gy = em * dy / (Math.sqrt(dd) + 1) * op.alcance * 0.7;
          p.ox += (gx - p.ox) * 0.18; p.oy += (gy - p.oy) * 0.18;
          if (Math.abs(p.ox) + Math.abs(p.oy) > 0.3) sigue = true;
          p.x = bx + p.ox; p.y = by + p.oy;
          if (bT) { // ronda 10: la misma curva que el cerebro; más fuerza cerca del clic, toda la «Qu» se abre
            var pp = acota((pb - 0.1 * p.q) / 0.9, 0, 1), kb = pp < 0.22 ? 1 - Math.pow(1 - pp / 0.22, 3) : 1 - suave((pp - 0.22) / 0.78);
            var ex = bx - bX, ey = by - bY, dl = Math.sqrt(ex * ex + ey * ey) + 6, fu = 0.45 + 0.55 * Math.exp(-dl * dl / 25600);
            var ux = ex / dl * 1.1 + Math.cos(p.an) * 0.9, uy = ey / dl * 1.1 + Math.sin(p.an) * 0.9 - 0.3, ul = Math.sqrt(ux * ux + uy * uy) || 1;
            var lejos = (36 + 150 * p.q) * fu * kb;
            p.x += ux / ul * lejos; p.y += uy / ul * lejos + 70 * pp * pp * kb;
          }
          var a = (0.25 + 0.75 * e) * (1 - 0.5 * Math.min(1, em * 1.4));
          cx.fillStyle = op.color(p.f, a);
          cx.beginPath(); cx.arc(p.x, p.y, R * (0.55 + 0.45 * e) * (1 + 0.4 * em), 0, 6.2832); cx.fill();
        }
        return sigue;
      }
    };
  }
  /** Posición x de cada carácter de un nodo de texto y su línea base, medidas en el DOM (respeta el tracking). */
  function geometria(el, cv) {
    var tn = el.firstChild, rc = cv.getBoundingClientRect(), xs = [], cs = getComputedStyle(el);
    var fuente = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    for (var i = 0; i < tn.length; i++) { var rg = document.createRange(); rg.setStart(tn, i); rg.setEnd(tn, i + 1); xs.push(rg.getBoundingClientRect().left - rc.left); }
    // si el CSS lo pone en mayúsculas, el lienzo dibuja lo que se VE (el DOM guarda el texto como está escrito)
    var tx = cs.textTransform === 'uppercase' ? tn.data.toUpperCase() : tn.data;
    var c = document.createElement('canvas').getContext('2d'); c.font = fuente;
    var m = c.measureText(tx), asc = m.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.97, des = m.fontBoundingBoxDescent || parseFloat(cs.fontSize) * 0.24;
    var re = el.getBoundingClientRect(), lh = re.height;
    var base = re.top - rc.top + (lh - (asc + des)) / 2 + asc;
    return { texto: tx, fuente: fuente, xs: xs, base: base };
  }
  var VERDE = function (f, a) { return 'rgba(' + Math.round(70 - 36 * f) + ',' + Math.round(255 - 44 * f) + ',' + Math.round(166 + 72 * f) + ',' + a.toFixed(3) + ')'; };

  /* ── pictograma de puntos: un trazo SVG (24×24) muestreado en rejilla; cada muestra vuela a su sitio.
     Lo usan el carrusel de herramientas y, en la ronda 4, la tarjeta de la oficina. ── */
  var cachePicto = {};
  function muestraPicto(d) {
    if (cachePicto[d]) return cachePicto[d];
    var o = document.createElement('canvas'); o.width = o.height = 96;
    var oc = o.getContext('2d'); oc.scale(4, 4); oc.lineWidth = 1.9; oc.lineCap = oc.lineJoin = 'round'; oc.strokeStyle = '#000'; oc.stroke(new Path2D(d));
    var dat = oc.getImageData(0, 0, 96, 96).data, pts = [];
    for (var y = 1.5; y < 96; y += 3) for (var x = 1.5; x < 96; x += 3) if (dat[(Math.floor(y) * 96 + Math.floor(x)) * 4 + 3] > 100) pts.push([x / 96, y / 96]);
    return (cachePicto[d] = pts);
  }
  function pictoDePuntos(cv, S, dpr) {
    var cx = cv.getContext('2d'), pts = [], t0 = 0, vivo = false;
    function pinta(t) {
      var k = acota((t - t0) / 800, 0, 1.3);
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, S, S);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i], q = acota((k - p.dl) / 0.75, 0, 1), e = 1 - Math.pow(1 - q, 3);
        p.x = p.sx + (p.tx - p.sx) * e; p.y = p.sy + (p.ty - p.sy) * e;
        cx.fillStyle = VERDE(p.tx / S, 0.3 + 0.7 * e);
        cx.beginPath(); cx.arc(p.x, p.y, (0.7 + 0.35 * e) * S / 52, 0, 6.2832); cx.fill();
      }
      return k < 1.3;
    }
    return {
      /** forma(d, inmediato, desdeNube): sin `desdeNube`, los puntos salen de donde estaba el anterior */
      forma: function (d, inmediato, desdeNube) {
        if (!window.Path2D) return;
        var dest = muestraPicto(d), viejos = desdeNube ? [] : pts;
        pts = dest.map(function (q, i) {
          var v = viejos.length ? viejos[i % viejos.length] : null;
          return { tx: q[0] * S, ty: q[1] * S, sx: v ? v.x : S / 2 + (Math.random() - 0.5) * S * 1.6, sy: v ? v.y : S / 2 + (Math.random() - 0.5) * S * 1.6, dl: Math.random() * 0.3, x: 0, y: 0 };
        });
        t0 = inmediato || reduce ? -1e9 : performance.now();
        if (t0 < 0) { pinta(0); return; }
        if (!vivo) { vivo = true; requestAnimationFrame(function bucle(t) { if (pinta(t)) requestAnimationFrame(bucle); else vivo = false; }); }
      }
    };
  }

  // el «Qu» del título grande, de puntos
  var quEl = document.getElementById('nombre-qu'), quCv = null, qu = null;
  if (quEl && quEl.firstChild) {
    quCv = document.createElement('canvas'); quCv.className = 'nombre-qu-cv'; quCv.setAttribute('aria-hidden', 'true');
    quEl.parentNode.appendChild(quCv);
    html.classList.add('qu-puntos');
    qu = textoDePuntos(quCv, { paso: 6, radio: 2.2, alcance: 70, dur: 1400, color: VERDE });
    var formaQu = function () { var g = geometria(quEl, quCv); qu.forma(g.texto, g.fuente, g.xs, g.base); };
    var arrancaQu = function () { if (document.fonts && document.fonts.ready) document.fonts.ready.then(formaQu); else formaQu(); };
    if (finoPuntero) quEl.parentNode.addEventListener('pointermove', function (e) { var r = quCv.getBoundingClientRect(); qu.raton(e.clientX - r.left, e.clientY - r.top); });
    if (finoPuntero) quEl.parentNode.addEventListener('pointerleave', function () { qu.raton(-1e4, -1e4); });
    window.addEventListener('resize', formaQu);
  }
  /* ── ② la figura: un lienzo fijo; su forma y su sitio los decide la sección que está en pantalla ─ */
  var fondoCv = document.getElementById('fondo');
  var fondo = null;
  /* ── ronda 8 (cerebro ligero; el fundador, 11-dic 11:40Z: «¿le va a pasar a la gente? ¿no habría que hacerlo
     menos pesado?»; «hazlo» en la tarjeta cerebro-ligero, 11:42Z). En su Chrome (RTX 2060) no se pintaba
     ningún holograma: la carga de la ronda 7 (75.000 puntos con bloom desde el primer fotograma) se quedaba en
     negro en vez de caer a la imagen. Ahora:
     · CALIDAD ADAPTATIVA: arranca en 25.000 puntos sin bloom; cada 2 s mira los fps y sube un escalón (40.000,
       60.000, bloom) solo si va sobrado, o baja uno si cae de 50 (y ya no vuelve a subir de ahí). Móvil: 20.000
       como tope y sin bloom. Un solo contexto WebGL en toda la página (el de #fondo).
     · RED DE SEGURIDAD: sin contexto, sombreador que no compila o programa que no enlaza, contexto perdido (se
       intenta restaurar), primer fotograma que no deja luz en 3 s o excepción en el bucle → el cerebro pasa a
       su imagen fija y los demás hologramas a su estado estático (el mismo que sin WebGL). Nunca negro.
     · DIAGNÓSTICO: con ?diag en la URL, una caja con el estado del contexto, la GPU, los puntos, los fps y el
       motivo del respaldo. ── */
  var MOVIL0 = movil();
  var NIVELES = MOVIL0 ? [{ n: 12000, b: 0 }, { n: 20000, b: 0 }]
    : [{ n: 15000, b: 0 }, { n: 25000, b: 0 }, { n: 40000, b: 0 }, { n: 60000, b: 0 }, { n: 60000, b: 1 }];
  var NIVEL0 = 1, TOPE = NIVELES[NIVELES.length - 1].n;
  var cal = { i: NIVEL0, techo: NIVELES.length - 1, nVis: NIVELES[NIVEL0].n, bVis: 0, t0: 0, prev: 0, frames: 0, lentos: 0, fps: 0, espera: 0 };
  var respaldo = { activo: false, motivo: '', historia: [] }, ctxEstado = 'sin crear', gpu = '', restauros = 0;
  var conDiag = /[?&]diag\b/.test(location.search);
  fondoCv.addEventListener('webglcontextcreationerror', function (e) { ctxEstado = 'no se pudo crear' + (e && e.statusMessage ? ' (' + e.statusMessage + ')' : ''); });
  function creaMotor() {
    // ronda 5: el motor nace SIN puntos; las formas se calculan cuando llega la imagen del cerebro (o su
    // respaldo), en `arrancaFondo`, más abajo. dprMax: 2 en escritorio, 1,5 en móvil (brief del 11-dic)
    var m = P.motor(fondoCv, {
      semilla: 11, dprMax: MOVIL0 ? 1.5 : 2,
      estados: [P.formas.cerebro, P.formas.cable, P.formas.oficina, P.formas.ia, P.formas.erp, P.formas.recibo],
      // ronda 10 (el fundador: «el cerebro se crea muy pronto en la pantalla de carga, tiene que ir completándose
      // poco a poco»): crece de abajo arriba —base de anillos, tronco, corteza—, algo de atrás hacia delante y con
      // un poco de desorden (antes, solo de atrás hacia delante: casi todo llegaba a la vez)
      umbral: function (i, x, y, z, rnd) { return acota((y + 1.05) / 2.1, 0, 1) * 0.62 + acota((z / 1.1 + 1) / 2, 0, 1) * 0.16 + rnd() * 0.2; }
    });
    m.puntos(cal.nVis);
    gpu = m.renderer(); ctxEstado = 'ok';
    return m;
  }
  var motivoInicial = '';
  try { if (P) fondo = creaMotor(); else motivoInicial = 'sin el motor de partículas'; }
  catch (e) {
    fondo = null; motivoInicial = String(e && e.message || e).slice(0, 160);
    if (ctxEstado === 'sin crear') ctxEstado = /^sin contexto/.test(motivoInicial) ? 'sin WebGL' : 'creado, pero el motor no arrancó';
  }
  /* ronda 6: el cerebro es la imagen del fundador (ref-obj4). Sin WebGL, la imagen queda quieta en el hero:
     es el respaldo estático, decorativo (alt vacío: no añade texto) */
  var IMG_URL = MOVIL0 ? 'cerebro-640.webp' : 'cerebro-1120.webp';
  var heroEl = document.getElementById('hero'), fija = null, etqEl = document.getElementById('etiquetas');
  function ponFija() {
    if (!heroEl || fija) return;
    fija = new Image(); fija.src = IMG_URL; fija.alt = ''; fija.className = 'cerebro-fijo';
    fija.setAttribute('aria-hidden', 'true'); fija.decoding = 'async';
    heroEl.insertBefore(fija, heroEl.firstChild); heroEl.classList.add('sin-lienzo');
  }
  /** Ronda 8: la red de seguridad. El lienzo se aparta (se quita si no hay vuelta; se oculta si el contexto se
   *  puede restaurar), el cerebro pasa a su imagen fija, las etiquetas de la oficina se esconden y, si la
   *  intro estaba en marcha, se cierra: su negro no se queda nunca solo. */
  function aRespaldo(motivo, puedeVolver) {
    respaldo.historia.push(motivo);
    if (respaldo.activo) return;
    respaldo.activo = true; respaldo.motivo = motivo; fondo = null; boom = null;
    if (puedeVolver) { fondoCv.hidden = true; if (etqEl) etqEl.hidden = true; }
    else { try { fondoCv.remove(); } catch (e) {} if (etqEl) { etqEl.remove(); etqEl = null; } } // como sin WebGL desde la ronda 6
    html.classList.remove('sobre-fig');
    ponFija();
    if (intro.activa) cierraIntro();
    pintaDiag();
  }
  function delRespaldo() {
    respaldo.activo = false; respaldo.motivo = '';
    fondoCv.hidden = false; if (etqEl) etqEl.hidden = false;
    if (fija) { fija.remove(); fija = null; }
    if (heroEl) heroEl.classList.remove('sin-lienzo');
  }
  /** Ronda 6: la imagen llega DESPUÉS del primer pintado, y de ella salen las partículas. Si tarda más de
   *  1,6 s, la figura arranca con el cerebro calculado de la ronda 4 y, si la imagen llega después, cambia a
   *  ella sin cortar. Ronda 8: se calculan para el TOPE del nivel (60.000 en escritorio, 20.000 en móvil) y
   *  se pintan los del nivel en curso. */
  var fondoListo = false, alArrancar = [], imgLista = null, ultRes = null;
  function ponImagen(res) {
    ultRes = res;
    try { fondo.genera(res.n); imgLista = fondo.imagen(res.el, res.med) ? res : null; } catch (e) { imgLista = null; }
  }
  function arrancaFondo(res) {
    if (!fondo) return;
    if (fondoListo) { // llegó la imagen después del respaldo
      if (res) { ponImagen(res); if (reduce) pintaFondo(0); }
      return;
    }
    fondoListo = true;
    try { if (res) ponImagen(res); else fondo.genera(MOVIL0 ? 7000 : 16000); }
    catch (e) { aRespaldo('no se pudieron calcular las formas: ' + String(e && e.message || e).slice(0, 120)); return; }
    armaVigia();
    alArrancar.forEach(function (f) { f(); });
  }
  if (fondo) {
    requestAnimationFrame(function () {
      setTimeout(function () { P.cargaImagen(IMG_URL, TOPE).then(arrancaFondo); }, 0);
    });
    setTimeout(function () { arrancaFondo(false); }, 1600);
  }

  /* el vigía del primer fotograma: desde que hay puntos, en 3 s de pestaña visible tiene que haber un
     fotograma que deje luz en el lienzo (se lee el lienzo como mucho cada 250 ms, solo hasta el primer sí) */
  var vigia = { ok: false, desde: 0, ultPrueba: -1e9, tm: 0 };
  function armaVigia() {
    vigia.ok = false; vigia.desde = performance.now(); vigia.ultPrueba = -1e9;
    clearTimeout(vigia.tm); vigia.tm = setTimeout(revisaVigia, 3050);
  }
  function revisaVigia() {
    if (vigia.ok || !fondo || respaldo.activo || document.hidden) return; // oculta: se re-arma al volver
    var falta = 3000 - (performance.now() - vigia.desde);
    if (falta > 0) { vigia.tm = setTimeout(revisaVigia, falta + 50); return; }
    aRespaldo('el primer fotograma no llegó en 3 s', false);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && fondo && fondoListo && !vigia.ok) armaVigia(); });
  function pruebaLuz() {
    if (vigia.ok || !fondoListo) return;
    var ahora = performance.now();
    if (ahora - vigia.ultPrueba < 250) return;
    vigia.ultPrueba = ahora;
    if (fondo.hayLuz()) { vigia.ok = true; clearTimeout(vigia.tm); }
  }

  /* ronda 9: la sonda de FORMA. El 11-dic el Chrome del fundador pintaba a 60 fps, con «primer fotograma con
     luz», y en pantalla no había cerebro (medido: los puntos dejaban alfa 0 y, con el perfil de color del
     monitor, el navegador tiraba esa luz). Ver la luz no basta: hay que ver que tiene alfa y que cae donde va
     el cerebro. Se mide con el cerebro solo en pantalla (hero, sin intro ni explosión), una vez por nivel de
     calidad ya asentado; si sale mal, el cerebro pasa a su imagen, como cualquier otro fallo de la ronda 8. */
  var forma = { nivel: -1, txt: 'sin medir aún', hechas: 0 };
  function cajaCerebro() {
    // la figura en la escena: la imagen (su semiancho y semialto) o el cerebro calculado con su base de anillos
    var mx = imgLista ? imgLista.med[0] : 1.0, y0 = imgLista ? -imgLista.med[1] : -1.15, y1 = imgLista ? imgLista.med[1] : 0.85;
    var x0 = 1e9, x1 = -1e9, ya = 1e9, yb = -1e9;
    [-mx, mx].forEach(function (x) { [y0, y1].forEach(function (y) { [-1.1, 1.1].forEach(function (z) {
      var q = fondo.proyecta(x, y, z); if (!q) return;
      x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); ya = Math.min(ya, q[1]); yb = Math.max(yb, q[1]);
    }); }); });
    if (!(x1 > x0 && yb > ya)) return null;
    var hx = (x1 - x0) * 0.12, hy = (yb - ya) * 0.12; // margen: la estela del ratón y el halo apartan algo
    return [Math.max(0, x0 - hx), Math.max(0, ya - hy), Math.min(innerWidth, x1 + hx), Math.min(innerHeight, yb + hy)];
  }
  function pruebaForma(t, u) {
    if (!vigia.ok || reduce || intro.activa || boom || forma.hechas >= 8 || forma.nivel === cal.i) return;
    if (u.w[0] < 0.999 || (intro.sale && t - intro.sale < 1600) || t < cal.espera + 600) return;
    var caja = cajaCerebro(); if (!caja) return;
    var r = fondo.forma(caja);
    forma.nivel = cal.i; forma.hechas++;
    var pP = r.muestra ? r.dentroP / r.muestra : 0, pV = r.luz ? r.visibles / r.luz : 0, pL = r.visibles ? r.dentroL / r.visibles : 0;
    forma.txt = (pP * 100).toFixed(0) + '% de ' + r.muestra + ' puntos en la caja · NaN ' + r.nan +
      ' · luz ' + r.luz + ' px, con alfa ' + (pV * 100).toFixed(0) + '%, en la caja ' + (pL * 100).toFixed(0) + '% (nivel ' + (cal.i + 1) + ')';
    var mal = r.nan > 0 ? 'posiciones con NaN' : pP < 0.5 ? 'menos de la mitad de los puntos en su caja'
      : r.luz < 50 ? 'sin luz en el lienzo' : pV < 0.5 ? 'luz sin alfa (el navegador la tira)' : pL < 0.5 ? 'la luz cae fuera de la caja del cerebro' : '';
    if (mal) aRespaldo('la forma salió mal: ' + mal + ' (' + forma.txt + ')', false);
  }

  /* contexto perdido: se aparta el lienzo y se intenta restaurar (como mucho 2 veces), un escalón por debajo
     del que se perdió y sin volver a subir de ahí */
  fondoCv.addEventListener('webglcontextlost', function (e) {
    e.preventDefault(); // sin esto el navegador no lo devuelve nunca
    ctxEstado = 'perdido';
    cal.techo = Math.max(0, cal.i - 1);
    aRespaldo('contexto WebGL perdido', true);
  }, false);
  fondoCv.addEventListener('webglcontextrestored', function () {
    ctxEstado = 'restaurado';
    if (++restauros > 2) { aRespaldo('contexto restaurado, pero ya se perdió 3 veces: se queda la imagen', true); return; }
    try {
      var m = creaMotor(); ctxEstado = 'restaurado (' + restauros + ')';
      fondo = m; fondo.tam();
      if (ultRes) ponImagen(ultRes); else fondo.genera(MOVIL0 ? 7000 : 16000);
      ponNivel(Math.min(NIVEL0, cal.techo), performance.now()); cal.nVis = NIVELES[cal.i].n; cal.bVis = 0; fondo.puntos(cal.nVis);
      delRespaldo();
      armaVigia();
      if (reduce) pintaFondo(0); else arrancaMarco();
    } catch (err) { fondo = null; respaldo.activo = false; aRespaldo('no se pudo restaurar: ' + String(err && err.message || err).slice(0, 120), false); }
    pintaDiag();
  }, false);

  /** Calidad: pasa al nivel i y empieza otra ventana de medida tras la rampa (0,7 s). */
  function ponNivel(i, t) {
    cal.i = acota(i, 0, NIVELES.length - 1);
    cal.t0 = 0; cal.espera = t + 700;
  }
  function mideCalidad(t) {
    if (!fondo || !fondoListo || reduce) return;
    if (document.hidden || t < cal.espera) { cal.t0 = 0; return; }
    if (!cal.t0) { cal.t0 = cal.prev = t; cal.frames = 0; cal.lentos = 0; return; }
    var dt = t - cal.prev; cal.prev = t;
    if (dt > 250) { cal.t0 = cal.prev = t; cal.frames = 0; cal.lentos = 0; return; } // pestaña dormida o tarea larga: otra ventana
    cal.frames++; if (dt > 25) cal.lentos++;
    if (t - cal.t0 < 2000) return;
    cal.fps = cal.frames * 1000 / (t - cal.t0);
    if (cal.fps < 50 && cal.i > 0) { cal.techo = cal.i - 1; ponNivel(cal.i - 1, t); }
    else if (cal.fps >= 57 && cal.lentos <= 2 && cal.i < cal.techo) ponNivel(cal.i + 1, t);
    else { cal.t0 = cal.prev = t; cal.frames = 0; cal.lentos = 0; }
  }
  /** Lo que se pinta va hacia el nivel en curso en ~0,5 s (al subir, los puntos nuevos entran; el bloom, igual). */
  function rampaCalidad(dt) {
    var nv = NIVELES[cal.i], k = reduce ? 1 : Math.min(1, dt * 5);
    cal.nVis += (nv.n - cal.nVis) * k; if (Math.abs(nv.n - cal.nVis) < 50) cal.nVis = nv.n;
    cal.bVis += (nv.b - cal.bVis) * k; if (cal.bVis < 0.01) cal.bVis = 0;
    fondo.puntos(cal.nVis);
    if (!nv.b && !cal.bVis) fondo.sueltaBloom();
  }

  /* la caja de diagnóstico (?diag): para que el fundador mande una foto y se sepa qué le pasa */
  var diagEl = null, diagTm = 0;
  function pintaDiag() {
    if (!conDiag) return;
    if (!diagEl) {
      diagEl = document.createElement('pre'); diagEl.id = 'diag'; diagEl.setAttribute('aria-hidden', 'true');
      diagEl.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9999;margin:0;max-width:calc(100vw - 16px);padding:8px 10px;border-radius:6px;background:rgba(0,0,0,.82);color:#b8f5d8;font:11px/1.45 ui-monospace,Consolas,monospace;white-space:pre-wrap;word-break:break-word;pointer-events:none';
      document.body.appendChild(diagEl);
    }
    var nv = NIVELES[cal.i], nd = fondo ? fondo.dibujados() : 0, ng = fondo ? fondo.cuantas() : 0;
    var vivo = fondo && fondo.perdido() ? 'perdido' : ctxEstado;
    diagEl.textContent = [
      'contexto: ' + vivo,
      'renderer: ' + (gpu || '—'),
      'puntos: ' + nd + ' de ' + ng + ' calculados · nivel ' + (cal.i + 1) + '/' + NIVELES.length + ' (techo ' + (cal.techo + 1) + ')',
      'bloom: ' + (nv.b ? (fondo && fondo.conBloom() ? 'sí' : (fondo && fondo.bloomFallo() ? 'falló: ' + fondo.bloomFallo() : 'entrando')) : 'no'),
      'fps: ' + (respaldo.activo ? '— (sin lienzo)' : reduce ? 'quieto (movimiento reducido)' : (cal.fps ? cal.fps.toFixed(1) : 'midiendo…')),
      'primer fotograma: ' + (vigia.ok ? 'con luz' : (fondoListo ? 'esperando' : 'sin puntos aún')),
      'forma: ' + (forma ? forma.txt : 'sin medir aún'),
      'lienzo: ' + innerWidth + '×' + innerHeight + ' · dpr ' + (devicePixelRatio || 1),
      'respaldo: ' + (respaldo.activo ? respaldo.motivo : (respaldo.historia.length ? 'no (antes: ' + respaldo.historia.join(' · ') + ')' : 'no'))
    ].join('\n');
  }
  if (conDiag) diagTm = setInterval(pintaDiag, 500);

  // pose de cada sección: forma (e), centro (cx, cy) y escala en escritorio [d] y en móvil [m], brillo (a),
  // inclinación (rx), giro base (ry), giro continuo (spin) y si está formada (b = 2) o suelta en nube (b = 0)
  var POSES = {
    // ronda 4: la cámara, un poco por encima (rx > 0), para que la base de anillos se vea abierta (F2)
    // ronda 5: de PERFIL (el frente a la izquierda, como la referencia ref-obj4), sin giro continuo: oscila
    // ±8° en 13 s (osc) y flota un 1,5 % (flota); la cámara, apenas por encima
    // y detrás del título, más tenue (0,62): con la superficie oscura y los surcos encendidos competía con el texto
    hero:     { e: 0, d: [0, 0.08, 0.95, 0.62], m: [0, 0.17, 0.6, 0.55], rx: 0.12, ry: -1.5708, spin: 0, osc: 0.14, flota: 1, b: 2 },
    enfoque:  { e: 0, d: [0.55, 0.25, 0.6, 0.8], m: [0.35, 0.44, 0.42, 0.3], rx: 0.12, ry: -1.5708, spin: 0, osc: 0.14, flota: 1, b: 2 },
    metodo:   { e: 1, d: [-0.5, -0.53, 0.38, 1], m: [0.78, 0, 0.5, 0.35], rx: -0.12, ry: 0, spin: 0.32, b: 2 },
    // ronda 10: ai = brillo del cerebro de puntos cuando va dentro de la forma (en el hero es el mismo de la pose).
    // Va más denso que en el hero (más puntos en menos sitio): se baja para que luzca como el del principio
    oficina:  { e: 2, d: [0.34, -0.02, 0.66, 1.18], m: [0, 0.02, 0.3, 1.05], rx: 0.62, ry: 0.3, spin: 0.035, b: 2, ai: 0.42 },
    // ronda 4: la IA propia es un cerebro de perfil que se construye por capas (P.IA_RY lo pone de perfil)
    ia:       { e: 3, d: [-0.5, 0.04, 0.56, 1.05], m: [0, 0.34, 0.36, 0.6], rx: 0.16, ry: P ? P.IA_RY : 1.25, spin: 0, flota: 1, b: 2, ai: 0.5 },
    erp:      { e: 4, d: [0.52, 0.02, 0.6, 0.95], m: [0, 0.5, 0.3, 0.35], rx: -0.1, ry: -0.42, spin: 0, b: 2 },
    nube:     { e: 4, d: [0, 0, 0.9, 0.38], m: [0, 0, 0.9, 0.3], rx: -0.2, ry: 0, spin: 0.03, b: 0 },
    // ronda 10: el recibo, más tenue (sus puntos caen en una trama y se apilan: era lo más quemado de la página)
    recibo:   { e: 5, d: [0.08, 0.3, 0.34, 0.5], m: [0.6, 0.62, 0.26, 0.55], rx: -0.06, ry: 0.5, spin: 0, b: 2 }
  };
  var anclas = Array.prototype.slice.call(document.querySelectorAll('[data-pose]'));
  /** Qué poses pesan ahora: la de la sección que cruza el centro de la pantalla y, cerca de un borde, la vecina. */
  function mezcla() {
    var v = innerHeight * 0.5, B = innerHeight * 0.3, n = anclas.length, cur = 0, tops = [];
    for (var i = 0; i < n; i++) { tops.push(anclas[i].getBoundingClientRect().top); if (tops[i] <= v) cur = i; }
    var res = [[cur, 1]];
    if (reduce) return res;
    var dA = v - tops[cur];
    if (cur > 0 && dA < B) { var f = suave(0.5 + dA / (2 * B)); res = [[cur, f], [cur - 1, 1 - f]]; }
    else if (cur < n - 1) { var dN = tops[cur + 1] - v; if (dN < B) { var g = suave(0.5 + dN / (2 * B)); res = [[cur, g], [cur + 1, 1 - g]]; } }
    return res;
  }
  var raton = { x: 0, y: 0, ax: 0, ay: 0 };
  // la estela del ratón (coordenadas de la figura: -1..1); cada punto se apaga en ~1 s y la figura se rehace
  // ronda 7: la quinta entrada (12-14) es el cursor vivo: mientras está encima, el cerebro se deshace a su
  // alrededor; al irse (o salir de la ventana) su fuerza baja y los puntos vuelven a su sitio
  var estela = new Float32Array(15), estelaK = 0, ultEstela = { x: 9, y: 9, t: 0 }, cursorDentro = 0;
  document.addEventListener('pointerleave', function () { cursorDentro = 0; });
  window.addEventListener('blur', function () { cursorDentro = 0; });
  window.addEventListener('pointermove', function (e) {
    raton.x = e.clientX / innerWidth - 0.5; raton.y = e.clientY / innerHeight - 0.5;
    if (reduce || !finoPuntero) return;
    var nx = e.clientX / innerWidth * 2 - 1, ny = 1 - e.clientY / innerHeight * 2, ahora = performance.now();
    estela[12] = nx; estela[13] = ny; cursorDentro = 1;
    if (Math.abs(nx - ultEstela.x) + Math.abs(ny - ultEstela.y) > 0.05 || ahora - ultEstela.t > 140) {
      estela[estelaK * 3] = nx; estela[estelaK * 3 + 1] = ny; estela[estelaK * 3 + 2] = 1;
      estelaK = (estelaK + 1) % 4; ultEstela = { x: nx, y: ny, t: ahora };
    }
  }, { passive: true });

  // ronda 4 (punto 1, diagnosticado): en la ronda 3 el recibo de puntos iba EXACTAMENTE debajo del papel y el
  // papel lo tapaba entero. Ahora es su copia holográfica: sale de detrás, desplazada y girada, y se ve.
  function poseRecibo(q) {
    var el = document.getElementById('impresora'), r = el && el.getBoundingClientRect();
    if (!r || !r.height) return q;
    // ronda 10 (el fundador: «la colocación no me mola, se queda ahí detrás»): en escritorio, si cabe, la copia
    // holográfica va A LA DERECHA del papel, entera y sin nada encima, girada hacia él (como si la impresora la
    // proyectara a su lado), al 82 % de su alto y alineada con él. Si no cabe, como antes
    var alto0 = r.height - 18, hp = alto0 * 0.82, anchoH = hp * 0.5, xD = r.right + 34 + anchoH / 2;
    if (innerWidth >= 900 && xD + anchoH / 2 + 16 <= innerWidth) {
      return [2 * xD / innerWidth - 1, 1 - 2 * (r.top + 18 + alto0 * 0.5) / innerHeight, hp / (0.7 * innerHeight), q[3]];
    }
    // escritorio: asoma por la izquierda del papel; móvil (el papel ocupa casi todo el ancho): detrás, más
    // grande, y lo enmarca por los cuatro lados
    var ancho = innerWidth >= 900, alto = r.height - 18;
    var x = r.left + r.width * (ancho ? 0.02 : 0.5), y = r.top + 18 + alto * (ancho ? 0.44 : 0.5);
    return [2 * x / innerWidth - 1, 1 - 2 * y / innerHeight, (ancho ? 0.86 : 1.32) * alto / (0.752 * innerHeight), q[3]];
  }
  var intro = { activa: false, t0: 0, dur: 2900, build: 2 };
  var giro = 0, tPrev = 0, iaP = 1, okIA = 0, ultU = null, boom = null, estado = { oficina: 0, sel: -1, lit: 0, litW: 0 };
  /** Ronda 8: una excepción en el bucle ya no deja el lienzo en negro: el cerebro pasa a su imagen. */
  function pintaFondo(t) {
    if (!fondo) return;
    try { pintaFondoYa(t); } catch (e) { aRespaldo('excepción en el bucle: ' + String(e && e.message || e).slice(0, 140), false); }
  }
  function pintaFondoYa(t) {
    var dt = tPrev ? Math.min(0.05, (t - tPrev) / 1000) : 0; tPrev = t;
    rampaCalidad(dt);
    var w = [0, 0, 0, 0, 0, 0], m = movil(), a = 0, esc = 0, cy = 0, cx = 0, rx = 0, ry = 0, spin = 0, b = 0, ofi = 0, met = 0, capa = 0, ai = 0;
    var mz = intro.activa ? [[0, 1]] : mezcla();
    // el giro acumulado solo cuenta en las formas que giran; las planas (ERP, recibo) miran siempre de frente
    var giroM = ((giro % 6.2832) + 9.4248) % 6.2832 - 3.1416;
    mz.forEach(function (par) {
      var nombre = intro.activa ? 'hero' : anclas[par[0]].getAttribute('data-pose'), p = POSES[nombre] || POSES.nube, k = par[1], q = m ? p.m : p.d;
      if (nombre === 'recibo') q = poseRecibo(q);
      var crece = nombre === 'ia' ? iaP : 1;
      // la oscilación pasa por el perfil puro hacia los 3 s (el final de la intro)
      var osc = reduce || !p.osc ? 0 : p.osc * Math.sin((t / 1000 - 3) * 6.2832 / 13);
      var flo = reduce || !p.flota ? 0 : 0.015 * q[2] * Math.sin(t / 1000 * 6.2832 / 9);
      // ronda 7: el cerebro de puntos sale de la imagen mirándola de frente, y GIRA de verdad: ±12° en 12 s
      // (el fundador, tarjeta mira-cerebro-r6: «un modelo 3d como antes»), con un cabeceo de ±2,5° en 16 s
      var deFrente = imgLista && p.e === 0;
      var oscI = reduce ? 0 : 0.21 * Math.sin((t / 1000 - 3) * 6.2832 / 12), cab = reduce ? 0 : 0.045 * Math.sin(t / 1000 * 6.2832 / 16);
      var rxP = deFrente ? cab : p.rx, ryP = deFrente ? oscI : p.ry + osc;
      w[p.e] += k; cx += k * q[0]; cy += k * (q[1] + flo); esc += k * q[2] * (0.6 + 0.4 * crece); a += k * q[3] * (0.6 + 0.4 * crece); rx += k * rxP; ry += k * (ryP + (p.spin ? giroM : 0)); spin += k * p.spin;
      ai += k * (p.ai != null ? p.ai : q[3]) * (0.6 + 0.4 * crece);
      b += k * (nombre === 'ia' ? 0.2 + 0.96 * crece : p.b);
      if (nombre === 'oficina') ofi += k;
      if (nombre === 'metodo') met += k;
      if (nombre === 'ia') capa += k;
    });
    // ronda 5: en la intro el cerebro es el protagonista: brillo entero; al cerrarse vuelve en 0,9 s al
    // brillo del hero, sin salto
    var fI = intro.activa ? 1 : (intro.sale ? 1 - suave((t - intro.sale) / 900) : 0);
    if (fI > 0) { a += (1 - a) * fI; ai += (1 - ai) * fI; }
    // ronda 6: la imagen, entera a lo ancho (en móvil y tableta vertical mandaba el ancho, y se salía)
    var kI = imgLista ? w[0] : 0;
    if (kI > 0) {
      var escMax = 1.88 * (innerWidth / innerHeight) / (imgLista.med[0] * 2 * (3 / 4.2) * 0.9);
      if (esc > escMax) esc += (escMax - esc) * kI;
    }
    okIA += ((iaP >= 0.999 ? 1 : 0) - okIA) * (reduce ? 1 : Math.min(1, dt * 3));
    var bm = null;
    // ronda 5: la explosión dura 1,7 s (antes 2,8): se abre poco y vuelve antes
    // ronda 10: bm[3] = radio de la zona que estalla (0 = toda la figura)
    if (boom) { var pb = (t - boom.t0) / 1700; if (pb >= 1 || reduce) boom = null; else bm = [boom.x, boom.y, pb, boom.r]; }
    // ronda 6: al estallar, la imagen se funde hacia sus puntos en 0,1 s y vuelve en los últimos 0,37 s, cuando
    // ya se han recompuesto; mientras, la nube gira un poco (es 3D de verdad: cada punto tiene su profundidad).
    // Ronda 10: si solo estalla una zona, el resto no gira
    var verImg = kI, giroB = 0;
    if (bm && kI > 0 && !bm[3]) {
      verImg *= 1 - (bm[2] < 0.06 ? bm[2] / 0.06 : (bm[2] > 0.78 ? Math.max(0, (1 - bm[2]) / 0.22) : 1));
      giroB = 0.45 * Math.sin(Math.PI * bm[2]) * kI;
    }
    // y en la intro aparece cuando los puntos ya están casi en su sitio
    var bAct = intro.activa ? intro.build : b;
    verImg *= acota((bAct - 0.85) / 0.3, 0, 1);
    // al cerrarse la intro el lienzo sigue 0,9 s por ENCIMA de la página: la imagen taparía el título, así que
    // cede a sus puntos (más sueltos) y vuelve cuando el lienzo ya está detrás
    if (intro.sale && t - intro.sale < 1500) verImg *= t - intro.sale < 900 ? 1 - suave((t - intro.sale) / 300) : suave((t - intro.sale - 900) / 600);
    // ronda 7 (el fundador: «no esto que se nota una imagen plana»): en reposo la imagen YA NO SE VE; solo
    // con movimiento reducido (cerebro quieto) sigue siendo la figura, como respaldo
    if (!reduce) verImg = 0;
    if (!reduce) giro += dt * spin;
    raton.ax += (raton.x - raton.ax) * 0.05; raton.ay += (raton.y - raton.ay) * 0.05;
    for (var k = 0; k < 4; k++) estela[k * 3 + 2] = reduce ? 0 : Math.max(0, estela[k * 3 + 2] - dt * 1.05);
    // el cursor vivo pesa solo sobre el cerebro (las demás formas siguen con la estela) y entra/sale en ~0,25 s
    estela[14] += ((reduce || !finoPuntero ? 0 : cursorDentro * w[0]) - estela[14]) * Math.min(1, dt * 6);
    var u = {
      w: w, t: t / 1000, build: intro.activa ? intro.build : b, alpha: a, esc: esc, cy: cy, cx: cx,
      deriva: reduce ? 0 : 0.012 + 0.02 * (1 - ofi), sz: m ? 1 : 1.05,
      // el ratón gira la figura; ronda 7: también el cerebro de puntos, algo menos (±4°), que ya gira solo
      rotY: ry + giroB + (reduce ? 0 : raton.ax * (0.4 - 0.25 * kI)), rotX: rx + (reduce ? 0 : raton.ay * (0.14 - 0.06 * kI)),
      estela: estela, radio: m ? 0.2 : 0.15,
      sel: estado.sel, selW: ofi, lit: estado.lit, litW: met,
      capa: capa, ok: okIA, boom: bm, pulso: reduce ? 0 : 1,
      // ronda 6: cuánto se ve la imagen, y su respiración de brillo (±8 % en 5 s; quieta sin movimiento)
      img: verImg, respira: reduce ? 1 : 1 + 0.08 * Math.sin(t / 1000 * 6.2832 / 5),
      // ronda 7: el resplandor (0,3-0,7 del brief): fuerte en la intro, suave detrás del título; quieto, sin él
      // ronda 8: y solo si la calidad adaptativa lo ha encendido (cal.bVis entra y sale en ~0,5 s)
      // ronda 10: casi solo en el cerebro del principio; en las demás formas, a un cuarto (las quemaba)
      bloom: reduce ? 0 : (0.35 + 0.3 * fI) * cal.bVis * (0.25 + 0.75 * w[0]),
      // ronda 10 (el fundador: «sale muy saturado, muy iluminado», 2.º, 3.º y último apartado): las formas que no
      // son el cerebro se diseñaron con 16.000 puntos (7.000-9.000 en móvil) y la calidad adaptativa sube a
      // 60.000: se compensa el brillo de cada punto con los que se pintan
      // (a la potencia 0,8: con más puntos la figura se lee más fina y aguanta algo más de luz)
      otra: Math.min(1, Math.pow((MOVIL0 ? 9000 : 16000) / Math.max(1, fondo.dibujados()), 0.8)),
      // ronda 10: el cerebro de puntos dentro de la oficina y de la IA propia, con su brillo y de cara: el mismo
      // giro que el del principio (±12° en 12 s, cabeceo ±2,5° en 16 s, el ratón ±4°)
      alphaI: ai,
      rb: reduce ? [0, 0] : [0.21 * Math.sin((t / 1000 - 3) * 6.2832 / 12) + raton.ax * 0.15, 0.045 * Math.sin(t / 1000 * 6.2832 / 16) + raton.ay * 0.08],
      // ronda 10: en la intro, los puntos que llegan a su sitio destellan
      llega: intro.activa && !reduce ? 1 : 0
    };
    fondo.pinta(u); ultU = u;
    pruebaLuz();
    pruebaForma(t, u);
    if (!fondo) return; // la sonda lo mandó a la imagen
    estado.oficina = ofi;
    colocaEtiquetas(ofi);
  }

  /* ── ① la intro: negro, el cerebro se completa; se salta con el botón, Escape o a los 4 s ──── */
  var introEl = document.getElementById('intro'), introUi = document.getElementById('intro-ui');
  var avance = document.getElementById('intro-avance');
  function cierraIntro() {
    if (!intro.activa) return;
    intro.activa = false; intro.build = 2; intro.sale = performance.now();
    introEl.classList.add('fuera'); introUi.classList.add('fuera');
    document.body.classList.remove('intro-on');
    setTimeout(function () { fondoCv.classList.remove('arriba'); introEl.hidden = true; introUi.hidden = true; }, 900);
    cuentaCifras();
    if (arrancaQu) arrancaQu();
  }
  if (fondo && !reduce && !location.hash) {
    intro.activa = true; intro.build = 0; intro.t0 = performance.now();
    introEl.hidden = false; introUi.hidden = false;
    fondoCv.classList.add('arriba'); document.body.classList.add('intro-on');
    document.getElementById('intro-saltar').addEventListener('click', cierraIntro);
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape') cierraIntro(); });
    // ronda 5: el cerebro se empieza a construir cuando hay puntos (llega la imagen o, a los 1,6 s, el
    // respaldo); la cuenta de la intro y su salida de emergencia arrancan entonces
    // ronda 10 (el fundador: «se crea muy pronto… tiene que ir completándose poco a poco»): 5,2 s (antes 2,6 s con
    // salida rápida: a 1 s ya estaba casi entero) y a ritmo parejo; la salida de emergencia, con ellos
    intro.dur = 5200;
    alArrancar.push(function () { intro.t0 = performance.now(); setTimeout(cierraIntro, intro.dur + 1800); });
  }
  alArrancar.push(function () { if (reduce) pintaFondo(0); });

  /* bucle único de animación (sin movimiento reducido). Ronda 8: mide la calidad y, sin lienzo (respaldo), se
     para; si el contexto vuelve, `arrancaMarco` lo pone otra vez en marcha */
  var marcoVivo = false;
  function arrancaMarco() { if (!marcoVivo && !reduce) { marcoVivo = true; requestAnimationFrame(marco); } }
  function marco(t) {
    if (!fondo && !intro.activa) { marcoVivo = false; return; }
    if (intro.activa) {
      var p = fondoListo ? acota((t - intro.t0) / intro.dur, 0, 1) : 0;
      // ronda 10: casi lineal, suave en los extremos (antes 1 − (1 − p)³: casi todo llegaba en el primer tercio)
      intro.build = 1.16 * (0.55 * p + 0.45 * suave(p));
      avance.style.width = (p * 100).toFixed(2) + '%';
      if (p >= 1 && !intro.cerrando) { intro.cerrando = true; setTimeout(cierraIntro, 450); }
    }
    if (!document.hidden) { pintaFondo(t); mideCalidad(t); }
    requestAnimationFrame(marco);
  }
  function tamFondo() { if (fondo) { fondo.tam(); if (reduce) pintaFondo(0); } }

  /* ── revelado suave de las secciones (sólo con movimiento) ───────────────────────────────── */
  if (!reduce && 'IntersectionObserver' in window) {
    var ioRev = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('dentro'); ioRev.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.sec > *:not(.metodo-cab):not(.cable), .metodo-cab > *, .base-txt > *').forEach(function (el) { el.classList.add('revela'); ioRev.observe(el); });
  }

  /* ── las cifras: cuentan hasta su valor medido al aparecer, como un holograma que se enfoca (ronda 4,
     punto 2): suben de 0 a su valor con brillo, desdoble de color y barrido, y al llegar se asientan en
     blanco. Solo animación: el valor final es el que ya está en el HTML (data-fin). ──────────────────── */
  /* Ronda 10 (el fundador: «las cifras también suben muy rápido, que suban más poco a poco, y pones otro efecto
     más siguiendo el rollo de los puntos»): cuentan en 4,2 s (antes 1,9 s, con casi todo en el primer medio
     segundo) y, mientras cuentan, cada cifra se DIBUJA EN PUNTOS como la «Qu» del nombre: el número que toca, en
     rejilla de puntos verdes que tiemblan y se asientan; al llegar, los puntos se apagan y queda la cifra en blanco.
     El texto del <b> es el de siempre en cada instante (los lectores de pantalla leen el número); los puntos van en
     un lienzo decorativo (aria-hidden). Con movimiento reducido, nada de esto: la cifra quieta. */
  var cifrasHechas = false;
  function cuentaCifras() {
    if (cifrasHechas || reduce) return; cifrasHechas = true;
    var bs = Array.prototype.slice.call(document.querySelectorAll('.cifras b[data-fin]')), t0 = performance.now(), DUR = 4200, RETRASO = 280, ASIENTA = 700;
    var cdpr = Math.min(devicePixelRatio || 1, 2), PASO = 2.2;
    var lz = bs.map(function (b, k) {
      b.style.minWidth = b.getAttribute('data-fin').length * 0.62 + 'em'; // las cifras son tabulares: el ancho no baila
      b.style.animationDelay = (k * RETRASO) + 'ms';
      b.textContent = '0'; b.classList.add('holo', 'en-puntos');
      var cv = document.createElement('canvas'); cv.className = 'cifra-cv'; cv.setAttribute('aria-hidden', 'true');
      b.parentNode.insertBefore(cv, b.nextSibling);
      return { b: b, cv: cv, cx: cv.getContext('2d'), of: document.createElement('canvas'), fin: false };
    });
    function dibuja(z, texto, e, t, apaga) {
      var b = z.b, li = b.parentNode, rb = b.getBoundingClientRect(), rl = li.getBoundingClientRect(), M = 10;
      var W = Math.ceil(rb.width + 2 * M), H = Math.ceil(rb.height + 2 * M);
      z.cv.style.left = (rb.left - rl.left - M) + 'px'; z.cv.style.top = (rb.top - rl.top - M) + 'px';
      z.cv.style.width = W + 'px'; z.cv.style.height = H + 'px';
      if (z.cv.width !== W * cdpr || z.cv.height !== H * cdpr) { z.cv.width = W * cdpr; z.cv.height = H * cdpr; z.of.width = W; z.of.height = H; }
      var cs = getComputedStyle(b), fuente = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily, oc = z.of.getContext('2d');
      oc.clearRect(0, 0, W, H); oc.font = fuente; oc.fillStyle = '#000'; oc.textBaseline = 'alphabetic';
      var m = oc.measureText(texto), asc = m.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.97, des = m.fontBoundingBoxDescent || parseFloat(cs.fontSize) * 0.24;
      // el texto del <b> va a su izquierda (ancho mínimo fijo): los puntos, en el mismo sitio que las letras
      oc.fillText(texto, M, M + (rb.height - (asc + des)) / 2 + asc);
      var d = oc.getImageData(0, 0, W, H).data, c = z.cx, temb = (1 - e) * 1.6;
      c.setTransform(cdpr, 0, 0, cdpr, 0, 0); c.clearRect(0, 0, W, H);
      for (var y = PASO / 2, fila = 0; y < H; y += PASO, fila++) for (var x = PASO / 2; x < W; x += PASO) {
        if (d[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] < 100) continue;
        var ruido = Math.sin(x * 12.9898 + y * 78.233 + t * 0.013) * 43758.5453; ruido -= Math.floor(ruido);
        // filas que laten (barrido de holograma) y un temblor que se asienta según llega la cifra
        var a = (0.72 + 0.28 * Math.sin(fila * 1.7 - t * 0.012)) * (0.8 + 0.2 * ruido) * apaga;
        c.fillStyle = VERDE(x / W, a);
        c.beginPath(); c.arc(x + (ruido - 0.5) * temb, y + (Math.sin(ruido * 40) * 0.5) * temb, 0.9 + 0.2 * ruido, 0, 6.2832); c.fill();
      }
    }
    (function paso(t) {
      var sigue = false;
      lz.forEach(function (z, k) {
        var b = z.b, dt = t - t0 - k * RETRASO, p = acota(dt / DUR, 0, 1), e = 1 - Math.pow(1 - p, 3);
        b.textContent = String(Math.round(+b.getAttribute('data-fin') * e));
        if (p < 1) { sigue = true; dibuja(z, b.textContent, e, t, acota(dt / 300, 0, 1)); return; }
        // al llegar: la cifra vuelve en blanco y los puntos se apagan en 0,7 s
        if (!z.fin) { z.fin = true; b.classList.remove('holo', 'en-puntos'); b.style.animationDelay = ''; }
        var q = acota((dt - DUR) / ASIENTA, 0, 1);
        if (q < 1) { sigue = true; dibuja(z, b.textContent, 1, t, 1 - suave(q)); }
        else if (z.cv.parentNode) z.cv.remove();
      });
      if (sigue) requestAnimationFrame(paso);
    })(t0);
  }
  if (!intro.activa) { cuentaCifras(); if (arrancaQu) arrancaQu(); }

  /* ── el enfoque como guía de lectura: un punto recorre el raíl y enciende cada pilar al llegar ── */
  var pilares = document.getElementById('pilares'), corredor = document.getElementById('corredor');
  var pilarLis = pilares ? Array.prototype.slice.call(pilares.children).filter(function (el) { return el.tagName === 'LI'; }) : [];
  if (pilares) pilares.classList.add('guia');
  /* Ronda 10 (el fundador: «el avance del primer apartado es muy rápido con el scroll y no me acaban de llenar
     los puntos; no lo que pone, sino cómo lo muestras»).
     · Más pausado: el objetivo recorre el raíl mientras los pilares suben del 92 % al 30 % de la pantalla (antes,
       en 0,4 pantallas: 420 px de scroll a 905 de alto), y el punto lo SIGUE con su propio paso, como mucho un
       28 % del raíl por segundo: aunque se baje de golpe, cruza en ≥ 3,5 s y cada pilar se enciende a su tiempo.
     · Más bonito: el raíl se pinta en un lienzo. Puntos apagados que respiran; los encendidos, en verde, con una
       ola que viaja detrás de la cabeza; la cabeza con halo; y en cada pilar un nudo que se llena y suelta un
       anillo al encenderse, del que baja un hilo de puntos hasta su número (CSS).
     Con movimiento reducido: el raíl de CSS, entero y quieto, como antes. */
  var riel = { cv: null, cx: null, p: 0, obj: 0, tPrev: 0, vivo: false, visible: true, nudos: [], pulsos: [], w: 0, dpr: 1 };
  if (corredor && !reduce) {
    riel.cv = document.createElement('canvas'); riel.cv.className = 'riel-cv'; riel.cv.setAttribute('aria-hidden', 'true');
    corredor.appendChild(riel.cv); corredor.classList.add('con-lienzo'); riel.cx = riel.cv.getContext('2d');
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { riel.visible = es[0].isIntersecting; if (riel.visible) andaRiel(); }).observe(corredor);
  }
  function medidaRiel() {
    if (!riel.cv) return;
    var r = riel.cv.getBoundingClientRect(), rc = corredor.getBoundingClientRect();
    riel.dpr = Math.min(devicePixelRatio || 1, 2); riel.w = r.width; riel.h = r.height; riel.x0 = rc.left - r.left; riel.ancho = rc.width;
    riel.cv.width = Math.round(r.width * riel.dpr); riel.cv.height = Math.round(r.height * riel.dpr);
    // un nudo por pilar, en su borde izquierdo; en una sola columna (móvil) los pilares van uno debajo de otro y
    // los nudos se reparten por el raíl
    var xs = pilarLis.map(function (li) { return (li.getBoundingClientRect().left - rc.left) / Math.max(1, rc.width); });
    var col = xs.length > 1 && Math.abs(xs[xs.length - 1] - xs[0]) < 0.05;
    riel.nudos = xs.map(function (x, i) { return col ? i / Math.max(1, xs.length - 1) : acota(x, 0, 1); });
  }
  function objetivoRiel() {
    if (!pilares) return 0;
    var r = pilares.getBoundingClientRect();
    return reduce ? 1 : acota((innerHeight * 0.92 - r.top) / (innerHeight * 0.62), 0, 1);
  }
  function enciendePilares(p) {
    pilarLis.forEach(function (li, i) {
      var on = riel.nudos.length ? p >= riel.nudos[i] + 0.012 || p >= 0.999 : p >= (i + 0.35) / pilarLis.length || p >= 0.999;
      if (on && !li.classList.contains('lit') && riel.cv) riel.pulsos.push({ i: i, t: performance.now() });
      li.classList.toggle('lit', on);
    });
  }
  function pintaRiel(t) {
    var c = riel.cx, W = riel.w, H = riel.h, y = H / 2, x0 = riel.x0, L = riel.ancho, p = riel.p, PASO = 12;
    c.setTransform(riel.dpr, 0, 0, riel.dpr, 0, 0); c.clearRect(0, 0, W, H);
    var cab = x0 + p * L;
    for (var x = x0 + 3, i = 0; x <= x0 + L; x += PASO, i++) {
      var f = (x - x0) / L, d = (cab - x) / 46, ola = f <= p ? Math.exp(-d * d) : 0;
      if (f > p) { // apagado: respira, muy tenue
        c.fillStyle = 'rgba(126,128,134,' + (0.28 + 0.1 * Math.sin(t * 0.0021 + i * 0.6)).toFixed(3) + ')';
        c.beginPath(); c.arc(x, y, 1.25, 0, 6.2832); c.fill();
      } else {
        var brillo = 0.5 + 0.22 * Math.sin(t * 0.0032 - i * 0.55) + 0.5 * ola;
        c.fillStyle = VERDE(f, Math.min(1, brillo));
        c.beginPath(); c.arc(x, y - 2.4 * ola * Math.sin(t * 0.012 - i), 1.45 + 1.9 * ola, 0, 6.2832); c.fill();
      }
    }
    // los nudos: anillo apagado; lleno al encenderse, con un anillo que se abre y se apaga en 0,9 s
    riel.nudos.forEach(function (fn, k) {
      var xn = x0 + fn * L, on = pilarLis[k] && pilarLis[k].classList.contains('lit');
      c.lineWidth = 1.2;
      c.strokeStyle = on ? 'rgba(70,255,166,.9)' : 'rgba(126,128,134,.55)';
      c.fillStyle = on ? 'rgba(70,255,166,.95)' : '#0A0A0C';
      c.beginPath(); c.arc(xn, y, on ? 4.2 : 4.6, 0, 6.2832); c.fill(); c.stroke();
      if (on) { c.strokeStyle = 'rgba(70,255,166,.22)'; c.beginPath(); c.arc(xn, y, 8.5, 0, 6.2832); c.stroke(); }
    });
    riel.pulsos = riel.pulsos.filter(function (q) {
      var k = (t - q.t) / 900; if (k >= 1 || k < 0) return k < 0;
      var xn = x0 + (riel.nudos[q.i] || 0) * L;
      c.strokeStyle = 'rgba(70,255,166,' + (0.6 * (1 - k)).toFixed(3) + ')'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(xn, y, 5 + 16 * suave(k), 0, 6.2832); c.stroke();
      return true;
    });
    // la cabeza: punto lleno con halo, mientras recorre
    if (p > 0.002 && p < 0.998) {
      var g = c.createRadialGradient(cab, y, 0, cab, y, 16);
      g.addColorStop(0, 'rgba(70,255,166,.55)'); g.addColorStop(1, 'rgba(70,255,166,0)');
      c.fillStyle = g; c.beginPath(); c.arc(cab, y, 16, 0, 6.2832); c.fill();
      c.fillStyle = '#46FFA6'; c.beginPath(); c.arc(cab, y, 5, 0, 6.2832); c.fill();
    }
  }
  function marcoRiel(t) {
    var dt = riel.tPrev ? Math.min(0.05, (t - riel.tPrev) / 1000) : 0; riel.tPrev = t;
    // a velocidad constante (28 % del raíl por segundo) y frenando en los últimos centímetros
    var d = riel.obj - riel.p, v = 0.28 * Math.min(1, 0.2 + Math.abs(d) * 4), paso = Math.min(Math.abs(d), v * dt);
    riel.p += d > 0 ? paso : -paso;
    if (Math.abs(riel.obj - riel.p) < 0.0005) riel.p = riel.obj;
    enciendePilares(riel.p);
    pintaRiel(t);
    if (riel.visible) requestAnimationFrame(marcoRiel); else { riel.vivo = false; riel.tPrev = 0; }
  }
  function andaRiel() { if (riel.cv && !riel.vivo) { riel.vivo = true; riel.tPrev = 0; requestAnimationFrame(marcoRiel); } }
  function recorrePilares() {
    if (!pilares) return;
    var p = objetivoRiel();
    if (riel.cv) { riel.obj = p; andaRiel(); return; }
    if (corredor) corredor.style.setProperty('--p', p.toFixed(4));
    enciendePilares(p);
  }
  medidaRiel();
  recorrePilares();
  window.addEventListener('scroll', recorrePilares, { passive: true });
  window.addEventListener('resize', function () { medidaRiel(); recorrePilares(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(medidaRiel);

  /* ── ③ el cable del método: vertical, se enciende con el scroll y enciende los nudos de la figura ─ */
  var cable = document.getElementById('cable'), svg = document.getElementById('cable-svg');
  var nodos = Array.prototype.slice.call(document.querySelectorAll('#fases .nodo'));
  var lis = Array.prototype.slice.call(document.querySelectorAll('#fases > li'));
  var NS = 'http://www.w3.org/2000/svg', base, luz, cabeza, largo = 1, hitos = [], xCable = 0;
  var metPista = document.querySelector('.met-pista'), metEsc = document.querySelector('.met-escena');
  function fijo() { return innerWidth >= 900 && innerHeight >= 620 && !reduce; }
  function tramo(pista, esc) { // 0..1 a lo largo de una escena fija
    var r = pista.getBoundingClientRect(), rec = pista.offsetHeight - esc.offsetHeight;
    return rec > 0 ? acota((68 - r.top) / rec, 0, 1) : 1;
  }
  function trazaCable() {
    var rc = cable.getBoundingClientRect(), W = rc.width, H = rc.height;
    var c = nodos.map(function (n) { var r = n.getBoundingClientRect(); return [r.left + r.width / 2 - rc.left, r.top + r.height / 2 - rc.top]; });
    if (!c.length) return;
    xCable = c[0][0];
    hitos = c.map(function (p) { return p[1]; });
    svg.setAttribute('viewBox', '0 0 ' + Math.max(1, W) + ' ' + Math.max(1, H));
    if (!base) {
      base = document.createElementNS(NS, 'path'); base.setAttribute('class', 'base');
      luz = document.createElementNS(NS, 'path'); luz.setAttribute('class', 'luz');
      cabeza = document.createElementNS(NS, 'circle'); cabeza.setAttribute('class', 'cabeza'); cabeza.setAttribute('r', '4.5');
      svg.appendChild(base); svg.appendChild(luz); svg.appendChild(cabeza);
    }
    base.setAttribute('d', 'M' + xCable + ',0 L' + xCable + ',' + H);
    largo = H;
    enciendeCable();
  }
  function enciendeCable() {
    if (!luz) return;
    var r = cable.getBoundingClientRect();
    var p = reduce ? 1 : metPista && fijo() ? acota(0.04 + tramo(metPista, metEsc) * 1.04, 0, 1) : acota((innerHeight * 0.6 - r.top) / r.height, 0, 1);
    var hecho = p * largo, n = 0;
    luz.setAttribute('d', 'M' + xCable + ',0 L' + xCable + ',' + Math.max(0.01, hecho).toFixed(1));
    cabeza.setAttribute('cx', String(xCable)); cabeza.setAttribute('cy', hecho.toFixed(1));
    cabeza.style.opacity = p > 0.003 && p < 0.997 ? '1' : '0';
    lis.forEach(function (li, i) { var on = hitos[i] <= hecho + 1; li.classList.toggle('on', on); if (on) n++; });
    estado.lit = reduce ? 5 : n;
  }
  if (cable && svg) {
    trazaCable();
    window.addEventListener('resize', trazaCable);
    window.addEventListener('scroll', enciendeCable, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(trazaCable);
  }

  /* ── tu IA propia: la alimentas y crece. Cada paso se carga en puntos y sus datos vuelan a la esfera ── */
  var iaPista = document.querySelector('.ia-pista'), iaEsc = document.querySelector('.ia-escena'), capas = document.getElementById('capas');
  var capaLis = capas ? Array.prototype.slice.call(capas.children) : [];
  function alimentaIA() {
    if (!capas) return;
    capas.classList.add('guia');
    if (reduce) iaP = 1;
    else if (iaPista && fijo()) iaP = acota(tramo(iaPista, iaEsc) / 0.88, 0, 1);
    else { var rc = capas.getBoundingClientRect(); iaP = acota((innerHeight * 0.9 - rc.top) / (rc.height + innerHeight * 0.3), 0, 1); }
    capaLis.forEach(function (li, i) {
      var k = acota(iaP * capaLis.length - i, 0, 1);
      li.style.setProperty('--c', k.toFixed(3)); li.classList.toggle('on', k > 0); li.classList.toggle('hecha', k >= 1);
    });
    capas.classList.toggle('aprobada', iaP >= 0.999);
  }
  alimentaIA();
  window.addEventListener('scroll', alimentaIA, { passive: true });
  window.addEventListener('resize', alimentaIA);
  var flujo = document.getElementById('ia-flujo'), orbeEl = document.querySelector('.orbe');
  if (flujo && orbeEl && capaLis.length && !reduce && 'IntersectionObserver' in window) {
    var fx = flujo.getContext('2d'), gotas = [], fdpr = 1, fW = 0, fH = 0, viva = false, ultG = 0;
    var tamFlujo = function () { fdpr = Math.min(devicePixelRatio || 1, 2); var r = flujo.getBoundingClientRect(); fW = r.width; fH = r.height; flujo.width = Math.round(fW * fdpr); flujo.height = Math.round(fH * fdpr); };
    var bucleFlujo = function (t) {
      if (!viva) return;
      var rf = flujo.getBoundingClientRect(), ro = orbeEl.getBoundingClientRect();
      var ox = ro.left + ro.width / 2 - rf.left, oy = ro.top + ro.height * 0.46 - rf.top;
      if (iaP > 0.001 && iaP < 0.999 && t - ultG > 30) {
        ultG = t;
        var rl = capaLis[Math.min(capaLis.length - 1, Math.floor(iaP * capaLis.length))].getBoundingClientRect();
        for (var k = 0; k < 2; k++) gotas.push({ x: rl.left - rf.left - 4, y: rl.top - rf.top + 12 + Math.random() * (rl.height - 24), t0: t, dur: 900 + Math.random() * 800, dy: (Math.random() - 0.5) * 160 });
      }
      fx.setTransform(fdpr, 0, 0, fdpr, 0, 0); fx.clearRect(0, 0, fW, fH);
      for (var i = gotas.length - 1; i >= 0; i--) {
        var g = gotas[i], q = (t - g.t0) / g.dur;
        if (q >= 1) { gotas.splice(i, 1); continue; }
        var e = q * q * (3 - 2 * q), u = 1 - e, mx = (g.x + ox) / 2, my = (g.y + oy) / 2 + g.dy;
        fx.fillStyle = VERDE(u, Math.sin(q * Math.PI) * 0.95);
        fx.beginPath(); fx.arc(u * u * g.x + 2 * u * e * mx + e * e * ox, u * u * g.y + 2 * u * e * my + e * e * oy, 1 + 0.7 * u, 0, 6.2832); fx.fill();
      }
      requestAnimationFrame(bucleFlujo);
    };
    new IntersectionObserver(function (es) {
      var v = es[0].isIntersecting;
      if (v && !viva) { viva = true; tamFlujo(); requestAnimationFrame(bucleFlujo); } else if (!v) { viva = false; gotas = []; }
    }).observe(flujo);
    window.addEventListener('resize', function () { if (viva) tamFlujo(); });
  }

  /* ── ④ la oficina: seis departamentos alrededor de YaQu IA; se elige con las pestañas o las etiquetas ─ */
  var DEPS = [
    { id: 'direccion', nom: 'Dirección', antes: 'el margen se conoce a fin de mes · decisiones sin dato · <b>todo depende de una persona</b>', ahora: 'el margen de cada trabajo, al día · decisiones con dato · el sistema no depende de una persona' },
    { id: 'oficina', nom: 'Oficina', antes: 'presupuesto escrito 2 veces · firmas perseguidas por teléfono · <b>horas sin valorar</b>', ahora: 'el presupuesto se escribe una vez · el cliente firma desde su móvil · cada hora queda valorada' },
    { id: 'administracion', nom: 'Administración', antes: 'datos copiados de una hoja a otra · cobros revisados a mano · <b>cierres de mes eternos</b>', nuevoAntes: true, ahora: 'cada dato se escribe una vez · los cobros pendientes, a la vista · el mes se cierra con un informe' },
    { id: 'comercial', nom: 'Comercial', antes: 'consultas perdidas en el móvil · el cliente pregunta dos veces · <b>nadie sabe en qué punto está</b>', nuevoAntes: true, ahora: 'cada consulta, registrada · el cliente sabe en qué punto está · seguimiento sin perseguir a nadie' },
    { id: 'compras', nom: 'Compras', antes: 'tickets perdidos · pedidos por whatsapp · <b>nadie sabe el coste real</b>', ahora: 'cada ticket, con su foto · pedidos con su historial · el coste real de cada trabajo' },
    { id: 'calle', nom: 'Calle', antes: 'partes en papel · fotos en el móvil personal · <b>material apuntado de memoria</b>', ahora: 'partes desde el móvil, con foto · las fotos, guardadas en su trabajo · el material, apuntado en el momento' }
  ];
  var depsEl = document.getElementById('ofi-deps'); // etqEl (las etiquetas), arriba: la red de seguridad las esconde
  var botones = [], etiquetas = [], etqIA = null;
  var lectorDep = document.getElementById('ofi-dep'), lectorAntes = document.getElementById('ofi-antes'), lectorAhora = document.getElementById('ofi-ahora');
  // ronda 4 (punto 4, F4): junto al cuadrado del departamento, su pictograma en holográfico (puntos, sin texto)
  var DEP_ICO = [
    'M4 18h16M5 18L3.5 8l5 4L12 5l3.5 7 5-4L19 18',                                   // dirección: corona
    'M3 5h18v10H3zM8 19h8M12 15v4',                                                  // oficina: puesto con pantalla
    'M8.5 3.5h7v3h-7zM7 5H5v16h14V5h-2M8.5 12.5l2.3 2.3 4.7-4.7',                     // administración: carpeta revisada
    'M4 20h16M7 16v-4M12 16V8M17 16V5',                                              // comercial: barras que suben
    'M2.5 4h2.6l2.2 11h11l2.2-8H6.2M7.6 19.5a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0M15.6 19.5a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0', // compras: carro
    'M2 6.5h11v9.5H2zM13 9.5h4.6l3.4 3.6V16h-8M4.4 18.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M15.4 18.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0' // calle: furgoneta
  ];
  var icoOfi = null, lectorEl = document.getElementById('ofi-lector');
  if (lectorEl && window.Path2D) {
    var icoCv = document.createElement('canvas'), icoS = 60, icoDpr = Math.min(devicePixelRatio || 1, 2);
    icoCv.className = 'ofi-ico'; icoCv.setAttribute('aria-hidden', 'true'); icoCv.width = icoCv.height = icoS * icoDpr;
    lectorEl.appendChild(icoCv);
    icoOfi = pictoDePuntos(icoCv, icoS, icoDpr);
  }
  function elige(i) {
    estado.sel = i;
    botones.forEach(function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); b.tabIndex = k === i || (i < 0 && k === 0) ? 0 : -1; });
    etiquetas.forEach(function (et, k) { et.classList.toggle('on', k === i); });
    var dp = DEPS[i];
    lectorDep.textContent = dp.nom;
    lectorAntes.innerHTML = dp.antes;
    lectorAhora.textContent = dp.ahora;
    // el rótulo de la oficina se rehace con puntos: el nombre del departamento que toca
    if (titOfi && titOfiT) { titOfiT.textContent = dp.nom; var g = geometria(titOfiT, titOfi); tituloOfi.forma(g.texto, g.fuente, g.xs, g.base); }
    if (icoOfi) icoOfi.forma(DEP_ICO[i]);
    if (reduce) pintaFondo(0);
  }
  var titOfi = document.getElementById('ofi-titulo'), titOfiT = document.getElementById('ofi-titulo-t');
  var tituloOfi = titOfi ? textoDePuntos(titOfi, { paso: 3, radio: 1.15, alcance: 34, dur: 700, color: VERDE }) : null;
  if (titOfi && finoPuntero) {
    titOfi.parentNode.addEventListener('pointermove', function (e) { var r = titOfi.getBoundingClientRect(); tituloOfi.raton(e.clientX - r.left, e.clientY - r.top); });
    titOfi.parentNode.addEventListener('pointerleave', function () { tituloOfi.raton(-1e4, -1e4); });
  }
  // en escritorio la escena se queda fija y el scroll la recorre: cada tramo enciende un departamento
  var pista = document.querySelector('.ofi-pista'), escena = document.querySelector('.ofi-escena');
  function tramoOfi() {
    if (!pista || innerWidth < 900) return -1;
    var r = pista.getBoundingClientRect(), recorrido = pista.offsetHeight - escena.offsetHeight;
    if (recorrido <= 0) return -1;
    return Math.max(0, Math.min(DEPS.length - 1, Math.floor((68 - r.top) / recorrido * DEPS.length)));
  }
  function ofiScroll() { var i = tramoOfi(); if (i >= 0 && i !== estado.sel) elige(i); }
  function vaA(i) { // al pulsar en escritorio, se baja al tramo de ese departamento (y el scroll lo enciende)
    if (!pista || innerWidth < 900) { elige(i); return; }
    var recorrido = pista.offsetHeight - escena.offsetHeight, y = pista.getBoundingClientRect().top + scrollY - 68 + (i + 0.5) / DEPS.length * recorrido;
    elige(i); scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  }
  DEPS.forEach(function (dp, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false'); b.id = 'dep-' + dp.id;
    b.setAttribute('aria-controls', 'ofi-lector'); b.tabIndex = i === 0 ? 0 : -1;
    b.textContent = dp.nom;
    b.addEventListener('click', function () { vaA(i); });
    b.addEventListener('keydown', function (e) {
      var k = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (k) { e.preventDefault(); var j = (i + k + DEPS.length) % DEPS.length; botones[j].focus(); elige(j); }
    });
    depsEl.appendChild(b); botones.push(b);
    // la etiqueta flotante sobre la sala (atajo de ratón; el teclado usa las pestañas)
    var et = document.createElement('button');
    et.type = 'button'; et.tabIndex = -1; et.className = 'etq'; et.textContent = dp.nom;
    et.addEventListener('click', function () { vaA(i); });
    etqEl.appendChild(et); etiquetas.push(et);
  });
  etqIA = document.createElement('span'); etqIA.className = 'etq etq-ia'; etqIA.innerHTML = 'YaQu <i>IA</i>'; etqEl.appendChild(etqIA);
  window.addEventListener('scroll', ofiScroll, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { elige(Math.max(0, tramoOfi())); }); else elige(0);
  var tmp = [0, 0, 0];
  function colocaEtiquetas(ofi) {
    if (!fondo || !etqEl) return;
    var vis = ofi > 0.55, ancho = !movil();
    etqEl.classList.toggle('vis', vis);
    etqEl.style.opacity = String(suave((ofi - 0.55) / 0.35));
    if (!vis) return;
    etiquetas.forEach(function (et, k) {
      if (!ancho) { et.style.display = 'none'; return; }
      et.style.display = '';
      P.centroDep(k, tmp);
      var p = fondo.proyecta(tmp[0], tmp[1] + 0.42, tmp[2]);
      if (p) et.style.transform = 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px) translate(-50%,-50%)';
    });
    var c = fondo.proyecta(0, -0.36, 0);
    if (c) etqIA.style.transform = 'translate(' + c[0].toFixed(1) + 'px,' + c[1].toFixed(1) + 'px) translate(-50%,-50%)';
  }

  /* arranque del lienzo (después de definir lo que pinta) */
  tamFondo();
  window.addEventListener('resize', tamFondo);
  if (fondo) {
    if (reduce) {
      var pendiente = false;
      window.addEventListener('scroll', function () { if (pendiente) return; pendiente = true; requestAnimationFrame(function () { pendiente = false; pintaFondo(0); }); }, { passive: true });
    } else arrancaMarco();
  } else aRespaldo(motivoInicial || 'sin contexto WebGL', false); // ronda 8: el mismo camino que cualquier otro fallo

  /* ── ronda 4 (punto 7): clic en la figura → estalla en monedas de luz por la página y se rehace.
     Solo sobre la figura formada y fuera de textos y mandos; nada con movimiento reducido. ── */
  var RADIO = [1.05, 0.75, 1.6, 1.25, 1.45, 0.9]; // tamaño de cada forma, en unidades de la escena
  var NO_FIGURA = 'a, button, input, select, textarea, label, form, header, h1, h2, h3, p, li, .recibo, .impresora, .etq, .ofi-lector, .marca-previa';
  /** Ronda 10 (el fundador: «poder explotarlo también en el cerebro principal, con el nombre, rollo solo la Qu»):
   *  en el hero el nombre tapa medio cerebro. El hueco del título deja pasar el clic al cerebro y, de sus letras,
   *  solo la «Qu» de puntos (que estalla con él); «Ya», la frase, las cifras y los mandos, no. */
  function enQu(e) { return !!(qu && e.target && e.target.closest && e.target.closest('#nombre-qu')); }
  function sobreFigura(e) {
    if (!fondo || !ultU || boom || ultU.build < 0.5 || ultU.alpha < 0.4) return false; // en nube (build 0) no hay figura que tocar
    var hueco = e.target && e.target.classList && e.target.classList.contains('nombre');
    if (!hueco && !enQu(e) && e.target && e.target.closest && e.target.closest(NO_FIGURA)) return false;
    var c = fondo.proyecta(0, 0, 0); if (!c) return false;
    // ronda 6: con la imagen, una elipse de su tamaño (es más ancha que alta)
    if (imgLista && ultU.w[0] > 0.5) {
      var s = ultU.esc * (3 / 4.2) * innerHeight / 2;
      var ex = (e.clientX - c[0]) / (imgLista.med[0] * 0.88 * s), ey = (e.clientY - c[1]) / (imgLista.med[1] * 0.9 * s);
      return ex * ex + ey * ey < 1;
    }
    var rad = 0; for (var k = 0; k < 6; k++) rad += ultU.w[k] * RADIO[k];
    var R = rad * ultU.esc * innerHeight * 0.36, dx = e.clientX - c[0], dy = e.clientY - c[1];
    return dx * dx + dy * dy < R * R;
  }
  /** Ronda 10: si la figura ocupa más de media pantalla de alto, estalla solo la zona del clic (radio en unidades
   *  de pantalla: 1 = media altura, ~0,4 ≈ 180 px a 905 de alto); si no, toda (0). */
  function radioBoom() {
    var alto;
    if (imgLista && ultU.w[0] > 0.5) alto = imgLista.med[1] * 2 * ultU.esc * (3 / 4.2) * innerHeight / 2;
    else { var rad = 0; for (var k = 0; k < 6; k++) rad += ultU.w[k] * RADIO[k]; alto = 2 * rad * ultU.esc * innerHeight * 0.36; }
    return alto > innerHeight * 0.5 ? 0.4 : 0;
  }
  if (fondo && !reduce) {
    window.addEventListener('click', function (e) {
      if (!sobreFigura(e)) return;
      boom = { t0: performance.now(), x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2, r: radioBoom() };
      if (enQu(e)) { var rq = quCv.getBoundingClientRect(); qu.estalla(e.clientX - rq.left, e.clientY - rq.top); }
      html.classList.remove('sobre-fig');
    });
    if (finoPuntero) window.addEventListener('pointermove', function (e) { html.classList.toggle('sobre-fig', sobreFigura(e)); }, { passive: true });
  }

  /* ── con qué trabajamos: carrusel continuo. Pictogramas GENÉRICOS dibujados por nosotros (ningún logo de
     marca; decisión del orquestador, 10-dic) con el nombre de la herramienta escrito; al pasar el ratón el
     pictograma se forma con puntos. Sin movimiento: rejilla quieta. ── */
  // ronda 4: + Visual Studio Code, Prisma, Express, Playwright y Jira (de dónde sale cada una: registro
  // SCRUM-2002, ronda 4). Siguen siendo pictogramas genéricos: ninguno imita el logo de su marca.
  var PICTOS = {
    vscode: 'M3 5h18v14H3zM3 9h18M8 12.5l-2.2 2.2L8 16.9M11 16.9h5',              // editor de código
    prisma: 'M4 5h16v14H4zM4 10h16M10 10v9M15 10v9',                               // esquema de datos
    express: 'M4 7h6M4 17h6M4 12h11M12 8.5l3.5 3.5-3.5 3.5M18 6v12',               // rutas del servidor
    playwright: 'M3 5h18v14H3zM3 9h18M8.5 14.2l2.2 2.2 4.8-4.8',                   // navegador que se prueba
    jira: 'M4 4h5v16H4zM10.5 4h5v10h-5zM17 4h3v7h-3z',                             // tablero de tareas
    nodedotjs: 'M4 4h16v6H4zM4 14h16v6H4zM7.5 7h3M7.5 17h3',                       // servidor
    typescript: 'M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16',                         // código
    postgresql: 'M4 6c0-1.66 3.58-3 8-3s8 1.34 8 3-3.58 3-8 3-8-1.34-8-3zM4 6v12c0 1.66 3.58 3 8 3s8-1.34 8-3V6M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3', // base de datos
    railway: 'M7 19a5 5 0 0 1-.5-9.97A6 6 0 0 1 18 9.5a4.5 4.5 0 0 1-.5 9.5zM12 17v-6M9.5 13.5L12 11l2.5 2.5', // despliegue
    cloudflare: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM3 12h18M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9M12 3c-2.4 2.5-3.6 5.5-3.6 9s1.2 6.5 3.6 9', // red
    github: 'M6 7.5v9M18 9.5c0 4.5-12 2.5-12 7M8.5 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM8.5 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20.5 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z', // versiones
    whatsapp: 'M4 5h16v11H10l-5 4v-4H4zM8 9.5h8M8 12.5h5',                         // mensajes
    resend: 'M3 6h18v12H3zM3 6l9 7 9-7'                                             // correo
  };
  if (!finoPuntero) html.classList.add('tactil');
  var listaH = document.getElementById('herramientas-lista');
  var originalesH = listaH ? Array.prototype.slice.call(listaH.children) : [];
  originalesH.forEach(pictoHerramienta);
  /** Un pictograma de herramienta: se dibuja en puntos y, al pasar el ratón, se forma. */
  function pictoHerramienta(li) {
    var d = PICTOS[li.getAttribute('data-icono')];
    if (!d || !window.Path2D) return;
    var S = 52, dpr = Math.min(devicePixelRatio || 1, 2), cv = document.createElement('canvas');
    cv.className = 'herr-cv'; cv.setAttribute('aria-hidden', 'true'); cv.width = S * dpr; cv.height = S * dpr;
    li.insertBefore(cv, li.firstChild);
    var dib = pictoDePuntos(cv, S, dpr);
    dib.forma(d, true);
    if (!reduce && finoPuntero) li.addEventListener('pointerenter', function () { dib.forma(d, false, true); });
  }
  /* el bucle: tantas copias como hagan falta para cubrir el ancho, y se desplaza exactamente UNA tanda;
     así no se queda nunca vacío, sea cual sea la pantalla (en la ronda 3 eran 2 tandas fijas: a 1920 px
     quedaba hueco el 39 % del tiempo, hasta 538 px). Las copias, ocultas a los lectores de pantalla. */
  function montaCarrusel() {
    if (!listaH || reduce || !originalesH.length) return;
    Array.prototype.slice.call(listaH.querySelectorAll('[data-copia]')).forEach(function (el) { el.remove(); });
    listaH.classList.add('gira'); listaH.parentNode.classList.add('mueve');
    var tanda = 0;
    originalesH.forEach(function (li) { tanda += li.getBoundingClientRect().width; });
    if (tanda < 1) return;
    var copias = Math.max(1, Math.ceil(listaH.parentNode.getBoundingClientRect().width / tanda));
    for (var c = 0; c < copias; c++) originalesH.forEach(function (li) {
      var cl = li.cloneNode(true); cl.setAttribute('aria-hidden', 'true'); cl.setAttribute('data-copia', '');
      var viejo = cl.querySelector('.herr-cv'); if (viejo) viejo.remove();
      listaH.appendChild(cl); pictoHerramienta(cl);
    });
    listaH.style.setProperty('--tanda', tanda.toFixed(1) + 'px');
    listaH.style.animationDuration = (tanda / 40).toFixed(1) + 's'; // ~40 px/s en cualquier ancho
    listaH.style.animationName = 'none'; void listaH.offsetWidth; listaH.style.animationName = '';
  }
  montaCarrusel();
  var tCarrusel = 0;
  window.addEventListener('resize', function () { clearTimeout(tCarrusel); tCarrusel = setTimeout(montaCarrusel, 200); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(montaCarrusel);
  /* ── ⑥ el recibo: la impresora lo saca al llegar ────────────────────────────────────────── */
  var imp = document.getElementById('impresora');
  if (imp && !reduce && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      var e = es[0];
      if (e.intersectionRatio >= 0.6) imp.classList.add('impreso'); else if (!e.isIntersecting) imp.classList.remove('impreso');
    }, { threshold: [0, 0.6] }).observe(imp);
  } else if (imp) imp.classList.add('impreso');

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

  /* los botones que llevan al contacto (antes `onclick=` en línea: CSP script-src 'self') */
  document.querySelectorAll('[data-ir]').forEach(function (b) {
    b.addEventListener('click', function () { location.hash = b.getAttribute('data-ir'); });
  });

  /* ── el formulario: POST /public/consultoria (SCRUM-2003). Textos FIRMADOS por el fundador, literales
     (panel `textos-formulario-consultoria`, «firmo-las-4», 10-dic 17:56:25Z; 2003 c.23348). El 1 y el 2 los
     manda también la ruta en `message`; si llega, manda el suyo. ── */
  var FIRMADOS = {
    invalida: 'Revisa el formulario: falta algún dato o no tiene el formato esperado.',           // 1 · APROBADO por el fundador el 10-dic-2026 (SCRUM-2003 comentario 23348)
    noEntregada: 'No hemos podido recibir tu caso ahora mismo. Vuelve a intentarlo en unos minutos.', // 2 · APROBADO por el fundador el 10-dic-2026 (SCRUM-2003 comentario 23348)
    recibido: 'Recibido. Te escribimos o te llamamos al contacto que nos has dejado.'              // 3 · APROBADO por el fundador el 10-dic-2026 (SCRUM-2003 comentario 23348)
  };
  var form = document.getElementById('form-contacto'), estadoF = document.getElementById('form-estado'), enviar = document.getElementById('c-enviar');
  var PERSONAS = ['1-5', '6-20', '21-50', 'Más de 50'];
  function campoMalo(d) { // las mismas reglas que la ruta; ella decide al final
    var una = function (s) { return !/[\x00-\x1f\x7f]/.test(s); };
    if (d.nombre.length < 2 || d.nombre.length > 80 || !una(d.nombre)) return 'nombre';
    if (d.empresa.length < 2 || d.empresa.length > 120 || !una(d.empresa)) return 'empresa';
    var cifras = d.contacto.replace(/\D/g, '').length;
    var esCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.contacto), esTel = /^\+?[\d\s().-]+$/.test(d.contacto) && cifras >= 9 && cifras <= 15;
    if (d.contacto.length < 5 || d.contacto.length > 120 || !(esCorreo || esTel)) return 'contacto';
    if (PERSONAS.indexOf(d.personas) < 0) return 'personas';
    if (d.texto && d.texto.length > 2000) return 'texto';
    return null;
  }
  function avisa(txt, tipo, campo) {
    estadoF.textContent = txt; estadoF.hidden = false; estadoF.className = 'cf-estado ' + tipo;
    form.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
    var el = campo && form.elements[campo];
    if (el && el.focus) { el.setAttribute('aria-invalid', 'true'); el.focus(); }
  }
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (enviar.disabled) return;
    var v = function (n) { return String(form.elements[n].value || '').trim(); };
    var d = { nombre: v('nombre'), empresa: v('empresa'), contacto: v('contacto'), personas: v('personas'), texto: v('texto') || null, web: String(form.elements.web.value || '') };
    var malo = campoMalo(d);
    if (malo) { avisa(FIRMADOS.invalida, 'mal', malo); return; }
    enviar.disabled = true; form.setAttribute('aria-busy', 'true');
    fetch('/public/consultoria', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), credentials: 'omit' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        if (x.r.ok && x.j.ok) { form.reset(); avisa(FIRMADOS.recibido, 'bien'); return; }
        var porDefecto = x.r.status === 400 || x.r.status === 413 ? FIRMADOS.invalida : FIRMADOS.noEntregada;
        avisa(typeof x.j.message === 'string' && x.j.message ? x.j.message : porDefecto, 'mal', x.r.status === 400 ? x.j.campo : null);
      })
      .catch(function () { avisa(FIRMADOS.noEntregada, 'mal'); })
      .then(function () { enviar.disabled = false; form.removeAttribute('aria-busy'); });
  });
})();
