// public/dashboard/js/customersView.js

function createElement(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function createField(labelText, name, type = "text", required = false, isTextarea = false) {
  const wrapper = createElement("div", "field");
  const label = document.createElement("label");
  label.textContent = labelText;

  let input;
  if (isTextarea) {
    input = document.createElement("textarea");
    input.rows = 2;
  } else {
    input = document.createElement("input");
    input.type = type;
  }

  input.name = name;
  if (required) input.required = true;

  wrapper.appendChild(label);
  wrapper.appendChild(input);

  return { wrapper, input };
}

/**
 * ═══ SCRUM-783 (CONT-09) · LA SELECCIÓN SOBREVIVE A LA NAVEGACIÓN, NO A RECARGAR ═══════════
 *
 * LA VÍCTIMA: el profesional marca doce clientes, entra en la ficha de uno para comprobar algo
 * antes de actuar sobre los doce, y vuelve. Hasta hoy había perdido los doce, sin aviso.
 * **Comprobar antes de actuar es lo que hace alguien prudente, y el mecanismo castigaba la
 * prudencia.** Decisión del asesor (6-sep-2026).
 *
 * 🔴 POR QUÉ ESTA VARIABLE VIVE AQUÍ Y NO DENTRO DE `renderCustomersView`, QUE ES DONDE ESTABA.
 *
 * `openCustomer360` hace `renderAppView('customer-360')`: **NAVEGA, no abre un modal**. Al volver,
 * `renderCustomersView` se ejecuta OTRA VEZ y todo lo que viva en su cierre nace de cero. Medido
 * antes de tocar nada: se marcaban tres, se pulsaba una fila, se volvía, y quedaban **cero**.
 *
 * En el ámbito del SCRIPT la variable sobrevive al remontaje —el fichero se evalúa UNA vez por
 * carga de página— y muere al recargar, que es exactamente la línea que el asesor pidió:
 *
 *     navegar y volver  → la selección SIGUE      (el trabajo del profesional no se tira)
 *     recargar la página → la selección SE VA     (recargar es empezar de cero, y así se espera)
 *
 * ⛔ NO VA EN EL DOM, y no es preferencia: dejar estado colgado del DOM es lo que mató la tecla
 * «N» en toda la aplicación (SCRUM-777), y ese arreglo acaba de entrar. Un `data-` en un nodo
 * sobrevive a lo que no debe y desaparece cuando no toca.
 * ⛔ NO VA EN UNA COLUMNA: no hace falta persistencia de verdad. Si algún día se pidiera que
 * sobreviviera a recargar, eso YA es otra decisión y otro ticket — y llevaría diff de esquema.
 * ⛔ NO VA EN `sessionStorage` por lo mismo: sobreviviría a la recarga, que es justo lo que el
 * asesor decidió que NO debe pasar.
 *
 * ⚠️ SIGUE SIENDO UN SUBCONJUNTO DE LO VISIBLE, y eso no lo cambia este ticket: `pintar()` llama a
 * `FC.limitarAVisibles` en CADA pintado, incluido el primero de cada montaje. Por eso el contador
 * no puede mentir —nunca hay marcados fuera de pantalla— y por eso filtrar sigue recortando.
 */
let seleccion = [];

function renderCustomersView(container) {
  container.innerHTML = "";


  // Card principal
  const outerCard = createElement("div", "data-card");
  container.appendChild(outerCard);

  // Cabecera: título + conteo + acciones
  const header = createElement("div", "data-card-header");
  const headLeft = createElement("div");
  const title = createElement("h2", null, "Clientes");
  title.style.cssText = "margin:0;font-size:18px";
  const subtitle = createElement("p", null, "Cargando…");
  subtitle.style.cssText = "margin:2px 0 0;font-size:13px;color:var(--muted)";
  headLeft.appendChild(title);
  headLeft.appendChild(subtitle);
  header.appendChild(headLeft);

  const headActions = createElement("div");
  // SCRUM-886 · `flex-wrap`, MEDIDO: con la tercera acción (exportar), a 360 y 390 px «Nuevo
  // cliente» quedaba FUERA de la tarjeta, y `.data-card { overflow: hidden }` la cortaba sin
  // aviso. Con el salto baja a su línea; a 768 y 1280 px la cabecera queda idéntica al píxel.
  // Banco: `docs/master/evidencias/scrum886/`.
  headActions.style.cssText = "display:flex;align-items:center;gap:8px;flex-wrap:wrap";
  const importBtn = createElement("button", "btn-secondary btn-sm", "⬆ Importar clientes");
  // SCRUM-985 · el tooltip prometía un formato que el importador no lee: solo entra `.csv`/`.txt`.
  // Texto FIRMADO por el orquestador por delegación del fundador (21-sep-2026), en
  // `docs/microcopy/2026-09-21-SCRUM-985-importar-solo-csv.md`.
  importBtn.title = "Importar clientes desde un fichero CSV o Excel";
  // SCRUM-312: un alta MASIVA de clientes es «catálogo entero» → admin, con el criterio ya
  // escrito en `adminRouteDeclarations.ts` (línea suelta → técnico, catálogo entero → admin).
  //
  // Y se veta AQUÍ además de en la ruta, que es el punto: cerrar solo el servidor cambia un
  // agujero por un 403 DESPUÉS de que el usuario haya elegido el fichero, confirmado los
  // acentos y revisado el mapeo. El trabajo tirado es el mismo que si no hubiera guard.
  // SCRUM-89: DESHABILITADO con explicación, no escondido — la seguridad real la da el 403.
  const esAdmin = window.appUserRole !== 'tecnico' && window.appUserRole !== 'operario';
  if (!esAdmin) {
    lockActionForRole(importBtn);
  } else {
    importBtn.addEventListener("click", abrirImportadorVistaPrevia); // SCRUM-1905b (S2, excepción de carril registrada en SCRUM-1905)
  }
  // SCRUM-886 · LA MISMA exportación que Informes (`reportsView.js`), con su rótulo LITERAL y su
  // mismo destino: el fichero descargado es el mismo desde los dos sitios.
  //
  // 🔴 SE OCULTA, NO SE DESHABILITA como el de importar, y el criterio es otro a propósito: aquí
  // es `=== 'admin'`, el MISMO que la ruta (`requireRole('admin')`) y que la vista «Descargar
  // datos» en `app.js`. Exportar se lleva los datos de todos los clientes; el GO del fundador
  // cubre esta entrada SOLO para quien ya podía exportar, y un técnico no ve el camino.
  const exportBtn = window.appUserRole === 'admin'
    ? createElement("a", "btn-secondary btn-sm", "⬇ Clientes CSV")
    : null;
  if (exportBtn) exportBtn.href = "/admin/exports/customers.csv";
  // SCRUM-599 (que ABSORBE CONT-12): el mismo atajo que las otras tres listas, del mismo
  // registro. Dos implementaciones del atajo habrían sido el ticket mal hecho.
  const newBtn = createElement("button", "btn-primary", "Nuevo cliente");
  if (window.atajoNuevo) {
    window.atajoNuevo.etiquetar(newBtn, "customers");
    window.atajoNuevo.registrar("customers", () => newBtn.click());
  }
  headActions.appendChild(importBtn);
  if (exportBtn) headActions.appendChild(exportBtn);
  headActions.appendChild(newBtn);
  header.appendChild(headActions);
  outerCard.appendChild(header);

  // Toolbar: búsqueda en vivo
  const toolbar = createElement("div", "data-card-toolbar");
  const searchInput = document.createElement("input");
  searchInput.type = "text";
  searchInput.className = "input";
  // SCRUM-588 (CONT-16) · el placeholder DICE LO QUE EL BUSCADOR HACE. Decía «nombre, teléfono o
  // email» y esta misma rama le añadió la referencia interna al `OR` de `listCustomers`: dejarlo
  // habría sido una frase falsa en pantalla, que es peor que una frase incompleta — el profesional
  // no probaría a buscar por su nº de expediente porque el campo le dice que no se puede.
  // Texto APROBADO por el asesor (2-sep-2026), literal y con «…» de UN carácter.
  searchInput.placeholder = "Buscar por nombre, teléfono, email o referencia…";
  searchInput.style.cssText = "min-width:160px;flex:1";
  toolbar.appendChild(searchInput);

  // ── SCRUM-581 (CONT-08) · pestañas y orden. SE SUMAN al buscador, que no se toca ──────────
  // La DECISIÓN vive en `filtroClientes.js` (sin DOM, probada en `npm test`); aquí sólo están
  // los controles. ✅ Los seis textos los APROBÓ el fundador el 2-sep-2026 y están fijados con
  // `===` en `tests/scrum581-pestanas-y-orden-clientes.test.mjs`: no se cambian sin pasar por él.
  const FC = window.filtroClientes;
  // ═════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-584 (CONT-11) · QUÉ COLUMNAS HA ENCENDIDO EL PROFESIONAL.
  //
  // 🔴 EN EL NAVEGADOR, POR DISPOSITIVO, y es una decisión con su motivo: es preferencia de
  // VISTA, no dato de negocio. No justifica una columna en la base ni una ida al servidor en
  // la pantalla que tiene que ir rápida en móvil. Consecuencia asumida y escrita: NO VIAJA
  // entre dispositivos — quien cambie de teléfono vuelve a elegir, y ese coste se paga solo.
  //
  // ⚠️ `localStorage` puede no existir (navegador con almacenamiento bloqueado) o traer
  // basura. Los dos casos caen al MISMO sitio: la preferencia vacía, que es «lo de hoy». Una
  // pantalla que revienta al leer una preferencia es peor que una sin preferencia.
  const CLAVE_COLUMNAS = "yaqu.clientes.columnas";
  function leerColumnas() {
    try { return FC.normalizarColumnas(JSON.parse(localStorage.getItem(CLAVE_COLUMNAS))); }
    catch (_e) { return []; }
  }
  function guardarColumnas(ids) {
    try { localStorage.setItem(CLAVE_COLUMNAS, JSON.stringify(FC.normalizarColumnas(ids))); }
    catch (_e) { /* sin almacenamiento: la elección vale para esta sesión y ya */ }
  }
  let columnasEncendidas = leerColumnas();

  let pestanaActiva = FC.POR_DEFECTO.pestana;
  let ordenActivo = FC.POR_DEFECTO.orden;
  let etiquetaActiva = FC.POR_DEFECTO.etiqueta; // SCRUM-580 (CONT-07)
  let visitaActiva = FC.POR_DEFECTO.visita; // SCRUM-979
  // SCRUM-1043 · «quién me debe». Es dinero: al técnico no se le pinta NADA de esto, sin texto
  // (c.20532), y el servidor tampoco le manda el saldo. Filtro y orden los resuelve el servidor.
  const conDinero = FC.veDinero(window.appUserRole);
  FC.fijarDinero(conDinero); // ANTES de montar cabecera, selector y vacíos: los tres leen esta lista
  let soloConDeuda = false;

  const pestanas = createElement("div", "customers-tabs");
  const botonesPestana = FC.PESTANAS.map((p) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "customers-tab";
    b.dataset.pestana = p.id;
    b.textContent = FC.etiqueta(p);
    b.setAttribute("aria-pressed", String(p.id === pestanaActiva));
    b.addEventListener("click", () => {
      pestanaActiva = p.id;
      botonesPestana.forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.pestana === p.id)));
      pintar();
    });
    pestanas.appendChild(b);
    return b;
  });
  toolbar.appendChild(pestanas);

  // SCRUM-1043 · un botón de ALTERNAR, no una pestaña más: las pestañas filtran por tipo de
  // cliente y éste se SUMA a ellas. El mismo componente (`.customers-tab` con `aria-pressed`)
  // en su propia barra: cero CSS nuevo.
  if (conDinero) {
    const barraDeuda = createElement("div", "customers-tabs");
    const botonDeuda = document.createElement("button");
    botonDeuda.type = "button";
    botonDeuda.className = "customers-tab";
    botonDeuda.dataset.filtro = "conDeuda";
    botonDeuda.textContent = FC.TEXTOS_DEUDA.filtro;
    botonDeuda.setAttribute("aria-pressed", "false");
    botonDeuda.addEventListener("click", () => {
      soloConDeuda = !soloConDeuda;
      botonDeuda.setAttribute("aria-pressed", String(soloConDeuda));
      loadCustomers(searchInput.value.trim());
    });
    barraDeuda.appendChild(botonDeuda);
    toolbar.appendChild(barraDeuda);
  }

  const ordenSelect = document.createElement("select");
  ordenSelect.className = "input";
  ordenSelect.style.cssText = "max-width:220px";
  FC.ordenesPara(conDinero).forEach((o) => {
    const op = document.createElement("option");
    op.value = o.id;
    op.textContent = FC.etiqueta(o);
    ordenSelect.appendChild(op);
  });
  ordenSelect.value = ordenActivo;

  // ── SCRUM-580 (CONT-07) · EL FILTRO POR ETIQUETA ────────────────────────────────────────
  // Aquí se cierra el recorte que CONT-08 dejó abierto a propósito: entonces un filtro por
  // etiqueta habría sido un control que no podía filtrar por nada.
  //
  // Las opciones salen de las etiquetas que ESTE merchant ya usa en SUS clientes —del lote que
  // el servidor mandó, nunca de otro merchant— y se recalculan en cada pintado: una etiqueta
  // recién escrita aparece en el selector sin recargar.
  //
  // ✅ MICROCOPY del asesor (provisional). El texto vive en la pieza, no aquí.
  const ETIQUETA_TODAS = FC.TEXTOS_ETIQUETAS.sinFiltro;
  const etiquetaSelect = document.createElement("select");
  etiquetaSelect.className = "input";
  etiquetaSelect.style.cssText = "max-width:220px";
  etiquetaSelect.addEventListener("change", () => {
    etiquetaActiva = etiquetaSelect.value || null;
    pintar();
  });
  toolbar.appendChild(etiquetaSelect);

  /** Repuebla el selector conservando lo elegido, o soltándolo si esa etiqueta ya no existe. */
  function repoblarEtiquetas(lote) {
    const usadas = FC.etiquetasUsadas(lote);
    // Si la etiqueta activa ha dejado de existir —se le quitó al último cliente que la tenía—,
    // se suelta el filtro. Dejarlo puesto enseñaría una lista vacía sin decir por qué.
    if (etiquetaActiva && !usadas.some((t) => t.toLocaleLowerCase("es") === String(etiquetaActiva).toLocaleLowerCase("es"))) {
      etiquetaActiva = null;
    }
    etiquetaSelect.innerHTML = "";
    const todas = document.createElement("option");
    todas.value = "";
    todas.textContent = ETIQUETA_TODAS;
    etiquetaSelect.appendChild(todas);
    usadas.forEach((t) => {
      const op = document.createElement("option");
      op.value = t;
      op.textContent = t;
      etiquetaSelect.appendChild(op);
    });
    etiquetaSelect.value = etiquetaActiva || "";
    // Sin ninguna etiqueta en la cartera, el selector no sirve de nada: se oculta en vez de
    // ofrecer un control con una sola opción que no filtra.
    etiquetaSelect.hidden = usadas.length === 0;
  }
  // ── SCRUM-979 · EL FILTRO POR ÚLTIMA VISITA ─────────────────────────────────────────────
  // Mismo componente y misma conducta que el de etiquetas: se oculta si ningún cliente del lote
  // tiene visita (un control que no puede filtrar nada no se ofrece). Textos firmados, en la pieza.
  const visitaSelect = document.createElement("select");
  // Sin el tope de 220 px de los otros dos: a 390 px cortaba «Sin visitar desde hace 12 m…»
  // (medido en Edge). Mide lo que su opción más larga y nunca más que la barra — clase en
  // styles.css (`.customers-filtro-visita`), no `style.cssText` (SCRUM-713c: ese trinquete
  // no sube; cayó en rojo en el CI de este PR al escribirlo así la primera vez).
  visitaSelect.className = "input customers-filtro-visita";
  // Nace OCULTO: hasta que llega el lote no se sabe si hay visitas, y un filtro visible sobre los
  // esqueletos de carga se puede pulsar sin efecto (medido en Edge a 390 px).
  visitaSelect.hidden = true;
  const visitaTodas = document.createElement("option");
  visitaTodas.value = "";
  visitaTodas.textContent = FC.TEXTOS_VISITA.sinFiltro;
  visitaSelect.appendChild(visitaTodas);
  FC.FILTROS_VISITA.forEach((f) => {
    const op = document.createElement("option");
    op.value = String(f.meses);
    op.textContent = FC.etiqueta(f);
    visitaSelect.appendChild(op);
  });
  visitaSelect.addEventListener("change", () => {
    visitaActiva = visitaSelect.value ? Number(visitaSelect.value) : null;
    pintar();
  });
  toolbar.appendChild(visitaSelect);
  /** Sin ninguna visita en el lote se oculta y se suelta el filtro: una lista vacía sin motivo visible no sirve. */
  function repoblarVisita(lote) {
    const hay = FC.hayVisitas(lote);
    if (!hay) visitaActiva = null;
    visitaSelect.value = visitaActiva === null ? "" : String(visitaActiva);
    visitaSelect.hidden = !hay;
  }

  ordenSelect.addEventListener("change", () => {
    const antes = ordenActivo;
    ordenActivo = ordenSelect.value;
    // SCRUM-1043: el orden por saldo lo da el SERVIDOR; entrar o salir de él vuelve a pedir el lote
    // (salir también: «Más recientes» es el orden en que llegó, y el de saldo ya no lo es).
    if (antes === FC.ORDEN_SALDO.id || ordenActivo === FC.ORDEN_SALDO.id) loadCustomers(searchInput.value.trim());
    else pintar();
  });
  toolbar.appendChild(ordenSelect);

  // ═════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-584 (CONT-11) · EL SELECTOR DE COLUMNAS. Va el ÚLTIMO de los cinco controles.
  //
  // 🔴 SIRVE PARA AÑADIR, no para quitar, y eso salió de MEDIR: a 360 px no hay scroll
  // horizontal (343 = 343) — la tabla es una pila de tarjetas—, y lo que pasa es que el CSS
  // esconde cuatro columnas y nadie podía encenderlas. El que vive del email o de las notas
  // no los veía en el móvil.
  //
  // Un `<details>` y no un desplegable: es el único control nativo que se abre y se cierra sin
  // JavaScript de posicionamiento, funciona con teclado y no se sale de la pantalla a 360 px.
  // Cero dependencias y cero componente nuevo.
  //
  // Las FIJAS no salen aquí: `Nombre` y las acciones no se pueden apagar, así que ofrecerlas
  // sería ofrecer algo que no se puede hacer. Es lo que hace imposible la salida muerta.
  const columnasBox = document.createElement("details");
  columnasBox.className = "columnas-selector";
  const columnasResumen = document.createElement("summary");
  columnasResumen.className = "input";
  columnasResumen.textContent = FC.TEXTOS_COLUMNAS.control;
  columnasBox.appendChild(columnasResumen);

  const columnasLista = createElement("div", "columnas-lista");
  FC.columnasElegibles().forEach((col) => {
    const fila = document.createElement("label");
    fila.className = "columnas-opcion";
    const casilla = document.createElement("input");
    casilla.type = "checkbox";
    casilla.dataset.columna = col.id;
    // Una columna que HOY se ve en la tarjeta nace marcada: la casilla describe lo que hay,
    // no lo que el profesional ha tocado. Si naciera desmarcada, «Teléfono» aparecería
    // apagado estando encendido — y F1 dice que nace visible SIEMPRE.
    casilla.checked = FC.claseDeColumna(col.id, columnasEncendidas) === "";
    casilla.addEventListener("change", () => {
      const marcadas = Array.from(columnasLista.querySelectorAll("input[type=checkbox]"))
        .filter((x) => x.checked).map((x) => x.dataset.columna);
      columnasEncendidas = FC.normalizarColumnas(marcadas);
      guardarColumnas(columnasEncendidas);
      pintarCabecera();
      pintar();
    });
    const texto = document.createElement("span");
    texto.textContent = col.texto;
    fila.appendChild(casilla);
    fila.appendChild(texto);
    columnasLista.appendChild(fila);
  });
  columnasBox.appendChild(columnasLista);
  toolbar.appendChild(columnasBox);

  /** Repinta SOLO las clases de la cabecera: los `<th>` no se recrean, se les cambia la clase. */
  function pintarCabecera() {
    FC.columnasDeLaTabla().forEach((col) => {
      const th = thPorColumna[col.id];
      if (th) th.className = FC.claseDeColumna(col.id, columnasEncendidas);
    });
  }

  outerCard.appendChild(toolbar);

  function setCount(text) { subtitle.textContent = text; }

  // Tabla edge-to-edge dentro del data-card
  const tableScroll = createElement("div", "table-scroll");
  outerCard.appendChild(tableScroll);
  const table = createElement("table", "table table--stack-mobile"); // feedback fundador 6-jul
  tableScroll.appendChild(table);
  const thead = document.createElement("thead");
  const trHead = document.createElement("tr");
  // ── SCRUM-584 (CONT-11) · LA CABECERA SALE DE `FC.COLUMNAS`, no de una lista a mano ─────
  // Antes eran ocho objetos escritos aquí, y su número estaba COPIADO en dos `colSpan`. Al
  // entrar «Etiquetas» hubo que recalcular los dos a mano. Ahora cabecera, celdas y `colSpan`
  // salen del MISMO sitio, así que no pueden descuadrarse entre sí — y un vacío descuadrado
  // no lo ve ninguna tanda.
  const thPorColumna = {};
  FC.columnasDeLaTabla().forEach((col) => {
    const th = document.createElement("th");
    th.textContent = col.texto;
    th.dataset.columna = col.id;
    th.className = FC.claseDeColumna(col.id, columnasEncendidas);
    thPorColumna[col.id] = th;
    trHead.appendChild(th);
  });
  thead.appendChild(trHead);
  table.appendChild(thead);
  const tbody = document.createElement("tbody");
  table.appendChild(tbody);

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-582 (CONT-09) · SELECCIÓN MÚLTIPLE — EL MECANISMO, Y NADA MÁS
  //
  // LA VÍCTIMA: un profesional con 300 clientes actúa de uno en uno. Con 2 no se nota; con 300 es
  // la diferencia entre usar el producto y abandonarlo.
  //
  // ⛔ NI UNA ACCIÓN EN BLOQUE. Qué se ofrece en bloque lo decide el fundador, y este ticket
  // entrega sólo el ESTADO. Tampoco va un contenedor de menú vacío: un menú «Acciones» que no
  // hace nada es una promesa rota cada vez que se pulsa.
  //
  // La DECISIÓN vive en `filtroClientes.js` —pura y probable sin navegador—; aquí sólo el DOM.
  // Medido en el PASO 0: la lista de facturas ya tiene selección, pero su estado vive dentro del
  // cierre de `renderInvoicesView` y sus piezas de nivel superior son las de «marcar como
  // pagadas», que es flujo de dinero. Extraer aquello para esto habría sido tocar el camino del
  // dinero por una pantalla de clientes.
  // ═══════════════════════════════════════════════════════════════════════════════════════

  /**
   * Lo que la tabla está enseñando ahora mismo: lo que ya pasó por los cuatro filtros.
   *
   * Éste SÍ es del montaje: es la página que hay delante, no una preferencia del profesional.
   */
  let visibles = [];

  /**
   * Una casilla con nombre accesible. Sin `aria-label` un lector de pantalla dice «casilla» y no
   * dice de quién — y en una tabla de 300 filas eso es no decir nada.
   */
  function casillaConNombre(nombre) {
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.setAttribute("aria-label", nombre);
    // AB6 · objetivo táctil. El `input` de fábrica mide 13px: se agranda aquí porque en el móvil
    // esta casilla es lo primero que toca el pulgar.
    cb.style.cssText = "width:18px;height:18px;cursor:pointer;accent-color:var(--brand,#16a34a)";
    // 🔴 SCRUM-782 · Y LOS 18px DE CAJA NO SON 18px DE DEDO. Medido con `elementsFromPoint` (el
    // árbitro de `_medidor-de-toque.mjs`, no la caja CSS): las TRES casillas —fila, cabecera y
    // barra— daban un área de toque de **19 px** contra los 44 de AB6, a 929 y a 390. La caja de
    // la CELDA sí llegaba a 44 en escritorio, y por eso una medición por caja las daba por buenas:
    // pero la celda no es pulsable, sólo lo es el `input`.
    //
    // El área se agranda con un PSEUDO-ELEMENTO —la clase la lee `styles.css`—, que es la técnica
    // que la landing ya usa en `.announce a::after`. Se eligió MIDIENDO los cuatro candidatos: con
    // `border`, `padding` y `outline` transparentes el área se queda en 19 px (el `input` nativo
    // no los cuenta para el hit-test), y con un `<label>` de 44px envolviéndolo el área pasa a
    // pertenecer AL LABEL, no a la casilla. Sólo el pseudo sube a 45 px dejando la casilla en 18.
    cb.className = "casilla-seleccion";
    return cb;
  }

  // ── La casilla de CABECERA. Va en el `th` de su columna, que ya existe por `FC.COLUMNAS`.
  const casillaTodos = casillaConNombre(FC.TEXTOS_SELECCION.todos);
  thPorColumna.seleccion.appendChild(casillaTodos);
  thPorColumna.seleccion.style.width = "36px";

  // ── LA BARRA DE SELECCIÓN.
  //
  // 🔴 POR QUÉ EXISTE Y NO BASTA LA CABECERA: medido en el PASO 0, esta tabla es
  // `table--stack-mobile` —NO `table--cards-mobile`— y a ≤640px su CSS hace `thead{display:none}`.
  // O sea que en el móvil la casilla de «seleccionar todos» DESAPARECE. Sin esta barra, un
  // profesional en el móvil sólo podría marcar de una en una: justo el que más lo necesita.
  //
  // Lleva la MISMA casilla —tres estados incluidos— para no inventar un segundo control ni un
  // texto nuevo: marcarla selecciona lo visible, desmarcarla lo suelta.
  // 🔴 SCRUM-792 · EL `display` SALE DE AQUÍ Y SE VA AL CSS, y no es cosmética: la decisión de si
  // esta barra se ve con CERO seleccionados depende del ANCHO, y un ancho sólo se puede preguntar
  // desde una `@media`. Un `style.display` en línea gana a cualquier regla, así que mientras
  // viviera aquí la barra no podía comportarse distinto en móvil. Lo demás sigue en línea: sólo se
  // muda lo que la media query necesita decidir.
  const barraSeleccion = createElement("div", "barra-seleccion");
  barraSeleccion.style.cssText = "align-items:center;gap:10px;padding:10px 14px;" // SCRUM-1135: el wrap, en styles.css
    + "border-top:1px solid var(--border);background:var(--neutral-50,#f8faf9)";
  const casillaTodosBarra = casillaConNombre(FC.TEXTOS_SELECCION.todos);
  const contadorSeleccion = document.createElement("span");
  contadorSeleccion.style.cssText = "font-size:13.5px;font-weight:600;color:var(--ink)";
  barraSeleccion.appendChild(casillaTodosBarra);
  barraSeleccion.appendChild(contadorSeleccion);

  // ── SCRUM-1135 · ETIQUETAR LA SELECCIÓN, en la barra que ya existe.
  //
  // `POST /admin/customers/bulk-tags` (SCRUM-1059) estaba construido y nadie lo llamaba: con 50
  // clientes marcados, el profesional tenía que abrirlos de uno en uno. Sólo se ve con algo marcado
  // (`refrescarSeleccion`). La ruta es `requireRole('admin')`, así que sólo se PINTA para el rol que
  // la ruta deja pasar —la misma condición que Exportar, arriba—: a un técnico no se le ofrece un
  // botón que acaba en 403 (diseño aprobado en SCRUM-1135 comentario 17447).
  const puedeEtiquetar = window.appUserRole === "admin";
  const accionesEtiquetado = document.createElement("div");
  accionesEtiquetado.className = "barra-seleccion-etiquetar";
  // Su maquetación (y el `display`, que decide una clase) vive en styles.css, no en `style.cssText`:
  // el trinquete de SCRUM-713c no se ensancha para que quepa esto.
  const campoEtiqueta = document.createElement("input");
  campoEtiqueta.type = "text";
  campoEtiqueta.className = "input";
  campoEtiqueta.placeholder = FC.TEXTOS_ETIQUETADO.campo;
  campoEtiqueta.setAttribute("aria-label", FC.TEXTOS_ETIQUETADO.campo);
  const btnAnadirEtiqueta = createElement("button", "btn-secondary", FC.TEXTOS_ETIQUETADO.anadir);
  const btnQuitarEtiqueta = createElement("button", "btn-secondary", FC.TEXTOS_ETIQUETADO.quitar);
  for (const b of [btnAnadirEtiqueta, btnQuitarEtiqueta]) {
    b.type = "button";
    accionesEtiquetado.appendChild(b);
  }
  accionesEtiquetado.prepend(campoEtiqueta);
  if (puedeEtiquetar) barraSeleccion.appendChild(accionesEtiquetado);

  let etiquetando = false;
  /** Con el campo vacío no hay nada que mandar: los botones no se ofrecen (y no hace falta aviso). */
  function refrescarBotonesEtiqueta() {
    const vacio = campoEtiqueta.value.trim() === "";
    btnAnadirEtiqueta.disabled = vacio || etiquetando;
    btnQuitarEtiqueta.disabled = vacio || etiquetando;
  }
  campoEtiqueta.addEventListener("input", refrescarBotonesEtiqueta);

  async function etiquetarSeleccion(accion) {
    const etiqueta = campoEtiqueta.value.trim();
    if (!etiqueta || seleccion.length === 0 || etiquetando) return;
    etiquetando = true;
    refrescarBotonesEtiqueta();
    try {
      const r = await apiRequest("/admin/customers/bulk-tags", {
        method: "POST",
        body: JSON.stringify({ ids: seleccion.map(Number), accion, etiqueta }),
      });
      const resumen = FC.resumenDelEtiquetado(accion, r);
      // La recarga va ANTES del aviso: `loadCustomers` limpia la caja de avisos al empezar.
      await loadCustomers(ultimaBusqueda);
      setAlert(resumen.tipo, resumen.texto);
    } catch (err) {
      // 🔴 SIN el detalle del error, a propósito. Medido en `api.js`: sin red, `err.message` es el
      // «Failed to fetch» del navegador, en inglés; un 500 sin `message` da «API 500:
      // internal_error». Es el defecto de SCRUM-1200. Los `message` de esta ruta (acción inválida,
      // etiqueta vacía) no son alcanzables desde aquí. Y se recarga igual: si la respuesta se
      // perdió pero el cambio entró, la tabla enseña lo que de verdad quedó, y repetir es inocuo
      // (añadir otra vez sale «ya la tenía»).
      try { await loadCustomers(ultimaBusqueda); } catch { /* su propio aviso ya lo dice */ }
      setAlert("error", FC.TEXTOS_ETIQUETADO.error);
    } finally {
      etiquetando = false;
      refrescarBotonesEtiqueta();
    }
  }
  btnAnadirEtiqueta.addEventListener("click", () => etiquetarSeleccion("add"));
  btnQuitarEtiqueta.addEventListener("click", () => etiquetarSeleccion("remove"));
  refrescarBotonesEtiqueta();

  // ── SCRUM-1941 · ELIMINAR LA SELECCIÓN, en la misma barra. Admin, como el borrado de uno (SCRUM-55
  // D2): las rutas son `requireRole('admin')` y para otro rol no se PINTA. El modal (borradoEnBloque.js)
  // pide la previa, dice cuántos se eliminan y cuáles no y por qué, y sólo entonces borra.
  const BB = window.borradoEnBloque;
  const btnEliminarSeleccion = createElement("button", "btn-secondary barra-seleccion-eliminar", BB.TEXTOS_SELECCION.boton);
  btnEliminarSeleccion.type = "button";
  if (puedeEtiquetar) barraSeleccion.appendChild(btnEliminarSeleccion);
  btnEliminarSeleccion.addEventListener("click", () => {
    if (seleccion.length === 0) return;
    const ids = seleccion.map(Number);
    BB.abrir({
      titulo: BB.TEXTOS_SELECCION.titulo,
      textos: BB.TEXTOS_SELECCION,
      previa: () => apiRequest("/admin/customers/borrado-en-bloque/previa", { method: "POST", body: JSON.stringify({ ids }) }),
      ejecutar: () => apiRequest("/admin/customers/borrado-en-bloque", { method: "POST", body: JSON.stringify({ ids }) }),
      alTerminar: async (r) => {
        const borrados = (r && Array.isArray(r.borrados) ? r.borrados : []).map(String);
        seleccion = seleccion.filter((id) => borrados.indexOf(String(id)) < 0);
        // La recarga va ANTES del aviso: `loadCustomers` limpia la caja de avisos al empezar.
        await loadCustomers(ultimaBusqueda);
        const hecho = BB.fraseDelHecho(r, BB.TEXTOS_SELECCION);
        setAlert(hecho ? "success" : null, hecho || BB.TEXTOS_SELECCION.ninguno);
      },
      alFallar: () => { loadCustomers(ultimaBusqueda).catch(() => {}); },
    });
  });

  // 🔴 SCRUM-699 · AQUÍ HABÍA UN `outerCard.appendChild(table)`, Y SACABA LA TABLA DE SU CARRIL.
  //
  // La tabla ya entró en el `.table-scroll` en la l. 266. Insertar MUEVE —un nodo está en un
  // sitio, no en dos—, así que esta línea la devolvía al `.data-card` y dejaba el envoltorio de
  // scroll VACÍO. Y no es reciente: el envoltorio nació ya inerte en `bc4cf146` («fix(UI): layout
  // desktop + scroll móvil en todas las vistas»), que añadió las dos líneas de arriba y se dejó
  // ésta, que venía del primer commit del fichero.
  //
  // LO QUE COSTABA, MEDIDO EN NAVEGADOR (Edge, 9 columnas, 7 clientes ordinarios): la página NO
  // desbordaba nunca —`html, body { overflow-x: clip }` (styles.css:359) lo impide—, pero
  // `.data-card { overflow: hidden }` (styles.css:1819) RECORTABA la tabla, y sin envoltorio no
  // quedaba ningún carril por el que llegar a lo recortado. A partir de 1196 px de ventana se
  // perdía «📊 Historial»; a 1024 px y por debajo, los TRES botones de la fila —Editar, Portal e
  // Historial— eran inalcanzables con el ratón. Por debajo de 768 px no se notaba porque ahí la
  // propia `.table` es `display:block; overflow-x:auto` (styles.css:1762).
  //
  // No se añade nada en su lugar: el sitio correcto ya estaba escrito en la l. 266.
  outerCard.appendChild(barraSeleccion);

  /** Pone las DOS casillas y el contador a lo que dice el estado. Un solo sitio que pinta. */
  function refrescarSeleccion() {
    const estado = FC.estadoDeCabecera(seleccion, visibles);
    for (const cb of [casillaTodos, casillaTodosBarra]) {
      cb.checked = estado === FC.CABECERA_TODOS;
      // 🔴 EL TERCER ESTADO. Sin él, «algunas marcadas» se pinta igual que «ninguna», y el
      // profesional no puede saber si «todos» está puesto o no.
      cb.indeterminate = estado === FC.CABECERA_PARCIAL;
    }
    // 🔴 SCRUM-792 · CON CERO, LA BARRA DICE «Seleccionar todos» EN VEZ DEL CONTADOR.
    //
    // No es un literal nuevo: es `FC.TEXTOS_SELECCION.todos`, el MISMO texto ya aprobado que esta
    // casilla lleva hoy como `aria-label`. Hacer visible un texto que ya estaba en el control, y
    // ya aprobado, es derivación — no invención (regla 30).
    //
    // «0 clientes seleccionados» sería una frase que hoy no ve nadie: con cero, la barra no se
    // abre en escritorio, y en móvil no se abría en absoluto. Y en el móvil ese hueco es lo que
    // el profesional necesita PULSAR, no un recuento de nada.
    contadorSeleccion.textContent = seleccion.length > 0
      ? FC.textoDelContador(seleccion.length)
      : FC.TEXTOS_SELECCION.todos;
    // 🔴 UNA CLASE, NO UN `data-`, Y NO ES UN ALMACÉN. La verdad sigue siendo `seleccion`; esto es
    // su REFLEJO, se reescribe en cada refresco y NO SE LEE NUNCA (hay un test que lo exige). El
    // `display` real lo decide `styles.css`, que es el único sitio que sabe de anchos.
    barraSeleccion.classList.toggle("barra-seleccion--vacia", seleccion.length === 0);
    // SCRUM-1135 · etiquetar sólo tiene sentido con algo marcado.
    accionesEtiquetado.classList.toggle("barra-seleccion-etiquetar--visible", seleccion.length > 0);
    // SCRUM-1941 · y eliminar, igual.
    btnEliminarSeleccion.classList.toggle("barra-seleccion-eliminar--visible", seleccion.length > 0);
  }

  function alternarTodos() {
    const estado = FC.estadoDeCabecera(seleccion, visibles);
    seleccion = estado === FC.CABECERA_TODOS ? [] : FC.seleccionarTodos(visibles);
    pintar();
  }
  casillaTodos.addEventListener("change", alternarTodos);
  casillaTodosBarra.addEventListener("change", alternarTodos);

  // Alertas
  const alertBox = createElement("div", "alert");
  alertBox.style.display = "none";
  outerCard.appendChild(alertBox);

  function setAlert(type, msg) {
    alertBox.textContent = msg || "";
    alertBox.className = "alert";
    if (type === "success") alertBox.classList.add("success");
    if (type === "error") alertBox.classList.add("error");
    alertBox.style.display = (type || msg) ? "block" : "none";
  }

  // -------- Modal: EL MISMO FORMULARIO QUE USA EL ALTA DESDE UN DOCUMENTO --------
  //
  // SCRUM-591 (DOC-01) · el formulario ya no vive dentro de esta función: vive en la IIFE del
  // final del fichero, y lo comparten esta pantalla y el selector de cliente de los documentos.
  //
  // 🔴 NO SE MOVIÓ POR GUSTO. Medido: `buildModal()` eran 278 líneas y usaba 33 símbolos de este
  // cierre, así que NO era invocable desde fuera. La alternativa era un SEGUNDO formulario en la
  // vista del documento — dos altas que divergen, y el aviso de duplicado de CONT-05 quedándose
  // en una sola. Lo que estorbaba era el CIERRE, no el fichero: por eso se queda aquí, donde los
  // guards de CONT-01, CONT-02, CONT-05, CONT-06, CONT-07 y SCRUM-692 lo leen.
  //
  // Esta vista le presta sus dos costuras: su caja de avisos y su recarga de tabla. El documento
  // no le presta ninguna, porque no tiene tabla que recargar.
  window.altaClienteModal.configurar({
    avisar: setAlert,
    trasGuardar: function () { return loadCustomers(searchInput.value.trim()); },
  });
  const openModal = window.altaClienteModal.abrir;


  // -------- Carga de clientes --------

  function openCustomer360(c) {
    if (window.renderAppView) {
      window.appState = window.appState || {};
      window.appState.customerId360 = c.id;
      window.renderAppView('customer-360');
    }
  }

  // SCRUM-581 · el lote que mandó el servidor, TAL CUAL. `pintar()` deriva de él lo que se ve.
  // Se guarda sin tocar para que cambiar de pestaña o de orden no vuelva a pedir a la red — y,
  // sobre todo, para que el orden `RECIENTES` siga siendo EXACTAMENTE el del servidor.
  let ultimoLote = [];
  let ultimaBusqueda = "";

  // SCRUM-1043: con el filtro o el orden de deuda se piden en paralelo dos lotes distintos; sólo
  // pinta el ÚLTIMO pedido, o una respuesta lenta pondría la lista sin filtro bajo el botón pulsado.
  let turnoDeCarga = 0;

  async function loadCustomers(searchText = "") {
    setAlert(null, "");
    setCount("Cargando…");
    uiSkeletonRows(tbody, 7, 6);
    const turno = ++turnoDeCarga;
    try {
      const deuda = FC.consultaDeDeuda(conDinero, soloConDeuda, ordenActivo);
      let lote;
      if (deuda.length === 0) {
        lote = await getCustomers(searchText);
      } else {
        const q = new URLSearchParams(searchText ? [["search", searchText]].concat(deuda) : deuda);
        lote = await apiRequest("/admin/customers?" + q.toString());
      }
      if (turno !== turnoDeCarga) return;
      ultimoLote = lote;
      ultimaBusqueda = searchText;
      pintar();
    } catch (err) {
      if (turno !== turnoDeCarga) return;
      setCount("");
      setAlert("error", "Error cargando clientes: " + err.message);
    }
  }

  function pintar() {
    const searchText = ultimaBusqueda;
    const lote = Array.isArray(ultimoLote) ? ultimoLote : [];
    // SCRUM-580: los TRES se encadenan — pestaña, etiqueta y orden— sobre el lote que ya viene
    // filtrado por el BUSCADOR desde el servidor. Los cuatro a la vez, y ninguno sustituye a otro.
    repoblarEtiquetas(lote);
    repoblarVisita(lote); // SCRUM-979
    const data = FC.aplicar(lote, pestanaActiva, ordenActivo, etiquetaActiva, visitaActiva);

    // ── SCRUM-582 (CONT-09) · LA SELECCIÓN SE RECORTA A LO VISIBLE, EN CADA PINTADO ────────
    //
    // 🔴 Es la decisión del ticket, y va aquí porque `pintar()` es por donde pasan LOS CUATRO
    // filtros —buscador, pestaña, etiqueta y orden—. Guardar lo que ya no se ve dejaría una
    // selección INVISIBLE: el contador diría «12» con tres filas marcadas en pantalla, y así es
    // como se borra lo que nadie quería borrar. Se pierde trabajo al cambiar de filtro, y es el
    // precio: lo que se ve es lo que hay.
    visibles = data;
    seleccion = FC.limitarAVisibles(seleccion, visibles);
    // Va AQUÍ y no al final del pintado a propósito: debajo hay dos `return` tempranos —la pestaña
    // vacía y la pantalla sin clientes— y si el refresco viviera al final, la barra se quedaría
    // encendida enseñando un contador de filas que ya no existen.
    refrescarSeleccion();

    {
      tbody.innerHTML = "";

      // El vacío de la PESTAÑA no es el vacío de la pantalla: hay clientes, pero ninguno
      // clasificado así. Sin esto saldría «Añade a tu primer cliente», que ahí sería falso.
      if (lote.length > 0 && data.length === 0) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = FC.colSpanDeLaTabla(); // SCRUM-584: del mismo sitio que la cabecera
        // SCRUM-581 · DOS líneas (microcopy aprobada, 2-sep-2026). Se reutiliza el componente
        // de vacío que ya existe —`.empty-state-title` y `.empty-state-desc`—: cero tokens nuevos.
        // Con `textContent` y no concatenando en el `innerHTML`: el texto es de la pieza, no del
        // markup, y así no hay que acordarse de escaparlo nunca.
        td.innerHTML = '<div class="empty-state"><div class="empty-state-icon">👥</div>'
          + '<div class="empty-state-title"></div><div class="empty-state-desc"></div></div>';
        td.querySelector('.empty-state-title').textContent = FC.etiqueta(FC.VACIO_PESTANA);
        td.querySelector('.empty-state-desc').textContent = FC.subtitulo(FC.VACIO_PESTANA);
        tr.appendChild(td);
        tbody.appendChild(tr);
        setCount("0 clientes");
        return;
      }

      // SCRUM-1043 · con «Con cobro pendiente» puesto y nadie que deba, el servidor devuelve un lote
      // vacío: «Añade a tu primer cliente» sería falso. UNA línea firmada, sin segunda. Con búsqueda
      // escrita manda el vacío de la búsqueda: ahí la causa puede ser lo tecleado.
      if (lote.length === 0 && soloConDeuda && !searchText) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = FC.colSpanDeLaTabla();
        td.innerHTML = '<div class="empty-state"><div class="empty-state-icon">👥</div>'
          + '<div class="empty-state-title"></div></div>';
        td.querySelector('.empty-state-title').textContent = FC.TEXTOS_DEUDA.vacio;
        tr.appendChild(td);
        tbody.appendChild(tr);
        setCount("0 clientes");
        return;
      }

      if (!Array.isArray(data) || data.length === 0) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = FC.colSpanDeLaTabla(); // SCRUM-584: del mismo sitio que la cabecera
        td.innerHTML = '<div class="empty-state"><div class="empty-state-icon">👥</div>'
          + '<div class="empty-state-title">' + (searchText ? 'Sin resultados para tu búsqueda' : 'Añade a tu primer cliente') + '</div>'
          + '<div class="empty-state-desc">' + (searchText ? 'Prueba con otro nombre, teléfono o email.' : 'Guárdalo una vez y podrás enviarle cotizaciones profesionales por WhatsApp en segundos.') + '</div>'
          + (searchText ? '' : '<button id="customers-empty-cta" class="btn-primary btn-sm clientes-vacio-cta">+ Añadir cliente</button>') + '</div>';
        tr.appendChild(td);
        tbody.appendChild(tr);
        const cta = td.querySelector('#customers-empty-cta');
        if (cta) cta.addEventListener('click', () => newBtn.click());
        setCount(searchText ? "0 resultados" : "0 clientes");
        return;
      }

      setCount(data.length + " cliente" + (data.length !== 1 ? "s" : ""));

      data.forEach((c) => {
        const tr = document.createElement("tr");
        tr.style.cursor = "pointer";
        tr.addEventListener("click", () => openCustomer360(c));

        // ── SCRUM-582 (CONT-09) · LA CASILLA DE LA FILA ───────────────────────────────────
        //
        // 🔴 `stopPropagation` NO ES OPCIONAL, y es el defecto que más rabia da: la FILA ENTERA
        // abre la ficha 360 (la línea de arriba). Sin esto, marcar tres clientes para una acción
        // en bloque te saca de la lista a la primera — y al volver, la selección ya no está.
        //
        // El nombre accesible es el NOMBRE DEL CLIENTE, que es DATO y no microcopy: «seleccionar»
        // a secas no dice a quién, e inventar aquí un «Seleccionar <nombre>» sería escribir copy
        // que no ha aprobado nadie. Si el asesor quiere el verbo delante, lo firma y se pone.
        const tdSel = document.createElement("td");
        const casillaFila = casillaConNombre(c.name || "Cliente sin nombre");
        casillaFila.checked = FC.estaMarcado(seleccion, c.id);
        casillaFila.addEventListener("click", (ev) => ev.stopPropagation());
        casillaFila.addEventListener("change", (ev) => {
          ev.stopPropagation();
          seleccion = FC.alternar(seleccion, c.id);
          refrescarSeleccion();
        });
        tdSel.appendChild(casillaFila);
        tr.appendChild(tdSel);

        // SCRUM-1906 · el número POR EMPRESA, nunca el `id` de la tabla (que es de toda la plataforma).
        // Sin número (fila anterior a la columna), el guion de dato que falta, como los presupuestos.
        addCell(tr, c.numero != null ? "#" + c.numero : "—");
        addCell(tr, c.name || "Cliente sin nombre", "cell-title");
        celdaDeTelefonos(addCell(tr, "", "cell-date"), c);
        // `cell-pendiente` deja partir la línea de garantía (styles.css, bloque J2 · SCRUM-1043a).
        if (conDinero) celdaDePendiente(addCell(tr, "", (FC.claseDeColumna("pendiente", columnasEncendidas) + " cell-pendiente").trim()), c);
        celdaDeCorreo(addCell(tr, "", FC.claseDeColumna("email", columnasEncendidas)), c);
        const notesCell = addCell(tr, c.notes || "", FC.claseDeColumna("notas", columnasEncendidas));
        notesCell.style.cssText += "max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted)";
        if (c.notes) notesCell.title = c.notes;
        // SCRUM-580 (CONT-07) · las etiquetas, con `.badge .badge-slate` — el componente que YA
        // existe en el inventario. Cero tokens nuevos y cero estilos inventados.
        // Con `textContent` por etiqueta y no concatenando markup: el texto lo escribe el
        // profesional, y meterlo en un `innerHTML` sería una inyección con su nombre.
        const tagsCell = document.createElement("td");
        tagsCell.className = FC.claseDeColumna("etiquetas", columnasEncendidas);
        const susTags = FC.tagsDe(c);
        if (susTags.length === 0) {
          tagsCell.textContent = "";
        } else {
          const caja = document.createElement("div");
          caja.style.cssText = "display:flex;flex-wrap:wrap;gap:4px";
          susTags.forEach((t) => {
            const chip = document.createElement("span");
            chip.className = "badge badge-slate";
            chip.textContent = t;
            caja.appendChild(chip);
          });
          tagsCell.appendChild(caja);
          tagsCell.title = susTags.join(", ");
        }
        tr.appendChild(tagsCell);

        // SCRUM-979 · «Última visita», con el mismo formato que «Alta». Sin visita, celda vacía.
        const visita = FC.ultimaVisitaDe(c);
        // `cell-visita` lleva el color (styles.css) y es además la marca con la que el guard de la
        // lista de Trabajos reconoce esta celda como el cambio declarado de SCRUM-979.
        addCell(tr, visita ? visita.toLocaleDateString() : "",
          (FC.claseDeColumna("visita", columnasEncendidas) + " cell-visita").trim());

        const altaCell = addCell(tr, c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "", FC.claseDeColumna("alta", columnasEncendidas));
        altaCell.style.color = "var(--muted)";

        const tdActions = document.createElement("td");
        tdActions.className = "cell-actions";
        const actionsDiv = document.createElement("div");
        actionsDiv.style.cssText = "gap:6px;align-items:center";

        const editBtn = createElement("button", "btn-secondary btn-sm", "Editar");
        editBtn.type = "button";
        editBtn.addEventListener("click", (e) => { e.stopPropagation(); openModal("edit", c); });
        actionsDiv.appendChild(editBtn);

        const portalBtn = createElement("button", "btn-secondary btn-sm", "Portal");
        portalBtn.type = "button";
        portalBtn.title = "Copiar enlace del portal del cliente";
        portalBtn.addEventListener("click", async (e) => {
          e.stopPropagation();
          try {
            const res = await apiRequest(`/admin/customers/${c.id}/portal-url`);
            await navigator.clipboard.writeText(res.portalUrl);
            portalBtn.textContent = "¡Copiado!";
            setTimeout(() => { portalBtn.textContent = "Portal"; }, 2000);
          } catch (err) {
            setAlert("error", "Error al obtener el portal: " + err.message);
          }
        });
        actionsDiv.appendChild(portalBtn);

        const detailBtn = createElement("button", "btn-ghost btn-sm", "📊 Historial");
        detailBtn.type = "button";
        detailBtn.title = "Ver historial completo del cliente";
        detailBtn.addEventListener("click", (e) => { e.stopPropagation(); openCustomer360(c); });
        actionsDiv.appendChild(detailBtn);

        tdActions.appendChild(actionsDiv);
        tr.appendChild(tdActions);

        tbody.appendChild(tr);
      });
    }
  }

  function addCell(tr, value, cls) {
    const td = document.createElement("td");
    td.textContent = value ?? "";
    if (cls) td.className = cls;
    tr.appendChild(td);
    return td;
  }

  // SCRUM-1032 (CRM-02) · teléfono, móvil, WhatsApp y correo con UN TOQUE. Son enlaces del
  // navegador, no envíos de YaQu. La normalización es la de `contactoDelCliente` (api.js), la misma
  // que usa la ficha. `stopPropagation`: la FILA entera abre la ficha, y tocar el número no debe
  // sacarte de la lista. Sin dato válido no hay enlace: se pinta el texto, o nada.
  function enlaceDeContacto(href, texto, aparte, nombre) {
    const a = document.createElement("a");
    a.className = "contacto-link";
    a.href = href;
    a.textContent = texto;
    // Sólo el icono («💬») en la lista, que va justa de ancho: el nombre accesible es el rótulo ya
    // en uso, «WhatsApp», y no un texto nuevo.
    if (nombre) { a.className += " contacto-link--icono"; a.setAttribute("aria-label", nombre); a.title = nombre; }
    if (aparte) { a.target = "_blank"; a.rel = "noopener"; }
    a.addEventListener("click", (ev) => ev.stopPropagation());
    return a;
  }

  function celdaDeTelefonos(td, c) {
    const k = window.contactoDelCliente(c);
    const fijo = String(c.phone || "").trim();
    // El teléfono (enlace si es un número; si no, tal cual lo escribió) y, si lo hay y es otro, el móvil.
    const lineas = [];
    if (k.telefono) lineas.push({ enlace: k.telefono });
    else if (fijo) lineas.push({ texto: fijo });
    if (k.movil) lineas.push({ enlace: k.movil, movil: true });
    if (lineas.length === 0) { td.textContent = "sin teléfono"; return; }
    // WhatsApp va al móvil y, si no hay, al teléfono: el mismo destino que decide `contactoDelCliente`.
    const conWa = k.whatsapp ? (k.movil ? lineas.find((l) => l.movil) : lineas.find((l) => l.enlace)) : null;
    lineas.forEach((l) => {
      const fila = document.createElement("div");
      fila.className = "contacto-fila"; // no «contacto» a secas: la landing (`index.html`) ya tiene esa clase
      if (l.enlace) fila.appendChild(enlaceDeContacto(l.enlace.href, l.enlace.texto));
      else fila.appendChild(document.createTextNode(l.texto));
      if (l === conWa) fila.appendChild(enlaceDeContacto(k.whatsapp.href, "💬", true, "WhatsApp"));
      td.appendChild(fila);
    });
  }

  // SCRUM-1043 · «{importe} sin cobrar» con `.badge-red` (el rojo de la cifra de la ficha), y una
  // línea por garantía retenida con el MISMO componente que la ficha: `.alert warning` si ya es
  // liberable, `.alert info` si no. No van en `.badge`: es `inline-flex` y no parte el texto, y a
  // 390 px la línea de garantía se salía de la tarjeta (medido: 428 px de 390). Sin deuda, la celda
  // queda VACÍA: ni cifra ni marca, y en el móvil `td:empty` ni ocupa sitio.
  function celdaDePendiente(td, c) {
    FC.lineasDeDeuda(c, (n) => fmtMoneyEs(n)).forEach((l) => {
      const fila = document.createElement("div");
      if (l.tipo === "saldo") {
        const marca = document.createElement("span");
        marca.className = "badge badge-red";
        marca.textContent = l.texto;
        fila.appendChild(marca);
      } else {
        fila.className = l.aviso ? "alert warning" : "alert info";
        fila.textContent = l.texto;
      }
      td.appendChild(fila);
    });
  }

  function celdaDeCorreo(td, c) {
    const k = window.contactoDelCliente(c);
    if (k.correo) td.appendChild(enlaceDeContacto(k.correo.href, k.correo.texto));
    else td.textContent = c.email || "";
  }

  // -------- Eventos --------

  newBtn.addEventListener("click", () => openModal("create", null));

  let searchTimer = null;
  searchInput.addEventListener("input", () => {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadCustomers(searchInput.value.trim()), 300);
  });

  // SCRUM-1955 · la vista previa del importador recarga la lista al terminar llamando a
  // `window.loadCustomers()`; la función vive en este cierre y nunca llegó a `window`.
  window.loadCustomers = loadCustomers;

  // Carga inicial
  loadCustomers();
}



