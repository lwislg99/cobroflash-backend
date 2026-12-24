// public/dashboard/js/homeView.js

/**
 * SCRUM-1686 H4 · «Para hoy» en el Inicio del operario. Firmas del fundador, SCRUM-1686:
 * c.21549 (el primer bloque es su trabajo de hoy) y c.21551 («Para hoy» · «N trabajos»/«1 trabajo»
 * · «Nada para hoy.», «mismo significado, misma palabra en las dos pantallas»).
 *
 * «Mismo significado» se cumple LLAMANDO a la cifra de la lista de Trabajos (`pintarCifrasDeLaLista`,
 * jobsView.js, de S4), no copiándola: cuenta lo mismo —en curso + agendado hoy— y dice lo mismo.
 * De esa zona sólo se queda «Para hoy»: «Por cobrar» es dinero, no su trabajo de hoy, y se QUITA.
 * `GET /admin/jobs` ya viene recortada a lo suyo (SCRUM-1706).
 *
 * 🔴 Si la lista no llega, NO se pinta nada: «Nada para hoy.» sobre una carga caída afirmaría que
 * no tiene trabajo. El fallo no tiene texto firmado, así que el bloque se queda vacío (no ocupa).
 */
async function pintarTrabajoDeHoy(zona) {
  trabajosSinCerrarDelInicio = undefined; // SCRUM-2026: lo que dijo la visita anterior ya no vale
  if (!zona || typeof pintarCifrasDeLaLista !== 'function') return;
  let jobs;
  try {
    jobs = await apiRequest('/admin/jobs');
  } catch {
    return;
  }
  if (!Array.isArray(jobs)) return;
  pintarCifrasDeLaLista(zona, jobs);
  zona.querySelectorAll('.jobs-cifra-dinero').forEach((cifra) => cifra.remove());
  trabajosSinCerrarDelInicio = contarTrabajosSinCerrar(jobs);
  pintarPrecargaEnHome();
}

/**
 * SCRUM-2026 · LA FRANJA DE LA PRECARGA SÓLO AFIRMA LO QUE ALGUIEN HA MEDIDO.
 *
 * El texto firmado de SCRUM-357 dice dos cosas: «No hay nada que llevarte» y «no tienes trabajos
 * abiertos ni agendados». La primera la mide la precarga (cero albaranes por firmar). La segunda NO:
 * `GET /admin/precarga` cuenta ALBARANES emitidos de los trabajos de hoy, de mañana o tocados en los
 * últimos 7 días, no trabajos. Medido en yaqu.app el 21-dic con la cuenta 46: precarga vacía y 18
 * trabajos sin cerrar, y la franja salía encima de «Para hoy · 1 trabajo».
 *
 * Quien sí sabe si hay trabajos sin cerrar es la lista que este mismo Inicio pide para «Para hoy».
 * Aquí se guarda lo que dijo: un número si llegó entera, y `undefined` si no se sabe (no ha llegado,
 * ha fallado o viene cortada en su tope). «Sin cerrar» es lo mismo que usa la precarga
 * (`ESTADO_CERRADO` negado, precarga.service.ts): un estado nuevo cuenta como abierto, y así nunca se
 * afirma de más.
 */
let trabajosSinCerrarDelInicio;

/** `GET /admin/jobs` corta en 200 filas (`take: 200`, jobs.routes.ts). */
const TOPE_DE_LA_LISTA_DE_TRABAJOS = 200;

function contarTrabajosSinCerrar(jobs) {
  if (!Array.isArray(jobs)) return undefined;
  const n = jobs.filter((j) => (j && j.status) !== 'cerrado').length;
  // 200 cerrados no dicen nada del 201: una lista cortada sin ninguno abierto no prueba que no los haya.
  if (n === 0 && jobs.length >= TOPE_DE_LA_LISTA_DE_TRABAJOS) return undefined;
  return n;
}

// SCRUM-1762c · donde el Inicio decía «Cotizaciones», el MISMO literal que el menú: `appLocale.quotePlural`
// («Presupuestos» en España; app.js lo pone en `#nav-quotes-label`). Firmado por c.21978.
function ponerAntesDeLaConfiguracion(container, nodo) {
  const ranura = document.getElementById('home-configuracion');
  if (ranura && ranura.parentNode) ranura.parentNode.insertBefore(nodo, ranura);
  else container.appendChild(nodo);
}

function pluralDelPresupuesto() {
  return (window.appLocale && window.appLocale.quotePlural) || 'Presupuestos';
}

async function renderHomeView(container) {
  const qLabel = (window.appLocale && window.appLocale.quoteNew) || 'Nueva cotización';
  const firstName = String(window.appUserName || '').trim().split(/\s+/)[0] || '';
  const hour = new Date().getHours();
  const greet = hour < 6 ? 'Buenas noches' : hour < 13 ? 'Buenos días' : hour < 20 ? 'Buenas tardes' : 'Buenas noches';
  // SCRUM-1317 / SCRUM-1390y: se decide ANTES de pintar, porque de esto cuelgan la ruta que se pide
  // y el rótulo del bloque de actividad. Rótulo y ruta salen de la MISMA pregunta: así el título
  // nunca promete otra cosa que lo que la ruta trae (c.20438, punto 4).
  const veNegocio = window.appUserRole === 'admin';
  container.innerHTML = `
    <div>
      <!-- Saludo (foco + calidez) + A6.7 Personalizar -->
      <header class="home-greeting" style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
        <div>
          <h2 class="home-greeting-titulo">${greet}${firstName ? ', ' + esc(firstName) : ''}</h2>
          <p>${veNegocio ? 'Esto es lo que pasa hoy en tu negocio.' : 'Esto es lo que tienes hoy.'}</p>
        </div>
        ${window.appUserRole === 'admin' ? '<button class="btn-ghost btn-sm con-icono con-icono--ajustes" id="btn-home-prefs" title="Elige qué bloques ves en tu Home">Personalizar</button>' : ''}
      </header>

      <!-- SCRUM-356 (H2) · Firmas que aún no están a salvo.
           Va ANTES del héroe y SIN atributo data-home-block a propósito: el héroe habla del dinero que
           te deben, esto de un albarán que puedes perder, y no es un bloque que se pueda quitar
           desde «Personalizar». Un aviso de riesgo ocultable no es un aviso.
           Se rellena aparte para no retrasar el resto de la home, y cuando no hay nada pendiente
           no ocupa ni una línea. -->
      <div id="home-firmas-pendientes"></div>

      <!-- SCRUM-469 (H5 mide → H2 pinta) · Firmas que el móvil YA se ha llevado.
           Va DESPUÉS del contador de pendientes y no antes, a propósito: cuando hay desalojo el
           contador de arriba dice «no hemos podido comprobar…» o se queda a cero —la cola se fue
           con el almacén—, así que el orden de lectura es «lo que creías que tenías» y luego «lo
           que ha pasado con ello». Tampoco lleva atributo data-home-block: un aviso de pérdida
           que se puede quitar desde «Personalizar» no es un aviso.
           (Sin comillas invertidas aquí dentro: esto vive en un template literal y cerrarían la
           cadena, que es el defecto que dejó la home EN BLANCO y documenta SCRUM-356.)
           Cuando no se ha perdido nada no ocupa ni una línea. -->
      <div id="home-desalojo"></div>

      <!-- SCRUM-357 (H1 · cierre) · QUÉ LLEVAS ENCIMA para el sótano.
           Va DETRÁS de los dos de arriba a propósito: aquéllos hablan de trabajo que puedes
           PERDER y éste de trabajo que puedes HACER, y una pérdida se lee antes que una
           capacidad. Tampoco lleva data-home-block — que el pro pueda ocultar desde
           «Personalizar» el único sitio donde se le dice que baja con las manos vacías sería
           devolverle el fallo mudo que este ticket cierra.
           A diferencia de sus dos vecinos, este aviso SÍ habla cuando todo va bien: «no hay nada
           que llevarte» es información que el profesional necesita ANTES de bajar, no ruido.
           Lo único que no pinta es el hueco en que la medida aún no ha llegado. -->
      <div id="home-precarga"></div>

      <!-- SCRUM-1075 · «Tu resumen del trimestre ya está listo».
           Va DESPUÉS de los tres avisos de riesgo (firmas/desalojo/precarga) y ANTES del héroe: no
           hay dinero en juego, así que no compite con ellos, pero sigue siendo lo primero que se lee.
           Sin data-home-block a propósito: se descarta con su propio botón (por usuario y por
           trimestre, SCRUM-1075 punto 5) y ese descarte no debe mezclarse con «Personalizar», que
           es un ajuste de qué bloques ver, no un acuse de que ya se ha leído éste. -->
      <div id="home-resumen-trimestre"></div>

      <!-- SCRUM-1686 H4 · EL TRABAJO DE HOY DEL OPERARIO (firma del fundador c.21549: «el primer
           bloque pasa a ser su trabajo de hoy»). Va DESPUÉS de los avisos de riesgo, que se leen antes
           que una capacidad (SCRUM-357), y ANTES del héroe y de las acciones rápidas. Sólo lo pinta
           quien no es admin; vacío no ocupa nada (.jobs-cifras:empty). Sin data-home-block:
           «Personalizar» es del admin. -->
      <div id="home-hoy" class="jobs-cifras"></div>

      <!-- Número héroe: lo que te deben (foco principal) -->
      <div id="home-hero" data-home-block="hero"></div>

      <!-- Acciones rápidas (FRONT1-1) -->
      <div data-home-block="quick">
        <div class="home-section-label">Acciones rápidas</div>
        <div class="home-quick-actions">
          <button class="home-action home-cta" id="btn-quick-quote">
            <span class="home-action-ico con-icono con-icono--presupuesto" aria-hidden="true"></span>
            <span><span class="home-action-title">${qLabel}</span><span class="home-action-sub">en 30 segundos · tecla <kbd>N</kbd></span></span>
          </button>
          <button class="home-action" id="btn-add-customer">
            <span class="home-action-ico con-icono con-icono--clientes" aria-hidden="true"></span>
            <span><span class="home-action-title">Añadir cliente</span><span class="home-action-sub">guárdalo una vez</span></span>
          </button>
          <button class="home-action" id="btn-view-pending">
            <span class="home-action-ico con-icono con-icono--factura" aria-hidden="true"></span>
            <span><span class="home-action-title">Pendientes de cobro</span><span class="home-action-sub">facturas abiertas</span></span>
          </button>
        </div>
      </div>

      <div data-home-block="kpis">
        <div class="home-section-label">Resumen</div>
        <div class="kpi-grid" id="kpi-grid">
          <div class="kpi-card"><div class="kpi-label skeleton" style="height:14px;width:60%">&nbsp;</div></div>
          <div class="kpi-card"><div class="kpi-label skeleton" style="height:14px;width:60%">&nbsp;</div></div>
          <div class="kpi-card"><div class="kpi-label skeleton" style="height:14px;width:60%">&nbsp;</div></div>
        </div>
      </div>

      <!-- Resumen de la semana (sparkline + tendencias) -->
      <div id="week-summary" data-home-block="week"></div>

      <div data-home-block="activity">
        <div style="font-size:13px;font-weight:600;color:#6b756f;margin:8px 0 8px;text-transform:uppercase;letter-spacing:.04em">
          ${veNegocio ? 'Actividad reciente' : 'Tus presupuestos recientes'}
        </div>
        <div class="activity-feed" id="activity-feed">
          <div class="activity-item"><div style="display:flex;align-items:center;gap:10px;width:100%"><span class="skeleton" style="width:32px;height:32px;border-radius:50%"></span><span class="skeleton" style="height:12px;width:40%"></span></div></div>
          <div class="activity-item"><div style="display:flex;align-items:center;gap:10px;width:100%"><span class="skeleton" style="width:32px;height:32px;border-radius:50%"></span><span class="skeleton" style="height:12px;width:55%"></span></div></div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;margin-top:24px" id="top-grids" data-home-block="tops">
        <div class="top-widget-card">
          <div class="top-widget-title">Top clientes</div>
          <div id="top-customers"><div style="color:var(--neutral-500);font-size:13px">Sin datos aún</div></div>
        </div>
        <div class="top-widget-card">
          <div class="top-widget-title">Top servicios</div>
          <div id="top-services"><div style="color:var(--neutral-500);font-size:13px">Sin datos aún</div></div>
        </div>
      </div>

      <!-- SCRUM-1762c · «Completa tu configuración» va AL FINAL del Inicio: la pinta renderSetupChecklist. -->
      <div id="home-configuracion"></div>
    </div>
  `;

  document.getElementById("btn-quick-quote").addEventListener("click", openQuickQuoteModal);
  document.getElementById("btn-add-customer").addEventListener("click", () => window.renderAppView && renderAppView('customers'));
  // SCRUM-1701 (b) · decisión del orquestador, por coherencia con D3 (firmada en SCRUM-1686
  // c.21461), reversible: la acción rápida «Pendientes de cobro» lleva a Facturas, y con `receipt`
  // D3 saca Facturas de la barra. Un atajo a una sección escondida es un callejón roto, así que
  // lee el MISMO interruptor (`window.appModoEmision`, sin recalcularlo) y no se pinta. No hay
  // texto nuevo: sólo se quita uno. `null` (no se sabe) no esconde nada, igual que la barra.
  // Se QUITA tras pintar, no con un ternario: el literal no se mueve para el censo de SCRUM-601.
  // Va AQUÍ y no bajo `veNegocio`, donde partía el ancla de la mutación de 1390y (scrum836, #3077).
  if (window.appModoEmision === 'receipt') document.getElementById("btn-view-pending").remove();
  pintarAvisoSiiSinEmision(container);
  document.getElementById("btn-view-pending")?.addEventListener("click", () => window.renderAppView && renderAppView('invoices'));
  document.getElementById("btn-home-prefs")?.addEventListener("click", openHomePrefsPanel);

  // SCRUM-1317 · EL INICIO DEL OPERARIO. Las cifras del negocio (lo que se debe, lo cobrado,
  // gastos, beneficio, la semana, los tops) son del admin: su ruta `/admin/metrics/home` exige
  // admin, y al operario esos bloques se le QUITAN del DOM — no se le dejan cargando ni vacíos.
  // Se queda con lo que es de su trabajo: el saludo, los tres avisos de riesgo, las acciones
  // rápidas, «Te esperan en WhatsApp» y la actividad reciente, que pide a SU ruta.
  // `#home-hero` no se quita: vacío no ocupa nada y es el ancla de la tarjeta de WhatsApp.
  if (!veNegocio) {
    container.querySelectorAll('[data-home-block="kpis"],[data-home-block="week"],[data-home-block="tops"]')
      .forEach((bloque) => bloque.remove());
    pintarTrabajoDeHoy(document.getElementById('home-hoy'));
  } else {
    // SCRUM-1762c · «Para hoy» ARRIBA también en el Inicio del admin: la MISMA franja de la Lista
    // (`pintarCifrasDeLaLista`), sin texto nuevo. Antes se quitaba (SCRUM-1686 H4).
    pintarTrabajoDeHoy(document.getElementById('home-hoy'));
  }

  // A6.7: aplicar preferencias cacheadas al instante (sin flash en re-renders)
  if (window.appHomePrefs) applyHomePrefs(window.appHomePrefs);

  try {
    const [data, merchant] = await Promise.all([
      apiRequest(veNegocio ? "/admin/metrics/home" : "/admin/metrics/inicio"),
      apiRequest("/admin/merchant").catch(() => null),
    ]);
    if (veNegocio) {
      renderHero(data);
      renderKpis(data);
      renderWeekSummary(data);
    }
    renderActivity(data.recentActivity, veNegocio, () => renderHomeView(container));
    if (veNegocio) {
      renderTopCustomers(data.topCustomers || []);
      renderTopServices(data.topServices || []);
    }

    // Setup checklist para usuarios nuevos
    if (merchant) renderSetupChecklist(merchant, data);

    // A8.3: handoffs del bot pendientes — un cliente ESPERA que le escribas
    renderBotHandoffs();

    // SCRUM-1075: aviso de fin de trimestre. Sin `await` a propósito, igual que los handoffs de
    // arriba: sus tres peticiones no pueden retrasar el resto de la home.
    pintarResumenTrimestreEnHome();

    // A6.7: preferencias de bloques desde BD (null = todo visible)
    if (merchant && merchant.homePrefs !== undefined) {
      window.appHomePrefs = merchant.homePrefs || {};
      applyHomePrefs(window.appHomePrefs);
    }

    // Badges del sidebar (FRONT1-2)
    updateSidebarBadges(data);

    // Rendimiento del equipo (ANA-3) — solo admin con técnicos
    renderTeamPerformance(container);
  } catch (err) {
    // SCRUM-1317: el operario no tiene `kpi-grid`; su error va donde iba a ir su contenido.
    const af = document.getElementById("activity-feed");
    const kpis = document.getElementById("kpi-grid");
    if (kpis && af) af.innerHTML = "";   // detener los skeletons que quedaban cargando
    uiErrorState(
      kpis || af,
      textoDeMetricasSinCargar(err),
      () => renderHomeView(container)
    );
  }

  // SCRUM-356 (H2) · FUERA del try/catch a propósito: si las métricas fallan —que es justo cuando
  // quedan firmas sin subir— este aviso es lo único que no puede desaparecer.
  pintarFirmasPendientesEnHome();

  // SCRUM-469 · Y por el mismo motivo, el de desalojo. Si además la home se monta ANTES de que la
  // medida de `resistenciaAlArrancar` esté lista, aquí no se pinta nada y la repinta `app.js`
  // cuando llega: los dos órdenes acaban con el aviso en pantalla, que es la única propiedad que
  // importa.
  pintarDesalojoEnHome();

  // SCRUM-357 · Y el de qué llevas encima, fuera del `try` por el mismo motivo que los dos de
  // arriba: el escenario en el que hace falta saber qué llevas al sótano es exactamente aquel en
  // el que la red va mal y las métricas de la home se han caído por el `catch`.
  pintarPrecargaEnHome();
}

