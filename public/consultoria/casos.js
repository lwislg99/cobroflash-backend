/* public/consultoria/casos.js · SCRUM-2056: «Lo que ya hemos automatizado», por departamento.
 *
 * Pestañas de departamento y, en cada uno, una mini demo que se puede tocar. Todo en el navegador, con datos
 * INVENTADOS: ni clientes reales ni datos de ninguna cuenta. «En uso» solo lo llevan los sistemas que ya funcionan
 * de verdad (QA autónomo, revisor nocturno y YaQu ERP), y está escrito en el HTML, no aquí.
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
  /** Pasos con pausa (o de golpe, con movimiento reducido). */
  function enSerie(n, ms, cada, fin) {
    var i = 0;
    (function sig() {
      if (i >= n) { if (fin) fin(); return; }
      cada(i++);
      if (reduce) sig(); else setTimeout(sig, ms);
    })();
  }
  /** La ventanita de cada demo: barra con título, cuerpo y pie con su acción y su estado. */
  function ventana(titulo) {
    var cuerpo = h('div', { class: 'cs-v-cuerpo' });
    var estado = h('p', { class: 'cs-v-estado', role: 'status', 'aria-live': 'polite' });
    var pie = h('div', { class: 'cs-v-pie' });
    var raiz = h('div', { class: 'cs-ventana' }, [
      h('div', { class: 'cs-v-barra' }, [h('span', { class: 'cs-v-luces', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i')]), h('span', { class: 'cs-v-tit' }, [titulo])]),
      cuerpo, pie, estado
    ]);
    return { raiz: raiz, cuerpo: cuerpo, pie: pie, estado: estado };
  }
  function boton(txt, clase) { return h('button', { type: 'button', class: clase || 'cs-btn' }, [txt]); }

  /* ── las mini demos ─────────────────────────────────────────────────────────────────────── */
  var MINIS = {
    calidad: function (caja) {
      var v = ventana('Tienda Demo · pruebas');
      var PR = [['Ver la ficha de un producto', 1], ['Buscar un producto', 1], ['Añadir al carrito', 1], ['Aplicar un cupón de descuento', 0], ['Crear una cuenta', 1], ['Finalizar la compra', 1]];
      var filas = PR.map(function (p) {
        var c = chip('gris', 'En cola');
        var li = h('li', { class: 'cs-fila' }, [h('span', { class: 'cs-f-t' }, [p[0]]), c]);
        return { li: li, chip: c, ok: p[1] };
      });
      v.cuerpo.appendChild(h('ul', { class: 'cs-lista' }, filas.map(function (f) { return f.li; })));
      var b = boton('Lanzar pruebas');
      v.pie.appendChild(b);
      b.addEventListener('click', function () {
        b.disabled = true; v.estado.textContent = 'Lanzando 6 pruebas…';
        filas.forEach(function (f) { f.chip.className = 'cs-chip gris'; f.chip.textContent = 'En cola'; var n = f.li.querySelector('.cs-f-nota'); if (n) f.li.removeChild(n); });
        enSerie(filas.length, 260, function (i) {
          var f = filas[i];
          f.chip.className = 'cs-chip ' + (f.ok ? 'ok' : 'mal'); f.chip.textContent = f.ok ? 'Pasa' : 'Falla';
          if (!f.ok) f.li.appendChild(h('span', { class: 'cs-f-nota' }, ['Posible fallo: la página da error 500 al aplicar el cupón.']));
        }, function () { v.estado.textContent = '5 pasan · 1 falla. El fallo ya está clasificado.'; b.disabled = false; b.textContent = 'Lanzar otra vez'; });
      });
      caja.appendChild(v.raiz);
    },

    ventas: function (caja) {
      var v = ventana('Consultas de esta semana');
      var L = [
        { t: 'Mantenimiento anual', o: 'Formulario web · hace 5 días', s: 28, a: 'Esperar respuesta', m: 'Ya contestó que lo pensará.' },
        { t: 'Pintar un local', o: 'Correo · hace 3 días', s: 41, a: 'Seguimiento el jueves', m: 'Pide precio orientativo, sin fecha.' },
        { t: 'Cambio de caldera', o: 'Teléfono · ayer', s: 91, a: 'Llamar hoy', m: 'Urgente: se ha quedado sin agua caliente.' },
        { t: 'Reforma de baño completo', o: 'Formulario web · hace 2 h', s: 78, a: 'Llamar hoy', m: 'Pide visita esta semana y manda medidas.' }
      ];
      var ul = h('ul', { class: 'cs-lista' });
      v.cuerpo.appendChild(ul);
      function pinta(prior) {
        vaciar(ul);
        var orden = prior ? L.slice().sort(function (a, b) { return b.s - a.s; }) : L;
        orden.forEach(function (x) {
          var li = h('li', { class: 'cs-fila' }, [
            h('span', { class: 'cs-f-t' }, [x.t, h('small', null, [x.o])]),
            prior ? chip(x.a === 'Llamar hoy' ? 'ok' : x.a === 'Esperar respuesta' ? 'gris' : 'ojo', x.a) : chip('gris', 'Sin ordenar')
          ]);
          if (prior) li.appendChild(h('span', { class: 'cs-f-nota' }, [h('b', null, [x.s + ' / 100']), ' · ' + x.m]));
          ul.appendChild(li);
        });
      }
      pinta(false);
      var b = boton('Priorizar');
      v.pie.appendChild(b);
      b.addEventListener('click', function () {
        var ya = b.getAttribute('data-hecho') === '1';
        pinta(!ya);
        b.setAttribute('data-hecho', ya ? '0' : '1'); b.textContent = ya ? 'Priorizar' : 'Ver por orden de llegada';
        v.estado.textContent = ya ? 'Por orden de llegada.' : 'Ordenadas por prioridad: 2 para llamar hoy.';
      });
      caja.appendChild(v.raiz);
    },

    atencion: function (caja) {
      var v = ventana('Bandeja de entrada');
      var M = [
        { m: '¿Podéis venir el martes en vez del lunes?', de: 'Laura', tipo: ['gris', 'Cambio de cita'], urg: 'Normal', r: 'Hola, Laura. Sin problema: pasamos la visita al martes a las 10:00. Si no te va bien esa hora, dinos cuál prefieres.' },
        { m: 'La puerta del armario que montasteis no cierra bien.', de: 'Jorge', tipo: ['mal', 'Incidencia'], urg: 'Alta', r: 'Hola, Jorge. Sentimos lo de la puerta. Mañana a primera hora te llama Pedro para pasar a ajustarla.' },
        { m: '¿Hasta qué hora abrís los sábados?', de: 'Sin nombre', tipo: ['ojo', 'Duda'], urg: 'Baja', r: 'Hola. Los sábados atendemos de 9:00 a 14:00. Si quieres, te reservamos un hueco.' }
      ];
      var lista = h('div', { class: 'cs-mensajes', role: 'group', 'aria-label': 'Mensajes recibidos' });
      var detalle = h('div', { class: 'cs-detalle' });
      v.cuerpo.appendChild(lista); v.cuerpo.appendChild(detalle);
      var bs = [];
      function elige(i) {
        bs.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
        var x = M[i];
        vaciar(detalle);
        detalle.appendChild(h('div', { class: 'cs-d-cab' }, [chip(x.tipo[0], x.tipo[1]), h('span', { class: 'cs-d-urg' }, ['Urgencia: ' + x.urg])]));
        detalle.appendChild(h('p', { class: 'cs-d-et' }, ['Respuesta propuesta']));
        detalle.appendChild(h('p', { class: 'cs-d-txt' }, [x.r]));
        v.estado.textContent = '';
      }
      M.forEach(function (x, i) {
        var b = h('button', { type: 'button', class: 'cs-msg', 'aria-pressed': 'false' }, [h('b', null, [x.de]), h('span', null, [x.m])]);
        b.addEventListener('click', function () { elige(i); });
        lista.appendChild(b); bs.push(b);
      });
      elige(0);
      var ap = boton('Aprobar respuesta');
      v.pie.appendChild(ap);
      v.pie.appendChild(h('span', { class: 'cs-v-nota' }, ['La revisa una persona antes de enviarla.']));
      ap.addEventListener('click', function () { v.estado.textContent = 'Aprobada. En esta demo no se envía nada.'; });
      caja.appendChild(v.raiz);
    },

    finanzas: function (caja) {
      var v = ventana('Gastos del mes');
      var ticket = h('div', { class: 'cs-ticket', 'aria-hidden': 'true' }, [
        h('b', null, ['FERRETERÍA CENTRAL']), h('span', null, ['09/12  10:42']), h('span', null, ['Silicona x2 ....... 11,80']), h('span', null, ['Tornillería ....... 14,50']),
        h('span', null, ['Grifo mono ........ 22,30']), h('b', null, ['TOTAL ............. 48,60'])
      ]);
      var C = [['Proveedor', 'Ferretería Central'], ['Fecha', '9 de diciembre'], ['Importe', '48,60 €'], ['Categoría', 'Material'], ['Trabajo', 'Baño calle Olmo']];
      var dds = [];
      var dl = h('dl', { class: 'cs-campos' }, []);
      C.forEach(function (c) { var dd = h('dd', null, ['—']); dl.appendChild(h('dt', null, [c[0]])); dl.appendChild(dd); dds.push(dd); });
      v.cuerpo.appendChild(h('div', { class: 'cs-gasto' }, [ticket, dl]));
      var b = boton('Leer el ticket'), ok = boton('Confirmar', 'cs-btn cs-btn-2');
      ok.hidden = true;
      v.pie.appendChild(b); v.pie.appendChild(ok);
      b.addEventListener('click', function () {
        b.disabled = true; ok.hidden = true; dds.forEach(function (d) { d.textContent = '—'; d.className = ''; });
        v.estado.textContent = 'Leyendo la foto del ticket…';
        enSerie(C.length, 220, function (i) { dds[i].textContent = C[i][1]; dds[i].className = 'lleno'; }, function () {
          v.estado.textContent = 'Listo para confirmar. Tú decides si se guarda.'; ok.hidden = false; b.disabled = false; b.textContent = 'Leer otra vez';
        });
      });
      ok.addEventListener('click', function () { ok.hidden = true; v.estado.textContent = 'Gasto guardado en «Baño calle Olmo».'; });
      caja.appendChild(v.raiz);
    },

    operaciones: function (caja) {
      var v = ventana('Trabajos de mañana');
      var T = [['Revisión de caldera', 'Norte', '1 h', 'Ana', '8:00'], ['Montaje de cocina', 'Centro', '4 h', 'Marcos', '8:30'], ['Fuga en un baño', 'Norte', '1 h 30 min', 'Ana', '9:30'],
        ['Pintura de pasillo', 'Sur', '3 h', 'Sara', '8:00'], ['Cambio de grifo', 'Centro', '45 min', 'Marcos', '13:00']];
      var filas = T.map(function (t) {
        var c = chip('gris', 'Sin asignar');
        return { li: h('li', { class: 'cs-fila' }, [h('span', { class: 'cs-f-t' }, [t[0], h('small', null, ['Zona ' + t[1] + ' · ' + t[2]])]), c]), chip: c, t: t };
      });
      v.cuerpo.appendChild(h('ul', { class: 'cs-lista' }, filas.map(function (f) { return f.li; })));
      var b = boton('Repartir');
      v.pie.appendChild(b);
      b.addEventListener('click', function () {
        b.disabled = true; v.estado.textContent = 'Repartiendo por zona y duración…';
        enSerie(filas.length, 200, function (i) { var f = filas[i]; f.chip.className = 'cs-chip ok'; f.chip.textContent = f.t[3] + ' · ' + f.t[4]; },
          function () { v.estado.textContent = '5 trabajos entre 3 personas. Ana, todo en el norte; Marcos y Sara, sin cruzar la ciudad.'; });
      });
      caja.appendChild(v.raiz);
    },

    marketing: function (caja) {
      var v = ventana('Publicaciones de la semana');
      var TEMAS = {
        'Antes y después': ['Así estaba este baño el lunes, y así lo dejamos el viernes.', 'Una cocina de 1998, puesta al día en cuatro días.', 'Del suelo viejo al nuevo, sin levantar el polvo de toda la casa.'],
        'Consejos': ['Tres señales de que tu caldera necesita una revisión.', 'Cómo evitar la humedad en el baño este invierno.', 'Qué mirar antes de pintar un pasillo.'],
        'Trabajo terminado': ['Terminamos el local de la calle Sur. Gracias por la confianza.', 'Reforma de baño entregada a tiempo.', 'Un pasillo con luz nueva en un solo día.']
      };
      var seg = h('div', { class: 'cs-temas', role: 'group', 'aria-label': 'Tema de la semana' });
      var ul = h('ul', { class: 'cs-lista' });
      v.cuerpo.appendChild(seg); v.cuerpo.appendChild(ul);
      var bs = [], DIAS = ['Lunes', 'Miércoles', 'Viernes'], tema = 'Antes y después', chips = [];
      function pinta() {
        vaciar(ul); chips = [];
        TEMAS[tema].forEach(function (txt, i) {
          var c = chip('ojo', 'Pendiente de aprobar'); chips.push(c);
          ul.appendChild(h('li', { class: 'cs-fila' }, [h('span', { class: 'cs-f-t' }, [txt, h('small', null, [DIAS[i]])]), c]));
        });
        v.estado.textContent = '';
      }
      Object.keys(TEMAS).forEach(function (t) {
        var b = h('button', { type: 'button', class: 'cs-tema', 'aria-pressed': t === tema ? 'true' : 'false' }, [t]);
        b.addEventListener('click', function () { tema = t; bs.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); pinta(); });
        seg.appendChild(b); bs.push(b);
      });
      pinta();
      var ap = boton('Aprobar la semana');
      v.pie.appendChild(ap);
      ap.addEventListener('click', function () { chips.forEach(function (c) { c.className = 'cs-chip ok'; c.textContent = 'Aprobada'; }); v.estado.textContent = 'Tres publicaciones aprobadas. En esta demo no se publica nada.'; });
      caja.appendChild(v.raiz);
    },

    rrhh: function (caja) {
      var v = ventana('Alta de una persona nueva');
      var P = [['Contrato preparado para firmar', 'Administración'], ['Cuentas de correo y de la app creadas', 'IT'], ['Ropa y herramientas pedidas', 'Compras'],
        ['Formación de la primera semana asignada', 'Responsable de equipo'], ['Bienvenida enviada al equipo', 'RRHH']];
      var filas = P.map(function (p) {
        var c = chip('gris', 'Pendiente');
        return { li: h('li', { class: 'cs-fila' }, [h('span', { class: 'cs-f-t' }, [p[0], h('small', null, [p[1]])]), c]), chip: c };
      });
      v.cuerpo.appendChild(h('ul', { class: 'cs-lista' }, filas.map(function (f) { return f.li; })));
      var b = boton('Empezar el alta');
      v.pie.appendChild(b);
      b.addEventListener('click', function () {
        b.disabled = true;
        filas.forEach(function (f) { f.chip.className = 'cs-chip gris'; f.chip.textContent = 'Pendiente'; });
        enSerie(filas.length, 280, function (i) { filas[i].chip.className = 'cs-chip ok'; filas[i].chip.textContent = 'Hecho'; v.estado.textContent = (i + 1) + ' de 5 pasos'; },
          function () { v.estado.textContent = 'Alta completa: 5 de 5 pasos, cada uno con su responsable.'; b.disabled = false; b.textContent = 'Repetir el alta'; });
      });
      caja.appendChild(v.raiz);
    },

    it: function (caja) {
      var v = ventana('Informe de esta noche · 06:00');
      var R = [['Nuevo filtro en el listado de pedidos', 'ok', 'Bien', 'Sin problemas. Los tests nuevos cubren el filtro.'],
        ['Cambio en el cálculo de descuentos', 'mal', 'Bloquea', 'Redondea distinto que antes cuando el importe tiene tres decimales.'],
        ['Texto nuevo en la pantalla de alta', 'ojo', 'Revisar', 'El texto no cabe en un móvil de 360 px.'],
        ['Actualización de una dependencia', 'ok', 'Bien', 'Sin cambios de comportamiento.']];
      var fil = h('div', { class: 'cs-temas', role: 'group', 'aria-label': 'Qué cambios enseñar' });
      var ul = h('ul', { class: 'cs-lista' });
      v.cuerpo.appendChild(fil); v.cuerpo.appendChild(ul);
      var solo = false, bs = [];
      function pinta() {
        vaciar(ul);
        R.filter(function (r) { return !solo || r[1] !== 'ok'; }).forEach(function (r) {
          ul.appendChild(h('li', { class: 'cs-fila' }, [h('span', { class: 'cs-f-t' }, [r[0]]), chip(r[1], r[2]), h('span', { class: 'cs-f-nota' }, [r[3]])]));
        });
        v.estado.textContent = solo ? '2 de 4 cambios piden atención.' : '4 cambios revisados esta noche.';
      }
      [['Todo', false], ['Lo que pide atención', true]].forEach(function (o) {
        var b = h('button', { type: 'button', class: 'cs-tema', 'aria-pressed': o[1] === solo ? 'true' : 'false' }, [o[0]]);
        b.addEventListener('click', function () { solo = o[1]; bs.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); pinta(); });
        fil.appendChild(b); bs.push(b);
      });
      pinta();
      caja.appendChild(v.raiz);
    },

    yaqu: function (caja) {
      var v = ventana('YaQu ERP');
      v.raiz.classList.add('cs-erp');
      var MOD = [
        ['Inicio', { kpi: [['Trabajos en curso', '7'], ['Presupuestos por firmar', '3'], ['Margen del mes', '31 %']], filas: [['Visita: cocina calle Mayor', '10:00'], ['Entrega de material en calle Olmo', '12:30']] }],
        ['Trabajos', { filas: [['Baño calle Olmo', ['ok', 'En curso · 62 %']], ['Cocina calle Mayor', ['gris', 'Empieza el lunes']], ['Pintura local Sur', ['ok', 'Terminado']]] }],
        ['Presupuestos', { filas: [['Reforma de baño · 4.280,00 €', ['ok', 'Firmado']], ['Cambio de ventanas · 2.150,00 €', ['ojo', 'Enviado']], ['Pintura de oficina · 980,00 €', ['gris', 'Borrador']]] }],
        ['Clientes', { filas: [['Laura M.', '3 trabajos'], ['Jorge P.', '1 trabajo'], ['Comunidad Plaza Norte', '5 trabajos']] }],
        ['Gastos', { filas: [['Ferretería Central · Baño calle Olmo', '48,60 €'], ['Azulejos del Sur · Baño calle Olmo', '612,00 €'], ['Combustible · Furgoneta 2', '55,20 €']] }],
        ['Equipo', { filas: [['Ana', '32 h esta semana'], ['Marcos', '28 h esta semana'], ['Sara', '35 h esta semana']] }],
        ['Informes', { barras: [['Baño calle Olmo', 34], ['Cocina calle Mayor', 27], ['Pintura local Sur', 41]] }]
      ];
      var nav = h('div', { class: 'cs-erp-nav', role: 'group', 'aria-label': 'Módulos de YaQu ERP' });
      var pant = h('div', { class: 'cs-erp-pant' });
      v.cuerpo.appendChild(h('div', { class: 'cs-erp-cuerpo' }, [nav, pant]));
      var bs = [];
      function abre(i) {
        bs.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
        var m = MOD[i][1];
        vaciar(pant);
        pant.appendChild(h('p', { class: 'cs-erp-tit' }, [MOD[i][0]]));
        if (m.kpi) pant.appendChild(h('div', { class: 'cs-kpis' }, m.kpi.map(function (k) { return h('div', { class: 'cs-kpi' }, [h('b', null, [k[1]]), h('span', null, [k[0]])]); })));
        if (m.filas) pant.appendChild(h('ul', { class: 'cs-lista' }, m.filas.map(function (f) {
          return h('li', { class: 'cs-fila' }, [h('span', { class: 'cs-f-t' }, [f[0]]), typeof f[1] === 'string' ? h('span', { class: 'cs-f-v' }, [f[1]]) : chip(f[1][0], f[1][1])]);
        })));
        if (m.barras) {
          pant.appendChild(h('p', { class: 'cs-d-et' }, ['Margen por trabajo']));
          pant.appendChild(h('ul', { class: 'cs-barras' }, m.barras.map(function (b) {
            var rel = h('i'); rel.style.width = (b[1] / 50 * 100) + '%';
            return h('li', null, [h('span', null, [b[0]]), h('span', { class: 'cs-barra', 'aria-hidden': 'true' }, [rel]), h('b', null, [b[1] + ' %'])]);
          })));
        }
        v.estado.textContent = '';
      }
      MOD.forEach(function (m, i) {
        var b = h('button', { type: 'button', class: 'cs-erp-mod', 'aria-pressed': 'false' }, [m[0]]);
        b.addEventListener('click', function () { abre(i); v.estado.textContent = 'Módulo ' + m[0] + '.'; });
        nav.appendChild(b); bs.push(b);
      });
      abre(0);
      caja.appendChild(v.raiz);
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
