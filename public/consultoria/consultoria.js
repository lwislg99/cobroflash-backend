// public/consultoria/consultoria.js — SCRUM-1959: el script de la página de consultorías, fuera del HTML
// porque la CSP que se va a aplicar es `script-src 'self'` (SCRUM-1637/1866).
// SCRUM-2002 (v3, fase B): ① intro con un cerebro de luz que se completa (saltable; sin intro con
// movimiento reducido) · ② un solo fondo de partículas que cambia de forma con el scroll (cerebro →
// departamentos → campo) · ③ el método como cable · ④ la oficina que se toca · ⑤ la esfera de la IA
// propia · ⑥ el recibo del diagnóstico. Motor de partículas propio: /consultoria/particulas.js.
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var html = document.documentElement;
  if (/[?&]limpio\b/.test(location.search)) html.classList.add('limpio');
  if (!reduce) document.body.classList.add('anim');
  function acota(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function suave(x) { x = acota(x, 0, 1); return x * x * (3 - 2 * x); }
  var movil = function () { return innerWidth < 760; };
  var P = window.Particulas;

  /* ── ② el fondo: un lienzo fijo; su forma la decide la sección que está en pantalla ───────── */
  var fondoCv = document.getElementById('fondo');
  var fondo = null;
  try {
    if (P) fondo = P.motor(fondoCv, {
      n: movil() ? 6500 : 12000, semilla: 11,
      estados: [P.formas.cerebro, P.formas.cumulos, P.formas.campo, P.formas.nube],
      // el cerebro se completa de atrás hacia delante, con un poco de desorden
      umbral: function (i, x, y, z, rnd) { return acota((z / 1.1 + 1) / 2, 0, 1) * 0.78 + rnd() * 0.2; }
    });
  } catch (e) { fondo = null; }
  if (!fondo) { try { fondoCv.remove(); } catch (e) {} }

  // parámetros de cada estado: [alpha, escala escritorio, escala móvil, centro y, deriva, tamaño, centro x en escritorio]
  var ESTADOS = [
    [1.0, 0.95, 0.56, 0.03, 0.012, 1.0, 0],
    [0.7, 0.62, 0.46, 0.0, 0.02, 1.0, 0.42],
    [0.32, 0.9, 0.9, 0.0, 0.05, 0.9, 0]
  ];
  var anclas = Array.prototype.slice.call(document.querySelectorAll('[data-estado]'));
  function pesos() {
    var w = [0, 0, 0, 0], v = innerHeight * 0.5, prev = null;
    for (var i = 0; i < anclas.length; i++) {
      var r = anclas[i].getBoundingClientRect(), c = { y: (r.top + r.bottom) / 2, e: +anclas[i].getAttribute('data-estado') };
      if (c.y >= v) {
        if (!prev) { w[c.e] = 1; return w; }
        var f = suave(((v - prev.y) / (c.y - prev.y) - 0.3) / 0.4);
        w[prev.e] += 1 - f; w[c.e] += f; return w;
      }
      prev = c;
    }
    w[prev ? prev.e : 2] = 1; return w;
  }
  var raton = { x: 0, y: 0, ax: 0, ay: 0 };
  addEventListener('pointermove', function (e) { raton.x = e.clientX / innerWidth - 0.5; raton.y = e.clientY / innerHeight - 0.5; }, { passive: true });

  var intro = { activa: false, t0: 0, dur: 2900, build: 2 };
  function pintaFondo(t) {
    if (!fondo) return;
    var w = intro.activa ? [1, 0, 0, 0] : pesos(), m = movil(), u = { w: w, t: t / 1000, build: intro.build };
    var a = 0, esc = 0, cy = 0, der = 0, sz = 0, cx = 0;
    for (var k = 0; k < 3; k++) { var E = ESTADOS[k]; a += w[k] * E[0]; esc += w[k] * (m ? E[2] : E[1]); cy += w[k] * E[3]; der += w[k] * E[4]; sz += w[k] * E[5]; cx += w[k] * (m ? 0 : E[6]); }
    raton.ax += (raton.x - raton.ax) * 0.05; raton.ay += (raton.y - raton.ay) * 0.05;
    u.alpha = a; u.esc = esc; u.cy = cy; u.cx = cx; u.deriva = reduce ? 0 : der; u.sz = sz;
    u.rotY = (reduce ? 0.6 : 0.6 + t / 1000 * 0.11) + raton.ax * 0.5;
    u.rotX = -0.22 + raton.ay * 0.18;
    fondo.pinta(u);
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
  }
  if (fondo && !reduce && !location.hash) {
    intro.activa = true; intro.build = 0; intro.t0 = performance.now();
    introEl.hidden = false; introUi.hidden = false;
    fondoCv.classList.add('arriba'); document.body.classList.add('intro-on');
    document.getElementById('intro-saltar').addEventListener('click', cierraIntro);
    addEventListener('keydown', function (e) { if (e.key === 'Escape') cierraIntro(); });
    setTimeout(cierraIntro, 4200); // salida de emergencia
  }

  /* bucle único de animación (sin movimiento reducido): fondo + intro */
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
  tamFondo();
  addEventListener('resize', tamFondo);
  if (fondo) {
    if (reduce) {
      var pendiente = false;
      addEventListener('scroll', function () { if (pendiente) return; pendiente = true; requestAnimationFrame(function () { pendiente = false; pintaFondo(0); }); }, { passive: true });
    } else requestAnimationFrame(marco);
  }

  /* ── revelado suave de las secciones (sólo con movimiento) ───────────────────────────────── */
  if (!reduce && 'IntersectionObserver' in window) {
    var ioRev = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('dentro'); ioRev.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.sec > *, .fases > li').forEach(function (el) { el.classList.add('revela'); ioRev.observe(el); });
  }

  /* ── ③ el cable del método: se enciende con el scroll y baja hasta la oficina ─────────────── */
  var cable = document.getElementById('cable'), svg = document.getElementById('cable-svg');
  var nodos = Array.prototype.slice.call(document.querySelectorAll('#fases .nodo'));
  var lis = Array.prototype.slice.call(document.querySelectorAll('#fases > li'));
  var NS = 'http://www.w3.org/2000/svg', base, luz, largo = 1, hitos = [];
  function trazaCable() {
    var rc = cable.getBoundingClientRect(), W = rc.width, H = rc.height;
    var c = nodos.map(function (n) { var r = n.getBoundingClientRect(); return [r.left + r.width / 2 - rc.left, r.top + r.height / 2 - rc.top]; });
    if (!c.length) return;
    var u = c[c.length - 1], d, vertical = Math.abs(c[0][0] - u[0]) < 4;
    if (vertical) {
      d = 'M' + c[0][0] + ',0 L' + u[0] + ',' + u[1] + ' C' + u[0] + ',' + (u[1] + (H - u[1]) * 0.6) + ' ' + W / 2 + ',' + (u[1] + (H - u[1]) * 0.4) + ' ' + W / 2 + ',' + H;
      hitos = c.map(function (p) { return p[1]; });
    } else {
      // recto por las cinco fases, baja por el margen derecho y vuelve por debajo hasta el centro
      var m = Math.max(16, (W - 1200) / 4 + 16), r = 36, xr = W - m, yb = H - 8;
      d = 'M0,' + u[1] + ' L' + (xr - r) + ',' + u[1] + ' Q' + xr + ',' + u[1] + ' ' + xr + ',' + (u[1] + r) +
          ' L' + xr + ',' + (yb - r) + ' Q' + xr + ',' + yb + ' ' + (xr - r) + ',' + yb + ' L' + W / 2 + ',' + yb + ' L' + W / 2 + ',' + H;
      hitos = c.map(function (p) { return p[0]; });
    }
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    if (!base) {
      base = document.createElementNS(NS, 'path'); base.setAttribute('class', 'base');
      luz = document.createElementNS(NS, 'path'); luz.setAttribute('class', 'luz');
      svg.appendChild(base); svg.appendChild(luz);
    }
    base.setAttribute('d', d); luz.setAttribute('d', d);
    largo = luz.getTotalLength();
    luz.style.strokeDasharray = largo + ' ' + largo;
    enciendeCable();
  }
  function enciendeCable() {
    if (!luz) return;
    var r = cable.getBoundingClientRect();
    var p = reduce ? 1 : acota((innerHeight * 0.62 - r.top) / r.height, 0, 1);
    luz.style.strokeDashoffset = String(largo * (1 - p));
    var hecho = p * largo;
    lis.forEach(function (li, i) { li.classList.toggle('on', hitos[i] <= hecho + 1); });
  }
  if (cable && svg) {
    trazaCable();
    addEventListener('resize', trazaCable);
    if (!reduce) addEventListener('scroll', enciendeCable, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(trazaCable);
  }

  /* ── ④ la oficina: seis departamentos conectados al mismo sistema; se toca ────────────────── */
  var DEPS = [
    { id: 'direccion', nom: 'Dirección', g: [0, 0], antes: 'el margen se conoce a fin de mes · decisiones sin dato · <b>todo depende de una persona</b>', ahora: 'el margen de cada trabajo, al día · decisiones con dato · el sistema no depende de una persona' },
    { id: 'oficina', nom: 'Oficina', g: [1, 0], antes: 'presupuesto escrito 2 veces · firmas perseguidas por teléfono · <b>horas sin valorar</b>', ahora: 'el presupuesto se escribe una vez · el cliente firma desde su móvil · cada hora queda valorada' },
    { id: 'administracion', nom: 'Administración', g: [2, 0], antes: 'datos copiados de una hoja a otra · cobros revisados a mano · <b>cierres de mes eternos</b>', nuevoAntes: true, ahora: 'cada dato se escribe una vez · los cobros pendientes, a la vista · el mes se cierra con un informe' },
    { id: 'comercial', nom: 'Comercial', g: [0, 2], antes: 'consultas perdidas en el móvil · el cliente pregunta dos veces · <b>nadie sabe en qué punto está</b>', nuevoAntes: true, ahora: 'cada consulta, registrada · el cliente sabe en qué punto está · seguimiento sin perseguir a nadie' },
    { id: 'compras', nom: 'Compras', g: [1, 2], antes: 'tickets perdidos · pedidos por whatsapp · <b>nadie sabe el coste real</b>', ahora: 'cada ticket, con su foto · pedidos con su historial · el coste real de cada trabajo' },
    { id: 'calle', nom: 'Calle', g: [2, 2], antes: 'partes en papel · fotos en el móvil personal · <b>material apuntado de memoria</b>', ahora: 'partes desde el móvil, con foto · las fotos, guardadas en su trabajo · el material, apuntado en el momento' }
  ];
  var ofi = document.getElementById('ofi'), depsEl = document.getElementById('ofi-deps');
  var sel = -1, sobre = -1, botones = [], salas = [], salasEl = document.getElementById('ofi-salas');
  var lectorDep = document.getElementById('ofi-dep'), lectorAntes = document.getElementById('ofi-antes'), lectorAhora = document.getElementById('ofi-ahora');
  function elige(i) {
    sel = i;
    botones.forEach(function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); b.tabIndex = k === i || (i < 0 && k === 0) ? 0 : -1; });
    salas.forEach(function (et, k) { et.classList.toggle('on', k === i); });
    var dp = DEPS[i];
    lectorDep.textContent = dp.nom;
    lectorAntes.innerHTML = dp.antes;
    lectorAntes.classList.toggle('sf', !!dp.nuevoAntes);
    lectorAhora.textContent = dp.ahora;
    if (reduce) pintaOfi(0);
  }
  DEPS.forEach(function (dp, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false'); b.id = 'dep-' + dp.id;
    b.setAttribute('aria-controls', 'ofi-lector'); b.tabIndex = i === 0 ? 0 : -1;
    b.textContent = dp.nom;
    if (dp.nuevoAntes) b.classList.add('sf');
    b.addEventListener('click', function () { elige(i); });
    b.addEventListener('keydown', function (e) {
      var k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (k) { e.preventDefault(); var j = (i + k + DEPS.length) % DEPS.length; botones[j].focus(); elige(j); }
    });
    depsEl.appendChild(b); botones.push(b);
    var et = document.createElement('span');
    et.className = 'ofi-sala' + (dp.nuevoAntes ? ' sf' : ''); et.textContent = dp.nom;
    salasEl.appendChild(et); salas.push(et);
  });

  var ctx = ofi && ofi.getContext('2d'), OW = 0, OH = 0, TW = 0, OX = 0, OY = 0, odpr = 1;
  function tamOfi() {
    if (!ctx) return;
    odpr = Math.min(devicePixelRatio || 1, 2);
    var r = ofi.getBoundingClientRect(); OW = r.width; OH = r.height;
    ofi.width = Math.round(OW * odpr); ofi.height = Math.round(OH * odpr);
    var ancho = OW > 900;
    TW = Math.min(OW * (ancho ? 0.8 : 0.86) / 3, OH * (ancho ? 0.78 : 0.8) / 1.5 * 0.98);
    OX = OW * (ancho ? 0.58 : 0.5); OY = OH / 2 - 0.75 * TW + TW * (ancho ? 0.2 : 0.12);
    // los nombres de cada sala, en HTML encima del plano (el lienzo no lleva texto)
    salas.forEach(function (et, i) {
      var p = iso(DEPS[i].g[0] + 0.66, DEPS[i].g[1] + 0.66, 0);
      et.style.left = (ofi.offsetLeft + p[0]) + 'px'; et.style.top = (ofi.offsetTop + p[1]) + 'px';
    });
    if (reduce) pintaOfi(0);
  }
  function iso(x, y, h) { return [OX + (x - y) * TW / 2, OY + (x + y) * TW / 4 - (h || 0) * TW]; }
  function poli(pts, relleno, trazo) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (relleno) { ctx.fillStyle = relleno; ctx.fill(); }
    if (trazo) { ctx.strokeStyle = trazo; ctx.stroke(); }
  }
  function caja(x, y, w, d, h, z, tapa, lado1, lado2) {
    var a = iso(x, y, z), b = iso(x + w, y, z), c = iso(x + w, y + d, z), e = iso(x, y + d, z);
    var a2 = iso(x, y, z + h), b2 = iso(x + w, y, z + h), c2 = iso(x + w, y + d, z + h), e2 = iso(x, y + d, z + h);
    poli([b, c, c2, b2], lado1); poli([e, c, c2, e2], lado2); poli([a2, b2, c2, e2], tapa);
  }
  function pintaOfi(t) {
    if (!ctx || !OW) return;
    var s = t / 1000;
    ctx.setTransform(odpr, 0, 0, odpr, 0, 0);
    ctx.clearRect(0, 0, OW, OH);
    ctx.lineWidth = 1;
    // el suelo común
    poli([iso(-0.05, -0.05), iso(3.05, -0.05), iso(3.05, 3.05), iso(-0.05, 3.05)], '#0C0F0E', '#1B211E');
    var nucleo = iso(1.5, 1.5, 0);
    // los hilos de cada departamento al sistema, con paquetes de datos que viajan
    DEPS.forEach(function (dp, i) {
      var c = iso(dp.g[0] + 0.5, dp.g[1] + 0.5, 0.02), on = i === sel || i === sobre;
      ctx.strokeStyle = on ? 'rgba(70,255,166,.75)' : 'rgba(70,255,166,.22)';
      ctx.lineWidth = on ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(nucleo[0], nucleo[1]); ctx.stroke();
      for (var k = 0; k < 3; k++) {
        var f = (s * 0.32 + k / 3 + i * 0.17) % 1, ida = (i + k) % 2 === 0;
        var q = ida ? f : 1 - f;
        var px = c[0] + (nucleo[0] - c[0]) * q, py = c[1] + (nucleo[1] - c[1]) * q;
        ctx.fillStyle = on ? '#B8FFDC' : 'rgba(70,255,166,.85)';
        ctx.beginPath(); ctx.arc(px, py, on ? 3 : 2.2, 0, 6.2832); ctx.fill();
      }
    });
    ctx.lineWidth = 1;
    // las salas, de atrás hacia delante
    var orden = DEPS.map(function (d, i) { return i; }).sort(function (a, b) { return (DEPS[a].g[0] + DEPS[a].g[1]) - (DEPS[b].g[0] + DEPS[b].g[1]); });
    orden.forEach(function (i) {
      var dp = DEPS[i], x = dp.g[0] + 0.07, y = dp.g[1] + 0.07, L = 0.86, on = i === sel, hov = i === sobre;
      poli([iso(x, y), iso(x + L, y), iso(x + L, y + L), iso(x, y + L)], on ? '#12271D' : (hov ? '#131A17' : '#111315'), on ? '#46FFA6' : (hov ? '#2F6B4E' : '#262A2F'));
      // dos paredes bajas al fondo
      poli([iso(x, y), iso(x + L, y), iso(x + L, y, 0.16), iso(x, y, 0.16)], '#16191C', '#262A2F');
      poli([iso(x, y), iso(x, y + L), iso(x, y + L, 0.16), iso(x, y, 0.16)], '#131518', '#262A2F');
      var brillo = 0.55 + 0.45 * Math.sin(s * 2.4 + i * 1.3);
      if (dp.id === 'calle') { // la furgoneta
        caja(x + 0.18, y + 0.3, 0.5, 0.3, 0.2, 0.02, '#D9DCDA', '#9FA4A2', '#7D8280');
        caja(x + 0.62, y + 0.32, 0.12, 0.26, 0.14, 0.02, '#C9CDCB', '#8E9391', '#6E7371');
        ctx.fillStyle = 'rgba(70,255,166,' + (0.4 + 0.5 * brillo).toFixed(2) + ')';
        var fl = iso(x + 0.74, y + 0.36, 0.08); ctx.fillRect(fl[0] - 2, fl[1] - 2, 4, 4);
      } else {
        for (var m = 0; m < 2; m++) { // mesas con pantalla
          var mx = x + 0.16 + m * 0.38, my = y + 0.42;
          caja(mx, my, 0.26, 0.16, 0.09, 0, '#2A2E33', '#1D2024', '#17191C');
          var sc = iso(mx + 0.13, my + 0.03, 0.2);
          ctx.fillStyle = 'rgba(70,255,166,' + ((on ? 0.55 : 0.25) + 0.4 * brillo * (m ? 1 : 0.7)).toFixed(2) + ')';
          ctx.fillRect(sc[0] - 7, sc[1] - 5, 14, 9);
        }
      }
      // la persona que trabaja: va y viene por la sala
      var ph = s * 0.5 + i * 2.1, wx = x + 0.3 + 0.28 * (0.5 + 0.5 * Math.sin(ph)), wy = y + 0.72 + 0.06 * Math.cos(ph * 1.3);
      var pie = iso(wx, wy, 0), cabeza = iso(wx, wy, 0.17);
      ctx.strokeStyle = '#8C9196'; ctx.lineWidth = Math.max(2, TW * 0.03); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pie[0], pie[1]); ctx.lineTo(cabeza[0], cabeza[1] + TW * 0.03); ctx.stroke();
      ctx.fillStyle = '#E8EAEA'; ctx.beginPath(); ctx.arc(cabeza[0], cabeza[1], Math.max(2.5, TW * 0.028), 0, 6.2832); ctx.fill();
      ctx.lineWidth = 1;
    });
    // el sistema, en el centro: un núcleo que late
    var lat = 1 + 0.08 * Math.sin(s * 3);
    var cima = iso(1.5, 1.5, 0.36 + 0.03 * Math.sin(s * 1.5));
    var hz = ctx.createRadialGradient(cima[0], cima[1], 0, cima[0], cima[1], TW * 0.5 * lat);
    hz.addColorStop(0, 'rgba(70,255,166,.55)'); hz.addColorStop(1, 'rgba(70,255,166,0)');
    ctx.fillStyle = hz; ctx.beginPath(); ctx.arc(cima[0], cima[1], TW * 0.5 * lat, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = 'rgba(70,255,166,.5)'; ctx.beginPath(); ctx.moveTo(nucleo[0], nucleo[1]); ctx.lineTo(cima[0], cima[1]); ctx.stroke();
    ctx.fillStyle = '#46FFA6'; ctx.beginPath(); ctx.arc(cima[0], cima[1], TW * 0.07, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#EFFFF6'; ctx.beginPath(); ctx.arc(cima[0], cima[1], TW * 0.032, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = 'rgba(70,255,166,.35)';
    ctx.beginPath(); ctx.ellipse(nucleo[0], nucleo[1], TW * 0.34 * lat, TW * 0.17 * lat, 0, 0, 6.2832); ctx.stroke();
  }
  function salaEn(ev) {
    var r = ofi.getBoundingClientRect(), mx = ev.clientX - r.left - OX, my = ev.clientY - r.top - OY;
    var gx = (mx / (TW / 2) + my / (TW / 4)) / 2, gy = (my / (TW / 4) - mx / (TW / 2)) / 2;
    for (var i = 0; i < DEPS.length; i++) if (gx >= DEPS[i].g[0] && gx < DEPS[i].g[0] + 1 && gy >= DEPS[i].g[1] && gy < DEPS[i].g[1] + 1) return i;
    return -1;
  }
  if (ctx) {
    ofi.addEventListener('click', function (e) { var i = salaEn(e); if (i >= 0) elige(i); });
    ofi.addEventListener('pointermove', function (e) { var i = salaEn(e); if (i !== sobre) { sobre = i; if (reduce) pintaOfi(0); } });
    ofi.addEventListener('pointerleave', function () { sobre = -1; if (reduce) pintaOfi(0); });
    tamOfi();
    addEventListener('resize', tamOfi);
    var ofiVisible = false, ofiCorre = false;
    function bucleOfi(t) { if (!ofiVisible || document.hidden) { ofiCorre = false; return; } pintaOfi(t); requestAnimationFrame(bucleOfi); }
    if (!reduce && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        ofiVisible = es[0].isIntersecting;
        if (ofiVisible && !ofiCorre) { ofiCorre = true; requestAnimationFrame(bucleOfi); }
      }).observe(ofi);
    } else pintaOfi(0);
  }

  /* ── ⑤ la esfera de la IA propia: se condensa al llegar y gira despacio ──────────────────── */
  var esCv = document.getElementById('esfera'), esf = null;
  try {
    if (P) esf = P.motor(esCv, {
      n: movil() ? 6000 : 10000, semilla: 23, dprMax: 2,
      estados: [P.formas.esfera, P.formas.nube, P.formas.nube, P.formas.nube],
      umbral: function (i, x, y, z, rnd) { return Math.sqrt(x * x + y * y + z * z) * 0.6 + rnd() * 0.35; }
    });
  } catch (e) { esf = null; }
  if (esf) {
    var esVisible = false, esCorre = false, esT0 = -1;
    var pintaEsfera = function (t) {
      var b = reduce ? 2 : (esT0 < 0 ? 0 : 1.12 * (1 - Math.pow(1 - acota((t - esT0) / 2200, 0, 1), 3)));
      esf.pinta({ w: [1, 0, 0, 0], t: t / 1000, build: b, rotY: reduce ? 0.4 : t / 1000 * 0.22, rotX: -0.25, esc: 0.6, alpha: 1, sz: 1.15, deriva: reduce ? 0 : 0.008 });
    };
    var bucleEs = function (t) { if (!esVisible || document.hidden) { esCorre = false; return; } if (esT0 < 0) esT0 = t; pintaEsfera(t); requestAnimationFrame(bucleEs); };
    var tamEs = function () { esf.tam(); if (reduce) pintaEsfera(0); };
    tamEs(); addEventListener('resize', tamEs);
    if (!reduce && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        esVisible = es[0].isIntersecting;
        if (esVisible && !esCorre) { esCorre = true; requestAnimationFrame(bucleEs); }
      }, { threshold: 0.2 }).observe(esCv);
    }
  } else if (esCv) { try { esCv.remove(); } catch (e) {} }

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
