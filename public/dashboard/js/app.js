// public/dashboard/js/app.js

async function initApp() {
  // 1. Auth check
  let me;
  // SCRUM-918 · «SIN RED» NO ES «SESIÓN CADUCADA». Antes, cualquier fallo mandaba a /login.html, que
  // no está en el service worker: sin red, recargar dejaba la pantalla de error de Chrome y el albarán
  // descargado para firmar en el sótano, inalcanzable. La decisión vive en `arranqueSinCobertura.js`.
  let sinCobertura = false;
  try {
    me = await apiRequest('/admin/me');
    guardarCopiaDeSesion(window.localStorage, me);
  } catch (e) {
    const arranque = decidirArranque(e, leerCopiaDeSesion(window.localStorage));
    if (arranque.destino === 'login') { window.location.href = '/login.html'; return; }
    // SCRUM-2176 · si quien falla es el servidor (502/503/504 o no contesta), el aviso lo dice, y se
    // vuelve a preguntar solo.
    if (esFaltaDeCobertura(e, navigator.onLine)) pintarAvisoSinCobertura();
    else pintarAvisoDeArranque(AVISO_REINTENTANDO);
    const vuelta = esperarAlServidor(e);
    if (arranque.me) {
      me = arranque.me;
      sinCobertura = true;
      vuelta.then((conectado) => { if (conectado) repintarInicioSiNadieTrabaja(); });
    } else {
      // Sin copia no hay con qué pintar la app: queda el aviso, y se arranca cuando el servidor conteste.
      me = await vuelta;
      if (!me) return;
    }
  }

  // SCRUM-360 (H5 fase 2) · SE MANDA EL ENTORNO, y va aquí porque aquí ya sabemos que la sesión
  // es buena. SUELTO Y SIN `await`: es telemetría, y nada de esto puede retrasar ni tumbar el
  // arranque. Quién lo consume es la fase siguiente; lo que esta fase cierra es que el dato LLEGUE.
  // SCRUM-918 · sin red también se llama: `enviarEntornoDeLaApp` no espera y se traga el fallo.
  enviarEntornoDeLaApp();

  window.appMerchantId = me.merchantId;
  window.appUserRole   = me.userRole || 'admin'; window.appMantenimientosEncendidos = me.maintenanceEnabled === true; // SCRUM-2198ad: también para el técnico
  window.appUserName   = me.name || ''; window.appZonaDelNegocio = me.zonaDelNegocio || null; // SCRUM-2197: con qué día se cuenta «Para hoy»
  window.appTeamMemberId = me.teamMemberId ?? null; // SCRUM-1075: descarte del aviso de trimestre, por usuario
  window.appTecnicosPuedenPasar = me.tecnicosPuedenPasarTrabajos !== false; // SCRUM-2008: el interruptor del jefe
  window.appVoiceEnabled = me.voiceEnabled === true; // VZ-1: flag VOICE_QUOTE_ENABLED
  window.appVoiceAlbaranEnabled = me.voiceAlbaranEnabled === true; // SCRUM-71: flag PROPIO del albarán
  // SCRUM-402: veredicto del SERVIDOR sobre Bizum manual. `=== true` a propósito: si el campo no
  // llega —un `/admin/me` viejo en caché, un despliegue a medias— sale `false` y el botón NO se
  // pinta. Fallar cerrado es lo correcto aquí: no pintarlo cuando se podría es un botón de menos;
  // pintarlo cuando no se puede es lo que este ticket viene a quitar.
  window.appBizumManualEnabled = me.bizumManualEnabled === true;
  // SCRUM-328: el veredicto del aviso lo da el servidor; aqui solo se guarda para pintarlo.
  window.appBizumSinTelefono = me.bizumSinTelefono || null;
  // SCRUM-289 (A0.3) · SCRUM-346 (A0.5): veredicto YA CALCULADO por el servidor
  // (`modoDocumentoSuelto`). El navegador no reimplementa el modo de emisión: lo recibe.
  // Son TRES valores —'factura' | 'justificante' | 'no'— porque el profesional español real no
  // es un «no puedes»: emite justificantes, que es otro documento, no una factura degradada.
  // Un valor desconocido cae a 'no': fallar cerrado, igual que el servidor.
  // SCRUM-298 (A8): EL MODO DE EMISIÓN, tal cual lo calculó el servidor. `null` = no se sabe, y
  // entonces la pantalla NO pinta nada — enseñar el modo equivocado es peor que no enseñar
  // ninguno. Un valor fuera del contrato cae también a `null`: no se normaliza a un modo, porque
  // normalizar aquí sería inventarse el estado fiscal de alguien.
  window.appModoEmision =
    ['fiscal', 'demo', 'receipt'].includes(me.modoEmision) ? me.modoEmision : null;
  // SCRUM-1717 (S2) · POR QUÉ no emite, cuando es por el SII. El veredicto lo da el servidor
  // (`motivoSiiSinEmision`, la MISMA función que el modo); aquí solo se recibe. Un valor fuera del
  // contrato cae a `null` y el aviso no se pinta: fallar cerrado, igual que `appModoEmision`.
  window.appMotivoSinEmision =
    ['sii_declarado', 'sii_no_consta'].includes(me.motivoSinEmision) ? me.motivoSinEmision : null;

  // 🔴 SCRUM-825 D1 (firma del fundador, SCRUM-825 comentario 17446) · el valor 'justificante' SALE del
  // contrato. Desde SCRUM-1027 el servidor no lo manda nunca (`modoDocumentoSuelto` solo devuelve
  // 'factura' o 'no'; ejecutado en los tres modos, docs/master/SCRUM-1257.md §1257c). Si algún día
  // llegara, cae a 'no' y el botón de crear no se pinta: fallar cerrado, no leerlo como factura.
  window.appDocumentoSuelto = me.documentoSuelto === 'factura' ? 'factura' : 'no';

  // SCRUM-293 (③a) · las opciones de retención, tal y como las manda el CUBO del dominio. El
  // front es vanilla y no puede importar de `src/`: si esta lista no viajara, la única forma de
  // pintar el selector sería escribir los porcentajes a mano — que es justo lo que el cubo
  // existe para impedir. Aquí no se filtra ni se reordena: el orden es propiedad del cubo.
  window.appRetencionOpciones = Array.isArray(me.retencionIrpfOpciones) ? me.retencionIrpfOpciones : [];
  // SCRUM-1721c · las que se practican al pagar un gasto. Vacía = no llegó: el modal del gasto no pinta el campo.
  window.appRetencionPracticadaOpciones = Array.isArray(me.retencionPracticadaOpciones) ? me.retencionPracticadaOpciones : [];

  // SCRUM-D1 · LA PUERTA DE ÚLTIMA OPORTUNIDAD. Mismo patrón: el veredicto lo da el servidor
  // (`debeOfrecerArranqueDeSerie`, la MISMA regla que usa `resolveSeriesSeq`) y aquí solo se
  // recibe. El navegador NO comprueba `invoiceSeriesYear !== año` por su cuenta: dos sitios
  // decidiendo lo mismo acaban discrepando, y el de fuera es el fácil de equivocar.
  window.appPuertaSerieDisponible = me.puertaSerieDisponible === true;
  // Y POR QUÉ no se puede, cuando no se puede: `{ emitidas, ejemplo }`. La puerta es `false` por
  // dos motivos distintos —ya emitió, o ya contestó este año— y solo el primero bloquea el campo.
  window.appSerieEmitida = me.serieEmitida || { emitidas: 0, ejemplo: null };
  // SCRUM-300 (C5): las SEIS ranuras de «en calidad de qué», los rótulos y las ayudas del
  // albarán llegan SERVIDOS. El navegador NO los escribe: son microcopy que acaba en un documento
  // que se puede leer en un juzgado (regla 30), y una segunda copia aquí es cómo dos textos
  // divergen sin que nadie se entere. Mismo criterio que `appDocumentoSuelto`, encima.
  window.appAlbaranFirmanteOpciones = Array.isArray(me.albaranFirmanteOpciones) ? me.albaranFirmanteOpciones : [];
  window.appAlbaranRotulos = me.albaranRotulos || {};
  window.appAlbaranAyudas = me.albaranAyudas || {};
  window.appParteAyudas = me.parteAyudas || null;   // SCRUM-919
  // SCRUM-474 fase 2 · LOS CUBOS DEL FILTRO DE COBROS, derivados de `PAID_VIA` en el servidor
  // (regla 22). El navegador NO decide qué método cae en qué cubo — esa copia en el front es
  // justo lo que este ticket vino a quitar. Mismo criterio que los rótulos del albarán de arriba.
  //
  // Llegan en el ARRANQUE porque son CONSTANTES, no parte de la respuesta de una lista. Cuando
  // viajaban con los cobros, la barra de filtros desaparecía si la red fallaba, y esa pantalla es
  // el dinero del negocio.
  window.appCobrosCubos = Array.isArray(me.cobrosCubos) ? me.cobrosCubos : [];
  // SCRUM-441 · los metodos que el profesional puede DECLARAR al marcar cobrada a mano. Derivados
  // de PAID_VIA en el servidor, igual que los cubos de arriba y por el mismo motivo: el navegador
  // no decide que metodos existen. Vacio si no llegan, y entonces el selector no se pinta — que es
  // exactamente el comportamiento de hoy, sin selector.
  window.appMetodosDeclarables = Array.isArray(me.metodosDeclarables) ? me.metodosDeclarables : [];
  // SCRUM-tecnosel · los tipos de intervención, DERIVADOS del vocabulario cerrado del servidor.
  // Vacío si no llegan, y entonces el desplegable no se pinta — nunca se inventan aquí.
  window.appTiposIntervencion = Array.isArray(me.tiposIntervencion) ? me.tiposIntervencion : [];

  // A10.2 (Parte L): past_due → banner global "Hay un problema con tu pago"
  // + portal de Stripe. La cuenta sigue funcionando (gracia); solo avisa.
  if (me.subscriptionStatus === 'past_due' && !document.getElementById('pastdue-banner')) {
    const banner = document.createElement('div');
    banner.id = 'pastdue-banner';
    banner.setAttribute('role', 'alert');
    banner.style.cssText = 'background:#fef2f2;border-bottom:1px solid #fecaca;color:#991b1b;padding:10px 16px;display:flex;align-items:center;justify-content:center;gap:12px;font-size:13.5px;font-weight:600;flex-wrap:wrap';
    banner.innerHTML = `
      <span>⚠️ Hay un problema con tu pago — tu cuenta sigue activa, pero revísalo cuanto antes.</span>
      <button id="pastdue-portal" class="btn-sm">Revisar pago</button>`;
    document.body.prepend(banner);
    document.getElementById('pastdue-portal').addEventListener('click', async () => {
      try {
        const r = await apiRequest('/admin/billing/portal', { method: 'POST' });
        if (r.portalUrl) window.location.href = r.portalUrl;
      } catch (e) {
        showToast(mensajeParaPersona(e, TEXTO_ERROR_GENERICO), 'error'); // SCRUM-1762u
      }
    });
  }
  // 🔴 SCRUM-827 · AQUÍ HABÍA UN `defaultVat: 0.21` ESCRITO A MANO, Y SE RETIRA.
  //
  // Era el único tipo impositivo tecleado fuera de la tabla de locales, y estaba en el respaldo
  // que se usa cuando el servidor no manda `me.locale`. MEDIDO antes de tocarlo: en todo
  // `public/`, quitando comentarios, `defaultVat` aparecía **una sola vez — esta**. CERO lectores.
  //
  // Y un valor por defecto que nadie lee es un valor que alguien va a leer algún día creyendo que
  // manda: este respaldo estampaba el 21 % español a cualquiera, y `defaultVat` está indexado por
  // PAÍS (MX 16 %, PE 18 %, CO/CL 19 %). Ahora, si alguien lo leyera, obtendría `undefined` y
  // fallaría a la vista en vez de aplicar en silencio el tipo de otro país.
  //
  // El IVA de una línea sale de `tiposDeIva.js` y del documento, nunca de este respaldo.
  window.appLocale = me.locale || {
    quote: 'Presupuesto', quotePlural: 'Presupuestos', quoteNew: 'Nuevo presupuesto',
    quoteVerb: 'presupuesto', currency: 'EUR', vatName: 'IVA',
  };

  // Ocultar elementos de navegación para técnicos
  //
  // 🔴 SCRUM-1338 · AQUÍ HABÍA UNA LISTA DE NOMBRES, Y SE RETIRA. Eran siete, puestos a mano
  // (`nav-plans`, `nav-team`, `nav-export` —que ya no existía—, Configuración, Gastos, Proveedores
  // e Informes), cada uno por el ticket que se dio cuenta, y nadie comprobaba que estuvieran
  // todos: Partes por valorar, Cobros, Libro de registro y Facturas recibidas seguían a la vista
  // del operario, y las cuatro abren pidiendo una ruta que el servidor le niega.
  //
  // Ahora QUIÉN ve una entrada lo dice la propia entrada, en `index.html`: `data-rol="admin"`.
  // Y que esa declaración sea verdad no se le confía a quien la escribe: la comprueba
  // `tests/scrum1338-la-barra-del-operario-contra-los-gates.test.mjs`, montando cada vista con
  // rol de operario contra los gates REALES del servidor. Una entrada sin declarar que pida una
  // ruta de admin sale en rojo; y una declarada que no pida ninguna, también (sería quitarle algo suyo).
  //
  // Los motivos de cada una, que no se pierden con la lista:
  //   · Equipo y Planes (SCRUM-24/136) y Configuración (A1.3): gestión de la cuenta, sólo admin.
  //   · Gastos (SCRUM-107): la PANTALLA no es del técnico —totales del mes y margen—, aunque
  //     crear un gasto sí lo es (`POST /admin/expenses` sigue abierto para el alta rápida).
  //   · Proveedores e Informes (SCRUM-1317): sus rutas se le cerraron, y una entrada de menú que
  //     lleva a un 403 es peor que no tenerla (SCRUM-1312).
  //
  // Ocultar el nav es UX; la seguridad real la da el `requireRole('admin')` del servidor.
  // La función vive al final del fichero, a nivel superior, para que el banco de vistas la EJECUTE.
  aplicarRolALaBarra(document, window.appUserRole);
  // SCRUM-1701 (D3, SCRUM-1686 c.21461): y lo que no es de este MODO DE EMISIÓN. Va DESPUÉS del
  // rol porque cierra los rótulos contando lo que quedó a la vista tras los dos filtros.
  aplicarModoALaBarra(document, window.appModoEmision); aplicarMantenimientosALaBarra(document, me); // SCRUM-2198

  // Badge de solicitudes pendientes
  function updateRequestsBadge() {
    apiRequest('/admin/quote-requests?status=pending').then(function (reqs) {
      const badge = document.getElementById('req-badge');
      if (!badge) return;
      const count = Array.isArray(reqs) ? reqs.length : 0;
      if (count > 0) {
        badge.textContent = String(count);
        badge.style.display = 'inline-block';
      } else {
        badge.style.display = 'none';
      }
    }).catch(function () {});
  }
  updateRequestsBadge();
  // Refrescar el badge cada 5 minutos
  setInterval(updateRequestsBadge, 5 * 60 * 1000);
  // ── S4 · SCRUM-1700 (N2) · el menú dice cuántos partes esperan precio. Mismo ritmo que el badge.
  contarPartesPorValorar(document, apiRequest, window.appUserRole);
  setInterval(() => contarPartesPorValorar(document, apiRequest, window.appUserRole), 5 * 60 * 1000);

  // 2. Inyectar usuario en sidebar
  const initials = (me.name || 'U').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const planLabels = { trial: 'Trial gratuito', basic: 'Plan Básico', pro: 'Plan Autónomo', empresa: 'Plan Empresa', equipo: 'Plan Equipo', founding: 'Plan Fundador' }; // SCRUM-1623: «Plan Equipo» = T2, firmado en SCRUM-1402 c.20845 (regla 39) · SCRUM-1626: «Plan Fundador», firmado en SCRUM-1626 c.21169 (regla 39) · SCRUM-2048 e: `pro` se ENSEÑA «Plan Autónomo» (Jira SCRUM-2048 c.23497); la clave `pro` no cambia
  const roleLabels = { admin: 'Admin', tecnico: 'Operario' }; // A20.3: etiqueta 'Operario' (fundador); el valor interno no se migra

  const sidebarSubtitle = me.isOwner
    ? (planLabels[me.plan] || me.plan)
    : `${roleLabels[me.userRole] || me.userRole} · ${me.merchantName || 'Mi negocio'}`;

  const sidebarUser = document.getElementById('sidebar-user');
  if (sidebarUser) {
    sidebarUser.innerHTML = `
      <div class="sidebar-user-inner">
        <div class="sidebar-user-avatar">${initials}</div>
        <div>
          <div class="sidebar-user-name">${me.name || 'Mi negocio'}</div>
          <div class="sidebar-user-plan">${sidebarSubtitle}</div>
        </div>
        <button class="sidebar-user-logout" id="btn-logout" title="Cerrar sesión">Salir</button>
      </div>
    `;
    document.getElementById('btn-logout')?.addEventListener('click', logout);
  }

  // 3. Inyectar merchant en topbar
  const topbarRight = document.getElementById('topbar-right');
  if (topbarRight) {
    const roleChip = !me.isOwner
      ? `<span class="topbar-rol">${roleLabels[me.userRole] || me.userRole}</span>`
      : '';
    // Feedback fundador: si el negocio ha subido logo, lo mostramos arriba (marca
    // propia). Con logo + dueño, el logo ya identifica → no repetimos el nombre.
    const merchantLogo = me.logoUrl || null;
    const brandBit = merchantLogo
      ? `<img class="topbar-merchant-logo" src="${merchantLogo}" alt="${me.merchantName || 'Mi negocio'}"/>`
      : `<div class="topbar-merchant-avatar">${initials}</div>`;
    const nameBit = (merchantLogo && me.isOwner)
      ? ''
      : `<span class="topbar-merchant-name">${me.name || 'Mi negocio'}</span>`;
    topbarRight.innerHTML = `
      <div class="topbar-merchant">
        ${roleChip}
        ${brandBit}
        ${nameBit}
      </div>
    `;
  }

  // 4. Localizar labels del sidebar
  const navQuotesLabel = document.getElementById('nav-quotes-label');
  if (navQuotesLabel) navQuotesLabel.textContent = window.appLocale.quotePlural;

  const viewContainer = document.getElementById('view-container');
  const viewTitle     = document.getElementById('view-title');

  if (!window.appState) window.appState = { view: 'home', quoteId: null, invoiceId: null, jobId: null, albaranId: null, parteId: null };

  // 5. Hamburger menu (móvil)
  const overlay = document.createElement('div');
  overlay.className = 'sidebar-overlay';
  document.body.appendChild(overlay);

  document.getElementById('btn-hamburger')?.addEventListener('click', () => {
    document.querySelector('.sidebar').classList.add('open');
    overlay.classList.add('visible');
  });
  overlay.addEventListener('click', closeSidebar);

  function closeSidebar() {
    document.querySelector('.sidebar').classList.remove('open');
    overlay.classList.remove('visible');
  }

  // 6. Menú activo
  function setActiveMenu(view) {
    // SCRUM-301 (C1): el detalle del albarán ya tiene sección propia a la que pertenecer. Antes
    // marcaba «Trabajos» porque los albaranes no existían como sitio; ahora sí.
    // SCRUM-432: `templates` ya no tiene entrada propia — es la pestaña «Plantillas» DENTRO de
    // Presupuestos. Sin esta línea, estando en Plantillas la barra no marcaría nada y el
    // profesional no sabría en qué sección está.
    const menuView = view === 'quotes-detail' ? 'quotes-list'
      : view === 'templates' ? 'quotes-list'
      : view === 'albaran-detail' ? 'albaranes'
      : view === 'invoice-detail' ? 'invoices'
      : view === 'expenses-detail' ? 'expenses' // SCRUM-1156
      : view === 'jobs-detail' ? 'jobs' : view;

    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === menuView);
    });
    // SCRUM-768: aquí se abría el grupo del submenú buscando `.nav-subitem[data-view]`. Desde
    // SCRUM-599 no queda ni un `.nav-subitem` en el árbol, así que este bucle recorría el único
    // `.nav-group` que sobrevivía para no encontrar nada y alternar una clase que ya no estilaba
    // nadie. Se retira con el resto del residuo: código que no puede hacer nada no protege nada,
    // y de paso sostenía la ilusión de que la barra todavía tiene submenús.
  }

  // 7. Render view
  function renderView(view, options = {}) {
    // SCRUM-1338 · la vista tecleada (`#cobros`) o abierta desde otra pantalla pasa por la MISMA
    // declaración que la barra: si su entrada es sólo del admin, quien no lo es cae en Inicio.
    if (vistaVedadaPorRol(document, window.appUserRole, view)) return renderView('home', options);
    const state = window.appState;
    state.view = view;
    if (options.quoteId   !== undefined) state.quoteId   = options.quoteId;
    if (options.invoiceId !== undefined) state.invoiceId = options.invoiceId;
    if (options.albaranId !== undefined) state.albaranId = options.albaranId; // SCRUM-302
    if (options.parteId !== undefined) state.parteId = options.parteId; // SCRUM-652 (fase D)
    if (options.jobId     !== undefined) state.jobId     = options.jobId;
    if (options.expenseId !== undefined) state.expenseId = options.expenseId; // SCRUM-1156
    // 🔴 SCRUM-832 · ÉSTE FALTABA. `case 'customer-360'` LEE `state.customerId360` y nadie lo
    // escribía aquí: quien abría la ficha 360 tenía que tocar `window.appState` desde fuera.
    // Funcionaba por costumbre, no por mecanismo — y el router no podía restaurarla desde el hash,
    // que es lo que este ticket necesita. Aditivo: quien ya lo asignaba fuera sigue igual.
    if (options.customerId360 !== undefined) state.customerId360 = options.customerId360;

    closeSidebar();

    const L = window.appLocale;

    // A22.4: transición de vista sobria (≤200ms; el CSS respeta reduced-motion)
    viewContainer.classList.remove('view-enter');
    void viewContainer.offsetWidth; // reinicia la animación
    viewContainer.classList.add('view-enter');

    switch (view) {
      case 'home':
        viewTitle.textContent = 'Inicio';
        renderHomeView(viewContainer);
        break;
      case 'customers':
        viewTitle.textContent = 'Clientes';
        renderCustomersView(viewContainer);
        break;
      case 'quotes-list':
        viewTitle.textContent = L.quotePlural;
        renderQuotesListView(viewContainer);
        break;
      case 'quotes-new':
        viewTitle.textContent = L.quoteNew;
        // SCRUM-140: la plantilla viaja como ARGUMENTO, no por sessionStorage. A propósito NO se
        // guarda en `state`: es de un solo uso, y persistirla reintroduciría el estado residual
        // que causaba la plantilla huérfana (SCRUM-134). Las navegaciones a 'quotes-new' que no
        // pasan `template` (nuevo presupuesto, desde cliente, desde solicitud…) abren en blanco
        // porque no mandan nada — antes podían recoger lo que otra vista hubiera dejado escrito.
        renderQuotesView(viewContainer, options.template || null);
        break;
      case 'quotes-detail':
        // 🔴 SCRUM-832 · AQUÍ PONÍA `L.quotePlural` — «Presupuestos», en plural, para la ficha de
        // UNO. Nadie lo veía porque `quotesListView.js` escribía el título A MANO antes de pintar
        // la ficha, saltándose el router; al mandarla por el router, medido en navegador, el
        // usuario pasaba de ver «Presupuesto #N-1» a ver «Presupuestos».
        //
        // Y hay un enganche que no se ve desde aquí: `quotesDetailView.js` corrige el título al
        // número REAL del presupuesto **sólo si encuentra el provisional que escribe esta línea**.
        // 🔴 SCRUM-1482 · ese provisional llevaba el ID DE LA RUTA («Presupuesto #206» para el «#5»
        // de la lista). Aquí el número aún NO SE SABE: no se pinta ninguno, sólo la palabra del
        // locale (firma: c.18490). La pestaña sale de este título. Lo ata el caso 7 de `scrum832`.
        viewTitle.textContent = state.quoteId != null ? L.quote : L.quotePlural;
        if (state.quoteId != null) renderQuoteDetailView(viewContainer, state.quoteId);
        else viewContainer.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📋</div><div class="empty-state-title">${fraseDelPais('Sin presupuesto seleccionado', 'Sin cotización seleccionada')}</div></div>`; // APROBADO por el orquestador por delegación del fundador el 30-dic-2026 (SCRUM-1762 comentario 25439), 5
        break;
      // SCRUM-1317: guard como en 'settings' — todo lo que pinta Informes es admin en el servidor
      // (/admin/reports desde SCRUM-55, /admin/metrics/funnel|services|whatsapp desde este ticket).
      case 'reports':
        if (window.appUserRole !== 'admin') {
          viewTitle.textContent = 'Inicio';
          renderHomeView(viewContainer);
          view = 'home';
        } else {
          viewTitle.textContent = 'Informes';
          if (typeof renderReportsView === 'function') renderReportsView(viewContainer);
        }
        break;
      case 'templates':
        viewTitle.textContent = 'Plantillas';
        if (typeof renderTemplatesView === 'function') renderTemplatesView(viewContainer);
        break;
      case 'quote-requests':
        viewTitle.textContent = 'Solicitudes';
        if (typeof renderQuoteRequestsView === 'function') renderQuoteRequestsView(viewContainer);
        break;
      case 'jobs':
        viewTitle.textContent = 'Trabajos';
        if (typeof renderJobsView === 'function') renderJobsView(viewContainer);
        break;
      case 'jobs-detail':
        viewTitle.textContent = 'Trabajo';
        // SCRUM-606 (ALB-01): `altaAlbaran` viaja como ARGUMENTO y a propósito NO se guarda en
        // `state` — mismo criterio que la plantilla de `quotes-new` (SCRUM-140): es de un solo uso,
        // y persistirlo haría que la hoja de «Nuevo albarán» se abriera sola la próxima vez que
        // alguien entrara en ese Trabajo por cualquier otro camino. Las navegaciones que no lo
        // mandan —que son todas las demás— reciben `null` y abren el Trabajo tal cual.
        if (state.jobId != null && typeof renderJobDetailView === 'function') renderJobDetailView(viewContainer, state.jobId, options.altaAlbaran || null);
        else viewContainer.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🔧</div><div class="empty-state-title">Sin trabajo seleccionado</div></div>`;
        break;
      case 'customer-360':
        viewTitle.textContent = 'Cliente';
        if (typeof renderCustomer360View === 'function') renderCustomer360View(viewContainer, state.customerId360);
        break;
      // SCRUM-285 (B4): Cobros, separado de Facturas.
      case 'cobros':
        viewTitle.textContent = 'Cobros';
        if (typeof renderCobrosView === 'function') renderCobrosView(viewContainer);
        break;
      case 'invoices':
        viewTitle.textContent = 'Facturas';
        renderInvoicesView(viewContainer);
        break;
      // SCRUM-600 (DOC-10) · el documento suelto tiene PÁGINA PROPIA, la misma que el
      // presupuesto. Antes se hacía en un modal que se abría desde un botón: sin ruta, no se
      // podía enlazar, ni recargar, ni volver — y una recarga a media factura lo perdía todo.
      //
      // El rótulo NO se escribe aquí: sale de `rotulosDelDocumento`, que ya sabe si este
      // profesional emite facturas o justificantes (SCRUM-776). Escribir 'Facturas' a pelo sería
      // decirle «factura» a un merchant español real, que con el flag en su valor por defecto
      // emite JUSTIFICANTES.
      // ⚠️ La ruta llama a `renderDocumentoSueltoView(viewContainer)` y NO a
      // `renderQuotesView(viewContainer, null, true)`. El destino es el mismo; la FORMA no. El
      // guard de marcadores (SCRUM-722) monta cada vista del router con un argumento como mucho,
      // así que con la llamada de tres argumentos montaba esta ruta SIN el tercero — o sea,
      // pintaba el PRESUPUESTO y contaba sus marcadores como si fueran de aquí. Medido.
      case 'invoices-new':
        // 🔴 SCRUM-825 (28-sep-2026) · LA RUTA FALLA CERRADO, COMO EL BOTÓN. `invoices-new` está en
        // `HASH_VIEWS`, así que se llega sin pasar por el botón (enlace, recarga), y este `case` no miraba
        // el modo: un merchant en `receipt` veía «Nueva factura» y «Emitir factura» y el servidor le
        // contestaba 409. Medido ejecutándolo, y previo a D1. En el modo 'no' se pinta Facturas, igual que
        // el `default` pinta Inicio. Sin textos nuevos y sin tocar el servidor. ⚠️ Este cambio de
        // comportamiento NO lo cubre la firma del fundador de D1 (17446): lo autoriza el orquestador como
        // arreglo de pantalla. Traza en docs/BUGS.md y docs/master/SCRUM-1257.md (SCRUM-1257c).
        // Una sola salida al final del `case`, a propósito: los guards lo extraen hasta la primera.
        if (window.appDocumentoSuelto === 'no') {
          viewTitle.textContent = window.rotulosDelDocumento.tituloListado();
          renderInvoicesView(viewContainer);
          view = 'invoices';
        } else {
          viewTitle.textContent = window.rotulosDelDocumento.tituloModal();
          renderDocumentoSueltoView(viewContainer);
        }
        break;
      // Sprint Tecnosel · LA OFICINA VALORA LOS PARTES FIRMADOS. Sin este `case` el fichero se
      // cargaría y no llevaría a él ninguna puerta — que es exactamente lo que le pasa hoy a
      // `parteDetailView.js`, medido en la certificación del sprint.
      case 'partes-oficina':
        viewTitle.textContent = 'Partes por valorar';
        // S4 · SCRUM-1700 · al entrar a la cola, el número del menú se pone al día.
        contarPartesPorValorar(document, apiRequest, window.appUserRole);
        if (typeof window.renderPartesOficinaView === 'function') {
          // 🔴 SCRUM-720b · era `opts`, y el parametro de `renderView` se llama `options`.
          // `ReferenceError: opts is not defined` en cada pulsacion: el titulo YA se habia
          // puesto en la linea de arriba, asi que la pantalla se quedaba en blanco con el
          // rotulo correcto — «no pasa nada». Medido pulsando, no leyendo.
          window.renderPartesOficinaView(viewContainer, options);
        }
        break;
      case 'albaranes':
        // SCRUM-301 (C1): sección propia. Rótulo APROBADO (5-ago-2026), mismo que el del menú: es
        // el nombre del documento, no copy de acción — el criterio que C2 dejó escrito aquí abajo.
        viewTitle.textContent = 'Albaranes';
        if (typeof window.renderAlbaranesView === 'function') window.renderAlbaranesView(viewContainer);
        break;
      case 'albaran-detail':
        // SCRUM-302 (C2): el albarán tiene página propia. El rótulo del título es el nombre del
        // documento, no microcopy de acción: no lleva marcador.
        viewTitle.textContent = 'Albarán';
        if (state.albaranId != null && typeof window.renderAlbaranDetailView === 'function')
          window.renderAlbaranDetailView(viewContainer, state.albaranId);
        break;
      // 🔴 SCRUM-652 (fase D) · LA PUERTA AL PARTE, que hasta hoy NO EXISTÍA.
      //
      // `parteDetailView.js` llevaba cargado en el índice desde la fase C y **no había forma de
      // llegar a él**: ni caso aquí, ni una sola llamada que lo abriera. Un fichero cargado al que
      // no lleva nada no es una pantalla; es peso muerto que además parece hecho.
      //
      // El rótulo es el NOMBRE DEL DOCUMENTO, no microcopy de acción — mismo criterio que
      // 'Albarán' y 'Factura' de aquí al lado, y por eso no lleva marcador.
      case 'parte-detail':
        viewTitle.textContent = 'Parte de trabajo';
        if (state.parteId != null && typeof window.renderParteDetailView === 'function')
          window.renderParteDetailView(viewContainer, state.parteId);
        break;
      case 'invoice-detail':
        viewTitle.textContent = 'Factura';
        if (state.invoiceId != null && typeof window.renderInvoiceDetailView === 'function')
          window.renderInvoiceDetailView(viewContainer, state.invoiceId);
        break;
      case 'products':
        viewTitle.textContent = 'Productos';
        (window.renderProductsView || renderProductsView)(viewContainer);
        break;
      // SCRUM-1317: mismo guard que 'settings'/'team'/'export' — un operario no entra ni
      // tecleando la vista (el hash `#providers` existe). La seguridad real la da el
      // requireRole('admin') de /admin/providers.
      // Se REDIRIGE, como 'operarios', en vez de pintar Inicio aquí dentro: este `case` es el
      // control positivo del censo de SCRUM-801, que exige que pinte UNA vista, la suya.
      case 'providers':
        if (window.appUserRole !== 'admin') return renderView('home', options);
        viewTitle.textContent = 'Proveedores';
        (window.renderProvidersView || renderProvidersView)(viewContainer);
        break;
      case 'libro-registro':
        // SCRUM-296 (A6). El titulo sale de la MISMA constante que la vista: dos copias del
        // rotulo se desincronizan, y una de ellas se quedaria sin marcador.
        viewTitle.textContent = (window.LIBRO_COPY && window.LIBRO_COPY.titulo) || '';
        if (typeof window.renderLibroRegistroView === 'function') window.renderLibroRegistroView(viewContainer);
        break;
      // SCRUM-1040 (CON-04). Junto a 'libro-registro', mismo criterio: el titulo sale de la
      // MISMA constante que la vista.
      case 'facturas-recibidas':
        viewTitle.textContent = (window.FACTURAS_RECIBIDAS_COPY && window.FACTURAS_RECIBIDAS_COPY.titulo) || '';
        if (typeof window.renderFacturasRecibidasView === 'function') window.renderFacturasRecibidasView(viewContainer);
        break;
      // SCRUM-2198 · apagado, tampoco se abre tecleando el hash: sus rutas contestarían 404.
      case 'mantenimientos':
        if (!mantenimientosEncendidos) return renderView('home', options);
        viewTitle.textContent = 'Mantenimientos';
        window.renderMantenimientosView(viewContainer);
        break;
      case 'expenses':
        viewTitle.textContent = 'Gastos';
        renderExpensesView(viewContainer);
        break;
      // SCRUM-1156 · la ficha de LECTURA del gasto. Mismo permiso que su lista y que su ruta
      // (`requireRole('admin')`): la ficha no tiene entrada en la barra, así que el veto por rol de
      // arriba no la ve, y se dice aquí, como en 'providers'. El rótulo es el nombre de la cosa, como
      // 'Trabajo' o 'Albarán'.
      case 'expenses-detail':
        if (window.appUserRole !== 'admin') return renderView('home', options);
        viewTitle.textContent = 'Gasto';
        if (state.expenseId != null && typeof window.renderExpenseDetailView === 'function')
          window.renderExpenseDetailView(viewContainer, state.expenseId);
        break;
      // SCRUM-138: mismo guard que 'settings'/'team' — el export se lleva TODO el negocio,
      // datos de cliente incluidos (S4/RGPD), así que un técnico no entra ni tecleando la
      // vista. La seguridad real la da el requireRole('admin') del router /admin/exports.
      case 'export':
        if (window.appUserRole !== 'admin') {
          viewTitle.textContent = 'Inicio';
          renderHomeView(viewContainer);
          view = 'home';
        } else {
          viewTitle.textContent = 'Descargar datos';
          renderExportView(viewContainer);
        }
        break;
      case 'plans':
        viewTitle.textContent = 'Planes';
        renderPlansView(viewContainer);
        break;
      case 'team':
        if (window.appUserRole !== 'admin') {
          viewTitle.textContent = 'Inicio';
          renderHomeView(viewContainer);
          view = 'home';
        } else {
          viewTitle.textContent = 'Equipo';
          renderTeamView(viewContainer);
        }
        break;
      // SCRUM-136: 'operarios' se fusiona en 'team' (un operario es un ROL del miembro, no
      // un apartado). Se mantiene el case como REDIRECCIÓN, no se borra: hay enlaces y
      // marcadores vivos apuntando ahí, y el guard de rol de 'team' es el mismo, así que
      // caer en Equipo es exactamente lo que el usuario venía buscando.
      case 'operarios':
        return renderView('team', options);
      case 'settings':
        // A1.3: guard como en 'team' — un técnico no entra ni tecleando la vista
        if (window.appUserRole !== 'admin') {
          viewTitle.textContent = 'Inicio';
          renderHomeView(viewContainer);
          view = 'home';
        } else {
          viewTitle.textContent = 'Configuración';
          renderSettingsView(viewContainer);
        }
        break;
      default:
        viewTitle.textContent = 'Inicio';
        renderHomeView(viewContainer);
        view = 'home';
    }
    // A22.4: título de pestaña por vista
    document.title = (viewTitle.textContent ? viewTitle.textContent + ' · ' : '') + 'YaQu';
    setActiveMenu(view);
    if (typeof maybeShowSectionTip === 'function') maybeShowSectionTip(view);
  }

  window.renderAppView = renderView;

  // Deep-links por hash: /dashboard/#products abre Productos directamente.
  // Útil para compartir/QA (y para las capturas de la maqueta A4.7).
  // ⚠️ ESTA LISTA SE MANTIENE A MANO Y POR ESO SE QUEDA ATRÁS. `albaranes` llevaba fuera desde
  // que C1 le dio sección propia (SCRUM-301): se actualizó el dispatch y se actualizó el menú, y
  // esta tercera lista no. Quien recargaba estando en Albaranes, o guardaba el enlace, perdía la
  // vista. No estaba fuera por ningún motivo — el test de abajo hace que no vuelva a pasar.
  // NOTA: las vistas de DETALLE (`albaran-detail`, …) NO van aquí a propósito: necesitan un id que
  // el hash no lleva, así que un deep-link a ellas abriría una ficha vacía.
  const HASH_VIEWS = ['home','cobros','quotes-list','quotes-new','customers','products','providers',
    // SCRUM-600 (DOC-10) · el TERCER sitio, que es justo el que este comentario dice que se
    // olvida. Sin esto, quien recargue estando a media factura suelta pierde la pantalla — que
    // es exactamente lo que le pasaba con el modal, y medio motivo del ticket.
    'invoices','invoices-new','expenses','export','reports','templates','quote-requests','jobs','plans','team','settings',
      'libro-registro','facturas-recibidas','albaranes',
    // sprint Tecnosel · el TERCER sitio, que es el que se olvida: sin esto, quien recargue
    // estando en «Partes por valorar» pierde la vista. Se entra desde Trabajos.
      'partes-oficina',
      'mantenimientos']; // SCRUM-2198
  // ══ SCRUM-832 · LAS FICHAS TAMBIÉN VIVEN EN EL HASH, Y POR ESO EL «ATRÁS» VUELVE ═══════════
  //
  // LA VÍCTIMA: quien entra a un presupuesto en el móvil, da al botón atrás —que ahí es EL gesto
  // de navegación— y se sale de la aplicación.
  //
  // 🔴 LA CAUSA NO ERA LA QUE PARECÍA, y está medida. El ticket decía que Presupuestos falla por
  // saltarse el router. Falla, y se lo salta, pero no es eso: **fallaban las CINCO listas**, y las
  // otras cuatro sí usan el router. Medido en navegador real, con historial real: abrir un detalle
  // creaba **0 entradas** en las cinco, porque `apilable` era false y `replaceState` **sustituye**
  // la entrada de la lista en vez de añadir una. Abrir una ficha BORRABA la lista del historial.
  //
  // La nota de arriba explicaba por qué los detalles no estaban en `HASH_VIEWS` —«necesitan un id
  // que el hash no lleva»— y tenía razón: el problema no era la lista, era que **al hash le
  // faltaba el id**. Así que se le añade, en vez de dejar las fichas fuera.
  //
  // ADITIVO: no se renombra ninguna clave de vista. El hash pasa a ser `#clave/id` y el router
  // sólo aprende a partir por la PRIMERA barra; `#customers` sigue significando lo mismo.
  const DETALLES = {
    'quotes-detail':  { clave: 'quoteId',       lista: 'quotes-list', ruta: (id) => '/admin/quotes/' + id,     aviso: 'Ese presupuesto ya no existe.' },
    'jobs-detail':    { clave: 'jobId',         lista: 'jobs',        ruta: (id) => '/admin/jobs/' + id,       aviso: 'Ese trabajo ya no existe.' },
    'invoice-detail': { clave: 'invoiceId',     lista: 'invoices',    ruta: (id) => '/admin/invoices/' + id,   aviso: 'Esa factura ya no existe.' },
    'albaran-detail': { clave: 'albaranId',     lista: 'albaranes',   ruta: (id) => '/admin/albaranes/' + id,  aviso: 'Ese albarán ya no existe.' },
    'customer-360':   { clave: 'customerId360', lista: 'customers',   ruta: (id) => '/admin/customers/' + id,  aviso: 'Ese cliente ya no existe.' },
    // SCRUM-980 · la ficha del parte, que ahora se abre desde el historial del cliente: sin esto,
    // recargar estando en ella la perdía. Vuelve a Trabajos, que es donde viven los partes.
    // Aviso firmado por delegación (SCRUM-980, P8).
    'parte-detail':   { clave: 'parteId',       lista: 'jobs',        ruta: (id) => '/admin/partes/' + id,     aviso: 'Ese parte ya no existe.' },
    // SCRUM-1156 · la ficha del gasto, con su ruta propia (SCRUM-1156b): sin ella, abrirla borraba
    // la lista del historial. Séptimo aviso del patrón, firmado por delegación (SCRUM-1156
    // comentario 19907; la marca de la casa va en `expensesView.js`, fuera de este objeto).
    'expenses-detail': { clave: 'expenseId',    lista: 'expenses',    ruta: (id) => '/admin/expenses/' + id,   aviso: 'Ese gasto ya no existe.' },
  };

  /** El hash, partido por la PRIMERA barra: `#quotes-detail/123` → `{ view, id }`. */
  function viewFromHash() {
    // Lo que va detrás de `?` son los filtros de la vista (SCRUM-2198): los lee ella, no el router.
    const h = (window.location.hash || '').replace('#', '').split('?')[0];
    if (!h) return null;
    const barra = h.indexOf('/');
    if (barra === -1) return HASH_VIEWS.includes(h) ? { view: h, id: null } : null;
    const view = h.slice(0, barra);
    // Se descodifica porque `hashDe` codifica: sin esto, un id con un carácter reservado saldría
    // del hash como `%2F` y se le pediría eso al servidor. Hoy los ids son números y no cambia
    // nada; la asimetría sería una trampa esperando a que dejen de serlo.
    let id = h.slice(barra + 1);
    try { id = decodeURIComponent(id); } catch (_err) {}
    return DETALLES[view] && id ? { view, id } : null;
  }

  /** El hash que le toca a una navegación. Las fichas llevan su id; las demás, sólo la clave. */
  function hashDe(view, opts) {
    const d = DETALLES[view];
    if (!d) return '#' + view;
    const id = opts && opts[d.clave] !== undefined ? opts[d.clave]
      : (window.appState ? window.appState[d.clave] : null);
    return id == null || id === '' ? '#' + view : '#' + view + '/' + encodeURIComponent(id);
  }

  /**
   * Restaura una ficha desde el hash — el camino del ATRÁS y el del enlace compartido.
   *
   * 🔒 «NO EXISTE» Y «NO ES TUYO» RESPONDEN EXACTAMENTE LO MISMO. Mismo destino y mismo texto,
   * carácter por carácter. Si se distinguieran, cualquiera podría recorrer ids y averiguar QUÉ
   * documentos hay en otros negocios sin llegar a ver ninguno: es fuga de tenencia (regla 2)
   * aunque no se enseñe un solo dato. Por eso aquí no se mira el CÓDIGO del error —404, 403 o el
   * que sea—: dentro de los 4xx, todos dan lo mismo.
   *
   * SCRUM-1150d · LO ÚNICO QUE SE MIRA ES SI EL SERVIDOR CONTESTÓ. Con un 5xx, sin red o con el
   * plazo vencido, el panel decía «Ese presupuesto ya no existe.» teniéndolo en la lista de al lado
   * (medido en SCRUM-1150 c.19286): eso le afirma al usuario algo falso. Ahí no se sabe nada del
   * documento, así que se abre la ficha y la ficha dice su propio «no se ha podido cargar».
   * Decidido por el orquestador en el encargo del 14-oct-2026 (SCRUM-1150, punto 2). No abre la
   * fuga: las seis rutas filtran por negocio en el `where` antes de nada que pueda lanzar, así que
   * un id de otro negocio y uno que no existe dan el mismo 404 (leído en SCRUM-1150, no corrido).
   */
  function elServidorDijoQueNo(err) {
    const s = err && err.status;
    return typeof s === 'number' && s >= 400 && s < 500;
  }
  // SCRUM-1762by · la respuesta puede llegar cuando ya se ha pedido otra pantalla: entonces ni pinta ni avisa. Se cuentan las pantallas pedidas
  // y no se compara la dirección (`pantallaDeAhora`): al salir y volver a la misma ficha es la misma, y se pintaría dos veces, la segunda
  // encima de lo que ya se esté escribiendo.
  async function abrirFichaDesdeHash(view, id) {
    const d = DETALLES[view];
    const pedida = abrirFichaDesdeHash.pedidas = (abrirFichaDesdeHash.pedidas || 0) + 1;
    try {
      await apiRequest(d.ruta(id));
    } catch (e) {
      if (pedida !== abrirFichaDesdeHash.pedidas) return;
      if (!elServidorDijoQueNo(e)) { _origRender(view, { [d.clave]: id }); return; }
      _origRender(d.lista);
      if (typeof showToast === 'function') showToast(d.aviso, 'warn');
      try { history.replaceState(null, '', '#' + d.lista); } catch (_e2) {}
      return;
    }
    if (pedida !== abrirFichaDesdeHash.pedidas) return;
    _origRender(view, { [d.clave]: id });
  }
  abrirFichaDesdeHash.pedidas = 0;
  const _origRender = renderView;
  window.renderAppView = function (view, opts) {
    abrirFichaDesdeHash.pedidas += 1; // SCRUM-1762by · la ficha que venía de camino ya no toca
    // 🔴 SCRUM-819 · `pushState` PARA LO QUE SE PUEDE RECUPERAR; `replaceState` PARA LO DEMÁS.
    //
    // Antes era `replaceState` SIEMPRE, y eso no crea entrada de historial: medido, 17 clics =
    // **0 entradas**, y «atrás» sacaba de la aplicación. Arreglar sólo el menú habría dejado la
    // URL correcta y el botón de atrás igual de roto — son dos defectos, no uno.
    //
    // ⚠️ Y NO SE APILA TODO, a propósito. Sólo las vistas que el hash sabe RESTAURAR
    // (`HASH_VIEWS`). Las de DETALLE no están ahí porque necesitan un id que el hash no lleva
    // —ya lo dice la nota de arriba—, así que apilarlas daría un «atrás» que cambia la URL y no
    // la pantalla: la incoherencia de hoy, del revés.
    //
    // Tampoco se apila navegar al sitio donde ya estás: pulsar dos veces el mismo botón del menú
    // no puede obligar a dar dos veces atrás.
    try {
      // SCRUM-832 · las FICHAS ya se pueden apilar, porque su hash lleva el id y el router sabe
      // restaurarlas. Sigue sin apilarse navegar al sitio donde ya estás — se compara el hash
      // ENTERO, así que ir del presupuesto 7 al 9 sí apila: son dos pantallas distintas.
      const actual = window.location.hash || '';
      const nuevo = hashDe(view, opts);
      const conocida = HASH_VIEWS.includes(view) || !!DETALLES[view];
      const apilable = conocida && actual !== nuevo;
      if (apilable) window.apuntarSitio?.(); // SCRUM-1762bx · solo donde el navegador no numera las paradas del historial
      history[apilable ? 'pushState' : 'replaceState'](null, '', nuevo);
      // SCRUM-1762br · pantalla nueva, desde arriba. DESPUÉS de apilar: el navegador ya ha guardado dónde estaba
      // la anterior, que es a donde vuelve «Atrás» (ése no pasa por aquí). Repintar la misma no mueve a nadie.
      if (apilable) window.scrollTo?.({ top: 0, behavior: 'instant' });
    } catch (_e) {}
    return _origRender(view, opts);
  };
  window.addEventListener('hashchange', () => {
    abrirFichaDesdeHash.pedidas += 1;
    const v = viewFromHash();
    if (!v) return;
    if (v.id != null) { abrirFichaDesdeHash(v.view, v.id); return; }
    _origRender(v.view);
  });

  // Botón flotante de ayuda (guía de inicio)
  if (typeof ensureHelpButton === 'function') ensureHelpButton();

  // Badges del sidebar (contadores) independientes de la vista actual
  if (typeof refreshSidebarBadges === 'function') refreshSidebarBadges();

  // 🔴 SCRUM-599 (DOC-09) · EL ATAJO «N», UN SOLO MECANISMO PARA LAS CUATRO LISTAS.
  //
  // Este manejador YA EXISTÍA y ya se protegía de las cuatro situaciones peligrosas; lo que hacía
  // era abrir SIEMPRE la cotización rápida, estuvieras donde estuvieras. No nace un segundo: la
  // condición se ha extraído a `atajoNuevo.sePuedeDisparar` —PURA, y por eso se puede probar sin
  // navegador— y el destino lo decide la vista en la que estás.
  //
  // Si la vista no ha registrado destino, se cae al comportamiento de siempre: quitarlo sería
  // retirarle un atajo a quien ya lo usa, y este ticket viene a unificar, no a quitar.
  document.addEventListener('keydown', (e) => {
    const A = window.atajoNuevo;
    if (!A || !A.sePuedeDisparar(e, document)) return;
    e.preventDefault();
    const vista = window.appState && window.appState.view;
    const accion = A.accionDe(vista);
    if (accion) { accion(); return; }
    // SCRUM-915h · dentro de una creación (el editor) el respaldo NO abre la Cotización rápida
    // encima de lo que se está escribiendo. La regla es pura y vive en `atajoNuevo.esUnaCreacion`.
    if (A.esUnaCreacion && A.esUnaCreacion(vista)) return;
    if (typeof openQuickQuoteModal === 'function') openQuickQuoteModal();
  });

  // Clicks en el sidebar
  document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
    // 🔴 SCRUM-819 · POR EL ENVOLTORIO, NO POR `renderView` CRUDO.
    //
    // Aquí ponía `renderView(...)`, que pinta la vista y NO toca el hash. Medido pulsando los 17
    // destinos en un navegador de verdad: **0 de 17** dejaban la URL diciendo dónde estabas, así
    // que F5 te llevaba a otra pantalla y un enlace guardado abría la vista anterior.
    //
    // `window.renderAppView` —y no `renderView`— porque para cuando corre este `click` ya es el
    // envoltorio: se reasigna arriba, después de declararse `HASH_VIEWS`. Llamar al crudo desde
    // aquí era saltarse el único sitio que escribe la URL.
    btn.addEventListener('click', () => window.renderAppView(btn.dataset.view));
  });

  // SCRUM-768: aquí vivía el «Submenú toggle». Le colgaba a `.nav-item-parent` un SEGUNDO
  // manejador de click —además del de arriba, que es el que navega— para alternar la clase `open`
  // del grupo. Sin subítems que abrir y sin chevron que girar, ese segundo manejador no hacía
  // nada observable. La navegación no cambia: la entrada de Presupuestos la sigue moviendo el
  // manejador de `.nav-item[data-view]`, igual que Albaranes, Facturas y Clientes.

  // Hash inicial
  //
  // 🔴 SCRUM-832 · ESTO COGÍA EL HASH CRUDO, y con el id dentro (`#quotes-detail/123`) le habría
  // dejado a `appState.view` la cadena entera: ninguna `case` casa con eso, así que el `default`
  // te dejaba en Inicio. El enlace compartido a una ficha —y el ATRÁS, que llega por el mismo
  // sitio— abrían la portada sin decir por qué.
  let fichaInicial = null;
  try {
    const h = viewFromHash();
    if (h && h.id != null) fichaInicial = h;             // una ficha: se comprueba antes de pintar
    else if (h) window.appState.view = h.view;
    else {
      // Lo que no reconoce `viewFromHash` se deja como estaba: hay hashes que no son vistas.
      const hash = (window.location.hash || '').replace('#', '').trim();
      if (hash && hash.indexOf('/') === -1) window.appState.view = hash;
    }
  } catch {}

  // 8. Onboarding o render
  const pintarInicio = () => {
    // Una ficha no se pinta a ciegas: si su id no existe —o no es de este negocio— se vuelve a la
    // lista con su aviso, por el MISMO camino que el botón atrás. Ver `abrirFichaDesdeHash`.
    if (fichaInicial) return abrirFichaDesdeHash(fichaInicial.view, fichaInicial.id);
    return renderView(window.appState.view || 'home');
  };
  if (!me.onboardingCompleted) {
    showOnboardingWizard(pintarInicio);
  } else {
    pintarInicio();
  }

  // 9. SCRUM-358 (H3 · fase 3) · LA COLA DE FIRMAS SE VACÍA AL ABRIR.
  //
  // Éste es el único momento que tenemos: en iOS no hay Background Sync (0 % en Safari, medido en
  // H0) y el push está descartado (regla 36), así que el navegador no nos despierta nunca. Si no
  // se drena aquí, una firma hecha sin cobertura se queda en el móvil hasta que el profesional
  // vuelva a firmar ese albarán a mano.
  //
  // Va DESPUÉS del render y SIN `await`: pintar el dashboard no puede esperar a la red. El aviso
  // se repinta solo cuando el drenado termina — `drenarAlAbrir` se encarga, y no lanza nunca.
  // SCRUM-307t9 · si falla por la red, insiste un poco: el navegador puede creer que la hay, y entonces no avisa nunca.
  // Se mira que esté: con mala cobertura este fichero puede ser el nuevo y el de la cola, la copia de antes.
  if (typeof window.drenarAlAbrir === 'function') {
    const vaciado = window.drenarAlAbrir();
    if (typeof window.insistirConLaCola === 'function') window.insistirConLaCola(vaciado);
  }
  // SCRUM-919 · y también al volver la red y al volver a primer plano, sin recargar.
  if (typeof window.activarDrenadoAlVolver === 'function') window.activarDrenadoAlVolver(window, document);

  // 10. SCRUM-360 (H5 · fase 3) · QUE iOS NO SE LLEVE UNA FIRMA EN SILENCIO.
  //
  // WebKit borra el origen entero —service worker, Cache API e IndexedDB— tras 7 días de usar
  // Safari sin visitar el sitio (medido en H0). Los web apps añadidos a la pantalla de inicio
  // están exentos; una pestaña normal, NO. Se pide persistencia —y se MIRA la respuesta, que
  // pedirla sin mirarla no sirve de nada— y se comprueba si el almacén se ha vaciado solo.
  //
  // Va sin `await` y no puede tumbar el arranque: esto informa, no bloquea.
  //
  // 🔴 SCRUM-469 · Y EL RESULTADO SE GUARDA Y SE PINTA. Hasta este ticket esta línea llamaba y
  // **tiraba lo que devolvía**: el mecanismo sabía que el navegador se había llevado firmas sin
  // subir y no había ninguna superficie donde decirlo. Un fallo medido y no dicho es un fallo
  // mudo, que es contra lo que existe el bloque H entero.
  //
  // Se guarda en `window` con el patrón que ya dejó SCRUM-460 (`precargaUltimoResultado`) porque
  // los dos órdenes son posibles: si la home se monta antes de que la medida llegue, la pinta
  // este `then`; si llega antes, la pinta la home al montarse leyendo esta misma variable.
  if (typeof window.resistenciaAlArrancar === 'function') {
    window.resistenciaAlArrancar()
      .then((r) => {
        window.resistenciaUltimoResultado = r;
        if (typeof window.pintarDesalojoEnHome === 'function') window.pintarDesalojoEnHome(r);
      })
      // `resistenciaAlArrancar` no lanza nunca (SCRUM-360, y hay test). El `catch` está para que
      // el día que alguien rompa esa promesa el desenlace no sea un rechazo sin gestionar durante
      // el arranque del dashboard.
      .catch(() => { window.resistenciaUltimoResultado = null; });
  }
}

