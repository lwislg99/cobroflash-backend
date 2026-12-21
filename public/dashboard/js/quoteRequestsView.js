// public/dashboard/js/quoteRequestsView.js

async function renderQuoteRequestsView(container) {
  container.innerHTML = '';

  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:20px;max-width:860px';
  container.appendChild(wrap);

  // ── Header ──────────────────────────────────────────────────────────────
  const header = document.createElement('div');
  header.className = 'data-card-header customers-card';
  header.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap';

  const titleBlock = document.createElement('div');
  titleBlock.innerHTML = `
    <h2 style="margin:0 0 4px;font-size:17px;font-weight:700;color:var(--neutral-900)">Solicitudes de presupuesto</h2>
    <p style="margin:0;font-size:13px;color:var(--neutral-400)">Peticiones enviadas por clientes desde su portal.</p>
  `;
  header.appendChild(titleBlock);

  const filterSel = document.createElement('select');
  filterSel.style.cssText = 'padding:6px 10px;border:1.5px solid var(--neutral-200);border-radius:8px;font-size:13px;background:#fff;cursor:pointer';
  filterSel.innerHTML = `
    <option value="pending">Pendientes</option>
    <option value="all">Todas</option>
    <option value="done">Completadas</option>
  `;
  // SCRUM-2063 ④ · «+ Apuntar en espera» (P30), solo admin (firma SCRUM-1656 c.23793, punto 4). Va junto
  // al filtro, en la cabecera: es la acción principal de esta pantalla, así que no usa la variante pequeña.
  const accionesCabecera = document.createElement('div');
  accionesCabecera.className = 'solicitudes-cabecera-acciones';
  accionesCabecera.appendChild(filterSel);
  if (window.appUserRole === 'admin') {
    const btnApuntar = document.createElement('button');
    btnApuntar.type = 'button';
    btnApuntar.className = 'btn-primary';
    btnApuntar.textContent = '+ Apuntar en espera';
    btnApuntar.addEventListener('click', function () {
      qrEsperaAbrirApuntar(function (creada) {
        const nombre = (creada && creada.customer && creada.customer.name) || '';
        setAlert('success', creada && creada.clienteReutilizado
          ? qrEsperaHueco('{nombre} ya era cliente: la solicitud va a su ficha.', { nombre: nombre })
          : 'Apuntado en espera.');
        loadRequests();
      });
    });
    accionesCabecera.appendChild(btnApuntar);
  }
  header.appendChild(accionesCabecera);
  wrap.appendChild(header);

  const alertEl = document.createElement('div');
  alertEl.className = 'alert';
  alertEl.style.display = 'none';
  wrap.appendChild(alertEl);

  function setAlert(type, msg) {
    alertEl.textContent = msg || '';
    alertEl.className = 'alert';
    if (type === 'success') alertEl.classList.add('success');
    if (type === 'error')   alertEl.classList.add('error');
    alertEl.style.display = type ? 'block' : 'none';
  }

  // ── Lista ────────────────────────────────────────────────────────────────
  const listWrap = document.createElement('div');
  listWrap.style.cssText = 'display:flex;flex-direction:column;gap:12px';
  wrap.appendChild(listWrap);

  async function loadRequests() {
    const status = filterSel.value;
    uiSkeletonCards(listWrap, 3); // A6.2: esqueleto en vez de "Cargando…"

    let requests;
    try {
      requests = await apiRequest(`/admin/quote-requests?status=${status}`);
    } catch {
      listWrap.innerHTML = '<p style="color:var(--red-600);font-size:13px">Error al cargar las solicitudes.</p>';
      return;
    }

    if (!requests || requests.length === 0) {
      listWrap.innerHTML = `
        <div class="customers-card empty-state" style="padding:40px">
          <div class="empty-state-icon">📋</div>
          <div class="empty-state-title">Sin solicitudes ${status === 'pending' ? 'pendientes' : ''}</div>
          <div class="empty-state-desc">Cuando un cliente pulse "Solicitar presupuesto" en su portal, aparecerá aquí.</div>
        </div>`;
      return;
    }

    listWrap.innerHTML = '';
    requests.forEach(function (req) {
      const date = new Date(req.createdAt).toLocaleString('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      const statusLabels = { pending: 'Pendiente', read: 'Vista', done: 'Gestionada' };
      const statusColors = { pending: 'status-pill-pending', read: 'status-pill-draft', done: 'status-pill-accepted' };

      // MEDIA-1 (FASE 3): fotos que el cliente mandó por WhatsApp, adjuntas a la
      // solicitud. Miniaturas que abren la imagen completa (servida con tenancy).
      const photos = Array.isArray(req.attachments) ? req.attachments.filter(function (a) { return a.kind === 'photo'; }) : [];
      const galleryHtml = photos.length ? (
        '<div style="margin-bottom:12px">' +
          '<div style="font-size:11.5px;color:var(--neutral-400);font-weight:600;text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px">📎 Fotos del cliente</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            photos.map(function (p) {
              return '<a href="' + p.url + '" target="_blank" rel="noopener" title="Abrir foto" ' +
                'style="display:block;width:74px;height:74px;border-radius:8px;overflow:hidden;border:1px solid var(--neutral-200);background:var(--neutral-50)">' +
                '<img src="' + p.url + '" alt="Foto adjunta a la solicitud" loading="lazy" ' +
                'style="width:100%;height:100%;object-fit:cover;display:block"/></a>';
            }).join('') +
          '</div>' +
        '</div>'
      ) : '';

      const card = document.createElement('div');
      card.className = 'customers-card';
      card.style.cursor = 'default';
      card.setAttribute('data-solicitud', String(req.id));

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:10px">
          <div>
            <div style="font-weight:700;font-size:15px;color:var(--neutral-900)">${escReq(req.customer?.name || 'Cliente')}</div>
            <div style="font-size:12px;color:var(--neutral-400);margin-top:2px">${escReq(req.customer?.email || '')} ${req.customer?.phone ? '· ' + escReq(req.customer.phone) : ''}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span class="status-pill ${statusColors[req.status] || 'status-pill-draft'}">${statusLabels[req.status] || req.status}</span>
            <span style="font-size:12px;color:var(--neutral-400)">${date}</span>
          </div>
        </div>
        <div id="req-espera-${req.id}"></div>
        <div style="background:var(--neutral-50);border-radius:8px;padding:12px;font-size:13.5px;color:var(--neutral-700);border:1px solid var(--neutral-100);white-space:pre-wrap;word-break:break-word;margin-bottom:12px">${escReq(req.description)}</div>
        ${galleryHtml}
        <div class="solicitud-acciones" style="display:flex;gap:8px;flex-wrap:wrap" id="req-actions-${req.id}"></div>
      `;

      const actionsDiv = card.querySelector(`#req-actions-${req.id}`);

      // SCRUM-2063 ④ · lo de la lista de espera: urgente, fotos, visita y días esperando (P50-P55).
      const huecoEspera = card.querySelector(`#req-espera-${req.id}`);
      if (huecoEspera) huecoEspera.appendChild(qrEsperaBloque(req));

      // Botón crear presupuesto para este cliente
      const btnQuote = document.createElement('button');
      btnQuote.className = 'btn-primary btn-sm';
      btnQuote.textContent = '+ Crear presupuesto';
      btnQuote.onclick = () => {
        if (window.renderAppView) renderAppView('quotes-new');
        // Pre-seleccionar cliente si se implementa
      };
      actionsDiv.appendChild(btnQuote);

      // Botón marcar como gestionada
      if (req.status !== 'done') {
        const btnDone = document.createElement('button');
        btnDone.className = 'btn-ghost btn-sm';
        btnDone.textContent = '✓ Marcar gestionada';
        btnDone.onclick = async () => {
          btnDone.disabled = true;
          try {
            await apiRequest(`/admin/quote-requests/${req.id}`, {
              method: 'PATCH',
              body: JSON.stringify({ status: 'done' }),
            });
            setAlert('success', 'Solicitud marcada como gestionada.');
            await loadRequests();
          } catch {
            setAlert('error', 'Error al actualizar.');
            btnDone.disabled = false;
          }
        };
        actionsDiv.appendChild(btnDone);
      }

      // SCRUM-2063 ④ · la fecha y el enlace, solo admin y solo mientras no está gestionada.
      if (window.appUserRole === 'admin' && req.status !== 'done') {
        qrEsperaAccionesDeAdmin(req, actionsDiv, {
          recargar: loadRequests,
          avisar: setAlert,
        });
      }

      listWrap.appendChild(card);
    });
  }

  filterSel.addEventListener('change', loadRequests);
  await loadRequests();
}

