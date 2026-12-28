// public/dashboard/js/invoiceDetailView.js

async function fetchInvoiceDetail(id) {
    const res = await fetch(`/admin/invoices/${id}`, {
      headers: { Accept: 'application/json' },
    });
  
    if (!res.ok) {
      throw new Error('Error cargando detalle de factura');
    }
  
    return res.json();
  }
  
  async function renderInvoiceDetailView(container, invoiceId) {
    container.innerHTML = '';
  
    const rawId = Number(invoiceId);
    if (!Number.isFinite(rawId)) {
      container.innerHTML = '<p>ID de factura no válido.</p>';
      return;
    }
  
    // P-A66-3: delega en el formateador es-ES compartido (api.js)
    const fmtInvMoney = (amount, currency) =>
      fmtMoneyEs(amount, currency || (window.appLocale && window.appLocale.currency) || 'EUR');

    const page = document.createElement('div');
    // SCRUM-2154 ⑤ · el aspecto nuevo cuelga de esta clase (styles.css): las otras fichas no se tocan.
    page.className = 'detail-page detail-page--factura';
    container.appendChild(page);

    // Cabecera
    const header = document.createElement('div');
    header.className = 'detail-head';
    page.appendChild(header);

    const left = document.createElement('div');
    left.innerHTML = '<h2>Factura</h2><p class="detail-sub">Detalle y acciones de la factura.</p>';
    header.appendChild(left);
    const headTitle = left.querySelector('h2');
    const headSub = left.querySelector('.detail-sub');

    // SCRUM-1787b · la cabecera lleva sus acciones en `.detail-head-acciones`, como el presupuesto.
    // Sin «Duplicar»: una factura emitida no se copia (c.22303 ④). El PDF NO sube aquí todavía: un
    // botón nuevo en la cabecera cambia el censo de scrum283 (cabecera = navegación) y su rótulo es
    // microcopy que vigila scrum600d. Es una decisión, no un descuido: queda preguntada en SCRUM-1787,
    // y mientras tanto «Descargar PDF» sigue en «Siguiente paso», justo debajo del total.
    const headAcc = document.createElement('div');
    headAcc.className = 'detail-head-acciones';
    header.appendChild(headAcc);

    const btnBack = document.createElement('button');
    btnBack.className = 'btn-secondary btn-sm';
    btnBack.textContent = '← Volver a facturas';
    btnBack.addEventListener('click', () => {
      if (window.renderAppView) window.renderAppView('invoices');
    });
    headAcc.appendChild(btnBack);

    const statusBox = document.createElement('div');
    statusBox.className = 'alert';
    statusBox.style.cssText = 'margin:14px 22px 0;display:none';
    page.appendChild(statusBox);

    function setStatus(type, msg) {
      statusBox.textContent = msg || '';
      statusBox.className = 'alert';
      if (type === 'error') statusBox.classList.add('error');
      if (type === 'success') statusBox.classList.add('success');
      statusBox.style.display = type || msg ? 'block' : 'none';
    }

    setStatus('', 'Cargando factura…');

    let invoice;
    try {
      invoice = await fetchInvoiceDetail(rawId);
    } catch (err) {
      console.error('[renderInvoiceDetailView] error', err);
      setStatus('error', 'Error cargando la factura.');
      return;
    }

    setStatus('', '');
    const st = String(invoice.status || '').toLowerCase();
    // SCRUM-1762am · al operario el servidor no le manda ni un importe (`facturaParaElRol.ts`). Sin el total no hay
    // dinero que enseñar: la ficha es número, fecha, cliente, conceptos y cantidades. Ausente no es cero.
    const sinDinero = invoice.total === undefined;
    // Lo que sí le llega: qué documento es y si está anulada (sí o no; nunca si está cobrada).
    const esRectificativa = invoice.type === 'R1' || invoice.documento === 'rectificativa';
    const anulada = st === 'annulled' || invoice.anulada === true;

    // SCRUM-885b · el documento del cobro no le ha llegado al cliente (ni email ni WhatsApp). FIJO, y
    // no sólo el toast de «Confirmar Bizum»: 3 s no dan para leerlo. Misma regla y mismo componente
    // que la fila de la factura en el trabajo (AB3: `.alert.warning`).
    const avisoEnvio = avisoDocumentoSinEnviar(invoice.envioDocumento);
    if (avisoEnvio.mostrar) {
      const banda = document.createElement('div');
      banda.className = 'alert warning invoice-detail__aviso';
      banda.setAttribute('role', 'status');
      banda.textContent = avisoEnvio.texto;
      page.appendChild(banda);
    }

    // V0-0: justificante de cobro (merchant ES real sin facturación activa) — el copy no dice "factura"
    const isReceipt = invoice.type === 'JUST' || String(invoice.number || '').startsWith('J-');
    if (isReceipt) {
      if (headTitle) headTitle.textContent = 'Justificante de cobro';
      if (headSub) headSub.textContent = 'Detalle y acciones del justificante.';
    }
    // SCRUM-1787b · el número de serie en el título, como «Presupuesto #N».
    if (headTitle && invoice.number) headTitle.textContent = `${headTitle.textContent} ${invoice.number}`;
    // SCRUM-2154 ⑤ · bajo el título, el cliente (el congelado al emitir, como abajo) en vez de una frase que
    // explica la pantalla. Sin nombre se queda la frase.
    const nombreCliente = invoice.customerName != null ? invoice.customerName : (invoice.customer || {}).name;
    if (headSub && nombreCliente) headSub.textContent = nombreCliente;

    // V0-0: marca de agua DEMO en pantalla (merchant demo)
    if (invoice.demo) {
      const wm = document.createElement('div');
      wm.textContent = 'DEMO — no válida fiscalmente';
      wm.style.cssText =
        'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;' +
        'transform:rotate(-18deg);font-size:34px;font-weight:800;color:rgba(220,38,38,.12);' +
        'pointer-events:none;user-select:none;z-index:5;text-align:center';
      page.style.position = 'relative';
      page.appendChild(wm);
    }

    // --- Sección: estado + total destacado ---
    const summarySec = document.createElement('div');
    summarySec.className = 'detail-section factura-resumen';
    page.appendChild(summarySec);

    const summaryRow = document.createElement('div');
    summaryRow.className = 'detail-summary';
    summarySec.appendChild(summaryRow);

    // Izq: nº + estado (+ VeriFactu)
    const stateBlock = document.createElement('div');
    const numLine = document.createElement('div');
    // SCRUM-2154 ⑤ · el número ya está en el título: aquí la hoja lo oculta y quedan sólo los distintivos.
    numLine.className = 'factura-distintivos';
    numLine.innerHTML = `<span class="j1-fac-numero">${invoice.number || ''}</span>`;
    if (invoice.vfHash) {
      const badge = document.createElement('span');
      badge.style.cssText = 'font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--brand-tint);color:var(--green-700);border:1px solid var(--green-100)';
      badge.textContent = '✓ VeriFactu';
      numLine.appendChild(badge);
    }
    if (esRectificativa) {
      const badge = document.createElement('span');
      badge.style.cssText = 'font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--red-50);color:var(--red-600);border:1px solid var(--red-600)';
      badge.textContent = 'RECTIFICATIVA';
      numLine.appendChild(badge);
    }
    if (isReceipt) {
      const badge = document.createElement('span');
      badge.style.cssText = 'font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--neutral-100);color:var(--muted);border:1px solid var(--border)';
      badge.textContent = 'JUSTIFICANTE';
      numLine.appendChild(badge);
    }
    stateBlock.appendChild(numLine);

    // SCRUM-153: mapeo canónico (api.js), el mismo que el listado. Antes eran dos ternarios
    // separados que había que acordarse de tocar a la vez, y los dos caían a PENDIENTE.
    const metaFactura = invoiceStatusMeta(anulada ? 'annulled' : st);
    const spanStatus = document.createElement('span');
    spanStatus.className = `status-pill ${metaFactura.pillClass}`;
    spanStatus.textContent = metaFactura.label;
    if (!sinDinero || anulada) stateBlock.appendChild(spanStatus);

    // WA-0b: chip de entrega del WhatsApp de la factura (J4)
    const waChipHtml = window.waDeliveryChip && window.waDeliveryChip(invoice.waDelivery);
    if (waChipHtml) {
      const wrap = document.createElement('span');
      wrap.style.cssText = 'margin-left:8px';
      wrap.innerHTML = waChipHtml;
      stateBlock.appendChild(wrap);
    }
    summaryRow.appendChild(stateBlock);

    // SCRUM-2155 · LO QUE CONSTA de esta factura, en un solo sitio: lo leen el rótulo del importe, la
    // frase de estado y la línea de progreso. «Enviada» se afirma con un envío registrado (WhatsApp o
    // correo) y con nada más: estar cobrada no lo demuestra.
    const waSt = String((invoice.waDelivery && invoice.waDelivery.status) || '').toLowerCase();
    const porWhatsApp = ['sent', 'delivered', 'read'].includes(waSt)
      || Boolean(invoice.envioDocumento && invoice.envioDocumento.whatsapp === 'enviado');
    const enviada = porWhatsApp || invoice.correoEnviado === true;
    const porCorreo = enviada && invoice.correoEnviado === true;
    // Una rectificativa nace `paid` y la factura que corrige ya no se debe entera: de ninguna de las
    // dos se dice cuánto falta ni que se haya cobrado.
    const conRectificacion = invoice.type === 'R1'
      || (Array.isArray(invoice.rectifiedBy) && invoice.rectifiedBy.length > 0);
    const porCobrar = !conRectificacion && (st === 'pending' || st === 'expired');
    const sinEfecto = st === 'annulled' && !isReceipt && !conRectificacion;
    let rotuloImporte = 'Total';
    if (porCobrar) rotuloImporte = 'Te falta por cobrar';
    else if (!conRectificacion && st === 'paid') rotuloImporte = 'Cobrado';
    else if (sinEfecto) rotuloImporte = 'Factura sin efecto';

    // Der: total destacado
    const totalBlock = document.createElement('div');
    totalBlock.className = 'factura-importe';
    totalBlock.innerHTML =
      `<div class="detail-total-label">${rotuloImporte}</div>` +
      `<div class="detail-total-amount">${fmtInvMoney(invoice.total, invoice.currency)}</div>`;
    if (!sinDinero) summaryRow.appendChild(totalBlock);

    // SCRUM-285 (§B4, punto 3) · BLOQUE «Cobro»: contexto, NO botón.
    //
    // El detalle de factura SABÍA que había un cobro —`invoice.chargeId` decidía qué botones
    // pintar en cinco sitios— y no enseñaba NADA de él. El comentario de más abajo llamaba
    // «callejón» a ese estado, y lo era: el profesional tenía que salir del documento e ir a
    // Cobros a buscar a mano cuándo entró su dinero.
    //
    // ⚠️ NO ENLAZA, y no es un olvido: **la ficha de detalle de cobro NO EXISTE**. `charge-detail`
    // no está en el dispatch de `app.js` (25 `case` enumerados, ninguno) y `appState.chargeId` no
    // existe. Si algún día se construye esa pantalla, ESTE bloque es el sitio natural del enlace.
    //
    // ⚠️ Y LA FECHA ES LA DE PROCESO, NO LA DEL INGRESO (SCRUM-397): `paidAt` se escribe con
    // `new Date()` en los tres sitios que lo tocan. Desde SCRUM-397 lo marcado va bien; los cobros
    // ANTIGUOS conservan la fecha vieja y NO se tocan. Que nadie lo lea como un fallo nuevo.
    //
    // SCRUM-2155 · que exista el cobro (el enlace de pago) NO es que haya entrado el dinero: importe y
    // fecha solo con el pago hecho. Con el cobro cancelado queda su etiqueta, sin importe.
    if (invoice.chargeId) {
      const dineroDentro = st === 'paid' || Boolean(invoice.paidAt);
      const cobroBlock = document.createElement('div');
      cobroBlock.className = 'detail-cobro';
      const cuando = invoice.paidAt
        ? new Date(invoice.paidAt).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })
        : '';
      if (dineroDentro) {
        cobroBlock.innerHTML =
          '<div class="detail-total-label">Cobro</div>'
          + `<div class="detail-cobro-importe">${fmtInvMoney(invoice.total, invoice.currency)}</div>`
          + (cuando ? `<div class="detail-cobro-fecha">${cuando}</div>` : '');
      }
      // SCRUM-1532e · etiqueta de estado de un cobro cancelado (literal firmado: SCRUM-1532 c.22455).
      // Pill neutra del inventario: cancelar no es un error, y la factura sigue pendiente.
      if (invoice.estadoDelCobro === 'cancelled') {
        const pillCobro = document.createElement('span');
        pillCobro.className = 'status-pill status-pill-draft detail-cobro-estado';
        pillCobro.textContent = 'Cobro cancelado';
        cobroBlock.appendChild(pillCobro);
      }
      if (dineroDentro || invoice.estadoDelCobro === 'cancelled') summaryRow.appendChild(cobroBlock);
    }
    // Si NO hay cobro no se pinta nada: un bloque «Cobro» vacío en la pantalla del dinero se lee
    // como un fallo de carga. O está el dato, o no está la sección.

    // SCRUM-2155 · la situación, con palabras (forma del boceto de SCRUM-2154).
    const frases = [];
    if (porCobrar) {
      if (porWhatsApp && porCorreo) frases.push('Enviada por WhatsApp y por correo.');
      else if (porWhatsApp) frases.push('Enviada por WhatsApp.');
      else if (porCorreo) frases.push('Enviada por correo.');
      else frases.push(isReceipt ? 'No consta que lo hayas enviado desde YaQu.' : 'No consta que la hayas enviado desde YaQu.');
      // «Vence» es futuro: ya vencida, lo dicen el estado y la fila «Vence el» de Cobro.
      const vence = invoice.dueDate ? new Date(invoice.dueDate) : null;
      if (st !== 'expired' && vence && vence.setHours(23, 59, 59, 999) >= Date.now()) {
        frases.push(`Vence el ${vence.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}.`);
      }
    } else if (sinEfecto) {
      frases.push('No hay que cobrarla. Sigue guardada, no se ha borrado.');
    }
    if (frases.length) {
      const situacion = document.createElement('div');
      situacion.className = 'detail-situacion';
      frases.forEach((frase) => {
        const p = document.createElement('p');
        p.textContent = frase;
        situacion.appendChild(p);
      });
      summarySec.appendChild(situacion);
    }

    // Badges de recordatorios
    if (invoice.reminder7SentAt || invoice.reminder14SentAt) {
      const remDiv = document.createElement('div');
      remDiv.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:14px';
      if (invoice.reminder7SentAt) {
        const b = document.createElement('span');
        b.style.cssText = 'font-size:11px;padding:3px 9px;border-radius:999px;background:var(--amber-50);color:#92400e;font-weight:600';
        b.textContent = `💬 Recordatorio 7d: ${new Date(invoice.reminder7SentAt).toLocaleDateString('es-ES')}`;
        remDiv.appendChild(b);
      }
      if (invoice.reminder14SentAt) {
        const b = document.createElement('span');
        b.style.cssText = 'font-size:11px;padding:3px 9px;border-radius:999px;background:var(--red-50);color:var(--red-600);font-weight:600';
        b.textContent = `💬 Recordatorio 14d: ${new Date(invoice.reminder14SentAt).toLocaleDateString('es-ES')}`;
        remDiv.appendChild(b);
      }
      summarySec.appendChild(remDiv);
    }

    // ── SCRUM-1787b · LÍNEA DE PROGRESO: Emitida → Enviada → Cobrada ───────────────────────
    // La misma idea que `buildStatusTimeline` del presupuesto, pero con CLASES (bloque J1 de
    // styles.css) y no con `style.cssText`. Textos firmados en SCRUM-1787 c.22303 ③; el final
    // ANULADA / RECTIFICATIVA reutiliza lo que esta ficha y `invoiceStatusMeta` ya pintan.
    // SCRUM-1787o · «Enviada» si salió por WhatsApp O por correo: `correoEnviado` lo pone el GET de
    // la ficha a partir de las filas de `email_messages` de esta factura.
    {
      const fmtPaso = (v) => {
        if (!v) return '';
        try { return new Date(v).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }); } catch { return ''; }
      };
      const cobrada = st === 'paid';
      // SCRUM-2155 · «actual» = lo que toca ahora. Solo toca enviarla si está por cobrar: en una cobrada,
      // anulada o rectificativa que no consta enviada, el paso queda sin hacer.
      const sinEnviar = porCobrar ? 'actual' : 'pendiente';
      const pasos = [
        { label: 'Emitida', estado: 'hecho', fecha: fmtPaso(invoice.createdAt) },
        { label: 'Enviada', estado: enviada ? 'hecho' : sinEnviar, fecha: '' },
      ];
      if (anulada) pasos.push({ label: 'ANULADA', estado: 'final', fecha: '' });
      else if (esRectificativa) pasos.push({ label: 'RECTIFICATIVA', estado: 'final', fecha: '' });
      else pasos.push({ label: 'Cobrada', estado: cobrada ? 'hecho' : 'pendiente', fecha: cobrada ? fmtPaso(invoice.paidAt) : '' });

      // SCRUM-1762am · la fecha, y si acabó anulada o es una rectificativa; por dónde va el cobro, no.
      if (sinDinero) pasos.splice(1, pasos[2].estado === 'final' ? 1 : 2);

      const prog = document.createElement('ol');
      prog.className = 'j1-prog';
      pasos.forEach((p) => {
        const li = document.createElement('li');
        li.className = `j1-prog-paso j1-prog-paso--${p.estado}`;
        li.dataset.estado = p.estado;
        if (p.estado === 'actual') li.setAttribute('aria-current', 'step');
        const punto = document.createElement('span');
        punto.className = 'j1-prog-punto';
        punto.setAttribute('aria-hidden', 'true');
        li.appendChild(punto);
        const rot = document.createElement('span');
        rot.className = 'j1-prog-rotulo';
        rot.textContent = p.label;
        li.appendChild(rot);
        if (p.fecha) {
          const f = document.createElement('span');
          f.className = 'j1-prog-fecha';
          f.textContent = p.fecha;
          li.appendChild(f);
        }
        prog.appendChild(li);
      });
      summarySec.appendChild(prog);
    }

    // --- Sección: datos ---
    // SCRUM-1787b · «Datos» pasa a ser CLIENTE + COBRO en dos columnas, como CLIENTE + DECISIÓN del
    // presupuesto. «Creada» sale: su fecha va en el paso «Emitida». «Dirección» NO se pinta: la
    // factura no la guarda todavía (SCRUM-1787 c.22304/c.22305, llega en 1787d).
    const dataSec = document.createElement('div');
    dataSec.className = 'detail-section';
    const dosCol = document.createElement('div');
    dosCol.className = 'detail-2col';
    dataSec.appendChild(dosCol);

    // SCRUM-1576b · el cliente congelado al emitir (`customerName`); la ficha viva sólo si la
    // factura es anterior al escritor. La misma regla que `clienteDelDocumento` (clienteCongelado.ts).
    const congelado = invoice.customerName != null;
    const cli = invoice.customer || {};
    const colCli = document.createElement('div');
    colCli.innerHTML = '<h3 class="detail-section-title">Cliente</h3>';
    const dl = document.createElement('dl');
    dl.className = 'detail-dl';
    // El rótulo del nombre sigue siendo «Cliente»: es la fila que vigila scrum1576b.
    addDefRow(dl, 'Cliente', congelado ? invoice.customerName : cli.name);
    addDefRow(dl, 'NIF', congelado ? invoice.customerTaxId : null);
    addDefRow(dl, 'Teléfono', congelado ? invoice.customerPhone : cli.phone);
    addDefRow(dl, 'Email', congelado ? invoice.customerEmail : cli.email);
    if (!dl.children.length) dl.innerHTML = '<dd class="j1-fac-sin-datos">Sin datos.</dd>';
    colCli.appendChild(dl);
    dosCol.appendChild(colCli);

    // «Cobro» (firmado, c.22303 ③): «Método» es el rótulo de Cobros y «Pagada» el de esta ficha.
    const dlCobro = document.createElement('dl');
    dlCobro.className = 'detail-dl';
    const metodo = invoice.paidVia
      ? (typeof window.etiquetaMetodoCobro === 'function' ? window.etiquetaMetodoCobro(invoice.paidVia) : invoice.paidVia)
      : null;
    // SCRUM-1787i · «Vence el» (firmado, c.22325 ①): la fecha CONGELADA al emitir, sólo si consta.
    addDefRow(dlCobro, 'Vence el', invoice.dueDate
      ? new Date(invoice.dueDate).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
      : null);
    // SCRUM-1787i · «Formas de pago» (firmado, c.22345 ①): una por cada forma CONGELADA al emitir, sólo
    // si constan. Una clave fuera del conjunto no se pinta en crudo: no tiene literal firmado.
    const FORMAS_DE_PAGO_FIRMADAS = { card: 'Tarjeta', bizum: 'Bizum', transfer: 'Transferencia' };
    const formas = Array.isArray(invoice.payMethods)
      ? invoice.payMethods.map((f) => FORMAS_DE_PAGO_FIRMADAS[f]).filter(Boolean)
      : [];
    addDefRow(dlCobro, 'Formas de pago', formas.length ? formas.join(', ') : null);
    addDefRow(dlCobro, 'Método', metodo);
    addDefRow(dlCobro, 'Pagada', invoice.paidAt ? new Date(invoice.paidAt).toLocaleString('es-ES') : null);
    addDefRow(dlCobro, 'Rectifica a', invoice.rectifies ? invoice.rectifies.number : null);
    addDefRow(dlCobro, 'Rectificada por', (invoice.rectifiedBy && invoice.rectifiedBy.length) ? invoice.rectifiedBy.map((r) => r.number).join(', ') : null);
    // Sin filas no se pinta la columna: un «Cobro» vacío se lee como un fallo de carga.
    if (dlCobro.children.length) {
      const colCobro = document.createElement('div');
      colCobro.innerHTML = '<h3 class="detail-section-title">Cobro</h3>';
      colCobro.appendChild(dlCobro);
      dosCol.appendChild(colCobro);
    }
    page.appendChild(dataSec);

    // --- Sección: etiquetas (SCRUM-595, DOC-05) ---
    // LA MISMA PIEZA que la ficha del presupuesto. Es el punto del ticket: el bloque aplica a los
    // DOS documentos y con el mismo mecanismo.
    //
    // 🔴 Y NO ES EDITAR UNA FACTURA EMITIDA (regla 29). Escribe un campo de la FICHA que no sale
    // del documento por ningún lado: la huella de VeriFactu es una lista cerrada de ocho campos y
    // los parámetros del PDF son lista blanca — las dos cosas MEDIDAS en
    // `tests/scrum595-etiquetas-del-documento.test.mjs`, no supuestas. Va DESPUÉS de «Datos» y
    // ANTES de «Acciones» a propósito: es un dato de la ficha, no una acción sobre el documento.
    if (window.montarEtiquetasDelDocumento && window.appUserRole === 'admin') { // SCRUM-1762am · guardarlas es solo suyo
      window.montarEtiquetasDelDocumento(page, invoice, `/admin/invoices/${invoice.id}/tags`);
    }

    // ── SCRUM-597 (DOC-07) · QUIÉN LLEVA ESTE DOCUMENTO ───────────────────────────────────
    //
    // Categorización, no permiso: dice de quién es el asunto. No cambia quién puede editar ni
    // emitir, y no abre coste ni margen — un técnico asignado sigue sin verlos (P-DOC-3).
    //
    // 🔴 Y NO TOCA LA FACTURA (regla 29). El PATCH escribe SOLO en `invoice_assignees`: asignar
    // una factura EMITIDA no puede cambiar su número, su total ni su PDF. Por eso esta sección
    // puede existir en el detalle de una factura ya sellada sin ser una excepción a nada.
    //
    // El cableado vive en `documentoAsignados.js`, compartido con el presupuesto.
    if (typeof cablearAsignadosDeDocumento === 'function') {
      const asigSec = document.createElement('div');
      asigSec.className = 'detail-section';
      asigSec.dataset.seccion = 'asignados';
      page.appendChild(asigSec);
      cablearAsignadosDeDocumento(document, {
        doc: 'invoice',
        documentoId: invoice.id,
        contenedor: asigSec,
        asignados: invoice.asignados || [],
        // Editar es admin-only, igual que el endpoint (`requireRole('admin')`). Al técnico se le
        // pinta en solo lectura con los nombres que ya trae el detalle.
        puedeEditar: window.appUserRole !== 'tecnico' && window.appUserRole !== 'operario',
        pedir: apiRequest,
        avisar: setStatus,
        alGuardar: () => {},
      });
    }

    // ── SCRUM-1787b · CONCEPTOS: la misma tabla que la ficha del presupuesto ────────────────
    // Solo LEE las líneas ya guardadas en la factura (no toca la emisión). Usa los helpers
    // COMPARTIDOS sin tocarlos: `numerarLineas`/`celdaConcepto` (quoteApartados.js),
    // `quoteDescuentos.importeDeLinea` y `fmtTipoIvaEs` (api.js). El concepto va como NODOS, no
    // como cadena: la descripción larga lleva saltos de línea y el texto no puede inyectar marcado.
    // Sin líneas no se pinta la sección.
    const lineasFac = Array.isArray(invoice.lines) ? invoice.lines : [];
    if (lineasFac.length && typeof numerarLineas === 'function' && typeof celdaConcepto === 'function') {
      const concSec = document.createElement('div');
      concSec.className = 'detail-section factura-conceptos';
      concSec.innerHTML = '<h3 class="detail-section-title">Conceptos</h3>';
      const tablaConc = document.createElement('table');
      // SCRUM-1787e · `j1-fac-conceptos`: a ≤640 px la tabla se APILA (bloque J1 de styles.css): el
      // concepto a todo el ancho y Cant./Precio/IVA/Total debajo, cada uno con su rótulo. Medido a 390 px
      // antes del arreglo: 2 de 5 columnas a la vista y 197 px escondidos tras el scroll de la tabla.
      tablaConc.className = 'table j1-fac-conceptos';
      tablaConc.innerHTML = '<thead><tr><th>Concepto</th><th>Cant.</th>' + (sinDinero ? '' : '<th>Precio</th><th>IVA</th>'
        + '<th class="j1-fac-col-total">Total</th>') + '</tr></thead>';
      // El rótulo de cada celda apilada se LEE de la cabecera: ni un texto nuevo, ni dos copias del mismo.
      const rotulosConc = [...tablaConc.querySelectorAll('thead th')].map((th) => th.textContent);
      const tbodyConc = document.createElement('tbody');
      tablaConc.appendChild(tbodyConc);
      const numeracion = numerarLineas(lineasFac);
      lineasFac.forEach((linea, i) => {
        const l = linea || {};
        const num = numeracion[i] || { cabecera: false, numero: null };
        if (num.cabecera) {
          const trA = document.createElement('tr');
          trA.className = 'quote-apartado';
          const td = document.createElement('td');
          td.colSpan = rotulosConc.length;
          td.appendChild(celdaConcepto(document, `${num.numero}. ${l.concept || ''}`));
          trA.appendChild(td);
          tbodyConc.appendChild(trA);
          return;
        }
        const qty = Number(l.qty) || 0;
        const price = Number(l.price) || 0;
        const tax = Number(l.tax ?? 0);
        const importe = window.quoteDescuentos.importeDeLinea(qty, price, l.dto, tax);
        const tr = document.createElement('tr');
        tr.innerHTML =
          '<td class="quote-line-cel"></td>'
          + `<td>${qty}</td>`
          + (sinDinero ? '' : `<td>${fmtInvMoney(price, invoice.currency)}</td>`
          + `<td>${fmtTipoIvaEs(tax)} %</td>`
          + `<td class="amount j1-fac-col-total">${fmtInvMoney(importe.total, invoice.currency)}</td>`);
        [...tr.children].forEach((td, k) => { if (k > 0) td.dataset.label = rotulosConc[k]; });
        const celda = tr.querySelector('.quote-line-cel');
        if (num.numero) {
          const n = document.createElement('span');
          n.className = 'quote-line-num';
          n.textContent = num.numero;
          celda.appendChild(n);
        }
        celda.appendChild(celdaConcepto(document, l.concept || ''));
        tbodyConc.appendChild(tr);
      });
      concSec.appendChild(tablaConc);
      page.appendChild(concSec);
    }

    // SCRUM-1787l (c.22345 ②) · las Observaciones congeladas al emitir, debajo de los conceptos como
    // en el papel, con el MISMO rótulo y la misma forma que la ficha del presupuesto
    // (`quotesDetailView.js`, `seccionDeTexto`): rótulo y pintado salen de `textoDelDocumento.js`,
    // ningún texto nuevo. Sin texto, o sin la pieza, no se pinta nada.
    const obsFac = invoice.docFooterText;
    const secObsFac = (obsFac != null && String(obsFac).trim() !== ''
      && window.TD_TITULO_OBSERVACIONES && typeof window.textoDelDocumentoPintado === 'function')
      ? (() => {
        const sec = document.createElement('div');
        sec.className = 'detail-section factura-observaciones';
        sec.dataset.seccion = 'observaciones';
        const h = document.createElement('h3');
        h.className = 'detail-section-title';
        h.textContent = window.TD_TITULO_OBSERVACIONES;
        sec.appendChild(h);
        const caja = document.createElement('div');
        caja.className = 'quote-doc-texto';
        caja.appendChild(window.textoDelDocumentoPintado(obsFac));
        sec.appendChild(caja);
        return sec;
      })()
      : null;
    if (secObsFac) page.appendChild(secObsFac);

    // --- Sección: acciones (SCRUM-283 · la LEY del patrón: 1 primaria + ≤2 secundarias + ⋮) ---
    // Se PINTA desde el registro declarativo (invoiceActionsRegistry.js), la MISMA fuente que el
    // guard verifica: nadie escribe la tabla dos veces. El estado decide el destino de cada acción;
    // el rótulo es microcopy sin aprobar y sale con el marcador (regla 30). ANULAR no pasa por aquí:
    // se queda en su propia sección, con su código y su rótulo intactos (excepción de la regla 5).
    //
    // SCRUM-1787b · el bloque se llama «Siguiente paso» y cuelga del resumen (estado + total +
    // progreso), como en la ficha del presupuesto. Lo que cambia es el SITIO en el DOM, que lo
    // decide `appendChild`; este marcador se queda aquí por el orden que vigila scrum597.
    // SCRUM-2154 ⑤ · el contexto (cliente, etiquetas, responsable) va en una columna lateral en escritorio y
    // detrás de los conceptos en móvil. Se envuelve en su sitio y lo coloca la hoja: el orden del DOM y del
    // foco es el de antes.
    const lateral = document.createElement('div');
    lateral.className = 'factura-lateral';
    const seccionesDelContexto = [...page.children].filter((s) => s !== header && s !== summarySec
      && String(s.className).split(' ')[0] === 'detail-section' && !/factura-(conceptos|observaciones)/.test(s.className));
    page.insertBefore(lateral, dataSec);
    seccionesDelContexto.forEach((s) => lateral.appendChild(s));

    // SCRUM-1762am · todo lo de abajo —el PDF, los envíos, el cobro, rectificar, anular— es del administrador.
    if (sinDinero) return;

    const actionsSec = document.createElement('div');
    actionsSec.className = 'detail-next';
    actionsSec.innerHTML = '<div class="detail-next-label">Siguiente paso</div>';
    summarySec.appendChild(actionsSec);

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;align-items:center';
    actionsSec.appendChild(actions);

    // ── SCRUM-845 · EL ESTADO Y EL CONTEXTO YA NO SE CALCULAN AQUÍ ──────────────────────────
    //
    // Vivían en estas constantes LOCALES, dentro de esta función, así que la lista de Facturas no
    // tenía forma de preguntar qué se puede hacer con una factura: no había ni un nombre que
    // llamar. Es la cuarta vez de la misma familia (366 · 823 · 831) y la primera que encontró un
    // instrumento —`npm run censo:decisiones-encerradas`, SCRUM-837— en vez de una persona.
    //
    // Se han mudado VERBATIM a `js/invoiceAccion.js` (`estadoDeFactura` · `ctxAccionesFactura`):
    // mismo mapeo de los cuatro estados de la Parte L —`R1` manda porque es el `type`, columna
    // distinta de `status`; `expired` es un `pending` vencido— y los mismos dos predicados
    // COMPLEMENTARIOS de Bizum de SCRUM-402, que garantizan que la ranura primaria nunca queda
    // vacía. Aquí no cambia ni un destino.
    // Sólo `estadoFactura` se queda, y NO para las acciones: lo lee el selector de método de cobro
    // (l.711). El contexto ya no se calcula aquí — lo pide `destinoDeAccionFactura` cuando le toca.
    // Dejarlo declarado «por si acaso» habría dejado en pantalla dos contextos donde hay uno, que
    // es el mismo aspecto que tenía el defecto de este ticket.
    const estadoFactura = window.estadoDeFactura(invoice);
    // `MARCA_MICRO` se BORRA el 17-ago-2026: ya no tenía ningún consumidor, y desde hoy los ocho
    // rótulos de acción de esta pantalla están aprobados. Dejar la constante habría dejado a mano
    // un marcador que alguien vuelve a enchufar sin querer.

  /**
   * 🔴 SCRUM-707 · EL ESTADO QUE NO RECONOCEMOS SE DICE, NO SE CALLA.
   *
   * Con un estado que la tabla no contempla, `destinoEfectivo` devuelve ahora `'oculta'` para
   * todas las acciones: cero botones y cero TypeError. Pero cero botones **en silencio** no se
   * distingue de un documento que legítimamente no admite nada — una factura `annulled` ofrece
   * dos y podría ofrecer cero mañana. Son dos hechos distintos.
   *
   * ⚠️ Sólo cuando el estado NO está en la tabla (`estadoReconocido`), nunca por tener la lista
   * de acciones vacía: si se disparara por «cero botones», saldría en documentos correctos y en
   * dos días nadie lo leería.
   *
   * ✅ Texto APROBADO por el fundador el 8-sep-2026 (regla 30), en
   * `docs/microcopy/2026-09-08-SCRUM-707-estado-no-reconocido.md`. LITERAL.
   */
  function avisoEstadoNoReconocido(doc, registro, estado) {
    if (typeof window.estadoReconocido !== 'function') return;
    if (window.estadoReconocido(registro, estado)) return;
    const p = doc.createElement('p');
    p.className = 'detail-estado-desconocido';
    p.dataset.estadoDesconocido = '1';
    p.textContent = 'No reconocemos el estado de este documento — no podemos ofrecerte acciones aquí.';
    return p;
  }

    const cubosAcc = { primaria: [], secundaria: [], overflow: [] };

    // Coloca un botón YA CREADO (con su handler intacto) según su destino en este estado. `oculta` no
    // se pinta; `seccion-propia` (Anular) lo pinta su propio código. El rótulo lo pone cada botón al
    // crearse, con el marcador (regla 30); el censo lo capta y el guard de microcopy lo verifica.
    //
    // SCRUM-845: el destino se PREGUNTA a `destinoDeAccionFactura` (`invoiceAccion.js`) en vez de
    // resolverse aquí con una copia local del registro. El criterio es idéntico —el mismo registro
    // y el mismo `destinoEfectivo`—; lo que cambia es que ahora la respuesta tiene un nombre que la
    // lista de Facturas también puede decir.
    function ubicarAccion(btn, id) {
      const destino = window.destinoDeAccionFactura(id, invoice);
      if (destino === 'oculta' || destino === 'seccion-propia') return;
      btn.className = destino === 'primaria' ? 'btn-primary btn-sm'
        : (destino === 'secundaria' ? 'btn-secondary btn-sm' : 'btn-ghost btn-sm');
      cubosAcc[destino].push(btn);
    }

    // Abrir PDF — siempre vía el endpoint que genera bajo demanda si falta
    // (nunca enlazar a invoice.pdfUrl directo, que puede valer 'PENDING_PDF').
    const btnPdf = document.createElement('button');
    btnPdf.className = 'btn-primary btn-sm';
    btnPdf.textContent = 'Descargar PDF';
    btnPdf.addEventListener('click', () => {
      window.open(`/admin/invoices/${invoice.id}/pdf`, '_blank');
    });
    ubicarAccion(btnPdf, 'btnPdf');
  
    // Reenviar por WhatsApp
    const btnWhatsApp = document.createElement('button');
    btnWhatsApp.className = 'btn-secondary btn-sm';
    btnWhatsApp.textContent = 'Enviar por WhatsApp';
  
    // SCRUM-2155 · con móvil también se puede (el servidor manda al móvil y, si no hay, al fijo).
    const canSendWhatsApp = window.ctxAccionesFactura(invoice)['cliente-con-telefono'];

    if (!canSendWhatsApp) {
      btnWhatsApp.disabled = true;
      btnWhatsApp.title =
        'El cliente no tiene teléfono de WhatsApp configurado.';
    }
  
    // SCRUM-2166 · nada sale sin enseñar a quién va (textos firmados: SCRUM-1656 c.23103). El correo que se
    // ofrece cuando el WhatsApp falla también es un envío.
    const correoDeRespaldo = {
      que: 'factura', nombre: invoice.customer && invoice.customer.name, contacto: invoice.customer && invoice.customer.email,
    };
    btnWhatsApp.addEventListener('click', async () => {
      if (!canSendWhatsApp) return;
      const cli = invoice.customer || {};
      const seguir = typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
        que: 'factura', canal: 'whatsapp', nombre: cli.name, contacto: window.numeroDeWhatsApp(cli), junto: btnWhatsApp, donde: actions,
      });
      if (!seguir) return;
  
      btnWhatsApp.disabled = true;
      const originalText = btnWhatsApp.textContent;
      btnWhatsApp.textContent = 'Enviando…';
  
      try {
        const res = await fetch(
          `/admin/invoices/${invoice.id}/resend-whatsapp`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
          },
        );
  
        const data = await res.json().catch(() => ({}));

        // SCRUM-126: !res.ok cubre las precondiciones reales (400/404). waSendFailed cubre
        // el motivo blando (opt-out/tope/etc.), siempre 200 + sent:false.
        if (!res.ok || waSendFailed(data)) {
          // A20.5 (J5): mensaje humano del server + SIEMPRE las 3 salidas
          setStatus('error', mensajeParaPersona({ data }, 'No se pudo enviar por WhatsApp.')); // SCRUM-1233r
          // SCRUM-85: payToken (Charge.receiptToken), NUNCA el chargeId — /pay/invoice ya no acepta el id.
          const payToken = data.pay_token || invoice.payToken;
          statusBox.querySelectorAll('.wa-fallback-bar').forEach((b) => b.remove());
          statusBox.appendChild(waFallbackBar({
            link: payToken ? location.origin + '/pay/invoice/' + payToken : null, // SCRUM-1233s · sin enlace, la barra no ofrece copiar
            onEmail: invoice.customer && invoice.customer.email
              ? () => apiRequest('/admin/invoices/' + invoice.id + '/send-email', { method: 'POST' })
              : null,
            emailDisabledReason: invoice.customer && invoice.customer.email ? null : 'Este cliente no tiene email guardado',
            confirmarCorreo: correoDeRespaldo, // tras el fallo del servidor
            rechazo: data, // SCRUM-2190e
            onRetry: () => btnWhatsApp.click(),
          }));
          return;
        }

        setStatus('success', '✓ Factura reenviada por WhatsApp.');
      } catch (err) {
        setStatus('error', mensajeParaPersona(err, 'No se pudo enviar por WhatsApp.')); // SCRUM-1233r
        statusBox.querySelectorAll('.wa-fallback-bar').forEach((b) => b.remove());
        statusBox.appendChild(waFallbackBar({ // A20.5: también en fallo de red
          link: invoice.payToken ? location.origin + '/pay/invoice/' + invoice.payToken : null,
          onEmail: invoice.customer && invoice.customer.email
            ? () => apiRequest('/admin/invoices/' + invoice.id + '/send-email', { method: 'POST' })
            : null,
          emailDisabledReason: invoice.customer && invoice.customer.email ? null : 'Este cliente no tiene email guardado',
          confirmarCorreo: correoDeRespaldo, // tras el fallo de red
          onRetry: () => btnWhatsApp.click(),
        }));
      } finally {
        btnWhatsApp.disabled = false;
        btnWhatsApp.textContent = originalText;
      }
    });
  
    // La visibilidad por estado la decide el registro (secundaria en pending/paid; oculta en annulled/R1).
    // SCRUM-2155 · sin teléfono y con correo, cede su sitio y va abajo, junto al motivo escrito.
    const cedeElSitio = !canSendWhatsApp && Boolean(invoice.customer && invoice.customer.email);
    if (!cedeElSitio) ubicarAccion(btnWhatsApp, 'btnWhatsApp');

    // SCRUM-2155 · Enviar por correo. La ruta ya existía y solo se ofrecía tras fallar el WhatsApp.
    const btnEmail = document.createElement('button');
    btnEmail.className = 'btn-secondary btn-sm';
    btnEmail.textContent = 'Enviar por correo';
    btnEmail.addEventListener('click', async () => {
      const cli = invoice.customer || {};
      // `donde`: con teléfono el botón vive en el «⋮», que se cierra al pulsar.
      const confirmado = typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
        que: 'factura', canal: 'correo', nombre: cli.name, contacto: cli.email, junto: btnEmail, donde: actions,
      });
      if (!confirmado) return;
      btnEmail.disabled = true;
      try {
        const res = await fetch(`/admin/invoices/${invoice.id}/send-email`, { method: 'POST' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || waSendFailed(data)) {
          setStatus('error', window.mensajeParaPersona({ data }, window.TEXTO_ERROR_GENERICO));
        } else {
          // Se repinta: la frase de arriba decía «No consta que la hayas enviado» y ya no es verdad.
          await renderInvoiceDetailView(container, invoice.id);
          showToast('Factura enviada por correo.');
        }
      } catch {
        setStatus('error', window.TEXTO_ERROR_GENERICO);
      } finally {
        btnEmail.disabled = false;
      }
    });
    if (invoice.customer && invoice.customer.email) ubicarAccion(btnEmail, 'btnEmail');
    if (window.faltaTelefonoParaEnviar(invoice)) {
      const aviso = window.avisoSinTelefono(invoice.customer);
      if (cedeElSitio) aviso.insertBefore(btnWhatsApp, aviso.firstChild);
      actionsSec.appendChild(aviso);
    }

    // Marcar como PAGADA / PENDIENTE
    // SCRUM-153: sobre una factura ANULADA este botón no se pinta. Antes salía «Marcar como
    // PAGADA» —porque el ternario solo miraba si era `paid`—, ofreciendo resucitar un
    // documento fiscal dado de baja. El backend ya lo rechaza (409), pero un botón que
    // siempre falla es peor que no tenerlo: enseña que la pantalla miente.
    // SCRUM-1316l · con alguna línea al 10 %, el medio de cobro es obligatorio (SCRUM-1316 c.22438).
    const conIvaAlDiez = typeof window.llevaLineaAlDiez === 'function' && window.llevaLineaAlDiez(invoice.lines);
    const btnTogglePaid = document.createElement('button');
    btnTogglePaid.className = 'btn-secondary btn-sm';
    btnTogglePaid.textContent = 'Marcar como cobrada';
    // SCRUM-1810b (decisión A+B y literal FIRMADO: SCRUM-1810 c.22535). Sobre un `paid` el clic manda
    // `status: 'pending'` —deshacer el pago—, que el servidor solo admite en un JUSTIFICANTE
    // (`invoiceAdmin.ts`, `UnpayNotAllowedError`). B: en un justificante pagado el rótulo dice lo que
    // hace. Se decide con el mismo `st === 'paid'` que elige `targetStatus` abajo: el rótulo y el clic
    // no pueden discrepar. A (la factura pagada sin botón) va en `ubicarAccion`, más abajo.
    if (isReceipt && st === 'paid') btnTogglePaid.textContent = 'Marcar como pendiente';
    // A: «consta pagado» con el criterio de SCRUM-1532d/1800c (`status: 'paid'` o `paidAt`).
    const constaPagado = st === 'paid' || Boolean(invoice.paidAt);

    btnTogglePaid.addEventListener('click', async () => {
      // El ÚNICO sitio de la ficha que escribe el estado de cobro. El medio y la fecha viajan SOLO si el profesional los
      // dio (SCRUM-441, SCRUM-1618), y solo al cobrar. La frase del servidor va marcada para que se pueda enseñar.
      const guardarEstado = async (estado, selMetodo, inpFechaCobro) => {
        let cuerpo = { status: estado };
        // Sin medio ni fecha (deshacer) los dos ayudantes devuelven el cuerpo tal cual: aquí no se decide por el estado.
        if (typeof window.cuerpoConMetodo === 'function') cuerpo = window.cuerpoConMetodo(cuerpo, selMetodo);
        if (typeof window.cuerpoConFechaDeCobro === 'function') cuerpo = window.cuerpoConFechaDeCobro(cuerpo, inpFechaCobro);
        const res = await fetch(`/admin/invoices/${invoice.id}/status`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cuerpo),
        });
        const data = await res.json();
        if (!res.ok) throw data.message ? errorParaPersona(data.message) : new Error(data.error || 'desconocido');
      };

      // SCRUM-2154 ④ · cobrar abre la hoja; aquí abajo solo queda deshacer un justificante cobrado.
      if (st !== 'paid') {
        abrirHojaDeCobro({ invoice, isReceipt, conIvaAlDiez, volverA: btnTogglePaid, setStatus, guardarEstado });
        return;
      }

      btnTogglePaid.disabled = true;
      const originalText = btnTogglePaid.textContent;
      btnTogglePaid.textContent = 'Actualizando…';

      try {
        await guardarEstado('pending');
  
        // Recargamos la vista con el nuevo estado
        if (window.renderAppView) {
          window.renderAppView('invoice-detail', {
            invoiceId: invoice.id,
          });
        }
      } catch (err) {
        setStatus('error', 'Error actualizando estado: ' + mensajeParaPersona(err, 'inténtalo de nuevo')); // SCRUM-1233r
        btnTogglePaid.disabled = false;
        btnTogglePaid.textContent = originalText;
      }
    });
  
    // La visibilidad por estado la decide el registro: primaria de pending (sin chargeId), «⋮» en
    // paid (Marcar como PENDIENTE), oculta en annulled/R1 —SCRUM-153: una anulada no cambia de
    // estado (Parte L no declara transición que salga de `annulled`)—.
    // SCRUM-1810b · A: en una FACTURA que consta pagada no se pinta (el servidor la rechaza siempre).
    if (!(constaPagado && !isReceipt)) ubicarAccion(btnTogglePaid, 'btnTogglePaid');

    // A21.1 (R14): paquete de evidencia de disputa en 1 clic — con cobro de
    // tarjeta (charge) siempre disponible; la firma digital gana disputas.
    if (invoice.chargeId) {
      const btnDispute = document.createElement('button');
      btnDispute.className = 'btn-secondary btn-sm';
      btnDispute.textContent = 'Ver la reclamación del banco';
      // SCRUM-1257 · P7, firmado en el comentario 17444. Un `J-` antiguo conserva el texto viejo: el
      // paquete lleva ESE documento, y no se le llama factura (SCRUM-1252).
      btnDispute.title = isReceipt
        ? 'Presupuesto firmado + evidencia de aceptación + justificante + registro de mensajes, listo para responder al banco'
        : 'Presupuesto firmado + evidencia de aceptación + factura + registro de mensajes, listo para responder al banco';
      btnDispute.addEventListener('click', () => {
        window.open(`/admin/invoices/${invoice.id}/dispute-package`, '_blank');
      });
      ubicarAccion(btnDispute, 'btnDispute');
    }

    // C1-4: "Confirmar Bizum recibido" (N5) con DOBLE toque — el 1er clic pide
    // confirmación explícita con el importe, el 2º ejecuta. Dispara la misma
    // cadena post-pago que un PSP (paid_via='bizum_manual').
    // 🔴 SCRUM-402: LA BANDERA, NO SOLO EL DATO. La condición era `if (invoice.chargeId)` a secas
    // y el navegador no conocía `BIZUM_MANUAL_ENABLED`, que está en `false`. Resultado: acción
    // PRIMARIA de las facturas `pending`, y al SEGUNDO toque —después de enseñarle al profesional
    // el importe y el nombre de su cliente— un 409 `bizum_disabled` (`chargesAdmin.routes.ts:29`).
    //
    // El backend rechazaba bien; el problema es que se pintaba. **Si se pinta, es porque puede
    // funcionar.** El veredicto lo da el servidor (`/admin/me` → `bizumManualEnabled`): aquí no se
    // reimplementa la bandera, se recibe.
    if (invoice.chargeId && window.appBizumManualEnabled) {
      const amountTxt = fmtMoneyEs(invoice.total, invoice.currency || 'EUR');
      const custName = (invoice.customer && invoice.customer.name) || 'el cliente';
      const btnBizum = document.createElement('button');
      btnBizum.className = 'btn-secondary btn-sm';
      btnBizum.textContent = 'Cobrar por Bizum';
      let armed = false;
      let antes; // SCRUM-1762bd · cómo estaba el botón antes de preguntar
      let caduca; // SCRUM-1762bh · el reloj de la pregunta en curso
      const comoEstaba = () => { armed = false; [btnBizum.className, btnBizum.textContent] = antes; };
      btnBizum.addEventListener('click', async (ev) => {
        tragarClicRepetido(ev)(); // SCRUM-1762ao · un doble clic no contesta a la pregunta
        if (!armed) {
          armed = true;
          antes = [btnBizum.className, btnBizum.textContent];
          btnBizum.className = 'btn-primary';
          btnBizum.textContent = `¿Has recibido ${amountTxt} de ${custName} en tu Bizum? Sí, confirmar`;
          caduca = setTimeout(() => { // desarmar a los 6s si no confirma
            if (armed && !btnBizum.disabled) comoEstaba();
          }, 6000);
          return;
        }
        clearTimeout(caduca); // SCRUM-1762bh · contestada: si falla y se vuelve a preguntar, este reloj quitaba la pregunta nueva
        btnBizum.disabled = true;
        btnBizum.textContent = 'Confirmando…';
        const fin = ponerEnMarcha('bizum:' + invoice.chargeId);
        try {
          const r = await fetch(`/admin/charges/${invoice.chargeId}/confirm-bizum`, { method: 'POST' });
          const d = await r.json().catch(() => ({}));
          fin(r.ok);
          if (!r.ok) {
            const msgs = {
              bizum_disabled: 'Los cobros por Bizum no están activados todavía.',
              charge_not_pending: 'Este cobro ya no está pendiente.',
            };
            throw errorParaPersona(msgs[d.error] || 'No se pudo confirmar. Inténtalo de nuevo.');
          }
          setStatus('success', '✓ Bizum confirmado: factura cobrada.');
          // SCRUM-885 · el documento del cobro no ha salido ni por email ni por WhatsApp. Va en un
          // toast porque la pantalla se repinta justo debajo y se llevaría el aviso de estado.
          const avisoEnvio = avisoDocumentoSinEnviar(d.envioDocumento);
          if (avisoEnvio.mostrar) showToast(avisoEnvio.texto, 'warn');
          if (window.renderAppView) window.renderAppView('invoice-detail', { invoiceId: invoice.id });
        } catch (e) {
          fin(false);
          setStatus('error', mensajeParaPersona(e, 'No se pudo confirmar el Bizum.')); // SCRUM-1233r
          avisarSiNoSeVe(statusBox); // SCRUM-1762az
          btnBizum.disabled = false;
          comoEstaba();
        }
      });
      seguirEnMarcha('bizum:' + invoice.chargeId, btnBizum, 'Confirmando…');
      ubicarAccion(btnBizum, 'btnBizum');
    }

    // SCRUM-1532d · «Cancelar cobro» (GO y literales firmados: SCRUM-1532 c.22430). Solo con el cobro
    // `pending` —la única transición del máster— y en el «⋯» (un acto que no se deshace no es la
    // primaria). Tras cancelar, la ficha se repinta y el botón ya no está; la factura sigue pendiente y
    // el reenvío le crea otro cobro (decisión 2). Los mensajes de error reutilizan los de esta ficha.
    // SCRUM-1800c (c.22496 ①): con la factura ya pagada el botón no se pinta, aunque el cobro siga
    // `pending`. `status: 'paid'` ya lo oculta el registro (`invoiceActionsRegistry.js`); aquí falta
    // solo la factura con `paidAt` y otro estado.
    if (invoice.chargeId && invoice.estadoDelCobro === 'pending' && !invoice.paidAt) {
      const CONFIRMAR_CANCELAR_COBRO = '¿Cancelar este cobro? El cliente ya no podrá pagarlo con este enlace.';
      const btnCancelarCobro = document.createElement('button');
      btnCancelarCobro.className = 'btn-secondary btn-sm';
      btnCancelarCobro.textContent = 'Cancelar cobro';
      btnCancelarCobro.addEventListener('click', async () => {
        if (!window.confirm(CONFIRMAR_CANCELAR_COBRO)) return;
        btnCancelarCobro.disabled = true;
        // SCRUM-644: el fallo NO pinta nada que venga del servidor ni de una excepción; solo uno de los
        // dos literales que esta ficha ya usa para un error de cobro.
        let aviso = null;
        try {
          const r = await fetch(`/admin/charges/${invoice.chargeId}/cancel`, { method: 'POST' });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) {
            // SCRUM-1800c: literal FIRMADO en SCRUM-1800 c.22496 ① para el 409 `document_already_paid`.
            aviso = d.error === 'charge_not_pending'
              ? 'Este cobro ya no está pendiente.'
              : (d.error === 'document_already_paid'
                ? 'Este documento ya consta como pagado: su cobro no se puede cancelar.'
                : 'Error actualizando estado: inténtalo de nuevo');
          }
        } catch (_) {
          aviso = 'Error actualizando estado: inténtalo de nuevo';
        }
        if (aviso) {
          setStatus('error', aviso);
          btnCancelarCobro.disabled = false;
          return;
        }
        if (window.renderAppView) window.renderAppView('invoice-detail', { invoiceId: invoice.id });
      });
      ubicarAccion(btnCancelarCobro, 'btnCancelarCobro');
    }

    // Recordar pago: el estado (solo pending) lo decide el registro; aquí queda el dato (teléfono).
    if (canSendWhatsApp) {
      const btnReminder = document.createElement('button');
      btnReminder.className = 'btn-secondary btn-sm';
      btnReminder.textContent = 'Enviar recordatorio de pago';
      btnReminder.title = 'Envía un WhatsApp recordatorio al cliente';
      btnReminder.addEventListener('click', async () => {
        // SCRUM-2166 · `donde`: el botón vive en el «⋯», que se cierra al pulsar.
        const cli = invoice.customer || {};
        const seguirRecordatorio = typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
          que: 'recordatorio', canal: 'whatsapp', nombre: cli.name, contacto: window.numeroDeWhatsApp(cli), junto: btnReminder, donde: actions,
        });
        if (!seguirRecordatorio) return;
        btnReminder.disabled = true;
        btnReminder.textContent = 'Enviando…';
        try {
          const r = await fetch(`/admin/invoices/${invoice.id}/send-reminder`, { method: 'POST' });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(d.error || 'error');
          // SCRUM-115: 200+ok:true no significa enviado — el resultado real es `sent`.
          // Antes esto miraba r.ok (siempre true aquí) y marcaba el badge pasara lo que pasara.
          if (d.sent === false) {
            setStatus('error', 'El WhatsApp del recordatorio falló. Puedes reintentarlo.');
            btnReminder.disabled = false;
            btnReminder.textContent = '💬 Recordar pago';
            return;
          }
          setStatus('success', '✓ Recordatorio enviado por WhatsApp.');
          // Actualizar badges sin recargar
          if (!invoice.reminder7SentAt)  invoice.reminder7SentAt  = new Date().toISOString();
          else                           invoice.reminder14SentAt = new Date().toISOString();
          btnReminder.textContent = '💬 Recordado';
        } catch (e) {
          setStatus('error', 'Error al enviar el recordatorio.');
          btnReminder.disabled = false;
          btnReminder.textContent = '💬 Recordar pago';
        }
      });
      ubicarAccion(btnReminder, 'btnReminder');
    }

    // Rectificar: el estado (pending/paid; NO en annulled por SCRUM-308, NO en R1) lo decide el
    // registro; aquí queda el dato (que no tenga ya una rectificativa).
    const alreadyRectified = invoice.rectifiedBy && invoice.rectifiedBy.length > 0;
    if (!alreadyRectified) {
      const btnRectify = document.createElement('button');
      btnRectify.className = 'btn-danger btn-sm';
      btnRectify.textContent = 'Emitir factura rectificativa';
      btnRectify.title = 'Emite una factura rectificativa (R1) con los importes en negativo';
      btnRectify.addEventListener('click', async () => {
        const ok = window.confirm(
          `Se emitirá una factura rectificativa de ${invoice.number} con los importes en negativo (anula su efecto fiscal). Esta acción no se puede deshacer. ¿Continuar?`
        );
        if (!ok) return;
        btnRectify.disabled = true;
        btnRectify.textContent = 'Emitiendo…';
        try {
          const r = await fetch(`/admin/invoices/${invoice.id}/rectify`, { method: 'POST' });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) {
            const msg = d.error === 'already_rectified'
              ? `Esta factura ya tiene rectificativa (${d.rectification?.number || ''}).`
              : 'Error emitiendo la rectificativa.';
            throw errorParaPersona(msg);
          }
          setStatus('success', `✓ Rectificativa ${d.number} emitida.`);
          // Abrir el detalle de la nueva rectificativa
          if (window.renderAppView) window.renderAppView('invoice-detail', { invoiceId: d.id });
        } catch (e) {
          setStatus('error', mensajeParaPersona(e, 'Error emitiendo la rectificativa.')); // SCRUM-1233v
          btnRectify.disabled = false;
          btnRectify.textContent = '⎌ Rectificar factura';
        }
      });
      ubicarAccion(btnRectify, 'btnRectify');
      // SCRUM-1142 · 44 px de área de toque (AB6, patrón opt-in de SCRUM-786). DESPUÉS de
      // `ubicarAccion`, que reescribe el className; `overflowMenu` quita sólo las clases de botón.
      btnRectify.classList.add('accion-irreversible-btn-44');
    }

    // ── SCRUM-153 (c) · ANULAR — EN BLOQUE APARTE, NO JUNTO A RECTIFICAR ──────────────
    //
    // La separación visual es el requisito, no la decoración. «Anular» y «Rectificar» suenan
    // a lo mismo para quien no es fiscalista, y si salen como botones hermanos el pro elegirá
    // ANULAR por ser la palabra que suena a lo que quiere. Son cosas distintas:
    //   · Anular   → la factura NUNCA DEBIÓ EXISTIR (duplicada, prueba, subida por error).
    //   · R1       → la operación SÍ existió y hay que corregirla.
    // Por eso esto no se añade a `actions` (donde vive Rectificar) sino a su propia sección,
    // debajo, con su explicación delante. Que cueste un poco más llegar es parte del diseño.
    //
    // Condiciones: solo F1 (nunca un justificante J-), solo `pending` —una pagada no se anula:
    // el dinero entró, la operación existió— y no si ya está anulada.
    // SCRUM-2195 · ni la rectificada por el importe entero: sería corregir lo mismo dos veces (el servidor da 409).
    const puedeAnular = invoice.type !== 'R1'
      && st === 'pending'
      && !invoice.rectificadaPorElTotal
      && !/^J-/i.test(invoice.number || '');

    if (puedeAnular) {
      // SECCIÓN PROPIA, hermana de «Acciones» y no un botón dentro de ella. Es la separación
      // que pide el ticket, hecha con el componente que ya existe (`detail-section`, AB3) en
      // vez de inventar uno.
      const zona = document.createElement('div');
      zona.className = 'detail-section zona-anular';

      const titulo = document.createElement('h3');
      titulo.className = 'detail-section-title';
      titulo.textContent = 'Anular esta factura';

      const explica = document.createElement('p');
      explica.className = 'zona-anular-texto';
      explica.textContent =
        'Solo si esta factura nunca debió existir: duplicada, de prueba, o emitida por error '
        + 'sin que hubiera trabajo. Si el trabajo sí se hizo y hay algo que corregir, usa '
        + 'Rectificar en vez de anular.';

      const btnAnular = document.createElement('button');
      // SCRUM-1142 · 44 px de área de toque (AB6, patrón opt-in de SCRUM-786); `.btn-sm` no se toca.
      btnAnular.className = 'btn-secondary btn-sm accion-irreversible-btn-44';
      btnAnular.textContent = 'Anular factura…';
      btnAnular.title = 'Deja la factura sin efecto. No la borra.';

      // SCRUM-89: si no es admin, se ve DESHABILITADO con la explicación, no escondido —
      // que el técnico aprenda que esto lo hace quien gestiona la cuenta. La seguridad real
      // la da el 403 del backend, no esto.
      const esAdmin = window.appUserRole !== 'tecnico' && window.appUserRole !== 'operario';
      if (!esAdmin) {
        lockActionForRole(btnAnular);
      } else {
        btnAnular.addEventListener('click', () => abrirModalAnular(invoice, setStatus));
      }

      zona.appendChild(titulo);
      zona.appendChild(explica);
      zona.appendChild(btnAnular);
      if (!esAdmin) zona.appendChild(roleLockedNote());
      // A `page` y NO a `actions` a propósito: ver el comentario de arriba.
      page.appendChild(zona);
    }

    // Ensamblar la barra en orden: primaria (regla 1) · secundarias (regla 2) · «⋮» (regla 3). El
    // «⋮» reutiliza overflowMenu de AB3 (a11y, teclado, hoja inferior ≤640px). Si no está cargado,
    // las acciones del overflow se pintan sueltas: perder el menú no puede costar una acción (SCRUM-31).
    // 🔴 Al fusionar SCRUM-707 con main, esta línea seguía pasando `REGISTRO_ACC`: una constante
    // local que SCRUM-845 retiró al sacar el resolutor a `invoiceAccion.js`. Git lo fusionó SIN
    // conflicto —las dos ramas tocaban líneas distintas— y la ficha no montaba: `ReferenceError`,
    // que cazó `scrum600d`. Se pasa el registro por su nombre global, igual que hace
    // `albaranDetailView.js` con el suyo. Un merge sin conflictos no es un merge correcto.
    const avisoF = avisoEstadoNoReconocido(document, window.INVOICE_ACTION_REGISTRY || [], estadoFactura);
    if (avisoF) actions.appendChild(avisoF);
    cubosAcc.primaria.forEach((b) => actions.appendChild(b));
    cubosAcc.secundaria.forEach((b) => actions.appendChild(b));
    if (cubosAcc.overflow.length) {
      if (typeof window.overflowMenu === 'function') actions.appendChild(window.overflowMenu(cubosAcc.overflow));
      else cubosAcc.overflow.forEach((b) => actions.appendChild(b));
    }
  }

  // ── SCRUM-2154 ④ · LA HOJA DE COBRO ──────────────────────────────────────────────────
  // Sustituye al `window.prompt` del importe y recoge los dos campos que iban sueltos en la página. Las rutas y
  // los cuerpos son los de siempre: importe igual al total → PUT …/status; distinto → POST …/payment-anomaly, y la
  // factura sigue pendiente (A21.2, V4/V5): JAMÁS se marca pagada con un importe distinto.
  // Firmados: respuesta del orquestador al plan del trozo ④, 23-dic-2026 (delegación de SCRUM-1656 c.21978).
  const HOJA_COBRO_TEXTOS = Object.freeze({
    importe: '¿Qué importe has recibido?', // APROBADO por el orquestador, SCRUM-2154 ④
    igualFactura: 'Es el total de la factura.', // APROBADO por el orquestador, SCRUM-2154 ④
    igualJustificante: 'Es el total del justificante.', // APROBADO por el orquestador, SCRUM-2154 ④
    distintoFactura: 'No coincide con el total ({total}). La factura seguirá pendiente y quedará anotado lo que has recibido.', // APROBADO por el orquestador, SCRUM-2154 ④
    distintoJustificante: 'No coincide con el total ({total}). El justificante seguirá pendiente y quedará anotado lo que has recibido.', // APROBADO por el orquestador, SCRUM-2154 ④
    anotar: 'Anotar importe', // APROBADO por el orquestador, SCRUM-2154 ④
    ojo: 'Una factura cobrada no vuelve a pendiente. Repasa los datos antes de guardar.', // APROBADO por el orquestador, SCRUM-2154 ④
  });

  /** «1.350,90», «1350.90» o «1350,9 €» → número. Lo que no se entiende, o es negativo, es `null`. PURO. */
  function importeRecibido(texto) {
    const limpio = String(texto == null ? '' : texto).replace(/[\s€]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '');
    return /^\d+([.,]\d+)?$/.test(limpio) ? Number(limpio.replace(',', '.')) : null;
  }

  function abrirHojaDeCobro({ invoice, isReceipt, conIvaAlDiez, volverA, setStatus, guardarEstado }) {
    if (document.getElementById('hoja-cobro')) return;
    const T = HOJA_COBRO_TEXTOS;
    const total = Number(invoice.total);
    const nodo = (tag, clase, txt, id) => {
      const n = document.createElement(tag);
      if (clase) n.className = clase;
      if (txt) n.textContent = txt;
      if (id) n.id = id;
      return n;
    };
    const cliente = (invoice.customer && invoice.customer.name) || invoice.customerName || '';
    const overlay = nodo('div', 'modal-overlay', '', 'hoja-cobro');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'hoja-cobro-t');
    const modal = nodo('div', 'modal hoja-cobro');
    let enviando = false;

    // Mientras se guarda no se cierra: el profesional se iría sin saber si quedó cobrada.
    const cerrar = () => {
      if (enviando) return;
      document.removeEventListener('keydown', alTeclear);
      overlay.remove();
      if (volverA && typeof volverA.focus === 'function') volverA.focus();
    };
    const alTeclear = (e) => {
      if (e.key === 'Escape') { cerrar(); return; }
      if (e.key !== 'Tab') return;
      // El foco da la vuelta dentro de la hoja: detrás hay una página que no se puede usar.
      const focos = Array.from(modal.querySelectorAll('button, input, select')).filter((n) => !n.disabled);
      const primero = focos[0];
      const ultimo = focos[focos.length - 1];
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    };
    modal.appendChild(cabeceraModal({ titulo: 'Marcar como cobrada', idTitulo: 'hoja-cobro-t', alCerrar: cerrar }));

    const cuerpo = nodo('div', 'modal-body');
    cuerpo.appendChild(nodo('p', 'pregunta-de', [`${isReceipt ? 'Justificante' : 'Factura'} ${invoice.number}`, cliente].filter(Boolean).join(' · ')));

    const campo = nodo('div', 'form-group');
    const rotulo = nodo('label', '', T.importe);
    rotulo.htmlFor = 'hoja-cobro-importe';
    const caja = nodo('div', 'hoja-cobro-importe');
    const inpImporte = nodo('input', 'input', '', 'hoja-cobro-importe');
    inpImporte.type = 'text';
    inpImporte.setAttribute('inputmode', 'decimal');
    inpImporte.setAttribute('autocomplete', 'off');
    inpImporte.setAttribute('aria-describedby', 'hoja-cobro-importe-ayuda');
    inpImporte.value = total.toFixed(2).replace('.', ',');
    const euro = nodo('span', '', '€');
    euro.setAttribute('aria-hidden', 'true');
    caja.appendChild(inpImporte);
    caja.appendChild(euro);
    const ayuda = nodo('p', 'hoja-cobro-ayuda', '', 'hoja-cobro-importe-ayuda');
    ayuda.setAttribute('role', 'status');
    campo.appendChild(rotulo);
    campo.appendChild(caja);
    campo.appendChild(ayuda);
    cuerpo.appendChild(campo);

    // SCRUM-1618 · la fecha nace VACÍA, con su ayuda: rellenarla declararía un dato que nadie ha dado.
    const inpFechaCobro = typeof window.pintarFechaDeCobro === 'function' ? window.pintarFechaDeCobro(cuerpo, { id: 'fecha-cobro-factura' }) : null;
    // SCRUM-441 · las opciones las sirve el arranque (PAID_VIA); si no llegaron, `null` y no se manda medio.
    const selMetodo = typeof window.pintarSelectorMetodo === 'function' ? window.pintarSelectorMetodo(cuerpo, { id: 'metodo-cobro-factura' }) : null;
    // SCRUM-1316l · con línea al 10 % el medio es obligatorio, y con «efectivo» sale T4: un AVISO, no un bloqueo.
    if (selMetodo && conIvaAlDiez) {
      selMetodo.required = true;
      selMetodo.setAttribute('aria-required', 'true');
      const avisoEfectivo = nodo('p', 'alert warning', window.COPY_IVA_10.avisoEfectivo, 'metodo-cobro-factura-aviso');
      avisoEfectivo.setAttribute('role', 'status');
      avisoEfectivo.hidden = true;
      selMetodo.parentNode.appendChild(avisoEfectivo);
      selMetodo.setAttribute('aria-describedby', avisoEfectivo.id);
      selMetodo.addEventListener('change', () => {
        avisoEfectivo.hidden = !window.avisoDeEfectivoVisible(true, window.metodoElegido(selMetodo), invoice.metodosConAvisoIvaAlDiez);
      });
    }

    const ojo = nodo('p', 'pregunta-aviso', T.ojo, 'hoja-cobro-ojo');
    cuerpo.appendChild(ojo);
    const error = nodo('p', 'alert error', '', 'hoja-cobro-error');
    error.setAttribute('role', 'alert');
    cuerpo.appendChild(error);
    modal.appendChild(cuerpo);

    const pie = nodo('div', 'pregunta-acciones');
    const btnNo = nodo('button', 'btn-ghost', 'Cancelar', 'hoja-cobro-cancelar');
    const btnSi = nodo('button', 'btn-primary', '', 'hoja-cobro-guardar');
    btnNo.type = 'button';
    btnSi.type = 'button';
    pie.appendChild(btnNo);
    pie.appendChild(btnSi);
    modal.appendChild(pie);

    const repasar = () => {
      const recibido = importeRecibido(inpImporte.value);
      const distinto = recibido !== null && Math.abs(recibido - total) > 0.009;
      inpImporte.setAttribute('aria-invalid', String(recibido === null));
      ayuda.className = recibido === null ? 'hoja-cobro-ayuda hoja-cobro-ayuda--mal' : 'hoja-cobro-ayuda';
      if (recibido === null) ayuda.textContent = 'Importe no válido.';
      else if (distinto) ayuda.textContent = (isReceipt ? T.distintoJustificante : T.distintoFactura).replace('{total}', () => fmtMoneyEs(total, invoice.currency || (window.appLocale && window.appLocale.currency) || 'EUR'));
      else ayuda.textContent = isReceipt ? T.igualJustificante : T.igualFactura;
      btnSi.textContent = distinto ? T.anotar : 'Marcar como cobrada';
      ojo.hidden = isReceipt || distinto;
    };

    const guardar = async () => {
      if (enviando) return;
      error.textContent = '';
      const recibido = importeRecibido(inpImporte.value);
      if (recibido === null) { repasar(); inpImporte.focus(); return; }
      const ocupada = (si) => { enviando = si; btnSi.disabled = si; btnNo.disabled = si; };

      if (Math.abs(recibido - total) > 0.009) {
        ocupada(true);
        try {
          const r = await apiRequest(`/admin/invoices/${invoice.id}/payment-anomaly`, {
            method: 'POST',
            body: JSON.stringify({ amount: recibido }),
          });
          ocupada(false);
          cerrar();
          setStatus('error', '⚠️ ' + (r.message || 'Importe distinto anotado. La factura sigue pendiente.'));
        } catch (e) {
          ocupada(false);
          error.textContent = 'No se pudo anotar el importe. Inténtalo de nuevo.';
        }
        return;
      }
      // SCRUM-1316l · T3 antes de llamar: el servidor lo rechazaría igual (422).
      if (conIvaAlDiez && selMetodo && !window.metodoElegido(selMetodo)) {
        error.textContent = window.COPY_IVA_10.eligeMetodo;
        selMetodo.focus();
        return;
      }
      ocupada(true);
      btnSi.textContent = 'Actualizando…';
      try {
        await guardarEstado('paid', selMetodo, inpFechaCobro);
        ocupada(false);
        cerrar();
        if (window.renderAppView) window.renderAppView('invoice-detail', { invoiceId: invoice.id });
      } catch (err) {
        ocupada(false);
        repasar();
        error.textContent = 'Error actualizando estado: ' + mensajeParaPersona(err, 'inténtalo de nuevo');
      }
    };

    inpImporte.addEventListener('input', repasar);
    inpImporte.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); guardar(); } });
    btnNo.addEventListener('click', cerrar);
    btnSi.addEventListener('click', guardar);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) cerrar(); });
    document.addEventListener('keydown', alTeclear);
    repasar();
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    inpImporte.focus();
    if (typeof inpImporte.select === 'function') inpImporte.select();
  }

  // ── SCRUM-153 (c) · MODAL DE ANULACIÓN ───────────────────────────────────────────────
  //
  // NO es un `confirm()` de una línea, a diferencia de Rectificar. Anular es irreversible sobre
  // un documento fiscal, y el pro tiene que hacer DOS cosas antes: elegir por qué, y leer qué
  // pasa. El motivo no es burocracia — es lo que hace CUMPLIBLE la regla «anular ≠ R1»: los
  // cuatro valores describen situaciones en las que la operación NO existió. Si ninguno encaja,
  // la respuesta correcta es rectificar, y el propio menú lo enseña sin decirlo.
  //
  // Lista CERRADA y no texto libre (decisión del fundador): (a) RGPD — un campo libre en zona
  // fiscal invita a escribir datos personales que no hay obligación de recoger; (b) se puede
  // contar («60 % duplicadas» es un bug de producto); (c) el registro oficial de la AEAT NO
  // lleva motivo —comprobado contra el XSD—, así que esto es interno y nada obliga a su forma.
  const MOTIVOS_ANULACION = [
    { valor: 'duplicada',            texto: 'Factura duplicada' },
    { valor: 'error_sin_operacion',  texto: 'Emitida por error (no hubo trabajo)' },
    { valor: 'datos_cliente',        texto: 'Datos del cliente equivocados' },
    { valor: 'prueba',               texto: 'Era una prueba' },
  ];

  // Escape local: `escHtml` vive en aiQuoteAssistant.js, que carga DESPUÉS de este fichero.
  // Al hacer clic ya está definido, pero es una dependencia invisible que se rompería el día
  // que alguien reordene los <script> — y el fallo sería inyección de HTML, no un error visible.
  const escAnul = (v) => String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function abrirModalAnular(invoice, setStatus) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal j1-anul-modal" role="dialog" aria-modal="true" aria-labelledby="anul-t">
        <div class="modal-body">
          <div class="field">
            <label for="anul-motivo">¿Por qué se anula?</label>
            <select id="anul-motivo" class="j1-anul-motivo">
              <option value="">Elige un motivo…</option>
              ${MOTIVOS_ANULACION.map((m) => `<option value="${m.valor}">${m.texto}</option>`).join('')}
            </select>
          </div>

          <div class="alert warning j1-anul-aviso">
            <strong>Qué pasa al anular</strong>
            <ul class="j1-anul-lista">
              <li><strong>No se borra nada.</strong> La factura sigue existiendo, marcada como
                  ANULADA, y conserva su registro y su huella.</li>
              <li>El número <strong>${escAnul(invoice.number)}</strong> queda usado:
                  <strong>no se reutiliza</strong> ni se renumera lo demás.</li>
              <li>No se puede deshacer. Si luego hay que cobrar ese trabajo, se emite una
                  factura nueva.</li>
            </ul>
          </div>

          <div class="alert j1-anul-err" id="anul-err"></div>

          <div class="j1-anul-acciones">
            <button class="btn-ghost btn-sm" id="anul-no">Cancelar</button>
            <button class="btn-danger btn-sm accion-irreversible-btn-44" id="anul-si" disabled>Anular factura</button>
          </div>
        </div>
      </div>
    `;
    // SCRUM-446: la cabecera sale del constructor compartido. El título va SIN `escAnul`: el
    // constructor usa `textContent`, así que escaparlo aquí haría visible el «&amp;».
    // Y conserva `id="anul-t"`, que es a quien apunta el `aria-labelledby` del modal.
    overlay.querySelector('.modal').prepend(cabeceraModal({
      titulo: `Anular la factura ${invoice.number}`, idTitulo: 'anul-t', idCierre: 'anul-x',
    }));
    document.body.appendChild(overlay);

    const cerrar = () => overlay.remove();
    const motivo = overlay.querySelector('#anul-motivo');
    const btnSi = overlay.querySelector('#anul-si');
    const err = overlay.querySelector('#anul-err');

    overlay.querySelector('#anul-x').onclick = cerrar;
    overlay.querySelector('#anul-no').onclick = cerrar;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) cerrar(); });
    document.addEventListener('keydown', function esc(e) {
      if (e.key === 'Escape') { cerrar(); document.removeEventListener('keydown', esc); }
    });

    // El botón nace DESHABILITADO: sin motivo no se puede anular. Es la mitad de la
    // «confirmación explícita» — la otra mitad es que el motivo obliga a mirar la lista y
    // darse cuenta de si lo que se quiere es rectificar.
    motivo.addEventListener('change', () => { btnSi.disabled = !motivo.value; });
    motivo.focus();

    btnSi.addEventListener('click', async () => {
      btnSi.disabled = true;
      btnSi.textContent = 'Anulando…';
      err.style.display = 'none';
      try {
        const r = await fetch(`/admin/invoices/${invoice.id}/annul`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ motivo: motivo.value }),
        });
        const d = await r.json().catch(() => ({}));
        // SCRUM-1233v · la frase del servidor escrita para personas se queda; su código y el error de red, no.
        if (!r.ok) throw errorParaPersona(mensajeParaPersona({ data: d }, 'No se pudo anular la factura.'));
        cerrar();
        setStatus('success', `✓ Factura ${invoice.number} anulada. Su número no se reutiliza.`);
        if (window.renderAppView) window.renderAppView('invoice-detail', { invoiceId: invoice.id });
      } catch (e) {
        err.textContent = mensajeParaPersona(e, 'No se pudo anular la factura.');
        err.classList.add('error'); // SCRUM-1233w · en rojo, como los demás fallos
        err.style.display = 'block';
        btnSi.disabled = false;
        btnSi.textContent = 'Anular factura';
      }
    });
  }

  // Hacemos la función accesible desde otros scripts
  window.renderInvoiceDetailView = renderInvoiceDetailView;
  