/**
 * SCRUM-356 (H2) · El aviso de firmas pendientes en la home.
 *
 * 🔴 VA FUERA DEL `try` DE LAS MÉTRICAS, y se llama también cuando ésas fallan: si la red está mal
 * —que es justo cuando quedan firmas sin subir— el `catch` de arriba se lleva la home entera, y
 * este aviso es lo ÚNICO que no puede desaparecer en ese momento. Perderlo ahí sería quitar el
 * salvavidas cuando el barco se hunde.
 *
 * No lanza nunca: `pendientesDeSubir` ya traduce cualquier fallo a «no hemos podido comprobar»,
 * que es un texto DISTINTO de «no queda nada» y ésa es toda la gracia.
 */
async function pintarFirmasPendientesEnHome() {
  const caja = document.getElementById('home-firmas-pendientes');
  if (!caja || typeof window.pendientesDeSubir !== 'function') return;
  caja.innerHTML = window.pintarPendientesDeSubir(await window.pendientesDeSubir());
}
window.pintarFirmasPendientesEnHome = pintarFirmasPendientesEnHome;

/**
 * SCRUM-469 (H5 → H2) · El aviso de desalojo en la home.
 *
 * 🔴 VA FUERA DEL `try` DE LAS MÉTRICAS, igual que el de firmas pendientes y por una razón aún
 * más fuerte: el desalojo se lleva el almacén entero, así que el escenario en el que este aviso
 * hace falta es exactamente aquel en el que el resto de la home puede estar fallando.
 *
 * ⚠️ SIN ARGUMENTO USA LA ÚLTIMA MEDIDA CONOCIDA, y si todavía no hay ninguna pinta cadena vacía
 * — no un aviso. La medida llega sin `await` desde `app.js` (no puede bloquear el arranque), así
 * que la home puede montarse antes; cuando llegue, `app.js` vuelve a llamar aquí. Inventar un
 * aviso mientras no se sabe sería justo la acusación falsa que `pintarDesalojo` evita.
 *
 * No lanza nunca: sin caja o sin `pintarDesalojo` no hace nada, y `pintarDesalojo` es puro.
 */
function pintarDesalojoEnHome(medida) {
  const caja = document.getElementById('home-desalojo');
  if (!caja || typeof window.pintarDesalojo !== 'function') return;
  caja.innerHTML = window.pintarDesalojo(
    medida !== undefined ? medida : window.resistenciaUltimoResultado,
  );
}
window.pintarDesalojoEnHome = pintarDesalojoEnHome;

/**
 * SCRUM-357 (H1 · cierre) · El aviso de qué llevas encima, en la home.
 *
 * Mismo reparto que el de desalojo, y por las mismas razones: sin argumento usa la última medida
 * conocida, y si todavía no hay ninguna `pintarPrecarga` devuelve cadena vacía — no un aviso. La
 * precarga sale sin `await` desde `app.js` (no puede bloquear el arranque), así que los dos
 * órdenes son posibles: si la home se monta antes, la pinta `app.js` al terminar; si la medida ya
 * estaba, la pinta esta llamada. Lo único que importa es que acabe en pantalla por los dos.
 *
 * No lanza nunca: sin caja o sin `pintarPrecarga` no hace nada, y `pintarPrecarga` es puro.
 *
 * 🔴 SCRUM-2026 · «NO HAY NADA QUE LLEVARTE» SÓLO SE PINTA CUANDO SU SEGUNDA MITAD ES CIERTA: la
 * lista de trabajos de este Inicio llegó y no trae ninguno sin cerrar. Con alguno abierto, o sin
 * saberlo, la franja no afirma nada (sin texto nuevo). «Llevas N» y «No hemos podido» no pasan por
 * aquí: los dos dicen sólo lo que la precarga mide. Cuando llega la lista, `pintarTrabajoDeHoy` repinta.
 */
function pintarPrecargaEnHome(resultado) {
  const caja = document.getElementById('home-precarga');
  if (!caja || typeof window.pintarPrecarga !== 'function') return;
  const medida = resultado !== undefined ? resultado : window.precargaUltimoResultado;
  const nada = window.NADA_QUE_PRECARGAR || 'NADA_QUE_PRECARGAR';
  if (medida && medida.estado === nada && trabajosSinCerrarDelInicio !== 0) {
    caja.innerHTML = '';
    return;
  }
  caja.innerHTML = window.pintarPrecarga(medida);
}
window.pintarPrecargaEnHome = pintarPrecargaEnHome;

function setNavBadge(id, count, max99 = true) {
  const badge = document.getElementById(id);
  if (!badge) return;
  if (count > 0) {
    badge.textContent = max99 && count > 99 ? '99+' : String(count);
    badge.style.display = 'inline-block';
  } else {
    badge.style.display = 'none';
  }
}

// Actualiza los contadores del sidebar. Expuesto en window para llamarlo desde app.js.
function updateSidebarBadges(data) {
  if (!data) return;
  setNavBadge('req-badge', data.pendingRequests || 0);
  setNavBadge('nav-quotes-badge', data.quotesAwaiting || 0);
  setNavBadge('nav-invoices-badge', data.pendingCount || 0);
}
window.updateSidebarBadges = updateSidebarBadges;

// Refresca los badges del sidebar sin renderizar el Home (para usar al iniciar la app).
async function refreshSidebarBadges() {
  try {
    // SCRUM-1317: los globos del operario salen de SU ruta; `/admin/metrics/home` exige admin.
    const data = await apiRequest(window.appUserRole === 'admin' ? '/admin/metrics/home' : '/admin/metrics/inicio');
    updateSidebarBadges(data);
  } catch { /* silencioso */ }
}
window.refreshSidebarBadges = refreshSidebarBadges;

// A8.3: tarjeta "Te esperan en WhatsApp" — sesiones del bot en handoff (el bot
// está mudo 24 h y el cliente espera respuesta del pro). Máxima prioridad
// visual: va justo encima del héroe. Si no hay ninguno, no se pinta nada.
async function renderBotHandoffs() {
  let items = [];
  try { items = await apiRequest('/admin/bot/handoffs'); } catch { return; }
  if (!Array.isArray(items) || items.length === 0) return;

  const hero = document.getElementById('home-hero');
  if (!hero || document.getElementById('bot-handoffs-card')) return;

  const CONTEXT_LABEL = {
    quotes: 'estaba viendo sus presupuestos',
    pay: 'estaba mirando sus pagos pendientes',
    request: 'estaba pidiendo un presupuesto',
  };
  const ago = (d) => {
    const mins = Math.max(1, Math.round((Date.now() - new Date(d).getTime()) / 60000));
    if (mins < 60) return `hace ${mins} min`;
    const h = Math.round(mins / 60);
    return `hace ${h} h`;
  };

  const card = document.createElement('div');
  card.id = 'bot-handoffs-card';
  card.style.cssText = 'background:#fffbeb;border:1px solid #fde68a;border-left:4px solid #f59e0b;border-radius:14px;padding:14px 16px;margin-bottom:16px';
  card.innerHTML = `
    <div style="font-weight:700;font-size:14px;color:#92400e;margin-bottom:8px">🔔 Te esperan en WhatsApp</div>
    <div style="display:flex;flex-direction:column;gap:8px">
      ${items.map((h) => `
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:13.5px;color:var(--ink)">
          <span style="flex:1;min-width:0"><strong>${esc(h.name || '+' + h.phone)}</strong>
            <span style="color:var(--muted)"> · ${ago(h.since)} · ${CONTEXT_LABEL[h.context] || 'estaba en el menú'}</span></span>
          <a class="btn-primary btn-sm" style="text-decoration:none;flex-shrink:0" target="_blank" rel="noopener"
             href="https://wa.me/${esc(h.phone)}">Responder →</a>
        </div>`).join('')}
    </div>
    <div style="font-size:12px;color:#92400e;margin-top:8px">El asistente está en silencio con ellos hasta que les escribas (24 h).</div>
  `;
  hero.parentNode.insertBefore(card, hero);
}

/**
 * SCRUM-1075 · «Tu resumen del trimestre ya está listo» — el HÁBITO de la competencia
 * (Contasimple/Holded avisan del ciclo fiscal), sin su AFIRMACIÓN (ninguna fecha de presentación:
 * regla 7). Solo enlaza al «Resumen del trimestre» de SCRUM-1049; no calcula nada nuevo.
 *
 * Trimestre NATURAL en hora de Madrid, calculado con `Intl` — nunca con `getMonth()` en la hora
 * del navegador, que en un cliente fuera de España daría el trimestre equivocado justo el día que
 * cambia.
 */
function trimestreAnteriorMadrid(fecha) {
  const f = fecha || new Date();
  const mes = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', month: 'numeric' }).format(f));
  const anio = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', year: 'numeric' }).format(f));
  const actual = Math.floor((mes - 1) / 3) + 1;
  return actual === 1 ? { anio: anio - 1, trimestre: 4 } : { anio, trimestre: actual - 1 };
}
window.trimestreAnteriorMadrid = trimestreAnteriorMadrid; // testeable sin DOM ni red

/**
 * El descarte es por MERCHANT + USUARIO + TRIMESTRE (aceptación #5): dos usuarios del mismo
 * comerciante lo descartan cada uno por su lado. `localStorage` basta — es una conveniencia de
 * ESTE navegador, no un acuse que otro dispositivo del mismo usuario necesite ver (medido antes de
 * pedir columna nueva, como pide el ticket).
 */
function claveDescarteResumenTrimestre(anio, trimestre) {
  return `yaqu_resumen_t_${window.appMerchantId}_${window.appTeamMemberId || 'owner'}_${anio}T${trimestre}`;
}
window.claveDescarteResumenTrimestre = claveDescarteResumenTrimestre; // testeable sin repetir la fórmula