// ═════════════════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-2063 ④ · LA LISTA DE ESPERA EN EL PANEL
//
// Textos firmados por el orquestador por delegación del fundador, SCRUM-1656 comentario 23793
// (`docs/microcopy/2026-12-21-SCRUM-2063-lista-de-espera.md`, P30-P61). `{…}` es un hueco.
//
// 🔴 YaQu NO ENVÍA NADA desde aquí: «Mandar enlace por mi WhatsApp» abre `wa.me` en el WhatsApp DEL
// PROFESIONAL con el mensaje ya escrito (P61), y es él quien lo manda. No pasa por J6 ni por plantillas.
// El número sale de `contactoDelCliente` (api.js), la MISMA regla que Clientes: el móvil y, si no hay, el
// teléfono. Sin ninguno, «Copiar enlace».
//
// Todo nodo nace de `createElement` y todo dato entra por `textContent`; el aspecto va en clases de
// `styles.css` (`.solicitud-espera…`, `.qr-espera-…`), ni un `style=` nuevo.
// ═════════════════════════════════════════════════════════════════════════════════════════════════════

/** Rellena los huecos `{x}` de un texto firmado. Con función, para que un `$` del dato no se interprete. */
function qrEsperaHueco(plantilla, valores) {
  return String(plantilla).replace(/\{(\w+)\}/g, function (todo, k) {
    return Object.prototype.hasOwnProperty.call(valores, k) ? String(valores[k]) : todo;
  });
}

