// public/dashboard/js/productsView.js

// ═══════════════════════════════════════════════════════════════════════════════════════
// SCRUM-641 · UN CÓDIGO DEL SERVIDOR NO ES UN MENSAJE PARA UNA PERSONA.
//
// LO QUE PASABA: las llamadas de aquí abajo hacen `throw new Error(data?.error || "Error
// actualizando…")`, y el aviso pintaba `e.message`. Cuando el servidor contesta
// `{ok:false, error:"name_duplicate"}`, el identificador GANA al respaldo en castellano — así
// que un fontanero mirando su catálogo leía literalmente `name_duplicate`: una cadena en
// inglés con guion bajo, sin forma de saber qué le dicen. No es un mensaje mal redactado; es
// una tubería interna asomando a la interfaz.
//
// POR QUÉ VIVE AQUÍ Y NO EN `api.js`, que es donde están los mapeos canónicos
// (`invoiceStatusMeta`, `jobStatusMeta`): porque `api.js` es ZONA SIN MARCADOR por decisión
// —lo fija `scrum405-microcopy-descarga.test.mjs`, que falla si vuelve a aparecer uno— y esto
// necesita marcador. Y además queda más honesto: el texto sin aprobar lo pinta ESTA pantalla,
// así que es esta la que entra en el censo de marcadores.
//
// ⚠️ EL CRITERIO DE `invoiceStatusMeta` SE INVIERTE A PROPÓSITO, que si no parecería un
// descuido. Allí lo desconocido «se ve» —cae al propio código en mayúsculas— para que un
// estado sin mapear no se disfrace del más inocente. Un aviso de error NO puede hacer eso:
// enseñar el código ES el defecto que esto cierra. Así que lo desconocido cae al respaldo en
// castellano que cada llamada YA traía, y el código sale por `console.warn` — donde lo ve
// quien puede mapearlo, no quien está intentando cobrar.
// ═══════════════════════════════════════════════════════════════════════════════════════

// ⚠️ EL MARCADOR YA NO SE PINTA: se queda SÓLO como respaldo de ÚLTIMO RECURSO, para el caso en
// que una llamada no traiga respaldo en castellano. Hoy las ocho lo traen, así que no es
// alcanzable; se conserva porque una llamada nueva que lo olvide tiene que enseñar que falta un
// texto, no una cadena vacía (`.alert:empty` no se pinta, y el error desaparecería en silencio).
// Es el mismo reparto que el fichero gemelo `providersView.js` (SCRUM-644), que ya convive con un
// texto aprobado en el mapa y el marcador aquí abajo. Criterio COPIADO, no inventado.
const PV_MARCADOR_MICROCOPY = '[PENDIENTE microcopy oficial]';

// ── SCRUM-641 · EL TEXTO DEL NOMBRE COGIDO ───────────────────────────────────────────────────
//
// ✅ APROBADO POR EL ASESOR el 4-sep-2026, PROVISIONAL a la espera de la firma del fundador.
// El registro va en `docs/master/SCRUM-641.md` y NO en `docs/microcopy/`: ese directorio es el
// registro del FUNDADOR y `constaAprobado()` lo barre (SCRUM-726), así que meter ahí la firma del
// asesor la haría pasar por la suya.
//
// 🔴 DICE «YA TIENES» Y NO «ese nombre está en uso»: le dice al profesional que el choque es con
// algo SUYO. Quien lee «en uso» se pregunta de quién es, y en un multi-tenant esa duda es peor
// que el error.
//
// 🔴 NO LLEVA SALIDA («cambia el nombre»): se lee con el campo del nombre delante, así que la
// salida es obvia y la frase sobraría. Precedente de la casa: un 409 que decía «no lo hemos
// duplicado» y acababa mandando a crearlo otra vez.
//
// 🔴 NO MENCIONA LOS DESACTIVADOS aunque sean probablemente la causa frecuente: eso es SCRUM-631
// y está esperando al fundador. No se explica algo que todavía no es verdad.
//
// LA CAJA, MEDIDA en el DOM renderizado (Playwright) antes de aprobarlo — 37 caracteres:
//   · 929 px → útil 561 px (546 con barra de scroll): una línea, sobra el triple.
//   · 390 px → útil 279 px CON barra de scroll: una línea, capacidad medida 45 caracteres.
//   · 320 px → útil 224 px: dos líneas, y la página no scrollea en horizontal (SCRUM-469).
//
// ⚠️ SIN MARCADOR en pantalla, mismo criterio que `jobDetailView.js` (SCRUM-607) y
// `filtroClientes.js` (SCRUM-582). Que no se pinte el corchete NO significa que esté firmado por
// el fundador: eso lo dice `PV_SIN_APROBAR`, aquí abajo.
const PV_NOMBRE_DUPLICADO = 'Ya tienes un producto con ese nombre.';

// Cuántas ranuras estrena esta pantalla SIN la firma del fundador. UNA: el texto de arriba.
//
// Se queda aunque llegue a 0, por el motivo de `filtroClientes.js` y `quoteDireccionObra.js`: el
// día que el traductor gane un segundo texto, ese texto nace sin firma y este número tiene que
// subir. Borrarlo dejaría el hueco sin sitio donde declararse.

// ── SCRUM-631 · EL NOMBRE COGIDO **AL REACTIVAR** ────────────────────────────────────────────
//
// ✅ APROBADO POR EL ORQUESTADOR POR DELEGACIÓN PERMANENTE del fundador (regla 39 · SCRUM-631
// comentario 17180, 26-sep-2026). No es fiscal y no promete nada.
//
// POR QUÉ NO VALE `PV_NOMBRE_DUPLICADO` AQUÍ. Aquel dice «Ya tienes un producto con ese nombre»
// y se lee CON EL CAMPO DEL NOMBRE DELANTE, en un alta. Al pulsar «Activar» no hay campo que
// cambiar y el choque es con OTRO producto que está ACTIVO: el texto tiene que decir eso, o el
// profesional lee un mensaje de alta sobre una acción que no es un alta.
//
// 🔴 CORRECCIÓN SOBRE EL ESTADO ANTERIOR: este comentario decía «hoy no puede salir en pantalla»
// —creía que reactivar con choque exigía un paso 2 pendiente del fundador—. Era falso: medido el
// 26-sep-2026 por S0 sobre los ficheros SERVIDOS por yaqu.app, el marcador SÍ es alcanzable en
// producción. Y lo que de verdad bloqueaba la firma desde el 4-sep no era una decisión pendiente:
// era que el navegador de aquella sesión no arrancaba y la caja no se pudo medir (control hecho
// con `scripts/guard-caja-avisos.mjs`, que fallaba igual — «CORTADA EN proceso+ws»). 22 días
// parados por una herramienta, no por un juicio de producto.
//
// LA CAJA, MEDIDA en el DOM renderizado con la CSS real del sitio (mismo método que SCRUM-641),
// sobre esta misma caja `.alert` — 46 caracteres:
//   · 929 px → 1 línea, sobra.
//   · 390 px → 1 línea: cabe (el candidato SIN marcador ya eran 46, y el 641 midió capacidad ~45
//     de forma aproximada; la medida real en el DOM es la que manda, no el conteo de caracteres).
//   · 320 px → 2 líneas, mismo comportamiento que el texto ya aprobado de SCRUM-641.
//
// EL «QUÉ HACER» YA ESTÁ EN PANTALLA: el botón «Editar» vive en la MISMA fila, junto a «Activar»,
// y abre el modal donde se cambia el nombre. No hace falta una segunda frase con la salida dentro.
const PV_NOMBRE_ACTIVO_DUPLICADO = 'Ya tienes otro producto activo con ese nombre.';

/** El codigo del servidor, en UN solo sitio: lo usan el mapa de abajo y el camino de Activar. */
const PV_COD_NOMBRE_DUPLICADO = 'name_duplicate';

// Cuántas ranuras estrena esta pantalla SIN firma DEL FUNDADOR (o su delegación permanente).
// UNA desde el 26-sep-2026 (SCRUM-631 comentario 17180): `PV_NOMBRE_DUPLICADO`, arriba, sigue
// aprobado solo por el ASESOR — un canal de firma distinto, no la delegación de microcopy — y
// pendiente del fundador. `PV_NOMBRE_ACTIVO_DUPLICADO` ya no cuenta: bajó de 2 a 1.
const PV_SIN_APROBAR = 1;

// Un identificador interno no lleva espacios ni mayúsculas: `name_duplicate`, `forbidden`,
// `trial_expired`. Una frase escrita para una persona siempre lleva una de las dos cosas.
const PV_ES_IDENTIFICADOR = /^[a-z][a-z0-9_]*$/;

/**
 * El texto que se le enseña a la persona a partir de lo que dijo el servidor.
 *
 * `respaldo` es el mensaje en castellano que la llamada ya traía: no es microcopy nueva, es la
 * que estaba escrita y que el identificador estaba tapando.
 */
