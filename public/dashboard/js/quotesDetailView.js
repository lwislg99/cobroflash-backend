// public/dashboard/js/quotesDetailView.js

// ===============================
// Vista de detalle de presupuesto
// Superficie única con secciones planas (sin cards anidadas).
// ===============================

// Mapeo de códigos internos → texto legible
function getPaymentTermsLabel(code) {
  switch (code) {
    case 'FULL_UPFRONT':
      return 'Pago 100% al aceptar';
    case 'FIFTY_FIFTY':
      return '50% al aceptar, 50% al finalizar';
    case 'MANUAL':
      return 'Solo presupuesto, facturación manual';
    case 'NONE':
    case null:
    case undefined:
    case '':
      return 'Sin condiciones específicas';
    default:
      return code;
  }
}

// Formato de dinero coherente con la moneda de la cotización (LATAM/ES)
// P-A66-3: delega en el formateador es-ES compartido (api.js)
function fmtQuoteMoney(amount, currency) {
  return fmtMoneyEs(amount, currency || (window.appLocale && window.appLocale.currency) || 'EUR');
}

// Helper: añade una fila a una <dl> solo si hay valor
function addDefRow(dl, term, value) {
  if (value === undefined || value === null || value === '' || value === '—') return;
  const dt = document.createElement('dt');
  dt.textContent = term;
  const dd = document.createElement('dd');
  dd.textContent = value;
  dl.appendChild(dt);
  dl.appendChild(dd);
}

// SCRUM-1285 · el aviso del 409 `version_superada` del plan de cobro. Texto aprobado
// (docs/microcopy/2026-10-01-SCRUM-1285-plan-de-cobro-cambiado.md); sólo se pinta cuando el plan
// HA cambiado de verdad, que es lo que afirma.
const TEXTO_PLAN_DE_COBRO_CAMBIADO =
  'Este plan de cobro ha cambiado desde que lo abriste. Te mostramos cómo está ahora: revísalo y vuelve a hacer tu cambio.';
// El presupuesto cuyo plan hay que anunciar como cambiado en el PRÓXIMO pintado de su ficha. Lo
// pone el guardado rechazado y lo consume el repintado: el aviso sale una vez, junto al plan vigente.
let planDeCobroCambiadoEn = null;

// SCRUM-1297 · el enlace se copió y el servidor no lo apuntó, o no se sabe.
// Firmado por el orquestador (delegación en c.21978): docs/microcopy/2026-12-24-SCRUM-1297-enlace-copiado.md
const TEXTO_ENLACE_SIN_APUNTAR =
  'El enlace está copiado, pero no hemos podido confirmar que quede como enviado.';

// SCRUM-1273 · archivar el presupuesto. Cada texto lleva su firma en su línea (T2–T8 del
// comentario 19605). El rótulo del botón (T1) vive en `QUOTE_ACTION_ROTULOS.btnArchivar`, y el
// motivo de un 409 (T10) lo escribe el servidor.
const TEXTOS_ARCHIVO = {
  confirmar: '¿Archivar este presupuesto? Dejará de salir en tu lista. Podrás desarchivarlo cuando quieras, y si tu cliente llega a aceptarlo volverá a salir.', // APROBADO por el orquestador, SCRUM-1273 comentario 19605 (T2)
  // SCRUM-1917b · en un aceptado, la T2 sin su última frase: «si tu cliente llega a aceptarlo» ya pasó.
  confirmarAceptado: '¿Archivar este presupuesto? Dejará de salir en tu lista. Podrás desarchivarlo cuando quieras.', // APROBADO por el orquestador, SCRUM-1656 c.23130 (uso nº32, la T2 de SCRUM-1273 para `accepted`)
  avisoArchivado: 'Presupuesto archivado. No sale en tu lista de presupuestos.', // APROBADO por el orquestador, SCRUM-1273 comentario 19605 (T3)
  desarchivar: 'Desarchivar', // APROBADO por el orquestador, SCRUM-1273 comentario 19605 (T4)
  archivado: 'Presupuesto archivado.', // APROBADO por el orquestador, SCRUM-1273 comentario 19605 (T5)
  desarchivado: 'Presupuesto desarchivado.', // APROBADO por el orquestador, SCRUM-1273 comentario 19605 (T6)
  errorArchivar: 'No se pudo archivar el presupuesto. Inténtalo de nuevo.', // APROBADO por el orquestador, SCRUM-1273 comentario 19605 (T7)
  errorDesarchivar: 'No se pudo desarchivar el presupuesto. Inténtalo de nuevo.', // APROBADO por el orquestador, SCRUM-1273 comentario 19605 (T8)
};

// SCRUM-1897b · eliminar el presupuesto. Cada texto lleva su firma en su línea (T2–T9, SCRUM-1656
// c.23106). El rótulo del botón y de la confirmación (T1 = T3) vive en `QUOTE_ACTION_ROTULOS.btnEliminar`.
// El servidor contesta CÓDIGOS (SCRUM-1897): la frase de cada uno es de aquí.
const TEXTOS_ELIMINAR = {
  confirmar: 'Se borra este presupuesto y no se puede deshacer. Si se lo enviaste a tu cliente, su enlace dejará de funcionar. Sus gastos y mantenimientos se quedan, sin presupuesto.', // APROBADO por el orquestador, SCRUM-1656 c.23106 (T2)
  cancelar: 'Cancelar', // APROBADO por el orquestador, SCRUM-1656 c.23106 (T3)
  eliminado: 'Presupuesto eliminado.', // APROBADO por el orquestador, SCRUM-1656 c.23106 (T4)
  presupuesto_facturado: 'No se puede eliminar: tiene una factura.', // APROBADO por el orquestador, SCRUM-1656 c.23106 (T5)
  presupuesto_aceptado: 'No se puede eliminar: tu cliente ya lo aceptó.', // APROBADO por el orquestador, SCRUM-1656 c.23106 (T6)
  presupuesto_con_cobro: 'No se puede eliminar: tiene un cobro en marcha.', // APROBADO por el orquestador, SCRUM-1656 c.23106 (T7)
  error: 'No se pudo eliminar el presupuesto. Inténtalo de nuevo.', // APROBADO por el orquestador, SCRUM-1656 c.23106 (T8)
  noExiste: 'Este presupuesto ya no existe.', // APROBADO por el orquestador, SCRUM-1656 c.23106 (T9)
};

/**
 * SCRUM-2195 · Las facturas que siguen valiendo. Lo decide el servidor (`vale`): `false` es una anulada, una
 * rectificada entera o su rectificativa, y lo que llevaba se puede volver a facturar. Sin ese dato, cuenta.
 */
function facturasQueValenDe(quote) {
  return (Array.isArray(quote && quote.invoices) ? quote.invoices : []).filter((i) => i.vale !== false);
}

/** SCRUM-2195 · Los tramos del plan ya facturados, por su índice. Sin el dato del servidor, los primeros. */
function tramosFacturadosDe(quote) {
  return Array.isArray(quote && quote.tramosFacturados)
    ? quote.tramosFacturados
    : facturasQueValenDe(quote).map((_, i) => i);
}

/** ¿La factura que toca es la segunda? Con el primer tramo otra vez libre, no lo es aunque ya haya una. */
function tocaLaSegundaFactura(quote) {
  return facturasQueValenDe(quote).length === 1 && !(quote.nextStage && quote.nextStage.index === 0);
}

/** Lo que la persona VE del plan: tramos, reparto y cuántos están ya facturados. */
function huellaDelPlanDeCobro(q) {
  const tramos = Array.isArray(q && q.billingPlan) ? q.billingPlan : [];
  return JSON.stringify([
    tramos.map((s) => [String(s.label || ''), Number(s.percent || 0)]),
    tramosFacturadosDe(q),
  ]);
}