async function pintarResumenTrimestreEnHome() {
  const caja = document.getElementById('home-resumen-trimestre');
  if (!caja) return;
  caja.innerHTML = '';
  // SCRUM-1317: `/admin/reports/*` exige admin desde SCRUM-55; el operario no lo pregunta.
  if (window.appUserRole !== 'admin') return;

  const { anio, trimestre } = trimestreAnteriorMadrid();
  const clave = claveDescarteResumenTrimestre(anio, trimestre);
  try {
    if (window.localStorage.getItem(clave) === '1') return;
  } catch { /* privado/bloqueado: se comporta como no descartado */ }

  // SCRUM-1147 · el MISMO resumen que pinta Informes (`/admin/reports/resumen-trimestre`), más
  // `/pl` para los meses — solo la pregunta «¿hay algo que enseñar?» antes de afirmar que hay un
  // resumen. `invoiceCount` es el `miradas` del libro de expedidas (el que daba `/vat`) y
  // `expenseCount` son los gastos del periodo (el `miradas` que daba `recibidas.json`).
  let resumen, pl;
  try {
    [resumen, pl] = await Promise.all([
      apiRequest(`/admin/reports/resumen-trimestre?year=${anio}&quarter=${trimestre}`),
      apiRequest(`/admin/reports/pl?year=${anio}`),
    ]);
  } catch { return; } // sin poder comprobar que hay algo, no se afirma que lo hay

  const monthsQ = (pl.months || []).slice((trimestre - 1) * 3, (trimestre - 1) * 3 + 3);
  const sinDatos = (resumen.invoiceCount || 0) === 0 && (resumen.expenseCount || 0) === 0
    && monthsQ.every((m) => (m.revenue || 0) === 0 && (m.expenses || 0) === 0);
  if (sinDatos) return; // aceptación #4: sin documentos ni gastos, no hay aviso

  // ✅ Texto FIRMADO por el fundador (regla 39; SCRUM-1075, comentario de firma 25-sep-2026).
  // `aria-label="Cerrar"` no es texto nuevo: es el literal que ya usan invoiceDetailView/modalHeader.
  caja.innerHTML = `
    <div class="alert info" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px">
      <div>
        <strong>Tu resumen del trimestre ya está listo</strong>
        <div style="font-size:12.5px;margin-top:2px">Con los números del trimestre pasado, para llevárselo a tu asesor.</div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-shrink:0">
        <button class="btn-primary btn-sm" id="btn-ver-resumen-trimestre">Ver resumen</button>
        <button class="btn-ghost btn-sm" id="btn-cerrar-resumen-trimestre" aria-label="Cerrar">✕</button>
      </div>
    </div>
  `;
  document.getElementById('btn-ver-resumen-trimestre')
    .addEventListener('click', () => window.renderAppView && renderAppView('reports'));
  document.getElementById('btn-cerrar-resumen-trimestre').addEventListener('click', () => {
    try { window.localStorage.setItem(clave, '1'); } catch { /* sin storage: reaparece, no rompe nada */ }
    caja.innerHTML = '';
  });
}
window.pintarResumenTrimestreEnHome = pintarResumenTrimestreEnHome;

// SCRUM-1717 (S2) · POR QUÉ NO EMITES, CUANDO ES POR EL SII (SCRUM-1585 / SCRUM-1713).
// Con el flag fiscal puesto y el SII en «Sí» o «No consta», el modo es `receipt` —igual que con el
// flag apagado— y el panel escondía Facturas y Cobros sin decir por qué. El motivo lo manda el
// servidor (`/admin/me` → `motivoSinEmision`, guardado en `window.appMotivoSinEmision`) y aquí NO se
// recalcula: con `null` no se pinta nada, que es exactamente el Inicio de hoy.
//
// ✅ Los DOS literales, byte a byte, están FIRMADOS: por J1 en SCRUM-1585 c.20539 y por el fundador
// (Luis) en SCRUM-1717 c.21705, que cubre también la colocación en Inicio. El «›» es U+203A, el mismo
// que usa el resto del repo para «Configuración › Empresa». Sin botón ni enlace: cualquier texto más
// necesita firma (regla 39; SCRUM-1717, «Textos»).
//
// Solo lo ve el admin: el literal le pide cambiar Configuración › Empresa, y el operario no entra en
// Configuración. Se INSERTA cuando hay motivo, en vez de dejar un hueco fijo en la plantilla: así el
// Inicio sin motivo no cambia ni en un nodo (scrum697/698 los cuentan).
const AVISO_SII_SIN_EMISION = {
  sii_declarado: 'Has indicado en Configuración › Empresa que llevas los libros de IVA por el SII. Con esa respuesta, YaQu no emite facturas ni cobra por ti. Si no es así, cámbiala allí.', // APROBADO por el fundador el 12-nov-2026 (SCRUM-1717 comentario 21705)
  sii_no_consta: 'Para emitir facturas, contesta en Configuración › Empresa si llevas los libros de IVA por el SII.', // APROBADO por el fundador el 12-nov-2026 (SCRUM-1717 comentario 21705)
};

function pintarAvisoSiiSinEmision(container) {
  if (window.appUserRole !== 'admin') return;
  const texto = AVISO_SII_SIN_EMISION[window.appMotivoSinEmision];
  if (!texto) return;
  const saludo = container.querySelector('.home-greeting');
  if (!saludo) return;
  const aviso = document.createElement('div');
  aviso.id = 'home-aviso-sii';
  aviso.className = 'alert warning';
  aviso.setAttribute('role', 'status');
  aviso.dataset.motivo = window.appMotivoSinEmision;
  aviso.textContent = texto;
  saludo.insertAdjacentElement('afterend', aviso);
}
window.pintarAvisoSiiSinEmision = pintarAvisoSiiSinEmision;

function renderSetupChecklist(merchant, data) {
  // A1.3: la checklist es tarea del admin (logo, datos fiscales → Configuración);
  // un técnico ni la ve (además su perfil reducido no trae taxId/address).
  if (window.appUserRole && window.appUserRole !== 'admin') return;
  // A6.3: los pasos que hacen que la demo/alta se sienta completa — logo,
  // cómo cobras (IBAN/Bizum), WhatsApp, reseñas y el primer presupuesto.
  const steps = [
    { label: 'Añade tu logo',              done: !!merchant.logoUrl,       action: 'settings', hint: 'Aparecerá en tus presupuestos' },
    // SCRUM-519 · mismo veredicto que la tarjeta de Configuración, y por el mismo motivo: era
    // `!!(merchant.iban || merchant.bizumPhone)` y se dejaba fuera `whatsappPhone`, que SÍ vale
    // como móvil de Bizum. Lo decide `viasDeCobro` en el servidor; aquí solo se pinta. Si el
    // campo no llega, el paso queda PENDIENTE — nunca se rehace el criterio a mano.
    // SCRUM-1164 · en `receipt` no hay transferencia ni Bizum por YaQu (regla 24): como PASO promete
    // que YaQu cobrará por él, y se quita (`soloSiCobra`). El campo del IBAN en Ajustes NO se toca:
    // guardarlo le sigue sirviendo para cobrar por su cuenta (orquestador, 28-sep).
    { label: 'Configura cómo cobras',      done: !!(merchant.viasDeCobro && merchant.viasDeCobro.cobroManual), action: 'settings', hint: 'IBAN para transferencia o Bizum', soloSiCobra: true },
    // SCRUM-1164 (#4) · «…o paguen» es falso en `receipt` (nadie paga por YaQu, regla 24): el paso
    // se queda, su nota se calla (`notaSoloSiCobra`, abajo).
    { label: 'Conecta tu WhatsApp',        done: !!merchant.whatsappPhone,  action: 'settings', hint: 'Te avisamos cuando acepten o paguen', notaSoloSiCobra: true },
    // SCRUM-1164 · «tras pagar» no llega nunca en `receipt`, así que la NOTA se calla. El PASO se
    // queda: el enlace también sale en el perfil público del negocio (`publicProfile.service.ts`),
    // que no depende del cobro — medido antes de quitar nada.
    { label: 'Enlace de reseñas de Google', done: !!merchant.googleReviewUrl, action: 'settings', hint: 'Se lo pedimos al cliente tras pagar', notaSoloSiCobra: true },
    { label: 'Completa NIF y dirección',   done: !!(merchant.taxId && merchant.address), action: 'settings', hint: 'Salen en tus PDF' },
    { label: 'Crea tu primer presupuesto', done: data.recentActivity && data.recentActivity.length > 0, action: 'quotes-new', hint: null },
    // ── SCRUM-315 (D4) · el checklist llega hasta donde llega el dinero ──────────────────────
    //
    // Acababa en «crea tu primer presupuesto», que es la mitad del camino: un presupuesto sin
    // firmar no prueba nada y un trabajo sin cobrar no ha terminado. Los tres nuevos conservan lo
    // que este checklist ya hacía mejor que nadie — cada paso dice PARA QUÉ SIRVE (`hint`).
    //
    // ⚠️ `=== true` NO es manía: si el bloque `onboarding` no llega —endpoint viejo, respuesta a
    // medias, fallo del cálculo— cualquier otra forma de escribirlo dejaría el paso en un valor
    // ambiguo. Aquí un dato ausente se pinta como NO HECHO. Un checklist que se marca solo por
    // error le dice al profesional que ya está listo cuando no lo está, y eso es peor que uno que
    // le pide de más.
    { label: 'Carga tus precios', done: data.onboarding?.precios === true, action: 'products',
      hint: 'Para que un presupuesto salga en 30 segundos' },
    { label: 'Que tu cliente firme un presupuesto', done: data.onboarding?.firma === true, action: 'quotes-list',
      hint: 'Es tu prueba si luego dice que no lo pidió' },
    { label: 'Cobra tu primer trabajo', done: data.onboarding?.cobro === true, action: 'invoices', soloSiCobra: true,
      hint: 'Bizum, tarjeta o transferencia, desde el mismo enlace' },
  ];

  // SCRUM-1164 · en `receipt` no se cobra por YaQu (regla 24). `soloSiCobra` quita EL PASO —su
  // rótulo es la afirmación, y «Cobra tu primer trabajo» no se podría cumplir nunca: con él
  // pendiente el checklist no se acababa jamás—; `notaSoloSiCobra` calla sólo la nota (`hint: null`
  // ya es una forma que este checklist pinta). Va FUERA de `steps`, que SCRUM-315 lee y evalúa tal
  // cual. Ocultar no es borrar: en cuanto el modo deja de ser `receipt`, vuelven solos.
  const cobroApagado = window.appModoEmision === 'receipt';
  const pasos = cobroApagado
    ? steps.filter((s) => !s.soloSiCobra).map((s) => (s.notaSoloSiCobra ? { ...s, hint: null } : s))
    : steps;

  const incomplete = pasos.filter(s => !s.done);
  if (incomplete.length === 0) return; // todo completo → no mostrar

  const container = document.querySelector('.kpi-grid');
  if (!container) return;

  const checklist = Object.assign(document.createElement('div'), { className: 'home-checklist' }); // SCRUM-1158c: enganche de su regla de 44 px
  checklist.style.cssText = 'background:linear-gradient(135deg,#f0fdf4,#ecfdf5);border:1px solid #bbf7d0;border-radius:14px;padding:16px 18px;margin-bottom:20px;grid-column:1/-1';
  checklist.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <div>
        <div class="con-icono con-icono--ajustes" style="font-weight:700;font-size:14px;color:#166534">Completa tu configuración</div>
        <div style="font-size:12px;color:#4d7c0f;margin-top:2px">${incomplete.length} paso${incomplete.length!==1?'s':''} restante${incomplete.length!==1?'s':''}</div>
      </div>
      <div style="background:#dcfce7;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700;color:#166534">${pasos.filter(s=>s.done).length}/${pasos.length}</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:6px">
      ${pasos.map(s => `
        <div style="display:flex;align-items:center;gap:10px;font-size:13px;${s.done?'opacity:.5':''}">
          <span style="width:18px;height:18px;border-radius:50%;border:2px solid ${s.done?'#16a34a':'#86efac'};background:${s.done?'#16a34a':'transparent'};display:flex;align-items:center;justify-content:center;flex-shrink:0">
            ${s.done?'<span style="color:#fff;font-size:10px">✓</span>':''}
          </span>
          <span style="flex:1;color:${s.done?'#166534':'#333c37'};${s.done?'text-decoration:line-through':''}">${s.label}${s.hint?` <span style="color:#949b92;font-size:11.5px">· ${s.hint}</span>`:''}
          </span>
          ${!s.done?`<button class="btn-ghost btn-sm" onclick="window.renderAppView&&renderAppView('${s.action}')" style="font-size:11.5px;padding:3px 8px;border:1px solid #86efac;color:#166534">Ir →</button>`:''}
        </div>
      `).join('')}
    </div>
  `;

  // SCRUM-1762c · al FINAL del Inicio (su ranura), no antes del grid de KPIs. La condición de arriba
  // (`.kpi-grid` presente = Inicio del admin) no cambia: al operario no se le pinta, como antes.
  const ranura = document.getElementById('home-configuracion');
  if (ranura) ranura.appendChild(checklist);
  else container.parentNode.insertBefore(checklist, container);
}

function renderHero(data) {
  // A2.6 (Parte E): el héroe es TU DINERO EN JUEGO = pendiente de cobrar (facturas) + aceptado sin facturar
  // (SCRUM-2150; null = dos monedas: no se sabe, y no es un cero) + esperando el sí. Cifra única en Tinta.
  const el = document.getElementById("home-hero");
  if (!el) return;
  const count = data.pendingCount || 0, awaiting = data.quotesAwaiting || 0;
  const pendingAmt = Number(data.pendingAmount || 0);
  const acceptedAmt = Number(data.acceptedUninvoicedAmount || 0);
  const awaitingAmt = Number(data.awaitingAmount || 0);
  const inPlay = pendingAmt + acceptedAmt + awaitingAmt;
  if (data.acceptedUninvoicedAmount === null && inPlay === 0) { el.innerHTML = ""; return; }
  const parts = [];
  if (pendingAmt > 0) parts.push(`${fmtMoney(pendingAmt)} en facturas por cobrar (${count})`);
  if (acceptedAmt > 0) parts.push(`${fmtMoney(acceptedAmt)} aceptado sin facturar`);
  if (awaitingAmt > 0) parts.push(`${fmtMoney(awaitingAmt)} esperando el sí (${awaiting} presupuesto${awaiting !== 1 ? "s" : ""})`);
  if (inPlay > 0) {
    el.innerHTML = `
      <div class="home-hero-card">
        <div>
          <div class="home-hero-label con-icono con-icono--cobro">Tienes en juego</div>
          <div class="home-hero-amount">${fmtMoney(inPlay)}</div>
          <div class="home-hero-sub">${parts.join(" · ")}</div>
        </div>
        ${count > 0
          ? `<button class="btn btn-secondary btn-sm" id="hero-go-invoices">Ver facturas →</button>`
          : `<button class="btn btn-secondary btn-sm" id="hero-go-quotes">Ver presupuestos →</button>`}
      </div>
    `;
  } else {
    // Empty state digno: nada pendiente → invitar a crear el siguiente
    el.innerHTML = `
      <div class="home-hero-card">
        <div>
          <div class="home-hero-label con-icono con-icono--cobro">Dinero en juego</div>
          <div class="home-hero-amount">0,00 €</div>
          <div class="home-hero-sub">Nada pendiente <span class="con-icono con-icono--hecho home-hero-hecho" aria-hidden="true"></span> Crea un presupuesto y pon dinero en juego.</div>
        </div>
        <span class="home-hero-ok">Todo cobrado</span>
      </div>
    `;
  }
  const go = el.querySelector('#hero-go-invoices');
  if (go) go.addEventListener('click', () => window.renderAppView && renderAppView('invoices'));
  const goQ = el.querySelector('#hero-go-quotes');
  if (goQ) goQ.addEventListener('click', () => window.renderAppView && renderAppView('quotes-list'));
}

function renderKpis(data) {
  const grid = document.getElementById("kpi-grid");
  const hasExpenses = data.expensesThisMonth > 0;
  grid.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">${pluralDelPresupuesto()} sin respuesta</div>
      <div class="kpi-value">${data.quotesAwaiting}</div>
      <div class="kpi-sub">esperando decisión</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Cobrado este mes</div>
      <div class="kpi-value">${fmtMoney(data.collectedThisMonth)}</div>
      <div class="kpi-sub">&nbsp;</div>
    </div>
    ${hasExpenses ? `
    <div class="kpi-card">
      <div class="kpi-label">Gastos este mes</div>
      <div class="kpi-value">${fmtMoney(data.expensesThisMonth)}</div>
      <div class="kpi-sub">${data.expensesCount} gasto${data.expensesCount!==1?'s':''} registrado${data.expensesCount!==1?'s':''}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Beneficio neto</div>
      <div class="kpi-value">${fmtMoney(data.profitThisMonth)}</div>
      <div class="kpi-sub">${profitChip(data.profitThisMonth)}ingresos − gastos</div>
    </div>` : ''}
  `;
}