/** `YYYY-MM-DD` de lo que sirva el servidor (una columna DATE llega como `…T00:00:00.000Z`). */
function qrEsperaDiaISO(v) {
  return v ? String(v).slice(0, 10) : null;
}

/** Día y mes corto («12», «ene») de una columna DATE. `Intl` da el nombre; sin el punto de abreviatura. */
function qrEsperaDiaCorto(diaISO) {
  const p = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    .formatToParts(new Date(diaISO + 'T00:00:00.000Z'));
  let dia = '';
  let mes = '';
  p.forEach(function (x) {
    if (x.type === 'day') dia = x.value;
    if (x.type === 'month') mes = x.value.replace(/\.$/, '');
  });
  return { dia: dia, mes: mes };
}

/** P53 / P54: «Visita: 12–16 ene», «Visita: 12 ene» o «Sin fecha». */
function qrEsperaVentana(desde, hasta) {
  const d = qrEsperaDiaISO(desde);
  const h = qrEsperaDiaISO(hasta);
  if (!d || !h) return 'Sin fecha';
  const a = qrEsperaDiaCorto(d);
  const b = qrEsperaDiaCorto(h);
  if (d === h) return qrEsperaHueco('Visita: {fecha}', { fecha: a.dia + ' ' + a.mes });
  const tramo = d.slice(0, 7) === h.slice(0, 7)
    ? a.dia + '–' + b.dia + ' ' + b.mes
    : a.dia + ' ' + a.mes + '–' + b.dia + ' ' + b.mes;
  return qrEsperaHueco('Visita: {fecha}', { fecha: tramo });
}

/** P55: días naturales desde que entró, en el reloj de quien mira. */
function qrEsperaDias(creada) {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const d = new Date(creada);
  d.setHours(0, 0, 0, 0);
  const n = Math.max(0, Math.round((hoy.getTime() - d.getTime()) / 86400000));
  if (n === 0) return 'Esperando desde hoy';
  if (n === 1) return 'Esperando 1 día';
  return qrEsperaHueco('Esperando {n} días', { n: n });
}

/** P52: solo las FOTOS (un audio del bot no es una foto). */
function qrEsperaFotos(n) {
  return n === 1 ? '📷 1 foto' : qrEsperaHueco('📷 {n} fotos', { n: n });
}

