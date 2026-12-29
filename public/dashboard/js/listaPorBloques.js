// public/dashboard/js/listaPorBloques.js — SCRUM-2198au · LOS BLOQUES Y LOS PUNTOS DE UNA LISTA DE REVISIÓN
//
// La parte de dentro del editor de listas de «Mantenimientos» (`mantenimientosView.js` pone el nombre, los plazos y guarda). Los
// bloques salen CERRADOS con cuántos puntos llevan, y se abre el que se quiera: con cien puntos no hay que bajar por todos.
//
//  · Lo escrito vive en la pantalla hasta guardar: `leer()` lo recoge en su orden, o dice qué falta y abre el bloque donde está.
//  · Un punto conserva su `id` aunque cambie de texto o de bloque, y uno quitado no se vuelve a usar.
(function () {
  'use strict';

  // Ficha: docs/microcopy/2026-12-29-SCRUM-2198-editor-de-listas.md. «Quitar», «Punto {n}», «+ Añadir punto» y los avisos de un punto
  // vacío o de que son demasiados los pone quien la llama: ya estaban firmados.
  const TEXTOS = {
    unPunto: '1 punto', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    variosPuntos: '{n} puntos', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    ningunPunto: 'Sin puntos', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    unBloque: '1 bloque', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    variosBloques: '{n} bloques', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    resumen: '{puntos} en {bloques}', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    enCadaAparato: '{n} en cada aparato', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    bloqueSinNombre: 'Bloque sin nombre', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    nombreDelBloque: 'Nombre del bloque', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    anadirBloque: '+ Añadir bloque', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    quitarBloque: 'Quitar bloque', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    seguroQuitarUno: '¿Quitar el bloque «{bloque}» con su punto?', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    seguroQuitar: '¿Quitar el bloque «{bloque}» con sus {n} puntos?', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    cambiarOrden: 'Cambiar el orden', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    ordenListo: 'Orden listo', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    subir: 'Subir el bloque «{bloque}»', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    bajar: 'Bajar el bloque «{bloque}»', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    moverABloque: 'Mover a otro bloque', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    mover: 'Mover', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    aQueBloque: 'A qué bloque', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    moverAqui: 'Mover aquí', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    movido: 'Punto movido a «{bloque}».', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    faltaNombre: 'Ponle un nombre al bloque.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    repetido: 'Ya hay un bloque que se llama «{bloque}». Cambia el nombre de uno de los dos.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    vacio: 'Este bloque no tiene puntos. Añade uno o quita el bloque.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    nombreLargo: 'Este nombre tiene {hay} letras y caben {max}. Acórtalo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    puntoLargo: 'Este punto tiene {hay} letras y caben {max}. Acórtalo o pártelo en dos.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
  };

  const PUNTOS_MAX = 100; // los topes de `validarItems`
  const NOMBRE_MAX = 40;
  const TEXTO_MAX = 160;
  const limpio = (texto) => String(texto || '').replace(/\s+/g, ' ').trim(); // como lo deja el servidor

  /** `rotulos`: los ya firmados de la pantalla. `alCambiar()`: algo se ha tocado. `nueva`: empieza con un bloque sin nombre, abierto. */
  function listaPorBloques({ id, items, nueva, rotulos, boton, enfocar, poner, alCambiar }) {
    const nodo = createElement('div', 'mant-editor lista-bloques');
    const resumen = createElement('p', 'mant-titulo lista-bloques__resumen');
    const caja = createElement('div', 'lista-bloques__caja');
    const usados = new Set(items.map((p) => p.id));
    let ordenando = false;
    let bloquesHechos = 0;
    let cerrarMover = null; // solo hay uno abierto

    const bloques = () => [...caja.children];
    const puntosDe = (b) => [...b.filas.children];
    const cuantos = () => bloques().reduce((n, b) => n + puntosDe(b).length, 0);
    const comoSeLlama = (b) => limpio(b.nombre.value) || TEXTOS.bloqueSinNombre;
    const enPuntos = (n) => (n === 0 ? TEXTOS.ningunPunto : n === 1 ? TEXTOS.unPunto : poner(TEXTOS.variosPuntos, { n }));

    /** Un punto nuevo necesita un `id` que no haya llevado ningún otro de esta lista, tampoco uno recién quitado. */
    function idLibre() {
      let n = 1;
      while (usados.has('propio-' + n)) n += 1;
      usados.add('propio-' + n);
      return 'propio-' + n;
    }

    /** Las cuentas, los números y qué se puede pulsar, después de cualquier cambio. */
    function refrescar() {
      const todos = bloques();
      todos.forEach((b, i) => {
        const bloque = comoSeLlama(b);
        const filas = puntosDe(b);
        const repetidos = filas.filter((f) => f.cada.checked).length;
        b.dice.textContent = bloque;
        b.dice.classList.toggle('lista-bloque__nombre--falta', !limpio(b.nombre.value));
        b.cuantos.textContent = enPuntos(filas.length);
        b.repetidos.textContent = poner(TEXTOS.enCadaAparato, { n: repetidos });
        b.repetidos.hidden = !repetidos;
        b.anadir.setAttribute('aria-label', `${rotulos.anadirPunto}: ${bloque}`);
        b.quitar.setAttribute('aria-label', `${TEXTOS.quitarBloque}: ${bloque}`);
        b.orden.hidden = !ordenando;
        b.subir.disabled = i === 0;
        b.bajar.disabled = i === todos.length - 1;
        b.subir.setAttribute('aria-label', poner(TEXTOS.subir, { bloque }));
        b.bajar.setAttribute('aria-label', poner(TEXTOS.bajar, { bloque }));
        filas.forEach((f, k) => {
          f.rotulo.textContent = poner(rotulos.punto, { n: k + 1 });
          f.quitar.setAttribute('aria-label', `${poner(rotulos.quitarPunto, { n: k + 1 })}: ${bloque}`);
          f.mover.setAttribute('aria-label', `${TEXTOS.moverABloque}: ${bloque}, ${poner(rotulos.punto, { n: k + 1 })}`);
          f.mover.hidden = todos.length < 2;
        });
      });
      if (todos.length < 2) ordenando = false;
      cambiarOrden.hidden = todos.length < 2;
      cambiarOrden.textContent = ordenando ? TEXTOS.ordenListo : TEXTOS.cambiarOrden;
      caja.classList.toggle('lista-bloques__caja--orden', ordenando);
      resumen.textContent = poner(TEXTOS.resumen, {
        puntos: enPuntos(cuantos()), bloques: todos.length === 1 ? TEXTOS.unBloque : poner(TEXTOS.variosBloques, { n: todos.length }),
      });
      resumen.hidden = !cuantos();
    }
    function cambiado() { if (cerrarMover) cerrarMover(); refrescar(); alCambiar(); }

    // ── UN PUNTO ────────────────────────────────────────────────────────────────────────────────────────────────────────
    function filaDePunto(p) {
      const fila = createElement('div', 'mant-punto');
      fila.dataset.punto = p.id;
      const campo = createElement('div', 'field');
      fila.rotulo = createElement('label', '', '');
      fila.rotulo.htmlFor = `mant-punto-${id}-${p.id}`;
      fila.texto = document.createElement('textarea');
      Object.assign(fila.texto, { id: fila.rotulo.htmlFor, rows: p.texto.length > TEXTO_MAX ? 6 : 2, maxLength: TEXTO_MAX, value: p.texto });
      // Un punto es una línea: «Intro» pasa al siguiente, que nace debajo.
      fila.texto.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
        e.preventDefault();
        if (limpio(fila.texto.value)) nuevoPunto(fila.closest('[data-bloque]'), fila);
      });
      campo.append(fila.rotulo, fila.texto);

      const pie = createElement('div', 'mant-punto__pie');
      const casilla = createElement('label', 'mant-casilla');
      fila.cada = document.createElement('input');
      fila.cada.type = 'checkbox';
      fila.cada.checked = p.ambito === 'elemento';
      fila.cada.addEventListener('change', cambiado);
      casilla.append(fila.cada, createElement('span', '', rotulos.cadaAparatoCasilla));
      const hueco = createElement('div', 'mant-punto__mover');
      hueco.hidden = true;
      fila.mover = boton('mover-punto', createElement('button', 'btn btn-ghost', TEXTOS.mover), () => elegirDestino(fila, hueco));
      fila.mover.setAttribute('aria-expanded', 'false');
      fila.quitar = boton('quitar-punto', createElement('button', 'btn btn-ghost', rotulos.quitar), () => {
        const seguir = elVecino(fila);
        fila.remove();
        cambiado();
        enfocar(seguir());
      });
      const acciones = createElement('div', 'mant-punto__acciones');
      acciones.append(fila.mover, fila.quitar);
      pie.append(casilla, acciones);
      fila.append(campo, pie, hueco);
      return fila;
    }
    /** A dónde va el foco cuando `fila` se va de su bloque: al punto de al lado o, si era el último, a «+ Añadir punto». */
    function elVecino(fila) {
      const vecino = fila.nextElementSibling || fila.previousElementSibling;
      const suyo = fila.closest('[data-bloque]');
      return () => (vecino ? vecino.quitar : suyo.anadir);
    }

    /** Elegir el bloque y pulsar «Mover»: con el teclado, un desplegable cambia de valor con cada flecha y no puede mover por su cuenta. */
    function elegirDestino(fila, hueco) {
      const estaba = !hueco.hidden;
      if (cerrarMover) cerrarMover();
      if (estaba) return;
      const suyo = fila.closest('[data-bloque]');
      const otros = bloques().filter((b) => b !== suyo);
      const cual = document.createElement('select');
      cual.name = 'a-que-bloque';
      cual.id = `mant-mover-${id}-${fila.dataset.punto}`;
      otros.forEach((b, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = comoSeLlama(b); cual.appendChild(o); });
      cual.value = '0';
      cual.className = 'filtro__campo';
      const campo = createElement('div', 'filtro cuota-campo'); // con el nombre dentro, como los de la cuota
      const rotulo = createElement('label', 'filtro__rotulo', TEXTOS.aQueBloque);
      rotulo.htmlFor = cual.id;
      campo.append(rotulo, cual);
      hueco.replaceChildren(campo, boton('mover-punto-si', createElement('button', 'btn btn-secondary', TEXTOS.moverAqui), () => {
        const destino = otros[Number(cual.value)];
        const seguir = elVecino(fila);
        destino.filas.appendChild(fila);
        cambiado();
        window.showToast(poner(TEXTOS.movido, { bloque: comoSeLlama(destino) }));
        enfocar(seguir());
      }));
      hueco.hidden = false;
      fila.mover.setAttribute('aria-expanded', 'true');
      cerrarMover = () => { cerrarMover = null; hueco.hidden = true; hueco.replaceChildren(); fila.mover.setAttribute('aria-expanded', 'false'); };
      cual.focus();
    }

    function nuevoPunto(b, detrasDe) {
      if (cuantos() >= PUNTOS_MAX) { window.showToast(rotulos.demasiadosPuntos, 'warn'); return; }
      const fila = filaDePunto({ id: idLibre(), texto: '', ambito: 'instalacion' });
      b.filas.insertBefore(fila, detrasDe ? detrasDe.nextSibling : null);
      cambiado();
      fila.texto.focus();
    }

    // ── UN BLOQUE ───────────────────────────────────────────────────────────────────────────────────────────────────────
    function nuevoBloque(nombre, puntos) {
      const b = createElement('section', 'lista-bloque');
      bloquesHechos += 1;
      b.dataset.bloque = String(bloquesHechos);
      b.plegable = createElement('details', 'lista-bloque__plegable');
      const cabeza = createElement('summary', 'lista-bloque__cabeza');
      b.dice = createElement('span', 'lista-bloque__nombre');
      b.repetidos = createElement('span', 'badge badge-slate');
      b.cuantos = createElement('span', 'lista-bloque__cuantos');
      cabeza.append(b.dice, b.repetidos, b.cuantos);

      const dentro = createElement('div', 'lista-bloque__dentro');
      const campo = createElement('div', 'field');
      const rotulo = createElement('label', '', TEXTOS.nombreDelBloque);
      b.nombre = document.createElement('input');
      Object.assign(b.nombre, { type: 'text', id: `mant-bloque-${id}-${bloquesHechos}`, maxLength: NOMBRE_MAX, value: nombre });
      rotulo.htmlFor = b.nombre.id;
      b.nombre.addEventListener('input', cambiado);
      // «Intro» no guarda la lista a medias: pasa a escribir los puntos.
      b.nombre.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        const [primero] = puntosDe(b);
        if (primero) primero.texto.focus(); else nuevoPunto(b);
      });
      campo.append(rotulo, b.nombre);
      b.filas = createElement('div', 'lista-bloque__puntos');
      puntos.forEach((p) => b.filas.appendChild(filaDePunto(p)));
      b.anadir = boton('anadir-punto', createElement('button', 'btn btn-secondary', rotulos.anadirPunto), () => nuevoPunto(b));
      b.quitar = boton('quitar-bloque', createElement('button', 'btn btn-ghost', TEXTOS.quitarBloque), () => {
        const n = puntosDe(b).length;
        if (n && !window.confirm(poner(n === 1 ? TEXTOS.seguroQuitarUno : TEXTOS.seguroQuitar, { bloque: comoSeLlama(b), n }))) return;
        b.remove();
        cambiado();
        enfocar(anadirBloque);
      });
      const pie = createElement('div', 'lista-bloque__pie');
      pie.append(b.anadir, b.quitar);
      dentro.append(campo, b.filas, pie);
      b.plegable.append(cabeza, dentro);

      const mover = (dir) => (yo) => {
        const todos = bloques();
        const i = todos.indexOf(b);
        if (!todos[i + dir]) return;
        caja.insertBefore(b, dir < 0 ? todos[i - 1] : todos[i + 1].nextSibling);
        cambiado();
        enfocar(yo.disabled ? (dir < 0 ? b.bajar : b.subir) : yo); // al llegar al extremo, su botón se apaga y perdería el foco
      };
      b.orden = createElement('div', 'lista-bloque__orden');
      b.subir = boton('subir-bloque', createElement('button', 'btn btn-secondary', '↑'), mover(-1));
      b.bajar = boton('bajar-bloque', createElement('button', 'btn btn-secondary', '↓'), mover(1));
      b.orden.append(b.subir, b.bajar);
      b.append(b.plegable, b.orden);
      caja.appendChild(b);
      return b;
    }

    const anadirBloque = boton('anadir-bloque', createElement('button', 'btn btn-secondary', TEXTOS.anadirBloque), () => {
      const b = nuevoBloque('', []);
      b.plegable.open = true;
      cambiado();
      b.nombre.focus();
    });
    const cambiarOrden = boton('ordenar-bloques', createElement('button', 'btn btn-ghost', TEXTOS.cambiarOrden), () => {
      ordenando = !ordenando;
      if (ordenando) bloques().forEach((b) => { b.plegable.open = false; });
      refrescar();
    });
    const abajo = createElement('div', 'lista-bloques__pie');
    abajo.append(anadirBloque, cambiarOrden);
    nodo.append(resumen, caja, abajo);

    // Por bloques, en su orden. Uno que no venga seguido se junta con los suyos.
    const porBloque = new Map();
    items.forEach((p) => { if (!porBloque.has(p.seccion)) porBloque.set(p.seccion, []); porBloque.get(p.seccion).push(p); });
    porBloque.forEach((puntos, nombre) => nuevoBloque(nombre, puntos));
    if (nueva && !porBloque.size) nuevoBloque('', []).plegable.open = true;
    refrescar();

    /**
     * Los puntos como los espera el servidor, o `null` si falta algo: entonces `mal(frase, control)` ya lo ha dicho, con su bloque
     * abierto. Un bloque nuevo que se ha quedado en blanco, sin nombre ni puntos, no cuenta.
     */
    function leer(mal) {
      const no = (b, frase, control) => { b.plegable.open = true; mal(frase, control); return null; };
      const nombres = new Set();
      const todo = [];
      for (const b of bloques()) {
        const seccion = limpio(b.nombre.value);
        const filas = puntosDe(b);
        if (!seccion && !filas.length) continue;
        if (!seccion) return no(b, TEXTOS.faltaNombre, b.nombre);
        if (seccion.length > NOMBRE_MAX) return no(b, poner(TEXTOS.nombreLargo, { hay: seccion.length, max: NOMBRE_MAX }), b.nombre);
        if (nombres.has(seccion)) return no(b, poner(TEXTOS.repetido, { bloque: seccion }), b.nombre);
        nombres.add(seccion);
        if (!filas.length) return no(b, TEXTOS.vacio, b.nombre);
        for (const f of filas) {
          const texto = limpio(f.texto.value);
          if (!texto) return no(b, rotulos.puntoVacio, f.texto);
          if (texto.length > TEXTO_MAX) return no(b, poner(TEXTOS.puntoLargo, { hay: texto.length, max: TEXTO_MAX }), f.texto);
          todo.push({ id: f.dataset.punto, seccion, texto, ambito: f.cada.checked ? 'elemento' : 'instalacion' });
        }
      }
      if (!todo.length) { mal(rotulos.sinPuntos, null); return null; }
      if (todo.length > PUNTOS_MAX) { mal(rotulos.demasiadosPuntos, null); return null; }
      return todo;
    }

    // ── SCRUM-2198ax · Para el repaso de una lista traída (`traerLista.js`): qué hay, qué falta, ir a un sitio y añadir un punto ──
    const filaDe = (suId) => bloques().flatMap(puntosDe).find((f) => f.dataset.punto === suId);
    const ir = (b, control) => { b.plegable.open = true; enfocar(control); if (control.scrollIntoView) control.scrollIntoView({ block: 'center' }); };
    const irAFila = (f) => ir(f.closest('[data-bloque]'), f.texto);
    return {
      nodo,
      leer,
      cuantos,
      resumen: () => resumen.textContent,
      /** Lo que dice ahora un punto, o `null` si ya no está. */
      texto: (suId) => { const f = filaDe(suId); return f ? limpio(f.texto.value) : null; },
      /** Cómo se llama ahora el bloque de un punto, o `null` si el punto ya no está. */
      bloqueDe: (suId) => { const f = filaDe(suId); return f ? limpio(f.closest('[data-bloque]').nombre.value) : null; },
      irAPunto: (suId) => { const f = filaDe(suId); if (f) irAFila(f); },
      irAlUltimo: () => irAFila(bloques().flatMap(puntosDe).at(-1)),
      /** Lo que no cabe y los bloques con puntos y sin nombre, en su orden: `{ que, texto, hay, ir }`. */
      porArreglar: () => bloques().flatMap((b) => {
        const nombre = limpio(b.nombre.value);
        const filas = puntosDe(b);
        const suyo = nombre ? nombre.length > NOMBRE_MAX : filas.length > 0;
        return [
          ...(suyo ? [{ que: 'nombre', texto: nombre, hay: nombre.length, ir: () => ir(b, b.nombre) }] : []),
          ...filas.map((f) => [f, limpio(f.texto.value)]).filter(([, texto]) => texto.length > TEXTO_MAX)
            .map(([f, texto]) => ({ que: 'punto', texto, hay: texto.length, ir: () => irAFila(f) })),
        ];
      }),
      /** Un punto nuevo ya escrito, detrás de `trasId` o el primero de todos. Da el nombre de su bloque, o `null` si no caben más. */
      meter(texto, trasId) {
        if (cuantos() >= PUNTOS_MAX) { window.showToast(rotulos.demasiadosPuntos, 'warn'); return null; }
        const detras = trasId && filaDe(trasId);
        const b = detras ? detras.closest('[data-bloque]') : bloques()[0] || nuevoBloque('', []);
        b.filas.insertBefore(filaDePunto({ id: idLibre(), texto: limpio(texto), ambito: 'instalacion' }), detras ? detras.nextSibling : b.filas.firstChild);
        cambiado();
        return comoSeLlama(b);
      },
    };
  }

  listaPorBloques.TOPES = { PUNTOS_MAX, NOMBRE_MAX, TEXTO_MAX };
  window.listaPorBloques = listaPorBloques;
})();