// Estado del beneficio como chip pequeño: el importe va siempre en tinta
// (Regla del Importe) y el color semántico vive en la etiqueta, no en la cifra.
function profitChip(value) {
  const positive = value >= 0;
  const fg = positive ? '#15803d' : '#b91c1c';
  const bg = positive ? 'rgba(22,163,74,.10)' : 'rgba(220,38,38,.10)';
  const label = positive ? 'En positivo' : 'En pérdida';
  return `<span style="display:inline-block;font-size:10.5px;font-weight:700;color:${fg};background:${bg};border-radius:var(--radius-full);padding:1px 7px;margin-right:6px">${label}</span>`;
}

function trendChip(current, prev) {
  if (prev == null) return '';
  const diff = current - prev;
  if (diff === 0) return `<span style="font-size:11px;color:#6b756f">→ igual</span>`;
  const pct = prev > 0 ? Math.round((diff / prev) * 100) : null;
  const up = diff > 0;
  const color = up ? '#16a34a' : '#dc2626';
  const label = pct !== null ? `${Math.abs(pct)}%` : Math.abs(diff);
  return `<span style="font-size:11px;color:${color};font-weight:600">${up ? '▲' : '▼'} ${label}</span>`;
}

function renderWeekSummary(data) {
  const el = document.getElementById("week-summary");
  if (!el) return;
  const w = data.weekly || {};
  const spark = Array.isArray(data.sparkline) ? data.sparkline : [];
  const respText = data.avgResponseHours != null
    ? (data.avgResponseHours < 48 ? `${data.avgResponseHours} h` : `${Math.round(data.avgResponseHours / 24)} d`)
    : '—';

  el.innerHTML = `
    <div class="week-summary-card">
      <div class="week-summary-item">
        <div class="week-summary-label">${pluralDelPresupuesto()} esta semana</div>
        <div class="week-summary-value">${w.quotesThisWeek ?? 0} ${trendChip(w.quotesThisWeek ?? 0, w.quotesLastWeek ?? 0)}</div>
      </div>
      <div class="week-summary-item">
        <div class="week-summary-label">Cobrado esta semana</div>
        <div class="week-summary-value">${fmtMoney(w.collectedThisWeek ?? 0)} ${trendChip(w.collectedThisWeek ?? 0, w.collectedLastWeek ?? 0)}</div>
      </div>
      <div class="week-summary-item">
        <div class="week-summary-label">Respuesta media del cliente</div>
        <div class="week-summary-value">${respText}</div>
      </div>
      <div class="week-summary-item week-summary-spark">
        <div class="week-summary-label">Envíos · últimos 7 días</div>
        ${buildSparkline(spark)}
      </div>
    </div>
  `;
}

function buildSparkline(values) {
  const vals = values.length ? values : [0, 0, 0, 0, 0, 0, 0];
  const max = Math.max(...vals, 1);
  const W = 120, H = 32, n = vals.length;
  const bw = W / n;
  const bars = vals.map((v, i) => {
    const h = Math.max(2, (v / max) * (H - 4));
    const x = i * bw + 1;
    const y = H - h;
    const today = i === n - 1;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${today ? '#16a34a' : '#bbf7d0'}"><title>${v}</title></rect>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="display:block">${bars}</svg>`;
}

// SCRUM-2188 · Los dos motivos por los que Inicio se queda sin métricas. Solo se culpa a la conexión si el móvil no
// tiene red (`fallaDeYaqu`, arranqueSinCobertura.js); con red, quien ha fallado es YaQu.
const TEXTO_METRICAS = Object.freeze({
  sinRed: 'No pudimos cargar tus métricas. Revisa tu conexión.', // APROBADO · SCRUM-2188 comentario 24498
  fallaYaqu: 'No hemos podido cargar tus números. Vuelve a intentarlo en un minuto.', // APROBADO · SCRUM-2188 comentario 24463
});

function textoDeMetricasSinCargar(error) {
  const deYaqu = typeof window.fallaDeYaqu === 'function' && window.fallaDeYaqu(error);
  return deYaqu ? TEXTO_METRICAS.fallaYaqu : TEXTO_METRICAS.sinRed;
}

// SCRUM-1390y · El vacío depende del rol, como el rótulo (firmas: rótulo del Técnico SCRUM-1390
// c.17962, «2-Ok firmo»; vacío del Técnico c.17963, «1-Firmo la 1»; el admin conserva los suyos,
// c.17962 ③). Y una respuesta SIN la lista no es «no tienes presupuestos»: es una respuesta que no
// supimos leer, así que su bloque pinta el estado de error (c.20438, punto 2). Antes, el `|| []` la
// convertía en el cartel de vacío. El error se queda en SU bloque y no se lanza al `catch`: lanzarlo
// se llevaba por delante el resto de la Inicio, «Completa tu configuración» incluida (scrum901/1158c).
function renderActivity(items, veNegocio, reintentar) {
  const feed = document.getElementById("activity-feed");
  if (!Array.isArray(items)) {
    uiErrorState(feed, textoDeMetricasSinCargar(null), reintentar); // ha contestado: no es la conexión
    return;
  }
  if (!items.length) {
    feed.innerHTML = `<div style="color:#6b756f;font-size:13px">${veNegocio ? 'Sin actividad reciente' : 'Todavía no tienes presupuestos. Aquí verás los que hagas tú y los que te asignen.'}</div>`;
    return;
  }
  feed.innerHTML = items.map((item) => {
    // SCRUM-820 · ERA UNA COPIA MÁS DEL MISMO DICCIONARIO, y con CUATRO claves de seis: un
    // presupuesto `expired` o `pending_approval` salía aquí como `● expired` y `● pending_approval`
    // —el identificador interno, crudo, en la portada—. Medido, no supuesto.
    //
    // Ahora lee de la pieza compartida (`quoteStatusMeta`, api.js), la misma que la lista. Ése es
    // el arreglo de fondo: la contradicción entre pantallas no se quita alineando dos mapas, se
    // quita dejando UNO.
    const statusLabel = window.quoteStatusMeta(item.status).label;
    const statusColor = {
      accepted: "#16a34a", rejected: "#dc2626", sent: "#2563eb", draft: "#6b756f",
    }[item.status] || "#6b756f";
    const date = new Date(item.updatedAt).toLocaleDateString("es", { day: "2-digit", month: "short" });
    const initial = (item.customer || '?').trim().charAt(0).toUpperCase() || '?';
    return `
      <div class="activity-item" style="cursor:pointer" role="button" tabindex="0"
        data-quote-id="${item.id}"
        aria-label="Cotización ${item.quoteNumber ?? item.id} de ${esc(item.customer)}, ${statusLabel}, ${fmtMoney(item.total, item.currency)}">
        <div style="display:flex;align-items:center;gap:10px">
          <span style="width:32px;height:32px;border-radius:50%;background:${statusColor}1a;color:${statusColor};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex-shrink:0">${esc(initial)}</span>
          <div>
            <div class="activity-customer">${esc(item.customer)}</div>
            <div class="activity-meta">Cotización #${item.quoteNumber ?? item.id} · ${date}</div>
          </div>
        </div>
        <div style="text-align:right">
          <div class="activity-amount">${fmtMoney(item.total, item.currency)}</div>
          <div style="font-size:12px;color:${statusColor};font-weight:600">● ${statusLabel}</div>
        </div>
      </div>
    `;
  }).join("");

  // Accesible: click + teclado (Enter/Espacio) en cada fila
  feed.querySelectorAll(".activity-item[data-quote-id]").forEach((row) => {
    const go = () => window.renderAppView && renderAppView("quotes-detail", { quoteId: Number(row.dataset.quoteId) });
    row.addEventListener("click", go);
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); }
    });
  });
}

function renderTopCustomers(items) {
  const el = document.getElementById("top-customers");
  if (!el) return;
  if (!items.length) { el.innerHTML = `<div class="empty-state" style="padding:20px"><div class="empty-state-desc">Sin facturas cobradas aún</div></div>`; return; }
  el.innerHTML = items.map((c, i) => `
    <div class="top-row">
      <div>
        <span style="color:var(--neutral-500);font-weight:700;font-size:12px;margin-right:6px">${i+1}</span>
        <span style="font-weight:600;color:var(--neutral-800)">${esc(c.name)}</span>
        <span style="color:var(--neutral-500);font-size:11px;margin-left:5px">${c.invoices}×</span>
      </div>
      <span style="font-weight:700;color:var(--neutral-900)">${fmtMoney(c.total)}</span>
    </div>`).join('');
}

function renderTopServices(items) {
  const el = document.getElementById("top-services");
  if (!el) return;
  if (!items.length) { el.innerHTML = `<div class="empty-state" style="padding:20px"><div class="empty-state-desc">Sin cotizaciones aceptadas aún</div></div>`; return; }
  const max = items[0]?.count || 1;
  el.innerHTML = items.map((s) => `
    <div class="top-row" style="flex-direction:column;align-items:stretch;gap:5px">
      <div style="display:flex;justify-content:space-between">
        <span style="font-weight:600;color:var(--neutral-800);font-size:13px">${esc(s.name)}</span>
        <span style="color:var(--neutral-500);font-size:12px">${s.count}×</span>
      </div>
      <div style="background:var(--neutral-100);border-radius:var(--radius-full);height:4px;overflow:hidden">
        <div style="background:var(--green-500);height:100%;width:${Math.round(s.count/max*100)}%;border-radius:var(--radius-full);transition:width .4s"></div>
      </div>
    </div>`).join('');
}