/**
 * SCRUM-360 (H5 fase 2) · Manda al servidor el ÚLTIMO ENTORNO VISTO de esta sesión.
 *
 * 🔴 EL FILTRO DE «SOLO SI CAMBIA» ESTÁ EN EL SERVIDOR, NO AQUÍ, y no es un detalle de reparto: el
 * navegador **no sabe** qué hay guardado en la fila. Hacérselo recordar en `localStorage` sería otra
 * clave que purgar (SCRUM-457) y encima mentiría en cuanto alguien cierre sesión en ese móvil.
 *
 * NUNCA LANZA. Si falla, no pasa nada: es un dato de telemetría, y perderlo cuesta precisión en un
 * recuento — no cuesta el trabajo de nadie.
 */
async function enviarEntornoDeLaApp() {
  try {
    if (typeof window.entornoDeLaApp !== 'function') return null;
    return await apiRequest('/admin/entorno', {
      method: 'POST',
      body: JSON.stringify({ entorno: window.entornoDeLaApp() }),
    });
  } catch (_e) {
    return null;
  }
}

/**
 * SCRUM-918 · el aviso de que la app ha arrancado SIN RED. Una sola vez, arriba de todo, como el de
 * pago pendiente. `role="status"`: informa, no interrumpe. El texto vive en `arranqueSinCobertura.js`.
 */
