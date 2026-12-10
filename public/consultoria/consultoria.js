// public/consultoria/consultoria.js — SCRUM-1959: el script de la página de consultorías, fuera del HTML
// porque la CSP que se va a aplicar es `script-src 'self'` (SCRUM-1637/1866).
// SCRUM-2002 (v3, fase C): ① intro con el cerebro de luz · ② UNA figura de partículas detrás de toda la
// página que se convierte en lo de cada sección (cerebro → cable → oficina → esfera → ERP → recibo) y se
// difumina al pasar el ratón · ③ el método como cable vertical · ④ la oficina con YaQu IA en el centro ·
// ⑤ el faldón · ⑥ el recibo · ⑦ el cursor de puntitos. Movimiento reducido: cada sección, quieta.
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finoPuntero = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var html = document.documentElement;
  if (/[?&]limpio\b/.test(location.search)) html.classList.add('limpio');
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
          return { tx: p.x, ty: p.y, sx: v ? v.x : p.x + (Math.random() - 0.5) * W * 0.6, sy: v ? v.y : p.y + (Math.random() - 0.5) * H * 1.4, x: p.x, y: p.y, ox: 0, oy: 0, dl: Math.random() * 0.35, f: p.x / Math.max(1, W) };
        });
        t0 = performance.now();
        if (reduce) { pts.forEach(function (p) { p.sx = p.tx; p.sy = p.ty; }); this.pinta(t0 + 5000); }
        else if (!vivo) { vivo = true; var self = this; requestAnimationFrame(function bucle(t) { if (self.pinta(t)) requestAnimationFrame(bucle); else vivo = false; }); }
      },
      raton: function (x, y) { mx = x; my = y; if (!vivo && !reduce && pts.length) { vivo = true; var self = this; requestAnimationFrame(function bucle(t) { if (self.pinta(t)) requestAnimationFrame(bucle); else vivo = false; }); } },
      pinta: function (t) {
        cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
        var sigue = false, R = op.radio, dur = op.dur || 900;
        for (var i = 0; i < pts.length; i++) {
          var p = pts[i], k = acota(((t - t0) / dur - p.dl) / 0.65, 0, 1), e = 1 - Math.pow(1 - k, 3);
          if (k < 1) sigue = true;
          var bx = p.sx + (p.tx - p.sx) * e, by = p.sy + (p.ty - p.sy) * e;
          var dx = bx - mx, dy = by - my, dd = dx * dx + dy * dy, em = reduce ? 0 : Math.exp(-dd / (op.alcance * op.alcance));
          var gx = em * dx / (Math.sqrt(dd) + 1) * op.alcance * 0.7, gy = em * dy / (Math.sqrt(dd) + 1) * op.alcance * 0.7;
          p.ox += (gx - p.ox) * 0.18; p.oy += (gy - p.oy) * 0.18;
          if (Math.abs(p.ox) + Math.abs(p.oy) > 0.3) sigue = true;
          p.x = bx + p.ox; p.y = by + p.oy;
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
    var c = document.createElement('canvas').getContext('2d'); c.font = fuente;
    var m = c.measureText(tn.data), asc = m.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.97, des = m.fontBoundingBoxDescent || parseFloat(cs.fontSize) * 0.24;
    var re = el.getBoundingClientRect(), lh = re.height;
    var base = re.top - rc.top + (lh - (asc + des)) / 2 + asc;
    return { texto: tn.data, fuente: fuente, xs: xs, base: base };
  }
  var VERDE = function (f, a) { return 'rgba(' + Math.round(70 - 36 * f) + ',' + Math.round(255 - 44 * f) + ',' + Math.round(166 + 72 * f) + ',' + a.toFixed(3) + ')'; };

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
    addEventListener('resize', formaQu);
  }
  /* ── ② la figura: un lienzo fijo; su forma y su sitio los decide la sección que está en pantalla ─ */
  var fondoCv = document.getElementById('fondo');
  var fondo = null;
  try {
    if (P) fondo = P.motor(fondoCv, {
      n: movil() ? 7000 : 13000, semilla: 11,
      estados: [P.formas.cerebro, P.formas.cable, P.formas.oficina, P.formas.esfera, P.formas.erp, P.formas.recibo],
      // el cerebro se completa de atrás hacia delante, con un poco de desorden
      umbral: function (i, x, y, z, rnd) { return acota((z / 1.1 + 1) / 2, 0, 1) * 0.78 + rnd() * 0.2; }
    });
  } catch (e) { fondo = null; }
  if (!fondo) { try { fondoCv.remove(); } catch (e) {} }

  // pose de cada sección: forma (e), centro (cx, cy) y escala en escritorio [d] y en móvil [m], brillo (a),
  // inclinación (rx), giro base (ry), giro continuo (spin) y si está formada (b = 2) o suelta en nube (b = 0)
  var POSES = {
    hero:     { e: 0, d: [0, 0.03, 0.95, 1], m: [0, 0.14, 0.6, 0.85], rx: -0.22, ry: 0.6, spin: 0.11, b: 2 },
    enfoque:  { e: 0, d: [0.55, 0.22, 0.6, 0.8], m: [0.35, 0.42, 0.42, 0.3], rx: -0.22, ry: 0.6, spin: 0.11, b: 2 },
    metodo:   { e: 1, d: [-0.5, -0.3, 0.48, 1], m: [0.78, 0, 0.5, 0.35], rx: -0.12, ry: 0, spin: 0.32, b: 2 },
    oficina:  { e: 2, d: [0.34, -0.02, 0.66, 1], m: [0, 0.02, 0.3, 0.9], rx: 0.62, ry: 0.3, spin: 0.035, b: 2 },
    ia:       { e: 3, d: [-0.48, 0, 0.62, 1], m: [0, 0.32, 0.45, 0.45], rx: -0.25, ry: 0, spin: 0.2, b: 2 },
    erp:      { e: 4, d: [0.52, 0.02, 0.6, 0.95], m: [0, 0.5, 0.3, 0.35], rx: -0.1, ry: -0.42, spin: 0, b: 2 },
    nube:     { e: 4, d: [0, 0, 0.9, 0.38], m: [0, 0, 0.9, 0.3], rx: -0.2, ry: 0, spin: 0.03, b: 0 },
    recibo:   { e: 5, d: [0.08, 0.3, 0.34, 0.55], m: [0.6, 0.62, 0.26, 0.22], rx: -0.06, ry: 0.3, spin: 0, b: 2 }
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
  var estela = new Float32Array(12), estelaK = 0, ultEstela = { x: 9, y: 9, t: 0 };
  addEventListener('pointermove', function (e) {
    raton.x = e.clientX / innerWidth - 0.5; raton.y = e.clientY / innerHeight - 0.5;
    if (reduce || !finoPuntero) return;
    var nx = e.clientX / innerWidth * 2 - 1, ny = 1 - e.clientY / innerHeight * 2, ahora = performance.now();
    if (Math.abs(nx - ultEstela.x) + Math.abs(ny - ultEstela.y) > 0.05 || ahora - ultEstela.t > 140) {
      estela[estelaK * 3] = nx; estela[estelaK * 3 + 1] = ny; estela[estelaK * 3 + 2] = 1;
      estelaK = (estelaK + 1) % 4; ultEstela = { x: nx, y: ny, t: ahora };
    }
  }, { passive: true });

  var intro = { activa: false, t0: 0, dur: 2900, build: 2 };
  var giro = 0, tPrev = 0, estado = { oficina: 0, sel: -1, lit: 0, litW: 0 };
  function pintaFondo(t) {
    if (!fondo) return;
    var dt = tPrev ? Math.min(0.05, (t - tPrev) / 1000) : 0; tPrev = t;
    var w = [0, 0, 0, 0, 0, 0], m = movil(), a = 0, esc = 0, cy = 0, cx = 0, rx = 0, ry = 0, spin = 0, b = 0, ofi = 0, met = 0;
    var mz = intro.activa ? [[0, 1]] : mezcla();
    // el giro acumulado solo cuenta en las formas que giran; las planas (ERP, recibo) miran siempre de frente
    var giroM = ((giro % 6.2832) + 9.4248) % 6.2832 - 3.1416;
    mz.forEach(function (par) {
      var nombre = intro.activa ? 'hero' : anclas[par[0]].getAttribute('data-pose'), p = POSES[nombre] || POSES.nube, k = par[1], q = m ? p.m : p.d;
      w[p.e] += k; cx += k * q[0]; cy += k * q[1]; esc += k * q[2]; a += k * q[3]; rx += k * p.rx; ry += k * (p.ry + (p.spin ? giroM : 0)); spin += k * p.spin; b += k * p.b;
      if (nombre === 'oficina') ofi += k;
      if (nombre === 'metodo') met += k;
    });
    if (!reduce) giro += dt * spin;
    raton.ax += (raton.x - raton.ax) * 0.05; raton.ay += (raton.y - raton.ay) * 0.05;
    for (var k = 0; k < 4; k++) estela[k * 3 + 2] = reduce ? 0 : Math.max(0, estela[k * 3 + 2] - dt * 1.05);
    var u = {
      w: w, t: t / 1000, build: intro.activa ? intro.build : b, alpha: a, esc: esc, cy: cy, cx: cx,
      deriva: reduce ? 0 : 0.012 + 0.02 * (1 - ofi), sz: m ? 1 : 1.05,
      rotY: ry + (reduce ? 0 : raton.ax * 0.4), rotX: rx + (reduce ? 0 : raton.ay * 0.14),
      estela: estela, radio: m ? 0.2 : 0.15,
      sel: estado.sel, selW: ofi, lit: estado.lit, litW: met
    };
    fondo.pinta(u);
    estado.oficina = ofi;
    colocaEtiquetas(ofi);
  }

  /* ── ① la intro: negro, el cerebro se completa; se salta con el botón, Escape o a los 4 s ──── */
  var introEl = document.getElementById('intro'), introUi = document.getElementById('intro-ui');
  var avance = document.getElementById('intro-avance');
  function cierraIntro() {
    if (!intro.activa) return;
    intro.activa = false; intro.build = 2;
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
    addEventListener('keydown', function (e) { if (e.key === 'Escape') cierraIntro(); });
    setTimeout(cierraIntro, 4200); // salida de emergencia
  }

  /* bucle único de animación (sin movimiento reducido) */
  function marco(t) {
    if (intro.activa) {
      var p = acota((t - intro.t0) / intro.dur, 0, 1);
      intro.build = 1.16 * (1 - Math.pow(1 - p, 3));
      avance.style.transform = 'scaleX(' + p.toFixed(3) + ')';
      if (p >= 1 && !intro.cerrando) { intro.cerrando = true; setTimeout(cierraIntro, 450); }
    }
    if (!document.hidden) pintaFondo(t);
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

  /* ── las cifras: cuentan hasta su valor medido al aparecer ─────────────────────────────────── */
  var cifrasHechas = false;
  function cuentaCifras() {
    if (cifrasHechas || reduce) return; cifrasHechas = true;
    var bs = Array.prototype.slice.call(document.querySelectorAll('.cifras b[data-fin]')), t0 = performance.now();
    (function paso(t) {
      var p = acota((t - t0) / 1500, 0, 1), e = 1 - Math.pow(1 - p, 3);
      bs.forEach(function (b) { b.textContent = String(Math.round(+b.getAttribute('data-fin') * e)); });
      if (p < 1) requestAnimationFrame(paso);
    })(t0);
  }
  if (!intro.activa) { cuentaCifras(); if (arrancaQu) arrancaQu(); }

  /* ── el enfoque como guía de lectura: un punto recorre el raíl y enciende cada pilar al llegar ── */
  var pilares = document.getElementById('pilares'), corredor = document.getElementById('corredor');
  var pilarLis = pilares ? Array.prototype.slice.call(pilares.children).filter(function (el) { return el.tagName === 'LI'; }) : [];
  if (pilares) pilares.classList.add('guia');
  function recorrePilares() {
    if (!pilares) return;
    var r = pilares.getBoundingClientRect();
    var p = reduce ? 1 : acota((innerHeight * 0.82 - r.top) / (innerHeight * 0.55), 0, 1);
    if (corredor) corredor.style.setProperty('--p', p.toFixed(4));
    pilarLis.forEach(function (li, i) { li.classList.toggle('lit', p >= (i + 0.35) / pilarLis.length || p >= 0.999); });
  }
  recorrePilares();
  addEventListener('scroll', recorrePilares, { passive: true });
  addEventListener('resize', recorrePilares);

  /* ── ③ el cable del método: vertical, se enciende con el scroll y enciende los nudos de la figura ─ */
  var cable = document.getElementById('cable'), svg = document.getElementById('cable-svg');
  var nodos = Array.prototype.slice.call(document.querySelectorAll('#fases .nodo'));
  var lis = Array.prototype.slice.call(document.querySelectorAll('#fases > li'));
  var NS = 'http://www.w3.org/2000/svg', base, luz, largo = 1, hitos = [];
  function trazaCable() {
    var rc = cable.getBoundingClientRect(), W = rc.width, H = rc.height;
    var c = nodos.map(function (n) { var r = n.getBoundingClientRect(); return [r.left + r.width / 2 - rc.left, r.top + r.height / 2 - rc.top]; });
    if (!c.length) return;
    var d = 'M' + c[0][0] + ',0 L' + c[0][0] + ',' + H;
    hitos = c.map(function (p) { return p[1]; });
    svg.setAttribute('viewBox', '0 0 ' + Math.max(1, W) + ' ' + Math.max(1, H));
    if (!base) {
      base = document.createElementNS(NS, 'path'); base.setAttribute('class', 'base');
      luz = document.createElementNS(NS, 'path'); luz.setAttribute('class', 'luz');
      svg.appendChild(base); svg.appendChild(luz);
    }
    base.setAttribute('d', d); luz.setAttribute('d', d);
    largo = H;
    luz.style.strokeDasharray = largo + ' ' + largo;
    enciendeCable();
  }
  function enciendeCable() {
    if (!luz) return;
    var r = cable.getBoundingClientRect();
    var p = reduce ? 1 : acota((innerHeight * 0.6 - r.top) / r.height, 0, 1);
    luz.style.strokeDashoffset = String(largo * (1 - p));
    var hecho = p * largo, n = 0;
    lis.forEach(function (li, i) { var on = hitos[i] <= hecho + 1; li.classList.toggle('on', on); if (on) n++; });
    estado.lit = reduce ? 5 : n;
  }
  if (cable && svg) {
    trazaCable();
    addEventListener('resize', trazaCable);
    addEventListener('scroll', enciendeCable, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(trazaCable);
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
  var depsEl = document.getElementById('ofi-deps'), etqEl = document.getElementById('etiquetas');
  var botones = [], etiquetas = [], etqIA = null;
  var lectorDep = document.getElementById('ofi-dep'), lectorAntes = document.getElementById('ofi-antes'), lectorAhora = document.getElementById('ofi-ahora');
  function elige(i) {
    estado.sel = i;
    botones.forEach(function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); b.tabIndex = k === i || (i < 0 && k === 0) ? 0 : -1; });
    etiquetas.forEach(function (et, k) { et.classList.toggle('on', k === i); });
    var dp = DEPS[i];
    lectorDep.textContent = dp.nom;
    lectorAntes.innerHTML = dp.antes;
    lectorAntes.classList.toggle('sf', !!dp.nuevoAntes);
    lectorAhora.textContent = dp.ahora;
    // el rótulo de la oficina se rehace con puntos: el nombre del departamento que toca
    if (titOfi && titOfiT) { titOfiT.textContent = dp.nom.toUpperCase(); var g = geometria(titOfiT, titOfi); tituloOfi.forma(g.texto, g.fuente, g.xs, g.base); }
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
    if (dp.nuevoAntes) b.classList.add('sf');
    b.addEventListener('click', function () { vaA(i); });
    b.addEventListener('keydown', function (e) {
      var k = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (k) { e.preventDefault(); var j = (i + k + DEPS.length) % DEPS.length; botones[j].focus(); elige(j); }
    });
    depsEl.appendChild(b); botones.push(b);
    // la etiqueta flotante sobre la sala (atajo de ratón; el teclado usa las pestañas)
    var et = document.createElement('button');
    et.type = 'button'; et.tabIndex = -1; et.className = 'etq' + (dp.nuevoAntes ? ' sf' : ''); et.textContent = dp.nom;
    et.addEventListener('click', function () { vaA(i); });
    etqEl.appendChild(et); etiquetas.push(et);
  });
  etqIA = document.createElement('span'); etqIA.className = 'etq etq-ia sf'; etqIA.innerHTML = 'YaQu <i>IA</i>'; etqEl.appendChild(etqIA);
  addEventListener('scroll', ofiScroll, { passive: true });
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
  addEventListener('resize', tamFondo);
  if (fondo) {
    if (reduce) {
      var pendiente = false;
      addEventListener('scroll', function () { if (pendiente) return; pendiente = true; requestAnimationFrame(function () { pendiente = false; pintaFondo(0); }); }, { passive: true });
    } else requestAnimationFrame(marco);
  } else if (etqEl) etqEl.remove();

  /* ── el faldón: el icono de cada herramienta, difuminado; al pasar el ratón se forma con puntos ── */
  var ICONOS = { // simple-icons 16.40.0 (CC0 1.0), https://cdn.jsdelivr.net/npm/simple-icons@16.40.0/icons/<slug>.svg — marcas de sus dueños: ver docs/master/SCRUM-2002.md
    'nodedotjs': 'M11.998,24c-0.321,0-0.641-0.084-0.922-0.247l-2.936-1.737c-0.438-0.245-0.224-0.332-0.08-0.383 c0.585-0.203,0.703-0.25,1.328-0.604c0.065-0.037,0.151-0.023,0.218,0.017l2.256,1.339c0.082,0.045,0.197,0.045,0.272,0l8.795-5.076 c0.082-0.047,0.134-0.141,0.134-0.238V6.921c0-0.099-0.053-0.192-0.137-0.242l-8.791-5.072c-0.081-0.047-0.189-0.047-0.271,0 L3.075,6.68C2.99,6.729,2.936,6.825,2.936,6.921v10.15c0,0.097,0.054,0.189,0.139,0.235l2.409,1.392 c1.307,0.654,2.108-0.116,2.108-0.89V7.787c0-0.142,0.114-0.253,0.256-0.253h1.115c0.139,0,0.255,0.112,0.255,0.253v10.021 c0,1.745-0.95,2.745-2.604,2.745c-0.508,0-0.909,0-2.026-0.551L2.28,18.675c-0.57-0.329-0.922-0.945-0.922-1.604V6.921 c0-0.659,0.353-1.275,0.922-1.603l8.795-5.082c0.557-0.315,1.296-0.315,1.848,0l8.794,5.082c0.57,0.329,0.924,0.944,0.924,1.603 v10.15c0,0.659-0.354,1.273-0.924,1.604l-8.794,5.078C12.643,23.916,12.324,24,11.998,24z M19.099,13.993 c0-1.9-1.284-2.406-3.987-2.763c-2.731-0.361-3.009-0.548-3.009-1.187c0-0.528,0.235-1.233,2.258-1.233 c1.807,0,2.473,0.389,2.747,1.607c0.024,0.115,0.129,0.199,0.247,0.199h1.141c0.071,0,0.138-0.031,0.186-0.081 c0.048-0.054,0.074-0.123,0.067-0.196c-0.177-2.098-1.571-3.076-4.388-3.076c-2.508,0-4.004,1.058-4.004,2.833 c0,1.925,1.488,2.457,3.895,2.695c2.88,0.282,3.103,0.703,3.103,1.269c0,0.983-0.789,1.402-2.642,1.402 c-2.327,0-2.839-0.584-3.011-1.742c-0.02-0.124-0.126-0.215-0.253-0.215h-1.137c-0.141,0-0.254,0.112-0.254,0.253 c0,1.482,0.806,3.248,4.655,3.248C17.501,17.007,19.099,15.91,19.099,13.993z',
    'typescript': 'M1.125 0C.502 0 0 .502 0 1.125v21.75C0 23.498.502 24 1.125 24h21.75c.623 0 1.125-.502 1.125-1.125V1.125C24 .502 23.498 0 22.875 0zm17.363 9.75c.612 0 1.154.037 1.627.111a6.38 6.38 0 0 1 1.306.34v2.458a3.95 3.95 0 0 0-.643-.361 5.093 5.093 0 0 0-.717-.26 5.453 5.453 0 0 0-1.426-.2c-.3 0-.573.028-.819.086a2.1 2.1 0 0 0-.623.242c-.17.104-.3.229-.393.374a.888.888 0 0 0-.14.49c0 .196.053.373.156.529.104.156.252.304.443.444s.423.276.696.41c.273.135.582.274.926.416.47.197.892.407 1.266.628.374.222.695.473.963.753.268.279.472.598.614.957.142.359.214.776.214 1.253 0 .657-.125 1.21-.373 1.656a3.033 3.033 0 0 1-1.012 1.085 4.38 4.38 0 0 1-1.487.596c-.566.12-1.163.18-1.79.18a9.916 9.916 0 0 1-1.84-.164 5.544 5.544 0 0 1-1.512-.493v-2.63a5.033 5.033 0 0 0 3.237 1.2c.333 0 .624-.03.872-.09.249-.06.456-.144.623-.25.166-.108.29-.234.373-.38a1.023 1.023 0 0 0-.074-1.089 2.12 2.12 0 0 0-.537-.5 5.597 5.597 0 0 0-.807-.444 27.72 27.72 0 0 0-1.007-.436c-.918-.383-1.602-.852-2.053-1.405-.45-.553-.676-1.222-.676-2.005 0-.614.123-1.141.369-1.582.246-.441.58-.804 1.004-1.089a4.494 4.494 0 0 1 1.47-.629 7.536 7.536 0 0 1 1.77-.201zm-15.113.188h9.563v2.166H9.506v9.646H6.789v-9.646H3.375z',
    'postgresql': 'M23.5594 14.7228a.5269.5269 0 0 0-.0563-.1191c-.139-.2632-.4768-.3418-1.0074-.2321-1.6533.3411-2.2935.1312-2.5256-.0191 1.342-2.0482 2.445-4.522 3.0411-6.8297.2714-1.0507.7982-3.5237.1222-4.7316a1.5641 1.5641 0 0 0-.1509-.235C21.6931.9086 19.8007.0248 17.5099.0005c-1.4947-.0158-2.7705.3461-3.1161.4794a9.449 9.449 0 0 0-.5159-.0816 8.044 8.044 0 0 0-1.3114-.1278c-1.1822-.0184-2.2038.2642-3.0498.8406-.8573-.3211-4.7888-1.645-7.2219.0788C.9359 2.1526.3086 3.8733.4302 6.3043c.0409.818.5069 3.334 1.2423 5.7436.4598 1.5065.9387 2.7019 1.4334 3.582.553.9942 1.1259 1.5933 1.7143 1.7895.4474.1491 1.1327.1441 1.8581-.7279.8012-.9635 1.5903-1.8258 1.9446-2.2069.4351.2355.9064.3625 1.39.3772a.0569.0569 0 0 0 .0004.0041 11.0312 11.0312 0 0 0-.2472.3054c-.3389.4302-.4094.5197-1.5002.7443-.3102.064-1.1344.2339-1.1464.8115-.0025.1224.0329.2309.0919.3268.2269.4231.9216.6097 1.015.6331 1.3345.3335 2.5044.092 3.3714-.6787-.017 2.231.0775 4.4174.3454 5.0874.2212.5529.7618 1.9045 2.4692 1.9043.2505 0 .5263-.0291.8296-.0941 1.7819-.3821 2.5557-1.1696 2.855-2.9059.1503-.8707.4016-2.8753.5388-4.1012.0169-.0703.0357-.1207.057-.1362.0007-.0005.0697-.0471.4272.0307a.3673.3673 0 0 0 .0443.0068l.2539.0223.0149.001c.8468.0384 1.9114-.1426 2.5312-.4308.6438-.2988 1.8057-1.0323 1.5951-1.6698zM2.371 11.8765c-.7435-2.4358-1.1779-4.8851-1.2123-5.5719-.1086-2.1714.4171-3.6829 1.5623-4.4927 1.8367-1.2986 4.8398-.5408 6.108-.13-.0032.0032-.0066.0061-.0098.0094-2.0238 2.044-1.9758 5.536-1.9708 5.7495-.0002.0823.0066.1989.0162.3593.0348.5873.0996 1.6804-.0735 2.9184-.1609 1.1504.1937 2.2764.9728 3.0892.0806.0841.1648.1631.2518.2374-.3468.3714-1.1004 1.1926-1.9025 2.1576-.5677.6825-.9597.5517-1.0886.5087-.3919-.1307-.813-.5871-1.2381-1.3223-.4796-.839-.9635-2.0317-1.4155-3.5126zm6.0072 5.0871c-.1711-.0428-.3271-.1132-.4322-.1772.0889-.0394.2374-.0902.4833-.1409 1.2833-.2641 1.4815-.4506 1.9143-1.0002.0992-.126.2116-.2687.3673-.4426a.3549.3549 0 0 0 .0737-.1298c.1708-.1513.2724-.1099.4369-.0417.156.0646.3078.26.3695.4752.0291.1016.0619.2945-.0452.4444-.9043 1.2658-2.2216 1.2494-3.1676 1.0128zm2.094-3.988-.0525.141c-.133.3566-.2567.6881-.3334 1.003-.6674-.0021-1.3168-.2872-1.8105-.8024-.6279-.6551-.9131-1.5664-.7825-2.5004.1828-1.3079.1153-2.4468.079-3.0586-.005-.0857-.0095-.1607-.0122-.2199.2957-.2621 1.6659-.9962 2.6429-.7724.4459.1022.7176.4057.8305.928.5846 2.7038.0774 3.8307-.3302 4.7363-.084.1866-.1633.3629-.2311.5454zm7.3637 4.5725c-.0169.1768-.0358.376-.0618.5959l-.146.4383a.3547.3547 0 0 0-.0182.1077c-.0059.4747-.054.6489-.115.8693-.0634.2292-.1353.4891-.1794 1.0575-.11 1.4143-.8782 2.2267-2.4172 2.5565-1.5155.3251-1.7843-.4968-2.0212-1.2217a6.5824 6.5824 0 0 0-.0769-.2266c-.2154-.5858-.1911-1.4119-.1574-2.5551.0165-.5612-.0249-1.9013-.3302-2.6462.0044-.2932.0106-.5909.019-.8918a.3529.3529 0 0 0-.0153-.1126 1.4927 1.4927 0 0 0-.0439-.208c-.1226-.4283-.4213-.7866-.7797-.9351-.1424-.059-.4038-.1672-.7178-.0869.067-.276.1831-.5875.309-.9249l.0529-.142c.0595-.16.134-.3257.213-.5012.4265-.9476 1.0106-2.2453.3766-5.1772-.2374-1.0981-1.0304-1.6343-2.2324-1.5098-.7207.0746-1.3799.3654-1.7088.5321a5.6716 5.6716 0 0 0-.1958.1041c.0918-1.1064.4386-3.1741 1.7357-4.4823a4.0306 4.0306 0 0 1 .3033-.276.3532.3532 0 0 0 .1447-.0644c.7524-.5706 1.6945-.8506 2.802-.8325.4091.0067.8017.0339 1.1742.081 1.939.3544 3.2439 1.4468 4.0359 2.3827.8143.9623 1.2552 1.9315 1.4312 2.4543-1.3232-.1346-2.2234.1268-2.6797.779-.9926 1.4189.543 4.1729 1.2811 5.4964.1353.2426.2522.4522.2889.5413.2403.5825.5515.9713.7787 1.2552.0696.087.1372.1714.1885.245-.4008.1155-1.1208.3825-1.0552 1.717-.0123.1563-.0423.4469-.0834.8148-.0461.2077-.0702.4603-.0994.7662zm.8905-1.6211c-.0405-.8316.2691-.9185.5967-1.0105a2.8566 2.8566 0 0 0 .135-.0406 1.202 1.202 0 0 0 .1342.103c.5703.3765 1.5823.4213 3.0068.1344-.2016.1769-.5189.3994-.9533.6011-.4098.1903-1.0957.333-1.7473.3636-.7197.0336-1.0859-.0807-1.1721-.151zm.5695-9.2712c-.0059.3508-.0542.6692-.1054 1.0017-.055.3576-.112.7274-.1264 1.1762-.0142.4368.0404.8909.0932 1.3301.1066.887.216 1.8003-.2075 2.7014a3.5272 3.5272 0 0 1-.1876-.3856c-.0527-.1276-.1669-.3326-.3251-.6162-.6156-1.1041-2.0574-3.6896-1.3193-4.7446.3795-.5427 1.3408-.5661 2.1781-.463zm.2284 7.0137a12.3762 12.3762 0 0 0-.0853-.1074l-.0355-.0444c.7262-1.1995.5842-2.3862.4578-3.4385-.0519-.4318-.1009-.8396-.0885-1.2226.0129-.4061.0666-.7543.1185-1.0911.0639-.415.1288-.8443.1109-1.3505.0134-.0531.0188-.1158.0118-.1902-.0457-.4855-.5999-1.938-1.7294-3.253-.6076-.7073-1.4896-1.4972-2.6889-2.0395.5251-.1066 1.2328-.2035 2.0244-.1859 2.0515.0456 3.6746.8135 4.8242 2.2824a.908.908 0 0 1 .0667.1002c.7231 1.3556-.2762 6.2751-2.9867 10.5405zm-8.8166-6.1162c-.025.1794-.3089.4225-.6211.4225a.5821.5821 0 0 1-.0809-.0056c-.1873-.026-.3765-.144-.5059-.3156-.0458-.0605-.1203-.178-.1055-.2844.0055-.0401.0261-.0985.0925-.1488.1182-.0894.3518-.1226.6096-.0867.3163.0441.6426.1938.6113.4186zm7.9305-.4114c.0111.0792-.049.201-.1531.3102-.0683.0717-.212.1961-.4079.2232a.5456.5456 0 0 1-.075.0052c-.2935 0-.5414-.2344-.5607-.3717-.024-.1765.2641-.3106.5611-.352.297-.0414.6111.0088.6356.1851z',
    'railway': 'M.113 10.27A13.026 13.026 0 000 11.48h18.23c-.064-.125-.15-.237-.235-.347-3.117-4.027-4.793-3.677-7.19-3.78-.8-.034-1.34-.048-4.524-.048-1.704 0-3.555.005-5.358.01-.234.63-.459 1.24-.567 1.737h9.342v1.216H.113v.002zm18.26 2.426H.009c.02.326.05.645.094.961h16.955c.754 0 1.179-.429 1.315-.96zm-17.318 4.28s2.81 6.902 10.93 7.024c4.855 0 9.027-2.883 10.92-7.024H1.056zM11.988 0C7.5 0 3.593 2.466 1.531 6.108l4.75-.005v-.002c3.71 0 3.849.016 4.573.047l.448.016c1.563.052 3.485.22 4.996 1.364.82.621 2.007 1.99 2.712 2.965.654.902.842 1.94.396 2.934-.408.914-1.289 1.458-2.353 1.458H.391s.099.42.249.886h22.748A12.026 12.026 0 0024 12.005C24 5.377 18.621 0 11.988 0z',
    'cloudflare': 'M16.5088 16.8447c.1475-.5068.0908-.9707-.1553-1.3154-.2246-.3164-.6045-.499-1.0615-.5205l-8.6592-.1123a.1559.1559 0 0 1-.1333-.0713c-.0283-.042-.0351-.0986-.021-.1553.0278-.084.1123-.1484.2036-.1562l8.7359-.1123c1.0351-.0489 2.1601-.8868 2.5537-1.9136l.499-1.3013c.0215-.0561.0293-.1128.0147-.168-.5625-2.5463-2.835-4.4453-5.5499-4.4453-2.5039 0-4.6284 1.6177-5.3876 3.8614-.4927-.3658-1.1187-.5625-1.794-.499-1.2026.119-2.1665 1.083-2.2861 2.2856-.0283.31-.0069.6128.0635.894C1.5683 13.171 0 14.7754 0 16.752c0 .1748.0142.3515.0352.5273.0141.083.0844.1475.1689.1475h15.9814c.0909 0 .1758-.0645.2032-.1553l.12-.4268zm2.7568-5.5634c-.0771 0-.1611 0-.2383.0112-.0566 0-.1054.0415-.127.0976l-.3378 1.1744c-.1475.5068-.0918.9707.1543 1.3164.2256.3164.6055.498 1.0625.5195l1.8437.1133c.0557 0 .1055.0263.1329.0703.0283.043.0351.1074.0214.1562-.0283.084-.1132.1485-.204.1553l-1.921.1123c-1.041.0488-2.1582.8867-2.5527 1.914l-.1406.3585c-.0283.0713.0215.1416.0986.1416h6.5977c.0771 0 .1474-.0489.169-.126.1122-.4082.1757-.837.1757-1.2803 0-2.6025-2.125-4.727-4.7344-4.727',
    'github': 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
    'whatsapp': 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',
    'resend': 'M14.679 0c4.648 0 7.413 2.765 7.413 6.434s-2.765 6.434-7.413 6.434H12.33L24 24h-8.245l-8.88-8.44c-.636-.588-.93-1.273-.93-1.86 0-.831.587-1.565 1.713-1.883l4.574-1.224c1.737-.465 2.936-1.81 2.936-3.572 0-2.153-1.761-3.4-3.939-3.4H0V0z'
  };
  if (!finoPuntero) html.classList.add('tactil');
  document.querySelectorAll('.herr[data-icono]').forEach(function (li) {
    var d = ICONOS[li.getAttribute('data-icono')];
    if (!d || !window.Path2D) return;
    var S = 52, dpr = Math.min(devicePixelRatio || 1, 2), cv = document.createElement('canvas');
    cv.className = 'herr-cv'; cv.setAttribute('aria-hidden', 'true'); cv.width = S * dpr; cv.height = S * dpr;
    li.insertBefore(cv, li.firstChild);
    var o = document.createElement('canvas'); o.width = o.height = 96;
    var oc = o.getContext('2d'); oc.scale(4, 4); oc.fill(new Path2D(d));
    var dat = oc.getImageData(0, 0, 96, 96).data, pts = [];
    for (var y = 1.5; y < 96; y += 3) for (var x = 1.5; x < 96; x += 3) {
      if (dat[(Math.floor(y) * 96 + Math.floor(x)) * 4 + 3] > 100) pts.push({ tx: x / 96 * S, ty: y / 96 * S, sx: S / 2 + (Math.random() - 0.5) * S * 1.6, sy: S / 2 + (Math.random() - 0.5) * S * 1.6, dl: Math.random() * 0.3 });
    }
    var cx = cv.getContext('2d'), t0 = -1;
    function pinta(t) {
      var k = t0 < 0 ? 1 : acota((t - t0) / 800, 0, 1.3);
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, S, S);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i], q = acota((k - p.dl) / 0.75, 0, 1), e = 1 - Math.pow(1 - q, 3);
        cx.fillStyle = VERDE(p.tx / S, 0.3 + 0.7 * e);
        cx.beginPath(); cx.arc(p.sx + (p.tx - p.sx) * e, p.sy + (p.ty - p.sy) * e, 0.7 + 0.35 * e, 0, 6.2832); cx.fill();
      }
      return k < 1.3;
    }
    pinta(0);
    if (!reduce && finoPuntero) li.addEventListener('pointerenter', function () {
      t0 = performance.now();
      requestAnimationFrame(function bucle(t) { if (pinta(t)) requestAnimationFrame(bucle); });
    });
  });
  /* ── ⑥ el recibo: la impresora lo saca al llegar ────────────────────────────────────────── */
  var imp = document.getElementById('impresora');
  if (imp && !reduce && 'IntersectionObserver' in window) {
    var ioImp = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { imp.classList.add('impreso'); ioImp.disconnect(); } }, { threshold: 0.35 });
    ioImp.observe(imp);
  } else if (imp) imp.classList.add('impreso');

  /* ── ⑦ el cursor: puntitos que nacen a su paso y se unen entre sí (nada en táctil ni con movimiento reducido) ─ */
  var curCv = document.getElementById('cursor');
  if (curCv && !reduce && finoPuntero && curCv.getContext) {
    var cx2 = curCv.getContext('2d'), puntos = [], cdpr = 1, corre = false, px = -1e4, py = -1e4, ultX = -1e4, ultY = -1e4;
    var tamCur = function () { cdpr = Math.min(devicePixelRatio || 1, 2); curCv.width = Math.round(innerWidth * cdpr); curCv.height = Math.round(innerHeight * cdpr); };
    tamCur(); addEventListener('resize', tamCur);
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
    addEventListener('pointermove', function (e) {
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

  // SCRUM-2003 (S1): cuando su ruta esté en main, aquí va el POST con sus textos firmados. Hasta entonces, el aviso de la v1.
  document.getElementById('form-contacto').addEventListener('submit', function (e) {
    e.preventDefault();
    document.getElementById('form-aviso').hidden = false;
  });
})();