// `avisoAlVolver` (SCRUM-1986m) · el aviso de error que ya se estaba leyendo cuando la ficha se recarga sola.
async function renderQuoteDetailView(container, forcedQuoteId, avisoAlVolver) {
  const rawId =
    typeof forcedQuoteId !== 'undefined'
      ? String(forcedQuoteId)
      : container.dataset.quoteId;

  const id = Number(rawId);

  container.innerHTML = '';

  const page = document.createElement('div');
  page.className = 'detail-page presupuesto-ficha'; // SCRUM-1559g: enganche de su regla de 44 px
  page.dataset.ficha = 'presupuesto:' + id;
  const sigueAqui = () => sigueEnLaFicha(container, page); // SCRUM-1762bf
  container.appendChild(page);

  // ── Cabecera ────────────────────────────────────────────────
  const head = document.createElement('div');
  head.className = 'detail-head';
  page.appendChild(head);

  // SCRUM-1482 · hasta que llega la respuesta, lo único que se sabe es el id de la ruta, que es el
  // de la tabla (de toda la plataforma) y NO el número del presupuesto: no se pinta. Mientras
  // carga, y si la carga falla, la cabecera dice la palabra del documento sola, leída del locale
  // (firma: SCRUM-1482 c.18490). El caso del id que no es un número se queda como estaba: no
  // entra en esa firma.
  const headLeft = document.createElement('div');
  headLeft.innerHTML =
    `<h2></h2>` +
    `<p class="detail-sub">Detalle del presupuesto y decisión del cliente.</p>`;
  headLeft.querySelector('h2').textContent = Number.isFinite(id)
    ? ((window.appLocale && window.appLocale.quote) || '')
    : 'Presupuesto #-';
  head.appendChild(headLeft);

  const headRight = document.createElement('div');
  headRight.className = 'detail-head-acciones'; // SCRUM-2155 · la de la factura: a 390 baja de línea en vez de salirse

  // PDF bajo demanda (con la firma si el cliente firmó) — feedback fundador
  const pdfBtn = document.createElement('button');
  pdfBtn.className = 'btn-secondary btn-sm';
  pdfBtn.innerHTML = '📄 PDF';
  pdfBtn.title = 'Ver o descargar el PDF (incluye la firma si el cliente firmó)';
  pdfBtn.addEventListener('click', () => window.open(`/admin/quotes/${id}/pdf`, '_blank'));

  const duplicateBtn = document.createElement('button');
  duplicateBtn.className = 'btn-secondary btn-sm';
  duplicateBtn.innerHTML = '⎘ Duplicar';
  duplicateBtn.title = 'Crea un nuevo presupuesto con las mismas líneas';
  duplicateBtn.addEventListener('click', async () => {
    const soltar = ocuparBoton(duplicateBtn); // SCRUM-1762bh · mientras se lee, ocupado
    const rotulo = duplicateBtn.innerHTML;
    duplicateBtn.innerHTML = 'Cargando…';
    try { await duplicateQuote(id, () => page.parentNode === container); } finally {
      duplicateBtn.innerHTML = rotulo;
      soltar();
    }
  });

  const backBtn = document.createElement('button');
  backBtn.className = 'btn-secondary btn-sm';
  backBtn.textContent = '← Volver';
  backBtn.addEventListener('click', () => {
    const viewTitle = document.getElementById('view-title');
    if (viewTitle) viewTitle.textContent = 'Presupuestos';
    if (window.renderAppView) window.renderAppView('quotes-list');
    else renderQuotesListView(container);
  });

  headRight.appendChild(pdfBtn);
  headRight.appendChild(duplicateBtn);
  headRight.appendChild(backBtn);
  head.appendChild(headRight);

  // ── Banner de estado (carga / error / éxito) ────────────────
  const statusBox = document.createElement('div');
  statusBox.className = 'alert';
  statusBox.style.cssText = 'margin:14px 22px 0;display:none';
  page.appendChild(statusBox);

  // A20.5 (J5): en fallo de WhatsApp, SIEMPRE ofrecer las 3 salidas
  // SCRUM-1653 · abrir la ficha ya no crea la llave: si falta, se pide AQUÍ, al fallar el envío, y no al pulsar
  // «Copiar enlace» (Safari solo deja copiar pegado al toque). Si no se consigue, la barra sale sin copiar.
  // SCRUM-2202b · `noSeSabe`: puede haber salido. No se ofrece reintentar; el botón de siempre se queda.
  async function showWaFallback(quote, retryFn, { noSeSabe = false } = {}) {
    if (!quote.payToken) {
      const pedida = await apiRequest("/admin/quotes/" + quote.id + "/enlace", { method: "POST" }).catch(() => null);
      if (pedida && pedida.payToken) quote.payToken = pedida.payToken;
    }
    const llave = quote.payToken;
    statusBox.querySelectorAll(".wa-fallback-bar").forEach((b) => b.remove());
    const bar = waFallbackBar({
      // SCRUM-95: token opaco (quote.payToken), NUNCA el id — sexta puerta de la
      // misma fuga (SCRUM-72/74/85/87/90).
      link: llave ? location.origin + "/pay/quote/" + llave : null,
      alCopiar: () => apuntarEnlaceCopiado(quote),
      onEmail: quote.customer && quote.customer.email
        ? () => apiRequest("/admin/quotes/" + quote.id + "/send-email", { method: "POST" }).then((d) => {
          if (d && d.error === 'email_send_failed') throw { noSeSabe: mensajeParaPersona({ data: d }, ENVIO_NO_SE_SABE.presupuestoCorreo) }; // SCRUM-2202b
          return d;
        }).catch((e) => {
          if (envioSinRespuestaClara(e) && !e.noSeSabe) e.noSeSabe = ENVIO_NO_SE_SABE.presupuestoCorreo;
          if (e && e.data && e.data.error === 'quote_has_newer_version') avisarALaVista('error', mensajeParaPersona(e, '')); // SCRUM-1762ai · y se va la barra
          throw e;
        })
        : null,
      emailDisabledReason: quote.customer && quote.customer.email ? null : "Este cliente no tiene email guardado",
      // S2 · SCRUM-1907b · el correo de respaldo también enseña a quién va antes de salir.
      confirmarCorreo: { que: 'presupuesto', nombre: quote.customer && quote.customer.name, contacto: quote.customer && quote.customer.email },
      onRetry: noSeSabe ? null : retryFn,
    });
    statusBox.appendChild(bar);
    irAlAviso(); // SCRUM-1762ai · la barra llega después que el aviso: que se vea entera
  }

  // SCRUM-1297 · copiar el enlace es entregar el presupuesto. El enlace ya está en el portapapeles: si el
  // servidor no contesta, se dice y la ficha se queda como estaba. Volver a copiar no apunta dos veces.
  async function apuntarEnlaceCopiado(quote) {
    let r;
    try {
      r = await apiRequest("/admin/quotes/" + quote.id + "/enlace-copiado", { method: "POST" });
    } catch {
      showToast(TEXTO_ENLACE_SIN_APUNTAR, 'error');
      return;
    }
    // Si mientras tanto se abrió otra pantalla, no se pinta encima.
    if (r && r.status !== quote.status && page.parentNode === container) await renderQuoteDetailView(container, quote.id);
  }

  function setStatus(type, msg) {
    // SCRUM-1762ai · el lector de pantalla lo dice; al llegar la barra, lee la barra y no otra vez el aviso.
    if (type) statusBox.setAttribute('role', type === 'error' ? 'alert' : 'status');
    else statusBox.removeAttribute('role');
    statusBox.setAttribute('aria-atomic', 'false');
    statusBox.textContent = msg || '';
    statusBox.className = 'alert';
    if (type === 'error') statusBox.classList.add('error');
    if (type === 'success') statusBox.classList.add('success');
    statusBox.style.display = type || msg ? 'block' : 'none';
  }

  // SCRUM-1762aj · casi todo se pulsa por debajo de la caja de avisos: lo que dice esta ficha va por aquí. Sin esto se pinta
  // fuera de la pantalla y parece que el botón no hace nada.
  function irAlAviso() {
    if (typeof statusBox.scrollIntoView === 'function') statusBox.scrollIntoView({ block: 'nearest' }); // SCRUM-1233q
  }
  function avisarALaVista(type, msg) {
    setStatus(type, msg);
    irAlAviso();
  }

  if (!rawId || !Number.isFinite(id)) {
    setStatus('error', 'ID de presupuesto no válido.');
    console.error('[renderQuoteDetailView] quoteId inválido:', rawId);
    return;
  }

  setStatus('', 'Cargando presupuesto…');

  let quote;
  try {
    quote = await getQuoteDetail(id);
  } catch (err) {
    console.error('[renderQuoteDetailView] error en getQuoteDetail:', err);
    setStatus('error', 'Error cargando presupuesto.');
    return;
  }

  if (!quote) {
    setStatus('error', 'Presupuesto no encontrado.');
    return;
  }

  setStatus('', '');
  if (avisoAlVolver) avisarALaVista('error', avisoAlVolver);

  // A1.2: número por merchant — el h2 se pintó sin número antes del fetch (SCRUM-1482);
  // al cargar, se le pone el número visible (y se corrige el título de la vista).
  // SCRUM-1444j · lo manda HECHO el servidor, con su revisión y su almohadilla («#12.1»).
  const numeroDelTitulo = quote.numeroVisible || `#${quote.number ?? id}`;
  // SCRUM-1487 · la palabra del documento se LEE del locale («Presupuesto» en ES y AR, «Cotización»
  // en MX, CO, PE y CL), igual que la cabecera de mientras carga.
  // SCRUM-1482 · y es también, sola, el título provisional que escribe el router (`app.js`): ya
  // no lleva el id de la ruta. Los dos van juntos; el enganche lo ejecuta el caso 7 de `scrum832`.
  const palabraDelDocumento = (window.appLocale && window.appLocale.quote) || '';
  const h2 = headLeft.querySelector('h2');
  if (h2) h2.textContent = `${palabraDelDocumento} ${numeroDelTitulo}`;
  // SCRUM-1495 · el título de la vista es de la ficha que está MONTADA. Que sea el provisional sólo
  // dice que parece de un presupuesto, no de cuál: si se abrió otra ficha (u otra vista) mientras
  // ésta cargaba, `page` ya no cuelga del hueco y esta respuesta llega tarde: no toca nada. Y sólo
  // corrige el provisional EXACTO: un título que ya lleva su número, o el de otra vista, no casa.
  const viewTitleEl = document.getElementById('view-title');
  const sigueMontada = page.parentNode === container;
  if (viewTitleEl && sigueMontada && palabraDelDocumento && viewTitleEl.textContent === palabraDelDocumento) {
    viewTitleEl.textContent = `${palabraDelDocumento} ${numeroDelTitulo}`;
  }

  const st = String(quote.status || '').toLowerCase();
  const cur = quote.currency;
  // SCRUM-1762al · facturar, el mantenimiento, las etiquetas y los gastos son solo de administrador en el servidor
  // (`requireRole('admin')`): a otro rol no se le ofrece lo que le va a rechazar.
  const esAdministrador = window.appUserRole === 'admin';

  // ── SCRUM-1273 · ARCHIVAR ───────────────────────────────────
  // Archivar es una cuestión de VISTA: saca el presupuesto de la lista y nada más. No toca el
  // estado, ni el enlace del cliente, ni las cifras (c.19605, decisión 2). Cuándo se ofrece lo dice
  // la tabla (`btnArchivar`), no esta pantalla: sin la tabla cargada, no se ofrece. Va en la
  // cabecera, y DÓNDE también lo dice la tabla: `overflow` → dentro del «⋯» (SCRUM-1917b).
  const archivoBox = document.createElement('div');
  page.appendChild(archivoBox);
  let archivarBtn = null;

  // SCRUM-1922 · UN SOLO «⋯» en la cabecera. «Archivar» y «Eliminar presupuesto» van donde diga la
  // tabla; las que digan `overflow` comparten este menú (dos «⋯» serían dos menús para lo mismo). Se
  // rehace entero cuando cambia lo que lleva: `overflowMenu` fija sus ítems al crearse.
  // Sin el componente, no se pinta (falla CERRADO): un botón visible sería otra divergencia.
  const enMasAcciones = { archivar: null, eliminar: null };
  let masAcciones = null;
  function pintarMasAcciones() {
    if (masAcciones) { masAcciones.remove(); masAcciones = null; }
    const items = [enMasAcciones.archivar, enMasAcciones.eliminar].filter(Boolean);
    if (!items.length || typeof window.overflowMenu !== 'function') return;
    masAcciones = window.overflowMenu(items);
    headRight.insertBefore(masAcciones, backBtn);
  }

  async function cambiarArchivo(archivar, boton) {
    const pregunta = st === 'accepted' ? TEXTOS_ARCHIVO.confirmarAceptado : TEXTOS_ARCHIVO.confirmar;
    if (archivar && !window.confirm(pregunta)) return;
    boton.disabled = true;
    try {
      const r = await apiRequest(`/admin/quotes/${quote.id}/${archivar ? 'archivar' : 'desarchivar'}`, { method: 'POST' });
      quote.archivedAt = archivar ? ((r && r.archivedAt) || new Date().toISOString()) : null;
      pintarArchivo();
      avisarALaVista('success', archivar ? TEXTOS_ARCHIVO.archivado : TEXTOS_ARCHIVO.desarchivado);
      // SCRUM-1762bf · esta ficha ya no está: se dice flotando, y si se ha vuelto a ella se pone al día.
      if (page.isConnected === false) { showToast(statusBox.textContent); if (sigueAqui()) renderQuoteDetailView(container, id); }
    } catch (err) {
      // Un POST vencido es «no sé si llegó» (SCRUM-459): decir «no se pudo» podría ser falso. La
      // ficha se vuelve a leer del servidor, que es quien sabe si quedó archivado.
      if (err && err.incierto) { if (sigueAqui()) renderQuoteDetailView(container, id); else avisarQueNoSeSabe(); return; }
      boton.disabled = false;
      // El 409 de archivar trae su motivo para una persona (T10); sin él, el texto de la pantalla.
      avisarALaVista('error', mensajeParaPersona(err, archivar ? TEXTOS_ARCHIVO.errorArchivar : TEXTOS_ARCHIVO.errorDesarchivar));
      avisarSiNoSeVe(statusBox); // SCRUM-1762bf
    }
  }

  // Archivar y desarchivar son SÓLO de admin (`requireRole('admin')`, c.19655): la misma comparación
  // que la ruta. A otro rol no se le ofrece el botón, porque su 403 haría leer «Inténtalo de nuevo» y
  // reintentar no sirve (c.19728). El aviso de archivado sí lo ve: es cierto para él también.
  const puedeArchivar = window.appUserRole === 'admin';

  function pintarArchivo() {
    archivoBox.innerHTML = '';
    archivoBox.className = '';
    if (archivarBtn) { archivarBtn.remove(); archivarBtn = null; }
    enMasAcciones.archivar = null;
    pintarMasAcciones();
    if (quote.archivedAt) {
      archivoBox.className = 'detail-section';
      const aviso = document.createElement('div');
      aviso.className = 'alert info';
      aviso.setAttribute('data-archivo', 'aviso');
      const texto = document.createElement('span');
      texto.textContent = TEXTOS_ARCHIVO.avisoArchivado;
      aviso.appendChild(texto);
      if (puedeArchivar) {
        const btnDesarchivar = document.createElement('button');
        btnDesarchivar.className = 'btn-secondary btn-sm';
        btnDesarchivar.setAttribute('data-archivo', 'desarchivar');
        btnDesarchivar.textContent = TEXTOS_ARCHIVO.desarchivar;
        btnDesarchivar.addEventListener('click', () => cambiarArchivo(false, btnDesarchivar));
        aviso.append(' ', btnDesarchivar);
      }
      archivoBox.appendChild(aviso);
      return;
    }
    if (!puedeArchivar) return;
    const destino = typeof window.destinoAccionPresupuesto === 'function'
      ? window.destinoAccionPresupuesto('btnArchivar', st) : null;
    const rotulo = window.QUOTE_ACTION_ROTULOS && window.QUOTE_ACTION_ROTULOS.btnArchivar;
    if (!destino || destino === 'oculta' || !rotulo) return;
    const boton = document.createElement('button');
    boton.className = 'btn-secondary btn-sm';
    boton.setAttribute('data-accion', 'btnArchivar');
    boton.textContent = rotulo;
    boton.addEventListener('click', () => cambiarArchivo(true, boton));
    // SCRUM-1917b (plan SCRUM-1917 c.23136) · TABLA = PANTALLA también en el destino: si la tabla dice
    // `overflow`, «Archivar» va dentro del «⋯» de la casa (`overflowMenu`, SCRUM-31, AB3), no como
    // botón visible. Con otro destino visible, botón como hasta ahora.
    // SCRUM-1922 · ese «⋯» es el de la cabecera, compartido con «Eliminar» (`pintarMasAcciones`).
    if (destino === 'overflow') {
      enMasAcciones.archivar = boton;
      pintarMasAcciones();
    } else {
      archivarBtn = boton;
      headRight.insertBefore(archivarBtn, masAcciones || backBtn);
    }
  }
  pintarArchivo();

  // ── SCRUM-1897b · ELIMINAR ──────────────────────────────────
  // Borra el presupuesto de verdad (`DELETE /admin/quotes/:id`, SCRUM-1897). Se OFRECE sólo cuando el
  // servidor lo va a aceptar: admin (la ruta es `requireRole('admin')`), un estado que la tabla deja
  // (`btnEliminar`: todos menos `accepted`), sin facturas y sin cobro. Los 409 quedan para la carrera
  // (algo cambió entre pintar y pulsar), con su texto. FAIL-CLOSED: si la ficha no trae `invoices`
  // como lista o `charge` como null explícito (un servidor viejo), no se ofrece.
  // Un 409 del borrado no cambia la oferta de «Archivar»: ésa la decide la tabla por estado (SCRUM-1917b).
  const eliminarBox = document.createElement('div');
  page.appendChild(eliminarBox);
  const decisionAceptada = !!(quote.decision && quote.decision.acceptedAt);
  const destinoEliminar = typeof window.destinoAccionPresupuesto === 'function'
    ? window.destinoAccionPresupuesto('btnEliminar', st) : null;
  const rotuloEliminar = window.QUOTE_ACTION_ROTULOS && window.QUOTE_ACTION_ROTULOS.btnEliminar;
  const puedeEliminar = window.appUserRole === 'admin'
    && !!destinoEliminar && destinoEliminar !== 'oculta' && !!rotuloEliminar
    && (destinoEliminar !== 'overflow' || typeof window.overflowMenu === 'function') // SCRUM-1922: sin «⋯», no se ofrece
    && Array.isArray(quote.invoices) && quote.invoices.length === 0
    && quote.charge === null && !decisionAceptada;

  if (puedeEliminar) {
    const eliminarBtn = document.createElement('button');
    eliminarBtn.className = 'btn-secondary btn-sm';
    eliminarBtn.setAttribute('data-accion', 'btnEliminar');
    eliminarBtn.textContent = rotuloEliminar;
    // SCRUM-1922 · DÓNDE lo dice la tabla: `overflow` → el «⋯» de la cabecera, con «Archivar»; si no,
    // botón en la fila (en `rejected`, la secundaria que quedaba libre). Firma nº28: «en la cabecera».
    if (destinoEliminar === 'overflow') {
      enMasAcciones.eliminar = eliminarBtn;
      pintarMasAcciones();
    } else {
      headRight.insertBefore(eliminarBtn, masAcciones || backBtn);
    }
    // Ya no es borrable: fuera de la fila y fuera del «⋯» (que fija sus ítems al crearse).
    const quitarEliminar = () => {
      eliminarBtn.remove();
      if (enMasAcciones.eliminar === eliminarBtn) { enMasAcciones.eliminar = null; pintarMasAcciones(); }
    };

    // La confirmación EN LA PÁGINA, con el patrón de SCRUM-993: `.alert.info` + `.alb-confirmar-fila`.
    const confirmar = document.createElement('div');
    confirmar.className = 'alert info';
    confirmar.hidden = true;
    confirmar.setAttribute('data-eliminar', 'confirmar');
    const pregunta = document.createElement('p');
    pregunta.textContent = TEXTOS_ELIMINAR.confirmar;
    const fila = document.createElement('div');
    fila.className = 'alb-confirmar-fila';
    const siEliminar = document.createElement('button');
    siEliminar.type = 'button';
    siEliminar.className = 'btn btn-danger job-toolbar-btn-44';
    siEliminar.setAttribute('data-eliminar', 'si');
    siEliminar.textContent = rotuloEliminar;
    const noEliminar = document.createElement('button');
    noEliminar.type = 'button';
    noEliminar.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    noEliminar.setAttribute('data-eliminar', 'cancelar');
    noEliminar.textContent = TEXTOS_ELIMINAR.cancelar;
    fila.appendChild(siEliminar);
    fila.appendChild(noEliminar);
    confirmar.appendChild(pregunta);
    confirmar.appendChild(fila);
    eliminarBox.className = 'detail-section';
    eliminarBox.appendChild(confirmar);
    // SCRUM-2155 · la caja tiene relleno: oculta con su contenido, o deja una franja vacía sobre «Estado».
    const ajustarCaja = () => { eliminarBox.hidden = confirmar.hidden; };
    ajustarCaja();

    eliminarBtn.addEventListener('click', () => {
      setStatus('', '');
      eliminarBtn.disabled = true;
      confirmar.hidden = false;
      ajustarCaja();
    });
    noEliminar.addEventListener('click', () => {
      confirmar.hidden = true;
      ajustarCaja();
      eliminarBtn.disabled = false;
    });

    // `disabled` solo no basta (medido en SCRUM-1780: un `click()` lo atraviesa): bandera de vuelo.
    let eliminando = false;
    siEliminar.addEventListener('click', async () => {
      if (eliminando) return;
      eliminando = true;
      siEliminar.disabled = true;
      noEliminar.disabled = true;
      try {
        await apiRequest(`/admin/quotes/${quote.id}`, { method: 'DELETE' });
        if (typeof showToast === 'function') showToast(TEXTOS_ELIMINAR.eliminado);
        if (!sigueAqui()) return; // SCRUM-1762bf
        const viewTitle = document.getElementById('view-title');
        if (viewTitle) viewTitle.textContent = 'Presupuestos';
        if (window.renderAppView) window.renderAppView('quotes-list');
        else renderQuotesListView(container);
      } catch (err) {
        // Un DELETE vencido es «no sé si llegó» (SCRUM-459): la ficha se vuelve a leer del servidor.
        if (err && err.incierto) { if (sigueAqui()) renderQuoteDetailView(container, id); else avisarQueNoSeSabe(); return; }
        eliminando = false;
        confirmar.hidden = true;
        ajustarCaja();
        const codigo = err && err.code;
        const motivo = err && err.status === 404
          ? TEXTOS_ELIMINAR.noExiste
          : (err && err.status === 409 && TEXTOS_ELIMINAR[codigo]) || null;
        if (motivo) {
          // El presupuesto ya no es borrable (o ya no está): no se vuelve a ofrecer.
          quitarEliminar();
          avisarALaVista('error', motivo);
          avisarSiNoSeVe(statusBox); // SCRUM-1762bf
        } else {
          siEliminar.disabled = false;
          noEliminar.disabled = false;
          eliminarBtn.disabled = false;
          avisarALaVista('error', mensajeParaPersona(err, TEXTOS_ELIMINAR.error));
          avisarSiNoSeVe(statusBox); // SCRUM-1762bf
        }
      }
    });
  }

  // ── Sección: ESTADO + TOTAL destacado + timeline ────────────
  const summarySec = document.createElement('div');
  summarySec.className = 'detail-section';
  page.appendChild(summarySec);

  const summaryRow = document.createElement('div');
  summaryRow.className = 'detail-summary';
  summarySec.appendChild(summaryRow);

  // Izq: estado
  const stateBlock = document.createElement('div');
  const stateLabel = document.createElement('div');
  stateLabel.className = 'detail-total-label';
  stateLabel.textContent = 'Estado';
  stateBlock.appendChild(stateLabel);

  // 🔴 SCRUM-820 (encima de d03b1950) · EL MISMO DEFECTO, UN CLIC MÁS ADENTRO.
  //
  // Esta ficha es a donde llega el profesional al pinchar una fila de la lista, y tenía COPIADO el
  // mismo ternario con `st.toUpperCase()`: pintaba `ACCEPTED` cuando la lista, ya arreglada, decía
  // «Aceptado». Arreglar sólo la lista **mueve la contradicción un clic** en vez de cerrarla — y la
  // deja en el sitio donde el jefe mira para decidir.
  //
  // El barrido por AST lo cazó: era el único `st.toUpperCase()` que quedaba en un camino de
  // presupuesto después de d03b1950.
  const meta = quoteStatusMeta(st);
  const statusSpan = document.createElement('span');
  statusSpan.className = 'status-pill ' + meta.pillClass;
  statusSpan.textContent = meta.label;
  stateBlock.appendChild(statusSpan);

  // WA-0b: chip de entrega del WhatsApp del presupuesto (J4)
  const waChipHtml = window.waDeliveryChip && window.waDeliveryChip(quote.waDelivery);
  if (waChipHtml) {
    const wrap = document.createElement('span');
    wrap.style.cssText = 'margin-left:8px';
    wrap.innerHTML = waChipHtml;
    stateBlock.appendChild(wrap);
  }
  // SCRUM-2155 · y la del correo, con la misma forma: sale del último intento.
  const correoChipHtml = window.correoDeliveryChip && window.correoDeliveryChip(quote.ultimoCorreo);
  if (correoChipHtml) {
    const wrap = document.createElement('span');
    wrap.className = 'detail-chip-correo';
    wrap.innerHTML = correoChipHtml;
    stateBlock.appendChild(wrap);
  }
  summaryRow.appendChild(stateBlock);

  // SCRUM-2155 · el rótulo del importe dice qué es ese dinero. Solo en un aceptado del que YaQu lleva la
  // cuenta (puede facturar, o ya facturó): en modo justificante no se sabe qué falta y se queda «Total».
  // SCRUM-1762ah · y solo para quien ve el cobro: el operario lee «Total» y su importe.
  const cobro = cobroDelPresupuesto(quote);
  const llevaCuenta = veElCobro() && st === 'accepted' && cobro.fiable
    && ((typeof window.facturaFiscalDisponible === 'function' && window.facturaFiscalDisponible()) || cobro.hayFacturas);
  // Con una parte cobrada, lo que falta solo se pinta si es un importe que manda el servidor.
  const aMedias = llevaCuenta && cobro.pagadas.length > 0 && !cobro.completo && cobro.falta !== null;
  let rotuloImporte = 'Total';
  if (llevaCuenta && cobro.completo) rotuloImporte = 'Cobrado';
  else if (llevaCuenta && (aMedias || cobro.pagadas.length === 0)) rotuloImporte = 'Te falta por cobrar';

  // Der: total destacado (Regla del Importe)
  const totalBlock = document.createElement('div');
  totalBlock.style.textAlign = 'right';
  totalBlock.innerHTML =
    `<div class="detail-total-label">${rotuloImporte}</div>` +
    `<div class="detail-total-amount">${fmtQuoteMoney(aMedias ? cobro.falta.importe : quote.total, cur)}</div>`;
  summaryRow.appendChild(totalBlock);

  // SCRUM-2155 · la situación, con palabras (forma del boceto de SCRUM-2154).
  const frasesSituacion = [];
  const reboto = ultimoCorreoRebotado(quote);
  // Un borrador del que consta un correo que salió o rebotó SÍ se envió desde YaQu.
  if (st === 'draft' && quote.correoEnviado !== true && !reboto) frasesSituacion.push('No consta que lo hayas enviado desde YaQu.');
  else if (llevaCuenta && !cobro.completo && cobro.pagadas.length === 1) frasesSituacion.push(`Cobrado ${fmtQuoteMoney(cobro.pagadas[0].total, cur)} de ${fmtQuoteMoney(quote.total, cur)}`);
  // SCRUM-1558 (b) · frase firmada en c.22575. Contestado ya el presupuesto, reenviarlo no sirve de nada.
  if (reboto && !['accepted', 'rejected'].includes(st)) frasesSituacion.push('El email no llegó: la dirección de tu cliente lo ha rechazado. Revisa su email o envíale el enlace por WhatsApp.');
  if (frasesSituacion.length) {
    const situacion = document.createElement('div');
    situacion.className = 'detail-situacion';
    frasesSituacion.forEach((frase) => {
      const p = document.createElement('p');
      p.textContent = frase;
      situacion.appendChild(p);
    });
    summarySec.appendChild(situacion);
  }

  // Timeline visual del estado
  summarySec.appendChild(buildStatusTimeline(quote));

  // Badge Good/Better/Best
  if (quote.tiers && quote.tiers.length > 0) {
    const tierLabels = { good: 'Básico', better: 'Estándar', best: 'Premium' };
    const chosen = quote.selectedTierId ? tierLabels[quote.selectedTierId] || quote.selectedTierId : null;
    const tierBadge = document.createElement('div');
    tierBadge.style.marginTop = '14px';
    // SCRUM-1487b · la palabra del documento, la misma de la cabecera (no concuerda con nada del rótulo).
    tierBadge.innerHTML = `
      <div class="pfic-tramos-nota">${palabraDelDocumento} con 3 opciones</div>
      <div class="pfic-tramos">
        ${quote.tiers.map((t) => `
          <span class="pfic-tramo${t.id === quote.selectedTierId ? ' pfic-tramo--elegido' : t.recommended ? ' pfic-tramo--recomendado' : ''}">
            ${t.label} — ${fmtQuoteMoney(t.total, cur)}${t.id === quote.selectedTierId ? ' ✓' : ''}
          </span>`).join('')}
      </div>
      ${chosen ? `<div class="pfic-tramo-elegido">Cliente eligió: ${chosen}</div>` : ''}
    `;
    summarySec.appendChild(tierBadge);
    const btnPlantilla = window.plantillaConOpciones.boton(quote, (texto) => avisarALaVista('success', texto));
    if (btnPlantilla) summarySec.appendChild(btnPlantilla); // SCRUM-1545d
  }

  // Firma digital — compacta y en línea (la firma completa va en el PDF)
  // SCRUM-892 · `firmaConTrazo` lo decide el servidor con el criterio de píxeles: una fila con
  // `signatureUrl = "data:,"` NO es una firma y aquí no se afirma que lo sea.
  if (quote.signatureUrl && quote.firmaConTrazo === true) {
    const sigBadge = document.createElement('div');
    sigBadge.className = 'sig-row';
    sigBadge.innerHTML = `
      <span class="pfic-firmado">
        ✅ Firmado digitalmente
      </span>
      <img src="${quote.signatureUrl}" alt="Firma del cliente" class="pfic-firma"/>
      <span class="pfic-firma-nota">La firma va incluida en el PDF.</span>
    `;
    summarySec.appendChild(sigBadge);
  }

  // ── Sección: ACCIONES (A1.1 + A2.2 — UN CTA primario según estado) ──
  // A1.1 desatascó el draft (enviar desde el detalle). A2.2 lo convierte en la
  // guía de la pantalla: cada estado tiene SU siguiente paso obvio (WOW#2):
  //   draft    → 📤 Enviar por WhatsApp (verde)
  //   sent     → marcar decisión (panel) + ↻ Reenviar (secundario)
  //   accepted → 💰 Cobrar (genera la factura según condiciones)
  //   cobrado  → 🧾 Ver justificante
  const invoicesForCta = facturasQueValenDe(quote);
  const paidInvCta = invoicesForCta.find((i) => String(i.status).toLowerCase() === 'paid');
  const pendingInvCta = invoicesForCta.find((i) => String(i.status).toLowerCase() === 'pending');
  // SCRUM-1762as · al operario le llegan sin estado de cobro: su siguiente paso es abrirla.
  const invSinCobroCta = invoicesForCta.find((i) => i.status === undefined);
  // SCRUM-2155 · cobrada una parte, ver la factura YA cobrada no es el siguiente paso: es hacer la que
  // falta.
  const faltaFacturar = esAdministrador && quedaOtraFactura(quote)
    && typeof window.facturaFiscalDisponible === 'function' && window.facturaFiscalDisponible();

  if (st === 'draft' || st === 'sent' || st === 'accepted') {
    // UX (feedback fundador): el CTA vive DENTRO de la tarjeta de resumen —
    // estado → timeline → siguiente paso, sin secciones sueltas escalonadas.
    const actionsSec = document.createElement('div');
    actionsSec.className = 'detail-next';
    actionsSec.innerHTML = '<div class="detail-next-label">Siguiente paso</div>';

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;align-items:center';
    actionsSec.appendChild(actions);

    // A2.2: CTA de cobro para presupuestos aceptados (delega en el botón de la
    // sección Facturas, que ya sabe qué factura toca según paymentTerms).
    if (st === 'accepted') {
      const ofrecerFactura = () => {
        // SCRUM-1160 · este botón delega en el de la sección Facturas, y en modo justificante esa
        // factura no existe: el servidor corta con 409 `facturacion_no_disponible` y la pantalla
        // acababa enseñando su marcador. Mismo criterio y misma comprobación que los albaranes
        // (`albaranAccion.js:65`, `jobDetailView.js:1540`): falla cerrado y el botón no se pinta.
        const btnCollect = document.createElement('button');
        btnCollect.className = 'btn-primary';
        // SCRUM-984 · la acción de la pantalla lleva el id de SU fila en `QUOTE_ACTION_REGISTRY`,
        // para que un guard compare tabla y pantalla por identidad y no por texto.
        btnCollect.setAttribute('data-accion', 'btnCobrar');
        // SCRUM-2155 · decía «Cobrar ahora» y lo que hacía era emitir. Dice lo que hace.
        btnCollect.textContent = tocaLaSegundaFactura(quote) ? FACTURAR_TEXTOS.segunda : FACTURAR_TEXTOS.primera;
        btnCollect.addEventListener('click', () => {
          const gen = document.getElementById('btn-generate-invoice');
          if (gen && !gen.disabled) { gen.scrollIntoView({ block: 'center' }); gen.click(); }
          else if (gen) gen.scrollIntoView({ block: 'center' });
        });
        seguirEnMarcha('factura-presupuesto:' + quote.id, btnCollect, 'Generando…'); // SCRUM-1762ax · la ficha se ha vuelto a pintar
        actions.appendChild(btnCollect);
      };
      // SCRUM-1762ah · quien no ve el cobro abre la pendiente con el mismo botón que la cobrada.
      const verFactura = (paidInvCta) => {
        const btnReceipt = document.createElement('button');
        btnReceipt.className = 'btn-primary';
        // SCRUM-1257 · P6, firmado en el comentario 17444: el documento cobrado es una FACTURA salvo en
        // un `J-` antiguo, que conserva su rótulo (no se llama factura a lo que no lo es: SCRUM-1252).
        btnReceipt.textContent = tipoDeFactura(paidInvCta) === 'factura' ? '🧾 Ver factura' : '🧾 Ver justificante';
        btnReceipt.addEventListener('click', () => {
          if (window.renderAppView) window.renderAppView('invoice-detail', { invoiceId: paidInvCta.id });
        });
        actions.appendChild(btnReceipt);
      };
      if (invSinCobroCta) {
        verFactura(invSinCobroCta);
      } else if (paidInvCta && !pendingInvCta && faltaFacturar) {
        ofrecerFactura(); // SCRUM-2155 · la que falta
      } else if (paidInvCta && !pendingInvCta) {
        verFactura(paidInvCta);
      } else if (pendingInvCta && !veElCobro()) {
        verFactura(pendingInvCta);
      } else if (pendingInvCta) {
        const btnPend = document.createElement('button');
        btnPend.className = 'btn-primary';
        btnPend.textContent = '💰 Ver cobro pendiente';
        btnPend.addEventListener('click', () => {
          if (window.renderAppView) window.renderAppView('invoice-detail', { invoiceId: pendingInvCta.id });
        });
        actions.appendChild(btnPend);
      } else if (esAdministrador && typeof window.facturaFiscalDisponible === 'function' && window.facturaFiscalDisponible()) {
        ofrecerFactura();
      }

      // SCRUM-984 · DEL PRESUPUESTO ACEPTADO AL ALBARÁN, CON UN TOQUE. Aterriza en la ficha del
      // Trabajo con la hoja de alta ya abierta —la MISMA llamada que hace el buscador de Albaranes
      // (`albaranesView.js`, ALB-01)—: aquí no se crea nada y el alta sigue teniendo su única puerta.
      // A dónde ir lo decide el servidor con la regla del buscador (`albaranOrigen`: hay un Trabajo con
      // ESTE presupuesto de origen y quien mira puede verlo). Sin a dónde ir, el botón NO SE PINTA: no
      // hay texto firmado que explique por qué no se puede, y un control que no puede explicarse se
      // quita en vez de deshabilitarse. El rótulo se lee de su fuente única (`atajoNuevo`).
      const origenAlbaran = quote.albaranOrigen;
      const rotuloAlbaran = window.atajoNuevo ? window.atajoNuevo.textoDe('albaranes') : '';
      if (origenAlbaran && origenAlbaran.elegible === true && origenAlbaran.jobId != null && rotuloAlbaran) {
        const btnAlbaran = document.createElement('button');
        btnAlbaran.className = 'btn-secondary btn-sm';
        btnAlbaran.setAttribute('data-accion', 'btnNuevoAlbaran');
        btnAlbaran.textContent = rotuloAlbaran;
        btnAlbaran.addEventListener('click', () => {
          if (window.renderAppView) {
            window.renderAppView('jobs-detail', { jobId: origenAlbaran.jobId, altaAlbaran: { quoteId: quote.id } });
          }
        });
        actions.appendChild(btnAlbaran);
      }
      // SCRUM-1160 · en modo justificante y sin Trabajo de origen, aquí no queda ninguna acción: un
      // «Siguiente paso» con nada debajo es un rótulo que promete algo que no está. No se pinta.
      if (actions.children.length > 0) summarySec.appendChild(actionsSec);

      // A15.1 (MANT-1, tras flag): recordatorio de mantenimiento — solo si el
      // server lo ofrece (flag ON + línea mantenible del gremio o plan ya creado).
      const mantBlock = buildMaintenanceBlock(quote, container, sigueAqui);
      if (mantBlock) summarySec.appendChild(mantBlock);
    }

    if (st === 'draft' || st === 'sent') {
    const isDraft = st === 'draft';
    const btnSend = document.createElement('button');
    // Regla de Una Sola Voz: para un draft, enviar es EL botón verde primario.
    btnSend.className = isDraft ? 'btn-primary' : 'btn-secondary btn-sm';
    btnSend.textContent = isDraft ? '📤 Enviar por WhatsApp' : '↻ Reenviar por WhatsApp';

    // SCRUM-1163 · ¿hay ALGÚN número (móvil o fijo)? Lo dice el servidor (`tieneNumeroDeContacto`,
    // SCRUM-1166) con la misma función que usa el envío: la pantalla no decide por su cuenta. Si el
    // dato no llega (un servidor anterior), se queda el criterio de siempre, `phone`.
    const c = quote.customer || {};
    const hasPhone = typeof c.tieneNumeroDeContacto === 'boolean' ? c.tieneNumeroDeContacto : !!c.phone;
    if (!hasPhone) {
      btnSend.className = 'btn-secondary btn-sm'; // SCRUM-2155 · lo que no se puede hacer no es la primaria
      btnSend.disabled = true;
      btnSend.title = 'El cliente no tiene teléfono de WhatsApp configurado.';
    }

    btnSend.addEventListener('click', async () => {
      if (!hasPhone) return;
      // S2 · SCRUM-1907b · el destinatario a la vista ANTES del POST; sin confirmar (o sin pieza), no sale.
      const confirmado = typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
        que: 'presupuesto', canal: 'whatsapp', nombre: c.name, contacto: window.numeroDeWhatsApp(c), junto: btnSend,
      });
      if (!confirmado) return;
      btnSend.disabled = true;
      const original = btnSend.textContent;
      btnSend.textContent = 'Enviando…';
      const map = {
        customer_missing_phone: 'Este cliente no tiene teléfono; añádelo para enviar por WhatsApp.',
        invalid_phone_format: 'El teléfono del cliente no tiene un formato válido.',
        pending_approval: 'Este presupuesto está pendiente de aprobación; apruébalo antes de enviarlo.',
      };
      try {
        const res = await fetch(`/admin/quotes/${quote.id}/send-whatsapp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const noSeSabe = envioSinRespuestaClara({ status: res.status, data }); // SCRUM-2202e
          if (noSeSabe) { avisarALaVista('error', ENVIO_NO_SE_SABE.presupuestoWhatsApp); avisoDeNoSeSabe(statusBox); }
          else avisarALaVista('error', map[data.error] || ('No se pudo enviar: ' + mensajeParaPersona({ data }, 'inténtalo de nuevo'))); avisarSiNoSeVe(statusBox); // SCRUM-1762bf
          if (data.error !== 'quote_has_newer_version') showWaFallback(quote, () => btnSend.click(), { noSeSabe }); // A20.5 · SCRUM-1444m: la sustituida no se ofrece
          btnSend.disabled = false;
          btnSend.textContent = original;
          return;
        }
        // P3-2/J5: Meta puede rechazar con 200 + sent:false + mensaje legible → reintentar.
        if (!waSendFailed(data)) {
          showToast('Presupuesto enviado por WhatsApp.'); // SCRUM-1762ai · en la caja se lo llevaba el repintado
          if (sigueAqui()) await renderQuoteDetailView(container, quote.id); // el estado pasa a `sent`
        } else {
          setStatus('error', data.message || 'No se pudo enviar por WhatsApp — copia el enlace y mándaselo por SMS o llámale.');
          const noSeSabe = data.error === 'whatsapp_send_failed'; // SCRUM-2202b · aquí ese código es «no sabemos si ha salido»
          if (noSeSabe) avisoDeNoSeSabe(statusBox);
          irAlAviso(); // SCRUM-1762ai · WhatsApp no salió
          avisarSiNoSeVe(statusBox); // SCRUM-1762bf
          showWaFallback(quote, () => btnSend.click(), { noSeSabe }); // A20.5 (incl. 131026: número sin WhatsApp)
          btnSend.disabled = false;
          btnSend.textContent = original;
        }
      } catch (err) {
        setStatus('error', mensajeParaPersona(err, ENVIO_NO_SE_SABE.presupuestoWhatsApp));
        avisoDeNoSeSabe(statusBox); // SCRUM-2202e · WhatsApp sin red
        irAlAviso(); // SCRUM-1762ai · WhatsApp sin red
        avisarSiNoSeVe(statusBox); // SCRUM-1762bf
        showWaFallback(quote, () => btnSend.click(), { noSeSabe: true }); // A20.5
        btnSend.disabled = false;
        btnSend.textContent = original;
      }
    });

    actions.appendChild(btnSend);

    // Enviar por correo (feedback fundador): junto al de WhatsApp. Reutiliza el
    // endpoint /send-email (Resend, link a /pay/quote/:token, draft → sent).
    const hasEmail = !!(quote.customer && quote.customer.email);
    const btnEmail = document.createElement('button');
    btnEmail.className = isDraft && !hasPhone && hasEmail ? 'btn-primary' : 'btn-secondary btn-sm';
    btnEmail.textContent = isDraft ? '✉️ Enviar por correo' : '↻ Reenviar por correo';
    if (!hasEmail) {
      btnEmail.disabled = true;
      btnEmail.title = 'El cliente no tiene email configurado.';
    }
    btnEmail.addEventListener('click', async () => {
      if (!hasEmail) return;
      // S2 · SCRUM-1907b · ídem, por correo.
      const confirmado = typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
        que: 'presupuesto', canal: 'correo', nombre: quote.customer.name, contacto: quote.customer.email, junto: btnEmail,
      });
      if (!confirmado) return;
      btnEmail.disabled = true;
      const original = btnEmail.textContent;
      btnEmail.textContent = 'Enviando…';
      try {
        const res = await fetch(`/admin/quotes/${quote.id}/send-email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        const data = await res.json().catch(() => ({}));
        // SCRUM-126: res.ok cubre las precondiciones (400/404). waSendFailed cubre el
        // soft-fail (siempre 200 + sent:false).
        if (res.ok && !waSendFailed(data)) {
          showToast('Presupuesto enviado por correo.'); // SCRUM-1762ai · en la caja se lo llevaba el repintado
          if (sigueAqui()) await renderQuoteDetailView(container, quote.id); // draft → sent
        } else {
          const map = {
            customer_missing_email: 'Este cliente no tiene email; añádelo para enviar por correo.',
            pending_approval: 'Este presupuesto está pendiente de aprobación; apruébalo antes de enviarlo.',
            not_found: 'No se encontró el presupuesto.',
          };
          const sinRespuesta = envioSinRespuestaClara({ status: res.status, data }); // SCRUM-2202e
          setStatus('error', data.message || map[data.error] || (sinRespuesta ? ENVIO_NO_SE_SABE.presupuestoCorreo : 'No se pudo enviar por correo — inténtalo de nuevo.'));
          if (sinRespuesta) avisoDeNoSeSabe(statusBox);
          if (data.error === 'email_send_failed') avisoDeNoSeSabe(statusBox); // SCRUM-2202b
          irAlAviso(); // SCRUM-1762ai · correo no salió
          avisarSiNoSeVe(statusBox); // SCRUM-1762bf
          btnEmail.disabled = false;
          btnEmail.textContent = original;
        }
      } catch (err) {
        setStatus('error', mensajeParaPersona(err, ENVIO_NO_SE_SABE.presupuestoCorreo));
        avisoDeNoSeSabe(statusBox); // SCRUM-2202e · correo sin red
        irAlAviso(); // SCRUM-1762ai · correo sin red
        avisarSiNoSeVe(statusBox); // SCRUM-1762bf
        btnEmail.disabled = false;
        btnEmail.textContent = original;
      }
    });
    actions.appendChild(btnEmail);
    if (!hasPhone) actionsSec.appendChild(window.avisoSinTelefono(c)); // SCRUM-2155 · el motivo, a la vista

    summarySec.appendChild(actionsSec);
    }
  } else {
    // SCRUM-2155 · los demás estados también tienen siguiente paso, y lo dice la tabla de acciones: la que
    // sea `primaria` en este estado. Sin ninguna que se pueda hacer, el bloque no se pinta.
    const esPrimaria = (accion) => typeof window.destinoAccionPresupuesto === 'function'
      && window.destinoAccionPresupuesto(accion, st) === 'primaria';
    let siguiente = null;
    if (esPrimaria('btnDuplicar')) {
      siguiente = duplicateBtn; // el mismo botón, que baja de la cabecera: no salen dos
      siguiente.className = 'btn-primary';
    } else if (esPrimaria('btnAprobar') && window.appUserRole === 'admin') { // aprobar es de administrador
      siguiente = document.createElement('button');
      siguiente.className = 'btn-primary';
      siguiente.textContent = window.QUOTE_ACTION_ROTULOS.btnAprobar;
      siguiente.addEventListener('click', async () => {
        siguiente.disabled = true;
        try {
          await apiRequest(`/admin/quotes/${quote.id}/approve`, { method: 'POST' });
        } catch {
          avisarALaVista('error', window.TEXTO_ERROR_GENERICO);
          siguiente.disabled = false;
          return;
        }
        await renderQuoteDetailView(container, quote.id);
      });
    }
    if (siguiente) {
      const bloque = document.createElement('div');
      bloque.className = 'detail-next';
      bloque.innerHTML = '<div class="detail-next-label">Siguiente paso</div>';
      const fila = document.createElement('div');
      fila.appendChild(siguiente);
      bloque.appendChild(fila);
      summarySec.appendChild(bloque);
    }
  }

  // ── Sección: CLIENTE + DECISIÓN (dos columnas, menos escalonado) ──
  const c = quote.customer || {};
  const d = quote.decision || {};
  const infoSec = document.createElement('div');
  infoSec.className = 'detail-section';
  const infoGrid = document.createElement('div');
  infoGrid.className = 'detail-2col';
  infoSec.appendChild(infoGrid);

  const custCol = document.createElement('div');
  custCol.innerHTML = '<h3 class="detail-section-title">Cliente</h3>';
  const custDl = document.createElement('dl');
  custDl.className = 'detail-dl';
  addDefRow(custDl, 'Nombre', c.name);
  addDefRow(custDl, 'Teléfono', c.phone);
  addDefRow(custDl, 'Email', c.email);
  if (!custDl.children.length) custDl.innerHTML = '<dd class="pfic-sin-datos">Sin datos de cliente.</dd>';
  custCol.appendChild(custDl);
  infoGrid.appendChild(custCol);

  const decCol = document.createElement('div');
  decCol.innerHTML = '<h3 class="detail-section-title">Decisión</h3>';
  const decDl = document.createElement('dl');
  decDl.className = 'detail-dl';
  addDefRow(decDl, 'Canal', d.decisionChannel);
  addDefRow(decDl, 'Comentario', d.decisionComment);
  addDefRow(decDl, 'Motivo de rechazo', d.rejectionReason);
  addDefRow(decDl, 'Aceptado', d.acceptedAt ? new Date(d.acceptedAt).toLocaleString('es-ES') : null);
  addDefRow(decDl, 'Rechazado', d.rejectedAt ? new Date(d.rejectedAt).toLocaleString('es-ES') : null);
  // SCRUM-34: plan personalizado visible ("{label} {pct}% · …"); presets y "sin
  // condiciones", como hoy. addDefRow usa textContent → label crudo, sin escapes.
  const planText = (quote.hasCustomPlan && Array.isArray(quote.billingPlan) && quote.billingPlan.length)
    ? quote.billingPlan.map((s) => `${s.label} ${fmtNumeroEs(Math.round(s.percent * 10000) / 100)}%`).join(' · ')
    : getPaymentTermsLabel(d.paymentTerms);
  addDefRow(decDl, 'Condiciones de pago', planText);
  if (!decDl.children.length) {
    decDl.innerHTML = '<dd class="pfic-sin-datos">Aún sin decisión registrada.</dd>';
  }
  decCol.appendChild(decDl);
  infoGrid.appendChild(decCol);

  // Registrar decisión manual (residual) — bajo las dos columnas
  if (st === 'draft' || st === 'pending' || st === 'sent') {
    infoSec.appendChild(buildDecisionPanel(quote, d, container, avisarALaVista, st));
  }
  page.appendChild(infoSec);


  // ── SCRUM-597 (DOC-07) · QUIÉN LLEVA ESTE DOCUMENTO ─────────────────────────────────────
  //
  // Categorización, no permiso: dice de quién es el asunto. No cambia quién puede editar ni
  // emitir, y no abre coste ni margen — un técnico asignado sigue sin verlos (P-DOC-3).
  //
  // Todo el cableado vive en `documentoAsignados.js`, compartido con la factura/el presupuesto:
  // metido aquí serían dos copias de la misma pantalla y se separarían a la primera.
  if (typeof cablearAsignadosDeDocumento === 'function') {
    const asigSec = document.createElement('div');
    asigSec.className = 'detail-section';
    asigSec.dataset.seccion = 'asignados';
    page.appendChild(asigSec);
    cablearAsignadosDeDocumento(document, {
      doc: 'quote',
      documentoId: quote.id,
      contenedor: asigSec,
      asignados: quote.asignados, // tal cual: si no llega, la pieza lo dice en vez de leer «no hay nadie» (SCRUM-1762al)
      // Editar es admin-only, igual que el endpoint (`requireRole('admin')`). Al técnico se le
      // pinta en solo lectura con los nombres que ya trae el detalle.
      puedeEditar: window.appUserRole !== 'tecnico' && window.appUserRole !== 'operario',
      pedir: apiRequest,
      avisar: avisarALaVista,
      alGuardar: () => {},
    });
  }

  // ── SCRUM-1206 · LOS DOS TEXTOS DEL DOCUMENTO, LEÍDOS ─────────────────────────────────────
  //
  // El PDF los imprime y la ficha no los enseñaba: el profesional escribía la cabecera y las
  // Observaciones, guardaba, y sólo volvía a verlas descargando el papel o al Duplicar. Van en el
  // ORDEN DEL PAPEL (`pdf.service.ts`): la cabecera encima de los conceptos, las Observaciones
  // debajo de los totales.
  //
  // Los rótulos, firmados por el orquestador (SCRUM-1206, 16-oct-2026, delegación del fundador), los
  // mismos que la mitad del albarán (`albaranDetailView.js`):
  //   · `docHeaderText` va SIN RÓTULO, como en el PDF. «Añadir texto en el documento» es el rótulo
  //     del FORMULARIO: encima de un texto ya guardado se lee como un botón que no hace nada.
  //   · `docFooterText` lleva «Observaciones» porque ES el bloque «Observaciones» del papel
  //     (`pdf.service.ts`, `TITULO_OBSERVACIONES` sobre `docFooterText`). Se LEE de la pieza
  //     (`TD_TITULO_OBSERVACIONES`), no se copia: un literal firmado duplicado deja de ser el mismo
  //     en cuanto alguien cambia uno. En el albarán el mismo bloque es `notas`; aquí, `docFooterText`.
  //
  // El texto lo pinta `textoDelDocumentoPintado`, la pieza que existía para esto (saltos con
  // `pre-line`, por `textContent`). Su contenedor le añade `overflow-wrap`: una URL larga no puede
  // ensanchar la ficha a 360 px. SIN DATO, SIN SECCIÓN: vacío, sólo espacios o `null` no pintan nada.
  const seccionDeTexto = (rotulo, valor, seccion) => {
    if (valor == null || String(valor).trim() === '') return null;
    if (typeof window.textoDelDocumentoPintado !== 'function') return null;
    const sec = document.createElement('div');
    sec.className = 'detail-section';
    sec.dataset.seccion = seccion;
    if (rotulo) {
      const h = document.createElement('h3');
      h.className = 'detail-section-title';
      h.textContent = rotulo;
      sec.appendChild(h);
    }
    const caja = document.createElement('div');
    caja.className = 'quote-doc-texto';
    caja.appendChild(window.textoDelDocumentoPintado(valor));
    sec.appendChild(caja);
    return sec;
  };
  const secCabecera = seccionDeTexto(null, quote.docHeaderText, 'texto-cabecera');
  if (secCabecera) page.appendChild(secCabecera);

  // ── Sección: CONCEPTOS + TOTALES ────────────────────────────
  const concSec = document.createElement('div');
  concSec.className = 'detail-section';
  concSec.innerHTML = '<h3 class="detail-section-title">Conceptos</h3>';
  page.appendChild(concSec);

  // SCRUM-1805e · la MISMA receta que la ficha de factura (SCRUM-1787e): a ≤640 px cada línea se apila
  // —el concepto a todo el ancho, Cant./Precio/IVA/Total debajo con su rótulo— en vez de esconder tres
  // columnas tras el scroll propio de la tabla (medido a 390 px: 2 de 5 a la vista). Cabecera y rótulos
  // (`data-label`) salen de UNA lista, sin un texto nuevo. (No se leen con `th.textContent`: el censo de
  // SCRUM-601 contagia por nombre y marcaba como «deriva del tipo» los botones de facturar de más abajo.)
  // El `style=` del «Total» pasa a una clase (CSP).
  const COLUMNAS = ['Concepto', 'Cant.', 'Precio', 'IVA', 'Total'];
  const table = document.createElement('table');
  table.className = 'table quote-conceptos-tabla';
  table.innerHTML = '<thead><tr>'
    + COLUMNAS.map((c, k) => (k === 4 ? `<th class="quote-conceptos-col-total">${c}</th>` : `<th>${c}</th>`)).join('')
    + '</tr></thead>';
  const tbody = document.createElement('tbody');
  table.appendChild(tbody);
  concSec.appendChild(table);

  const lines = Array.isArray(quote.lines) ? quote.lines : [];
  let totalBase = 0;
  let totalIva = 0;
  // SCRUM-888c · las líneas que cobran (sin cabeceras de apartado), para los totales de abajo.
  const lineasParaTotales = [];

  // SCRUM-655 · La numeración se DERIVA de la posición, de una vez y para todas las líneas.
  // No se teclea nunca: si se tecleara, dos líneas podrían acabar con el mismo 1.02 y «quítame la
  // 1.03» dejaría de tener respuesta.
  const numeracion = numerarLineas(lines);

  lines.forEach((line, i) => {
    const l = line || {};
    const num = numeracion[i] || { cabecera: false, numero: null };

    // ── CABECERA DE APARTADO ────────────────────────────────────────────────────────────
    // Una fila a todo lo ancho: es un título, no una línea que cobre. No toca los totales —no
    // lleva cantidad ni precio— y por eso ni siquiera pasa por la aritmética de abajo.
    if (num.cabecera) {
      const trA = document.createElement('tr');
      trA.className = 'quote-apartado';
      const td = document.createElement('td');
      td.colSpan = 5;
      td.appendChild(celdaConcepto(document, `${num.numero}. ${l.concept || ''}`));
      trA.appendChild(td);
      tbody.appendChild(trA);
      return;
    }

    const qty = Number(l.qty) || 0;
    const price = Number(l.price) || 0;
    const tax = Number(l.tax ?? 0);
    // SCRUM-888c (punto 1) · la fila con la MISMA cuenta que la fila del editor (`importeDeLinea`):
    // antes era `qty × price × (1 + tax)` sin el dto de la línea, y un 15 % no se veía. Sin dto da
    // exactamente lo de antes.
    const importe = window.quoteDescuentos.importeDeLinea(qty, price, l.dto, tax);
    const total = importe.total;
    totalBase += importe.base;
    totalIva += importe.cuota;
    lineasParaTotales.push(l);

    const tr = document.createElement('tr');
    tr.innerHTML =
      `<td class="quote-line-cel"></td>` +
      `<td>${qty}</td>` +
      `<td>${fmtQuoteMoney(price, cur)}</td>` +
      `<td>${fmtTipoIvaEs(tax)} %</td>` +
      `<td class="amount quote-conceptos-col-total">${fmtQuoteMoney(total, cur)}</td>`;
    // SCRUM-1805e · cada celda numérica lleva el rótulo de SU columna (el concepto no: va a todo el ancho).
    [...tr.children].forEach((td, k) => { if (k > 0) td.dataset.label = COLUMNAS[k]; });

    // 🔴 EL CONCEPTO SE CONSTRUYE COMO NODOS, no como cadena de HTML. La descripción larga viaja
    // dentro del concepto detrás de un salto de línea (SCRUM-603) y el HTML COLAPSA los saltos:
    // ocho renglones
    // de texto técnico salían aquí en una línea corrida. `celdaConcepto` los devuelve como un
    // elemento por renglón — estructura, no estilo—, así que el salto sobrevive sin depender de
    // ninguna propiedad de CSS. Y con `textContent`, el texto del profesional no puede inyectar
    // marcado aunque nadie se acuerde de escaparlo.
    const celda = tr.querySelector('.quote-line-cel');
    if (num.numero) {
      const n = document.createElement('span');
      n.className = 'quote-line-num';
      n.textContent = num.numero;
      celda.appendChild(n);
    }
    celda.appendChild(celdaConcepto(document, l.concept || ''));
    tbody.appendChild(tr);
  });

  // SCRUM-888c (punto 1) · CON DESCUENTOS, base e IVA salen de `totalesConDescuento`, la cuenta del
  // editor y la que produce el total guardado: antes eran la suma a precio de tarifa y no cuadraban
  // con el total (SCRUM-883 C3: base 539,49 € bajo un total de 539,05 €).
  //
  // SIN descuentos se queda la suma de siempre, y es a propósito: entre las dos cuentas cabe un
  // céntimo de redondeo (el punto 4 de SCRUM-888), y aquí no se cambia una cifra que hoy cuadra.
  //
  // EL DESCUENTO GLOBAL se lee de `quote.discountGlobalAmount`, y el servidor YA LO MANDA:
  // `getQuoteDetailAdmin` lo devuelve desde SCRUM-888d. NO se deduce del total: eso sería una
  // segunda cuenta.
  //
  // ⚠️ Aquí vivía un aviso que decía «hoy GET /admin/quotes/:id NO lo devuelve». Estaba CADUCADO y
  // se midió con `git log -L` (SCRUM-926): el aviso se escribió el 17-sep a las 12:42 y el campo
  // empezó a llegar el MISMO DÍA a las 15:54. Tres horas. Nadie volvió a borrarlo, y dos días
  // después mandó a una sesión a pedirle al servidor algo que ya hacía.
  //     🔒 Un aviso caducado en el código es peor que ninguno: el que no está no engaña a nadie.
  // Un comentario que dice «hasta que X» tiene que morir el día que X ocurre.
  const descuentoGlobal = quote.discountGlobalAmount ?? null;
  if (window.quoteDescuentos.hayDescuento(lineasParaTotales, descuentoGlobal)) {
    const T = window.quoteDescuentos.totalesConDescuento(lineasParaTotales, descuentoGlobal);
    totalBase = T.baseImponibleCents / 100;
    totalIva = T.cuotaCents / 100;
  }
  // SCRUM-1635 · el desglose se pinta SÓLO con descuento GLOBAL: el de línea ya va dentro del importe
  // de cada fila, y ahí no queda nada sin explicar. El global, en cambio, no está en ninguna línea.
  const desglose = window.quoteDescuentos.totalesConDescuento(lineasParaTotales, descuentoGlobal);
  const pintaDesglose = desglose.descuentoGlobalCents > 0;

  // Totales (base/IVA secundarios, total destacado)
  const totalsWrap = document.createElement('div');
  totalsWrap.style.cssText =
    'margin-top:14px;display:flex;flex-direction:column;gap:4px;align-items:flex-end';
  totalsWrap.innerHTML = `
    <div class="pfic-total-fila">Base imponible: <span class="amount-muted">${fmtQuoteMoney(totalBase, cur)}</span></div>
    <div class="pfic-total-fila">IVA: <span class="amount-muted">${fmtQuoteMoney(totalIva, cur)}</span></div>
    <div class="pfic-total">Total: <span class="amount pfic-total-importe">${fmtQuoteMoney(quote.total, cur)}</span></div>
  `;

  // 🔴 SCRUM-1635 · EL DESCUENTO GLOBAL, EXPLICADO. Sin estas filas el profesional veía líneas por
  // 1.075,00 € y un total de 967,50 € (#212 de QA, medido por S4 en yaqu.app): 100 € que no salían
  // en ningún sitio de la ficha, mientras la vista previa del editor sí los pintaba.
  //
  // Mismas filas, mismas cifras (`T`, la cuenta del editor) y mismos rótulos que el pie del PDF
  // (`pieDePresupuesto`, SCRUM-594, con los dos puntos, como el resto de este bloque), la página de
  // firma y la vista previa (SCRUM-888 comentario 15788). No es texto nuevo.
  if (pintaDesglose) {
    const filaDesglose = (rotulo, cents, negativo) => {
      const fila = document.createElement('div');
      fila.className = 'quote-total-desglose';
      fila.appendChild(document.createTextNode(rotulo + ': '));
      const n = document.createElement('span');
      n.className = 'amount-muted';
      n.textContent = (negativo ? '−' : '') + fmtQuoteMoney(cents / 100, cur);
      fila.appendChild(n);
      return fila;
    };
    const filas = [filaDesglose('Suma de líneas', desglose.sumaSinDescuentoCents, false)];
    if (desglose.descuentoLineasCents > 0) filas.push(filaDesglose('Descuento', desglose.descuentoLineasCents, true));
    filas.push(filaDesglose('Descuento global', desglose.descuentoGlobalCents, true));
    totalsWrap.prepend(...filas);
  }
  concSec.appendChild(totalsWrap);

  // SCRUM-1206 · las Observaciones, debajo de los totales, como en el papel (ver arriba).
  // Sin el rótulo de la pieza no se pinta: unas Observaciones sin título se leerían como la cabecera.
  const secObservaciones = window.TD_TITULO_OBSERVACIONES
    ? seccionDeTexto(window.TD_TITULO_OBSERVACIONES, quote.docFooterText, 'observaciones') : null;
  if (secObservaciones) page.appendChild(secObservaciones);

  // (La sección DECISIÓN vive ahora arriba, en 2 columnas junto a CLIENTE)

  // ── Sección: FACTURAS ───────────────────────────────────────
  const invSec = document.createElement('div');
  invSec.className = 'detail-section';
  invSec.innerHTML = '<h3 class="detail-section-title">Facturas</h3>';

  const invoices = Array.isArray(quote.invoices) ? quote.invoices : [];
  // SCRUM-1170 · en modo justificante (regla 24) o sin saber el modo, y sin facturas, la sección
  // sólo diría «No hay facturas generadas.» de un documento que no se puede emitir: no se monta.
  // Si YA hay facturas, sale con ellas. La condición es el modo: vuelve sola con el interruptor.
  if ((typeof window.facturaFiscalDisponible === 'function' && window.facturaFiscalDisponible()) || invoices.length) {
    page.appendChild(invSec);
  }
  const invList = document.createElement('div');
  invSec.appendChild(invList);

  // ── SCRUM-37 (mec. 1) · REAJUSTAR LOS TRAMOS QUE QUEDAN ────────────────────────────────
  //
  // «Obras que evolucionan»: en una reforma de meses nadie sabe al firmar cuántos tramos harán
  // falta. Esto deja mover los que aún NO se han facturado y añadir nuevos, sin tocar los que
  // ya tienen su factura emitida — esas existen, con su `stageLabel`, y una factura emitida no
  // se edita ni se borra (regla 29).
  //
  // TRAMOS EMITIDOS = los que dice el servidor (`tramosFacturados`, SCRUM-2195), con la misma regla que
  // aplica al emitir y al guardar el plan: una factura anulada o rectificada entera no ocupa tramo.
  //
  // ⚠️ DOS FORMAS DISTINTAS PARA EL MISMO DATO, y hay que mapearlas a mano: la API SIRVE el plan
  // con `percent` (billingPlanView) y el PATCH ESPERA `percentage`. Ambas fracción 0-1. Si se
  // envía `percent`, el servidor lee `undefined` y responde «porcentaje mayor que 0» — un error
  // que parece del usuario y es de fontanería.
  const puedeEditarPlan = quote.hasCustomPlan
    && Array.isArray(quote.billingPlan)
    && quote.billingPlan.length > 0;

  if (puedeEditarPlan) {
    const planSec = document.createElement('div');
    planSec.className = 'detail-section';
    planSec.innerHTML = '<h3 class="detail-section-title">Plan de cobro</h3>';
    page.appendChild(planSec);

    if (planDeCobroCambiadoEn === quote.id) {
      planDeCobroCambiadoEn = null;
      const aviso = document.createElement('p');
      aviso.className = 'cobro-aviso';
      aviso.setAttribute('role', 'status');
      aviso.textContent = TEXTO_PLAN_DE_COBRO_CAMBIADO;
      planSec.appendChild(aviso);
    }

    const facturados = tramosFacturadosDe(quote);
    const emitidos = facturados.length;
    const ayuda = document.createElement('p');
    ayuda.style.cssText = 'font-size:13px;color:var(--muted);margin:0 0 10px';
    ayuda.textContent = emitidos > 0
      ? `Ya hay ${emitidos} ${emitidos === 1 ? 'tramo facturado' : 'tramos facturados'}: esos quedan fijos. Puedes reajustar los que quedan y añadir tramos nuevos si la obra ha crecido.`
      : 'Aún no has facturado ningún tramo: puedes reajustarlos todos y añadir los que necesites.';
    planSec.appendChild(ayuda);

    const filas = document.createElement('div');
    filas.style.cssText = 'display:flex;flex-direction:column;gap:8px';
    planSec.appendChild(filas);

    const resumen = document.createElement('div');
    resumen.style.cssText = 'margin-top:10px;font-size:12.5px;font-weight:600';
    planSec.appendChild(resumen);

    // Admin-only, coherente con `requireRole('admin')` del endpoint: reajustar tramos cambia
    // el reparto de lo que se va a cobrar, y eso es zona de dinero.
    const esAdmin = window.appUserRole !== 'tecnico' && window.appUserRole !== 'operario';

    const tramos = quote.billingPlan.map((s, i) => ({
      label: String(s.label || ''),
      pct: Math.round(Number(s.percent || 0) * 10000) / 100, // fracción → % para el input
      emitido: facturados.includes(i),
    }));

    function leerTramos() {
      return tramos.map((t) => ({ label: t.label.trim(), percentage: (Number(t.pct) || 0) / 100 }));
    }

    function repintar() {
      filas.innerHTML = '';
      tramos.forEach((t, i) => {
        const fila = document.createElement('div');
        fila.style.cssText = 'display:flex;gap:8px;align-items:center';

        const lab = document.createElement('input');
        lab.type = 'text'; lab.className = 'input'; lab.value = t.label;
        lab.style.cssText = 'flex:1;min-width:0';
        lab.addEventListener('input', () => { t.label = lab.value; recalcular(); });

        const pct = document.createElement('input');
        pct.type = 'number'; pct.min = '0'; pct.step = '1'; pct.className = 'input';
        pct.value = String(t.pct); pct.style.cssText = 'width:84px';
        pct.addEventListener('input', () => {
          t.pct = parseFloat(String(pct.value).replace(',', '.'));
          recalcular();
        });

        const quitar = document.createElement('button');
        quitar.type = 'button'; quitar.className = 'btn-icon';
        quitar.title = 'Eliminar tramo'; quitar.textContent = '🗑️';
        quitar.addEventListener('click', () => { tramos.splice(i, 1); repintar(); });

        // SCRUM-89: los emitidos se BLOQUEAN CON SU MOTIVO A LA VISTA, nunca se esconden. Un
        // control que no se puede usar tiene que decir por qué, o el pro cree que la pantalla
        // está rota — y aquí además el motivo es la información importante: ese tramo ya tiene
        // una factura detrás.
        if (t.emitido || !esAdmin) {
          [lab, pct].forEach((el) => { el.disabled = true; el.classList.add('role-locked'); });
          quitar.disabled = true; quitar.classList.add('role-locked');
        }

        fila.appendChild(lab);
        fila.appendChild(pct);
        fila.appendChild(quitar);

        if (t.emitido) {
          const motivo = document.createElement('span');
          motivo.style.cssText = 'font-size:11.5px;color:var(--muted);white-space:nowrap';
          motivo.textContent = '🔒 ya facturado';
          motivo.title = 'Este tramo ya tiene su factura emitida: no se puede cambiar (regla 29).';
          fila.appendChild(motivo);
        }
        filas.appendChild(fila);
      });
      recalcular();
    }

    const btnAdd = document.createElement('button');
    btnAdd.type = 'button'; btnAdd.className = 'btn-secondary btn-sm';
    btnAdd.textContent = '+ Añadir tramo';
    btnAdd.addEventListener('click', () => {
      tramos.push({ label: '', pct: 0, emitido: false });
      repintar();
    });

    const btnGuardar = document.createElement('button');
    btnGuardar.type = 'button'; btnGuardar.className = 'btn-primary btn-sm';
    btnGuardar.textContent = 'Guardar plan';

    // EL DESCUADRE SE DELATA MIENTRAS SE EDITA, no con un 409 después de guardar. El 409 del
    // servidor sigue ahí y sigue mandando — pero como RED, no como forma de enterarse. La regla
    // es la MISMA que aplica el backend porque sale de `planTramosEstado` (api.js), la única
    // copia en el front, atada al dominio por un test diferencial.
    function recalcular() {
      const est = planTramosEstado(leerTramos(), emitidos);
      const suman = String(est.sumaPct).replace('.', ',');
      resumen.textContent = est.ok
        ? `Suman ${suman} % ✓`
        : `Suman ${suman} % — ${est.error}`;
      resumen.style.color = est.ok ? 'var(--green-600)' : 'var(--danger)';
      btnGuardar.disabled = !est.ok || !esAdmin;
    }

    btnGuardar.addEventListener('click', async () => {
      const antes = btnGuardar.textContent;
      btnGuardar.textContent = 'Guardando…';
      try {
        // 🔴 SCRUM-1285 · la sección ENTERA congelada mientras vuelve el PATCH. Sin esto, teclear un
        // tramo llamaba a `recalcular()`, que REHABILITABA este botón: segundo PATCH en vuelo y, si
        // el primero llegaba después, la base se quedaba con el plan VIEJO.
        const cambiado = await congelarMientrasGuarda(planSec, async () => {
          // SCRUM-1285 · se manda la versión que LEYÓ esta pantalla: el servidor rechaza (409
          // `version_superada`) un guardado hecho sobre una lectura vieja en vez de pisar a ciegas.
          const enviar = (version) => apiRequest(`/admin/quotes/${quote.id}/billing-plan`, {
            method: 'PATCH',
            body: JSON.stringify({ customBillingPlan: leerTramos(), version }),
          });
          try {
            await enviar(quote.updatedAt);
            return false;
          } catch (e) {
            if (!e || e.code !== 'version_superada') throw e;
          }
          // 🔴 La versión es la del PRESUPUESTO ENTERO, no la del plan: guardar una nota interna o
          // una etiqueta en esta misma ficha también la mueve (medido en yaqu.app). Así que un 409
          // no dice todavía que el plan haya cambiado — se mira. Si el plan vigente es el que la
          // persona tiene delante, su cambio se guarda sobre la versión nueva y no se le dice nada,
          // porque no ha pasado nada que contarle. Si es otro, se descarta y se le dice.
          const vigente = await apiRequest('/admin/quotes/' + quote.id);
          if (huellaDelPlanDeCobro(vigente) !== huellaDelPlanDeCobro(quote)) return true;
          await enviar(vigente.updatedAt);
          return false;
        });
        if (cambiado) {
          planDeCobroCambiadoEn = quote.id;
          // SCRUM-1762bf · si se ha ido, aquí se le dice que no se guardó; el aviso entero le espera en la ficha, junto al plan de ahora.
          if (!sigueAqui()) { showToast('No se pudo guardar el plan', 'error'); return; }
          if (window.renderAppView) window.renderAppView('quotes-detail', { quoteId: quote.id });
          return;
        }
        showToast('✓ Plan de cobro actualizado');
        // SCRUM-727 · decía `quote-detail` y el router atiende `quotes-detail`: al guardar el
        // plan de cobro salía el «✓ Plan de cobro actualizado» y acto seguido te plantaba en
        // Inicio. Lo encontró el mecanismo del guard de vistas, no una mirada — es el segundo
        // huérfano con la misma `s` de menos, en otra pantalla. Se arregla aquí porque sin esto
        // el guard nace en rojo; es de otro carril y queda declarado en el informe.
        if (sigueAqui() && window.renderAppView) window.renderAppView('quotes-detail', { quoteId: quote.id });
      } catch (e) {
        // Un segundo `version_superada` (la ficha se sigue moviendo) no trae frase del servidor: sale la de aquí.
        showToast(mensajeParaPersona(e, 'No se pudo guardar el plan'), 'error');
        btnGuardar.textContent = antes;
        recalcular();
      }
    });

    const acciones = document.createElement('div');
    acciones.style.cssText = 'display:flex;gap:8px;margin-top:12px';
    if (esAdmin) acciones.appendChild(btnAdd);
    acciones.appendChild(btnGuardar);
    planSec.appendChild(acciones);
    if (!esAdmin) planSec.appendChild(roleLockedNote());

    repintar();
  }

  function renderInvoices() {
    invList.innerHTML = '';
    if (invoices.length === 0) {
      invList.innerHTML = '<p class="pfic-nota">No hay facturas generadas.</p>';
      return;
    }
    // SCRUM-2195f · solo el administrador ve qué ha sido de cada factura; el operario, su lista de siempre (SCRUM-1707).
    const conEtiquetas = window.appUserRole === 'admin';
    if (conEtiquetas) invList.className = 'facturas-con-etiqueta';
    invoices.forEach((inv) => {
      const div = document.createElement('div');
      div.className = 'invoice-item';
      div.style.cursor = 'pointer';
      const resumen = document.createElement('p');
      resumen.style.margin = '0';
      // SCRUM-2195f · el estado, con la pieza de la ficha del trabajo. La rectificada entera sin cobrar ya no se debe (lo
      // dice el servidor, `vale`): ni se cobra ni se dice «PENDIENTE». Es solo un rótulo: su estado no cambia.
      const yaNoSeDebe = inv.status === 'pending' && inv.vale === false;
      const estado = yaNoSeDebe ? { label: 'Rectificada', pillClass: 'status-pill-draft' } // APROBADO por el orquestador por delegación, 27-dic-2026 (SCRUM-2195 c.25152).
        : window.invoiceStatusMeta(String(inv.status || '').toLowerCase());
      // La rectificativa nace `paid` y nadie la ha cobrado: su rótulo, el de la ficha del trabajo, y sin estado.
      const esRectificativa = conEtiquetas && tipoDeFactura(inv) === 'rectificativa';
      const rotulo = esRectificativa ? `${escHtml(jobDetDocLabel(inv))} ` : '';
      // SCRUM-1762as · y al operario, si es una rectificativa o está anulada (al administrador no le llega: sale vacío).
      const distintivos = window.distintivosDeFactura(inv).map((d) => ` <span class="status-pill ${d.pillClass}">${escHtml(d.label)}</span>`).join('');
      const etiqueta = conEtiquetas && !esRectificativa ? ` <span class="status-pill ${estado.pillClass}">${escHtml(estado.label)}</span>` : distintivos;
      resumen.innerHTML =
        `<strong>${rotulo}${escHtml(inv.number)}</strong>${etiqueta}<br>` +
        // SCRUM-1762as · sin importe del servidor (el operario) la línea no se pinta: ausente no es cero.
        (inv.total === undefined ? '' : `Total: <span class="amount-muted">${fmtQuoteMoney(inv.total, inv.currency || cur)}</span><br>`) +
        `Creada: ${inv.createdAt ? new Date(inv.createdAt).toLocaleString('es-ES') : '—'}`;
      div.appendChild(resumen);
      const abrirFactura = () => {
        if (window.renderAppView) window.renderAppView('invoice-detail', { invoiceId: inv.id });
      };
      div.addEventListener('click', abrirFactura);
      // SCRUM-1639 · con teclado: la tarjeta puede llevar «Marcar como pagada» y su selector, y un botón
      // no contiene controles; el activable es el resumen de la factura, cuyo nombre es su propio texto.
      resumen.setAttribute('role', 'button');
      resumen.setAttribute('tabindex', '0');
      resumen.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirFactura(); }
      });

      if (inv.status === 'pending' && !yaNoSeDebe) {
        // SCRUM-441 · mismo selector que el detalle de factura, MISMA pieza. Dos desplegables de
        // metodos escritos por separado serian dos listas, que es justo lo que este ticket evita.
        let selMetodo = null;
        let inpFechaCobro = null; // SCRUM-1832 · la fecha de cobro, con la pieza de SCRUM-1618
        const btnPaid = document.createElement('button');
        btnPaid.className = 'btn-secondary btn-sm';
        btnPaid.style.marginTop = '6px';
        btnPaid.textContent = 'Marcar como pagada';
        btnPaid.addEventListener('click', async (ev) => {
          ev.stopPropagation();
          // SCRUM-43 (decisión fundador: opción a): confirmación ligera
          // antes de tocar Invoice.status
          if (!window.confirm(`¿Marcar como pagada la factura ${inv.number} de ${fmtQuoteMoney(inv.total, inv.currency || cur)}?`)) return;
          btnPaid.disabled = true;
          const original = btnPaid.textContent;
          btnPaid.textContent = 'Guardando…';
          try {
            // El metodo viaja SOLO si lo eligio. Con «sin especificar», cuerpo identico al de
            // siempre y la columna sin tocar. SCRUM-1832 · la fecha de cobro, con la misma regla.
            let cuerpoPagada = { status: 'paid' };
            if (typeof window.cuerpoConMetodo === 'function') cuerpoPagada = window.cuerpoConMetodo(cuerpoPagada, selMetodo);
            if (typeof window.cuerpoConFechaDeCobro === 'function') cuerpoPagada = window.cuerpoConFechaDeCobro(cuerpoPagada, inpFechaCobro);
            const res = await fetch(`/admin/invoices/${inv.id}/status`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(cuerpoPagada),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              // SCRUM-1832 · la frase del servidor antes que su código, como en la ficha de factura.
              avisarALaVista('error', 'Error marcando como pagada: ' + mensajeParaPersona({ data }, 'inténtalo de nuevo'));
              btnPaid.disabled = false;
              btnPaid.textContent = original;
              return;
            }
            await renderQuoteDetailView(container, quote.id);
          } catch (err) {
            avisarALaVista('error', 'Error marcando como pagada: ' + mensajeParaPersona(err, 'inténtalo de nuevo'));
            btnPaid.disabled = false;
            btnPaid.textContent = original;
          }
        });
        // SCRUM-1832 · la tarjeta entera abre la factura al pulsarla: sin esta zona, tocar un campo
        // para rellenarlo se llevaba al profesional a otra pantalla.
        const zonaCobro = document.createElement('div');
        zonaCobro.addEventListener('click', (ev) => ev.stopPropagation());
        if (typeof window.pintarSelectorMetodo === 'function') {
          selMetodo = window.pintarSelectorMetodo(zonaCobro, { id: 'metodo-cobro-inv-' + inv.id });
        }
        if (typeof window.pintarFechaDeCobro === 'function') {
          inpFechaCobro = window.pintarFechaDeCobro(zonaCobro, { id: 'fecha-cobro-inv-' + inv.id });
        }
        if (esAdministrador) div.append(zonaCobro, btnPaid); // SCRUM-1762al · marcarla es solo de administrador
      }
      invList.appendChild(div);
    });
  }
  renderInvoices();
  if (soloDifierenPorRedondeo(quote)) {
    const notaRedondeo = document.createElement('div');
    notaRedondeo.className = 'detail-nota-redondeo';
    // En línea para que el censo de SCRUM-601 lo lea. APROBADO por el orquestador por delegación, 24-dic-2026 (SCRUM-1451 c.24773).
    notaRedondeo.textContent = 'La suma puede variar 1 o 2 céntimos respecto al presupuesto, porque cada importe se redondea por separado.';
    invSec.appendChild(notaRedondeo);
  }

  // Botón generar factura según condiciones
  const pt = quote?.decision?.paymentTerms ?? quote?.paymentTerms ?? null;
  const isAccepted = st === 'accepted';
  const isFullUpfront = pt === 'FULL_UPFRONT';
  const isFiftyFifty = pt === 'FIFTY_FIFTY';

  const btnInvoice = document.createElement('button');
  btnInvoice.id = 'btn-generate-invoice'; // A2.2: el botón de «Siguiente paso» delega aquí
  btnInvoice.className = 'btn-primary';
  btnInvoice.style.marginTop = '12px';
  // SCRUM-1160 · en modo justificante (o sin saber el modo) no se OFRECE facturar: el botón solo
  // puede acabar en el 409 `facturacion_no_disponible`. No se pinta, igual que en los albaranes.
  const facturaDisponible = esAdministrador && typeof window.facturaFiscalDisponible === 'function' && window.facturaFiscalDisponible();
  if (facturaDisponible) invSec.appendChild(btnInvoice);

  let canGenerateInvoice = false;
  const valen = facturasQueValenDe(quote); // SCRUM-2195: las demás no cierran la puerta
  // SCRUM-178: a qué ruta va el botón. Por defecto la de TRAMOS; la emisión manual (un solo
  // documento por el total, condiciones MANUAL/SIN_CONDICIONES) tiene la suya y se elige abajo.
  let invoiceEndpoint = 'invoice';
  if (quote.hasCustomPlan) {
    // SCRUM-34 (SOLO planes custom): puerta al SIGUIENTE tramo sin exigir trabajo
    // terminado (POST /admin/quotes/:id/invoice no lo exige; emite por conteo vía
    // resolveBillingPlan). Los presets siguen por la cadena de siempre, intacta.
    // btnInvoice.textContent → label crudo (textContent escapa solo).
    const next = quote.nextStage || null;
    if (!isAccepted) {
      // SCRUM-151: decía "No disponible para estas condiciones de pago" y el motivo NO son las
      // condiciones —el plan custom SÍ genera tramos—: es que el presupuesto aún no está
      // aceptado. Se reutiliza el texto que ya usa la rama de los presets para ese mismo caso,
      // así que no es microcopy nueva: es dejar de dar un motivo falso.
      btnInvoice.textContent = 'Solo disponible tras aceptar el presupuesto';
      btnInvoice.disabled = true;
    } else if (next) {
      btnInvoice.textContent = `Generar siguiente tramo: ${next.label} (${fmtQuoteMoney(next.amount, next.currency || cur)})`;
      canGenerateInvoice = true;
    } else {
      btnInvoice.textContent = 'Plan de facturación completado';
      btnInvoice.disabled = true;
    }
  } else if (!isAccepted) {
    btnInvoice.textContent = 'Solo disponible tras aceptar el presupuesto';
    btnInvoice.disabled = true;
  } else if (isFullUpfront) {
    if (valen.length === 0) { btnInvoice.textContent = 'Generar factura (100%)'; canGenerateInvoice = true; }
    else { btnInvoice.textContent = 'Factura ya generada'; btnInvoice.disabled = true; }
  } else if (isFiftyFifty) {
    if (valen.length === 0 || (valen.length === 1 && !tocaLaSegundaFactura(quote))) { btnInvoice.textContent = 'Generar 1ª factura (50%)'; canGenerateInvoice = true; }
    else if (valen.length === 1) { btnInvoice.textContent = 'Generar 2ª factura (50% restante)'; canGenerateInvoice = true; }
    else { btnInvoice.textContent = 'Plan de facturación completado'; btnInvoice.disabled = true; }
  } else if (valen.length === 0) {
    // SCRUM-178 · MANUAL/SIN_CONDICIONES ya SÍ se pueden facturar: un documento por el total.
    //
    // LAS DOS FRASES SON VERDAD Y SE QUEDAN LAS DOS. Hasta hoy el botón llevaba el texto que el
    // fundador aprobó en SCRUM-151 —"Estas condiciones no generan tramos automáticos"— porque la
    // vía de emisión no existía. Ahora existe, pero seguir sin tramos SIGUE siendo cierto y es
    // justo lo que el pro necesita saber para no buscar un plan que no va a aparecer. Así que esa
    // frase NO se retira (es N5 aprobada, regla 30, y su guard la vigila): baja del botón a la
    // nota que lo acompaña, y el botón pasa a llevar la acción — con el MISMO texto que ya usa
    // el 100 % unas ramas más arriba, que es exactamente lo que se emite aquí.
    btnInvoice.textContent = 'Generar factura (100%)';
    canGenerateInvoice = true;
    invoiceEndpoint = 'invoice-manual'; // ruta propia: la de tramos sigue rechazando esto

    const notaSinTramos = document.createElement('div');
    notaSinTramos.style.cssText = 'font-size:13px;color:var(--muted);margin-top:6px';
    notaSinTramos.textContent = 'Estas condiciones no generan tramos automáticos';
    if (facturaDisponible) invSec.appendChild(notaSinTramos); // SCRUM-1160: acompaña al botón
  } else {
    btnInvoice.textContent = 'Factura ya generada';
    btnInvoice.disabled = true;
  }

  if (canGenerateInvoice) {
    // SCRUM-2155 · se pregunta AQUÍ, y no en cada botón: los dos caminos de la ficha acaban en este clic. El
    // importe lo manda el servidor: el de la factura que va a salir (SCRUM-2163) o, si no llega, el de siempre.
    let preguntandoFactura = false;
    seguirEnMarcha('factura-presupuesto:' + quote.id, btnInvoice, 'Generando…'); // SCRUM-1762ao · la ficha se ha vuelto a pintar
    const importeDeLaFactura = quote.nextStage ? quote.nextStage.amount : quote.total;
    // SCRUM-2202f · el servidor factura este plazo o ninguno. Sin plazos no hay nada que mandar.
    const elPlazoQueSeVe = quote.nextStage && Number.isInteger(quote.nextStage.index)
      ? JSON.stringify({ tramo: quote.nextStage.index, importe: quote.nextStage.amount }) : undefined;
    btnInvoice.addEventListener('click', async () => {
      if (preguntandoFactura) return;
      preguntandoFactura = true;
      tragarElRepetidoDelEnvio(); // SCRUM-1762ao · y al contestar, abajo
      const confirmado = await preguntarAntesDeFacturar({
        titulo: tocaLaSegundaFactura(quote) ? FACTURAR_TEXTOS.segunda : FACTURAR_TEXTOS.primera,
        numero: quote.numeroConRevision || quote.quoteNumber,
        cliente: quote.customer && quote.customer.name,
        importe: fmtQuoteMoney(quote.importeProximaFactura ?? importeDeLaFactura, cur),
      });
      tragarElRepetidoDelEnvio();
      preguntandoFactura = false;
      if (!confirmado) return;
      btnInvoice.disabled = true;
      const original = btnInvoice.textContent;
      btnInvoice.textContent = 'Generando…';
      const fin = ponerEnMarcha('factura-presupuesto:' + quote.id);
      const elDeArriba = page.querySelector('[data-accion="btnCobrar"]'); // SCRUM-1762ax · delega en éste: se ve igual de bloqueado
      if (elDeArriba) seguirEnMarcha('factura-presupuesto:' + quote.id, elDeArriba, 'Generando…');
      try {
        const res = await fetch(`/admin/quotes/${quote.id}/${invoiceEndpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: elPlazoQueSeVe,
        });
        const data = await res.json().catch(() => ({}));
        fin(res.ok);
        if (!res.ok) {
          // SCRUM-151: el mensaje del servidor manda. Antes se pintaba `data.error`, o sea el
          // identificador interno: el usuario leía "Error generando factura:
          // no_more_invoices_for_payment_terms". El código queda para el log, no para la pantalla.
          //
          // SCRUM-1160 · …salvo que ese mensaje sea el de «aquí no se factura» o no esté firmado: era
          // `[PENDIENTE microcopy oficial]`, en rojo y solo. Lo decide `textoDeErrorDeFacturar`
          // (`albaranAccion.js`); sin él, el texto de siempre, nunca el `message` en crudo.
          const porDefecto = 'No se ha podido generar la factura. Antes de repetir, mira en Facturas si ha salido.'; // APROBADO por el fundador, 24-dic-2026: docs/microcopy/2026-12-24-SCRUM-1215-dos-textos.md
          setStatus('error', typeof window.textoDeErrorDeFacturar === 'function'
            ? window.textoDeErrorDeFacturar(data, porDefecto) : porDefecto);
          irAlAviso(); // SCRUM-1215q · con un error del servidor
          avisarSiNoSeVe(statusBox); // SCRUM-1762az
          // SCRUM-1986m · los plazos ya no son los de esta ficha: se recarga, para no volver a preguntar con otro importe.
          if (res.status === 409 && ['version_superada', 'has_billing_plan'].includes(data.error)) {
            if (page.parentNode === container) await renderQuoteDetailView(container, quote.id, statusBox.textContent);
            return;
          }
          btnInvoice.disabled = false;
          btnInvoice.textContent = original;
          return;
        }
        await renderQuoteDetailView(container, quote.id);
      } catch (err) {
        fin(false);
        setStatus('error', mensajeParaPersona(err, 'No se ha podido generar la factura. Antes de repetir, mira en Facturas si ha salido.')); // APROBADO por el fundador, 24-dic-2026: docs/microcopy/2026-12-24-SCRUM-1215-dos-textos.md
        irAlAviso(); // SCRUM-1215q · sin red
        avisarSiNoSeVe(statusBox); // SCRUM-1762az
        btnInvoice.disabled = false;
        btnInvoice.textContent = original;
      }
    });
  }

  // ── Sección: FOTOS (SCRUM-1981) ─────────────────────────────
  // Su hueco va aquí, y se llena cuando llegan (`documentoPintarFotos`, parteFotos.js): sin fotos y con el
  // presupuesto aceptado (congelado) se queda vacío y no se ve. Al PDF van solo si el profesional marca la casilla (SCRUM-1999).
  if (typeof window.documentoPintarFotos === 'function' && window.TEXTOS_FOTOS_DEL_DOCUMENTO) {
    const fotosHueco = document.createElement('div');
    fotosHueco.setAttribute('data-quote-fotos', '1');
    page.appendChild(fotosHueco);
    window.documentoPintarFotos(fotosHueco, {
      url: `/admin/quotes/${encodeURIComponent(quote.id)}/fotos`,
      rutaQuitar: (fotoId) => `/admin/quotes/${encodeURIComponent(quote.id)}/fotos/${encodeURIComponent(fotoId)}`,
      confirmarQuitar: window.TEXTOS_FOTOS_DEL_DOCUMENTO.confirmarQuitarPresupuesto,
      guardarEnElPdf: (fotos) => apiRequest(`/admin/quotes/${encodeURIComponent(quote.id)}/fotos/en-el-pdf`, { method: 'PUT', body: JSON.stringify({ fotos }) }),
    });
  }

  // ── Sección: NOTAS INTERNAS ─────────────────────────────────
  const notesSec = document.createElement('div');
  notesSec.className = 'detail-section';
  page.appendChild(notesSec);

  const notesHeader = document.createElement('div');
  notesHeader.className = 'pfic-notas-cab';
  notesHeader.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px';
  notesHeader.innerHTML =
    '<h3 class="detail-section-title">Notas internas</h3>' +
    '<span class="pfic-notas-privadas">Solo tú las ves</span>';
  notesSec.appendChild(notesHeader);

  const notesTextarea = document.createElement('textarea');
  notesTextarea.value = quote.internalNotes || '';
  notesTextarea.placeholder = 'Anota detalles del trabajo, acuerdos verbales, recordatorios…';
  notesTextarea.style.cssText =
    'width:100%;min-height:90px;padding:10px;border:1px solid var(--border);border-radius:8px;font-size:13px;resize:vertical;font-family:inherit;line-height:1.5;color:var(--body)';
  notesSec.appendChild(notesTextarea);

  const notesSaveStatus = document.createElement('div');
  notesSaveStatus.style.cssText = 'font-size:12px;color:var(--muted);margin-top:4px;text-align:right;min-height:16px';
  notesSec.appendChild(notesSaveStatus);

  let notesTimer = null;
  notesTextarea.addEventListener('input', () => {
    notesSaveStatus.style.color = 'var(--muted)';
    notesSaveStatus.textContent = 'Escribiendo…';
    clearTimeout(notesTimer);
    notesTimer = setTimeout(async () => {
      try {
        await apiRequest(`/admin/quotes/${quote.id}/notes`, {
          method: 'PUT',
          body: JSON.stringify({ notes: notesTextarea.value }),
        });
        notesSaveStatus.textContent = '✓ Guardado automáticamente';
        setTimeout(() => { notesSaveStatus.textContent = ''; }, 2500);
      } catch {
        notesSaveStatus.style.color = 'var(--red-600)';
        notesSaveStatus.textContent = 'Error al guardar';
      }
    }, 1200);
  });

  // ── Sección: ETIQUETAS (SCRUM-595, DOC-05) ──────────────────
  // El bloque lo monta una pieza compartida con la ficha de la FACTURA: el mismo bloque para los
  // dos documentos, no dos que se parezcan. Va detrás de las notas internas porque es lo mismo
  // que ellas —cómo el profesional organiza SU documento—, y ninguna de las dos sale en el papel.
  if (window.montarEtiquetasDelDocumento) {
    window.montarEtiquetasDelDocumento(page, quote, `/admin/quotes/${quote.id}/tags`, { soloLectura: !esAdministrador });
  }

  // ── Sección: GASTOS Y MARGEN ────────────────────────────────
  const marginSec = document.createElement('div');
  marginSec.className = 'detail-section';
  marginSec.innerHTML = '<h3 class="detail-section-title">Gastos y margen</h3>';
  if (esAdministrador) page.appendChild(marginSec);

  const mBody = document.createElement('div');
  mBody.innerHTML = '<p class="pfic-nota">Cargando…</p>';
  marginSec.appendChild(mBody);

  (esAdministrador ? apiRequest(`/admin/expenses/margin/${id}`) : Promise.resolve(null)).then((data) => {
    if (!data) return;
    const positive = data.margin >= 0;
    // SCRUM-1762bt · «Sin gastos asignados…» APROBADO por el orquestador por delegación del fundador el 30-dic-2026 (SCRUM-1762 comentario 25439), 3
    mBody.innerHTML = `
      <div class="margin-grid">
        <div class="margin-tile">
          <div class="margin-tile-label">Ingresos</div>
          <div class="margin-tile-value pfic-ingresos">${fmtQuoteMoney(data.revenue, data.currency || cur)}</div>
        </div>
        <div class="margin-tile">
          <div class="margin-tile-label">Gastos</div>
          <div class="margin-tile-value pfic-gastos">${fmtQuoteMoney(data.totalExpenses, data.currency || cur)}</div>
        </div>
        <div class="margin-tile pfic-margen${positive ? '' : ' pfic-margen--negativo'}">
          <div class="margin-tile-label">Margen</div>
          <div class="margin-tile-value pfic-margen-cifra">${fmtQuoteMoney(data.margin, data.currency || cur)}</div>
          <div class="pfic-margen-cifra pfic-margen-porcentaje">${data.marginPct}%</div>
        </div>
      </div>
      ${data.expenses && data.expenses.length ? `
        <div class="pfic-asignados">Gastos asignados</div>
        ${data.expenses.map((e) => `
          <div class="pfic-asignado">
            <span>${escHtml(e.concept)}</span>
            <span class="amount-muted">${fmtQuoteMoney(e.amount, data.currency || cur)}</span>
          </div>`).join('')}
      ` : `<p class="pfic-sin-gastos">${fraseDelPais('Sin gastos asignados a este presupuesto.', 'Sin gastos asignados a esta cotización.')}</p>`}
      <button class="btn-secondary btn-sm pfic-anadir-gasto">
        + Añadir gasto a este trabajo
      </button>
    `;
    mBody.querySelector('.pfic-anadir-gasto').addEventListener('click', () => { window.renderAppView('expenses'); });
  }).catch(() => {
    mBody.innerHTML = '<p class="pfic-nota">No hay datos de gastos.</p>';
  });

  // ── Sección: REVISIONES (SCRUM-988) ─────────────────────────
  // La pantalla existía desde SCRUM-655c/688 y no la llamaba nadie. Decidido por el orquestador
  // (26-sep-2026): sección al pie del detalle, con los rótulos YA firmados de `quoteRevisiones.js`
  // —ni uno nuevo—; la ve quien ve el presupuesto, en todos los estados; «Crear revisión» sólo el
  // admin, que es exactamente lo que exige `requireRole('admin')` en el POST.
  //
  // ⛔ Crear una revisión GENERA UN PRESUPUESTO NUEVO (`crearRevisionDeQuote`, sobre la vigente);
  // el anterior no se modifica. Por eso al crearla se navega a la nueva, no se repinta ésta.
  // ⛔ Y aquí no se decide cuál es la vigente: lo dice el servidor, la pieza lo pinta.
  if (window.pintarRevisiones) {
    const revSec = document.createElement('div');
    revSec.className = 'detail-section';
    revSec.setAttribute('data-seccion-revisiones', '1');
    const revTitulo = document.createElement('h3');
    revTitulo.className = 'detail-section-title';
    revTitulo.textContent = (window.REVISIONES_TEXTOS && window.REVISIONES_TEXTOS.titulo) || '';
    revSec.appendChild(revTitulo);
    const revBody = document.createElement('div');
    revSec.appendChild(revBody);
    page.appendChild(revSec);

    window.pintarRevisiones(revBody, quote, quote.id, { sinTitulo: true });
    const btnRevision = revBody.querySelector('[data-revision-crear]');
    if (btnRevision && window.appUserRole !== 'admin') {
      btnRevision.remove();
    } else if (btnRevision && window.cablearCrearRevision) {
      window.cablearCrearRevision(revBody, (creada) => {
        if (!sigueAqui()) showToast('Revisión creada.'); // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-1762 comentario 25321)
        else if (creada && creada.id != null && window.renderAppView) {
          window.renderAppView('quotes-detail', { quoteId: creada.id });
        }
      });
    }
  }
}

/** SCRUM-1451 · ¿Están hechas todas las facturas del plan y juntas se separan del presupuesto 1 o 2 céntimos? Con 3 o más ya no es redondeo. */
function soloDifierenPorRedondeo(quote) {
  const plan = Array.isArray(quote.billingPlan) ? quote.billingPlan : [];
  const facturas = facturasQueValenDe(quote);
  if (plan.length < 2 || facturas.length !== plan.length) return false;
  if (facturas.some((f) => f.status === 'annulled' || !(Number(f.total) > 0))) return false;
  const centimos = (v) => Math.round(Number(v) * 100);
  const diferencia = Math.abs(facturas.reduce((suma, f) => suma + centimos(f.total), 0) - centimos(quote.total));
  return diferencia === 1 || diferencia === 2;
}

// ── Panel inline de decisión back-office (sustituye prompt/alert) ──────────
function buildDecisionPanel(quote, d, container, setStatus, st) {
  const panel = document.createElement('div');
  panel.style.cssText =
    'margin-top:14px;padding-top:14px;border-top:1px dashed var(--border)';

  const hint = document.createElement('p');
  hint.style.cssText = 'font-size:12.5px;color:var(--muted);margin:0 0 10px';
  hint.textContent = 'Marcar aceptado / rechazado (esto normalmente lo hace tu cliente desde su móvil).';
  panel.appendChild(hint);

  const btnRow = document.createElement('div');
  btnRow.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
  const btnAccept = document.createElement('button');
  // Regla de Una Sola Voz: en `sent` el verde de la pantalla es marcar la
  // decisión (el envío ya se hizo); en draft el verde es "Enviar" (A1.1) y
  // este botón queda secundario.
  btnAccept.className = st === 'sent' ? 'btn-primary btn-sm' : 'btn-secondary btn-sm';
  btnAccept.textContent = 'Aceptar presupuesto';
  const btnReject = document.createElement('button');
  btnReject.className = 'btn-secondary btn-sm';
  btnReject.textContent = 'Rechazar presupuesto';
  btnRow.appendChild(btnAccept);
  btnRow.appendChild(btnReject);
  panel.appendChild(btnRow);

  // Formulario inline que se despliega según la acción
  const form = document.createElement('div');
  form.style.cssText = 'display:none;margin-top:12px;flex-direction:column;gap:8px;max-width:420px';
  panel.appendChild(form);

  const fieldStyle =
    'width:100%;padding:9px 11px;border:1px solid var(--border);border-radius:8px;font-size:13px;font-family:inherit;color:var(--body)';

  let mode = null; // 'accept' | 'reject'

  function openForm(which) {
    mode = which;
    form.style.display = 'flex';
    form.innerHTML = '';

    if (which === 'accept') {
      const sel = document.createElement('select');
      sel.style.cssText = fieldStyle;
      sel.innerHTML = `
        <option value="">Condiciones de pago (opcional)…</option>
        <option value="FULL_UPFRONT">Pago 100% al aceptar</option>
        <option value="FIFTY_FIFTY">50% al aceptar, 50% al finalizar</option>
        <option value="MANUAL">Solo presupuesto, facturación manual</option>`;
      if (d.paymentTerms) sel.value = d.paymentTerms;
      const comment = document.createElement('input');
      comment.type = 'text';
      comment.placeholder = 'Comentario interno (opcional)';
      comment.style.cssText = fieldStyle;
      form._sel = sel;
      form._comment = comment;
      form.appendChild(sel);
      form.appendChild(comment);
    } else {
      const reason = document.createElement('textarea');
      reason.placeholder = 'Motivo de rechazo (obligatorio, queda en el historial)';
      reason.rows = 2;
      reason.style.cssText = fieldStyle + ';resize:vertical';
      reason.value = d.rejectionReason || '';
      const comment = document.createElement('input');
      comment.type = 'text';
      comment.placeholder = 'Comentario interno (opcional)';
      comment.style.cssText = fieldStyle;
      form._reason = reason;
      form._comment = comment;
      form.appendChild(reason);
      form.appendChild(comment);
    }

    const confirmRow = document.createElement('div');
    confirmRow.style.cssText = 'display:flex;gap:8px';
    const confirm = document.createElement('button');
    confirm.className = which === 'accept' ? 'btn-primary btn-sm' : 'btn-danger btn-sm';
    confirm.textContent = which === 'accept' ? 'Confirmar aceptación' : 'Confirmar rechazo';
    const cancel = document.createElement('button');
    cancel.className = 'btn-ghost btn-sm';
    cancel.textContent = 'Cancelar';
    cancel.addEventListener('click', () => { form.style.display = 'none'; mode = null; });
    confirmRow.appendChild(confirm);
    confirmRow.appendChild(cancel);
    form.appendChild(confirmRow);

    confirm.addEventListener('click', () => submitDecision(confirm));
  }

  async function submitDecision(confirmBtn) {
    const endpoint = mode === 'accept' ? 'accept' : 'reject';
    let body;
    if (mode === 'accept') {
      body = {
        channel: 'backoffice',
        paymentTerms: form._sel.value || undefined,
        comment: form._comment.value || undefined,
      };
    } else {
      const reason = (form._reason.value || '').trim();
      if (!reason) {
        setStatus('error', 'El motivo de rechazo es obligatorio.');
        form._reason.focus({ preventScroll: true });
        return;
      }
      body = {
        channel: 'backoffice',
        reason,
        comment: form._comment.value || undefined,
      };
    }

    confirmBtn.disabled = true;
    const original = confirmBtn.textContent;
    confirmBtn.textContent = 'Guardando…';
    try {
      const res = await fetch(`/admin/quotes/${quote.id}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus('error', `No se pudo ${mode === 'accept' ? 'aceptar' : 'rechazar'}: ` + mensajeParaPersona({ data }, 'inténtalo de nuevo'));
        confirmBtn.disabled = false;
        confirmBtn.textContent = original;
        return;
      }
      await renderQuoteDetailView(container, quote.id);
    } catch (err) {
      setStatus('error', 'Error al guardar la decisión: ' + mensajeParaPersona(err, 'inténtalo de nuevo'));
      confirmBtn.disabled = false;
      confirmBtn.textContent = original;
    }
  }

  btnAccept.addEventListener('click', () => openForm('accept'));
  btnReject.addEventListener('click', () => openForm('reject'));

  return panel;
}

// ── Duplicar presupuesto ──────────────────────────────────────────────────
// SCRUM-1762bd · `sigueEnLaFicha`: quien se ha ido mientras se leía el presupuesto se queda donde está. Aún no se ha creado nada.
async function duplicateQuote(quoteId, sigueEnLaFicha) {
  var detail;
  try {
    detail = await apiRequest('/admin/quotes/' + quoteId);
  } catch (e) {
    showToast('No se pudo cargar el presupuesto para duplicar.', 'error');
    return;
  }
  if (sigueEnLaFicha && !sigueEnLaFicha()) return;
  // SCRUM-1545f · el plan por tramos llega ya resuelto en `billingPlan` (fracción y etiqueta) y viaja
  // como lo guarda el borrador (`customStages`). El % se redondea sólo para quitar el ruido de la coma
  // flotante (0,07 × 100). Un tramo ilegible llega a 0: se deja en blanco y el editor pide el dato.
  var tramos = detail.hasCustomPlan && Array.isArray(detail.billingPlan)
    ? detail.billingPlan.map(function (t) { return { label: t.label, pct: t.percent > 0 ? Number((t.percent * 100).toPrecision(12)) : '' }; })
    : null;
  var tpl = {
    name: 'Copia de ' + (detail.numeroVisible || '#' + (detail.number ?? quoteId)), // SCRUM-1444j: con su revisión
    currency: detail.currency,
    lines: detail.lines || [],
    tiers: detail.tiers || null,
    // SCRUM-1651 · el editor no tiene opciones: de un presupuesto con varias sólo le llegan las
    // líneas de la recomendada. Esta marca hace que lo DIGA (`quotesView.js`, aviso propio).
    soloLaRecomendada: Array.isArray(detail.tiers) && detail.tiers.length > 1,
    // SCRUM-1545e · el detalle manda la forma de cobro DENTRO de `decision` (quoteAdmin.ts): leerla en la
    // raíz daba siempre null, y un 50/50 duplicado se abría en «100% al aceptar» sin decirlo.
    paymentTerms: detail.decision?.paymentTerms ?? detail.paymentTerms ?? null,
    // SCRUM-926 · EL DESCUENTO GLOBAL VIAJA EN LA COPIA. Sin esta línea, duplicar un presupuesto
    // con descuento abría el editor SIN él: el profesional creía estar copiando lo pactado y
    // mandaba el presupuesto **a más precio del acordado** — el D6 de SCRUM-883. No se perdía un
    // campo cualquiera: se perdía una rebaja que el cliente ya había aceptado.
    // `?? null` y no `|| null`: un descuento de 0 es una decisión escrita, no «no hay descuento».
    discountGlobalAmount: detail.discountGlobalAmount ?? null,
    // SCRUM-1186 · LOS DOS TEXTOS DEL DOCUMENTO VIAJAN EN LA COPIA. Desde SCRUM-1174 el editor
    // tiene dónde escribirlos, y sin estas dos líneas el duplicado salía sin cabecera ni
    // Observaciones, en silencio. Necesitan que el detalle los mande (SCRUM-1187, servidor):
    // mientras no llegan, `?? null` deja el campo vacío, que es lo que pasaba hasta ahora.
    docHeaderText: detail.docHeaderText ?? null,
    // SCRUM-1180 · las cláusulas quitadas en el original se quitan también en la copia.
    clausulasExcluidas: Array.isArray(detail.clausulasExcluidas) ? detail.clausulasExcluidas : null,
    docFooterText: detail.docFooterText ?? null,
    // SCRUM-1797 ② · qué datos del cliente salen en el documento. Sin esto la copia salía con las
    // cuatro casillas marcadas (SCRUM-1785 c.22265); el detalle lo manda desde 1797a. `null` = todos.
    docFields: detail.docFields ?? null,
  };
  if (tramos) { tpl.paymentTerms = 'CUSTOM'; tpl.customStages = tramos; } // mandan los tramos, como al facturar
  // SCRUM-140: la copia va como ARGUMENTO (antes por sessionStorage + sello `_ts`). Este camino
  // ya tenía el orden correcto y nunca falló, pero compartía el canal global con "Usar plantilla":
  // el mismo canal que producía la plantilla huérfana. Al pasarlo como argumento no queda nada
  // escrito que otra navegación pueda recoger.
  if (window.renderAppView) renderAppView('quotes-new', { template: tpl });
}

// ── SCRUM-2155 · preguntar antes de hacer una factura ──────────────────────
// Firmados: SCRUM-2155 c.24188 (delegación de SCRUM-1656 c.21978); el cambio de rótulo, c.24185.
const FACTURAR_TEXTOS = Object.freeze({
  primera: 'Generar factura', // APROBADO por el orquestador, SCRUM-2155 c.24188
  segunda: 'Generar 2ª factura', // APROBADO por el orquestador, SCRUM-2155 c.24188
  aviso: 'Una factura generada no se puede editar ni borrar. Repasa el importe antes de seguir.', // APROBADO por el orquestador, SCRUM-2155 c.24188
});

/** La hoja de la casa con el importe a la vista. Resuelve `true` solo si se pulsa «Generar factura». */
function preguntarAntesDeFacturar({ titulo, numero, cliente, importe }) {
  return new Promise((resolve) => {
    const nodo = (tag, clase, txt) => {
      const n = document.createElement(tag);
      if (clase) n.className = clase;
      if (txt) n.textContent = txt;
      return n;
    };
    const volverA = document.activeElement;
    const overlay = nodo('div', 'modal-overlay');
    const modal = nodo('div', 'modal');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'pregunta-t');
    modal.setAttribute('aria-describedby', 'pregunta-d');
    const cerrar = (resultado) => {
      document.removeEventListener('keydown', alTeclear);
      overlay.remove();
      if (!resultado && volverA && typeof volverA.focus === 'function') volverA.focus();
      resolve(resultado);
    };
    const alTeclear = (e) => { if (e.key === 'Escape') cerrar(false); };

    modal.appendChild(cabeceraModal({ titulo, idTitulo: 'pregunta-t', alCerrar: () => cerrar(false) }));
    const cuerpo = nodo('div', 'modal-body');
    cuerpo.id = 'pregunta-d';
    cuerpo.appendChild(nodo('p', 'pregunta-de', ['Presupuesto #' + numero, cliente].filter(Boolean).join(' · ')));
    cuerpo.appendChild(nodo('p', 'detail-total-amount', importe));
    cuerpo.appendChild(nodo('p', 'pregunta-aviso', FACTURAR_TEXTOS.aviso));
    modal.appendChild(cuerpo);
    const pie = nodo('div', 'pregunta-acciones');
    const no = nodo('button', 'btn-ghost', 'Cancelar');
    const si = nodo('button', 'btn-primary', FACTURAR_TEXTOS.primera);
    no.type = 'button';
    si.type = 'button';
    no.addEventListener('click', () => cerrar(false));
    si.addEventListener('click', () => cerrar(true));
    pie.appendChild(no);
    pie.appendChild(si);
    modal.appendChild(pie);
    overlay.appendChild(modal);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) cerrar(false); });
    document.addEventListener('keydown', alTeclear);
    document.body.appendChild(overlay);
    no.focus();
  });
}