function pintarAvisoSinCobertura() {
  pintarAvisoDeArranque(AVISO_SIN_COBERTURA);
}

/** SCRUM-2176 · el mismo aviso con el texto que toque. Agotados los intentos lleva «Reintentar». */
function pintarAvisoDeArranque(texto, conReintentar) {
  let aviso = document.getElementById('sin-cobertura-banner');
  if (!aviso) {
    aviso = document.createElement('div');
    aviso.id = 'sin-cobertura-banner';
    aviso.className = 'aviso-sin-cobertura';
    aviso.setAttribute('role', 'status');
    // Al recargar, Chrome recoloca la página donde estaba su contenido, justo DEBAJO del aviso, y lo tapa
    // (medido: 5 de 24 recargas a 1280). Mientras está el aviso, esa recolocación se apaga.
    history.scrollRestoration = 'manual';
    document.body.prepend(aviso);
  }
  aviso.textContent = texto;
  if (!conReintentar) return;
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'state-error-retry';
  boton.textContent = 'Reintentar';
  aviso.appendChild(boton);
}

/**
 * SCRUM-918 / SCRUM-2176 · se vuelve a comprobar la sesión DE VERDAD hasta que el servidor conteste: si
 * la da por buena se guarda la copia y se quita el aviso; si responde que no (401…), al login. Cuándo se
 * pregunta lo decide `insistirHastaQueConteste`. No se recarga la página: podría haber una firma a medias.
 *
 * @returns {Promise<object|null>} la sesión, o `null` si se ha ido (o se está yendo) al login.
 */
