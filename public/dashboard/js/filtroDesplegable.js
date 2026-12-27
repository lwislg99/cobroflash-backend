// public/dashboard/js/filtroDesplegable.js — SCRUM-2198i · UN CAMPO DE FILTRO: SE ESCRIBE O SE ELIGE, VARIOS A LA VEZ
//
// Un campo con su nombre encima y lo puesto dentro: «Todas», «Getafe» o «Getafe y 1 más». Al pulsarlo se escribe en él
// y su lista se va reduciendo; también se puede elegir sin escribir. En el móvil abre una hoja con el mismo campo arriba.
// Cada casilla se aplica al momento.
//
// Es el patrón `combobox` con lista de selección múltiple: el foco no sale de donde se escribe y las flechas mueven la
// opción activa (`aria-activedescendant`). No sabe de dónde salen los datos: quien lo usa le da las opciones.
(function () {
  'use strict';

  const TEXTOS = {
    // [PENDIENTE microcopy oficial] — propuestos en SCRUM-2198; los firma el orquestador.
    yUnoMas: '{nombre} y 1 más',
    yMas: '{nombre} y {n} más',
    escribe: 'Escribe para buscar',
    nada: 'Nada con ese nombre',
    quitar: 'Quitar el filtro de {campo}',
    desmarcar: 'Desmarcar todo',
    cerrar: 'Cerrar',
  };
  const poner = (texto, valores) => texto.replace(/\{(\w+)\}/g, (_, k) => String(valores[k]));
  const llano = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const enMovil = () => window.innerWidth <= 640;
  let cerrarElAbierto = null;

  /**
   * `elegidos` es un Map valor → nombre. `vacio` es lo que dice el campo sin nada puesto. `corto`: con tan pocas opciones
   * no se escribe. `alCambiar()` se llama en cada casilla; `rotuloDeVer()` da el texto del botón de la hoja.
   */
  function filtroDesplegable({ clave, rotulo, vacio, corto, elegidos, alCambiar, rotuloDeVer }) {
    const id = 'filtro-' + clave;
    let opciones = [];
    let abierto = null; // { panel, hoja, mando, buscador, filas, activa }

    const nodo = createElement('div', 'filtro');
    const nombre = createElement('label', 'filtro__rotulo', rotulo);
    nombre.htmlFor = id;
    const campo = createElement('input', 'filtro__campo');
    campo.id = id;
    campo.type = 'text';
    campo.dataset.filtro = clave;
    campo.autocomplete = 'off';
    campo.spellcheck = false;
    campo.setAttribute('role', 'combobox');
    campo.setAttribute('aria-expanded', 'false');
    const quitar = createElement('button', 'filtro__quitar', '×');
    quitar.type = 'button';
    quitar.setAttribute('aria-label', poner(TEXTOS.quitar, { campo: rotulo }));
    quitar.addEventListener('click', () => { cerrar(); elegidos.clear(); pintar(); campo.focus({ preventScroll: true }); alCambiar(); });
    nodo.append(nombre, campo, quitar);

    function resumen() {
      if (!elegidos.size) return vacio;
      const [primero] = elegidos.values();
      if (elegidos.size === 1) return primero;
      return elegidos.size === 2 ? poner(TEXTOS.yUnoMas, { nombre: primero }) : poner(TEXTOS.yMas, { nombre: primero, n: elegidos.size - 1 });
    }
    function pintar() {
      const seEscribeEnEl = abierto && abierto.buscador === campo;
      if (seEscribeEnEl) campo.placeholder = resumen(); else campo.value = resumen();
      campo.readOnly = Boolean(corto) || enMovil();
      nodo.classList.toggle('filtro--puesto', elegidos.size > 0);
      quitar.hidden = !elegidos.size;
    }

    function cerrar() {
      if (!abierto) return;
      const { panel, hoja } = abierto;
      abierto = null;
      cerrarElAbierto = null;
      document.removeEventListener('pointerdown', fuera, true);
      if (hoja) {
        if (window.visualViewport) window.visualViewport.removeEventListener('resize', ajustarALoVisible);
        if (hoja.open) hoja.close();
        hoja.remove();
      } else panel.remove();
      ['aria-controls', 'aria-activedescendant'].forEach((a) => campo.removeAttribute(a));
      campo.setAttribute('aria-expanded', 'false');
      campo.placeholder = '';
      pintar();
    }
    function fuera(e) { if (!nodo.contains(e.target)) cerrar(); }

    const aLaVista = () => abierto.filas.filter((f) => !f.fila.hidden);
    function activar(f) {
      if (abierto.activa) abierto.activa.fila.classList.remove('filtro__opcion--activa');
      abierto.activa = f || null;
      if (!f) { abierto.mando.removeAttribute('aria-activedescendant'); return; }
      f.fila.classList.add('filtro__opcion--activa');
      f.fila.scrollIntoView({ block: 'nearest' });
      abierto.mando.setAttribute('aria-activedescendant', f.fila.id);
    }
    function marcar(f) {
      if (elegidos.has(f.o.valor)) elegidos.delete(f.o.valor); else elegidos.set(f.o.valor, f.o.nombre);
      pintar();
      refrescar();
      alCambiar();
    }
    function tecla(e) {
      if (!abierto) {
        if (e.key === 'ArrowDown' || e.key === 'Enter' || (campo.readOnly && e.key === ' ')) { e.preventDefault(); abrir(); }
        else if (!campo.readOnly && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) abrir(); // y la letra cae en el campo ya vacío
        return;
      }
      if (e.key === 'Escape' && !abierto.hoja) { e.preventDefault(); cerrar(); return; }
      if (e.key === 'Tab' && !abierto.hoja) { cerrar(); return; }
      const filas = aLaVista();
      const i = filas.indexOf(abierto.activa);
      if (e.key === 'ArrowDown') { e.preventDefault(); activar(filas[(i + 1) % filas.length]); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); activar(filas[i <= 0 ? filas.length - 1 : i - 1]); }
      else if (e.key === 'Enter' || (e.key === ' ' && !abierto.buscador)) {
        e.preventDefault();
        const f = abierto.activa || (filas.length === 1 ? filas[0] : null); // escribir «getafe» y Intro basta
        if (f) marcar(f);
      }
    }
    function buscar() {
      if (!abierto) return;
      const q = llano(abierto.buscador.value);
      abierto.filas.forEach((f) => { f.fila.hidden = !llano(f.o.nombre).includes(q); });
      abierto.nada.hidden = aLaVista().length > 0;
      if (abierto.activa && abierto.activa.fila.hidden) activar(null);
    }
    function refrescar() {
      if (!abierto) return;
      abierto.filas.forEach((f) => {
        const ahora = opciones.find((x) => x.valor === f.o.valor);
        const n = ahora ? ahora.n : 0;
        const puesta = elegidos.has(f.o.valor);
        f.n.textContent = String(n);
        f.fila.setAttribute('aria-selected', String(puesta));
        f.fila.classList.toggle('filtro__opcion--cero', !n && !puesta);
      });
      if (abierto.hoja) { abierto.ver.textContent = rotuloDeVer(); abierto.desmarcar.hidden = !elegidos.size; }
    }
    /** Con el teclado del móvil fuera, la hoja ocupa solo lo que se ve: si no, el teclado taparía la lista. */
    function ajustarALoVisible() {
      const v = window.visualViewport;
      if (!v || !abierto || !abierto.hoja) return;
      abierto.hoja.style.setProperty('--alto-visible', v.height + 'px');
      abierto.hoja.style.setProperty('--arriba-visible', v.offsetTop + 'px');
    }

    /** Lo que recibe las teclas mientras está abierta: el campo, el buscador de la hoja o la propia lista. */
    function esMando(n, lista) {
      n.setAttribute('aria-controls', lista.id);
      if (n !== campo) n.addEventListener('keydown', tecla);
      if (n === campo || n === lista) return;
      n.setAttribute('role', 'combobox');
      n.setAttribute('aria-expanded', 'true');
      n.setAttribute('aria-autocomplete', 'list');
      n.setAttribute('aria-label', rotulo);
    }

    function abrir() {
      if (abierto) return;
      if (cerrarElAbierto) cerrarElAbierto();
      const movil = enMovil();
      const panel = createElement('div', movil ? 'filtro__hoja-dentro' : 'filtro__panel');
      const lista = createElement('div', 'filtro__lista');
      lista.id = id + '-lista';
      lista.setAttribute('role', 'listbox');
      lista.setAttribute('aria-multiselectable', 'true');
      lista.setAttribute('aria-label', rotulo);

      // Los puestos, primero. El orden no se mueve mientras está abierta: las casillas saltarían debajo del dedo.
      const orden = corto ? opciones
        : [...elegidos].map(([valor, suyo]) => ({ valor, nombre: suyo })).concat(opciones.filter((o) => !elegidos.has(o.valor)));
      const filas = orden.map((o, i) => {
        const fila = createElement('div', 'filtro__opcion');
        fila.id = `${id}-${i}`;
        fila.setAttribute('role', 'option');
        const n = createElement('span', 'filtro__n', '');
        const f = { o, fila, n };
        fila.append(createElement('span', 'filtro__casilla'), createElement('span', 'filtro__nombre', o.nombre), n);
        fila.addEventListener('mousedown', (e) => e.preventDefault()); // el foco se queda donde se escribe
        fila.addEventListener('click', () => { activar(f); marcar(f); });
        lista.appendChild(fila);
        return f;
      });
      const nada = createElement('p', 'filtro__nada', TEXTOS.nada);
      nada.setAttribute('role', 'status');
      nada.hidden = true;
      abierto = { panel, filas, nada, activa: null };

      if (movil) {
        const hoja = createElement('dialog', 'filtro__hoja');
        hoja.setAttribute('aria-label', rotulo);
        const cabeza = createElement('div', 'filtro__cabeza');
        cabeza.appendChild(createElement('h2', 'filtro__titulo', rotulo));
        const x = createElement('button', 'filtro__cerrar', '×');
        x.type = 'button';
        x.setAttribute('aria-label', TEXTOS.cerrar);
        x.addEventListener('click', cerrarHoja);
        cabeza.appendChild(x);
        panel.appendChild(cabeza);
        if (!corto) {
          abierto.buscador = createElement('input', 'filtro__buscar');
          abierto.buscador.type = 'text';
          abierto.buscador.autocomplete = 'off';
          abierto.buscador.placeholder = TEXTOS.escribe;
          abierto.buscador.setAttribute('enterkeyhint', 'done');
          abierto.buscador.addEventListener('input', buscar);
          panel.appendChild(abierto.buscador);
        }
        const pie = createElement('div', 'filtro__pie');
        const desmarcar = createElement('button', 'filtro__desmarcar', TEXTOS.desmarcar);
        desmarcar.type = 'button';
        desmarcar.addEventListener('click', () => { elegidos.clear(); pintar(); refrescar(); abierto.mando.focus(); alCambiar(); });
        const ver = createElement('button', 'btn btn-primary filtro__ver', '');
        ver.type = 'button';
        ver.addEventListener('click', cerrarHoja);
        pie.append(desmarcar, ver);
        panel.append(lista, nada, pie);
        Object.assign(abierto, { hoja, ver, desmarcar, mando: abierto.buscador || lista });
        if (!abierto.buscador) lista.tabIndex = 0;
        hoja.appendChild(panel);
        hoja.addEventListener('click', (e) => { if (e.target === hoja) cerrarHoja(); });
        hoja.addEventListener('cancel', (e) => { e.preventDefault(); cerrarHoja(); }); // Escape y el «atrás» de Android
        document.body.appendChild(hoja);
        esMando(abierto.mando, lista);
        ajustarALoVisible();
        if (window.visualViewport) window.visualViewport.addEventListener('resize', ajustarALoVisible);
        hoja.showModal();
        abierto.mando.focus({ preventScroll: true });
      } else {
        panel.append(lista, nada);
        abierto.mando = campo;
        if (!corto) { abierto.buscador = campo; campo.value = ''; campo.setAttribute('aria-autocomplete', 'list'); }
        nodo.appendChild(panel);
        if (panel.getBoundingClientRect().right > document.documentElement.clientWidth - 16) panel.classList.add('filtro__panel--derecha');
        esMando(campo, lista);
        document.addEventListener('pointerdown', fuera, true);
      }
      campo.setAttribute('aria-expanded', 'true');
      cerrarElAbierto = cerrar;
      pintar();
      refrescar();
    }
    function cerrarHoja() { cerrar(); campo.focus({ preventScroll: true }); }

    campo.addEventListener('click', () => { if (!abierto) abrir(); });
    campo.addEventListener('keydown', tecla);
    campo.addEventListener('input', () => { if (abierto && abierto.buscador === campo) buscar(); });
    pintar();
    return {
      nodo,
      campo,
      elegidos,
      /** Lo que ha contestado el servidor: con la lista abierta solo cambian las cifras. */
      ponerOpciones(nuevas) { opciones = nuevas; pintar(); refrescar(); },
      pintar,
    };
  }

  window.filtroDesplegable = filtroDesplegable;
})();