// ── SCRUM-2155 · qué se ha cobrado DE VERDAD de un presupuesto ─────────────
// No calcula ningún importe para la pantalla: `falta.importe` es UNO que manda el servidor (la factura
// pendiente o el último tramo sin facturar) y es `null` si faltan varios. La suma en céntimos solo decide
// si está todo cobrado; admite 5 céntimos por el redondeo del reparto en tramos. Las anuladas no
// cuentan, y con una rectificativa por medio (importe negativo) no se afirma nada: `fiable: false`.
function cobroDelPresupuesto(quote) {
  const cent = (v) => Math.round(Number(v) * 100);
  const estado = (i) => String(i.status || '').toLowerCase();
  const vivas = facturasQueValenDe(quote).filter((i) => estado(i) !== 'annulled');
  const pagadas = vivas.filter((i) => estado(i) === 'paid');
  const abiertas = vivas.filter((i) => estado(i) !== 'paid');
  const cobrado = pagadas.reduce((s, i) => s + cent(i.total), 0);
  const total = cent(quote.total);
  const fiable = Number.isFinite(cobrado) && Number.isFinite(total) && !vivas.some((i) => Number(i.total) < 0);
  const completo = fiable && cobrado > 0 && cobrado + 5 >= total && abiertas.length === 0;
  const sinFacturar = quote.nextStage ? Math.max(1, (quote.billingPlan || []).length - tramosFacturadosDe(quote).length) : 0;
  let falta = null;
  if (abiertas.length === 1 && sinFacturar === 0) falta = { importe: abiertas[0].total };
  else if (abiertas.length === 0 && sinFacturar === 1) falta = { importe: quote.nextStage.amount };
  return { fiable, completo, hayFacturas: vivas.length > 0, vivas, pagadas, falta };
}

