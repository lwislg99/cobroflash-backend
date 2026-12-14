// public/portada-dentro.js · SCRUM-2057b: el menú de la réplica del panel en «YaQu por dentro» (segunda sección de la
// portada). Patrón ARIA tablist: la barra lateral son las pestañas y cada pantalla su panel; las flechas (y Inicio/Fin)
// mueven el foco y cambian de pantalla, y solo la pestaña activa entra en el orden de tabulación. Todo el contenido ya
// está en el marcado: aquí solo se enseña y se esconde, así que nada se pinta al cargar y la página no salta. Lo que se
// ve es inventado.
(function () {
  'use strict';
  var lista = document.querySelector('#dentro [role="tablist"]');
  if (!lista) return;
  var tabs = Array.prototype.slice.call(lista.querySelectorAll('[role="tab"]'));
  var titulo = document.getElementById('rp-titulo');
  // Cada pantalla, por su id y a la vista: el censo de SCRUM-549 comprueba que todo lo que nace oculto en la portada
  // tiene un guion que lo enseña, y lo comprueba leyendo el id literal.
  var PANELES = {
    'dp-inicio': document.getElementById('dp-inicio'),
    'dp-trabajos': document.getElementById('dp-trabajos'),
    'dp-presupuestos': document.getElementById('dp-presupuestos'),
    'dp-clientes': document.getElementById('dp-clientes'),
    'dp-productos': document.getElementById('dp-productos'),
    'dp-gastos': document.getElementById('dp-gastos'),
    'dp-importar': document.getElementById('dp-importar')
  };

  function activa(tab, foco) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.classList.toggle('active', on);
      t.tabIndex = on ? 0 : -1;
      var panel = PANELES[t.getAttribute('aria-controls')];
      if (!panel) return;
      if (on) panel.hidden = false;
      else panel.hidden = true;
    });
    // La cabecera dice dónde estás, como en el panel de verdad.
    var rotulo = tab.querySelector('span');
    if (titulo && rotulo) titulo.textContent = rotulo.textContent;
    if (foco) tab.focus();
  }

  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { activa(t, false); });
    t.addEventListener('keydown', function (e) {
      var n = tabs.length, j = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % n;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + n) % n;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = n - 1;
      if (j === null) return;
      e.preventDefault();
      activa(tabs[j], true);
    });
  });
})();