async function esperarAlServidor(error) {
  const me = await insistirHastaQueConteste(error, {
    pedir: () => apiRequest('/admin/me'),
    esperar: esperarOGesto,
    enLinea: () => navigator.onLine,
    irAlLogin: () => { window.location.href = '/login.html'; },
    avisar: (estado) => {
      if (estado === 'sin-cobertura') pintarAvisoSinCobertura();
      else if (estado === 'reintentando') pintarAvisoDeArranque(AVISO_REINTENTANDO);
      else pintarAvisoDeArranque(AVISO_NO_RESPONDE, true);
    },
  });
  // Quien ha pulsado «Salir» ya tiene sus datos purgados: una respuesta tardía no puede volver a guardarlos.
  if (!me || cerrandoSesion) return null;
  guardarCopiaDeSesion(window.localStorage, me);
  document.getElementById('sin-cobertura-banner')?.remove();
  history.scrollRestoration = 'auto';
  // La precarga de albaranes falló con el mismo corte y su aviso seguiría en el Inicio: se pide otra vez (GET).
  precargaUltimoIntento = 0;
  precargarSiTocaAhora();
  if (typeof window.insistirConLaCola === 'function') window.insistirConLaCola(window.drenarSiNoSeEstaDrenando()); // SCRUM-307t9 · y las firmas guardadas
  return me;
}