function mensajeDeErrorCatalogo(codigoOMensaje, respaldo) {
  const bruto = String(codigoOMensaje == null ? '' : codigoOMensaje).trim();

  // El que necesita decir algo DISTINTO del respaldo genérico: es un control de varios lados —este
  // caso frente a todos los demás, que caen a su respaldo en castellano—, así que si todos los
  // errores dijeran lo mismo la pantalla perdería la distinción que este ticket vino a dar.
  const M = {
    [PV_COD_NOMBRE_DUPLICADO]: PV_NOMBRE_DUPLICADO,
  };
  if (M[bruto]) return M[bruto];

  if (PV_ES_IDENTIFICADOR.test(bruto)) {
    try { console.warn('[productsView] código sin traducir:', bruto); } catch (_) { /* sin consola */ }
    return respaldo || PV_MARCADOR_MICROCOPY;
  }
  return bruto || respaldo || PV_MARCADOR_MICROCOPY;
}

/** SCRUM-1762y2 · lo que se dice cuando falla una acción. Sin red, `fetch` lanza un TypeError con el inglés del navegador dentro. */
function mensajeDeFalloCatalogo(e, respaldo) {
  if (e && e.name === 'TypeError') return mensajeParaPersona(e, respaldo);
  return mensajeDeErrorCatalogo(e && e.message, respaldo);
}
if (typeof window !== 'undefined') {
  window.mensajeDeErrorCatalogo = mensajeDeErrorCatalogo;
  window.PV_MARCADOR_MICROCOPY = PV_MARCADOR_MICROCOPY;
  window.PV_NOMBRE_DUPLICADO = PV_NOMBRE_DUPLICADO;
  window.PV_NOMBRE_ACTIVO_DUPLICADO = PV_NOMBRE_ACTIVO_DUPLICADO;
  window.PV_SIN_APROBAR = PV_SIN_APROBAR;
}

// ═══════════════════════════════════════════════════════════════════════════════════════
// SCRUM-609 (CAT-01) · EL SWITCH Producto | Servicio, cableado en UN solo sitio.
//
// El alta y la edición son dos formularios distintos de este mismo fichero y ya divergieron
// una vez (el IVA salió de uno antes que del otro). La regla de qué se ve en cada lado vive en
// `switchTipoArticulo.js`; esto sólo la conecta al DOM de cada formulario.
//
// ⚠️ El switch se monta ANTES de los campos que oculta, porque es el que decide si se ven: un
// control que aparece debajo de lo que gobierna se lee como si fuera un campo más.
// ═══════════════════════════════════════════════════════════════════════════════════════
function cablearTipoArticulo(raiz, filaCampos, valorInicial) {
  const envoltorio = (nombre) => {
    const entrada = raiz.querySelector(`[name="${nombre}"]`);
    return entrada ? entrada.closest('.field') : null;
  };
  const campos = {
    cost: envoltorio('cost'),
    margen: envoltorio('margen'),
    providerId: envoltorio('providerId'),
  };
  const sw = switchTipoArticulo({
    valor: valorInicial,
    alCambiar: (lado) => switchTipoArticulo.aplicarLado(lado, campos),
  });
  filaCampos.parentNode.insertBefore(sw.nodo, filaCampos);
  // Al abrir: el lado guardado manda. Es la razón por la que este ticket paró hasta tener
  // columna — un switch sin dónde guardarse olvida lo que elegiste en cuanto recargas.
  switchTipoArticulo.aplicarLado(sw.leer(), campos);
  // Se expone para que quien reescriba el valor pueda REAPLICAR: `escribir()` sólo marca el
  // radio; sin esto el modal enseñaría el lado nuevo con los campos del anterior — el switch
  // PARECERÍA funcionar, que es la peor forma de no funcionar.
  sw.aplicar = () => switchTipoArticulo.aplicarLado(sw.leer(), campos);
  return sw;
}