async function renderTeamPerformance(container) {
  // Sólo para el propietario/admin. El Técnico tiene SU bloque, sin importes y con su ruta (SCRUM-1341, al final).
  if (window.appUserRole && window.appUserRole !== 'admin') return renderTeamActivity(container);

  let data;
  try {
    data = await apiRequest('/admin/metrics/team');
  } catch { return; }
  if (!data || !data.hasTeam || !Array.isArray(data.members)) return;

  const section = document.createElement('div');
  section.style.cssText = 'margin-top:24px';

  const rows = data.members.map((m) => {
    const accColor = m.acceptanceRate >= 50 ? 'var(--green-600)' : m.acceptanceRate >= 25 ? 'var(--neutral-600)' : 'var(--red-600)';
    const best = m.isBest ? '<span style="background:#fef9c3;color:#a16207;font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;margin-left:6px">⭐ Mejor del mes</span>' : '';
    // SCRUM-136 (A20.3): aquí ponía "Técnico" mientras Equipo y Operarios decían "Operario"
    // para el MISMO valor de schema (`tecnico`). Una sola palabra en toda la app.
    const roleLabel = m.role === 'owner' ? 'Propietario' : m.role === 'tecnico' ? 'Operario' : m.role;
    return `
      <tr>
        <td style="font-weight:600">${esc(m.name)}${best}<div style="font-size:11px;color:var(--neutral-500);font-weight:400">${roleLabel}</div></td>
        <td style="text-align:right">${m.sent}</td>
        ${Number(m.sent) > 0
          ? `<td style="text-align:right;color:${accColor};font-weight:600">${m.acceptanceRate}%</td>`
          : '<td class="equipo-tasa-sin-envios">—</td>'}
        <td style="text-align:right;color:var(--green-700);font-weight:600">${fmtMoney(m.collected)}</td>
      </tr>`;
  }).join('');

  // SCRUM-236 · EL PIE DE LA TABLA: lo no atribuible y el total.
  //
  // Antes la columna «Cobrado» no sumaba el total del negocio y la pantalla no lo decía: el
  // profesional sumaba las filas de cabeza, no le cuadraba, y dejaba de fiarse de TODOS los
  // números — incluidos los correctos. Ahora las partes se ven y el total cuadra a la vista.
  //
  // Va en `<tfoot>` a propósito, no como una fila más del `<tbody>`: «Sin asignar» NO es una
  // persona. En el cuerpo heredaría la etiqueta de rol, el porcentaje coloreado y el badge de
  // «Mejor del mes» — un cubo disfrazado de operario es peor que el descarte que veníamos a
  // arreglar. Por eso el backend lo devuelve aparte (`data.sinAsignar`), fuera de `members`.
  //
  // La etiqueta viene del BACKEND (`data.sinAsignar.label` = `ETIQUETA_SIN_ASIGNAR`, aprobado el
  // 29-jul): no se escribe un segundo literal en el front, igual que el servicio no escribe una
  // segunda función de reparto.
  //
  // Las dos celdas del medio llevan «—» y no van vacías: una celda en blanco se lee como «cero»
  // o como un dato que falta; el guion dice «esto no aplica aquí».
  const sinAsignarRow = data.sinAsignar
    ? `<tr>
        <td style="font-weight:600;color:var(--neutral-600)">${esc(data.sinAsignar.label)}<div style="font-size:11px;color:var(--neutral-500);font-weight:400">Cobros sin presupuesto</div></td>
        <td style="text-align:right;color:var(--neutral-400)">—</td>
        <td style="text-align:right;color:var(--neutral-400)">—</td>
        <td style="text-align:right;color:var(--neutral-600);font-weight:600">${fmtMoney(data.sinAsignar.collected)}</td>
      </tr>`
    : '';

  // Microcopy APROBADO por el fundador el 30-jul-2026 (regla 30): «Total cobrado» tal cual, y
  // «Cobros sin presupuesto» — se le quitó «de origen», que era la palabra que lo hacía sonar a
  // informe contable en vez de a algo que un fontanero lee de un vistazo.
  //
  // Son los dos únicos literales de este panel escritos en el front. El tercero, «Sin asignar»,
  // lo sirve el BACKEND (`data.sinAsignar.label` = ETIQUETA_SIN_ASIGNAR) y así se queda: una
  // sola definición para las dos pantallas que responden la misma pregunta.
  const totalRow = (data.totalCollected != null)
    ? `<tr>
        <td style="font-weight:700;color:var(--neutral-900)">Total cobrado</td>
        <td></td><td></td>
        <td style="text-align:right;font-weight:700;color:var(--neutral-900)">${fmtMoney(data.totalCollected)}</td>
      </tr>`
    : '';

  const tfoot = (sinAsignarRow || totalRow)
    ? `<tfoot style="border-top:2px solid var(--neutral-200)">${sinAsignarRow}${totalRow}</tfoot>`
    : '';

  const inactiveAlert = (data.inactive && data.inactive.length)
    ? `<div style="margin-top:12px;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:10px 14px;font-size:13px;color:#9a3412"><span class="con-icono con-icono--aviso">Sin actividad esta semana: <strong>${data.inactive.map(esc).join(', ')}</strong></span></div>`
    : '';

  // SCRUM-136: este panel SE QUEDA — un vistazo en el Inicio es otro trabajo distinto de
  // gestionar el equipo — pero deja de ser un callejón: enlaza al hub, que es donde se
  // añade gente, se cambian roles y se ve el pendiente por miembro.
  section.innerHTML = `
    <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:8px;flex-wrap:wrap">
      <div style="font-size:13px;font-weight:600;color:#6b756f;text-transform:uppercase;letter-spacing:.04em">Rendimiento del equipo · este mes</div>
      <button class="btn-ghost btn-sm" id="home-ver-equipo" type="button">Ver equipo →</button>
    </div>
    <div class="data-card">
      <div class="table-scroll">
        <table class="table" style="min-width:420px">
          <thead><tr>
            <th>Miembro</th>
            <th style="text-align:right">${pluralDelPresupuesto()}</th>
            <th style="text-align:right">Aceptación</th>
            <th style="text-align:right">Cobrado</th>
          </tr></thead>
          <tbody>${rows}</tbody>
          ${tfoot}
        </table>
      </div>
      ${inactiveAlert ? `<div style="padding:0 16px 14px">${inactiveAlert}</div>` : ''}
    </div>
  `;
  ponerAntesDeLaConfiguracion(container, section); // SCRUM-1762c: «Completa tu configuración» queda la última
  section.querySelector('#home-ver-equipo')?.addEventListener('click', () => {
    if (window.renderAppView) window.renderAppView('team');
  });
}

// P-A66-3: delega en el formateador es-ES compartido (api.js) — "6.576,35 €",
// nunca "€6576,35" (símbolo delante era un hack local que rompía la coherencia).
function fmtMoney(amount, currency) {
  return fmtMoneyEs(amount, currency || (window.appLocale && window.appLocale.currency) || "EUR");
}

function esc(str) {
  return String(str ?? "").replace(/[&<>"']/g, (s) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[s]
  );
}

// =====================
// QUICK QUOTE MODAL
// =====================

let qqState = {
  customerId: null,
  customerName: "",
  customerPhone: "",
  products: [],    // [{ concept, qty, price }]
  paymentTerms: "FULL_UPFRONT",
};

function openQuickQuoteModal(prefill) {
  if (document.getElementById("qq-modal-backdrop")) return;

  // Dos modos MUTUAMENTE EXCLUYENTES con su propio estado: al cambiar de modo
  // no se transforman los datos, cada uno se conserva por separado.
  qqState = {
    customerId: null, customerName: "", customerPhone: "",
    mode: "single",                                   // 'single' | 'tiers'
    products: [{ concept: "", qty: 1, price: "" }],   // modo "Un precio"
    tiers: {                                          // modo "3 opciones"
      concept: "",
      levels: [
        { id: "good",   label: "Básico",   price: "", includes: "" },
        { id: "better", label: "Estándar", price: "", includes: "" },
        { id: "best",   label: "Premium",  price: "", includes: "" },
      ],
    },
    paymentTerms: "FULL_UPFRONT",
  };

  const qNew = (window.appLocale && window.appLocale.quoteNew) || 'Nueva cotización';
  // Concordancia de género: "Nuevo presupuesto rápido" / "Nueva cotización rápida"
  const qFast = qNew.trim().toLowerCase().startsWith('nuevo') ? 'rápido' : 'rápida';

  // SCRUM-1164 (#3) · en `receipt` no se genera ninguna factura (regla 24): la nota se calla, no se
  // reescribe. Fuera de la plantilla, como una constante entera, para que el censo de literales
  // (SCRUM-601) la siga leyendo.
  const notaCondiciones = window.appModoEmision === 'receipt'
    ? ''
    : '<p style="font-size:12px;color:var(--neutral-500);margin:6px 0 0">💡 "100% al aceptar" genera la factura cuando el cliente firma.</p>';

  const backdrop = document.createElement("div");
  backdrop.className = "modal-overlay";
  backdrop.id = "qq-modal-backdrop";
  backdrop.innerHTML = `
    <div class="modal qq-modal">

      <div class="qq-modal-body">
        <!-- Cliente -->
        <div class="field">
          <label class="qq-flabel">Cliente</label>
          <div class="qq-autocomplete-wrapper">
            <input id="qq-customer-input" type="text" placeholder="Buscar o crear cliente…" autocomplete="off"/>
            <div class="qq-dropdown" id="qq-customer-dropdown" style="display:none"></div>
          </div>
          <div id="qq-customer-new" style="display:none;margin-top:6px">
            <div class="field" style="margin:0">
              <input id="qq-customer-phone" type="tel" placeholder="Teléfono WhatsApp"/>
            </div>
          </div>
        </div>

        <!-- Elección clara del modo de cotización (no un checkbox que muta el form) -->
        <div class="field">
          <label class="qq-flabel">¿Cómo quieres cotizar?</label>
          <div class="qq-mode" role="tablist" aria-label="Modo de cotización">
            <button type="button" class="qq-mode-btn is-active" data-mode="single" role="tab" aria-selected="true">
              <span class="qq-mode-title">Un precio</span>
              <span class="qq-mode-sub">Un importe para todo el trabajo</span>
            </button>
            <button type="button" class="qq-mode-btn" data-mode="tiers" role="tab" aria-selected="false">
              <span class="qq-mode-title">3 opciones</span>
              <span class="qq-mode-sub">El cliente elige nivel y paga ese</span>
            </button>
          </div>
        </div>

        <!-- MODO "Un precio": líneas que suman a un total -->
        <div class="field" id="qq-mode-single">
          <div class="qq-lines-head" aria-hidden="true">
            <span>Concepto / servicio</span>
            <span style="text-align:center">Cant.</span>
            <span>${esc(QQ_IVA_TEXTOS.precio)}</span>
            <span></span>
          </div>
          <div id="qq-lines-container"></div>
          <div class="qq-lines-actions">
            <button type="button" id="qq-add-line" class="btn-ghost btn-sm" style="color:var(--green-600)">+ Añadir línea</button>
          </div>
        </div>

        <!-- MODO "3 opciones" (Good/Better/Best): concepto único + 3 niveles apilados -->
        <div class="field" id="qq-mode-tiers" style="display:none">
          <label class="qq-flabel">¿De qué es el presupuesto?</label>
          <div class="qq-autocomplete-wrapper">
            <input id="qq-tier-concept" type="text" placeholder="Ej: Instalación eléctrica" autocomplete="off"/>
            <div class="qq-dropdown" id="qq-tier-pdropdown" style="display:none"></div>
          </div>
          <div class="qq-tiers-stack">
            ${[0, 1, 2].map((i) => {
              const lv = qqState.tiers.levels[i];
              const feat = lv.id === 'better';
              return `
              <div class="qq-tier-row${feat ? ' is-featured' : ''}">
                <div class="qq-tier-row-head">
                  <span class="qq-tier-card-label">${lv.label}</span>
                  ${feat ? '<span class="qq-tier-badge">Recomendada</span>' : ''}
                </div>
                <div class="qq-tier-row-fields">
                  <div class="field" style="margin:0">
                    <input type="number" class="qq-tier-price" data-tier-idx="${i}" min="0" step="0.01" placeholder="${esc(QQ_IVA_TEXTOS.precio)}"/>
                  </div>
                  <div class="field" style="margin:0">
                    <input type="text" class="qq-tier-includes" data-tier-idx="${i}" placeholder="Qué incluye (ej: Marcas + garantía)"/>
                  </div>
                </div>
                <p class="qq-tier-cuenta" id="qq-tier-cuenta-${i}" hidden></p>
              </div>`;
            }).join('')}
          </div>
          <p class="qq-help">El cliente elige una opción y esa se convierte en su presupuesto.</p>
        </div>

        <!-- SCRUM-1439 · el IVA es uno para todo el presupuesto rápido; el selector lo pone tiposDeIva.js -->
        <div class="field" id="qq-iva-campo">
          <label class="qq-flabel" for="qq-iva">${esc(QQ_IVA_TEXTOS.rotulo)}</label>
        </div>
        <div class="qq-totales" id="qq-totales">
          <div class="qq-total-fila"><span>${esc(QQ_IVA_TEXTOS.base)}</span><span id="qq-total-base"></span></div>
          <div class="qq-total-fila"><span>${esc(QQ_IVA_TEXTOS.iva)}</span><span id="qq-total-iva"></span></div>
          <div class="qq-total">
            <span class="qq-total-label">Total</span>
            <span class="qq-total-amount" id="qq-total-amount">${esc(fmtMoney(0, window.appLocale?.currency))}</span>
          </div>
        </div>

        <!-- Condiciones de pago -->
        <div class="field">
          <label class="qq-flabel">Condiciones de pago</label>
          <div class="qq-terms" id="qq-terms">
            <label class="selected" id="qq-label-full">
              <input type="radio" name="terms" value="FULL_UPFRONT" checked/>
              100% al aceptar
            </label>
            <label id="qq-label-fifty">
              <input type="radio" name="terms" value="FIFTY_FIFTY"/>
              50% · 50%
            </label>
          </div>
          ${notaCondiciones}
        </div>
      </div>

      <div class="modal-footer" style="flex-direction:column;gap:8px">
        <div id="qq-alert" class="alert error" role="alert" aria-live="assertive" style="display:none"></div>
        <div style="display:flex;gap:8px;width:100%;justify-content:flex-end">
          <button class="btn btn-secondary" id="qq-cancel">Cancelar</button>
          <button class="btn btn-primary" id="qq-send" style="min-width:160px">
            Enviar por WhatsApp
          </button>
        </div>
      </div>
    </div>
  `;

  // SCRUM-446: la cabecera sale del constructor compartido.
  backdrop.querySelector('.modal').prepend(cabeceraModal({
    titulo: `${qNew} ${qFast}`, idCierre: 'qq-close',
  }));
  document.body.appendChild(backdrop);

  document.getElementById("qq-close").addEventListener("click", closeQuickQuote);
  document.getElementById("qq-cancel").addEventListener("click", closeQuickQuote);
  backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeQuickQuote(); });

  // Escape cierra el modal (igual que ×, Cancelar y clic fuera)
  qqEscHandler = (e) => { if (e.key === "Escape") closeQuickQuote(); };
  document.addEventListener("keydown", qqEscHandler);

  document.getElementById("qq-send").addEventListener("click", submitQuickQuote);
  // El mismo selector, la misma lista, el mismo 21 de partida y el mismo aviso al 10 % que el editor completo.
  const ivaCampo = document.getElementById("qq-iva-campo");
  const ivaSelect = window.tiposDeIva.montar(21);
  ivaSelect.id = "qq-iva";
  ivaCampo.appendChild(ivaSelect);
  window.tiposDeIva.conectarAvisoIvaAlDiez(ivaSelect, ivaCampo);
  ivaSelect.addEventListener("change", updateQqTotal);
  document.getElementById("qq-add-line").addEventListener("click", addQqLine);

  // VZ-1 (VOZ-1): "Dictar el trabajo" en la cotización rápida — abre el modal
  // de descripción (con micro) y vuelca las líneas sugeridas aquí. Solo se
  // pinta si la voz está disponible (flag + soporte real del navegador).
  if (typeof voiceSupportProbe === 'function' && voiceSupportProbe()
      && typeof openAiSuggestModal === 'function') {
    const addLineBtn = document.getElementById("qq-add-line");
    const dictBtn = document.createElement('button');
    dictBtn.type = 'button';
    dictBtn.id = 'qq-dictate';
    dictBtn.className = 'btn-ghost btn-sm';
    dictBtn.textContent = '🎤 Dictar el trabajo';
    addLineBtn.insertAdjacentElement('afterend', dictBtn);
    // SCRUM-1925 P5 · abre el mismo asistente que el del editor: se pinta SOLO si esa tarea se sirve.
    if (typeof iaMostrarSoloSiDisponible === 'function') iaMostrarSoloSiDisponible(TAREAS_IA_DE_PANTALLA.sugerirLineasPresupuesto, dictBtn);
    else dictBtn.hidden = true;
    dictBtn.addEventListener('click', () => {
      openAiSuggestModal((suggested, meta) => {
        if (meta && meta.voiceUsed) qqState.createdVia = 'voice'; // VZ-3
        suggested.forEach((l) => {
          qqState.products.push({ concept: l.concept, qty: l.qty || 1, price: String(l.price ?? '') });
        });
        // Si solo estaba la línea vacía inicial, fuera (las dictadas la sustituyen)
        if (qqState.products.length > suggested.length) {
          qqState.products = qqState.products.filter(
            (p, i) => i >= qqState.products.length - suggested.length || String(p.concept || '').trim() !== ''
          );
        }
        renderQqLines();
        updateQqTotal();
      });
    });
  }

  // Payment terms toggle
  const elegirCobro = (valor) => {
    qqState.paymentTerms = valor;
    document.getElementById("qq-label-full").classList.toggle("selected", valor === "FULL_UPFRONT");
    document.getElementById("qq-label-fifty").classList.toggle("selected", valor === "FIFTY_FIFTY");
  };
  document.querySelectorAll(".qq-terms input[type=radio]").forEach((radio) => {
    radio.addEventListener("change", () => elegirCobro(radio.value));
  });

  renderQqLines();
  initCustomerAutocomplete();

  // Selector de modo: decide qué formulario se muestra. Cada modo conserva su
  // estado por separado (no se transforma uno en otro).
  document.querySelectorAll('.qq-mode-btn').forEach((b) => {
    b.addEventListener('click', () => setQqMode(b.dataset.mode));
  });

  // Modo "3 opciones": concepto general + binding de precio/qué incluye al estado
  const tierConceptEl = document.getElementById('qq-tier-concept');
  tierConceptEl?.addEventListener('input', (e) => {
    qqState.tiers.concept = e.target.value;
    searchProducts(e.target.value, 'tier');
  });
  tierConceptEl?.addEventListener('focus', (e) => {
    if (e.target.value.length >= 1) searchProducts(e.target.value, 'tier');
  });
  document.querySelectorAll('.qq-tier-price').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      qqState.tiers.levels[parseInt(e.target.dataset.tierIdx)].price = e.target.value;
      updateQqTotal();
    });
  });
  document.querySelectorAll('.qq-tier-includes').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      qqState.tiers.levels[parseInt(e.target.dataset.tierIdx)].includes = e.target.value;
    });
  });

  // Prefill (paso WOW del onboarding): cliente nuevo + primera línea ya rellenados
  if (prefill && typeof prefill === "object") {
    if (prefill.customerName) {
      const custInput = document.getElementById("qq-customer-input");
      const newSection = document.getElementById("qq-customer-new");
      if (custInput) custInput.value = prefill.customerName;
      qqState.customerId = null;
      qqState.customerName = prefill.customerName;
      if (newSection) newSection.style.display = "block";
      if (prefill.customerPhone) {
        const phoneInput = document.getElementById("qq-customer-phone");
        // SCRUM-1796 · lo que llega (el primer cliente del alta) ya trae el prefijo delante: se
        // reparte entre el selector y el campo con la regla de Clientes, y al guardar se recompone igual.
        if (phoneInput && qqPrefijoTelefono) telefonoConPrefijo.repartir(prefill.customerPhone, phoneInput, qqPrefijoTelefono);
        else if (phoneInput) phoneInput.value = prefill.customerPhone;
        qqState.customerPhone = prefill.customerPhone;
      }
    }
    if (prefill.line && prefill.line.concept) {
      qqState.products = [{
        concept: prefill.line.concept,
        qty: 1,
        price: prefill.line.price != null ? String(prefill.line.price) : "",
      }];
      renderQqLines();
    }
    // SCRUM-1545d · una plantilla con opciones: se rellena y se abre en su modo. El cliente queda por elegir.
    if (prefill.tiers) {
      const t = prefill.tiers;
      qqState.tiers.concept = t.concept;
      tierConceptEl.value = t.concept;
      t.levels.forEach((lv, i) => {
        Object.assign(qqState.tiers.levels[i], lv);
        document.querySelector(`.qq-tier-price[data-tier-idx="${i}"]`).value = lv.price;
        document.querySelector(`.qq-tier-includes[data-tier-idx="${i}"]`).value = lv.includes;
      });
      window.tiposDeIva.ponerValor(ivaSelect, Math.round(t.tax * 10000) / 100); // con su aviso al 10 %
      const cobro = document.querySelector(`.qq-terms input[value="${t.paymentTerms}"]`);
      if (cobro) { cobro.checked = true; elegirCobro(t.paymentTerms); }
      setQqMode('tiers');
      updateQqTotal();
    }
  }
}

