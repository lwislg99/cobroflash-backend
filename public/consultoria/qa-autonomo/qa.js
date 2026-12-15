/* public/consultoria/qa-autonomo/qa.js · SCRUM-2054: la demo del caso «Calidad: QA autónomo».
 * SCRUM-2055: tres pestañas más, Logs, Escáneres y Subidas (07 a 09).
 *
 * Todo pasa en el navegador y con datos INVENTADOS de una tienda online de ejemplo («Tienda Demo»):
 * no se pide nada a ningún servidor. Las cifras de aquí no son resultados de nadie.
 * Vanilla, sin dependencias. El texto se pinta con textContent (nunca innerHTML con datos). */
(function () {
  'use strict';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Crea un elemento: h('li', { class: 'x', 'data-a': 1 }, ['texto', otroNodo]). */
  function h(tag, attrs, hijos) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (attrs[k] == null || attrs[k] === false) return;
      if (k === 'class') el.className = attrs[k];
      else el.setAttribute(k, attrs[k] === true ? '' : String(attrs[k]));
    });
    (hijos || []).forEach(function (c) {
      if (c == null || c === false) return;
      el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return el;
  }
  var SVG = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, texto) {
    var el = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, String(attrs[k])); });
    if (texto != null) el.textContent = texto;
    return el;
  }
  function $(id) { return document.getElementById(id); }
  function vaciar(el) { while (el.firstChild) el.removeChild(el.firstChild); }

  /* ── los datos de la tienda de ejemplo ─────────────────────────────────────────────────── */
  var DISPOSITIVOS = [
    { id: 'ordenador', nombre: 'Ordenador', color: '#46FFA6' },
    { id: 'android', nombre: 'Android', color: '#5CC8FF' },
    { id: 'iphone', nombre: 'iPhone', color: '#C3A6FF' }
  ];
  var AREAS = { catalogo: 'Catálogo', buscador: 'Buscador', carrito: 'Carrito', pagos: 'Pagos', usuarios: 'Usuarios' };
  // prioridad: 1, 2 o 3
  var PRUEBAS = [
    { id: 'ficha', area: 'catalogo', t: 'Ver la ficha de un producto', p: 1 },
    { id: 'filtrar', area: 'catalogo', t: 'Filtrar por talla y color', p: 2 },
    { id: 'ordenar', area: 'catalogo', t: 'Ordenar por precio', p: 3 },
    { id: 'buscar', area: 'buscador', t: 'Buscar un producto por su nombre', p: 1 },
    { id: 'sugerencias', area: 'buscador', t: 'Sugerencias al escribir', p: 2 },
    { id: 'sin-res', area: 'buscador', t: 'Búsqueda sin resultados', p: 3 },
    { id: 'anadir', area: 'carrito', t: 'Añadir un producto al carrito', p: 1 },
    { id: 'cantidad', area: 'carrito', t: 'Cambiar la cantidad', p: 1 },
    { id: 'cupon', area: 'carrito', t: 'Aplicar un cupón de descuento', p: 2 },
    { id: 'envio', area: 'carrito', t: 'Envío gratis a partir de 50 €', p: 2 },
    { id: 'pagar', area: 'pagos', t: 'Pagar con una tarjeta de prueba', p: 1 },
    { id: 'rechazo', area: 'pagos', t: 'Un pago rechazado explica el motivo', p: 2 },
    { id: 'alta', area: 'usuarios', t: 'Crear una cuenta', p: 1 },
    { id: 'entrar', area: 'usuarios', t: 'Entrar y salir', p: 1 },
    { id: 'recuperar', area: 'usuarios', t: 'Recuperar la contraseña', p: 2 },
    { id: 'direccion', area: 'usuarios', t: 'Editar la dirección de envío', p: 3 }
  ];
  var CLASIF = {
    fallo: 'Posible fallo',
    entorno: 'Entorno caído',
    datos: 'Falta de datos',
    intermitente: 'Intermitente',
    selector: 'Selector cambiado'
  };

  /** Lo que sale de cada prueba en cada dispositivo. Inventado, y fijo: así la demo se puede repetir. */
  function resultado(prueba, disp, donde, vuelta) {
    if (prueba.id === 'pagar' && donde === 'preproduccion') return { e: 'falla', c: 'entorno', m: 'El servicio de pagos no responde (503). No es la web: el entorno está caído.' };
    if (prueba.id === 'cupon') return { e: 'falla', c: 'fallo', m: 'La página da error 500 al aplicar el cupón. Pasa en los tres dispositivos.' };
    if (prueba.id === 'recuperar' && disp === 'android') return { e: 'revisar', c: 'datos', m: 'No hay ningún usuario de prueba con el correo verificado.' };
    if (prueba.id === 'filtrar' && disp === 'iphone') return { e: 'revisar', c: 'selector', m: 'El botón «Filtros» ahora se llama «Filtrar». La prueba lo buscaba por su nombre antiguo.' };
    if (prueba.id === 'sugerencias' && disp === 'android' && vuelta % 2 === 1) return { e: 'revisar', c: 'intermitente', m: 'Falló a la primera y pasó al repetirla.' };
    return { e: 'pasa' };
  }

  /* ── pestañas ──────────────────────────────────────────────────────────────────────────── */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function activa(tab, foco) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (foco) tab.focus();
    if (tab.id === 't-inicio' && typeof pintaGrafica === 'function') pintaGrafica();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { activa(t, false); });
    t.addEventListener('keydown', function (e) {
      var k = e.key, n = tabs.length, j = null;
      if (k === 'ArrowRight' || k === 'ArrowDown') j = (i + 1) % n;
      else if (k === 'ArrowLeft' || k === 'ArrowUp') j = (i - 1 + n) % n;
      else if (k === 'Home') j = 0;
      else if (k === 'End') j = n - 1;
      if (j == null) return;
      e.preventDefault();
      activa(tabs[j], true);
    });
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ir]');
    if (!b) return;
    activa($('t-' + b.getAttribute('data-ir')), true);
  });

  /* ── 01 · inicio ───────────────────────────────────────────────────────────────────────── */
  // porcentaje en verde de las últimas 10 ejecuciones, por dispositivo (la última es la de hoy)
  var HISTORIA = {
    ordenador: [92, 94, 93, 95, 97, 96, 94, 97, 98, 94],
    android: [86, 88, 87, 90, 91, 89, 90, 93, 92, 88],
    iphone: [84, 85, 88, 87, 89, 90, 88, 91, 90, 88]
  };
  function pintaInicio() {
    var total = PRUEBAS.length;
    // SCRUM-2061b: el HTML ya trae la cifra de PRUEBAS (16) para quien lee la página sin guion; aquí se
    // reescribe desde los datos, y si no hubiera pruebas la frase entera se oculta en vez de decir «0»
    $('ini-total').textContent = String(total);
    $('ini-total-txt').hidden = !total;
    var ul = $('ini-disp');
    vaciar(ul);
    var barras = [];
    DISPOSITIVOS.forEach(function (d) {
      var verdes = PRUEBAS.filter(function (p) { return resultado(p, d.id, 'pruebas', 0).e === 'pasa'; }).length;
      var pct = Math.round(verdes / total * 100);
      var punto = h('i', { 'aria-hidden': 'true' });
      punto.style.background = d.color;
      var relleno = h('i');
      barras.push([relleno, pct]);
      ul.appendChild(h('li', null, [
        h('span', { class: 'd-nom' }, [punto, d.nombre]),
        h('span', { class: 'd-pct' }, [String(pct), h('small', null, ['%'])]),
        h('span', { class: 'd-txt' }, [verdes + ' de ' + total + ' en verde']),
        h('span', { class: 'barra', 'aria-hidden': 'true' }, [relleno])
      ]));
    });
    var llena = function () { barras.forEach(function (b) { b[0].style.width = b[1] + '%'; }); };
    if (reduce) llena(); else requestAnimationFrame(function () { requestAnimationFrame(llena); });

    pintaGrafica();

    var lista = $('ini-hallazgos');
    vaciar(lista);
    HALLAZGOS.slice(0, 3).forEach(function (x) {
      lista.appendChild(h('li', null, [
        h('span', { class: 'chip ' + x.tono }, [x.tipo]),
        h('span', { class: 'm-txt' }, [x.corto]),
        h('span', { class: 'm-n' }, [x.veces + ' veces'])
      ]));
    });
  }
  function pintaGrafica() {
    // el viewBox, al ancho real: así la letra de la gráfica se lee igual en un móvil que en un monitor
    var svg = $('ini-grafica'), W = Math.max(300, Math.min(900, Math.round(svg.getBoundingClientRect().width) || 640)), H = 220, izq = 44, der = 126, arr = 14, aba = 28, min = 80, max = 100;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    Array.prototype.slice.call(svg.querySelectorAll('g')).forEach(function (g) { svg.removeChild(g); });
    var g = s('g', {});
    var x = function (i) { return izq + i * (W - izq - der) / 9; };
    var y = function (v) { return arr + (max - v) * (H - arr - aba) / (max - min); };
    [80, 90, 100].forEach(function (v) {
      g.appendChild(s('line', { class: 'eje', x1: izq, x2: W - der, y1: y(v), y2: y(v) }));
      g.appendChild(s('text', { class: 'eje-t', x: izq - 8, y: y(v) + 4, 'text-anchor': 'end' }, v + '%'));
    });
    g.appendChild(s('text', { class: 'eje-t', x: izq, y: H - 6 }, 'hace 10'));
    g.appendChild(s('text', { class: 'eje-t', x: W - der, y: H - 6, 'text-anchor': 'end' }, 'hoy'));
    // las etiquetas del final, sin pisarse
    var finales = DISPOSITIVOS.map(function (d) { var v = HISTORIA[d.id]; return { d: d, y: y(v[v.length - 1]), v: v[v.length - 1] }; });
    finales.sort(function (a, b) { return a.y - b.y; });
    for (var k = 1; k < finales.length; k++) if (finales[k].y - finales[k - 1].y < 16) finales[k].y = finales[k - 1].y + 16;
    DISPOSITIVOS.forEach(function (d) {
      var v = HISTORIA[d.id];
      var pts = v.map(function (n, i) { return x(i).toFixed(1) + ',' + y(n).toFixed(1); }).join(' ');
      g.appendChild(s('polyline', { class: 'linea', points: pts, stroke: d.color }));
      g.appendChild(s('circle', { cx: x(9), cy: y(v[9]), r: 4, fill: d.color }));
    });
    finales.forEach(function (f) {
      g.appendChild(s('text', { class: 'fin-t', x: W - der + 10, y: f.y + 4, fill: f.d.color }, f.d.nombre + ' ' + f.v + '%'));
    });
    svg.appendChild(g);
    $('ini-grafica-pie').textContent = 'Hoy: ' + DISPOSITIVOS.map(function (d) { var v = HISTORIA[d.id]; return d.nombre + ' ' + v[v.length - 1] + ' %'; }).join(' · ') + '. Datos inventados.';
  }

  /* ── 02 · lanzar pruebas ───────────────────────────────────────────────────────────────── */
  var vuelta = 0, lanzando = false;
  function seleccion() {
    var que = $('l-que').value;
    var prio = (document.querySelector('input[name="l-prio"]:checked') || {}).value || 'todo';
    var disp = Array.prototype.slice.call(document.querySelectorAll('input[name="l-disp"]:checked')).map(function (i) { return i.value; });
    var pruebas = PRUEBAS.filter(function (p) {
      if (que !== 'todo' && p.area !== que) return false;
      if (prio === 'p1') return p.p === 1;
      if (prio === 'p12') return p.p <= 2;
      return true;
    });
    return { donde: $('l-donde').value, pruebas: pruebas, disp: disp };
  }
  function cuentaSeleccion() {
    var sel = seleccion(), n = sel.pruebas.length * sel.disp.length;
    $('l-cuantas').textContent = sel.disp.length ? n + (n === 1 ? ' prueba' : ' pruebas') + ' en total' : 'Elige al menos un dispositivo';
    $('l-lanzar').disabled = lanzando || n === 0;
  }
  ['l-donde', 'l-que'].forEach(function (id) { $(id).addEventListener('change', cuentaSeleccion); });
  Array.prototype.slice.call(document.querySelectorAll('input[name="l-prio"], input[name="l-disp"]')).forEach(function (i) { i.addEventListener('change', cuentaSeleccion); });

  function nombreDisp(id) { for (var i = 0; i < DISPOSITIVOS.length; i++) if (DISPOSITIVOS[i].id === id) return DISPOSITIVOS[i].nombre; return id; }
  var ESTADO_TXT = { pasa: 'Pasa', falla: 'Falla', revisar: 'Revisar' };
  var ESTADO_TONO = { pasa: 'ok', falla: 'mal', revisar: 'ojo' };

  $('form-lanzar').addEventListener('submit', function (e) {
    e.preventDefault();
    if (lanzando) return;
    var sel = seleccion();
    if (!sel.pruebas.length || !sel.disp.length) return;
    lanzando = true; vuelta++;
    $('l-lanzar').disabled = true;
    var pre = $('l-consola-txt'), lista = $('l-lista');
    vaciar(pre); vaciar(lista);
    $('l-resultados').hidden = true;
    $('l-estado').textContent = 'Lanzando ' + sel.pruebas.length * sel.disp.length + ' pruebas…';
    var entorno = sel.donde === 'preproduccion' ? 'preproducción' : 'el entorno de pruebas';
    var lineas = [{ t: '$ lanzar --tienda demo --entorno ' + sel.donde + ' --dispositivos ' + sel.disp.join(','), c: 'c-in' },
      { t: 'Preparando ' + sel.disp.length + (sel.disp.length === 1 ? ' dispositivo' : ' dispositivos') + ' contra ' + entorno + '…' }];
    var filas = [];
    sel.disp.forEach(function (d) {
      sel.pruebas.forEach(function (p) {
        var r = resultado(p, d, sel.donde, vuelta);
        var seg = (0.8 + ((p.t.length * 7 + d.length * 13) % 31) / 10).toFixed(1).replace('.', ',');
        var marca = r.e === 'pasa' ? '✓ pasa' : r.e === 'falla' ? '✕ falla' : '! revisar';
        lineas.push({ t: '[' + nombreDisp(d) + '] ' + p.t + ' … ' + marca + ' (' + seg + ' s)' + (r.c ? '  · ' + CLASIF[r.c] : ''), c: r.e === 'pasa' ? 'c-ok' : r.e === 'falla' ? 'c-mal' : 'c-ojo' });
        filas.push({ p: p, d: d, r: r });
      });
    });
    var paso = reduce ? 0 : Math.max(35, Math.min(140, 4200 / lineas.length));
    var i = 0;
    function una() {
      var l = lineas[i++];
      pre.appendChild(h('span', { class: l.c || null }, [l.t + '\n']));
      pre.scrollTop = pre.scrollHeight;
      if (i < lineas.length) { if (paso) setTimeout(una, paso); else una(); }
      else termina(filas, pre);
    }
    una();
  });
  function termina(filas, pre) {
    var cuenta = { pasa: 0, falla: 0, revisar: 0 };
    filas.forEach(function (f) { cuenta[f.r.e]++; });
    var resumen = cuenta.pasa + ' pasan · ' + cuenta.falla + ' fallan · ' + cuenta.revisar + ' para revisar';
    pre.appendChild(h('span', { class: 'c-in' }, ['Terminado: ' + resumen + '\n']));
    pre.scrollTop = pre.scrollHeight;
    // primero lo que pide atención
    var orden = { falla: 0, revisar: 1, pasa: 2 };
    filas.sort(function (a, b) { return orden[a.r.e] - orden[b.r.e]; });
    var lista = $('l-lista');
    var fila = function (f) {
      return h('li', null, [
        h('div', null, [h('div', { class: 'r-t' }, [f.p.t]), h('div', { class: 'r-d' }, [nombreDisp(f.d) + ' · ' + AREAS[f.p.area] + ' · P' + f.p.p])]),
        h('div', { class: 'r-der' }, [
          f.r.c ? h('span', { class: 'etq' }, [CLASIF[f.r.c]]) : null,
          h('span', { class: 'chip ' + ESTADO_TONO[f.r.e] }, [ESTADO_TXT[f.r.e]])
        ]),
        f.r.m ? h('div', { class: 'r-motivo' }, [f.r.m]) : null
      ]);
    };
    // lo que pide atención, a la vista; lo que pasa, plegado
    var problemas = filas.filter(function (f) { return f.r.e !== 'pasa'; }), verdes = filas.filter(function (f) { return f.r.e === 'pasa'; });
    problemas.forEach(function (f) { lista.appendChild(fila(f)); });
    var plegado = $('l-pasan');
    if (plegado) plegado.parentNode.removeChild(plegado);
    if (verdes.length) {
      $('l-resultados').appendChild(h('details', { class: 'pasan', id: 'l-pasan' }, [
        h('summary', null, [h('span', { class: 'chip ok' }, ['Pasa']), 'Ver las ' + verdes.length + (verdes.length === 1 ? ' prueba que pasa' : ' pruebas que pasan')]),
        h('ul', { class: 'res-lista' }, verdes.map(fila))
      ]));
    }
    $('l-resumen').textContent = resumen;
    $('l-resultados').hidden = false;
    $('l-estado').textContent = 'Terminado: ' + resumen + '.';
    lanzando = false;
    cuentaSeleccion();
  }

  /* ── 03 · versiones ────────────────────────────────────────────────────────────────────── */
  // estado: mal = pendiente de subir · ojo = revisar · igual. «marca» = qué celdas explican el aviso.
  var VERSIONES = [
    { srv: 'carrito', v: ['3.9.0', '3.8.1', '3.7.4', '3.7.4'], estado: 'mal', marca: [1], que: 'Pruebas va por delante: la 3.8.1 está pendiente de subir a preproducción.' },
    { srv: 'pagos', v: ['2.20.0', '2.19.3', '2.19.3', '2.19.1'], estado: 'mal', marca: [2], que: 'Preproducción va por delante de producción: falta subir la 2.19.3.' },
    { srv: 'usuarios', v: ['5.2.0', '5.1.0', '5.1.2', '5.1.0'], estado: 'ojo', marca: [2], que: 'Preproducción tiene una versión más nueva que pruebas. Alguien subió un arreglo directo: conviene mirarlo.' },
    { srv: 'envios', v: ['0.9.4', '0.9.4', '', ''], estado: 'ojo', marca: [1], que: 'Está en pruebas pero no en preproducción. ¿Falta subirlo o todavía no toca?' },
    { srv: 'catalogo', v: ['4.12.0', '4.11.2', '4.11.2', '4.11.2'], estado: 'igual', marca: [], que: 'Igual en pruebas, preproducción y producción. Desarrollo prepara la 4.12.0.' },
    { srv: 'buscador', v: ['1.30.1', '1.30.1', '1.30.1', '1.30.0'], estado: 'mal', marca: [2], que: 'El arreglo 1.30.1 ya está probado. Falta subirlo a producción.' },
    { srv: 'notificaciones', v: ['2.3.0', '2.2.9', '2.2.9', '2.2.9'], estado: 'igual', marca: [], que: 'Igual en pruebas, preproducción y producción.' }
  ];
  var EST_TXT = { mal: 'Pendiente de subir', ojo: 'Revisar', igual: 'Igual' };
  var EST_TONO = { mal: 'mal', ojo: 'ojo', igual: 'gris' };
  var verFiltro = 'todos';
  function pintaVersiones() {
    var cuerpo = $('v-cuerpo');
    vaciar(cuerpo);
    VERSIONES.filter(function (r) { return verFiltro === 'todos' || r.estado !== 'igual'; }).forEach(function (r) {
      var prod = r.v[3];
      var celdas = r.v.map(function (v, i) {
        var cls = 'v';
        if (r.marca.indexOf(i) >= 0) cls += ' ' + (r.estado === 'mal' ? 'mal' : 'ojo');
        else if (v && v !== prod) cls += ' distinta';
        return h('td', { class: cls }, [v || 'no está']);
      });
      cuerpo.appendChild(h('tr', null, [h('td', { class: 'srv' }, [r.srv])].concat(celdas, [
        h('td', { class: 'que' }, [h('span', { class: 'chip ' + EST_TONO[r.estado] }, [EST_TXT[r.estado]]), h('span', { class: 'que-t' }, [r.que])])
      ])));
    });
  }
  Array.prototype.slice.call(document.querySelectorAll('.filtro[data-ver]')).forEach(function (b, _, todos) {
    b.addEventListener('click', function () {
      verFiltro = b.getAttribute('data-ver');
      todos.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      pintaVersiones();
    });
  });

  /* ── 04 · ¿se puede subir? ─────────────────────────────────────────────────────────────── */
  var SUBIDAS = [
    { t: 'Carrito 3.8.1 a preproducción', v: 'rojo', tit: 'Yo no la subiría todavía', sub: 'Hay un fallo nuevo que afecta a la compra.', motivos: [
      ['bloquea', 'Pruebas', '«Aplicar un cupón de descuento» falla en los tres dispositivos.'],
      ['bloquea', 'Hallazgos', 'Error 500 nuevo al aplicar un cupón. Empezó con la 3.8.1.'],
      ['ojo', 'Versiones', 'Desarrollo ya tiene la 3.9.0. Puede que el arreglo venga ahí.'],
      ['bien', 'Resto del carrito', 'Añadir, cambiar cantidades y envío gratis, en verde.']
    ] },
    { t: 'Pagos 2.19.3 a producción', v: 'ambar', tit: 'Se puede subir, pero con ojo', sub: 'Las pruebas pasan, pero hay algo que mirar antes.', motivos: [
      ['bien', 'Pruebas', 'Pagar y pago rechazado, en verde en los tres dispositivos.'],
      ['ojo', 'Entorno', 'Preproducción tuvo el servicio de pagos caído esta mañana. Las pruebas se repitieron después.'],
      ['bien', 'Hallazgos', 'Ningún error nuevo en las páginas de pago.'],
      ['ojo', 'Versiones', 'Producción va dos versiones por detrás (2.19.1). Sube también el cambio de la 2.19.2.']
    ] },
    { t: 'Buscador 1.30.1 a producción', v: 'verde', tit: 'Lista para subir', sub: 'Todo lo que se puede comprobar está en verde.', motivos: [
      ['bien', 'Pruebas', 'Las del buscador pasan en los tres dispositivos.'],
      ['bien', 'Hallazgos', 'El error de consola de /buscar desaparece con la 1.30.1.'],
      ['bien', 'Versiones', 'Desarrollo, pruebas y preproducción tienen la misma versión.'],
      ['ojo', 'Intermitente', '«Sugerencias al escribir» falló una vez en Android y pasó al repetirla. No bloquea.']
    ] }
  ];
  var MOTIVO = { bien: ['ok', 'Bien'], ojo: ['ojo', 'Ojo'], bloquea: ['mal', 'Bloquea'] };
  function pintaSubida() {
    var x = SUBIDAS[Number($('s-subida').value) || 0];
    var caja = $('s-veredicto');
    caja.classList.remove('v-verde', 'v-ambar', 'v-rojo');
    caja.classList.add('v-' + x.v);
    $('s-titulo').textContent = x.tit;
    $('s-sub').textContent = x.sub;
    var ul = $('s-motivos');
    vaciar(ul);
    x.motivos.forEach(function (m) {
      ul.appendChild(h('li', null, [
        h('span', null, [h('span', { class: 'chip ' + MOTIVO[m[0]][0] }, [MOTIVO[m[0]][1]])]),
        h('div', { class: 'mo-t' }, [h('b', null, [m[1]]), h('span', null, [m[2]])])
      ]));
    });
  }
  SUBIDAS.forEach(function (x, i) { $('s-subida').appendChild(h('option', { value: i }, [x.t])); });
  $('s-subida').addEventListener('change', pintaSubida);

  /* ── 05 · hallazgos ────────────────────────────────────────────────────────────────────── */
  var HALLAZGOS = [
    { tipo: 'Error 500', tono: 'mal', corto: 'Error 500 al aplicar un cupón', msg: 'POST /api/cupones → 500 Internal Server Error', donde: 'Carrito · /carrito', veces: 14, ejec: 6, disp: 'Ordenador, Android, iPhone',
      inc: { t: '[Carrito] Error 500 al aplicar un cupón de descuento', pasos: ['Entrar en la tienda con un usuario de prueba.', 'Añadir cualquier producto al carrito.', 'Escribir el cupón ENVIO50 y pulsar «Aplicar».'], actual: 'La página muestra «Algo ha ido mal» y la petición POST /api/cupones devuelve 500.', esperado: 'El cupón se aplica y el total baja.' } },
    { tipo: 'Error de JavaScript', tono: 'mal', corto: 'La ficha de producto falla al leer la talla', msg: "TypeError: no se puede leer 'talla' de undefined", donde: 'Catálogo · /producto/*', veces: 9, ejec: 4, disp: 'iPhone',
      inc: { t: '[Catálogo] Error de JavaScript en la ficha de producto en iPhone', pasos: ['Abrir la tienda en un iPhone.', 'Entrar en un producto sin tallas (por ejemplo, una gorra).'], actual: 'Sale un error en la consola y el botón «Añadir al carrito» no responde.', esperado: 'La ficha funciona igual con o sin tallas.' } },
    { tipo: 'Error 404', tono: 'ojo', corto: 'Falta la imagen del banner de rebajas', msg: 'GET /img/banner-rebajas.webp → 404', donde: 'Portada · /', veces: 31, ejec: 10, disp: 'Ordenador, Android, iPhone',
      inc: { t: '[Portada] La imagen del banner de rebajas da 404', pasos: ['Abrir la portada de la tienda.'], actual: 'El banner sale vacío y la imagen /img/banner-rebajas.webp devuelve 404.', esperado: 'El banner enseña su imagen.' } },
    { tipo: 'Error de consola', tono: 'ojo', corto: 'Aviso repetido en el buscador', msg: 'Aviso: se ha llamado dos veces a la búsqueda con el mismo texto', donde: 'Buscador · /buscar', veces: 22, ejec: 7, disp: 'Android, iPhone',
      inc: { t: '[Buscador] La búsqueda se lanza dos veces con el mismo texto', pasos: ['Abrir el buscador en el móvil.', 'Escribir «camiseta» y esperar.'], actual: 'La consola avisa de dos búsquedas iguales seguidas.', esperado: 'Una búsqueda por texto escrito.' } },
    { tipo: 'Lentitud', tono: 'gris', corto: 'El carrito tarda más de 3 segundos', msg: 'La página /carrito tardó 3,4 s en estar lista', donde: 'Carrito · /carrito', veces: 5, ejec: 3, disp: 'Android',
      inc: { t: '[Carrito] La página del carrito tarda más de 3 s en Android', pasos: ['Abrir la tienda en Android con 4G.', 'Añadir tres productos y abrir el carrito.'], actual: 'La página tarda 3,4 s en estar lista.', esperado: 'Menos de 2 s, como en ordenador.' } }
  ];
  function textoIncidencia(x) {
    var i = x.inc;
    return [
      'Qué pasa',
      i.actual,
      '',
      'Pasos para reproducirlo',
      i.pasos.map(function (p, n) { return (n + 1) + '. ' + p; }).join('\n'),
      '',
      'Resultado esperado',
      i.esperado,
      '',
      'Dónde: ' + x.donde,
      'Dispositivos: ' + x.disp,
      'Visto: ' + x.veces + ' veces en ' + x.ejec + ' ejecuciones',
      'Evidencias: consola y petición guardadas en la última ejecución.'
    ].join('\n');
  }
  function pintaHallazgos() {
    var ul = $('h-lista');
    vaciar(ul);
    HALLAZGOS.forEach(function (x, n) {
      var idB = 'h-borrador-' + n;
      var boton = h('button', { class: 'btn-2', type: 'button', 'aria-expanded': 'false', 'aria-controls': idB }, ['Preparar incidencia']);
      var borrador = h('div', { class: 'borrador', id: idB, hidden: true });
      boton.addEventListener('click', function () {
        var abierto = boton.getAttribute('aria-expanded') === 'true';
        if (abierto) { borrador.hidden = true; boton.setAttribute('aria-expanded', 'false'); boton.textContent = 'Preparar incidencia'; return; }
        vaciar(borrador);
        var texto = textoIncidencia(x), ok = h('span', { class: 'b-ok', role: 'status' });
        var copiar = h('button', { class: 'btn-2', type: 'button' }, ['Copiar']);
        copiar.addEventListener('click', function () {
          var todo = x.inc.t + '\n\n' + texto;
          var hecho = function () { ok.textContent = 'Copiado'; setTimeout(function () { ok.textContent = ''; }, 2400); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(todo).then(hecho, function () { ok.textContent = 'No se pudo copiar'; });
          else ok.textContent = 'Selecciona el texto para copiarlo';
        });
        borrador.appendChild(h('p', { class: 'b-et' }, ['Borrador de incidencia']));
        borrador.appendChild(h('p', { class: 'b-tit' }, [x.inc.t]));
        borrador.appendChild(h('pre', null, [texto]));
        borrador.appendChild(h('div', null, [copiar, ok]));
        borrador.hidden = false;
        boton.setAttribute('aria-expanded', 'true');
        boton.textContent = 'Cerrar borrador';
      });
      ul.appendChild(h('li', { class: 'hallazgo' }, [
        h('div', { class: 'h-cab' }, [h('span', { class: 'chip ' + x.tono }, [x.tipo]), h('span', { class: 'etq' }, [x.donde])]),
        h('p', { class: 'h-msg' }, [x.msg]),
        h('ul', { class: 'h-datos' }, [
          h('li', null, [h('b', null, [String(x.veces)]), ' veces']),
          h('li', null, ['en ', h('b', null, [String(x.ejec)]), ' ejecuciones']),
          h('li', null, [x.disp])
        ]),
        h('div', { class: 'h-acc' }, [boton]),
        borrador
      ]));
    });
  }

  /* ── 06 · probar tickets ───────────────────────────────────────────────────────────────── */
  // cada comprobación: lo que el ticket promete, cómo acaba (ok · falla · nv = no verificable) y sus pasos
  var TICKETS = [
    { id: 'TD-142', t: 'Envío gratis a partir de 50 €', af: [
      { t: 'Con 50 € o más en el carrito, el envío sale gratis.', e: 'ok', pasos: [['Añade 2 camisetas de 25,00 €', 'Carrito: 50,00 €'], ['Abre el resumen del pedido', 'Envío: 0,00 €']] },
      { t: 'Con menos de 50 €, el envío cuesta 3,95 €.', e: 'ok', pasos: [['Quita una camiseta', 'Carrito: 25,00 €'], ['Abre el resumen del pedido', 'Envío: 3,95 €']] },
      { t: 'Sale un aviso con lo que falta para el envío gratis.', e: 'falla', pasos: [['Deja el carrito en 25,00 €', 'Carrito: 25,00 €'], ['Busca el aviso «te faltan» en la página', 'No aparece en ningún sitio']] },
      { t: 'El envío gratis también vale con un cupón aplicado.', e: 'falla', pasos: [['Aplica el cupón ENVIO50', 'Error 500 al aplicar el cupón']] },
      { t: 'Se ha avisado a los clientes por correo.', e: 'nv', pasos: [['Busca cómo comprobarlo desde la web', 'No se puede: hace falta acceso a los envíos de correo']] }
    ] },
    { id: 'TD-151', t: 'El buscador no distingue tildes ni mayúsculas', af: [
      { t: 'Buscar «camion» encuentra «camión de juguete».', e: 'ok', pasos: [['Busca «camion»', '1 resultado: «Camión de juguete»']] },
      { t: 'Buscar «MOCHILA» encuentra las mochilas.', e: 'ok', pasos: [['Busca «MOCHILA»', '4 resultados, todos mochilas']] },
      { t: 'Las sugerencias tampoco distinguen tildes.', e: 'falla', pasos: [['Escribe «cami» en el buscador', 'Sugiere «camiseta» y «camisa»'], ['Escribe «camio»', 'No sugiere nada: falta «camión»']] },
      { t: 'La búsqueda va igual de rápida que antes.', e: 'nv', pasos: [['Busca una medida anterior para comparar', 'No hay ninguna guardada de antes del cambio']] }
    ] }
  ];
  var AF = { ok: ['ok', 'OK'], falla: ['mal', 'Falla'], nv: ['ojo', 'No verificable'] };
  var probando = false;
  function pintaTicket(probado) {
    var tk = TICKETS[Number($('k-ticket').value) || 0];
    $('k-id').textContent = tk.id;
    $('k-titulo').textContent = tk.t;
    var ol = $('k-lista');
    vaciar(ol);
    tk.af.forEach(function (a) {
      var li = h('li', { class: 'afirmacion' + (probado ? '' : ' espera') }, [
        h('div', { class: 'af-cab' }, [h('p', { class: 'af-t' }, [a.t]), probado ? h('span', { class: 'chip ' + AF[a.e][0] }, [AF[a.e][1]]) : h('span', { class: 'chip gris' }, ['Sin probar'])])
      ]);
      if (probado) li.appendChild(h('ol', { class: 'pasos', 'aria-label': 'Acción y resultado' }, a.pasos.map(function (p, n) {
        return h('li', { class: n < a.pasos.length - 1 ? null : a.e === 'falla' ? 'mal' : a.e === 'nv' ? 'nv' : null }, [h('span', null, [p[0]]), h('span', { class: 'fl', 'aria-hidden': 'true' }, ['→']), h('span', { class: 'res' }, [p[1]])]);
      })));
      ol.appendChild(li);
    });
    return tk;
  }
  function resumenTicket(tk) {
    var c = { ok: 0, falla: 0, nv: 0 };
    tk.af.forEach(function (a) { c[a.e]++; });
    return c.ok + ' OK · ' + c.falla + (c.falla === 1 ? ' falla' : ' fallan') + ' · ' + c.nv + ' no verificable' + (c.nv === 1 ? '' : 's');
  }
  TICKETS.forEach(function (tk, i) { $('k-ticket').appendChild(h('option', { value: i }, [tk.id + ' · ' + tk.t])); });
  $('k-ticket').addEventListener('change', function () { if (!probando) { pintaTicket(false); $('k-estado').textContent = ''; } });
  $('k-probar').addEventListener('click', function () {
    if (probando) return;
    var tk = TICKETS[Number($('k-ticket').value) || 0];
    if (reduce) { pintaTicket(true); $('k-estado').textContent = 'Probado: ' + resumenTicket(tk) + '.'; return; }
    probando = true;
    $('k-probar').disabled = true; $('k-ticket').disabled = true;
    pintaTicket(false);
    $('k-estado').textContent = 'Probando ' + tk.af.length + ' comprobaciones…';
    var items = Array.prototype.slice.call($('k-lista').children), i = 0;
    (function siguiente() {
      if (i >= items.length) {
        pintaTicket(true);
        $('k-estado').textContent = 'Probado: ' + resumenTicket(tk) + '.';
        probando = false; $('k-probar').disabled = false; $('k-ticket').disabled = false;
        return;
      }
      var a = tk.af[i], li = items[i];
      li.classList.remove('espera');
      var chip = li.querySelector('.chip');
      chip.className = 'chip ' + AF[a.e][0]; chip.textContent = AF[a.e][1];
      li.appendChild(h('ol', { class: 'pasos', 'aria-label': 'Acción y resultado' }, a.pasos.map(function (p, n) {
        return h('li', { class: n < a.pasos.length - 1 ? null : a.e === 'falla' ? 'mal' : a.e === 'nv' ? 'nv' : null }, [h('span', null, [p[0]]), h('span', { class: 'fl', 'aria-hidden': 'true' }, ['→']), h('span', { class: 'res' }, [p[1]])]);
      })));
      i++;
      setTimeout(siguiente, 650);
    })();
  });

  /* ── 07 · logs (SCRUM-2055) ────────────────────────────────────────────────────────────── */
  // errores por hora de cada servicio: la hora antes de la subida y la hora después. Inventado.
  // grupos: nuevos (no salían antes) · picos (salían y se han multiplicado) · siguen (más o menos igual) · desaparecen
  var LOGS = [
    { t: 'Carrito 3.8.1 · hoy 08:12', v: 'rojo', tit: 'Peor', frase: 'Desde la subida sale un error nuevo en el carrito, unas 40 veces por hora, y los de pagos se han triplicado.',
      srv: [['carrito', 6, 52], ['pagos', 9, 29], ['catalogo', 14, 15], ['buscador', 22, 21], ['usuarios', 4, 4], ['notificaciones', 3, 0]],
      g: {
        nuevos: [['POST /api/cupones → 500', 'carrito', 0, 41]],
        picos: [['Tiempo de espera agotado al pedir el total', 'pagos', 8, 27]],
        siguen: [['GET /img/banner-rebajas.webp → 404', 'catalogo', 12, 13], ['Búsqueda lanzada dos veces con el mismo texto', 'buscador', 21, 20]],
        desaparecen: [['Plantilla de correo sin asunto', 'notificaciones', 3, 0]]
      } },
    { t: 'Usuarios 5.1.0 · hoy 07:30', v: 'ambar', tit: 'Vigilar', frase: 'No hay errores nuevos, pero los avisos de sesión caducada en usuarios se han duplicado. Conviene mirarlo antes de seguir.',
      srv: [['usuarios', 5, 11], ['carrito', 6, 6], ['catalogo', 13, 14], ['buscador', 20, 22], ['pagos', 8, 9]],
      g: {
        nuevos: [],
        picos: [['Sesión caducada al volver a la tienda', 'usuarios', 4, 10]],
        siguen: [['GET /img/banner-rebajas.webp → 404', 'catalogo', 12, 13], ['Búsqueda lanzada dos veces con el mismo texto', 'buscador', 20, 22]],
        desaparecen: []
      } },
    { t: 'Buscador 1.30.1 · ayer 18:05', v: 'verde', tit: 'Bien', frase: 'Ningún error nuevo, nada se ha disparado y el aviso repetido del buscador baja a casi nada.',
      srv: [['buscador', 31, 3], ['catalogo', 13, 12], ['carrito', 5, 6], ['pagos', 9, 8], ['usuarios', 4, 4]],
      g: {
        nuevos: [],
        picos: [],
        siguen: [['GET /img/banner-rebajas.webp → 404', 'catalogo', 12, 12]],
        desaparecen: [['Búsqueda lanzada dos veces con el mismo texto', 'buscador', 28, 2]]
      } }
  ];
  var GRUPOS = [
    ['nuevos', 'Nuevos', 'No salían antes de la subida.'],
    ['picos', 'Picos', 'Ya salían, y ahora salen mucho más.'],
    ['siguen', 'Siguen', 'Salen más o menos igual que antes.'],
    ['desaparecen', 'Desaparecen', 'Salían antes y ya no, o casi.']
  ];
  function cambio(a, d) {
    if (a === 0 && d > 0) return ['mal', 'nuevo'];
    if (d === 0 && a > 0) return ['ok', '×0'];
    var x = d / a;
    var txt = '×' + (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
    if (x >= 2) return ['mal', txt];
    if (x >= 1.4) return ['ojo', txt];
    if (x <= 0.5) return ['ok', txt];
    return ['gris', txt];
  }
  function pintaLogs() {
    var x = LOGS[Number($('g-subida').value) || 0];
    var caja = $('g-veredicto');
    caja.classList.remove('v-verde', 'v-ambar', 'v-rojo');
    caja.classList.add('v-' + x.v);
    var antes = 0, despues = 0;
    x.srv.forEach(function (r) { antes += r[1]; despues += r[2]; });
    $('g-antes').textContent = String(antes);
    $('g-despues').textContent = String(despues);
    $('g-titulo').textContent = x.tit;
    $('g-frase').textContent = x.frase + ' En total, de ' + antes + ' a ' + despues + ' errores por hora.';
    var cont = $('g-grupos');
    vaciar(cont);
    GRUPOS.forEach(function (gr) {
      var lista = x.g[gr[0]];
      var ul = h('ul', { class: 'g-err' }, lista.length ? lista.map(function (e) {
        return h('li', null, [h('span', { class: 'ge-m' }, [e[0]]), h('span', { class: 'ge-d' }, [h('span', null, [e[1]]), h('span', null, [e[2] + ' → ' + e[3] + ' por hora'])])]);
      }) : [h('li', { class: 'ge-vacio' }, ['Ninguno'])]);
      cont.appendChild(h('section', { class: 'g-grupo g-' + gr[0], 'aria-label': gr[1] }, [
        h('div', { class: 'g-grupo-cab' }, [h('h3', null, [gr[1]]), h('span', { class: 'g-grupo-n' }, [String(lista.length)])]),
        h('p', { class: 'g-grupo-def' }, [gr[2]]),
        ul
      ]));
    });
    var cuerpo = $('g-cuerpo');
    vaciar(cuerpo);
    x.srv.forEach(function (r) {
      var c = cambio(r[1], r[2]);
      cuerpo.appendChild(h('tr', null, [
        h('td', { class: 'srv' }, [r[0]]),
        h('td', { class: 'num' }, [String(r[1]), h('span', { class: 'g-fl', 'aria-hidden': 'true' }, [' → ']), h('span', { class: 'vh' }, [' a ']), h('b', null, [String(r[2])])]),
        h('td', null, [h('span', { class: 'cambio ' + c[0] }, [c[1]])])
      ]));
    });
  }
  LOGS.forEach(function (x, i) { $('g-subida').appendChild(h('option', { value: i }, [x.t])); });
  $('g-subida').addEventListener('change', pintaLogs);

  /* ── 08 · escáneres (SCRUM-2055) ───────────────────────────────────────────────────────── */
  // lo que vieron los escáneres mientras pasaban las pruebas. «maq» dice cómo dibujar la captura simulada.
  var ESCANEOS = [
    { tipo: 'textos', et: 'Variable sin rellenar', tono: 'mal', visto: 'Hola, {{nombre}}, tu pedido ya está en camino.', pag: '/pedido/confirmado', disp: 'ordenador', prueba: 'Pagar con una tarjeta de prueba',
      maq: { k: 'texto', a: 'Hola, ', mal: '{{nombre}}', d: ', tu pedido ya está en camino.' } },
    { tipo: 'textos', et: '«undefined» a la vista', tono: 'mal', visto: 'Envío: undefined €', pag: '/carrito', disp: 'android', prueba: 'Envío gratis a partir de 50 €',
      maq: { k: 'texto', a: 'Envío: ', mal: 'undefined', d: ' €' } },
    { tipo: 'textos', et: '«NaN» a la vista', tono: 'mal', visto: 'Total con descuento: NaN €', pag: '/carrito', disp: 'iphone', prueba: 'Aplicar un cupón de descuento',
      maq: { k: 'texto', a: 'Total con descuento: ', mal: 'NaN', d: ' €' } },
    { tipo: 'textos', et: 'Texto de relleno', tono: 'ojo', visto: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.', pag: '/ayuda/devoluciones', disp: 'ordenador', prueba: 'Recorrido por las páginas de ayuda',
      maq: { k: 'texto', a: '', mal: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.', d: '' } },
    { tipo: 'imagenes', et: 'Imagen rota', tono: 'ojo', visto: 'La foto /img/gorra-azul-800.webp no carga (404).', pag: '/producto/gorra-azul', disp: 'android', prueba: 'Ver la ficha de un producto',
      maq: { k: 'imagen' } },
    { tipo: 'movil', et: 'Scroll horizontal', tono: 'ojo', visto: 'La página mide 412 px de ancho en una pantalla de 390 px.', pag: '/guia-de-tallas', disp: 'iphone', prueba: 'Filtrar por talla y color',
      maq: { k: 'scroll' } },
    { tipo: 'movil', et: 'Texto cortado', tono: 'ojo', visto: 'El botón dice «Añadir al carr…»: no cabe entero.', pag: '/producto/camiseta-basica', disp: 'android', prueba: 'Añadir un producto al carrito',
      maq: { k: 'cortado' } },
    { tipo: 'movil', et: 'Botón de menos de 24 px', tono: 'ojo', visto: 'El botón «Cerrar» del aviso de cookies mide 14 × 14 px.', pag: '/', disp: 'iphone', prueba: 'Crear una cuenta',
      maq: { k: 'boton' } }
  ];
  var ESC_FILTROS = [['todos', 'Todos'], ['textos', 'Textos'], ['imagenes', 'Imágenes'], ['movil', 'Móvil']];
  var escFiltro = 'todos';
  function esq(ancho, alta) { return h('span', { class: 'esq ' + ancho + (alta ? ' alta' : ''), 'aria-hidden': 'true' }); }
  function maqueta(x) {
    var m = x.maq, movil = x.disp !== 'ordenador', partes = [];
    var desc = 'Captura simulada de ' + x.pag + ' en ' + nombreDisp(x.disp) + ': ';
    if (m.k === 'texto') {
      partes = [esq('w45', true), esq('w80'), h('p', { class: 'maq-texto' }, [m.a, h('mark', { class: 'maq-mal' }, [m.mal]), m.d]), esq('w60'), esq('w95')];
      desc += 'el texto marcado en rojo es «' + m.mal + '».';
    } else if (m.k === 'imagen') {
      partes = [esq('w60', true), h('div', { class: 'maq-img' }, ['Gorra azul']), esq('w80'), esq('w30')];
      desc += 'el hueco de la foto sale vacío, con solo su texto alternativo.';
    } else if (m.k === 'scroll') {
      partes = [esq('w45', true), esq('w80'), h('div', { class: 'maq-ancho' }, [h('span', null, ['Tabla de tallas'])]), h('span', { class: 'maq-medida' }, ['412 px en 390 px']), esq('w60')];
      desc += 'la tabla de tallas se sale por la derecha de la pantalla.';
    } else if (m.k === 'cortado') {
      partes = [esq('w60', true), esq('w95'), esq('w45'), h('span', { class: 'maq-btn' }, [h('span', null, ['Añadir al carrito'])]), esq('w80')];
      desc += 'el botón corta su texto en «Añadir al carr…».';
    } else {
      partes = [esq('w45', true), esq('w95'), esq('w80'), h('div', { class: 'maq-banner' }, [h('p', null, ['Usamos cookies para que la tienda funcione.']), h('span', { class: 'maq-x' }, ['×'])]), h('span', { class: 'maq-medida' }, ['14 × 14 px, mínimo 24 × 24'])];
      desc += 'el botón de cerrar del aviso de cookies es demasiado pequeño para el dedo.';
    }
    return h('figure', { class: 'captura' }, [
      h('div', { class: 'maq ' + (movil ? 'm-movil' : 'm-ordenador'), role: 'img', 'aria-label': desc }, [
        h('div', { class: 'maq-barra', 'aria-hidden': 'true' }, [h('span', { class: 'maq-url' }, ['tienda-demo' + x.pag])]),
        h('div', { class: 'maq-cuerpo', 'aria-hidden': 'true' }, partes)
      ]),
      h('figcaption', null, ['Captura simulada, dibujada para la demo. En rojo, lo que marcó el escáner.'])
    ]);
  }
  function pintaEscaneres() {
    var fil = $('e-filtros');
    vaciar(fil);
    ESC_FILTROS.forEach(function (f) {
      var n = f[0] === 'todos' ? ESCANEOS.length : ESCANEOS.filter(function (x) { return x.tipo === f[0]; }).length;
      var b = h('button', { type: 'button', class: 'filtro', 'data-esc': f[0], 'aria-pressed': f[0] === escFiltro ? 'true' : 'false' }, [f[1], h('span', { class: 'f-n' }, [String(n)])]);
      b.addEventListener('click', function () { escFiltro = f[0]; pintaEscaneres(); var otro = fil.querySelector('[data-esc="' + f[0] + '"]'); if (otro) otro.focus(); });
      fil.appendChild(b);
    });
    var ul = $('e-lista');
    vaciar(ul);
    ESCANEOS.filter(function (x) { return escFiltro === 'todos' || x.tipo === escFiltro; }).forEach(function (x, n) {
      var idC = 'e-captura-' + escFiltro + '-' + n;
      var boton = h('button', { class: 'btn-2', type: 'button', 'aria-expanded': 'false', 'aria-controls': idC }, ['Ver captura']);
      var caja = h('div', { id: idC, hidden: true });
      boton.addEventListener('click', function () {
        var abierto = boton.getAttribute('aria-expanded') === 'true';
        if (abierto) { caja.hidden = true; boton.setAttribute('aria-expanded', 'false'); boton.textContent = 'Ver captura'; return; }
        if (!caja.firstChild) caja.appendChild(maqueta(x));
        caja.hidden = false;
        boton.setAttribute('aria-expanded', 'true');
        boton.textContent = 'Ocultar captura';
      });
      ul.appendChild(h('li', { class: 'escaneo' }, [
        h('div', { class: 'h-cab' }, [h('span', { class: 'chip ' + x.tono }, [x.et]), h('span', { class: 'etq' }, [x.pag])]),
        h('p', { class: 'h-msg' }, [x.visto]),
        h('ul', { class: 'h-datos' }, [
          h('li', null, [h('b', null, [nombreDisp(x.disp)])]),
          h('li', null, ['durante «', x.prueba, '»'])
        ]),
        h('div', { class: 'h-acc' }, [boton]),
        caja
      ]));
    });
  }

  /* ── 09 · subidas (SCRUM-2055) ─────────────────────────────────────────────────────────── */
  // el historial del entorno de pruebas. «modo»: qué hizo la herramienta al detectar la subida.
  var DESPLIEGUES = [
    { hora: 'hoy 08:12', srv: 'carrito', de: '3.8.0', a: '3.8.1', modo: 'lanzar', que: 'Carrito y Pagos · 6 pruebas en 3 dispositivos', res: 'falla', det: '15 pasan · 3 fallan: «Aplicar un cupón de descuento»' },
    { hora: 'hoy 07:30', srv: 'usuarios', de: '5.0.4', a: '5.1.0', modo: 'lanzar', que: 'Usuarios · 4 pruebas en 3 dispositivos', res: 'revisar', det: '11 pasan · 1 para revisar: falta un usuario de prueba' },
    { hora: 'ayer 18:05', srv: 'buscador', de: '1.30.0', a: '1.30.1', modo: 'lanzar', que: 'Buscador · 3 pruebas en 3 dispositivos', res: 'pasa', det: '9 pasan · una pasó al repetirla' },
    { hora: 'ayer 12:40', srv: 'envios', de: '0.9.3', a: '0.9.4', modo: 'avisar', que: '', res: 'avisado', det: 'Aviso al equipo. Envíos aún no tiene pruebas.' },
    { hora: 'ayer 09:15', srv: 'catalogo', de: '4.11.1', a: '4.11.2', modo: 'lanzar', que: 'Catálogo · 3 pruebas en 3 dispositivos', res: 'pasa', det: '9 pasan' }
  ];
  // las subidas que se pueden simular, en orden
  var SIMULABLES = [
    { srv: 'notificaciones', de: '2.2.9', a: '2.3.0', que: 'Las P1 de toda la tienda · 7 pruebas en 3 dispositivos', res: 'pasa', det: '21 pasan' },
    { srv: 'catalogo', de: '4.11.2', a: '4.12.0', que: 'Catálogo · 3 pruebas en 3 dispositivos', res: 'revisar', det: '8 pasan · 1 para revisar: el botón «Filtros» ahora se llama «Filtrar»' },
    { srv: 'carrito', de: '3.8.1', a: '3.9.0', que: 'Carrito y Pagos · 6 pruebas en 3 dispositivos', res: 'pasa', det: '18 pasan: el cupón vuelve a funcionar' }
  ];
  var MODO_TXT = {
    avisar: 'Al ver una versión nueva en el entorno de pruebas, avisa al equipo. Las pruebas se lanzan a mano.',
    lanzar: 'Al ver una versión nueva en el entorno de pruebas, lanza las pruebas de ese servicio y de lo que depende de él, y apunta el resultado.',
    nada: 'Apunta la subida en el historial y no hace nada más.'
  };
  var RES = { pasa: ['ok', 'Pasa'], falla: ['mal', 'Falla'], revisar: ['ojo', 'Revisar'], avisado: ['gris', 'Avisado'], apuntada: ['gris', 'Apuntada'], lanzando: ['gris', 'Lanzando…'] };
  var simuladas = 0, simulando = false, horaSim = [8, 40];
  function modoSubidas() { return (document.querySelector('input[name="u-modo"]:checked') || {}).value || 'lanzar'; }
  function filaSubida(d, nueva) {
    var txt;
    if (d.modo === 'lanzar') txt = h('p', { class: 'su-txt' }, ['Pruebas lanzadas solas: ', h('b', null, [d.que])]);
    else if (d.modo === 'avisar') txt = h('p', { class: 'su-txt' }, ['Detectada. Se avisó al equipo, sin lanzar pruebas.']);
    else txt = h('p', { class: 'su-txt' }, ['Detectada y apuntada. No se lanzó nada.']);
    var r = RES[d.res];
    return h('li', { class: 'subida' + (nueva && !reduce ? ' nueva' : '') }, [
      h('span', { class: 'su-hora' }, [d.hora]),
      h('div', null, [h('p', { class: 'su-srv' }, [d.srv + ' ' + d.de, h('span', { class: 'su-fl', 'aria-hidden': 'true' }, ['→']), h('span', { class: 'vh' }, [' a ']), d.a]), txt]),
      h('div', { class: 'su-res' }, [h('span', { class: 'chip ' + r[0] }, [r[1]]), d.det ? h('span', { class: 'su-det' }, [d.det]) : null])
    ]);
  }
  function pintaSubidas() {
    var ol = $('u-lista');
    vaciar(ol);
    DESPLIEGUES.forEach(function (d) { ol.appendChild(filaSubida(d, false)); });
  }
  function pintaModo() {
    $('u-modo-t').textContent = MODO_TXT[modoSubidas()];
  }
  Array.prototype.slice.call(document.querySelectorAll('input[name="u-modo"]')).forEach(function (i) { i.addEventListener('change', pintaModo); });
  $('u-simular').addEventListener('click', function () {
    if (simulando || simuladas >= SIMULABLES.length) return;
    var base = SIMULABLES[simuladas++], modo = modoSubidas();
    horaSim[1] += 7; if (horaSim[1] >= 60) { horaSim[0]++; horaSim[1] -= 60; }
    var d = { hora: 'hoy ' + String(horaSim[0]).padStart(2, '0') + ':' + String(horaSim[1]).padStart(2, '0'), srv: base.srv, de: base.de, a: base.a, modo: modo, que: base.que };
    var acaba = function () {
      if (simuladas >= SIMULABLES.length) { $('u-simular').disabled = true; $('u-simular').textContent = 'No quedan subidas de ejemplo'; }
    };
    if (modo !== 'lanzar') {
      d.res = modo === 'avisar' ? 'avisado' : 'apuntada';
      d.det = modo === 'avisar' ? 'Aviso al equipo.' : '';
      DESPLIEGUES.unshift(d);
      $('u-lista').insertBefore(filaSubida(d, true), $('u-lista').firstChild);
      $('u-estado').textContent = 'Subida detectada: ' + d.srv + ' ' + d.a + '. ' + (modo === 'avisar' ? 'Se avisó al equipo.' : 'Queda apuntada.');
      acaba();
      return;
    }
    simulando = true;
    $('u-simular').disabled = true;
    d.res = 'lanzando'; d.det = '';
    var fila = filaSubida(d, true);
    $('u-lista').insertBefore(fila, $('u-lista').firstChild);
    $('u-estado').textContent = 'Subida detectada: ' + d.srv + ' ' + d.a + '. Lanzando pruebas…';
    setTimeout(function () {
      d.res = base.res; d.det = base.det;
      DESPLIEGUES.unshift(d);
      var hecha = filaSubida(d, false);
      $('u-lista').replaceChild(hecha, fila);
      $('u-estado').textContent = 'Pruebas terminadas para ' + d.srv + ' ' + d.a + ': ' + base.det + '.';
      simulando = false;
      $('u-simular').disabled = false;
      acaba();
    }, reduce ? 0 : 1600);
  });

  /* ── arranque ──────────────────────────────────────────────────────────────────────────── */
  pintaInicio();
  var anchoGrafica = 0, tmGrafica = 0;
  window.addEventListener('resize', function () {
    clearTimeout(tmGrafica);
    tmGrafica = setTimeout(function () {
      var w = Math.round($('ini-grafica').getBoundingClientRect().width);
      if (w && w !== anchoGrafica) { anchoGrafica = w; pintaGrafica(); }
    }, 150);
  });
  cuentaSeleccion();
  pintaVersiones();
  pintaSubida();
  pintaHallazgos();
  pintaTicket(false);
  pintaLogs();
  pintaEscaneres();
  pintaModo();
  pintaSubidas();
  // ?pestana=versiones abre esa pestaña (útil para enlazar una parte concreta)
  var pide = /[?&]pestana=([a-z]+)/.exec(location.search);
  if (pide && $('t-' + pide[1])) activa($('t-' + pide[1]), false);
})();
