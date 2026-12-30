// public/dashboard/js/quotesListView.js

// SCRUM-1273 · los presupuestos archivados. Cada texto lleva su firma en su línea (T9).
const TEXTOS_ARCHIVADOS = {
  opcion: 'Archivados', // APROBADO por el orquestador, SCRUM-1273 comentario 19605 (T9)
  vacio: 'No tienes presupuestos archivados.', // APROBADO por el orquestador, SCRUM-1273 comentario 19605 (T9)
};
const VALOR_ARCHIVADOS = "archivados";

// SCRUM-2156 · lo que se dice cuando el filtro no encuentra nada. Ningún texto nuevo: los dos primeros son
// los de Facturas (`invoicesView.js`) y el botón, el de Gastos (`expensesView.js`).
const TEXTOS_SIN_RESULTADOS = {
  titulo: 'Nada con estos filtros',
  ayuda: 'Prueba con otra búsqueda o limpia los filtros.',
  quitar: 'Quitar los filtros',
};

function renderQuotesListView(container) {
  container.innerHTML = "";

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-595 (DOC-05) · LAS ETIQUETAS DEL DOCUMENTO
  //
  // 🔴 SE CONSUME LA PIEZA DE CONT-07, NO SE ESCRIBE UNA SEGUNDA. `filtroClientes.js` se llama
  // así por el ticket que lo estrenó, pero `filtrarPorEtiqueta`, `etiquetasUsadas` y `tagsDe`
  // no saben qué es un cliente: leen `.tags` de un objeto. Mover esas piezas a un fichero con
  // mejor nombre es la generalización que el fundador aplazó a propósito (ver
  // `docs/master/SCRUM-595.md`); lo que NO se hace mientras tanto es copiarlas, porque dos
  // filtros de etiquetas divergen y el documento y el cliente acabarían decidiendo distinto.
  //
  // Sin fallback a propósito: `index.html` carga esta pieza ANTES que esta vista, y eso lo
  // vigila un test. Degradar en silencio escondería una pantalla rota en vez de enseñarla.
  // ═══════════════════════════════════════════════════════════════════════════════════════
  const FC = window.filtroClientes;
  let etiquetaActiva = null;
  let loteActual = [];

  // SCRUM-432 (B1 · incremento 3): `Historial · Plantillas`. La tira va ANTES de la tarjeta, que es
  // donde el diseño la coloca: pertenece a Presupuestos, no al historial.
  renderPestanasPresupuestos(container, "quotes-list");

  const card = document.createElement("div");
  card.className = "data-card";
  card.setAttribute("data-lista", "presupuestos"); // SCRUM-1762p · de aquí cuelga su aspecto en styles.css
  container.appendChild(card);

  // ── Cabecera: título + conteo + acciones ────────────────────
  const header = document.createElement("div");
  header.className = "data-card-header";
  card.appendChild(header);

  const left = document.createElement("div");
  const title = document.createElement("h2");
  title.textContent = "Historial de presupuestos";

  const subtitle = document.createElement("p");
  subtitle.id = "quotes-count";
  subtitle.textContent = "Cargando…";

  left.appendChild(title);
  left.appendChild(subtitle);
  header.appendChild(left);

  const headerActions = document.createElement("div");
  headerActions.className = "quotes-lista-acciones";

  const exportQBtn = document.createElement("a");
  exportQBtn.href = "/admin/exports/quotes.csv";
  exportQBtn.className = "btn-secondary btn-sm con-icono con-icono--descargar";
  exportQBtn.textContent = "CSV";
  exportQBtn.title = "Exportar presupuestos a CSV";

  const createBtn = document.createElement("button");
  createBtn.className = "btn-primary";
  // SCRUM-599 · rótulo APROBADO y la tecla al final. El texto sale de la pieza, no se escribe
  // aquí: si se escribiera, cambiar el copy sería tocar tres ficheros y el tercero se quedaría.
  createBtn.textContent = "Nuevo presupuesto";
  if (window.atajoNuevo) {
    window.atajoNuevo.etiquetar(createBtn, "quotes-list");
    // Y el MISMO destino que el botón, para que la «N» no pueda abrir otra cosa que el botón.
    window.atajoNuevo.registrar("quotes-list", () => createBtn.click());
  }

  headerActions.appendChild(exportQBtn);
  headerActions.appendChild(createBtn);
  header.appendChild(headerActions);

  // ── Toolbar: búsqueda + filtros ─────────────────────────────
  const toolbar = document.createElement("div");
  toolbar.className = "data-card-toolbar";
  card.appendChild(toolbar);

  const searchInput = document.createElement("input");
  searchInput.type = "text";
  searchInput.className = "input quotes-lista-buscar";
  searchInput.placeholder = "Buscar por cliente, ID o teléfono…";

  const statusSel = document.createElement("select");
  statusSel.className = "input";
  statusSel.innerHTML = `
    <option value="all">Todos los estados</option>
    <option value="pending_approval">Pendiente de aprobación</option>
    <option value="draft">Borrador</option>
    <option value="sent">Enviado</option>
    <option value="accepted">Aceptado</option>
    <option value="rejected">Rechazado</option>
    <option value="expired">Caducado</option>
  `;
  // SCRUM-1273 · «Archivados» no es un estado: es la otra mitad de la lista. Se pide al servidor
  // con `?archivados=1` y no con `status`, y por eso su valor no es el de ningún estado.
  const opcionArchivados = document.createElement("option");
  opcionArchivados.value = VALOR_ARCHIVADOS;
  opcionArchivados.textContent = TEXTOS_ARCHIVADOS.opcion;
  statusSel.appendChild(opcionArchivados);

  const qFromInput = document.createElement("input");
  qFromInput.type = "date";
  qFromInput.className = "input";
  qFromInput.title = "Desde";

  const qToInput = document.createElement("input");
  qToInput.type = "date";
  qToInput.className = "input";
  qToInput.title = "Hasta";

  // SCRUM-595 · el filtro por etiqueta. Las opciones salen de las etiquetas que ESTOS
  // presupuestos ya usan —del lote que el servidor acotó por tenencia (regla 2)—, nunca de otro
  // merchant, y se recalculan en cada carga.
  //
  // ✅ MICROCOPY: `sinFiltro` es el MISMO literal aprobado de CONT-07, reutilizado sin cambiar
  // ni un carácter. No es una ranura nueva: es la misma palabra para la misma cosa. El texto
  // vive en la pieza, no aquí — repetirlo lo dejaría derivar sin que nada chille (regla 30).
  const etiquetaSel = document.createElement("select");
  etiquetaSel.className = "input";
  etiquetaSel.addEventListener("change", () => {
    etiquetaActiva = etiquetaSel.value || null;
    pintar();
  });

  toolbar.appendChild(searchInput);
  toolbar.appendChild(statusSel);
  toolbar.appendChild(etiquetaSel);
  toolbar.appendChild(qFromInput);
  toolbar.appendChild(qToInput);

  // ── Tabla (edge-to-edge dentro de la misma card) ────────────
  const tableScroll = document.createElement("div");
  tableScroll.className = "table-scroll";
  card.appendChild(tableScroll);

  const table = document.createElement("table");
  table.className = "table table--cards-mobile"; // A18.1: cards en móvil (AB4)
  tableScroll.appendChild(table);

  const thead = document.createElement("thead");
  thead.innerHTML = `
    <tr>
      <th>ID</th>
      <th>Cliente</th>
      <th>Fecha</th>
      <th class="quotes-lista-importe">Importe</th>
      <th>Estado</th>
      <th class="col-hide-mobile">Método</th>
      <th class="col-hide-mobile">${FC.TEXTOS_ETIQUETAS.columna}</th>
      <th>Acciones</th>
    </tr>
  `;
  table.appendChild(thead);
  // SCRUM-1762as · cómo se cobró no le llega al operario: sin el dato, la columna no se pinta.
  const conMetodo = window.appUserRole == null || window.appUserRole === "admin";
  if (!conMetodo) thead.querySelectorAll("th")[5].remove();

  const tbody = document.createElement("tbody");
  table.appendChild(tbody);

  // Banner solo para errores (el conteo vive en la cabecera). SCRUM-1762p · dentro de la tarjeta y encima de la tabla:
  // debajo de ella, con 200 filas o en el móvil, no se veía.
  const statusBox = document.createElement("div");
  statusBox.className = "alert error";
  statusBox.setAttribute("role", "alert");
  statusBox.hidden = true;
  card.insertBefore(statusBox, tableScroll);

  function setError(msg) {
    statusBox.textContent = msg;
    statusBox.hidden = !msg;
  }

  function setCount(text) {
    subtitle.textContent = text;
  }

  function formatDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    return d.toLocaleString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  // P-A66-3: delega en el formateador es-ES compartido (api.js)
  function formatMoney(amount, currency) {
    return fmtMoneyEs(amount, currency || (window.appLocale && window.appLocale.currency) || "EUR");
  }

  // SCRUM-820 · ESTO TRADUCÍA DOS ESTADOS Y DEJABA CAER LOS OTROS CUATRO a `st.toUpperCase()`,
  // así que la lista enseñaba DRAFT, SENT, ACCEPTED y REJECTED a un profesional español —12 de 12
  // filas— mientras Inicio decía «Aceptado» del mismo presupuesto. Medido con las dos pantallas
  // pintadas: discrepaban los SEIS estados.
  //
  // Ya no decide nada aquí: lee de `quoteStatusMeta` (api.js), que es la única copia y la que
  // leen también Inicio y la ficha del cliente. El `else` que volcaba el identificador se va con
  // ella — lo desconocido lo resuelve la pieza, y no cada pantalla a su manera.
  function buildStatusPill(status) {
    const meta = window.quoteStatusMeta(status);
    const pill = document.createElement("span");
    pill.className = "status-pill " + meta.pillClass;
    pill.textContent = meta.label;
    return pill;
  }

  function renderRows(list) {
    tbody.innerHTML = "";

    if (!list || list.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      // 🔴 SCRUM-595 · SALE DE LA CABECERA, no de un número escrito a mano. Aquí había un 7 y
      // este ticket mete una columna: un vacío descuadrado no lo ve ninguna tanda, y es
      // exactamente el defecto que SCRUM-584 tuvo que arreglar en la lista de clientes.
      td.colSpan = numeroDeColumnas();
      // SCRUM-2156 · con un filtro puesto, el vacío es del FILTRO: no se invita a crear «el primero» a
      // quien ya tiene. Va antes que «Archivados», que con una búsqueda encima tampoco es «no tienes».
      if (hayBusquedaOFechas() || (currentStatus !== "all" && currentStatus !== VALOR_ARCHIVADOS)) {
        if (cuentaConPresupuestos !== false) {
          pintarSinResultados(td);
          tr.appendChild(td);
          tbody.appendChild(tr);
          return;
        }
      }
      // SCRUM-1273 · sin archivados no se invita a crear el primero: se dice lo que hay.
      if (currentStatus === VALOR_ARCHIVADOS) {
        const vacio = document.createElement("div");
        vacio.className = "empty-state";
        const tituloVacio = document.createElement("div");
        tituloVacio.className = "empty-state-title";
        tituloVacio.textContent = TEXTOS_ARCHIVADOS.vacio;
        vacio.appendChild(tituloVacio);
        td.appendChild(vacio);
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
      }
      const L = window.appLocale || {};
      td.innerHTML =
        '<div class="empty-state"><div class="empty-state-icon con-icono con-icono--presupuesto"></div>' +
        '<div class="empty-state-title">Envía tu primer ' + (L.quoteVerb || "presupuesto") + ' y consigue más trabajos</div>' +
        '<div class="empty-state-desc">La mayoría de clientes responden en menos de 2 horas cuando lo reciben por WhatsApp. Crea uno en 30 segundos.</div>' +
        '<button id="quotes-empty-cta" class="btn-primary btn-sm">Crear mi primer ' + (L.quoteVerb || "presupuesto") + '</button></div>';
      tr.appendChild(td);
      tbody.appendChild(tr);
      const cta = td.querySelector("#quotes-empty-cta");
      if (cta) cta.addEventListener("click", () => {
        if (typeof openQuickQuoteModal === "function") openQuickQuoteModal();
      });
      return;
    }

    list.forEach((q) => {
      const tr = document.createElement("tr");
      tr.className = "quotes-fila";

      // A1.2: número por merchant (q.number); el id global ya no se muestra
      const tdId = document.createElement("td");
      tdId.className = "cell-id";
      tdId.innerHTML = `#${q.number ?? q.id}${q.internalNotes ? ' <span class="quotes-fila-nota con-icono con-icono--nota" role="img" title="Tiene notas internas"></span>' : ""}`;

      const tdClient = document.createElement("td");
      tdClient.className = "cell-client";
      // SCRUM-1762p · el nombre va en su pieza para poder cortarlo a dos renglones; entero, en `title` y en la ficha.
      const nombre = document.createElement("span");
      nombre.className = "quotes-fila-cliente";
      nombre.textContent = nombre.title =
        q.customerName || (q.customerPhone ? `(${q.customerPhone})` : "Cliente sin nombre");
      tdClient.appendChild(nombre);

      const tdDate = document.createElement("td");
      tdDate.className = "cell-date";
      tdDate.textContent = formatDate(q.createdAt);

      const tdAmount = document.createElement("td");
      tdAmount.className = "amount cell-amount";
      tdAmount.textContent = formatMoney(q.totalAmount, q.currency);

      const tdStatus = document.createElement("td");
      tdStatus.className = "cell-status";
      tdStatus.appendChild(buildStatusPill(q.status));

      // SCRUM-986 · el estado de WhatsApp de la fila enviada (Enviado / Entregado / Leído / No
      // entregado), con el MISMO chip del detalle: no se reescribe ni un rótulo. Una fila sin
      // envío (`waDelivery` null) no pinta nada. `tr.has-wa` sólo recompone la tarjeta en móvil.
      const chipWa = window.waDeliveryChip ? window.waDeliveryChip(q.waDelivery, { sinFecha: true }) : "";
      if (chipWa) {
        const cajaWa = document.createElement("div");
        cajaWa.className = "status-wa";
        cajaWa.innerHTML = chipWa;
        tdStatus.appendChild(cajaWa);
        tr.classList.add("has-wa");
      }

      const tdMethod = document.createElement("td");
      tdMethod.className = "col-hide-mobile";
      tdMethod.textContent =
        q.method === "bank" ? "Pay-by-bank" : q.method === "card" ? "Tarjeta" : "—";

      // SCRUM-595 · las etiquetas, con `.badge .badge-slate` — el componente que YA existe en el
      // inventario (AB3). Cero tokens nuevos y cero estilo inventado. Con `textContent` por
      // etiqueta y no concatenando markup: la escribe el profesional, y meterla en un
      // `innerHTML` sería una inyección con su nombre.
      const tdTags = document.createElement("td");
      tdTags.className = "col-hide-mobile";
      const susTags = FC.tagsDe(q);
      const cajaDeEtiquetas = () => {
        const caja = document.createElement("div");
        caja.className = "quotes-fila-etiquetas";
        susTags.forEach((t) => {
          const chip = document.createElement("span");
          chip.className = "badge badge-slate";
          chip.textContent = t;
          caja.appendChild(chip);
        });
        return caja;
      };
      if (susTags.length > 0) {
        tdTags.appendChild(cajaDeEtiquetas());
        tdTags.title = susTags.join(", ");
      }

      // SCRUM-1762p · donde la tabla no tiene sitio para las columnas «Método» y «Etiquetas», lo mismo va bajo el
      // cliente. Las dos formas salen de los mismos datos y la hoja enseña UNA (como `.solo-tabla`/`.solo-card`).
      if (susTags.length > 0 || q.method === "bank" || q.method === "card") {
        const extra = cajaDeEtiquetas();
        extra.classList.add("quotes-fila-extra");
        if (q.method === "bank" || q.method === "card") {
          const metodo = document.createElement("span");
          metodo.textContent = tdMethod.textContent;
          extra.appendChild(metodo);
        }
        tdClient.appendChild(extra);
      }

      const tdActions = document.createElement("td");
      tdActions.className = "cell-actions";
      const tdActionsDiv = document.createElement("div");
      tdActionsDiv.className = "quotes-fila-acciones";

      // 🔴 SCRUM-832 · ESTO PINTABA LA FICHA A MANO, saltándose el router: cogía el título y el
      // contenedor por su id y llamaba a `renderQuoteDetailView` directo. Sin router no hay hash,
      // sin hash no hay historial, y sin historial el ATRÁS no vuelve.
      //
      // Era la ÚNICA de las cinco listas que lo hacía — las otras cuatro ya usaban `renderAppView`.
      // Pero medido en navegador, el atrás fallaba en las CINCO: el defecto de fondo estaba en el
      // router, que no sabía apilar fichas. Eso se arregla en `app.js`; esto es la otra mitad, y
      // sin ella Presupuestos seguiría sin dejar rastro por mucho que el router aprendiera.
      const openDetail = () => {
        window.renderAppView("quotes-detail", { quoteId: q.id });
      };

      const btnView = document.createElement("button");
      btnView.textContent = "Ver detalle";
      btnView.className = "btn-secondary btn-sm";
      btnView.addEventListener("click", (e) => { e.stopPropagation(); openDetail(); });
      tdActionsDiv.appendChild(btnView);

      // ENT-2: aprobar (admins, pendientes)
      if (String(q.status).toLowerCase() === "pending_approval" && (window.appUserRole || "admin") === "admin") {
        const btnApprove = document.createElement("button");
        btnApprove.textContent = "✓ Aprobar";
        btnApprove.className = "btn-primary btn-sm";
        btnApprove.addEventListener("click", async (e) => {
          e.stopPropagation();
          btnApprove.disabled = true;
          btnApprove.textContent = "Aprobando…";
          try {
            await apiRequest(`/admin/quotes/${q.id}/approve`, { method: "POST" });
            loadQuotes();
          } catch (err) {
            btnApprove.disabled = false;
            btnApprove.textContent = "✓ Aprobar";
            setError(fraseDelPais('No se pudo aprobar el presupuesto.', 'No se pudo aprobar la cotización.')); // APROBADO por el orquestador por delegación del fundador el 30-dic-2026 (SCRUM-1762 comentario 25439), 4
          }
        });
        tdActionsDiv.appendChild(btnApprove);
      }

      tdActions.appendChild(tdActionsDiv);

      // Fila clicable → detalle
      tr.addEventListener("click", openDetail);

      tr.appendChild(tdId);
      tr.appendChild(tdClient);
      tr.appendChild(tdDate);
      tr.appendChild(tdAmount);
      tr.appendChild(tdStatus);
      if (conMetodo) tr.appendChild(tdMethod);
      tr.appendChild(tdTags);
      tr.appendChild(tdActions);

      tbody.appendChild(tr);
    });
  }

  function hayBusquedaOFechas() {
    return !!(currentSearch || currentDateFrom || currentDateTo);
  }

  /** SCRUM-2156 · el vacío del filtro, con su salida. */
  function pintarSinResultados(celda) {
    const caja = document.createElement("div");
    caja.className = "empty-state";
    const icono = document.createElement("div");
    icono.className = "empty-state-icon con-icono con-icono--buscar";
    const titulo = document.createElement("div");
    titulo.className = "empty-state-title";
    titulo.textContent = TEXTOS_SIN_RESULTADOS.titulo;
    const ayuda = document.createElement("div");
    ayuda.className = "empty-state-desc";
    ayuda.textContent = TEXTOS_SIN_RESULTADOS.ayuda;
    const quitar = document.createElement("button");
    quitar.type = "button";
    quitar.id = "quotes-quitar-filtros";
    quitar.className = "btn-secondary btn-lg gastos-vacio-cta";
    quitar.textContent = TEXTOS_SIN_RESULTADOS.quitar;
    quitar.addEventListener("click", quitarFiltros);
    [icono, titulo, ayuda, quitar].forEach((n) => caja.appendChild(n));
    celda.appendChild(caja);
  }

  /** Los quita TODOS, también en las casillas, y vuelve a pedir la lista entera. */
  function quitarFiltros() {
    if (searchTimeout) clearTimeout(searchTimeout);
    searchInput.value = currentSearch = "";
    statusSel.value = currentStatus = "all";
    qFromInput.value = currentDateFrom = "";
    qToInput.value = currentDateTo = "";
    etiquetaActiva = null;
    updateQuoteExportHref();
    loadQuotes();
  }

  /** Cuántas columnas tiene la tabla. Sale del MISMO sitio que la cabecera: el `thead`. */
  function numeroDeColumnas() {
    return thead.querySelectorAll("th").length;
  }

  /**
   * SCRUM-595 · repuebla el selector conservando lo elegido, o SOLTÁNDOLO si esa etiqueta ya no
   * existe en el lote. Dejarlo puesto enseñaría una lista vacía sin decir por qué.
   *
   * 🔴 Y de aquí sale una propiedad que evita microcopy nueva: como las opciones salen del lote
   * que se está mirando, filtrar por una de ellas SIEMPRE devuelve al menos una fila. El vacío
   * «no hay nada con esta etiqueta» es inalcanzable por construcción, así que no hace falta un
   * texto que nadie ha aprobado.
   */
  function repoblarEtiquetas(lote) {
    const usadas = FC.etiquetasUsadas(lote);
    if (etiquetaActiva && !usadas.some((t) => t.toLocaleLowerCase("es") === String(etiquetaActiva).toLocaleLowerCase("es"))) {
      etiquetaActiva = null;
    }
    etiquetaSel.innerHTML = "";
    const todas = document.createElement("option");
    todas.value = "";
    todas.textContent = FC.TEXTOS_ETIQUETAS.sinFiltro;
    etiquetaSel.appendChild(todas);
    usadas.forEach((t) => {
      const op = document.createElement("option");
      op.value = t;
      op.textContent = t;
      etiquetaSel.appendChild(op);
    });
    etiquetaSel.value = etiquetaActiva || "";
    // Sin ninguna etiqueta en la cartera el selector no sirve de nada: se oculta en vez de
    // ofrecer un control con una sola opción que no filtra. Es lo que hace CONT-07.
    etiquetaSel.hidden = usadas.length === 0;
  }

  /** Pinta lo que hay que pintar: el lote del servidor, pasado por el filtro de etiqueta. */
  function pintar() {
    const visibles = FC.filtrarPorEtiqueta(loteActual, etiquetaActiva);
    renderRows(visibles);
    setCount(`${visibles.length} presupuesto${visibles.length !== 1 ? "s" : ""}`);
  }

  let currentSearch = "";
  let currentStatus = "all";
  let currentDateFrom = "";
  let currentDateTo = "";
  // SCRUM-2156 · ¿tiene presupuestos la cuenta? `null` = todavía no se ha podido mirar, y entonces NO se
  // dice «tu primer presupuesto». Lo contesta la carga sin filtros, que es la primera que hace la pantalla.
  let cuentaConPresupuestos = null;

  function updateQuoteExportHref() {
    const params = new URLSearchParams();
    // SCRUM-1273 · archivar no saca nada del CSV (c.19605, decisión 2): con «Archivados» elegido,
    // la exportación es la de «Todos los estados».
    if (currentStatus !== "all" && currentStatus !== VALOR_ARCHIVADOS) params.set("status", currentStatus);
    if (currentDateFrom) params.set("from", currentDateFrom);
    if (currentDateTo) params.set("to", currentDateTo);
    exportQBtn.href = "/admin/exports/quotes.csv" + (params.toString() ? "?" + params.toString() : "");
  }

  // SCRUM-1762q · solo pinta la ÚLTIMA petición: con dos filtros seguidos, la respuesta lenta del primero
  // ponía sus filas bajo el selector del segundo. Es el turno de Clientes (SCRUM-1043).
  let turnoDeCarga = 0;

  async function loadQuotes() {
    const turno = ++turnoDeCarga;
    const caducada = () => turno !== turnoDeCarga || card.isConnected === false;
    try {
      setError("");
      setCount("Cargando…");
      uiSkeletonRows(tbody, numeroDeColumnas(), 6);
      const params = new URLSearchParams();
      if (currentSearch) params.set("search", currentSearch);
      if (currentStatus === VALOR_ARCHIVADOS) params.set("archivados", "1");
      else if (currentStatus !== "all") params.set("status", currentStatus);
      if (currentDateFrom) params.set("dateFrom", currentDateFrom);
      if (currentDateTo) params.set("dateTo", currentDateTo);
      const list = await apiRequest("/admin/quotes" + (params.toString() ? "?" + params.toString() : ""));
      if (caducada()) return;
      // El selector se repuebla con el lote ENTERO que trajo el servidor; el filtro se aplica
      // después. Al revés, una etiqueta dejaría de ofrecerse en cuanto se filtrara por otra.
      loteActual = Array.isArray(list) ? list : [];
      if (loteActual.length) cuentaConPresupuestos = true;
      else if (!params.toString()) cuentaConPresupuestos = false;
      repoblarEtiquetas(loteActual);
      pintar();
    } catch (err) {
      if (caducada()) return;
      console.error(err);
      loteActual = [];
      repoblarEtiquetas([]);
      // SCRUM-2156 · no haber podido leer no es «no tienes ninguno»: manda el aviso de error.
      tbody.innerHTML = "";
      setCount("");
      setError("Error cargando presupuestos.");
    }
  }

  loadQuotes();

  let searchTimeout = null;
  searchInput.addEventListener("input", () => {
    currentSearch = searchInput.value;
    if (searchTimeout) clearTimeout(searchTimeout);
    searchTimeout = setTimeout(loadQuotes, 300);
  });
  statusSel.addEventListener("change", () => { currentStatus = statusSel.value; updateQuoteExportHref(); loadQuotes(); });
  qFromInput.addEventListener("change", () => { currentDateFrom = qFromInput.value; updateQuoteExportHref(); loadQuotes(); });
  qToInput.addEventListener("change", () => { currentDateTo = qToInput.value; updateQuoteExportHref(); loadQuotes(); });

  // 🔴 SCRUM-599 · EL CAMINO IBA POR EL SUBMENÚ, Y EL SUBMENÚ SE RETIRA EN ESTE MISMO COMMIT.
  //
  // Esto hacía `querySelector('.nav-item[data-view="quotes-new"]').click()`: el botón primario de
  // la lista no navegaba, PULSABA EL SUBÍTEM DEL MENÚ. Al quitar el submenú, `menuBtn` es `null`,
  // el `if` se lo traga y el botón se queda INERTE — la creación de presupuesto sin ningún camino
  // desde su propia lista, en silencio y sin un error en consola.
  //
  // Lo cazó el censo de caminos que este ticket exige hacer ANTES y DESPUÉS. Ahora navega al
  // destino directamente, que es como lo hacen las otras cinco puertas a `quotes-new`
  // (`customerDetailView`, `invoicesView`, `quoteRequestsView`, `templatesView` y
  // `quotesDetailView`): una sola forma de llegar, y no una que dependa de que exista un botón
  // en otra parte de la pantalla.
  createBtn.addEventListener("click", () => {
    if (window.renderAppView) window.renderAppView("quotes-new");
  });
}