let qqEscHandler = null;
// SCRUM-1796 · el selector de prefijo del teléfono del cliente nuevo (lo monta `initCustomerAutocomplete`).
let qqPrefijoTelefono = null;
function closeQuickQuote() {
  const el = document.getElementById("qq-modal-backdrop");
  if (el) el.remove();
  if (qqEscHandler) { document.removeEventListener("keydown", qqEscHandler); qqEscHandler = null; }
}

// Cambia el modo de cotización mostrando solo su formulario. No transforma datos:
// cada modo conserva su propio estado (products vs tiers).
function setQqMode(mode) {
  qqState.mode = mode;
  document.querySelectorAll('.qq-mode-btn').forEach((b) => {
    const active = b.dataset.mode === mode;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-selected', String(active));
  });
  const single = document.getElementById('qq-mode-single');
  const tiers = document.getElementById('qq-mode-tiers');
  if (single) single.style.display = mode === 'single' ? '' : 'none';
  if (tiers) tiers.style.display = mode === 'tiers' ? '' : 'none';
  const totales = document.getElementById('qq-totales'); // en «3 opciones» la cuenta va bajo cada precio
  if (totales) totales.hidden = mode !== 'single';
}

// SCRUM-1439 · lo tecleado es el precio SIN IVA (fundador, c.24221) y la cuenta se ve antes de enviar.
const QQ_IVA_TEXTOS = Object.freeze({
  rotulo: 'IVA (%)', // APROBADO por el orquestador, SCRUM-1439 c.24248
  base: 'Base imponible', // APROBADO por el orquestador, SCRUM-1439 c.24248
  iva: 'IVA', // APROBADO por el orquestador, SCRUM-1439 c.24248
  precio: 'Precio sin IVA', // APROBADO por el orquestador, SCRUM-1439 c.24248
  cuenta: '{base} + {iva} de IVA = {total}', // APROBADO por el orquestador, SCRUM-1439 c.24248
});

/** El tipo elegido, en FRACCIÓN (0,21): la unidad que guarda el servidor y que manda el editor completo. */
function qqTax() {
  return Number(document.getElementById('qq-iva').value) / 100;
}

/** Las líneas que SE ENVÍAN en «Un precio». La cuenta de la pantalla sale de estas mismas, no de otras. */
function qqLineasDeUnPrecio() {
  return qqState.products.filter((l) => l.concept.trim() && Number(l.price) > 0)
    .map((l) => ({ concept: l.concept.trim(), qty: Number(l.qty), price: Number(l.price), tax: qqTax() }));
}

/** La línea de una opción, la que se envía y la que se enseña. */
function qqLineaDeOpcion(lv, concept) {
  return { concept, qty: 1, price: Number(lv.price), tax: qqTax() };
}

// La cuenta en vivo de los dos modos. La hace `totalesConDescuento`, la del editor completo, que da el mismo
// total que guarda el servidor (`calcTotal`): aquí no se suma nada a mano.
function updateQqTotal() {
  const el = document.getElementById('qq-total-amount');
  if (!el || !document.getElementById('qq-iva')) return;
  const cuenta = (lineas) => {
    const t = window.quoteDescuentos.totalesConDescuento(lineas, null);
    const dinero = (cents) => fmtMoney(cents / 100, window.appLocale?.currency);
    return { base: dinero(t.baseImponibleCents), iva: dinero(t.cuotaCents), total: dinero(t.totalCents) };
  };
  const una = cuenta(qqLineasDeUnPrecio());
  el.textContent = una.total;
  document.getElementById('qq-total-base').textContent = una.base;
  document.getElementById('qq-total-iva').textContent = una.iva;
  qqState.tiers.levels.forEach((lv, i) => {
    const p = document.getElementById(`qq-tier-cuenta-${i}`);
    if (!p) return;
    const hay = Number(lv.price) > 0;
    p.hidden = !hay;
    const c = hay ? cuenta([qqLineaDeOpcion(lv, '')]) : null;
    p.textContent = c ? QQ_IVA_TEXTOS.cuenta.replace('{base}', () => c.base).replace('{iva}', () => c.iva).replace('{total}', () => c.total) : '';
  });
}

// Cada campo lleva su rótulo: en móvil es el que se ve (la cabecera de columnas no está) y en ancho lo lee el lector.
function renderQqLines() {
  const container = document.getElementById("qq-lines-container");
  if (!container) return;
  container.innerHTML = qqState.products.map((line, i) => `
    <div class="qq-line-row">
      <div class="qq-autocomplete-wrapper">
        <div class="field" style="margin:0">
          <label class="qq-flabel qq-line-label" for="qq-concept-${i}">Concepto / servicio</label>
          <input type="text" class="qq-concept" id="qq-concept-${i}" data-idx="${i}" value="${esc(line.concept)}"
            placeholder="Concepto…" autocomplete="off"/>
        </div>
        <div class="qq-dropdown qq-product-dropdown" id="qq-pdropdown-${i}" style="display:none"></div>
      </div>
      <div class="field" style="margin:0">
        <label class="qq-flabel qq-line-label" for="qq-qty-${i}">Cant.</label>
        <input type="number" class="qq-qty" id="qq-qty-${i}" data-idx="${i}" value="${line.qty}" min="1" style="text-align:center"/>
      </div>
      <div class="field" style="margin:0">
        <label class="qq-flabel qq-line-label" for="qq-price-${i}">${esc(QQ_IVA_TEXTOS.precio)}</label>
        <input type="number" class="qq-price" id="qq-price-${i}" data-idx="${i}" value="${line.price}" min="0" step="0.01" placeholder="Precio"/>
      </div>
      ${qqState.products.length > 1
        ? `<button type="button" class="btn-icon qq-remove-line" data-idx="${i}">🗑</button>`
        : ''}
    </div>
  `).join("");

  container.querySelectorAll(".qq-concept").forEach((inp) => {
    inp.addEventListener("input", (e) => {
      const idx = parseInt(e.target.dataset.idx);
      qqState.products[idx].concept = e.target.value;
      updateQqTotal();
      searchProducts(e.target.value, idx);
    });
    inp.addEventListener("focus", (e) => {
      const idx = parseInt(e.target.dataset.idx);
      if (e.target.value.length >= 1) searchProducts(e.target.value, idx);
    });
  });

  container.querySelectorAll(".qq-qty").forEach((inp) => {
    inp.addEventListener("input", (e) => {
      // SCRUM-271: antes ponía `|| 1`. `<input type="number">` devuelve CADENA VACÍA cuando el
      // navegador no puede sanear lo escrito, y `Number("")` es **0, no NaN** — así que el `|| 1`
      // convertía «no interpretable» en una cantidad plausible, sin error y sin marca. Ahora se
      // guarda lo que de verdad hay: el total de abajo lo refleja y el envío lo valida.
      qqState.products[parseInt(e.target.dataset.idx)].qty = Number(e.target.value);
      updateQqTotal();
    });
  });

  container.querySelectorAll(".qq-price").forEach((inp) => {
    inp.addEventListener("input", (e) => {
      qqState.products[parseInt(e.target.dataset.idx)].price = e.target.value;
      updateQqTotal();
    });
  });

  container.querySelectorAll(".qq-remove-line").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      qqState.products.splice(parseInt(e.target.dataset.idx), 1);
      renderQqLines();
    });
  });

  updateQqTotal();
}

function addQqLine() {
  qqState.products.push({ concept: "", qty: 1, price: "" });
  renderQqLines();
}

let productSearchTimer = null;