/** El bloque de la tarjeta: la marca de urgente con su motivo y una fila de datos. */
function qrEsperaBloque(req) {
  const bloque = document.createElement('div');
  bloque.className = 'solicitud-espera';
  if (req.urgente === true) {
    const marca = document.createElement('p');
    marca.className = 'solicitud-urgente';
    marca.textContent = '🔴 Urgente';
    bloque.appendChild(marca);
    if (req.urgenteMotivo) {
      const motivo = document.createElement('p');
      motivo.className = 'solicitud-motivo';
      motivo.textContent = qrEsperaHueco('“{motivo}”', { motivo: req.urgenteMotivo });
      bloque.appendChild(motivo);
    }
  }
  const datos = document.createElement('div');
  datos.className = 'solicitud-datos';
  const dato = function (texto, clase) {
    const s = document.createElement('span');
    s.className = 'solicitud-dato' + (clase ? ' ' + clase : '');
    s.textContent = texto;
    datos.appendChild(s);
  };
  dato(qrEsperaVentana(req.visitaDesde, req.visitaHasta), req.visitaDesde && req.visitaHasta ? 'solicitud-dato--fecha' : '');
  const fotos = (Array.isArray(req.attachments) ? req.attachments : []).filter(function (a) { return a.kind === 'photo'; }).length;
  if (fotos > 0) dato(qrEsperaFotos(fotos));
  if (req.status !== 'done' && req.createdAt) dato(qrEsperaDias(req.createdAt));
  bloque.appendChild(datos);
  return bloque;
}

/** Las acciones de admin de la tarjeta: la fecha y el enlace. */
function qrEsperaAccionesDeAdmin(req, contenedor, ops) {
  const btnFecha = document.createElement('button');
  btnFecha.type = 'button';
  btnFecha.className = 'btn-ghost btn-sm';
  btnFecha.textContent = req.visitaDesde ? 'Cambiar fecha' : 'Poner fecha';
  btnFecha.addEventListener('click', function () { qrEsperaAbrirFecha(req, ops.recargar, ops.avisar); });
  contenedor.appendChild(btnFecha);

  const contacto = typeof window.contactoDelCliente === 'function' ? window.contactoDelCliente(req.customer || {}) : null;
  const btnEnlace = document.createElement('button');
  btnEnlace.type = 'button';
  btnEnlace.className = 'btn-ghost btn-sm';
  if (contacto && contacto.whatsapp) {
    btnEnlace.textContent = 'Mandar enlace por mi WhatsApp';
    btnEnlace.addEventListener('click', function () {
      btnEnlace.disabled = true;
      qrEsperaMandarEnlace(req, contacto.whatsapp.href)
        .catch(function () { ops.avisar('error', 'Error al actualizar.'); })
        .then(function () { btnEnlace.disabled = false; });
    });
  } else {
    btnEnlace.textContent = 'Copiar enlace';
    btnEnlace.addEventListener('click', function () {
      btnEnlace.disabled = true;
      qrEsperaCopiarEnlace(req)
        .then(function () { ops.avisar('success', '✓ Enlace copiado.'); })
        .catch(function (e) {
          // Sin portapapeles (navegador viejo o sin permiso): el enlace queda a la vista, seleccionado,
          // para copiarlo a mano. Es un dato, no un texto nuevo.
          if (e && e.enlace) qrEsperaEnlaceAMano(contenedor, e.enlace);
          else ops.avisar('error', 'Error al actualizar.');
        })
        .then(function () { btnEnlace.disabled = false; });
    });
  }
  contenedor.appendChild(btnEnlace);
}

function qrEsperaPedirEnlace(req) {
  return apiRequest('/admin/quote-requests/' + req.id + '/enlace-espera', { method: 'POST' })
    .then(function (r) { return r && r.url; });
}

/**
 * El {Negocio} de P61: el MISMO nombre que ve el cliente en la página (razón social o, si no hay, el
 * nombre), servido por `/admin/me` → `merchantNegocio`. Se pide UNA vez, al primer enlace, y se guarda:
 * el arranque (`app.js`) no lo trae.
 */