/** Espera `ms` (`null` = sin límite). `true` si la corta la vuelta de la red o cualquier «Reintentar». */
function esperarOGesto(ms) {
  return new Promise((resolver) => {
    let reloj = null;
    const acabar = (porGesto) => {
      clearTimeout(reloj);
      window.removeEventListener('online', alVolver);
      document.removeEventListener('click', alPulsar, true);
      resolver(porGesto);
    };
    const alVolver = () => acabar(true);
    const alPulsar = (e) => { if (e.target?.closest?.('.state-error-retry')) acabar(true); };
    window.addEventListener('online', alVolver);
    document.addEventListener('click', alPulsar, true);
    if (ms !== null) reloj = setTimeout(() => acabar(false), ms);
  });
}

/**
 * SCRUM-2176 · el servidor ha vuelto: se carga el Inicio, solo si es lo que se está viendo y nadie escribe,
 * firma o tiene una ventana abierta. «Nadie escribe ni hay ventana» es la regla del atajo «N»: no se hace otra.
 */
function repintarInicioSiNadieTrabaja() {
  if (window.appState?.view !== 'home' || document.querySelector('.firma-pad')) return;
  if (!window.atajoNuevo?.sePuedeDisparar({ key: 'n', target: document.activeElement }, document)) return;
  renderHomeView(document.getElementById('view-container'));
}

