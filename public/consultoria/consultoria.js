// public/consultoria/consultoria.js — SCRUM-1959: el script de la página de consultorías, fuera del HTML
// porque la CSP que se va a aplicar es `script-src 'self'` (SCRUM-1637/1866).
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) { try { document.body.classList.add('anim'); } catch (e) {} }

  /* escena 3D del hero: la pila del sistema, rotación idle + lerp al ratón (spec D.3.1) */
  (function escena() {
    var c = document.getElementById('campo');
    if (!window.THREE) { c.remove(); return; }
    try {
      var ren = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true });
      var esc = new THREE.Scene();
      var cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
      function tam() {
        ren.setSize(innerWidth, innerHeight, false);
        ren.setPixelRatio(Math.min(devicePixelRatio, 2));
        cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
      }
      tam(); window.addEventListener('resize', tam);
      var grupo = new THREE.Group(); esc.add(grupo);
      var matSig = new THREE.LineBasicMaterial({ color: 0x46ffa6, transparent: true, opacity: 0.5 });
      var matTen = new THREE.LineBasicMaterial({ color: 0x46ffa6, transparent: true, opacity: 0.14 });
      var capas3 = [];
      for (var i = 0; i < 4; i++) {
        var g = new THREE.Group();
        g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(4.6, 0.16, 4.6)), matSig));
        for (var k = 0; k < 7; k++) {
          var s = 0.22 + ((i * 7 + k) % 4) * 0.1;
          var cubo = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s, s, s)), matTen);
          cubo.position.set((((i * 13 + k * 29) % 36) / 10) - 1.8, 0.1 + s / 2, (((i * 31 + k * 17) % 36) / 10) - 1.8);
          g.add(cubo);
        }
        grupo.add(g); capas3.push(g);
      }
      var rejilla = new THREE.GridHelper(16, 24, 0x17b86b, 0x14231b);
      rejilla.material.transparent = true; rejilla.material.opacity = 0.2;
      rejilla.position.y = -2.4; esc.add(rejilla);
      grupo.position.x = 2.1;
      cam.position.set(6.2, 4.6, 6.2); cam.lookAt(2.1, 0, 0);
      var mO = 0, nO = 0, mD = 0, nD = 0;
      window.addEventListener('pointermove', function (e) {
        mD = (e.clientX / innerWidth - 0.5) * 2; nD = (e.clientY / innerHeight - 0.5) * 2;
      });
      var t0 = 0;
      function marco(t) {
        var dt = Math.min((t - t0) / 1000 || 0, 0.05); t0 = t;
        mO += (mD - mO) * 0.05; nO += (nD - nO) * 0.05;
        var sc = Math.min((scrollY || 0) / (innerHeight * 1.4), 1);
        var sep = 0.3 + sc * 1.1;
        for (var i = 0; i < 4; i++) capas3[i].position.y = (i - 1.5) * sep;
        grupo.rotation.y += dt * 0.1;
        cam.position.x = 6.2 + mO * 0.6; cam.position.y = 4.6 - nO * 0.45 - sc * 1.1;
        cam.lookAt(2.1, 0, 0);
        ren.render(esc, cam);
        if (!reduce) requestAnimationFrame(marco);
      }
      if (reduce) marco(16); else requestAnimationFrame(marco);
    } catch (e) { try { c.remove(); } catch (e2) {} }
  })();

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

  /* una revelación por sección (spec D.3.3) */
  var secs = document.querySelectorAll('.sec');
  if ('IntersectionObserver' in window && !reduce) {
    try {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } });
      }, { threshold: 0.3 });
      secs.forEach(function (el) { io.observe(el); });
      setTimeout(function () { secs.forEach(function (el) { el.classList.add('vis'); }); }, 3000);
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
    setTimeout(function () { cifras.forEach(cuenta); }, 4000);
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

      var girado = 0, t1 = 0, visto = false;
      function marco3(t) {
        var dt = Math.min((t - t1) / 1000 || 0, 0.05); t1 = t;
        if (!reduce) { girado += dt * 0.08; }
        var rad = 14.2;
        cam.position.set(Math.sin(0.76 + Math.sin(girado) * 0.18) * rad, 8.2, Math.cos(0.76 + Math.sin(girado) * 0.18) * rad * 0.82);
        cam.lookAt(0, 0, 0.4);
        ren.render(esc, cam);
        if (!reduce && visto) requestAnimationFrame(marco3);
      }
      function arranca() { if (visto) return; visto = true; tam(); window.addEventListener('resize', tam); if (reduce) { marco3(16); } else requestAnimationFrame(marco3); }
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es, obs) {
          es.forEach(function (e) { if (e.isIntersecting) { arranca(); obs.disconnect(); } });
        }, { threshold: 0.1 }).observe(cv);
        setTimeout(arranca, 4000);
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