let qrEsperaNombreDelNegocio = null;
function qrEsperaNegocio() {
  if (qrEsperaNombreDelNegocio !== null) return Promise.resolve(qrEsperaNombreDelNegocio);
  return apiRequest('/admin/me').then(function (me) {
    qrEsperaNombreDelNegocio = String((me && (me.merchantNegocio || me.merchantName)) || '').trim();
    return qrEsperaNombreDelNegocio;
  });
}

/**
 * Abre la ventana EN EL MISMO TOQUE (si se abriera después de la respuesta, el navegador la bloquearía) y
 * la lleva a `wa.me` con P61 cuando llega el enlace. La ventana no puede tocar el panel (`opener = null`).
 */
function qrEsperaMandarEnlace(req, hrefWa) {
  const ventana = window.open('', '_blank');
  return Promise.all([qrEsperaPedirEnlace(req), qrEsperaNegocio()]).then(function (r) {
    const url = r[0];
    if (!url) throw new Error('enlace');
    const texto = qrEsperaHueco(
      'Hola {nombre}, soy {Negocio}. Te he apuntado para la visita. Aquí ves la fecha aproximada y puedes mandarme fotos de la avería: {enlace}',
      { nombre: (req.customer && req.customer.name) || '', Negocio: r[1], enlace: url },
    );
    const destino = hrefWa + '?text=' + encodeURIComponent(texto);
    if (ventana && !ventana.closed) {
      ventana.opener = null;
      ventana.location.href = destino;
    } else {
      window.location.href = destino;
    }
  }).catch(function (e) {
    if (ventana && typeof ventana.close === 'function') ventana.close();
    throw e;
  });
}

/**
 * Copia el enlace. Safari solo deja escribir en el portapapeles DENTRO del toque, así que, si se puede, se
 * le da la PROMESA del texto (`ClipboardItem`); si no, se escribe al llegar la respuesta.
 */
function qrEsperaCopiarEnlace(req) {
  const pedido = qrEsperaPedirEnlace(req);
  const portapapeles = navigator.clipboard;
  const aMano = function (url) { const e = new Error('portapapeles'); e.enlace = url; throw e; };
  const escribir = function (url) {
    if (!url) throw new Error('enlace');
    if (!portapapeles || typeof portapapeles.writeText !== 'function') return aMano(url);
    return portapapeles.writeText(url).then(function () { return url; }, function () { return aMano(url); });
  };
  if (typeof window.ClipboardItem === 'function' && portapapeles && typeof portapapeles.write === 'function') {
    const item = new window.ClipboardItem({
      'text/plain': pedido.then(function (u) { return new Blob([u || ''], { type: 'text/plain' }); }),
    });
    return portapapeles.write([item]).then(function () { return pedido; }, function () { return pedido.then(escribir); });
  }
  return pedido.then(escribir);
}

function qrEsperaEnlaceAMano(contenedor, url) {
  let campo = contenedor.querySelector('.qr-espera-enlace');
  if (!campo) {
    campo = document.createElement('input');
    campo.type = 'text';
    campo.readOnly = true;
    campo.className = 'qr-espera-enlace';
    contenedor.appendChild(campo);
  }
  campo.value = url;
  if (typeof campo.select === 'function') campo.select();
}

// ── Los modales: «Apuntar en espera» y «Poner fecha» / «Cambiar fecha» ─────────────────────────────

/** El grupo de fechas (P36-P39). `conLeyenda` = false cuando el título del modal ya lo dice. */
function qrEsperaHtmlDeVisita(p, conLeyenda) {
  return '<fieldset class="qr-espera-visita">' +
    (conLeyenda ? '<legend>Visita aproximada</legend>' : '') +
    '<div class="qr-espera-fechas">' +
      '<div class="field"><label for="' + p + '-desde">Desde</label><input id="' + p + '-desde" type="date"/></div>' +
      '<div class="field"><label for="' + p + '-hasta">Hasta</label><input id="' + p + '-hasta" type="date"/></div>' +
    '</div>' +
    '<label class="qr-espera-casilla"><input type="checkbox" id="' + p + '-sin-fecha"/><span>Aún sin fecha</span></label>' +
  '</fieldset>';
}

