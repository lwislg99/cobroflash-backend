/* public/consultoria/casos.js · SCRUM-2056: «Lo que ya hemos automatizado», por departamento.
 *
 * Pestañas de departamento y, en cada uno, la aplicación que se le monta a la empresa, como se vería por dentro:
 * ventana con su barra (nombre de la aplicación y «Tu empresa»), menú lateral con dos o tres vistas, barra de
 * herramientas, tablas, estados, avisos y una notificación al terminar cada acción. Todo en el navegador, con datos
 * INVENTADOS: ni clientes reales ni datos de ninguna cuenta. «En uso» solo lo llevan los sistemas que ya funcionan
 * de verdad (QA autónomo, revisor nocturno y YaQu ERP), y está escrito en el HTML, no aquí.
 * SCRUM-2056 (segunda vuelta, el fundador, 14-dic 14:52:02Z): «que se entienda que es una app real».
 * El rótulo de puntos y el pictograma son los de la oficina (consultoria.js los presta en window.ConsultoriaPuntos):
 * el ratón aparta los puntos igual que allí. Movimiento reducido: todo quieto, los resultados salen de golpe.
 * Vanilla; el texto se pinta con textContent. */
(function () {
  'use strict';
  var seccion = document.getElementById('casos');
  if (!seccion) return;
  var CP = window.ConsultoriaPuntos || null;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fino = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var NS = 'http://www.w3.org/2000/svg';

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
  function vaciar(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function chip(tono, txt) { return h('span', { class: 'cs-chip ' + tono }, [txt]); }
  function pon(c, tono, txt) { c.className = 'cs-chip ' + tono; c.textContent = txt; }
  function boton(txt, clase) { return h('button', { type: 'button', class: clase || 'cs-btn' }, [txt]); }
  function sub(t, s) { return [t, h('small', null, [s])]; }
  /** Igual, pero el subtítulo solo se ve en móvil: repite columnas que en móvil se ocultan. */
  function subM(t, s) { return [t, h('small', { class: 'cs-solo-movil' }, [s])]; }
  /** Pasos con pausa (o de golpe, con movimiento reducido). */
  function enSerie(n, ms, cada, fin) {
    var i = 0;
    (function sig() {
      if (i >= n) { if (fin) fin(); return; }
      cada(i++);
      if (reduce) sig(); else setTimeout(sig, ms);
    })();
  }
  function euros(n) {
    var s = n.toFixed(2).split('.'), ent = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return ent + ',' + s[1] + ' €';
  }

  /* ── iconos de trazo (24×24), los del menú de cada aplicación ── */
  var I = {
    lista: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    alerta: 'M12 3l9 16H3zM12 10v4M12 17h.01',
    capas: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
    bandeja: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 2h6l1-2h5',
    calendario: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    grafico: 'M4 20h16M7 16v-4M12 16V8M17 16V5',
    check: 'M4 12l5 5L20 6',
    guardado: 'M6 3h12v18l-6-4-6 4z',
    foto: 'M4 7h4l2-3h4l2 3h4v13H4zM12 17a4 4 0 1 0 0-8a4 4 0 1 0 0 8',
    recibo: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
    personas: 'M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 1 0 0 7M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M17 11a3 3 0 1 0 0-6M21 20c0-3-1.7-5-4-5.6',
    mapa: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
    idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3',
    sol: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    ajustes: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4',
    casa: 'M3 11l9-7 9 7M5 9.5V20h14V9.5',
    doc: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
    persona: 'M12 11a4 4 0 1 0 0-8a4 4 0 1 0 0 8M4 21c0-4 3.6-7 8-7s8 3 8 7',
    historial: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 3',
    herramienta: 'M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 0-2-2zM5 5l3 3',
    campana: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
    lupa: 'M11 18a7 7 0 1 0 0-14a7 7 0 1 0 0 14M20 20l-4-4'
  };
  function icono(d, clase) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', clase || 'cs-a-i');
    var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.appendChild(p);
    return s;
  }

  /** Una tabla de verdad. cols: [{ t, c }] (c: 'opt' se oculta en móvil, 'num' a la derecha). Cada celda: texto,
   *  nodo o lista de ellos. */
  function tabla(cols, filas, pie) {
    function celda(tag, v, i) { return h(tag, { class: cols[i].c || null }, Array.isArray(v) ? v : [v]); }
    var tb = h('tbody');
    var t = h('table', { class: 'cs-tabla' }, [h('thead', null, [h('tr', null, cols.map(function (c, i) { var th = celda('th', c.t, i); th.setAttribute('scope', 'col'); return th; }))]), tb]);
    var trs = filas.map(function (f) { var tr = h('tr', null, f.map(function (v, i) { return celda('td', v, i); })); tb.appendChild(tr); return tr; });
    var tf = null;
    if (pie) { tf = h('tr', null, pie.map(function (v, i) { return celda('td', v, i); })); t.appendChild(h('tfoot', null, [tf])); }
    return { raiz: h('div', { class: 'cs-tabla-caja' }, [t]), trs: trs, tb: tb, pie: tf, celda: celda };
  }
  function barra(pct) { var i = h('i'); i.style.width = Math.max(0, Math.min(100, pct)) + '%'; return h('span', { class: 'cs-barra', 'aria-hidden': 'true' }, [i]); }
  function banda(tono, txt) { return h('p', { class: 'cs-banda ' + tono }, [txt]); }
  function kpis(L) { return h('div', { class: 'cs-kpis' }, L.map(function (k) { return h('div', { class: 'cs-kpi' }, [h('b', null, [k[1]]), h('span', null, [k[0]])]); })); }
  function barras(L, max, fmt) {
    return h('ul', { class: 'cs-barras' }, L.map(function (b) { return h('li', null, [h('span', null, [b[0]]), barra(b[1] / max * 100), h('b', null, [fmt ? fmt(b[1]) : String(b[1])])]); }));
  }
  /** Botones de una sola elección (filtros, temas). */
  function segmentos(etiqueta, ops, ini, al) {
    var g = h('div', { class: 'cs-seg', role: 'group', 'aria-label': etiqueta }), bs = [];
    ops.forEach(function (o, i) {
      var b = h('button', { type: 'button', 'aria-pressed': i === ini ? 'true' : 'false' }, [o]);
      b.addEventListener('click', function () { bs.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); al(i); });
      g.appendChild(b); bs.push(b);
    });
    return g;
  }
  function sinAcentos(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

  /* ── el armazón de cada aplicación ───────────────────────────────────────────────────────────
     cfg: { nombre, logo, avisos: [[título, texto]], vistas: [{ id, n, i, sub, cuenta, pinta(ctx) }] } */
  function aplicacion(cfg, caja) {
    var tm = 0, actual = null;
    var toast = h('div', { class: 'cs-a-toast', role: 'status', 'aria-live': 'polite' });
    var nAv = cfg.avisos.length;
    var insignia = h('span', { class: 'cs-a-insignia', 'aria-hidden': 'true' }, [String(nAv)]);
    var campana = h('button', { type: 'button', class: 'cs-a-campana', 'aria-expanded': 'false', 'aria-label': 'Avisos: ' + nAv + ' sin leer' }, [icono(I.campana), insignia]);
    var avisos = h('div', { class: 'cs-a-avisos', hidden: true }, [
      h('p', { class: 'cs-a-avisos-t' }, ['Avisos']),
      h('ul', null, cfg.avisos.map(function (a) { return h('li', null, [h('b', null, [a[0]]), h('span', null, [a[1]])]); }))
    ]);
    function cierraAvisos() { avisos.hidden = true; campana.setAttribute('aria-expanded', 'false'); }
    campana.addEventListener('click', function () {
      var abre = avisos.hidden;
      avisos.hidden = !abre; campana.setAttribute('aria-expanded', abre ? 'true' : 'false');
      if (abre) { insignia.hidden = true; campana.setAttribute('aria-label', 'Avisos'); }
    });
    avisos.addEventListener('keydown', function (e) { if (e.key === 'Escape') { cierraAvisos(); campana.focus(); } });
    campana.addEventListener('keydown', function (e) { if (e.key === 'Escape') cierraAvisos(); });
    var barraApp = h('div', { class: 'cs-a-barra' }, [
      h('span', { class: 'cs-v-luces', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i')]),
      h('span', { class: 'cs-a-marca' }, [h('span', { class: 'cs-a-logo', 'aria-hidden': 'true' }, [cfg.logo]), h('b', null, [cfg.nombre])]),
      h('span', { class: 'cs-a-emp' }, ['Tu empresa']),
      h('span', { class: 'cs-a-esp' }),
      campana,
      h('span', { class: 'cs-a-yo', 'aria-hidden': 'true' }, ['TÚ'])
    ]);
    var nav = h('nav', { class: 'cs-a-nav', 'aria-label': 'Secciones de ' + cfg.nombre });
    var tit = h('h4', { class: 'cs-a-h' }), subt = h('p', { class: 'cs-a-sub' }), acc = h('div', { class: 'cs-a-acc' }), vista = h('div', { class: 'cs-a-vista' });
    var main = h('div', { class: 'cs-a-main' }, [h('div', { class: 'cs-a-herr' }, [h('div', { class: 'cs-a-tits' }, [tit, subt]), acc]), vista, toast]);
    var pie = h('div', { class: 'cs-a-pie' }, [h('span', { class: 'cs-a-sync' }, ['Sincronizado']), h('span', null, [cfg.pie || 'Datos inventados'])]);
    var raiz = h('div', { class: 'cs-app' }, [barraApp, avisos, h('div', { class: 'cs-a-cuerpo' }, [nav, main]), pie]);
    var items = {};
    var ctx = {
      acc: acc, vista: vista,
      aviso: function (txt) {
        toast.textContent = txt; toast.classList.add('ve');
        clearTimeout(tm); tm = setTimeout(function () { toast.classList.remove('ve'); }, 4200);
      },
      cuenta: function (id, n) { var it = items[id]; if (!it) return; it.n.textContent = String(n); it.n.hidden = !n; },
      ir: function (id) { abre(id); },
      /** Buscador de la barra de herramientas: oculta las filas que no casan. */
      buscador: function (ph, trs) {
        var inp = h('input', { type: 'search', class: 'cs-a-buscar', placeholder: ph, 'aria-label': ph, autocomplete: 'off' });
        inp.addEventListener('input', function () {
          var q = sinAcentos(inp.value.trim());
          (typeof trs === 'function' ? trs() : trs).forEach(function (tr) { tr.hidden = !!q && sinAcentos(tr.textContent).indexOf(q) < 0; });
        });
        acc.appendChild(h('label', { class: 'cs-a-busca' }, [icono(I.lupa, 'cs-a-i cs-a-lupa'), inp]));
        return inp;
      }
    };
    function abre(id) {
      var v = null;
      cfg.vistas.forEach(function (x) { if (x.id === id) v = x; });
      if (!v) return;
      actual = id;
      Object.keys(items).forEach(function (k) { if (k === id) items[k].b.setAttribute('aria-current', 'page'); else items[k].b.removeAttribute('aria-current'); });
      tit.textContent = v.n; subt.textContent = v.sub || '';
      vaciar(acc); vaciar(vista);
      v.pinta(ctx);
    }
    cfg.vistas.forEach(function (v) {
      var n = h('span', { class: 'cs-a-n' }, [String(v.cuenta || 0)]);
      n.hidden = !v.cuenta;
      var b = h('button', { type: 'button', class: 'cs-a-ir' }, [icono(v.i), h('span', { class: 'cs-a-ir-t' }, [v.n]), n]);
      b.addEventListener('click', function () { if (actual !== v.id) abre(v.id); });
      nav.appendChild(b); items[v.id] = { b: b, n: n };
    });
    abre(cfg.vistas[0].id);
    caja.appendChild(raiz);
  }

  /* ── las aplicaciones, una por departamento ──────────────────────────────────────────────── */
  var MINIS = {
    calidad: function (caja) {
      var PR = [['Ver la ficha de un producto', '3 dispositivos', '42 s', 1], ['Buscar un producto', '3 dispositivos', '38 s', 1], ['Añadir al carrito', '3 dispositivos', '51 s', 1],
        ['Aplicar un cupón de descuento', '3 dispositivos', '47 s', 0], ['Crear una cuenta', '3 dispositivos', '1 min 04 s', 1], ['Finalizar la compra', '3 dispositivos', '1 min 12 s', 1]];
      var hecha = false;
      var veredicto = function () { return hecha ? banda('mal', 'No se puede subir: 1 fallo real en «Aplicar un cupón de descuento».') : banda('gris', 'Hoy no se ha lanzado nada todavía. Lánzalas para saber si se puede subir.'); };
      aplicacion({
        nombre: 'QA autónomo', logo: 'QA',
        avisos: [['Subida detectada', 'El entorno de pruebas tiene una versión nueva del catálogo.'], ['Informe semanal', '94 % de las pruebas en verde esta semana.']],
        vistas: [
          { id: 'ejec', n: 'Ejecuciones', i: I.lista, sub: 'Tienda Demo · entorno de pruebas · ordenador, Android e iPhone', pinta: function (ctx) {
            var t = tabla([{ t: 'Prueba' }, { t: 'Dispositivos', c: 'opt' }, { t: 'Duración', c: 'opt num' }, { t: 'Estado', c: 'num' }],
              PR.map(function (p) { return [p[0], p[1], p[2], chip(hecha ? (p[3] ? 'ok' : 'mal') : 'gris', hecha ? (p[3] ? 'Pasa' : 'Falla') : 'Pendiente')]; }));
            var ban = veredicto();
            ctx.vista.appendChild(ban); ctx.vista.appendChild(t.raiz);
            ctx.buscador('Buscar prueba', t.trs);
            var b = boton(hecha ? 'Lanzar otra vez' : 'Lanzar pruebas');
            ctx.acc.appendChild(b);
            b.addEventListener('click', function () {
              b.disabled = true;
              t.trs.forEach(function (tr) { pon(tr.lastChild.firstChild, 'gris', 'En cola'); });
              enSerie(PR.length, 260, function (i) { var ok = PR[i][3]; pon(t.trs[i].lastChild.firstChild, ok ? 'ok' : 'mal', ok ? 'Pasa' : 'Falla'); }, function () {
                hecha = true; b.disabled = false; b.textContent = 'Lanzar otra vez';
                var nb = veredicto(); ban.parentNode.replaceChild(nb, ban); ban = nb;
                ctx.cuenta('fallos', 1);
                ctx.aviso('Ejecución terminada: 5 pasan y 1 falla. El fallo ya está clasificado como fallo real.');
              });
            });
          } },
          { id: 'fallos', n: 'Fallos', i: I.alerta, sub: 'Clasificados solos: fallo real, entorno caído o dato que falta', pinta: function (ctx) {
            var F = [['Aplicar un cupón de descuento', 'Ordenador, Android, iPhone', ['mal', 'Fallo real'], hecha ? 'Hoy' : 'Ayer', ['mal', 'Abierto']],
              ['Buscar un producto', 'iPhone', ['ojo', 'Entorno caído'], 'Lunes', ['ok', 'Resuelto']],
              ['Crear una cuenta', 'Android', ['gris', 'Dato que falta'], 'Viernes', ['ok', 'Resuelto']]];
            var t = tabla([{ t: 'Prueba' }, { t: 'Clasificación' }, { t: 'Desde', c: 'opt' }, { t: 'Estado', c: 'num' }],
              F.map(function (f) { return [sub(f[0], f[1]), chip(f[2][0], f[2][1]), f[3], chip(f[4][0], f[4][1])]; }));
            ctx.vista.appendChild(t.raiz);
            ctx.vista.appendChild(h('p', { class: 'cs-a-nota' }, ['Detalle del abierto: la página da error 500 al aplicar el cupón «BIENVENIDA». Pasa en los tres dispositivos, así que no es el entorno.']));
          } },
          { id: 'versiones', n: 'Versiones', i: I.capas, sub: 'Qué versión de cada servicio hay en cada entorno', pinta: function (ctx) {
            var V = [['Catálogo', '2.14.0', '2.13.2', ['ojo', 'Por subir']], ['Carrito', '1.8.3', '1.8.3', ['ok', 'Igual']], ['Buscador', '3.2.0', '3.1.9', ['ojo', 'Por subir']], ['Cuentas', '0.9.12', '0.9.12', ['ok', 'Igual']]];
            var t = tabla([{ t: 'Servicio' }, { t: 'Pruebas', c: 'num' }, { t: 'Producción', c: 'num' }, { t: 'Estado', c: 'num opt' }],
              V.map(function (v) { return [v[0], h('code', null, [v[1]]), h('code', null, [v[2]]), chip(v[3][0], v[3][1])]; }));
            ctx.vista.appendChild(t.raiz);
            ctx.vista.appendChild(h('p', { class: 'cs-a-nota' }, ['Dos servicios van por delante en pruebas: son los que entran en la próxima subida.']));
          } }
        ]
      }, caja);
    },

    ventas: function (caja) {
      var L = [
        { t: 'Mantenimiento anual', c: 'Formulario web', w: 'Hace 5 días', s: 28, a: ['gris', 'Esperar respuesta'], m: 'Ya contestó que lo pensará.' },
        { t: 'Pintar un local', c: 'Correo', w: 'Hace 3 días', s: 41, a: ['ojo', 'Seguimiento el jueves'], m: 'Pide precio orientativo, sin fecha.' },
        { t: 'Cambio de caldera', c: 'Teléfono', w: 'Ayer', s: 91, a: ['ok', 'Llamar hoy'], m: 'Urgente: se ha quedado sin agua caliente.' },
        { t: 'Reforma de baño completo', c: 'Formulario web', w: 'Hace 2 h', s: 78, a: ['ok', 'Llamar hoy'], m: 'Pide visita esta semana y manda medidas.' }
      ];
      var prior = false, hechos = {};
      aplicacion({
        nombre: 'Consultas', logo: 'CO',
        avisos: [['Consulta nueva', '«Reforma de baño completo» ha entrado por la web hace 2 h.'], ['Seguimiento', 'Hoy tienes 2 llamadas pendientes.']],
        vistas: [
          { id: 'bandeja', n: 'Bandeja', i: I.bandeja, cuenta: 4, sub: 'Todo lo que entra por la web, el correo y el teléfono', pinta: function (ctx) {
            var orden = prior ? L.slice().sort(function (a, b) { return b.s - a.s; }) : L;
            var t = tabla([{ t: 'Consulta' }, { t: 'Canal', c: 'opt' }, { t: 'Prioridad', c: 'opt' }, { t: 'Siguiente paso', c: 'num' }],
              orden.map(function (x) { return [[x.t, h('small', null, [x.w + ' · ' + x.m]), h('small', { class: 'cs-solo-movil' }, ['Prioridad ' + x.s + ' / 100'])], x.c, h('span', { class: 'cs-score' }, [barra(x.s), h('b', null, [String(x.s)])]), chip(x.a[0], x.a[1])]; }));
            ctx.vista.appendChild(t.raiz);
            ctx.buscador('Buscar consulta', t.trs);
            var b = boton(prior ? 'Por orden de llegada' : 'Ordenar por prioridad', prior ? 'cs-btn cs-btn-2' : 'cs-btn');
            ctx.acc.appendChild(b);
            b.addEventListener('click', function () {
              prior = !prior; ctx.ir('bandeja');
              if (prior) ctx.aviso('Ordenadas por prioridad: 2 para llamar hoy. Cada puntuación lleva su motivo debajo del nombre.');
            });
          } },
          { id: 'seg', n: 'Seguimientos', i: I.calendario, cuenta: 2, sub: 'Lo que toca hacer con cada consulta, y cuándo', pinta: function (ctx) {
            var G = [['Hoy', [['Cambio de caldera', 'Llamar antes de las 12:00'], ['Reforma de baño completo', 'Llamar y pedir las medidas']]], ['Jueves', [['Pintar un local', 'Mandar precio orientativo']]], ['Semana que viene', [['Mantenimiento anual', 'Volver a escribir']]]];
            G.forEach(function (g) {
              ctx.vista.appendChild(h('p', { class: 'cs-a-grupo' }, [g[0]]));
              var ul = h('ul', { class: 'cs-a-tareas' });
              g[1].forEach(function (x) {
                var c = chip(hechos[x[0]] ? 'ok' : 'gris', hechos[x[0]] ? 'Hecho' : 'Pendiente');
                var b = boton('Marcar hecho', 'cs-btn-p'); b.hidden = !!hechos[x[0]];
                b.addEventListener('click', function () {
                  hechos[x[0]] = true; pon(c, 'ok', 'Hecho'); b.hidden = true;
                  var n = 0; G[0][1].forEach(function (y) { if (!hechos[y[0]]) n++; }); ctx.cuenta('seg', n);
                  ctx.aviso('«' + x[0] + '» marcado como hecho.');
                });
                ul.appendChild(h('li', null, [h('span', { class: 'cs-f-t' }, sub(x[0], x[1])), c, b]));
              });
              ctx.vista.appendChild(ul);
            });
          } },
          { id: 'resumen', n: 'Resumen', i: I.grafico, sub: 'Esta semana', pinta: function (ctx) {
            ctx.vista.appendChild(kpis([['Consultas esta semana', '14'], ['Respondidas en menos de 2 h', '86 %'], ['Visitas concertadas', '5']]));
            ctx.vista.appendChild(h('p', { class: 'cs-a-grupo' }, ['Por canal']));
            ctx.vista.appendChild(barras([['Formulario web', 6], ['Teléfono', 5], ['Correo', 3]], 6));
          } }
        ]
      }, caja);
    },

    atencion: function (caja) {
      var M = [
        { de: 'Laura', m: '¿Podéis venir el martes en vez del lunes?', tipo: ['gris', 'Cambio de cita'], urg: 'Normal', r: 'Hola, Laura. Sin problema: pasamos la visita al martes a las 10:00. Si no te va bien esa hora, dinos cuál prefieres.' },
        { de: 'Jorge', m: 'La puerta del armario que montasteis no cierra bien.', tipo: ['mal', 'Incidencia'], urg: 'Alta', r: 'Hola, Jorge. Sentimos lo de la puerta. Mañana a primera hora te llama Pedro para pasar a ajustarla.' },
        { de: 'Sin nombre', m: '¿Hasta qué hora abrís los sábados?', tipo: ['ojo', 'Duda'], urg: 'Baja', r: 'Hola. Los sábados atendemos de 9:00 a 14:00. Si quieres, te reservamos un hueco.' }
      ];
      var R = [['Marta', 'Confirmar la hora de mañana', 'Hoy, 09:12'], ['Comunidad Plaza Norte', 'Cuándo empieza la obra', 'Ayer']];
      var sel = 0;
      aplicacion({
        nombre: 'Atención al cliente', logo: 'AC',
        avisos: [['Incidencia', 'Jorge ha escrito por una puerta que no cierra. Urgencia alta.'], ['Tiempo de respuesta', 'Esta semana, 38 min de media.']],
        vistas: [
          { id: 'entrada', n: 'Entrada', i: I.bandeja, cuenta: 3, sub: 'Cada mensaje llega clasificado y con una respuesta propuesta', pinta: function (ctx) {
            if (!M.length) { ctx.vista.appendChild(h('p', { class: 'cs-vacio' }, ['Bandeja al día. Nada pendiente.'])); return; }
            if (sel >= M.length) sel = 0;
            var lista = h('div', { class: 'cs-a-msgs', role: 'group', 'aria-label': 'Mensajes recibidos' });
            var det = h('div', { class: 'cs-a-det' });
            var bs = M.map(function (x, i) {
              var b = h('button', { type: 'button', class: 'cs-msg', 'aria-pressed': i === sel ? 'true' : 'false' }, [h('span', { class: 'cs-msg-cab' }, [h('b', null, [x.de]), chip(x.tipo[0], x.tipo[1])]), h('span', null, [x.m])]);
              b.addEventListener('click', function () { sel = i; bs.forEach(function (y, k) { y.setAttribute('aria-pressed', k === i ? 'true' : 'false'); }); pintaDet(); });
              lista.appendChild(b); return b;
            });
            function pintaDet() {
              var x = M[sel]; vaciar(det);
              det.appendChild(h('p', { class: 'cs-a-det-de' }, [x.de + ' · urgencia ' + x.urg.toLowerCase()]));
              det.appendChild(h('blockquote', null, [x.m]));
              det.appendChild(h('p', { class: 'cs-d-et' }, ['Respuesta propuesta']));
              det.appendChild(h('p', { class: 'cs-d-txt' }, [x.r]));
              var ap = boton('Aprobar respuesta'), pasa = boton('Pasar a una persona', 'cs-btn cs-btn-2');
              det.appendChild(h('div', { class: 'cs-a-det-acc' }, [ap, pasa]));
              ap.addEventListener('click', function () {
                R.unshift([x.de, x.m, 'Ahora']); M.splice(sel, 1); ctx.cuenta('entrada', M.length); ctx.cuenta('resp', R.length);
                ctx.aviso('Respuesta aprobada para ' + x.de + '. En esta demo no se envía nada.'); ctx.ir('entrada');
              });
              pasa.addEventListener('click', function () { ctx.aviso('Asignado a Pedro. Le llega con el mensaje y la respuesta propuesta.'); });
            }
            pintaDet();
            ctx.vista.appendChild(h('div', { class: 'cs-a-dos' }, [lista, det]));
          } },
          { id: 'resp', n: 'Respondidas', i: I.check, cuenta: 2, sub: 'Todas las respuestas, con quién las aprobó', pinta: function (ctx) {
            var t = tabla([{ t: 'Cliente' }, { t: 'Asunto', c: 'opt' }, { t: 'Cuándo', c: 'num' }], R.map(function (r) { return [r[0], r[1], r[2]]; }));
            ctx.vista.appendChild(t.raiz);
            ctx.buscador('Buscar', t.trs);
          } },
          { id: 'guardadas', n: 'Respuestas guardadas', i: I.guardado, sub: 'Las que más se usan, para no escribir dos veces lo mismo', pinta: function (ctx) {
            var t = tabla([{ t: 'Respuesta' }, { t: 'Usada este mes', c: 'num' }], [[sub('Cambio de cita', 'Propone otra hora y pide confirmación'), '23'], [sub('Horario', 'Horario de la semana y del sábado'), '17'], [sub('Incidencia tras un trabajo', 'Disculpa y llamada al día siguiente'), '6']]);
            ctx.vista.appendChild(t.raiz);
          } }
        ]
      }, caja);
    },

    finanzas: function (caja) {
      var G = [['2 dic', 'Azulejos del Sur', 'Baño calle Olmo', 612], ['4 dic', 'Gasolinera Norte', 'Furgoneta 2', 55.2], ['5 dic', 'Maderas Rivera', 'Cocina calle Mayor', 1240], ['7 dic', 'Pinturas Sol', 'Pintura local Sur', 310.4]];
      var NUEVO = ['9 dic', 'Ferretería Central', 'Baño calle Olmo', 48.6];
      var leido = false, guardado = false;
      function total() { return G.reduce(function (s, g) { return s + g[3]; }, 0); }
      aplicacion({
        nombre: 'Gastos', logo: 'GA',
        avisos: [['Ticket nuevo', 'Ana ha subido la foto de un ticket desde el móvil.'], ['Cierre de mes', 'Faltan 2 tickets por revisar antes del día 31.']],
        vistas: [
          { id: 'nuevo', n: 'Nuevo gasto', i: I.foto, cuenta: guardado ? 0 : 1, sub: 'La foto del ticket rellena el gasto. Tú confirmas', pinta: function (ctx) {
            var ticket = h('div', { class: 'cs-ticket', 'aria-hidden': 'true' }, [
              h('b', null, ['FERRETERÍA CENTRAL']), h('span', null, ['09/12  10:42']), h('span', null, ['Silicona x2 ....... 11,80']), h('span', null, ['Tornillería ....... 14,50']),
              h('span', null, ['Grifo mono ........ 22,30']), h('b', null, ['TOTAL ............. 48,60'])
            ]);
            var C = [['Proveedor', NUEVO[1]], ['Fecha', '9 de diciembre'], ['Importe', euros(NUEVO[3])], ['Categoría', 'Material'], ['Trabajo', NUEVO[2]]];
            var dds = [], dl = h('dl', { class: 'cs-campos' });
            C.forEach(function (c) { var dd = h('dd', { class: leido ? 'lleno' : null }, [leido ? c[1] : 'Sin leer']); dl.appendChild(h('dt', null, [c[0]])); dl.appendChild(dd); dds.push(dd); });
            ctx.vista.appendChild(h('div', { class: 'cs-gasto' }, [ticket, dl]));
            if (guardado) { ctx.vista.appendChild(banda('ok', 'Guardado en «Baño calle Olmo».')); return; }
            var b = boton(leido ? 'Leer otra vez' : 'Leer el ticket', leido ? 'cs-btn cs-btn-2' : 'cs-btn'), ok = boton('Guardar gasto');
            ok.hidden = !leido;
            ctx.acc.appendChild(b); ctx.acc.appendChild(ok);
            b.addEventListener('click', function () {
              b.disabled = true; ok.hidden = true; dds.forEach(function (d) { d.textContent = 'Sin leer'; d.className = ''; });
              enSerie(C.length, 220, function (i) { dds[i].textContent = C[i][1]; dds[i].className = 'lleno'; }, function () {
                leido = true; b.disabled = false; b.textContent = 'Leer otra vez'; b.className = 'cs-btn cs-btn-2'; ok.hidden = false;
                ctx.aviso('Ticket leído. Revisa los campos y guárdalo si está bien.');
              });
            });
            ok.addEventListener('click', function () {
              guardado = true; G.push(NUEVO); ctx.cuenta('nuevo', 0); ctx.cuenta('mes', G.length);
              ctx.aviso('Gasto de ' + euros(NUEVO[3]) + ' guardado en «Baño calle Olmo».'); ctx.ir('mes');
            });
          } },
          { id: 'mes', n: 'Gastos del mes', i: I.recibo, cuenta: 4, sub: 'Diciembre', pinta: function (ctx) {
            var t = tabla([{ t: 'Fecha', c: 'opt' }, { t: 'Proveedor' }, { t: 'Trabajo', c: 'opt' }, { t: 'Importe', c: 'num' }],
              G.map(function (g) { return [g[0], subM(g[1], g[0] + ' · ' + g[2]), g[2], euros(g[3])]; }), ['', 'Total', '', euros(total())]);
            ctx.vista.appendChild(t.raiz);
            ctx.buscador('Buscar gasto', t.trs);
          } },
          { id: 'trabajo', n: 'Por trabajo', i: I.grafico, sub: 'Cuánto lleva gastado cada trabajo este mes', pinta: function (ctx) {
            var por = {}, orden = [];
            G.forEach(function (g) { if (!(g[2] in por)) { por[g[2]] = 0; orden.push(g[2]); } por[g[2]] += g[3]; });
            var L = orden.map(function (k) { return [k, por[k]]; }), max = Math.max.apply(null, L.map(function (x) { return x[1]; }));
            ctx.vista.appendChild(barras(L, max, euros));
          } }
        ]
      }, caja);
    },

    operaciones: function (caja) {
      var T = [['8:00', 'Revisión de caldera', 'Norte', '1 h', 'Ana'], ['8:00', 'Pintura de pasillo', 'Sur', '3 h', 'Sara'], ['8:30', 'Montaje de cocina', 'Centro', '4 h', 'Marcos'],
        ['9:30', 'Fuga en un baño', 'Norte', '1 h 30 min', 'Ana'], ['13:00', 'Cambio de grifo', 'Centro', '45 min', 'Marcos']];
      var EQ = [['Ana', 'Norte', '2 h 30 min'], ['Marcos', 'Centro', '4 h 45 min'], ['Sara', 'Sur', '3 h']];
      var repartido = false;
      aplicacion({
        nombre: 'Planificador', logo: 'PL',
        avisos: [['Trabajo nuevo', '«Cambio de grifo» se ha añadido para mañana.'], ['Material', 'La cocina de calle Mayor ya tiene el material en el almacén.']],
        vistas: [
          { id: 'manana', n: 'Mañana', i: I.calendario, cuenta: 5, sub: 'Martes · 5 trabajos', pinta: function (ctx) {
            var t = tabla([{ t: 'Hora', c: 'opt' }, { t: 'Trabajo' }, { t: 'Zona', c: 'opt' }, { t: 'Duración', c: 'opt' }, { t: 'Persona', c: 'num' }],
              T.map(function (x) { return [x[0], subM(x[1], x[0] + ' · zona ' + x[2]), x[2], x[3], chip(repartido ? 'ok' : 'gris', repartido ? x[4] : 'Sin asignar')]; }));
            ctx.vista.appendChild(t.raiz);
            if (repartido) return;
            var b = boton('Repartir');
            ctx.acc.appendChild(b);
            b.addEventListener('click', function () {
              b.disabled = true;
              enSerie(T.length, 200, function (i) { pon(t.trs[i].lastChild.firstChild, 'ok', T[i][4]); }, function () {
                repartido = true; b.hidden = true;
                ctx.aviso('5 trabajos entre 3 personas. Ana, todo en el norte; Marcos y Sara, sin cruzar la ciudad.');
              });
            });
          } },
          { id: 'equipo', n: 'Equipo', i: I.personas, sub: 'Quién va a dónde mañana', pinta: function (ctx) {
            ctx.vista.appendChild(h('div', { class: 'cs-a-tarjetas' }, EQ.map(function (e) {
              var suyos = T.filter(function (x) { return x[4] === e[0]; });
              return h('div', { class: 'cs-a-tarjeta' }, [h('b', null, [e[0]]), h('span', { class: 'cs-a-tarjeta-z' }, ['Zona ' + e[1]]),
                repartido ? h('span', null, [suyos.length + ' trabajos · ' + e[2]]) : h('span', { class: 'cs-a-tenue' }, ['Sin trabajos asignados'])]);
            })));
            if (!repartido) ctx.vista.appendChild(h('p', { class: 'cs-a-nota' }, ['Reparte los trabajos en «Mañana» para ver aquí la ruta de cada uno.']));
          } },
          { id: 'zonas', n: 'Zonas', i: I.mapa, sub: 'Los trabajos, agrupados por zona', pinta: function (ctx) {
            ctx.vista.appendChild(h('div', { class: 'cs-a-tarjetas' }, ['Norte', 'Centro', 'Sur'].map(function (z) {
              return h('div', { class: 'cs-a-tarjeta' }, [h('b', null, [z])].concat(T.filter(function (x) { return x[2] === z; }).map(function (x) { return h('span', null, [x[0] + ' · ' + x[1]]); })));
            })));
          } }
        ]
      }, caja);
    },

    marketing: function (caja) {
      var TEMAS = {
        'Antes y después': ['Así estaba este baño el lunes, y así lo dejamos el viernes.', 'Una cocina de 1998, puesta al día en cuatro días.', 'Del suelo viejo al nuevo, sin levantar el polvo de toda la casa.'],
        'Consejos': ['Tres señales de que tu caldera necesita una revisión.', 'Cómo evitar la humedad en el baño este invierno.', 'Qué mirar antes de pintar un pasillo.'],
        'Trabajo terminado': ['Terminamos el local de la calle Sur. Gracias por la confianza.', 'Reforma de baño entregada a tiempo.', 'Un pasillo con luz nueva en un solo día.']
      };
      var NOMBRES = Object.keys(TEMAS), tema = 0, aprobada = false, usadas = {};
      aplicacion({
        nombre: 'Publicaciones', logo: 'PU',
        avisos: [['Semana preparada', '3 publicaciones esperan tu visto bueno.'], ['Idea', 'El baño de calle Olmo se termina el viernes: buen «antes y después».']],
        vistas: [
          { id: 'semana', n: 'Semana', i: I.calendario, cuenta: aprobada ? 0 : 3, sub: 'Del lunes 15 al viernes 19', pinta: function (ctx) {
            var cal = h('div', { class: 'cs-a-cal' });
            var chips = [];
            function pinta() {
              vaciar(cal); chips = [];
              TEMAS[NOMBRES[tema]].forEach(function (txt, i) {
                var c = chip(aprobada ? 'ok' : 'ojo', aprobada ? 'Aprobada' : 'Por aprobar'); chips.push(c);
                cal.appendChild(h('div', { class: 'cs-a-dia' }, [h('p', { class: 'cs-a-dia-t' }, [['Lunes', 'Miércoles', 'Viernes'][i]]), h('p', null, [txt]), c]));
              });
            }
            ctx.vista.appendChild(segmentos('Tema de la semana', NOMBRES, tema, function (i) { tema = i; aprobada = false; ctx.cuenta('semana', 3); ap.hidden = false; pinta(); }));
            ctx.vista.appendChild(cal);
            pinta();
            var ap = boton('Aprobar la semana'); ap.hidden = aprobada;
            ctx.acc.appendChild(ap);
            ap.addEventListener('click', function () {
              aprobada = true; ap.hidden = true; chips.forEach(function (c) { pon(c, 'ok', 'Aprobada'); }); ctx.cuenta('semana', 0);
              ctx.aviso('Tres publicaciones aprobadas. En esta demo no se publica nada.');
            });
          } },
          { id: 'ideas', n: 'Ideas', i: I.idea, sub: 'Salen de los trabajos terminados y de las preguntas de los clientes', pinta: function (ctx) {
            var ID = [['Antes y después del baño de calle Olmo', 'Trabajo que se termina el viernes'], ['Cuánto dura una caldera', 'Pregunta repetida 4 veces este mes'], ['Un día con el equipo de pintura', 'Fotos del local de la calle Sur']];
            var ul = h('ul', { class: 'cs-a-tareas' });
            ID.forEach(function (x) {
              var c = chip(usadas[x[0]] ? 'ok' : 'gris', usadas[x[0]] ? 'En la semana que viene' : 'Sin usar');
              var b = boton('Usar', 'cs-btn-p'); b.hidden = !!usadas[x[0]];
              b.addEventListener('click', function () { usadas[x[0]] = true; pon(c, 'ok', 'En la semana que viene'); b.hidden = true; ctx.aviso('Idea añadida a la semana que viene.'); });
              ul.appendChild(h('li', null, [h('span', { class: 'cs-f-t' }, sub(x[0], x[1])), c, b]));
            });
            ctx.vista.appendChild(ul);
          } },
          { id: 'resultados', n: 'Resultados', i: I.grafico, sub: 'La semana pasada', pinta: function (ctx) {
            var t = tabla([{ t: 'Publicación' }, { t: 'Vistas', c: 'num' }, { t: 'Mensajes', c: 'num' }],
              [[sub('Una cocina de 1998, puesta al día', 'Lunes'), '1.240', '6'], [sub('Tres señales de que tu caldera…', 'Miércoles'), '860', '3'], [sub('Terminamos el local de la calle Sur', 'Viernes'), '540', '1']]);
            ctx.vista.appendChild(t.raiz);
            ctx.vista.appendChild(h('p', { class: 'cs-a-nota' }, ['Los «antes y después» traen el doble de mensajes que el resto.']));
          } }
        ]
      }, caja);
    },

    rrhh: function (caja) {
      var P = [['Contrato preparado para firmar', 'Administración'], ['Cuentas de correo y de la app creadas', 'IT'], ['Ropa y herramientas pedidas', 'Compras'],
        ['Formación de la primera semana asignada', 'Responsable de equipo'], ['Bienvenida enviada al equipo', 'RRHH']];
      var hechos = 0;
      var VAC = [['Marcos', '22 al 26 de diciembre', 'gris'], ['Sara', '2 y 3 de enero', 'gris']];
      aplicacion({
        nombre: 'Personas', logo: 'PE',
        avisos: [['Alta el lunes', 'Lucía empieza el lunes 15. Su alta tiene 5 pasos.'], ['Vacaciones', '2 solicitudes esperan respuesta.']],
        vistas: [
          { id: 'altas', n: 'Altas', i: I.persona, cuenta: 1, sub: 'Cada paso, con su responsable', pinta: function (ctx) {
            var pr = barra(hechos / P.length * 100), cnt = h('b', null, [hechos + ' de ' + P.length + ' pasos']);
            ctx.vista.appendChild(h('div', { class: 'cs-a-ficha' }, [h('span', { class: 'cs-a-avatar', 'aria-hidden': 'true' }, ['LG']),
              h('span', { class: 'cs-f-t' }, sub('Lucía Gómez', 'Ayudante de fontanería · empieza el lunes 15')), h('span', { class: 'cs-a-prog' }, [pr, cnt])]));
            var t = tabla([{ t: 'Paso' }, { t: 'Responsable', c: 'opt' }, { t: 'Estado', c: 'num' }],
              P.map(function (p, i) { return [subM(p[0], p[1]), p[1], chip(i < hechos ? 'ok' : 'gris', i < hechos ? 'Hecho' : 'Pendiente')]; }));
            ctx.vista.appendChild(t.raiz);
            if (hechos >= P.length) return;
            var b = boton('Empezar el alta');
            ctx.acc.appendChild(b);
            b.addEventListener('click', function () {
              b.disabled = true;
              enSerie(P.length - hechos, 280, function () {
                pon(t.trs[hechos].lastChild.firstChild, 'ok', 'Hecho'); hechos++;
                pr.firstChild.style.width = (hechos / P.length * 100) + '%'; cnt.textContent = hechos + ' de ' + P.length + ' pasos';
              }, function () { b.hidden = true; ctx.cuenta('altas', 0); ctx.aviso('Alta completa: 5 de 5 pasos, cada uno con su responsable.'); });
            });
          } },
          { id: 'equipo', n: 'Equipo', i: I.personas, sub: '6 personas', pinta: function (ctx) {
            var E = [['Ana', 'Fontanera', 'Marzo de 2021', ['ok', 'Activa']], ['Marcos', 'Montador', 'Junio de 2022', ['ok', 'Activo']], ['Sara', 'Pintora', 'Enero de 2023', ['ok', 'Activa']],
              ['Pedro', 'Encargado', 'Septiembre de 2019', ['ok', 'Activo']], ['Elena', 'Administración', 'Febrero de 2020', ['ojo', 'De vacaciones']], ['Lucía', 'Ayudante de fontanería', 'Lunes 15', [hechos >= P.length ? 'ok' : 'gris', hechos >= P.length ? 'Alta lista' : 'Alta en curso']]];
            var t = tabla([{ t: 'Persona' }, { t: 'Desde', c: 'opt' }, { t: 'Estado', c: 'num' }], E.map(function (e) { return [sub(e[0], e[1]), e[2], chip(e[3][0], e[3][1])]; }));
            ctx.vista.appendChild(t.raiz);
            ctx.buscador('Buscar persona', t.trs);
          } },
          { id: 'vac', n: 'Vacaciones', i: I.sol, cuenta: 2, sub: 'Solicitudes', pinta: function (ctx) {
            var t = tabla([{ t: 'Persona' }, { t: 'Estado', c: 'num' }, { t: 'Acción', c: 'num' }], VAC.map(function (v, i) {
              var c = chip(v[2], v[2] === 'ok' ? 'Aprobadas' : 'Pendiente'), b = boton('Aprobar', 'cs-btn-p'); b.hidden = v[2] === 'ok';
              b.addEventListener('click', function () {
                VAC[i][2] = 'ok'; pon(c, 'ok', 'Aprobadas'); b.hidden = true;
                ctx.cuenta('vac', VAC.filter(function (x) { return x[2] !== 'ok'; }).length);
                ctx.aviso('Vacaciones de ' + v[0] + ' aprobadas. Quedan fuera del planificador esos días.');
              });
              return [sub(v[0], v[1]), c, b];
            }));
            ctx.vista.appendChild(t.raiz);
          } }
        ]
      }, caja);
    },

    it: function (caja) {
      var R = [['Nuevo filtro en el listado de pedidos', 'ok', 'Bien', 'Sin problemas. Los tests nuevos cubren el filtro.'],
        ['Cambio en el cálculo de descuentos', 'mal', 'Bloquea', 'Redondea distinto que antes cuando el importe tiene tres decimales.'],
        ['Texto nuevo en la pantalla de alta', 'ojo', 'Revisar', 'El texto no cabe en un móvil de 360 px.'],
        ['Actualización de una dependencia', 'ok', 'Bien', 'Sin cambios de comportamiento.']];
      var solo = 0;
      var AJ = [['Informe por correo a las 06:00', true], ['Bloquear la subida si algo bloquea', true], ['Revisar también las dependencias', true], ['Avisar al móvil si algo bloquea', false]];
      aplicacion({
        nombre: 'Revisor nocturno', logo: 'RN',
        avisos: [['Informe de hoy', '4 cambios revisados a las 06:00. 1 bloquea la subida.'], ['Ajustes', 'Desde hoy también se revisan las dependencias.']],
        vistas: [
          { id: 'informe', n: 'Informe de hoy', i: I.doc, cuenta: 2, sub: 'Lunes · revisado a las 06:00', pinta: function (ctx) {
            ctx.vista.appendChild(banda('mal', '1 cambio bloquea la subida y 1 pide revisión. Los otros 2, bien.'));
            var caja2 = h('div');
            function pinta() {
              vaciar(caja2);
              var F = R.filter(function (r) { return !solo || r[1] !== 'ok'; });
              caja2.appendChild(tabla([{ t: 'Cambio' }, { t: 'Resultado', c: 'num' }], F.map(function (r) { return [sub(r[0], r[3]), chip(r[1], r[2])]; })).raiz);
            }
            ctx.acc.appendChild(segmentos('Qué cambios enseñar', ['Todo', 'Lo que pide atención'], solo, function (i) { solo = i; pinta(); }));
            ctx.vista.appendChild(caja2);
            pinta();
          } },
          { id: 'hist', n: 'Historial', i: I.historial, sub: 'Las últimas noches', pinta: function (ctx) {
            var t = tabla([{ t: 'Noche' }, { t: 'Cambios', c: 'num' }, { t: 'Bloquean', c: 'num' }, { t: 'Revisar', c: 'num opt' }],
              [['Lunes', '4', '1', '1'], ['Domingo', '0', '0', '0'], ['Sábado', '1', '0', '0'], ['Viernes', '7', '0', '2'], ['Jueves', '5', '1', '0']]);
            ctx.vista.appendChild(t.raiz);
          } },
          { id: 'ajustes', n: 'Ajustes', i: I.ajustes, sub: 'Cómo y cuándo te avisa', pinta: function (ctx) {
            var ul = h('ul', { class: 'cs-a-ajustes' });
            AJ.forEach(function (a, i) {
              var sw = h('button', { type: 'button', class: 'cs-sw', role: 'switch', 'aria-checked': a[1] ? 'true' : 'false', 'aria-label': a[0] }, [h('i')]);
              sw.addEventListener('click', function () { AJ[i][1] = !AJ[i][1]; sw.setAttribute('aria-checked', AJ[i][1] ? 'true' : 'false'); ctx.aviso('Ajuste guardado: «' + a[0] + '» ' + (AJ[i][1] ? 'activado.' : 'desactivado.')); });
              ul.appendChild(h('li', null, [h('span', null, [a[0]]), sw]));
            });
            ctx.vista.appendChild(ul);
          } }
        ]
      }, caja);
    },

    yaqu: function (caja) {
      function vistaTabla(cols, filas, ph, nota) {
        return function (ctx) {
          var t = tabla(cols, filas);
          ctx.vista.appendChild(t.raiz);
          if (ph) ctx.buscador(ph, t.trs);
          if (nota) ctx.vista.appendChild(h('p', { class: 'cs-a-nota' }, [nota]));
        };
      }
      function ch(c) { return chip(c[0], c[1]); }
      aplicacion({
        nombre: 'YaQu ERP', logo: 'Y',
        avisos: [['Presupuesto firmado', '«Reforma de baño» se firmó esta mañana.'], ['Gasto nuevo', 'Ferretería Central · 48,60 € en «Baño calle Olmo».']],
        vistas: [
          { id: 'inicio', n: 'Inicio', i: I.casa, sub: 'Lunes 15 de diciembre', pinta: function (ctx) {
            ctx.vista.appendChild(kpis([['Trabajos en curso', '7'], ['Presupuestos por firmar', '3'], ['Margen del mes', '31 %']]));
            ctx.vista.appendChild(h('p', { class: 'cs-a-grupo' }, ['Hoy']));
            ctx.vista.appendChild(tabla([{ t: 'Qué' }, { t: 'Hora', c: 'num' }], [['Visita: cocina calle Mayor', '10:00'], ['Entrega de material en calle Olmo', '12:30'], ['Revisión de caldera', '16:00']]).raiz);
          } },
          { id: 'trabajos', n: 'Trabajos', i: I.herramienta, cuenta: 7, sub: 'Todos los trabajos, con su avance y su margen', pinta: vistaTabla([{ t: 'Trabajo' }, { t: 'Margen', c: 'num opt' }, { t: 'Estado', c: 'num' }],
            [[sub('Baño calle Olmo', 'Ana y Marcos'), '34 %', ch(['ok', 'En curso · 62 %'])], [sub('Cocina calle Mayor', 'Marcos'), '27 %', ch(['gris', 'Empieza el lunes'])], [sub('Pintura local Sur', 'Sara'), '41 %', ch(['ok', 'Terminado'])]], 'Buscar trabajo') },
          { id: 'presupuestos', n: 'Presupuestos', i: I.doc, cuenta: 3, sub: 'El cliente los firma desde el móvil', pinta: vistaTabla([{ t: 'Presupuesto' }, { t: 'Importe', c: 'num opt' }, { t: 'Estado', c: 'num' }],
            [[sub('Reforma de baño', 'Laura M.'), '4.280,00 €', ch(['ok', 'Firmado'])], [sub('Cambio de ventanas', 'Jorge P.'), '2.150,00 €', ch(['ojo', 'Enviado'])], [sub('Pintura de oficina', 'Comunidad Plaza Norte'), '980,00 €', ch(['gris', 'Borrador'])]], 'Buscar presupuesto') },
          { id: 'clientes', n: 'Clientes', i: I.personas, sub: '3 clientes', pinta: vistaTabla([{ t: 'Cliente' }, { t: 'Trabajos', c: 'num' }],
            [['Laura M.', '3'], ['Jorge P.', '1'], ['Comunidad Plaza Norte', '5']], 'Buscar cliente') },
          { id: 'gastos', n: 'Gastos', i: I.recibo, sub: 'Diciembre', pinta: vistaTabla([{ t: 'Gasto' }, { t: 'Importe', c: 'num' }],
            [[sub('Ferretería Central', 'Baño calle Olmo'), '48,60 €'], [sub('Azulejos del Sur', 'Baño calle Olmo'), '612,00 €'], [sub('Combustible', 'Furgoneta 2'), '55,20 €']], 'Buscar gasto') },
          { id: 'equipo', n: 'Equipo', i: I.persona, sub: 'Horas de esta semana', pinta: vistaTabla([{ t: 'Persona' }, { t: 'Horas', c: 'num' }],
            [['Ana', '32 h'], ['Marcos', '28 h'], ['Sara', '35 h']]) },
          { id: 'informes', n: 'Informes', i: I.grafico, sub: 'Margen por trabajo', pinta: function (ctx) {
            ctx.vista.appendChild(barras([['Baño calle Olmo', 34], ['Cocina calle Mayor', 27], ['Pintura local Sur', 41]], 50, function (v) { return v + ' %'; }));
          } }
        ]
      }, caja);
    }
  };

  /* ── pestañas, rótulo de puntos y pictograma ───────────────────────────────────────────── */
  // los pictogramas (trazo SVG 24×24), en puntos como el de la oficina
  var ICO = {
    calidad: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM8.5 12l2.5 2.5 4.5-5',
    ventas: 'M4 20h16M7 16v-4M12 16V8M17 16V5',
    atencion: 'M4 5h16v11H9l-5 4zM8 9.5h8M8 12.5h5',
    finanzas: 'M8.5 3.5h7v3h-7zM7 5H5v16h14V5h-2M8.5 12.5l2.3 2.3 4.7-4.7',
    operaciones: 'M2 6.5h11v9.5H2zM13 9.5h4.6l3.4 3.6V16h-8M4.4 18.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M15.4 18.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0',
    marketing: 'M3 10v4h3l7 4V6l-7 4zM16 9.5a3.5 3.5 0 0 1 0 5M18.5 7a7 7 0 0 1 0 10',
    rrhh: 'M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 1 0 0 7M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M18 8v6M15 11h6',
    it: 'M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14',
    yaqu: 'M3 4h18v16H3zM3 8h18M8 8v12'
  };
  var tabs = Array.prototype.slice.call(seccion.querySelectorAll('.cs-deps [role="tab"]'));
  var hechas = {};
  var titEl = document.getElementById('cs-titulo-t'), titCv = document.getElementById('cs-titulo');
  var titulo = CP && titCv && titCv.getContext ? CP.texto(titCv, { paso: 3, radio: 1.15, alcance: 34, dur: 700, color: CP.VERDE }) : null;
  if (!titulo && titEl) titEl.parentNode.classList.add('cs-titulo-texto'); // sin lienzo: el rótulo, en texto
  if (titulo && fino && !reduce) {
    titCv.parentNode.addEventListener('pointermove', function (e) { var r = titCv.getBoundingClientRect(); titulo.raton(e.clientX - r.left, e.clientY - r.top); });
    titCv.parentNode.addEventListener('pointerleave', function () { titulo.raton(-1e4, -1e4); });
  }
  function formaTitulo() { if (titulo && titEl) { var g = CP.geometria(titEl, titCv); titulo.forma(g.texto, g.fuente, g.xs, g.base); } }
  var icoS = 60, icoDpr = Math.min(devicePixelRatio || 1, 2), icoCv = null, ico = null;
  if (CP && window.Path2D) {
    icoCv = document.createElement('canvas'); icoCv.className = 'cs-ico'; icoCv.setAttribute('aria-hidden', 'true');
    icoCv.width = icoCv.height = icoS * icoDpr;
    ico = CP.picto(icoCv, icoS, icoDpr);
  }
  var actual = -1;
  function activa(i, foco) {
    tabs.forEach(function (t, k) {
      var on = k === i;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    var t = tabs[i], panel = document.getElementById(t.getAttribute('aria-controls')), id = panel.id.replace('cs-p-', '');
    if (!hechas[id] && MINIS[id]) { var caja = panel.querySelector('.cs-mini'); if (caja) { MINIS[id](caja); hechas[id] = true; } }
    if (titEl) { titEl.textContent = t.textContent; formaTitulo(); }
    if (ico && ICO[id]) { var cab = panel.querySelector('.caso-cab'); if (cab) cab.insertBefore(icoCv, cab.querySelector('.cs-sellos')); ico.forma(ICO[id], actual < 0); }
    actual = i;
    if (foco) t.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { activa(i, false); });
    t.addEventListener('keydown', function (e) {
      var k = e.key, n = tabs.length, j = null;
      if (k === 'ArrowRight' || k === 'ArrowDown') j = (i + 1) % n;
      else if (k === 'ArrowLeft' || k === 'ArrowUp') j = (i - 1 + n) % n;
      else if (k === 'Home') j = 0;
      else if (k === 'End') j = n - 1;
      if (j == null) return;
      e.preventDefault(); activa(j, true);
    });
  });
  var pide = /[?&]caso=([a-z]+)/.exec(location.search), ini = 0;
  if (pide) tabs.forEach(function (t, k) { if (t.id === 'cs-t-' + pide[1]) ini = k; });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { activa(ini, false); }); else activa(ini, false);
  window.addEventListener('resize', function () { formaTitulo(); });
})();