// ── SCRUM-1302 · CERRAR SESIÓN CON FIRMAS SIN SUBIR ────────────────────────────────────────────
// El purgado de abajo vacía la cola de firmas A PROPÓSITO (SCRUM-455, art. 32 RGPD). Lo que faltaba
// era decirlo antes: una firma hecha en un sótano y aún sin subir se iba con el logout y nadie
// avisaba. Textos firmados en SCRUM-1302, comentario 17889. Las tres mitades van juntas o el texto
// miente: se CUENTA antes de purgar, se INTENTA subir antes de preguntar, y «Cancelar» no cierra
// sesión ni borra nada.
function textoFirmasSinSubirAlCerrar(n) {
  return n === 1
    ? 'Te queda 1 firma por subir. Si cierras sesión ahora, se borra de este móvil y habrá que volver a firmar. ¿Cerrar sesión?'
    : `Te quedan ${n} firmas por subir. Si cierras sesión ahora, se borran de este móvil y habrá que volver a firmarlas. ¿Cerrar sesión?`;
}

/** Cuántas firmas hay en la cola, o `null` si no se ha podido LEER: «no supe mirar» no es un cero. */
async function firmasSinSubirAlCerrar() {
  if (typeof window.leerFirmasPendientes !== 'function') return null;
  try {
    let cola = await window.leerFirmasPendientes();
    // SCRUM-307 (T5) · si el almacén no contesta, aquí se le espera: seguir sería borrar firmas sin haber preguntado.
    if (cola && cola.alFinal) cola = await cola.alFinal;
    if (!cola || cola.estado !== window.GUARDADO || !Array.isArray(cola.firmas)) return null;
    return cola.firmas.length;
  } catch (_e) {
    return null;
  }
}

// SCRUM-307 (T4) · un «Parar» sin subir también se va con el cierre, y allí el tiempo seguiría corriendo.
// APROBADO por el orquestador por delegación del fundador, SCRUM-1656 comentario 24923.
const TEXTO_TIEMPO_SIN_SUBIR_AL_CERRAR = 'Has parado el tiempo de un parte y aún no se ha subido. Si cierras sesión ahora, se pierde la hora a la que paraste. ¿Cerrar sesión?';
// SCRUM-2198t · y lo escrito, contestado, dictado o fotografiado en un parte. Qué cuenta lo sabe `parteDetailView.js`.
const TEXTO_PARTE_SIN_SUBIR_AL_CERRAR = 'Hay cosas de un parte sin subir. Si cierras sesión, se pierden.'; // APROBADO por el orquestador por delegación del fundador el 27-dic-2026 (SCRUM-2198 comentario 25174)
/** `false` también si no se ha podido mirar: «Salir» tiene que funcionar siempre (SCRUM-455). */
async function cosasDelParteSinSubirAlCerrar() {
  try { return await window.hayCosasDelParteSinSubir(); } catch (_e) { return false; }
}
async function parosSinSubirAlCerrar() {
  try { return (await window.leerParosPendientes()).paros.length; } catch (_e) { return 0; }
}