function renderProductsView(container) {
    container.innerHTML = "";
  
    const wrap = document.createElement("div");
    // SCRUM-1559j · `catalogo-productos` es el enganche de las reglas de 44 px de styles.css.
    wrap.className = "data-card catalogo-productos";
    wrap.setAttribute("data-lista", "productos"); // SCRUM-1762w · de aquí cuelga su aspecto en styles.css
    container.appendChild(wrap);

    const header = document.createElement("div");
    header.className = "data-card-header";
    wrap.appendChild(header);

    const h = document.createElement("div");
    const titleEl = document.createElement("h2");
    titleEl.textContent = "Catálogo de productos";
    const countEl = document.createElement("p");
    countEl.textContent = "Cargando…";
    countEl.className = "prod-cuenta";
    h.appendChild(titleEl);
    h.appendChild(countEl);
    header.appendChild(h);

    function setCount(text) { countEl.textContent = text; }

    const headActions = document.createElement("div");
    headActions.className = "acciones-cabecera"; // SCRUM-2050: a 390 px parte línea en vez de cortar «Importar productos»
    header.appendChild(headActions);

    const reloadBtn = document.createElement("button");
    reloadBtn.className = "btn-secondary btn-sm";
    reloadBtn.type = "button";
    reloadBtn.textContent = "Recargar";
    headActions.appendChild(reloadBtn);

    const exportBtn = document.createElement("button");
    exportBtn.className = "btn-secondary btn-sm";
    exportBtn.type = "button";
    exportBtn.textContent = "⬇ Exportar CSV";
    headActions.appendChild(exportBtn);

    const importBtn = document.createElement("button");
    importBtn.className = "btn-secondary btn-sm";
    importBtn.type = "button";
    importBtn.textContent = "⬆ Importar productos";
    headActions.appendChild(importBtn);

    // SCRUM-365 · exportar e importar el tarifario son admin-only en el servidor
    // (`requireRole('admin')`). Sin esto, un Operario vería los dos botones, elegiría un fichero y
    // se llevaría un 403 después de haber hecho el trabajo. Se VETA en vez de ocultar —helpers de
    // SCRUM-89, con su copy ya aprobada— porque un botón que desaparece no explica nada y quien
    // lo busque pensará que la pantalla está rota.
  /**
   * SCRUM-597 (DOC-07 · P-DOC-3) · QUITA «Coste» y «Margen %» A QUIEN NO LOS VE.
   *
   * 🔴 La ocultación de verdad la hace el SERVIDOR: `GET /admin/products` ya no manda `cost` a un
   * técnico, así que aunque esta función no existiera el dato no llegaría. Esto es lo otro que hay
   * que hacer: no dejar la pantalla rota. Sin ello, al técnico se le pintarían dos campos
   * permanentemente vacíos que además, si los rellenara, el servidor ignoraría — y un control que
   * no hace nada es peor que ninguno (norma de SCRUM-89).
   *
   * Se BORRAN los dos `.field` enteros, con su rótulo: esconder sólo el input dejaría un «Coste»
   * suelto encima de la nada. Y se hace ANTES de cablear el margen, porque `cablearMargen` exige
   * los tres campos y con dos de ellos fuera no hay nada que cablear.
   */
  function retirarEconomiaSiNoLaVe(raiz) {
    if (window.veoEconomia && window.veoEconomia()) return false;
    ['cost', 'margen'].forEach(function (nombre) {
      const campo = raiz.querySelector('[name="' + nombre + '"]');
      const caja = campo && campo.closest ? campo.closest('.field') : null;
      if (caja && caja.parentNode) caja.parentNode.removeChild(caja);
      else if (campo && campo.parentNode) campo.parentNode.removeChild(campo);
    });
    return true;
  }

    const esTecnico = window.appUserRole === 'tecnico';
    if (esTecnico) {
      lockActionForRole(exportBtn);
      lockActionForRole(importBtn);
    }

      // --- search + filters (client-side) ---
  const tools = document.createElement("div");
  tools.className = "data-card-toolbar";
  wrap.appendChild(tools); // toolbar al nivel del data-card, no dentro del header

  const searchI = document.createElement("input");
  searchI.placeholder = "Buscar producto…";
  searchI.className = "input";

  const onlyActiveWrap = document.createElement("label");
  onlyActiveWrap.className = "prod-solo-activos";

  const onlyActiveI = document.createElement("input");
  onlyActiveI.type = "checkbox";
  onlyActiveI.checked = false;

  const onlyActiveText = document.createElement("span");
  onlyActiveText.textContent = "Solo activos";

  onlyActiveWrap.appendChild(onlyActiveI);
  onlyActiveWrap.appendChild(onlyActiveText);

  tools.appendChild(searchI);
  tools.appendChild(onlyActiveWrap);

  // tools ya appended al wrap directamente como toolbar

  
    const alert = document.createElement("div");
    alert.className = "alert";
    alert.hidden = true;
    wrap.appendChild(alert);
  
    // SCRUM-1762x · ¿lo que dice el aviso es que falló la carga? Solo ése se quita solo cuando la lista vuelve a cargar: un
    // «Producto creado.» o un «El nombre es obligatorio.» no los borra una búsqueda.
    let avisoDeCarga = false;

    // SCRUM-1762y2 · el aviso de una fila (Activar/Desactivar, o guardarla en «Editar»). La pieza, compartida con Proveedores, abajo.
    const { avisarSinMover, devolverAviso } = avisoSinMover(alert, setAlert);

    function setAlert(type, msg) {
      devolverAviso();
      avisoDeCarga = false;
      alert.textContent = msg || "";
      alert.className = "alert";
      alert.hidden = type !== "success" && type !== "error";
      alert.setAttribute("role", type === "error" ? "alert" : "status");
      if (type === "success") alert.classList.add("success");
      else if (type === "error") alert.classList.add("error");
    }

        // --- edit modal (custom modal-overlay) ---
        let editOverlay = null;
        let _editing = null; // { merchantId, id }
        let _editSwitch = null; // SCRUM-609: el switch del modal de edición, para leerlo al guardar

        function buildEditModal() {
          const ov = document.createElement('div');
          ov.className = 'modal-overlay';
          ov.style.display = 'none';
          ov.innerHTML = `
            <div class="modal prod-modal">
              <div class="modal-body">
                <div class="alert error" id="pf-edit-aviso" role="alert" hidden></div>
                <div class="quote-form-row">
                  <div class="field"><label>Nombre *</label><input name="name"/></div>
                  <div class="field"><label>Precio *</label><input name="price" type="number" step="0.01" min="0"/></div>
                  <div class="field"><label>Coste</label><input name="cost" type="number" step="0.01" min="0"/></div>
                  <div class="field"><label>Margen %</label><input name="margen" type="number" step="0.01"/></div>
                  <div class="field"><label>Proveedor</label><select name="providerId"><option value="">— Sin proveedor —</option></select></div>
                </div>
                <div class="quote-form-row">
                  <div class="field"><label>SKU</label><input name="sku" maxlength="60"/></div>
                  <div class="field"><label>Referencia del proveedor</label><input name="supplierRef" maxlength="60"/></div>
                  <div class="field"><label>Unidad</label><input name="unit" maxlength="40"/></div>
                </div>
                <div class="field"><label>Descripción</label><input name="description"/></div>
              </div>
              <div class="modal-footer">
                <button class="btn btn-secondary" type="button" id="pf-edit-cancel">Cancelar</button>
                <button class="btn btn-primary" type="button" id="pf-edit-save">Guardar</button>
              </div>
            </div>
          `;
          // SCRUM-446: la cabecera sale del constructor compartido.
          ov.querySelector('.modal').prepend(cabeceraModal({ titulo: "Editar producto", idCierre: "pf-edit-close" }));
          document.body.appendChild(ov);

          // SCRUM-597 · si esta sesión no ve economía los dos campos se van, y no se cablea nada:
          // `cablearMargen` necesita los tres y aquí sólo queda el precio.
          if (!retirarEconomiaSiNoLaVe(ov)) {
            cablearMargen(
              ov.querySelector('[name="cost"]'),
              ov.querySelector('[name="price"]'),
              ov.querySelector('[name="margen"]'),
            );
          }
          _editSwitch = cablearTipoArticulo(ov, ov.querySelector('.quote-form-row'), null);
          ov.querySelector('#pf-edit-close').addEventListener('click', closeEditModal);
          ov.querySelector('#pf-edit-cancel').addEventListener('click', closeEditModal);
          ov.addEventListener('click', (e) => { if (e.target === ov) closeEditModal(); });

          ov.querySelector('#pf-edit-save').addEventListener('click', async (clic) => {
            if (!_editing) return;
            const body = ov.querySelector('.modal-body');
            const name = body.querySelector('[name="name"]').value.trim();
            const price = Number(body.querySelector('[name="price"]').value);
            // SCRUM-597 · el campo puede NO EXISTIR (sesión que no ve economía). Entonces la clave
            // no viaja, y el servidor además la ignora por rol: dos puertas, no una.
            const campoCoste = body.querySelector('[name="cost"]');
            const costRaw = campoCoste ? campoCoste.value.trim() : null;
            const providerRaw = body.querySelector('[name="providerId"]').value.trim();
            const description = body.querySelector('[name="description"]').value.trim();
            const sku = body.querySelector('[name="sku"]').value.trim();
            const supplierRef = body.querySelector('[name="supplierRef"]').value.trim();
            const unit = body.querySelector('[name="unit"]').value.trim();

            avisarEnLaEdicion('');
            if (!name) return avisarEnLaEdicion('El nombre es obligatorio.');
            if (!Number.isFinite(price) || price <= 0) return avisarEnLaEdicion('El precio debe ser mayor que 0.');

            const payload = {
              name,
              description: description || null,
              price,
              // SCRUM-609 · la EDICIÓN tampoco escribe ya el IVA. No se manda `vat: null` —eso
              // BORRARÍA el que hay al guardar cualquier otro cambio—: simplemente no viaja, y
              // `updateProduct` sólo toca las claves presentes. Dejar de escribir ≠ borrar.
              cost: costRaw === null ? undefined : (costRaw === '' ? null : Number(costRaw)),
              providerId: providerRaw === '' ? null : Number(providerRaw),
              // SCRUM-609 · el lado elegido. Viaja SIEMPRE (aunque sea null) porque el PUT
              // sólo toca las claves presentes: si no viajara, no se podría volver a «sin
              // clasificar» una vez declarado.
              itemKind: _editSwitch ? _editSwitch.leer() : null,
              // SCRUM-1008 · igual criterio: viaja siempre, vacío borra (como `description`).
              sku: sku || null,
              supplierRef: supplierRef || null,
              unit: unit || null,
            };

            const saveBtn = ov.querySelector('#pf-edit-save');
            const soltar = ocuparBoton(saveBtn);
            const acabar = tragarClicRepetido(clic);
            saveBtn.textContent = 'Guardando…';
            const guardado = _editing;
            try {
              await updateProduct(_editing.merchantId, _editing.id, payload);
              if (_editing === guardado) closeEditModal(); // SCRUM-1762ad · si ya han abierto otro producto, su ventana se queda
              avisarSinMover('success', 'Producto actualizado.');
              await refresh();
            } catch (e) {
              avisarEnLaEdicion(mensajeDeFalloCatalogo(e, 'Error actualizando.'), guardado);
            } finally {
              saveBtn.textContent = 'Guardar';
              soltar();
              acabar();
            }
          });

          return ov;
        }

        // SCRUM-1762ac · lo que falla en «Editar» se dice DENTRO de la ventana, que tapa el aviso de la página. Si mientras se guardaba
        // la cerraron, o abrieron otro producto, va en la página: en la ventana de otro, parecería suyo.
        function avisarEnLaEdicion(msg, guardado = _editing) {
          if (msg && _editing !== guardado) return avisarSinMover('error', msg);
          const caja = editOverlay.querySelector('#pf-edit-aviso');
          caja.textContent = msg;
          caja.hidden = !msg;
          if (msg && typeof caja.scrollIntoView === 'function') caja.scrollIntoView({ block: 'nearest' });
        }

        function openEditModal(it) {
          if (!editOverlay) editOverlay = buildEditModal();
          // SCRUM-785 · al cerrarse se DESCUELGA del `body` (ver `closeEditModal`), así que al
          // reabrir hay que volver a colgarlo. Se reengancha el MISMO nodo: sus campos y sus
          // oyentes siguen cableados desde `buildEditModal`, que sólo corre una vez.
          else if (!editOverlay.parentNode) document.body.appendChild(editOverlay);
          _editing = { merchantId: _merchantId, id: it.id };
          avisarEnLaEdicion('');

          const body = editOverlay.querySelector('.modal-body');
          body.querySelector('[name="name"]').value = it.name || '';
          body.querySelector('[name="price"]').value = it.price ?? '';
          // SCRUM-597 · con los campos retirados no hay nada que rellenar ni margen que pintar.
          const _coste = body.querySelector('[name="cost"]');
          const _margen = body.querySelector('[name="margen"]');
          if (_coste && _margen) {
          _coste.value = it.cost === null ? '' : String(it.cost);
          // SCRUM-609 · el margen NO se guarda: se DERIVA de coste y precio. Si no hay coste no
          // hay margen que enseñar, y el campo se queda vacío — que es «no se sabe», no 0.
          const mg = window.margenCatalogo.margenDesde(it.cost, it.price);
          _margen.value = mg === null ? '' : String(mg);
          // SCRUM-764 · al ABRIR. `cablearMargen` sólo pinta cuando alguien teclea, y aquí el
          // valor lo escribe la vista: sin esta línea, el artículo que ya está por debajo del
          // coste se abriría en negro y no se enseñaría hasta tocar un campo.
          pintarMargen(_margen);
          }
          body.querySelector('[name="description"]').value = it.description || '';
          body.querySelector('[name="sku"]').value = it.sku || '';
          body.querySelector('[name="supplierRef"]').value = it.supplierRef || '';
          body.querySelector('[name="unit"]').value = it.unit || '';

          // SCRUM-609 · EL LADO GUARDADO MANDA AL ABRIR, y esto es lo que hace que el switch
          // sirva de algo: uno que no lee lo guardado OLVIDA lo que elegiste en cuanto
          // recargas, y eso es peor que no tenerlo. Es la razón por la que este ticket paró
          // hasta tener columna.
          //
          // Se escribe DESPUÉS de rellenar los campos a propósito: `aplicarLado` decide mirando
          // si el campo tiene valor (invariante ② de CONT-01), así que necesita los valores ya
          // puestos. Al revés escondería un coste que estaba a punto de aparecer.
          if (_editSwitch) {
            _editSwitch.escribir(it.itemKind || null);
            _editSwitch.aplicar();
          }

          const provSel = body.querySelector('[name="providerId"]');
          provSel.innerHTML = '<option value="">— Sin proveedor —</option>';
          (_providers || []).forEach((p) => {
            const opt = document.createElement('option');
            opt.value = String(p.id);
            opt.textContent = p.name || `Proveedor #${p.id}`;
            provSel.appendChild(opt);
          });
          provSel.value = it.providerId == null ? '' : String(it.providerId);

          editOverlay.style.display = 'flex';
          body.querySelector('[name="name"]').focus();
        }

        function closeEditModal() {
          if (editOverlay) {
            editOverlay.style.display = 'none';
            // 🔴 SCRUM-785 · Y SE DESCUELGA DEL BODY. Esconderlo dejaba el nodo colgado para
            // siempre, y eso apaga el botón flotante de ayuda: `styles.css` tiene
            // `body:has(.modal-overlay) #tut-help-btn { display:none !important }`, y `:has()` es
            // ESTRUCTURAL — mira si el nodo EXISTE, no si se ve. Medido en Edge: con el residuo el
            // «?» computa `display:none` y caja 0×0; al borrarlo vuelve a `inline-block` 9,98×21.
            //
            // El atajo «N» ya no sufría por esto —SCRUM-777 hizo que la pieza mire visibilidad—,
            // pero esta segunda víctima NO pasa por la pieza: es CSS. Por eso el arreglo es aquí.
            //
            // ⚠️ SE DESCUELGA, NO SE DESTRUYE: `openEditModal` reutiliza este mismo nodo y lo
            // vuelve a colgar. `remove()` sólo lo separa del árbol.
            if (typeof editOverlay.remove === 'function') editOverlay.remove();
          }
          _editing = null;
        }
    
  
    // --- form create ---
    const form = document.createElement("div");
    form.className = "prod-alta";
    // ── SCRUM-609 (CAT-01) · QUÉ CAMBIA EN ESTE FORMULARIO ─────────────────────────────────
    //
    // SALE «IVA (0..1)». El tipo depende del trabajo y del destinatario, no del artículo: se fija
    // en la línea del documento, donde YA existe su sitio (`vatDefault`). Y pedirle una fracción
    // decimal a un fontanero era la mitad del defecto que abrió el ticket.
    //
    // 🔴 DEJAR DE ESCRIBIRLO NO ES BORRAR LO ESCRITO. El `vat` de los productos que ya existen se
    // queda donde está, huérfano y VISIBLE en la tabla de abajo. Borrarlo es migración
    // irreversible y espera su número de producción — el de cuántos lo tienen distinto del
    // `defaultVat` de su locale, que son los únicos tecleados a mano.
    //
    // ENTRA «Margen %», sobre PRECIO DE VENTA. No es obligatorio, y eso no es un detalle: medido
    // en este mismo ticket, 8 de 8 productos de hoy no tienen coste. Si el margen fuera
    // obligatorio, el catálogo que ya existe dejaría de poder guardarse.
    //
    // ⚠️ Y los comentarios de este bloque van AQUÍ y no dentro del literal de abajo: el DOM del
    // banco de vistas (`tests/_banco-vistas.mjs`) trae su propio parser de `innerHTML`, y ninguna
    // vista que monta llevaba un comentario HTML hasta hoy. El primero que puse reventó su
    // `querySelector`. No se cambia el banco por un comentario.
    form.innerHTML = `
      <div class="quote-block">
        <h3 class="quote-block-title">Nuevo producto</h3>
  
        <div class="quote-form-row">
        <div class="field">
          <label>Nombre *</label>
          <input name="name" placeholder="Ej: Detector de humos" />
        </div>

        <div class="field">
          <label>Precio *</label>
          <input name="price" type="number" step="0.01" min="0" placeholder="99.99" />
        </div>

        <div class="field">
          <label>Coste</label>
          <input name="cost" type="number" step="0.01" min="0" placeholder="60.00" />
        </div>

        <div class="field">
          <label>Margen %</label>
          <input name="margen" type="number" step="0.01" placeholder="70" />
        </div>

        <div class="field">
          <label>Proveedor</label>
          <select name="providerId">
            <option value="">— Sin proveedor —</option>
          </select>
        </div>
      </div>

        <div class="quote-form-row">
        <div class="field">
          <label>SKU</label>
          <input name="sku" placeholder="Código propio (opcional)" maxlength="60" />
        </div>

        <div class="field">
          <label>Referencia del proveedor</label>
          <input name="supplierRef" placeholder="Con la que la pide el proveedor (opcional)" maxlength="60" />
        </div>

        <div class="field">
          <label>Unidad</label>
          <input name="unit" placeholder="ud, m, h… (opcional)" maxlength="40" />
        </div>
      </div>

        <div class="field">
          <label>Descripción</label>
          <input name="description" placeholder="Texto opcional" />
        </div>

        <div class="prod-botones">
          <button class="btn btn-primary" type="button" id="pf-create-product">Crear producto</button>
        </div>
      </div>
    `;
    wrap.appendChild(form);
  
    const nameI = form.querySelector('input[name="name"]');
    const priceI = form.querySelector('input[name="price"]');
    // SCRUM-597 · fuera los dos campos si esta sesión no ve economía. ANTES de leerlos.
    retirarEconomiaSiNoLaVe(form);
    // SCRUM-609: el campo de IVA ya no existe en el alta. Entra el de margen.
    const margenI = form.querySelector('input[name="margen"]');

    /**
     * SCRUM-609 · el autocompletado coste ↔ margen ↔ precio. La aritmética NO vive aquí: está en
     * `margenCatalogo.js`, sin DOM y con su test. Aquí sólo se cablea.
     *
     * 🔴 Se escribe SÓLO el campo que el módulo devuelve, y nunca el que el usuario acaba de
     * tocar: pisarle lo que está tecleando es como se pierde un número a medio escribir.
     * Y «sólo precio» no autocompleta NADA — es un caso válido, no un formulario a medias.
     */
    function cablearMargen(campoCoste, campoPrecio, campoMargen) {
      const aplicar = (cambiado) => {
        const r = window.margenCatalogo.autocompletar({
          coste: campoCoste.value, precio: campoPrecio.value, margen: campoMargen.value,
        }, cambiado);
        if (r.precio !== null && cambiado !== 'precio') campoPrecio.value = String(r.precio);
        if (r.margen !== null && cambiado !== 'margen') campoMargen.value = String(r.margen);
        // 🔴 SIEMPRE, y también cuando no se ha escrito nada: si sólo se pintara al escribir, un
        // margen que pasa a positivo se quedaría en rojo para siempre.
        pintarMargen(campoMargen);
      };
      campoCoste.addEventListener('input', () => aplicar('coste'));
      campoPrecio.addEventListener('input', () => aplicar('precio'));
      // 🔴 También cuando el margen lo teclea el profesional. `aplicar('margen')` NO reescribe
      // ese campo —pisarle lo que está tecleando es el defecto que evita la línea de arriba—,
      // así que sin este `input` un «-50» escrito a mano no se pintaría.
      campoMargen.addEventListener('input', () => aplicar('margen'));
    }

    /**
     * SCRUM-764 · QUE EL MARGEN NEGATIVO SE VEA.
     *
     * `margenDesde(150, 100)` devuelve **−50** y hasta hoy la ficha lo enseñaba con la misma tinta
     * que un 30 %: mismo color, mismo borde, mismo fondo (medido en navegador). El profesional
     * firma un presupuesto perdiendo dinero y se entera al facturar.
     *
     * 🔴 SE AVISA, NO SE IMPIDE. Vender por debajo del coste es una decisión legítima —una oferta
     * gancho, un trabajo que se quiere ganar— y rechazarlo dejaría catálogos reales sin poder
     * guardarse. Es un ÁMBAR, no un rojo irreversible: se avisa, no se bloquea.
     *
     * 🔴 Y EL TRATAMIENTO NO SE INVENTA AQUÍ: es el que el producto YA aplica al margen del
     * trabajo en `quotesDetailView.js` (`data.margin >= 0 ? var(--brand) : var(--red-600)`, con
     * `--red-50` de fondo). Esto no estrena una política: pone al catálogo de acuerdo con una que
     * ya está en producción. Por eso no hace falta ni un texto nuevo — sólo color (regla 30).
     *
     * La regla de QUÉ es «bajo coste» no vive aquí: está en `margenCatalogo.bajoCoste`, con la
     * aritmética y con su test, para que dos pantallas no puedan decidirlo distinto.
     */
    const MARGEN_BAJO_COSTE = 'catalogo-margen--bajo-coste';
    function pintarMargen(campoMargen) {
      if (!campoMargen) return;
      campoMargen.classList.toggle(
        MARGEN_BAJO_COSTE, window.margenCatalogo.bajoCoste(campoMargen.value));
    }
    const costI = form.querySelector('input[name="cost"]');
    const providerSelect = form.querySelector('select[name="providerId"]');
    const descI = form.querySelector('input[name="description"]');
    const skuI = form.querySelector('input[name="sku"]');
    const supplierRefI = form.querySelector('input[name="supplierRef"]');
    const unitI = form.querySelector('input[name="unit"]');
    // SCRUM-1317 · sólo si los tres campos siguen ahí. A quien no ve economía se le han retirado
    // «Coste» y «Margen %» veinte líneas más arriba (SCRUM-597), y cablearlos lanzaba un
    // TypeError que dejaba al operario con la lista de productos VACÍA: `refresh()` no llegaba a
    // correr. Medido en Edge sobre main el 1-oct-2026. El modal de edición ya se protegía igual.
    if (costI && margenI) cablearMargen(costI, priceI, margenI);
    // SCRUM-609 · el switch del ALTA. Nace SIN lado marcado: null = «nadie lo ha declarado»,
    // y con null se ven todos los campos (invariante de CONT-01). Preseleccionar Producto
    // aqui declararia por el profesional en cada alta, que es lo que la columna nullable evita.
    const altaSwitch = cablearTipoArticulo(form, form.querySelector('.quote-form-row'), null);
    // ═══════════════════════════════════════════════════════════════════════════════════════
    // 🔴 ESTA PANTALLA **NO** LLEVA EL ATAJO «N», Y NO ES UN HUECO. Decisión del fundador,
    // 6-sep-2026 (SCRUM-769), con estas palabras:
    //
    //     «Colgar N de un botón que confirma es atar una tecla a un guardado. N abre, no guarda.»
    //
    // El motivo, medido antes de decidirlo: aquí NO hay un botón que ABRA un alta. El formulario
    // está SIEMPRE visible y este botón es su ENVÍO — lee los campos y crea. `atajoNuevo.registrar`
    // ata la tecla a `boton.click()`, así que la «N» intentaría crear con lo que hubiera escrito;
    // con el formulario vacío, dispararía un error en la cara del profesional.
    //
    // Por lo mismo, su RÓTULO tampoco se toca: «Nuevo producto» es lo que se lee para ABRIR un
    // alta, y aquí rotularía el botón que la CONFIRMA.
    //
    // ⛔ Si vienes a «arreglar el hueco»: no lo es. Lo que haría falta primero es un botón que
    //    abra el alta; entonces el atajo tendría a qué colgarse. Ver `docs/master/SCRUM-769.md`.
    // ═══════════════════════════════════════════════════════════════════════════════════════
    const createBtn = form.querySelector("#pf-create-product");
    // SCRUM-1338 · `POST /admin/products` exige admin desde SCRUM-614 (el catálogo es sólo lectura
    // para el operario) y este botón era el único de la pantalla que no lo sabía: se pulsaba y daba
    // 403. Mismo trato que Exportar, Importar, Editar y Desactivar de aquí mismo (SCRUM-89):
    // deshabilitado y con su nota, no oculto — la pantalla es suya; la acción, no (c.17829).
    if (window.appUserRole !== 'admin' && createBtn) {
      lockActionForRole(createBtn);
      createBtn.parentNode.insertAdjacentElement('afterend', roleLockedNote());
    }

    // --- table ---
    const tableWrap = document.createElement("div");
    tableWrap.className = "table-scroll";
    wrap.appendChild(tableWrap);
  
    const table = document.createElement("table");
    table.className = "table";
    table.innerHTML = `
    <thead>
    <tr>
      <th class="prod-col-id">ID</th>
      <th class="prod-col-nombre">Nombre</th> <!-- A18.4: los nombres largos del catálogo no se estrujan -->
      <th class="col-hide-mobile prod-col-proveedor">Proveedor</th>
      <th class="prod-col-importe">Precio</th>
      <th class="col-hide-mobile prod-col-iva">IVA</th>
      <th class="col-hide-mobile prod-col-importe">Coste</th>
      <th class="prod-col-activo">Activo</th>
      <th class="prod-col-acciones"></th>
    </tr>
  </thead>
      <tbody></tbody>
    `;
    tableWrap.appendChild(table);
  
    const tbody = table.querySelector("tbody");
  
    // --- api helpers ---
    async function getMerchantId() {
      // usa tu endpoint real
      const res = await fetch("/admin/merchant");
      if (!res.ok) throw new Error("No se pudo cargar /admin/merchant");
      const m = await res.json();
      if (!m || !m.id) throw new Error("merchant.id no disponible");
      return m.id;
    }
  
    async function listProducts(merchantId) {
      const res = await fetch(`/admin/products?merchantId=${encodeURIComponent(merchantId)}`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) throw new Error(data?.error || "Error listando productos");
      return data.items || [];
    }

    async function listProviders(merchantId) {
      const res = await fetch(`/admin/providers?merchantId=${encodeURIComponent(merchantId)}`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) throw new Error(data?.error || "Error listando proveedores");
      return data.items || [];
    }
  
    async function createProduct(merchantId, payload) {
      const res = await fetch(`/admin/products?merchantId=${encodeURIComponent(merchantId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) throw new Error(data?.error || "Error creando producto");
      return data.item;
    }
  
    async function updateProduct(merchantId, id, payload) {
      const res = await fetch(`/admin/products/${id}?merchantId=${encodeURIComponent(merchantId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) throw new Error(data?.error || "Error actualizando producto");
      return data.item;
    }
  
    // SCRUM-614: aquí vivía `deleteProduct`, el `fetch` con `method: "DELETE"`. Se retira con la
    // ruta que llamaba. Dejar el cliente sin su servidor no es inocuo: el día que alguien lo
    // vuelva a enganchar tendría un 404 y un mensaje de error donde había un borrado.

    function money(v) {
      if (v === null || typeof v === "undefined") return "—";
      const n = Number(v);
      if (!Number.isFinite(n)) return String(v);
      // P-A66-3: es-ES compartido — "60,00 €" en vez de "60.00"
      return fmtMoneyEs(n, (window.appLocale && window.appLocale.currency) || "EUR");
    }
  
    const botonDeEstado = new Map(); // SCRUM-1762y2 · id de producto → su botón de Activar/Desactivar

    function renderRows(items, merchantId) {
      tbody.innerHTML = "";
      botonDeEstado.clear();

      if (!items || items.length === 0) {
        const searching = !!String(searchI.value || "").trim() || !!onlyActiveI.checked;
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 8;
        td.innerHTML = '<div class="empty-state"><div class="empty-state-icon con-icono con-icono--producto"></div>'
          + '<div class="empty-state-title">' + (searching ? 'Sin productos para este filtro' : 'Crea tu catálogo de servicios') + '</div>'
          + '<div class="empty-state-desc">' + (searching ? 'Prueba con otra búsqueda o desactiva el filtro.' : fraseDelPais('Con tus servicios y precios guardados, montar un presupuesto es cuestión de segundos gracias al autocompletado.', 'Con tus servicios y precios guardados, montar una cotización es cuestión de segundos gracias al autocompletado.')) + '</div>' // APROBADO por el orquestador por delegación del fundador el 30-dic-2026 (SCRUM-1762 comentario 25439), 2
          + (searching ? '' : '<div class="prod-vacio-botones">'
            + '<button id="products-empty-catalog" class="btn-primary btn-sm">📚 Cargar el catálogo de mi gremio</button>'
            + '<button id="products-empty-cta" class="btn-secondary btn-sm">+ Añadir un servicio a mano</button>'
            + '</div><div class="prod-vacio-nota">25-30 servicios típicos con precios orientativos — todo editable después.</div>') + '</div>';
        tr.appendChild(td);
        tbody.appendChild(tr);
        const cta = td.querySelector('#products-empty-cta');
        if (cta) cta.addEventListener('click', () => {
          const nameInput = document.querySelector('input[name="name"]');
          if (nameInput) { nameInput.scrollIntoView({ behavior: 'smooth', block: 'center' }); nameInput.focus(); }
        });
        // A18.4 (AB4 "importar") × A17: catálogo del gremio en un clic
        const catBtn = td.querySelector('#products-empty-catalog');
        // SCRUM-365 · cargar el catalogo del gremio es admin-only en el servidor: son 25-30
        // conceptos de golpe, o sea el tarifario entero, no una linea. Al Operario se le veta con
        // su explicacion en vez de dejarle pulsar para que le devuelvan un 403.
        if (catBtn && esTecnico) {
          lockActionForRole(catBtn);
          catBtn.insertAdjacentElement('afterend', roleLockedNote());
        }
        // SCRUM-364 · el rescate: si no hay oficio, ofrece elegirlo en vez de morir en el catch.
        if (catBtn && !esTecnico) catBtn.addEventListener('click', (clic) => { const acabar = tragarClicRepetido(clic); cargarCatalogoDeGremio(catBtn, td, refresh).finally(acabar); });
        setCount(searching ? "0 resultados" : "0 productos");
        return;
      }

      setCount(items.length + " producto" + (items.length !== 1 ? "s" : ""));

      items.forEach((it) => {
        const tr = document.createElement("tr");
        tr.className = "prod-fila";
  
        const vatPct = (it.vat === null || typeof it.vat === "undefined")
          ? "—"
          : fmtTipoIvaEs(it.vat) + " %";
        const activePill = it.isActive
          ? '<span class="status-pill status-pill-accepted">ACTIVO</span>'
          : '<span class="status-pill status-pill-draft">INACTIVO</span>';

        tr.innerHTML = `
        <td class="prod-fila-id">${it.id}</td>
        <td class="prod-fila-nombre">
          <div class="prod-nombre"></div>
          <div class="prod-descripcion"></div>
        </td>
        <td class="col-hide-mobile prod-fila-celda-proveedor"><div class="prod-fila-proveedor" data-label="Proveedor"></div></td>
        <td class="amount prod-importe prod-fila-precio">${money(it.price)}</td>
        <td class="col-hide-mobile prod-fila-iva" data-label="IVA">${vatPct}</td>
        <td class="amount-muted col-hide-mobile prod-importe prod-fila-coste" data-label="Coste">${money(it.cost)}</td>
        <td class="prod-fila-activo">${activePill}</td>
        <td class="prod-fila-acciones"></td>
      `;
        // SCRUM-1762w · se cortan a dos renglones, así que van también enteros en `title`. Y como TEXTO: son lo que alguien
        // escribió o importó de un CSV, y dentro de la plantilla se leían como marcado.
        [[".prod-nombre", it.name || ""], [".prod-descripcion", it.description || ""], [".prod-fila-proveedor", it.provider?.name || "—"]]
          .forEach(([sitio, texto]) => {
            const pieza = tr.querySelector(sitio);
            pieza.textContent = texto;
            if (texto) pieza.title = texto;
          });
  
        const actionsTd = tr.lastElementChild;
        const actionsDiv = document.createElement("div");
        actionsDiv.className = "prod-fila-botones";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn btn-secondary btn-sm";
        editBtn.textContent = "Editar";

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "btn btn-secondary btn-sm";
        toggleBtn.textContent = it.isActive ? "Desactivar" : "Activar";

        // ── SCRUM-614 · EL BOTÓN «Borrar» SE RETIRA ──────────────────────────────────────
        // Decisión del fundador delegada en el asesor (1-sep-2026). Aquí vivía un DELETE FÍSICO
        // —`prisma.product.delete`— y «Desactivar» ya estaba justo al lado sin que nada empujara
        // hacia la opción reversible.
        //
        // Lo irreversible es lo caro, y con DOC-08 esa fila pasa a ser donde está escrito el
        // margen: `cost` no sale por NINGUNA vía que el merchant pueda usar —ni el CSV del
        // tarifario, que lo filtra del `select`, ni los seis datasets del ZIP, que no incluyen el
        // catálogo—, así que borrar destruía el único registro sin recuperación.
        //
        // 🛑 Y QUEDA UNA CONSECUENCIA VIVA, que no se tapa: `@@unique([merchantId, nameSearch])`
        // NO mira `isActive`, así que un producto desactivado SIGUE OCUPANDO SU NOMBRE y hoy no
        // queda ninguna forma de liberarlo. El diff que lo arregla está preparado y PARADO —
        // `prisma/schema.prisma` es de los fundadores. Ver `docs/master/SCRUM-614.md`.

        actionsDiv.appendChild(editBtn);
        actionsDiv.appendChild(toggleBtn);
        actionsTd.appendChild(actionsDiv);

        // SCRUM-614 · el Operario SÓLO VE: editar y retirar pasan a admin. Se VETA en vez de
        // ocultar, con el mismo helper y el mismo copy ya aprobado que usan export/import cuatro
        // pantallas más arriba (SCRUM-89) — un botón que desaparece no explica nada.
        //
        // ⚠️ «Desactivar» es `PUT` con `isActive`, o sea el MISMO verbo que «Editar». Desde fuera
        // parecen dos cosas; no lo son, y por eso los dos se cierran juntos.
        if (esTecnico) {
          lockActionForRole(editBtn);
          lockActionForRole(toggleBtn);
        }
  
        editBtn.addEventListener("click", (clic) => {
          // SCRUM-1762y2 · el segundo clic caía fuera de la ventana recién abierta, y la cerraba.
          const acabar = tragarClicRepetido(clic);
          setAlert(null, "");
          openEditModal(it);
          acabar();
        });
  


  
        botonDeEstado.set(it.id, toggleBtn);
        toggleBtn.dataset.repite = `estado-${it.id}`;
        toggleBtn.addEventListener("click", async (clic) => {
          const conFoco = document.activeElement === toggleBtn;
          const soltar = ocuparBoton(toggleBtn);
          const acabar = tragarClicRepetido(clic);
          try {
            // SCRUM-1762y · el aviso anterior NO se quita aquí: al irse subían las filas, y el segundo clic caía en otro producto.
            await updateProduct(merchantId, it.id, { isActive: !it.isActive });
            avisarSinMover("success", "Estado actualizado.");
            await refresh();
          } catch (e) {
            // SCRUM-631 · El cliente SABE que estaba ACTIVANDO, asi que puede elegir el texto sin
            // que el servidor invente un codigo nuevo (regla 27). El 409 es el mismo `name_duplicate`
            // del alta; lo que cambia es la accion que lo provoco, y por eso cambia la frase.
            const activando = !it.isActive;
            const codigo = String((e && e.message) == null ? "" : e.message).trim();
            avisarSinMover("error", activando && codigo === PV_COD_NOMBRE_DUPLICADO
              ? PV_NOMBRE_ACTIVO_DUPLICADO
              : mensajeDeFalloCatalogo(e, "Error actualizando estado."));
          } finally {
            soltar();
            acabar();
            // SCRUM-1762y2 · la lista se ha repintado: el foco va al botón nuevo de ESTE producto, si nadie se ha ido a otro sitio.
            const nuevo = botonDeEstado.get(it.id);
            const enNadie = !document.activeElement || document.activeElement === document.body;
            if (conFoco && enNadie && nuevo && nuevo !== toggleBtn && nuevo.isConnected) nuevo.focus({ preventScroll: true });
          }
        });
  
        // SCRUM-614: aquí colgaba el manejador del «Borrar». Se va con el botón.

        tbody.appendChild(tr);
      });
    }
  
    let _merchantId = null;
    let _providers = [];

    // SCRUM-2184 · mismo criterio que `searchProducts` en el servidor: el SKU exacto delante, luego
    // la referencia del proveedor exacta, luego todo lo demás. `q` llega ya en minúsculas.
    function rangoDeCodigo(p, q) {
      if (String(p.sku || "").toLowerCase() === q) return 0;
      if (String(p.supplierRef || "").toLowerCase() === q) return 1;
      return 2;
    }
  
    // SCRUM-1762w · si la carga falla, la tabla (con su esqueleto) y el «Cargando…» no se ven: el aviso de error ya lo dice.
    function dejarDeCargar() {
      tableWrap.hidden = true;
      if (botonDeEstado.size) uiSkeletonRows(tbody, 8, 6); // los productos de antes ya no valen: lo que haya al volver, desde cero
      botonDeEstado.clear();
      setCount("");
    }

    // SCRUM-1762x · la carga inicial, «Recargar», el buscador y «Solo activos» fallan igual: `dejarDeCargar()` y este aviso.
    // El texto, por `mensajeParaPersona`: sin red, `e.message` es el «Failed to fetch» del navegador.
    // Si lo que hay puesto es un éxito («Producto creado.»), NO se pisa: el fallo de la lista va en su propia caja, debajo. Se
    // hizo una cosa y falló otra, y quien solo leyera el error volvería a crear el producto.
    let cajaDeCarga = null;
    function avisarFalloDeCarga(e, respaldo) {
      quitarCajaDeCarga();
      if (alert.hidden || !alert.classList.contains("success")) {
        setAlert("error", mensajeParaPersona(e, respaldo));
        avisoDeCarga = true;
        return;
      }
      cajaDeCarga = document.createElement("div");
      cajaDeCarga.className = "alert error";
      cajaDeCarga.setAttribute("role", "alert");
      cajaDeCarga.textContent = mensajeParaPersona(e, respaldo);
      alert.insertAdjacentElement("afterend", cajaDeCarga);
    }
    function quitarCajaDeCarga() {
      if (cajaDeCarga) cajaDeCarga.remove();
      cajaDeCarga = null;
    }

    // SCRUM-1762x · pinta la lista y NO lanza: si falla, lo dice aquí. La llaman la entrada, el buscador, «Solo activos» y las
    // acciones que YA fueron bien (guardar, activar, crear, importar, cargar el catálogo): lo hecho sigue hecho aunque la lista caiga.
    async function refresh() {
      try {
        await leerLista();
      } catch (e) {
        dejarDeCargar();
        avisarFalloDeCarga(e, "Error cargando productos.");
        devolverAviso(); // van los dos juntos, en su sitio
        // En el móvil «Crear producto» queda por debajo de los avisos: sin esto se ve un formulario vacío y nada más.
        if (cajaDeCarga && typeof alert.scrollIntoView === "function") alert.scrollIntoView({ block: "center" });
      }
    }

    // SCRUM-1762x · solo pinta la ÚLTIMA petición, también si falla: es el turno de Presupuestos (SCRUM-1762q).
    let turnoDeCarga = 0;

    async function leerLista() {
      const turno = ++turnoDeCarga;
      const caducada = () => turno !== turnoDeCarga || wrap.isConnected === false;
      try {
        await cargar(caducada);
      } catch (e) {
        if (caducada()) return;
        throw e;
      }
    }

    async function cargar(caducada) {
      tableWrap.hidden = false;
      setCount("Cargando…");
      // SCRUM-1762y2 · con productos ya pintados NO se pone el esqueleto: la página encogía y las filas cambiaban de sitio bajo el dedo.
      if (!botonDeEstado.size) uiSkeletonRows(tbody, 8, 6);
      const merchantId = _merchantId || (_merchantId = await getMerchantId());

      // SCRUM-1317 · sólo el admin pide los proveedores. `GET /admin/providers` pasa a admin, y
      // con las dos peticiones en el mismo `Promise.all` su 403 se llevaba por delante la lista
      // de productos del operario, que sí es suya (S1). Los proveedores sólo alimentan el
      // desplegable del alta y de la edición, que él no puede usar desde SCRUM-614.
      const [items, providers] = await Promise.all([
        listProducts(merchantId),
        window.appUserRole === 'admin' ? listProviders(merchantId) : [],
      ]);
      if (caducada()) return;
      if (avisoDeCarga) setAlert(null, "");
      quitarCajaDeCarga();

      _providers = Array.isArray(providers) ? providers : [];

      if (providerSelect) {
        const currentValue = providerSelect.value;
        providerSelect.innerHTML = `<option value="">— Sin proveedor —</option>`;

        _providers.forEach((p) => {
          const opt = document.createElement("option");
          opt.value = String(p.id);
          opt.textContent = p.name || `Proveedor #${p.id}`;
          providerSelect.appendChild(opt);
        });

        if (currentValue) {
          providerSelect.value = currentValue;
        }
      }

      const q = String(searchI.value || "").trim().toLowerCase();
      const onlyActive = !!onlyActiveI.checked;

      const filtered = items.filter((p) => {
        if (onlyActive && !p.isActive) return false;
        if (!q) return true;
        const codigos = [p.sku, p.supplierRef].map((c) => String(c || "").toLowerCase());
        if (codigos.some((c) => c.startsWith(q))) return true;
        const hay = `${p.name || ""} ${p.description || ""}`.toLowerCase();
        return hay.includes(q);
      });
      // El código exacto, el primero; el resto se queda en su orden (`sort` es estable).
      if (q) filtered.sort((a, b) => rangoDeCodigo(a, q) - rangoDeCodigo(b, q));

      renderRows(filtered, merchantId);
    }
  
    reloadBtn.addEventListener("click", async () => {
      try {
        setAlert(null, "");
        await leerLista();
      } catch (e) {
        dejarDeCargar();
        avisarFalloDeCarga(e, "Error recargando.");
      }
    });

    exportBtn.addEventListener("click", async () => {
      try {
        setAlert(null, "");
        const merchantId = _merchantId || (_merchantId = await getMerchantId());
        const url = `/admin/products/export?merchantId=${encodeURIComponent(merchantId)}`;
        window.open(url, "_blank");
      } catch (e) {
        setAlert("error", mensajeDeFalloCatalogo(e, "Error exportando."));
      }
    });

  

    // SCRUM-2050 · la vista previa editable, con sus preguntas (`importadorCatalogo.js`).
    importBtn.addEventListener("click", () => {
      setAlert(null, "");
      abrirImportadorCatalogo("productos", { alTerminar: refresh });
    });

    createBtn.addEventListener("click", async (clic) => {
      const soltar = ocuparBoton(createBtn);
      const acabar = tragarClicRepetido(clic);
      try {
        setAlert(null, "");
  
        const merchantId = _merchantId || (_merchantId = await getMerchantId());
  
        const name = String(nameI.value || "").trim();
        const price = Number(priceI.value);
        const costRaw = String(costI.value || "").trim();
        const providerRaw = String(providerSelect?.value || "").trim();
        const description = String(descI.value || "").trim();
        const sku = String(skuI?.value || "").trim();
        const supplierRef = String(supplierRefI?.value || "").trim();
        const unit = String(unitI?.value || "").trim();

        if (!name) return setAlert("error", "El nombre es obligatorio.");
        if (!Number.isFinite(price) || price <= 0) return setAlert("error", "El precio debe ser mayor que 0.");

        const payload = {
          name,
          description: description || null,
          price,
          // SCRUM-609: el alta DEJA DE ESCRIBIR el IVA. No se manda: no es que se mande null,
          // es que el campo ya no existe. El `vat` de lo que ya hay no se toca.
          cost: costRaw === "" ? null : Number(costRaw),
          providerId: providerRaw === "" ? null : Number(providerRaw),
          // SCRUM-609 · el lado elegido, o null si nadie tocó el switch.
          itemKind: altaSwitch.leer(),
          // SCRUM-1008 · la ficha del artículo: código propio, referencia del proveedor y unidad.
          sku: sku || null,
          supplierRef: supplierRef || null,
          unit: unit || null,
        };

        await createProduct(merchantId, payload);

        nameI.value = "";
        priceI.value = "";
        margenI.value = "";
        costI.value = "";
        // SCRUM-764 · vaciar el campo no le quita la clase: sin esto, el formulario recién
        // limpiado se queda en rojo para el alta siguiente, avisando de un margen que ya no hay.
        pintarMargen(margenI);
        if (providerSelect) providerSelect.value = "";
        descI.value = "";
        if (skuI) skuI.value = "";
        if (supplierRefI) supplierRefI.value = "";
        if (unitI) unitI.value = "";
  
        setAlert("success", "Producto creado.");
        await refresh();
      } catch (e) {
        setAlert("error", mensajeDeFalloCatalogo(e, "Error creando producto."));
      } finally {
        soltar();
        acabar();
        // SCRUM-1762y · en el móvil el aviso queda por encima de la pantalla. Con «nearest», si ya se ve la página no se mueve.
        // Con la lista caída ya lo ha traído `refresh()`.
        if (!cajaDeCarga && !alert.hidden && typeof alert.scrollIntoView === "function") alert.scrollIntoView({ block: "nearest" });
      }
    });
  



    let esperaDeBusqueda = null;
    searchI.addEventListener("input", () => { clearTimeout(esperaDeBusqueda); esperaDeBusqueda = setTimeout(refresh, 300); });
    onlyActiveI.addEventListener("change", refresh);


    // init
    refresh();
  }
  
// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-364 · CARGAR EL CATÁLOGO CUANDO NO HAY OFICIO
//
// EL DEFECTO, medido: `trade` se captura en UN SOLO SITIO de todo el producto —el paso 1 del
// asistente de alta— y no es editable en ninguna pantalla. Quien lo saltó se queda sin oficio
// PARA SIEMPRE, porque el asistente queda marcado como completado y no vuelve a salir. Este
// botón llamaba a `load-catalog` con `{}`, el servidor respondía 400 `trade_required`, y la
// pantalla decía «No se pudo cargar el catálogo. Inténtalo de nuevo.» — pidiéndole al usuario
// que repitiera algo que no iba a funcionar nunca. Medido en producción el 5-ago-2026: 8 de 13
// merchants sin oficio, 4 de ellos cuentas reales y 2 con actividad (una de pago, con 31
// presupuestos y 6 facturas emitidas desde mayo).
//
// EL SERVIDOR NO SE TOCA, y no hace falta: `load-catalog` ya acepta `req.body?.trade ||
// merchant.trade`. Con oficio guardado, mandar `{}` YA funciona hoy. Lo que faltaba no era el
// dato en la petición: era **poder elegirlo**, porque el front no tenía de dónde sacarlo.
//
// LO QUE NO SE HACE, a propósito: no se sustituye ni se borra nada. El servidor ya lo garantiza
// —con 2 o más productos devuelve `already_has_products` y no toca el catálogo—, así que lo que
// aquí falta no es una protección, es DECIRLO. De ahí el aviso antes de cargar.
// ═══════════════════════════════════════════════════════════════════════════════════════════

// SCRUM-1762y2 · EL SEGUNDO CLIC DE UN DOBLE CLIC NO HACE NADA. Desactivar el botón no basta: con el servidor rápido la lista ya se ha
// repintado, o la ventana se ha cerrado, y ese clic cae en lo que haya ahora debajo: el botón contrario, o el de otro producto.
// Mientras se envía, y hasta un momento después de `acabar()`, se traga lo repetido:
//   · con ratón o dedo, el clic en el MISMO SITIO de la pantalla, sea lo que sea lo que haya debajo;
//   · con teclado (`detail` 0) no hay sitio, todos llegan con (0, 0): el del MISMO BOTÓN, o el repintado con su mismo `data-repite`.
// Lo demás pasa siempre: otro producto, «Solo activos», «Cancelar». Cada clic tragado alarga la espera, por el Enter mantenido.
const PV_REPETIDO_MS = 600; // un doble clic lento son 500; un cambio hecho a propósito llega más tarde
const PV_MISMO_SITIO_PX = 40; // lo que se mueve el dedo entre dos toques; la fila de al lado está más lejos
function tragarClicRepetido(primero) {
  let reloj = 0;
  let acabado = false;
  const boton = primero.currentTarget || primero.target; // se lee ya: tras el primer `await`, `currentTarget` es null
  const mismoBoton = (n) => n === boton || (!!n.dataset && !!n.dataset.repite && n.dataset.repite === boton.dataset.repite);
  const cerca = (a, b) => Math.abs(a - b) <= PV_MISMO_SITIO_PX;
  const esRepetido = (e) => {
    if (e.detail === 0 || primero.detail === 0) return mismoBoton(e.target);
    if (e === primero || !cerca(e.clientX, primero.clientX) || !cerca(e.clientY, primero.clientY)) return;
    return true;
  };
  const tragar = (e) => {
    if (!esRepetido(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (acabado) acabar();
  };
  // El foco lo da el `mousedown`, antes del clic: sin esto se iba al botón de otro producto, el que ha quedado debajo.
  const sinFoco = (e) => { if (esRepetido(e)) e.preventDefault(); };
  function acabar() {
    acabado = true;
    clearTimeout(reloj);
    reloj = setTimeout(() => {
      document.removeEventListener('click', tragar, true);
      document.removeEventListener('mousedown', sinFoco, true);
    }, PV_REPETIDO_MS);
  }
  document.addEventListener('click', tragar, true);
  document.addEventListener('mousedown', sinFoco, true);
  return acabar;
}

// SCRUM-1762y2 · EL AVISO DE UNA FILA flota arriba: se ve con la página bajada y no mueve las filas. Si había otro aviso en su sitio, su
// hueco se queda. Al rato vuelve a ese hueco, y si no lo había se va. La usan Productos y Proveedores (SCRUM-1762ab), cada una con su
// caja y su `setAlert`, que tiene que empezar por `devolverAviso()`. Las clases cuelgan del `data-lista` de cada pantalla.
function avisoSinMover(alert, setAlert) {
  let hueco = null;
  let relojDelAviso = 0;
  function devolverAviso() {
    clearTimeout(relojDelAviso);
    alert.classList.remove("prod-aviso-fijo");
    if (hueco) hueco.remove();
    hueco = null;
  }
  return {
    devolverAviso,
    avisarSinMover(type, msg) {
      let sitio = hueco;
      if (!alert.hidden && !alert.classList.contains("prod-aviso-fijo")) {
        sitio = document.createElement("div");
        sitio.className = "prod-aviso-hueco";
        sitio.setAttribute("aria-hidden", "true");
        sitio.textContent = alert.textContent;
        alert.insertAdjacentElement("afterend", sitio);
      }
      hueco = null; // para que `setAlert` no lo quite
      setAlert(type, msg);
      hueco = sitio;
      alert.classList.add("prod-aviso-fijo");
      relojDelAviso = setTimeout(() => (hueco ? devolverAviso() : setAlert(null, "")), duracionToast(msg, type) || 15000);
    },
  };
}

// SCRUM-1762y · mientras se envía, el botón no puede mandar otra vez, ni con el ratón ni con Enter. Devuelve cómo soltarlo.
// Un botón desactivado pierde el foco: si lo tenía y nadie se ha ido a otro sitio, vuelve a él sin mover la página.
function ocuparBoton(btn) {
  const conFoco = document.activeElement === btn;
  btn.disabled = true;
  return () => {
    btn.disabled = false;
    const ahora = document.activeElement;
    if (conFoco && btn.isConnected && (!ahora || ahora === document.body)) btn.focus({ preventScroll: true });
  };
}

const PV_TXT_CARGAR = '📚 Cargar el catálogo de mi gremio';

/** Pide el catálogo. Si el merchant no tiene oficio, ofrece elegirlo en vez de fallar. */
async function cargarCatalogoDeGremio(btn, contenedor, refresh) {
  const soltar = ocuparBoton(btn);
  btn.textContent = 'Cargando catálogo…';
  try {
    if (!await pedirCatalogo(undefined, refresh, btn)) soltar();
  } catch (e) {
    btn.textContent = PV_TXT_CARGAR;
    soltar();
    // Se ramifica por CÓDIGO, no por el texto del mensaje: `api.js` deja el código del servidor
    // en `err.code` justo para esto.
    if (e && e.code === 'trade_required') {
      pedirOficio(btn, contenedor, refresh);
      return;
    }
    if (typeof showToast === 'function') showToast('No se pudo cargar el catálogo. Inténtalo de nuevo.', 'error');
  }
}

/** La llamada al servidor y la lectura de su respuesta. Separada para no repetirla en dos sitios. */
async function pedirCatalogo(trade, refresh, btn) {
  const cuerpo = trade ? { trade } : {};
  const r = await apiRequest('/admin/products/load-catalog', { method: 'POST', body: JSON.stringify(cuerpo) });
  if (r.inserted > 0) {
    if (typeof showToast === 'function') {
      showToast('✓ ' + r.inserted + ' servicios cargados' + (r.templates ? ' + ' + r.templates + ' plantillas' : '') + ' — precios orientativos, edítalos a tu gusto');
    }
    await refresh();
    return true;
  }
  if (btn) btn.textContent = PV_TXT_CARGAR;
  if (typeof showToast === 'function') {
    // SCRUM-338 (residuo) · `already_has_products` NO es un fallo: es el servidor protegiendo lo
    // que el profesional ya tiene (con 2 o más productos no carga y no borra nada). Decirle «no
    // se pudo» es contarle un error donde hubo una decisión a su favor, y encima le deja sin
    // saber qué pasa con su catálogo. Los tres casos son distintos y ahora se distinguen.
    //
    // 🔴 MICROCOPY PENDIENTE (regla 30): el texto del caso nuevo está marcado. Lo que tiene que
    // decir, en la entrada `docs/master/SCRUM-313.md`.
    const MSG = {
      // Microcopy APROBADA por el orquestador por delegación del fundador (SCRUM-1215 comentario
      // 17507, 29-sep-2026). Sin «aún»: no hay catálogo encargado para ese gremio. Sólo la ve el
      // admin (/load-catalog es requireRole('admin')), que tiene «Nuevo producto» e «Importar productos».
      no_catalog_for_trade: 'Tu gremio no tiene catálogo predefinido — añade servicios a mano o importa un CSV.',
      // Microcopy APROBADA por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1656 comentario 24610), literal.
      already_has_products: 'Tu catálogo ya tiene productos, así que no hemos cargado la plantilla. Tus precios siguen como estaban.',
    };
    const msg = MSG[r.skipped] || 'No se pudo cargar el catálogo.';
    // El caso protegido se anuncia como AVISO ('warn'), no como error: no ha fallado nada, pero
    // tampoco se ha cargado. 'ok' seria mentira (parece exito) y 'info' NO EXISTE -- showToast
    // solo admite ok|warn|error y cualquier otra cosa cae al verde de exito (api.js:111).
    showToast(msg, r.skipped === 'already_has_products' ? 'warn' : 'error');
  }
  return false;
}

/**
 * El rescate: elegir oficio aquí mismo, sin volver a un asistente que ya no se puede abrir.
 *
 * La lista sale de `window.OB_TRADES` (SCRUM-364, publicada por `onboardingView.js`) y NO se
 * escribe aquí: el censo de SCRUM-310 encontró tres listas del mismo gremio a mano y ésta habría
 * sido la cuarta. Si por lo que sea no está disponible, se dice y no se inventa media lista.
 */
function pedirOficio(btn, contenedor, refresh) {
  if (contenedor.querySelector('#products-trade-picker')) return; // ya está abierto
  const oficios = Array.isArray(window.OB_TRADES) ? window.OB_TRADES : null;
  if (!oficios || oficios.length === 0) {
    if (typeof showToast === 'function') showToast('No se pudo cargar el catálogo.', 'error');
    return;
  }

  const caja = document.createElement('div');
  caja.id = 'products-trade-picker';
  caja.className = 'prod-oficio';
  caja.innerHTML =
    '<label for="products-trade-select" class="prod-oficio-etiqueta">Tu oficio</label>'
    + '<select id="products-trade-select">'
    + '<option value="">Selecciona…</option>'
    + oficios.map((t) => '<option value="' + t.value + '">' + t.label + '</option>').join('')
    + '</select>'
    // PROCEDENCIA NO CONSTA (SCRUM-1652): la sesión lo dio por bueno el 5-ago-2026 (9d08356aa). Va ANTES de cargar, no después: dice lo
    // que va a pasar y que lo suyo no se toca. El defecto de hoy no es que destruya —no lo
    // hace—, es que no lo dice.
    + '<p class="prod-oficio-nota">'
    + 'Cargamos los conceptos de tu oficio. Lo que ya tengas en tu catálogo se queda como está.</p>'
    + '<button id="products-trade-ok" class="btn-primary btn-sm">Cargar catálogo</button>';
  btn.insertAdjacentElement('afterend', caja);

  const sel = caja.querySelector('#products-trade-select');
  const ok  = caja.querySelector('#products-trade-ok');
  sel.focus();
  ok.addEventListener('click', async () => {
    const trade = sel.value;
    if (!trade) { sel.focus(); return; }
    const soltar = ocuparBoton(ok);
    btn.disabled = true; // el de arriba carga lo mismo
    ok.textContent = 'Cargando…';
    try {
      // Se GUARDA el oficio antes de cargar: si solo se mandara en la petición, el usuario
      // volvería a quedarse sin él en cuanto cerrara la pantalla — que es el defecto que este
      // ticket cierra, repetido con más pasos.
      await updateMerchantProfile({ trade });
      const cargado = await pedirCatalogo(trade, refresh, null);
      if (cargado) caja.remove();
      else { ok.textContent = 'Cargar catálogo'; btn.disabled = false; soltar(); }
    } catch (e) {
      ok.textContent = 'Cargar catálogo';
      btn.disabled = false;
      soltar();
      if (typeof showToast === 'function') showToast('No se pudo cargar el catálogo. Inténtalo de nuevo.', 'error');
    }
  });
}