/** «Aún sin fecha» vacía y apaga las dos fechas; desmarcarla las devuelve. */
function qrEsperaEnlazarSinFecha(raiz, p) {
  const sin = raiz.querySelector('#' + p + '-sin-fecha');
  const campos = [raiz.querySelector('#' + p + '-desde'), raiz.querySelector('#' + p + '-hasta')];
  sin.addEventListener('change', function () {
    campos.forEach(function (c) { c.disabled = sin.checked; if (sin.checked) c.value = ''; });
  });
}

/** Lee la ventana: `{ ok, sinFecha }`, `{ ok, desde, hasta }` o `{ ok: false, error }` (P46, P47). */
function qrEsperaLeerVisita(raiz, p) {
  if (raiz.querySelector('#' + p + '-sin-fecha').checked) return { ok: true, sinFecha: true };
  const d = raiz.querySelector('#' + p + '-desde').value;
  const h = raiz.querySelector('#' + p + '-hasta').value;
  if (!d || !h) return { ok: false, error: 'Pon las dos fechas o marca “Aún sin fecha”.' };
  if (h < d) return { ok: false, error: 'La segunda fecha no puede ser anterior a la primera.' };
  return { ok: true, desde: d, hasta: h };
}

/** Lo que la pantalla dice por cada código del servidor (P43-P47). Lo demás, el aviso de siempre de esta vista. */
function qrEsperaTextoDelError(err) {
  const codigo = err && err.data && err.data.error;
  const textos = {
    nombre_requerido: 'Escribe el nombre del cliente.',
    movil_requerido: 'Escribe el móvil del cliente.',
    movil_no_valido: 'Escribe el móvil del cliente.',
    descripcion_requerida: 'Escribe qué necesita.',
    visita_incompleta: 'Pon las dos fechas o marca “Aún sin fecha”.',
    visita_al_reves: 'La segunda fecha no puede ser anterior a la primera.',
  };
  return textos[codigo] || 'Error al actualizar.';
}

/** Monta un modal de la casa (`.modal-overlay` + `.modal` + `cabeceraModal`) y devuelve sus piezas. */
function qrEsperaModal(titulo, prefijo, cuerpoHtml, rotuloPrincipal) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML =
    '<div class="modal qr-espera-modal" role="dialog" aria-modal="true">' +
      '<div class="modal-body">' +
        '<p class="qr-espera-aviso" id="' + prefijo + '-aviso" role="alert" hidden></p>' +
        cuerpoHtml +
        '<div class="qr-espera-botones">' +
          '<button type="button" class="btn-ghost" id="' + prefijo + '-cancelar">Cancelar</button>' +
          '<button type="button" class="btn-primary" id="' + prefijo + '-ok"></button>' +
        '</div>' +
      '</div>' +
    '</div>';
  overlay.querySelector('.modal').prepend(cabeceraModal({ titulo: titulo, idCierre: prefijo + '-cerrar' }));
  document.body.appendChild(overlay);
  const ok = overlay.querySelector('#' + prefijo + '-ok');
  ok.textContent = rotuloPrincipal;
  const aviso = overlay.querySelector('#' + prefijo + '-aviso');
  const cerrar = function () { overlay.remove(); };
  overlay.querySelector('#' + prefijo + '-cerrar').addEventListener('click', cerrar);
  overlay.querySelector('#' + prefijo + '-cancelar').addEventListener('click', cerrar);
  overlay.addEventListener('click', function (e) { if (e.target === overlay) cerrar(); });
  overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });
  const decir = function (texto) {
    aviso.textContent = texto || '';
    aviso.hidden = !texto;
  };
  return { overlay: overlay, ok: ok, decir: decir, cerrar: cerrar };
}

