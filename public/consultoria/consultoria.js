// public/consultoria/consultoria.js — SCRUM-1959: el script de la página de consultorías, fuera del HTML
// porque la CSP que se va a aplicar es `script-src 'self'` (SCRUM-1637/1866).
// SCRUM-2002 (v2): ① cortinilla que se levanta al pintar la escena · ② escena GLB a pantalla completa
// con viaje al hacer scroll · ③ el método como pila (números medidos en reactbits) · el resto, de la v1.
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) { try { document.body.classList.add('anim'); } catch (e) {} }
  function acota(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* ① la cortinilla: se levanta cuando la escena ha pintado su primer cuadro, o a los 6 s pase lo que pase */
  var telon = document.getElementById('telon');
  var telonAvance = document.getElementById('telon-avance');
  var abierto = false;
  function abrir() {
    if (abierto) return; abierto = true;
    if (telonAvance) telonAvance.style.transform = 'scaleX(1)';
    telon.classList.add('fuera');
    document.body.classList.add('abierto');
    setTimeout(function () { telon.classList.add('ido'); }, reduce ? 350 : 1200);
  }
  setTimeout(abrir, 6000);

  /* ② la escena del héroe: GLB de Blender con bloom; al bajar, la cámara viaja y se encienden caos → IA → orden */
  var hero = document.getElementById('hero');
  var heroTxt = document.getElementById('hero-txt');
  var pista = document.getElementById('scrollpista');
  var cvE = document.getElementById('escena');
  if (!reduce) hero.classList.add('vivo');
  var heroP = 0;
  function heroScroll() {
    if (reduce) return;
    var r = hero.getBoundingClientRect();
    var recorrido = Math.max(1, r.height - innerHeight);
    heroP = acota(-r.top / recorrido, 0, 1);
    var fuera = acota((heroP - 0.6) / 0.3, 0, 1);
    heroTxt.style.opacity = String(1 - fuera);
    heroTxt.style.transform = 'translate3d(0,' + (-heroP * 70).toFixed(1) + 'px,0)';
    pista.style.opacity = String(acota(1 - heroP * 6, 0, 1));
  }

  (function escena() {
    var T = window.THREE;
    if (!T || !T.GLTFLoader || !T.EffectComposer || !T.RenderPass || !T.UnrealBloomPass) { cvE.remove(); abrir(); return; }
    try {
      var R = new T.WebGLRenderer({ canvas: cvE, antialias: true, powerPreference: 'high-performance' });
      R.outputEncoding = T.sRGBEncoding;
      R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.95;
      var S = new T.Scene();
      S.background = new T.Color(0x050608); S.fog = new T.Fog(0x050608, 34, 82);
      var cam = new T.PerspectiveCamera(32, 1, 0.1, 220);
      S.add(new T.AmbientLight(0x3a4456, 0.5));
      var luzK = new T.DirectionalLight(0xbccdf2, 1.15); luzK.position.set(12, 18, -10); S.add(luzK);
      var luzR = new T.DirectionalLight(0x39f09a, 0.4); luzR.position.set(-12, 9, 8); S.add(luzR);
      var luzC = new T.DirectionalLight(0xffa868, 0.6); luzC.position.set(-10, 8, 6); S.add(luzC);
      var composer = new T.EffectComposer(R);
      composer.addPass(new T.RenderPass(S, cam));
      var bloom = new T.UnrealBloomPass(new T.Vector2(1, 1), 0.55, 0.45, 0.55);
      composer.addPass(bloom);

      var FUERZA = { acento: 1.6, hilo: 1.5, caos_hilo: 1.5, caos_nodo: 2.0, orden_rail: 1.5, orden_dato: 1.6, ventana: 0.6, marca: 0.7, grid: 0.5, caos_peana: 0.5, borde: 1.4 };
      var zonas = { caos: [], ia: [], orden: [] };
      var nivel = { caos: 1, ia: 1, orden: 1 }, tono = { caos: 1, ia: 1, orden: 1 };
      function zonaDe(n) {
        if (n.indexOf('caos') === 0) return 'caos';
        if (n.indexOf('ia_') === 0) return 'ia';
        if (n.indexOf('orden') === 0 || n.indexOf('rail_') === 0) return 'orden';
        return null;
      }

      var ancho = 1, alto = 1;
      function medida() {
        var w = cvE.clientWidth || innerWidth, h = cvE.clientHeight || innerHeight;
        if (w === ancho && h === alto) return;
        ancho = w; alto = h;
        var movil = w < 760;
        R.setPixelRatio(Math.min(devicePixelRatio || 1, movil ? 1.5 : 1.75));
        R.setSize(w, h, false); composer.setSize(w, h);
        cam.aspect = w / h; cam.fov = movil ? 54 : 33;
        /* la escena se aparta del titular: a la derecha en escritorio, abajo en el móvil */
        if (movil) cam.setViewOffset(w, h, w * 0.04, -h * 0.27, w, h);
        else cam.setViewOffset(w, h, -w * 0.23, h * 0.02, w, h);
        cam.updateProjectionMatrix();
        pinta();
      }

      /* giro: solo, despacio; con el ratón, un leve paralaje; arrastrando, a mano */
      var giro = 0, manual = -1e9, arrastre = null, mX = 0, mY = 0, pX = 0, pY = 0;
      cvE.addEventListener('pointerdown', function (e) { arrastre = { x: e.clientX, g: giro }; try { cvE.setPointerCapture(e.pointerId); } catch (e2) {} });
      cvE.addEventListener('pointermove', function (e) {
        if (arrastre) { giro = arrastre.g + (e.clientX - arrastre.x) * 0.005; manual = performance.now(); if (reduce) pinta(); }
      });
      function suelta() { arrastre = null; }
      cvE.addEventListener('pointerup', suelta); cvE.addEventListener('pointercancel', suelta);
      window.addEventListener('pointermove', function (e) { mX = (e.clientX / innerWidth - 0.5) * 2; mY = (e.clientY / innerHeight - 0.5) * 2; });

      var mira = new T.Vector3(0, 1.1, 0);
      function pinta() {
        var a = giro + 0.79 + heroP * 0.55 + pX * 0.06;
        var d = 27 - heroP * 6.5;
        cam.position.set(Math.cos(a) * d, 14.5 - heroP * 4.2 - pY * 0.5, Math.sin(a) * d);
        cam.lookAt(mira);
        composer.render();
      }
      function enciende(dt) {
        var activa = reduce ? null : (heroP < 0.14 ? null : heroP < 0.42 ? 'caos' : heroP < 0.7 ? 'ia' : 'orden');
        var k = Math.min(1, dt * 5);
        Object.keys(zonas).forEach(function (z) {
          var on = z === activa;
          var nObj = on ? 1.9 : (activa ? 0.5 : 1), tObj = activa && !on ? 0.45 : 1;
          nivel[z] += (nObj - nivel[z]) * k; tono[z] += (tObj - tono[z]) * k;
          zonas[z].forEach(function (o) {
            o.material.emissiveIntensity = o.userData.e0 * nivel[z];
            o.material.color.copy(o.userData.c0).multiplyScalar(tono[z]);
          });
        });
      }

      var visible = true, corriendo = false, t0 = 0, cargada = false;
      function cuadro(t) {
        if (!visible || document.hidden || reduce) { corriendo = false; return; }
        requestAnimationFrame(cuadro);
        var dt = Math.min(0.05, (t - t0) / 1000 || 0); t0 = t;
        if (!arrastre && t - manual > 5000) giro += dt * 0.05;
        pX += (mX - pX) * 0.05; pY += (mY - pY) * 0.05;
        enciende(dt);
        pinta();
      }
      function arranca() { if (corriendo || reduce || !cargada) return; corriendo = true; t0 = performance.now(); requestAnimationFrame(cuadro); }
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) arranca(); }, { rootMargin: '80px' }).observe(hero);
      }
      document.addEventListener('visibilitychange', function () { if (!document.hidden) arranca(); });
      window.addEventListener('resize', medida);

      new T.GLTFLoader().load('/consultoria/escena.glb', function (g) {
        S.add(g.scene);
        g.scene.traverse(function (o) {
          if (!o.isMesh) return;
          o.material = o.material.clone();
          var mn = (o.material.name || '').split('.')[0];
          if (FUERZA[mn] != null && o.material.emissive) o.material.emissiveIntensity = FUERZA[mn];
          var z = zonaDe(o.name) || zonaDe((o.parent && o.parent.name) || '');
          if (z) zonas[z].push(o);
          o.userData.c0 = o.material.color.clone();
          o.userData.e0 = o.material.emissiveIntensity || 1;
        });
        cargada = true;
        medida(); pinta();
        requestAnimationFrame(function () {
          cvE.classList.add('listo');
          setTimeout(abrir, reduce ? 0 : 280);
          arranca();
        });
      }, function (ev) {
        if (telonAvance && ev && ev.lengthComputable && ev.total) telonAvance.style.transform = 'scaleX(' + (0.92 * ev.loaded / ev.total).toFixed(3) + ')';
      }, function () { cvE.remove(); abrir(); });
      medida();
    } catch (e) { try { cvE.remove(); } catch (e2) {} abrir(); }
  })();

  /* ③ el método como pila. Números medidos en pro.reactbits.dev/docs/components/scroll-stack (10-dic):
     por cada nivel que una tarjeta queda debajo, escala −0,07, sube 26 px, desenfoque 4 px y brillo −0,28;
     la que entra sube desde el 126,53 % de su alto; a 3 niveles, se oculta. Un tramo de pantalla por tarjeta. */
  var pila = document.getElementById('pila');
  var cartas = Array.prototype.slice.call(pila.querySelectorAll('.carta'));
  var marcas = Array.prototype.slice.call(pila.querySelectorAll('.pila-marcas i'));
  var N = cartas.length;
  if (!reduce) pila.classList.add('viva');
  function pilaScroll() {
    if (reduce) return;
    var r = pila.getBoundingClientRect(), vh = innerHeight;
    if (r.bottom < -vh || r.top > vh * 2) return;
    var P = acota(-r.top / vh, 0, N - 1);
    var e = cartas.map(function (c, k) { return k === 0 ? 1 : acota((P - (k - 1) - 0.08) / 0.84, 0, 1); });
    var frente = 0;
    for (var k = 0; k < N; k++) {
      var c = cartas[k];
      if (e[k] >= 0.5) frente = k;
      if (e[k] < 1) {
        c.style.visibility = 'visible';
        c.style.transform = 'translate3d(0,' + ((1 - e[k]) * 126.53).toFixed(2) + '%,0)';
        c.style.filter = 'none';
        continue;
      }
      var d = 0;
      for (var j = k + 1; j < N; j++) d += e[j];
      if (d >= 3) { c.style.visibility = 'hidden'; continue; }
      c.style.visibility = 'visible';
      c.style.transform = 'translate3d(0,' + (-26 * d).toFixed(2) + 'px,0) scale(' + (1 - 0.07 * d).toFixed(4) + ')';
      c.style.filter = d > 0.001 ? 'blur(' + (4 * d).toFixed(2) + 'px) brightness(' + (1 - 0.28 * d).toFixed(3) + ')' : 'none';
    }
    marcas.forEach(function (m, i) { m.classList.toggle('on', i === frente); });
  }

  /* un solo bucle de scroll para el héroe y la pila */
  var pendiente = false;
  function alScroll() {
    if (pendiente) return; pendiente = true;
    requestAnimationFrame(function () { pendiente = false; heroScroll(); pilaScroll(); });
  }
  window.addEventListener('scroll', alScroll, { passive: true });
  window.addEventListener('resize', alScroll);
  alScroll();

  /* hilos del cursor (firmado por el fundador, SCRUM-1959) */
  (function hilos() {
    var c2 = document.getElementById('hilos');
    if (!c2 || reduce) { c2 && c2.remove(); return; }
    var x2 = c2.getContext('2d');
    var W2 = 0, H2 = 0, ps = [], mX = -9999, mY = -9999;
    function tam2() { W2 = c2.width = innerWidth; H2 = c2.height = innerHeight; }
    tam2(); window.addEventListener('resize', tam2);
    for (var i = 0; i < 70; i++) ps.push({ x: Math.random() * 1800, y: Math.random() * 1200, a: Math.random() * 6.28 });
    window.addEventListener('pointermove', function (e) { mX = e.clientX; mY = e.clientY; });
    (function marco2() {
      x2.clearRect(0, 0, W2, H2);
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i];
        p.a += 0.004; p.x += Math.cos(p.a + i) * 0.3; p.y += Math.sin(p.a * 0.9 + i) * 0.26;
        var dx = p.x % (W2 || 1), dy = p.y % (H2 || 1); if (dx < 0) dx += W2; if (dy < 0) dy += H2;
        var ddx = dx - mX, ddy = dy - mY, d2 = ddx * ddx + ddy * ddy;
        var cerca = d2 < 36000;
        x2.fillStyle = cerca ? 'rgba(70,255,166,0.95)' : 'rgba(70,255,166,0.22)';
        x2.fillRect(dx, dy, cerca ? 2.5 : 1.4, cerca ? 2.5 : 1.4);
        if (cerca) {
          x2.strokeStyle = 'rgba(70,255,166,0.15)';
          x2.beginPath(); x2.moveTo(dx, dy); x2.lineTo(mX, mY); x2.stroke();
        }
      }
      requestAnimationFrame(marco2);
    })();
  })();

  /* una revelación por sección: el marco se traza, y el título y sus filas suben */
  var secs = document.querySelectorAll('.sec');
  if ('IntersectionObserver' in window && !reduce) {
    try {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } });
      }, { threshold: 0.2 });
      secs.forEach(function (el) { io.observe(el); });
      setTimeout(function () { secs.forEach(function (el) { el.classList.add('vis'); }); }, 9000);
    } catch (e) { document.body.classList.remove('anim'); }
  }

  /* cifras count-up 1s (spec D.3.4) */
  var cifras = document.querySelectorAll('.cifra b');
  function cuenta(el) {
    if (el.dataset.ok) return; el.dataset.ok = '1';
    var fin = Number(el.getAttribute('data-fin'));
    if (reduce) { el.textContent = fin.toLocaleString('es-ES'); return; }
    var ini = performance.now();
    (function paso(t) {
      var k = Math.min((t - ini) / 1000, 1);
      el.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))).toLocaleString('es-ES');
      if (k < 1) requestAnimationFrame(paso);
    })(ini);
  }
  if ('IntersectionObserver' in window) {
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { cuenta(e.target); io2.unobserve(e.target); } });
    }, { threshold: 0.6 });
    cifras.forEach(function (el) { io2.observe(el); });
    setTimeout(function () { cifras.forEach(cuenta); }, 15000);
  } else { cifras.forEach(cuenta); }

  /* la oficina en 3D: maqueta clay con departamentos que se encienden */
  var DEPS = [
    { id: 'direccion', nom: 'Dirección', lec: 'el margen se conoce a fin de mes · decisiones sin dato · <b>todo depende de una persona</b>' },
    { id: 'oficina', nom: 'Oficina', lec: 'presupuesto escrito 2 veces · firmas perseguidas por teléfono · <b>horas sin valorar</b>' },
    { id: 'compras', nom: 'Compras', lec: 'tickets perdidos · pedidos por whatsapp · <b>nadie sabe el coste real</b>' },
    { id: 'calle', nom: 'Calle', lec: 'partes en papel · fotos en el móvil personal · <b>material apuntado de memoria</b>' }
  ];
  var lDep = document.getElementById('lector-dep'), lLec = document.getElementById('lector-lec');
  var etis = document.getElementById('ofi-etis');
  var ivLec = null, marcaActiva = null;
  function leeDep(d) {
    if (marcaActiva) marcaActiva(d.id);
    Array.prototype.forEach.call(etis.children, function (b) { b.classList.toggle('on', b.dataset.id === d.id); });
    lDep.textContent = d.nom + ' //';
    if (ivLec) clearInterval(ivLec);
    if (reduce) { lLec.innerHTML = d.lec; return; }
    var texto = d.lec.replace(/<[^>]+>/g, ''); var j = 0;
    ivLec = setInterval(function () {
      j += 2;
      lLec.textContent = texto.slice(0, j) + '▮';
      if (j >= texto.length) { lLec.innerHTML = d.lec; clearInterval(ivLec); ivLec = null; }
    }, 11);
  }
  DEPS.forEach(function (d) {
    var b = document.createElement('button');
    b.textContent = d.nom; b.dataset.id = d.id; b.type = 'button';
    b.addEventListener('click', function () { leeDep(d); });
    etis.appendChild(b);
  });

  (function maqueta() {
    var cv = document.getElementById('ofi3d');
    if (!window.THREE) { cv.remove(); return; }
    try {
      var ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
      ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
      var esc = new THREE.Scene();
      var cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      function tam() {
        var r = cv.getBoundingClientRect();
        ren.setSize(r.width, r.height, false);
        ren.setPixelRatio(Math.min(devicePixelRatio, 2));
        cam.aspect = r.width / Math.max(r.height, 1); cam.updateProjectionMatrix();
      }
      esc.add(new THREE.HemisphereLight(0xdfe8e3, 0x0a0a0c, 1.15));
      var sol = new THREE.DirectionalLight(0xffffff, 1.6);
      sol.position.set(6, 10, 4); sol.castShadow = true;
      sol.shadow.mapSize.set(1024, 1024); sol.shadow.camera.left = -9; sol.shadow.camera.right = 9;
      sol.shadow.camera.top = 9; sol.shadow.camera.bottom = -9;
      esc.add(sol);

      var M = function (c) { return new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0 }); };
      var mSuelo = M(0x16171c), mMuro = M(0x24262d), mMesa = M(0x3a3d46), mVerde = new THREE.MeshStandardMaterial({ color: 0x46ffa6, roughness: 0.5, emissive: 0x114d30 });
      var suelo = new THREE.Mesh(new THREE.BoxGeometry(13, 0.3, 9), M(0x101115));
      suelo.position.y = -0.15; suelo.receiveShadow = true; esc.add(suelo);

      function caja(w, h, d, mat, x, y, z, padre, sombra) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z); m.castShadow = sombra !== false; m.receiveShadow = true;
        (padre || esc).add(m); return m;
      }
      var zonas = {};
      function sala(id, x, z, w, d) {
        var g = new THREE.Group(); g.position.set(x, 0, z); esc.add(g);
        var piso = caja(w, 0.12, d, mSuelo.clone(), 0, 0.06, 0, g, false);
        caja(w, 1.1, 0.14, mMuro, 0, 0.55, -d / 2, g);
        caja(0.14, 1.1, d, mMuro, -w / 2, 0.55, 0, g);
        caja(0.14, 1.1, d, mMuro, w / 2, 0.55, 0, g);
        zonas[id] = { g: g, piso: piso };
        return g;
      }
      var gDir = sala('direccion', -4.4, -1.1, 3.4, 5.6);
      caja(1.6, 0.34, 0.9, mMesa, 0, 0.47, -0.6, gDir); caja(0.5, 0.5, 0.5, mMesa, 0.1, 0.25, 0.9, gDir);
      var gOfi = sala('oficina', 0, -1.1, 4.6, 5.6);
      [[-1.1, -1.2], [1.1, -1.2], [-1.1, 0.9], [1.1, 0.9]].forEach(function (p) {
        caja(1.3, 0.34, 0.8, mMesa, p[0], 0.47, p[1], gOfi);
        caja(0.5, 0.08, 0.35, mVerde, p[0], 0.68, p[1] - 0.1, gOfi);
      });
      var gCom = sala('compras', 4.4, -1.1, 3.4, 5.6);
      [-1.4, -0.4, 0.6, 1.6].forEach(function (z) { caja(2.6, 0.5, 0.5, mMesa, 0, 0.4, z, gCom); });
      var gCal = new THREE.Group(); gCal.position.set(0, 0, 3.4); esc.add(gCal);
      zonas['calle'] = { g: gCal, piso: caja(13, 0.02, 2.2, M(0x0c0d10), 0, 0.012, 0, gCal, false) };
      var fur = new THREE.Group(); fur.position.set(-1.6, 0, 0); gCal.add(fur);
      caja(2.3, 0.85, 1.05, M(0xe8e4dc), 0, 0.75, 0, fur);
      caja(0.75, 0.62, 1.0, M(0xd9d4ca), 1.45, 0.62, 0, fur);
      caja(0.78, 0.2, 1.02, mVerde, 0.15, 1.08, 0, fur);
      [[-0.75, 0], [0.8, 0], [1.55, 0]].forEach(function (p) {
        var r = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 20), M(0x1a1b20));
        r.rotation.x = Math.PI / 2; r.position.set(p[0], 0.22, 0.56); r.castShadow = true; fur.add(r);
      });

      cam.position.set(9.5, 8.2, 10.5); cam.lookAt(0, 0, 0.4);
      var rayo = new THREE.Raycaster(), punt = new THREE.Vector2();
      var baseCol = {};
      Object.keys(zonas).forEach(function (k) { baseCol[k] = zonas[k].piso.material.color.getHex(); });
      marcaActiva = function (id) {
        Object.keys(zonas).forEach(function (k) {
          zonas[k].piso.material.color.setHex(k === id ? 0x1d4d35 : baseCol[k]);
          zonas[k].piso.material.emissive = new THREE.Color(k === id ? 0x0c2f1e : 0x000000);
        });
        if (reduce && visto) marco3(16);
      };
      function sondea(e) {
        var r = cv.getBoundingClientRect();
        punt.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        punt.y = -((e.clientY - r.top) / r.height) * 2 + 1;
        rayo.setFromCamera(punt, cam);
        var golpes = rayo.intersectObjects(esc.children, true);
        for (var i = 0; i < golpes.length; i++) {
          var o = golpes[i].object;
          while (o) {
            for (var k in zonas) if (zonas[k].g === o) {
              var d = DEPS.find(function (x) { return x.id === k; });
              if (d && lDep.textContent !== d.nom + ' //') leeDep(d);
              return;
            }
            o = o.parent;
          }
        }
      }
      cv.addEventListener('pointermove', sondea);
      cv.addEventListener('click', sondea);

      var girado = 0, t1 = 0, visto = false, enPantalla = true;
      function marco3(t) {
        var dt = Math.min((t - t1) / 1000 || 0, 0.05); t1 = t;
        if (!reduce) { girado += dt * 0.08; }
        var rad = 14.2;
        cam.position.set(Math.sin(0.76 + Math.sin(girado) * 0.18) * rad, 8.2, Math.cos(0.76 + Math.sin(girado) * 0.18) * rad * 0.82);
        cam.lookAt(0, 0, 0.4);
        ren.render(esc, cam);
        if (!reduce && visto && enPantalla) requestAnimationFrame(marco3);
      }
      function arranca() { if (visto) return; visto = true; tam(); window.addEventListener('resize', function () { tam(); if (reduce) marco3(16); }); if (reduce) { marco3(16); } else requestAnimationFrame(marco3); }
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) {
          es.forEach(function (e) {
            var antes = enPantalla; enPantalla = e.isIntersecting;
            if (e.isIntersecting) { if (!visto) arranca(); else if (!antes && !reduce) requestAnimationFrame(marco3); }
          });
        }, { threshold: 0.05 }).observe(cv);
      } else arranca();
    } catch (e) { try { cv.remove(); } catch (e2) {} }
  })();

  /* los dos botones que llevan al contacto (antes `onclick=` en línea: CSP script-src 'self') */
  document.querySelectorAll('[data-ir]').forEach(function (b) {
    b.addEventListener('click', function () { location.hash = b.getAttribute('data-ir'); });
  });

  document.getElementById('form-contacto').addEventListener('submit', function (e) {
    e.preventDefault();
    document.getElementById('form-aviso').hidden = false;
  });
})();
