// public/dashboard/js/quotesView.js

// VZ-3: si la descripción del presupuesto entró por VOZ (modal Sugerir con IA),
// el create lleva created_via='voice' (telemetría V0-3). Se resetea por render.
let quoteFormCreatedVia = 'text';

// SCRUM-1188/1219 · lo que una plantilla guarda de las condiciones de cobro (cabe en `payment_terms`);
// `''` es «Sin condiciones específicas» (1219). «CUSTOM» no: sus tramos no tienen columna ahí.
const CONDICIONES_QUE_GUARDA_UNA_PLANTILLA = ['FULL_UPFRONT', 'FIFTY_FIFTY', 'MANUAL', ''];

/**
 * SCRUM-140: `template` llega como ARGUMENTO EXPLÍCITO (antes por
 * `sessionStorage['pf_load_template']`, un canal global e implícito).
 *
 * Lo que desaparece al hacerlo así, y no por defenderse mejor:
 *   · el ORDEN deja de ser una variable — no hay "escribe antes de navegar" que respetar
 *     (el off-by-one de SCRUM-134 era exactamente eso);
 *   · no hay estado residual que consumir → no existe la plantilla HUÉRFANA;
 *   · sobra el sello de frescura `_ts` y su umbral de 15 s, que era una heurística temporal
 *     (una navegación lenta podía descartar una plantilla legítima);
 *   · el acoplamiento queda VISIBLE en la firma: antes nada decía que el contenido de esta
 *     vista podía venir de otra.
 *
 * `null`/omitido = presupuesto en blanco. Es de un solo uso: no se guarda en `window.appState`.
 */
function renderQuotesView(container, template, documentoSuelto) {
  // SCRUM-1274 · EL PRESUPUESTO QUE NACE DESDE UN TRABAJO. «Hacer presupuesto» en la ficha del Trabajo
  // abría esta pantalla sin estado, y al aceptarlo `ensureJobForQuote` creaba un SEGUNDO Trabajo para
  // la misma obra. El servidor ya sabe engancharlo (`job_id`, SCRUM-195): aquí solo se le manda.
  // Viene con su cliente, que se deja elegido; si el profesional lo cambia, el `job_id` NO viaja (el
  // servidor comprueba el negocio, no el cliente, y un presupuesto de otro cliente no es de esta obra).
  // ⚠️ Viaja DENTRO de `template` (`template.deTrabajo`) y no como cuarto argumento: la firma está
  // fijada por SCRUM-140 y por la garantía de la regla 29 de SCRUM-600b. Sin `lines`, `template` no
  // carga nada de plantilla (ver «if (template && Array.isArray(template.lines)…»), así que no hay
  // aviso de «Plantilla cargada» ni líneas fantasma.
  const origen = template && template.deTrabajo;
  const trabajoDeOrigen = (origen && Number.isInteger(Number(origen.jobId)) && Number(origen.jobId) > 0)
    ? { jobId: Number(origen.jobId), customerId: origen.customerId != null ? String(origen.customerId) : null }
    : null;
  // SCRUM-2014 Pieza 2 · LA FACTURA DEL TRABAJO. Con `deTrabajo.emitir` (lo pone «Abrir factura» de
  // `presupuestoDelTrabajo.js`), el documento suelto NO se emite por `/admin/invoices`: se emite por esa
  // función, que lo manda a `POST /admin/jobs/:id/facturar` con los partes y gastos ELEGIDOS, y el servidor
  // los marca en la misma transacción (el candado de SCRUM-1986). Solo en documento suelto: el presupuesto
  // no emite nada. Viaja en `template` por lo mismo que `deTrabajo` (la firma la fija SCRUM-140).
  const emitirDelTrabajo = documentoSuelto === true && trabajoDeOrigen && typeof origen.emitir === "function"
    ? origen.emitir
    : null;
  container.innerHTML = "";
  quoteFormCreatedVia = 'text';

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-600 (DOC-10) · ESTA PÁGINA SIRVE A DOS DOCUMENTOS. Firma del fundador (24-ago-2026).
  //
  // LA VÍCTIMA: hacer una factura suelta metía al profesional en un modal de 560 px con DIEZ
  // controles —cliente, concepto, cantidad, precio, IVA— sin vista previa, mientras el
  // presupuesto tenía una PÁGINA de 37 controles con vista previa en vivo al lado. El mismo
  // profesional, el mismo trabajo, dos productos distintos.
  //
  // `documentoSuelto === true` ⇒ el formulario construye el DOCUMENTO SUELTO. Cómo se llama ese
  // documento —factura o justificante— NO se decide aquí: lo decide `rotulosDelDocumento`, que
  // lee el veredicto que el servidor ya mandó. Un `if` sobre el estado fiscal de alguien escrito
  // en esta vista sería el defecto que SCRUM-776 vino a cerrar.
  //
  // ── 🔴 LA REGLA QUE DECIDE QUÉ SE PINTA, Y NO ES UNA LISTA DE GUSTOS ──────────────────
  // Un control aparece en modo documento suelto **si y sólo si su dato sobrevive al emisor**.
  // `validarFacturaSuelta` reconstruye cada línea como `{concept, qty, price, tax}` y el resto
  // lo DESCARTA EN SILENCIO — medido y fijado en SCRUM-616. Así que las condiciones de pago, el
  // envío, el suplido, el coste y los descuentos no se pintan: recogerlos sería pedirle al
  // profesional datos que el servidor tira sin decírselo, que es peor que el modal estrecho.
  //
  // ⚠️ Y ESO NO SE ARREGLA AQUÍ: ampliar lo que la factura admite es camino de emisión
  // (reglas 29/38) y puede tocar `prisma/schema.prisma`, que es del fundador. Se declara y se
  // para. Lo que este ticket hace es front, y sólo front.
  //
  // 🔴 REGLA 29 · una factura EMITIDA no se edita, no se borra y no se renumera. Esta página
  // sólo da de ALTA: no se llega a ella desde una factura existente, no carga un documento
  // emitido y no tiene ninguna acción que lo modifique. El número lo pone el emisor.
  const esDocumentoSuelto = documentoSuelto === true;

  // ---------- LAYOUT PRINCIPAL (responsive) ----------
  const layout = document.createElement("div");
  layout.className = "quotes-layout";
  container.appendChild(layout);

  const leftCard = document.createElement("div");
  leftCard.className = "card quotes-left-card";
  layout.appendChild(leftCard);

  const rightCard = document.createElement("div");
  rightCard.className = "card quotes-right-card";
  layout.appendChild(rightCard);

  // ---------- CABECERA IZQUIERDA ----------
  const heading = document.createElement("div");
  heading.className = "quotes-header-block";

  const title = document.createElement("h2");
  // SCRUM-600 · el título del documento suelto es el que YA está aprobado para este mismo flujo
  // (SCRUM-289b, y SCRUM-776 le puso las dos voces): no entra texto nuevo, entra que el rótulo
  // que ya decía el modal lo diga también su página. El ternario va PEGADO a sus dos ramas y no
  // detrás de un ayudante: el censo de SCRUM-601 clasifica un literal por la condición que lo
  // elige, y un envoltorio inútil se lo esconde (medido en SCRUM-776: 14 literales → 12).
  // SCRUM-915i · «Nuevo presupuesto», el rótulo que la app ya pone a esta ruta (`L.quoteNew`) y
  // al botón que abre esta pantalla: la v3 lo pide arriba del editor en lugar de «Crear presupuesto».
  title.textContent = esDocumentoSuelto ? window.rotulosDelDocumento.tituloModal() : "Nuevo presupuesto";
  title.className = "quotes-title";
  // SCRUM-915i · UNA fila: el título, el «✓ Guardado automáticamente» y el menú «⋯» de arriba
  // («Más acciones»), que se engancha más abajo, donde nacen sus dos botones.
  const headingRow = document.createElement("div");
  headingRow.className = "quotes-header-row";
  headingRow.appendChild(title);
  heading.appendChild(headingRow);

  // SCRUM-915i · SE RETIRA EL SUBTÍTULO («Genera un presupuesto con varias líneas…»): cada paso
  // lleva ya su frase guía (915d), y la v3 lo quita. En el documento suelto ya se omitía (SCRUM-600).

  const merchantInfo = document.createElement("p");
  merchantInfo.className = "quotes-merchant-info";
  merchantInfo.textContent = "Cargando datos de empresa…";
  heading.appendChild(merchantInfo);

  leftCard.appendChild(heading);


  // ---------- ALERTAS ----------
  const alertBox = document.createElement("div");
  alertBox.className = "alert";
  alertBox.style.display = "none";
  leftCard.appendChild(alertBox);
  // SCRUM-1762an · en la factura suelta el error salía aquí arriba y el botón está al final: a 390 no se veía.
  if (esDocumentoSuelto) alertBox.llevarALaVista = () => { if (alertBox.scrollIntoView) alertBox.scrollIntoView({ block: "nearest" }); };

  // SCRUM-1651 · DUPLICAR UN PRESUPUESTO CON VARIAS OPCIONES COPIA SÓLO UNA, Y AQUÍ SE DICE. Este
  // editor no tiene opciones: de las tres sólo recibe las líneas de la recomendada (`better`), y
  // el profesional creía tener una copia de todo. Va en su PROPIO nodo y no en `alertBox`, porque
  // `setAlert(null, "")` vacía el aviso de «Plantilla cargada» en cuanto llegan los datos: un
  // aviso que se borra solo a los pocos milisegundos no lo lee nadie. Sólo lo enciende la copia
  // que viene de «Duplicar» con más de una opción (`soloLaRecomendada`, en `duplicateQuote`).
  // El nodo NACE sólo en esa copia: una vista que no lo necesita no lo monta ni oculto (los guards
  // de SCRUM-697/698 cuentan nodos, y un `hidden` sigue siendo un nodo más).
  if (template && template.soloLaRecomendada === true) {
    const avisoSoloLaRecomendada = document.createElement("div");
    avisoSoloLaRecomendada.className = "alert warning quotes-aviso-duplicado";
    avisoSoloLaRecomendada.setAttribute("role", "status");
    avisoSoloLaRecomendada.textContent = "Se duplica sólo la opción recomendada."; // APROBADO por el orquestador por delegación del fundador, 3-nov-2026 (SCRUM-1651 comentario 21372)
    leftCard.appendChild(avisoSoloLaRecomendada);
  }

  function setAlert(type, msg) {
    alertBox.textContent = msg || "";
    alertBox.className = "alert";
    if (['success', 'error', 'warning', 'info'].includes(type)) alertBox.classList.add(type);
    alertBox.style.display = (type || msg) ? "block" : "none";
    if (type === "error" && alertBox.llevarALaVista) alertBox.llevarALaVista();
  }




    // ---------- MODAL PREVISUALIZACIÓN PRESUPUESTO ----------
// S2 · SCRUM-1907b · `cliente` = `{ nombre, telefono, correo }` del presupuesto recién creado: los dos envíos
// de esta hoja lo enseñan antes de salir. Sin él (el detalle no llegó), no se envía: fail-closed.
function openQuoteModal({ quoteId, quoteNumber, pdfUrl, allowWhatsapp, pendingApproval, clienteSinEmail, cliente }) {
  // A1.2: quoteNumber = número visible por merchant; quoteId sigue siendo el
  // id global para las llamadas a la API.
  const displayNum = quoteNumber ?? quoteId;
  // A1.3: pendiente de aprobación → no se ofrece el envío (el backend lo
  // rechazaría con 409); se explica con un mensaje digno.
  if (pendingApproval) allowWhatsapp = false;
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";

  const modal = document.createElement("div");
  modal.className = "modal";
  modal.style.maxWidth = "860px";

  // SCRUM-446: cabecera del constructor compartido. SIN botón de cierre: hoy no lo tiene, y este
  // refactor no decide comportamiento — si su ausencia era deliberada se respeta, y si fue descuido
  // es otro ticket con su propia víctima.
  const mHeader = cabeceraModal({ titulo: `Presupuesto #${displayNum} generado`, sinCierre: true });
  modal.appendChild(mHeader);

  const mBody = document.createElement("div");
  mBody.className = "modal-body";
  mBody.style.cssText = "flex-direction:column;gap:10px";

  const desc = document.createElement("p");
  desc.style.cssText = "margin:0;font-size:13.5px;color:var(--neutral-500)";
  desc.textContent = "Revisa el PDF del presupuesto antes de enviarlo por WhatsApp al cliente.";
  mBody.appendChild(desc);

  if (pdfUrl) {
    const link = document.createElement("a");
    link.href = pdfUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Abrir PDF en nueva pestaña →";
    link.style.cssText = "display:inline-block;margin-bottom:8px;font-size:13px";
    mBody.appendChild(link);

    const frameWrapper = document.createElement("div");
    frameWrapper.style.cssText = "border:1px solid var(--neutral-200);border-radius:8px;overflow:hidden";
    const iframe = document.createElement("iframe");
    iframe.src = pdfUrl;
    iframe.title = `PDF Presupuesto #${displayNum}`;
    iframe.loading = "lazy";
    iframe.style.cssText = "width:100%;height:55vh;border:none;display:block";
    frameWrapper.appendChild(iframe);
    mBody.appendChild(frameWrapper);
  } else {
    const warn = document.createElement("p");
    warn.style.color = "#b45309";
    warn.textContent = "No se ha encontrado la URL del PDF todavía. Puede tardar unos segundos en generarse.";
    mBody.appendChild(warn);
  }

  if (pendingApproval) {
    const info = document.createElement("p");
    info.style.cssText = "font-size:13px;color:#b45309;margin:4px 0 0;font-weight:600";
    info.textContent = '📋 Enviado a un administrador para aprobación. Podrás mandarlo al cliente cuando lo apruebe.';
    mBody.appendChild(info);
  } else if (!allowWhatsapp) {
    const info = document.createElement("p");
    info.style.cssText = "font-size:12px;color:#6b756f;margin:4px 0 0";
    info.textContent = 'Has desmarcado "Enviar por WhatsApp automáticamente", por eso no se muestra el botón de WhatsApp.';
    mBody.appendChild(info);
  }

  // UX (feedback fundador): las acciones de envío viven en el CUERPO como
  // grupo propio ("Enviar al cliente"), no amontonadas en el pie. El pie
  // queda solo para cerrar — jerarquía clara: revisar → enviar → hecho.
  const shareWrap = document.createElement("div");
  const shareLabel = document.createElement("div");
  shareLabel.className = "modal-share-label";
  shareLabel.textContent = pendingApproval ? "Documento" : "Enviar al cliente";
  const shareRow = document.createElement("div");
  shareRow.className = "modal-share";
  shareWrap.appendChild(shareLabel);
  shareWrap.appendChild(shareRow);
  mBody.appendChild(shareWrap);

  // SCRUM-1237 · lo que contesta cada envío se dice TAMBIÉN aquí, donde se pulsó. `setAlert` escribe
  // en el aviso del formulario, que esta modal TAPA: el 400 «sin email» llegaba, se traducía bien y
  // no se veía hasta cerrarla. Se copia el aviso tal cual (mismo texto, misma clase): ninguna frase
  // nueva, y las llamadas a `setAlert` siguen donde estaban, a la vista del censo de SCRUM-644.
  const avisoDeLaModal = document.createElement("div");
  avisoDeLaModal.className = "alert modal-share-aviso";
  avisoDeLaModal.setAttribute("role", "status");
  avisoDeLaModal.style.display = "none";
  shareWrap.appendChild(avisoDeLaModal);
  function copiarAvisoALaModal() {
    avisoDeLaModal.textContent = alertBox.textContent;
    avisoDeLaModal.className = alertBox.className + " modal-share-aviso";
    avisoDeLaModal.style.display = alertBox.style.display;
    // En móvil la modal se desplaza y el aviso nace bajo el borde: medido a 390 px, fuera de la vista.
    if (avisoDeLaModal.style.display !== "none") avisoDeLaModal.scrollIntoView({ block: "nearest" });
  }

  modal.appendChild(mBody);

  const mFooter = document.createElement("div");
  mFooter.className = "modal-footer";

  // UX (feedback fundador): la modal NO se cierra al actuar — patrón "compartir"
  // (Drive/Stripe): cada acción confirma en su propio botón ("✓ Enviado") y se
  // pueden encadenar (WhatsApp + email + PDF). El cierre pasa a "Hecho ✓".
  let didSomething = false;
  function markDone(btn, label) {
    didSomething = true;
    btn.disabled = true;
    btn.classList.remove("btn-primary", "btn-secondary");
    btn.classList.add("btn-done");
    btn.textContent = label;
    closeBtn.textContent = "Hecho ✓";
    closeBtn.classList.remove("btn-secondary");
    closeBtn.classList.add("btn-primary");
  }

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = "Seguir editando";
  closeBtn.className = "btn btn-secondary";
  closeBtn.addEventListener("click", function() { overlay.remove(); });
  mFooter.appendChild(closeBtn);

  // A2.3: Descargar PDF (el PDF ya está generado; no cierra la modal)
  if (pdfUrl) {
    const dlBtn = document.createElement("a");
    dlBtn.href = pdfUrl;
    // displayNum es un NÚMERO (quote.number); String() antes de limpiar el '#'
    dlBtn.download = "presupuesto-" + String(displayNum).replace('#', '') + ".pdf";
    dlBtn.textContent = "⬇ Descargar PDF";
    dlBtn.className = "btn btn-secondary";
    dlBtn.addEventListener("click", function() {
      didSomething = true;
      closeBtn.textContent = "Hecho ✓";
      closeBtn.classList.remove("btn-secondary");
      closeBtn.classList.add("btn-primary");
    });
    shareRow.appendChild(dlBtn);
  }

  // A2.3: Enviar por email (plantilla Resend con el link del presupuesto)
  if (!pendingApproval) {
    const emailBtn = document.createElement("button");
    emailBtn.type = "button";
    emailBtn.textContent = "✉ Enviar por email";
    emailBtn.className = "btn btn-secondary";
    // SCRUM-1237 · un botón que no puede funcionar no se ofrece: la misma conducta, y el mismo
    // texto, que el botón de correo de la ficha (`quotesDetailView.js`).
    if (clienteSinEmail) {
      emailBtn.disabled = true;
      emailBtn.title = 'El cliente no tiene email configurado.';
    }
    emailBtn.addEventListener("click", async function() {
      const confirmado = typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
        que: 'presupuesto', canal: 'correo', nombre: cliente && cliente.nombre, contacto: cliente && cliente.correo, junto: emailBtn,
      });
      if (!confirmado) return;
      emailBtn.disabled = true;
      emailBtn.textContent = "Enviando…";
      try {
        const res = await fetch(`/admin/quotes/${quoteId}/send-email`, { method: "POST" });
        const body = await res.json().catch(function() { return {}; });
        if (envioSinRespuestaClara({ status: res.status, data: body }) || body.error === 'email_send_failed') throw { data: body, noSeSabe: true }; // SCRUM-2202b
        if (!res.ok) {
          const known = {
            customer_missing_email: "Este cliente no tiene email; añádelo en su ficha.",
            pending_approval: "Pendiente de aprobación: no se puede enviar todavía.",
          };
          throw errorParaPersona(known[body.error] || "No se pudo enviar el email. Inténtalo de nuevo.");
        }
        // SCRUM-126: hallado en el barrido — este botón (distinto del de la línea ~280)
        // miraba body.ok, que ya no es la señal del envío. waSendFailed mira sent.
        if (!waSendFailed(body)) {
          setAlert("success", "Presupuesto enviado por email.");
          copiarAvisoALaModal();
          setResult({ quote_id: quoteId, number: displayNum, status: "SENT", sent: true });
          markDone(emailBtn, "✓ Enviado por email"); // la modal sigue abierta
        } else {
          throw errorParaPersona(body.message || "No se pudo enviar el email.");
        }
      } catch (err) {
        if (err.noSeSabe || envioSinRespuestaClara(err)) { // SCRUM-2202b · puede haber salido
          setAlert("warning", mensajeParaPersona(err, ENVIO_NO_SE_SABE.presupuestoCorreo));
          copiarAvisoALaModal();
          emailBtn.disabled = false;
          emailBtn.textContent = "✉ Enviar por email";
          return;
        }
        setAlert("error", mensajeParaPersona(err, "Error enviando el email."));
        copiarAvisoALaModal();
        emailBtn.disabled = false;
        emailBtn.textContent = "✉ Enviar por email";
      }
    });
    shareRow.insertBefore(emailBtn, shareRow.firstChild); // tras WhatsApp, antes de PDF
  }

  if (allowWhatsapp) {
    const sendBtn = document.createElement("button");
    sendBtn.type = "button";
    sendBtn.textContent = "Enviar por WhatsApp";
    sendBtn.className = "btn btn-primary";
    sendBtn.addEventListener("click", async function() {
      const confirmado = typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
        que: 'presupuesto', canal: 'whatsapp', nombre: cliente && cliente.nombre, contacto: cliente && cliente.telefono, junto: sendBtn,
      });
      if (!confirmado) return;
      sendBtn.disabled = true;
      sendBtn.textContent = "Enviando…";
      try {
        const res = await fetch(`/admin/quotes/${quoteId}/send-whatsapp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        if (!res.ok) {
          // A1.3: jamás JSON crudo — mapear los errores conocidos a copy humano
          const errData = await res.json().catch(() => null);
          if (envioSinRespuestaClara({ status: res.status, data: errData })) throw { status: res.status, data: errData }; // SCRUM-2202b
          const known = {
            pending_approval: "📋 Enviado a un administrador para aprobación. Podrás mandarlo al cliente cuando lo apruebe.",
            customer_missing_phone: "Este cliente no tiene teléfono; añádelo para enviar por WhatsApp.",
            invalid_phone_format: "El teléfono del cliente no tiene un formato válido.",
          };
          throw errorParaPersona(known[errData && errData.error] || ("No se pudo enviar por WhatsApp (" + res.status + "). Inténtalo de nuevo."));
        }
        const body = await res.json();
        // P3-2: si Meta rechazó, el backend devuelve 200 + sent:false con un mensaje claro.
        if (!waSendFailed(body)) {
          setAlert("success", "Presupuesto enviado por WhatsApp.");
          copiarAvisoALaModal();
          setResult({ quote_id: quoteId, number: displayNum, status: "SENT", sent: true });
          markDone(sendBtn, "✓ Enviado por WhatsApp"); // la modal sigue abierta
        } else {
          setAlert(body.error === 'whatsapp_send_failed' ? "warning" : "error", body.message || "Presupuesto creado, pero no se pudo enviar por WhatsApp."); // SCRUM-2202b
          copiarAvisoALaModal();
          setResult({ quote_id: quoteId, number: displayNum, status: "DRAFT", sent: false });
          sendBtn.disabled = false;
          sendBtn.textContent = "Enviar por WhatsApp";
        }
      } catch (err) {
        const noSeSabe = envioSinRespuestaClara(err); // SCRUM-2202b
        setAlert(noSeSabe ? "warning" : "error", noSeSabe ? ENVIO_NO_SE_SABE.presupuestoWhatsApp : mensajeParaPersona(err, "Error enviando por WhatsApp."));
        copiarAvisoALaModal();
        sendBtn.disabled = false;
        sendBtn.textContent = "Enviar por WhatsApp";
      }
    });
    shareRow.insertBefore(sendBtn, shareRow.firstChild); // WhatsApp primero (primario)
  }

  modal.appendChild(mFooter);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  overlay.addEventListener("click", function(e) {
    if (e.target === overlay) overlay.remove();
  });
}


  // ---------- HELPERS DE CAMPOS ----------
  function createField(labelText, name, type = "text", required = false) {
    const wrapper = document.createElement("div");
    wrapper.className = "field";
    const label = document.createElement("label");
    label.textContent = labelText;
    const input = document.createElement("input");
    input.name = name;
    input.type = type;
    if (required) input.required = true;
    wrapper.appendChild(label);
    wrapper.appendChild(input);
    return { wrapper, input };
  }

  function createFieldSelect(labelText, name) {
    const wrapper = document.createElement("div");
    wrapper.className = "field";
    const label = document.createElement("label");
    label.textContent = labelText;
    const select = document.createElement("select");
    select.name = name;
    wrapper.appendChild(label);
    wrapper.appendChild(select);
    return { wrapper, select };
  }

  // ---------- SCRUM-286 (B3): LOS CUATRO BLOQUES, EN ORDEN DE DECISIÓN ----------
  // Antes había UN bloque —«Datos del cliente»— con SIETE controles de CUATRO asuntos distintos:
  // el cliente, el IVA por defecto, las condiciones de pago (con sus tramos y la caducidad) y el
  // envío (formas de pago y datos del documento). El título mentía sobre su contenido, y seis de
  // esos controles se pintaban ENTRE el cliente y las líneas. El orden es ahora el de la decisión
  // humana: a quién · qué · cómo se paga · cómo se envía.
  //
  // 🔴 LOS CONTENEDORES SE CREAN AQUÍ, TODOS, Y EN ORDEN. El orden del DOM lo fija el orden en
  // que los bloques se cuelgan de `leftCard`, NO el orden en que se rellenan. Por eso el código
  // que construye cada campo se queda EXACTAMENTE donde estaba y sólo cambia su destino: mover
  // código es donde se pierde un campo en silencio, y ese es el fallo mudo de este ticket.
  //
  // 🔴 MICROCOPY SIN APROBAR (regla 30): los títulos los aprueba el fundador. Hasta entonces
  // salen con el marcador, igual que SCRUM-284 (B1). Un rótulo «que suena bien» sin marcador es
  // microcopy colada por la puerta de atrás.
  // ⚠️ Los cuatro se escriben ENTEROS, sin una factoría `crearBloque()`, y es a propósito: el
  // censo de orden (`tests/_orden-pintado-presupuesto.mjs`) deriva el esqueleto estático como
  // «los `appendChild` que NO están dentro de una función anidada». Una factoría metería el
  // `leftCard.appendChild` dentro de una función y el censo dejaría de ver el formulario —
  // habría que retocar el censo para que aceptase justo esta forma, que es medir contra lo que
  // uno acaba de escribir. Se paga la repetición y el censo sigue siendo independiente.
  // `TITULO_PENDIENTE` se BORRA el 17-ago-2026: el fundador aprobó los cuatro títulos de bloque (docs/MICROCOPY_APROBADA_SIN_APLICAR.md:93) y
  // la fábrica se quedó sin consumidores. Un marcador sin usar es el que alguien vuelve a enchufar.

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-915d · LOS PASOS. El editor se recorre Cliente → Conceptos → Condiciones → Revisar, con
  // SÓLO EL ACTUAL ABIERTO (v3 del prototipo, aprobada por el fundador: `docs/prototipos/SCRUM-915/`).
  //
  // 🔴 LOS PASOS SON LOS BLOQUES DE SIEMPRE, NO UNOS ENVOLTORIOS NUEVOS. Cada paso es uno o dos de
  // los bloques de SCRUM-286 con una clase más (`quote-paso`, o `quote-paso-parte` si es la segunda
  // mitad de un paso). Abrir y cerrar un paso cambia CLASES y la hoja de estilos decide qué se ve:
  // NINGÚN NODO SE MUEVE. Es lo que mantiene vivo todo lo que ya se mide sobre este formulario —el
  // censo de orden, la asignación campo→bloque, el borrador, la vista previa— y lo que hace que un
  // paso cerrado siga ENVIANDO sus campos: están en el DOM, sólo que no a la vista.
  //
  //   paso 1 «Cliente»        = blockClient
  //   paso 2 «Conceptos»      = blockLines + blockTotals
  //   paso 3 «Condiciones»    = blockConditions (tres filas plegables) + blockDelivery, que pasa a
  //                             ser la fila «Ajustes del documento»
  //   paso 4 «Revisar…»       = blockActions
  //
  // El documento suelto no cuelga Condiciones ni Ajustes (SCRUM-600, igual que antes): le quedan
  // tres pasos, Cliente · Conceptos · Revisar y emitir.
  //
  // ⚠️ El número del paso NO va en el título: lo pinta la hoja de estilos desde `data-numero`.
  // Así el título es el rótulo firmado a secas y el censo de SCRUM-286 lo lee entero.
  // Textos: SCRUM-915 comentario 15868 (`docs/microcopy/2026-09-18-SCRUM-915-pasos-del-editor.md`).
  // ═══════════════════════════════════════════════════════════════════════════════════════
  let pasosMontados = false;
  let pasoAbierto = 1;
  let pasoAlcanzado = 1;
  let filaAbierta = null;
  let totalDelEditorTexto = "";

  const blockClient = document.createElement("div");
  blockClient.className = "quote-block quote-paso";
  leftCard.appendChild(blockClient);
  const blockClientTitle = document.createElement("h3");
  blockClientTitle.className = "quote-block-title";
  blockClientTitle.textContent = "Cliente";
  blockClientTitle.dataset.numero = "1";
  blockClient.appendChild(blockClientTitle);
  const pasoClienteResumen = document.createElement("span");
  pasoClienteResumen.className = "quote-paso__resumen";
  blockClient.appendChild(pasoClienteResumen);
  const pasoClienteCambiar = document.createElement("button");
  pasoClienteCambiar.type = "button";
  pasoClienteCambiar.className = "quote-paso__cambiar";
  pasoClienteCambiar.textContent = "Cambiar";
  blockClient.appendChild(pasoClienteCambiar);
  const pasoClienteGuia = document.createElement("p");
  pasoClienteGuia.className = "quote-paso__guia";
  // En el documento suelto, la guía que nombra el documento sólo existe firmada para el
  // justificante. En modo factura NO hay texto firmado y se omite (regla 30), igual que SCRUM-600
  // omitió el subtítulo: el paso se entiende por su título, «Cliente».
  // SCRUM-825 D1 (comentario 17446) · la guía del justificante se RETIRA con su rama muerta (censo de
  // SCRUM-1257, grupo A): en el documento suelto queda el lado factura, que ya era no pintar nada.
  pasoClienteGuia.textContent = esDocumentoSuelto ? "" : "¿Para quién es el presupuesto?";
  if (pasoClienteGuia.textContent) blockClient.appendChild(pasoClienteGuia);

  const blockLines = document.createElement("div");
  blockLines.className = "quote-block quote-paso";
  leftCard.appendChild(blockLines);
  const blockLinesTitle = document.createElement("h3");
  blockLinesTitle.className = "quote-block-title";
  blockLinesTitle.textContent = "Conceptos";
  blockLinesTitle.dataset.numero = "2";
  blockLines.appendChild(blockLinesTitle);
  const pasoConceptosResumen = document.createElement("span");
  pasoConceptosResumen.className = "quote-paso__resumen";
  blockLines.appendChild(pasoConceptosResumen);
  const pasoConceptosCambiar = document.createElement("button");
  pasoConceptosCambiar.type = "button";
  pasoConceptosCambiar.className = "quote-paso__cambiar";
  pasoConceptosCambiar.textContent = "Cambiar";
  blockLines.appendChild(pasoConceptosCambiar);
  const pasoConceptosGuia = document.createElement("p");
  pasoConceptosGuia.className = "quote-paso__guia";
  pasoConceptosGuia.textContent = esDocumentoSuelto
    ? "Añade lo que has hecho, con su cantidad y su precio."
    : "Añade lo que vas a hacer, con su cantidad y su precio.";
  blockLines.appendChild(pasoConceptosGuia);

  // SCRUM-915d · los TOTALES son la segunda mitad del paso Conceptos, así que se cuelgan AQUÍ,
  // detrás de las líneas. Antes iban detrás de Condiciones y Envío —«totales DESPUÉS de
  // condiciones» es uno de los defectos del inventario de hoy— y con un paso abierto a la vez
  // habrían quedado debajo de un paso cerrado. Se rellenan más abajo, donde siempre (patrón de
  // SCRUM-286: el orden del DOM lo decide dónde se CUELGA el bloque, no dónde se rellena).
  const blockTotals = document.createElement("div");
  blockTotals.className = "quote-block quote-block-totals quote-paso-parte";
  leftCard.appendChild(blockTotals);

  // SCRUM-600 (DOC-10) · LOS DOS BLOQUES QUE EL EMISOR NO PUEDE LLEVAR.
  //
  // «3. Condiciones» (plazos, formas de pago, caducidad, IVA del documento, descuento global) y
  // «4. Envío» (qué datos del cliente salen, textos libres) recogen campos que
  // `validarFacturaSuelta` DESCARTA EN SILENCIO: el cuerpo que admite es `customerId` + líneas
  // de `{concept, qty, price, tax}` y nada más (medido y fijado en SCRUM-616).
  //
  // Se construyen igual —el código de sus campos NO se mueve, que es donde se pierde uno sin que
  // nadie se entere— y sólo cambia si se CUELGAN de la tarjeta. En modo documento suelto se
  // quedan sueltos y no llegan a la pantalla.
  //
  // ⚠️ Los `appendChild` siguen AQUÍ, al nivel del esqueleto y no dentro de una función: el censo
  // de orden (`tests/_orden-pintado-presupuesto.mjs`) deriva el formulario como «los appendChild
  // que NO están dentro de una función anidada», y meterlos en una factoría lo dejaría ciego sin
  // fallar. Un `if` no es una función: el censo los sigue viendo, y el presupuesto —que es lo
  // que ese censo mide— se pinta exactamente igual que antes.
  //
  // SCRUM-915d · la numeración va en `data-numero`, no en el título (ver arriba).
  const blockConditions = document.createElement("div");
  blockConditions.className = "quote-block quote-paso";
  // 🔴 SCRUM-1805 ① (1787f ⑤, decisión SCRUM-1787 c.22325 ②) · EL PASO «CONDICIONES» TAMBIÉN EN LA
  // FACTURA: formas de pago, «Vence el» y ajustes del documento, y SIN «Condiciones de pago» (abajo,
  // `filaCobro`). Ya no es la excepción de SCRUM-600: `Invoice.payMethods` y `Invoice.dueDate`
  // existen y `validarFacturaSuelta` las deja pasar (1787i), así que el dato sobrevive al emisor.
  leftCard.appendChild(blockConditions);
  const blockConditionsTitle = document.createElement("h3");
  blockConditionsTitle.className = "quote-block-title";
  blockConditionsTitle.textContent = "Condiciones";
  blockConditionsTitle.dataset.numero = "3";
  blockConditions.appendChild(blockConditionsTitle);
  const pasoCondicionesResumen = document.createElement("span");
  pasoCondicionesResumen.className = "quote-paso__resumen";
  blockConditions.appendChild(pasoCondicionesResumen);
  const pasoCondicionesCambiar = document.createElement("button");
  pasoCondicionesCambiar.type = "button";
  pasoCondicionesCambiar.className = "quote-paso__cambiar";
  pasoCondicionesCambiar.textContent = "Cambiar";
  blockConditions.appendChild(pasoCondicionesCambiar);
  const pasoCondicionesGuia = document.createElement("p");
  pasoCondicionesGuia.className = "quote-paso__guia";
  pasoCondicionesGuia.textContent = "Ya van puestas las de siempre. Cámbialas sólo si este cliente es distinto.";
  blockConditions.appendChild(pasoCondicionesGuia);

  // ── SCRUM-915d · LAS TRES FILAS DE CONDICIONES ─────────────────────────────────────────────
  // Cada fila es «qué · lo elegido · Cambiar», y al pulsar se abre EN EL SITIO con los controles
  // de siempre dentro. Los controles no cambian: sólo pasan a colgar de su fila (que cuelga de
  // `blockConditions`, así que para la asignación de SCRUM-286 siguen en el mismo bloque).
  // Los títulos de fila son los rótulos que esos mismos campos ya tenían, literales.
  const filaCobro = document.createElement("div");
  filaCobro.className = "quote-fila";
  // SCRUM-1805 ① · c.22325 ②: la factura NO lleva «Condiciones de pago» (ni tramos): no tiene dónde.
  if (!esDocumentoSuelto) blockConditions.appendChild(filaCobro);
  const filaCobroCab = document.createElement("div");
  filaCobroCab.className = "quote-fila__cab";
  filaCobro.appendChild(filaCobroCab);
  const filaCobroTitulo = document.createElement("span");
  filaCobroTitulo.className = "quote-fila__titulo";
  filaCobroTitulo.textContent = "Condiciones de pago";
  filaCobroCab.appendChild(filaCobroTitulo);
  const filaCobroValor = document.createElement("span");
  filaCobroValor.className = "quote-fila__valor";
  filaCobroCab.appendChild(filaCobroValor);
  const filaCobroBoton = document.createElement("button");
  filaCobroBoton.type = "button";
  filaCobroBoton.className = "quote-paso__cambiar";
  filaCobroBoton.textContent = "Cambiar";
  filaCobroCab.appendChild(filaCobroBoton);
  const filaCobroDetalle = document.createElement("div");
  filaCobroDetalle.className = "quote-fila__detalle";
  filaCobroDetalle.hidden = true;
  filaCobro.appendChild(filaCobroDetalle);

  const filaPagos = document.createElement("div");
  filaPagos.className = "quote-fila";
  blockConditions.appendChild(filaPagos);
  const filaPagosCab = document.createElement("div");
  filaPagosCab.className = "quote-fila__cab";
  filaPagos.appendChild(filaPagosCab);
  const filaPagosTitulo = document.createElement("span");
  filaPagosTitulo.className = "quote-fila__titulo";
  filaPagosTitulo.textContent = "Formas de pago que verá el cliente";
  filaPagosCab.appendChild(filaPagosTitulo);
  const filaPagosValor = document.createElement("span");
  filaPagosValor.className = "quote-fila__valor";
  filaPagosCab.appendChild(filaPagosValor);
  const filaPagosBoton = document.createElement("button");
  filaPagosBoton.type = "button";
  filaPagosBoton.className = "quote-paso__cambiar";
  filaPagosBoton.textContent = "Cambiar";
  filaPagosCab.appendChild(filaPagosBoton);
  const filaPagosDetalle = document.createElement("div");
  filaPagosDetalle.className = "quote-fila__detalle";
  filaPagosDetalle.hidden = true;
  filaPagos.appendChild(filaPagosDetalle);

  const filaValidez = document.createElement("div");
  filaValidez.className = "quote-fila";
  blockConditions.appendChild(filaValidez);
  const filaValidezCab = document.createElement("div");
  filaValidezCab.className = "quote-fila__cab";
  filaValidez.appendChild(filaValidezCab);
  const filaValidezTitulo = document.createElement("span");
  filaValidezTitulo.className = "quote-fila__titulo";
  // SCRUM-1805 ① · en la factura la fila es su vencimiento: «Vence el» (firmado, SCRUM-1787 c.22325 ①).
  filaValidezTitulo.textContent = esDocumentoSuelto ? "Vence el" : "Válido hasta";
  filaValidezCab.appendChild(filaValidezTitulo);
  const filaValidezValor = document.createElement("span");
  filaValidezValor.className = "quote-fila__valor";
  filaValidezCab.appendChild(filaValidezValor);
  const filaValidezBoton = document.createElement("button");
  filaValidezBoton.type = "button";
  filaValidezBoton.className = "quote-paso__cambiar";
  filaValidezBoton.textContent = "Cambiar";
  filaValidezCab.appendChild(filaValidezBoton);
  const filaValidezDetalle = document.createElement("div");
  filaValidezDetalle.className = "quote-fila__detalle";
  filaValidezDetalle.hidden = true;
  filaValidez.appendChild(filaValidezDetalle);

  // ── SCRUM-915d · «AJUSTES DEL DOCUMENTO»: el bloque de «4. Envío», reconvertido en fila ──────
  // Es la cuarta fila del paso Condiciones (decisión v3 del orquestador: los ajustes A LA VISTA,
  // sin pestaña ni modal, con un galón ▸/▾ que dice que se abre y se cierra). Recoge lo que decide
  // CÓMO SALE el documento: el IVA por defecto y el del presupuesto (antes en Líneas), la dirección
  // de la obra (antes en Cliente), qué datos del cliente se imprimen y la descripción en el PDF.
  // Las formas de pago se van a su fila de Condiciones: deciden cómo se COBRA, no cómo se ve.
  // Su cabecera es el título del bloque + el resumen + «Cambiar»; lo demás es el detalle, y la hoja
  // de estilos lo esconde mientras la fila esté cerrada. Nada se mueve.
  const blockDelivery = document.createElement("div");
  blockDelivery.className = "quote-block quote-paso-parte quote-ajustes";
  if (!esDocumentoSuelto) leftCard.appendChild(blockDelivery); // SCRUM-600: ver el bloque de arriba
  const blockDeliveryTitle = document.createElement("h3");
  blockDeliveryTitle.className = "quote-block-title";
  blockDeliveryTitle.textContent = "Ajustes del documento";
  blockDelivery.appendChild(blockDeliveryTitle);
  const filaAjustesValor = document.createElement("span");
  filaAjustesValor.className = "quote-fila__valor";
  blockDelivery.appendChild(filaAjustesValor);
  const filaAjustesBoton = document.createElement("button");
  filaAjustesBoton.type = "button";
  filaAjustesBoton.className = "quote-paso__cambiar";
  filaAjustesBoton.textContent = "Cambiar";
  blockDelivery.appendChild(filaAjustesBoton);

  const clientFormRow = document.createElement("div");
  clientFormRow.className = "quote-form-row";
  blockClient.appendChild(clientFormRow);

  const fieldCustomer = createFieldSelect("Cliente", "customer_id");
  clientFormRow.appendChild(fieldCustomer.wrapper);

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-713 · BUSCAR AL CLIENTE, DONDE YA SE BUSCA EN LA FACTURA.
  //
  // LA VÍCTIMA: el profesional con 200 clientes desplegaba una lista de 200 y bajaba con el dedo,
  // en la pantalla que el máster quiere resuelta en 30 segundos. En el modal de la FACTURA no le
  // pasa: allí hay buscador desde SCRUM-446.
  //
  // 🔴 ES EL PATRÓN DE `nuevaFacturaModal.js`, COPIADO — no un autocompletado nuevo. Campo de
  // búsqueda encima, el `<select>` de siempre debajo. Se conserva el `<select>` a propósito: con
  // él siguen vivos los doce sitios que leen `fieldCustomer.select.value`, el restaurador de
  // borradores y el «+ Nuevo cliente» de SCRUM-591, cuyo texto se firmó PARA una `<option>`.
  // (El otro candidato, el `pf-autocomplete` de este mismo fichero, autocompleta PRODUCTOS.)
  //
  // ⚠️ `nuevaFacturaModal.js` es camino de emisión (regla 38): se ha LEÍDO para copiar el patrón.
  // No se ha tocado, y un test lo comprueba.
  //
  // DÓNDE VA: dentro del wrapper del campo, ENTRE la etiqueta y el `<select>`. Se saca el
  // `<select>` y se vuelve a poner detrás en vez de usar `insertBefore` porque `createFieldSelect`
  // ya dejó el wrapper montado y este orden es el único que se lee igual en el navegador y en el
  // banco de pruebas.
  //
  // ⛔ SIN `debounce`, y la diferencia con el origen tiene motivo: aquél va a la red en cada
  // pulsación y necesita esperar; éste filtra una lista que YA está en memoria. Retrasar 250 ms
  // una respuesta instantánea sería empeorar a propósito la pantalla de los 30 segundos.
  const buscadorCliente = document.createElement("input");
  buscadorCliente.type = "search";
  buscadorCliente.className = "input";
  // Textos y regla de comparación: `buscadorDeClientes.js`. Ni un literal se escribe aquí suelto.
  buscadorCliente.placeholder = window.buscadorDeClientes.TEXTOS.placeholder;
  // El campo no tiene etiqueta propia —la del bloque es «Cliente», y es del `<select>`—, así que
  // el nombre accesible es el MISMO texto aprobado que se lee en el placeholder. Un lector de
  // pantalla diría «cuadro de búsqueda» a secas sin esto.
  buscadorCliente.setAttribute("aria-label", window.buscadorDeClientes.TEXTOS.placeholder);
  // 🔴 SCRUM-713b · AQUÍ IBA UN `style.cssText`, y «ni un style en línea» (regla 4) no distingue
  // entre escribirlo en el HTML y escribirlo desde JavaScript: acaba siendo el mismo atributo
  // en el mismo nodo. Los tres valores se mudan a la hoja, sin cambiar ni un píxel.
  //
  // ⚠️ Y queda dicho para que el arreglo no parezca más de lo que es: este fichero tiene
  // OTROS 18 `cssText` y el dashboard 352 en 34 ficheros —contados sobre CÓDIGO, porque este
  // mismo comentario los nombra y un grep a pelo se caza a sí mismo—. Se quita EL QUE ENTRÓ CON ESTE
  // TICKET —que es lo que restaura el estado— y el resto va reportado: congelarlos pide un
  // trinquete propio, del patrón de SCRUM-402, y eso es otro ticket.
  buscadorCliente.classList.add("quote-buscador-cliente");

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-915j · EL CLIENTE, POR BOTONES (prototipo v3 aprobado, `pasoCliente()`).
  //
  // Hasta 4 coincidencias como botones grandes —nombre y, debajo, teléfono · referencia— y al final
  // «+ Nuevo cliente». Elegir es UN toque; el `<select>` de 200 opciones desaparece de la vista.
  //
  // 🔴 EL `<select name="customer_id">` SE QUEDA EN EL DOM, `hidden`, y es el PORTADOR DEL VALOR.
  // No es pereza: doce sitios leen `fieldCustomer.select.value`, el restaurador de borradores lo
  // escribe y SCRUM-713 lo dejó a propósito por lo mismo. Los botones son la mano; el `<select>`, la
  // memoria. Pulsar un botón hace lo que hacía elegir la opción: `select.value = id` y la MISMA
  // función que atendía el `change` (`alCambiarElCliente`), sin un camino paralelo que pueda
  // divergir. `hidden` lo apaga la regla global `[hidden]` de la hoja: sin `display` propio aquí.
  //
  // ⛔ NINGÚN LITERAL NUEVO (regla 30): el buscador, «Sin resultados para tu búsqueda», «Primero
  // necesitas un cliente.» y «+ Nuevo cliente» ya están firmados; el texto de cada botón sale de
  // los DATOS del cliente. Y ningún `aria-label` nuevo: el nombre accesible del botón es su contenido.
  const listaClientes = document.createElement("ul");
  listaClientes.className = "quote-clientes";
  /** Los botones de cliente que hay pintados AHORA (sin el de alta): lo que `sincronizar…` recorre. */
  let botonesDeCliente = [];
  // Con tres columnas (≥ 901 px) el campo quedaba en UNA: buscador de 172 px y botones que partían
  // «Comunidad Los / Olivos» en dos líneas (medido con las capturas de 915j). Ocupa la fila entera.
  fieldCustomer.wrapper.classList.add("quote-cliente-campo");
  fieldCustomer.select.hidden = true;
  fieldCustomer.wrapper.removeChild(fieldCustomer.select);
  fieldCustomer.wrapper.appendChild(buscadorCliente);
  fieldCustomer.wrapper.appendChild(listaClientes);
  fieldCustomer.wrapper.appendChild(fieldCustomer.select);
  buscadorCliente.addEventListener("input", function () {
    pintarOpcionesDeCliente();
  });

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-602 (DOC-12) · LA DIRECCIÓN DE LA OBRA.
  //
  // 🔴 VA EN «1. Cliente» Y NO EN «4. Envío», y no es una preferencia: «4. Envío» significa el
  // envío del DOCUMENTO por WhatsApp o correo. Poner aquí una dirección postal lo convertiría en
  // dos cosas con el mismo nombre en la misma pantalla. Va junto al cliente porque acompaña a los
  // datos con los que sale impresa, que es donde el profesional la va a buscar.
  //
  // Los textos salen de `quoteDireccionObra.TEXTOS`, en un solo sitio, y NO se escriben aquí:
  // sueltos en cada `textContent` derivan sin que nada chille (la lección de `filtroClientes.js`).
  // ═══════════════════════════════════════════════════════════════════════════════════════
  const fieldDireccionObra = createFieldSelect(
    window.quoteDireccionObra.TEXTOS.rotulo,
    "shipping_address_mode",
  );
  window.quoteDireccionObra.OPCIONES.forEach(function (o) {
    const opt = document.createElement("option");
    opt.value = o.valor;
    opt.textContent = o.palabra;
    fieldDireccionObra.select.appendChild(opt);
  });
  fieldDireccionObra.select.value = window.quoteDireccionObra.MODOS.NO_MOSTRAR;
  // SCRUM-600 · la DIRECCIÓN DE LA OBRA viaja en `shippingAddressMode` + `shippingAddress`, dos
  // claves que el cuerpo del documento suelto no tiene: el emisor las descarta. Fuera, por el
  // mismo criterio que los bloques 3 y 4.
  //
  // 🔴 Y aquí además se colaba una palabra: una de sus opciones es «Utilizar dirección de
  // FACTURACIÓN», así que en modo justificante la pantalla decía «factura» sin que ninguna
  // ranura del documento lo dijera. Lo cazó el banco montando la vista, no un `grep`.
  //
  // 🔴 SCRUM-915d · SE MUDA A «AJUSTES DEL DOCUMENTO», y el motivo de arriba no lo contradice: lo
  // que lo impedía era el NOMBRE «4. Envío», que ya no existe. Ese bloque es ahora «Ajustes del
  // documento» —cómo SALE impreso—, que es justo donde el profesional busca una dirección que se
  // imprime. En el paso Cliente queda sólo el cliente (v3 aprobada: una decisión por pantalla).
  // Se CUELGA más abajo, detrás del IVA, que es el orden de la v3 dentro de la fila.

  // El campo libre vive en su PROPIA fila, a ancho completo: `.quote-form-row` es una rejilla de
  // tres columnas y una dirección postal de 300 caracteres en un tercio de ancho se lee mal.
  const direccionObraWrap = document.createElement("div");
  direccionObraWrap.className = "field quote-direccion-obra";
  direccionObraWrap.hidden = true;
  const direccionObraInput = document.createElement("input");
  direccionObraInput.type = "text";
  direccionObraInput.name = "shipping_address";
  // 300 = `DIRECCION_OBRA_MAX`. El servidor RECORTA (no rechaza), igual que `lugarEntrega`; el
  // tope de aquí es para que el profesional vea dónde está el límite, no para validar.
  direccionObraInput.maxLength = 300;
  direccionObraWrap.appendChild(direccionObraInput);
  // SCRUM-1144 · «Elegir un sitio guardado»: abre la lista de sitios del cliente y, al PULSAR
  // uno, escribe su dirección en el campo de arriba. Vive dentro del mismo envoltorio, así que
  // sólo existe con «Personalizada», que es el único modo en el que el texto viaja. Nada se
  // rellena solo (P2/DOC-12): sin pulsación del profesional el campo sigue vacío. El control es
  // el mismo que el de la ficha del Trabajo (`sitiosGuardados.montarSelector`).
  const selectorDeSitios = window.sitiosGuardados.montarSelector({
    idLista: "quote-sitios-guardados",
    idCliente: () => fieldCustomer.select.value,
    campo: direccionObraInput,
    // Lo mismo que hace el oyente `input` del campo al teclear: previsualización y borrador.
    alElegir: () => { renderPreview(); scheduleDraftSave(); },
  });
  direccionObraWrap.appendChild(selectorDeSitios.boton);
  direccionObraWrap.appendChild(selectorDeSitios.lista);
  // SCRUM-600 · el campo de texto de la dirección de la obra se va con su selector (arriba). Va
  // aparte porque también se pinta aparte, y dejarlo suelto sería un `shipping_address` en la
  // pantalla del documento suelto sin nada que lo gobierne — invisible por `hidden`, que es
  // justo la clase de resto que nadie vuelve a mirar.
  // (SCRUM-915d: se cuelga con su selector, detrás del IVA — ver `linesVatRow`.)

  // ── SCRUM-915d · EL PIE DEL PASO «CLIENTE» ─────────────────────────────────────────────────
  // «Continuar» se DESHABILITA sin cliente y dice por qué a su lado: un control que no se puede
  // usar tiene que poder explicarlo (A10). El motivo desaparece en cuanto deja de ser verdad.
  const pasoClientePie = document.createElement("div");
  pasoClientePie.className = "quote-paso__pie";
  blockClient.appendChild(pasoClientePie);
  const pasoClienteFalta = document.createElement("span");
  pasoClienteFalta.className = "quote-paso__falta";
  pasoClienteFalta.textContent = "Elige un cliente para seguir";
  pasoClientePie.appendChild(pasoClienteFalta);
  // SCRUM-915e2 · «Ver documento» va en el pie de los pasos que NO son el último, como en el
  // prototipo: en «Revisar y enviar» el documento ya es lo que se está mirando. Antes de la
  // primaria, que se queda la última.
  pasoClientePie.appendChild(botonVerDocumento());
  const pasoClienteSeguir = document.createElement("button");
  pasoClienteSeguir.type = "button";
  pasoClienteSeguir.className = "btn btn-primary";
  pasoClienteSeguir.textContent = "Continuar";
  pasoClientePie.appendChild(pasoClienteSeguir);

  /**
   * SCRUM-602 · enseña u oculta el campo libre, y le pone la SUGERENCIA como placeholder.
   *
   * 🔴 PLACEHOLDER, NUNCA VALOR — es el suelo del albarán, adoptado literal: «la sugerencia entra
   * sólo como PLACEHOLDER, porque una dirección equivocada en un documento de entrega es peor que
   * ninguna». Rellenar el campo pondría en un papel que ve el cliente una dirección que nadie
   * tecleó ni revisó.
   */
  function refrescarDireccionObra() {
    const modo = fieldDireccionObra.select.value;
    const esPersonalizada = modo === window.quoteDireccionObra.MODOS.PERSONALIZADA;
    direccionObraWrap.hidden = !esPersonalizada;
    const cliente = customersList.find(
      (c) => String(c.id) === String(fieldCustomer.select.value),
    ) || null;
    direccionObraInput.placeholder = window.quoteDireccionObra.sugerenciaParaPlaceholder(cliente);
    // SCRUM-1144 · la lista abierta es de UN cliente y de un modo: al cambiar cualquiera de los
    // dos se cierra, o se ofrecerían los sitios del cliente anterior.
    selectorDeSitios.cerrar();
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-660 · EL IVA POR DEFECTO DEL DOCUMENTO TAMBIÉN SE ELIGE.
  //
  // Lo dejó escrito SCRUM-611 al cerrar el selector de la LÍNEA, y era un hueco de verdad:
  // «el "IVA por defecto" del documento es otro campo LIBRE (quotesView.js:385)». Cerrar la
  // lista de la línea sin cerrar ésta no cierra nada — sólo mueve la puerta de entrada un metro
  // más arriba, porque este valor BAJA a cada línea nueva (`addLine`, L~2166) y desde ahí viaja
  // al documento, al PDF y al importe que el cliente firma.
  //
  // 🔴 SE REUTILIZA `tiposDeIva`, NO SE COPIA LA LISTA. Ese módulo existe justamente para que
  // los tipos vivan en UN SOLO SITIO el día que entre el IGIC (SCRUM-646); escribir aquí un
  // segundo `[21, 10, 4, 0]` sería el defecto que ese fichero viene a impedir.
  //
  // Y NO ES CERRADO, por la misma razón que el de la línea: un borrador guardado puede traer un
  // 16 % —`locale.defaultVat` estampa 16, 18 y 19 por país—, y esconderlo cambiaría el IVA de un
  // documento sin que nadie lo pida. Los cuatro españoles siempre, y el valor que venga si no es
  // ninguno de ellos.
  //
  // EL RÓTULO NO CAMBIA: «IVA por defecto (%)» ya estaba aprobado y las opciones son NÚMEROS,
  // que son dato. No hay microcopy nueva, así que no hay marcador que declarar — ponerlo donde
  // hay copy aprobada la sustituiría por un provisional, que es peor.
  // ═══════════════════════════════════════════════════════════════════════════════════════
  const fieldVatDefault = createFieldSelect("IVA por defecto (%)", "vat_default");
  window.tiposDeIva.pintarOpciones(fieldVatDefault.select, window.tiposDeIva.opciones(21));
  window.tiposDeIva.ponerValor(fieldVatDefault.select, "21");
  // El resto del fichero lee y escribe `fieldVatDefault.input`: se mantiene el mismo nombre
  // apuntando al `<select>` para no tocar los seis sitios que ya lo usaban. Cambiar aquí el
  // elemento y no el nombre es lo que hace que este diff sea de UNA pieza y no de siete.
  fieldVatDefault.input = fieldVatDefault.select;

  // ── SCRUM-656 (T7) · CÓMO SE PRESENTA EL IVA EN ESTE PRESUPUESTO ────────────────────────
  // Va AQUÍ y no en Configuración porque lo decide el profesional cada vez, según el cliente que
  // tenga delante. Sus dos presupuestos reales lo demuestran: uno cierra con «IVA NO INCLUIDO» y
  // el otro con TOTAL + 21% + TOTAL IVA INCLUIDO.
  //
  // Es un SELECT y no dos casillas: los dos modos son excluyentes, y dos checkboxes dejan pintar
  // «ninguno» y «los dos» — dos estados que el documento no sabe representar.
  //
  // ⛔ Y NO EXISTE EN LA FACTURA: una factura lleva base, cuota y total siempre.
  const fieldIvaModo = createFieldSelect("IVA del presupuesto", "iva_modo");
  for (const [valor, texto] of [["sumar", "Sumar el IVA al final"], ["no_incluido", "IVA no incluido"]]) {
    const o = document.createElement("option");
    o.value = valor;
    o.textContent = texto;
    fieldIvaModo.select.appendChild(o);
  }
  fieldIvaModo.select.value = "sumar";   // lo que el documento hace hoy; cambiarlo sería mover el IVA de todos
  // SCRUM-286: el IVA por defecto NO es un dato del cliente — es el que se aplica a cada línea
  // nueva (`addLine` lo lee como reserva, L~2068/2261). Su sitio es el bloque de Líneas, delante
  // de ellas. Va en su propia `quote-form-row` para conservar el ancho de un tercio que ya tenía:
  // no es un cambio de tamaño disfrazado de reordenado.
  //
  // 🔴 SCRUM-915d · EN EL PRESUPUESTO, LOS DOS IVA SE VAN A «AJUSTES DEL DOCUMENTO» (v3 aprobada):
  // deciden cómo sale el documento y casi nunca se tocan, y en el paso Conceptos la v3 deja sólo
  // las líneas. En el DOCUMENTO SUELTO no hay paso de Condiciones donde vivir, así que hasta 915g el
  // IVA por defecto se quedó en Conceptos.
  //
  // 🔴 SCRUM-915g · YA NO: en el justificante el IVA por defecto es la fila «Ajustes del documento»
  // del ÚLTIMO paso, «Revisar y emitir» (v3 aprobada: `docs/prototipos/SCRUM-915/editor-presupuesto.html`,
  // `filaAjustes`, donde en el justificante va ANTES de la línea de resumen del cliente). Llega
  // CERRADA, con su resumen «IVA por defecto 21 %» y un «Cambiar» que la abre EN LA PÁGINA, sin modal.
  // No se reutiliza `blockDelivery`: es la fila del PRESUPUESTO, y las tres cosas que recibe sin
  // condición (datos del cliente, descripción, pie de Condiciones) no existen en un justificante.
  //
  // Son DOS filas y no una fila con dos padres, a propósito: el censo de orden (SCRUM-286) coloca
  // cada nodo bajo el PRIMER padre que visita, y una sola fila colgada de Líneas y de Ajustes
  // pondría el IVA del presupuesto en «Líneas» sobre el papel aunque en pantalla esté en Ajustes.
  const linesVatRow = document.createElement("div");
  linesVatRow.className = "quote-form-row";
  blockDelivery.appendChild(linesVatRow);
  const ajustesSuelto = document.createElement("div");
  ajustesSuelto.className = "quote-ajustes";
  const ajustesSueltoTitulo = document.createElement("h3");
  ajustesSueltoTitulo.className = "quote-block-title";
  ajustesSueltoTitulo.textContent = "Ajustes del documento";
  ajustesSuelto.appendChild(ajustesSueltoTitulo);
  const ajustesSueltoValor = document.createElement("span");
  ajustesSueltoValor.className = "quote-fila__valor";
  ajustesSuelto.appendChild(ajustesSueltoValor);
  const ajustesSueltoBoton = document.createElement("button");
  ajustesSueltoBoton.type = "button";
  ajustesSueltoBoton.className = "quote-paso__cambiar";
  ajustesSueltoBoton.textContent = "Cambiar";
  ajustesSuelto.appendChild(ajustesSueltoBoton);
  const sueltoVatRow = document.createElement("div");
  sueltoVatRow.className = "quote-form-row";
  if (esDocumentoSuelto) ajustesSuelto.appendChild(sueltoVatRow);
  if (esDocumentoSuelto) sueltoVatRow.appendChild(fieldVatDefault.wrapper);
  else linesVatRow.appendChild(fieldVatDefault.wrapper);
  // 🔴 SCRUM-1805 ① (1787f ⑤.3, c.22325 ②) · la fila «Ajustes del documento» de la factura SUBE de
  // «Revisar y emitir» (915g) al paso Condiciones, detrás de las filas de pagos y vencimiento: es la
  // cuarta fila, como en el presupuesto. Se cuelga AQUÍ, al nivel del esqueleto, por el censo de
  // orden (SCRUM-286), y antes del pie del paso, que se cuelga más abajo.
  if (esDocumentoSuelto) blockConditions.appendChild(ajustesSuelto);
  // SCRUM-1804 · el mismo aviso del 10 % que la línea (este valor BAJA a cada línea nueva), DEBAJO
  // de la fila y a todo su ancho: dentro de la columna del campo salía de 173 px (medido a 1280).
  window.tiposDeIva.conectarAvisoIvaAlDiez(fieldVatDefault.select, null, { trasDe: esDocumentoSuelto ? sueltoVatRow : linesVatRow });
  // SCRUM-656: al lado del IVA por defecto, que es su misma familia de decisiones.
  // SCRUM-600 · el IVA POR DOCUMENTO (`ivaModo`) es otra clave que el emisor descarta, y su
  // rótulo dice «presupuesto». El IVA POR LÍNEA sí sobrevive y se queda: es `tax`, la única vía
  // por la que el impuesto llega a la factura.
  if (!esDocumentoSuelto) linesVatRow.appendChild(fieldIvaModo.wrapper);
  // SCRUM-915d · la dirección de la obra, detrás del IVA (orden de la v3 dentro de la fila).
  if (!esDocumentoSuelto) blockDelivery.appendChild(fieldDireccionObra.wrapper);
  if (!esDocumentoSuelto) blockDelivery.appendChild(direccionObraWrap);

    // Checkbox WhatsApp
    // A2.3: el checkbox "Enviar por WhatsApp automáticamente" desaparece — al
    // crear, el modal de previsualización ofrece SIEMPRE elegir: WhatsApp,
    // email, descargar PDF o seguir editando.

    // Checkbox: incluir descripción en PDF (MVP: solo afecta a la vista previa por ahora)
const descWrapper = document.createElement("div");
descWrapper.className = "field inline-checkbox";

const descLabel = document.createElement("label");
const descCheck = document.createElement("input");
descCheck.type = "checkbox";
descCheck.name = "include_description";
descCheck.checked = false;

descLabel.appendChild(descCheck);
descLabel.appendChild(document.createTextNode(" Incluir descripción en el PDF"));
descWrapper.appendChild(descLabel);

// SCRUM-286: «Incluir descripción en el PDF» decide QUÉ VE EL CLIENTE en el documento — misma
// familia que `docFields`. Va al bloque de Envío, no al del cliente.
// SCRUM-915d: ese bloque es hoy «Ajustes del documento»; la casilla se cuelga detrás de los
// datos del cliente (ver `docFieldsWrapper`), que es el orden de la v3.

  
    // ---------- CONDICIONES DE PAGO (SELECT) ----------
    const fieldPaymentTerms = createFieldSelect(
      "Condiciones de pago",
      "payment_terms"
    );
    const paymentSelect = fieldPaymentTerms.select;
  
    // Opción vacía (sin condiciones)
    const optNone = document.createElement("option");
    optNone.value = "";
    optNone.textContent = "Sin condiciones específicas";
    paymentSelect.appendChild(optNone);
  
    // 100% al aceptar
    const optFull = document.createElement("option");
    optFull.value = "FULL_UPFRONT";
    optFull.textContent = "Pago 100% al aceptar";
    paymentSelect.appendChild(optFull);
  
    // 50/50
    const opt5050 = document.createElement("option");
    opt5050.value = "FIFTY_FIFTY";
    opt5050.textContent = "50% al aceptar, 50% al finalizar";
    paymentSelect.appendChild(opt5050);
  
    // Solo presupuesto, sin facturación automática
    const optManual = document.createElement("option");
    optManual.value = "MANUAL";
    optManual.textContent = "Solo presupuesto (facturación manual)";
    paymentSelect.appendChild(optManual);

    // SCRUM-27: plan de cobro personalizado por tramos. Valor "CUSTOM" es marcador de front:
    // el payload manda paymentTerms:null + customBillingPlan con los tramos.
    const optCustom = document.createElement("option");
    optCustom.value = "CUSTOM";
    optCustom.textContent = "Plan personalizado (por tramos)";
    paymentSelect.appendChild(optCustom);
  
    // Valor por defecto para el MVP
    paymentSelect.value = "FULL_UPFRONT";

    filaCobroDetalle.appendChild(fieldPaymentTerms.wrapper); // SCRUM-915d: en su fila de Condiciones

    // ---------- SCRUM-27: EDITOR DE TRAMOS PERSONALIZADOS (oculto salvo "Personalizado") ----------
    // Clona el patrón addLine/lines[]: filas {etiqueta, %}, añadir/quitar, recolectar a un array,
    // suma en vivo con aviso "deben sumar 100 %". Reutiliza .input/.btn/.btn-icon (sin CSS nueva).
    const stagesWrapper = document.createElement("div");
    stagesWrapper.style.cssText = "display:none;margin-top:10px;padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--surface-2)";
    const stagesHeader = document.createElement("div");
    stagesHeader.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:8px";
    stagesHeader.innerHTML = '<span class="pq-tramos-titulo">Tramos de cobro</span>';
    const addStageBtn = document.createElement("button");
    addStageBtn.type = "button";
    addStageBtn.className = "btn btn-secondary btn-sm";
    addStageBtn.textContent = "+ Añadir tramo";
    stagesHeader.appendChild(addStageBtn);
    stagesWrapper.appendChild(stagesHeader);
    const stagesRows = document.createElement("div");
    stagesRows.style.cssText = "display:flex;flex-direction:column;gap:8px";
    stagesWrapper.appendChild(stagesRows);
    const stagesSum = document.createElement("div");
    stagesSum.style.cssText = "margin-top:8px;font-size:12.5px;font-weight:600";
    stagesWrapper.appendChild(stagesSum);

    const stages = []; // { row, labelInput, pctInput }

    function recalcStagesSum() {
      const total = stages.reduce((s, st) => s + (parseFloat(String(st.pctInput.value).replace(",", ".")) || 0), 0);
      const ok = Math.abs(total - 100) < 1e-7; // SCRUM-1986j: el margen de `planTramosEstado`, aquí en puntos
      const suman = String(Math.round(total * 1e4) / 1e4).replace(".", ","); // sin cortar a 2 decimales: 100,004 no puede leerse «100»
      stagesSum.textContent = ok
        ? `Suman ${suman} % ✓`
        : `Suman ${suman} % — deben sumar 100 %`;
      stagesSum.style.color = ok ? "var(--green-600)" : "var(--danger)";
    }

    function addStage(initial) {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;gap:8px;align-items:center";
      const labelInput = document.createElement("input");
      labelInput.type = "text";
      labelInput.className = "input";
      labelInput.placeholder = "Etiqueta (p. ej. Anticipo)";
      labelInput.style.cssText = "flex:1;min-width:0";
      labelInput.value = (initial && initial.label) || "";
      const pctInput = document.createElement("input");
      pctInput.type = "number";
      pctInput.min = "0";
      pctInput.step = "1";
      pctInput.className = "input";
      pctInput.placeholder = "%";
      pctInput.style.cssText = "width:84px";
      pctInput.value = (initial && initial.pct != null) ? initial.pct : "";
      const rmBtn = document.createElement("button");
      rmBtn.type = "button";
      rmBtn.className = "btn-icon";
      rmBtn.title = "Eliminar tramo";
      rmBtn.textContent = "🗑️";
      row.appendChild(labelInput);
      row.appendChild(pctInput);
      row.appendChild(rmBtn);
      stagesRows.appendChild(row);
      const stageObj = { row, labelInput, pctInput };
      stages.push(stageObj);
      const onInput = () => { recalcStagesSum(); scheduleDraftSave(); };
      labelInput.addEventListener("input", onInput);
      pctInput.addEventListener("input", onInput);
      rmBtn.addEventListener("click", () => {
        const i = stages.indexOf(stageObj);
        if (i >= 0) stages.splice(i, 1);
        row.remove();
        recalcStagesSum();
        scheduleDraftSave();
      });
      recalcStagesSum();
    }

    // Recolecta los tramos como el backend los espera: percentage en FRACCIÓN 0-1 (como los
    // presets [0.5,0.5]) + etiqueta trim. La suma-100% / etiqueta / %>0 se revalida en el server.
    function collectCustomStages() {
      return stages.map((s) => ({
        percentage: (parseFloat(String(s.pctInput.value).replace(",", ".")) || 0) / 100,
        label: (s.labelInput.value || "").trim(),
      }));
    }
    // SCRUM-37: delega en `planTramosEstado` (api.js) en vez de llevar su propia aritmética.
    // Antes esta función era una SEGUNDA copia de la regla del servidor, y el editor de
    // SCRUM-37 iba a ser la tercera. Cada copia es una que puede separarse del backend sin que
    // nadie lo note — el patrón de `vat_default` y de SCRUM-141. Ahora hay UNA, y un test
    // diferencial la compara contra el dominio (`scrum37-plan-front-vs-back`).
    function customStagesValid() {
      return planTramosEstado(collectCustomStages(), 0).ok;
    }

    addStageBtn.addEventListener("click", () => addStage());
    filaCobroDetalle.appendChild(stagesWrapper); // SCRUM-915d: los tramos, con su plan de cobro

    // ---------- A16.2: CADUCIDAD (validUntil, default 30 días) ----------
    const validWrapper = document.createElement("div");
    validWrapper.className = "field";
    const validLabel = document.createElement("label");
    validLabel.textContent = "Válido hasta";
    const validInput = document.createElement("input");
    validInput.type = "date";
    validInput.id = "quote-valid-until";
    // 🔴 SCRUM-633 · EL DÍA, EN LA ZONA DEL MERCHANT. Antes: `toISOString().slice(0, 10)`, que
    // da el día en UTC. Medido sobre 2026 para un profesional en Madrid: a las 09:00 y a las
    // 12:00 fallan 0 días de 365, pero a la 01:00 son 210 y a las 00:30 son 335. No es «el
    // cambio de hora» —quien lea eso buscará dos días al año—: es que UTC y la hora local son
    // dos calendarios distintos casi todas las noches.
    //
    // La zona es la del NEGOCIO y no la del navegador: un empleado que viaja vería una
    // caducidad distinta de la que rige el presupuesto. La regla vive en la pieza pura.
    //
    // ⚠️ LOS CINCO SITIOS SE ARREGLAN JUNTOS. Hoy los cinco fallan en el MISMO sentido, así que
    // coinciden; arreglar uno solo los desincroniza, y una caducidad en la que el formulario dice
    // un día, la base otro y el papel del cliente un tercero es PEOR que la que está mal en los
    // cinco a la vez.
    // 🔴 SIN `currentMerchant` AQUÍ, y lo cazó el banco de vistas: esa variable se declara 550
    // líneas más abajo y leerla al construir el formulario revienta la pantalla entera
    // («Cannot access before initialization»). Se pinta con la zona por defecto —UTC, lo que el
    // sistema hacía antes— y se REFRESCA en cuanto el merchant llega.
    const diaPintadoPorDefecto = window.quoteCaducidad.diaPorDefecto(null, 30);
    validInput.value = diaPintadoPorDefecto;
    validInput.min = window.quoteCaducidad.diaPorDefecto(null, 1);
    const validNote = document.createElement("p");
    validNote.style.cssText = "font-size:12px;color:var(--muted);margin:4px 0 0";
    validNote.textContent = "Pasada esta fecha el presupuesto caduca solo y el cliente verá \"pide uno actualizado\".";
    /**
     * SCRUM-633 · recalcula la caducidad con la zona del NEGOCIO, cuando ya se sabe cuál es.
     *
     * 🔴 SÓLO SI EL PROFESIONAL NO HA ELEGIDO NADA. Se compara con el valor que se pintó al
     * construir el formulario: si sigue ahí, nadie lo ha tocado y se puede corregir; si lo ha
     * cambiado, mandar el suyo. Pisar una fecha elegida a mano sería cambiar un documento por
     * detrás, que es peor que el desfase de un día que esto viene a arreglar.
     */
    function refrescarCaducidad() {
      // Se compara con lo que SE PINTÓ, no con un recálculo: a las 23:59 el recálculo daría otro
      // día y el refresco se saltaría justo en la franja que este ticket viene a arreglar.
      if (validInput.value === diaPintadoPorDefecto) {
        validInput.value = window.quoteCaducidad.diaPorDefecto(currentMerchant, 30);
      }
      validInput.min = window.quoteCaducidad.diaPorDefecto(currentMerchant, 1);
      // SCRUM-1805 ① · el vencimiento de la factura, con la misma regla: sólo si nadie lo ha tocado.
      // (`dueInput` se declara más abajo en este mismo bloque; esto corre cuando llega el merchant.)
      if (dueInput.value === diaVencePorDefecto) {
        dueInput.value = window.quoteCaducidad.diaPorDefecto(currentMerchant, 30);
      }
    }
    window.__refrescarCaducidadDelPresupuesto = refrescarCaducidad;

    validWrapper.appendChild(validLabel);
    validWrapper.appendChild(validInput);

    // ---------- SCRUM-605 (DOC-15): ATAJOS DE VENCIMIENTO ----------
    // Hasta hoy la única forma de poner la fecha era el calendario nativo. Los atajos escriben
    // el valor y ya está: NO se toca el `value` por defecto (+30 d) ni el `min` (+1 d), porque
    // quien no pulse nada tiene que ver exactamente lo de antes.
    //
    // La aritmética NO vive aquí: está en `quoteAtajosVencimiento.js`, en funciones puras, para
    // poder exigirle los bordes que muerden en fechas —fin de mes, cambio de año, bisiesto— que
    // desde este fichero no se pueden probar (`node:test` no puede importar una vista).
    //
    // 🔴 AB3: se REUTILIZA la fila de fichas de F6 (`quote-plantillas` + `quote-plantilla-chip`),
    // que ya trae los 44 px de objetivo táctil y el anillo de foco de AB6. Cero CSS nuevo y cero
    // estilos en línea.
    //
    // Si el script no hubiera cargado, no se pinta nada y el campo queda como estaba: un atajo
    // que falta es peor que ninguno sólo si además rompe el campo.
    const atajosVenc = (typeof window !== 'undefined' && window.QUOTE_ATAJOS_VENCIMIENTO) || null;
    if (atajosVenc) {
      const atajosFila = document.createElement("div");
      atajosFila.className = "quote-plantillas";
      atajosVenc.DIAS_ATAJO.forEach(function (dias) {
        const chip = document.createElement("button");
        // `type=button` es obligatorio: sin él, dentro del <form>, el clic ENVIARÍA el
        // presupuesto. Mismo motivo que el segundo «+ Añadir línea» (SCRUM-133).
        chip.type = "button";
        chip.className = "quote-plantilla-chip";
        const rotulo = atajosVenc.rotuloDeAtajo(dias);
        const nombre = document.createElement("span");
        nombre.className = "quote-plantilla-chip__nombre";
        nombre.textContent = rotulo;
        chip.appendChild(nombre);
        // SCRUM-605 · el nombre accesible NO es el rótulo: dice la acción entera, porque un lector
        // de pantalla puede no dar como contexto el campo de al lado. Contiene el rótulo visible.
        chip.setAttribute("aria-label", atajosVenc.nombreAccesibleDeAtajo(dias));
        chip.addEventListener("click", function () {
          // 🔴 SCRUM-750 · EL MERCHANT VA DENTRO. Sin él, el atajo calculaba el día en la zona del
          // NAVEGADOR mientras el valor por defecto y el `min` de este mismo campo lo calculan en
          // la del NEGOCIO — medido: con el navegador en `Pacific/Auckland` discrepaban el 45,6 %
          // de los instantes del año. Ahora los tres salen de `quoteCaducidad.diaPorDefecto`.
          //
          // `currentMerchant` SÍ se puede leer aquí, al revés que al construir el formulario: esto
          // corre dentro de un manejador de clic, mucho después de que la variable exista. Es el
          // mismo momento en que la lee `refrescarCaducidad`.
          const fecha = atajosVenc.fechaDeAtajo(dias, currentMerchant);
          // Si no se puede calcular no se escribe NADA: mejor que el campo se quede como está
          // que meterle una fecha inventada en un documento que el cliente va a recibir.
          if (fecha) validInput.value = fecha;
        });
        atajosFila.appendChild(chip);
      });
      validWrapper.appendChild(atajosFila);
    }

    validWrapper.appendChild(validNote);
    // SCRUM-1805 ① · la caducidad es del PRESUPUESTO (su nota y sus atajos lo dicen): en la factura su
    // fila lleva el vencimiento, `dueWrapper`, justo debajo.
    if (!esDocumentoSuelto) filaValidezDetalle.appendChild(validWrapper); // SCRUM-915d: en su fila de Condiciones

    // ---------- SCRUM-1805 ① (1787f ⑤.2) · «VENCE EL», el vencimiento de la FACTURA ----------
    // Un control PROPIO y no `validWrapper` con otro rótulo: aquél guarda `validUntil` (lo vigila
    // `tests/scrum600e-condiciones-contra-el-emisor.test.mjs`) y arrastra una nota y unos atajos que
    // hablan de la caducidad del presupuesto. Viaja como `dueDate` (`Invoice.dueDate`, 1787i), con la
    // MISMA conversión que `validUntil` (fin del día). Por defecto, +30 días (enunciado de SCRUM-1805),
    // calculados en la zona del NEGOCIO con la pieza de SCRUM-633 y refrescados como la caducidad.
    // Vaciarlo es «sin vencimiento»: la clave no viaja y `due_date` queda NULL.
    const dueWrapper = document.createElement("div");
    dueWrapper.className = "field";
    const dueInput = document.createElement("input");
    dueInput.type = "date";
    dueInput.id = "invoice-due-date";
    const dueLabel = document.createElement("label");
    dueLabel.htmlFor = dueInput.id;
    dueLabel.textContent = "Vence el";
    const diaVencePorDefecto = window.quoteCaducidad.diaPorDefecto(null, 30);
    dueInput.value = diaVencePorDefecto;
    dueWrapper.appendChild(dueLabel);
    dueWrapper.appendChild(dueInput);
    if (esDocumentoSuelto) filaValidezDetalle.appendChild(dueWrapper);

    // ---------- A2.1: MÉTODOS DE PAGO PARA ESTE PRESUPUESTO ----------
    // ☐ Tarjeta ☐ Bizum ☐ Transferencia — todos marcados por defecto (= null
    // en el payload: el cliente ve todos los que el merchant tenga activos).
    const payMethodsWrapper = document.createElement("div");
    payMethodsWrapper.className = "field";
    payMethodsWrapper.innerHTML =
      '<label class="pay-methods-title">Formas de pago que verá el cliente</label>';
    const pmRow = document.createElement("div");
    pmRow.className = "pay-methods-row";
    const pmDefs = [
      { key: "card", label: "💳 Tarjeta" },
      { key: "bizum", label: "📲 Bizum" },
      { key: "transfer", label: "🏦 Transferencia" },
    ];
    const pmChecks = {};
    pmDefs.forEach(function (def) {
      const lbl = document.createElement("label");
      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.checked = true;
      pmChecks[def.key] = chk;
      lbl.appendChild(chk);
      lbl.appendChild(document.createTextNode(" " + def.label));
      pmRow.appendChild(lbl);
    });
    payMethodsWrapper.appendChild(pmRow);
    const pmNote = document.createElement("p");
    pmNote.className = "pay-methods-note";
    pmNote.textContent = "Solo se muestran las que tengas configuradas (IBAN, Bizum o tarjeta).";
    payMethodsWrapper.appendChild(pmNote);
    // Bug fundador (8-jul): mostrar la comisión de tarjeta (0,9 %, APPLICATION_FEE_BPS).
    // Mismo copy que Planes/Configuración: Bizum y transferencia son gratis.
    const pmFee = document.createElement("p");
    pmFee.className = "pay-methods-note";
    pmFee.innerHTML = "💳 La tarjeta lleva una comisión del <strong>0,9 %</strong> por cobro. Bizum y transferencia, gratis.";
    payMethodsWrapper.appendChild(pmFee);
    filaPagosDetalle.appendChild(payMethodsWrapper); // SCRUM-915d: cómo se COBRA va a Condiciones

    // ═══ SCRUM-2025 · SÓLO LAS FORMAS DE PAGO QUE EL NEGOCIO PUEDE COBRAR ═══════════════════════
    // Las casillas nacen las tres marcadas; al llegar el merchant (`loadInitialData`) se ajustan a
    // `viasDeCobro`, el criterio del servidor (SCRUM-519). La regla vive en
    // `formasDePagoDisponibles.js`, que la suite ejecuta sin navegador; aquí sólo se pinta.
    // `null` = aún no ha llegado el merchant: la pieza lo trata como «las tres», igual que antes.
    let casillasDePago = null;

    /**
     * Pinta el veredicto de la pieza. 'quitada' → la casilla sale de la fila (Tarjeta sin Connect,
     * Bizum sin confirmar: sin texto firmado que lo explique, A10). 'desactivada' → se queda,
     * atenuada y con su motivo — sólo la transferencia lo tiene firmado.
     */
    function aplicarCasillasDePago(c) {
      casillasDePago = c;
      pmDefs.forEach(function (def) {
        const chk = pmChecks[def.key];
        const estado = c[def.key];
        if (estado === 'marcada') return;
        chk.checked = false;
        chk.disabled = true;
        const lbl = chk.closest('label');
        if (!lbl) return;
        if (estado === 'quitada') { lbl.remove(); return; }
        lbl.classList.add('pay-methods-off');
        if (def.key === 'transfer') {
          lbl.title = 'Añade tu IBAN en Configuración para ofrecer transferencia';
          lbl.appendChild(Object.assign(document.createElement('span'), {
            className: 'pay-methods-note',
            textContent: '(añade tu IBAN en Configuración)',
          }));
        }
      });
      // Sin Tarjeta, la comisión del 0,9 % habla de un medio que no se ofrece.
      pmFee.hidden = !c.notaComision;
    }

    // Devuelve el array para el payload, o undefined si están todas (= sin límite). Nunca una vía
    // no disponible: lo decide `paraElEnvio` (SCRUM-2025).
    function selectedPayMethods() {
      const FP = window.formasDePagoDisponibles; if (FP) return FP.paraElEnvio(seleccionDePagoActual(), casillasDePago);
      const sel = seleccionDePagoActual();
      if (sel.length === 0 || sel.length === pmDefs.length) return undefined;
      return sel;
    }

    // ═══ SCRUM-586 (CONT-13) · LAS FORMAS DE PAGO PACTADAS CON EL CLIENTE, PROPUESTAS ═══════════
    //
    // LA VÍCTIMA: el administrador de fincas que no paga con tarjeta jamás, y el profesional que
    // tiene que ACORDARSE de desmarcarla en cada documento. El día que se le olvida, el cliente ve
    // un botón que su gestoría no va a pulsar y el cobro se queda esperando.
    //
    // 🔴 SE PROPONE. NO SE APLICA SOLO — y aquí la razón es MÁS fuerte que en la tira del 587, de
    // la que esto deriva. Allí el estado por defecto del documento era «sin descuento» y aplicar
    // AÑADÍA. Aquí el documento nace con LAS TRES MARCADAS, así que aplicar RESTA opciones de
    // cobro: si el cliente sólo tiene «transferencia» y el profesional no se fija, el cobro se
    // retrasa ENTERO. Y al revés cuesta igual, marcar tarjeta mete la comisión del 0,9 %.
    // CUANDO APLICAR CUESTA EN AMBOS SENTIDOS, SE PROPONE (fundador, 5-sep-2026).
    //
    // Por eso esto es UNA TIRA CON UN BOTÓN y no una línea que marque las casillas al elegir
    // cliente. La regla —qué se propone, qué se descarta por ilegible y cuántas casillas
    // cambiarían— vive entera en `formaDePagoPorDefecto.js`, que la suite EJECUTA sin navegador.
    // Aquí sólo se pinta y se llama.
    // 🔴 EL CONTADOR DE RANURAS SIN FIRMAR DE ESTA TIRA. Es lo que distingue «no se pinta
    // marcador» de «lo ha firmado el fundador» — la avería que cerró SCRUM-726, y el mecanismo que
    // el 587 dejó en `DTO_POR_DEFECTO_SIN_APROBAR`. El contador vive donde vive el texto.
    //
    // DOS y no tres: el texto de la tira y el rótulo del botón. Los otros dos candidatos de este
    // ticket —el rótulo y la ayuda del campo del CLIENTE— NO están en el código y por eso no se
    // cuentan aquí: su campo no existe todavía, porque la columna sólo está aplicada en dev y
    // `prisma/schema.prisma` es del fundador. Contarlos aquí diría que hay cuatro textos en esta
    // pantalla, y en esta pantalla hay dos. Sus literales, con su caja medida, están en
    // `docs/master/SCRUM-586.md`.
    //
    // ⚠️ NO se suma al contador del 587: aquél cuenta los textos del modal de CLIENTES. Mezclar las
    // dos poblaciones haría que el mismo número significara dos cosas — el defecto de SCRUM-714.
    //
    // 🔴 6-sep-2026 · BAJA DE 2 A 1. El asesor FIRMÓ el texto de la tira; el rótulo del BOTÓN sigue
    // sin firmar y por eso esto no baja a 0. Que el contador siga en pie con un 1 es justo lo que
    // impide leer «ya no hay marcador que me estorbe» como «ya está aprobado todo».
    //
    // 🔴 SCRUM-915k · 21-sep-2026 · BAJA DE 1 A 0. El comentario 15868 de SCRUM-915 firmó el rótulo del
    // botón, «Aplicar», y su marcador se retiró en el mismo commit. La constante SE QUEDA aunque valga
    // cero —misma decisión que `SIN_APROBAR` en `atajoNuevo.js`—: sigue distinguiendo «no hay marcador»
    // de «lo firmó el fundador», y si entra otro texto sin firma en esta tira tiene dónde subir.
    const FORMA_DE_PAGO_SIN_APROBAR = 0;
    void FORMA_DE_PAGO_SIN_APROBAR; // se declara para que se pueda leer; no lo consume la vista

    /**
     * ✅ MICROCOPY FIRMADA POR EL ASESOR · 6-sep-2026 · el texto de la tira.
     *
     * **«Formas de pago pactadas»** — 23 caracteres. Firmada CON LA CAJA MEDIDA delante, en
     * navegador real (Edge) y con los literales extraídos del propio fuente por AST:
     *
     *   · 929 px — bloque útil 839,0 px · texto 335,1 × 20,3 px (UNA línea, peor caso: dos métodos)
     *   · 390 px — bloque útil 324,0 px · texto 294,0 × 40,5 px (dos líneas) · un método: 263,7 × 20,3
     *   · el botón mantiene sus 44,0 px de alto (AB6) en las dos anchuras.
     *
     * 🔴 «PACTADAS» Y NO «POR DEFECTO», y el motivo es que **no se inventó una palabra: se derivó
     * de una ya firmada**. El fundador aprobó «Descuento pactado (%)» el 4-sep-2026 en el modal de
     * cliente y dejó escrito por qué: es la palabra del DOMINIO —un acuerdo con ESE cliente, no una
     * preferencia de la aplicación—. Meter «por defecto» aquí habría puesto dos palabras para la
     * misma idea a dos pantallas de distancia.
     *
     * 🔴 Y ES EL MISMO LITERAL QUE EL RÓTULO DEL CAMPO DEL CLIENTE, a propósito: un nombre por
     * concepto, la regla que SCRUM-591 dejó escrita para «+ Nuevo cliente». Por eso el censo de
     * SCRUM-402 contaba CUATRO marcadores donde había DOS frases.
     *
     * Su registro vive en `docs/master/SCRUM-586.md` y **NO en `docs/microcopy/`**: ese directorio
     * es el del FUNDADOR y `constaAprobado()` lo barre (SCRUM-726), así que una firma del asesor
     * metida ahí pasaría por la suya.
     */
    const FORMA_DE_PAGO_ROTULO_TIRA = "Formas de pago pactadas";

    const propuestaPagoWrap = document.createElement("div");
    // `info` y no `warning`, igual que la tira del 587: un acuerdo que el profesional pactó no es
    // un aviso de que algo va mal.
    propuestaPagoWrap.className = "alert info quote-propuesta-pago";
    propuestaPagoWrap.hidden = true;

    const propuestaPagoTexto = document.createElement("span");
    propuestaPagoTexto.className = "quote-propuesta-pago__texto";

    const propuestaPagoBtn = document.createElement("button");
    propuestaPagoBtn.type = "button";
    propuestaPagoBtn.className = "btn-ghost btn-sm";
    // SCRUM-915k · «Aplicar», FIRMADO en el comentario 15868 de SCRUM-915 (sustituye al marcador que
    // llevó desde SCRUM-586). Es la misma acción que el botón del descuento pactado —«acepto la
    // propuesta»—, y el fundador firmó un rótulo para cada uno: «Aplicar» aquí, donde lo que se
    // aplica son unas formas de pago, y «Aplicar a las líneas» allí.
    propuestaPagoBtn.textContent = "Aplicar";

    propuestaPagoWrap.appendChild(propuestaPagoTexto);
    propuestaPagoWrap.appendChild(propuestaPagoBtn);
    filaPagosDetalle.appendChild(propuestaPagoWrap); // SCRUM-915d: con las formas de pago

    /**
     * Las casillas marcadas AHORA, todas.
     *
     * NO es `selectedPayMethods`, y la diferencia es la razón de que exista: aquélla devuelve
     * `undefined` cuando están las tres, porque es lo que el PAYLOAD necesita para decir «sin
     * límite». Aquí hace falta la lista de verdad, porque lo que se hace con ella es COMPARARLA
     * con lo pactado — y `undefined` y «las tres» no se pueden comparar con nada.
     */
    function seleccionDePagoActual() {
      return pmDefs.filter(function (d) { return pmChecks[d.key].checked; }).map(function (d) { return d.key; });
    }

    /**
     * 🔴 LO PACTADO, RECORTADO A LO QUE ESTE MERCHANT PUEDE OFRECER HOY.
     *
     * Arriba, en `loadInitialData`, hay un bloque llamado «checkboxes de métodos HONESTOS»: sin
     * IBAN, la casilla de transferencia se DESMARCA y se DESACTIVA con su motivo, para no dejar
     * ofrecer algo que no va a salir. Sin este recorte, un cliente con «transferencia» pactada
     * haría que la tira propusiera justo eso, y el clic marcaría una casilla desactivada —
     * `selectedPayMethods` la lee por `.checked` y NO mira `disabled`, así que el método viajaría
     * en el payload. Es decir: este ticket desharía esa honestidad desde otra pantalla, y el
     * cliente vería una forma de pago que su profesional no tiene configurada.
     *
     * Se recorta ANTES de calcular el alcance, no sólo al aplicar: si no, la tira contaría como
     * «cambiaría 1 casilla» algo que el clic no puede cambiar, y se quedaría visible para siempre
     * ofreciendo lo mismo.
     */
    function metodosOfrecibles() {
      return pmDefs.filter(function (d) { return !pmChecks[d.key].disabled; }).map(function (d) { return d.key; });
    }

    function propuestaOfrecible(propuesta) {
      if (!Array.isArray(propuesta)) return null;
      const puede = metodosOfrecibles();
      const recortada = propuesta.filter(function (m) { return puede.indexOf(m) >= 0; });
      // Si no queda NADA que se pueda ofrecer, no hay propuesta. Proponer la lista vacía sería
      // proponer un documento que el cliente no puede pagar.
      return recortada.length ? recortada : null;
    }

    /**
     * 🔴 ESTA FUNCIÓN NO APLICA NADA, y el nombre lo dice. Decide si la tira se ve y con qué texto.
     *
     * Si algún día alguien mete aquí la aplicación «porque es más cómodo», el ticket se ha roto:
     * el guard de ALCANZABILIDAD de `tests/scrum586-forma-de-pago-por-cliente.test.mjs` cae, y cae
     * también si la llamada llega por una función intermedia.
     */
    function refrescarPropuestaDeFormaDePago() {
      const M = window.formaDePagoPorDefecto;
      // Sin la pieza —o con un cliente sin nada pactado— la tira no existe y el editor se comporta
      // EXACTAMENTE como antes de este ticket. Es el caso normal, no una degradación.
      if (!M) { propuestaPagoWrap.hidden = true; return; }
      // `clienteElegido` es la del 587 y NO se escribe una segunda: con dos formas de saber qué
      // cliente hay elegido, una se quedaría atrás el día que cambie el selector.
      const cliente = clienteElegido();
      const propuesta = propuestaOfrecible(M.propuestaPara(cliente));
      const alcance = M.hayPropuesta(cliente) && propuesta
        ? M.alcanceDe(seleccionDePagoActual(), propuesta) : 0;
      if (alcance <= 0) { propuestaPagoWrap.hidden = true; return; }
      propuestaPagoWrap.hidden = false;
      propuestaPagoWrap.dataset.metodos = propuesta.join(",");
      // ✅ TEXTO FIRMADO (ver `FORMA_DE_PAGO_ROTULO_TIRA` arriba, con su caja medida), y el DATO
      // junto a él: QUÉ formas de pago se pactaron es del profesional, no es microcopy, y sin verlo
      // la tira no le dejaría decidir nada — que es todo el punto del ticket. Los rótulos salen de
      // `pmDefs`, los MISMOS de las casillas de arriba: escribir «Bizum» a mano aquí sería un
      // segundo sitio donde vive el nombre de un método.
      const rotulos = pmDefs.filter(function (d) { return propuesta.indexOf(d.key) >= 0; })
        .map(function (d) { return d.label; }).join(" · ");
      propuestaPagoTexto.textContent = FORMA_DE_PAGO_ROTULO_TIRA + " · " + rotulos;
    }

    /**
     * 🔴 LA MITAD QUE APLICA, Y SE ALCANZA SÓLO DESDE EL CLIC.
     *
     * Está separada de la de arriba a propósito: es la frontera entre PROPONER y APLICAR, y es lo
     * que un futuro «pulido» tiraría sin enterarse. Sustituye la selección entera en vez de
     * rellenar huecos —al revés que su hermana del 587— porque una casilla no tiene estado
     * «vacío»: «las tres marcadas» es a la vez el valor de fábrica y una elección deliberada, y
     * desde el dato no se distinguen. Lo que da el consentimiento no puede ser una heurística:
     * es EL CLIC.
     */
    function aceptarPropuestaDeFormaDePago() {
      const M = window.formaDePagoPorDefecto;
      if (!M) return;
      const propuesta = propuestaOfrecible(M.propuestaPara(clienteElegido()));
      // La pieza pura decide QUÉ queda marcado; aquí sólo se escriben las casillas.
      const despues = M.aplicarA(seleccionDePagoActual(), propuesta);
      pmDefs.forEach(function (d) {
        // Una casilla DESACTIVADA no se toca ni para marcarla ni para desmarcarla: la desactivó
        // el bloque de «checkboxes honestos» porque el merchant no tiene cómo cobrar por ahí.
        if (pmChecks[d.key].disabled) return;
        pmChecks[d.key].checked = despues.indexOf(d.key) >= 0;
      });
      // Aceptada, la tira desaparece: ya no queda nada que proponer.
      propuestaPagoWrap.hidden = true;
      renderPreview();
      scheduleDraftSave();
    }

    propuestaPagoBtn.addEventListener("click", aceptarPropuestaDeFormaDePago);

    // Y si el profesional toca las casillas a mano, la tira se recalcula: en cuanto llega por su
    // cuenta a lo pactado, deja de ofrecerle lo que ya tiene. Sin esto la tira se quedaría
    // enseñando una propuesta que ya no cambiaría ni una casilla.
    pmDefs.forEach(function (d) {
      pmChecks[d.key].addEventListener("change", refrescarPropuestaDeFormaDePago);
    });

    // A20.4 (PV-FIX-CAMPOS): qué datos del cliente se MUESTRAN en el documento.
    // Default: todos marcados (comportamiento de siempre; solo salen si existen).
    const docFieldsWrapper = document.createElement("div");
    docFieldsWrapper.className = "field";
    docFieldsWrapper.innerHTML =
      '<label class="pay-methods-title">Datos del cliente en el documento</label>';
    const dfRow = document.createElement("div");
    dfRow.className = "pay-methods-row";
    const dfDefs = [
      { key: "name", label: "Nombre" },
      { key: "phone", label: "Teléfono" },
      { key: "taxId", label: "NIF" },
      { key: "email", label: "Email" },
    ];
    const dfChecks = {};
    dfDefs.forEach(function (def) {
      const lbl = document.createElement("label");
      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.checked = true;
      dfChecks[def.key] = chk;
      // SCRUM-1797 ① · la vista previa obedece a las casillas, como el PDF (arreglo de J1, SCRUM-1785
      // «Para Luis»): sin este oyente, desmarcar «Nombre» o «Teléfono» no cambiaba lo que se veía.
      chk.addEventListener("change", function () { renderPreview(); scheduleDraftSave(); });
      lbl.appendChild(chk);
      lbl.appendChild(document.createTextNode(" " + def.label));
      dfRow.appendChild(lbl);
    });
    docFieldsWrapper.appendChild(dfRow);

    // ── SCRUM-589 (CONT-18) · CON QUÉ NOMBRE SALE ESTE CLIENTE ──────────────────────────────
    //
    // Hasta hoy la razón social SUSTITUÍA al nombre siempre que existiera, sin que el
    // profesional pudiera evitarlo. Aquí deja de ser automático.
    //
    // 🔴 POR QUÉ RADIOS Y NO UNA QUINTA CASILLA. Las cuatro de arriba dicen «MUESTRA este campo»
    // y se SUMAN; el nombre no se suma, SUSTITUYE. Una casilla «Razón social» al lado de
    // «Nombre» dejaría cuatro combinaciones para tres resultados —¿qué sale con las dos
    // marcadas?— y además cambiaría el significado de ☑Nombre, que ya está firmado. Con dos
    // opciones excluyentes no existe la combinación imposible. Medido a 929 y 390: cuesta
    // +30,4 px en los dos anchos y la fila de casillas NO salta de línea (una quinta casilla sí
    // la parte a 390). Forma y textos firmados por el asesor el 6-sep-2026.
    //
    // Reutiliza `.inline-options` y `.radio-label`, que YA existen en el CSS: no se inventa
    // ninguna clase para esto.
    const dfNombreRow = document.createElement("div");
    dfNombreRow.className = "inline-options";
    dfNombreRow.style.marginTop = "6px";
    const dfNombreDefs = [
      { valor: "legal", label: "Razón social" },
      { valor: "comercial", label: "Nombre comercial" },
    ];
    const dfNombreRadios = {};
    dfNombreDefs.forEach(function (def) {
      const lbl = document.createElement("label");
      lbl.className = "radio-label";
      const r = document.createElement("input");
      r.type = "radio";
      r.name = "df-nombre";
      r.value = def.valor;
      // 🔴 EL DEFECTO ES «Razón social» A PROPÓSITO: es lo que este formulario hace HOY. Un
      // defecto en «Nombre comercial» cambiaría en silencio el nombre impreso de todos los
      // presupuestos nuevos de quien tenga razón social rellena.
      r.checked = def.valor === "legal";
      dfNombreRadios[def.valor] = r;
      lbl.appendChild(r);
      lbl.appendChild(document.createTextNode(" " + def.label));
      dfNombreRow.appendChild(lbl);
    });
    docFieldsWrapper.appendChild(dfNombreRow);

    // Con ☐Nombre la elección no pinta nada: se DESHABILITA, no se esconde. Esconderla haría
    // aparecer y desaparecer una fila entera al marcar una casilla —la pantalla daría un salto—
    // y además dejaría al profesional sin saber que la opción existe.
    function refrescarEleccionDeNombre() {
      const activo = dfChecks.name.checked;
      dfNombreDefs.forEach(function (def) { dfNombreRadios[def.valor].disabled = !activo; });
      dfNombreRow.style.opacity = activo ? "" : "0.5";
    }
    dfChecks.name.addEventListener("change", refrescarEleccionDeNombre);
    refrescarEleccionDeNombre();

    const dfNote = document.createElement("p");
    dfNote.className = "pay-methods-note";
    // SCRUM-589 · la nota de antes AFIRMABA la sustitución automática como un hecho («la razón
    // social sustituye al nombre si existe»). Con la elección delante, esa frase pasaba a ser
    // FALSA. Texto firmado por el asesor el 6-sep-2026.
    dfNote.textContent = "Solo aparecen los que el cliente tenga rellenos. Elige con qué nombre sale este cliente en el documento.";
    docFieldsWrapper.appendChild(dfNote);
    blockDelivery.appendChild(docFieldsWrapper);
    blockDelivery.appendChild(descWrapper); // SCRUM-915d: detrás de los datos del cliente (v3)

    // SCRUM-1174 · LOS DOS TEXTOS LIBRES DEL DOCUMENTO. El servidor los acepta y el PDF los pinta
    // desde SCRUM-593, pero el presupuesto no tenía DÓNDE escribirlos: sólo los montaba el albarán.
    // Es el MISMO componente que el albarán (`textoDelDocumento.js`), con sus rótulos ya firmados:
    // ni copy nueva ni un segundo formulario. Van en «Envío», junto a qué datos del cliente salen y
    // cómo se presenta el IVA: los tres deciden cómo sale el documento.
    // Sólo en el PRESUPUESTO: la factura suelta compone su cuerpo en `cuerpoDelDocumentoSuelto.js`.
    // La guarda, en la forma simple que lee el censo de SCRUM-600e: una compuesta le es opaca.
    const textoDocWrap = document.createElement("div");
    textoDocWrap.className = "quote-texto-documento";
    if (typeof window.textoDelDocumentoMontar === "function") window.textoDelDocumentoMontar(textoDocWrap, {});
    if (!esDocumentoSuelto) blockDelivery.appendChild(textoDocWrap);
    // SCRUM-1186 · el borrador se guarda al teclear en los dos textos, como en el resto del editor.
    // Sin esto, lo escrito en la cabecera no llegaba al borrador y un F5 lo borraba.
    // En cada campo y no en el envoltorio: así no depende de que el evento suba.
    textoDocWrap.querySelectorAll("textarea").forEach(function (area) {
      area.addEventListener("input", function () { scheduleDraftSave(); });
    });
    // SCRUM-1186 · PONE los dos textos en los campos ya montados (plantilla de «Duplicar» y
    // borrador). Sólo escribe lo que viene: una clave ausente o `null` deja el campo como está,
    // así que un borrador viejo o una plantilla de catálogo —que no los traen— no inventan nada.
    function ponerTextosDelDocumento(valores) {
      if (!valores) return;
      ["docHeaderText", "docFooterText"].forEach(function (clave) {
        const nodo = textoDocWrap.querySelector("#campo-" + clave);
        if (nodo && valores[clave] != null) nodo.value = String(valores[clave]);
      });
    }

    // SCRUM-1180 · LAS CLÁUSULAS DE CIERRE, PARA ESTE PRESUPUESTO. El servidor guarda
    // `clausulasExcluidas` y el PDF y el sello la aplican desde SCRUM-656; el editor nunca la
    // mandaba, así que quitar una cláusula en UN presupuesto no se podía. Una casilla por cada
    // cláusula del NEGOCIO (`GET /admin/merchant` → `clausulasPresupuesto`, SCRUM-1227), marcada
    // por defecto: lo de siempre es que las lleve todas. Las desmarcadas viajan por su `id`.
    // Sin cláusulas en Configuración no se pinta nada: un bloque vacío no decide nada.
    // Va en «Envío», con `docFields` y los textos: decide cómo SALE el documento.
    // FIRMADO: SCRUM-1180 c.17380 (orquestador, por delegación del fundador, 28-sep-2026).
    // «este» dice dónde acaba lo que hace la casilla: solo este presupuesto, no el negocio.
    const TITULO_CLAUSULAS = "Condiciones que lleva este presupuesto";
    const clausulasWrap = document.createElement("div");
    clausulasWrap.className = "field quote-clausulas";
    clausulasWrap.hidden = true;
    const clausulasChecks = {};
    // Lo que trae una plantilla o un borrador ANTES de que llegue la lista del negocio.
    let clausulasExcluidasPendientes = null;
    if (!esDocumentoSuelto) blockDelivery.appendChild(clausulasWrap);
    function pintarClausulas(lista) {
      clausulasWrap.innerHTML = "";
      Object.keys(clausulasChecks).forEach(function (k) { delete clausulasChecks[k]; });
      const validas = (Array.isArray(lista) ? lista : []).filter(function (c) {
        return c && c.id != null && String(c.id) !== "" && typeof c.titulo === "string" && c.titulo.trim() !== "";
      });
      clausulasWrap.hidden = validas.length === 0;
      if (!validas.length) return;
      if (TITULO_CLAUSULAS) {
        const titulo = document.createElement("label");
        titulo.className = "pay-methods-title";
        titulo.textContent = TITULO_CLAUSULAS;
        clausulasWrap.appendChild(titulo);
      }
      const fila = document.createElement("div");
      fila.className = "pay-methods-row";
      validas.forEach(function (c) {
        const lbl = document.createElement("label");
        const chk = document.createElement("input");
        chk.type = "checkbox";
        chk.checked = true;
        chk.value = String(c.id);
        chk.addEventListener("change", function () { scheduleDraftSave(); });
        clausulasChecks[String(c.id)] = chk;
        lbl.appendChild(chk);
        lbl.appendChild(document.createTextNode(" " + c.titulo.trim()));
        fila.appendChild(lbl);
      });
      clausulasWrap.appendChild(fila);
      if (clausulasExcluidasPendientes) ponerClausulasExcluidas(clausulasExcluidasPendientes);
    }
    // Desmarca las que vienen excluidas (plantilla de «Duplicar» o borrador). Un id que el negocio
    // ya no tiene se ignora: no hay casilla que desmarcar y el servidor no la imprimiría igual.
    function ponerClausulasExcluidas(ids) {
      if (!Array.isArray(ids)) return;
      clausulasExcluidasPendientes = ids.map(String);
      clausulasExcluidasPendientes.forEach(function (id) {
        if (clausulasChecks[id]) clausulasChecks[id].checked = false;
      });
    }
    // `undefined` si no hay casillas (no se sabe qué cláusulas tiene el negocio): la clave no viaja,
    // en vez de mandar `[]` como si el profesional las hubiera dejado todas.
    function clausulasExcluidasElegidas() {
      const ids = Object.keys(clausulasChecks);
      if (!ids.length) return undefined;
      return ids.filter(function (id) { return !clausulasChecks[id].checked; });
    }

    // ── SCRUM-915d · EL PIE DEL PASO «CONDICIONES» ──────────────────────────────────────────
    // Va en el ÚLTIMO bloque del paso, que es la fila de Ajustes. Lo único que puede frenarlo es
    // un plan por tramos que no cuadra, y el motivo es el texto que «Generar» ya da hoy para eso.
    const pasoCondicionesPie = document.createElement("div");
    pasoCondicionesPie.className = "quote-paso__pie";
    // SCRUM-1805 ① · en la factura no hay `blockDelivery`: el pie va al final de su paso Condiciones.
    if (!esDocumentoSuelto) blockDelivery.appendChild(pasoCondicionesPie);
    if (esDocumentoSuelto) blockConditions.appendChild(pasoCondicionesPie);
    const pasoCondicionesFalta = document.createElement("span");
    pasoCondicionesFalta.className = "quote-paso__falta";
    pasoCondicionesFalta.textContent = "Revisa los tramos: cada uno necesita etiqueta y porcentaje, y deben sumar 100 %.";
    pasoCondicionesPie.appendChild(pasoCondicionesFalta);
    const pasoCondicionesAtras = document.createElement("button");
    pasoCondicionesAtras.type = "button";
    pasoCondicionesAtras.className = "btn btn-ghost";
    pasoCondicionesAtras.textContent = "Atrás";
    pasoCondicionesPie.appendChild(pasoCondicionesAtras);
    pasoCondicionesPie.appendChild(botonVerDocumento()); // SCRUM-915e2
    const pasoCondicionesSeguir = document.createElement("button");
    pasoCondicionesSeguir.type = "button";
    pasoCondicionesSeguir.className = "btn btn-primary";
    pasoCondicionesSeguir.textContent = "Continuar";
    pasoCondicionesPie.appendChild(pasoCondicionesSeguir);

    // null = todos (default); objeto solo si el pro desmarca algo
    function selectedDocFields() {
      const all = dfDefs.every(function (d) { return dfChecks[d.key].checked; });
      // SCRUM-589 · «como siempre» ahora son DOS cosas: las cuatro marcadas Y el nombre por
      // defecto. Si el profesional cambia el nombre, esto YA NO puede devolver `undefined`.
      //
      // 🔴 EL ATAJO NO SE BORRA, SE ESTRECHA, y está medido por qué: `undefined` hace que el
      // servidor omita el campo y la fila se quede con `doc_fields = NULL`. Medido: NINGUNA
      // consulta del árbol filtra por esa columna, y para el PDF `null` y «los cuatro a true»
      // son EQUIVALENTES (`!docFields || docFields[k] !== false` da [true,true,true,true] en los
      // dos casos). O sea que borrarlo no rompería nada... pero haría que TODOS los presupuestos
      // nuevos guardaran un objeto donde hoy guardan NULL, y eso es cambiarle los datos a quien
      // no ha pedido nada. Estrecharlo deja intacto el caso de siempre y sólo escribe cuando hay
      // algo que decir.
      const usarRazonSocial = dfNombreRadios.legal.checked;
      if (all && usarRazonSocial) return undefined;
      const out = {};
      dfDefs.forEach(function (d) { out[d.key] = dfChecks[d.key].checked; });
      // No es una casilla más: dice CUÁL de los dos nombres sale, no si se muestra.
      out.usarRazonSocial = usarRazonSocial;
      return out;
    }

    /**
     * SCRUM-1797 ② · la elección de «Datos del cliente en el documento» de una PLANTILLA («Duplicar»),
     * leída como la lee el servidor: `null`/ausente = todo visible (el editor ya nace así, no se toca
     * nada); una casilla sólo se desmarca si dice `false`, y `usarRazonSocial` ausente es `true`
     * (`nombreParaDocumento.ts`). Es la inversa de `selectedDocFields`.
     */
    function ponerDocFields(df) {
      if (!df || typeof df !== "object") return;
      dfDefs.forEach(function (d) { dfChecks[d.key].checked = df[d.key] !== false; });
      const legal = df.usarRazonSocial !== false;
      dfNombreRadios.legal.checked = legal;
      dfNombreRadios.comercial.checked = !legal;
      refrescarEleccionDeNombre();
    }

  // ---------- BLOQUE 2: LÍNEAS ----------
  // SCRUM-286: `blockLines` y su título se crean ARRIBA, con los otros tres, porque ahí es donde
  // se decide el orden del DOM. Aquí sólo se sigue rellenando, igual que antes.
  const linesHeader = document.createElement("div");
  linesHeader.className = "quote-lines-header";

  const lhText = document.createElement("span");
  lhText.textContent = "Añade los conceptos que vas a presupuestar.";
  // SCRUM-600 · la pista del bloque de líneas usa el VERBO del presupuesto («que vas a
  // presupuestar»), que en un documento suelto no dice lo que pasa. No se reescribe (regla 30):
  // se omite. Es una pista, no un control: nada de lo que el profesional puede hacer se pierde.
  if (!esDocumentoSuelto) linesHeader.appendChild(lhText);

  // 🔴 SCRUM-794 · AQUÍ HABÍA UN SEGUNDO «+ Añadir línea», y se ha BORRADO.
  //
  // Eran DOS botones con el MISMO rótulo y la MISMA función (los dos colgaban de
  // `addLineAndFocus`): éste, suelto entre el texto de la sección y la fila de plantillas, y el de
  // abajo, a ancho completo pegado a la última línea. El fundador firmó quedarse con el de abajo.
  //
  // Medido antes de borrarlo, en navegador y por `elementsFromPoint`: los DOS estaban pintados y
  // alcanzables en las cuatro combinaciones (3 y 4 líneas × 929 y 390 px). Y éste, además,
  // INCUMPLÍA AB6 a 929 px: caja de 120,6 × 36 y área de toque de 36,8 px contra los 44. El que
  // se queda da 44,9. O sea que borrarlo no sólo quita el duplicado: quita un táctil corto.
  //
  // ⚠️ Y NO ERA EL ÚNICO CAMINO EN NINGÚN ESTADO — que es lo que había que comprobar antes de
  // tocar: el estado de CERO líneas no existe (se arranca con `LINEAS_CUADERNILLO` = 3 y borrar la
  // última la vacía en vez de quitarla), y ninguno de los dos botones era condicional: los dos se
  // añadían al montar, fuera de todo `if` y de todo bucle.

  const aiBtn = document.createElement("button");
  aiBtn.type = "button";
  aiBtn.className = "btn-ghost btn-sm";
  aiBtn.style.cssText = "font-size:12px;padding:4px 10px;border-radius:6px;border:1px dashed var(--neutral-300);color:var(--neutral-600)";
  aiBtn.innerHTML = "✨ Sugerir con IA";
  // SCRUM-600 · el BOTÓN se queda —la IA produce LÍNEAS, que es justo lo que el emisor sí
  // guarda— pero su tooltip nombra el documento. Se omite SÓLO el tooltip: el rótulo visible
  // («✨ Sugerir con IA») no nombra nada y se explica solo, así que no queda ningún control mudo.
  // Escribir aquí otra frase sería microcopy nueva (regla 30).
  if (!esDocumentoSuelto) aiBtn.title = "Describe el trabajo y la IA te sugiere las líneas del presupuesto";
  linesHeader.appendChild(aiBtn);
  // SCRUM-1925 P5 · se pinta SOLO si su tarea de IA se sirve (`api.js`); si no, oculto. Falla cerrado.
  if (typeof iaMostrarSoloSiDisponible === "function") iaMostrarSoloSiDisponible(TAREAS_IA_DE_PANTALLA.sugerirLineasPresupuesto, aiBtn);
  else aiBtn.hidden = true;

  const useTemplateBtn = document.createElement("button");
  useTemplateBtn.type = "button";
  // SCRUM-139 F6: sin estilos en línea (AB3: "cero estilos inline aleatorios") y sin borde
  // discontinuo, que desde F2 está RESERVADO a "+ Añadir línea" (crear).
  useTemplateBtn.className = "btn-ghost btn-sm quote-header-btn";
  useTemplateBtn.innerHTML = "📋 Usar plantilla";
  useTemplateBtn.title = "Cargar líneas desde una plantilla guardada";
  // ✅ SCRUM-600g · LA PARADA DE PLANTILLAS SE LEVANTA, con sus dos mitades a la vez (la otra está
  // en el bloque de acciones, con `saveTemplateBtn`). El botón nunca nombró el documento: lo
  // nombraba la hoja que abre, y esa frase ya tiene texto firmado para el documento suelto
  // (`rotulosDelDocumento.hojaUsarPlantilla()`, ficha en `docs/microcopy/`, firma delegada de
  // SCRUM-861). Una plantilla sólo carga LÍNEAS y las pide a `/admin/templates`, no a la emisión.
  linesHeader.appendChild(useTemplateBtn);

  blockLines.appendChild(linesHeader);

  // SCRUM-139 F1: la línea deja de ser una FILA DE TABLA. Antes era `<table class="quote-lines-table">`
  // con `min-width:560px` dentro de un `overflow-x:auto`: en un móvil de 390 px se rellenaba
  // scrolleando de lado por 7 columnas. Eso es lo que hacía que "pareciera meter precios" y no
  // hacer un presupuesto — y con el pulgar en la furgoneta era inservible (AB1: móvil REAL).
  // Ahora cada línea es una TARJETA (`.quote-line`) en una sola columna; en ≥768 px la misma
  // tarjeta se dispone en rejilla horizontal, así que el escritorio no pierde densidad y NO hay
  // dos DOM que mantener. La cabecera de columnas desaparece: cada campo lleva su propia etiqueta.
  /**
   * SCRUM-139 F6 · PLANTILLAS A UN TOQUE, SIN SALIR DE LA PANTALLA.
   *
   * Hasta ahora usar una plantilla eran tres pasos: abrir el modal, leer la lista, elegir. Para
   * el oficio que repite el mismo trabajo diez veces al mes, eso es un trámite delante de lo
   * único que quiere hacer. Aquí las plantillas se pintan como fichas de un toque dentro del
   * propio cuadernillo.
   *
   * SOBRE "CONCEPTOS FRECUENTES", la otra mitad que pedía el plan de fases: aquí se dejó fuera
   * a propósito —no por falta de tiempo— porque no había ninguna señal de frecuencia y "los más
   * usados" solo podía salir de inventarse un criterio y presentárselo al pro como si fuera su
   * historial. Eso es mentirle sobre sus propios datos.
   *
   * SCRUM-162 la construye, y el motivo de arriba sigue mandando: la señal NO se inventó ni se
   * añadió al esquema, se DERIVÓ de los presupuestos reales del merchant (`Quote.lines`), y solo
   * se enseña cuando existe de verdad — el backend devuelve lista VACÍA si no hay al menos 3
   * conceptos repetidos en 3 presupuestos o más. Medido en producción antes de construirlo: tres
   * merchants la superan y cinco no; esos cinco no ven nada, que es exactamente lo que había que
   * proteger. El autocompletado del catálogo sigue igual para lo demás.
   */
  const plantillasRapidas = document.createElement("div");
  plantillasRapidas.className = "quote-plantillas";
  plantillasRapidas.hidden = true;
  blockLines.appendChild(plantillasRapidas);

  // ⚠️ ESTA DECLARACIÓN VIVE AQUÍ, JUNTO A SU CONTENEDOR, Y NO MÁS ABAJO (SCRUM-162).
  // Estaba declarada al lado de `pintarPlantillasRapidas`, ~1.700 líneas más adelante, y
  // `recalcTotals()` la lee a través de `refrescarRotuloPlantillas()` mucho antes: en el
  // primer `addLine()` del render, cuando ese `let` todavía está en su zona muerta (TDZ).
  // El `ReferenceError` resultante ABORTABA el resto del render — así que la fila de
  // plantillas de F6 no llegaba a pintarse NUNCA y el listener de «📋 Usar plantilla» no
  // llegaba a engancharse. Lo destapó el E2E de SCRUM-162 al ver que sus propias fichas
  // tampoco aparecían. Si vuelve a bajar, vuelve el fallo.
  let plantillasRotulo = null;

  // SCRUM-162: los conceptos que este pro repite de verdad. Misma fila de fichas que las
  // plantillas (AB3, patrón de F6) y debajo de ellas: la plantilla trae varias líneas de
  // golpe, el concepto trae una — de más a menos, como la escalera del héroe (SCRUM-31 F4).
  // Nace OCULTO y solo se muestra si el backend devuelve conceptos: sin señal, no hay fila.
  const conceptosFrecuentes = document.createElement("div");
  conceptosFrecuentes.className = "quote-conceptos";
  conceptosFrecuentes.hidden = true;
  blockLines.appendChild(conceptosFrecuentes);

  const linesBody = document.createElement("div");
  linesBody.className = "quote-lines";
  blockLines.appendChild(linesBody);

  // SCRUM-133: segundo "+ Añadir línea", AQUÍ ABAJO — pegado a la última fila, que es
  // donde está la mano tras teclear. El de la cabecera SE QUEDA (no lo sustituye): con
  // una lista larga las dos puntas son útiles —arriba al volver de una plantilla, abajo
  // al encadenar líneas— y es el control de la acción más repetida del editor. Mismo
  // patrón que el editor de albarán (jobDetailView, SCRUM-31 F2): ghost + "+ Añadir línea".
  // `type=button` es obligatorio: sin él, dentro del <form>, el clic ENVIARÍA el presupuesto.
  const addLineBtnBottom = document.createElement("button");
  addLineBtnBottom.type = "button";
  addLineBtnBottom.className = "btn-ghost quote-add-line";
  addLineBtnBottom.textContent = "+ Añadir línea";
  addLineBtnBottom.title = "Añade una línea al final de la lista";
  blockLines.appendChild(addLineBtnBottom);

  // SCRUM-1807e · «+ Añadir apartado» (firmado: SCRUM-1656 c.22787). Hasta hoy ninguna pantalla
  // creaba una cabecera de apartado: sólo llegaban por la API, y al duplicar se perdían (BUGS.md).
  // Secundario, con el lenguaje de «+ Añadir descuento». NO en el documento suelto: su cuerpo
  // (`cuerpoDelDocumentoSuelto`) no lleva cabeceras, y un control cuyo dato no sobrevive al emisor
  // no se pinta (regla de este fichero, SCRUM-632).
  // Se CREA aquí (el clic se ata más abajo) y se MONTA detrás de «+ Añadir descuento»: SCRUM-915h
  // quiere el descuento pegado a «+ Añadir línea» (`guard:conceptos-limpios`, «descuento-junto»).
  const addApartadoBtn = document.createElement("button");
  addApartadoBtn.type = "button";
  addApartadoBtn.className = "btn-ghost btn-sm quote-add-apartado";
  addApartadoBtn.textContent = "+ Añadir apartado";

  // ---------- DRAG & DROP para reordenar líneas (FRONT1-4) ----------
  let draggedTr = null;
  linesBody.addEventListener("dragover", function (e) {
    if (!draggedTr) return;
    e.preventDefault();
    const rows = Array.from(linesBody.querySelectorAll(".quote-line:not(.dragging)"));
    let after = null;
    let closest = Number.NEGATIVE_INFINITY;
    for (const row of rows) {
      const box = row.getBoundingClientRect();
      const offset = e.clientY - box.top - box.height / 2;
      if (offset < 0 && offset > closest) { closest = offset; after = row; }
    }
    if (after == null) linesBody.appendChild(draggedTr);
    else linesBody.insertBefore(draggedTr, after);
  });
  /**
   * SCRUM-139 F5 · MOVER UNA LÍNEA (arriba / abajo).
   *
   * Reordenar existía SOLO por arrastre, y el arrastre HTML5 se apoya en eventos de ratón: en
   * Android Chrome el toque no dispara `dragstart`. O sea, en la pantalla que declaramos
   * MÓVIL PRIMERO (F1) reordenar líneas sencillamente no se podía. Estos dos botones lo
   * arreglan sin tocar el arrastre, que se conserva donde sí funciona.
   *
   * Mueve el NODO y deja que `syncLinesOrder` derive el orden del DOM, que ya es la única
   * fuente de verdad del orden desde el arrastre: así no hay dos maneras de ordenar lo mismo.
   */
  function moverLinea(line, delta) {
    const filas = Array.from(linesBody.querySelectorAll(".quote-line"));
    const i = filas.indexOf(line.row);
    const j = i + delta;
    if (i === -1 || j < 0 || j >= filas.length) return;
    if (delta < 0) linesBody.insertBefore(line.row, filas[j]);
    else linesBody.insertBefore(filas[j], line.row);
    syncLinesOrder();
    recalcTotals();
    renderPreview();
    scheduleDraftSave();
    try { line.menuBtn.focus({ preventScroll: true }); } catch (_e) {}
  }

  function syncLinesOrder() {
    const rows = Array.from(linesBody.querySelectorAll(".quote-line"));
    lines.sort((a, b) => rows.indexOf(a.row) - rows.indexOf(b.row));
  }

  // ---------- BLOQUE C: TOTALES ----------
  // SCRUM-915d: `blockTotals` se crea y se cuelga ARRIBA, detrás de las líneas (es la segunda
  // mitad del paso Conceptos). Aquí se sigue rellenando, igual que antes.

  // SCRUM-139 F3: este bloque ya NO lleva título "Totales". La cifra ES el título.
  // Un h3 "Totales" a 30 px por encima de una etiqueta "TOTAL PRESUPUESTO" dice la misma
  // palabra dos veces (AB1, Una Sola Voz), y de paso empujaba hacia abajo lo único que el
  // usuario está buscando en esta pantalla: cuánto suma lo que acaba de escribir.

  // 🔴 SCRUM-915h · AQUÍ VIVÍA `.quote-totals` (Suma de líneas / Descuento / Descuento global /
  // Base imponible / IVA), y se retira de la izquierda. La v3 pide en Conceptos sólo el TOTAL —que
  // es el KPI de abajo, `kpiBox`— y el desglose en el documento de la derecha, que es donde el
  // cliente lo va a leer. NO se quitó hasta que el documento pintó las filas de descuento: antes
  // de eso, borrarlo dejaba el descuento sin verse en ninguna parte.

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-594 (DOC-04) · EL DESCUENTO GLOBAL — EN EUROS, Y DETRÁS DE UN BOTÓN.
  //
  // 🔴 VA EN EUROS Y NO EN %, y no es incoherente con el `Dto. %` de la línea (decisión de los
  // dos fundadores): el importe es lo que el cliente VE Y FIRMA —«te dejo 200 € menos»—; el
  // porcentaje sería una forma de calcularlo, o sea guardar el derivado en vez del dato. Por
  // línea se descuenta sobre un precio unitario, que sí es naturalmente un porcentaje.
  //
  // DETRÁS DE UN BOTÓN porque la inmensa mayoría de presupuestos no llevan descuento global, y
  // un campo vacío permanente en el bloque del dinero es ruido justo donde menos sobra. El botón
  // desaparece al abrirlo: no hay dos estados que mantener, hay uno u otro.
  //
  // NO LLEVA FLAG de «mostrar» (regla 27): si el importe está vacío, el descuento no existe y no
  // se pinta. El dato ES el flag.
  //
  // SCRUM-1716b (12-nov-2026) · SE PUEDE ESCRIBIR EN %, Y LO QUE SE GUARDA SIGUE SIENDO EL €.
  // Decisión del fundador del equipo J («El descuento global sí que se pueda elegir euros o %»).
  // Lo de arriba sigue en pie: el % es una forma de ESCRIBIRLO, no un dato. Se convierte a euros al
  // escribirlo (`quoteDescuentos.descuentoGlobalDesdePorcentaje`), y `discountGlobalAmount`, el
  // PDF, el portal y la firma no se enteran (E1-E5 en `docs/master/SCRUM-1716.md` §1716b). Rótulos
  // R1-R5 firmados por el fundador: SCRUM-1716 c.21704.
  const dtoGlobalWrap = document.createElement("div");
  dtoGlobalWrap.className = "quote-dto-global";

  const dtoGlobalBtn = document.createElement("button");
  dtoGlobalBtn.type = "button";
  dtoGlobalBtn.className = "btn-ghost btn-sm";
  dtoGlobalBtn.textContent = "+ Añadir descuento";

  const dtoGlobalCampo = document.createElement("label");
  dtoGlobalCampo.className = "quote-line__field quote-dto-global__campo";
  dtoGlobalCampo.hidden = true;
  const dtoGlobalLab = document.createElement("span");
  dtoGlobalLab.className = "quote-line__label";
  dtoGlobalLab.textContent = "Descuento global";
  const descuentoGlobalInput = document.createElement("input");
  descuentoGlobalInput.type = "number";
  descuentoGlobalInput.min = "0";
  descuentoGlobalInput.step = "0.01";
  descuentoGlobalInput.inputMode = "decimal";
  dtoGlobalCampo.appendChild(dtoGlobalLab);
  dtoGlobalCampo.appendChild(descuentoGlobalInput);

  // SCRUM-1716b · LA UNIDAD. Radios de verdad dentro del control segmentado del sistema
  // (`.segmented`, SCRUM-574): exclusividad y teclado nativos, cero componente nuevo. El grupo se
  // nombra con la MISMA etiqueta del campo («Descuento global»), sin texto nuevo. R1 «€», R2 «%» y
  // R3 «En euros» / «En porcentaje» — firmados, SCRUM-1716 c.21704. Abre en € (E4).
  let unidadDescuentoGlobal = "eur";
  // El € que de verdad se resta: lo fija `recalcTotals` en cada recorrido (E2) y lo leen el
  // envío y la pista. En € es lo tecleado; en %, lo convertido.
  let descuentoGlobalEurosVigente = null;
  let descuentoGlobalFueraDeRango = false;
  dtoGlobalLab.id = "quote-dto-global-etiqueta";
  const dtoGlobalUnidad = document.createElement("div");
  dtoGlobalUnidad.className = "segmented";
  dtoGlobalUnidad.classList.add("quote-dto-global__unidad");
  dtoGlobalUnidad.setAttribute("role", "radiogroup");
  dtoGlobalUnidad.setAttribute("aria-labelledby", dtoGlobalLab.id);
  dtoGlobalUnidad.hidden = true;
  const radiosUnidad = {};
  [["eur", "€", "En euros"], ["pct", "%", "En porcentaje"]].forEach(function (u) {
    const opcion = document.createElement("label");
    opcion.className = "segmented-option";
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "quote-dto-global-unidad";
    radio.value = u[0];
    radio.className = "segmented-input";
    radio.setAttribute("aria-label", u[2]);
    radio.checked = u[0] === "eur";
    const rotulo = document.createElement("span");
    rotulo.textContent = u[1];
    rotulo.setAttribute("aria-hidden", "true");
    opcion.appendChild(radio);
    opcion.appendChild(rotulo);
    dtoGlobalUnidad.appendChild(opcion);
    radiosUnidad[u[0]] = radio;
    radio.addEventListener("change", function () {
      if (!radio.checked) return;
      ponerUnidadDescuentoGlobal(u[0]);
      recalcTotals();
      renderPreview();
      scheduleDraftSave();
    });
  });
  // R4 «Equivale a 24,50 €» (con el importe calculado) y R5, bajo el campo. `aria-live` para que
  // el lector oiga el importe al teclear el %.
  const dtoGlobalEquivale = document.createElement("p");
  dtoGlobalEquivale.className = "quote-dto-global__equivale";
  dtoGlobalEquivale.setAttribute("aria-live", "polite");
  dtoGlobalEquivale.hidden = true;
  const dtoGlobalError = document.createElement("p");
  dtoGlobalError.className = "aviso-falta-campo";
  dtoGlobalError.setAttribute("role", "alert");
  dtoGlobalError.hidden = true;
  const TEXTO_DTO_GLOBAL_MAS_DE_100 = "El porcentaje no puede pasar de 100.";

  function ponerUnidadDescuentoGlobal(unidad) {
    unidadDescuentoGlobal = unidad === "pct" ? "pct" : "eur";
    radiosUnidad.eur.checked = unidadDescuentoGlobal === "eur";
    radiosUnidad.pct.checked = unidadDescuentoGlobal === "pct";
    // En % el campo no pasa de 100; en € es un importe, sin tope aquí (como hoy).
    if (unidadDescuentoGlobal === "pct") descuentoGlobalInput.max = "100";
    else descuentoGlobalInput.removeAttribute("max");
  }
  // Lo llama `recalcTotals` con las líneas del MISMO recorrido. Devuelve el € a restar.
  function descuentoGlobalEnEuros(lineasParaTotales) {
    let euros = null;
    descuentoGlobalFueraDeRango = false;
    if (unidadDescuentoGlobal === "pct") {
      const r = window.quoteDescuentos.descuentoGlobalDesdePorcentaje(lineasParaTotales, descuentoGlobalInput.value);
      euros = r.euros;
      descuentoGlobalFueraDeRango = r.fueraDeRango;
    } else {
      const v = parseFloat(String(descuentoGlobalInput.value || "").replace(",", "."));
      euros = Number.isFinite(v) && v > 0 ? v : null;
    }
    descuentoGlobalEurosVigente = euros;
    dtoGlobalError.textContent = TEXTO_DTO_GLOBAL_MAS_DE_100;
    dtoGlobalError.hidden = !descuentoGlobalFueraDeRango;
    descuentoGlobalInput.classList.toggle("input-error", descuentoGlobalFueraDeRango);
    if (descuentoGlobalFueraDeRango) descuentoGlobalInput.setAttribute("aria-invalid", "true");
    else descuentoGlobalInput.removeAttribute("aria-invalid");
    const cur = (currentMerchant && currentMerchant.defaultCurrency) || "EUR";
    const verEquivale = unidadDescuentoGlobal === "pct" && euros != null;
    dtoGlobalEquivale.textContent = verEquivale ? "Equivale a " + fmtMoneyEs(euros, cur) : "";
    dtoGlobalEquivale.hidden = !verEquivale;
    return euros;
  }

  dtoGlobalBtn.addEventListener("click", function () {
    dtoGlobalCampo.hidden = false;
    dtoGlobalUnidad.hidden = false;
    dtoGlobalBtn.hidden = true;
    try { descuentoGlobalInput.focus({ preventScroll: true }); } catch (_e) {}
  });
  // SCRUM-888 (punto 2) · lo mismo que cualquier otro campo del dinero: recalcular, REDIBUJAR la
  // vista previa y guardar el borrador. Solo recalculaba, y la vista previa se quedaba con el total
  // de antes del descuento (medido en staging: total 175,04 € y vista previa 241,52 €).
  descuentoGlobalInput.addEventListener("input", function () {
    recalcTotals();
    renderPreview();
    scheduleDraftSave();
  });

  dtoGlobalWrap.appendChild(dtoGlobalBtn);
  dtoGlobalWrap.appendChild(dtoGlobalCampo);
  dtoGlobalWrap.appendChild(dtoGlobalUnidad);
  dtoGlobalWrap.appendChild(dtoGlobalEquivale);
  dtoGlobalWrap.appendChild(dtoGlobalError);
  // SCRUM-600 · el DESCUENTO GLOBAL viaja en `discountGlobalAmount`, una clave del cuerpo del
  // presupuesto que el cuerpo del documento suelto no tiene. Mismo criterio que el descuento de
  // línea: no se pide lo que el emisor no puede guardar.
  // SCRUM-915h · y va JUNTO A «+ Añadir línea» (v3: «secundaria junto a “+ Añadir línea”»), no en
  // el bloque de totales, que en Conceptos ya sólo lleva el TOTAL. `addLineBtnBottom` es el último
  // hijo de `blockLines` en este punto, así que esto lo deja pegado detrás. (SCRUM-1807e:
  // «+ Añadir apartado» va DETRÁS del descuento, no entre los dos: entre ellos rompía «junto a».)
  if (!esDocumentoSuelto) blockLines.appendChild(dtoGlobalWrap);
  if (!esDocumentoSuelto) blockLines.appendChild(addApartadoBtn);

  // SCRUM-1898b (c) · «+ Gastos de este trabajo ({N})»: cuando el documento NACE DE UN TRABAJO, los
  // gastos que el operario apuntó en él se pueden añadir como líneas con SU precio (vacío y
  // obligatorio; el coste va a `costeUnitario` y el id a `gastoId`). Solo para quien ve la economía
  // (`puedeVerEconomia`, lista blanca): el coste no es del técnico. La pieza vive en
  // `gastosDelTrabajo.js`; aquí solo se le dan las tres cosas del editor que necesita. Las funciones
  // y `lines` se leen al PULSAR, cuando ya existen (este punto va antes de su declaración).
  // SCRUM-2014 Pieza 2 · en la factura DEL TRABAJO no: el servidor marca lo ELEGIDO (`gastoIds`), no lo que
  // llega en las líneas, así que un gasto metido por aquí saldría cobrado y seguiría libre (cobrar dos
  // veces). Lo elegido se cambia con «Cambiar lo elegido», en la tira. Canon de SCRUM-823: se quita.
  if (trabajoDeOrigen && !emitirDelTrabajo && typeof window.montarGastosDelTrabajoEnEditor === 'function'
      && typeof window.puedeVerEconomia === 'function' && window.puedeVerEconomia(window.appUserRole)) {
    window.montarGastosDelTrabajoEnEditor(blockLines, {
      jobId: trabajoDeOrigen.jobId,
      documentoSuelto: esDocumentoSuelto,
      enElDocumento: () => new Set(lines.map((l) => l.gastoId).filter((id) => id != null)),
      anadirLinea: (inicial) => { addLine(inicial); },
      despues: () => { recalcTotals(); scheduleDraftSave(); },
    });
  }

  // ═══ SCRUM-587 (CONT-14) · EL DESCUENTO PACTADO CON EL CLIENTE, PROPUESTO ═══════════════════
  //
  // LA VÍCTIMA: el profesional con un 10 % acordado con un administrador de fincas hoy tiene que
  // ACORDARSE y teclearlo en cada presupuesto. El día que se le olvida factura de más y lo
  // descubre cuando el cliente se queja; o factura de menos y no lo descubre nunca.
  //
  // 🔴 SE PROPONE. NO SE APLICA SOLO. Por eso esto es una TIRA CON UN BOTÓN y no una línea de
  // código que rellene los campos al elegir cliente: un descuento aplicado en silencio es dinero
  // que sale del bolsillo del profesional sin que lo haya decidido ESTA vez, y el día que quiera
  // cobrar el precio entero no va a saber por qué le sale otro número.
  //
  // La regla —a qué líneas alcanza, y que NO pisa un `dto` tecleado a mano— vive entera en
  // `descuentoPorDefecto.js`, que la suite ejecuta sin navegador. Aquí sólo se pinta y se llama.
  const propuestaWrap = document.createElement("div");
  // `info` y no `warning`: un acuerdo que el profesional pactó no es un aviso de que algo va mal.
  propuestaWrap.className = "alert info quote-propuesta-dto";
  propuestaWrap.hidden = true;

  const propuestaTexto = document.createElement("span");
  propuestaTexto.className = "quote-propuesta-dto__texto";

  const propuestaBtn = document.createElement("button");
  propuestaBtn.type = "button";
  propuestaBtn.className = "btn-ghost btn-sm";
  // SCRUM-915k · «Aplicar a las líneas», FIRMADO en el comentario 15868 de SCRUM-915: sustituye al
  // marcador que este botón llevó desde SCRUM-587 mientras el asesor no firmaba nada.
  propuestaBtn.textContent = "Aplicar a las líneas";

  propuestaWrap.appendChild(propuestaTexto);
  propuestaWrap.appendChild(propuestaBtn);
  // 🔴 SCRUM-600 (DOC-10) · LA TIRA DE LA PROPUESTA DE DESCUENTO NO SE PINTA EN EL DOCUMENTO
  // SUELTO, y esto corrige una INCONSISTENCIA MÍA, no un defecto heredado.
  //
  // Este ticket ya retiró el descuento por línea (`dtoTd`) y el global (`dtoGlobalWrap`) porque
  // `dto` y `discountGlobalAmount` no sobreviven a `validarFacturaSuelta`. Y dejé en pie la tira
  // que PROPONE rellenar justo esos campos. Con los campos fuera, el botón escribiría en unos
  // `dtoInput` que no están en la pantalla: el profesional ve una propuesta, la acepta, no cambia
  // nada a la vista y el descuento no llega al documento. **Un control muerto que además pide un
  // dato que el servidor tira.**
  //
  // Mi propia regla decide esto sin consultar a nadie: un control aparece si y sólo si su dato
  // sobrevive al emisor. Éste no sobrevive, así que no aparece — ni con marcador ni sin él.
  // No hace falta firmar ningún literal: el que había se va con la tira.
  if (!esDocumentoSuelto) blockTotals.appendChild(propuestaWrap);

  // ── SCRUM-915d · EL PIE DEL PASO «CONCEPTOS» (cierra el paso, así que va detrás de los totales) ──
  // «Continuar» exige lo MISMO que «Generar» (`lineaValidaParaGenerar`): una regla escrita dos
  // veces son dos reglas que divergen, y aquí la divergencia dejaría pasar un paso que luego
  // «Generar» rechaza, o frenaría uno que hoy se genera.
  const pasoConceptosPie = document.createElement("div");
  pasoConceptosPie.className = "quote-paso__pie";
  blockTotals.appendChild(pasoConceptosPie);
  const pasoConceptosFalta = document.createElement("span");
  pasoConceptosFalta.className = "quote-paso__falta";
  pasoConceptosFalta.textContent = "Falta al menos una línea con concepto, cantidad y precio";
  pasoConceptosPie.appendChild(pasoConceptosFalta);
  const pasoConceptosAtras = document.createElement("button");
  pasoConceptosAtras.type = "button";
  pasoConceptosAtras.className = "btn btn-ghost";
  pasoConceptosAtras.textContent = "Atrás";
  pasoConceptosPie.appendChild(pasoConceptosAtras);
  pasoConceptosPie.appendChild(botonVerDocumento()); // SCRUM-915e2
  const pasoConceptosSeguir = document.createElement("button");
  pasoConceptosSeguir.type = "button";
  pasoConceptosSeguir.className = "btn btn-primary";
  pasoConceptosSeguir.textContent = "Continuar";
  pasoConceptosPie.appendChild(pasoConceptosSeguir);

  /** El cliente elegido AHORA, o `null`. Mismo criterio que la vista previa (una sola forma). */
  function clienteElegido() {
    const id = fieldCustomer.select.value;
    if (!id || id === VALOR_ALTA_RAPIDA) return null;
    return customersList.find((c) => String(c.id) === String(id)) || null;
  }

  /**
   * Las líneas como objetos planos, SOLO con lo que la regla necesita. Se construye esta vista
   * para que la decisión de «a qué líneas alcanza» siga viviendo en la pieza pura: si aquí se
   * mirara `dtoInput` a mano, habría dos sitios que saben la regla y uno se quedaría atrás.
   */
  function lineasParaPropuesta() {
    return lineasQueCobran().map((l) => ({ dto: l.dtoInput ? l.dtoInput.value : null }));
  }

  /** SCRUM-1807e · las líneas del editor SIN las cabeceras de apartado (no cobran ni llevan dto). */
  function lineasQueCobran() {
    return lines.filter((l) => !l.esApartado);
  }

  function refrescarPropuestaDeDescuento() {
    // SCRUM-600 · se corta también EL CÁLCULO, no sólo el pintado: en el documento suelto la tira
    // no cuelga de la tarjeta, así que recalcular su alcance en cada tecla sería trabajo para
    // decidir si enseñar algo que no se puede enseñar.
    if (esDocumentoSuelto) return;
    const M = window.descuentoPorDefecto;
    // Sin la pieza —o con un cliente sin descuento pactado— la tira no existe y el editor se
    // comporta EXACTAMENTE como antes de este ticket. Es el caso normal, no una degradación.
    if (!M) { propuestaWrap.hidden = true; return; }
    const cliente = clienteElegido();
    const pct = M.propuestaPara(cliente);
    const alcance = M.hayPropuesta(cliente) ? M.alcanceDe(lineasParaPropuesta(), pct) : 0;
    if (alcance <= 0) { propuestaWrap.hidden = true; return; }
    propuestaWrap.hidden = false;
    propuestaWrap.dataset.pct = String(pct);
    // SCRUM-915k · la frase FIRMADA (comentario 15868 de SCRUM-915) con el dato del profesional, el
    // porcentaje, que es lo que le deja decidir: «Este cliente tiene pactado un descuento del N %».
    propuestaTexto.textContent = "Este cliente tiene pactado un descuento del " + pct + " %";
  }

  propuestaBtn.addEventListener("click", function () {
    const M = window.descuentoPorDefecto;
    if (!M) return;
    const pct = M.propuestaPara(clienteElegido());
    // La pieza pura decide QUÉ líneas cambian; aquí sólo se escriben las que ella ha cambiado.
    const antes = lineasParaPropuesta();
    const despues = M.aplicarA(antes, pct);
    const cobran = lineasQueCobran();                  // la MISMA lista, en el mismo orden, que `antes`
    for (let i = 0; i < cobran.length; i++) {
      if (antes[i] === despues[i]) continue;          // ésta ya traía su propio `dto`: no se toca
      if (cobran[i] && cobran[i].dtoInput) cobran[i].dtoInput.value = String(despues[i].dto);
    }
    // Aceptada, la tira desaparece: ya no hay nada que proponer.
    propuestaWrap.hidden = true;
    recalcTotals();
    renderPreview();
    scheduleDraftSave();
  });

  /**
   * SCRUM-139 F3 · EL TOTAL, ANCLADO EN MÓVIL.
   *
   * MEDIDO: con un presupuesto realista de 3 líneas, la cifra caía en **y = 1.470 px** dentro
   * de una pantalla de 844 px. Es decir: mientras escribes NUNCA ves cuánto llevas. Un total
   * "protagonista" que hay que ir a buscar no es protagonista, y esta pantalla es la que más
   * ingresos genera de la aplicación (AB1: todo gira alrededor del dinero en juego).
   *
   * Por eso el KPI es su PROPIO bloque y cuelga directamente de `leftCard`: `position:sticky`
   * se limita a la caja del padre, así que dentro de `.quote-totals` (~145 px de alto) el
   * anclaje no habría servido de nada. Aquí el padre abarca todo el editor, así que la cifra
   * queda fija abajo mientras editas y se posa en su sitio —justo encima de las acciones— al
   * llegar al final. UNA sola representación del total: no hay barra flotante *además* del
   * bloque, es el mismo bloque.
   *
   * Solo se ancla por debajo de 768 px: en escritorio la cifra ya se ve sin scroll (medido:
   * y = 666 px), y anclarla allí sería una barra fija que no resuelve nada.
   */
  // SCRUM-1902 · EL MARGEN EN VIVO, solo para el dueño (`puedeVerEconomia`, lista blanca: un rol
  // desconocido no lo ve). Plan y literales firmados: uso nº37 (SCRUM-1656 c.23145) y nº39.
  // 🔴 Es un bloque PROPIO del editor, encima del total y FUERA del documento de la derecha: el pie
  // es papel del cliente (DOC-08 / SCRUM-598). No viaja en el payload ni al PDF; lo pinta
  // `pintarMargenEnVivo` con las cifras del MISMO recorrido de `recalcTotals`. En el documento
  // suelto no hay panel: allí el emisor descarta el coste (SCRUM-616) y no habría con qué medir.
  const veMargenEnVivo = !esDocumentoSuelto
    && typeof window.puedeVerEconomia === 'function' && window.puedeVerEconomia(window.appUserRole);
  const margenBox = veMargenEnVivo ? document.createElement("div") : null;
  if (margenBox) {
    margenBox.className = "quote-margen-vivo";
    margenBox.dataset.panel = "margen-en-vivo";
    margenBox.setAttribute("aria-live", "polite");
    margenBox.hidden = true;
    leftCard.appendChild(margenBox);
  }

  const kpiBox = document.createElement("div");
  kpiBox.className = "quote-block quote-total-kpi";
  leftCard.appendChild(kpiBox);

  // ---------- BLOQUE D: ACCIONES ----------
  const blockActions = document.createElement("div");
  blockActions.className = "quote-block quote-block-actions quote-paso";
  leftCard.appendChild(blockActions);
  // SCRUM-915d · el ÚLTIMO PASO. Sus botones son los de hoy («Generar presupuesto» / «Emitir…»,
  // «Limpiar formulario», «Guardar como plantilla»): la hoja de envío es 915f, no esto.
  const blockActionsTitle = document.createElement("h3");
  blockActionsTitle.className = "quote-block-title";
  blockActionsTitle.textContent = esDocumentoSuelto ? "Revisar y emitir" : "Revisar y enviar";
  // SCRUM-1805 ① (1787f ⑤.4) · «Revisar y emitir» es el 4 también en la factura: ya tiene Condiciones.
  blockActionsTitle.dataset.numero = "4";
  blockActions.appendChild(blockActionsTitle);
  const pasoRevisarCambiar = document.createElement("button");
  pasoRevisarCambiar.type = "button";
  pasoRevisarCambiar.className = "quote-paso__cambiar";
  pasoRevisarCambiar.textContent = "Cambiar";
  blockActions.appendChild(pasoRevisarCambiar);
  const pasoRevisarGuia = document.createElement("p");
  pasoRevisarGuia.className = "quote-paso__guia";
  pasoRevisarGuia.textContent = esDocumentoSuelto
    ? "Revisa el documento y, si está bien, emítelo."
    : "Revisa el documento y, si está bien, envíaselo al cliente por WhatsApp.";
  blockActions.appendChild(pasoRevisarGuia);
  // SCRUM-915g · «Ajustes del documento» del justificante, ENTRE la guía y el resumen (orden de la
  // v3). Se cuelga aquí, bajo `esDocumentoSuelto`, y no en una función anidada: el censo de orden
  // (SCRUM-286) lee los `appendChild` de este fichero y un nodo que se cuelga desde dentro de una
  // función no lo ve.
  // SCRUM-1805 ① · ya no: sube al paso Condiciones (ver `blockConditions.appendChild(ajustesSuelto)`).
  // Lo que se va a mandar, en una línea: el cliente y cuántos conceptos (y en el presupuesto, cómo
  // se cobra). Son el nombre del cliente y textos firmados o ya existentes, compuestos.
  const pasoRevisarResumen = document.createElement("p");
  pasoRevisarResumen.className = "quote-paso__revision";
  blockActions.appendChild(pasoRevisarResumen);

  const actionsRow = document.createElement("div");
  actionsRow.className = "form-actions";
  blockActions.appendChild(actionsRow);

  const pasoRevisarAtras = document.createElement("button");
  pasoRevisarAtras.type = "button";
  pasoRevisarAtras.className = "btn btn-ghost";
  pasoRevisarAtras.textContent = "Atrás";
  actionsRow.appendChild(pasoRevisarAtras);

  const submitBtn = document.createElement("button");
  submitBtn.type = "button";
  submitBtn.className = "btn btn-primary";
  // SCRUM-600 · la acción primaria del documento suelto es la APROBADA para este flujo
  // (SCRUM-289b, con sus dos voces desde SCRUM-776). Y no es un cambio cosmético: «Generar
  // presupuesto» es reversible y «Emitir…» no lo es (regla 29). El botón tiene que decirlo.
  submitBtn.textContent = esDocumentoSuelto ? window.rotulosDelDocumento.accionPrimaria() : "Generar presupuesto";

  // SCRUM-915i · «Limpiar formulario» y «💾 Guardar como plantilla» salen del último paso y se van
  // al menú «⋯» de arriba (v3). Sin clases de botón: el menú les pone la suya (`overflow-item`).
  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.textContent = "Limpiar formulario";

  const saveTemplateBtn = document.createElement("button");
  saveTemplateBtn.type = "button";
  saveTemplateBtn.innerHTML = "💾 Guardar como plantilla";
  saveTemplateBtn.title = "Guarda las líneas actuales como plantilla reutilizable";

  actionsRow.appendChild(submitBtn);
  // ✅ SCRUM-600g · PLANTILLAS TAMBIÉN EN EL DOCUMENTO SUELTO. Hasta aquí fue una parada declarada:
  // el mecanismo servía tal cual, pero sus dos hojas nombraban el presupuesto y no había texto
  // firmado para otro documento (regla 30). Con las dos frases firmadas, las hojas las leen de
  // `rotulosDelDocumento` SÓLO en el documento suelto, y el presupuesto conserva las suyas. Guardar
  // llama a `/admin/templates` y nunca a `/admin/invoices` (regla 38): lo comprueba `scrum600g`
  // pulsando, no leyendo.
  // El menú es el helper compartido de AB3, con su rótulo por defecto, «Más acciones» (firmado en
  // el comentario 15868). Si no estuviera cargado, los dos botones se quedan en la fila del título:
  // perder el menú no puede costar la posibilidad de vaciar el documento.
  // SCRUM-1317 · guardar una plantilla es admin en el servidor (`POST /admin/templates`). Al
  // operario el botón no se le pinta: USAR una plantilla sigue siendo suyo, crearla no, y un
  // botón que acaba en 403 es peor que no tenerlo (SCRUM-1312).
  const puedeGuardarPlantilla = window.appUserRole === "admin";
  const masAccionesBtn =
    typeof overflowMenu !== "function" ? null
      : puedeGuardarPlantilla
        ? overflowMenu([saveTemplateBtn, resetBtn], { label: "Más acciones" })
        : overflowMenu([resetBtn], { label: "Más acciones" });

  // Indicador de autoguardado de borrador (FRONT1-4)
  const draftIndicator = document.createElement("span");
  draftIndicator.style.cssText = "font-size:12px;color:var(--neutral-400);align-self:center;margin-left:auto;transition:opacity .3s;opacity:0";
  draftIndicator.textContent = "✓ Guardado automáticamente";
  // 🔴 SCRUM-600 · EL DOCUMENTO SUELTO NO TIENE BORRADOR, Y ESTO NO ES UNA MERMA: ES UN DEFECTO
  // QUE SE EVITA. La clave del borrador es `pf_quote_draft_<merchant>`, UNA por merchant, así
  // que un formulario de documento suelto que autoguardara PISARÍA el presupuesto a medias del
  // profesional, y al abrirse restauraría ese presupuesto —con sus condiciones de pago— dentro
  // de un documento que no las admite. Dos documentos compartiendo una sola ranura de borrador
  // es el defecto; darle otra ranura sería estado nuevo (regla 27) y tampoco es de este ticket.
  // El rótulo se omite porque diría algo que no ocurre: aquí no se guarda nada solo.
  // SCRUM-915d · JUNTO AL TÍTULO, no con las acciones (inventario v3): las acciones sólo se ven en
  // el último paso, y el aviso tiene que verse mientras se escribe, que es en los otros tres.
  // SCRUM-915i · en la fila del título, delante del «⋯».
  if (!esDocumentoSuelto) headingRow.appendChild(draftIndicator);
  if (masAccionesBtn) headingRow.appendChild(masAccionesBtn);
  else {
    if (puedeGuardarPlantilla) headingRow.appendChild(saveTemplateBtn);
    headingRow.appendChild(resetBtn);
  }

  // ---------- PANEL DERECHO: PREVIEW + ESTADO ----------
  // SCRUM-915e1 · «Vista previa del documento» describía la PANTALLA; «Así lo verá el cliente»
  // describe el DOCUMENTO, que es lo que el profesional necesita saber antes de mandarlo. Los dos
  // textos están firmados en el comentario 15868 (`docs/prototipos/SCRUM-915/textos-propuestos.md`,
  // «El documento de la derecha»). La segunda línea no es decoración: es la promesa que el resto
  // de este corte cumple —el documento se rehace en cada tecla— y sin ella nadie sabe que mirar
  // ahí mientras escribe sirve para algo.
  const previewTitle = document.createElement("h3");
  previewTitle.textContent = "Así lo verá el cliente";
  previewTitle.className = "quote-preview-title";
  rightCard.appendChild(previewTitle);

  const previewSubtitle = document.createElement("p");
  previewSubtitle.textContent = "Se actualiza mientras escribes";
  previewSubtitle.className = "quote-preview-subtitle";
  rightCard.appendChild(previewSubtitle);

  const previewBox = document.createElement("div");
  previewBox.className = "quote-preview";
  rightCard.appendChild(previewBox);

  /**
   * SCRUM-915e2 · «VER DOCUMENTO» — el papel, cuando no cabe al lado.
   *
   * 🔴 EL PROBLEMA NO ES QUE EL DOCUMENTO SE VEA PEQUEÑO: es que NO SE VE. Por debajo de 1100 px
   * `.quotes-layout` pasa a UNA columna (`styles.css`), así que el documento deja de estar al lado
   * del editor y se va DEBAJO de él — debajo de los cuatro pasos, las líneas y los totales. En un
   * teléfono eso son varias pantallas de scroll: el profesional escribe a ciegas y el rótulo «Se
   * actualiza mientras escribes» que 915e1 acaba de poner le habla de algo que no tiene delante.
   *
   * El botón sale EXACTAMENTE por debajo de ese mismo ancho, y la regla la pone el CSS, no un
   * `matchMedia` en JavaScript: si un día se mueve el punto en el que el editor pasa a una columna,
   * el botón se mueve con él. Con `matchMedia` habría DOS sitios que saber el mismo número y
   * separarse sin que nadie lo note. (El prototipo usa 999 px; aquí manda el breakpoint real de
   * esta app, que es donde el documento se va de al lado de verdad.)
   *
   * La hoja MUEVE el documento de verdad, no una copia — el mismo patrón que la hoja de ajustes de
   * la línea (SCRUM-139 F4): `previewBox` se saca de la tarjeta derecha y se devuelve al cerrar.
   * Así sigue siendo UN solo documento, y sigue repintándose mientras la hoja está abierta.
   */
  let hojaDocumentoAbierta = null;

  function abrirHojaDocumento(botonQueAbre) {
    if (hojaDocumentoAbierta) return;

    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";

    const modal = document.createElement("div");
    modal.className = "modal quote-documento-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Así lo verá el cliente");

    const header = cabeceraModal({ titulo: "Así lo verá el cliente" });
    const cerrar = header.querySelector(".modal-close");

    const body = document.createElement("div");
    body.className = "modal-body";
    // El documento REAL. Si esto fuera una copia, al teclear detrás de la hoja el cliente de la
    // copia se quedaría con lo de antes y la hoja enseñaría un papel que ya no existe.
    body.appendChild(previewBox);

    const pie = document.createElement("div");
    pie.className = "modal-footer";
    const volver = document.createElement("button");
    volver.type = "button";
    volver.className = "btn-primary";
    volver.textContent = "Volver al editor";
    pie.appendChild(volver);

    modal.appendChild(header);
    modal.appendChild(body);
    modal.appendChild(pie);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    function cerrarHojaDocumento() {
      // 🔴 EL DOCUMENTO SE RECUPERA ANTES DE TIRAR LA HOJA, o se va con ella y la tarjeta derecha
      // se queda vacía para siempre. Vuelve a su sitio: detrás del rótulo y su segunda línea.
      rightCard.insertBefore(previewBox, previewSubtitle.nextSibling);
      overlay.remove();
      document.removeEventListener("keydown", onEsc);
      hojaDocumentoAbierta = null;
      if (botonQueAbre) {
        try { botonQueAbre.focus({ preventScroll: true }); } catch (_e) { botonQueAbre.focus(); }
      }
    }
    function onEsc(e) {
      if (e.key === "Escape") { e.stopPropagation(); cerrarHojaDocumento(); }
    }

    hojaDocumentoAbierta = cerrarHojaDocumento;
    cerrar.addEventListener("click", cerrarHojaDocumento);
    volver.addEventListener("click", cerrarHojaDocumento);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) cerrarHojaDocumento(); });
    document.addEventListener("keydown", onEsc);

    try { volver.focus({ preventScroll: true }); } catch (_e) {}
  }

  /** El botón del pie de un paso. Texto firmado (comentario 15868). Lo enseña o lo esconde el CSS. */
  function botonVerDocumento() {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-secondary quote-ver-documento";
    b.textContent = "Ver documento";
    b.addEventListener("click", function () { abrirHojaDocumento(b); });
    return b;
  }

  // SCRUM-600 · EL PANEL DE ESTADO NO APLICA AL DOCUMENTO SUELTO. No es que le falte el texto:
  // es que no tiene estados que enseñar. El presupuesto vive en DRAFT / pendiente de aprobación
  // y se envía; el documento suelto nace EMITIDO y no cambia de estado nunca (regla 29). Un
  // panel que dijera «Emitida» y nada más sería un hueco con rótulo.
  const statusTitle = document.createElement("h3");
  statusTitle.textContent = "Estado del presupuesto";
  statusTitle.style.marginTop = "16px";
  if (!esDocumentoSuelto) rightCard.appendChild(statusTitle);

  const resultBox = document.createElement("div");
  resultBox.className = "quote-status-box";
  if (!esDocumentoSuelto) rightCard.appendChild(resultBox);

  // Empty state DENTRO del panel (una sola voz: antes había un párrafo de
  // ayuda encima Y la caja vacía tipo input, que quedaba pobre)
  const STATUS_EMPTY_HTML =
    '<div class="quote-status-empty">📄 Genera el presupuesto y aquí verás su número, el estado y si se ha enviado.</div>';
  resultBox.innerHTML = STATUS_EMPTY_HTML;

  function setResult(data) {
    resultBox.innerHTML = "";
    if (!data) { resultBox.innerHTML = STATUS_EMPTY_HTML; return; }
  
    // Normalizamos campos por si el backend cambia ligeramente
    const quoteId = data.quote_id || data.quoteId || data.id;
    const displayNum = data.number ?? quoteId; // A1.2: número por merchant
    // SCRUM-2028 · LA ETIQUETA DE LA LISTA, NO EL IDENTIFICADOR EN MAYÚSCULAS. Aquí se hacía
    // `status.toUpperCase()` y el panel decía «DRAFT» mientras la lista decía «BORRADOR» del mismo
    // presupuesto. Se lee de `quoteStatusMeta` (api.js, SCRUM-820), la única copia, con su clase de
    // píldora: mismo estado, mismo rótulo y mismo color en las dos pantallas. Lo que entra es el
    // ESTADO (`draft`, `sent`, `pending_approval`), nunca un rótulo ya escrito: un rótulo no es un
    // estado y la pieza lo pintaría «—».
    const meta = window.quoteStatusMeta(data.status || "draft");
    const sent =
      typeof data.sent !== "undefined"
        ? !!data.sent
        : !!data.sentWhatsapp; // por si en el futuro devolvemos otra key
  
    const header = document.createElement("div");
    header.className = "quote-status-header";
  
    const idText = document.createElement("div");
    idText.innerHTML = `<strong>Presupuesto #${displayNum}</strong>`;
    header.appendChild(idText);
  
    const statusPill = document.createElement("span");
    statusPill.className = "status-pill " + meta.pillClass;
    statusPill.textContent = meta.label;
    header.appendChild(statusPill);
  
    resultBox.appendChild(header);
  
    const list = document.createElement("ul");
    list.className = "quote-status-list";
  
    const liSent = document.createElement("li");
    liSent.innerHTML = `<strong>Enviado por WhatsApp:</strong> ${
      sent ? "sí" : "no"
    }`;
    list.appendChild(liSent);
  
    resultBox.appendChild(list);
  }
  

  // ---------- ESTADO INTERNO ----------
  let lines = [];
  let currentMerchant = null;
  let customersList = [];

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-591 (DOC-01) · DAR DE ALTA UN CLIENTE SIN SALIR DEL DOCUMENTO
  //
  // LA VÍCTIMA: el fontanero está haciendo el presupuesto con el cliente delante, y al llegar
  // aquí el cliente no está en la lista. Hasta hoy tenía que ABANDONAR el documento a medias,
  // irse a Clientes, darlo de alta y volver a empezar. Eso rompe «presupuesto en 30 segundos».
  //
  // 🔴 ABRE EL FORMULARIO QUE YA EXISTE, y eso es el ticket entero. Un segundo formulario aquí
  // habrían sido dos altas que divergen, y el aviso de duplicado de CONT-05 se habría quedado
  // en una sola — justo donde más duplicados nacen, que es el alta rápida con prisa.
  //
  // ✅ MICROCOPY FIRMADA POR EL ASESOR el 3-sep-2026: «+ Nuevo cliente», 15 caracteres.
  //
  // Cabe con margen en el peor caso medido en navegador real (SCRUM-591): viewport de 901px
  // —tres columnas—, 247,7px útiles ≈ 18 caracteres anchos, 29 estrechos, 34 de texto español.
  //
  // 🔴 Y ES EL MISMO LITERAL QUE EL BOTÓN DE LA LISTA DE CLIENTES (SCRUM-599, aprobado y medido
  // allí en navegador). Un nombre por acción: dos nombres distintos para la misma acción es cómo
  // un profesional aprende que son dos acciones distintas.
  // ═══════════════════════════════════════════════════════════════════════════════════════

  /** El valor de la opción de alta. No es un id: ningún cliente puede llamarse así. */
  const VALOR_ALTA_RAPIDA = "__alta_cliente__";
  const TEXTO_ALTA_RAPIDA = "+ Nuevo cliente";
  /** Lo que había seleccionado antes de abrir el formulario, para poder volver si se cancela. */
  let clienteAntesDelAlta = "";

  /**
   * Pinta las opciones del selector. UNA sola función: la carga inicial y el alta rápida pintan
   * lo mismo, y si divergieran, el cliente recién creado saldría con otro formato que el resto.
   */
  function pintarOpcionesDeCliente() {
    const select = fieldCustomer.select;
    const seleccionado = select.value;
    select.innerHTML = "";
    const optEmpty = document.createElement("option");
    optEmpty.value = "";
    optEmpty.textContent = "Selecciona un cliente…";
    select.appendChild(optEmpty);

    // 🔴 LA PRIMERA, justo detrás del placeholder — NUNCA al final (asesor, 3-sep-2026). En un
    // `<select>` nativo con doscientos clientes el final de la lista no existe: la acción que
    // desbloquea al profesional no puede estar donde no va a mirar nadie.
    const optAlta = document.createElement("option");
    optAlta.value = VALOR_ALTA_RAPIDA;
    optAlta.textContent = TEXTO_ALTA_RAPIDA;
    select.appendChild(optAlta);

    // SCRUM-713 · lo que la búsqueda deja ver. Sin nada tecleado devuelve la lista ENTERA, que es
    // exactamente lo que se pintaba hasta hoy: abrir la pantalla y no tocar el buscador no cambia
    // nada de lo que había.
    //
    // 🔴 El cliente YA ELEGIDO viaja en la llamada y `filtrar` lo conserva aunque no case. Sin eso,
    // teclear otra cosa le quitaría su `<option>` al `<select>`, que se quedaría con un `value` que
    // no puede mostrar: el documento perdería al cliente por teclear, y en silencio.
    const visibles = window.buscadorDeClientes.filtrar(
      customersList,
      buscadorCliente.value,
      seleccionado,
    );

    visibles.forEach(function (c) {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = c.name + (c.phone ? " (" + c.phone + ")" : "");
      select.appendChild(opt);
    });

    // 🔴 UN DESPLEGABLE VACÍO NO DICE SI NO HAY NADIE O SI LA PANTALLA SE ROMPIÓ.
    //
    // Los dos textos son los que la LISTA DE CLIENTES ya enseña en estas dos mismas situaciones
    // (`customersView.js`), y se distinguen porque son cosas distintas: «no tienes clientes» y «tu
    // búsqueda no encuentra a ninguno de los que tienes». Van `disabled` porque son un aviso, no
    // una opción: nadie puede elegirlos y no viajan en el `POST`.
    //
    // La salida SIEMPRE queda a mano: «+ Nuevo cliente» está dos entradas más arriba.
    if (visibles.length === 0) {
      const aviso = document.createElement("option");
      aviso.value = "";
      aviso.disabled = true;
      aviso.textContent = customersList.length === 0
        ? window.buscadorDeClientes.TEXTOS.sinNinguno
        : window.buscadorDeClientes.TEXTOS.sinResultados;
      select.appendChild(aviso);
    }

    if (seleccionado && seleccionado !== VALOR_ALTA_RAPIDA) select.value = seleccionado;

    // SCRUM-915j · DESPUÉS de restaurar `select.value`: los botones se pintan desde lo que el
    // `<select>` guarda, y pintarlos antes dejaría marcado al cliente de la pasada anterior.
    pintarBotonesDeCliente();
  }

  /**
   * SCRUM-915j · el id que guarda el `<select>`, o «» si no hay cliente. La entrada de alta no es un
   * cliente: es una acción (SCRUM-591), y jamás puede quedar «marcada» como si lo fuera.
   */
  function idClienteGuardado() {
    const v = fieldCustomer.select.value;
    return !v || v === VALOR_ALTA_RAPIDA ? "" : String(v);
  }

  /**
   * SCRUM-915j · pinta la lista de botones: las coincidencias (máx. `MAX_COINCIDENCIAS`, con el
   * elegido SIEMPRE dentro), el aviso si no hay ninguna y «+ Nuevo cliente» al final.
   *
   * Todo con `textContent`, sin `innerHTML` con datos: el nombre y el teléfono son texto del
   * profesional. `innerHTML = ""` sólo vacía, igual que hace `pintarOpcionesDeCliente` con el `<select>`.
   */
  function pintarBotonesDeCliente() {
    const elegido = idClienteGuardado();
    listaClientes.innerHTML = "";
    botonesDeCliente = [];
    const visibles = window.buscadorDeClientes.coincidencias(customersList, buscadorCliente.value, elegido);
    visibles.forEach(function (c) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quote-cliente-opcion";
      btn.dataset.customerId = String(c.id);
      botonesDeCliente.push(btn);
      btn.setAttribute("aria-pressed", String(String(c.id) === elegido));
      const nombre = document.createElement("b");
      nombre.textContent = c.name;
      btn.appendChild(nombre);
      const detalle = [c.phone, c.internalRef].filter(Boolean).join(" · ");
      if (detalle) {
        const small = document.createElement("small");
        small.textContent = detalle;
        btn.appendChild(small);
      }
      btn.addEventListener("click", function () { elegirCliente(c.id); });
      li.appendChild(btn);
      listaClientes.appendChild(li);
    });
    // 🔴 El aviso se decide por lo que CASA con lo tecleado, NO por lo que se pinta: el elegido va
    // siempre (arriba), y con uno elegido `visibles` nunca queda vacío aunque la búsqueda no encuentre
    // a nadie — sin este aviso el profesional vería un solo botón y no sabría que buscó en vano.
    if (window.buscadorDeClientes.filtrar(customersList, buscadorCliente.value).length === 0) {
      const nota = document.createElement("li");
      nota.className = "quote-clientes__nota";
      nota.textContent = customersList.length === 0
        ? window.buscadorDeClientes.TEXTOS.sinNinguno
        : window.buscadorDeClientes.TEXTOS.sinResultados;
      listaClientes.appendChild(nota);
    }
    const liAlta = document.createElement("li");
    const btnAlta = document.createElement("button");
    btnAlta.type = "button";
    btnAlta.className = "quote-cliente-opcion quote-cliente-opcion--nuevo";
    btnAlta.textContent = TEXTO_ALTA_RAPIDA;
    btnAlta.addEventListener("click", function () { abrirAltaDeCliente(); });
    liAlta.appendChild(btnAlta);
    listaClientes.appendChild(liAlta);
  }

  /**
   * SCRUM-915j · pone los botones al día con lo que el `<select>` guarda SIN repintarlos, salvo que
   * haga falta. Repintar en cada elección destruiría el botón pulsado y el teclado perdería el foco;
   * pero si el cliente guardado NO tiene botón (restaurado de un borrador, recién dado de alta o
   * puesto por otro camino), se repinta para que quede a la vista.
   */
  function sincronizarBotonesDeCliente() {
    const elegido = idClienteGuardado();
    if (elegido && !botonesDeCliente.some(function (b) { return b.dataset.customerId === elegido; })) {
      pintarBotonesDeCliente();
      return;
    }
    botonesDeCliente.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.customerId === elegido));
    });
  }

  /** SCRUM-915j · pulsar el botón de un cliente = lo que hacía elegir su `<option>`. */
  function elegirCliente(id) {
    fieldCustomer.select.value = String(id);
    alCambiarElCliente();
  }

  /**
   * Abre EL MISMO formulario de alta que la pantalla de Clientes y, cuando el servidor confirma
   * el cliente, lo deja SELECCIONADO sin recargar la página.
   */
  function abrirAltaDeCliente() {
    if (!window.altaClienteModal) {
      setAlert("error", "No se ha podido abrir el alta de cliente.");
      return;
    }
    window.altaClienteModal.abrirNuevo({
      alGuardar: function (cliente) {
        if (!cliente || !cliente.id) return;
        // Entra en la MISMA lista que alimenta el resto de la vista (la vista previa lo busca
        // ahí por id): si sólo se añadiera la `<option>`, el documento tendría un cliente
        // seleccionado que para el resto del código no existe.
        customersList.push(cliente);
        pintarOpcionesDeCliente();
        fieldCustomer.select.value = String(cliente.id);
        clienteAntesDelAlta = fieldCustomer.select.value;
        // SCRUM-915j · el recién creado no tiene botón todavía: se repinta con él a la cabeza.
        sincronizarBotonesDeCliente();
        renderPreview();
        scheduleDraftSave();
      },
    });
  }
  let draftSaveTimer = null;

  // ---------- AUTOGUARDADO DE BORRADOR (FRONT1-4) ----------
  /**
   * SCRUM-598 · Incorpora al precio el margen de un borrador VIEJO y quita la clave.
   *
   * El precio final NO cambia: es exactamente el que ese borrador iba a enviar. Lo que cambia
   * es dónde vive el número — deja de estar repartido en dos campos, uno de los cuales ya no
   * se puede ver ni corregir.
   *
   * ⚠️ REDONDEA A DOS DECIMALES, y se dice: es lo que hace este mismo campo con el precio del
   * catálogo (`base.toFixed(2)`). Un borrador con base 33,33 y margen 20 % enviaba 39,996 y
   * ahora enviará 40,00 — cuatro milésimas, en un campo que el profesional ve y puede tocar.
   *
   * PURA y exportada para que la suite la EJECUTE: una regla enterrada en el restaurador sólo
   * podría auditarse leyendo el fuente, y leer no ejecuta.
   */
  function drenarMargen(l) {
    if (!l || typeof l !== 'object') return l;
    const m = parseFloat(String(l.markup == null ? '0' : l.markup).replace(',', '.'));
    const p = parseFloat(String(l.price == null ? '' : l.price).replace(',', '.'));
    // Sin margen legible, sin margen positivo o sin precio legible no hay nada que incorporar:
    // se devuelve la línea TAL CUAL. Inventar un precio aquí sería peor que no drenar.
    if (!Number.isFinite(m) || m <= 0 || !Number.isFinite(p)) {
      if (l.markup === undefined) return l;
      const sinMargen = Object.assign({}, l);
      delete sinMargen.markup;
      return sinMargen;
    }
    const salida = Object.assign({}, l, { price: (p * (1 + m / 100)).toFixed(2) });
    delete salida.markup;
    return salida;
  }
  if (typeof window !== 'undefined') window.drenarMargenDeBorrador = drenarMargen;

  /**
   * SCRUM-661 (②) · QUÉ SE ESCRIBE EN EL CAMPO «Coste» AL ELEGIR DEL CATÁLOGO.
   *
   * 🔴 SIN COSTE DEVUELVE CADENA VACÍA, NUNCA "0". Medido en SCRUM-609: 8 de 8 productos de
   * desarrollo NO tienen coste, así que `null` es el caso NORMAL y no el raro. Vacío significa
   * «no se sabe»; un 0 significaría «costó cero», que nadie ha dicho. Y `Number(null)` es 0, así
   * que el `null` hay que atajarlo ANTES de convertir — es la trampa de este campo.
   *
   * Vacía también cuando el producto nuevo no tiene coste: si devolviera «lo que hubiera», la
   * línea se quedaría con el coste del producto ANTERIOR, que es un hecho falso sobre éste.
   *
   * PURA y extraíble para que la suite la EJECUTE: una regla enterrada dentro de `selectItem`
   * sólo podría auditarse leyendo el fuente, y leer no ejecuta.
   */
  function costeDeCatalogo(crudo) {
    if (crudo === null || crudo === undefined || crudo === '') return '';
    const c = Number(String(crudo).replace(',', '.').trim());
    if (!Number.isFinite(c) || c < 0) return '';
    return c.toFixed(2);
  }

  /**
   * SCRUM-661 (②) · QUÉ VIAJA AL SERVIDOR DESDE EL CAMPO «Coste».
   *
   * 🔴 DEVUELVE UN OBJETO, NO UN NÚMERO, y ésa es toda la gracia: `{}` cuando no se sabe y
   * `{ costeUnitario: n }` cuando se sabe. Así la CLAVE no viaja si no hay dato, y «ausente» se
   * puede distinguir de «cero» en `Quote.lines` para siempre. Si esto devolviera 0 por defecto,
   * el día que alguien quiera el margen real no podría saber si esa línea costó cero o si
   * simplemente no se guardaba todavía — y las dos cosas llevan a decisiones opuestas.
   *
   * Acepta la coma decimal, que es como se teclea aquí. Un texto ilegible se comporta como
   * vacío: no inventa un número.
   */
  function costeParaPayload(valor) {
    const crudo = String(valor == null ? '' : valor).replace(',', '.').trim();
    if (crudo === '') return {};
    const n = Number(crudo);
    if (!Number.isFinite(n) || n < 0) return {};
    return { costeUnitario: n };
  }

  // SCRUM-27/1545f · abre el editor de tramos con los que trae un borrador o una copia. Uno solo para los dos.
  function ponerTramos(d) {
    if (d.paymentTerms !== "CUSTOM" || !Array.isArray(d.customStages)) return;
    stages.length = 0;
    stagesRows.innerHTML = "";
    d.customStages.forEach((s) => addStage({ label: s.label, pct: s.pct }));
    stagesWrapper.style.display = "block";
    recalcStagesSum();
  }

  function draftKey() {
    const mid = currentMerchant && currentMerchant.id ? String(currentMerchant.id) : "x";
    return `pf_quote_draft_${mid}`;
  }
  function saveDraft() {
    // 🔴 SCRUM-600 · se corta EN EL MECANISMO, no sólo en el rótulo. Quitar el indicador dejaría
    // el autoguardado corriendo en silencio, que es la peor de las dos: la ranura de borrador es
    // UNA por merchant (`pf_quote_draft_<mid>`) y el documento suelto machacaría el presupuesto
    // a medias del profesional sin que nada se lo dijera.
    if (esDocumentoSuelto) return;
    if (!currentMerchant || !currentMerchant.id) return;
    const snapshot = {
      customerId: fieldCustomer.select.value || "",
      paymentTerms: paymentSelect.value || "",
      // SCRUM-27: tramos personalizados (valores crudos del editor) para restaurar el borrador
      customStages: paymentSelect.value === "CUSTOM"
        ? stages.map((s) => ({ label: s.labelInput.value || "", pct: s.pctInput.value || "" }))
        : undefined,
      vatDefault: fieldVatDefault.input.value || "21",
      // SCRUM-1807e · una cabecera de apartado se guarda COMO cabecera: sin esto, un F5 la devolvía
      // convertida en una línea normal (el defecto de BUGS.md). Al restaurar la recoge `addLine`.
      lines: lines.map((l) => l.esApartado ? {
        concept: l.conceptInput.value || "",
        apartado: true,
        description: (l.descInput && l.descInput.value) || "",
        agrupado: l.agrupadoSelect.value === "agrupado",
      } : ({
        concept: l.conceptInput.value || "",
        qty: l.qtyInput.value || "",
        price: l.priceInput.value || "",
        // SCRUM-598 · el borrador ya no guarda margen: no hay campo del que leerlo. Los
        // borradores VIEJOS que lo lleven se drenan al restaurar (ver `drenarMargen`).
        vat: l.vatInput.value || "",
        // SCRUM-661 (②): el coste congelado sobrevive a un F5. Sin esto, recargar con el
        // borrador puesto devolvería la línea SIN coste — y como el coste sólo se captura al
        // ELEGIR del catálogo, no habría forma de recuperarlo salvo volviendo a elegir.
        //
        // Se guarda la cadena TAL CUAL (`""` si está vacío), igual que precio e IVA: el vacío
        // se restaura como vacío, que es «no se sabe», y no como 0.
        costeUnitario: (l.costeInput && l.costeInput.value) || "",
        // SCRUM-632: la descripción de la línea sobrevive a un F5, igual que el coste. Sin esto,
        // recargar con el borrador puesto devolvería la línea sin el texto que el profesional
        // acababa de escribir — que es el mismo defecto que este ticket cierra, por otra puerta.
        description: (l.descInput && l.descInput.value) || "",
        // SCRUM-500: sin esto, recuperar el borrador devolvía la línea con su IVA y sin la marca
        // — o sea, un suplido convertido en línea normal por el simple hecho de recargar.
        suplido: !!(l.suplidoCheck && l.suplidoCheck.checked),
        // SCRUM-888c: el dto de la línea sobrevive a un F5. Sin esto el borrador se guardaba al
        // teclearlo (SCRUM-888b) pero SIN él: al recargar, la línea volvía a precio de tarifa y el
        // total subía solo. Cadena tal cual, como el coste: vacío es «sin descuento».
        dto: (l.dtoInput && l.dtoInput.value) || "",
        // SCRUM-1898b (c): el gasto que valora la línea sobrevive a un F5. Sin esto, recargar con el
        // borrador puesto dejaría la línea sin su gasto, y el gasto volvería a salir «sin valorar».
        ...(l.gastoId != null ? { gastoId: l.gastoId } : {}),
      })),
      // SCRUM-888c: y el descuento global, por lo mismo.
      descuentoGlobal: descuentoGlobalInput.value || "",
      // SCRUM-1716b · E3 · el borrador (localStorage, no la BD) sí guarda la unidad de lo tecleado.
      descuentoGlobalUnidad: unidadDescuentoGlobal,
      // SCRUM-1186 · y los dos textos del documento (SCRUM-1174), por lo mismo. Con el lector del
      // componente: si los campos no están montados, no se guarda nada en vez de guardar vacío.
      textosDelDocumento: (function () {
        const leido = typeof window.textoDelDocumentoLeer === "function"
          ? window.textoDelDocumentoLeer(textoDocWrap)
          : { ok: false };
        return leido.ok ? leido.valores : undefined;
      })(),
      // SCRUM-1180 · y las cláusulas quitadas en este presupuesto. `undefined` si no hay casillas.
      clausulasExcluidas: clausulasExcluidasElegidas(),
    };
    // No guardar borradores vacíos
    const hasContent = snapshot.customerId || snapshot.lines.some((l) => l.concept.trim());
    try {
      if (hasContent) localStorage.setItem(draftKey(), JSON.stringify(snapshot));
      else localStorage.removeItem(draftKey());
    } catch (_e) {}
  }
  function scheduleDraftSave() {
    clearTimeout(draftSaveTimer);
    draftSaveTimer = setTimeout(() => {
      saveDraft();
      draftIndicator.style.opacity = "1";
      setTimeout(() => { draftIndicator.style.opacity = "0"; }, 1500);
    }, 700);
  }
  function clearDraft() {
    try { localStorage.removeItem(draftKey()); } catch (_e) {}
  }
  function loadDraft() {
    // 🔴 SCRUM-600 · la otra mitad del corte, y hace falta las DOS. Sin ésta, abrir un documento
    // suelto restauraría el borrador de un PRESUPUESTO —con sus condiciones de pago y su
    // caducidad— dentro de un formulario que no las tiene y de un documento que no las admite.
    if (esDocumentoSuelto) return false;
    try {
      const raw = localStorage.getItem(draftKey());
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || !Array.isArray(d.lines) || !d.lines.length) return false;
      linesBody.innerHTML = "";
      lines = [];
      // SCRUM-134 (precedencia de estado): el IVA por defecto se restaura ANTES de crear las
      // líneas. `addLine` usa `fieldVatDefault.input.value` como fallback cuando una línea no
      // trae IVA propio, así que con el orden inverso las líneas del borrador heredaban el
      // defecto ANTERIOR (el de la pantalla recién montada), no el que el usuario tenía guardado.
      // 🔴 SCRUM-660 · por `ponerValor`, NO por `.value`. Un borrador puede traer un 16 %
      // —`locale.defaultVat` estampa 16, 18 y 19 por país— y asignarlo a pelo a un `<select>` lo
      // dejaría EN BLANCO: el IVA del documento cambiaría solo, al restaurar, sin que nadie lo
      // pida. `ponerValor` AÑADE la opción que falta, que es justo para lo que existe.
      if (d.vatDefault) window.tiposDeIva.ponerValor(fieldVatDefault.input, d.vatDefault);
      // 🔴 SCRUM-598 · SE DRENA EL MARGEN DE LOS BORRADORES VIEJOS, no se ignora.
      //
      // MEDIDO antes de decidirlo: el borrador guarda el precio BASE (`priceInput.value`) y el
      // margen APARTE, y el precio final se recomponía al enviar. Así que un borrador viejo con
      // base 100 y margen 20 valía 120 al guardarse. Si al restaurarlo se ignorara el margen,
      // la línea pasaría a valer 100: **el precio bajaría solo, sin que nadie lo pida.**
      //
      // CONT-01 manda: «nunca se esconde un campo que tiene algo escrito — un dato invisible es
      // un dato que nadie va a corregir y que sigue viajando». Quitar la interfaz y dejar el
      // dato es exactamente lo que esa regla prohíbe, así que el margen se INCORPORA al precio.
      d.lines.forEach((l) => addLine(drenarMargen(l)));
      // SCRUM-888c · el dto de cada línea vuelve por `addLine` (lee `initial.dto`). El global se
      // pone aquí y se ABRE su campo, igual que al pulsar «+ Añadir descuento»: un importe escrito
      // detrás de un botón cerrado sería un descuento que nadie ve. Un borrador VIEJO no lo trae
      // y no se inventa nada. Los totales y la vista previa los recalcula quien llama a esto.
      if (d.descuentoGlobal != null && String(d.descuentoGlobal).trim() !== "") {
        descuentoGlobalInput.value = d.descuentoGlobal;
        // SCRUM-1716b · E3 · con su unidad. Un borrador de antes no la trae: era €.
        ponerUnidadDescuentoGlobal(d.descuentoGlobalUnidad);
        dtoGlobalCampo.hidden = false;
        dtoGlobalUnidad.hidden = false;
        dtoGlobalBtn.hidden = true;
      }
      // SCRUM-1186 · los dos textos del documento vuelven con el borrador. Uno viejo no los trae.
      ponerTextosDelDocumento(d.textosDelDocumento);
      ponerClausulasExcluidas(d.clausulasExcluidas); // SCRUM-1180
      if (d.paymentTerms) paymentSelect.value = d.paymentTerms;
      // SCRUM-27: restaurar el editor de tramos si el borrador era "Personalizado".
      ponerTramos(d);
      // customerId se aplica tras cargar la lista de clientes (en loadInitialData)
      return d.customerId || true;
    } catch (_e) { return false; }
  }

  // Helper formato dinero — P-A66-3: delega en el formateador es-ES compartido
  function formatMoney(amount, currency) {
    return fmtMoneyEs(amount, currency || "EUR");
  }

  function recalcTotals() {
    let base = 0;
    let vatTotal = 0;
    // SCRUM-594 · se llena en el MISMO recorrido de abajo y se lo come `totalesConDescuento`.
    const lineasParaTotales = [];
    // 🔴 SCRUM-598 (DOC-08) · EL MARGEN SALE DEL PIE. Lo que sigue de SCRUM-229 se retira: el
    // agregado «Margen 18,00 € (18 %)» era información del profesional en el papel del cliente.
    // Las funciones puras de `quoteMargen.js` NO se borran —siguen probadas y pueden servir en
    // el catálogo, que es donde el margen vive ahora—: lo que se retira es su consumo aquí.
    // SCRUM-229 (retirado): el margen agregado del pie se acumulaba EN ESTE MISMO recorrido —
    // dos recorridos distintos sobre las mismas líneas acaban dando dos cifras distintas (misma
    // disciplina que SCRUM-228). `margenSinCalcular` va aparte del importe a propósito: un
    // markup ilegible NO es «margen cero», es un dato que falta, y el pie tiene que decirlo.
    const cur = (currentMerchant && currentMerchant.defaultCurrency) || 'EUR';

    // SCRUM-1807e · lo que cada fila ENSEÑA, en orden, para el total y el IVA de cada apartado.
    const filasParaApartados = [];
    // Y las cabeceras, para pintarlas al final SIN un segundo recorrido de `lines` (SCRUM-229).
    const cabecerasPorPintar = [];
    // SCRUM-1902 · el margen en vivo se acumula EN ESTE recorrido (SCRUM-229): Σ coste × cantidad de
    // las líneas con coste, y cuántas no lo tienen (no es coste cero: `costeDeLineaEnVivo`).
    let costesDelDocumento = 0;
    let faltanCostes = 0;

    lines.forEach((line, idx) => {
      // SCRUM-1807e · una cabecera no cobra: no entra en la cuenta. Su total se pinta al final.
      if (line.esApartado) {
        filasParaApartados.push({ apartado: true });
        cabecerasPorPintar.push({ line, idx });
        line.subirBtn.disabled = idx === 0;
        line.bajarBtn.disabled = idx === lines.length - 1;
        return;
      }
      const qty = parseFloat(
        String(line.qtyInput.value || "").replace(",", ".")
      );
      const price = parseFloat(
        String(line.priceInput.value || "").replace(",", ".")
      );

      // SCRUM-598 · sin margen en la línea, el precio escrito ES el precio. Ya no hay «base»
      // y «final»: son el mismo número, que es justo lo que el chip prometía y no cumplía.
            const p = Number.isFinite(price) ? price : 0;
            let effectivePrice = p;
      
            // hint visual (precio final) — solo cuando el markup CAMBIA el precio;
            // sin markup el hint era ruido ("Final: 45.00" bajo un precio de 45)
            // y además desalineaba la celda respecto al resto de la fila.
            // SCRUM-598 · el aviso «Final: …» existía porque el margen hacía que el precio
            // escrito NO fuese el que veía el cliente. Sin margen no puede volver a pasar, así
            // que el aviso queda siempre vacío en vez de decir una diferencia que ya no existe.
                  
      
      const vatPerc = parseFloat(
        String(line.vatInput.value || "").replace(",", ".")
      );

      const safeQty = Number.isFinite(qty) ? qty : 0;
      const safePrice = Number.isFinite(effectivePrice) ? effectivePrice : 0;

      const safeVat = Number.isFinite(vatPerc) ? vatPerc : 0;

      // SCRUM-594 (DOC-04) · el descuento de la línea opera SÓLO sobre el precio. La regla vive
      // en `quoteDescuentos.js`, que es una pieza PURA y la suite EJECUTA — aquí no se repite.
      // SCRUM-888c · y el importe de la fila sale de `importeDeLinea`, el MISMO que usan la fila de
      // la vista previa y la del detalle del presupuesto: tres filas, una sola cuenta.
      const importe = window.quoteDescuentos.importeDeLinea(safeQty, safePrice, line.dtoInput && line.dtoInput.value, safeVat / 100);
      const lineBase = importe.base;
      const lineVat = importe.cuota;

      // SCRUM-139 F2: una línea EN BLANCO del cuadernillo se ve en blanco.
      // Sin esto, las 3 líneas de salida muestran "0,00 €" cada una y el editor parece tener
      // tres artículos a cero, no tres renglones libres. En blanco = sin concepto y sin precio;
      // un concepto escrito a 0 € SÍ enseña su 0,00 € porque es un importe deliberado
      // (una línea regalada, por ejemplo).
      const enBlanco =
        !line.conceptInput.value.trim() && !String(line.priceInput.value || "").trim();
      line.totalCell.textContent = enBlanco ? "—" : fmtMoneyEs(lineBase + lineVat, cur);
      line.totalLabel.textContent = rotuloDelTotal(lineVat); // SCRUM-2033
      line.row.classList.toggle("quote-line--vacia", enBlanco);
      filasParaApartados.push({ total: lineBase + lineVat, vatPerc: safeVat, enBlanco });

      // SCRUM-139 F4: el botón de ajustes DICE lo que esconde. Un disparador mudo ("Ajustes")
      // obligaría a abrir la hoja para comprobar el IVA de cada línea; así se lee de un vistazo
      // y solo se abre para CAMBIARLO. El margen solo aparece cuando existe: "Margen 0 %" en
      // todas las líneas sería ruido en la inmensa mayoría de los presupuestos.
      // SCRUM-139 F5: "Subir" en la primera línea y "Bajar" en la última se DESHABILITAN, no
      // se esconden — un menú que cambia de ítems según la fila obliga a leerlo entero cada vez
      // (mismo criterio que SCRUM-89 con las acciones vetadas por rol).
      if (line.subirBtn) line.subirBtn.disabled = idx === 0;
      if (line.bajarBtn) line.bajarBtn.disabled = idx === lines.length - 1;

      // SCRUM-500: el rótulo lo compone `resumenAjustes` (quoteSuplido.js) para que una línea de
      // suplido lo DIGA desde fuera. Con «IVA 0 %» a secas, un suplido y una línea exenta se leen
      // igual en la lista, y no son lo mismo.
      if (line.ajustesBtn) {
        // SCRUM-598 · el margen entra como 0 SIEMPRE, y con eso `resumenAjustes` compone
        // «IVA 21 %» a secas. Era el chip que MENTÍA: decía IVA y contenía dos cosas.
        // Se pasa 0 en vez de cambiar la firma de `resumenAjustes` (`quoteSuplido.js`, SCRUM-500)
        // porque esa pieza es del suplido y sus tests la fijan: no es este ticket.
        // SCRUM-594 · el descuento se AÑADE al chip, no cambia la firma de `resumenAjustes`.
        // Esa pieza es del suplido y sus tests la fijan (SCRUM-500); componer aquí el añadido
        // deja aquel contrato intacto y cumple lo que F4 pedía del disparador: que DIGA lo que
        // esconde. Sin esto, un descuento escrito viviría dentro de una hoja cerrada — un dato
        // invisible que nadie corrige, que es justo lo que CONT-01 ② prohíbe.
        // SCRUM-1636 ① · el descuento con COMA decimal («Dto. 12,5 %»), como el IVA de al lado;
        // `fmtNumeroEs` (api.js) deja un entero igual («Dto. 10 %»), sin «,0».
        const dtoDeEsta = window.quoteDescuentos.dtoDeLinea(line.dtoInput && line.dtoInput.value);
        const esSuplido = !!(line.suplidoCheck && line.suplidoCheck.checked);
        line.ajustesBtn.textContent = resumenAjustes(
          esSuplido,
          safeVat,
          0,
        ) + (dtoDeEsta > 0 ? ` · Dto. ${fmtNumeroEs(dtoDeEsta)} %` : '');
        // 🔴 SCRUM-915h · LA FICHA SÓLO SI LA LÍNEA NO VA CON LO DE SIEMPRE (v3: «otro IVA,
        // descuento, suplido»). «Lo de siempre» es el IVA por defecto del documento, sin descuento
        // y sin suplido: una ficha «IVA 21 %» repetida en cada línea no dice nada que no diga ya el
        // documento. Cuando algo SÍ es distinto, la ficha vuelve y lo dice (F4, CONT-01 ②): un dato
        // distinto nunca queda escondido. La hoja se sigue abriendo siempre desde el menú ⋯.
        // En el documento suelto la ficha es el único acceso al IVA de la línea: se queda siempre.
        const ivaDeSiempre = parseFloat(String(fieldVatDefault.input.value || "21").replace(",", "."));
        const loDeSiempre = !esSuplido && !(dtoDeEsta > 0)
          && Number.isFinite(ivaDeSiempre) && safeVat === ivaDeSiempre;
        // Clase y no `hidden`: en la rejilla ancha la ficha tiene su columna, y quitarla del flujo
        // correría el total y el ⋯ de ESA fila bajo la columna de al lado (styles.css lo explica).
        line.ajustesBtn.classList.toggle("is-de-siempre", !esDocumentoSuelto && loDeSiempre);
      }

      // SCRUM-594 · la línea, tal cual, para la pieza que calcula los totales. Mismo recorrido.
      // Sin clave `apartado`: este editor no crea cabeceras (ni una mención en el fichero); la
      // pieza SÍ las respeta, para cuando las haya.
      lineasParaTotales.push({
        qty: line.qtyInput.value,
        price: line.priceInput.value,
        dto: line.dtoInput ? line.dtoInput.value : null,
        tax: safeVat / 100,
      });

      base += lineBase;
      vatTotal += lineVat;

      // SCRUM-1902 · el coste de ESTA línea, en el mismo paso. Una línea en blanco no cuenta.
      if (margenBox && !enBlanco) {
        const c = window.costeDeLineaEnVivo({ qtyRaw: line.qtyInput.value, costeRaw: line.costeInput && line.costeInput.value });
        if (c.conocido) costesDelDocumento += c.coste;
        else faltanCostes += 1;
      }

      // SCRUM-229 · el margen de ESTA línea, en el mismo paso. `margenDeLinea` (quoteMargen.js)
      // es la pieza pura, extraída para poder exigir por test que un markup ilegible NO se cuele
      // como 0. (SCRUM-598 retiró el consumo: la pieza pura sigue existiendo y probada.)
      // — este ticket no la cambia, solo hace que el pie diga lo que se perdió.
    });

    // SCRUM-1807e · «Total del apartado» = la suma de lo que enseñan sus filas (CON IVA, como cada
    // fila del editor; c.22389). Y en AGRUPADO, la columna de IVA dice el tipo o «Varios».
    const resumen = window.resumenDeApartados(filasParaApartados);
    cabecerasPorPintar.forEach(({ line, idx }) => {
      const r = resumen[idx] || { total: 0, tipos: [] };
      line.totalCell.textContent = fmtMoneyEs(r.total, cur);
      const agrupado = line.agrupadoSelect.value === "agrupado";
      line.ivaCell.textContent = agrupado ? window.ivaDelApartado(r.tipos, fmtNumeroEs) : "";
      line.ivaCell.classList.toggle("is-vacia", !line.ivaCell.textContent);
    });

    refrescarRotuloPlantillas();

    // ═══════════════════════════════════════════════════════════════════════════════════
    // SCRUM-594 (DOC-04) · LOS TOTALES SALEN DE LA PIEZA, NO DE ESTE BUCLE.
    //
    // 🔴 Y NO ES UN REFACTOR DE ADORNO: `quoteDescuentos.totalesConDescuento` está probada contra
    // `calcTotal` —el que produce el `Quote.total` que se guarda— caso a caso, y ese barrido cazó
    // una divergencia de un céntimo mientras se escribía este ticket. Si esta pantalla siguiera
    // sumando por su cuenta, el profesional podría ver un número y firmar otro.
    //
    // El bucle de arriba se conserva porque sigue haciendo su otro trabajo: pintar el total de
    // cada línea, marcar las vacías y componer el chip de ajustes.
    // 🔴 UN SOLO RECORRIDO, y no es estilo: es la disciplina de SCRUM-228/229 que un guard
    // sujeta. `lineasParaTotales` se llena DENTRO del bucle de arriba, no con un `map` aparte —
    // dos recorridos distintos sobre las mismas líneas acaban dando dos cifras distintas.
    // SCRUM-1716b · E2 · el global entra SIEMPRE en euros. En % se reconvierte aquí, con estas
    // mismas líneas, así que el 10 % sigue siendo 10 % cuando cambian.
    const T = window.quoteDescuentos.totalesConDescuento(
      lineasParaTotales,
      descuentoGlobalInput ? descuentoGlobalEnEuros(lineasParaTotales) : null,
    );
    base = T.baseImponibleCents / 100;
    vatTotal = T.cuotaCents / 100;

    const total = T.totalCents / 100;

    // SCRUM-1902 · «Documento» = la base SIN IVA con descuentos, la de `T` (la misma cuenta del KPI).
    pintarMargenEnVivo(costesDelDocumento, base, faltanCostes, cur);

    // SCRUM-139 F3: el TOTAL como Signature KPI (DESIGN.md §5) — Label en MAYÚSCULAS ARRIBA y la
    // cifra Display debajo. La cifra sigue la Regla del Importe (Tinta, ≥700, tabular).
    // 🔴 SCRUM-915h · el desglose que iba aquí (`.quote-totals`: Suma de líneas, los dos
    // descuentos, Base imponible e IVA) vive ahora en el documento de la derecha, en
    // `renderPreview`, con los mismos rótulos y la misma cuenta (`T`). En Conceptos queda el TOTAL.
    // ✅ SCRUM-600 (DOC-10) · «Total» · FIRMADO POR EL ASESOR el 7-sep-2026, DERIVANDO.
    //
    // PROCEDENCIA, porque «aprobado» sin decir dónde consta es una afirmación que nadie puede
    // comprobar (SCRUM-387): la decisión está transcrita en `docs/master/SCRUM-600.md`, apéndice
    // del 7-sep-2026. NO entra palabra nueva en el árbol — «Total» es el rótulo con el que la
    // pantalla de detalle de la factura ya destaca su total (`invoiceDetailView.js`, bloque
    // «total destacado»). Mismo criterio que SCRUM-776: se deriva lo ya decidido, no se inventa.
    //
    // Y el presupuesto NO CAMBIA: sigue diciendo «Total presupuesto», byte a byte. Por eso el
    // ternario va pegado a sus dos ramas dentro de la plantilla — así el guard de las ranuras de
    // SCRUM-600 sigue viendo el texto del presupuesto y sigue cayendo si alguien lo toca.
    kpiBox.innerHTML = `
      <span class="quote-total-kpi__label">${esDocumentoSuelto ? 'Total' : 'Total presupuesto'}</span>
      <strong class="quote-total-kpi__cifra">${fmtMoneyEs(total, cur)}</strong>
    `;
    // SCRUM-915d · el resumen del paso Conceptos cita ESTA cifra, la del KPI, no una cuenta suya.
    totalDelEditorTexto = fmtMoneyEs(total, cur);
    refrescarPasos();

    // SCRUM-587 · la tira de la propuesta se decide con los MISMOS datos que acaban de recalcular:
    // así aparece al añadir una línea nueva y desaparece sola en cuanto ya no queda ninguna sin
    // descuento. No lleva flag propio (regla 27) — el dato ES el flag.
    refrescarPropuestaDeDescuento();
    // SCRUM-915h · `T` viaja al documento: sus filas de descuento salen de ESTA cuenta, no de otra.
    return { base, vatTotal, total, T };
  }

  /**
   * SCRUM-1902 · pinta el margen en vivo con las cifras que `recalcTotals` acaba de sumar. No
   * calcula nada: las cuentas son de `quoteMargen.js` (`margenEnVivo`, `textosMargenEnVivo`).
   * Sin base del documento, el bloque se esconde (nº39); con costes que faltan, sin color.
   */
  function pintarMargenEnVivo(costes, documento, faltan, cur) {
    if (!margenBox) return;
    const m = window.margenEnVivo({ costes, documento, faltan });
    margenBox.textContent = "";
    if (!m) { margenBox.hidden = true; return; }
    const t = window.textosMargenEnVivo(m, (n) => fmtMoneyEs(n, cur));
    const cifras = document.createElement("p");
    cifras.className = "quote-margen-vivo__cifras";
    cifras.textContent = t.resumen;
    margenBox.appendChild(cifras);
    if (t.aviso) {
      const aviso = document.createElement("p");
      aviso.className = "quote-margen-vivo__aviso";
      aviso.textContent = t.aviso;
      margenBox.appendChild(aviso);
    }
    margenBox.dataset.tono = m.tono || "sin-tono";
    margenBox.hidden = false;
  }

  // SCRUM-915e2 · memoria del resalte. Vive fuera de `renderPreview` porque comparar un pintado
  // con el anterior es lo único que distingue «esta fila acaba de cambiar» de «esta fila está
  // ahí». `yaSePintoUnaVez` arranca en falso a propósito: en el PRIMER pintado no hay con qué
  // comparar, y marcar las ocho filas de un borrador recién cargado sería un resalte que no dice
  // nada. Los dos de abajo son el arrastre de un pintado, explicado donde se usan.
  let firmasPintadas = [];
  let yaSePintoUnaVez = false;
  let resalteArrastrado = [];
  let pintadosQuietosDeGracia = 0;

  // SCRUM-2160 · los apartados agrupados que la persona ha desplegado. El documento se rehace a cada
  // tecla: sin esto se le cerrarían mientras escribe.
  const apartadosDesplegados = new Set();

  /**
   * SCRUM-2160 · LAS FILAS POR APARTADOS, como en la página de firma (`filasDeLaTabla`,
   * `quoteDecisionLanding.routes.ts`, SCRUM-1807g): desglosado, la cabecera, sus líneas y «Total del
   * apartado»; agrupado, una fila que se despliega. De qué apartado es cada línea lo dice
   * `numerarLineas`; aquí no se agrupa ni se suma nada.
   */
  function pintarFilasPorApartados(cuerpo, filas, resaltadas, currency) {
    const conDescripcion = !!(descCheck && descCheck.checked);
    const importe = (l) => formatMoney(
      window.quoteDescuentos.importeDeLinea(l.qty, l.price, null, l.tax).base, currency
    );
    const nodo = (etiqueta, clase, txt) => {
      const n = document.createElement(etiqueta);
      if (clase) n.className = clase;
      if (txt != null) n.textContent = txt;
      return n;
    };
    const concepto = (etiqueta, l) => {
      const n = nodo(etiqueta, "", l.concept);
      if (conDescripcion && l.description) n.appendChild(nodo("div", "preview-apartado-desc", l.description));
      return n;
    };
    const fila = (clase, celdas) => {
      const tr = nodo("tr", clase);
      celdas.forEach((c) => tr.appendChild(c));
      cuerpo.appendChild(tr);
    };
    const filaDeLinea = (l, i) => fila(
      resaltadas.indexOf(i) >= 0 ? "preview-line--editada" : "",
      window.esApartado(l)
        ? [concepto("td", l), nodo("td"), nodo("td")]
        : [concepto("td", l), nodo("td", "", String(l.qty)), nodo("td", "preview-apartado-importe", importe(l))]
    );

    const marcas = window.numerarLineas(filas);
    filas.forEach((l, i) => {
      if (!marcas[i].cabecera) {
        if (marcas[i].apartado === null) filaDeLinea(l, i);
        return;
      }
      const numero = marcas[i].apartado;
      const suyas = marcas.filter((m) => m.apartado === numero && !m.cabecera).map((m) => m.indice);
      const total = formatMoney(window.totalDelApartadoSinIva(suyas.map((k) => filas[k])), currency);

      if (l.agrupado !== true) {
        filaDeLinea(l, i);
        suyas.forEach((k) => filaDeLinea(filas[k], k));
        fila("preview-apartado-total", [
          nodo("td", "", "Total del apartado"), nodo("td"), nodo("td", "preview-apartado-importe", total),
        ]);
        return;
      }

      const detalle = nodo("details");
      detalle.open = apartadosDesplegados.has(numero);
      detalle.addEventListener("toggle", () => {
        if (detalle.open) apartadosDesplegados.add(numero);
        else apartadosDesplegados.delete(numero);
      });
      const resumen = nodo("span", "preview-apartado-resumen");
      resumen.appendChild(concepto("span", l));
      resumen.appendChild(nodo("span", "preview-apartado-importe", total));
      const summary = nodo("summary");
      summary.appendChild(resumen);
      detalle.appendChild(summary);
      suyas.forEach((k) => {
        const sub = nodo("div", "preview-apartado-sublinea");
        sub.appendChild(concepto("span", filas[k]));
        sub.appendChild(nodo("span", "", String(filas[k].qty)));
        sub.appendChild(nodo("span", "preview-apartado-importe", importe(filas[k])));
        detalle.appendChild(sub);
      });
      const celda = nodo("td");
      celda.colSpan = 3;
      celda.appendChild(detalle);
      const tocada = [i].concat(suyas).some((k) => resaltadas.indexOf(k) >= 0);
      fila("preview-apartado-agrupado" + (tocada ? " preview-line--editada" : ""), [celda]);
    });
  }

  function renderPreview() {
    previewBox.innerHTML = "";

    if (!currentMerchant) {
      const p = document.createElement("p");
      p.textContent = "Cargando datos de empresa…";
      previewBox.appendChild(p);
      // Sin merchant no se pinta ninguna fila: las firmas de antes se CONSERVAN. Vaciarlas aquí
      // haría que el primer pintado de verdad marcara el documento entero.
      return;
    }

    const currency = currentMerchant.defaultCurrency || "EUR";

    const totals = recalcTotals();

    // Filtrar líneas válidas
    // SCRUM-2160 · con las cabeceras en su sitio, tal como viajan (`cabeceraParaPayload`): la que no
    // tiene concepto no viaja, y tampoco sale aquí.
    const filasPreview = lines
      .map((line) => {
        if (line.esApartado) {
          return window.cabeceraParaPayload(
            line.conceptInput.value, line.descInput.value, false, line.agrupadoSelect.value === "agrupado"
          );
        }
        const concept = line.conceptInput.value.trim();
        const qty = parseFloat(
          String(line.qtyInput.value || "").replace(",", ".")
        );
        const price = parseFloat(
          String(line.priceInput.value || "").replace(",", ".")
        );
        const vatPerc = parseFloat(
          String(line.vatInput.value || "").replace(",", ".")
        );

        const safeQty = Number.isFinite(qty) ? qty : 0;
        const safePrice = Number.isFinite(price) ? price : 0;
        const safeVat = Number.isFinite(vatPerc) ? vatPerc : 0;

        if (!concept || safeQty <= 0 || safePrice < 0) return null;

        // SCRUM-598 · sin margen, el precio escrito es el que viaja.
        const finalPrice = safePrice;


        // SCRUM-888c (C) · la fila de la vista previa hacía su propia cuenta SIN el dto de la línea
        // (`cant × precio × (1 + IVA)`): 241,52 € con un 15 % puesto, mientras la fila del editor
        // decía 205,29 €. Ahora es la misma cuenta que la fila del editor. El precio de la columna
        // «Precio» sigue siendo el escrito, igual que en el editor.
        const importe = window.quoteDescuentos.importeDeLinea(
          safeQty, finalPrice, line.dtoInput && line.dtoInput.value, safeVat / 100
        );
        const totalLine = importe.total;

        return {
          concept,
          // SCRUM-632: la vista previa lee LA LÍNEA, que es donde vive el dato desde este
          // ticket. Leer el `dataset` enseñaba la del catálogo y no la que el profesional ve.
          description: (line.descInput && line.descInput.value) || "",
          qty: safeQty,
          price: finalPrice,
          cuota: importe.cuota,
          vatPerc: safeVat,
          tax: safeVat / 100,
          totalLine,
        };
        
      })
      .filter(Boolean);
    const previewLines = filasPreview.filter((l) => !window.esApartado(l));
    // Sin ninguna línea que cobre no hay presupuesto que enseñar: se queda el hueco de siempre.
    const conApartados = previewLines.length > 0 && previewLines.length < filasPreview.length;

    // Encabezado de empresa
    const header = document.createElement("div");
    header.className = "preview-header";

    if (currentMerchant.logoUrl) {
      const logo = document.createElement("img");
      logo.src = currentMerchant.logoUrl;
      logo.alt = currentMerchant.name || "Logo";
      logo.className = "preview-logo";
      header.appendChild(logo);
    }

    const mBlock = document.createElement("div");
    mBlock.className = "preview-merchant-block";

    const mName = document.createElement("div");
    mName.className = "preview-merchant-name";
    mName.textContent =
      currentMerchant.name || currentMerchant.legalName || "Tu empresa";
    mBlock.appendChild(mName);

    if (currentMerchant.legalName) {
      const legal = document.createElement("div");
      legal.className = "preview-merchant-line";
      legal.textContent = currentMerchant.legalName;
      mBlock.appendChild(legal);
    }

    if (currentMerchant.taxId) {
      const tax = document.createElement("div");
      tax.className = "preview-merchant-line";
      tax.textContent = "NIF " + currentMerchant.taxId;
      mBlock.appendChild(tax);
    }

    if (currentMerchant.address) {
      const addr = document.createElement("div");
      addr.className = "preview-merchant-line";
      addr.textContent = currentMerchant.address;
      mBlock.appendChild(addr);
    }

    if (currentMerchant.whatsappPhone) {
      const wa = document.createElement("div");
      wa.className = "preview-merchant-line";
      // SCRUM-1797 ③ · el MISMO rótulo que el PDF (`pdf.service.ts`, 1785b/1785c): «WhatsApp de <nombre
      // comercial>: <número>» (firmado, SCRUM-1785 c.22281); sin nombre comercial, «WhatsApp de <razón
      // social>: <número>» (c.22328; decisión c.22393). Sin ninguno de los dos, el de siempre.
      const nombreComercial = String(currentMerchant.name == null ? "" : currentMerchant.name).trim();
      const nombreDelRotulo = nombreComercial || String(currentMerchant.legalName == null ? "" : currentMerchant.legalName).trim();
      wa.textContent = nombreDelRotulo
        ? "WhatsApp de " + nombreDelRotulo + ": " + currentMerchant.whatsappPhone
        : "WhatsApp " + currentMerchant.whatsappPhone;
      mBlock.appendChild(wa);
    }

    header.appendChild(mBlock);
    previewBox.appendChild(header);

    // Separador
    const sep1 = document.createElement("hr");
    sep1.className = "preview-separator";
    previewBox.appendChild(sep1);

    // Datos del cliente
    const customerId = fieldCustomer.select.value;
    const customer =
      customersList.find((c) => String(c.id) === String(customerId)) || null;

    const clientBlock = document.createElement("div");
    clientBlock.className = "preview-client-block";

    const clientTitle = document.createElement("div");
    clientTitle.className = "preview-section-title";
    clientTitle.textContent = "Cliente";
    clientBlock.appendChild(clientTitle);

    if (customer) {
      // SCRUM-1797 ① · «Datos del cliente en el documento» manda también aquí: lo desmarcado no se
      // enseña, porque el PDF no lo imprime (`docFields`, A20.4) y la vista previa promete el PDF.
      if (dfChecks.name.checked) {
        const cName = document.createElement("div");
        cName.textContent = customer.name || "Cliente sin nombre";
        clientBlock.appendChild(cName);
      }

      if (dfChecks.phone.checked && customer.phone) {
        const cPhone = document.createElement("div");
        cPhone.textContent = "Tel: " + customer.phone;
        clientBlock.appendChild(cPhone);
      }
    } else {
      const cEmpty = document.createElement("div");
      cEmpty.textContent = "Selecciona un cliente para completar estos datos.";
      clientBlock.appendChild(cEmpty);
    }

    previewBox.appendChild(clientBlock);

        // Condiciones de pago (preview)
        // 🔴 SCRUM-600 · EN EL DOCUMENTO SUELTO LA VISTA PREVIA NO IMPRIME CONDICIONES DE PAGO, y
        // no es sólo cuestión de rótulos. El bloque «3. Condiciones» ya no se pinta, así que
        // `paymentSelect` conserva su valor de fábrica: la vista previa estaría imprimiendo en el
        // papel del cliente una condición que NADIE ha elegido y que el emisor no guarda —
        // «Pago 100% al aceptar el presupuesto.» sobre un documento que ya está emitido.
        //
        // Un dato inventado en el documento es peor que un hueco, y encima nombraba el
        // presupuesto: lo cazó el banco montando la vista, no la lectura del código.
        const pTermsCode = esDocumentoSuelto ? "" : (paymentSelect.value || "");
        if (pTermsCode) {
          const paymentBlock = document.createElement("div");
          paymentBlock.className = "preview-client-block";
    
          const ptTitle = document.createElement("div");
          ptTitle.className = "preview-section-title";
          ptTitle.textContent = "Condiciones de pago";
          paymentBlock.appendChild(ptTitle);
    
          let label;
          switch (pTermsCode) {
            case "FULL_UPFRONT":
              label = "Pago 100% al aceptar el presupuesto.";
              break;
            case "FIFTY_FIFTY":
              label = "50% al aceptar, 50% al finalizar el trabajo.";
              break;
            case "MANUAL":
              label = "Solo presupuesto, facturación manual.";
              break;
            case "CUSTOM": // SCRUM-27: muestra los tramos del editor en la vista previa
              label = stages.length
                ? stages.map((s) => `${(s.labelInput.value || "").trim() || "Tramo"} ${fmtNumeroEs(parseFloat(String(s.pctInput.value).replace(",", ".")))}%`).join(" · ")
                : "Plan personalizado por tramos.";
              break;
            default:
              label = "";
          }
    
          const ptText = document.createElement("div");
          ptText.textContent = label;
          paymentBlock.appendChild(ptText);
    
          previewBox.appendChild(paymentBlock);
        }
    



    const sep2 = document.createElement("hr");
    sep2.className = "preview-separator";
    previewBox.appendChild(sep2);

    // Tabla de líneas
    const linesTable = document.createElement("table");
    linesTable.className = "preview-lines-table" + (conApartados ? " preview-lines-table--apartados" : "");

    const ptHead = document.createElement("thead");
    const ptr = document.createElement("tr");
    // SCRUM-2033 · la columna lo dice en cuanto UNA línea lleva IVA (firma c.24151).
    const mayorCuota = Math.max(0, ...previewLines.map((l) => l.cuota));
    // SCRUM-2160 · con apartados, las columnas de la página de firma: el importe va SIN IVA.
    const columnas = conApartados
      ? ["Concepto", "Cant.", "Importe"]
      : ["Concepto", "Cant.", "Precio", rotuloDelTotal(mayorCuota)];
    columnas.forEach((h) => {
      const th = document.createElement("th");
      th.textContent = h;
      ptr.appendChild(th);
    });
    ptHead.appendChild(ptr);
    linesTable.appendChild(ptHead);

    // 🔴 SCRUM-915e1 · ERA `createElement("linesBody")`, que no es una etiqueta de HTML: creaba un
    // elemento desconocido dentro de la `<table>` y las `<tr>` del documento colgaban de él. Y no
    // era inofensivo: `styles.css` lleva desde siempre una regla de cebra
    // —`.preview-lines-table tbody tr:nth-child(even)`— escrita para este documento que NO HA
    // PINTADO NUNCA, porque aquí nunca hubo un `tbody` al que casar. En el fuente los dos se leen
    // igual; la diferencia sólo existe en el árbol renderizado, que es donde se mira.
    const ptBody = document.createElement("tbody");

    // 🔴 SCRUM-915e2 · QUÉ FILA SE ACABA DE MOVER. Sin esto, en un documento de ocho líneas el
    // profesional teclea arriba y no sabe cuál de las ocho ha cambiado: el papel se rehace entero
    // y todo se ve igual.
    //
    // Se compara con la MISMA fila del pintado anterior, no con «es la última» ni con el número de
    // líneas: la fila que se edita casi nunca es la recién añadida. La firma lleva la fila ENTERA
    // —concepto, cantidad, precio, total— porque cambiar sólo el precio también es editar esa
    // fila, y comparar por concepto diría que no ha pasado nada.
    //
    // 🔴 Y EL ARRASTRE DE UN PINTADO, que es lo que me cazó el guard: cada evento del profesional
    // repinta el documento DOS veces —el manejador del propio campo y la delegación de la tarjeta,
    // las dos llaman a `renderPreview`—. El primer pintado veía el cambio y marcaba; el segundo,
    // con la firma ya guardada, no veía ninguno y borraba la marca. En pantalla el resalte no
    // existía, y el fuente se leía perfectamente bien. Por eso una marca sobrevive UN pintado sin
    // cambios, y sólo uno: al segundo quieto se apaga, que es lo que la diferencia de un resalte
    // pegado para siempre.
    const firmas = filasPreview.map((l) => [l.concept, l.qty, l.price, l.totalLine, l.agrupado].join("\u0001"));
    let resaltadas = [];
    if (yaSePintoUnaVez) {
      // Una fila que antes no existía cuenta como cambio: es la fila recién añadida del prototipo.
      const cambiadas = [];
      firmas.forEach((f, i) => { if (firmasPintadas[i] !== f) cambiadas.push(i); });
      if (cambiadas.length) {
        resaltadas = cambiadas;
        resalteArrastrado = cambiadas;
        pintadosQuietosDeGracia = 1;
      } else if (pintadosQuietosDeGracia > 0) {
        resaltadas = resalteArrastrado;
        pintadosQuietosDeGracia -= 1;
      } else {
        resalteArrastrado = [];
      }
    }
    firmasPintadas = firmas;
    yaSePintoUnaVez = true;

    if (previewLines.length === 0) {
      const trEmpty = document.createElement("tr");
      const tdEmpty = document.createElement("td");
      tdEmpty.colSpan = 4;
      // SCRUM-915e1 · el hueco del documento no es el sitio donde se dan instrucciones: para eso
      // está el pie del paso Conceptos, que ya dice qué falta para poder seguir. Aquí se describe
      // lo que va a pasar en ESTE trozo de papel. Texto firmado (comentario 15868).
      tdEmpty.textContent = "Aquí aparecerán los conceptos que añadas.";
      trEmpty.appendChild(tdEmpty);
      ptBody.appendChild(trEmpty);
    } else if (conApartados) {
      pintarFilasPorApartados(ptBody, filasPreview, resaltadas, currency);
    } else {
      previewLines.forEach((l, i) => {
        const tr = document.createElement("tr");
        if (resaltadas.indexOf(i) >= 0) tr.className = "preview-line--editada";
        const tdConcept = document.createElement("td");
tdConcept.textContent = l.concept;

// Si el toggle está ON y tenemos descripción, la mostramos debajo
if (descCheck && descCheck.checked && l.description) {
  const small = document.createElement("div");
  small.textContent = l.description;
  small.style.fontSize = "12px";
  small.style.color = "#6b756f";
  small.style.marginTop = "2px";
  tdConcept.appendChild(small);
}

tr.appendChild(tdConcept);


        const tdQty = document.createElement("td");
        tdQty.textContent = String(l.qty);
        tr.appendChild(tdQty);

        const tdPrice = document.createElement("td");
        tdPrice.textContent = formatMoney(l.price, currency);
        tr.appendChild(tdPrice);

        const tdTotal = document.createElement("td");
        tdTotal.textContent = formatMoney(l.totalLine, currency);
        tr.appendChild(tdTotal);

        ptBody.appendChild(tr);
      });
    }

    linesTable.appendChild(ptBody);
    previewBox.appendChild(linesTable);

    // Totales en preview
    const totalsBlock = document.createElement("div");
    totalsBlock.className = "preview-totals-block";

    // 🔴 SCRUM-915h · EL DESGLOSE DEL DESCUENTO, EN EL PAPEL. Era el requisito para sacar los
    // totales del editor: el documento pintaba Base / IVA / Total y NO «Suma de líneas» ni los dos
    // descuentos, así que quitarlos de la izquierda habría dejado el descuento sin verse en ningún
    // sitio — y un dato que nadie ve es un dato que nadie corrige (CONT-01 ②).
    //
    // Mismas filas, misma condición y mismos rótulos que el pie del PDF (`pieDePresupuesto`,
    // `presentacionIva.ts`) y que la página de firma (SCRUM-888, comentario 15788): sin descuento,
    // el bloque queda EXACTAMENTE como estaba. Las cifras salen de `T`, la cuenta del editor.
    const T = totals.T;
    const filaDoc = (rotulo, cents, negativo) => {
      const fila = document.createElement("div");
      fila.className = "preview-total-row";
      const s = document.createElement("span");
      s.textContent = rotulo;
      const n = document.createElement("strong");
      n.textContent = (negativo ? "−" : "") + formatMoney(cents / 100, currency);
      fila.appendChild(s);
      fila.appendChild(n);
      totalsBlock.appendChild(fila);
    };
    if (T && (T.descuentoLineasCents > 0 || T.descuentoGlobalCents > 0)) {
      filaDoc("Suma de líneas", T.sumaSinDescuentoCents, false);
      if (T.descuentoLineasCents > 0) filaDoc("Descuento", T.descuentoLineasCents, true);
      if (T.descuentoGlobalCents > 0) filaDoc("Descuento global", T.descuentoGlobalCents, true);
    }

    const rowBase = document.createElement("div");
    rowBase.className = "preview-total-row";
    rowBase.innerHTML = `<span>Base imponible</span><strong>${formatMoney(
      totals.base,
      currency
    )}</strong>`;
    totalsBlock.appendChild(rowBase);

    const rowVat = document.createElement("div");
    rowVat.className = "preview-total-row";
    rowVat.innerHTML = `<span>IVA total</span><strong>${formatMoney(
      totals.vatTotal,
      currency
    )}</strong>`;
    totalsBlock.appendChild(rowVat);

    const rowTotal = document.createElement("div");
    rowTotal.className = "preview-total-row preview-total-row-main";
    // ✅ SCRUM-600 · «Total» · la MISMA firma del asesor que el KPI (ver arriba). Es la misma
    // decisión aplicada dos veces, no dos decisiones: el pie de la vista previa y el KPI son el
    // mismo rótulo del mismo importe.
    rowTotal.innerHTML = `<span>${esDocumentoSuelto ? 'Total' : 'Total presupuesto'}</span><strong>${formatMoney(
      totals.total,
      currency
    )}</strong>`;
    totalsBlock.appendChild(rowTotal);

    previewBox.appendChild(totalsBlock);

    // SCRUM-1804c · la nota del 10 % que el cliente lee antes de firmar, con la misma condición que su página.
    const notaIva = esDocumentoSuelto ? null : window.tiposDeIva.notaParaElCliente(currentMerchant, previewLines);
    if (notaIva) {
      const nota = document.createElement("div");
      nota.className = "preview-nota-iva10";
      const titulo = document.createElement("strong");
      titulo.textContent = notaIva.titulo;
      const texto = document.createElement("p");
      texto.textContent = notaIva.texto;
      nota.appendChild(titulo);
      nota.appendChild(texto);
      previewBox.appendChild(nota);
    }

    // Pie legal sencillo (podremos hacerlo configurable después)
    // 🔴 SCRUM-915e1 · ESTE PIE MENTÍA, Y MENTÍA EN EL PAPEL DEL CLIENTE. Decía «válido durante
    // 30 días» fijo mientras el campo «Válido hasta» de Condiciones lleva desde A16.2 aceptando
    // CUALQUIER fecha: quien ponía una semana mandaba un documento que prometía un mes, y el que
    // manda es el papel. No era un rótulo desactualizado — era el único sitio del documento donde
    // la caducidad se afirmaba, y afirmaba otra cosa que la caducidad guardada (`validUntil`).
    //
    // Ahora el pie LEE la misma fecha que se guarda y que ya se enseña en el resumen de
    // Condiciones (`fechaCorta(validInput.value)`, la misma función: una sola forma de escribir
    // una fecha en esta pantalla). Texto firmado en el comentario 15868, y la propia ficha dice
    // que «sustituye al fijo “…válido durante 30 días…”».
    //
    // Si no hay fecha legible, NO se inventa ninguna y el pie no se pinta: un documento sin
    // coletilla es un hueco, y uno con la coletilla equivocada es lo que este ticket arregla.
    const diaValidez = fechaCorta(validInput.value);
    const footer = document.createElement("div");
    footer.className = "preview-footer";
    // Plantilla y no suma de cadenas, y el motivo es el censo: `ranurasDelDocumento` (SCRUM-600)
    // junta las RANURAS que nombran el presupuesto para que el fundador tenga la lista entera
    // delante. Concatenada, el extractor no la veía y la cuenta bajaba de 30 a 29 — y un censo que
    // pierde una ranura no dice «no la veo», dice un número más pequeño. La frase es la misma.
    footer.textContent = `Presupuesto válido hasta el ${diaValidez}.`;
    // 🔴 SCRUM-600 · EN EL DOCUMENTO SUELTO NO SE IMPRIME NINGUNA COLETILLA, y la omisión es la
    // decisión prudente, no la perezosa. Ésta es una frase LEGAL estampada en el papel que ve el
    // cliente del profesional; la del presupuesto habla de la validez de una OFERTA, que en un
    // documento ya emitido no significa nada. Y escribir otra en su sitio sería redactar una
    // afirmación en un documento fiscal: reglas 7 y 17, y microcopy del fundador (regla 30).
    // Si ahí tiene que ir algo, lo decide él; hasta entonces, no va nada.
    if (!esDocumentoSuelto && diaValidez) previewBox.appendChild(footer);
  }

  // ---------- GESTIÓN DE LÍNEAS ----------
    // ----------------------------
  // Autocomplete productos (MVP)
  // ----------------------------
  // SCRUM-661 (②) · entra `costeInput`: el coste del catálogo se congela EN LA LÍNEA al elegir.
  // Es opcional a propósito —se lee con `if (costeInput)`— para que este autocompletado siga
  // sirviendo a quien no le pase el campo. Hoy hay UN solo sitio de llamada, medido.
  function attachProductAutocomplete({ conceptInput, priceInput, vatInput, costeInput, descInput }) {

    let box = null;
    let timer = null;
    let lastQ = "";
    // SCRUM-2164 · solo pinta la búsqueda VIGENTE. Salir del campo o cambiar el texto la caducan: si no,
    // su respuesta reabría el recuadro encima de Cantidad y Precio, o pisaba la de otra más nueva.
    let vigente = 0;
    const olvidarBusqueda = () => { vigente += 1; clearTimeout(timer); };
    let suppressOpenOnce = false;
    let activeIndex = -1;
    let isOpen = false;
    let isLoading = false;
    const cache = new Map(); // q -> items (máx simple)
    let currentItems = [];



        // ----------------------------
    // Recientes (localStorage)
    // ----------------------------
    function recentKey() {
      const mid = currentMerchant && currentMerchant.id ? String(currentMerchant.id) : "unknown";
      return `pf_recent_products_${mid}`;
    }

    function loadRecents() {
      try {
        const raw = localStorage.getItem(recentKey());
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (_e) {
        return [];
      }
    }

    function saveRecent(item) {
      try {
        const recents = loadRecents();

        const normalized = {
          id: item.id,
          name: item.name,
          description: item.description || null, // ✅ guardar descripción también
          price: item.price,
          vat: item.vat,
        
        
        };

        // quitar duplicado por id
        const next = [normalized].concat(recents.filter((r) => String(r.id) !== String(normalized.id)));

        // max 5
        localStorage.setItem(recentKey(), JSON.stringify(next.slice(0, 5)));
      } catch (_e) {}
    }




    function ensureBox() {
      if (box) return box;

      box = document.createElement("div");
      box.className = "pf-autocomplete";
      box.style.position = "absolute";
      box.style.zIndex = "9999";
      box.style.background = "#fff";
      box.style.border = "1px solid #e7e9e5";
      box.style.borderRadius = "8px";
      box.style.boxShadow = "0 8px 24px rgba(0,0,0,0.08)";
      box.style.padding = "6px";
      box.style.display = "none";
      box.style.minWidth = "260px";
      document.body.appendChild(box);

      // ✅ PRO: si el ratón sale del dropdown, quitamos el highlight
      box.addEventListener("mouseleave", () => {
      activeIndex = -1;
        refreshActiveRow();
      });


      return box;
    }

    function placeBox() {
      const b = ensureBox();
      const r = conceptInput.getBoundingClientRect();
      b.style.left = `${r.left + window.scrollX}px`;
      b.style.top = `${r.bottom + window.scrollY + 4}px`;
      b.style.width = `${Math.max(260, r.width)}px`;
    }

    function hide() {
      if (!box) return;
      box.style.display = "none";
      box.innerHTML = "";
      activeIndex = -1;
      isOpen = false;
      isLoading = false;

    }

    function renderLoading() {
      const b = ensureBox();
      b.innerHTML = `<div class="pq-buscador-nota">Buscando…</div>`;
      placeBox();
      b.style.display = "block";
      isOpen = true;
      isLoading = true;
      activeIndex = -1;
    }
    
    function renderEmpty(msg) {
      const b = ensureBox();
      b.innerHTML = `<div class="pq-buscador-nota">${msg || "Sin resultados"}</div>`;
      placeBox();
      b.style.display = "block";
      isOpen = true;
      isLoading = false;
      activeIndex = -1;
    }
    

    function renderItems(items) {
      const b = ensureBox();
      b.innerHTML = "";
      currentItems = Array.isArray(items) ? items : [];


      isOpen = true;
      isLoading = false;
      activeIndex = -1;


      if (!items || items.length === 0) {
        hide();
        return;
      }

      items.forEach((it) => {
        const row = document.createElement("div");

        const idx = b.children.length; // índice actual antes del append
        row.dataset.idx = String(idx);

        row.style.padding = "8px";
        row.style.borderRadius = "6px";
        row.style.cursor = "pointer";
        row.style.display = "flex";
        row.style.justifyContent = "space-between";
        row.style.gap = "10px";

        row.addEventListener("mouseenter", () => {
          activeIndex = Number(row.dataset.idx);
          refreshActiveRow();
        });
        
      

        const leftWrap = document.createElement("div");
leftWrap.style.display = "flex";
leftWrap.style.flexDirection = "column";
leftWrap.style.gap = "2px";

const title = document.createElement("div");
title.textContent = it.name || "";
title.style.fontWeight = "600";

leftWrap.appendChild(title);

// descripción corta (opcional)
const descRaw = (it.description || "").trim();
if (descRaw) {
  const desc = document.createElement("div");
  desc.textContent = descRaw.length > 60 ? descRaw.slice(0, 60) + "…" : descRaw;
  desc.style.fontSize = "12px";
  desc.style.color = "#6b756f";
  desc.title = descRaw;

  leftWrap.appendChild(desc);
}

const right = document.createElement("div");
right.style.flexShrink = "0";
right.style.fontWeight = "600";
const price = Number(it.price || 0);
right.textContent = Number.isFinite(price)
  ? fmtMoneyEs(price, (currentMerchant && currentMerchant.defaultCurrency) || 'EUR')
  : "";

row.appendChild(leftWrap);
row.appendChild(right);


        row.addEventListener("mousedown", (e) => {
          e.preventDefault();
          selectItem(it);
        });
        
        

        b.appendChild(row);
      });

      placeBox();
      b.style.display = "block";
    }

    function refreshActiveRow() {
      if (!box) return;
      const children = Array.from(box.children);
      children.forEach((el, i) => {
        el.style.background = i === activeIndex ? "#f1f2ee" : "transparent";
      });
    }

  // ✅ PRO: selección centralizada (vale para click y Enter)
function selectItem(it) {
  conceptInput.dataset.pfSelecting = "1";

  if (!it) return;

  suppressOpenOnce = true;
  saveRecent(it);

  conceptInput.value = it.name || "";

  // PRO: guardamos el producto elegido en esta línea
conceptInput.dataset.pfProductId = it.id != null ? String(it.id) : "";
conceptInput.dataset.pfProductDescription = (it.description || "").trim();
conceptInput.dataset.pfProductName = (it.name || "").trim();



if (typeof it.price !== "undefined" && it.price !== null && it.price !== "") {
  const base = Number(it.price);
  if (Number.isFinite(base)) {
    // SCRUM-669 (resto 1) · aquí se guardaba `dataset.pfBasePrice`. Retirado: 0 lecturas.

    // El precio del catálogo es el PRECIO FINAL: desde CAT-01 (SCRUM-609) el margen NO se guarda
    // en el catálogo, se DERIVA de coste y precio — o sea que `price` ya lo lleva dentro.
    priceInput.value = String(base.toFixed(2));

    // ── SCRUM-610 (CAT-02) · EL MARGEN DE LA LÍNEA SE PONE A CERO AL ELEGIR ────────────────
    //
    // 🔴 SIN ESTO SALE DOBLE MARGEN, y está MEDIDO: un producto de 121 € (coste 100, margen
    // derivado del 21 %) en una línea que arrastraba un 20 % acababa en el documento a
    // **145,20 €**. El margen del catálogo ya estaba dentro del precio y se volvía a aplicar.
    //
    // No era un caso raro: el margen de la línea se GUARDABA en el borrador (`markup` en el
    // autoguardado), así que una línea podía llegar con margen puesto antes de que nadie
    // eligiera nada del catálogo.
    //
    // 🔴 AQUÍ DECÍA ADEMÁS «y viaja también en las PLANTILLAS». ERA FALSO, y por eso se retira.
    // MEDIDO el 2-sep-2026 (SCRUM-598): `markup` no aparece NI UNA VEZ en `src/`, y las líneas
    // que viajan al servidor pasan por `QuoteLineSchema`, que no lo declara — o sea que zod lo
    // borraría aunque llegara. Estaba escrito en PRESENTE y se leía como una observación del
    // mecanismo cuando era una suposición: así es como una frase falsa sobrevive al código que
    // describía y le cuesta un carril entero al siguiente que la crea.
    //
    // Se pone a 0 en vez de esconder el campo: el margen del documento es DOC-08 y no es este
    // ticket. Así el pro LO VE, y si quiere margen extra sobre el precio de catálogo lo escribe
    // después — que es lo que ya podía hacer.
    // SCRUM-598 · SCRUM-610 ponía aquí el margen a CERO para evitar el DOBLE MARGEN, y su
    // motivo escrito era «a cero y no escondido, porque el pro lo ve». Después de DOC-08 el pro
    // NO lo ve: el campo ya no existe. La protección no se relaja, DESAPARECE SU CAUSA — sin
    // margen en la línea no hay nada que se pueda aplicar dos veces.
  }
}


  if (typeof it.vat !== "undefined" && it.vat !== null && it.vat !== "") {
    const v = Number(it.vat);
    // SCRUM-132: el producto guarda el IVA en FRACCIÓN; el input lo quiere en porcentaje.
    // Vía `fractionToPercent` para no volver a escribir "21.000000000000004" en el campo.
    if (Number.isFinite(v)) window.tiposDeIva.ponerValor(vatInput, fractionToPercent(v));
  }

  // ═══════════════════════════════════════════════════════════════════════════════════
  // SCRUM-661 (②) · EL COSTE DEL CATÁLOGO SE CONGELA EN ESTA LÍNEA, AHORA.
  //
  // 🔴 POR QUÉ CONGELARLO Y NO MIRARLO DESPUÉS: `Product.cost` es MUTABLE y no tiene histórico.
  // El día que el profesional actualice el coste de un material, se reescribe el pasado de todas
  // las ventas que lo usaron. El coste de HOY es un hecho de hoy; leerlo mañana da otro número
  // y nadie se entera.
  //
  // ⚠️ SE ESCRIBE HACIA DELANTE Y SÓLO AQUÍ. Esto corre al ELEGIR del catálogo, o sea sobre la
  // línea que el profesional está tocando y en el momento en que la toca. Ninguna línea ya
  // escrita se rellena con el coste de hoy: eso fabricaría un hecho histórico falso.
  //
  // 🔴 SIN COSTE SE VACÍA, NO SE PONE 0. Un producto sin coste (medido en SCRUM-609: 8 de 8 en
  // desarrollo) deja el campo VACÍO, que significa «no se sabe». Un 0 diría «costó cero», que es
  // una afirmación que nadie ha hecho — y las dos cosas tienen que leerse distinto o el dato no
  // vale para nada. Y se vacía en vez de dejar lo que hubiera: si no, la línea se quedaría con
  // el coste del producto ANTERIOR, que sería un hecho falso sobre este.
  // ═══════════════════════════════════════════════════════════════════════════════════
  // La REGLA vive en `costeDeCatalogo`, que la suite ejecuta. Aquí sólo se aplica.
  if (costeInput) costeInput.value = costeDeCatalogo(it.cost);
  // 🔴 SCRUM-632 · ELEGIR DEL CATÁLOGO **PRECARGA**, NO ATA (requisito 2 del ticket).
  // A partir de aquí la descripción es DE LA LÍNEA: editarla no toca el catálogo, y cambiar el
  // concepto ya no se la lleva. El `dataset` se conserva porque es lo que PROPUSO el catálogo
  // —lo usan los recientes—, pero quien manda es este campo.
  //
  // ⚠️ NO se pisa lo que el profesional ya haya escrito: si el campo tiene texto suyo, elegir un
  // producto no se lo borra. Sobrescribir aquí sería el mismo defecto por la otra puerta.
  if (descInput && !(descInput.value || "").trim()) descInput.value = (it.description || "").trim();

  hide();

  // recalcular / preview sin reabrir dropdown
  conceptInput.dispatchEvent(new Event("input", { bubbles: true }));
  priceInput.dispatchEvent(new Event("input", { bubbles: true }));
  vatInput.dispatchEvent(new Event("input", { bubbles: true }));

  // PRO: si este input era la última línea, añadimos una línea nueva automática
  try {
    if (typeof conceptInput._pfIsLastLine === "function" && conceptInput._pfIsLastLine()) {
      setTimeout(() => {
        addLine();
      }, 0);
    }
  } catch (_e) {}

  // UX PRO: al seleccionar, saltar al siguiente campo (cantidad).
  // SCRUM-139 F4: esto llevaba MUERTO desde F1 sin que nadie lo notara — buscaba
  // `closest("tr")` y `td:nth-child(2)`, y desde F1 la línea no es una fila de tabla sino una
  // tarjeta de `div`s. `closest` devolvía null, el `try` se lo tragaba y el foco simplemente no
  // saltaba. Ahora se ancla en las clases del componente, que son el contrato real de la tarjeta.
  try {
    const row = conceptInput.closest(".quote-line");
    if (row) {
      const qty = row.querySelector(".quote-line__qty input");
      if (qty) qty.focus();
    }
  } catch (_e) {}

  setTimeout(() => {
    delete conceptInput.dataset.pfSelecting;
  }, 0);
  

  setTimeout(() => {
    suppressOpenOnce = false;
  }, 0);
}


    


    async function fetchItems(q) {
      // Si aún no tenemos merchant, lo pedimos al backend
      if (!currentMerchant || !currentMerchant.id) {
        try {
          const mRes = await fetch('/admin/merchant');
          const m = await mRes.json().catch(() => null);
          if (mRes.ok && m && m.id) currentMerchant = m;
        } catch (_e) {}
      }
    
      if (!currentMerchant || !currentMerchant.id) return [];
    
      const url = `/admin/products/autocomplete?merchantId=${encodeURIComponent(
        currentMerchant.id
      )}&q=${encodeURIComponent(q)}`;
    
      const res = await fetch(url);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) return [];
      return Array.isArray(data.items) ? data.items : [];
    }
    

    async function onInput() {
      console.log('[autocomplete] input:', conceptInput.value, 'merchant:', currentMerchant && currentMerchant.id);
      olvidarBusqueda(); // el texto ha cambiado
      if (suppressOpenOnce) return;

      const q = (conceptInput.value || "").trim();
      lastQ = q;

      if (!q || q.length < 2) {
        // PRO: si está vacío o <2, mostramos recientes al hacer focus
        const recents = loadRecents();
        if (recents.length > 0 && document.activeElement === conceptInput) {
          renderItems(recents);
        } else {
          hide();
        }
        return;
      }


      placeBox();

      const esta = vigente;
      timer = setTimeout(async () => {
        try {
          // evita pintar resultados viejos
          const qNow = (conceptInput.value || "").trim();
          if (qNow !== lastQ) return;

          // cache hit
          const key = qNow.toLowerCase();
          if (cache.has(key)) {
            renderItems(cache.get(key));
            return;
          }

          renderLoading();
          const items = await fetchItems(qNow);
          cache.set(key, items);
          if (esta !== vigente) return;
          if (!items || items.length === 0) {
            renderEmpty("Sin resultados");
            return;
          }
          renderItems(items);


          
        } catch (_e) {
          if (esta === vigente) hide();
        }
      }, 150);
    }

    conceptInput.addEventListener("input", onInput);

    // PRO: si el usuario modifica el texto manualmente, ya no podemos asegurar que sea "ese producto"
conceptInput.addEventListener("input", () => {
  if (!suppressOpenOnce) {
    conceptInput.dataset.pfProductId = "";
    // 🔴 SCRUM-632 · AQUÍ SE BORRABA LA DESCRIPCIÓN, y era el defecto que la ficha describe.
    // Se sigue soltando el producto —el texto ya no es «ese producto», y eso es cierto— pero la
    // descripción YA NO CUELGA DE AQUÍ: vive en el campo de la línea, y es del profesional.
    // Teclear el concepto no puede llevarse por delante un texto que escribió él.
    conceptInput.dataset.pfProductName = "";
  }
});

    

    conceptInput.addEventListener("focus", onInput);

    conceptInput.addEventListener("blur", () => {
      olvidarBusqueda(); // al salir del campo
      // pequeño delay para permitir seleccionar con mouse
      setTimeout(() => hide(), 120);
    });

    conceptInput.addEventListener("keydown", (e) => {
      // ESC: cerrar
      if (e.key === "Escape") {
        suppressOpenOnce = true;
        hide();
        conceptInput.blur();
        setTimeout(() => (suppressOpenOnce = false), 0);
        return;
      }
    
      // Si no está abierto, no hacemos nada
      if (!box || box.style.display !== "block") return;
    
      // Mientras loading, no navegamos
      if (isLoading) return;
    
      const rows = Array.from(box.children);
      if (rows.length === 0) return;
    
      if (e.key === "ArrowDown") {
        e.preventDefault();
        activeIndex = Math.min(rows.length - 1, activeIndex + 1);
        refreshActiveRow();
        return;
      }
    
      if (e.key === "ArrowUp") {
        e.preventDefault();
        activeIndex = Math.max(0, activeIndex - 1);
        refreshActiveRow();
        return;
      }
    
      if (e.key === "Enter") {
        if (activeIndex < 0 || activeIndex >= currentItems.length) return;
        e.preventDefault();
        e.stopPropagation();
        selectItem(currentItems[activeIndex]);  // 👈 selecciona el objeto real
        return;
      }
      
      
    });
    
    
    // Click fuera cierra
    document.addEventListener("mousedown", (e) => {
      if (!box || box.style.display !== "block") return;
      const target = e.target;
      if (target === conceptInput) return;
      if (box.contains(target)) return;
      hide();
    });
    

    window.addEventListener("resize", () => {
      if (box && box.style.display === "block") placeBox();
    });
    window.addEventListener("scroll", () => {
      if (box && box.style.display === "block") placeBox();
    }, true);
  }

  // SCRUM-132: fracción (0.21) → porcentaje para el input (21). Redondea a 2 decimales de
  // PORCENTAJE porque `0.21 * 100` da 21.000000000000004 en coma flotante — sin esto el campo
  // muestra esa ristra de decimales. 2 decimales admiten tipos no enteros (p. ej. 4,5 %) sin
  // inventar precisión.
  function fractionToPercent(tax) {
    const n = Number(tax);
    return Number.isFinite(n) ? Math.round(n * 10000) / 100 : 0;
  }

  /**
   * SCRUM-139 F1: envoltorio de un campo de la línea con su ETIQUETA propia.
   *
   * Al desaparecer la cabecera de tabla, cada campo tiene que decir qué es por sí mismo — si no,
   * en móvil quedan cuatro cajitas numéricas sin significado. La etiqueta usa el estilo Label de
   * DESIGN.md (12px, 600, MAYÚSCULAS, Apagado) y va asociada al input con `<label>`, que además
   * amplía el área pulsable: el propio texto enfoca el campo (target ≥44px de AB6).
   */
  /**
   * SCRUM-139 F4 · HOJA DE AJUSTES DE LA LÍNEA (margen % e IVA %).
   *
   * Reutiliza `.modal-overlay` + `.modal` del inventario AB3 tal cual: la casa ya los convierte
   * en HOJA INFERIOR por debajo de 640 px y en modal centrado por encima. Un solo DOM y cero
   * componentes nuevos — decide el CSS, no el JavaScript.
   *
   * Mueve los inputs REALES de la línea (no copias): al cerrar vuelven a su contenedor. Por eso
   * no hay nada que sincronizar ni ningún estado que pueda quedar desparejado.
   */
  let hojaAbierta = null;

  function abrirHojaAjustes(line) {
    if (hojaAbierta) hojaAbierta();   // una sola hoja a la vez (como el overflowMenu de AB3)

    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";

    const modal = document.createElement("div");
    modal.className = "modal quote-ajustes-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Ajustes de la línea");

    // SCRUM-446: cabecera del constructor compartido.
    const header = cabeceraModal({ titulo: "Ajustes de la línea" });
    const cerrar = header.querySelector(".modal-close");

    const body = document.createElement("div");
    body.className = "modal-body";

    // Qué línea se está tocando. Sin esto, en una hoja a pantalla completa se pierde el hilo
    // de a cuál de las líneas pertenecen estos dos números.
    const cual = document.createElement("p");
    cual.className = "quote-ajustes-cual";
    const concepto = (line.conceptInput.value || "").trim();
    cual.textContent = concepto || "Línea sin concepto todavía";
    body.appendChild(cual);
    body.appendChild(line.ajustesCampos);

    const pie = document.createElement("div");
    pie.className = "modal-footer";
    const listo = document.createElement("button");
    listo.type = "button";
    listo.className = "btn-primary";
    listo.textContent = "Listo";
    pie.appendChild(listo);

    modal.appendChild(header);
    modal.appendChild(body);
    modal.appendChild(pie);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    function cerrarHoja() {
      // Los campos son los de la línea: se RECUPERAN antes de tirar la hoja, o se irían con ella.
      line.ajustesCampos.remove();
      overlay.remove();
      document.removeEventListener("keydown", onEsc);
      hojaAbierta = null;
      // SCRUM-915h · si la ficha está oculta (línea «de siempre»), la hoja se abrió desde el menú ⋯
      // y el foco vuelve a él: enfocar un botón oculto deja el foco en ninguna parte.
      const vuelta = line.ajustesBtn.classList.contains("is-de-siempre") ? line.menuBtn : line.ajustesBtn;
      try { vuelta.focus({ preventScroll: true }); } catch (_e) { vuelta.focus(); }
    }
    function onEsc(e) {
      if (e.key === "Escape") { e.stopPropagation(); cerrarHoja(); }
    }

    hojaAbierta = cerrarHoja;
    cerrar.addEventListener("click", cerrarHoja);
    listo.addEventListener("click", cerrarHoja);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) cerrarHoja(); });
    document.addEventListener("keydown", onEsc);

    // SCRUM-598 · la hoja enfocaba el campo del margen, que ya no existe. Se enfoca el que
    // ha pasado a ser el primero. NO se reordena nada ni se toca ningún rótulo (regla 30).
    try { line.vatInput.focus({ preventScroll: true }); } catch (_e) {}
  }

  /**
   * SCRUM-2033 · el importe de cada línea lleva el IVA dentro y el rótulo lo DICE (texto firmado,
   * c.24151). Solo si hay cuota, la condición de SCRUM-1431: al 0 %, en un suplido o en un renglón
   * en blanco no hay IVA que incluir y sigue siendo «Total».
   */
  function rotuloDelTotal(cuota) {
    return Math.round(cuota * 100) > 0 ? "Total · IVA incluido" : "Total";
  }

  function campoLinea(etiqueta, clase) {
    const wrap = document.createElement("label");
    wrap.className = "quote-line__field " + clase;
    const lab = document.createElement("span");
    lab.className = "quote-line__label";
    lab.textContent = etiqueta;
    wrap.appendChild(lab);
    return wrap;
  }

  /**
   * SCRUM-1807e · LA CABECERA DE APARTADO EN EL EDITOR (SCRUM-1786 P2: es el apartado que ya
   * existía en los datos, SCRUM-655, no un elemento nuevo).
   *
   * Es una tarjeta de la MISMA lista y la MISMA rejilla que las líneas (`.quote-line`), para que
   * Subir/Bajar, el arrastre y `syncLinesOrder` la muevan sin saber nada de ella: el orden es lo
   * que decide qué líneas son suyas. Lleva concepto, descripción, el selector «Mostrar al
   * cliente:» (Desglosado/Agrupado, c.22269 P3: por apartado) y su «Total del apartado». En
   * agrupado, la columna de IVA dice el tipo de sus líneas, o «Varios» si son varios.
   *
   * Textos: todos firmados (c.22269, c.22787) o ya existentes en esta pantalla («Concepto»,
   * «Descripción», «Subir», «Bajar», «Acciones de la línea»).
   */
  function addApartado(initial) {
    const tr = document.createElement("div");
    tr.className = "quote-line quote-line--apartado";
    tr.setAttribute("role", "listitem");

    const conceptTd = campoLinea("Concepto", "quote-line__concept");
    const conceptInput = document.createElement("input");
    conceptInput.type = "text";
    conceptInput.value = initial && typeof initial.concept === "string" ? initial.concept : "";
    conceptTd.appendChild(conceptInput);

    // «Mostrar al cliente:» — el rótulo firmado lleva sus dos puntos, y por eso va tal cual.
    const modoTd = campoLinea("Mostrar al cliente:", "quote-apartado__modo");
    const agrupadoSelect = document.createElement("select");
    agrupadoSelect.className = "input";
    [["desglosado", "Desglosado"], ["agrupado", "Agrupado"]].forEach(function (par) {
      const o = document.createElement("option");
      o.value = par[0];
      o.textContent = par[1];
      agrupadoSelect.appendChild(o);
    });
    // Sin la clave, desglosado (SCRUM-1807d): las cabeceras de antes no se reinterpretan.
    agrupadoSelect.value = initial && initial.agrupado === true ? "agrupado" : "desglosado";
    modoTd.appendChild(agrupadoSelect);

    // La columna de IVA: vacía en desglosado (el hueco se conserva, como el de la ficha «de
    // siempre» de SCRUM-915h, para que las columnas cuadren entre filas).
    const ivaTd = document.createElement("div");
    ivaTd.className = "quote-apartado__iva";

    const totalTd = document.createElement("div");
    totalTd.className = "quote-line__total";
    const totalWrap = campoLinea("Total del apartado", "quote-line__totalwrap");
    totalWrap.appendChild(totalTd);

    // Nombre propio: los guards de SCRUM-632 buscan por texto la línea que cuelga la descripción de
    // la LÍNEA en su hoja de ajustes, y un homónimo aquí arriba la taparía.
    const descApartadoTd = campoLinea("Descripción", "quote-line__descripcion quote-apartado__desc");
    const descInput = document.createElement("textarea");
    descInput.rows = 2;
    descInput.className = "input";
    descInput.value = initial && typeof initial.description === "string" ? initial.description : "";
    descApartadoTd.appendChild(descInput);

    const actionsTd = document.createElement("div");
    actionsTd.className = "quote-line__actions";
    // El asa de arrastre de la línea, igual (FRONT1-4): la cabecera se arrastra como cualquier fila,
    // y con ella su columna de acciones mide lo mismo que la de una línea (las columnas cuadran).
    const dragHandle = document.createElement("span");
    dragHandle.className = "quote-drag-handle";
    dragHandle.textContent = "⠿";
    dragHandle.title = "Arrastra para reordenar";
    dragHandle.draggable = true;
    dragHandle.addEventListener("dragstart", function (e) {
      draggedTr = tr;
      tr.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
    });
    dragHandle.addEventListener("dragend", function () {
      tr.classList.remove("dragging");
      draggedTr = null;
      syncLinesOrder();
      recalcTotals();
      renderPreview();
      scheduleDraftSave();
    });
    actionsTd.appendChild(dragHandle);
    const subirBtn = document.createElement("button");
    subirBtn.type = "button";
    subirBtn.textContent = "↑  Subir";
    const bajarBtn = document.createElement("button");
    bajarBtn.type = "button";
    bajarBtn.textContent = "↓  Bajar";
    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    // El de la línea, tal cual: la cabecera es una fila más de la lista, y un «Eliminar» suelto
    // sería un texto nuevo sin firmar.
    removeBtn.textContent = "🗑️  Eliminar línea";
    const menuBtn =
      typeof overflowMenu === "function"
        ? overflowMenu([subirBtn, bajarBtn, removeBtn], { label: "Acciones de la línea" })
        : null;
    if (menuBtn) actionsTd.appendChild(menuBtn);
    else { actionsTd.appendChild(subirBtn); actionsTd.appendChild(bajarBtn); actionsTd.appendChild(removeBtn); }

    tr.appendChild(conceptTd);
    tr.appendChild(modoTd);
    tr.appendChild(ivaTd);
    tr.appendChild(totalWrap);
    tr.appendChild(actionsTd);
    tr.appendChild(descApartadoTd);
    linesBody.appendChild(tr);

    const lineObj = {
      esApartado: true,
      row: tr,
      conceptInput,
      descInput,
      agrupadoSelect,
      ivaCell: ivaTd,
      totalCell: totalTd,
      subirBtn,
      bajarBtn,
      menuBtn: menuBtn || removeBtn,
    };
    lines.push(lineObj);

    subirBtn.addEventListener("click", function () { moverLinea(lineObj, -1); });
    bajarBtn.addEventListener("click", function () { moverLinea(lineObj, +1); });
    const onChange = function () { recalcTotals(); renderPreview(); scheduleDraftSave(); };
    conceptInput.addEventListener("input", onChange);
    descInput.addEventListener("input", onChange);
    agrupadoSelect.addEventListener("change", onChange);
    // Quitar la cabecera NO borra sus líneas: pasan al apartado de arriba (o a ninguno). Borrar
    // dinero escrito por quitar un título sería un efecto que nadie ha pedido.
    removeBtn.addEventListener("click", function () {
      linesBody.removeChild(tr);
      lines = lines.filter(function (l) { return l !== lineObj; });
      onChange();
    });

    recalcTotals();
    renderPreview();
    return lineObj;
  }

  function addLine(initial) {
    // SCRUM-1807e · una cabecera (borrador, «Duplicar», plantilla o IA) se monta COMO cabecera.
    // Antes entraba aquí como una línea más, con cantidad 1 y sin precio, y perdía la marca.
    if (initial && initial.apartado === true) return addApartado(initial);
    // SCRUM-139 F1: tarjeta, no `<tr>`. Se conservan EXACTAMENTE las mismas claves en `lineObj`
    // (conceptInput, qtyInput, priceInput, vatInput, totalCell) para que
    // todo lo que ya las consume —payload, borrador, recalcTotals, plantillas, IA, autocompletado—
    // siga funcionando sin tocarse. Lo que cambia es el DOM, no el contrato.
    const tr = document.createElement("div");
    tr.className = "quote-line";
    tr.setAttribute("role", "listitem");

    const conceptTd = campoLinea("Concepto", "quote-line__concept");
    const conceptInput = document.createElement("input");
    conceptInput.type = "text";
    conceptInput.placeholder = "Concepto / servicio";
    conceptInput.value = initial && initial.concept ? initial.concept : "";
    conceptTd.appendChild(conceptInput);

    // PRO: este campo puede venir de un producto del catálogo
conceptInput.dataset.pfProductId = ""; // vacío = "manual"

   



    const qtyTd = campoLinea("Cantidad", "quote-line__qty");
    const qtyInput = document.createElement("input");
    qtyInput.type = "number";
    qtyInput.min = "0";
    qtyInput.step = "1";
    qtyInput.value = initial && initial.qty != null ? initial.qty : "1";
    qtyTd.appendChild(qtyInput);

    const priceTd = campoLinea("Precio", "quote-line__price");
    const priceInput = document.createElement("input");
    priceInput.type = "number";
    priceInput.min = "0";
    priceInput.step = "0.01";
    priceInput.value = initial && initial.price != null ? initial.price : "";
    priceTd.appendChild(priceInput);

    // SCRUM-669 (resto 4) · AQUÍ VIVÍA `priceHint`, el «Final: …» que avisaba de la diferencia
    // que creaba el margen de la línea. Se retira porque desde DOC-08 (SCRUM-598) el margen ya
    // no vive en la línea: sin margen no hay diferencia que avisar, y el hueco se quedaba
    // SIEMPRE vacío. Un elemento de interfaz que existe y nunca dice nada es una promesa
    // incumplida — el profesional aprende a no mirar ahí, y el día que algo tenga que decir
    // ya no lo lee.


    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🔴 SCRUM-598 (DOC-08) · AQUÍ VIVÍA EL «Margen %» DE LA LÍNEA, Y SE RETIRA.
    //
    // El margen es información DEL PROFESIONAL, no de su cliente, y estaba en el documento que
    // le enseña al cliente. Además el chip gris de la fila decía «IVA 21 %» y escondía dentro
    // DOS cosas —el IVA y el margen—: la etiqueta que el pro leía no describía lo que contenía.
    // Ahora el chip sólo contiene lo que dice.
    //
    // Decisión del fundador (24-ago-2026). El margen pasa a vivir SÓLO en el catálogo (CAT-01):
    // una línea escrita a mano se escribe con su precio final directo.
    //
    // ⛔ SUPLIDO se queda intacto (F8): no es este ticket.
    // ═══════════════════════════════════════════════════════════════════════════════════

    // ═══════════════════════════════════════════════════════════════════════════════════
    // SCRUM-594 (DOC-04) · «Dto. %» — EN EL HUECO QUE DEJÓ EL MARGEN, Y NO POR CASUALIDAD.
    //
    // Aquí vivía «Margen %» hasta SCRUM-598. Es el mismo sitio de la rejilla, el mismo helper
    // (`campoLinea`) y el mismo ancho, así que la tarjeta no cambia de forma: se ocupa un hueco
    // que ya estaba medido en móvil, en vez de añadir una columna nueva y pagar altura por fila.
    //
    // 🔴 Y ES UN CAMPO DISTINTO DEL QUE HABÍA, aunque comparta sitio: el margen era información
    // DEL PROFESIONAL colada en el papel del cliente —por eso se retiró—. Un descuento es lo
    // contrario: es exactamente lo que el cliente ha negociado y quiere ver escrito.
    //
    // VACÍO = SIN DESCUENTO, y no «0 %». La clave no viaja (`descuentoParaPayload`), así que una
    // línea sin tocar es idéntica a las de antes de este ticket. Sin eso, reeditar un
    // presupuesto viejo le metería un `dto: 0` a todas sus líneas.
    // ═══════════════════════════════════════════════════════════════════════════════════
    const dtoTd = campoLinea("Dto. %", "quote-line__dto");
    const dtoInput = document.createElement("input");
    dtoInput.type = "number";
    dtoInput.min = "0";
    dtoInput.max = "100";
    dtoInput.step = "1";
    dtoInput.inputMode = "numeric";
    // Ausente ⇒ vacío. Restaurar un borrador ANTERIOR a este campo no puede inventar un
    // descuento que nadie escribió (mismo criterio que `costeUnitario`, SCRUM-661).
    dtoInput.value = initial && initial.dto != null && initial.dto !== "" ? initial.dto : "";
    dtoTd.appendChild(dtoInput);

    // ═══════════════════════════════════════════════════════════════════════════════════
    // SCRUM-661 (②) · EL COSTE UNITARIO DE LA LÍNEA — VISIBLE Y EDITABLE.
    //
    // 🔴 NO SE ESCONDE, Y NO ES UNA PREFERENCIA: es CONT-01 ②, «nunca se esconde un campo que
    // tiene algo escrito — un dato invisible es un dato que nadie va a corregir y que sigue
    // viajando». Guardarlo en un `dataset` habría sido más barato y habría creado exactamente
    // eso: un número que viaja al servidor y que el profesional no puede ni ver ni arreglar.
    // Este fichero tuvo uno así —`pfBasePrice`— y acabó siendo estado muerto: se escribía en
    // cinco sitios y no lo leía nadie. SCRUM-669 lo retiró. No repitamos el patrón.
    //
    // EDITABLE, y ésa es la mitad que hace que la regla sirva. Visible-pero-bloqueado cumple
    // «se ve» y no cumple «alguien lo va a corregir»: una línea escrita a mano no podría llevar
    // coste nunca, y un coste mal capturado se quedaría mal para siempre.
    //
    // VACÍO = «NO SE SABE», y es distinto de 0. Por eso no lleva `value = "0"` ni placeholder con
    // un número: un placeholder con cifra se lee como un valor por defecto.
    //
    // ⚠️ EL COSTE NO LLEGA AL PDF DEL CLIENTE. Es información del PROFESIONAL, y lo vigila
    // `tests/scrum661-el-coste-no-llega-al-papel.test.mjs` leyendo el papel de verdad.
    //
    // 🛑 MICROCOPY PENDIENTE (regla 30), y el marcador viaja DELANTE del texto igual que en
    // SUPLIDO: el rótulo «Coste» NO es inventado — es literalmente el que ya está aprobado y en
    // pantalla en el catálogo (`productsView.js`, en el alta y en la edición), reusado para el
    // mismo concepto. Aun así lo aprueba el asesor, y hasta entonces el nodo lo dice de sí mismo.
    // ═══════════════════════════════════════════════════════════════════════════════════
    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🔴 SCRUM-632 · LA DESCRIPCIÓN DE LA LÍNEA. NO es la del producto.
    //
    // Decisión del fundador (8-sep-2026): «la descripción del presupuesto/factura es DISTINTA a
    // la de producto: es algo que aparece en el doc, que se utiliza para poner el texto que
    // quiera el merchant». Son DOS datos, y hasta hoy el producto tenía uno solo — por eso se
    // borraba al teclear el concepto: el código creía que sólo había una.
    //
    // El dato vive AQUÍ, en un campo propio de la línea, y NO en `dataset.pfProductDescription`
    // del input del concepto. Ése era el defecto entero: colgada del concepto, cualquier cosa
    // que invalidara «este producto» se la llevaba por delante. Ahora el `dataset` es sólo el
    // valor que PROPONE el catálogo al elegir; lo que manda es lo que hay en este campo.
    //
    // SCRUM-915k · EL RÓTULO YA ESTÁ FIRMADO. Nació con marcador (regla 30) —`MARCA_DESC_LINEA`, una
    // sola constante para que la firma lo apagara de golpe— y el comentario 15868 de SCRUM-915 lo
    // firmó: «Descripción». Se van la constante, el marcador y el atributo `data-microcopy`, que
    // decía «pendiente del fundador» de un texto que ya no lo está.
    // ═══════════════════════════════════════════════════════════════════════════════════
    const descTd = campoLinea("Descripción", "quote-line__descripcion");
    const descInput = document.createElement("textarea");
    descInput.rows = 2;
    descInput.className = "input";
    // Ausente ⇒ vacío: restaurar un borrador ANTERIOR a este campo no puede inventar una
    // descripción que nadie escribió (mismo criterio que `costeUnitario`, SCRUM-661).
    descInput.value =
      initial && initial.description != null && initial.description !== ""
        ? initial.description
        : "";
    descTd.appendChild(descInput);

    // 🔴 SCRUM-597 (DOC-07 · P-DOC-3) · ESTA COLUMNA NO ES PARA TODOS.
    //
    //   «Coste y margen los ven el PROPIETARIO y los ADMINS. Los técnicos NO.»
    //
    // Aquí estaba la fuga más directa que había: el coste, EN LA MISMA FILA que el precio. No
    // hacía falta deducir ningún margen — se leía restando dos casillas contiguas.
    //
    // El servidor ya no le manda `costeUnitario` a un técnico (`core/visibilidadEconomica.ts`),
    // así que el campo le saldría siempre vacío; retirarlo es lo que evita dejar una casilla
    // muerta con su rótulo (norma de SCRUM-89). `costeInput` sigue existiendo como nodo suelto
    // —NO se añade a la fila— para que `attachProductAutocomplete` y el guardado de borrador
    // sigan funcionando sin un solo `if` repartido por el fichero.
    // ═══════════════════════════════════════════════════════════════════════════════════
    const veEconomia = !window.veoEconomia || window.veoEconomia();
    const costeTd = campoLinea("Coste", "quote-line__coste");
    costeTd.dataset.microcopy = "PENDIENTE_FUNDADOR";
    const costeInput = document.createElement("input");
    costeInput.type = "number";
    costeInput.min = "0";
    costeInput.step = "0.01";
    // Se acepta `costeUnitario` (como viaja y como se guarda en el borrador). Ausente ⇒ vacío:
    // restaurar un borrador ANTERIOR a este campo no puede inventar un coste que nadie escribió.
    costeInput.value =
      initial && initial.costeUnitario != null && initial.costeUnitario !== ""
        ? initial.costeUnitario
        : "";
    costeTd.appendChild(costeInput);

    const vatTd = campoLinea("IVA %", "quote-line__vat");
    // ═══════════════════════════════════════════════════════════════════════════════════
    // SCRUM-611 (DOC-16) · EL TIPO SE ELIGE, NO SE TECLEA.
    //
    // CAT-01 sacó el IVA del producto, así que el tipo se fija AQUÍ. Y el 10 % es habitual en
    // obras de renovación en vivienda: teclearlo cada vez es fricción en la pantalla que el
    // máster quiere resolver en 30 segundos.
    //
    // 🔴 EL SELECTOR NO ES CERRADO, Y ESO ES LO QUE HACE QUE NO CAMBIE NADA. Le llegan valores
    // que NO son españoles —`locale.defaultVat` estampa 16, 18 y 19 en el catálogo por gremio,
    // y el «IVA por defecto» del documento es un campo libre—. Los cuatro tipos van siempre, y
    // el de la línea TAMBIÉN si no es ninguno de ellos: nada se ajusta al vecino más cercano.
    // La lista vive en `tiposDeIva.js`, en UN SOLO SITIO, para el día del IGIC (SCRUM-646).
    //
    // El rótulo NO cambia: «IVA %» ya estaba aprobado. No hay microcopy nueva que marcar.
    // ═══════════════════════════════════════════════════════════════════════════════════
    const vatInput = window.tiposDeIva.montar(null);
    attachProductAutocomplete({ conceptInput, priceInput, vatInput, costeInput, descInput });
    // SCRUM-132: el IVA llega en DOS unidades según de dónde venga la línea, y antes solo se
    // leía una — por eso el "IVA por defecto" PISABA el IVA real de plantillas y de la IA:
    //   · `vat`  = PORCENTAJE (21)   → borrador de localStorage, autocompletado de producto
    //   · `tax`  = FRACCIÓN (0.21)   → plantillas y líneas sugeridas por la IA (contrato del back)
    // Convierte el RECEPTOR, no cada llamador: así las tres rutas de carga quedan bien sin
    // tocar sus call-sites (que además son zona de SCRUM-134).
    // El general SIEMBRA, nunca PISA: solo se aplica si la línea no trae IVA propio.
    if (initial && initial.vat != null) {
      window.tiposDeIva.ponerValor(vatInput, initial.vat);
    } else if (initial && initial.tax != null) {
      // `tax: 0` es un tipo LEGÍTIMO (0 %, SCRUM-65), no "sin especificar" → no cae al default.
      window.tiposDeIva.ponerValor(vatInput, fractionToPercent(initial.tax));
    } else {
      const def = fieldVatDefault.input.value || "21";
      window.tiposDeIva.ponerValor(vatInput, def);
    }
    vatTd.appendChild(vatInput);
    // SCRUM-1804 · al elegir el 10 %, el aviso firmado debajo (texto de COPY_IVA_10; ver tiposDeIva.js).
    window.tiposDeIva.conectarAvisoIvaAlDiez(vatInput, vatTd);
    // SCRUM-1804c · en un PRESUPUESTO de un negocio de España, debajo se dice que el cliente también lo verá.
    window.tiposDeIva.conectarFraseDelCliente(vatInput, () => !esDocumentoSuelto && window.tiposDeIva.negocioDeEspana(currentMerchant));

    /**
     * SCRUM-500 · LA CASILLA «SUPLIDO», con su aviso.
     *
     * Va en la hoja de ajustes, pegada al IVA, porque lo que hace es JUSTO ESO: quitarle el IVA a
     * la línea. Arriba, en la fila, quedaría separada del número que cambia.
     *
     * 🔴 EL AVISO NO ES DECORACIÓN. La frontera entre un suplido y un material propio es invisible
     * desde aquí y equivocarse no da ningún síntoma: la factura sale igual de bonita. El texto
     * tiene que estar en el momento exacto de marcar, no en una ayuda que nadie abre. Microcopy
     * PENDIENTE de aprobación (regla 30): el marcador viaja DELANTE del texto.
     */
    const suplidoTd = document.createElement("div");
    suplidoTd.className = "field inline-checkbox quote-line__suplido";
    const suplidoLabel = document.createElement("label");
    const suplidoCheck = document.createElement("input");
    suplidoCheck.type = "checkbox";
    suplidoCheck.checked = !!(initial && initial.suplido === true);
    suplidoLabel.appendChild(suplidoCheck);
    suplidoLabel.appendChild(document.createTextNode(" " + ROTULO_SUPLIDO));
    suplidoTd.appendChild(suplidoLabel);
    const suplidoAviso = document.createElement("p");
    suplidoAviso.className = "quote-line__suplido-aviso";
    suplidoAviso.textContent = AVISO_SUPLIDO;
    suplidoTd.appendChild(suplidoAviso);

    /**
     * Marcada = 0 % y el input de IVA bloqueado. Al desmarcar se DEVUELVE el IVA que había, no se
     * inventa uno: quien marcó por error recupera su línea tal cual estaba, y el general del
     * merchant no tiene por qué ser el de esa línea (podía venir de una plantilla o de la IA).
     *
     * ⚠️ Esto es la INTERFAZ. Que el IVA acabe en 0 lo garantiza `lineaParaPayload`, que se aplica
     * a toda línea marcada venga de donde venga — de un borrador restaurado, de una plantilla o de
     * la IA, que no pasan por este `change`.
     */
    function aplicarSuplido() {
      if (suplidoCheck.checked) {
        if (!vatInput.disabled) vatInput.dataset.pfVatAntes = vatInput.value;
        window.tiposDeIva.ponerValor(vatInput, 0);
        vatInput.disabled = true;
      } else if (vatInput.disabled) {
        vatInput.disabled = false;
        if (vatInput.dataset.pfVatAntes != null) window.tiposDeIva.ponerValor(vatInput, vatInput.dataset.pfVatAntes);
      }
    }
    if (suplidoCheck.checked) aplicarSuplido();

    // Total de la línea: Regla del Importe (DESIGN.md) — Tinta, ≥700, tabular. Con su etiqueta,
    // porque sin cabecera de tabla una cifra suelta no dice qué es.
    const totalTd = document.createElement("div");
    totalTd.className = "quote-line__total";
    totalTd.textContent = "0.00";
    const totalWrap = campoLinea("Total", "quote-line__totalwrap");
    const totalLabel = totalWrap.firstChild; // SCRUM-2033: lo escribe `recalcTotals`, con la cuota delante
    totalWrap.appendChild(totalTd);

    const actionsTd = document.createElement("div");
    actionsTd.className = "quote-line__actions";

    // Handle de arrastre para reordenar (FRONT1-4)
    const dragHandle = document.createElement("span");
    dragHandle.className = "quote-drag-handle";
    dragHandle.textContent = "⠿";
    dragHandle.title = "Arrastra para reordenar";
    dragHandle.draggable = true;
    dragHandle.addEventListener("dragstart", function (e) {
      draggedTr = tr;
      tr.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
    });
    dragHandle.addEventListener("dragend", function () {
      tr.classList.remove("dragging");
      draggedTr = null;
      syncLinesOrder();
      recalcTotals();
      renderPreview();
      scheduleDraftSave();
    });
    actionsTd.appendChild(dragHandle);

    /**
     * SCRUM-139 F5 · LAS ACCIONES DE LA LÍNEA, AL MENÚ DE AB3.
     *
     * La premisa original de la fase era "la línea tiene demasiados botones", y no era cierta:
     * tenía DOS (arrastrar y borrar). Lo que sí era cierto es que uno de los dos NO FUNCIONA
     * en móvil —el arrastre HTML5 no se dispara con el dedo— y que la tira de acciones costaba
     * ~45 px por línea a lo ancho para un único botón útil.
     *
     * Con Subir / Bajar / Eliminar son TRES acciones secundarias, que es justo el caso que AB3
     * describe para `overflowMenu` (1 primaria visible + el resto agrupadas). Y de paso el
     * móvil gana un reordenado que hoy no tiene.
     */
    const subirBtn = document.createElement("button");
    subirBtn.type = "button";
    subirBtn.textContent = "↑  Subir";
    subirBtn.addEventListener("click", function () { moverLinea(lineObj, -1); });

    const bajarBtn = document.createElement("button");
    bajarBtn.type = "button";
    bajarBtn.textContent = "↓  Bajar";
    bajarBtn.addEventListener("click", function () { moverLinea(lineObj, +1); });

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.title = "Eliminar línea";
    removeBtn.textContent = "🗑️  Eliminar línea";

    // El menú es el helper compartido de AB3 (teclado, foco, cierre, hoja inferior en ≤640 px).
    // Si no estuviera cargado, las acciones se quedan visibles sueltas: perder el menú no puede
    // costar la posibilidad de borrar una línea.
    // 🔴 SCRUM-915h · «Ajustes» ENTRA EN EL MENÚ, el primero (v3: «Ajustes, Subir, Bajar, Eliminar
    // línea»), porque la ficha de la fila ya sólo aparece cuando la línea NO va con lo de siempre
    // (ver `recalcTotals`). Sin este ítem, una línea normal no tendría por dónde abrir su hoja.
    // Texto firmado en el comentario 15868. En el DOCUMENTO SUELTO NO entra: su hoja tiene un solo
    // campo («IVA %») y el literal prometería descuento y descripción, que ahí no existen; allí la
    // ficha se queda siempre a la vista, como hoy, y es el único control del IVA de la línea.
    // `null` en el suelto: `overflowMenu` descarta los huecos (`filter(Boolean)`), así que el menú es
    // UNA llamada con la misma lista en los dos modos.
    let ajustesItem = null;
    if (!esDocumentoSuelto) {
      ajustesItem = document.createElement("button");
      ajustesItem.type = "button";
      ajustesItem.textContent = "Ajustes (IVA, descuento, descripción…)";
      ajustesItem.addEventListener("click", function () { abrirHojaAjustes(lineObj); });
    }

    const menuBtn =
      typeof overflowMenu === "function"
        ? overflowMenu([ajustesItem, subirBtn, bajarBtn, removeBtn], { label: "Acciones de la línea" })
        : null;
    if (menuBtn) actionsTd.appendChild(menuBtn);
    else {
      if (ajustesItem) actionsTd.appendChild(ajustesItem);
      actionsTd.appendChild(subirBtn); actionsTd.appendChild(bajarBtn); actionsTd.appendChild(removeBtn);
    }

    /**
     * SCRUM-139 F4 · MARGEN E IVA A LA HOJA INFERIOR.
     *
     * De los cinco campos de una línea, dos NO se tocan casi nunca: el margen (casi siempre 0)
     * y el IVA (casi siempre el general del merchant, que ya se elige una vez arriba). Estaban
     * ocupando el mismo peso visual que el concepto y el precio, que son los que sí se
     * escriben en cada línea.
     *
     * Los inputs son LOS MISMOS de siempre —no hay copias ni espejos que sincronizar—: viven
     * en este contenedor y se MUEVEN a la hoja al abrirla y vuelven al cerrarla. Así
     * `lineObj.vatInput` sigue siendo exactamente el que ya
     * consumen el payload, el borrador, las plantillas, la IA y el autocompletado: cambia
     * dónde se ven, no qué son.
     */
    const ajustesCampos = document.createElement("div");
    ajustesCampos.className = "quote-ajustes-campos";
    // SCRUM-500: el suplido va PRIMERO. Es la decisión que manda sobre las otras dos —marcarlo
    // deja el IVA a 0 y bloqueado—, así que leerlo después de haber tocado el IVA sería leer el
    // orden al revés.
    // 🔴 SCRUM-600 (DOC-10) · EL SUPLIDO NO SE OFRECE EN EL DOCUMENTO SUELTO, Y ESTO EVITA UN
    // DEFECTO MEDIDO, no una funcionalidad. `validarFacturaSuelta` reconstruye la línea con
    // `{concept, qty, price, tax}` y DESCARTA la clave `suplido` en silencio (SCRUM-616 §4): el
    // `tax: 0` sobrevive y la MARCA no, así que un suplido quedaría guardado como una línea
    // normal al 0 % — indistinguible de una exención legítima. El documento dejaría de saber lo
    // que es, sin error, sin aviso y sin diferencia de importe.
    //
    // Ofrecer la casilla sabiendo eso sería peor que no tenerla. Se enciende el día que la
    // factura sepa guardar la marca, y ESO es camino de emisión (reglas 29/38) + posible cambio
    // de `prisma/schema.prisma`: es del fundador, se declara y se para.
    if (!esDocumentoSuelto) ajustesCampos.appendChild(suplidoTd);
    // SCRUM-598 · aqui iba el campo del margen. La hoja se queda con SUPLIDO y con el IVA:
    // no se reordena nada, solo desaparece el de en medio (regla 30, no se toca ningun rotulo).
    ajustesCampos.appendChild(vatTd);
    // SCRUM-661 (②) · el COSTE va DETRAS del IVA, al final. No se pone donde estaba el margen
    // (SCRUM-598) a proposito: ese hueco se lee como «ha vuelto el margen», y el coste es otra
    // cosa —el margen era una conclusion que salia en el papel del cliente; el coste es un HECHO
    // del profesional que NO sale—. Anadir al final no reordena nada de lo que ya habia.
    // 🔴 DOS MOTIVOS INDEPENDIENTES PARA NO PINTAR EL COSTE, y se conservan LOS DOS. Elegir uno
    // en el merge habría reabierto en silencio lo que el otro cerró.
    //
    // · SCRUM-600: en un DOCUMENTO SUELTO el emisor descarta `costeUnitario` (SCRUM-616), y la
    //   pérdida es silenciosa porque el coste no sale en el papel y nadie lo echa de menos.
    // · SCRUM-597 (P-DOC-3): quien no ve economía no ve el coste. El servidor ya no se lo manda,
    //   así que pintarlo dejaría una casilla muerta con su rótulo (norma de SCRUM-89).
    //
    // El nodo se construye igual en los dos casos —lo usan el autocompletado y el borrador—; lo
    // que no ocurre es que se PINTE.
    if (veEconomia && !esDocumentoSuelto) ajustesCampos.appendChild(costeTd);
    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🔴 SCRUM-632 · LA DESCRIPCIÓN TAMPOCO SE PINTA EN DOCUMENTO SUELTO, y no es simetría:
    // es la regla de este fichero, y se comprobó EJECUTANDO antes de decidirlo.
    //
    //   «Un control aparece en modo documento suelto SI Y SÓLO SI SU DATO SOBREVIVE AL EMISOR.»
    //
    // Los dos hechos, medidos el 8-sep-2026 y no leídos:
    //
    //   ① `cuerpoDelDocumentoSuelto(cliente, filas)` se EJECUTÓ con una línea que llevaba
    //      descripción, y el cuerpo salió con `{concept, qty, price, tax}` y nada más. La
    //      descripción NO viaja: ni como clave, ni pegada al concepto.
    //   ② La casilla «Incluir descripción en el PDF» cuelga de `blockDelivery`, y `blockDelivery`
    //      sólo se añade a la tarjeta `if (!esDocumentoSuelto)`. En este modo no está en el DOM:
    //      ni se ve ni se puede marcar.
    //
    // O sea que aquí el campo sería exactamente lo que este fichero enumera tres veces como
    // defecto: un control que el profesional rellena y que no llega a ningún sitio. Fuera.
    //
    // ⚠️ El nodo se sigue CONSTRUYENDO —lo leen el autocompletado y el borrador—; lo que no
    // ocurre es que se pinte. Mismo trato que el coste, y por el mismo motivo.
    //
    // Y cuando SÍ se pinta, va en la hoja de ajustes —con el coste y el descuento— y no en la
    // fila principal: es texto largo y allí costaría alto por línea, que es la medición por la
    // que SCRUM-594 rechazó meter «Dto. %» en la tarjeta (+77 px POR FILA).
    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🔴 SCRUM-1805 ① (1787k, GO SCRUM-1787 c.22338 ①) · YA SÍ: `validarFacturaSuelta` deja pasar
    // `description` y `cuerpoDelDocumentoSuelto` la manda, así que el corte de arriba deja de tener
    // motivo y la descripción se pinta en los dos modos (`scrum632` lo ejecuta). La regla no cambia:
    // cambió lo que el emisor guarda.
    ajustesCampos.appendChild(descTd);
    // 🔴 SCRUM-594 · «Dto. %» VA EN LA HOJA, Y LO DECIDIÓ LA MEDICIÓN, NO EL GUSTO.
    //
    // Se montó primero en la TARJETA, junto al precio, que es lo natural: se descuenta sobre el
    // precio. Medido en navegador a 390 px con el CSS real: **+77 px POR FILA**. Ese número no
    // es nuevo — es EXACTAMENTE el que SCRUM-139 F4 midió y RECHAZÓ para meter margen e IVA en
    // columnas: «+770 px en un presupuesto de 10 líneas: dos pantallas más de scroll en obra».
    // Reintroducirlo por otra puerta habría deshecho aquel ticket sin decirlo.
    //
    // Aquí cuesta 0 px por fila, y no queda escondido: el chip de ajustes DICE lo que lleva
    // dentro (F4), así que un descuento escrito se lee sin abrir la hoja. Eso es lo que cumple
    // CONT-01 ② —un dato que nadie ve es un dato que nadie corrige— sin pagar el scroll.
    // SCRUM-600 · y el descuento de línea, por lo mismo: `dto` no viaja más allá del validador.
    // Un descuento que el profesional teclea y el documento no recoge cambiaría el importe que
    // él espera por otro, que es la peor forma de perder un dato.
    // SCRUM-1805 ① (1787k) · desde 1787k el validador de la suelta acepta `dto` y lo aplica al precio
    // (`lineasParaFacturar`, el mismo del camino desde presupuesto): el dato sobrevive, se pinta.
    ajustesCampos.appendChild(dtoTd);

    const ajustesBtn = document.createElement("button");
    ajustesBtn.type = "button";
    ajustesBtn.className = "btn-ghost quote-line__ajustes";
    ajustesBtn.title = "Ajustes de la línea (margen e IVA)";
    ajustesBtn.setAttribute("aria-haspopup", "dialog");
    ajustesBtn.textContent = "IVA 21 %";   // lo mantiene al día recalcTotals

    tr.appendChild(conceptTd);
    tr.appendChild(qtyTd);
    tr.appendChild(priceTd);
    tr.appendChild(ajustesBtn);
    tr.appendChild(totalWrap);
    tr.appendChild(actionsTd);

    linesBody.appendChild(tr);

    const lineObj = {
      row: tr,
      conceptInput,
      qtyInput,
      priceInput,
      vatInput,
      // SCRUM-661 (②) — el coste unitario congelado de ESTA línea. Lo leen el payload y el
      // borrador, igual que `suplidoCheck`. Es el MISMO input que se ve en la hoja de ajustes:
      // no hay copia ni espejo que sincronizar (F4 de SCRUM-139).
      costeInput,
      descInput, // SCRUM-632: la descripción de la línea, editable y propia
      // SCRUM-594 (DOC-04) — el descuento de ESTA línea, en %. Lo leen `recalcTotals`, el
      // payload y el borrador, igual que `costeInput`.
      dtoInput,
      totalCell: totalTd,
      totalLabel,
            // SCRUM-139 F4 — dónde viven margen e IVA y quién abre su hoja. Las claves de arriba
      // NO cambia: `vatInput` sigue siendo el mismo elemento.
      ajustesCampos,
      ajustesBtn,
      // SCRUM-500 — la casilla de suplido de esta línea. La leen el payload y el borrador.
      suplidoCheck,
      // SCRUM-139 F5 — el menú de acciones y sus dos ítems de orden (se habilitan/deshabilitan
      // según la posición de la línea, no se ocultan: criterio de SCRUM-89).
      menuBtn: menuBtn || removeBtn,
      subirBtn,
      bajarBtn,
      // SCRUM-1898b (c) · el gasto del trabajo que esta línea VALORA, o `null`. No es un campo que el
      // profesional edite: es la referencia que el servidor busca para decir «✓ en el presupuesto {N}»
      // (contrato de S1). Solo entero positivo; cualquier otra cosa se lee como «no viene de un gasto».
      gastoId: initial && ((typeof initial.gastoId === 'number' && Number.isInteger(initial.gastoId))
        || (typeof initial.gastoId === 'string' && /^\d+$/.test(initial.gastoId)))
        && Number(initial.gastoId) > 0 ? Number(initial.gastoId) : null,

    };

    ajustesBtn.addEventListener("click", function () {
      abrirHojaAjustes(lineObj);
    });
    
    lines.push(lineObj);

    // Exponer un helper en el input para saber si es la última línea
conceptInput._pfIsLastLine = () => lines[lines.length - 1] === lineObj;


    const onChange = function () {
      recalcTotals();
      renderPreview();
      scheduleDraftSave();
    };

    conceptInput.addEventListener("input", function () {
      // Si cambian el texto manualmente, invalidamos el producto elegido
      try {
        const storedName = (conceptInput.dataset.pfProductName || "").trim();
        const now = (conceptInput.value || "").trim();
        if (storedName && now !== storedName) {
          conceptInput.dataset.pfProductId = "";
          // 🔴 SCRUM-632 · el segundo de los dos sitios de defecto: por la misma razón que el de
          // arriba, soltar el producto NO borra la descripción de la línea.
          conceptInput.dataset.pfProductName = "";
        }
      } catch (_e) {}
    
      onChange();
    });
    
    qtyInput.addEventListener("input", onChange);
    // SCRUM-669 (resto 1) · aquí se REESCRIBÍA `dataset.pfBasePrice` al teclear el precio. Se
    // retira con el dato: nadie lo leía —CERO lecturas en todo el árbol, medido con dos
    // instrumentos independientes (texto y AST)— y un dato que se mantiene al día y nadie
    // consulta invita a que alguien lo lea dentro de seis meses creyendo que significa algo.
    priceInput.addEventListener("input", () => {
      onChange();
    });
    
    // SCRUM-611 · un `<select>` avisa por `change`; el `<input>` que había avisaba por `input`.
    // Se escuchan LOS DOS: hay código que dispara `input` a mano (el autocompletado de
    // producto), y quitarle ese oyente lo habría dejado sin recalcular sin que nada fallara.
    vatInput.addEventListener("input", onChange);
    vatInput.addEventListener("change", onChange);
    // SCRUM-888 (punto 2) · el dto de línea no tenía NINGÚN oyente: teclear un 15 % no movía ni el
    // total ni la vista previa hasta tocar otro campo. Mismo `onChange` que cantidad, precio e IVA.
    dtoInput.addEventListener("input", onChange);
    // SCRUM-1902 · el coste no mueve el total, pero sí el margen en vivo del dueño: sin este oyente,
    // teclear un coste dejaba el margen con la cifra de antes hasta tocar otro campo.
    costeInput.addEventListener("input", onChange);
    // SCRUM-500: marcar suplido cambia el IVA de la línea, así que recalcula como cualquier otro
    // campo. Sin esto, el total del pie se quedaría con el IVA de antes hasta el siguiente toque.
    suplidoCheck.addEventListener("change", function () {
      aplicarSuplido();
      onChange();
    });

    


    removeBtn.addEventListener("click", function () {
      // SCRUM-1807e · con cabeceras en la lista, la última línea que cobra se quita y en su lugar
      // nace un renglón en blanco al final (el cuadernillo): nunca queda una lista de sólo títulos.
      if (lines.length > 1 && lineasQueCobran().length === 1) {
        linesBody.removeChild(tr);
        lines = lines.filter(function (l) { return l !== lineObj; });
        addLine();
        return;
      }
      if (lines.length === 1) {
        // siempre al menos una línea
        conceptInput.value = "";
        qtyInput.value = "1";
        priceInput.value = "";
        window.tiposDeIva.ponerValor(vatInput, fieldVatDefault.input.value || "21");

        conceptInput.dataset.pfProductId = "";
        conceptInput.dataset.pfProductDescription = "";
        conceptInput.dataset.pfProductName = "";
        // SCRUM-632 · el TERCER sitio es LEGÍTIMO y se queda: aquí se vacía la línea ENTERA
        // —concepto, precio, IVA—, así que su descripción se va con ella. No es el defecto de
        // los otros dos: allí se borraba mientras el profesional escribía.
        if (descInput) descInput.value = "";

        recalcTotals();
        renderPreview();
        return;
      }
      linesBody.removeChild(tr);
      lines = lines.filter(function (l) {
        return l !== lineObj;
      });
      recalcTotals();
      renderPreview();
    });

    recalcTotals();
    renderPreview();
  }

  /**
   * SCRUM-139 F2 · EL CUADERNILLO.
   *
   * Antes se dibujaba UNA línea y un botón "+ Añadir". El problema no es de pulsaciones, es
   * psicológico (observación del fundador): un cuadernillo con líneas visibles TE DICE CUÁNTO
   * ESPACIO TIENES; una hoja en blanco con "+ Añadir" te obliga a decidir cuántas líneas
   * necesitas ANTES de saberlo. Varias líneas esperando son una invitación; un botón es un trámite.
   *
   * Este número es DELIBERADO y fácil de cambiar: son las líneas que se ven sin hacer scroll y
   * que sugieren "aquí caben varias cosas" sin parecer un formulario largo. El fundador acotó
   * 2-3; se elige 3 y se mide al cerrar la fase (si empuja el total demasiado abajo en móvil,
   * baja a 2 — es una línea de código).
   *
   * NO se dibuja al restaurar un BORRADOR: ahí el editor no está en blanco, y añadir vacías
   * encima de lo que el usuario ya escribió sería ruido, no invitación.
   */
  // 🔴 SCRUM-915h · BAJA DE 3 A 1, y es la v3 aprobada («UNA línea lista para escribir»), no un
  // ajuste de gusto. Con los pasos (915d) el paso Conceptos ya dice qué hacer en su frase guía y
  // «+ Añadir línea» va pegado debajo: tres renglones vacíos eran tres cosas más a la vista.
  const LINEAS_CUADERNILLO = 1;

  function dibujarCuadernillo() {
    for (let i = 0; i < LINEAS_CUADERNILLO; i++) addLine();
  }

  /**
   * ¿El editor sigue en blanco? (ninguna línea tiene concepto). Sustituye al viejo
   * "si hay UNA fila y está vacía": con el cuadernillo hay varias, y aquella comprobación
   * habría dejado las 3 vacías POR DELANTE de las líneas de la plantilla o de la IA.
   */
  function editorEnBlanco() {
    return lines.every((l) => !l.conceptInput.value.trim());
  }

  dibujarCuadernillo();

  // SCRUM-133: añadir + dejar el cursor DENTRO del concepto de la línea nueva, para poder
  // seguir tecleando sin tocar el ratón. `preventScroll` + `scrollIntoView({block:'nearest'})`:
  // el foco no da el salto brusco del scroll automático y, si la fila ya se ve, no se mueve
  // nada (sin animación → nada que gatear con prefers-reduced-motion).
  function addLineAndFocus() {
    addLine();
    const nueva = linesBody.lastElementChild;
    if (!nueva) return;
    const concepto = nueva.querySelector("input");
    if (!concepto) return;
    concepto.focus({ preventScroll: true });
    nueva.scrollIntoView({ block: "nearest" });
  }

  // SCRUM-794: aquí había también `addLineBtn.addEventListener(…)`, el del botón de arriba que se
  // ha borrado. El de abajo conserva EXACTAMENTE el mismo manejador, así que el comportamiento del
  // que queda no cambia ni una línea.
  addLineBtnBottom.addEventListener("click", addLineAndFocus);

  // SCRUM-1807e · la cabecera nace al FINAL de la lista, como una línea: las que se añadan después
  // son suyas. El foco va a su concepto, igual que «+ Añadir línea» (SCRUM-133).
  addApartadoBtn.addEventListener("click", function () {
    const cab = addApartado({});
    scheduleDraftSave();
    cab.conceptInput.focus({ preventScroll: true });
    cab.row.scrollIntoView({ block: "nearest" });
  });

  // Botón IA — añade las líneas sugeridas por Claude
  aiBtn.addEventListener("click", function () {
    if (typeof openAiSuggestModal === 'function') {
      openAiSuggestModal(function (suggestedLines, meta) {
        if (meta && meta.voiceUsed) quoteFormCreatedVia = 'voice'; // VZ-3
        // SCRUM-139 F2: se vacía si el editor está EN BLANCO (antes: "si hay una sola fila
        // vacía"). Con el cuadernillo hay 3 vacías, así que la comprobación vieja las habría
        // dejado por delante de las líneas que sugiere la IA.
        if (editorEnBlanco()) {
          linesBody.innerHTML = '';
          lines = [];
        }
        suggestedLines.forEach(function (l) { addLine(l); });
      });
    } else {
      setAlert('error', 'El asistente IA no está cargado. Recarga la página.');
    }
  });

  /**
   * SCRUM-915i · «LIMPIAR FORMULARIO» PIDE CONFIRMACIÓN, Y LO QUE PROMETE LA HOJA ES LO QUE HACE.
   *
   * Hasta aquí vaciaba sin preguntar, y vaciaba A MEDIAS: devolvía el cliente, la dirección, el IVA
   * por defecto, la condición de pago y las líneas, pero dejaba el IVA del presupuesto, la validez,
   * las formas de pago, los datos del cliente, «incluir descripción» y el descuento global
   * (inventario del PASO 0, fila «Limpiar formulario»). La hoja firmada (comentario 15868) dice «Se
   * quitan el cliente, las líneas y los cambios de este documento», y una lista escrita a mano de
   * campos que se devuelven se queda corta el día que alguien añade el siguiente — es lo que ya le
   * había pasado. Así que confirmar NO recorre campos: vuelve a pintar la pantalla desde cero, que
   * es exactamente abrirla nueva. «Tus plantillas y tus opciones de siempre no se tocan» también es
   * literal: las plantillas son del servidor y las opciones de siempre se vuelven a leer al pintar.
   *
   * Antes de pintar se borra el borrador y se CANCELA el autoguardado pendiente: sin lo segundo, el
   * temporizador de 700 ms de la pantalla vieja escribiría su foto en el borrador recién borrado, y
   * lo que se acaba de vaciar volvería al abrir la próxima vez.
   */
  function vaciarDocumento() {
    clearTimeout(draftSaveTimer);
    clearDraft();
    renderQuotesView(container, null, esDocumentoSuelto);
  }

  resetBtn.addEventListener("click", function () {
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    const hoja = document.createElement("div");
    hoja.className = "modal hoja-vaciar";
    hoja.setAttribute("role", "dialog");
    hoja.setAttribute("aria-modal", "true");
    hoja.appendChild(cabeceraModal({ titulo: "¿Vaciar este documento?", idCierre: "vaciar-close" }));
    const cuerpo = document.createElement("div");
    cuerpo.className = "modal-body";
    const frase = document.createElement("p");
    frase.className = "hoja-vaciar__frase";
    frase.textContent =
      "Se quitan el cliente, las líneas y los cambios de este documento. Tus plantillas y tus opciones de siempre no se tocan.";
    cuerpo.appendChild(frase);
    hoja.appendChild(cuerpo);
    const pie = document.createElement("div");
    pie.className = "modal-footer";
    const seguirBtn = document.createElement("button");
    seguirBtn.type = "button";
    seguirBtn.className = "btn btn-secondary";
    seguirBtn.textContent = "No, seguir";
    const vaciarBtn = document.createElement("button");
    vaciarBtn.type = "button";
    vaciarBtn.className = "btn btn-danger";
    vaciarBtn.textContent = "Limpiar formulario";
    pie.appendChild(seguirBtn);
    pie.appendChild(vaciarBtn);
    hoja.appendChild(pie);
    overlay.appendChild(hoja);
    document.body.appendChild(overlay);

    // Un acto irreversible no es nunca la acción principal: el foco va a «No, seguir».
    function cerrar() {
      document.removeEventListener("keydown", onEsc);
      overlay.remove();
    }
    function onEsc(e) { if (e.key === "Escape") cerrar(); }
    document.addEventListener("keydown", onEsc);
    const cierre = overlay.querySelector("#vaciar-close");
    if (cierre) cierre.addEventListener("click", cerrar);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) cerrar(); });
    seguirBtn.addEventListener("click", cerrar);
    vaciarBtn.addEventListener("click", function () { cerrar(); vaciarDocumento(); });
    try { seguirBtn.focus({ preventScroll: true }); } catch (_e) {}
  });

  /**
   * SCRUM-139 F6 · el ÚNICO camino de carga de una plantilla, compartido por las fichas rápidas
   * y por el modal de la lista completa. Antes vivía suelto dentro del `onclick` del modal; con
   * dos disparadores, duplicarlo era garantizar que uno de los dos se quedara atrás — y lo que
   * hay dentro no es cosmético: es la lectura CRUDA de `l.tax` de SCRUM-132 y el "vaciar solo
   * si está en blanco" de F2, dos correcciones que costaron su propio ticket.
   */
  function cargarPlantilla(tpl) {
    if (editorEnBlanco()) {
      linesBody.innerHTML = '';
      lines = [];
      // SCRUM-1188 · empezar CON la plantilla trae también su condición de cobro, como ya hace
      // el camino de «Usar» desde Plantillas (SCRUM-926, en `loadInitialData`). Añadirla a un
      // presupuesto empezado solo suma líneas: no cambia las condiciones que ya eligió.
      // Se pone ANTES de las líneas: `addLine` repinta la vista previa, que ya sale con ella.
      if (!esDocumentoSuelto && CONDICIONES_QUE_GUARDA_UNA_PLANTILLA.includes(tpl.paymentTerms)) {
        paymentSelect.value = tpl.paymentTerms;
      }
    }
    const templateLines = Array.isArray(tpl.lines) ? tpl.lines : [];
    templateLines.forEach(function (l) {
      // SCRUM-1807e · una cabecera de apartado entra COMO cabecera (`addLine` la despacha). En el
      // documento suelto no entra: allí no hay apartados, y como línea sería un renglón sin precio.
      if (l && l.apartado === true) { if (!esDocumentoSuelto) addLine(l); return; }
      // SCRUM-132: `l.tax` CRUDO, sin `|| 0`. El `|| 0` convertía "esta línea no trae IVA" en
      // "IVA 0 %", y desde SCRUM-65 el 0 % es un tipo legítimo (21/10/4/0).
      // SCRUM-930 · y su descripción y su «Dto. %», si la plantilla los trae. En el DOCUMENTO SUELTO
      // no: esos dos campos no se pintan allí porque el emisor los descarta (SCRUM-616), y un
      // descuento puesto en un campo que no se ve bajaría el importe de la vista previa sin que
      // el documento emitido lo recoja.
      // SCRUM-1805 ① (1787k) · en la factura también: los dos sobreviven ya al emisor.
      const descripcion = l.description;
      const dto = l.dto;
      addLine({ concept: l.concept, qty: l.qty, price: l.price, tax: l.tax, description: descripcion, dto: dto });
    });
    setAlert('success', `Plantilla "${tpl.name}" cargada — ${templateLines.length} líneas añadidas.`);
    return templateLines.length;
  }

  /**
   * SCRUM-139 F6 · pinta las fichas rápidas. Se llama UNA vez al abrir el editor.
   *
   * Reglas de cuántas y cuándo (para que las fichas y el botón de la cabecera no digan lo mismo):
   *   · sin plantillas  → sin fichas; el botón se queda, que es quien explica cómo crear una.
   *   · hasta 3         → fichas y NADA MÁS: el botón abriría un modal con esas mismas tres.
   *   · más de 3        → 3 fichas + el botón, ya como "ver las N".
   * SCRUM-1545d · una plantilla con opciones no tiene ficha: mientras haya una, el botón se queda.
   * Si la petición falla no se avisa de nada: es un atajo, no una función que el usuario haya
   * pedido; el camino del modal sigue entero y molestar con un error sería ruido.
   */
  function refrescarRotuloPlantillas() {
    if (!plantillasRotulo) return;
    plantillasRotulo.textContent = editorEnBlanco()
      ? 'Empieza con una plantilla'
      : 'Añadir una plantilla';
  }

  // SCRUM-1545d · las plantillas que este editor ofrece, las de opciones AL FINAL: a una factura suelta no van, y la que
  // el presupuesto rápido no sabe representar no se ofrece en ningún sitio (aquí solo se cargaría una opción).
  function plantillasQueSeOfrecen(todas) {
    const { trae, seOfrece } = window.plantillaConOpciones;
    const conOpciones = esDocumentoSuelto ? [] : todas.filter((tpl) => trae(tpl) && seOfrece(tpl));
    return todas.filter((tpl) => !trae(tpl)).concat(conOpciones);
  }

  async function pintarPlantillasRapidas() {
    let templates;
    try {
      templates = await apiRequest('/admin/templates');
    } catch (_e) {
      return;
    }
    if (!Array.isArray(templates) || templates.length === 0) return;

    templates = plantillasQueSeOfrecen(templates);
    if (templates.length === 0) { useTemplateBtn.hidden = true; return; } // abriría una lista vacía
    // SCRUM-1545d · las fichas rápidas AÑADEN líneas: una plantilla con opciones no puede ir aquí.
    const visibles = templates.slice(0, 3).filter((tpl) => !window.plantillaConOpciones.trae(tpl));
    if (visibles.length === 0) return;
    plantillasRapidas.innerHTML = '';

    // El rótulo dice la VERDAD en los dos estados. "Empieza con una plantilla" sobre un
    // presupuesto a medio escribir sería falso, y además esconde lo que de verdad pasa al
    // tocar la ficha con contenido delante: que las líneas se AÑADEN (semántica de F2).
    plantillasRotulo = document.createElement('span');
    plantillasRotulo.className = 'quote-plantillas__label';
    plantillasRapidas.appendChild(plantillasRotulo);
    refrescarRotuloPlantillas();

    visibles.forEach(function (tpl) {
      const n = Array.isArray(tpl.lines) ? tpl.lines.length : 0;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'quote-plantilla-chip';
      chip.title = `Añadir las ${n} líneas de "${tpl.name}"`;
      const nombre = document.createElement('span');
      nombre.className = 'quote-plantilla-chip__nombre';
      nombre.textContent = tpl.name;
      const meta = document.createElement('span');
      meta.className = 'quote-plantilla-chip__meta';
      meta.textContent = n + (n === 1 ? ' línea' : ' líneas');
      chip.appendChild(nombre);
      chip.appendChild(meta);
      chip.addEventListener('click', function () { cargarPlantilla(tpl); });
      plantillasRapidas.appendChild(chip);
    });

    plantillasRapidas.hidden = false;
    if (templates.length > visibles.length) useTemplateBtn.innerHTML = `📋 Ver las ${templates.length}`;
    else useTemplateBtn.hidden = true;
  }

  /**
   * SCRUM-162 · TUS CONCEPTOS MÁS USADOS — un toque, una línea con el concepto puesto.
   *
   * La lista la decide el BACKEND, y su contrato es lo importante: si no hay señal suficiente
   * devuelve `items: []`, y vacío aquí significa NO ENSEÑAR NADA. Este front no rellena el
   * hueco con "lo que haya" (los últimos, los primeros, el catálogo entero) — hacerlo sería
   * volver a lo que F6 se negó a construir: una lista arbitraria disfrazada de historial.
   *
   * El fallo de red también deja la fila oculta: es una ayuda, no un requisito del editor.
   */
  async function pintarConceptosFrecuentes() {
    let respuesta;
    try {
      respuesta = await apiRequest('/admin/products/frequent-concepts');
    } catch (_e) {
      return;
    }
    const items = respuesta && Array.isArray(respuesta.items) ? respuesta.items : [];
    if (items.length === 0) return;

    conceptosFrecuentes.innerHTML = '';
    const rotulo = document.createElement('span');
    rotulo.className = 'quote-plantillas__label';
    rotulo.textContent = 'Tus conceptos más usados';
    conceptosFrecuentes.appendChild(rotulo);

    items.forEach(function (item) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'quote-plantilla-chip quote-concepto-chip';
      // El "por qué está aquí" viaja con la ficha: el pro puede comprobar la afirmación en
      // vez de tener que creérsela. Es la diferencia entre un dato suyo y una sugerencia.
      chip.title = `Añadir una línea con "${item.concepto}" (en ${item.usos} presupuestos)`;
      const nombre = document.createElement('span');
      nombre.className = 'quote-plantilla-chip__nombre';
      nombre.textContent = item.concepto;
      const meta = document.createElement('span');
      meta.className = 'quote-plantilla-chip__meta';
      meta.textContent = `en ${item.usos} presupuestos`;
      chip.appendChild(nombre);
      chip.appendChild(meta);
      chip.addEventListener('click', function () { anadirLineaDesdeConcepto(item.concepto); });
      conceptosFrecuentes.appendChild(chip);
    });

    conceptosFrecuentes.hidden = false;
  }

  /**
   * Añade la línea con el concepto ya escrito y deja el foco en el PRECIO — que es lo único
   * que falta. Mandar el foco al concepto (como hace "+ Añadir línea") obligaría a saltar un
   * campo ya relleno con el pulgar, justo el trámite que la ficha viene a quitar.
   */
  function anadirLineaDesdeConcepto(concepto) {
    addLine({ concept: concepto });
    const nueva = linesBody.lastElementChild;
    if (!nueva) return;
    const precio = nueva.querySelector('.quote-line__price input');
    if (precio) precio.focus({ preventScroll: true });
    nueva.scrollIntoView({ block: 'nearest' });
  }

  pintarPlantillasRapidas();
  pintarConceptosFrecuentes();

  // ── Botón "📋 Usar plantilla" ────────────────────────────────────────────
  useTemplateBtn.addEventListener("click", async function () {
    let templates;
    try {
      templates = await apiRequest('/admin/templates');
    } catch {
      setAlert('error', 'No se pudieron cargar las plantillas.');
      return;
    }

    if (!templates || templates.length === 0) {
      setAlert('error', 'Aún no tienes plantillas guardadas. Crea una con el botón "💾 Guardar como plantilla".');
      return;
    }

    templates = plantillasQueSeOfrecen(templates); // SCRUM-1545d
    if (templates.length === 0) { useTemplateBtn.hidden = true; return; }

    // Modal de selección
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal pq-modal-usar">
        <div class="modal-body">
          <p class="pq-entradilla">${esDocumentoSuelto ? window.rotulosDelDocumento.hojaUsarPlantilla() : 'Elige una plantilla para cargar sus líneas en el presupuesto actual.'}</p>
          <div class="pq-plantillas" id="tpl-list"></div>
        </div>
      </div>
    `;
    // SCRUM-446: la cabecera sale del constructor compartido.
    overlay.querySelector('.modal').prepend(cabeceraModal({ titulo: "📋 Usar plantilla", idCierre: "tpl-modal-close" }));
    document.body.appendChild(overlay);

    const closeOverlay = () => overlay.remove();
    overlay.querySelector('#tpl-modal-close').onclick = closeOverlay;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeOverlay(); });

    const tplList = overlay.querySelector('#tpl-list');
    templates.forEach(function (tpl) {
      const lineCount = Array.isArray(tpl.lines) ? tpl.lines.length : 0;
      const btn = document.createElement('button');
      btn.className = 'btn-secondary pq-plantilla';
      btn.style.cssText = 'width:100%;text-align:left;display:flex;justify-content:space-between;align-items:center;padding:12px 14px';
      btn.innerHTML = `
        <span>
          <strong class="pq-plantilla-nombre">${escTpl(tpl.name)}</strong>
          <span class="pq-plantilla-detalle">${window.plantillaConOpciones.trae(tpl) ? '3 opciones' : `${lineCount} línea${lineCount !== 1 ? 's' : ''}`} · ${escTpl(tpl.currency)}</span>
        </span>
        <span class="pq-plantilla-usar">Usar →</span>
      `;
      btn.onclick = function () {
        // SCRUM-139 F6: un ÚNICO camino de carga, el mismo que usan las fichas rápidas. Antes
        // esta lógica vivía suelta aquí dentro; con dos disparadores, duplicarla era garantizar
        // que uno de los dos se quedara sin la lectura cruda de `l.tax` (SCRUM-132) o sin el
        // "vaciar solo si está en blanco" (F2).
        // SCRUM-1545d · con opciones, al presupuesto rápido: aquí se perderían dos.
        if (window.plantillaConOpciones.usar(tpl)) { closeOverlay(); return; }
        cargarPlantilla(tpl);
        closeOverlay();
      };
      tplList.appendChild(btn);
    });
  });

  // ── Botón "💾 Guardar como plantilla" ────────────────────────────────────
  saveTemplateBtn.addEventListener("click", async function () {
    // Leer líneas válidas del formulario
    const templateLines = lines
      .map(function (line) {
        // SCRUM-1807e · la cabecera se guarda COMO cabecera (y `cargarPlantilla` la devuelve igual).
        // Sin pegar la descripción al concepto: eso es cosa del documento, no de la plantilla.
        if (line.esApartado) {
          return window.cabeceraParaPayload(line.conceptInput.value, line.descInput.value, false,
            line.agrupadoSelect.value === 'agrupado');
        }
        const concept = line.conceptInput.value.trim();
        const qty     = parseFloat(String(line.qtyInput.value   || '1').replace(',', '.'));
        const price   = parseFloat(String(line.priceInput.value || '0').replace(',', '.'));
        const vatPerc = parseFloat(String(line.vatInput.value   || '0').replace(',', '.'));
        if (!concept || !Number.isFinite(price) || price < 0) return null;
        // SCRUM-930 · la plantilla guarda también la DESCRIPCIÓN de la línea y su «Dto. %». Viajan
        // dentro de `lines`, que el servidor guarda sin mirar: no hace falta columna. Clave AUSENTE
        // si el campo está vacío (mismo criterio que el payload del presupuesto): una plantilla sin
        // descripción ni descuento sale byte a byte como antes.
        // El SUPLIDO no se guarda, y es decisión del ticket: es un gasto de UN cliente concreto. Una
        // línea marcada como suplido entra en la plantilla como línea normal con su IVA a 0.
        // El descuento GLOBAL tampoco: la plantilla no tiene columna (espera el ALTER de SCRUM-930).
        // En el documento suelto ninguno de los dos campos se pinta y aquí llegan vacíos.
        const description = ((line.descInput && line.descInput.value) || '').trim();
        return Object.assign(
          {
            concept,
            qty:   Number.isFinite(qty)   ? qty   : 1,
            price: price,
            tax:   Number.isFinite(vatPerc) ? vatPerc / 100 : 0,
          },
          description ? { description } : {},
          window.quoteDescuentos.descuentoParaPayload(line.dtoInput && line.dtoInput.value)
        );
      })
      .filter(Boolean);

    if (templateLines.length === 0) {
      setAlert('error', 'Añade al menos una línea con concepto y precio antes de guardar la plantilla.');
      return;
    }

    // Modal para pedir nombre
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal pq-modal-guardar">
        <div class="modal-body">
          <p class="pq-entradilla">${esDocumentoSuelto ? window.rotulosDelDocumento.hojaGuardarPlantilla() : 'Dale un nombre a esta plantilla para reutilizarla en futuros presupuestos.'}</p>
          <div class="alert" id="save-tpl-alert"></div>
          <div class="field">
            <label>Nombre de la plantilla</label>
            <input type="text" id="tpl-name-input" placeholder="Ej. Revisión caldera estándar" />
          </div>
          <p class="pq-cuenta">${templateLines.length} línea${templateLines.length !== 1 ? 's' : ''} se guardarán.</p>
          <button class="btn-primary pq-guardar" id="save-tpl-btn">Guardar plantilla</button>
        </div>
      </div>
    `;
    // SCRUM-446: la cabecera sale del constructor compartido.
    overlay.querySelector('.modal').prepend(cabeceraModal({ titulo: "💾 Guardar plantilla", idCierre: "save-tpl-close" }));
    document.body.appendChild(overlay);

    const closeOverlay = () => overlay.remove();
    overlay.querySelector('#save-tpl-close').onclick = closeOverlay;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeOverlay(); });

    const nameInput = overlay.querySelector('#tpl-name-input');
    const alertEl   = overlay.querySelector('#save-tpl-alert');
    const saveBtn   = overlay.querySelector('#save-tpl-btn');

    setTimeout(() => nameInput.focus(), 80);

    saveBtn.onclick = async function () {
      const escrito = nameInput.value.trim();
      if (!escrito) {
        alertEl.textContent = 'Escribe un nombre para la plantilla.';
        alertEl.className = 'alert error';
        return;
      }
      saveBtn.disabled = true;
      saveBtn.textContent = 'Guardando…';

      const currency = currentMerchant?.defaultCurrency || 'EUR';
      // SCRUM-1188 · la plantilla guarda también la condición de cobro, que al aplicarla ya se
      // restaura (SCRUM-926, más abajo). Solo las tres que caben en `payment_terms`: «CUSTOM» es
      // un marcador de front cuyos tramos viajan aparte (`customBillingPlan`) y la plantilla no
      // tiene dónde guardarlos, así que guardar «CUSTOM» sola dejaría una plantilla que afirma un
      // plan que no puede reproducir. En ese caso la plantilla sale sin condición.
      // En el documento suelto el bloque no se pinta y el select se queda en su valor de nacimiento
      // (`FULL_UPFRONT`), que es también lo que el editor pone cuando la plantilla no trae nada: se
      // manda igual para que las dos pantallas guarden la MISMA plantilla (lo fija `scrum600g`).
      const paymentTerms = CONDICIONES_QUE_GUARDA_UNA_PLANTILLA.includes(paymentSelect.value)
        ? paymentSelect.value
        : null;

      try {
        // SCRUM-1188e (parte C) · guardar con el nombre de una plantilla que YA tiene la SUSTITUYE,
        // previa pregunta, en vez de crear otra con el mismo nombre (el `POST` no mira duplicados).
        // Es la forma de cambiarle un precio a una plantilla: «Usar» → cambiar → guardar con su nombre.
        // La lista se pide AHORA, no se reutiliza la de las fichas rápidas, que es de cuando se montó
        // el editor. Si no se puede leer NO se guarda (cae al `catch`): «no pude mirar» no es «no hay
        // ninguna con ese nombre», y crear a ciegas es justo el duplicado que esto viene a quitar.
        const yaGuardadas = await apiRequest('/admin/templates');
        if (!Array.isArray(yaGuardadas)) throw new Error('lista_de_plantillas_ilegible');
        // Mismo nombre = igual sin contar mayúsculas ni espacios de los bordes. La lista viene de la
        // más reciente a la más antigua: si ya hay varias con ese nombre, se sustituye la más reciente.
        const mismoNombre = (a, b) => String(a || '').trim().toLocaleLowerCase('es') === String(b || '').trim().toLocaleLowerCase('es');
        const laQueYaTiene = yaGuardadas.find((tpl) => tpl && mismoNombre(tpl.name, escrito)) || null;
        // `name` es el nombre que va en los textos y, si se crea, en el `POST`: al sustituir es el
        // GUARDADO, que es el que ya conoce (el `PUT` no lo manda: «no lo cambies» es no mandar la
        // clave, SCRUM-1188c). El literal firmado de abajo sigue interpolando `name`, sin tocar.
        const name = laQueYaTiene ? laQueYaTiene.name : escrito;

        if (laQueYaTiene) {
          // Pregunta FIRMADA por el orquestador (SCRUM-1188, comentario 19400), letra por letra. Avisa
          // de que no se deshace porque es verdad: las líneas que tenía la plantilla se pierden.
          if (!window.confirm(`Ya tienes una plantilla llamada "${name}". ¿Quieres sustituirla? Esta acción no se puede deshacer.`)) {
            // Dice que no: la hoja sigue abierta con lo escrito, para que le cambie el nombre.
            saveBtn.disabled = false;
            saveBtn.textContent = 'Guardar plantilla';
            return;
          }
          // `paymentTerms` viaja SIEMPRE, también a `null`: desde SCRUM-1188c el `null` VACÍA el cobro
          // guardado. Sin eso, sustituir una plantilla 50/50 desde un plan personalizado dejaría el
          // 50/50 viejo debajo del aviso que dice «guardada sin el plan de cobro».
          await apiRequest(`/admin/templates/${laQueYaTiene.id}`, {
            method: 'PUT',
            // SCRUM-1545d · si la sustituida tenía opciones, se vacían (este editor no las tiene): si no, mandarían las viejas.
            body: JSON.stringify(Object.assign({ currency, lines: templateLines, paymentTerms }, laQueYaTiene.tiers ? { tiers: null } : {})),
          });
          // Las fichas rápidas guardan la plantilla TAL COMO ERA al montar el editor: sin esto, la
          // ficha de la recién sustituida seguiría cargando las líneas y los precios viejos. Se
          // quitan YA y se vuelven a pedir; si esa petición falla queda el botón de la lista, que
          // pide la suya cada vez que se abre.
          plantillasRapidas.hidden = true;
          plantillasRapidas.innerHTML = '';
          plantillasRotulo = null;
          useTemplateBtn.hidden = false;
          pintarPlantillasRapidas();
        } else {
          await apiRequest('/admin/templates', {
            method: 'POST',
            body: JSON.stringify({ name, currency, lines: templateLines, paymentTerms }),
          });
        }
        closeOverlay();
        // SCRUM-1188 · con «CUSTOM» la plantilla sale SIN condición (arriba): se dice, una vez, aquí.
        // Texto FIRMADO por el orquestador (SCRUM-1188, comentario 17332), letra por letra. SOLO con
        // «CUSTOM»: en las otras tres la condición sí se guarda y sale el éxito de siempre.
        // Al SUSTITUIR con «CUSTOM» sale este mismo aviso y no el de «actualizada»: lo que afirma
        // sigue siendo verdad (la plantilla queda guardada sin plan de cobro) y es lo que más importa.
        // Esa firma era para CREAR; el comentario 19400 la extiende a sustituir y firma el de
        // «actualizada» de la línea siguiente.
        if (paymentSelect.value === 'CUSTOM') setAlert('warning', `Plantilla "${name}" guardada sin el plan de cobro. Los tramos de un plan personalizado no se guardan en las plantillas: al usarla, elige el cobro en el presupuesto.`);
        else if (laQueYaTiene) setAlert('success', `Plantilla "${name}" actualizada.`);
        else setAlert('success', `Plantilla "${name}" guardada. Puedes usarla con el botón "📋 Usar plantilla".`);
      } catch {
        alertEl.textContent = 'Error al guardar la plantilla.';
        alertEl.className = 'alert error';
        saveBtn.disabled = false;
        saveBtn.textContent = 'Guardar plantilla';
      }
    };

    nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveBtn.click(); });
  });


  // ---------- CARGA INICIAL: MERCHANT + CLIENTES ----------
  async function loadInitialData() {
    try {
      setAlert(null, "Cargando datos…");

      // SCRUM-140: la plantilla es el ARGUMENTO de esta vista (ver la cabecera de
      // renderQuotesView). Sin sessionStorage no hay huérfana que descartar ni sello de
      // frescura que comprobar: si no llega plantilla, no hay plantilla. Se mantiene la
      // comprobación de que trae líneas — líneas = dinero, y una plantilla vacía no debe
      // vaciar el editor ni suprimir la restauración del borrador.
      var templatePending = false;
      if (template && Array.isArray(template.lines) && template.lines.length > 0) {
        templatePending = true;
        linesBody.innerHTML = '';
        lines = [];
        template.lines.forEach(function (l) { addLine(l); });
        // SCRUM-926 · LA COPIA NO ES SOLO LAS LÍNEAS. Hasta aquí una plantilla restauraba
        // `lines` y nada más, así que duplicar un presupuesto abría el editor a precio de tarifa
        // y con las condiciones de cobro por defecto. Se restaura con EL MISMO gesto que ya usa
        // el borrador (`loadDraft`), no con uno nuevo: el importe se pone y su campo se ABRE,
        // porque un descuento detrás de un botón cerrado es un descuento que nadie ve.
        if (template.discountGlobalAmount != null && String(template.discountGlobalAmount).trim() !== '') {
          descuentoGlobalInput.value = template.discountGlobalAmount;
          // SCRUM-1716b · E3 · lo guardado es un importe: se reabre en €.
          ponerUnidadDescuentoGlobal("eur");
          dtoGlobalCampo.hidden = false;
          dtoGlobalUnidad.hidden = false;
          dtoGlobalBtn.hidden = true;
        }
        // Las condiciones de pago: el editor NACE en `FULL_UPFRONT`, así que no restaurarlas no
        // dejaba el campo vacío —eso se ve— sino puesto en OTRA COSA, que no se ve. SCRUM-1219: `''` también.
        if (template.paymentTerms || (template.paymentTerms === '' && !esDocumentoSuelto)) paymentSelect.value = template.paymentTerms;
        ponerTramos(template); // SCRUM-1545f
        // SCRUM-1186 · y los dos textos del documento (cabecera y Observaciones), que «Duplicar»
        // copia desde SCRUM-1186. Una plantilla del catálogo no los trae y el campo queda vacío.
        ponerTextosDelDocumento(template);
        // SCRUM-1180 · y las cláusulas quitadas. Una plantilla del catálogo no las trae.
        ponerClausulasExcluidas(template.clausulasExcluidas);
        // SCRUM-1797 ② · y qué datos del cliente salen en el documento (el detalle los manda desde
        // 1797a). Una plantilla del catálogo no los trae y el editor se queda como nace: todo visible.
        ponerDocFields(template.docFields);
        // `tiers` y `currency` viajan en la plantilla y NO se restauran aquí, y está medido:
        // el editor no tiene tramos (esta vista no nombra `tiers` ni una vez) ni selector de
        // moneda (usa la del merchant). No se inventa un campo para meterlos.
        // SCRUM-1654 · aquí se pintaba un aviso de plantilla aplicada que NADIE vio nunca: el
        // vaciado del aviso al final de esta carga (el que quita el de carga en curso) lo borraba
        // a los ~110 ms, medido en yaqu.app. Se retiró porque no era visible; ese vaciado se queda.
      }

      const merchantPromise = getMerchantProfile();
      const customersPromise = getCustomers("");

      const res = await Promise.all([merchantPromise, customersPromise]);

      currentMerchant = res[0];
      // SCRUM-1804c · las líneas de una plantilla se pintan antes de saber de qué país es el negocio.
      lines.forEach((l) => { if (l.vatInput) window.tiposDeIva.refrescarAvisoIvaAlDiez(l.vatInput); });
      customersList = Array.isArray(res[1]) ? res[1] : [];
      // SCRUM-1180 · las casillas salen de las cláusulas del NEGOCIO; sin ellas no se pinta nada.
      pintarClausulas(currentMerchant && currentMerchant.clausulasPresupuesto);
      // SCRUM-633 · ya se sabe en qué calendario vive el negocio: la caducidad se recalcula.
      if (window.__refrescarCaducidadDelPresupuesto) window.__refrescarCaducidadDelPresupuesto();

      // Checkboxes de métodos HONESTOS: sólo las formas de pago que el negocio puede cobrar.
      // SCRUM-2025 · deciden `viasDeCobro` del servidor (Tarjeta sin Connect se quita; la
      // transferencia sin IBAN se desactiva con su motivo). Sin `viasDeCobro` —el perfil reducido
      // del técnico— se queda el criterio de antes. La regla, en `formasDePagoDisponibles.js`.
      try {
        if (window.formasDePagoDisponibles && pmChecks) {
          aplicarCasillasDePago(window.formasDePagoDisponibles.casillasPara(currentMerchant));
        }
      } catch (_e) {}

      // Info merchant en la cabecera
      var miText =
        (currentMerchant.name || currentMerchant.legalName || "Tu empresa") +
        " · ";
      if (currentMerchant.legalName) {
        miText += currentMerchant.legalName + " · ";
      }
      if (currentMerchant.taxId) {
        miText += "NIF " + currentMerchant.taxId + " · ";
      }
      if (currentMerchant.address) {
        miText += currentMerchant.address + " · ";
      }
      if (currentMerchant.whatsappPhone) {
        miText += "WhatsApp " + currentMerchant.whatsappPhone;
      }
      merchantInfo.textContent = miText.replace(/ · $/, "");

      // Rellenar select de clientes
      pintarOpcionesDeCliente();

      // Restaurar borrador autoguardado (si no venimos de una plantilla)
      let draftRestored = false;
      // SCRUM-1274 · desde un Trabajo NO se restaura el borrador guardado: traería otro cliente y
      // otras líneas a un presupuesto que es de ESTA obra.
      if (!templatePending && !trabajoDeOrigen) {
        const restored = loadDraft();
        if (restored) {
          draftRestored = true;
          if (typeof restored === "string") {
            fieldCustomer.select.value = restored;
            // SCRUM-915j · el `<select>` ya tiene al cliente del borrador; sus botones, todavía no.
            sincronizarBotonesDeCliente();
          }
          setAlert("info", '📝 Borrador restaurado. Sigue donde lo dejaste o pulsa "Limpiar formulario".');
        }
      }
      if (!draftRestored) setAlert(null, "");
      // SCRUM-1274 · el cliente del Trabajo, elegido como si se hubiera pulsado su botón.
      if (trabajoDeOrigen && trabajoDeOrigen.customerId
        && customersList.some(function (c) { return String(c.id) === trabajoDeOrigen.customerId; })) {
        elegirCliente(trabajoDeOrigen.customerId);
      }
      // SCRUM-586 (CONT-13): la lista de clientes acaba de llegar y el borrador ya ha puesto su
      // cliente, así que ÉSTE es el primer momento en que se puede saber si hay algo pactado. Sin
      // esta llamada, un borrador restaurado no propondría NADA hasta que el profesional volviera
      // a tocar el selector — y para entonces ya habría enviado el documento.
      refrescarPropuestaDeFormaDePago();
      renderPreview();
    } catch (err) {
      const motivo = mensajeParaPersona(err, "");
      setAlert("error", "Error cargando datos" + (motivo ? ": " + motivo : "."));
      merchantInfo.textContent = "Error cargando datos de empresa.";
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-915d · EL CONTROL DE LOS PASOS (ver la cabecera del esqueleto, junto a `blockClient`).
  //
  // Todo lo de aquí cambia CLASES, `hidden` de los propios cromos del paso y TEXTOS de resumen.
  // Ningún control del formulario se mueve ni se vuelve a crear: un paso cerrado sigue teniendo
  // sus campos en el DOM, así que el borrador, la vista previa y «Generar» los siguen leyendo.
  // ═══════════════════════════════════════════════════════════════════════════════════════

  /**
   * ¿Esta línea cuenta para «Generar»? Es la condición que el envío aplicaba línea a línea, sacada
   * aquí para que «Continuar» y «Generar» no puedan discrepar: una línea que Generar descarta no
   * abre el paso siguiente, y una que Generar acepta no lo frena.
   */
  function lineaValidaParaGenerar(line) {
    // SCRUM-1807e · una cabecera no es un concepto que cobre: no abre el paso siguiente.
    if (line.esApartado) return false;
    const concept = line.conceptInput.value.trim();
    const qty = parseFloat(String(line.qtyInput.value || "").replace(",", "."));
    const price = parseFloat(String(line.priceInput.value || "").replace(",", "."));
    const safeQty = Number.isFinite(qty) ? qty : 0;
    const safePrice = Number.isFinite(price) ? price : 0;
    return !(!concept || safeQty <= 0 || safePrice < 0);
  }

  const cuantasLineasValidas = function () { return lines.filter(lineaValidaParaGenerar).length; };
  const conceptosTexto = function (n) { return n + " " + (n === 1 ? "concepto" : "conceptos"); };
  /** «2026-10-18» → «18/10/2026»: el mismo día que eligió el profesional, sin pasar por `Date`. */
  // SCRUM-915e1 · DECLARACIÓN DE FUNCIÓN, no `const`, y el motivo es de alcance y no de estilo:
  // `renderPreview` vive 2.000 líneas más arriba y corre desde el primer pintado, mucho antes de
  // que esta línea se ejecute. Con `const` estaba en zona muerta y el pie del documento habría
  // reventado con «Cannot access before initialization»; declarada así se iza y hay UNA sola forma
  // de escribir una fecha en esta pantalla, que es lo que evita que el resumen de Condiciones y el
  // papel del cliente empiecen a decir la misma fecha de dos maneras.
  function fechaCorta(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    return m ? m[3] + "/" + m[2] + "/" + m[1] : "";
  }
  // Por `children` y no por `options[selectedIndex]`: es el mismo `<option>` en el navegador, y el
  // banco de vistas de la suite (SCRUM-451) monta el editor sin esas dos propiedades.
  const textoDeCobro = function () {
    const o = Array.prototype.find.call(paymentSelect.children || [], function (x) { return x.value === paymentSelect.value; });
    return o ? o.textContent : "";
  };

  const PASOS_DEL_EDITOR = [
    {
      bloques: [blockClient], resumen: pasoClienteResumen, cambiar: pasoClienteCambiar,
      seguir: pasoClienteSeguir, falta: pasoClienteFalta, atras: null,
      puede: function () { return !!clienteElegido(); },
      texto: function () { const c = clienteElegido(); return c ? c.name : ""; },
    },
    {
      bloques: [blockLines, blockTotals], resumen: pasoConceptosResumen, cambiar: pasoConceptosCambiar,
      seguir: pasoConceptosSeguir, falta: pasoConceptosFalta, atras: pasoConceptosAtras,
      puede: function () { return cuantasLineasValidas() > 0; },
      texto: function () { return conceptosTexto(cuantasLineasValidas()) + " · " + totalDelEditorTexto; },
    },
  ];
  if (!esDocumentoSuelto) {
    PASOS_DEL_EDITOR.push({
      bloques: [blockConditions, blockDelivery], resumen: pasoCondicionesResumen, cambiar: pasoCondicionesCambiar,
      seguir: pasoCondicionesSeguir, falta: pasoCondicionesFalta, atras: pasoCondicionesAtras,
      puede: function () { return paymentSelect.value !== "CUSTOM" || customStagesValid(); },
      texto: function () { return textoDeCobro() + " · válido hasta " + fechaCorta(validInput.value); },
    });
  }
  // SCRUM-1805 ① · el paso Condiciones de la FACTURA. Sin tramos nada lo frena. Su resumen cerrado es
  // el FIRMADO (SCRUM-1656, delegación c.21978, registro nº 13): «<formas elegidas> · vence el
  // <fecha corta>», y sin vencimiento sólo «<formas elegidas>».
  if (esDocumentoSuelto) {
    PASOS_DEL_EDITOR.push({
      bloques: [blockConditions], resumen: pasoCondicionesResumen, cambiar: pasoCondicionesCambiar,
      seguir: pasoCondicionesSeguir, falta: pasoCondicionesFalta, atras: pasoCondicionesAtras,
      puede: function () { return true; },
      texto: function () {
        return formasElegidasTexto() + (dueInput.value ? " · vence el " + fechaCorta(dueInput.value) : "");
      },
    });
  }
  PASOS_DEL_EDITOR.push({
    bloques: [blockActions], resumen: null, cambiar: pasoRevisarCambiar,
    seguir: null, falta: null, atras: pasoRevisarAtras,
    puede: function () { return true; },
    texto: function () { return ""; },
  });

  /** ¿Se pueden dar por buenos los `hasta` primeros pasos? */
  function puedeHasta(hasta) {
    for (let k = 0; k < hasta; k++) if (!PASOS_DEL_EDITOR[k].puede()) return false;
    return true;
  }

  const FILAS_DE_CONDICIONES = [
    { clave: "cobro", fila: filaCobro, detalle: filaCobroDetalle, boton: filaCobroBoton },
    { clave: "pagos", fila: filaPagos, detalle: filaPagosDetalle, boton: filaPagosBoton },
    { clave: "validez", fila: filaValidez, detalle: filaValidezDetalle, boton: filaValidezBoton },
    // La de Ajustes no tiene contenedor de detalle: es el bloque entero, y lo que se ve con la
    // fila cerrada lo decide la hoja de estilos (`.quote-ajustes`). SCRUM-915g: en el justificante
    // es la fila de SU último paso (`ajustesSuelto`), no la del presupuesto.
    {
      clave: "ajustes",
      fila: esDocumentoSuelto ? ajustesSuelto : blockDelivery,
      detalle: null,
      boton: esDocumentoSuelto ? ajustesSueltoBoton : filaAjustesBoton,
    },
  ];

  /** Las formas de pago marcadas, en texto (`💳 Tarjeta · 📲 Bizum`), o «—» si no hay ninguna. */
  function formasElegidasTexto() {
    const pagos = pmDefs.filter(function (d) { return pmChecks[d.key].checked; })
      .map(function (d) { return d.label; });
    return pagos.length ? pagos.join(" · ") : "—";
  }

  function pintarFilas() {
    FILAS_DE_CONDICIONES.forEach(function (f) {
      const abierta = filaAbierta === f.clave;
      if (f.detalle) f.detalle.hidden = !abierta;
      f.fila.classList.toggle("is-desplegado", abierta);
      f.fila.classList.toggle("is-plegado", !abierta);
      f.boton.textContent = abierta ? "Listo" : "Cambiar";
      f.boton.setAttribute("aria-expanded", abierta ? "true" : "false");
    });
  }

  function refrescarPasos() {
    if (!pasosMontados) return;
    const n = PASOS_DEL_EDITOR.length;
    PASOS_DEL_EDITOR.forEach(function (p, idx) {
      const i = idx + 1;
      const abierto = i === pasoAbierto;
      // Se puede VOLVER a un paso ya visitado si todo lo anterior sigue en pie. El último no se da
      // por «hecho» nunca: hecho sería haberlo generado, y eso lo cuenta su propio aviso.
      const alcanzable = !abierto && i <= pasoAlcanzado && puedeHasta(idx);
      const hecho = alcanzable && i < n && p.puede();
      p.bloques.forEach(function (b) {
        b.classList.toggle("is-abierto", abierto);
        b.classList.toggle("is-cerrado", !abierto); // explícita: ver la nota de la hoja de estilos
        b.classList.toggle("is-hecho", hecho);
        b.classList.toggle("is-pendiente", !abierto && !hecho);
      });
      p.cambiar.hidden = !alcanzable;
      if (p.seguir) {
        const ok = p.puede();
        p.seguir.disabled = !ok;
        p.falta.hidden = ok;
      }
      if (p.resumen) p.resumen.textContent = hecho ? p.texto() : "";
    });

    // Lo elegido en cada fila de Condiciones, en su propia fila. Cada modo pinta SÓLO sus filas: el
    // documento suelto no cuelga el plan de cobro ni la caducidad, y calcular aquí sus textos sería
    // hacer pasar por su flujo rótulos que dicen «presupuesto» (lo vigila el censo de SCRUM-601).
    // Desde SCRUM-1805 ① la factura resume sus formas de pago, su «Vence el» y su fila de Ajustes
    // (SCRUM-915g), y ni las formas, ni la fecha, ni «IVA por defecto N %» dicen «presupuesto».
    if (esDocumentoSuelto) {
      const ivaPorDefecto = fieldVatDefault.input.value;
      // SCRUM-1636 ① · el valor del selector es «7.5»: se pinta «7,5» (`fmtTipoIvaEs`, SCRUM-1608).
      ajustesSueltoValor.textContent = "IVA por defecto" + (ivaPorDefecto === "" ? "" : " " + fmtTipoIvaEs(Number(ivaPorDefecto) / 100) + " %");
      // SCRUM-1805 ① · las dos filas nuevas de la factura: las formas, como en el presupuesto, y la
      // fecha corta del vencimiento (o «—», el mismo vacío que las formas, si se vació).
      filaPagosValor.textContent = formasElegidasTexto();
      filaValidezValor.textContent = dueInput.value ? fechaCorta(dueInput.value) : "—";
    } else {
      filaCobroValor.textContent = textoDeCobro();
      filaPagosValor.textContent = formasElegidasTexto();
      filaValidezValor.textContent = fechaCorta(validInput.value);
      filaAjustesValor.textContent = (fieldIvaModo.select.value === "no_incluido" ? "IVA no incluido" : "IVA sumado")
        + " · "
        + (fieldDireccionObra.select.value === window.quoteDireccionObra.MODOS.NO_MOSTRAR
          ? "sin dirección de obra" : "con dirección de obra");
    }

    // El último paso, en una línea: a quién, cuántos conceptos y (en el presupuesto) cómo se cobra.
    const c = clienteElegido();
    pasoRevisarResumen.textContent = c
      ? c.name + " · " + conceptosTexto(cuantasLineasValidas()) + (esDocumentoSuelto ? "" : " · " + textoDeCobro())
      : "";
  }

  function abrirPaso(i, conFoco) {
    const n = PASOS_DEL_EDITOR.length;
    const destino = Math.max(1, Math.min(n, i));
    // No se salta hacia delante un paso que no está completo: es lo que «Continuar» deshabilitado
    // ya dice, y «Cambiar» no puede ser una puerta trasera.
    if (destino > pasoAbierto && !puedeHasta(destino - 1)) return;
    pasoAbierto = destino;
    if (destino > pasoAlcanzado) pasoAlcanzado = destino;
    filaAbierta = null;
    pintarFilas();
    refrescarPasos();
    if (!conFoco) return;
    // El foco va al TÍTULO del paso que se abre: quien navega con teclado o lector de pantalla oye
    // dónde está, y el siguiente Tab entra en el paso.
    const titulo = PASOS_DEL_EDITOR[destino - 1].bloques[0].querySelector(".quote-block-title");
    if (titulo) {
      titulo.tabIndex = -1;
      try { titulo.focus({ preventScroll: true }); } catch (_e) {}
      if (typeof titulo.scrollIntoView === "function") titulo.scrollIntoView({ block: "nearest" });
    }
  }

  PASOS_DEL_EDITOR.forEach(function (p, idx) {
    p.cambiar.addEventListener("click", function () { abrirPaso(idx + 1, true); });
    if (p.seguir) p.seguir.addEventListener("click", function () { abrirPaso(idx + 2, true); });
    if (p.atras) p.atras.addEventListener("click", function () { abrirPaso(idx, true); });
  });
  FILAS_DE_CONDICIONES.forEach(function (f) {
    f.boton.addEventListener("click", function () {
      filaAbierta = filaAbierta === f.clave ? null : f.clave;
      pintarFilas();
      refrescarPasos();
    });
  });
  // Cualquier cosa que el profesional toque dentro del editor puede cambiar si un paso se puede dar
  // por bueno o lo que dice su resumen. Se escucha en la tarjeta, DESPUÉS de los manejadores de
  // cada campo (burbuja), así que se lee el estado ya actualizado.
  ["input", "change", "click"].forEach(function (evento) {
    leftCard.addEventListener(evento, refrescarPasos);
  });
  // 🔴 SCRUM-915e1 · EL DOCUMENTO SE REHACE CON LO MISMO QUE LOS PASOS, y no es un extra: es el
  // contrato que firma el rótulo «Se actualiza mientras escribes» de la derecha.
  //
  // Hasta hoy `renderPreview` colgaba de UNA LISTA DE CAMPOS elegidos a mano —las líneas, el
  // descuento global, las dos propuestas pactadas, el alta de cliente—, así que había campos del
  // editor que cambiaban el papel y no repintaban el papel. El más caro era «Válido hasta», que
  // no tenía NI UN oyente: se podía poner una semana, ver el pie del documento seguir hablando de
  // otra fecha y mandarlo así. Una lista escrita a mano se queda corta el día que alguien añade
  // el campo número once y no se acuerda de esta línea; la delegación no se queda corta nunca.
  //
  // Va DESPUÉS de `refrescarPasos` y por el mismo motivo que él: en la burbuja, con el estado de
  // los campos ya actualizado. Las llamadas directas que ya existen se conservan —las que corren
  // sin evento del usuario (cargar un borrador, reordenar líneas) no burbujean por aquí.
  ["input", "change", "click"].forEach(function (evento) {
    leftCard.addEventListener(evento, renderPreview);
  });
  // SCRUM-915i · «Limpiar formulario» ya no vuelve al primer paso desde aquí: confirmar vuelve a
  // pintar la pantalla entera (`vaciarDocumento`), y una pantalla nueva abre en el paso 1.

  pasosMontados = true;
  pintarFilas();
  abrirPaso(1, false);

  loadInitialData();

  // SCRUM-915j · ANTES era una función anónima pasada a `addEventListener`. Se le ha puesto nombre
  // porque ahora la llaman DOS: el `change` del `<select>` (la vía que sigue usando quien lo escribe
  // a mano, y el guard de navegador) y el botón de un cliente (`elegirCliente`). Una sola función:
  // dos copias del cuerpo son dos maneras de elegir cliente que un día dejan de coincidir.
  function alCambiarElCliente() {
    // SCRUM-591 (DOC-01) · la entrada de ALTA no es un cliente: es una acción. Se devuelve el
    // selector a lo que había ANTES de abrir el formulario — si el profesional cierra sin
    // guardar, el documento tiene que quedar exactamente como estaba, no con un valor raro.
    if (fieldCustomer.select.value === VALOR_ALTA_RAPIDA) {
      fieldCustomer.select.value = clienteAntesDelAlta;
      abrirAltaDeCliente();
      return;
    }
    clienteAntesDelAlta = fieldCustomer.select.value;
    // SCRUM-915j · los botones siguen al `<select>`: se marca el elegido (o se repinta si no tenía).
    sincronizarBotonesDeCliente();
    // SCRUM-587: cambiar de cliente cambia el acuerdo, así que la propuesta se recalcula aquí.
    // Sólo se PROPONE: nada de esto escribe en las líneas.
    refrescarPropuestaDeDescuento();
    // SCRUM-586 (CONT-13): y lo mismo con las formas de pago pactadas. Es REFRESCAR, no aplicar —
    // esta llamada no puede marcar ni desmarcar una casilla, y el guard de alcanzabilidad del test
    // cae si alguien la convierte en una que sí.
    refrescarPropuestaDeFormaDePago();
    // SCRUM-602 · al cambiar de cliente cambia la PISTA del placeholder: la dirección de
    // facturación es de ESE cliente, y dejar la del anterior sugeriría la dirección equivocada.
    refrescarDireccionObra();
    renderPreview();
    scheduleDraftSave();
  }
  fieldCustomer.select.addEventListener("change", alCambiarElCliente);
  // SCRUM-602 · los DOS eventos, por el mismo motivo que el IVA por defecto de SCRUM-660: en un
  // `<select>` el navegador dispara `change`, y algunos además `input`. `refrescarDireccionObra`
  // y `scheduleDraftSave` son idempotentes, así que oírlo dos veces no cuesta nada.
  ["change", "input"].forEach(function (evento) {
    fieldDireccionObra.select.addEventListener(evento, function () {
      refrescarDireccionObra();
      renderPreview();
      scheduleDraftSave();
    });
  });
  direccionObraInput.addEventListener("input", function () {
    renderPreview();
    scheduleDraftSave();
  });
  refrescarDireccionObra();
  descCheck.addEventListener("change", renderPreview);
  paymentSelect.addEventListener("change", function () {
    // SCRUM-27: el editor de tramos solo se ve en "Personalizado"; arranca con 1 fila.
    const custom = paymentSelect.value === "CUSTOM";
    stagesWrapper.style.display = custom ? "block" : "none";
    if (custom && stages.length === 0) addStage();
    renderPreview();
    scheduleDraftSave();
  });
  // SCRUM-660 · se escuchan LOS DOS eventos a propósito. Al elegir en un `<select>` el navegador
  // dispara `change`, y los actuales disparan además `input`; quedarse sólo con `input` dejaba
  // algo que decide el IVA de las líneas siguientes colgando de un detalle del navegador.
  // `renderPreview` y `scheduleDraftSave` son idempotentes: oírlo dos veces no cuesta nada.
  const alCambiarElIvaPorDefecto = function () {
    // actualizar IVA de nuevas líneas, pero no tocamos las existentes
    renderPreview();
    scheduleDraftSave();
  };
  fieldVatDefault.input.addEventListener("input", alCambiarElIvaPorDefecto);
  fieldVatDefault.input.addEventListener("change", alCambiarElIvaPorDefecto);


  function pfOneLine(s) {
    return String(s || "").replace(/\s+/g, " ").trim(); // sin saltos/espacios raros
  }
  
  function pfTruncate(s, max) {
    const t = pfOneLine(s);
    if (!t) return "";
    if (t.length <= max) return t;
    return t.slice(0, Math.max(0, max - 1)) + "…";
  }
  

  /**
   * SCRUM-965 · EL PRESUPUESTO QUE YA SE CREÓ DESDE ESTE FORMULARIO, Y CON QUÉ CONTENIDO.
   *
   * ── EL DEFECTO ────────────────────────────────────────────────────────────────────────────
   * Generar no navegaba ni limpiaba: la hoja se cerraba con «Seguir editando» y el botón volvía a
   * estar armado. Un segundo clic —sin tocar NADA— creaba otro presupuesto, con otro número.
   * Medido contando los `POST /quote/create` de verdad: dos clics, dos documentos (nº 101 y 102).
   *
   * ── LA REGLA, Y POR QUÉ ES LA HUELLA Y NO UN «YA GENERADO» ────────────────────────────────
   * Un simple «ya se generó una vez» sería falso en cuanto el profesional cambie una línea y
   * vuelva a pulsar: ahí SÍ quiere otro documento, y negárselo sería un defecto nuevo. Lo que
   * distingue los dos casos no es cuántas veces ha pulsado, es SI LO QUE VA A MANDAR ES LO MISMO.
   * Por eso se guarda la huella del payload: idéntica ⇒ es el mismo presupuesto y se reabre el que
   * ya existe; distinta ⇒ es otro y se crea.
   *
   * 🔴 No es un estado nuevo del producto (Parte L/P): no se guarda en ningún sitio, no viaja al
   * servidor y muere con la pantalla. Es memoria de un formulario dentro de su propia vista.
   *
   * ── LO QUE NO SE PUEDE PERDER ──────────────────────────────────────────────────────────────
   * Que no duplique no puede costar que el profesional se quede SIN llegar a su presupuesto. Por
   * eso el camino corto no es «no hacer nada»: es volver a abrir la MISMA hoja, con el mismo
   * número, que es a lo que iba. Lo comprueba `npm run guard:un-solo-presupuesto`, que tras el
   * segundo clic exige hoja abierta y el mismo nº.
   */
  let presupuestoYaCreado = null;

   // ---------- ENVÍO: CREATE (y luego modal para WhatsApp/PDF) ----------
   submitBtn.addEventListener("click", async function () {
    setAlert(null, "");
    setResult(null);

    if (!currentMerchant || !currentMerchant.id) {
      setAlert("error", "No se ha podido obtener el merchant actual.");
      return;
    }

    const customerId = fieldCustomer.select.value;
    if (!customerId) {
      setAlert("error", "Selecciona un cliente.");
      return;
    }

    // ═══════════════════════════════════════════════════════════════════════════════════════
    // SCRUM-600 (DOC-10) · EL ALTA DEL DOCUMENTO SUELTO. Camino APARTE, y a propósito.
    //
    // No se mezcla con el del presupuesto ni se «parametriza» el de abajo: el control que decide
    // este ticket es que la página nueva emita EXACTAMENTE la misma factura que el modal, y eso
    // se consigue haciendo lo MISMO que hacía el modal, no una versión generalizada de otra cosa.
    // Es también lo que mantiene el camino del presupuesto intacto byte a byte: no pasa por aquí.
    //
    // El cuerpo lo compone `cuerpoDelDocumentoSuelto`, el mismo y único sitio que llama el modal.
    // Lo que este bloque hace es leer la pantalla y contar lo que pasó — nada más.
    //
    // 🔴 NO HAY NADA DE EMISIÓN AQUÍ (regla 38): el número de serie, el sellado y qué se guarda
    // siguen siendo del servidor, sin tocar. Y sólo se da de ALTA: no se edita ni se renumera
    // nada que ya esté emitido (regla 29).
    if (esDocumentoSuelto) {
      const cuerpo = window.documentoSuelto.cuerpoDelDocumentoSuelto(
        customerId,
        // SCRUM-1807e · aquí no hay apartados (el botón no se pinta); por si llegara uno, fuera.
        lineasQueCobran().map(function (line) {
          return {
            concepto: line.conceptInput.value,
            cantidad: line.qtyInput.value,
            precio: line.priceInput.value,
            iva: line.vatInput.value,
            // SCRUM-1805 ① (1787k) · tal como se escribieron; el compositor decide si viajan.
            descripcion: line.descInput ? line.descInput.value : "",
            dto: line.dtoInput ? line.dtoInput.value : "",
          };
        }),
        // SCRUM-1805 ① (1787f ⑤.5-6) · lo del paso Condiciones. `undefined` = todas las formas / sin
        // vencimiento: el compositor no manda la clave y la columna queda NULL.
        {
          payMethods: selectedPayMethods(),
          dueDate: dueInput.value ? new Date(dueInput.value + "T23:59:59").toISOString() : undefined,
        },
      );

      submitBtn.disabled = true;
      tragarElRepetidoDelEnvio(); // SCRUM-1762ao · al emitir se cambia de pantalla
      const antes = submitBtn.textContent;
      submitBtn.textContent = "Emitiendo…"; // SCRUM-289b, texto aprobado de este mismo flujo
      try {
        // SCRUM-2014 Pieza 2 · la factura del trabajo, por su camino (ver `emitirDelTrabajo` arriba). El cuerpo
        // es el MISMO; la función le añade `parteIds` y `gastoIds`. La respuesta tiene la misma forma.
        const emitida = emitirDelTrabajo
          ? await emitirDelTrabajo(cuerpo)
          : await apiRequest("/admin/invoices", { method: "POST", body: JSON.stringify(cuerpo) });
        showToast(window.rotulosDelDocumento.avisoEmitido());
        // ═══════════════════════════════════════════════════════════════════════════════════
        // 🔴 SCRUM-600d · SE VA A LA FICHA DEL DOCUMENTO, NO AL LISTADO. AHÍ ESTÁ EL ENVÍO.
        //
        // Hasta hoy esto volvía al listado, y el resultado medido era que **emitir y enviar
        // estaban partidos**: el profesional emitía y se quedaba sin ninguna forma de mandarlo.
        // Medido montando las dos pantallas y pulsando la acción primaria (no leyendo):
        //
        //     PRESUPUESTO → hoja con 4 salidas: WhatsApp · email · PDF · abrir PDF
        //     FACTURA     → `renderAppView("invoices")` y **CERO** botones de envío
        //
        // Y no faltaba ni código ni datos: `/admin/invoices/:id/resend-whatsapp` y
        // `/:id/send-email` existen desde hace tickets, y la FICHA del documento
        // (`invoiceDetailView.js`) ya los ofrece con «Enviar por WhatsApp» y «Descargar PDF».
        // Lo único que faltaba era llegar. Se llega.
        //
        // ── 🔴 POR QUÉ LA FICHA Y NO LA HOJA DEL PRESUPUESTO (`openQuoteModal`) ────────────
        //
        // Reutilizar aquella hoja era lo primero que uno prueba, y **cuesta CINCO textos
        // nuevos**: dice «presupuesto» en su descripción (:143), en el título del visor de PDF
        // (:159) y en sus tres avisos (:262, :304, :308). Y su cierre es «Seguir editando»,
        // que en un documento EMITIDO no se puede ofrecer (regla 29). Cinco literales nuevos
        // en un flujo fiscal es microcopy sin firmar, y la regla 30 lo prohíbe.
        //
        // La ficha, en cambio, es una pantalla que **ya está en producción con su copy
        // aprobado**. Esto NO estrena ni un rótulo: acorta el camino a una pantalla a la que
        // hoy se llega igual, sólo que con un clic más desde el listado.
        //
        // ⚠️ Y HAY UNA DIFERENCIA DE COMPORTAMIENTO, MEDIDA Y DECLARADA — sin teléfono:
        //     presupuesto → el botón se pulsa y el SERVIDOR contesta el motivo (:296)
        //     ficha       → el botón sale DESHABILITADO con su motivo en el `title`
        // Las dos están copiadas, ninguna inventada. Se elige la de la ficha porque es la que
        // ese profesional ya ve en TODAS sus demás facturas: dos pantallas de factura que se
        // comportan distinto ante el mismo cliente sería el defecto que este ticket viene a
        // quitar, no uno nuevo. Si se prefiere la del presupuesto, son los cinco textos.
        //
        // ── EL RESPALDO NO ES ADORNO ──────────────────────────────────────────────────────
        // Si la respuesta no trae `id`, se vuelve al listado EXACTAMENTE como antes. Un destino
        // que depende de un campo tiene que decir qué hace cuando ese campo no viene: sin esto,
        // un cambio de forma en la respuesta dejaría al profesional en la ficha vacía —«Sin
        // documento seleccionado»— después de emitir de verdad. El alta responde
        // `{ok, factura:{id, number, total, currency}}` (`invoicesAdmin.routes.ts:176`).
        //
        // 🔴 NADA DE ESTO ES CAMINO DE EMISIÓN (regla 38): el 201 ya ocurrió. Quién numera,
        // quién sella y qué se guarda siguen intactos; esto es a dónde mira el navegador después.
        //
        // `window.renderAppView` es la ÚNICA forma de navegar de la casa (SCRUM-599), y
        // `('invoice-detail', { invoiceId })` es su forma ya establecida: es literalmente cómo
        // navega la propia ficha tras rectificar (`invoiceDetailView.js:512`) y tras anular
        // (`:585`) — o sea, el precedente es «recién creado un documento, vete a su ficha».
        // ═══════════════════════════════════════════════════════════════════════════════════
        const idEmitido = emitida && emitida.factura && emitida.factura.id;
        if (window.renderAppView) {
          if (idEmitido) window.renderAppView("invoice-detail", { invoiceId: idEmitido });
          else window.renderAppView("invoices");
        }
      } catch (e) {
        // SCRUM-2014 Pieza 2 · el cruce de la factura del trabajo ya lo dice su tira (R21): aquí, ni aviso
        // genérico ni reintento, porque lo elegido ya no vale. Se sale de él con «Cambiar lo elegido».
        if (e && e.atendidoPorElTrabajo) {
          submitBtn.textContent = antes;
          return;
        }
        // El servidor manda `message` legible en cada error nombrado y se muestra tal cual porque
        // es SUYO; si no manda ninguno, sale el rótulo aprobado. La decisión de si hay mensaje
        // presentable es de la pieza común —la misma que usa el modal—, y el RESPALDO se escribe
        // aquí, pegado a su sumidero: así el censo de SCRUM-601 sigue viendo que ese texto
        // depende del flag. Esconderlo detrás de un envoltorio le quitó la vigilancia una vez.
        // SCRUM-2040 a · la factura del trabajo pone su frase firmada para un código que conoce (`avisoDelTrabajo`).
        setAlert("error", (e && e.avisoDelTrabajo) || window.documentoSuelto.mensajeDelServidor(e) || window.rotulosDelDocumento.errorAlEmitir());
        submitBtn.disabled = false;
        submitBtn.textContent = antes;
      }
      return;
    }

    const payloadLines = [];
    lines.forEach(function (line) {
      // SCRUM-1807e · la cabecera viaja COMO cabecera, en su sitio (el orden decide sus líneas).
      if (line.esApartado) {
        const cab = window.cabeceraParaPayload(
          line.conceptInput.value,
          line.descInput.value,
          !!(descCheck && descCheck.checked),
          line.agrupadoSelect.value === "agrupado",
        );
        if (cab) payloadLines.push(cab);
        return;
      }
      let concept = line.conceptInput.value.trim();



      const qty = parseFloat(
        String(line.qtyInput.value || "").replace(",", ".")
      );
      const price = parseFloat(
        String(line.priceInput.value || "").replace(",", ".")
      );
      const vatPerc = parseFloat(
        String(line.vatInput.value || "").replace(",", ".")
      );

      const safeQty = Number.isFinite(qty) ? qty : 0;
      const safePrice = Number.isFinite(price) ? price : 0;
      const safeVat = Number.isFinite(vatPerc) ? vatPerc : 0;

      // SCRUM-915d · la MISMA regla que decide si se puede pasar del paso Conceptos. Es la condición
      // de siempre (`!concept || safeQty <= 0 || safePrice < 0`), escrita UNA vez.
      if (!lineaValidaParaGenerar(line)) {
        return;
      }

      let conceptForPdf = concept; // ✅ SIN truncar

// 🔴 SCRUM-632c · `desc` SE DECLARA FUERA DEL `try`, Y ESO ES EL ARREGLO ENTERO.
//
// Estaba `const desc` DENTRO del bloque, y el spread que lo usa —`...(desc ? … : {})`— está
// SESENTA líneas más abajo, FUERA. `const` es de bloque, así que cada línea válida de un
// presupuesto lanzaba `ReferenceError: desc is not defined` y **crear presupuestos dejó de
// funcionar en main**. Reproducido ejecutando la región sobre los bytes de `origin/main`.
//
// ⚠️ Y EL `catch` VACÍO ES LO QUE LO HIZO SILENCIOSO EN LA PANTALLA: no traga el ReferenceError
// —ése nace fuera— pero sí tapaba cualquier fallo de la lectura, así que nadie miró aquí. No se
// amplía: un `catch` que se traga más de lo que vigilaba es cómo este defecto llegó a main.
//
// El valor inicial `''` no es adorno: con él la clave NO viaja cuando no hay texto, que es
// exactamente lo que hacía antes de romperse (ausente ≠ vacío, criterio de `costeUnitario`).
let desc = '';
try {
  const includeDesc = !!descCheck?.checked;
  // SCRUM-632 · SE LEE EL CAMPO DE LA LÍNEA, no el `dataset` del concepto. Ése era el defecto
  // original: colgada del concepto, se perdía al teclear. El `dataset` queda como respaldo para
  // una línea que venga de un borrador anterior a aquel ticket y aún no tenga campo.
  desc = ((line.descInput && line.descInput.value)
    || line.conceptInput.dataset.pfProductDescription
    || line.conceptInput.dataset.pfProductDesc || "").trim();

  if (includeDesc && desc) {
    conceptForPdf = `${conceptForPdf}\n${desc}`; // ✅ descripción completa, sin "…"
  }
} catch (_e) {}

// SCRUM-598 · el precio escrito ES el que viaja. Antes se recomponía desde la base del
// catálogo y el margen de la línea; sin margen, esa recomposición sólo podía devolver el
// mismo número — y con un `pfBasePrice` viejo podía devolver OTRO.
const finalPrice = safePrice;

      

// ═══════════════════════════════════════════════════════════════════════════════════════
// SCRUM-661 (②) · EL COSTE UNITARIO VIAJA — Y SU AUSENCIA TAMBIÉN SIGNIFICA ALGO.
//
// 🔴 AUSENTE ≠ CERO, y aquí es donde se decide. Si el campo está vacío la clave NO se pone:
// llega una línea SIN `costeUnitario`, que se lee «no se sabe». Mandar `0` diría «costó cero»
// —una afirmación que nadie ha hecho— y haría indistinguibles las dos cosas para siempre, que
// es lo que dejaría el dato sin valor. Por eso es un spread condicional y no un `|| 0`.
//
// La REGLA vive en `costeParaPayload`, que la suite ejecuta: devuelve `{}` cuando no se sabe,
// así que la clave NO viaja y «ausente» se puede distinguir de «cero» en `Quote.lines`.
const costeDeLaLinea = costeParaPayload(line.costeInput && line.costeInput.value);

// SCRUM-500: la línea pasa por `lineaParaPayload` (quoteSuplido.js) — es quien FUERZA el
// `tax: 0` de un suplido. No se confía a que el input esté deshabilitado: un borrador
// restaurado, una plantilla o la IA pueden dejar un IVA puesto sin tocar la casilla.
// SCRUM-594 (DOC-04) · el descuento de la línea, con el MISMO criterio que el coste: si el
// campo está vacío la clave NO viaja. Es lo que hace que una línea que nadie tocó —incluidas
// todas las anteriores a este ticket— siga siendo el mismo objeto, y que reeditar un
// presupuesto viejo no le estampe un `dto: 0` a cada línea.
const dtoDeLaLinea = window.quoteDescuentos.descuentoParaPayload(line.dtoInput && line.dtoInput.value);

payloadLines.push(lineaParaPayload({
  concept: conceptForPdf,
  qty: safeQty,
  price: finalPrice,
  tax: safeVat / 100,
  suplido: !!(line.suplidoCheck && line.suplidoCheck.checked),
  // 🔴 SCRUM-632 · LA DESCRIPCIÓN VIAJA COMO DATO PROPIO, además de pegada al concepto.
  //
  // Se pega al concepto porque es lo que el PDF sabe leer HOY (`partirConceptoYDescripcion`,
  // SCRUM-603), y el camino de emisión NO SE TOCA en este ticket (regla 38). Y viaja aparte
  // porque es un dato distinto del concepto: es lo que permite editarla sin tocar el título y
  // recuperarla sin volver a partir una cadena.
  //
  // ⚠️ QUEDA UNA REDUNDANCIA, Y SE DECLARA EN VEZ DE ESCONDERSE: el mismo texto está pegado al
  // `concept` y en `description`. La dirección es UNA sola —el campo manda, el concepto se
  // compone de él aquí y en ningún otro sitio—, pero mientras el PDF siga leyendo el concepto
  // hay dos sitios con el mismo texto. Retirarlo exige que `pdf.service` prefiera la clave, y
  // eso es camino de emisión: va en su propio ticket, con su GO.
  //
  // Mismo criterio que `costeUnitario`: si no hay texto, la clave NO viaja. Una línea que nadie
  // tocó sigue siendo el mismo objeto que antes de este ticket.
  ...(desc ? { description: desc } : {}),
  ...costeDeLaLinea,
  ...dtoDeLaLinea,
  // SCRUM-1898b (c) · la línea que valora un gasto del trabajo lleva su id (contrato de S1). Mismo
  // criterio que el coste: si no viene de un gasto, la clave NO viaja.
  ...(line.gastoId != null ? { gastoId: line.gastoId } : {}),
}));

    });

    // SCRUM-1807e · una cabecera sola no es un presupuesto: cuentan las líneas que cobran.
    if (!payloadLines.some(function (l) { return l.apartado !== true; })) {
      setAlert(
        "error",
        "Añade al menos una línea válida con concepto, cantidad y precio."
      );
      return;
    }

    // SCRUM-27: plan personalizado → bloquear guardar si no cuadra (≥1 tramo, etiqueta, %>0, suman 100%).
    if (paymentSelect.value === "CUSTOM" && !customStagesValid()) {
      setAlert("error", "Revisa los tramos: cada uno necesita etiqueta y porcentaje, y deben sumar 100 %.");
      return;
    }

    // SCRUM-887 · A1 · un descuento global con varios tipos de IVA no se guarda (comentario 15697):
    // la factura no sabe repartirlo sin la asesoría. El servidor lo rechaza igual con el mismo texto.
    // SCRUM-1716b · E4 · viaja el € (en %, el convertido). Se recalcula ANTES de leerlo, para que
    // sea el del momento de guardar (E2), y un % por encima de 100 no se guarda (E5).
    recalcTotals();
    if (descuentoGlobalFueraDeRango) {
      setAlert("error", TEXTO_DTO_GLOBAL_MAS_DE_100);
      return;
    }
    const descuentoGlobalElegido = descuentoGlobalEurosVigente;
    if (window.quoteDescuentos.descuentoGlobalConVariosIva(payloadLines, descuentoGlobalElegido)) {
      setAlert("error", window.quoteDescuentos.TEXTO_DESCUENTO_GLOBAL_VARIOS_IVA);
      return;
    }

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = "Generando…";

      // 1) Crear el presupuesto en DRAFT (esto ya genera el PDF en el back)
      // SCRUM-602 (DOC-12) · la regla de qué viaja vive en la pieza PURA; aquí sólo se reparte
      // en las dos claves, para que el censo del envío las vea (ver el comentario de abajo).
      const direccionDeLaObra = window.quoteDireccionObra.direccionParaPayload(
        fieldDireccionObra.select.value,
        direccionObraInput.value,
      );
      // SCRUM-1174 · el lector del componente devuelve un VEREDICTO: si los campos no están montados
      // dice que no los ve, y entonces las claves NO viajan (omitidas), en vez de mandar `null` como
      // si el profesional los hubiera dejado en blanco.
      const textoDelDocumento = typeof window.textoDelDocumentoLeer === "function"
        ? window.textoDelDocumentoLeer(textoDocWrap)
        : { ok: false };
      const quotePayload = {
        merchant_id: currentMerchant.id,
        customer_id: Number(customerId),
        currency: currentMerchant.defaultCurrency || "EUR",
        lines: payloadLines,
        paymentTerms: paymentSelect.value === "CUSTOM" ? null : (paymentSelect.value || null),
        customBillingPlan: paymentSelect.value === "CUSTOM" ? collectCustomStages() : undefined, // SCRUM-27
        payMethods: selectedPayMethods(), // A2.1: undefined = todas
        docFields: selectedDocFields(),   // A20.4: undefined = todos
        // SCRUM-594 (DOC-04) · el descuento global, en euros. Vacío ⇒ `null` y no `0`: son cosas
        // distintas y la columna las distingue. `calcTotal` lo aplica en el servidor, que es
        // quien produce el total que se guarda — la pantalla sólo lo previsualiza.
        discountGlobalAmount: descuentoGlobalElegido,
        // SCRUM-602 (DOC-12) · la dirección de la obra. El modo viaja SIEMPRE (la columna dice
        // lo que el formulario dijo; `null` queda para los presupuestos anteriores al control) y
        // el texto SÓLO con «Personalizada», para no dejar una dirección fantasma que el
        // documento no imprime. La regla vive en la pieza pura, no aquí.
        //
        // 🔴 LAS DOS CLAVES SE ESCRIBEN A MANO, Y NO CON UN `...spread` DE LA PIEZA PURA. Se probó
        // con spread y la tanda SIGUIÓ VERDE: el censo de SCRUM-286 deriva lo que viaja de las
        // PROPIEDADES del literal, así que un spread esconde las claves y el guard que existe para
        // cazar «un campo nuevo que nadie coloca» no las ve. Dos campos nuevos entrando sin que
        // ningún guard los mire es exactamente el fallo mudo que ese censo vino a impedir. (Hoy,
        // con los dos campos ya registrados en la asignación de bloques, el spread cae además por
        // «un campo asignado que ya no viaja»; pero un campo nuevo nace SIN registrar.)
        shippingAddressMode: direccionDeLaObra.shippingAddressMode,
        shippingAddress: direccionDeLaObra.shippingAddress,
        // SCRUM-1174 · los dos textos del documento. A MANO y no con spread, por lo mismo que las
        // dos de arriba: el censo de SCRUM-286 tiene que ver las claves.
        docHeaderText: textoDelDocumento.ok ? textoDelDocumento.valores.docHeaderText : undefined,
        docFooterText: textoDelDocumento.ok ? textoDelDocumento.valores.docFooterText : undefined,
        // SCRUM-1180 · las cláusulas del negocio que ESTE presupuesto no lleva, por su `id`. A MANO,
        // por el censo de SCRUM-286. Sin casillas no viaja (no se sabe cuáles tiene el negocio).
        clausulasExcluidas: clausulasExcluidasElegidas(),
        // SCRUM-1274 · el Trabajo de origen, A MANO (censo de SCRUM-286). Solo si el cliente elegido
        // sigue siendo el del Trabajo: con otro cliente, el presupuesto no es de esta obra.
        job_id: trabajoDeOrigen && String(customerId) === trabajoDeOrigen.customerId ? trabajoDeOrigen.jobId : undefined,
        created_via: quoteFormCreatedVia, // VZ-3: 'voice' si hubo dictado
        // A16.2: caducidad elegida (fin del día local); omitida = 30d en server
        validUntil: validInput.value ? new Date(validInput.value + "T23:59:59").toISOString() : undefined,
        // SCRUM-656: el modo elegido viaja con el presupuesto. Sin declararlo en zod se borraría.
        ivaModo: fieldIvaModo.select.value || undefined,
      };

      // SCRUM-965 · SI ES EXACTAMENTE LO MISMO QUE YA SE CREÓ, NO SE CREA OTRO: SE REABRE AQUEL.
      // La comparación va aquí y no antes del `try` para que la huella se saque del MISMO objeto
      // que se manda: si se calculara aparte serían dos sitios que tienen que decir lo mismo, y uno
      // se quedaría atrás. El `return` pasa por el `finally`, que devuelve el botón a su rótulo.
      const huellaDeEstePresupuesto = JSON.stringify(quotePayload);
      if (presupuestoYaCreado && presupuestoYaCreado.huella === huellaDeEstePresupuesto) {
        openQuoteModal(presupuestoYaCreado.hoja);
        return;
      }

      const quote = await createQuote(quotePayload);
      const quoteId = quote.id || quote.quote_id || quote.quoteId;
      const quoteNumber = quote.number ?? quoteId; // A1.2: número por merchant
      if (!quoteId) {
        throw new Error("Respuesta inesperada al crear presupuesto.");
      }

      // 2) Pedimos el detalle al admin para recuperar el pdfUrl del presupuesto
      let pdfUrl = null;
      // SCRUM-1237 · del mismo detalle sale si el cliente tiene email. Sólo se da por «sin email»
      // si el detalle LLEGÓ y lo dice: si no se pudo leer, el botón se ofrece y contesta el servidor.
      let clienteSinEmail = false;
      let cliente = null; // SCRUM-1907b: a quién irán los envíos de la hoja
      try {
        const detailRes = await fetch(`/admin/quotes/${quoteId}`);
        if (detailRes.ok) {
          const detail = await detailRes.json();
          pdfUrl = detail.pdfUrl || null;
          clienteSinEmail = !(detail.customer && detail.customer.email);
          if (detail.customer) cliente = { nombre: detail.customer.name, telefono: window.numeroDeWhatsApp ? window.numeroDeWhatsApp(detail.customer) : '', correo: detail.customer.email };
        }
      } catch (e) {
        console.warn("No se pudo obtener pdfUrl del presupuesto", e);
      }

      // 3) Mostramos modal para ver PDF y (opcional) enviar por WhatsApp.
      // A1.3: si nació pendiente de aprobación (técnico sobre su límite), el
      // modal lo explica y no ofrece el envío. A2.3: sin checkbox — el modal
      // siempre ofrece WhatsApp/email/PDF/seguir editando.
      const pendingApproval = quote.status === 'pending_approval';
      // SCRUM-965 · se guarda la hoja EXACTA que se acaba de abrir, no sus trozos: el segundo clic
      // tiene que reabrir esto mismo, y reconstruirlo a mano sería la segunda fuente que deriva.
      const hojaDeEstePresupuesto = { quoteId, quoteNumber, pdfUrl, allowWhatsapp: true, cliente, pendingApproval, clienteSinEmail };
      presupuestoYaCreado = { huella: huellaDeEstePresupuesto, hoja: hojaDeEstePresupuesto };
      openQuoteModal(hojaDeEstePresupuesto);

      // 4) Actualizamos cajita de estado a la derecha (de momento sin WhatsApp)
      setAlert("success", pendingApproval
        ? "📋 Presupuesto enviado a un administrador para aprobación."
        : "Presupuesto creado en borrador.");
      setResult({
        quote_id: quoteId,
        number: quoteNumber,
        status: pendingApproval ? "pending_approval" : "draft",
        sent: false,
      });
      clearDraft(); // el presupuesto ya está creado, descartamos el borrador local
    } catch (err) {
      const motivo = mensajeParaPersona(err, "");
      setAlert("error", "Error generando presupuesto" + (motivo ? ": " + motivo : "."));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Generar presupuesto";
    }
  });
}

/**
 * LA PUERTA DEL DOCUMENTO SUELTO · SCRUM-600 (DOC-10).
 *
 * No aporta comportamiento: llama a `renderQuotesView` con el tercer argumento puesto. Y aun así
 * hace falta, por una razón medida.
 *
 * 🔴 EL INSTRUMENTO SÓLO SABE LEER UNA FORMA, Y LA RUTA NO LA TENÍA. El guard de SCRUM-722
 * (`guard-marcadores-en-pantalla.mjs`) deriva las vistas del `switch` del router y las monta con
 * `window[fn](cont)` o `window[fn](cont, arg)`: UN argumento como mucho, y qué rutas lo llevan
 * sale de un conjunto escrito a mano. Una ruta que necesita un TERCERO no es que se mida mal: se
 * mide OTRA PANTALLA. Medido —`invoices-new` pintaba los 6 marcadores del PRESUPUESTO, los mismos
 * dos nodos que `quotes-new`, porque sin el tercer argumento la página se pintaba como un
 * presupuesto—, y el guard lo denunciaba con razón aunque el defecto no fuera el que parecía.
 *
 * Se arregla EN LA RUTA y no en el guard, que es donde estaba el defecto: el contrato que el guard
 * lee («un `case` nombra un `render…View` montable con el contenedor») existía antes que esta
 * ruta, y era ella la que no lo cumplía. Ensanchar el guard para que aceptara mi forma habría
 * dejado su lista escrita a mano un poco más atrás cada vez.
 *
 * ⚠️ No esconde ningún texto de ningún censo: no lleva literales, sólo el destino. Es lo contrario
 * del envoltorio que SCRUM-776 prohíbe —aquél metía un nivel entre un rótulo y su sumidero; éste
 * no toca ningún rótulo y hace que la pantalla SEA VISIBLE para quien la vigila.
 */
function renderDocumentoSueltoView(container) {
  return renderQuotesView(container, null, true);
}
window.renderDocumentoSueltoView = renderDocumentoSueltoView;