/** SCRUM-1762ah · ¿quien mira ve el estado de cobro? La misma pregunta que la ficha del Trabajo; sin la pieza, solo el admin. */
function veElCobro() {
  return typeof window.veEstadoDeCobro === 'function'
    ? window.veEstadoDeCobro(window.appUserRole) === true
    : window.appUserRole === 'admin';
}

/** ¿Queda otra factura por hacer después de la primera? El mismo criterio que el botón de Facturas. */
function quedaOtraFactura(quote) {
  if (quote.hasCustomPlan) return Boolean(quote.nextStage);
  const pt = quote?.decision?.paymentTerms ?? quote?.paymentTerms ?? null;
  return pt === 'FIFTY_FIFTY' && facturasQueValenDe(quote).length === 1;
}

// SCRUM-1558 (b) · el ÚLTIMO correo no llegó. Uno anterior sí pudo llegar: eso lo dice `correoEnviado`.
function ultimoCorreoRebotado(quote) {
  return Boolean(quote.ultimoCorreo) && quote.ultimoCorreo.status === 'rebotado';
}

// ── Timeline visual del estado del presupuesto (tokens) ───────────────────
function buildStatusTimeline(quote) {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'margin-top:16px';

  const st = String(quote.status || '').toLowerCase();
  const d = quote.decision || {};
  const invoices = Array.isArray(quote.invoices) ? quote.invoices : [];
  // SCRUM-2155 · «Cobrada» es TODO el dinero, no una de las facturas.
  const { completo: cobradoEntero, vivas } = cobroDelPresupuesto(quote);
  const ultimaPagada = vivas.filter((i) => i.paidAt).pop();

  const fmtD = (v) => {
    if (!v) return '';
    try { return new Date(v).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }); }
    catch { return ''; }
  };

  const rejected = st === 'rejected';
  const accepted = st === 'accepted';
  // SCRUM-2155 · «Enviada» con algo que lo diga: el estado (enviado, o caducado, que solo caduca lo
  // enviado), un correo o un WhatsApp registrados, o la respuesta del cliente desde su enlace. Uno que
  // aceptó el profesional por su cuenta (`backoffice`) no demuestra que saliera.
  const waSt = String((quote.waDelivery && quote.waDelivery.status) || '').toLowerCase();
  // Los estados de la casa a los que solo se llega DESPUÉS de enviar: los que no son éstos cuatro. Un
  // estado que no esté en la tabla (`QUOTE_STATES`) no demuestra nada.
  const trasEnviar = (window.QUOTE_STATES || ['sent']).includes(st)
    && !['draft', 'pending_approval', 'accepted', 'rejected'].includes(st);
  const porWhatsApp = quote.whatsappEnviado === true || ['sent', 'delivered', 'read'].includes(waSt)
    || ((accepted || rejected) && d.decisionChannel === 'whatsapp');
  // Si lo único que consta es un correo que rebotó o no salió, o un WhatsApp fallido, no consta que al
  // cliente le haya llegado, diga lo que diga el estado.
  const correoNoSalio = Boolean(quote.ultimoCorreo) && quote.ultimoCorreo.status === 'fallo_envio';
  const noLlego = ultimoCorreoRebotado(quote) || correoNoSalio || waSt === 'failed';
  // SCRUM-1297 · entregado copiando el enlace: aunque el WhatsApp fallara antes, se ha enviado.
  const porEnlace = quote.enlaceEntregado === true;
  const soloFallos = noLlego && quote.correoEnviado !== true && !porWhatsApp;
  const sent = porEnlace || (!soloFallos && (quote.correoEnviado === true || trasEnviar || porWhatsApp));
  const tocaEnviar = st === 'draft' || (st === 'sent' && soloFallos);

  const steps = [
    { label: 'Creada', icon: '📝', state: 'done', date: fmtD(quote.createdAt) },
    { label: 'Enviada', icon: '📤', state: sent ? 'done' : (tocaEnviar ? 'current' : 'pending'), date: '' },
    rejected
      ? { label: 'Rechazada', icon: '✖', state: 'rejected', date: fmtD(d.rejectedAt || quote.rejectedAt) }
      : { label: 'Aceptada', icon: '✍️', state: accepted ? 'done' : (st === 'sent' && sent ? 'current' : 'pending'), date: fmtD(d.acceptedAt || quote.acceptedAt) },
  ];
  // SCRUM-1169 · «Facturada · Cobrada» solo donde pueden ocurrir: en modo justificante (regla 24)
  // no hay ni documento ni cobro por YaQu, y con el modo desconocido se falla cerrado — la misma
  // comprobación que el resto de la casa. Si el presupuesto YA tiene facturas, se enseñan: se
  // oculta lo que no va a ocurrir, no lo que ya ocurrió.
  const puedeFacturar = typeof window.facturaFiscalDisponible === 'function' && window.facturaFiscalDisponible();
  if (puedeFacturar || invoices.length) {
    steps.push(
      { label: 'Facturada', icon: '🧾', state: vivas.length ? 'done' : 'pending', date: vivas.length ? fmtD(vivas[0].createdAt) : '' },
    );
    if (veElCobro()) steps.push({ label: 'Cobrada', icon: '💰', state: cobradoEntero ? 'done' : 'pending', date: cobradoEntero && ultimaPagada ? fmtD(ultimaPagada.paidAt) : '' });
  }

  const colorFor = (s) => s === 'done' ? 'var(--brand-bright)' : s === 'current' ? 'var(--surface)' : s === 'rejected' ? 'var(--red-500)' : 'var(--neutral-200)';
  const textFor = (s) => (s === 'pending' || s === 'current') ? 'var(--muted)' : 'var(--neutral-700)';

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:4px;margin-top:6px';

  steps.forEach((step, i) => {
    const col = document.createElement('div');
    col.style.cssText = 'flex:1;display:flex;flex-direction:column;align-items:center;text-align:center;position:relative';

    if (i > 0) {
      const line = document.createElement('div');
      // SCRUM-2155 · la raya verde une dos pasos HECHOS; no llega al que falta.
      const prevDone = steps[i - 1].state === 'done' && (step.state === 'done' || step.state === 'rejected');
      line.style.cssText = `position:absolute;top:15px;left:-50%;width:100%;height:3px;background:${prevDone ? 'var(--brand-bright)' : 'var(--neutral-200)'};z-index:0`;
      col.appendChild(line);
    }

    const dot = document.createElement('div');
    dot.style.cssText = `width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;z-index:1;background:${colorFor(step.state)};color:${step.state === 'pending' ? 'var(--neutral-400)' : '#fff'};box-shadow:${step.state === 'current' ? 'inset 0 0 0 2px var(--neutral-400)' : 'none'}`;
    dot.textContent = step.icon;
    dot.dataset.paso = step.state; // SCRUM-2155 · el estado del paso, legible sin mirar el color
    col.appendChild(dot);

    const lbl = document.createElement('div');
    lbl.style.cssText = `margin-top:6px;font-size:12px;font-weight:600;color:${textFor(step.state)}`;
    lbl.textContent = step.label;
    col.appendChild(lbl);

    if (step.date) {
      const dt = document.createElement('div');
      dt.style.cssText = 'font-size:11px;color:var(--muted)';
      dt.textContent = step.date;
      col.appendChild(dt);
    }

    row.appendChild(col);
  });

  wrap.appendChild(row);
  return wrap;
}

