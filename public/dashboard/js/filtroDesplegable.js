// public/dashboard/js/filtroDesplegable.js — SCRUM-2198i · UN FILTRO QUE SE ABRE Y DEJA ELEGIR VARIOS
//
// Un botón («Población») que abre su lista: casillas, cuántas hay de cada una y, si la lista es larga, un buscador.
// En ordenador cae debajo del botón; en el móvil es la hoja de siempre (`.modal-overlay` + `.modal`). Cada casilla se
// aplica al momento: la lista de detrás cambia y el botón de la hoja dice cuántas quedan.
//
// No sabe de dónde salen los datos. Quien lo usa le da las opciones y le dice cuándo han cambiado.
(function () {
  'use strict';

  const TEXTOS = {
    // [PENDIENTE microcopy oficial] — propuestos en SCRUM-2198; los firma el orquestador.
    buscar: 'Buscar',
    nada: 'Nada con ese nombre.',
    desmarcar: 'Desmarcar todo',
    cerrar: 'Cerrar',
  };
  const CON_BUSCADOR = 8; // con más opciones que éstas, buscar es más rápido que mirar

  const llano = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let cerrarElAbierto = null;

  /**
   * `elegidos` es un Map valor → nombre (así la ficha del filtro puesto tiene nombre aunque la opción ya no venga).
   * `alCambiar()` se llama en cada casilla; `rotuloDeVer()` da el texto del botón de la hoja.
   */
  function filtroDesplegable({ clave, rotulo, elegidos, alCambiar, rotuloDeVer }) {
    let opciones = [];
    let panel = null;
    let capa = null;
    let refrescar = () => {};

    const nodo = createElement('div', 'filtro');
    const b = createElement('button', 'filtro__boton', '');
    b.type = 'button';
    b.dataset.filtro = clave;
    b.setAttribute('aria-haspopup', 'dialog');
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', () => (panel ? cerrar(true) : abrir()));
    nodo.appendChild(b);

    function pintarBoton() {
      b.replaceChildren(createElement('span', '', rotulo));
      if (elegidos.size) b.appendChild(createElement('span', 'filtro__cuantos', String(elegidos.size)));
      b.classList.toggle('filtro__boton--puesto', elegidos.size > 0);
    }

    function cerrar(devolverFoco) {
      if (!panel) return;
      (capa || panel).remove();
      panel = null;
      capa = null;
      refrescar = () => {};
      cerrarElAbierto = null;
      b.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', fuera, true);
      document.removeEventListener('keydown', tecla, true);
      if (devolverFoco) b.focus({ preventScroll: true });
    }
    function fuera(e) {
      if (panel.contains(e.target) || b.contains(e.target)) return;
      if (capa) { e.preventDefault(); return; } // en la hoja cierra el `click`: si no, el toque caería en lo de detrás
      cerrar(false);
    }
    function tecla(e) {
      if (e.key === 'Escape') { e.preventDefault(); cerrar(true); return; }
      if (e.key !== 'Tab') return;
      const paradas = [...panel.querySelectorAll('input, button')].filter((x) => !x.disabled && x.getClientRects().length);
      const alFinal = document.activeElement === paradas[paradas.length - 1];
      const alPrincipio = document.activeElement === paradas[0] || document.activeElement === panel;
      if (!(e.shiftKey ? alPrincipio : alFinal)) return;
      if (!capa) { cerrar(true); if (e.shiftKey) e.preventDefault(); return; }
      e.preventDefault();
      paradas[e.shiftKey ? paradas.length - 1 : 0].focus();
    }

    function abrir() {
      if (cerrarElAbierto) cerrarElAbierto();
      const enHoja = window.innerWidth <= 640;
      panel = createElement('div', enHoja ? 'modal filtro__panel filtro__panel--hoja' : 'filtro__panel');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', rotulo);
      panel.tabIndex = -1;

      if (enHoja) {
        const cabeza = createElement('div', 'filtro__cabeza');
        cabeza.appendChild(createElement('h2', 'modal-title', rotulo));
        const x = createElement('button', 'filtro__cerrar', '×');
        x.type = 'button';
        x.setAttribute('aria-label', TEXTOS.cerrar);
        x.addEventListener('click', () => cerrar(true));
        cabeza.appendChild(x);
        panel.appendChild(cabeza);
      }

      // Los puestos, primero: en una lista de cien clientes hay que ver cuáles están marcados. El orden no se mueve
      // mientras está abierta, o las casillas saltarían debajo del dedo.
      const orden = [...elegidos].map(([valor, nombre]) => ({ valor, nombre, n: 0 }))
        .concat(opciones.filter((o) => !elegidos.has(o.valor)));
      let buscador = null;
      if (orden.length > CON_BUSCADOR) {
        buscador = createElement('input', 'search-input filtro__buscar');
        buscador.type = 'search';
        buscador.autocomplete = 'off';
        buscador.placeholder = TEXTOS.buscar;
        buscador.setAttribute('aria-label', `${TEXTOS.buscar}: ${rotulo}`);
        panel.appendChild(buscador);
      }
      const lista = createElement('div', 'filtro__lista');
      const filas = orden.map((o) => {
        const fila = createElement('label', 'filtro__opcion');
        const casilla = document.createElement('input');
        casilla.type = 'checkbox';
        casilla.value = o.valor;
        casilla.checked = elegidos.has(o.valor);
        const n = createElement('span', 'filtro__n', '');
        fila.append(casilla, createElement('span', 'filtro__nombre', o.nombre), n);
        casilla.addEventListener('change', () => {
          if (casilla.checked) elegidos.set(o.valor, o.nombre); else elegidos.delete(o.valor);
          pintarBoton();
          refrescar();
          alCambiar();
        });
        lista.appendChild(fila);
        return { o, fila, casilla, n };
      });
      const nada = createElement('p', 'filtro__nada', TEXTOS.nada);
      nada.hidden = true;
      panel.append(lista, nada);
      if (buscador) {
        buscador.addEventListener('input', () => {
          const q = llano(buscador.value.trim());
          filas.forEach((f) => { f.fila.hidden = !llano(f.o.nombre).includes(q); });
          nada.hidden = filas.some((f) => !f.fila.hidden);
        });
      }

      const pie = createElement('div', 'filtro__pie');
      const desmarcar = createElement('button', 'btn btn-ghost', TEXTOS.desmarcar);
      desmarcar.type = 'button';
      desmarcar.addEventListener('click', () => {
        elegidos.clear();
        filas.forEach((f) => { f.casilla.checked = false; });
        pintarBoton();
        refrescar();
        (filas[0] ? filas[0].casilla : panel).focus();
        alCambiar();
      });
      pie.appendChild(desmarcar);
      let ver = null;
      if (enHoja) {
        ver = createElement('button', 'btn btn-primary filtro__ver', '');
        ver.type = 'button';
        ver.addEventListener('click', () => cerrar(true));
        pie.appendChild(ver);
      }
      panel.appendChild(pie);

      refrescar = () => {
        filas.forEach((f) => {
          const ahora = opciones.find((x) => x.valor === f.o.valor);
          const cuantas = ahora ? ahora.n : 0;
          f.n.textContent = String(cuantas);
          f.fila.classList.toggle('filtro__opcion--cero', !cuantas && !f.casilla.checked);
        });
        desmarcar.hidden = !elegidos.size;
        pie.hidden = !ver && !elegidos.size;
        if (ver) ver.textContent = rotuloDeVer();
      };
      refrescar();

      if (enHoja) {
        capa = createElement('div', 'modal-overlay');
        capa.addEventListener('click', (e) => { if (e.target === capa) cerrar(true); });
        panel.setAttribute('aria-modal', 'true');
        capa.appendChild(panel);
        document.body.appendChild(capa);
      } else {
        nodo.appendChild(panel);
        if (panel.getBoundingClientRect().right > document.documentElement.clientWidth - 8) panel.classList.add('filtro__panel--derecha');
      }
      b.setAttribute('aria-expanded', 'true');
      cerrarElAbierto = () => cerrar(false);
      document.addEventListener('pointerdown', fuera, true);
      document.addEventListener('keydown', tecla, true);
      // En el móvil no se enfoca el buscador: sacaría el teclado y taparía media lista.
      const primero = enHoja ? panel : (buscador || (filas[0] && filas[0].casilla) || panel);
      primero.focus({ preventScroll: true });
    }

    pintarBoton();
    return {
      nodo,
      boton: b,
      elegidos,
      /** Lo que ha contestado el servidor: con la lista abierta solo cambian las cifras. */
      ponerOpciones(nuevas) { opciones = nuevas; refrescar(); },
      pintarBoton,
      cerrar: () => cerrar(false),
    };
  }

  window.filtroDesplegable = filtroDesplegable;
})();