async function searchProducts(query, lineIdx) {
  clearTimeout(productSearchTimer);
  const isTierMode = lineIdx === 'tier';
  const ddId = isTierMode ? 'qq-tier-pdropdown' : `qq-pdropdown-${lineIdx}`;
  if (!query || query.length < 2) {
    const dd = document.getElementById(ddId);
    if (dd) dd.style.display = "none";
    return;
  }
  productSearchTimer = setTimeout(async () => {
    try {
      const res = await apiRequest(`/admin/products/autocomplete?q=${encodeURIComponent(query)}&merchantId=1`);
      const items = Array.isArray(res) ? res : (res.items || res.products || res.data || []);
      const dd = document.getElementById(ddId);
      if (!dd) return;
      if (!items.length) { dd.style.display = "none"; return; }
      dd.innerHTML = items.map((p) => `
        <div class="qq-dropdown-item" data-name="${esc(p.name)}" data-price="${p.price}" data-idx="${lineIdx}">
          <span>${esc(p.name)}</span>
          <span class="qq-dropdown-item-sub">${fmtMoneyEs(p.price, (window.appLocale && window.appLocale.currency) || 'EUR')}</span>
        </div>
      `).join("");
      dd.style.display = "block";
      dd.querySelectorAll(".qq-dropdown-item").forEach((item) => {
        item.addEventListener("mousedown", (e) => {
          e.preventDefault();
          if (isTierMode) {
            document.getElementById("qq-tier-concept").value = item.dataset.name;
            qqState.tiers.concept = item.dataset.name;
            // Pre-rellenar precio en Estándar (índice 1)
            const priceInputs = document.querySelectorAll(".qq-tier-price");
            if (priceInputs[1]) priceInputs[1].value = item.dataset.price;
            qqState.tiers.levels[1].price = item.dataset.price;
            updateQqTotal();
          } else {
            const idx = parseInt(item.dataset.idx);
            qqState.products[idx].concept = item.dataset.name;
            qqState.products[idx].price = item.dataset.price;
            renderQqLines();
          }
          dd.style.display = "none";
        });
      });
    } catch {}
  }, 250);
}

let customerSearchTimer = null;

function initCustomerAutocomplete() {
  const input = document.getElementById("qq-customer-input");
  const dd = document.getElementById("qq-customer-dropdown");
  const newSection = document.getElementById("qq-customer-new");
  if (!input) return;

  input.addEventListener("input", () => {
    const q = input.value.trim();
    qqState.customerId = null;
    qqState.customerName = q;

    clearTimeout(customerSearchTimer);
    if (q.length < 2) { dd.style.display = "none"; newSection.style.display = "none"; return; }

    customerSearchTimer = setTimeout(async () => {
      try {
        const customers = await getCustomers(q);
        if (!customers.length) {
          dd.style.display = "none";
          newSection.style.display = "block";
          return;
        }
        dd.innerHTML = customers.slice(0, 5).map((c) => `
          <div class="qq-dropdown-item" data-id="${c.id}" data-name="${esc(c.name)}" data-phone="${esc(c.phone || '')}">
            <span>${esc(c.name)}</span>
            <span class="qq-dropdown-item-sub">${esc(c.phone || "")}</span>
          </div>
        `).join("");
        dd.innerHTML += `<div class="qq-dropdown-item" data-new="1" style="color:var(--green-600);border-top:1px solid var(--border)">
          + Crear "${esc(q)}"</div>`;
        dd.style.display = "block";
        newSection.style.display = "none";

        dd.querySelectorAll(".qq-dropdown-item").forEach((item) => {
          item.addEventListener("mousedown", (e) => {
            e.preventDefault();
            if (item.dataset.new) {
              qqState.customerId = null;
              qqState.customerName = q;
              newSection.style.display = "block";
            } else {
              qqState.customerId = parseInt(item.dataset.id);
              qqState.customerName = item.dataset.name;
              qqState.customerPhone = item.dataset.phone;
              input.value = item.dataset.name;
              newSection.style.display = "none";
            }
            dd.style.display = "none";
          });
        });
      } catch {}
    }, 250);
  });

  document.addEventListener("click", (e) => {
    if (!input.contains(e.target) && !dd.contains(e.target)) dd.style.display = "none";
  });

  // 🔴 SCRUM-1796 · EL PREFIJO APARTE, CON +34 PRESELECCIONADO, como «Nuevo cliente» en Clientes
  // (SCRUM-578/590) y el alta del comercio (SCRUM-1781b). El placeholder pedía «521XXXXXXXXXX»: un
  // ejemplo de México, con el prefijo DENTRO, en un producto España-first; un profesional que teclea su
  // 6XX XXX XXX guardaba un número sin país. La pieza es la de 1781b (`telefonoConPrefijo`, en
  // `onboardingView.js`, que ya usa `settingsView.js`): el selector de `prefijosPais.js` tal cual y la
  // fila `.campo-telefono`, sin texto nuevo. El placeholder pierde el ejemplo y se queda en «Teléfono
  // WhatsApp», como el rótulo de Configuración tras 1781b; Clientes no lleva ninguno.
  // El valor guardado no cambia de formato (dígitos con el prefijo delante, sin «+», sin duplicarlo):
  // lo mide `tests/scrum1796-prefijo-en-el-presupuesto-rapido.test.mjs` contra lo que guarda Clientes.
  const phoneInput = document.getElementById("qq-customer-phone");
  qqPrefijoTelefono = phoneInput ? telefonoConPrefijo.montar(phoneInput) : null;

  phoneInput?.addEventListener("input", (e) => {
    qqState.customerPhone = e.target.value;
  });
}

/**
 * SCRUM-1443 · LA PALABRA DEL PAÍS, EN MINÚSCULA: «presupuesto» o «cotización» (`quoteVerb`).
 *
 * 🔴 REGLA DE ESTA PANTALLA (SCRUM-1443 comentario 18313): NINGÚN PRONOMBRE APUNTA AL DOCUMENTO.
 * La palabra cambia de género por país, así que un «enviarlo» o un «está guardado» que la señale
 * se rompe en la mitad de ellos. Lo que haya que nombrar se nombra («el WhatsApp», «el teléfono»),
 * y del documento se habla en voz activa («hemos guardado tu…»), que no concuerda con nada.
 */
function palabraDelPresupuestoQq() {
  return (window.appLocale && window.appLocale.quoteVerb) || 'presupuesto';
}

// SCRUM-1198 · el aviso de «sin teléfono» se aprobó el 2-oct-2026 (comentario 18206 de aquel
// ticket) como «No hemos podido enviarlo porque este cliente no tiene teléfono. El presupuesto se
// ha guardado.». Lo SUSTITUYE el comentario 18313 de SCRUM-1443 (6-oct-2026): con la palabra del
// país y sin pronombre. Es verdad en los dos caminos, cliente nuevo y existente: cuando el envío
// dice que no hay teléfono, el presupuesto ya se ha creado.
function avisoQqGuardadoSinTelefono() {
  return `No hemos podido enviar el WhatsApp porque este cliente no tiene teléfono. Hemos guardado tu ${palabraDelPresupuestoQq()}.`;
}

// SCRUM-1443 · APROBADOS · comentario 18307 del ticket (6-oct-2026).
function textoQqNoCreado() {
  return `No hemos podido crear tu ${palabraDelPresupuestoQq()}. Vuelve a intentarlo.`;
}
function textoQqGuardadoEnvioIncierto() {
  return `Hemos guardado tu ${palabraDelPresupuestoQq()}, pero no sabemos si el WhatsApp ha salido. Pregúntale a tu cliente antes de volver a enviarlo.`;
}
// SCRUM-1443 · APROBADO · comentario 18313 del ticket (6-oct-2026).
function avisoQqGuardadoTelefonoNoValido() {
  return `Hemos guardado tu ${palabraDelPresupuestoQq()}, pero el teléfono de este cliente no es válido, así que el WhatsApp no ha salido. Corrige el teléfono y vuelve a enviarlo.`;
}

// SCRUM-1443 · APROBADO · comentario 18333 del ticket (6-oct-2026), que sustituye al texto 2 del
// 18331. Antes: «{Presupuesto} creado. Envío WhatsApp pendiente.».
function avisoQqGuardadoNoHaSalido() {
  return `Hemos guardado tu ${palabraDelPresupuestoQq()}, pero el WhatsApp no ha salido. Envíalo desde aquí.`;
}

/**
 * SCRUM-1443 · LOS OTROS FALLOS DEL ENVÍO EN LOS QUE EL SERVIDOR DICE QUE NO LLEGÓ A INTENTARLO
 * (`quotesAdmin.routes.ts`, «precondición real: nunca se intentó el envío»). De éstos SÍ se sabe
 * que el WhatsApp no ha salido, así que «no sabemos si ha salido» sería falso, y no tienen texto
 * firmado: se quedan como estaban. Justo después de crear el presupuesto no deberían darse.
 */
const QQ_ENVIO_NO_INTENTADO_SIN_TEXTO = ['not_found', 'invalid_id'];

/**
 * SCRUM-1443 · QUÉ SE LEE EN EL MODAL CUANDO ALGO FALLA. Antes era `err.message`: «API 500:
 * internal_error», o el «Failed to fetch» del navegador.
 *
 * @param {any} err
 * @param {boolean} guardado si el presupuesto de ESTE intento quedó guardado antes del fallo.
 */
function textoDelFalloQq(err, guardado) {
  if (!guardado) return mensajeParaPersona(err, textoQqNoCreado());
  if (err && QQ_ENVIO_NO_INTENTADO_SIN_TEXTO.includes(err.code)) return err.message;
  return mensajeParaPersona(err, textoQqGuardadoEnvioIncierto());
}

/**
 * SCRUM-1198 · SIN TELÉFONO NO ES UN ERROR QUE REINTENTAR. El presupuesto ya está guardado y volver
 * a pulsar «Enviar» daría el mismo no: el modal se quedaba abierto, con el botón encendido y
 * «API 400: customer_missing_phone» a la vista. Se cierra, se dice fuera y se abre el presupuesto,
 * igual que cuando el envío queda pendiente.
 *
 * Se decide por CÓDIGO y SÓLO para ésos: cualquier otro fallo del envío (sin red, el servidor, Meta)
 * devuelve `false`, y quien llama lo relanza — el modal sigue abierto para reintentar y este aviso
 * no se pinta, porque de ese fallo sería mentira.
 *
 * SCRUM-1443 · el teléfono NO VÁLIDO (`invalid_phone_format`) es el mismo caso con otro texto: el
 * servidor tampoco llegó a intentar el envío y desde este modal no se corrige el teléfono de un
 * cliente que ya existe, así que reintentar daría el mismo no.
 *
 * @returns {boolean} `true` si era uno de los dos y ya se ha avisado.
 */
function avisarGuardadoSinTelefono(err, quote) {
  const aviso = !err ? null
    : err.code === 'customer_missing_phone' ? avisoQqGuardadoSinTelefono()
    : err.code === 'invalid_phone_format' ? avisoQqGuardadoTelefonoNoValido()
    : null;
  if (!aviso) return false;
  closeQuickQuote();
  showToast(aviso, true);
  setTimeout(() => {
    if (window.renderAppView) renderAppView("quotes-detail", { quoteId: quote.id });
  }, 400);
  return true;
}