/** «Apuntar en espera» (P31-P49). `alApuntar(creada)` recibe la solicitud creada. */
function qrEsperaAbrirApuntar(alApuntar) {
  const m = qrEsperaModal('Apuntar en espera', 'qr-espera',
    '<div class="field"><label for="qr-espera-nombre">Nombre del cliente</label><input id="qr-espera-nombre" type="text" maxlength="200" autocomplete="off"/></div>' +
    '<div class="field"><label for="qr-espera-movil">Móvil</label><input id="qr-espera-movil" type="tel" inputmode="tel" maxlength="30" autocomplete="off"/></div>' +
    '<div class="field"><label for="qr-espera-que">Qué necesita</label><textarea id="qr-espera-que" rows="3" maxlength="2000"></textarea></div>' +
    '<div class="field"><label for="qr-espera-zona">Zona (opcional)</label><input id="qr-espera-zona" type="text" maxlength="200"/></div>' +
    qrEsperaHtmlDeVisita('qr-espera', true) +
    '<label class="qr-espera-casilla"><input type="checkbox" id="qr-espera-baja"/><span>Baja de WhatsApp: no enviarle más mensajes (el cliente lo pidió)</span></label>',
    'Apuntar');
  const $ = function (id) { return m.overlay.querySelector('#' + id); };
  qrEsperaEnlazarSinFecha(m.overlay, 'qr-espera');
  const nombre = $('qr-espera-nombre');
  if (nombre && typeof nombre.focus === 'function') nombre.focus();

  m.ok.addEventListener('click', function () {
    const cuerpo = {
      nombre: $('qr-espera-nombre').value.trim(),
      movil: $('qr-espera-movil').value.trim(),
      descripcion: $('qr-espera-que').value.trim(),
      waOptOut: $('qr-espera-baja').checked === true,
    };
    if (!cuerpo.nombre) return m.decir('Escribe el nombre del cliente.');
    if (!cuerpo.movil) return m.decir('Escribe el móvil del cliente.');
    if (!cuerpo.descripcion) return m.decir('Escribe qué necesita.');
    const visita = qrEsperaLeerVisita(m.overlay, 'qr-espera');
    if (!visita.ok) return m.decir(visita.error);
    const zona = $('qr-espera-zona').value.trim();
    if (zona) cuerpo.zona = zona;
    if (!visita.sinFecha) {
      cuerpo.visitaDesde = visita.desde;
      cuerpo.visitaHasta = visita.hasta;
    }
    m.decir('');
    m.ok.disabled = true;
    apiRequest('/admin/quote-requests', { method: 'POST', body: JSON.stringify(cuerpo) })
      .then(function (creada) {
        m.cerrar();
        if (typeof alApuntar === 'function') alApuntar(creada);
      })
      .catch(function (err) {
        m.ok.disabled = false;
        m.decir(qrEsperaTextoDelError(err));
      });
  });
}

/** «Poner fecha» / «Cambiar fecha» (P56, P57): la ventana por el PATCH de siempre. */
function qrEsperaAbrirFecha(req, alGuardar, avisar) {
  const accion = req.visitaDesde ? 'Cambiar fecha' : 'Poner fecha';
  const m = qrEsperaModal('Visita aproximada', 'qr-fecha', qrEsperaHtmlDeVisita('qr-fecha', false), accion);
  const $ = function (id) { return m.overlay.querySelector('#' + id); };
  qrEsperaEnlazarSinFecha(m.overlay, 'qr-fecha');
  $('qr-fecha-desde').value = qrEsperaDiaISO(req.visitaDesde) || '';
  $('qr-fecha-hasta').value = qrEsperaDiaISO(req.visitaHasta) || '';

  m.ok.addEventListener('click', function () {
    const visita = qrEsperaLeerVisita(m.overlay, 'qr-fecha');
    if (!visita.ok) return m.decir(visita.error);
    m.decir('');
    m.ok.disabled = true;
    apiRequest('/admin/quote-requests/' + req.id, {
      method: 'PATCH',
      body: JSON.stringify({
        visitaDesde: visita.sinFecha ? null : visita.desde,
        visitaHasta: visita.sinFecha ? null : visita.hasta,
      }),
    })
      .then(function () {
        m.cerrar();
        if (typeof alGuardar === 'function') alGuardar();
      })
      .catch(function (err) {
        m.ok.disabled = false;
        m.decir(qrEsperaTextoDelError(err));
        if (typeof avisar === 'function' && !(err && err.data && err.data.error)) avisar('error', 'Error al actualizar.');
      });
  });
}

function escReq(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