/**
 * ¿Se sigue adelante con el cierre de sesión? `false` sólo si la persona dice que no.
 *
 * Sin cifra cierta NO se pregunta —ni con la cola ilegible ni sin `confirm`—: cerrar sesión tiene
 * que funcionar siempre (SCRUM-455), y un aviso con un número inventado sería otra mentira.
 */
async function confirmarCierreConFirmasSinSubir() {
  // Lo primero: espera a lo que está subiendo, y un «Parar» que no llegue acaba en los paros que se cuentan debajo.
  const delParte = await cosasDelParteSinSubirAlCerrar();
  let n = await firmasSinSubirAlCerrar();
  let paros = await parosSinSubirAlCerrar();
  // Con red, primero se intenta subirlas: preguntar por algo que se arregla solo es ruido. El
  // drenado tiene plazo (el de `api.js`), así que un sótano no deja el botón colgado para siempre.
  if ((n || paros) && navigator.onLine !== false && typeof window.drenarSiNoSeEstaDrenando === 'function') {
    try { await window.drenarSiNoSeEstaDrenando(); } catch (_e) { /* best-effort: se vuelve a contar */ }
    n = await firmasSinSubirAlCerrar();
    paros = await parosSinSubirAlCerrar();
  }
  // SCRUM-1383 · se cuentan DESPUÉS del intento: el propio intento puede crear el rechazo.
  const rechazadas = await firmasRechazadasAlCerrar();
  if (typeof window.confirm !== 'function') return true;
  // Una pregunta por cosa, y a la primera que diga que no, no se cierra ni se borra nada.
  for (const texto of preguntasAlCerrarSesion(n, rechazadas, paros, delParte)) {
    if (!window.confirm(texto)) return false;
  }
  return true;
}

// ── SCRUM-1383 · CERRAR SESIÓN CON FIRMAS QUE EL SERVIDOR RECHAZÓ ──────────────────────────────
// Una firma rechazada sale de la cola y deja una constancia (`almacenLocal.js`, SCRUM-890). El
// purgado la borra A PROPÓSITO (art. 32 RGPD; lo fija `scrum890b`) y eso no cambia: la constancia no
// dice de qué cuenta es, y si sobreviviera la vería quien entrase después. Lo que faltaba es decirlo
// ANTES: sin esto, una firma que no está en el servidor desaparecía del móvil sin que nadie lo dijera.

/**
 * Textos aprobados por el orquestador por delegación del fundador, 2-oct-2026 — SCRUM-1383
 * comentario 18204. «Este aviso desaparece», y no «se borra la firma»: la firma ya está perdida (el
 * servidor la rechazó); lo que se va al cerrar es la constancia de que ocurrió. No dice QUÉ
 * documento: la constancia sólo lleva el id interno.
 */
function textoFirmasRechazadasAlCerrar(n) {
  return n === 1
    ? '1 firma no se ha podido registrar y hay que volver a pedirla. Si cierras sesión ahora, este aviso desaparece y no volverás a verlo. ¿Cerrar sesión?'
    : `${n} firmas no se han podido registrar y hay que volver a pedirlas. Si cierras sesión ahora, este aviso desaparece y no volverás a verlo. ¿Cerrar sesión?`;
}

/**
 * Cuántas constancias de rechazo hay en este móvil, o `null` si no se han podido LEER.
 *
 * Se cuentan TODAS, no sólo las de este cierre: la de ayer se pierde igual. NO se cuenta
 * `invalid_id`, igual que la pantalla del albarán: con ese código volver a pedir la firma da el
 * mismo no, y el aviso prometería algo falso. Límite: el aviso no dice QUÉ documento; la constancia
 * sólo lleva el id interno.
 */
async function firmasRechazadasAlCerrar() {
  if (typeof window.leerRechazosDeFirma !== 'function') return null;
  try {
    const r = await window.leerRechazosDeFirma();
    if (!r || r.estado !== window.GUARDADO || !Array.isArray(r.rechazos)) return null;
    return r.rechazos.filter((x) => x && x.codigo !== 'invalid_id').length;
  } catch (_e) {
    return null;
  }
}

/**
 * Las preguntas del cierre, EN ORDEN; vacío si no hay nada cierto que preguntar.
 *
 * Son DOS seguidas y no una combinada (SCRUM-1383 c.18204): una frase con las dos cifras tendría
 * que ser cierta en cuatro variantes de singular y plural, y dos preguntas reutilizan texto ya
 * firmado. Primero las SIN SUBIR, donde cerrar destruye algo que aún se puede salvar; las
 * rechazadas, sólo si a la primera dijo que sí.
 */
function preguntasAlCerrarSesion(sinSubir, rechazadas, paros, delParte) {
  const preguntas = [];
  if (sinSubir) preguntas.push(textoFirmasSinSubirAlCerrar(sinSubir));
  if (paros) preguntas.push(TEXTO_TIEMPO_SIN_SUBIR_AL_CERRAR);
  if (delParte) preguntas.push(TEXTO_PARTE_SIN_SUBIR_AL_CERRAR);
  if (rechazadas) preguntas.push(textoFirmasRechazadasAlCerrar(rechazadas));
  return preguntas;
}

let cerrandoSesion = false; // SCRUM-2176 · lo lee `esperarAlServidor`
let preguntandoSiSeCierra = false; // SCRUM-2198t · otro toque en «Salir» mientras se espera no pregunta dos veces

async function logout() {
  // SCRUM-1302 · ANTES de purgar: después ya no habría cola que contar ni firma que salvar.
  if (cerrandoSesion || preguntandoSiSeCierra) return;
  preguntandoSiSeCierra = true;
  try {
    if (!(await confirmarCierreConFirmasSinSubir())) return;
  } finally { preguntandoSiSeCierra = false; }

  // SCRUM-455 · EL PURGADO VA PRIMERO, y el orden no es indiferente.
  //
  // Es local y no depende de la red; el POST puede colgarse minutos en un sótano. Si el pro mata la
  // pestaña mientras la petición espera, los datos de sus clientes ya se han ido del móvil. Al
  // revés se quedarían.
  //
  // Y NO bloquea la salida: cerrar sesión tiene que funcionar siempre, también si el almacén no
  // está disponible. Quién mira este resultado y qué le dice al profesional es de H2 (SCRUM-356);
  // aquí no se pinta nada.
  cerrandoSesion = true;
  try { await window.purgarDatosLocales(); } catch (_e) { /* sin almacén no hay nada que purgar */ }
  await fetch('/auth/logout', { method: 'POST' }).catch(() => {});
  window.location.href = '/login.html';
}

// ── SCRUM-45 (C) · Aviso de versión nueva ─────────────────────────────────
// Una pestaña abierta durante un deploy se queda con el JS viejo en memoria;
// ni el SW network-first ni la revalidación HTTP la arreglan. Poll suave a
// GET /version (BUILD_ID por deploy) + toast persistente con botón Recargar.
// No se fuerza la recarga: se respeta lo que el usuario esté haciendo.
const VERSION_POLL_MS = 90_000;
// SCRUM-224: mientras NO haya línea base, se reintenta rápido. Ver `checkAppVersion`.
const VERSION_BASELINE_RETRY_MS = 5_000;
// SCRUM-224b · LA LÍNEA BASE ES UN DATO, NO UNA INFERENCIA.
//
// El build con el que ESTA página fue servida viene sellado en el HTML (`app.ts` lo inyecta al
// servir `/dashboard/`). Antes se deducía de la primera lectura buena de `/version`, y si esa
// lectura fallaba —lo más probable durante un deploy en vuelo, o sea justo cuando sale un
// hotfix— la base acababa siendo la versión NUEVA y el aviso no salía nunca.
//
// RESPALDO, y NO es `|| null` a secas: si el HTML se sirviera como estático, el meta llegaría
// con el marcador SIN SUSTITUIR. Eso es una cadena no vacía que jamás va a coincidir con un
// BUILD_ID real, así que el aviso saltaría en CADA poll — un falso positivo permanente, peor
// que el bug que esto cierra. Un marcador sin sustituir cuenta como «no hay sello»: se vuelve
// a inferir, que es el comportamiento de antes.
const selloBuild = document.querySelector('meta[name="yaqu-build"]')?.content;
let appBuildId = selloBuild && !/^__.*__$/.test(selloBuild) ? selloBuild : null;
let versionToastShown = false;

async function checkAppVersion() {
  if (versionToastShown) return;
  let v;
  try {
    const r = await fetch('/version', { cache: 'no-store' });
    if (!r.ok) return;
    v = (await r.json()).version;
  } catch { return; } // sin red / deploy en curso: se reintenta en el siguiente poll
  if (!v) return;
  // SCRUM-224 · LA LÍNEA BASE ES LA TRAMPA, y salta justo cuando más duele.
  //
  // Esta primera lectura fija «la versión con la que arrancó esta página». Si FALLA —y el
  // momento más probable de que falle es un deploy en vuelo, o sea EXACTAMENTE cuando sale un
  // hotfix— `appBuildId` sigue a null y la línea base la fija la SIGUIENTE lectura buena, que
  // ya trae el BUILD_ID NUEVO. A partir de ahí `v === appBuildId` para siempre: el aviso no
  // sale nunca y el usuario se queda con el JS viejo sin que nada se lo diga.
  //
  // No se puede cerrar del todo desde aquí: la página no sabe con qué build la sirvieron (el
  // HTML es estático, no lleva el BUILD_ID dentro). Lo que sí se hace es ESTRECHAR la ventana
  // — mientras no haya línea base se reintenta cada 5 s en vez de cada 90 (ver
  // `startVersionWatch`), así que el hueco pasa de minuto y medio a segundos.
  // El cierre completo es sellar el BUILD_ID en el HTML servido; queda propuesto, no hecho.
  if (appBuildId === null) { appBuildId = v; return; } // primera lectura = versión de arranque
  if (v === appBuildId) return;

  versionToastShown = true;
  document.getElementById('yaqu-version-toast')?.remove();
  const toast = document.createElement('div');
  toast.id = 'yaqu-version-toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  // Mismo lenguaje visual que el toast de api.js, pero persistente y con acción. Cómo se ve: `styles.css` (SCRUM-1762t)
  toast.className = 'aviso-version';
  const txt = document.createElement('span');
  txt.textContent = 'Hay una versión nueva de YaQu. Recarga para actualizar.';
  const btn = document.createElement('button');
  btn.textContent = 'Recargar';
  btn.className = 'aviso-version__recargar';
  btn.addEventListener('click', () => window.location.reload());
  toast.append(txt, btn);
  document.body.appendChild(toast);
}

