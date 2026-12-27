// public/dashboard/js/providersView.js

// ═══════════════════════════════════════════════════════════════════════════════════════
// SCRUM-644 · UN CÓDIGO DEL SERVIDOR NO ES UN MENSAJE PARA UNA PERSONA.
//
// MISMO defecto y MISMO criterio que SCRUM-641 en `productsView.js`; no se inventa uno nuevo.
// Este fichero tenía el camino COMPLETO: las llamadas hacen `throw new Error(data?.error || …)`
// y los avisos pintaban `e.message`. Cuando el servidor contesta `{ok:false,error:"name_duplicate"}`
// el identificador GANA al respaldo en castellano, así que un profesional leía literalmente
// `name_duplicate`. No es un mensaje mal redactado: es una tubería interna asomando a la interfaz.
//
// POR QUÉ VIVE AQUÍ Y NO EN `api.js`: `api.js` es ZONA SIN MARCADOR por decisión —lo fija
// `scrum405-microcopy-descarga.test.mjs`, que falla si vuelve a aparecer uno— y esto necesita
// marcador. Ya se intentó y la tanda lo tumbó (SCRUM-641). Además queda más honesto: el texto sin
// firmar lo pinta ESTA pantalla, así que es ésta la que entra en el censo de marcadores.
//
// ⚠️ LO DESCONOCIDO CAE AL RESPALDO, NO AL CÓDIGO. Es lo contrario que `invoiceStatusMeta`, donde
// un estado sin mapear «se ve» a propósito. En un aviso de error enseñar el código ES el defecto,
// así que el identificador sale por `console.warn` —donde lo ve quien puede mapearlo— y a la
// persona le llega el respaldo en castellano que cada llamada YA traía.
// ═══════════════════════════════════════════════════════════════════════════════════════

const PRV_MARCADOR_MICROCOPY = '[PENDIENTE microcopy oficial]';

// Un identificador interno no lleva espacios ni mayúsculas: `name_duplicate`, `not_found`,
// `provider_in_use`. Una frase escrita para una persona siempre lleva una de las dos cosas.
const PRV_ES_IDENTIFICADOR = /^[a-z][a-z0-9_]*$/;

/**
 * El texto que se le enseña a la persona a partir de lo que dijo el servidor.
 *
 * `respaldo` es el mensaje en castellano que la llamada ya traía: no es microcopy nueva, es la que
 * estaba escrita y que el identificador estaba tapando.
 */
function mensajeDeErrorProveedor(codigoOMensaje, respaldo) {
  const bruto = String(codigoOMensaje == null ? '' : codigoOMensaje).trim();

  // Sólo los que necesitan decir algo DISTINTO del respaldo genérico.
  const M = {
    // Texto APROBADO (SCRUM-1124, comentario 17002, firma delegada del orquestador). Consta en
    // `docs/microcopy/2026-09-25-SCRUM-1124-proveedor-duplicado.md`.
    name_duplicate: 'Ya tienes un proveedor con ese nombre',
    // Texto que YA EXISTÍA en esta pantalla y ya se enseñaba: se mueve, no se inventa. Por eso
    // NO lleva marcador — marcarlo diría que está sin aprobar, y lleva aprobado desde que se
    // escribió.
    provider_in_use: 'No se puede borrar el proveedor porque está asignado a uno o más productos.', // APROBADO por el orquestador por delegación del fundador, 9-oct-2026 (SCRUM-1215 comentario 19084, F1)
    // SCRUM-1141 · el servidor valida el NIF desde SCRUM-960 y contesta este código. La frase es
    // la que ya enseña la ficha del cliente (`customersView.js`, SCRUM-575): se reutiliza, no se
    // inventa una segunda para el mismo fallo.
    taxId_invalido: 'Ese NIF/CIF no es válido. Compruébalo.', // APROBADO por el orquestador por delegación del fundador, 9-oct-2026 (SCRUM-1215 comentario 19084, F2)
  };
  if (M[bruto]) return M[bruto];

  if (PRV_ES_IDENTIFICADOR.test(bruto)) {
    try { console.warn('[providersView] código sin traducir:', bruto); } catch (_) { /* sin consola */ }
    return respaldo || PRV_MARCADOR_MICROCOPY;
  }
  return bruto || respaldo || PRV_MARCADOR_MICROCOPY;
}
if (typeof window !== 'undefined') {
  window.mensajeDeErrorProveedor = mensajeDeErrorProveedor;
  window.PRV_MARCADOR_MICROCOPY = PRV_MARCADOR_MICROCOPY;
}

