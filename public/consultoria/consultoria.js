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

  /* ── el logo: tres variantes dentro de la marca (verde vivo → cian del logo de YaQu); ?logo=1|2|3 ── */
  var vLogo = +((/[?&]logo=([123])/.exec(location.search) || [])[1] || 1);
  html.classList.add('logo-v' + vLogo);
  function logoSvg(v, id) {
    var g = '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22c55e"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs>';
    var mezcla = function (t) { var a = [34, 197, 94], b = [34, 211, 238]; return 'rgb(' + a.map(function (x, k) { return Math.round(x + (b[k] - x) * t); }).join(',') + ')'; };
    var s = '', k;
    if (v === 1) { // sello: el disco de la marca con su órbita de puntos
      for (k = 0; k < 18; k++) { var a = k / 18 * 6.2832 - 1.2; s += '<circle cx="' + (17 + 15.4 * Math.cos(a)).toFixed(2) + '" cy="' + (17 + 15.4 * Math.sin(a)).toFixed(2) + '" r="' + (0.55 + 0.55 * (k / 17)).toFixed(2) + '" fill="#46FFA6" opacity="' + (0.25 + 0.75 * (k / 17)).toFixed(2) + '"/>'; }
      return '<svg class="logo-m" viewBox="0 0 34 34" aria-hidden="true">' + g + '<circle cx="17" cy="17" r="11.6" fill="url(#' + id + ')"/><text x="17" y="21.1" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-weight="800" font-size="10.5" letter-spacing="-.4" fill="#052e16">YQ</text>' + s + '</svg><span class="logo-w">Ya<i>Qu</i></span>';
    }
    if (v === 2) { // la Q hecha de puntos
      for (k = 0; k < 16; k++) { var b = k / 16 * 6.2832 - 1.57; s += '<circle cx="' + (10 + 8 * Math.cos(b)).toFixed(2) + '" cy="' + (11 + 8 * Math.sin(b)).toFixed(2) + '" r="1.7" fill="' + mezcla(k / 15) + '"/>'; }
      s += '<circle cx="15.6" cy="16.8" r="1.5" fill="#22d3ee"/><circle cx="18.4" cy="19.6" r="1.25" fill="#22d3ee" opacity=".8"/><circle cx="21" cy="22.2" r="1" fill="#22d3ee" opacity=".55"/>';
      return '<span class="logo-w">Ya</span><svg class="logo-q" viewBox="0 0 23 23" aria-hidden="true">' + s + '</svg><span class="logo-w"><i>u</i></span>';
    }
    // 3 · monograma en matriz de puntos: una Q encendida en una rejilla de 5 × 5
    var Q = ['01110', '10001', '10101', '10010', '01101'];
    for (var f = 0; f < 5; f++) for (var c = 0; c < 5; c++) {
      var on = Q[f][c] === '1';
      s += '<circle cx="' + (4 + c * 6.5) + '" cy="' + (4 + f * 6.5) + '" r="' + (on ? 2.3 : 1.2) + '" fill="' + (on ? 'url(#' + id + ')' : '#2A2C33') + '"/>';
    }
    var g3 = '<defs><linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="34" y2="34"><stop offset="0" stop-color="#22c55e"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs>';
    return '<svg class="logo-m" viewBox="0 0 34 34" aria-hidden="true">' + g3 + s + '</svg><span class="logo-w">Ya<i>Qu</i></span>';
  }
  document.querySelectorAll('[data-logo]').forEach(function (el, k) { el.innerHTML = logoSvg(vLogo, 'lg' + k); });
  document.querySelectorAll('.logo-elige a').forEach(function (a) { if (a.textContent === String(vLogo)) a.setAttribute('aria-current', 'true'); });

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
    recibo:   { e: 5, d: [-0.6, -0.62, 0.32, 0.5], m: [0.6, -0.55, 0.3, 0.25], rx: -0.06, ry: 0.3, spin: 0, b: 2 }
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
  if (!intro.activa) cuentaCifras();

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
    if (reduce) pintaFondo(0);
  }
  DEPS.forEach(function (dp, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false'); b.id = 'dep-' + dp.id;
    b.setAttribute('aria-controls', 'ofi-lector'); b.tabIndex = i === 0 ? 0 : -1;
    b.textContent = dp.nom;
    if (dp.nuevoAntes) b.classList.add('sf');
    b.addEventListener('click', function () { elige(i); });
    b.addEventListener('keydown', function (e) {
      var k = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (k) { e.preventDefault(); var j = (i + k + DEPS.length) % DEPS.length; botones[j].focus(); elige(j); }
    });
    depsEl.appendChild(b); botones.push(b);
    // la etiqueta flotante sobre la sala (atajo de ratón; el teclado usa las pestañas)
    var et = document.createElement('button');
    et.type = 'button'; et.tabIndex = -1; et.className = 'etq' + (dp.nuevoAntes ? ' sf' : ''); et.textContent = dp.nom;
    et.addEventListener('click', function () { elige(i); });
    etqEl.appendChild(et); etiquetas.push(et);
  });
  etqIA = document.createElement('span'); etqIA.className = 'etq etq-ia sf'; etqIA.innerHTML = 'YaQu <i>IA</i>'; etqEl.appendChild(etqIA);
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

  /* ── el faldón: se duplica la cinta para que el bucle no tenga costura ─────────────────────── */
  var cinta = document.getElementById('faldon-cinta');
  if (cinta && !reduce) {
    Array.prototype.slice.call(cinta.children).forEach(function (li) { var c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); cinta.appendChild(c); });
  }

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