function startVersionWatch() {
  checkAppVersion(); // fija appBuildId al arrancar
  setInterval(checkAppVersion, VERSION_POLL_MS);
  // SCRUM-224: cadencia rápida SOLO hasta tener línea base. Si la primera lectura falló (deploy
  // en vuelo), reintentar a los 90 s deja al usuario minuto y medio sin red de aviso, y encima
  // fijando como base una versión que NO es la suya. El intervalo se apaga solo al conseguirla.
  const baseline = setInterval(() => {
    if (appBuildId !== null || versionToastShown) { clearInterval(baseline); return; }
    checkAppVersion();
  }, VERSION_BASELINE_RETRY_MS);
  // Al volver a la pestaña (el caso típico: la dejó abierta y hubo deploy)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkAppVersion();
  });
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-460 (H1 · fase 3) · CUÁNDO SE PRECARGA. Es una decisión, no un detalle.
//
// 🔴 SOLO AL ARRANCAR NO VALE, y no es una preferencia: sería pedirle al profesional que se
// acuerde de recargar la app antes de meterse en un sótano — justo lo que la política de precarga
// venía a evitar. El caso que se escapa es el normal: abre la app en casa por la mañana, la oficina
// emite el albarán a las diez, y él no vuelve a recargar en todo el día.
//
// LOS DOS MOMENTOS, medidos sobre lo que el panel ya tiene:
//   ① `DOMContentLoaded` — el arranque.
//   ② `visibilitychange` → `visible` — sacar el móvil del bolsillo. Es el gesto que ocurre JUSTO
//      ANTES de entrar a la obra, y ya lo usa el vigilante de versión, así que no se estrena nada.
//
// ⚠️ LO QUE ESTO DEJA FUERA, DICHO: si el profesional no trae la app al frente **con cobertura**
// entre que el albarán se emite y él baja al sótano, no se precarga nada. No hay tercer momento
// disponible: `Periodic Background Sync` no existe en Safari/iOS y el push tampoco está montado.
// Y no se usa `navigator.onLine` para decidir —miente en este escenario exacto, y tiene CERO usos
// en el árbol a propósito (SCRUM-356)—: se intenta y se mira el resultado.
//
// El intento es silencioso y NO bloquea nada: si falla, la app sigue igual. Quién le cuenta al
// profesional que hoy no lleva nada precargado es H2 (SCRUM-356), no esto.
// ═══════════════════════════════════════════════════════════════════════════════════════════

/** No se reintenta más seguido que esto: volver a la pestaña doce veces no son doce paquetes. */
const PRECARGA_MIN_ENTRE_INTENTOS_MS = 5 * 60 * 1000;
let precargaUltimoIntento = 0;

/**
 * 🔴 SCRUM-357 · Y AHORA EL RESULTADO SE PINTA. Hasta este ticket los tres valores se guardaban en
 * `window.precargaUltimoResultado` y **nadie los leía** —cero consumidores, medido el 11-ago-2026—:
 * el producto sabía qué llevaba el móvil al sótano y el profesional no. Distinguir «no había nada»
 * de «no supe mirar» en una variable que no lee nadie deja al pro exactamente igual de ciego que
 * colapsarlas, con el coste de haberlas separado.
 *
 * Se pinta por `window` y con guarda: la home puede no estar montada todavía, y entonces la pinta
 * ella al montarse leyendo esta misma variable (`pintarPrecargaEnHome`). Los dos órdenes acaban con
 * el aviso en pantalla, que es la única propiedad que importa.
 */
function anotarPrecarga(resultado) {
  window.precargaUltimoResultado = resultado;
  if (typeof window.pintarPrecargaEnHome === 'function') window.pintarPrecargaEnHome(resultado);
  return resultado;
}

async function precargarSiTocaAhora() {
  // 🔴 SCRUM-357 · Que el precargador NO ESTÉ es «no supe mirar», y se dice. Antes esto devolvía
  // `null` en silencio y `precargaUltimoResultado` se quedaba sin valor **para siempre**: el único
  // caso en que el hueco de «la medida aún no ha llegado» dejaba de ser un hueco y pasaba a ser
  // mudez permanente, justo en el fallo más grave —no hay ni precargador—.
  if (typeof window.precargarAlbaranes !== 'function') {
    return anotarPrecarga({ estado: 'NO_SE_PUDO', n: 0, motivo: 'no hay precargador en esta página' });
  }
  const ahora = Date.now();
  // Sin tocar el resultado: el anterior sigue siendo la última medida válida y pisarlo con un
  // «no se pudo» convertiría el límite de frecuencia en un fallo que no ha ocurrido.
  if (ahora - precargaUltimoIntento < PRECARGA_MIN_ENTRE_INTENTOS_MS) return null;
  precargaUltimoIntento = ahora;
  try {
    // Los tres valores —precargué N, no había nada, no supe mirar— llegan enteros a quien pinta:
    // colapsarlos aquí destruiría la distinción que el productor se molestó en hacer.
    return anotarPrecarga(await window.precargarAlbaranes());
  } catch (_e) {
    // Ni siquiera un fallo inesperado del precargador puede impedir que la app arranque.
    return anotarPrecarga({ estado: 'NO_SE_PUDO', n: 0, motivo: 'el precargador falló' });
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') precargarSiTocaAhora();
});

document.addEventListener('DOMContentLoaded', () => {
  initApp(); startVersionWatch(); precargarSiTocaAhora();
});

// ════════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-1338 · LA BARRA SEGÚN EL ROL. Dos funciones a nivel superior y sin estado: reciben el
// documento y el rol, para que el banco de vistas las ejecute sobre el `index.html` de verdad.
//
// La declaración es UNA y vive en la entrada: `data-rol="admin"` en su `<button class="nav-item">`.
// Aquí no hay ningún nombre de vista. Quien no es admin —el técnico, o un rol que aún no existe—
// cae del lado restringido (misma dirección que `seesAllJobs` en `roleCapabilities.ts`).
// ════════════════════════════════════════════════════════════════════════════════════════════

/**
 * Quita de la barra lo que no es de este rol, y con ello el rótulo de la sección que se quede
 * sin ninguna entrada debajo: un «CUENTA» encima de nada es un título de una lista vacía.
 */
function aplicarRolALaBarra(documento, rol) {
  if (rol === 'admin') return;
  const nav = documento.querySelector('.sidebar-nav');
  if (!nav) return;
  let rotulo = null;
  let visibles = 0;
  const cerrarSeccion = () => { if (rotulo && visibles === 0) rotulo.style.display = 'none'; };
  Array.from(nav.children).forEach((el) => {
    if (el.classList.contains('nav-section-label')) { cerrarSeccion(); rotulo = el; visibles = 0; return; }
    if (!el.classList.contains('nav-item')) return;
    if (el.dataset.rol === 'admin') el.style.display = 'none';
    else visibles += 1;
  });
  cerrarSeccion();
}

// ══ S4 · SCRUM-1700 (T7 de SCRUM-1686) · «PARTES POR VALORAR · {n}» EN EL MENÚ ═══════════════
// Texto FIRMADO: N2 de la tanda N1-N13 (SCRUM-1686, c.21470) — «Partes por valorar · 2», el
// número es el de partes firmados esperando precio. La oficina ve cuánto le espera sin abrir nada.
//
// FALLA HACIA EL RÓTULO A SECAS: cero, una respuesta con otra forma o un fallo de red dejan
// «Partes por valorar», nunca un número viejo ni uno inventado. Y sólo lo pide el admin: la ruta
// es `requireRole('admin')` y la entrada ya está oculta al operario (`data-rol="admin"`).
// A nivel superior, como `aplicarRolALaBarra`, para que el banco la EJECUTE (`tests/scrum1700-…`).
function rotuloDePartesPorValorar(n) {
  return Number.isInteger(n) && n > 0 ? 'Partes por valorar · ' + n : 'Partes por valorar';
}

async function contarPartesPorValorar(documento, pedir, rol) {
  if (rol !== 'admin') return null;
  const etiqueta = documento.getElementById('nav-partes-oficina-label');
  if (!etiqueta) return null;
  let n = null;
  try {
    const r = await pedir('/admin/partes/oficina/pendientes');
    n = r && Array.isArray(r.pendientes) ? r.pendientes.length : null;
  } catch (_e) {
    n = null;
  }
  etiqueta.textContent = rotuloDePartesPorValorar(n);
  return n;
}

/**
 * SCRUM-1701 · D3 (firmada por el fundador en SCRUM-1686 c.21461): «¿esconder del menú del piloto
 * Facturas/Cobros/Libro/Recibidas mientras el interruptor esté en OFF?» → «Sí, esconder».
 *
 * Quita de la barra las entradas que declaran `data-oculta-en-modo` igual al modo que mandó el
 * servidor (`window.appModoEmision`, sin recalcularlo: es el mismo veredicto que leen Planes, el
 * tutorial y Ajustes). Con OFF el modo es `'receipt'`, y por la regla 24 ni factura ni cobro.
 *
 * `null` (no se sabe) NO esconde nada: aquí no se adivina el modo de nadie, y con él la barra queda
 * como estaba antes de este ticket. Ocultar es UX; lo que no se puede hacer lo cierra el servidor.
 *
 * Cierra el rótulo de la sección que se quede sin NINGUNA entrada a la vista, contando lo que
 * hayan quitado los dos filtros (rol y modo), no sólo éste.
 */
function aplicarModoALaBarra(documento, modo) {
  if (!modo) return;
  const nav = documento.querySelector('.sidebar-nav');
  if (!nav) return;
  let rotulo = null;
  let visibles = 0;
  const cerrarSeccion = () => { if (rotulo && visibles === 0) rotulo.style.display = 'none'; };
  Array.from(nav.children).forEach((el) => {
    if (el.classList.contains('nav-section-label')) { cerrarSeccion(); rotulo = el; visibles = 0; return; }
    if (!el.classList.contains('nav-item')) return;
    if (el.dataset.ocultaEnModo === modo) el.style.display = 'none';
    else if (el.style.display !== 'none') visibles += 1;
  });
  cerrarSeccion();
}

// SCRUM-2198 · «Mantenimientos» es del administrador y sólo con `MAINTENANCE_ENABLED` encendido en esa empresa. La
// entrada nace escondida en `index.html`; si el servidor no manda `maintenanceEnabled`, se queda así.
let mantenimientosEncendidos = false;
function aplicarMantenimientosALaBarra(documento, me) {
  mantenimientosEncendidos = me.maintenanceEnabled === true && (me.userRole || 'admin') === 'admin';
  const entrada = documento.getElementById('nav-mantenimientos');
  if (entrada) entrada.hidden = !mantenimientosEncendidos;
}

/** ¿Esta vista tiene entrada en la barra y esa entrada es sólo del admin? Sin entrada, no veta. */
function vistaVedadaPorRol(documento, rol, view) {
  if (rol === 'admin') return false;
  const entrada = documento.querySelector('.nav-item[data-view="' + view + '"]');
  return !!entrada && entrada.dataset.rol === 'admin';
}