/**
 * SCRUM-1762ab · lo que `mensajeDeErrorProveedor` puede leer de un fallo. Solo los `Error` que lanza esta pantalla, con el código del
 * servidor. Lo que lanza el navegador (`TypeError` sin red, `SyntaxError` si contesta otra cosa) va en inglés: vacío, y sale el respaldo.
 */
function codigoDelFalloProveedor(e) {
  return e && e.name === 'Error' ? e.message : '';
}

function renderProvidersView(container) {
    container.innerHTML = "";
  
    const wrap = document.createElement("div");
    wrap.className = "data-card";
    wrap.setAttribute("data-lista", "proveedores"); // SCRUM-1762ab · de aquí cuelgan sus avisos en styles.css
    container.appendChild(wrap);

    const header = document.createElement("div");
    header.className = "data-card-header";
    wrap.appendChild(header);

    const h = document.createElement("div");
    h.innerHTML = `
      <h2 class="prov-titulo">Proveedores</h2>
      <p class="prov-nota">
        Crea y consulta proveedores para asociarlos a productos.
      </p>
    `;
    header.appendChild(h);
  
    const reloadBtn = document.createElement("button");
    reloadBtn.className = "btn btn-secondary";
    reloadBtn.type = "button";
    reloadBtn.textContent = "Recargar";
    // SCRUM-2050 · los dos botones, juntos: sueltos en la cabecera, `space-between` los separaría.
    const headActions = document.createElement("div");
    headActions.className = "acciones-cabecera";
    headActions.appendChild(reloadBtn);
    const importBtn = document.createElement("button");
    importBtn.className = "btn btn-secondary";
    importBtn.type = "button";
    importBtn.textContent = "⬆ Importar proveedores";
    headActions.appendChild(importBtn);
    header.appendChild(headActions);
  
    const alert = document.createElement("div");
    alert.className = "alert";
    alert.style.cssText = "margin:0 20px";
    alert.hidden = true;
    wrap.appendChild(alert);

    // SCRUM-1762ab · lo que se hace en una fila se dice arriba, fijo: con la página bajada no se veía. La pieza es la de Productos.
    const { avisarSinMover, devolverAviso } = avisoSinMover(alert, setAlert);
  
    function setAlert(type, msg) {
      devolverAviso();
      alert.textContent = msg || "";
      alert.className = "alert";
      if (type === "success") alert.classList.add("success");
      if (type === "error") alert.classList.add("error");
      alert.hidden = !type;
      alert.setAttribute("role", type === "error" ? "alert" : "status");
    }

    let editProviderOverlay = null;
    let _editingProvider = null;

    function buildProviderEditModal() {
      const ov = document.createElement('div');
      ov.className = 'modal-overlay';
      ov.style.display = 'none';
      ov.innerHTML = `
        <div class="modal prov-modal">
          <div class="modal-body">
            <div class="alert error" id="pf-prov-edit-aviso" role="alert" hidden></div>
            <div class="quote-form-row">
              <div class="field"><label>Nombre *</label><input name="name"/></div>
              <div class="field"><label>Teléfono</label><input name="phone"/></div>
              <div class="field"><label>Email</label><input name="email" type="email"/></div>
              <div class="field"><label for="pf-prov-edit-taxid">NIF/CIF (opcional)</label><input id="pf-prov-edit-taxid" name="taxId" type="text" autocapitalize="characters" placeholder="B12345678"/></div>
            </div>
            <div class="field"><label>Notas</label><input name="notes"/></div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" type="button" id="pf-prov-edit-cancel">Cancelar</button>
            <button class="btn btn-primary" type="button" id="pf-prov-edit-save">Guardar</button>
          </div>
        </div>
      `;
      // SCRUM-446: la cabecera sale del constructor compartido.
      ov.querySelector('.modal').prepend(cabeceraModal({ titulo: "Editar proveedor", idCierre: "pf-prov-edit-close" }));
      document.body.appendChild(ov);

      ov.querySelector('#pf-prov-edit-close').addEventListener('click', closeProviderEditModal);
      ov.querySelector('#pf-prov-edit-cancel').addEventListener('click', closeProviderEditModal);
      ov.addEventListener('click', (e) => { if (e.target === ov) closeProviderEditModal(); });

      ov.querySelector('#pf-prov-edit-save').addEventListener('click', async (clic) => {
        if (!_editingProvider) return;
        const body = ov.querySelector('.modal-body');
        const name  = body.querySelector('[name="name"]').value.trim();
        const phone = body.querySelector('[name="phone"]').value.trim();
        const email = body.querySelector('[name="email"]').value.trim();
        const taxId = body.querySelector('[name="taxId"]').value.trim();
        const notes = body.querySelector('[name="notes"]').value.trim();

        avisarEnLaEdicion('');
        if (!name) return avisarEnLaEdicion('El nombre es obligatorio.');

        const saveBtn = ov.querySelector('#pf-prov-edit-save');
        const soltar = ocuparBoton(saveBtn);
        const acabar = tragarClicRepetido(clic); // el segundo clic caía en la fila de debajo
        saveBtn.textContent = 'Guardando…';
        const guardado = _editingProvider;
        try {
          await updateProvider(_editingProvider.merchantId, _editingProvider.id, {
            name,
            phone: phone || null,
            email: email || null,
            // SCRUM-1141 · vacío = «sin constar»: `null` BORRA el NIF guardado (SCRUM-960, PUT).
            taxId: taxId || null,
            notes: notes || null,
          });
          if (_editingProvider === guardado) closeProviderEditModal(); // SCRUM-1762ae · la de otro, abierta mientras tanto, se queda
          avisarSinMover('success', 'Proveedor actualizado.');
          await refresh();
        } catch (e) {
          avisarEnLaEdicion(mensajeDeErrorProveedor(codigoDelFalloProveedor(e), 'Error actualizando.'), guardado);
        } finally {
          saveBtn.textContent = 'Guardar';
          soltar();
          acabar();
        }
      });

      return ov;
    }

    // SCRUM-1762z · como en «Editar» de Productos (SCRUM-1762y): el fallo se dice DENTRO de la ventana, que tapa el aviso de la
    // página. Si mientras se guardaba la cerraron, o abrieron otro proveedor (SCRUM-1762ag), va en la página: en la de otro, parecería suyo.
    function avisarEnLaEdicion(msg, guardado = _editingProvider) {
      if (msg && _editingProvider !== guardado) return avisarSinMover('error', msg);
      const caja = editProviderOverlay.querySelector('#pf-prov-edit-aviso');
      caja.textContent = msg;
      caja.hidden = !msg;
      if (msg && typeof caja.scrollIntoView === 'function') caja.scrollIntoView({ block: 'nearest' });
    }

    function openProviderEditModal(it) {
      if (!editProviderOverlay) editProviderOverlay = buildProviderEditModal();
      // SCRUM-785 · al cerrarse se DESCUELGA del `body` (ver `closeProviderEditModal`), así que al
      // reabrir hay que volver a colgarlo. Se reengancha el MISMO nodo: sus campos y sus oyentes
      // siguen cableados desde `buildProviderEditModal`, que sólo corre una vez.
      else if (!editProviderOverlay.parentNode) document.body.appendChild(editProviderOverlay);
      _editingProvider = { merchantId: _merchantId, id: it.id };
      avisarEnLaEdicion('');

      const body = editProviderOverlay.querySelector('.modal-body');
      body.querySelector('[name="name"]').value  = it.name  || '';
      body.querySelector('[name="phone"]').value = it.phone || '';
      body.querySelector('[name="email"]').value = it.email || '';
      body.querySelector('[name="taxId"]').value = it.taxId || '';
      body.querySelector('[name="notes"]').value = it.notes || '';

      editProviderOverlay.style.display = 'flex';
      body.querySelector('[name="name"]').focus();
    }

    function closeProviderEditModal() {
      if (editProviderOverlay) {
        editProviderOverlay.style.display = 'none';
        // 🔴 SCRUM-785 · Y SE DESCUELGA DEL BODY, por lo mismo que en Productos: un overlay
        // escondido pero PRESENTE dispara `body:has(.modal-overlay) #tut-help-btn`, que es una
        // regla ESTRUCTURAL, y apaga el botón flotante de ayuda para el resto de la sesión.
        // Medido en Edge, con su control positivo (al borrarlo, vuelve).
        //
        // ⚠️ SE DESCUELGA, NO SE DESTRUYE: `openProviderEditModal` reutiliza este mismo nodo.
        if (typeof editProviderOverlay.remove === 'function') editProviderOverlay.remove();
      }
      _editingProvider = null;
    }
  
    const form = document.createElement("div");
    form.style.cssText = "padding:0 20px 4px";
    form.innerHTML = `
      <div class="quote-block">
        <h3 class="quote-block-title">Nuevo proveedor</h3>
  
        <div class="quote-form-row">
          <div class="field">
            <label>Nombre *</label>
            <input name="name" placeholder="Ej: Proveedor Alarmas SL" />
          </div>
  
          <div class="field">
            <label>Teléfono</label>
            <input name="phone" placeholder="600111222" />
          </div>
  
          <div class="field">
            <label>Email</label>
            <input name="email" placeholder="proveedor@email.com" />
          </div>

          <div class="field">
            <label for="pf-provider-taxid">NIF/CIF (opcional)</label>
            <input id="pf-provider-taxid" name="taxId" type="text" autocapitalize="characters" placeholder="B12345678" />
          </div>
        </div>
  
        <div class="field">
          <label>Notas</label>
          <input name="notes" placeholder="Texto opcional" />
        </div>
  
        <div class="prov-botones">
          <button class="btn btn-primary" type="button" id="pf-create-provider">Crear proveedor</button>
        </div>
      </div>
    `;
    wrap.appendChild(form);
  
    const nameI = form.querySelector('input[name="name"]');
    const phoneI = form.querySelector('input[name="phone"]');
    const emailI = form.querySelector('input[name="email"]');
    const taxIdI = form.querySelector('input[name="taxId"]');
    const notesI = form.querySelector('input[name="notes"]');
    // ═══════════════════════════════════════════════════════════════════════════════════════
    // 🔴 ESTA PANTALLA **NO** LLEVA EL ATAJO «N», Y NO ES UN HUECO. Decisión del fundador,
    // 6-sep-2026 (SCRUM-769), con estas palabras:
    //
    //     «Colgar N de un botón que confirma es atar una tecla a un guardado. N abre, no guarda.»
    //
    // El motivo, medido antes de decidirlo: aquí NO hay un botón que ABRA un alta. El formulario
    // está SIEMPRE visible —bajo el título «Nuevo proveedor», unas líneas más arriba— y este botón
    // es su ENVÍO: lee los campos y crea; sin nombre devuelve `name_required`.
    // `atajoNuevo.registrar` ata la tecla a `boton.click()`, así que la «N» intentaría crear con el
    // formulario a medias.
    //
    // Por lo mismo, su RÓTULO tampoco se toca: dejaría el mismo texto dos veces en la misma
    // tarjeta —título del bloque y botón— y además diría «abrir» donde se confirma.
    //
    // ⛔ Si vienes a «arreglar el hueco»: no lo es. Lo que haría falta primero es un botón que
    //    abra el alta; entonces el atajo tendría a qué colgarse. Ver `docs/master/SCRUM-769.md`.
    // ═══════════════════════════════════════════════════════════════════════════════════════
    const createBtn = form.querySelector("#pf-create-provider");
  
    const tableWrap = document.createElement("div");
    tableWrap.className = "table-scroll";
    tableWrap.style.marginTop = "14px";
    wrap.appendChild(tableWrap);
  
    const table = document.createElement("table");
    table.className = "table table--stack-mobile"; // feedback fundador 6-jul
    table.innerHTML = `
    <thead>
      <tr>
        <th class="prov-col-id">ID</th>
        <th>Nombre</th>
        <th class="prov-col-telefono">Teléfono</th>
        <th class="prov-col-email">Email</th>
        <th class="prov-col-activo">Activo</th>
        <th class="prov-col-acciones"></th>
      </tr>
    </thead>
    <tbody></tbody>
  `;
    tableWrap.appendChild(table);
  
    const tbody = table.querySelector("tbody");
  
    async function getMerchantId() {
      const res = await fetch("/admin/merchant");
      if (!res.ok) throw new Error("No se pudo cargar /admin/merchant");
      const m = await res.json();
      if (!m || !m.id) throw new Error("merchant.id no disponible");
      return m.id;
    }
  
    async function listProviders(merchantId) {
      const res = await fetch(`/admin/providers?merchantId=${encodeURIComponent(merchantId)}`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) throw new Error(data?.error || "Error listando proveedores");
      return data.items || [];
    }
  
    async function createProvider(merchantId, payload) {
      const res = await fetch(`/admin/providers?merchantId=${encodeURIComponent(merchantId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) throw new Error(data?.error || "Error creando proveedor");
      return data.item;
    }

      async function updateProvider(merchantId, id, payload) {
    const res = await fetch(`/admin/providers/${id}?merchantId=${encodeURIComponent(merchantId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data || !data.ok) throw new Error(data?.error || "Error actualizando proveedor");
    return data.item;
  }

  async function deleteProvider(merchantId, id) {
    const res = await fetch(`/admin/providers/${id}?merchantId=${encodeURIComponent(merchantId)}`, {
      method: "DELETE",
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data || !data.ok) throw new Error(data?.error || "Error borrando proveedor");
    return data.deleted;
  }
  
    function renderRows(items) {
      tbody.innerHTML = "";
  
      if (!items || items.length === 0) {
        // A6.5: estado vacío digno (mismo patrón que Productos/Clientes)
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 6;
        td.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🚚</div>'
          + '<div class="empty-state-title">Tus proveedores, a mano</div>'
          + '<div class="empty-state-desc">Guarda a quién le compras material: podrás asociarles gastos y ver cuánto te cuesta cada uno.</div>'
          + '</div>';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
      }
  
      items.forEach((it) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>#${it.id}</td>
          <td class="cell-title">${it.name || ""}</td>
          <td>${it.phone || "sin teléfono"}</td>
          <td class="col-hide-mobile">${it.email || "—"}</td>
          <td>${it.isActive ? "🟢 Activo" : "⚪ Inactivo"}</td>
          <td class="cell-actions"></td>
        `;
  
        const actionsTd = tr.lastElementChild;
        const actionsDiv = document.createElement("div");
        actionsDiv.style.cssText = "display:flex;justify-content:flex-end;gap:6px;align-items:center";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn btn-secondary btn-sm";
        editBtn.textContent = "Editar";

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "btn btn-secondary btn-sm";
        toggleBtn.textContent = it.isActive ? "Desactivar" : "Activar";

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        // SCRUM-786 (AB6): irreversible — objetivo táctil de 44px, opt-in sin tocar `.btn-sm`.
        delBtn.className = "btn btn-danger btn-sm accion-irreversible-btn-44";
        delBtn.textContent = "Borrar";

        actionsDiv.appendChild(editBtn);
        actionsDiv.appendChild(toggleBtn);
        actionsDiv.appendChild(delBtn);
        actionsTd.appendChild(actionsDiv);
  
        editBtn.addEventListener("click", (clic) => {
          const acabar = tragarClicRepetido(clic); // el segundo clic caía fuera de la ventana recién abierta, y la cerraba
          setAlert(null, "");
          openProviderEditModal(it);
          acabar();
        });
  
        toggleBtn.dataset.repite = `proveedor-${it.id}`;
        toggleBtn.addEventListener("click", async (clic) => {
          const soltar = ocuparBoton(toggleBtn);
          const acabar = tragarClicRepetido(clic);
          try {
            // El aviso anterior NO se quita aquí: al irse subían las filas, y el segundo clic caía en otro proveedor.
            await updateProvider(_merchantId, it.id, {
              isActive: !it.isActive,
            });
  
            avisarSinMover("success", "Estado del proveedor actualizado.");
            await refresh();
  
          } catch (e) {
            avisarSinMover("error", mensajeDeErrorProveedor(codigoDelFalloProveedor(e), "Error actualizando proveedor."));
          } finally {
            soltar();
            acabar();
          }
        });
  
        delBtn.addEventListener("click", async () => {
            if (!confirm(`¿Borrar el proveedor "${it.name}"?`)) return;
    
            try {
              await deleteProvider(_merchantId, it.id);
              avisarSinMover("success", "Proveedor borrado.");
              await refresh();
            } catch (e) {
              // SCRUM-644 · el `provider_in_use` que se traducía AQUÍ a mano se ha mudado al
              // mapa de `mensajeDeErrorProveedor`, con su texto INTACTO. Antes ese `if` era la
              // única traducción del fichero: todo lo demás caía al identificador crudo.
              avisarSinMover("error", mensajeDeErrorProveedor(codigoDelFalloProveedor(e), "Error borrando proveedor."));
            }
          });
  
        tbody.appendChild(tr);
      });
    }
  
    let _merchantId = null;
  
    let hayLista = false;
    let cajaDeCarga = null;

    // SCRUM-1762ab · como en Productos (SCRUM-1762x): pinta la lista y NO lanza. Lo que ya se hizo sigue hecho aunque la lista no vuelva: su
    // aviso se queda, y el fallo de la lista va en su propia caja, debajo. Antes decía «Error actualizando.» de algo que sí se guardó.
    async function refresh(respaldo = "Error cargando proveedores.") {
      if (cajaDeCarga) cajaDeCarga.remove();
      cajaDeCarga = null;
      tableWrap.hidden = false;
      // Con proveedores ya pintados NO se pone el esqueleto: la página encogía y quien estaba abajo perdía el sitio.
      if (!hayLista) uiSkeletonRows(tbody, 6, 5);
      try {
        const merchantId = _merchantId || (_merchantId = await getMerchantId());
        renderRows(await listProviders(merchantId));
        hayLista = true;
      } catch (e) {
        hayLista = false;
        tableWrap.hidden = true;
        const msg = mensajeDeErrorProveedor(codigoDelFalloProveedor(e), respaldo);
        if (alert.hidden || !alert.classList.contains("success")) return setAlert("error", msg);
        devolverAviso(); // van los dos juntos, en su sitio
        cajaDeCarga = document.createElement("div");
        cajaDeCarga.className = "alert error";
        cajaDeCarga.setAttribute("role", "alert");
        cajaDeCarga.textContent = msg;
        alert.insertAdjacentElement("afterend", cajaDeCarga);
        if (typeof alert.scrollIntoView === "function") alert.scrollIntoView({ block: "center" });
      }
    }
  
    reloadBtn.addEventListener("click", async () => {
      setAlert(null, "");
      await refresh("Error recargando.");
    });
  
    importBtn.addEventListener("click", () => {
      setAlert(null, "");
      abrirImportadorCatalogo("proveedores", { alTerminar: refresh });
    });

    createBtn.addEventListener("click", async (clic) => {
      const soltar = ocuparBoton(createBtn);
      const acabar = tragarClicRepetido(clic); // el segundo clic tapaba «Proveedor creado.» con un error
      try {
        setAlert(null, "");
  
        const merchantId = _merchantId || (_merchantId = await getMerchantId());
  
        const name = String(nameI.value || "").trim();
        const phone = String(phoneI.value || "").trim();
        const email = String(emailI.value || "").trim();
        const taxId = String(taxIdI.value || "").trim();
        const notes = String(notesI.value || "").trim();

        if (!name) return setAlert("error", "El nombre es obligatorio.");

        await createProvider(merchantId, {
          name,
          phone: phone || null,
          email: email || null,
          taxId: taxId || null, // SCRUM-1141 · el servidor valida (SCRUM-960); aquí solo se envía
          notes: notes || null,
        });

        nameI.value = "";
        phoneI.value = "";
        emailI.value = "";
        taxIdI.value = "";
        notesI.value = "";
  
        setAlert("success", "Proveedor creado.");
        await refresh();
      } catch (e) {
        setAlert("error", mensajeDeErrorProveedor(codigoDelFalloProveedor(e), "Error creando proveedor."));
      } finally {
        soltar();
        acabar();
        // En el móvil el aviso queda por encima de la pantalla. Con «nearest», si ya se ve la página no se mueve.
        if (!cajaDeCarga && !alert.hidden && typeof alert.scrollIntoView === "function") alert.scrollIntoView({ block: "nearest" });
      }
    });
  
    refresh();
  }
  
  window.renderProvidersView = renderProvidersView;