// ── A15.1 · MANT-1: recordatorio de mantenimiento en el presupuesto aceptado ──
// El server solo manda `quote.maintenance` con el flag MAINTENANCE_ENABLED del
// merchant encendido. Si hay plan → estado + Cancelar; si hay sugerencia →
// toggle "Crear recordatorio" con intervalo prefijado EDITABLE (spec master).
function buildMaintenanceBlock(quote, container, sigueAqui) {
  const m = quote.maintenance;
  if (!m || !m.enabled || (!m.plan && !m.suggestion)) return null;
  const puede = window.appUserRole === 'admin'; // SCRUM-1762al · crearlo y cancelarlo, solo el administrador
  if (!m.plan && !puede) return null;

  const box = document.createElement('div');
  box.style.cssText = 'margin-top:12px;padding:12px 14px;border:1px solid var(--border);border-radius:12px;background:var(--neutral-50)';

  if (m.plan) {
    const next = m.plan.nextDueAt ? new Date(m.plan.nextDueAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
    box.innerHTML = `
      <div class="pfic-mant-plan">
        <div class="pfic-mant-texto">
          🔧 <strong>Mantenimiento programado:</strong> ${escapeHtmlMant(m.plan.title)}
          · cada ${m.plan.intervalMonths} meses · próxima propuesta el ${next}
        </div>
        <button type="button" class="btn-ghost pfic-mant-boton" id="mant-cancel">Cancelar</button>
      </div>`;
    if (!puede) { box.querySelector('#mant-cancel').remove(); return box; }
    box.querySelector('#mant-cancel').addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      try {
        await apiRequest('/admin/maintenance/' + m.plan.id, { method: 'DELETE' });
        if (typeof showToast === 'function') showToast('Plan de mantenimiento cancelado');
        if (sigueAqui()) await renderQuoteDetailView(container, quote.id);
      } catch (e) {
        btn.disabled = false;
        if (typeof showToast === 'function') showToast('No se pudo cancelar. Inténtalo de nuevo.', 'error');
      }
    });
    return box;
  }

  const s = m.suggestion;
  box.innerHTML = `
    <div class="pfic-mant-titulo">🔧 Crear recordatorio de mantenimiento</div>
    <div class="pfic-mant-nota">
      "${escapeHtmlMant(s.matchedConcept)}" suele necesitar revisión. Te avisaremos cuando toque
      — tú decides si se envía el presupuesto (nunca sale solo).
    </div>
    <div class="pfic-mant-fila">
      <label class="pfic-mant-cada">Cada
        <select id="mant-interval" class="pfic-mant-meses">
          ${[6, 12, 24, 36].map((n) => `<option value="${n}" ${n === s.intervalMonths ? 'selected' : ''}>${n} meses</option>`).join('')}
        </select>
      </label>
      <button type="button" class="btn btn-secondary pfic-mant-boton" id="mant-create">Crear recordatorio</button>
    </div>`;
  box.querySelector('#mant-create').addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true; btn.textContent = 'Creando…';
    try {
      await apiRequest('/admin/maintenance', {
        method: 'POST',
        body: JSON.stringify({
          customerId: quote.customer && quote.customer.id ? quote.customer.id : quote.customerId,
          quoteId: quote.id,
          title: s.title,
          intervalMonths: Number(box.querySelector('#mant-interval').value),
        }),
      });
      if (typeof showToast === 'function') showToast('Recordatorio creado — te avisaremos cuando toque');
      if (sigueAqui()) await renderQuoteDetailView(container, quote.id);
    } catch (e) {
      btn.disabled = false; btn.textContent = 'Crear recordatorio';
      if (typeof showToast === 'function') showToast('No se pudo crear el recordatorio.', 'error');
    }
  });
  return box;
}

function escapeHtmlMant(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