// ═════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-591 (DOC-01) · EL FORMULARIO DE ALTA DE CLIENTE — UNO SOLO, PARA LOS DOS CAMINOS
//
// LA VÍCTIMA: un fontanero hace un presupuesto con el cliente delante; al llegar al selector de
// Contacto el cliente no está, y hasta hoy tenía que ABANDONAR el documento a medias, irse a
// Clientes, darlo de alta y volver a empezar. Eso rompe «presupuesto en 30 segundos».
//
// 🔴 LO QUE ESTE BLOQUE IMPIDE: que naciera un SEGUNDO formulario en la vista del documento. Dos
// altas divergen, y el aviso de duplicado de CONT-05 se habría quedado en una sola — justo donde
// más duplicados nacen, que es el alta rápida con el cliente delante.
//
// ── POR QUÉ UNA IIFE, Y POR QUÉ EN ESTE MISMO FICHERO ────────────────────────────────────
// El estorbo era el CIERRE de `renderCustomersView`, no el fichero: `buildModal()` usaba 33 de
// sus símbolos y por eso no se podía llamar desde fuera. Sacarlo a un fichero NUEVO se probó y
// se descartó con la medida delante: dejaba en rojo 27 guards de ocho tickets cerrados
// (CONT-01, CONT-02, CONT-05, CONT-06, CONT-07, SCRUM-588, 615, 692) que leen ESTE fichero por
// ruta. Mover el código de sitio no era el trabajo; sacarlo del cierre, sí.
//
// Y no se suben los nombres al ámbito global: `fieldName`, `fieldPhone`… son genéricos, y en
// scripts clásicos eso es sembrar colisiones para la siguiente vista — lo que vigila
// `dashboard-colision-declaraciones`. La IIFE publica UN nombre: `window.altaClienteModal`.
// ═════════════════════════════════════════════════════════════════════════════════════════
(function () {
  const FC = window.filtroClientes;

  // Las dos COSTURAS. Por defecto no hacen nada, y es lo correcto: un documento abre este
  // formulario sin tener caja de avisos ni tabla que recargar.
  let avisar = function () {};
  let trasGuardar = async function () {};

  // SCRUM-756 · la caja propia del formulario, y QUIÉN lo abrió esta vez.
  //
  // `avisarEnLaVista` NO es una preferencia: es la diferencia entre pintar donde el usuario está
  // mirando y pintar en una pantalla que no está delante. La vista de Clientes presta su caja y
  // la usa cuando abre ELLA; el alta desde un documento usa la del modal. Sin esta bandera, y
  // con `avisar` siendo un solo valor global, en cuanto alguien visitaba Clientes los avisos del
  // alta abierta desde el DOCUMENTO se pintaban en la caja de CLIENTES — el arreglo que parece
  // bueno porque el mensaje existe, sólo que nadie lo ve. Medido en SCRUM-591.
  let modalAlertBox = null;
  let avisarEnLaVista = false;

  /**
   * El aviso del formulario: a la caja de quien lo abrió, y SIEMPRE a alguna.
   *
   * Ésta es la función que usa el envío; `avisar` a secas ya no se llama desde ahí. Que el
   * formulario no dependa de haber sido «configurado» para poder hablar es todo el ticket.
   */
  function avisarDelFormulario(tipo, msg) {
    if (avisarEnLaVista) return avisar(tipo, msg);
    if (!modalAlertBox) return;
    modalAlertBox.textContent = msg || "";
    modalAlertBox.className = "alert";
    if (tipo === "success") modalAlertBox.classList.add("success");
    if (tipo === "error") modalAlertBox.classList.add("error");
    modalAlertBox.style.display = (tipo || msg) ? "block" : "none";

    // 🔴 Y SE TRAE A LA VISTA. `.modal` lleva `max-height: calc(100vh - 40px)` con
    // `overflow-y: auto`, y este formulario tiene veinte campos: quien pulsa «Guardar» está
    // ABAJO, junto al botón, y un aviso pintado arriba del cuerpo le queda fuera de la pantalla.
    // Sería el mismo defecto de este ticket en su versión sutil — el mensaje existe y no se ve.
    //
    // Sin `behavior: 'smooth'` a propósito: un aviso de error no se anuncia con una animación, y
    // así no hay motion que reconciliar con `prefers-reduced-motion` (AB6).
    if (msg) {
      try { modalAlertBox.scrollIntoView({ block: "nearest" }); } catch (_e) { /* el banco no lo trae */ }
    }
  }

  // De un solo uso: quien abre desde un documento espera el cliente creado.
  let alGuardarUnaVez = null;

  let editingCustomer = null;
  let fieldLegalName, fieldTaxId; // A20.4
  let selectorEmpresa = null; // SCRUM-576 (CONT-03): la empresa a la que pertenece la persona

  // -------- Modal --------

  let modalBackdrop = null;
  let modalForm = null;
  let fieldName, fieldPhone, fieldEmail, fieldNotes;
  let fieldTags; // SCRUM-580 (CONT-07)
  let fieldInternalRef; // SCRUM-588 (CONT-16)
  let fieldDtoPorDefecto; // SCRUM-587 (CONT-14)

  // ── SCRUM-587 (CONT-14) · EL RÓTULO DEL DESCUENTO PACTADO ────────────────────────────────
  // ✅ MICROCOPY APROBADA por el ASESOR el 4-sep-2026, PROVISIONAL a la espera del fundador.
  //
  // «pactado» y no «por defecto» porque es la palabra del dominio: es un acuerdo con ESE cliente,
  // no una preferencia de la aplicación. Y el `(%)` va DENTRO del rótulo porque sin él el
  // profesional no sabe si escribe `10` o `0,10`.
  //
  // Firmado CON LA CAJA MEDIDA delante (Playwright, 4-sep-2026): 21 caracteres en los 342 px de
  // 390 —donde caben 29 caracteres anchos en una línea— y en los 462,6 px de 929 sin discusión.
  //
  // 🔴 EL REGISTRO VA EN `docs/master/SCRUM-587.md` Y **NO** EN `docs/microcopy/`: ese directorio
  // es el registro del FUNDADOR y `constaAprobado()` lo barre (SCRUM-726), así que una firma del
  // asesor metida ahí se leería como la suya. Hay un test que lo impide.
  const DTO_POR_DEFECTO_ROTULO = "Descuento pactado (%)";
  // 🔴 Y EL CONTADOR, que es lo que distingue «sin marcador» de «con la firma del fundador». Es UNA
  // ranura y el número tiene que decirlo: si mañana entra un segundo texto sin firma y esto se
  // queda en 1, el hueco deja de estar declarado y el texto entra en pantalla en silencio.
  // (Redactado así por SCRUM-1502 c.21915: describe el contador, no afirma ninguna firma.)
  // ⚠️ NO SE SUMA AL `SIN_APROBAR` DE `filtroClientes.js` (hoy 7), y es deliberado: aquél cuenta
  // los textos que viven EN ESE módulo —el filtro y la selección de la lista—, y meter aquí un
  // rótulo del FORMULARIO haría que el mismo número significara dos cosas. El contador vive donde
  // vive el texto, que es la regla que ya seguían `atajoNuevo`, `filtroClientes` y
  // `quoteDireccionObra`.
  const DTO_POR_DEFECTO_SIN_APROBAR = 1;
  // ═════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-575 (2-sep-2026) · LA CONSTANTE COMPARTIDA SE PARTE EN DOS, Y ERA LO QUE FALTABA.
  //
  // SCRUM-578 dejó UNA constante para dos superficies —el rótulo del teléfono y el aviso de
  // duplicado— y SCRUM-615 dejó escrito el problema: «aprobar UNO de los dos textos NO apaga el
  // otro: habrá que partirla el día que el fundador escriba el primero». Ese día es hoy.
  //
  // 🔴 PARTIRLA NO ES ALCANCE EXTRA: sin partirla, poner el rótulo aprobado del teléfono le
  // cambiaría el texto AL AVISO DE DUPLICADO, que dice otra cosa completamente distinta. Una
  // constante por superficie es lo que permite firmar una sin firmar la otra.
  //
  // Los dos textos están APROBADOS (asesor, 2-sep-2026; el del aviso, provisional a la espera de
  // confirmación del fundador). Van SIN marcador y fijados con `===` en
  // `tests/scrum575b-nif-cableado.test.mjs`.
  // ═════════════════════════════════════════════════════════════════════════════════════

  /**
   * El rótulo del teléfono. A SECAS, y el motivo es medible: el rótulo viejo pedía un FORMATO
   * —el de la norma internacional, sin el signo de suma— que YA NO SE PIDE, porque lo impone el
   * control de al lado, que muestra «🇪🇸 España +34». Y CONT-05 demostró EN ESTA MISMA PANTALLA
   * que una regla escrita en una etiqueta no se cumple: se guardaron los dos formatos el mismo día.
   *
   * ⚠️ El texto exacto de aquel rótulo NO se transcribe aquí a propósito: `scrum578` prohíbe esa
   * cadena en la vista y su filtro sólo salta los comentarios de línea, no los de bloque. Un
   * comentario que la citara haría saltar ese guard en falso.
   *
   * Se descartó «Teléfono (opcional)»: Email también es opcional y no lo dice, así que añadirlo
   * aquí no arregla la inconsistencia — la reparte.
   */
  const ROTULO_TELEFONO = "Teléfono";

  /**
   * ═══ SCRUM-590 (CONT-19) · EL RÓTULO DEL MÓVIL ═══════════════════════════════════════════
   *
   * ✅ **FIRMADO POR EL FUNDADOR** el 7-sep-2026. Literal exacto, y va SIN marcador porque está
   * firmado — no como los provisionales de arriba.
   *
   * 🔴 EL PARÉNTESIS NO ES DECORACIÓN, ES EL TICKET. Un campo llamado «Móvil» a secas guarda un
   * segundo número y no dice nada; lo que el profesional necesita saber es que **los documentos
   * salen por ahí**. Sin esa palabra, el campo es un dato más y la separación vuelve a ser
   * decorativa — que es exactamente el defecto que CONT-19 existe para cerrar.
   *
   * CAJA MEDIDA antes de escribirlo (SCRUM-590 §5, navegador real, CSS del árbol): 16 caracteres,
   * **una línea a 929 px y a 390 px**, en la caja de este mismo modal. No hay que recortarlo.
   *
   * Fijado con `===` en `tests/scrum590b-el-campo-en-la-pantalla.test.mjs`, igual que el de
   * SCRUM-575: un retoque «de paso» no puede cambiar un texto firmado sin que algo se ponga rojo.
   * ═════════════════════════════════════════════════════════════════════════════════════════
   */
  const ROTULO_MOVIL = "Móvil (WhatsApp)";

  /**
   * El aviso de identificador ya usado. PROVISIONAL del asesor, pendiente de confirmación del
   * fundador (regla 30).
   *
   * 🔴 ES UN AVISO, NO UN BLOQUEO, Y EL TEXTO NO PUEDE SONAR A BLOQUEO. Hay casos legítimos
   * —marido y mujer con el mismo móvil, dos comunidades del mismo administrador con el mismo
   * email— y el que decide es el profesional: por eso dice «revísalo» y no «ya existe».
   * Sirve para teléfono, email y NIF sin nombrar ninguno, que es lo que lo hace un solo texto.
   *
   * Caja: 63 caracteres sobre los ~45 por línea medidos a 360 px → dos líneas, en un aviso que
   * vive ARRIBA del modal y donde caben.
   */
  const AVISO_DUPLICADO = "Ese dato ya lo tiene otro cliente. Revísalo por si es un duplicado.";  let fieldPrefijo = null;   // SCRUM-578 (a): el prefijo de pais, fuera del numero
  let fieldMovil = null;        // SCRUM-590 (CONT-19): el movil, que es el canal de WhatsApp
  let fieldPrefijoMovil = null; // ...y su prefijo, PROPIO. El porque, en buildModal
  let avisoDuplicado = null; // SCRUM-578 (c): el aviso de identificador ya usado
  // SCRUM-575 (CONT-02) · CONSTANTE PROPIA, no la de CONT-05, y a proposito: son tickets
  // distintos. Compartirla ataria la aprobacion de este texto a la de los otros dos — el
  // fundador no podria firmar uno sin firmar los tres. Una constante por ticket es lo que
  // permite que se apaguen por separado.
  // ═════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-575 (CONT-02) · EL AVISO DE NIF/CIF MAL FORMADO. Texto PROVISIONAL del asesor,
  // pendiente de confirmación del fundador (regla 30).
  //
  // 🔴 VA SIN MARCADOR, Y ES UNA DECISIÓN MEDIDA, no un descuido. Hasta hoy este aviso pintaba
  // literalmente «[PENDIENTE microcopy oficial]»: un profesional que tecleara mal su NIF veía en
  // pantalla un marcador de desarrollo. Desde que producción despliega en cuanto se mergea, un
  // marcador ya no es una nota interna — esta semana tres acabaron delante de un profesional.
  //
  // Entre enseñar un marcador y enseñar un texto provisional del asesor, gana el texto: dice la
  // verdad al profesional y se cambia en UNA línea (más su aserto) el día que el fundador lo
  // confirme o lo reescriba. El aserto está en `tests/scrum575b-nif-cableado.test.mjs`, comparado
  // con `===`, para que un retoque «de paso» no lo cambie sin que nadie se entere.
  // ═════════════════════════════════════════════════════════════════════════════════════
  const AVISO_NIF = "Ese NIF/CIF no es válido. Compruébalo.";
  let avisoNif = null;       // SCRUM-575 (CONT-02): el aviso de NIF/CIF mal formado
  let fieldWaOptOut = null; // J3: baja manual de WhatsApp desde la ficha
  let fieldTipoDestinatario = null; // SCRUM-69: plazo legal de la recapitulativa (art. 13 RD 1619/2012)
  let switchForma = null; // SCRUM-574: FORMA JURÍDICA (contactKind). NO es fieldTipoDestinatario.
  // SCRUM-579 (CONT-06): los cinco campos de la direccion de FACTURACION (no la de obra).
  let fieldBillingAddress, fieldBillingCity, fieldBillingPostalCode, fieldBillingProvince;
  let fieldBillingCountry = null;
  let modalTitleEl = null;
  let modalSaveBtn = null;

  // ── SCRUM-578 (CONT-05) · el teléfono repartido entre prefijo y número ──────────────────
  //
  // Lo GUARDADO es una sola cadena. El formulario lo enseña en dos piezas, así que hay que
  // repartirlo al abrir y volver a juntarlo al guardar. Ni una fila se modifica por esto: (d)
  // dice que los duplicados que ya existen no se tocan, y eso incluye no migrarles el formato.

  /** Junta prefijo + número para el payload. Es lo que se envía; el servidor normaliza. */
  function telefonoCompleto() {
    return numeroCompleto(fieldPhone, fieldPrefijo);
  }

  /**
   * SCRUM-590 (CONT-19) · LA REGLA DE UNIÓN, EN UN SOLO SITIO PARA LOS DOS NÚMEROS.
   *
   * Copiarla para el móvil habría sido dejar dos sitios donde divergir — la lección de
   * `identificadoresDuplicados` (SCRUM-578) y de `_navegador.mjs`. Y aquí divergir no es un
   * detalle: el que se quedara sin el «no dupliques el prefijo» produciría `3434…`, un número
   * que no existe, justo en el campo por el que sale el documento.
   *
   * ⚠️ VIVE ENTRE `telefonoCompleto` y `repartirTelefono` A PROPÓSITO: los guards de SCRUM-578
   * leen EXACTAMENTE esa región del fichero para comprobar que el prefijo no se duplica y que el
   * respaldo no es un literal escrito a mano. Sacando la regla de ahí, aquellos guards pasarían a
   * vigilar un delegador de una línea: verdes sin medir nada.
   */
  function numeroCompleto(campo, selector) {
    const numero = campo.input.value.trim().replace(/\s/g, "");
    if (!numero) return "";
    // El respaldo NO es un literal: sale de la fuente declarada. Un `|| "34"` aquí es un número
    // escrito a mano en la lectura de un control, que es justo lo que caza el guard de SCRUM-311
    // — y tiene razón aunque aquí sea un prefijo y no una cantidad: el patrón es el mismo.
    const prefijo = (selector && selector.value) || prefijosPais.ESPANA.prefijo;
    // Si el profesional ya escribió el prefijo dentro del número, NO se duplica. Pasa al pegar
    // un número copiado de WhatsApp, y `3434…` sería un teléfono inventado.
    const yaLoLleva = numero.startsWith(prefijo) || numero.startsWith("+" + prefijo) || numero.startsWith("00" + prefijo);
    return yaLoLleva ? numero : prefijo + numero;
  }

  /** SCRUM-590 (CONT-19) · el móvil, por la MISMA regla que el fijo y con su propio prefijo. */
  function movilCompleto() {
    return numeroCompleto(fieldMovil, fieldPrefijoMovil);
  }

  /**
   * Reparte un teléfono guardado entre el selector y el campo.
   *
   * Las filas viejas pueden estar guardadas SIN prefijo —es el defecto del ticket— así que si no
   * se reconoce ninguno, el número se deja entero y el selector se queda en España. Nunca se
   * adivina troceando a ciegas: partir mal un teléfono es peor que enseñarlo entero.
   */
  function repartirTelefono(guardado) {
    repartirNumero(guardado, fieldPhone, fieldPrefijo);
  }

  /** SCRUM-590 (CONT-19) · el móvil se reparte por la MISMA regla. */
  function repartirMovil(guardado) {
    repartirNumero(guardado, fieldMovil, fieldPrefijoMovil);
  }

  /** SCRUM-590 (CONT-19) · el reparto, en un solo sitio para los dos números (ver `numeroCompleto`). */
  function repartirNumero(guardado, campo, selector) {
    const limpio = String(guardado || "").replace(/[\s\-()]/g, "").replace(/^\+/, "");
    if (!selector) { campo.input.value = limpio; return; }
    const prefijos = prefijosPais.listaDePrefijos().map((p) => p.prefijo)
      .sort((a, b) => b.length - a.length); // el más largo primero: `1` no puede ganarle a `1809`
    for (const p of prefijos) {
      if (limpio.length > p.length && limpio.startsWith(p)) {
        selector.value = p;
        campo.input.value = limpio.slice(p.length);
        return;
      }
    }
    selector.value = prefijosPais.ESPANA.prefijo;
    campo.input.value = limpio;
  }

  /**
   * SCRUM-578 (c) · pregunta al servidor si alguno de los identificadores ya lo usa otro cliente.
   *
   * 🔴 ES UN AVISO, NO UN BLOQUEO: no deshabilita el botón de guardar y no impide nada. Hay casos
   * legítimos —marido y mujer con el mismo móvil, dos comunidades del mismo administrador con el
   * mismo email— y el que decide es el profesional.
   *
   * El NOMBRE no se envía, y ésa es la precisión 2 del fundador: «María García» saltaría
   * constantemente y el aviso sería ruido que nadie lee.
   */
  async function comprobarDuplicados() {
    if (!avisoDuplicado) return;
    const params = new URLSearchParams();
    const phone = telefonoCompleto();
    const mobile = movilCompleto(); // SCRUM-2114: el móvil también es identificador (SCRUM-1656 c.23797)
    const email = fieldEmail.input.value.trim();
    const taxId = fieldTaxId.input.value.trim();
    if (phone) params.set("phone", phone);
    if (mobile) params.set("mobile", mobile);
    if (email) params.set("email", email);
    if (taxId) params.set("taxId", taxId);
    if (editingCustomer) params.set("excluirId", String(editingCustomer.id));

    // Sin ningún identificador que mirar no se pregunta: el aviso se apaga y ya está.
    if (!params.toString()) { avisoDuplicado.hidden = true; return; }

    try {
      const r = await apiRequest("/admin/customers/duplicados?" + params.toString());
      const hay = Array.isArray(r && r.coincidencias) && r.coincidencias.length > 0;
      avisoDuplicado.hidden = !hay;
    } catch (err) {
      // Si la comprobación falla, el aviso se APAGA en vez de quedarse encendido: enseñar un
      // aviso de duplicado porque se cayó la red sería peor que no enseñarlo.
      console.error("[customersView] comprobarDuplicados", err);
      avisoDuplicado.hidden = true;
    }
  }

  function buildModal() {
    modalBackdrop = createElement("div", "modal-overlay");
    const modal = createElement("div", "modal");

    // SCRUM-446: la cabecera sale del constructor compartido. `modalTitleEl` se sigue guardando
    // porque esta vista cambia el título entre «Nuevo cliente» y «Editar cliente».
    const header = cabeceraModal({ titulo: "Nuevo cliente", alCerrar: closeModal });
    modalTitleEl = header.querySelector(".modal-title");

    modal.appendChild(header);

    // ═══════════════════════════════════════════════════════════════════════════════════
    // SCRUM-756 · LA CAJA DE AVISOS DEL FORMULARIO, QUE ES SUYA.
    //
    // 🔴 Un formulario que puede RECHAZAR tiene que poder DECIRLO por sí mismo: la protección
    // vive donde está la acción, no un nivel más allá (fundador, 5-sep-2026).
    //
    // Hasta hoy el único sitio donde el rechazo se pintaba era la caja de la pantalla de
    // Clientes, prestada en `configurar`. Quien abría el alta desde el selector de un documento
    // SIN haber pasado nunca por Clientes se comía el no-op: pulsaba Guardar, el formulario
    // rechazaba —bien— y no lo decía. Medido en SCRUM-591.
    //
    // Va DENTRO del modal y encima del formulario a propósito: es donde ya está mirando quien
    // acaba de pulsar Guardar. Reutiliza las clases `alert` / `error` / `success` que la casa ya
    // tiene, así que no estrena ni un token (DESIGN.md) ni un texto (regla 30).
    // ═══════════════════════════════════════════════════════════════════════════════════
    modalForm = document.createElement("form");

    const body = createElement("div", "modal-body");

    // 🔴 VA DENTRO DE `.modal-body`, Y LO DECIDIÓ EL CSS, no el gusto. Como hijo directo de
    // `.modal` salía SIN padding lateral —`.modal` no tiene, lo ponen `.modal-header` (20px 24px)
    // y `.modal-body` (16px 24px)— o sea pegada a los dos bordes. Aquí hereda el padding y el
    // `gap: 14px` de la columna, así que se separa de los campos sola y no estrena ni una regla.
    modalAlertBox = createElement("div", "alert");
    modalAlertBox.style.display = "none";
    body.appendChild(modalAlertBox);
    fieldName = createField("Nombre", "name", "text", true);
    // ── SCRUM-580 (CONT-07) · LAS ETIQUETAS ───────────────────────────────────────────────
    // ✅ MICROCOPY APROBADA por el ASESOR el 2-sep-2026, PROVISIONAL a la espera del fundador.
    // Los cuatro textos viven en `filtroClientes.js` (`TEXTOS_ETIQUETAS`) y están fijados con
    // `===` en `tests/scrum580-tags-por-contacto.test.mjs`: no se cambian sin pasar por ahí.
    // Sin marcador en pantalla — y que no se pinte NO significa que estén firmados por el
    // fundador: eso lo dice `SIN_APROBAR`.
    //
    // Un input de texto separado por comas, y no un componente de chips: es lo que la casa ya
    // sabe pintar (vanilla, sin dependencias) y lo que un profesional teclea más rápido en un
    // móvil. Un editor de chips es un componente nuevo y eso es propuesta de inventario (AB3).
    fieldTags = createField(FC.TEXTOS_ETIQUETAS.rotulo, "tags", "text");
    fieldTags.input.placeholder = FC.TEXTOS_ETIQUETAS.placeholder;
    body.appendChild(fieldTags.wrapper);
    // SCRUM-578 (CONT-05, punto a) · el prefijo sale a un SELECTOR y el número deja de llevarlo.
    //
    // 🔴 EL RÓTULO CAMBIA DE MARCADOR, y no es cosmética: «Teléfono (E.164 sin +)» describía un
    // campo donde el prefijo iba dentro. En cuanto el prefijo vive aparte, ese rótulo dice algo
    // FALSO — y encima era la prueba del ticket de que una regla escrita en una etiqueta no se
    // cumple: pedía «E.164 sin +» y se guardaron `+34 662629419` y `662629419` igual.
    // El texto nuevo es del fundador (regla 30): sale con marcador, sin palabra de trabajo.
    fieldPhone = createField(ROTULO_TELEFONO, "phone", "text");
    // El campo NO admite espacios (punto b): se limpian al escribir, además de normalizarse en
    // servidor. Aquí es comodidad; la regla de verdad está en el servidor, que es donde el ticket
    // demostró que tenía que estar.
    fieldPhone.input.addEventListener("input", () => {
      const limpio = fieldPhone.input.value.replace(/\s/g, "");
      if (limpio !== fieldPhone.input.value) fieldPhone.input.value = limpio;
    });
    // El selector se antepone dentro del mismo `.field`, en una fila con el número.
    fieldPrefijo = prefijosPais.selectorDePrefijo({});
    const filaTel = createElement("div", "campo-telefono");
    fieldPhone.wrapper.removeChild(fieldPhone.input);
    filaTel.appendChild(fieldPrefijo);
    filaTel.appendChild(fieldPhone.input);
    fieldPhone.wrapper.appendChild(filaTel);
    // ═══ SCRUM-590 (CONT-19) · EL MÓVIL, Y ES EL NÚMERO QUE RECIBE LOS DOCUMENTOS ══════════
    //
    // Va PEGADO al teléfono y con la MISMA forma —selector de prefijo + número— porque son el
    // mismo tipo de dato, y dos controles distintos para lo mismo se leen como dos cosas
    // distintas.
    //
    // 🔴 SELECTOR DE PREFIJO **PROPIO**, y no compartido con el fijo. Compartirlo ahorraba un
    // control y abría un camino de corrupción silenciosa: `repartirNumero` coloca el selector
    // leyendo el número que reparte, así que al abrir un cliente el selector acabaría puesto por
    // el fijo; si el móvil tuviera otro prefijo, al guardar se recompondría con el del fijo y
    // **se escribiría encima un número que el profesional nunca tecleó**. Un control de más es
    // más barato que un teléfono cambiado sin avisar.
    //
    // 🔴 NO SE VE DISTINTO POR LADO (Empresa/Persona). Medido, no supuesto: `SOLO_EMPRESA` de
    // `switchFormaJuridica.js` es `['legalName']` — la razón social y nada más—, y
    // `docs/CONTACTOS_CAMPOS_POR_LADO.md` §3.1 pone `phone` entre los COMUNES. El móvil es un
    // canal de contacto, no una forma jurídica: una persona tiene móvil, y una empresa tiene el
    // de su persona de contacto — que es literalmente la víctima de este ticket. Por eso NO
    // entra en el mapa que se le pasa a `aplicarLado`.
    fieldMovil = createField(ROTULO_MOVIL, "mobile", "text");
    fieldMovil.input.addEventListener("input", () => {
      const limpio = fieldMovil.input.value.replace(/\s/g, "");
      if (limpio !== fieldMovil.input.value) fieldMovil.input.value = limpio;
    });
    fieldPrefijoMovil = prefijosPais.selectorDePrefijo({});
    // Nombre propio: dos controles con el mismo `name` dentro del mismo formulario no rompen
    // nada aquí (se leen por referencia), pero un formulario que dice dos veces lo mismo es un
    // formulario que alguien leerá mal más adelante.
    fieldPrefijoMovil.name = "prefijoPaisMovil";
    const filaMovil = createElement("div", "campo-telefono");
    fieldMovil.wrapper.removeChild(fieldMovil.input);
    filaMovil.appendChild(fieldPrefijoMovil);
    filaMovil.appendChild(fieldMovil.input);
    fieldMovil.wrapper.appendChild(filaMovil);

    fieldEmail = createField("Email", "email", "email");
    // A20.4: cliente empresa (opcional) — el NIF además lo exigirá VeriFactu
    fieldLegalName = createField("Razón social (empresa, opcional)", "legalName", "text");
    fieldTaxId = createField("NIF/CIF (opcional)", "taxId", "text");
    // SCRUM-576 (CONT-03) · el selector de empresa. Se construye VACÍO: la lista de empresas sale
    // del lote que la vista ya tiene cargado, y ese lote cambia — se rellena en `openModal`.
    selectorEmpresa = switchFormaJuridica.selectorDeEmpresa({});
    // SCRUM-575 (CONT-02) · el aviso de NIF mal formado. Va PEGADO a su campo —y no arriba, como
    // el de duplicados— porque señala un error EN ESE campo: un mensaje lejos de su causa obliga
    // a buscarla. Nace oculto; sólo aparece con un valor escrito y mal.
    //
    // 🔴 EL RÓTULO «NIF/CIF (opcional)» NO CAMBIA, y es deliberado: sigue describiendo el campo
    // con exactitud. Lo único que este ticket toca es el MENSAJE DE ERROR, que es texto que el
    // profesional no había visto nunca. Tocar de más obliga al fundador a revisar lo que ya
    // estaba bien.
    avisoNif = createElement("div", "aviso-nif");
    avisoNif.textContent = AVISO_NIF;
    avisoNif.hidden = true;
    fieldTaxId.wrapper.appendChild(avisoNif);

    // Se comprueba al SALIR del campo: en cada tecla, un NIF a medio escribir estaría mal casi
    // siempre y el aviso parpadearía acusando mientras se teclea.
    fieldTaxId.input.addEventListener("blur", () => {
      // VACÍO = VÁLIDO. El campo es opcional y esta comprobación no lo convierte en obligatorio:
      // es el control que más fácil se rompe sin querer al añadir una validación.
      avisoNif.hidden = validarNifEspanol(fieldTaxId.input.value).valido;
    });
    // ═══════════════════════════════════════════════════════════════════════════════════
    // SCRUM-588 (CONT-16) · LA REFERENCIA INTERNA, y va ANTES de «Notas» a propósito.
    //
    // Es el número con el que el profesional conoce a este cliente: el expediente de la
    // aseguradora, la finca del administrador, el código del sistema viejo. Hasta hoy lo metía
    // justo en «Notas» —el campo de debajo— y luego no lo podía buscar de forma fiable. Ponerlo
    // encima es lo que hace que la próxima vez no acabe ahí.
    //
    // 🔴 LOS DOS TEXTOS ESTÁN APROBADOS Y VAN LITERALES (regla 30, asesor 2-sep-2026). Medidos en
    // navegador a 360 px: el rótulo ocupa 103 px de 336, y el placeholder 219 px de los 308
    // útiles del input. Ninguno parte en dos líneas.
    //
    // ⚠️ LA AYUDA VA COMO `placeholder` Y ES UN HUECO DECLARADO, no una solución: `createField` no
    // admite línea de ayuda y no hay clase de hint en el CSS, así que ponerla debajo sería un
    // componente nuevo del inventario AB3. Se acepta porque **el significado lo lleva el RÓTULO** y
    // el placeholder sólo da ejemplos — un placeholder desaparece en cuanto se teclea, así que el
    // día que la ayuda tenga que llevar una REGLA, esto ya no valdrá.
    fieldInternalRef = createField("Referencia interna", "internalRef", "text");
    fieldInternalRef.input.placeholder = "Nº de expediente, finca, código…";

    // 🔴 SCRUM-587 (CONT-14) · EL DESCUENTO PACTADO CON ESTE CLIENTE.
    //
    // El rótulo sale de `DTO_POR_DEFECTO_ROTULO`, arriba, con su firma y su contador. Sin marcador
    // en pantalla — y que no se pinte NO significa que esté firmado por el FUNDADOR: eso lo dice
    // `DTO_POR_DEFECTO_SIN_APROBAR`.
    //
    // `type="number"` con `step="0.01"`: los MISMOS dos decimales que `DECIMALES_PORCENTAJE` le
    // exige al `dto` de la línea donde este valor va a aterrizar. Y `min/max` 0-100 porque un
    // 150 % dejaría el precio NEGATIVO — el navegador lo dice antes de que el servidor tenga que.
    // Sin `min-height`: el input mide 44,5 px medidos, así que ya cumple AB6.
    fieldDtoPorDefecto = createField(DTO_POR_DEFECTO_ROTULO, "dtoPorDefecto", "number");
    fieldDtoPorDefecto.input.min = "0";
    fieldDtoPorDefecto.input.max = "100";
    fieldDtoPorDefecto.input.step = "0.01";

    fieldNotes = createField("Notas", "notes", null, false, true);

    // ═══════════════════════════════════════════════════════════════════════════════════
    // SCRUM-579 (CONT-06) · LA DIRECCIÓN DE FACTURACIÓN DEL CLIENTE.
    //
    // Hasta hoy este formulario NO tenía dirección NINGUNA: un fontanero no podía guardar dónde
    // le factura a su cliente. Y post-SIF el domicilio del destinatario es dato de factura, así
    // que hoy es una molestia y el día que se encienda `INVOICING_ES_ENABLED` es un problema con
    // documentos emitidos detrás.
    //
    // ⛔ UNA DIRECCIÓN, NO DOS. Ésta es la de FACTURACIÓN. La de la OBRA pertenece al DOCUMENTO
    // —un cliente puede tener tres obras— y es DOC-12: decisión del fundador (P2, 24-ago-2026).
    // Si alguien se ve añadiendo aquí una segunda dirección «de trabajo», está reconstruyendo un
    // modelo que ya se descartó con motivo.
    //
    // 🔴 LOS CINCO RÓTULOS ESTÁN APROBADOS Y VAN LITERALES (regla 30, fundador 2-sep-2026):
    // «Dirección» · «Población» · «Código postal» · «Provincia» · «País», en ese orden. NO se
    // abrevian («CP» no vale), no se reordenan y no llevan paréntesis ni aclaraciones — la
    // propuesta de este carril era «Dirección (calle y número)» y NO es la aprobada. Están
    // anotados en `docs/MICROCOPY_APROBADA_SIN_APLICAR.md`; si hace falta una aclaración, se
    // PIDE. Y hay un test que los compara con `===`.
    // ═══════════════════════════════════════════════════════════════════════════════════
    fieldBillingAddress = createField("Dirección", "billingAddress", "text");
    fieldBillingCity = createField("Población", "billingCity", "text");
    fieldBillingPostalCode = createField("Código postal", "billingPostalCode", "text");
    fieldBillingProvince = createField("Provincia", "billingProvince", "text");

    // EL PAÍS ES UN SELECTOR, Y NO CUESTA NI UN BYTE DE DATOS NUEVOS. Se reusa la lista de
    // `prefijosPais.js` (SCRUM-578), que ya resolvió este problema: el ISO viaja en una cadena,
    // el NOMBRE lo pone el navegador con `Intl.DisplayNames` y la bandera se calcula. Una
    // librería de países serían cientos de KB y además la decide el fundador (regla 36).
    //
    // Aquí sólo se usa `{iso, nombre}`: el prefijo telefónico no pinta nada en una dirección.
    const paisWrapper = createElement("div", "field");
    const paisLabel = document.createElement("label");
    paisLabel.textContent = "País";
    fieldBillingCountry = document.createElement("select");
    fieldBillingCountry.name = "billingCountry";
    fieldBillingCountry.className = "input";
    // La opción vacía es «no consta», y NO es lo mismo que España. Va primera para que un alta
    // sin tocar el selector no DECLARE un país que nadie ha dicho... salvo que `openModal` lo
    // ponga en ES, que es lo aprobado para el alta. Las dos cosas conviven: el vacío existe para
    // poder VOLVER a «no consta» y para los clientes que ya están sin país.
    const optVacia = document.createElement("option");
    optVacia.value = "";
    optVacia.textContent = "—";
    fieldBillingCountry.appendChild(optVacia);
    for (const p of prefijosPais.listaDePrefijos()) {
      const o = document.createElement("option");
      o.value = p.iso;
      o.textContent = p.nombre;
      fieldBillingCountry.appendChild(o);
    }
    paisWrapper.appendChild(paisLabel);
    paisWrapper.appendChild(fieldBillingCountry);

    // SCRUM-69 (FACT-1): sin banner ni prompt forzado (decisión fundador 23-jul) — solo aquí,
    // en la ficha. "Sin clasificar" = null (se trata como Particular al calcular el plazo,
    // el criterio más seguro, pero sin escribirlo en la BD hasta que el usuario lo confirme).
    const tipoWrapper = createElement("div", "field");
    const tipoLabel = document.createElement("label");
    tipoLabel.textContent = "¿Factura como empresa o autónomo (IVA)?";
    fieldTipoDestinatario = document.createElement("select");
    fieldTipoDestinatario.name = "tipoDestinatario";
    fieldTipoDestinatario.className = "input";
    fieldTipoDestinatario.innerHTML = `
      <option value="">Sin clasificar</option>
      <option value="PARTICULAR">Particular</option>
      <option value="EMPRESARIO">Empresa / profesional</option>
    `;
    tipoWrapper.appendChild(tipoLabel);
    tipoWrapper.appendChild(fieldTipoDestinatario);

    // SCRUM-1783b · EL RECARGO DE EQUIVALENCIA YA NO SE PREGUNTA EN LA FICHA (fundador, SCRUM-1783
    // c.22264). El dato guardado (`Customer.recargoEquivalencia`) y lo que acepta la API se QUEDAN:
    // por eso el payload de abajo NO lleva la clave — si viajara como null, cada guardado borraría
    // lo que el cliente tuviera (c.22266). Lo vigila tests/scrum1783b-sin-selector-recargo.test.mjs.

    // SCRUM-574 (CONT-01): el switch va PRIMERO — es la pregunta que decide qué campos tienen
    // sentido debajo, así que preguntarla después sería pedir el dato y luego cambiarle el
    // formulario bajo los pies. En Holded vive arriba a la derecha, fuera de las pestañas; aquí
    // el modal no tiene pestañas, y «arriba del todo» es el sitio equivalente.
    switchForma = switchFormaJuridica({
      alCambiar: (lado) => switchFormaJuridica.aplicarLado(lado, {
        legalName: fieldLegalName.wrapper,
        taxId: fieldTaxId.wrapper,
        // SCRUM-576: el campo del lado PERSONA. La regla de qué se esconde no vive aquí — vive en
        // `switchFormaJuridica`, y este mapa sólo dice DÓNDE está cada campo en este formulario.
        companyId: selectorEmpresa.nodo,
      }),
    });
    body.appendChild(switchForma.nodo);

    // SCRUM-578 (c) · el aviso de identificador ya usado. Va ARRIBA del todo, antes de los
    // campos: si estuviera al final, en un móvil quedaría por debajo del pliegue justo cuando el
    // profesional ya ha terminado de escribir y va a guardar.
    //
    // Nace oculto (`hidden`) y sólo aparece cuando el servidor dice que hay coincidencia. Texto
    // con marcador, sin palabra de trabajo: es del fundador (regla 30) y es lo que el profesional
    // lee para decidir si está creando un duplicado.
    avisoDuplicado = createElement("div", "alert aviso-duplicado");
    avisoDuplicado.textContent = AVISO_DUPLICADO;
    avisoDuplicado.hidden = true;
    body.appendChild(avisoDuplicado);

    body.appendChild(fieldName.wrapper);
    body.appendChild(fieldPhone.wrapper);
    body.appendChild(fieldMovil.wrapper); // SCRUM-590 (CONT-19): justo debajo del fijo
    body.appendChild(fieldEmail.wrapper);
    body.appendChild(fieldLegalName.wrapper);
    body.appendChild(fieldTaxId.wrapper);
    // Va PEGADO a «Razón social» a propósito: son las dos formas de decir «la empresa de este
    // cliente», y el ticket existe porque una de ellas —el texto libre— no vale para agrupar.
    // Verlas juntas es lo que le enseña al profesional cuál es cuál.
    body.appendChild(selectorEmpresa.nodo);

    // SCRUM-578 (c) · se comprueba al SALIR del campo, no en cada tecla: preguntar por cada
    // pulsación haría una petición por letra y el aviso parpadearía mientras se escribe.
    // El prefijo dispara con `change` porque es un `<select>` y no se «sale» de él igual.
    fieldPhone.input.addEventListener("blur", comprobarDuplicados);
    fieldEmail.input.addEventListener("blur", comprobarDuplicados);
    fieldTaxId.input.addEventListener("blur", comprobarDuplicados);
    if (fieldPrefijo) fieldPrefijo.addEventListener("change", comprobarDuplicados);
    fieldMovil.input.addEventListener("blur", comprobarDuplicados); // SCRUM-2114
    if (fieldPrefijoMovil) fieldPrefijoMovil.addEventListener("change", comprobarDuplicados);
    // SCRUM-579: el bloque va tras los datos fiscales y antes del resto. El ORDEN de los cinco
    // entre si esta aprobado: Direccion · Poblacion · Codigo postal · Provincia · Pais.
    body.appendChild(fieldBillingAddress.wrapper);
    body.appendChild(fieldBillingCity.wrapper);
    body.appendChild(fieldBillingPostalCode.wrapper);
    body.appendChild(fieldBillingProvince.wrapper);
    body.appendChild(paisWrapper);
    body.appendChild(tipoWrapper);
    // SCRUM-588 (CONT-16): la referencia interna va JUSTO ENCIMA de «Notas», que es donde el
    // profesional la metía hasta hoy por no tener sitio propio.
    body.appendChild(fieldInternalRef.wrapper);
    // SCRUM-587: al lado de la referencia interna — los dos son datos del ACUERDO con ese
    // cliente, no de su identidad, y el profesional los rellena en el mismo momento.
    body.appendChild(fieldDtoPorDefecto.wrapper);
    body.appendChild(fieldNotes.wrapper);

    // J3: baja manual de WhatsApp (hasta WA-0b el "BAJA" entrante no se procesa solo)
    const waWrapper = document.createElement("label");
    waWrapper.style.cssText = "display:flex;align-items:center;gap:8px;margin-top:4px;cursor:pointer;font-size:13px;color:var(--muted)";
    fieldWaOptOut = document.createElement("input");
    fieldWaOptOut.type = "checkbox";
    fieldWaOptOut.name = "waOptOut";
    waWrapper.appendChild(fieldWaOptOut);
    waWrapper.appendChild(document.createTextNode("Baja de WhatsApp: no enviarle más mensajes (el cliente lo pidió)"));
    body.appendChild(waWrapper);

    modalForm.appendChild(body);

    const footer = createElement("div", "modal-footer");
    const cancelBtn = createElement("button", "btn btn-secondary", "Cancelar");
    cancelBtn.type = "button";
    cancelBtn.addEventListener("click", closeModal);

    modalSaveBtn = createElement("button", "btn btn-primary", "Guardar");
    modalSaveBtn.type = "submit";

    footer.appendChild(cancelBtn);
    footer.appendChild(modalSaveBtn);

    modalForm.appendChild(footer);
    modal.appendChild(modalForm);
    modalBackdrop.appendChild(modal);

    document.body.appendChild(modalBackdrop);

    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeModal();
    });

    modalForm.addEventListener("submit", onModalSubmit);
  }

  /**
   * SCRUM-579 (CONT-06) · QUÉ VIAJA DE CADA CAMPO DE LA DIRECCIÓN.
   *
   * 🔴 VACÍO VIAJA COMO `null`, NUNCA COMO `""`. Es la regla entera, y es lo que hace que el
   * dato sirva para algo:
   *
   *   null  → NO CONSTA. Nadie ha dicho dónde factura este cliente.
   *   texto → lo declaró el profesional.
   *   `""`  → un tercer estado que NO significa nada y que nadie ha declarado.
   *
   * Si se guardara `""`, un cliente sin dirección y otro con la dirección en blanco quedarían
   * indistinguibles para cualquier lectura útil —un `IS NOT NULL` diría que el segundo TIENE
   * dirección— y el dato dejaría de valer para lo que existe: saber a quién le falta el
   * domicilio antes de que `INVOICING_ES_ENABLED` se encienda y sea dato de factura.
   *
   * Y recorta: una dirección que son tres espacios es «no consta» con disfraz.
   *
   * PURA y extraíble para que la suite la EJECUTE: la regla no puede vivir sólo dentro del
   * `submit`, porque leer un `submit` no ejecuta nada.
   */
  function direccionParaPayload(valor) {
    const t = String(valor == null ? '' : valor).trim();
    return t === '' ? null : t;
  }

  /**
   * SCRUM-580 (CONT-07) · el texto del campo → lo que viaja al servidor.
   *
   * 🔴 «AUSENTE ≠ VACÍO»: sin etiquetas viaja `null`, nunca `[]` ni `""`. Si viajara `[]`, la
   * columna diría «este cliente tiene etiquetas» y el filtro se construiría sobre esa mentira.
   *
   * ⚠️ Esto NO es la regla: la regla vive en el SERVIDOR (`normalizarTags`), que es donde no se
   * puede esquivar. Aquí sólo se evita mandar ruido, y hacerlo en los dos lados es lo mismo que
   * ya hace `direccionParaPayload` justo arriba.
   */
  function tagsParaPayload(valor) {
    const partes = String(valor == null ? '' : valor)
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t !== '');
    return partes.length ? partes : null;
  }

  /**
   * SCRUM-576 (CONT-03) · DE DÓNDE SALEN LAS EMPRESAS DEL DESPLEGABLE.
   *
   * 🔴 SE PIDE LA LISTA, SIEMPRE. La primera versión leía `ultimoLote` —el lote que la vista de
   * Clientes ya tiene cargado— para ahorrarse la petición, y **el banco de vistas la tumbó en el
   * acto**: `ReferenceError: ultimoLote is not defined`. Ese identificador vive en el ámbito de
   * `renderCustomersView`, y este formulario NO está ahí dentro — es la superficie compartida que
   * SCRUM-591 sacó fuera para que un documento también pudiera abrirlo. Leerlo desde aquí no era
   * una optimización: era un fallo que reventaba el modal al abrirlo.
   *
   * Y pedirla, además de funcionar, es lo ÚNICO correcto en los dos caminos: desde la lista, el
   * lote podría llevar minutos ahí y no incluir una empresa creada después; desde un documento
   * (`window.altaClienteModal`, SCRUM-591) no hay lote ninguno. Un solo camino, sin ramas.
   *
   * NO se espera: `openModal` es síncrono y bloquearlo pondría una petición de red entre el clic
   * y el formulario. `refrescar` conserva lo que hubiera elegido mientras tanto, así que llegar
   * tarde no pisa nada. Si la petición falla, el desplegable se queda con «sin empresa» y el
   * resto del alta funciona igual: un campo opcional no puede tumbar un formulario.
   */
  function poblarEmpresas() {
    const excluir = editingCustomer ? editingCustomer.id : null;
    // Se vacía primero: si el modal se reabre para OTRO cliente, las opciones del anterior
    // seguirían colgadas hasta que llegara la respuesta.
    selectorEmpresa.refrescar([], excluir);
    getCustomers("")
      .then((lista) => { selectorEmpresa.refrescar(lista, excluir); })
      .catch(() => { /* el campo es opcional: sin lista se queda en «sin empresa» */ });
  }

  function openModal(mode, customer) {
    if (!modalBackdrop) {
      buildModal();
    } else if (!modalBackdrop.parentNode) {
      // SCRUM-777 · al cerrarse se descolgó del `body`. Se vuelve a colgar el MISMO nodo: sus
      // campos, su formulario y sus oyentes siguen cableados desde `buildModal`.
      document.body.appendChild(modalBackdrop);
    }

    ponerOyentesDelModal();

    editingCustomer = mode === "edit" ? customer : null;
    modalTitleEl.textContent = mode === "edit" ? "Editar cliente" : "Nuevo cliente";
    modalSaveBtn.textContent = mode === "edit" ? "Guardar cambios" : "Guardar";

    modalForm.reset();

    // SCRUM-578: el aviso se APAGA al abrir. Sin esto arrastraria el del cliente anterior y
    // acusaria de duplicado a uno que no lo es — el peor falso positivo posible.
    if (avisoDuplicado) avisoDuplicado.hidden = true;
    // SCRUM-756: y la caja del formulario, por el MISMO motivo. Un «Error guardando cliente» del
    // alta anterior recibiria al siguiente cliente como si acabara de fallar.
    if (modalAlertBox) {
      modalAlertBox.textContent = "";
      modalAlertBox.className = "alert";
      modalAlertBox.style.display = "none";
    }
    if (avisoNif) avisoNif.hidden = true; // SCRUM-575: no arrastrar el aviso del cliente anterior
    if (fieldPrefijo) fieldPrefijo.value = prefijosPais.ESPANA.prefijo;
    // SCRUM-590: el del móvil también. `modalForm.reset()` NO lo deja en España: el selector se
    // construye poniendo `value`, que no marca `selected` en ninguna opción, así que un reset lo
    // manda a la PRIMERA de la lista. Es el mismo motivo por el que la línea de arriba existe.
    if (fieldPrefijoMovil) fieldPrefijoMovil.value = prefijosPais.ESPANA.prefijo;
    // SCRUM-579: Espana por defecto EN EL FORMULARIO, nunca en la columna. La columna es
    // nullable y sin DEFAULT a proposito: un default habria declarado por el profesional que
    // sus clientes de siempre estan en Espana. Aqui es una comodidad del alta, y en edicion lo
    // sobrescribe lo guardado — incluido el vacio, que es «no consta».
    if (fieldBillingCountry) fieldBillingCountry.value = prefijosPais.ESPANA.iso;

    // SCRUM-574: `reset()` deja los dos radios sin marcar, que es exactamente el estado de un alta
    // nueva — nadie ha declarado nada todavía. En edición lo sobrescribe el bloque de abajo.
    switchForma.escribir(null);

    // SCRUM-576 (CONT-03) · las empresas que puede elegir. Se pueblan DESPUÉS del `reset()`, que
    // vacía el `select`, y ANTES de escribir el valor del cliente que se edita.
    poblarEmpresas();

    if (editingCustomer) {
      fieldName.input.value = editingCustomer.name || "";
      // SCRUM-578: lo guardado puede venir CON prefijo o sin el (filas viejas). Se reparte para
      // que el selector no mienta, y sin tocar la fila: (d) dice que no se migra nada.
      repartirTelefono(editingCustomer.phone || "");
      // SCRUM-590: sin esta línea, editar un cliente que TIENE móvil lo enseñaría vacío y el
      // guardado lo dejaría intacto —porque el vacío no viaja—, así que el profesional creería
      // haberlo borrado y no lo habría borrado. Peor que perderlo: mentir sobre él.
      repartirMovil(editingCustomer.mobile || "");
      fieldEmail.input.value = editingCustomer.email || "";
      fieldNotes.input.value = editingCustomer.notes || "";
      // SCRUM-588: si esto no estuviera, editar un cliente BORRARIA su referencia al guardar —
      // el campo saldria vacio y el payload mandaria null encima del dato bueno.
      fieldInternalRef.input.value = editingCustomer.internalRef || "";
      // SCRUM-587 · `?? ""` y NO `|| ""`: con `||`, un 0 % PACTADO se pintaria como campo vacio
      // y el profesional volveria a verlo sin declarar. `0` y `null` son distintos hasta aqui.
      fieldDtoPorDefecto.input.value = editingCustomer.dtoPorDefecto ?? "";
      fieldLegalName.input.value = editingCustomer.legalName || ""; // A20.4
      fieldTaxId.input.value = editingCustomer.taxId || "";
      selectorEmpresa.escribir(editingCustomer.companyId ?? null); // SCRUM-576
      fieldWaOptOut.checked = !!editingCustomer.waOptOut;
      fieldTipoDestinatario.value = editingCustomer.tipoDestinatario || ""; // SCRUM-69
      // SCRUM-574: la FORMA JURÍDICA sale de `contactKind` y de NADA MÁS. Nunca se deduce de
      // `tipoDestinatario` ni de si hay razón social — deducirla es el defecto que este ticket
      // cierra, y está prohibido expresamente (fundador, 24-ago-2026).
      // SCRUM-579: la dirección guardada manda, y el VACÍO se respeta. El `|| ""` es correcto
      // AQUÍ porque `null` y `""` se pintan igual en un input —no hay forma de pintar «no
      // consta» distinto de «vacío»—; lo que NO puede pasar es que el ENVÍO los confunda, y de
      // eso se encarga `direccionParaPayload`, que es donde la distinción sí es observable.
      // SCRUM-580 (CONT-07) · 🔴 EL QUINTO ESLABÓN, VISTO DESDE AQUÍ. Si el `select` del
      // servidor no trajera `tags`, esta línea pintaría el campo VACÍO sobre un cliente que SÍ
      // las tiene, el profesional las reescribiría y nadie se enteraría. Por eso el test relee
      // con `getCustomer` en vez de conformarse con «se guarda».
      fieldTags.input.value = (Array.isArray(editingCustomer.tags) ? editingCustomer.tags : []).join(", ");
      fieldBillingAddress.input.value = editingCustomer.billingAddress || "";
      fieldBillingCity.input.value = editingCustomer.billingCity || "";
      fieldBillingPostalCode.input.value = editingCustomer.billingPostalCode || "";
      fieldBillingProvince.input.value = editingCustomer.billingProvince || "";
      fieldBillingCountry.value = editingCustomer.billingCountry || "";
      switchForma.escribir(editingCustomer.contactKind);
    }

    // Se aplica DESPUÉS de rellenar los campos, no antes: la regla mira si «razón social» tiene
    // algo escrito para no esconder un dato, y antes de rellenar todavía está vacío.
    switchFormaJuridica.aplicarLado(switchForma.leer(), {
      legalName: fieldLegalName.wrapper,
      taxId: fieldTaxId.wrapper,
      companyId: selectorEmpresa.nodo, // SCRUM-576
    });

    modalBackdrop.style.display = "flex";
    fieldName.input.focus();
  }

  function closeModal() {
    if (modalBackdrop) {
      modalBackdrop.style.display = "none";
      // 🔴 SCRUM-777 · Y SE DESCUELGA DEL BODY, que es lo que faltaba.
      //
      // Esconderlo dejaba el nodo colgado del `body` para siempre, y eso tiene DOS víctimas
      // medidas —ninguna avisa, ninguna da error—:
      //   ① el atajo «N»: `sePuedeDisparar` miraba la PRESENCIA de un `.modal-overlay`, así que
      //      abrir y cerrar una ficha mataba la tecla en TODAS las pantallas hasta recargar.
      //   ② el botón flotante de ayuda: `styles.css:2552` dice
      //      `body:has(.modal-overlay) #tut-help-btn { display:none !important }`, y `:has()` es
      //      ESTRUCTURAL — mira si el nodo existe, no si se ve. Medido en Edge: con el residuo,
      //      el «?» computa `display:none` y una caja de 0×0; al borrarlo, vuelve.
      //
      // La pieza se arregló también (mira VISIBILIDAD, no presencia), y eso cierra ①. Pero ② NO
      // pasa por la pieza: es CSS. Por eso hacían falta las dos cosas, y está medido, no supuesto.
      //
      // ⚠️ SE DESCUELGA, NO SE DESTRUYE. `openModal` reutiliza este mismo nodo (`if
      // (!modalBackdrop) buildModal()`), con sus campos y sus oyentes ya cableados; volver a
      // construirlo en cada apertura sería otro ciclo de vida y no es lo que este ticket arregla.
      // `remove()` sólo lo separa del árbol: al reengancharlo sigue siendo el mismo nodo.
      if (typeof modalBackdrop.remove === "function") modalBackdrop.remove();
    }
    quitarOyentesDelModal();
    editingCustomer = null;
  }

  // ═══ SCRUM-2034 · ESCAPE Y EL CAMBIO DE DIRECCIÓN CIERRAN EL MODAL ═══════════════════════════
  //
  // El modal cuelga del `body`, fuera del hueco donde el router pinta cada pantalla: al cambiar el
  // `#…` nadie lo quitaba y se quedaba ENCIMA de la pantalla nueva, con los clics. Y Escape no
  // hacía nada. Los dos cierran por `closeModal` y por nada más: el atajo «N» y el botón de ayuda
  // dependen de que el nodo se DESCUELGUE (SCRUM-777, arriba), no de otro mecanismo.
  //
  // Se ponen al abrir y se quitan al cerrar, con una marca: abrir dos veces seguidas no deja dos,
  // y con el modal cerrado no queda ningún oyente colgado de `document` ni de `window`.
  // Lo comprueba `tests/scrum2034-el-modal-de-cliente-se-cierra.test.mjs`.
  let oyentesDelModalPuestos = false;
  const modalAbierto = () => !!(modalBackdrop && modalBackdrop.parentNode);

  function onTeclaDelModal(e) {
    if (e && e.key === "Escape" && modalAbierto()) closeModal();
  }

  function onCambioDeDireccion() {
    if (modalAbierto()) closeModal();
  }

  function ponerOyentesDelModal() {
    if (!oyentesDelModalPuestos) {
      document.addEventListener("keydown", onTeclaDelModal);
      window.addEventListener("hashchange", onCambioDeDireccion);
      oyentesDelModalPuestos = true;
    }
  }

  function quitarOyentesDelModal() {
    if (oyentesDelModalPuestos) {
      document.removeEventListener("keydown", onTeclaDelModal);
      window.removeEventListener("hashchange", onCambioDeDireccion);
      oyentesDelModalPuestos = false;
    }
  }

  // ═══ 🔴 SCRUM-1199 · QUÉ SE LE DICE CUANDO EL GUARDADO FALLA ═══════════════════════════════
  //
  // Textos FIRMADOS (SCRUM-1199, comentario 17321): no se retocan de paso, se vuelven a firmar.
  // Sustituyen a «Error guardando cliente: API 400: validation_error», un código en crudo.
  //
  // · Se decide por CÓDIGO y por CAMPO (`details[].path` + `code`), nunca por el texto.
  // · «Le faltan cifras» sólo con `too_small`: es verdad porque `phone`/`mobile` son
  //   `z.string().min(5)` y la longitud es su único modo de fallo. Si el esquema valida otra cosa
  //   algún día, ese error cae en el genérico y el literal hay que volver a firmarlo.
  // · El genérico es un SUELO: sólo sustituye al mensaje compuesto en crudo. Si el servidor mandó
  //   un `message` humano (o `apiRequest` ya lo resolvió, `handled`), ese mensaje GANA y se pinta
  //   como antes.
  const AVISO_TELEFONO_CORTO = "Revisa el teléfono: le faltan cifras.";
  const AVISO_MOVIL_CORTO = "Revisa el móvil: le faltan cifras.";
  const AVISO_EMAIL_INVALIDO = "Revisa el email: no parece una dirección válida.";
  const AVISO_ERROR_GENERICO = "No se ha podido guardar el cliente. Revisa los datos e inténtalo de nuevo.";

  // 🔴 SCRUM-1239 · CUANDO LO QUE FALLA NO SON LOS DATOS. Los tres textos que siguen, APROBADOS por
  // el orquestador por delegación del fundador el 28-sep-2026 (SCRUM-1239 comentario 17386). Van
  // tal cual. «Revisa los datos» era falso aquí: los datos estaban bien y lo que se cayó fue la
  // conexión o el servidor. En ninguno se sabe si el cliente se guardó —`fetch` puede rechazar
  // después de que llegara el POST—, por eso los tres mandan a mirar la lista antes de repetirlo:
  // afirmar «no se guardó» fabricaría duplicados (SCRUM-1126, SCRUM-1137).
  // Dependen de que `api.js` siga separando `sinRed` de `incierto`; si deja de hacerlo, vuelven a firma.
  const AVISO_SIN_CONEXION = "Sin conexión. Vuelve a intentarlo cuando tengas cobertura, y mira la lista antes de crearlo otra vez.";
  const AVISO_SIN_CONFIRMAR = "Se cortó la conexión y no sabemos si el cliente se ha guardado. Mira la lista antes de crearlo otra vez.";
  const AVISO_FALLO_SERVIDOR = "No hemos podido completar el guardado. Inténtalo de nuevo en un rato, y mira la lista antes de crearlo otra vez.";

  function avisoDeGuardadoFallido(err) {
    const datos = (err && err.data) || null;
    if (err && (err.handled || (datos && datos.message))) return "Error guardando cliente: " + err.message;
    // SCRUM-1239 · por la MARCA que pone `api.js`, nunca por el texto del error.
    if (err && err.sinRed) return AVISO_SIN_CONEXION;
    if (err && err.incierto) return AVISO_SIN_CONFIRMAR;
    if (err && Number(err.status) >= 500) return AVISO_FALLO_SERVIDOR;
    if (err && err.code === "validation_error" && datos && Array.isArray(datos.details)) {
      const primero = datos.details[0] || {};
      const campo = Array.isArray(primero.path) ? primero.path[0] : null;
      if (campo === "phone" && primero.code === "too_small") return AVISO_TELEFONO_CORTO;
      if (campo === "mobile" && primero.code === "too_small") return AVISO_MOVIL_CORTO;
      if (campo === "email" && primero.code === "invalid_format") return AVISO_EMAIL_INVALIDO;
    }
    return AVISO_ERROR_GENERICO;
  }

  async function onModalSubmit(ev) {
    ev.preventDefault();
    avisarDelFormulario(null, "");

    let creado = null;
    const payload = {
      name: fieldName.input.value.trim(),
      // 🔴 SCRUM-1161 · el fijo y el email, por la MISMA regla que el móvil de abajo: vacío NO
      // viaja. Mandaban `""`, y el esquema lo rechaza (el email por formato, el fijo por `min(5)`):
      // un cliente sin email —el caso normal del oficio— salía con «API 400: validation_error».
      phone: telefonoCompleto() || undefined,
      // ═══ 🔴 SCRUM-590 (CONT-19) · EL MÓVIL SÓLO VIAJA SI HAY MÓVIL ═══════════════════════
      //
      // MEDIDO ejecutando `customerCreateSchema`, no deducido:
      //   mobile: "…"        ACEPTA
      //   mobile: ""         RECHAZA · «Too small: expected string to have >=5 characters»
      //   mobile: null       RECHAZA · «expected string, received null»
      //   (ausente)          ACEPTA
      //
      // O sea: mandar el vacío —en cualquiera de sus dos formas— haría que **guardar un cliente
      // sin móvil devolviera un 400**. El campo es opcional, y un campo opcional que rompe el
      // guardado del cliente entero se ha vuelto obligatorio de rebote. Por eso se OMITE.
      //
      // ⚠️ Y la consecuencia, dicha en vez de descubierta: borrar el móvil de un cliente que lo
      // tiene NO lo borra (ausente = «no toques este campo»). Es la misma limitación que ya
      // tienen `phone` y `email` (que desde SCRUM-1161 también se omiten vacíos): se hereda, no
      // se estrena, y se cierra el día que Zod acepte `null` en los tres a la vez.
      //
      // 🔴 `|| undefined` Y NO UN SPREAD CONDICIONAL, y lo decidió un guard: `JSON.stringify`
      // BORRA las claves cuyo valor es `undefined`, así que en el cable pasa exactamente lo
      // mismo —la clave no viaja— pero aquí queda ESCRITA. Con el spread, el censo de SCRUM-692
      // no veía `mobile` en este formulario y lo declaraba «editable sólo en la ficha 360»: una
      // asimetría que no existe. Un payload que un censo no puede leer es un payload que nadie
      // puede vigilar.
      // 🔴 Y LA LECTURA VA INLINE (`movilCompleto()`), no por una variable de arriba: el censo de
      // SCRUM-692 comprueba que TODA clave del payload salga de un control del formulario, y con
      // `const movil = …` sólo veía `movil || undefined` — una expresión que no toca ningún
      // control. Su veredicto era «el modal envía campos que NO MUESTRA», que es exactamente la
      // acusación que ese guard existe para hacer, y aquí habría sido falsa.
      mobile: movilCompleto() || undefined,
      email: fieldEmail.input.value.trim() || undefined, // SCRUM-1161, ver `phone`
      notes: fieldNotes.input.value.trim(),
      legalName: fieldLegalName.input.value.trim() || null, // A20.4
      taxId: fieldTaxId.input.value.trim() || null,
      // SCRUM-576 (CONT-03): «sin empresa» viaja como `null`, nunca como `""` ni como `0`. Es la
      // misma regla de «ausente ≠ vacío» que SCRUM-588 dejó escrita dos campos más abajo.
      companyId: selectorEmpresa.leer(),
      // SCRUM-588: «ausente ≠ vacio». Lo vacio viaja como null, NUNCA como cadena vacia: una
      // cadena vacia diria «tiene referencia, y es nada», que no es lo mismo que no tenerla.
      internalRef: fieldInternalRef.input.value.trim() || null,
      // 🔴 SCRUM-587 · «ausente ≠ 0», y aquí se decide. Vacío viaja como `null` («no hay descuento
      // pactado»); un `0` tecleado viaja como `0` («se pactó un 0 %»), que es un dato legítimo y
      // distinto. Un `|| null` los colapsaría en la última línea del ticket que existe para
      // distinguirlos, y un `Number("")` daría `0` — que es la misma mentira por el otro lado.
      dtoPorDefecto: fieldDtoPorDefecto.input.value.trim() === ""
        ? null
        : Number(fieldDtoPorDefecto.input.value),
      // SCRUM-574: forma jurídica. `null` = nadie la ha declarado, y viaja como null hasta la BD:
      // NO se cae a un lado por defecto, que sería declarar por el profesional.
      contactKind: switchForma.leer(),
      waOptOut: !!(fieldWaOptOut && fieldWaOptOut.checked), // J3
      tipoDestinatario: fieldTipoDestinatario.value || null, // SCRUM-69
      // SCRUM-1783b: `recargoEquivalencia` NO va aquí, a propósito: la ficha ya no lo muestra, y
      // un formulario sólo envía lo que muestra (SCRUM-692). Ausente = no se toca el dato guardado.
      // SCRUM-579 (CONT-06): la dirección de FACTURACIÓN. La regla vive en
      // `direccionParaPayload`, que la suite ejecuta: vacío → `null`, nunca `""`.
      // SCRUM-580 (CONT-07): «ausente ≠ vacío». Sin etiquetas viaja `null`, nunca `[]` ni `""`.
      // La regla de verdad vive en el SERVIDOR (`normalizarTags`), que es donde no se puede
      // esquivar; esto es la mitad del navegador y hace lo mismo para no mandar ruido.
      tags: tagsParaPayload(fieldTags.input.value),
      billingAddress: direccionParaPayload(fieldBillingAddress.input.value),
      billingCity: direccionParaPayload(fieldBillingCity.input.value),
      billingPostalCode: direccionParaPayload(fieldBillingPostalCode.input.value),
      billingProvince: direccionParaPayload(fieldBillingProvince.input.value),
      // El país pasa por la MISMA regla: «—» (la opción vacía) vale `""` y tiene que llegar como
      // `null`, o volver a «no consta» sería imposible una vez elegido un país.
      billingCountry: direccionParaPayload(fieldBillingCountry.value),
    };

    if (!payload.name) {
      avisarDelFormulario("error", "El nombre es obligatorio.");
      fieldName.input.focus();
      return;
    }

    try {
      modalSaveBtn.disabled = true;
      if (editingCustomer) {
        await updateCustomer(editingCustomer.id, payload);
        avisarDelFormulario("success", "Cliente actualizado correctamente.");
      } else {
        // SCRUM-591 · se GUARDA lo que devuelve el servidor: el alta desde un documento
        // necesita el `id` para dejarlo seleccionado, y no se lo puede inventar.
        creado = await createCustomer(payload);
        avisarDelFormulario("success", "Cliente creado correctamente.");
      }
      closeModal();
      await trasGuardar();
      // SCRUM-591 · y si quien abrió esperaba el cliente —el selector de un documento—, se le
      // entrega AQUÍ: después de que el servidor lo haya confirmado, nunca antes. Es de UN
      // SOLO USO: se limpia, para que el siguiente alta normal no dispare al anterior.
      if (creado && alGuardarUnaVez) { const cb = alGuardarUnaVez; alGuardarUnaVez = null; cb(creado); }
    } catch (err) {
      avisarDelFormulario("error", avisoDeGuardadoFallido(err));
    } finally {
      modalSaveBtn.disabled = false;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // LA SUPERFICIE: un solo nombre en `window`, y las dos entradas al MISMO formulario.
  // ═══════════════════════════════════════════════════════════════════════════════════════
  window.altaClienteModal = {
    /** La vista de Clientes le presta su caja de avisos y su recarga de tabla. */
    configurar: function (opciones) {
      if (opciones && opciones.avisar) avisar = opciones.avisar;
      if (opciones && opciones.trasGuardar) trasGuardar = opciones.trasGuardar;
    },

    /**
     * La entrada de siempre: los dos botones de la tabla de Clientes.
     *
     * SCRUM-756 · marca que avisa LA VISTA, porque su caja SÍ está delante. Lo que funcionaba
     * sigue funcionando igual: el aviso se pinta donde el profesional lleva viéndolo siempre.
     */
    abrir: function (mode, customer) {
      avisarEnLaVista = true;
      return openModal(mode, customer);
    },

    /**
     * SCRUM-591 · la entrada NUEVA: alta desde el selector de un documento.
     *
     * Abre EL MISMO formulario —con su switch Empresa/Persona (CONT-01), su validación de NIF
     * (CONT-02) y su aviso de duplicado (CONT-05)— y entrega el cliente creado a quien lo pidió,
     * para que lo deje seleccionado sin recargar la página.
     *
     * @param {{nombre?: string, alGuardar?: (cliente: any) => void}} opciones
     */
    abrirNuevo: function (opciones) {
      const o = opciones || {};
      alGuardarUnaVez = typeof o.alGuardar === 'function' ? o.alGuardar : null;
      // 🔴 SCRUM-756 · el documento NO presta caja, así que el formulario usa la SUYA. Y se pone
      // en cada apertura, no una vez: si se dejara al valor que quedó de la vez anterior, abrir
      // desde el documento DESPUÉS de haber abierto desde Clientes seguiría avisando en la caja
      // de Clientes — que es el defecto entero, sólo que más difícil de ver.
      avisarEnLaVista = false;
      openModal('create', null);
      // El prellenado va DESPUÉS de abrir: `openModal` hace `reset()` y lo borraría.
      if (o.nombre && fieldName && fieldName.input) {
        fieldName.input.value = o.nombre;
        fieldName.input.focus();
      }
    },

    cerrar: function () { alGuardarUnaVez = null; closeModal(); },
  };
})();
