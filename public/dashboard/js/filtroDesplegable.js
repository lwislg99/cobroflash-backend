// public/dashboard/js/filtroDesplegable.js — SCRUM-2198i · LOS CAMPOS DE FILTRO: SE ESCRIBE, SE ELIGE O SE PONEN FECHAS
//
// Un recuadro con su nombre dentro, arriba, y lo puesto debajo: «Getafe», «Getafe y 1 más», «Contiene get», «Hasta el 31/12».
//  · `filtroDesplegable`: opciones con casilla, varias a la vez. Con `escrito`, lo que se teclea ya filtra (sin marcar nada)
//    y las opciones que coinciden salen debajo; al salir, el texto se queda puesto. Marcar una sustituye al texto.
//  · `filtroDeFechas`: desde y hasta, uno o los dos, con atajos.
//  · Con `unico` se elige UNA (SCRUM-2198q): se escribe para encontrarla, se cierra al elegir y no hay cifras ni ×.
//  · `hojaInferior`: la hoja que sube desde abajo en el móvil.
// En el móvil, los de elegir y las fechas abren la hoja; en los de escribir las sugerencias se abren en su sitio, porque lo
// que se quiere ver mientras se escribe es la lista de debajo.
//
// Los de opciones siguen el patrón `combobox` con lista de selección múltiple: el foco no sale del campo y las flechas
// mueven la opción activa (`aria-activedescendant`). No saben de dónde salen los datos: quien los usa se los da.
(function () {
  'use strict';

  // Ficha: docs/microcopy/2026-12-27-SCRUM-2198-filtros-de-mantenimientos.md. Firmó el orquestador por delegación, no Luis.
  const TEXTOS = {
    escribeOElige: 'Escribe o elige', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    elige: 'Elige', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    yUnoMas: '{nombre} y 1 más', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    yMas: '{nombre} y {n} más', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    contiene: 'Contiene {texto}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    nada: 'Nada con ese nombre', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    quitar: 'Quitar el filtro de {campo}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    desmarcar: 'Desmarcar todo', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    cerrar: 'Cerrar', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    desde: 'Desde', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    hasta: 'Hasta', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    quitarFechas: 'Quitar fechas', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    delAl: 'Del {desde} al {hasta}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    soloDesde: 'Desde el {desde}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    soloHasta: 'Hasta el {hasta}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    alReves: '«Hasta» no puede ser antes que «Desde».', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    finDeMes: 'Hasta fin de mes', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    mesQueViene: 'Mes que viene', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    tresMeses: 'Próximos 3 meses', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
  };
  const poner = (texto, valores) => texto.replace(/\{(\w+)\}/g, (_, k) => String(valores[k]));
  const llano = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const enMovil = () => window.innerWidth <= 640;
  const ESPERA = 250; // lo que se aguarda a la siguiente tecla antes de pedir la lista
  let cerrarElAbierto = null;

  /** Un `dialog` pegado abajo. `alCerrar()` se llama al pulsar la ×, fuera, Escape o el «atrás» de Android. */
  function hojaInferior({ titulo, debajo, contenido, alCerrar }) {
    const hoja = createElement('dialog', 'filtro__hoja');
    hoja.setAttribute('aria-label', titulo);
    const dentro = createElement('div', 'filtro__hoja-dentro');
    const cabeza = createElement('div', 'filtro__cabeza');
    const dice = createElement('div', 'filtro__dice');
    dice.appendChild(createElement('h2', 'filtro__titulo', titulo));
    if (debajo) dice.appendChild(createElement('p', 'filtro__debajo', debajo));
    const x = createElement('button', 'filtro__cerrar', '×');
    x.type = 'button';
    x.setAttribute('aria-label', TEXTOS.cerrar);
    x.addEventListener('click', alCerrar);
    cabeza.append(dice, x);
    dentro.append(cabeza, ...contenido);
    hoja.appendChild(dentro);
    hoja.addEventListener('click', (e) => { if (e.target === hoja) alCerrar(); });
    hoja.addEventListener('cancel', (e) => { e.preventDefault(); alCerrar(); });
    document.body.appendChild(hoja);
    hoja.showModal();
    return { x, cerrar() { if (hoja.open) hoja.close(); hoja.remove(); } };
  }

  /** El recuadro, su × y dónde se abre lo suyo. `alQuitar()` vacía el filtro; `alCerrar()`, si hace falta recoger algo. */
  function recuadro({ clave, rotulo, seEscribe, sinQuitar, alQuitar, alCerrar, rotuloDeVer, desmarcar }) {
    const id = 'filtro-' + clave;
    const nodo = createElement('div', 'filtro');
    const nombre = createElement('label', 'filtro__rotulo', rotulo);
    nombre.id = id + '-rotulo';
    nombre.htmlFor = id;
    const campo = createElement(seEscribe ? 'input' : 'button', 'filtro__campo');
    campo.id = id;
    campo.type = seEscribe ? 'text' : 'button';
    campo.dataset.filtro = clave;
    campo.setAttribute('aria-expanded', 'false');
    const quitar = createElement('button', 'filtro__quitar', '×');
    quitar.type = 'button';
    quitar.setAttribute('aria-label', poner(TEXTOS.quitar, { campo: rotulo }));
    quitar.addEventListener('click', () => {
      cerrar();
      // En un campo de escribir, devolver el foco con el dedo sacaría el teclado sin pedirlo.
      if (!seEscribe || !window.matchMedia('(pointer: coarse)').matches) campo.focus({ preventScroll: true });
      alQuitar();
    });
    nodo.append(nombre, campo, quitar);
    let abierto = null; // { panel, hoja, ver, limpiar, suceso }

    function pintar(texto, puesto) {
      if (seEscribe) campo.value = texto; else campo.textContent = texto || TEXTOS.elige;
      marcarPuesto(puesto);
    }
    function marcarPuesto(puesto) {
      nodo.classList.toggle('filtro--puesto', puesto && !sinQuitar);
      quitar.hidden = !puesto || Boolean(sinQuitar);
      if (abierto && abierto.hoja) { abierto.ver.textContent = rotuloDeVer(); abierto.limpiar.hidden = !puesto; }
    }
    function fuera(e) { if (!nodo.contains(e.target) && !abierto.panel.contains(e.target)) cerrar(); }
    function cerrar() {
      if (!abierto) return;
      const { panel, hoja, suceso } = abierto;
      if (suceso) document.removeEventListener(suceso, fuera, true);
      abierto = null;
      cerrarElAbierto = null;
      if (hoja) hoja.cerrar(); else panel.remove();
      nodo.classList.remove('filtro--abierto');
      campo.setAttribute('aria-expanded', 'false');
      if (alCerrar) alCerrar();
    }
    function cerrarYVolver() { cerrar(); campo.focus({ preventScroll: true }); }

    function abrir(contenido) {
      if (cerrarElAbierto) cerrarElAbierto();
      if (enMovil() && !seEscribe) {
        const pie = createElement('div', 'filtro__pie');
        const limpiar = createElement('button', 'filtro__desmarcar', desmarcar);
        limpiar.type = 'button';
        limpiar.addEventListener('click', () => { alQuitar(); abierto.hoja.x.focus(); });
        const ver = createElement('button', 'btn btn-primary filtro__ver', '');
        ver.type = 'button';
        ver.addEventListener('click', cerrarYVolver);
        pie.append(limpiar, ver);
        abierto = { ver, limpiar, hoja: hojaInferior({ titulo: rotulo, contenido: [...contenido, pie], alCerrar: cerrarYVolver }) };
      } else {
        const panel = createElement('div', 'filtro__panel');
        panel.append(...contenido);
        // En el móvil empuja lo de abajo en vez de taparlo: cierra con el `click`, o la fila se movería bajo el dedo.
        abierto = { panel, suceso: enMovil() ? 'click' : 'pointerdown' };
        if (enMovil()) {
          let ultimo = nodo;
          while (ultimo.nextElementSibling && ultimo.nextElementSibling.offsetTop === nodo.offsetTop) ultimo = ultimo.nextElementSibling;
          ultimo.after(panel);
          nodo.scrollIntoView({ block: 'start' });
        } else {
          nodo.appendChild(panel);
          if (panel.getBoundingClientRect().right > document.documentElement.clientWidth - 16) panel.classList.add('filtro__panel--derecha');
        }
        document.addEventListener(abierto.suceso, fuera, true);
      }
      nodo.classList.add('filtro--abierto');
      campo.setAttribute('aria-expanded', 'true');
      cerrarElAbierto = cerrar;
    }
    return { nodo, campo, pintar, marcarPuesto, abrir, cerrar, cerrarYVolver, enHoja: () => Boolean(abierto && abierto.hoja) };
  }

  /**
   * `elegidos` es un Map valor → nombre. `escrito` ({ texto }): se escribe en él, y lo tecleado es un filtro; sin él, solo
   * se elige. `alCambiar()` se llama con cada cambio; `rotuloDeVer()` da el texto del botón de la hoja.
   */
  function filtroDesplegable({ clave, rotulo, escrito: suyo, unico, elegidos, alCambiar, rotuloDeVer }) {
    const escrito = unico ? { texto: '' } : suyo; // en el de una sola, lo tecleado busca y no se queda
    const seEscribe = Boolean(escrito);
    let opciones = [];
    let lista = null; // { filas, nada, activa }
    let espera = 0;

    const r = recuadro({
      clave, rotulo, seEscribe, sinQuitar: unico, rotuloDeVer, desmarcar: TEXTOS.desmarcar,
      alQuitar() { limpiar(); refrescar(); alCambiar(); },
      alCerrar() {
        lista = null;
        ['aria-controls', 'aria-activedescendant'].forEach((a) => campo.removeAttribute(a));
        if (seEscribe) campo.placeholder = TEXTOS.escribeOElige;
        pintar();
        if (seEscribe && document.activeElement === campo) campo.select(); // lo siguiente que se escriba o se pegue pisa el resumen
      },
    });
    const { nodo, campo } = r;
    campo.setAttribute('role', 'combobox');
    campo.setAttribute('aria-haspopup', 'listbox');
    if (seEscribe) {
      campo.autocomplete = 'off';
      campo.spellcheck = false;
      campo.placeholder = TEXTOS.escribeOElige;
      campo.setAttribute('aria-autocomplete', 'list');
      campo.setAttribute('enterkeyhint', 'done');
    }

    function limpiar() { clearTimeout(espera); elegidos.clear(); if (escrito) escrito.texto = ''; if (lista && seEscribe) { campo.value = ''; escribir(); } pintar(); }
    function resumen() {
      if (!elegidos.size) return escrito && escrito.texto ? poner(TEXTOS.contiene, { texto: escrito.texto }) : '';
      const [primero] = elegidos.values();
      if (elegidos.size === 1) return primero;
      return elegidos.size === 2 ? poner(TEXTOS.yUnoMas, { nombre: primero }) : poner(TEXTOS.yMas, { nombre: primero, n: elegidos.size - 1 });
    }
    function pintar() {
      const puesto = Boolean(resumen());
      if (seEscribe && lista) { campo.placeholder = (elegidos.size && resumen()) || TEXTOS.escribeOElige; r.marcarPuesto(puesto); return; }
      r.pintar(resumen(), puesto);
    }

    const aLaVista = () => lista.filas.filter((f) => !f.fila.hidden);
    function activar(f) {
      if (lista.activa) lista.activa.fila.classList.remove('filtro__opcion--activa');
      lista.activa = f || null;
      const mando = r.enHoja() ? lista.caja : campo;
      if (!f) { mando.removeAttribute('aria-activedescendant'); return; }
      f.fila.classList.add('filtro__opcion--activa');
      f.fila.scrollIntoView({ block: 'nearest' });
      mando.setAttribute('aria-activedescendant', f.fila.id);
    }
    function marcar(f) {
      clearTimeout(espera);
      if (unico) {
        elegidos.clear();
        elegidos.set(f.o.valor, f.o.nombre);
        r.cerrar();
        if (window.matchMedia('(pointer: coarse)').matches) campo.blur(); // que el teclado no tape lo siguiente
        alCambiar();
        return;
      }
      if (elegidos.has(f.o.valor)) elegidos.delete(f.o.valor); else elegidos.set(f.o.valor, f.o.nombre);
      // Lo marcado sustituye a lo escrito. Se deja seleccionado: lo siguiente que se teclee lo pisa y las filas no saltan.
      if (seEscribe) { escrito.texto = ''; campo.select(); }
      pintar();
      refrescar();
      alCambiar();
    }
    function tecla(e) {
      if (!lista) {
        if (e.key === 'ArrowDown' || (seEscribe && e.key === 'Enter')) { e.preventDefault(); abrir(); }
        else if (seEscribe && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) abrir(); // y la letra cae en el campo
        return;
      }
      if (e.key === 'Escape' && !r.enHoja()) { e.preventDefault(); r.cerrar(); return; }
      if (e.key === 'Tab' && !r.enHoja()) { r.cerrar(); return; }
      const filas = aLaVista();
      const i = filas.indexOf(lista.activa);
      if (e.key === 'ArrowDown') { e.preventDefault(); activar(filas[(i + 1) % filas.length]); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); activar(filas[i <= 0 ? filas.length - 1 : i - 1]); }
      else if (e.key === 'Enter' || (e.key === ' ' && !seEscribe)) {
        e.preventDefault();
        if (unico) { const f = lista.activa || (campo.value.trim() && filas[0]); if (f) marcar(f); else if (!campo.value.trim()) r.cerrar(); }
        else if (lista.activa) marcar(lista.activa); else if (seEscribe) { escribir(true); r.cerrar(); } // Intro: con lo escrito basta
      }
    }
    function escribir(ya) {
      const q = llano(campo.value);
      lista.filas.forEach((f) => { f.fila.hidden = !llano(f.o.nombre).includes(q); });
      lista.nada.hidden = aLaVista().length > 0;
      if (lista.activa && lista.activa.fila.hidden) activar(null);
      // Con algo marcado, escribir solo busca otra que añadir: lo que se ve abajo es lo marcado.
      if (unico) return;
      if (elegidos.size) return;
      clearTimeout(espera);
      const aplicar = () => {
        if (campo.value.trim() === escrito.texto) return;
        escrito.texto = campo.value.trim();
        pintar();
        alCambiar();
      };
      if (ya) aplicar(); else espera = setTimeout(() => { if (lista) aplicar(); }, ESPERA);
    }
    function refrescar() {
      if (!lista) return;
      lista.filas.forEach((f) => {
        const ahora = opciones.find((x) => x.valor === f.o.valor);
        const n = ahora ? ahora.n : 0;
        const puesta = elegidos.has(f.o.valor);
        f.n.textContent = unico ? '' : String(n);
        f.fila.setAttribute('aria-selected', String(puesta));
        f.fila.classList.toggle('filtro__opcion--cero', !unico && !n && !puesta);
      });
      pintar();
    }

    /** `loEscrito`: ya está en el campo. No se toca si no hace falta: cambiarlo corta la palabra que compone el teclado del móvil. */
    function abrir(loEscrito) {
      if (lista) return;
      const caja = createElement('div', 'filtro__lista' + (unico ? ' filtro__lista--unica' : ''));
      caja.id = campo.id + '-lista';
      caja.setAttribute('role', 'listbox');
      if (!unico) caja.setAttribute('aria-multiselectable', 'true');
      caja.setAttribute('aria-label', rotulo);
      // Los puestos, primero. El orden no se mueve mientras está abierta: las casillas saltarían debajo del dedo.
      const orden = !seEscribe || unico ? opciones
        : [...elegidos].map(([valor, nombre]) => ({ valor, nombre })).concat(opciones.filter((o) => !elegidos.has(o.valor)));
      const filas = orden.map((o, i) => {
        const fila = createElement('div', 'filtro__opcion');
        fila.id = `${campo.id}-${i}`;
        fila.setAttribute('role', 'option');
        const n = createElement('span', 'filtro__n', '');
        const f = { o, fila, n };
        const nombre = createElement('span', 'filtro__nombre', o.nombre);
        if (o.detalle) nombre.appendChild(createElement('span', 'filtro__detalle', o.detalle));
        fila.append(createElement('span', 'filtro__casilla'), nombre, n);
        fila.addEventListener('mousedown', (e) => e.preventDefault()); // el foco se queda en el campo
        fila.addEventListener('click', () => { activar(f); marcar(f); });
        caja.appendChild(fila);
        return f;
      });
      const nada = createElement('p', 'filtro__nada', TEXTOS.nada);
      nada.setAttribute('role', 'status');
      nada.hidden = true;
      r.abrir([caja, nada]);
      lista = { caja, filas, nada, activa: null };
      campo.setAttribute('aria-controls', caja.id);
      if (r.enHoja()) { // el campo queda detrás de la hoja: las teclas las recibe la lista
        caja.tabIndex = 0;
        caja.addEventListener('keydown', tecla);
        caja.focus({ preventScroll: true });
      }
      if (loEscrito !== undefined) { if (campo.value !== loEscrito) campo.value = loEscrito; }
      else if (seEscribe) { campo.value = elegidos.size ? '' : escrito.texto; campo.select(); escribir(); }
      refrescar();
    }

    campo.addEventListener('click', () => { if (!lista) abrir(); else if (!seEscribe) r.cerrar(); });
    campo.addEventListener('keydown', tecla);
    // Con la lista cerrada (tras Intro o Escape) el campo sigue teniendo el foco y enseña el resumen. Una letra de teclado la
    // abre en `tecla`; el teclado del móvil, pegar o dictar no pasan por ahí. Lo nuevo es lo que cae donde estaba el cursor.
    let hueco = null;
    if (seEscribe) {
      campo.addEventListener('beforeinput', () => { hueco = [campo.selectionStart, campo.value.length - campo.selectionEnd]; });
      campo.addEventListener('input', () => {
        const [antes, despues] = hueco || [0, 0];
        hueco = null;
        if (!lista) abrir(campo.value.slice(antes, Math.max(antes, campo.value.length - despues)));
        escribir();
      });
    }
    pintar();
    return {
      nodo,
      campo,
      elegidos,
      resumen,
      pintar,
      /** Lo que ha contestado el servidor: con la lista abierta solo cambian las cifras. */
      ponerOpciones(nuevas) { opciones = nuevas; pintar(); refrescar(); },
      vaciar() { r.cerrar(); limpiar(); },
    };
  }

  // Días sin hora, como los manda el servidor: AAAA-MM-DD. Se cuentan en UTC para que ninguna zona los corra.
  const dia = (a, m, d) => new Date(Date.UTC(a, m, d)).toISOString().slice(0, 10);
  function atajos(hoy) {
    if (!hoy) return []; // sin la zona de la empresa no se sabe en qué mes está
    const [a, m, d] = hoy.split('-').map(Number);
    const ultimo = Number(dia(a, m + 3, 0).slice(8)); // el 30 de noviembre + 3 meses no es el 2 de marzo
    return [
      [TEXTOS.finDeMes, '', dia(a, m, 0)], // sin «desde»: lo que ya había vencido también hay que hacerlo
      [TEXTOS.mesQueViene, dia(a, m, 1), dia(a, m + 1, 0)],
      [TEXTOS.tresMeses, hoy, dia(a, m + 2, Math.min(d, ultimo))],
    ];
  }

  /** `fechas` es { desde, hasta }, con cadena vacía en el que no se ha puesto. `hoy`: el día de la empresa. */
  function filtroDeFechas({ clave, rotulo, fechas, hoy, alCambiar, rotuloDeVer }) {
    let partes = null; // { desde, hasta, botones, aviso }
    const r = recuadro({
      clave, rotulo, seEscribe: false, rotuloDeVer, desmarcar: TEXTOS.quitarFechas,
      alQuitar() { ponerFechas('', ''); },
      alCerrar() { partes = null; },
    });
    const { nodo, campo } = r;
    campo.setAttribute('aria-haspopup', 'dialog');
    campo.setAttribute('aria-labelledby', `${campo.id}-rotulo ${campo.id}`);

    /** «01/03»; con el año solo si queda tan lejos que se podría confundir con otro. */
    function corta(ymd) {
      const [a, m, d] = ymd.split('-');
      const lejos = hoy && Math.abs(Date.parse(ymd) - Date.parse(hoy)) > 330 * 864e5;
      return `${d}/${m}` + (lejos ? '/' + a.slice(2) : '');
    }
    function resumen() {
      const { desde, hasta } = fechas;
      if (desde && hasta) return poner(TEXTOS.delAl, { desde: corta(desde), hasta: corta(hasta) });
      if (desde) return poner(TEXTOS.soloDesde, { desde: corta(desde) });
      return hasta ? poner(TEXTOS.soloHasta, { hasta: corta(hasta) }) : '';
    }
    function pintar() {
      r.pintar(resumen(), Boolean(resumen()));
      if (!partes) return;
      partes.desde.value = fechas.desde;
      partes.hasta.value = fechas.hasta;
      partes.aviso.hidden = true;
      partes.botones.forEach(([b, d, h]) => b.setAttribute('aria-pressed', String(fechas.desde === d && fechas.hasta === h)));
    }
    function ponerFechas(desde, hasta) {
      if (desde === fechas.desde && hasta === fechas.hasta) return;
      fechas.desde = desde;
      fechas.hasta = hasta;
      pintar();
      alCambiar();
    }
    function alPonerFecha() {
      const { desde, hasta, aviso } = partes;
      // A medio escribir el año, el navegador ya da por buena la fecha «0002-01-01»: esa no se pide.
      if ([desde.value, hasta.value].some((v) => v && v < '2000')) return;
      const alReves = Boolean(desde.value && hasta.value && hasta.value < desde.value);
      aviso.hidden = !alReves;
      if (!alReves) ponerFechas(desde.value, hasta.value);
    }
    function abrir() {
      const caja = createElement('div', 'filtro__fechas');
      const botones = atajos(hoy).map(([texto, d, h]) => {
        const b = createElement('button', 'filtro__atajo', texto);
        b.type = 'button';
        b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') === 'true') ponerFechas('', ''); else ponerFechas(d, h); });
        return [b, d, h];
      });
      const fila = createElement('div', 'filtro__atajos');
      fila.append(...botones.map(([b]) => b));
      const deFecha = (k) => {
        const etiqueta = createElement('label', 'filtro__fecha', TEXTOS[k]);
        const i = createElement('input', 'filtro__dia');
        i.type = 'date';
        i.dataset.fecha = k;
        i.addEventListener('change', alPonerFecha);
        etiqueta.appendChild(i);
        return [etiqueta, i];
      };
      const [e1, desde] = deFecha('desde');
      const [e2, hasta] = deFecha('hasta');
      const dos = createElement('div', 'filtro__tramo');
      dos.append(e1, e2);
      const aviso = createElement('p', 'filtro__aviso', TEXTOS.alReves);
      aviso.setAttribute('role', 'alert');
      caja.append(dos, aviso, fila);
      r.abrir([caja]);
      partes = { desde, hasta, botones, aviso };
      caja.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !r.enHoja()) { e.preventDefault(); r.cerrarYVolver(); } });
      pintar();
      desde.focus({ preventScroll: true });
    }
    nodo.addEventListener('focusout', (e) => { if (partes && !r.enHoja() && e.relatedTarget && !nodo.contains(e.relatedTarget)) r.cerrar(); });
    campo.addEventListener('click', () => { if (partes) r.cerrar(); else abrir(); });
    pintar();
    return { nodo, campo, resumen, alResponder() { r.marcarPuesto(Boolean(resumen())); }, vaciar() { r.cerrar(); fechas.desde = ''; fechas.hasta = ''; pintar(); } };
  }

  window.filtroDesplegable = filtroDesplegable;
  window.filtroDeFechas = filtroDeFechas;
  window.hojaInferior = hojaInferior;
})();
