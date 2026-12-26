// public/dashboard/js/albaranesView.js — SCRUM-301 (C1)
//
// EL LISTADO GLOBAL DE ALBARANES. Hasta aquí los albaranes vivían dentro de cada Trabajo, así que
// «¿qué tengo sin firmar?» —la pregunta del lunes de un reformista con seis obras— obligaba a
// entrar obra por obra.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// 🔴 LOS EJES NO SE ENUMERAN AQUÍ. NINGUNO.
//
// Las pestañas se construyen con `ejes.estado` y `ejes.cobro` TAL Y COMO LLEGAN del servidor, que
// los deriva de `ALBARAN_ESTADOS` y `ESTADOS_COBRO`. En este fichero no hay ni un `'borrador'` ni
// un `'firmado'` escritos a mano, y es deliberado: una lista escrita a mano no avisa de lo que le
// falta, y ya llevamos dos listas sin guard que se quedaron cortas en silencio.
//
// Son DOS EJES y no uno: `borrador · emitido · firmado` es el ciclo del DOCUMENTO, y
// `sin_facturar · parcial · facturado` es un DERIVADO del libro de líneas facturadas (SCRUM-170).
// Aplanarlos en una sola fila de pestañas obligaría a inventar un estado que no existe y perdería
// el `parcial` — el caso NORMAL en una obra por fases. Por eso el estado va en pestañas y la
// facturación en su propio filtro, cada uno con sus contadores.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// 🔴 SI LA CONSULTA FALLA, AQUÍ NO SE PINTAN CEROS
//
// Un contador de «sin firmar» a 0 porque la lectura se rompió manda al profesional a casa tranquilo
// con tres albaranes sin firmar. Cuando la petición falla, esta vista pinta un ERROR y NO dibuja ni
// pestañas ni tabla: no hay ningún camino por el que un fallo acabe pareciendo un cero.
//
// «No tienes ninguno» sigue siendo una respuesta legítima y tiene su propio estado vacío.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// MICROCOPY: LAS NUEVE RANURAS, FIRMADAS POR EL ASESOR EL 5-AGO-2026 (regla 30)
//
// Se entregó con `[PENDIENTE microcopy oficial]` en cada rótulo. El asesor firmó primero las cuatro
// de estructura —sección, pestañas, columnas y filtro, ésta con retoque («Facturación: TODOS», no
// «todas», porque concuerda con «albaranes», que es lo que se cuenta; «todas» arrastra a pensar en
// facturas, el objeto que este filtro NO cuenta)— y después las cinco de estado —aviso de error,
// recuento, buscador (sus DOS cadenas) y los dos vacíos—.
//
// El guard cambió de trabajo con la primera firma y ahora cubre las nueve: compara **ranura a
// ranura** contra el texto firmado, atándolo a SU sitio en el código. Retocar copy firmada es
// decisión del asesor, no un detalle de implementación.
//
// Dos de esos textos existen para no confundirse entre sí, y por eso se escribieron a la vez:
//   · el AVISO DE ERROR nombra la CARGA («no se han podido cargar»), no el inventario, para que un
//     fallo no se lea nunca como «no tienes albaranes»;
//   · los dos VACÍOS separan «no tienes» de «no encuentro»: el segundo dice «los filtros» en plural
//     porque su rama se alcanza por TRES vías —la pestaña de estado, el filtro de facturación y el
//     buscador—, así que hablar de «esa búsqueda» mentiría a quien solo tocó un desplegable.
//
// ⚠️ LAS ETIQUETAS DE LAS PESTAÑAS SE DERIVAN DEL VALOR, NO SE ESCRIBEN. Un mapa
// `{ borrador: 'Borradores', … }` sería otra vez la lista a mano que este fichero evita: el día que
// el modelo gane un estado, esa pestaña saldría sin nombre o directamente no saldría. La regla de
// plural del español (vocal → +s, consonante → +es) produce EXACTAMENTE los tres rótulos aprobados,
// y un test los fija uno a uno.
//
// La etiqueta de ESTADO dentro de cada fila imprime EL VALOR DEL MODELO tal cual (`emitido`):
// dato, no copy. Es lo que impide repetir el error de B2 — nadie va a escribir «Enviado» en una
// pantalla que pone `emitido`. La de FACTURACIÓN ya no (SCRUM-1450): dice lo que dice la ficha.
(function () {
  const TODOS = '__todos__'; // valor de pestaña, no un estado del modelo

  // Ya NO queda marcador en esta pantalla: las cuatro primeras ranuras se aprobaron el 5-ago-2026 y
  // las cinco restantes —aviso de error, recuento, buscador (sus DOS cadenas) y los dos estados
  // vacíos— quedaron firmadas justo después. El helper `rotulo()` desaparece con ellas: mantenerlo
  // sin usuarios invitaría a marcar texto nuevo en vez de someterlo.
  //
  // ⚠️ `'Cargando…'` (más abajo) NO es de este ticket y NO entra en el guard: es la cadena que ya
  // usa `invoicesView.js` en tres sitios, copiada tal cual. Someterla aquí la convertiría en texto
  // oficial de pantallas que este ticket no toca.

  /**
   * SCRUM-1707 (apéndice S2) · ¿Este rol recibe el importe de cada albarán de la lista? La MISMA
   * pregunta que el servidor (`filaDeAlbaranParaElRol` → `seesOnlyOwnJobs`, firma c.21547 Q2): a quien
   * ve sólo lo suyo le llega `total: null` en TODAS las filas, y la columna le salía con «—» en cada
   * una (S4, c.21939). LISTA BLANCA y fail-closed: un rol que no se reconoce no ve la columna.
   */
  function veImporteDeLaLista(rol) {
    return rol === 'admin';
  }

  /** Plural español del valor + mayúscula inicial: `borrador` → `Borradores`, `emitido` → `Emitidos`. */
  function etiquetaEstado(valor) {
    const s = String(valor).replace(/_/g, ' ');
    const plural = /[aeiouáéíóú]$/i.test(s) ? s + 's' : s + 'es';
    return plural.charAt(0).toUpperCase() + plural.slice(1);
  }

  // SCRUM-1450 · EL EJE DE FACTURACIÓN DICE LO MISMO QUE LA FICHA. Aquí se leía el dato
  // (`sin_facturar` → `sin facturar`, y `parcial` tal cual en la marca de la fila) mientras la ficha
  // decía «Facturado en parte»: dos vocabularios para un hecho. Los literales son los de SCRUM-1375
  // comentario 18203 y NO se escriben aquí: se piden al mapa de la ficha (`textoDeFacturacion`,
  // `albaranDetailView.js`, que `index.html` carga antes). Una segunda lista sería el gemelo otra vez.
  //
  // Devuelve `null` para un valor que ese mapa no conoce —y si el mapa no está—: lo desconocido NO
  // se pinta crudo. Quien llama, sin texto, no pinta.
  function etiquetaCobro(valor) {
    return typeof textoDeFacturacion === 'function' ? textoDeFacturacion(valor) : null;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  function fechaCorta(v) {
    if (!v) return '—';
    const d = new Date(v);
    return isNaN(d) ? '—' : d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  /** Clase de la píldora por estado del documento. Reutiliza el inventario AB3, sin CSS nuevo. */
  function claseEstado(estado) {
    if (estado === 'firmado') return 'status-pill status-pill-accepted';
    if (estado === 'emitido') return 'status-pill status-pill-pending';
    return 'status-pill status-pill-draft';
  }
  /** Y la del eje de facturación. `sin_facturar` no pinta nada: lo normal no necesita adorno. */
  function claseCobro(cobro) {
    if (cobro === 'facturado') return 'badge badge-green';
    if (cobro === 'parcial') return 'badge badge-amber';
    return null;
  }

  function renderAlbaranesView(container) {
    container.innerHTML = '';

    // SCRUM-1659 · `alb-lista` ACOTA las reglas de móvil de esta pantalla (pestañas que desplazan,
    // buscador y filtro a 44 px) sin tocar `.data-card-tabs`, que comparten las listas hermanas.
    const card = document.createElement('div');
    card.className = 'data-card alb-lista';
    card.setAttribute('data-lista', 'albaranes'); // SCRUM-1762w · de aquí cuelga su aspecto en styles.css
    container.appendChild(card);

    const header = document.createElement('div');
    header.className = 'data-card-header';
    card.appendChild(header);

    const left = document.createElement('div');
    const title = document.createElement('h2');
    title.textContent = 'Albaranes'; // APROBADO 5-ago-2026 (nombre del documento, precedente C2)
    title.className = 'alb-titulo'; // SCRUM-1659: a la hoja, era style.cssText
    left.appendChild(title);
    const subtitle = document.createElement('p');
    subtitle.textContent = 'Cargando…';
    subtitle.className = 'alb-subtitulo';
    left.appendChild(subtitle);
    header.appendChild(left);

    // ── SCRUM-606 (ALB-01) · «NUEVO ALBARÁN», Y EMPIEZA POR EL PRESUPUESTO ──────────────────
    //
    // Va en la CABECERA y no en la toolbar de filtros, que es donde lo ponen sus tres hermanas
    // (`invoicesView`, `quotesListView`, `customersView`): la acción primaria de una lista no es un
    // filtro. Y se monta AQUÍ ARRIBA, antes de `cargar()`, a propósito — así sigue estando cuando
    // la lectura del listado falla. Un fallo al LEER los albaranes que existen no puede impedir
    // crear el que falta; ese camino termina en `pintarError`, que solo vacía el cuerpo.
    //
    // 🔴 EL BOTÓN NO CREA NADA. Abre el buscador de presupuesto, y el alta sigue viviendo en su
    // único sitio (`openAlbCrearSheet`, SCRUM-303). El porqué entero, en
    // `albaranDesdePresupuestoModal.js`.
    const nuevoBtn = document.createElement('button');
    nuevoBtn.type = 'button';
    nuevoBtn.className = 'btn btn-primary';
    nuevoBtn.addEventListener('click', () => {
      if (typeof window.abrirModalAlbaranDesdePresupuesto !== 'function') return;
      window.abrirModalAlbaranDesdePresupuesto((elegido) => {
        // Se ATERRIZA en el Trabajo del presupuesto y se le pide que abra el alta ya prellenada.
        // `altaAlbaran` viaja como ARGUMENTO de un solo uso y NO entra en `appState`: es el patrón
        // que SCRUM-140 dejó escrito para la plantilla de presupuesto, y por el mismo motivo —un
        // estado residual reabriría la hoja sola en la siguiente visita al Trabajo.
        if (window.renderAppView) {
          window.renderAppView('jobs-detail', { jobId: elegido.jobId, altaAlbaran: { quoteId: elegido.quoteId } });
        }
      });
    });
    if (window.atajoNuevo) {
      // Rótulo + tecla «N» desde la fuente única. El rótulo nace CON MARCADOR (regla 30) y por eso
      // se ve el marcador en el botón: es deliberado (SCRUM-402/667).
      window.atajoNuevo.etiquetar(nuevoBtn, 'albaranes');
      window.atajoNuevo.registrar('albaranes', () => nuevoBtn.click());
    }
    header.appendChild(nuevoBtn);

    // Cuerpo: se rellena cuando llegan los datos. Antes de eso NO existe ninguna pestaña ni
    // ningún contador — es lo que impide que un fallo se lea como un cero.
    const body = document.createElement('div');
    card.appendChild(body);
    // SCRUM-1762w · mientras carga, el esqueleto de la casa. No es una pestaña ni un contador: no se lee como un cero.
    if (typeof uiSkeletonCards === 'function') uiSkeletonCards(body, 4);

    cargar();

    async function cargar() {
      try {
        const datos = await apiRequest('/admin/albaranes');
        pintar(datos);
      } catch (err) {
        pintarError(err);
      }
    }

    function pintarError(err) {
      subtitle.textContent = '';
      body.innerHTML = '';
      // ⚠️ `.alert` SIN modificador de tono está oculta por CSS (styles.css): un aviso invisible
      // sería justo el fallo que este bloque existe para evitar. Lección de SCRUM-303/350.
      const aviso = document.createElement('div');
      aviso.className = 'alert error';
      aviso.setAttribute('role', 'alert');
      aviso.classList.add('alb-aviso'); // SCRUM-1659: el margen a la hoja; el tono se queda en su literal
      aviso.textContent = 'No se han podido cargar los albaranes. Vuelve a intentarlo.';
      body.appendChild(aviso);
      // SCRUM-1233 · aquí se pintaba `err.message`: «API 500: internal_error» o «Failed to fetch»
      // debajo del aviso. Solo se añade la frase del servidor si la mandó para una persona; si no,
      // el aviso de arriba ya lo dice todo.
      const motivo = mensajeParaPersona(err, '');
      if (motivo) {
        const detalle = document.createElement('p');
        detalle.className = 'alb-aviso-detalle';
        detalle.textContent = motivo;
        body.appendChild(detalle);
      }
    }

    function pintar(datos) {
      const filas = Array.isArray(datos && datos.filas) ? datos.filas : null;
      const ejes = datos && datos.ejes;
      const contadores = datos && datos.contadores;
      if (!filas || !ejes || !contadores) {
        // Respuesta con forma inesperada: se trata como fallo, NO como listado vacío.
        pintarError(new Error('respuesta_incompleta'));
        return;
      }

      subtitle.textContent = contadores.total + ' en total';
      body.innerHTML = '';

      let estadoActivo = TODOS;
      let cobroActivo = TODOS;
      let busqueda = '';

      // ── Eje 1: el estado del DOCUMENTO, en pestañas derivadas del servidor ───────────
      const tabs = document.createElement('div');
      tabs.className = 'data-card-tabs';
      body.appendChild(tabs);

      const definicion = [{ valor: TODOS, n: contadores.total }]
        .concat(ejes.estado.map((v) => ({ valor: v, n: contadores.porEstado[v] || 0 })));

      const botones = definicion.map((d) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'data-card-tab' + (d.valor === TODOS ? ' active' : '');
        b.dataset.tab = d.valor;
        b.textContent = d.valor === TODOS ? 'Todos' : etiquetaEstado(d.valor); // APROBADO
        const badge = document.createElement('span');
        badge.className = 'badge badge-slate';
        badge.dataset.contador = d.valor;
        badge.textContent = String(d.n);
        b.appendChild(badge);
        b.addEventListener('click', () => {
          estadoActivo = d.valor;
          activar();
          // SCRUM-1659 · a 390 px la fila de pestañas DESPLAZA: la que se toca medio asomada al
          // borde se trae entera a la vista. `nearest` no mueve nada si ya se veía.
          if (typeof b.scrollIntoView === 'function') b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        });
        tabs.appendChild(b);
        return b;
      });

      // ── Toolbar: buscador + eje 2 (facturación), que NO es una pestaña más ──────────
      const toolbar = document.createElement('div');
      toolbar.className = 'data-card-toolbar';
      body.appendChild(toolbar);

      const buscador = document.createElement('input');
      buscador.className = 'input alb-buscador'; // SCRUM-1659: el tamaño, a la hoja
      buscador.type = 'search';
      buscador.placeholder = 'Buscar por nº, cliente o trabajo';
      buscador.setAttribute('aria-label', 'Buscar albaranes');
      buscador.addEventListener('input', () => { busqueda = buscador.value; activar(); });
      toolbar.appendChild(buscador);

      const selCobro = document.createElement('select');
      selCobro.className = 'input alb-sel-cobro';
      selCobro.setAttribute('aria-label', 'Facturación'); // APROBADO
      // El eje derivado vive en su propio control, con sus contadores: es OTRA pregunta, no una
      // pestaña más. Aplanarlo perdería el `parcial`.
      //
      // APROBADO con retoque (5-ago-2026): «todos», no «todas» — concuerda con «albaranes», que es
      // lo que se cuenta. «Todas» arrastra a pensar en facturas, que es justo el objeto que este
      // filtro NO cuenta.
      const opciones = [{ valor: TODOS, texto: 'Facturación: todos', n: contadores.total }]
        .concat(ejes.cobro.map((v) => ({ valor: v, texto: etiquetaCobro(v), n: contadores.porCobro[v] || 0 })))
        // SCRUM-1450 · un valor sin texto no tiene opción: sus albaranes siguen en «todos».
        .filter((o) => o.texto !== null);
      for (const o of opciones) {
        const op = document.createElement('option');
        op.value = o.valor;
        op.textContent = o.texto + ' (' + o.n + ')';
        selCobro.appendChild(op);
      }
      selCobro.addEventListener('change', () => { cobroActivo = selCobro.value; activar(); });
      toolbar.appendChild(selCobro);

      // ── La tabla ────────────────────────────────────────────────────────────────────
      const scroll = document.createElement('div');
      scroll.className = 'table-scroll';
      body.appendChild(scroll);
      const tabla = document.createElement('table');
      // SCRUM-831 · `table--albaranes` NO es un componente nuevo: es el modificador que le da al
      // Trabajo su propia área en la tarjeta de móvil, ahora que las acciones recuperan la suya.
      // Sin él habría que cambiar la rejilla COMPARTIDA y se moverían las cuatro listas hermanas
      // de golpe — el mismo razonamiento (y el mismo patrón) que `.table--trabajos` en SCRUM-727b.
      tabla.className = 'table table--cards-mobile table--albaranes';
      scroll.appendChild(tabla);
      const thead = document.createElement('thead');
      // SCRUM-1707 · sin importe para este rol, la columna NO EXISTE (ni cabecera ni celda).
      const veImporte = veImporteDeLaLista(window.appUserRole);
      // SCRUM-831 · entra «Acciones», y NO es un rótulo nuevo: es el que ya usan en producción
      // `jobsView.js` y `quotesListView.js` para esta misma columna. Se copia tal cual en vez de
      // estrenar un sinónimo (regla 30). Las otras seis no se tocan.
      thead.innerHTML = '<tr>' +
        // SCRUM-1669 · «Importe» = texto firmado n.º 17 (SCRUM-1656 c.21405, firma c.21408).
        ['Nº', 'Emisión', 'Entrega', 'Cliente', 'Trabajo', 'Importe', 'Estado', 'Acciones']
          .filter((c) => veImporte || c !== 'Importe')
          // SCRUM-1707 · la cabecera del importe se alinea por CLASE: por posición alinearía «Estado».
          .map((c) => (c === 'Importe' ? '<th class="col-importe">' : '<th>') + esc(c) + '</th>').join('') + // APROBADAS tal cual
        '</tr>';
      tabla.appendChild(thead);
      const tbody = document.createElement('tbody');
      tabla.appendChild(tbody);

      const vacio = document.createElement('div');
      vacio.className = 'empty-state';
      vacio.hidden = true;
      body.appendChild(vacio);

      function visibles() {
        const q = busqueda.trim().toLowerCase();
        return filas.filter((f) => {
          if (estadoActivo !== TODOS && f.estado !== estadoActivo) return false;
          // SCRUM-372: el DATO se llama `estadoFacturacion`; `cobroActivo` es el eje de la pestaña.
          if (cobroActivo !== TODOS && f.estadoFacturacion !== cobroActivo) return false;
          if (!q) return true;
          return [f.numero, f.cliente, f.trabajo]
            .some((v) => String(v || '').toLowerCase().includes(q));
        });
      }

      function activar() {
        for (const b of botones) b.classList.toggle('active', b.dataset.tab === estadoActivo);
        pintarFilas(visibles());
      }

      function pintarFilas(lista) {
        tbody.innerHTML = '';
        const hayAlgo = lista.length > 0;
        scroll.hidden = !hayAlgo;
        vacio.hidden = hayAlgo;
        if (!hayAlgo) {
          // «No hay ninguno» NUNCA se pinta cuando la consulta falla: ese camino termina en
          // `pintarError` y no llega hasta aquí.
          vacio.innerHTML = '<div class="empty-state-icon con-icono con-icono--albaran"></div><div class="empty-state-title">' +
            esc(filas.length === 0 ? 'Todavía no hay albaranes' : 'Ningún albarán coincide con los filtros') +
            '</div>';
          return;
        }
        for (const f of lista) tbody.appendChild(fila(f));
      }

      function fila(f) {
        const tr = document.createElement('tr');
        tr.className = 'alb-fila';

      // ── LAS CELDAS VAN A SU ÁREA DE LA TARJETA (≤640 px) ───────────────────────────
      //
      // `.table--cards-mobile` recompone cada fila en una tarjeta con AREAS CON NOMBRE
      // (id/client/date/status/actions). Una celda sin su clase `cell-*` no cae en su area: cae
      // en la rejilla IMPLICITA, en pares y por orden de aparicion. Medido a 390 px: con un
      // cliente largo, la segunda columna (`auto`) se come el ancho, la primera colapsa y el
      // numero del albaran QUEDA PISADO por la fecha. Las dos hermanas del mismo patron
      // (invoicesView, quotesListView) si ponen estas clases.
      //
      // ⚠️ Lo que NO se toca es la clase del <table>: `table--cards-mobile` se queda.
        const tdNum = document.createElement('td');
        tdNum.className = 'cell-id';
        const enlaceNum = document.createElement('a');
        enlaceNum.href = '#';
        enlaceNum.textContent = f.numero;
        enlaceNum.className = 'alb-numero';   // SCRUM-831: a la hoja, era style.cssText
        enlaceNum.addEventListener('click', (e) => {
          e.preventDefault();
          // C2 (SCRUM-302) ya está en main: hay página de detalle a la que llevar.
          if (window.renderAppView) window.renderAppView('albaran-detail', { albaranId: f.id });
        });
        tdNum.appendChild(enlaceNum);
        tr.appendChild(tdNum);

        // La tarjeta ensena la fecha de ENTREGA, que es la operativa: la de emision se oculta
        // en movil (el patron de la casa para lo que no cabe) y sigue en la tabla de escritorio.
        const tdEmision = document.createElement('td');
        tdEmision.className = 'col-hide-mobile';
        // SCRUM-1669 · la «Emisión» de un borrador la decide el SERVIDOR (`emisionAt: null`, rama de
        // S1 `scrum-1669b-emision-vacia-en-borrador`), y `fechaCorta(null)` ya pinta «—».
        tdEmision.textContent = fechaCorta(f.emisionAt);
        tr.appendChild(tdEmision);

        const tdEntrega = document.createElement('td');
        tdEntrega.className = 'cell-date';
        tdEntrega.textContent = fechaCorta(f.fecha);
        tr.appendChild(tdEntrega);

        const tdCliente = document.createElement('td');
        tdCliente.className = 'cell-client';
        // SCRUM-1762w · en su pieza, para cortarlo a dos renglones; entero, en `title` y en la ficha.
        const nombre = document.createElement('span');
        nombre.className = 'alb-fila-cliente';
        nombre.textContent = nombre.title = f.cliente || '—';
        tdCliente.appendChild(nombre);
        tr.appendChild(tdCliente);

        // 🏆 LA COLUMNA QUE ELLOS NO PUEDEN TENER: sus albaranes cuelgan de un cliente, no de una
        // obra. Saber que tres albaranes sin firmar son DEL MISMO TRABAJO cambia lo que haces:
        // haces una llamada, no tres. Por eso va ENLAZADA al Trabajo.
        // Va a la franja inferior a ancho completo (`cell-actions`) por dos motivos: un titulo de
        // obra no cabe en media tarjeta, y esa area exige target >=44 px a sus enlaces — que es
        // justo lo que pide AB6.
        //
        // ⚠️ PERO LA RANURA SE LLAMA `actions` POR ALGO: ESTA PRESTADA. El dia que esta fila reciba
        // acciones de verdad, chocan. Entonces las acciones se quedan con `cell-actions` y el
        // Trabajo necesita RANURA PROPIA en la rejilla (area nueva, propuesta a DESIGN.md). No se
        // comparte: dos cosas en la misma area es como estaba esta tabla antes de tener clases.
        //
        // ── 🔴 SCRUM-831 · ESE DÍA ES HOY, Y SE HACE LO QUE ESE COMENTARIO DEJÓ ESCRITO ──────
        //
        // El censo de las cinco listas midió que ésta era la ÚNICA con `.cell-actions` ocupada por
        // un enlace a otra pantalla, y la única con CERO acciones en la fila. Se devuelve la
        // ranura: el Trabajo pasa a `cell-trabajo`, con su propia área en la rejilla de móvil
        // (`.table--albaranes`, el mismo modificador ACOTADO que usó `.table--trabajos` en
        // SCRUM-727b para no mover de golpe a las cuatro listas hermanas).
        //
        // Sacarlo de la ranura de acciones NO es quitarlo: sigue enlazado, sigue a ancho completo
        // en la tarjeta y sigue cumpliendo los 44 px de AB6 con su propia regla.
        const tdTrabajo = document.createElement('td');
        tdTrabajo.className = 'cell-trabajo';
        if (f.jobId != null) {
          const enlaceJob = document.createElement('a');
          enlaceJob.href = '#';
          enlaceJob.textContent = f.trabajo || ('#' + f.jobId);
          // SCRUM-831 · a la hoja. Era `style.cssText`, y el trinquete de estilos en línea sólo
          // baja: tres de esta vista se van con este ticket.
          enlaceJob.className = 'alb-enlace';
          enlaceJob.title = enlaceJob.textContent; // SCRUM-1762w · se corta a dos renglones, como el cliente
          enlaceJob.addEventListener('click', (e) => {
            e.preventDefault();
            if (window.renderAppView) window.renderAppView('jobs-detail', { jobId: f.jobId });
          });
          tdTrabajo.appendChild(enlaceJob);
        } else {
          tdTrabajo.textContent = '—';
        }
        tr.appendChild(tdTrabajo);

        // SCRUM-1669 (PILOTO-1) · EL DINERO DE LA FILA. `total` lo manda el servidor desde #3064:
        // número en euros con IVA si el albarán es VALORADO, `null` si es SIN_VALORAR. Un `null`
        // pinta «—» y NUNCA «0,00 €»: un parte sin precios no vale cero, es que no lleva precio.
        // `.amount` = Tinta 700 tabular (Regla del Importe, AB4); `cell-amount` = su área en la
        // tarjeta de móvil, la de la rejilla compartida.
        if (veImporte) {
          const tdImporte = document.createElement('td');
          tdImporte.className = 'cell-amount';   // UNA clase de área por celda (lo lee el guard de SCRUM-301)
          tdImporte.classList.add('amount');
          tdImporte.textContent = typeof f.total === 'number' && Number.isFinite(f.total) && typeof fmtMoneyEs === 'function'
            ? fmtMoneyEs(f.total, 'EUR')
            : '—';
          tr.appendChild(tdImporte);
        }

        const tdEstado = document.createElement('td');
        tdEstado.className = 'cell-status';
        const pill = document.createElement('span');
        pill.className = claseEstado(f.estado);
        pill.textContent = f.estado; // el VALOR del modelo, no un rótulo inventado
        tdEstado.appendChild(pill);
        const cls = claseCobro(f.estadoFacturacion);
        const textoCobro = etiquetaCobro(f.estadoFacturacion); // SCRUM-1450: las palabras de la ficha
        if (cls && textoCobro) {
          const chip = document.createElement('span');
          // SCRUM-831 · el margen a la hoja: era `style.cssText`.
          chip.className = cls + ' alb-chip-cobro';
          chip.textContent = textoCobro;
          tdEstado.appendChild(chip);
        }
        tr.appendChild(tdEstado);

        // ══ 🔴 SCRUM-831 · LA COLUMNA DE ACCIONES, QUE ESTA LISTA NO TENÍA ═══════════════════
        //
        // Medido en el censo de las cinco listas: era la ÚNICA con CERO acciones en la fila. Y lo
        // caro es que **la pantalla ya sabía qué tocaba**: pinta el estado en su columna y lo
        // cuenta en sus filtros (`Borradores · Emitidos · Firmados`), y no ofrecía el siguiente
        // paso de ninguno.
        //
        // 🔒 Una pantalla se ordena por lo que se hace en ella. Ésta estaba ordenada por lo que se
        // consulta.
        //
        // ── QUÉ SE PINTA: la primaria de su estado, y NADA MÁS ───────────────────────────────
        // Sale de `primariaDeAlbaran` (`albaranAccion.js`), que lee el registro de SCRUM-302. No
        // se decide aquí ni una acción: si se decidiera, esta lista sería la tercera fuente de la
        // misma tabla — que es el defecto que ese registro existe para impedir.
        //
        // ⚠️ SIN PRIMARIA NO SE PINTA NADA, y eso es información: en `firmado` sin nada pendiente
        // no hay siguiente paso. Rellenar la celda para que la columna «se vea completa» sería
        // inventar un paso que no toca.
        //
        // ── POR QUÉ NAVEGA Y NO EJECUTA ──────────────────────────────────────────────────────
        // 🔒 Un acto irreversible no es nunca la acción principal. **Emitir no tiene vuelta
        // atrás**: `canTransitionAlbaran` sólo admite `borrador → emitido → firmado`, y emitir
        // quema número de serie. Un botón que lo dispara con un clic en una lista de veinte filas
        // es exactamente lo que ese canon prohíbe.
        //
        // Así que la fila DICE qué toca y LLEVA hasta donde se hace, que es el precedente que el
        // fundador aprobó en SCRUM-366 y que la ficha del Trabajo ya usa en sus filas de
        // documento: un solo ejecutor, en el detalle. Duplicar aquí la ejecución sería el mismo
        // defecto un nivel más abajo.
        const tdAcciones = document.createElement('td');
        tdAcciones.className = 'cell-actions';
        const primaria = typeof primariaDeAlbaran === 'function' ? primariaDeAlbaran(f) : null;
        // El rótulo sale de `ROTULOS_ALBARAN` (albaranDetailView.js), que los tiene APROBADOS desde
        // SCRUM-302. Este ticket no estrena ni una palabra (regla 30).
        const rotulo = primaria && typeof ROTULOS_ALBARAN !== 'undefined' ? ROTULOS_ALBARAN[primaria.id] : null;
        // ── 🔴 SIN RÓTULO FIRMADO NO SE PINTA BOTÓN, Y NO ES UN OLVIDO ───────────────────────
        //
        // `btnConvertirFactura` —la primaria de un albarán FIRMADO, sin precios y con presupuesto
        // detrás— **no tiene rótulo aprobado**: el detalle lo pinta hoy con el marcador
        // `[PENDIENTE microcopy oficial]`. Aquí no se pinta ni el marcador ni el identificador:
        //   · el identificador es una tubería interna asomando a la pantalla;
        //   · el marcador lo caza `guard:marcadores-en-pantalla` (SCRUM-722), y con razón.
        // Y tampoco se inventa un sinónimo para tapar el hueco (regla 30).
        //
        // Así que ese caso se queda SIN acción hasta que el fundador firme el texto — propuesto en
        // `docs/master/SCRUM-831.md`— y entonces son estas dos líneas. El hueco no es silencioso:
        // `guard:albaranes-con-acciones` lo NOMBRA en cada pasada, así que no se puede olvidar.
        if (primaria && rotulo) {
          const b = document.createElement('button');
          b.className = 'btn-secondary btn-sm';
          b.textContent = rotulo;
          b.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (window.renderAppView) window.renderAppView('albaran-detail', { albaranId: f.id });
          });
          tdAcciones.appendChild(b);
        }
        tr.appendChild(tdAcciones);

        return tr;
      }

      activar();
    }
  }

  if (typeof window !== 'undefined') window.renderAlbaranesView = renderAlbaranesView;
  // SCRUM-1663 · la ficha del albarán pinta la misma píldora: la pide aquí en vez de copiar el mapa.
  if (typeof window !== 'undefined') window.claseDeEstadoDeAlbaran = claseEstado;
})();