async function submitQuickQuote() {
  const alertEl = document.getElementById("qq-alert");
  const btn = document.getElementById("qq-send");
  alertEl.style.display = "none";

  // Validar cliente
  const customerName = qqState.customerName.trim();
  if (!customerName) { showQqAlert("Indica el nombre del cliente."); uiMarkFieldError(document.getElementById("qq-customer-input")); return; }

  // Validar y construir payload según el modo elegido (datos desde el estado).
  let quotePayload;

  if (qqState.mode === "tiers") {
    const concept = (qqState.tiers.concept || "").trim();
    if (!concept) { showQqAlert("Escribe de qué es el presupuesto."); uiMarkFieldError(document.getElementById("qq-tier-concept")); return; }
    const levels = qqState.tiers.levels;
    const bad = levels.findIndex((lv) => !(Number(lv.price) > 0));
    if (bad !== -1) {
      showQqAlert("Pon un precio en las 3 opciones.");
      uiMarkFieldError(document.querySelector(`.qq-tier-price[data-tier-idx="${bad}"]`));
      return;
    }
    quotePayload = {
      tiers: levels.map((lv) => ({
        id: lv.id,
        label: lv.label,
        recommended: lv.id === "better",
        description: (lv.includes || "").trim() || undefined,   // "Qué incluye"
        lines: [qqLineaDeOpcion(lv, concept)],
      })),
    };
  } else {
    const lines = qqState.products.filter((l) => l.concept.trim() && Number(l.price) > 0);
    if (!lines.length) { showQqAlert("Añade al menos una línea con concepto y precio."); uiMarkFieldError(document.querySelector(".qq-concept")); return; }
    // SCRUM-271: aquí vivía el SEGUNDO `|| 1`, y era el que costaba dinero — el del total en vivo
    // solo engaña a la vista, este manda la línea al servidor con una cantidad inventada, y de ahí
    // sale el presupuesto que firma el cliente. Se valida, como los otros cuatro puntos del front.
    const sinCantidad = lines.findIndex((l) => !(Number(l.qty) > 0));
    if (sinCantidad !== -1) {
      showQqAlert("Pon una cantidad en cada línea.");
      const idx = qqState.products.indexOf(lines[sinCantidad]);
      uiMarkFieldError(document.querySelector(`.qq-qty[data-idx="${idx}"]`));
      return;
    }
    quotePayload = {
      lines: qqLineasDeUnPrecio(),
    };
  }

  btn.disabled = true;
  btn.textContent = "Enviando…";

  // SCRUM-1443 · ¿quedó guardado el presupuesto de ESTE intento? No vale `qqState.creado`, que
  // recuerda el del intento anterior: si la persona cambia una línea y el alta nueva falla, seguiría
  // lleno con el viejo y se diría «hemos guardado» de otro presupuesto.
  let guardadoEnEsteIntento = false;

  try {
    // 1. Si es cliente nuevo, crearlo primero
    let customerId = qqState.customerId;
    // S2 · SCRUM-1907b · el teléfono al que irá el WhatsApp, para enseñarlo antes de enviar. Solo se sabe
    // con el cliente NUEVO: es el que se le da de alta aquí abajo, y nace sin móvil. Del cliente elegido en
    // el buscador solo llega `phone`, y el envío va al móvil si lo tiene (`numeroDeWhatsApp`): no se enseña.
    let telefonoDelEnvio = '';
    if (!customerId) {
      // SCRUM-1796 · prefijo del selector + lo tecleado, con la regla de Clientes (no lo duplica).
      const phoneInput = document.getElementById("qq-customer-phone");
      const phone = phoneInput && qqPrefijoTelefono
        ? telefonoConPrefijo.componer(phoneInput, qqPrefijoTelefono)
        : (phoneInput?.value || qqState.customerPhone || "").trim();
      // SCRUM-1198 · SIN TELÉFONO, `phone` NO VIAJA. El alta lo admite si no viene, pero rechaza
      // un `null` («expected string, received null»): mandarlo vacío perdía lo tecleado antes de
      // crear nada. El teléfono hace falta para ENVIAR, no para que el cliente exista.
      telefonoDelEnvio = phone;
      const newCustomer = await createCustomer(phone ? { name: customerName, phone } : { name: customerName });
      customerId = newCustomer.id;
      // SCRUM-1371 · el cliente recién creado SE RECUERDA. Si un paso de más abajo falla, el
      // botón vuelve a encenderse, y sin esto cada reintento daba de alta al cliente otra vez.
      // Teclear otro nombre lo olvida solo (el buscador pone `customerId` a null).
      qqState.customerId = customerId;
    }

    const merchant_id = window.appMerchantId;

    // 3. Crear el presupuesto
    const cuerpoDelPresupuesto = {
      merchant_id,
      customer_id: customerId,
      currency: (window.appLocale?.currency || "EUR"),
      paymentTerms: qqState.paymentTerms,
      created_via: qqState.createdVia === 'voice' ? 'voice' : 'text', // VZ-3
      ...quotePayload,
    };
    // 🔴 SCRUM-1371 · REINTENTAR NO VUELVE A CREAR. Si el envío de abajo falla, el presupuesto YA
    // existe: un segundo clic con los mismos datos creaba otro, y otro. Se recuerda el creado junto
    // a lo que se pidió, y sólo se reutiliza si lo pedido es IDÉNTICO — si la persona cambió una
    // línea antes de reintentar, es otro presupuesto y se crea.
    const pedido = JSON.stringify(cuerpoDelPresupuesto);
    let quote = qqState.creado && qqState.creado.pedido === pedido ? qqState.creado.quote : null;
    if (!quote) {
      quote = await createQuote(cuerpoDelPresupuesto);
      qqState.creado = { pedido, quote };
    }
    // Creado ahora, o reutilizado porque lo pedido es IDÉNTICO: en los dos casos es el de este intento.
    guardadoEnEsteIntento = true;

    // A1.3: técnico por encima de su límite → el presupuesto nace pendiente de
    // aprobación. NO se intenta enviar (daba "API 409: pending_approval" crudo);
    // mensaje digno y al detalle.
    if (quote.status === 'pending_approval') {
      closeQuickQuote();
      showToast('📋 Enviado a un administrador para aprobación');
      setTimeout(() => {
        if (window.renderAppView) renderAppView("quotes-detail", { quoteId: quote.id });
      }, 400);
      return;
    }

    // 🔴 S2 · SCRUM-1907b · «Crear y enviar» crea y envía en el MISMO clic. Lo creado ya está guardado;
    // lo que sale hacia el cliente se confirma aquí, con su nombre y su teléfono, ANTES del POST de envío.
    // Cancelar (o no poder pintar la confirmación) = no se envía: el presupuesto queda en borrador y se
    // abre su ficha, como en el caso de aprobación de arriba, sin texto nuevo.
    const confirmado = typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
      que: 'presupuesto', canal: 'whatsapp', nombre: customerName, contacto: telefonoDelEnvio, junto: btn,
    });
    if (!confirmado) {
      closeQuickQuote();
      setTimeout(() => {
        if (window.renderAppView) renderAppView("quotes-detail", { quoteId: quote.id });
      }, 400);
      return;
    }

    // 4. Enviar por WhatsApp
    let sendResult;
    try {
      sendResult = await apiRequest(`/admin/quotes/${quote.id}/send-whatsapp`, {
        method: "POST",
      });
    } catch (err) {
      if (!avisarGuardadoSinTelefono(err, quote)) throw err; // SCRUM-1198 y 1443: sin teléfono, o no válido
      return;
    }

    closeQuickQuote();

    if (sendResult.sent) {
      // APROBADO · SCRUM-1443 comentario 18331 (6-oct-2026). Antes: «✓ {Presupuesto} enviado por
      // WhatsApp», que con «Cotización» no concuerda. Se nombra lo que salió: el WhatsApp.
      showToast('✓ WhatsApp enviado al cliente');
    } else {
      // P3-2: mensaje claro del backend si Meta rechazó (en vez de un 502 críptico)
      //
      // SCRUM-1443 · EL RESPALDO ES PARA UN CASO QUE LA RUTA HOY NO PRODUCE: con `sent: false` el
      // servidor manda siempre una frase (`sendFailureBody`), y es la que se lee. Se queda por si
      // algún día llega un 200 sin `message`: sin él no se leería nada. Y dice la verdad —no hay
      // reintento automático, lo envía la persona desde la ficha que se abre aquí debajo—.
      showToast(sendResult.message || avisoQqGuardadoNoHaSalido(), true);
    }

    // P2-2: en vez de volver a Home con un aviso discreto, abrimos el DETALLE del
    // presupuesto recién enviado (muestra estado SENT + timeline) como feedback claro.
    setTimeout(() => {
      if (window.renderAppView) renderAppView("quotes-detail", { quoteId: quote.id });
      else renderAppView("home");
    }, 400);

  } catch (err) {
    // A1.3: red de seguridad — si el 409 de aprobación llegara por otro camino,
    // jamás enseñar "API 409: pending_approval" crudo.
    const msg = (err && err.data && err.data.error === 'pending_approval')
      ? '📋 Enviado a un administrador para aprobación'
      : textoDelFalloQq(err, guardadoEnEsteIntento);
    showQqAlert(msg);
    btn.disabled = false;
    btn.textContent = "Enviar por WhatsApp";
  }
}

function showQqAlert(msg) {
  const el = document.getElementById("qq-alert");
  if (!el) return;
  el.textContent = msg;
  el.className = "alert error";
  el.style.display = "block";
}

// A6.2: showToast ahora es compartido y vive en api.js (window.showToast).

// ── A6.7: Home personalizable (versión ligera — checkboxes, sin drag&drop) ──
const HOME_BLOCKS = [
  ['hero',     '💶 Dinero en juego'],
  ['quick',    '⚡ Acciones rápidas'],
  ['kpis',     '📊 Resumen (KPIs)'],
  ['week',     '📈 Resumen de la semana'],
  ['activity', '🕑 Actividad reciente'],
  ['tops',     '🏆 Top clientes y servicios'],
];

// Muestra/oculta cada bloque según prefs ({clave:false} = oculto; default visible)
function applyHomePrefs(prefs) {
  document.querySelectorAll('[data-home-block]').forEach((el) => {
    const k = el.getAttribute('data-home-block');
    el.style.display = prefs && prefs[k] === false ? 'none' : '';
  });
}

function openHomePrefsPanel() {
  if (document.getElementById('home-prefs-backdrop')) return;
  const prefs = window.appHomePrefs || {};

  const backdrop = document.createElement('div');
  backdrop.id = 'home-prefs-backdrop';
  backdrop.style.cssText = 'position:fixed;inset:0;background:rgba(15,28,23,.45);display:flex;align-items:center;justify-content:center;z-index:320;padding:16px';
  backdrop.innerHTML = `
    <div style="background:#fff;border-radius:16px;padding:22px 20px;width:100%;max-width:380px;box-shadow:0 20px 60px rgba(0,0,0,.2)" role="dialog" aria-label="Personalizar Home">
      <h2 style="margin:0 0 4px;font-size:16px;color:var(--ink)">Tu Home, a tu gusto</h2>
      <p style="margin:0 0 14px;font-size:13px;color:var(--muted)">Elige qué bloques quieres ver. Se guarda en tu cuenta.</p>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${HOME_BLOCKS.map(([k, label]) => `
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer;border:1px solid var(--border,#e7e9e5);border-radius:10px;padding:9px 12px;font-size:14px;color:var(--ink)">
            <input type="checkbox" data-pref="${k}" ${prefs[k] === false ? '' : 'checked'} style="width:17px;height:17px;accent-color:#16a34a;flex-shrink:0"/>
            <span>${label}</span>
          </label>`).join('')}
      </div>
      <div style="display:flex;gap:8px;margin-top:16px">
        <button id="hp-cancel" class="btn-ghost btn-sm" style="flex:1">Cancelar</button>
        <button id="hp-save" class="btn-primary btn-sm" style="flex:2">Guardar</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);

  const close = () => backdrop.remove();
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  backdrop.querySelector('#hp-cancel').addEventListener('click', close);
  backdrop.querySelector('#hp-save').addEventListener('click', async () => {
    const next = {};
    backdrop.querySelectorAll('input[data-pref]').forEach((cb) => { next[cb.dataset.pref] = cb.checked; });
    const btn = backdrop.querySelector('#hp-save');
    btn.disabled = true; btn.textContent = 'Guardando…';
    try {
      await updateMerchantProfile({ homePrefs: next });
      window.appHomePrefs = next;
      applyHomePrefs(next);
      close();
      showToast('✓ Home actualizada');
    } catch (err) {
      btn.disabled = false; btn.textContent = 'Guardar';
      showToast('No se pudo guardar: ' + (err && err.message ? err.message : 'inténtalo de nuevo'), 'error');
    }
  });
}

// SCRUM-1341 · «ACTIVIDAD DEL EQUIPO»: lo que el Técnico ve de sus compañeros, SIN IMPORTES.
//
// El fundador firmó que el operario ve la actividad de sus compañeros (SCRUM-1337) y que no ve lo
// cobrado (tabla S1). «Rendimiento del equipo» (`renderTeamPerformance`, más arriba) reparte lo
// cobrado del mes por persona, así que al Técnico no se le da ese panel recortado: se le da ÉSTE,
// que pide SU ruta (`/admin/metrics/actividad-equipo`, que no consulta facturas) y pinta la misma
// tabla con tres de sus cuatro columnas.
//
// Va al FINAL del fichero a propósito, y no al lado de `renderTeamPerformance`: este fichero tiene
// un control anclado por NÚMERO DE LÍNEA (`tests/scrum601-copy-del-documento-vs-flag.test.mjs`, la
// nota de condiciones del presupuesto rápido) y 68 líneas metidas por encima lo dejaban sin su
// positivo. Aquí abajo no desplaza a nadie.
//
// Pinta por LISTA CERRADA: nombre, rol, enviados y % de aceptación. No recorre `data` ni las
// claves de cada fila, así que un campo que llegara de más no acaba en pantalla.
//
// Lo que NO lleva, y está decidido (SCRUM-1341, comentarios 17825 y 17827):
//   · la columna «Cobrado», el pie «Sin asignar» y el «Total cobrado»: son el dinero;
//   · la estrella «Mejor del mes»: se calcula por lo cobrado;
//   · el aviso «Sin actividad esta semana»: es herramienta de gestión, le dice a un jefe a quién
//     perseguir;
//   · el botón «Ver equipo →»: lleva a una pantalla sólo-admin.
//
// El título es texto FIRMADO por el fundador el 1-oct-2026 (c.17827) y no es el del admin a
// propósito: sin la columna de importes esto ya no es rendimiento, es actividad. Las tres
// cabeceras son las del panel del admin, reusadas tal cual (c.17825 ④).
const TONO_DE_ACEPTACION = {
  alta: 'equipo-actividad-num equipo-actividad-tasa-alta',
  media: 'equipo-actividad-num equipo-actividad-tasa-media',
  baja: 'equipo-actividad-num equipo-actividad-tasa-baja',
};

async function renderTeamActivity(container) {
  let data;
  try {
    data = await apiRequest('/admin/metrics/actividad-equipo');
  } catch { return; }
  if (!data || !data.hasTeam || !Array.isArray(data.members)) return;

  const section = document.createElement('div');
  section.className = 'equipo-actividad';

  const rows = data.members.map((m) => {
    const tasa = Number(m.acceptanceRate) || 0;
    // Mismos cortes que el panel del admin: 50 y 25.
    const tono = tasa >= 50 ? TONO_DE_ACEPTACION.alta : tasa >= 25 ? TONO_DE_ACEPTACION.media : TONO_DE_ACEPTACION.baja;
    // SCRUM-136 (A20.3): las mismas dos palabras que el panel del admin para los mismos roles.
    const roleLabel = m.role === 'owner' ? 'Propietario' : m.role === 'tecnico' ? 'Operario' : m.role;
    return `
      <tr>
        <td class="equipo-actividad-miembro">${esc(m.name)}<div class="equipo-actividad-rol">${esc(roleLabel)}</div></td>
        <td class="equipo-actividad-num">${Number(m.sent) || 0}</td>
        ${Number(m.sent) > 0 ? `<td class="${tono}">${tasa}%</td>` : '<td class="equipo-actividad-num equipo-actividad-sin-tasa">—</td>'}
      </tr>`;
  }).join('');

  section.innerHTML = `
    <div class="equipo-actividad-titulo">Actividad del equipo · este mes</div>
    <div class="data-card">
      <div class="table-scroll">
        <table class="table equipo-actividad-tabla">
          <thead><tr>
            <th>Miembro</th>
            <th class="equipo-actividad-num">${pluralDelPresupuesto()}</th>
            <th class="equipo-actividad-num">Aceptación</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;
  ponerAntesDeLaConfiguracion(container, section); // SCRUM-1762c: «Completa tu configuración» queda la última
}
