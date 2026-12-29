// public/dashboard/js/jobsView.js — A13.2/A13.3 (EXT3, JOB-1)
// "Esta semana": LISTA simple por fecha (la spec PROHÍBE el calendario grid).
// El momento de dinero: terminado + tramo pendiente → "💰 Cobrar el resto".

// SCRUM-917c · aquí vivía `JOB_STATE_META`. Su único lector era la píldora «Sin agendar» de la
// columna Fecha, que repetía la cabecera de su grupo y se retira. El estado del Trabajo con su
// etiqueta y su clase canónica está en `jobStatusMeta` (api.js), que es el que usa el detalle.

// SCRUM-11: semáforo de COBRO (distinto del estado FSM de arriba) → .status-pill
// canónico, mismo mapeo que invoicesView: Pagado→accepted (verde), Parcial→pending
// (ámbar), Pendiente→draft (neutro). El dato es job.estadoCobro (backend SCRUM-13/28).
// SCRUM-30: el mapeo vive en el helper compartido cobroPillClass (api.js); antes duplicado aquí.

// SCRUM-11: filtro de cobro persistente entre re-renders (una acción FSM recarga la vista).
let jobsCobroFilter = 'all';
// SCRUM-1725i: y el de ESTADO (las pestañas), por el mismo motivo: empezar un trabajo desde la
// pestaña «Agendado» recarga la vista, y no puede devolver a «Todos» a quien estaba acotando.
// SCRUM-2009 (D1-A, SCRUM-2006 c.23354) · la pestaña de entrada es «Por hacer», no «Todos»: el
// piloto abría Trabajos y veía «un chorro» de terminados mezclados con lo pendiente.
let jobsEstadoFilter = 'por_hacer';
// Los cinco estados del Trabajo, en el orden de su vida. Aquí van solo las CLAVES: la etiqueta de
// cada pestaña sale de `jobStatusMeta` (api.js), la única copia, que es también la de la píldora.
const JOBS_ESTADOS_DE_LA_LISTA = ['pendiente_agendar', 'agendado', 'en_curso', 'terminado', 'cerrado'];
// SCRUM-2010 · «Por hacer» es lo que aún no ha empezado: los dos valores guardados que se ven así (B1). La
// pestaña y el estado son lo mismo, con una sola lista: lo que está en curso sale solo en la suya («Sí, solo
// lo no empezado», fundador, tarjeta por-hacer-2010, 2026-12-23T14:21:28Z; SCRUM-2010 c.24184). Hasta ese
// día la pestaña sumaba también los en curso (2009, D1-A) y las pestañas no cuadraban con «Todos».
const JOBS_ESTADO_POR_HACER = ['pendiente_agendar', 'agendado'];
// SCRUM-2010 B1 · las pestañas de UN estado, detrás de «Por hacer»: el estado «Por hacer» ya no tiene
// pestaña suelta (la suya es la de delante). SCRUM-2010e · a 390 NO cabían las cinco en un renglón (561 px
// para 364, medido por S6, c.23401): la tira se parte en dos renglones (styles.css, «SCRUM-2010e»).
const JOBS_PESTANAS_DE_ESTADO = ['en_curso', 'terminado', 'cerrado'];
// SCRUM-2127b · los archivados. NO es un estado (Parte L intacta): es la otra mitad de la lista, la que el
// servidor da con `?archivados=1`. Va la última, detrás de «Todos», porque «Todos» no los incluye.
const JOBS_PESTANA_ARCHIVADOS = 'archivados';
const TEXTOS_TRABAJOS_ARCHIVADOS = {
  pestana: 'Archivados', // APROBADO por el fundador, SCRUM-2006 comentario 23354 (T6)
  vacio: 'No tienes trabajos archivados.', // APROBADO por el orquestador, SCRUM-1656 comentario 23925
};
// SCRUM-727b: y el de técnico, por el mismo motivo — asignar recarga la lista, y perder el
// filtro justo después de asignar sería devolverle al jefe las 19 filas que acababa de acotar.
let jobsTecnicoFilter = 'all';
// SCRUM-816 · y el TEXTO escrito en el buscador de técnicos, por el mismo motivo: `paint()`
// rehace la barra entera, así que sin esto la caja se vaciaría sola al elegir en el selector.
let jobsTecnicoBusqueda = '';
// SCRUM-2197 · el filtro «Para hoy». Lo pone el Inicio (`abrirTrabajosDeHoy`) y se quita con su botón.
let jobsHoyFilter = false;

/**
 * SCRUM-2197 · el destino de «Para hoy · N trabajos» del Inicio: Trabajos, con el filtro de hoy puesto.
 *
 * Los demás filtros se SUELTAN: son persistentes, y un técnico o un cobro elegido antes dejaría en la
 * lista menos filas que las que decía el Inicio. «Todos» y no «Por hacer», porque un trabajo en curso con
 * la cita hoy también cuenta (`esParaHoy`). Sin ninguno para hoy no se filtra: sería abrir una lista vacía.
 */
function abrirTrabajosDeHoy(cuantos) {
  jobsHoyFilter = cuantos > 0;
  jobsEstadoFilter = jobsHoyFilter ? 'all' : 'por_hacer';
  jobsCobroFilter = 'all';
  jobsTecnicoFilter = 'all';
  jobsTecnicoBusqueda = '';
  if (window.renderAppView) window.renderAppView('jobs');
}

/**
 * SCRUM-816 · comparar nombres SIN tildes y sin mayúsculas.
 *
 * Buscar «sanchis» tiene que encontrar a «Toni Sanchís». Sin esto, el buscador falla justo con
 * los apellidos españoles, que es donde se usa. No se toma de ningún sitio porque no hay: medido
 * el 7-sep-2026, en `public/dashboard/js/` no existía ni un `normalize('NFD')`.
 */
function sinTildes(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

// SCRUM-307 (T3) · sin cobertura la lista no carga, y por aquí es por donde se llega a un parte. Bajo el error
// van los que este móvil guarda (`almacenLocal.js`). Sin ninguno, o sin poder mirarlo, no se pinta nada.
async function pintarPartesDeEsteMovil(list) {
  if (typeof window.leerCopiasDePartes !== 'function') return;
  let copias = [];
  try { ({ copias } = await window.leerCopiasDePartes()); } catch (_e) { return; }
  const error = list.querySelector('.state-error');
  if (!copias.length || !error) return; // la lista ya es otra: se reintentó, o se cambió de pantalla
  const seccion = document.createElement('section');
  seccion.className = 'partes-de-este-movil';
  seccion.setAttribute('data-partes-de-este-movil', '1');
  const titulo = document.createElement('h3');
  titulo.className = 'detail-section-title';
  titulo.textContent = 'Partes';
  seccion.appendChild(titulo);
  copias.forEach(({ parte }) => {
    const abrir = document.createElement('button');
    abrir.type = 'button';
    abrir.className = 'partes-de-este-movil__parte';
    abrir.setAttribute('data-parte-de-este-movil', String(parte.id));
    abrir.textContent = [parte.numero, parte.clienteNombre, parte.obra].filter(Boolean).join(' · ');
    abrir.addEventListener('click', () => window.renderAppView('parte-detail', { parteId: parte.id }));
    seccion.appendChild(abrir);
  });
  list.appendChild(seccion);
}

async function renderJobsView(container) {
  // SCRUM-727b · sin un solo `style=` en línea: lo que había aquí se ha mudado a la hoja, bajo
  // `.jobs-pantalla`. Los textos no cambian ni una coma (regla 30).
  //
  // ── SCRUM-816 · EL SUBTÍTULO SE BORRA (fundador, 7-sep-2026) ──────────────────────────────
  //
  // Decía «Tus trabajos: los que vienen de un presupuesto aceptado, y los que abres tú», y era la
  // TERCERA vez que esta pantalla se presentaba: migaja «Trabajos» + título «Trabajos» + esa
  // frase. 🔒 La explicación de una pantalla se lee una vez y estorba mil.
  //
  // 🔴 NO SE MUDA AL ESTADO VACÍO, y ésa fue la corrección. El estado vacío YA tiene su texto
  // aprobado (SCRUM-651, fundador 2-sep-2026): «Todavía no tienes ningún trabajo. Se crean solos
  // cuando un cliente acepta un presupuesto, o los abres tú desde aquí.» Mudar el subtítulo allí
  // habría puesto DOS textos aprobados diciendo lo mismo en la misma caja. La explicación ya vive
  // donde hace falta; lo que sobraba era la de arriba.
  //
  // ── SCRUM-1725j · UNA TARJETA, COMO LAS HERMANAS (c.22098) ─────────────────────────────────
  // Presupuestos, Albaranes y Facturas son UNA `.data-card`: cabecera con el título y su «Nuevo…»
  // dentro, pestañas, barra y tabla. Trabajos eran cuatro cajas sueltas. Mismas piezas, mismos
  // textos y mismos `id`; cambia quién envuelve a quién. Las dos cifras se quedan ENCIMA, fuera:
  // contestan «qué hay hoy» y «cuánto me deben» antes de que empiece la lista.
  container.innerHTML = `
    <div class="jobs-pantalla">
      <div id="jobs-cifras" class="jobs-cifras"></div>
      <div class="data-card jobs-tarjeta">
        <div class="data-card-header jobs-cabecera">
          <h2>Trabajos</h2>
          <div id="jobs-nuevo" class="jobs-nuevo"></div>
        </div>
        <div id="jobs-filter" class="jobs-filtros"></div>
        <div id="jobs-list" class="jobs-lista"></div>
      </div>
    </div>
  `;
  const list = document.getElementById('jobs-list');
  const filterBar = document.getElementById('jobs-filter');

  // ── SCRUM-651 (T2) · LA PUERTA DEL TRABAJO SIN PRESUPUESTO ──────────────────────────
  //
  // Va ANTES del `return` del estado vacio a proposito: con cero trabajos es justo cuando mas
  // falta hace poder abrir el primero. Si se colgara despues, un merchant nuevo veria una
  // pantalla que le dice que espere a que alguien acepte un presupuesto — y ya no es verdad.
  //
  // El subtitulo y el estado vacio decian que un Trabajo nace de un presupuesto aceptado, y con
  // esta puerta pasaba a ser media verdad: el estado vacio llegaba a contradecir al boton que
  // tiene al lado. Se reporto y el fundador firmo los dos textos el 2-sep-2026 (regla 30).
  const zonaNuevo = document.getElementById('jobs-nuevo');
  if (zonaNuevo && typeof abrirModalTrabajoNuevo === 'function') {
    const bNuevo = document.createElement('button');
    // SCRUM-412: una PRIMARIA nunca es `sm`. Y esta lo es — es la accion que abre el Trabajo,
    // que es la razon de ser de esta pantalla para un merchant que todavia no tiene ninguno.
    bNuevo.className = 'btn-primary';
    bNuevo.id = 'jobs-nuevo-btn';
    // SCRUM-769 · rótulo FIRMADO por el fundador el 6-sep-2026: «Trabajo nuevo» → «Nuevo trabajo»,
    // el mismo patrón que las otras listas. Consta en: SCRUM-769 comentario 14580. Se conserva escrito aquí como RESPALDO —igual que en
    // `quotesListView` y `customersView`— por si la pieza no ha cargado; el que manda es el de
    // `atajoNuevo.TEXTOS` y `etiquetar` lo pisa un renglón más abajo.
    bNuevo.textContent = 'Nuevo trabajo';
    // SCRUM-1679 · el botón del modal dice «Abrir trabajo», y al crear se quedaba en la lista. El
    // modal entrega el Trabajo ya creado (`alCrear(job)`, jobNuevoModal.js): con él se abre SU
    // ficha. Sin él —o sin router— se repinta la lista, que es lo que se hacía antes.
    bNuevo.addEventListener('click', () => abrirModalTrabajoNuevo((job) => {
      if (job && job.id != null && window.renderAppView) window.renderAppView('jobs-detail', { jobId: job.id });
      else renderJobsView(container);
    }));
    // SCRUM-769 · el atajo «N», por el MISMO mecanismo que las otras cuatro (SCRUM-599): nada se
    // reimplementa aquí. Este botón encaja en el patrón porque ABRE una creación —el modal de
    // Trabajo nuevo— en vez de confirmarla.
    if (window.atajoNuevo) {
      window.atajoNuevo.etiquetar(bNuevo, 'jobs');
      window.atajoNuevo.registrar('jobs', () => bNuevo.click());
    }
    zonaNuevo.appendChild(bNuevo);

    // 🔴 SCRUM-1700 (T7 de SCRUM-1686, N2 firmado) · AQUÍ IBA LA PUERTA A «PARTES POR VALORAR», y
    // se retira. Era provisional («cuando el fundador lo firme, se mueve»): el rótulo se firmó el
    // 3-sep-2026 y la entrada vive en el menú desde entonces (`index.html`, `data-rol="admin"`),
    // que ahora además dice cuántos esperan (`contarPartesPorValorar`, `app.js`). Dos puertas a la
    // misma cola, una de ellas en la pantalla del operario, sobraban.
  }

  uiSkeletonCards(list, 4);

  // SCRUM-2127b · las dos mitades de la lista, a la vez. `archivados` es `null` si NO SE SABE (falló):
  // la lista viva se pinta igual, y «Por cobrar» se calla antes que dar una suma a medias.
  const pidiendoArchivados = cargarTrabajosArchivados();
  let jobs;
  try {
    jobs = await apiRequest('/admin/jobs');
  } catch (e) {
    uiErrorState(list, 'No pudimos cargar los trabajos.', () => renderJobsView(container));
    if (e && (e.sinRed === true || e.status >= 500)) await pintarPartesDeEsteMovil(list);
    return;
  }
  const archivados = await pidiendoArchivados;

  // Con trabajos archivados (o sin saber si los hay) NO se dice «Todavía no tienes ningún trabajo»: sería
  // falso, y dejaría los archivados sin puerta.
  if (!Array.isArray(jobs) || (!jobs.length && archivados && !archivados.length)) {
    list.innerHTML = `<div class="customers-card"><div class="empty-state"><div class="empty-state-icon">🔧</div>
      <div class="empty-state-title">Aquí verás tus trabajos</div>
      <div class="empty-state-desc">Todavía no tienes ningún trabajo. Se crean solos cuando un cliente acepta un presupuesto, o los abres tú desde aquí.</div>
    </div></div>`;
    return;
  }

  // SCRUM-727b · el equipo, para que el filtro pueda ofrecer también a quien NO tiene trabajos.
  // Si falla, no se cae la pantalla: el filtro se queda con los técnicos que aparezcan en la
  // lista. Peor filtro, misma lista — nunca al revés.
  let equipo = [];
  // SCRUM-2008 (cierra SCRUM-1738) · /admin/team es solo del dueño: al técnico se le pedía igual y daba un
  // 403 con error en la consola en cada carga. Él recibe, en su lugar, los compañeros a quien pasar un trabajo.
  companerosParaPasarEnLaLista = typeof cargarCompanerosParaPasar === 'function'
    ? await cargarCompanerosParaPasar(() => apiRequest('/admin/jobs/companeros')) : [];
  if (window.appUserRole === 'admin') try {
    const r = await apiRequest('/admin/team');
    recordarEquipoParaAgendar(r); // SCRUM-1762bo · «Agendar» lo trae puesto
    equipo = (Array.isArray(r) ? r : (r && r.miembros) || []).filter((m) => m && m.id != null);
  } catch { equipo = []; }

  // SCRUM-917c · las dos preguntas del fundador, contestadas ANTES de la lista. Se pintan UNA vez
  // y con TODOS los Trabajos, no con los del filtro: «cuánto me deben» no cambia porque esté
  // mirando sólo los pendientes.
  // SCRUM-1725 (D1) · quien no ve el cobro no recibe ni la cifra ni los filtros (ver `veEstadoDeCobro`).
  const veCobro = veEstadoDeCobro(window.appUserRole);
  if (!veCobro) jobsCobroFilter = 'all';
  pintarCifrasDeLaLista(document.getElementById('jobs-cifras'), jobs, veCobro, archivados);

  // ══ SCRUM-1725i · LOS FILTROS, COMO EN ALBARANES: DOS EJES, DOS CONTROLES ═══════════════════════
  //
  // Orden del fundador (SCRUM-1725 c.22095) y decisiones de c.22098: la lista plana no tenía con qué
  // filtrar por ESTADO, y las cuatro píldoras de arriba («Todos · N», «Pendiente · N»…) eran del eje
  // de COBRO, que solo ve el admin. Se espeja `albaranesView.js`, que ya resuelve los dos ejes:
  //   · el ESTADO del trabajo, en PESTAÑAS con contador (`data-card-tabs`), para todos los roles;
  //   · el COBRO, en un DESPLEGABLE de la barra (`data-card-toolbar`): es otra pregunta, no una
  //     pestaña más. Solo para quien pasa `veEstadoDeCobro`, como hasta hoy.
  // Los tres filtros se cruzan (estado Y cobro Y técnico) y filtran el array ANTES de ordenarlo.
  // Los contadores son de la lista ENTERA, como los de Albaranes: no bailan al mover otro filtro.
  //
  // `paint` rehace la barra y la lista; `pintarFilas`, solo la lista. Las pestañas y el desplegable
  // de cobro llaman a `pintarFilas`: rehacer la barra les quitaría el foco a media pulsación y, a
  // 390 px, devolvería la tira de pestañas a su principio, escondiendo la que se acaba de tocar.
  // `pintarFilas` va DESPUÉS de `paint`, como iba el cruce de filtros antes de 1725i: el test de
  // SCRUM-816 acota el bloque del filtro de técnico entre su primera línea y el cruce por cobro, y
  // con el cruce delante se quedaba sin bloque que mirar (rojo del CI de #3240).
  const paint = () => {
    const porEstado = new Map(JOBS_ESTADOS_DE_LA_LISTA.map((estado) => [estado, 0]));
    for (const j of jobs) porEstado.set(pestanaDeTrabajo(j), porEstado.get(pestanaDeTrabajo(j)) + 1);
    if (jobsEstadoFilter !== 'all' && jobsEstadoFilter !== 'por_hacer' && jobsEstadoFilter !== JOBS_PESTANA_ARCHIVADOS && !JOBS_PESTANAS_DE_ESTADO.includes(jobsEstadoFilter)) jobsEstadoFilter = 'por_hacer';
    const porHacer = JOBS_ESTADO_POR_HACER.reduce((n, estado) => n + porEstado.get(estado), 0);

    filterBar.innerHTML = '';

    // ── Eje 1 · el ESTADO, en pestañas ────────────────────────────────────────────────────────
    // «Todos» es el literal de las listas hermanas; las de un estado, las etiquetas de la ficha
    // (SCRUM-2010 B1: tres, En curso · Terminado · Cerrado; el estado «Por hacer» va en la de delante).
    // SCRUM-2009 · y delante de todas, «Por hacer» (T1, firmado por el fundador en SCRUM-2006
    // c.23354, D6). «Todos» se va al final: sigue ahí, pero ya no es la puerta.
    const pestanas = document.createElement('div');
    pestanas.className = 'data-card-tabs';
    filterBar.appendChild(pestanas);
    const marcarPestanas = () => {
      for (const b of botones) {
        const activa = b.dataset.tab === jobsEstadoFilter;
        b.classList.toggle('active', activa);
        // Son filtros que se pulsan, no pestañas con panel: quien no ve el subrayado lo oye aquí.
        b.setAttribute('aria-pressed', activa ? 'true' : 'false');
        if (activa) pestanaALaVista(pestanas, b);
      }
    };
    const botones = [['por_hacer', 'Por hacer', porHacer]]
      .concat(JOBS_PESTANAS_DE_ESTADO.map((estado) => [estado, jobStatusMeta(estado).label, porEstado.get(estado)]))
      .concat([['all', 'Todos', jobs.length]])
      .concat([[JOBS_PESTANA_ARCHIVADOS, TEXTOS_TRABAJOS_ARCHIVADOS.pestana, archivados ? archivados.length : null]])
      .map(([clave, rotulo, cuantos]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'data-card-tab';
        b.dataset.tab = clave;
        b.textContent = rotulo;
        if (cuantos !== null) { // SCRUM-2127b · «no lo sé» no es cero: sin dato, sin número
          const cuenta = document.createElement('span');
          cuenta.className = 'badge badge-slate';
          cuenta.textContent = String(cuantos);
          b.appendChild(cuenta);
        }
        b.addEventListener('click', () => { jobsEstadoFilter = clave; marcarPestanas(); if (contarCobro) contarCobro(); pintarFilas(); });
        pestanas.appendChild(b);
        return b;
      });
    marcarPestanas();

    // ── La barra · eje 2 (el COBRO) y el técnico ──────────────────────────────────────────────
    // Solo se cuelga si lleva algo: una franja vacía bajo las pestañas sería un hueco con borde.
    const barra = document.createElement('div');
    barra.className = 'data-card-toolbar jobs-barra';
    let enLaBarra = 0;
    // SCRUM-2197 · el filtro de hoy, a la vista mientras está puesto. Pulsarlo lo quita y devuelve la
    // pestaña de entrada; el foco pasa a ella, porque este botón desaparece.
    if (jobsHoyFilter) {
      const hoy = document.createElement('button');
      hoy.type = 'button';
      hoy.className = 'btn-secondary btn-sm jobs-filtro-hoy';
      hoy.setAttribute('aria-pressed', 'true');
      hoy.textContent = 'Para hoy'; // el rótulo firmado de la cifra (SCRUM-917 c.15881)
      hoy.addEventListener('click', () => {
        jobsHoyFilter = false;
        jobsEstadoFilter = 'por_hacer';
        paint();
        const activa = filterBar.querySelector('.data-card-tab.active');
        if (activa && typeof activa.focus === 'function') activa.focus();
      });
      barra.appendChild(hoy);
      enLaBarra++;
    }
    // SCRUM-2127b · los números del cobro son los de la mitad que se está mirando (la viva o la archivada).
    // Se reescriben los textos, no el desplegable: rehacerlo le quitaría el foco.
    let contarCobro = null;
    if (veCobro) {
      const selCobro = document.createElement('select');
      selCobro.className = 'input jobs-filtro-cobro';
      // El nombre del control es el arranque de su primera opción, como «Facturación» en Albaranes.
      selCobro.setAttribute('aria-label', 'Cobro');
      // «Cobro: todos» · FIRMADO por el orquestador por delegación del fundador (SCRUM-1656 c.21978)
      // en SCRUM-1725 c.22098; registrado en `docs/microcopy/`. Las otras tres son las de siempre.
      for (const [clave, rotulo] of [['all', 'Cobro: todos'], ['Pendiente', 'Pendiente'], ['Parcial', 'Parcial'], ['Pagado', 'Pagado']]) {
        const o = document.createElement('option');
        o.value = clave;
        o.dataset.rotulo = rotulo;
        if (jobsCobroFilter === clave) o.selected = true;
        selCobro.appendChild(o);
      }
      contarCobro = () => {
        const mitad = jobsEstadoFilter === JOBS_PESTANA_ARCHIVADOS ? (archivados || []) : jobs;
        for (const o of [...selCobro.children]) {
          const n = o.value === 'all' ? mitad.length : mitad.filter((j) => j.estadoCobro === o.value).length;
          o.textContent = `${o.dataset.rotulo} (${n})`;
        }
      };
      contarCobro();
      selCobro.value = jobsCobroFilter;
      selCobro.addEventListener('change', () => { jobsCobroFilter = selCobro.value; pintarFilas(); });
      barra.appendChild(selCobro);
      enLaBarra++;
    }

    // ── SCRUM-727b · EL FILTRO POR TÉCNICO ────────────────────────────────────────────────
    //
    // 🔴 Es la razón de ser del ticket: la pregunta del jefe no es «qué trabajos hay», es «qué
    // tiene Miguel esta semana». Hasta hoy no se podía ni formular, porque el nombre del técnico
    // no llegaba a esta pantalla.
    //
    // Las opciones son TODO EL EQUIPO, no solo quien ya tiene trabajos. La primera versión las
    // sacaba de la propia lista y se cayó al medirla: si Nadia no tiene ningún trabajo, Nadia no
    // salía en el desplegable, y entonces «¿qué tiene Nadia esta semana?» no se podía ni
    // preguntar. «Ninguno» también es una respuesta, y hay que poder obtenerla.
    //
    // SUELO: si no hay ni un técnico —ni en el equipo ni asignado en ningún trabajo— el selector
    // no se pinta. Un desplegable con una sola opción no es un filtro: es un adorno que promete
    // lo que no puede dar.
    const tecnicos = tecnicosParaElFiltro(jobs.concat(archivados || []), equipo);
    if (tecnicos.length) {
      const caja = document.createElement('div');
      caja.className = 'jobs-filtro-tecnico';
      const lab = document.createElement('label');
      lab.setAttribute('for', 'jobs-filtro-tecnico-select');
      lab.textContent = 'Técnico';                       // microcopy firmada (4-sep-2026)

      // ── SCRUM-816 · ESCRIBIR PARA BUSCAR, Y **EN CLIENTE** ────────────────────────────────
      //
      // 🔴 EL TICKET PEDÍA COPIAR `nuevaFacturaModal.js` (búsqueda en SERVIDOR, espera de 250 ms)
      // Y ESO AQUÍ ESTÁ MAL. Aquel busca CLIENTES, que son miles y no caben en una respuesta. Los
      // técnicos no: `/admin/team` ya trae el equipo ENTERO en una sola petición, y esta pantalla
      // ya la hace veinte líneas más arriba. Filtrar sobre lo que ya está cargado no gasta ni una
      // petición — y, sobre todo, **no puede tener la carrera** que el propio ticket avisaba (la
      // respuesta lenta de una consulta anterior pisando a la última): no hay segunda consulta
      // que pueda llegar tarde. La trampa no se esquiva: no existe. (Fundador, 7-sep-2026.)
      //
      // 🔴 Y NO LLAMA A `paint()`. La barra se repinta entera en cada `paint`, así que teclear
      // una letra habría destruido este mismo `<input>` y con él el foco: la segunda letra no se
      // podría escribir. Escribir sólo re-pinta LAS OPCIONES del selector.
      const buscador = document.createElement('input');
      buscador.type = 'search';
      buscador.id = 'jobs-filtro-tecnico-buscar';
      buscador.className = 'input jobs-filtro-tecnico-buscar';
      // El MISMO literal firmado que la etiqueta de al lado, a propósito: no se estrena texto
      // para un control que filtra exactamente lo que esa etiqueta ya nombra (regla 30).
      buscador.setAttribute('aria-label', 'Técnico');
      buscador.value = jobsTecnicoBusqueda;

      const sel = document.createElement('select');
      sel.id = 'jobs-filtro-tecnico-select';
      sel.className = 'input';

      // Las opciones, derivadas del texto escrito. Se rehacen enteras en cada tecla.
      const pintarOpciones = () => {
        sel.innerHTML = '';
        const opcion = (valor, texto) => {
          const o = document.createElement('option');
          o.value = valor;
          o.textContent = texto;
          if (String(jobsTecnicoFilter) === String(valor)) o.selected = true;
          sel.appendChild(o);
        };
        opcion('all', 'Todos los técnicos');
        const aguja = sinTildes(jobsTecnicoBusqueda);
        for (const [id, nombre] of tecnicos) {
          // 🔴 EL SELECCIONADO NO SE PUEDE CAER DE LA LISTA. Si el filtro activo es Miguel y se
          // teclea «nad», quitar su opción cambiaría el `value` del selector **sin que nadie haya
          // elegido nada** y la lista de abajo pasaría a enseñar otra cosa. Un buscador que
          // cambia el filtro por escribir es peor que no tenerlo.
          const casa = !aguja || sinTildes(nombre).includes(aguja);
          if (casa || String(jobsTecnicoFilter) === String(id)) opcion(String(id), nombre);
        }
        // «Sin asignar» dice lo MISMO que la celda de la fila, a propósito: el jefe filtra por lo
        // que ve escrito, y dos palabras distintas para la misma cosa le hacen dudar de las dos.
        opcion('sin', 'Sin asignar');
      };
      pintarOpciones();

      buscador.addEventListener('input', () => {
        jobsTecnicoBusqueda = buscador.value;
        pintarOpciones();
      });
      sel.addEventListener('change', () => { jobsTecnicoFilter = sel.value; paint(); });
      caja.appendChild(lab);
      caja.appendChild(buscador);
      caja.appendChild(sel);
      // SCRUM-1725i · el filtro de técnico entra en la barra, tal cual: mismo nodo, mismo comportamiento.
      barra.appendChild(caja);
      enLaBarra++;
    }
    if (enLaBarra) filterBar.appendChild(barra);

    pintarFilas();
  };
  const pintarFilas = () => {
    const enArchivados = jobsEstadoFilter === JOBS_PESTANA_ARCHIVADOS;
    if (enArchivados && !archivados) {
      uiErrorState(list, 'No pudimos cargar los trabajos.', () => renderJobsView(container));
      return;
    }
    if (enArchivados && !archivados.length) {
      list.innerHTML = '';
      const vacio = document.createElement('div');
      vacio.className = 'customers-card jobs-vacio-filtro';
      vacio.textContent = TEXTOS_TRABAJOS_ARCHIVADOS.vacio;
      list.appendChild(vacio);
      return;
    }
    const deEsaPestana = enArchivados ? archivados : jobsEstadoFilter === 'all' ? jobs
      : jobsEstadoFilter === 'por_hacer' ? jobs.filter((j) => JOBS_ESTADO_POR_HACER.includes(pestanaDeTrabajo(j)))
        : jobs.filter((j) => pestanaDeTrabajo(j) === jobsEstadoFilter);
    const porCobro = jobsCobroFilter === 'all' ? deEsaPestana : deEsaPestana.filter((j) => j.estadoCobro === jobsCobroFilter);
    const ahora = new Date();
    const shown = porCobro.filter((j) => pasaFiltroTecnico(j, jobsTecnicoFilter) && (!jobsHoyFilter || esParaHoy(j, ahora)));
    // P2 de c.22098: bajo «Todos» los cerrados siguen plegados; la pestaña «Cerrado» los enseña.
    // Y «Archivados» también: quien la pulsa ha pedido verlos todos.
    renderJobRows(list, shown, container, jobs.concat(archivados || []), equipo, enArchivados || jobsEstadoFilter === 'cerrado');
  };
  paint();
}

/**
 * SCRUM-2127b · los trabajos archivados, o `null` si no se han podido leer.
 *
 * Se queda SOLO con los que traen `archivedAt`. No es desconfianza gratuita: un servidor que no conozca
 * `?archivados=1` (una página abierta a mitad de un despliegue) contesta la lista VIVA, y sumarla otra vez
 * enseñaría el DOBLE de lo que le deben.
 */
async function cargarTrabajosArchivados(filtro = '') {
  try {
    const r = await apiRequest('/admin/jobs?archivados=1' + filtro);
    return Array.isArray(r) ? r.filter((j) => j && j.archivedAt) : null;
  } catch {
    return null;
  }
}

/**
 * SCRUM-1725i · en qué pestaña cae un Trabajo: la que lleva la MISMA etiqueta que su píldora.
 *
 * No se compara `j.status` a pelo: `jobStatusMeta` manda un estado que no conoce a «Sin agendar», y
 * la pestaña tiene que decir lo mismo que la fila. Con la regla en un solo sitio, las cinco pestañas
 * suman siempre lo que dice «Todos», y ningún Trabajo se queda sin pestaña.
 */
function pestanaDeTrabajo(j) {
  const etiqueta = jobStatusMeta(j && j.status).label;
  return JOBS_ESTADOS_DE_LA_LISTA.find((estado) => jobStatusMeta(estado).label === etiqueta) || JOBS_ESTADOS_DE_LA_LISTA[0];
}

/**
 * SCRUM-1725i · trae la pestaña activa a la vista, SOLO en horizontal.
 *
 * A 390 px la tira de pestañas desplaza (seis no caben). Albaranes usa `scrollIntoView`, que vale al
 * pulsar; aquí además hay que recolocarla cuando la barra se rehace (elegir técnico, o una acción que
 * recarga la vista con la pestaña «Cerrado» puesta), y `scrollIntoView` movería también la PÁGINA,
 * sacando de debajo del dedo la fila que se acababa de tocar. Se mueve la tira y nada más.
 */
function pestanaALaVista(tira, boton) {
  if (typeof boton.getBoundingClientRect !== 'function' || typeof tira.getBoundingClientRect !== 'function') return;
  const t = tira.getBoundingClientRect();
  const b = boton.getBoundingClientRect();
  if (b.left < t.left) tira.scrollLeft -= t.left - b.left;
  else if (b.right > t.right) tira.scrollLeft += b.right - t.right;
}

// Agrupado de LISTA (spec: lista simple por fecha). Extraído (SCRUM-11) para reutilizarlo
// con el filtro de cobro; el agrupado y su lógica NO cambian.
// SCRUM-436 · el formato de la casa es `fmtMoneyEs` (api.js), y NO una copia local. Aquí vivía
// `eurosJobs`, el formateador que SCRUM-428 añadió para el subtotal de la cabecera «Terminados»;
// SCRUM-1725g quitó esa cabecera y con ella su único llamador, así que se va (lo cazó el trinquete
// de SCRUM-1185: una función sin llamador no se deja en el fichero).

// ══ SCRUM-917c · LA LISTA CONTESTA LAS DOS PREGUNTAS ANTES DE ENSEÑAR FILAS ═══════════════════
//
// El prototipo que aprobó el fundador (18-sep-2026) nace de su frase: quiere ver de un vistazo
// **qué toca hacer hoy** y **cuánto falta por cobrar**. Medido en staging el 17-sep: la segunda
// NO ESTABA en ningún sitio de esta pantalla — los filtros cuentan TRABAJOS, no euros, y para
// saber que le debían 4.197,51 € había que salirse de Trabajos. No era estilo: el dato no estaba.

/**
 * SCRUM-2197 · el día natural de un instante en la zona del NEGOCIO (`/admin/me`), como un `Date` a
 * mediodía de ese día: sirve para comparar días, no horas. Sin zona, la de quien mira, como siempre.
 */
function diaDelNegocio(fecha) {
  const cal = window.quoteCaducidad;
  if (!window.appZonaDelNegocio || !cal) return fecha;
  const [y, m, d] = cal.diaNaturalEn(fecha, window.appZonaDelNegocio).split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

/** Mismo día en el calendario del negocio: quien mira desde otra zona ve el mismo «hoy» que el taller. */
function mismoDiaLocal(a, b) {
  a = diaDelNegocio(a);
  b = diaDelNegocio(b);
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/**
 * El grupo de un Trabajo. UNA sola regla para las dos cosas que la usan —las cabeceras de la
 * lista y la cifra «Para hoy»—, porque si fueran dos, la cifra de arriba podría decir «2» y el
 * grupo de abajo enseñar tres filas.
 *
 * Es la de SCRUM-428 sin tocar un criterio, más `hoy`: lo agendado para hoy se separa de «Esta
 * semana», que es lo que el fundador quiere ver primero.
 */
function grupoDeTrabajo(j, ahora) {
  if (j.status === 'en_curso') return 'en_curso';
  if (j.status === 'terminado') return 'terminado';
  if (j.status === 'cerrado') return 'cerrado';
  const d = j.scheduledAt ? new Date(j.scheduledAt) : null;
  const t = d ? d.getTime() : null;
  // SCRUM-2009 (D2-A) · un agendado cuya cita era de un día ANTERIOR a hoy: «Cita pasada», y arriba
  // del todo. Antes caía en «semana» (t <= ahora + 7 días también es verdad hacia atrás) y se
  // mezclaba con las citas que vienen, sin nada que lo dijera.
  if (j.status === 'agendado' && citaPasada(j, ahora)) return 'vencida';
  if (j.status === 'agendado' && d && mismoDiaLocal(d, ahora)) return 'hoy';
  if (j.status === 'agendado' && t !== null && t <= ahora.getTime() + 7 * 86400000) return 'semana';
  if (j.status === 'pendiente_agendar') return 'sin';
  return 'adelante';
}

/**
 * SCRUM-2009 (D2-A, SCRUM-2006 c.23354) · ¿la cita de este agendado ya pasó?
 *
 * Por DÍA y en el calendario del negocio, como «hoy» (`mismoDiaLocal`): una cita de esta mañana
 * a las 9 sigue siendo de hoy a las 18, no «pasada». Solo el `agendado`: es una MARCA sobre ese
 * estado, no un estado nuevo (Parte L intacta). Un trabajo en curso o terminado ya no espera cita.
 */
function citaPasada(j, ahora) {
  if (!j || j.status !== 'agendado' || !j.scheduledAt) return false;
  const cita = new Date(j.scheduledAt);
  if (Number.isNaN(cita.getTime())) return false;
  const d = diaDelNegocio(cita);
  const hoy = diaDelNegocio(ahora);
  const inicioDeHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return d.getTime() < inicioDeHoy.getTime();
}

/**
 * SCRUM-2009 (D2-A) · ¿cuenta en la cifra «Para hoy»? Solo lo que tiene la cita HOY: agendado o ya
 * en curso. Medido en la auditoría (SCRUM-2006): «Para hoy · 3 trabajos» eran tres en curso desde
 * el 11, el 16 y el 23 de noviembre. Un trabajo empezado hace semanas no es «para hoy».
 * Es la MISMA cifra que pinta el Inicio (`homeView.js` llama a `pintarCifrasDeLaLista`): una sola
 * definición de hoy para las dos pantallas.
 */
function esParaHoy(j, ahora) {
  if (!j || (j.status !== 'agendado' && j.status !== 'en_curso') || !j.scheduledAt) return false;
  const d = new Date(j.scheduledAt);
  return !Number.isNaN(d.getTime()) && mismoDiaLocal(d, ahora);
}

// El `take` de `GET /admin/jobs` (jobs.routes.ts). Con la lista llena NO se sabe si hay más.
const JOBS_TOPE_DE_LA_LISTA = 200;

/**
 * Las dos cifras, calculadas SÓLO con lo que ya llega (decisión del orquestador, 18-sep-2026: sin
 * servidor nuevo). «Por cobrar» es la suma de `faltaPorCobrarDe` —la MISMA función que ya suma la
 * cabecera de Terminados (SCRUM-428)— sobre los Trabajos sin cerrar: una sola definición de «lo que
 * falta», no dos que un día discrepen.
 *
 * 🔴 CUÁNDO NO SE PUEDE DECIR, y entonces `porCobrar` sale `null` y no se pinta:
 *   · la lista llega con 200 filas — el tope del servidor —: la suma sería la de una parte y se
 *     leería como el todo;
 *   · hay más de una moneda: sumar euros y dólares no da un importe.
 *   · no se sabe qué hay archivado (`archivados` es `null`), por lo mismo que el tope.
 * «Sin importe» no es cero (SCRUM-363): esos Trabajos no entran y se CUENTAN aparte.
 *
 * 🔴 SCRUM-2127b · LO ARCHIVADO SE SIGUE DEBIENDO. Archivar quita el Trabajo de la lista, no la deuda: sin
 * sumar los archivados, «Por cobrar» BAJABA al archivar. «Para hoy» no los cuenta: es la cola del día.
 *
 * SCRUM-2032 (opción A, c.24058) · DE QUÉ ESTÁ HECHA LA CIFRA. El total no cambia; se reparte en dos: lo
 * que ya está en facturas sin cobrar (lo mismo que cuenta el Inicio) y lo aceptado que aún no se ha
 * facturado. De cada Trabajo, «en facturas» es lo facturado menos lo cobrado, sin bajar de 0 ni pasar de
 * lo que falta; el resto es «aceptado sin facturar». Se suma en céntimos y la segunda parte sale por
 * RESTA del total que se pinta: así las dos suman ese total siempre. Si a un Trabajo con deuda no le llega
 * `totalFacturado`, el reparto no se sabe y `enFacturas`/`sinFacturar` salen `null`: no se inventa.
 */
function resumenDeLaLista(jobs, ahora, archivados = []) {
  const lista = Array.isArray(jobs) ? jobs : [];
  const guardados = Array.isArray(archivados) ? archivados : [];
  const sinCerrar = (j) => j && j.status !== 'cerrado';
  const vivos = lista.filter(sinCerrar);
  const deHoy = vivos.filter((j) => esParaHoy(j, ahora));
  let importe = 0;
  let enFacturasCts = 0;
  let seSabeElReparto = true;
  let sinImporte = 0;
  const monedas = new Set();
  for (const j of vivos.concat(guardados.filter(sinCerrar))) {
    const falta = faltaPorCobrarDe(j);
    if (falta === null) { sinImporte++; continue; }
    if (falta > 0) {
      importe += falta;
      const facturado = importeODesconocido(j.totalFacturado);
      const cobrado = importeODesconocido(j.totalCobrado) || 0;
      if (facturado === null) seSabeElReparto = false;
      enFacturasCts += Math.round(Math.min(falta, Math.max(0, facturado - cobrado)) * 100);
      monedas.add((j.quote && j.quote.currency) || 'EUR');
    }
  }
  const sePuedeSumar = Array.isArray(archivados) && lista.length < JOBS_TOPE_DE_LA_LISTA
    && guardados.length < JOBS_TOPE_DE_LA_LISTA && monedas.size <= 1;
  const total = Math.round(importe * 100);
  return {
    deHoy,
    porCobrar: sePuedeSumar
      ? {
        importe: total / 100,
        moneda: [...monedas][0] || 'EUR',
        enFacturas: seSabeElReparto ? enFacturasCts / 100 : null,
        sinFacturar: seSabeElReparto ? (total - enFacturasCts) / 100 : null,
        sinImporte,
      }
      : null,
  };
}

/**
 * Una cifra: rótulo, valor y pie. Tres nodos de texto; ni un `innerHTML` con datos.
 * Con `alPulsar` (SCRUM-2197) la caja es un `<button>`: el teclado y el foco vienen con él.
 */
function cifraDeLaLista(rotulo, valor, pie, extra, alPulsar) {
  const caja = document.createElement(alPulsar ? 'button' : 'div');
  caja.className = 'jobs-cifra' + (extra ? ' ' + extra : '') + (alPulsar ? ' jobs-cifra-pulsable' : '');
  if (alPulsar) {
    caja.type = 'button';
    caja.addEventListener('click', alPulsar);
  }
  const r = document.createElement('span');
  r.className = 'jobs-cifra-rotulo';
  r.textContent = rotulo;
  const v = document.createElement('b');
  v.className = 'jobs-cifra-valor';
  v.textContent = valor;
  caja.appendChild(r);
  caja.appendChild(v);
  if (pie) {
    const p = document.createElement('span');
    p.className = 'jobs-cifra-pie';
    p.textContent = pie;
    caja.appendChild(p);
  }
  return caja;
}

/**
 * SCRUM-1725 (D1) · ¿Este rol ve el ESTADO DE COBRO de un Trabajo (lo cobrado, lo que falta, «Por
 * cobrar», los filtros Pendiente/Parcial/Pagado)?
 *
 * FIRMADO por el fundador en SCRUM-1707 c.21547 (Q1, literal): «Importe de SUS trabajos: ve el
 * importe de los trabajos suyos (igual que ya ve sus presupuestos), pero SIN la tarjeta "Por cobrar"
 * ni los filtros de cobro del negocio.» El servidor (1707, `trabajoParaElRol`) le manda vacíos
 * `totalCobrado`, `estadoCobro`, `remaining`…; y esta lista calcula «lo que falta» EN EL NAVEGADOR,
 * así que con lo cobrado vacío (→ 0) diría que falta el importe entero: una cifra FALSA, peor que
 * no decir nada (medido, SCRUM-1725 ⓪). El IMPORTE sí se queda.
 *
 * LISTA BLANCA y fail-closed, como `puedeVerEconomia` (SCRUM-597) y `veNegocio` del Inicio: un rol
 * que no se reconoce NO VE. Va en `window` para que la ficha del Trabajo haga la MISMA pregunta y
 * no escriba la suya (canon de SCRUM-831: «una decisión de producto no vive en una vista»).
 */
function veEstadoDeCobro(rol) {
  return rol === 'admin';
}
if (typeof window !== 'undefined') window.veEstadoDeCobro = veEstadoDeCobro;

function pintarCifrasDeLaLista(zona, jobs, veCobro = true, archivados = [], alPulsarHoy = null) {
  if (!zona) return;
  zona.innerHTML = '';
  const { deHoy, porCobrar } = resumenDeLaLista(jobs, new Date(), archivados);

  // Textos firmados (SCRUM-917, comentario 15881): «Para hoy», «N trabajos» / «1 trabajo»,
  // «Nada para hoy.». El pie con los clientes es DATO, no microcopy.
  const n = deHoy.length;
  zona.appendChild(cifraDeLaLista(
    'Para hoy',
    `${n} ${n === 1 ? 'trabajo' : 'trabajos'}`,
    n ? deHoy.map((j) => (j.customer && j.customer.name) || 'Cliente').join(' · ') : 'Nada para hoy.',
    '',
    alPulsarHoy ? () => alPulsarHoy(n) : null,
  ));

  if (!porCobrar || !veCobro) return;
  const partes = [];
  // SCRUM-2032 · textos firmados (c.24058 y c.24060). La parte que vale cero no se pinta.
  if (porCobrar.enFacturas) partes.push(`${fmtMoneyEs(porCobrar.enFacturas, porCobrar.moneda)} en facturas`);
  if (porCobrar.sinFacturar) partes.push(`${fmtMoneyEs(porCobrar.sinFacturar, porCobrar.moneda)} aceptado sin facturar`);
  if (porCobrar.sinImporte) partes.push(`${porCobrar.sinImporte} ${porCobrar.sinImporte === 1 ? 'trabajo' : 'trabajos'} sin importe`);
  zona.appendChild(cifraDeLaLista(
    'Por cobrar',
    fmtMoneyEs(porCobrar.importe, porCobrar.moneda),
    partes.join(' · '),
    'jobs-cifra-dinero',
  ));
}

/**
 * SCRUM-644 · UN SOLO SITIO por el que el mensaje del servidor puede asomar a la pantalla.
 *
 * El trinquete de SCRUM-644 cuenta los SITIOS que pintan un `.message` crudo, y el techo de este
 * fichero era 2. Con el modal de técnicos habrían sido tres — y **un trinquete solo baja**. En vez
 * de subirlo, los tres caminos pasan por aquí y quedan en UNO.
 *
 * SCRUM-1233e · y ese punto ya traduce: el detalle sale de `mensajeParaPersona` (api.js), que solo
 * deja pasar la frase que el servidor escribió para una persona (`data.message`). Antes caía a
 * `err.message`, o sea «API 500: internal_error» o «Failed to fetch» detrás del prefijo. Sin frase
 * del servidor, el aviso es el prefijo solo.
 *
 * Los prefijos son los literales que ya usaba esta pantalla: no se estrena microcopy (regla 30).
 */
function avisoDeFallo(prefijo, err) {
  const detalle = mensajeParaPersona(err, '');
  showToast(detalle ? prefijo + ': ' + detalle : prefijo, 'error');
}

// ══ SCRUM-727b · LA LISTA DE TRABAJOS ES UNA LISTA ═══════════════════════════════════════════
//
// PASO 0, medido y no opinado: Clientes, Presupuestos, Albaranes y Facturas usan las cuatro
// `table-scroll` + `table.table--cards-mobile`. Trabajos usaba CERO de los cuatro patrones — era
// la única pantalla de listado que no era un listado. No se estrena componente: se copia el que
// ya existe, con sus clases de celda (`cell-client`, `cell-amount`, `cell-status`, `cell-date`,
// `cell-actions`), que son las que la hoja convierte en card por debajo de 640 px.
//
// LO QUE NO SE PIERDE POR EL CAMINO, y casi se pierde:
//   · Los GRUPOS siguen. Su cabecera lleva el importe de «Terminados» y su salvedad, que son
//     microcopy aprobada (SCRUM-428, fundador 10-ago-2026). Una tabla admite varios `<tbody>`,
//     así que se agrupa sin dejar de ser una fila por trabajo.
//   · Las TRANSICIONES siguen. `jobDetailView.js` tiene CERO —ni agendar, ni empezar, ni
//     terminar, ni cerrar— y `scheduledAt` no aparece ni una vez en él: esta lista era el único
//     sitio del producto donde se agenda un Trabajo. Sacar el selector de fecha a pelo habría
//     borrado la función. Se van al «⋯» (AB3, el que ya usa el detalle) y «Agendar» abre el
//     modal de la casa.
//
// 🔒 Y ese mismo «⋯» es el candado de la asignación: **una acción que modifica datos no puede
// dispararse con el mismo gesto con el que se navega**. Abrir el Trabajo es un clic en la fila;
// asignar es entrar en el menú y confirmar en un modal. Dos gestos distintos, uno reversible.

/** Nombres de los técnicos de un Trabajo. Vacío ⇒ el rótulo aprobado, nunca una celda en blanco. */
function tecnicosDeTrabajo(j) {
  const lista = Array.isArray(j.asignados) ? j.asignados : [];
  return lista.map((a) => a && a.name).filter(Boolean);
}

/**
 * Los técnicos de la fila SIN equipo dado de alta: los nombres que constan, o NADA.
 *
 * 🔴 Aquí NO se lee `assignedUserId`, y es lo que decide el ticket: esa columna es el espejo del
 * PRIMER asignado, así que un Trabajo con tres técnicos habría enseñado uno — no incompleto,
 * MINTIENDO con cara de estar bien. El dato bueno es `asignados`, que ahora viaja en el lote.
 *
 * ── SCRUM-917c · YA NO ES UNA COLUMNA, Y SIN EQUIPO NO DICE «Sin asignar» ─────────────────────
 * Medido en staging el 17-sep-2026: con el equipo vacío, la columna Técnicos decía «Sin asignar»
 * en 13 de 13 filas — 122 px que no distinguían una fila de otra. Baja a la línea del cliente, y
 * con el equipo vacío **no se pinta**: es la regla que el producto ya aplica con el chip de cobro
 * (SCRUM-363) y con «Total aceptado» (SCRUM-651) — ausente no es cero, y lo que no consta no se
 * afirma. Lo que SÍ consta se sigue diciendo: un Trabajo asignado a alguien que ya no está en el
 * equipo enseña su nombre, porque eso es un dato y no un hueco.
 */
function celdaTecnicos(j) {
  const nombres = tecnicosDeTrabajo(j);
  if (!nombres.length) return null;
  const span = document.createElement('span');
  span.className = 'jobs-fila-tecnicos';
  // Se pintan TODOS, envolviendo: recortar a «Israel…» deja al jefe sin saber si faltan uno o
  // cuatro, que es la pregunta que hace.
  span.textContent = nombres.join(', ');
  span.title = nombres.join(', ');
  return span;
}

/** Lo que dice el resumen del desplegable: los nombres, o el rótulo aprobado con cero. */
function rotuloDeTecnicos(nombres) {
  return nombres.length ? nombres.join(', ') : 'Sin asignar';
}

/**
 * ═══ SCRUM-816 · ASIGNAR TÉCNICO DESDE LA FILA, SIN ROMPER EL CANDADO ════════════════════════
 *
 * 🔒 EL CANDADO DE SCRUM-727, LITERAL: **una acción que modifica datos y se dispara con el mismo
 * gesto con el que se navega es una acción que se va a disparar sin querer. Y el jefe no se
 * entera hasta que el técnico se presenta en una obra que no era la suya.**
 *
 * El candado NO se levanta: se cumple de otra forma. Antes eran dos gestos (abrir el «⋯», y
 * confirmar en un modal); ahora es un control PROPIO dentro de la celda, que se abre y se marca
 * — y el gesto de navegar (clic en la fila) sigue sin poder tocar un dato. Las dos direcciones se
 * prueban CORRIENDO, no razonando, y son dos pruebas distintas:
 *   · el clic en el desplegable asigna y NO navega;
 *   · el clic en la fila navega y NO asigna a nadie.
 *
 * 🔴 Y LA GUARDA DE LA FILA ESTABA ATADA A LA FORMA, NO AL HECHO. Decía
 * `closest('button, a, input, textarea, select, label')`: una lista de ETIQUETAS. Un `<summary>`
 * no está en ella, ni el `<div>` que envuelve las casillas, así que pulsar el hueco entre dos
 * nombres habría navegado al Trabajo en mitad de una asignación. La guarda pasa a preguntar por
 * el HECHO —«¿este clic ha caído dentro de un control de la fila?»— con `[data-fila-no-navega]`,
 * que el control se pone a sí mismo. La lista de etiquetas SE QUEDA: cubre los controles que ya
 * existían y quitarla sería cambiar dos cosas a la vez.
 *
 * ⚠️ SE GUARDA AL MARCAR, y se dice. Con `<details>` no hay «Aceptar» que pulsar, así que cada
 * casilla es una escritura — y si esa escritura falla, **lo que se ve vuelve atrás**: la casilla
 * se desmarca y el resumen recupera el texto anterior. Un desplegable que se queda con el nombre
 * puesto y no lo ha guardado es peor que no tenerlo.
 *
 * ⚠️ LA LISTA SE REFRESCA AL CERRAR, no en cada casilla. Un Trabajo puede llevar tres técnicos:
 * repintar entre marca y marca cerraría el desplegable en la cara del jefe. Al cerrar sí, porque
 * si está filtrando por técnico la fila puede haber dejado de pertenecer al filtro.
 *
 * SUELO: con CERO técnicos asignables no se pinta un desplegable vacío —un control sin opciones
 * es un adorno que promete lo que no puede dar—; se deja la celda de siempre, y el «⋯ → Técnicos»
 * sigue abriendo el modal que lo DICE con todas las letras.
 */
function celdaTecnicosConDesplegable(j, equipo, refrescar) {
  const miembros = (Array.isArray(equipo) ? equipo : []).filter((m) => m && m.id != null);
  if (!miembros.length) return celdaTecnicos(j);

  // SCRUM-917c · el control es el MISMO de SCRUM-816 —con su candado y su vuelta atrás—; sólo
  // cambia dónde vive: en la línea del cliente, no en una columna propia.
  const caja = document.createElement('span');
  caja.className = 'jobs-fila-tecnicos';

  const menu = document.createElement('details');
  menu.className = 'jobs-tecnicos-menu';
  // 🔒 EL HECHO, no la forma: este subárbol es un control de la fila y lo declara él mismo.
  menu.setAttribute('data-fila-no-navega', '');

  const resumen = document.createElement('summary');
  resumen.className = 'jobs-tecnicos-resumen';

  let nombres = tecnicosDeTrabajo(j);
  const pintarResumen = () => {
    resumen.textContent = rotuloDeTecnicos(nombres);
    resumen.title = rotuloDeTecnicos(nombres);
    resumen.classList.toggle('jobs-tecnicos-resumen-vacio', nombres.length === 0);
  };
  pintarResumen();
  menu.appendChild(resumen);

  const lista = document.createElement('div');
  lista.className = 'jobs-tecnicos-lista';
  const yaAsignados = new Set((Array.isArray(j.asignados) ? j.asignados : []).map((a) => String(a.id)));
  const casillas = [];
  for (const m of miembros) {
    const fila = document.createElement('label');
    fila.className = 'jobs-asignar-fila';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.value = String(m.id);
    cb.checked = yaAsignados.has(String(m.id));
    const txt = document.createElement('span');
    txt.textContent = m.name || ('#' + m.id);
    fila.appendChild(cb);
    fila.appendChild(txt);
    lista.appendChild(fila);
    casillas.push(cb);
  }
  menu.appendChild(lista);

  let hayCambios = false;
  const marcados = () => casillas.filter((c) => c.checked);
  const nombreDe = (cb) => {
    const m = miembros.find((x) => String(x.id) === cb.value);
    return (m && m.name) || ('#' + cb.value);
  };

  for (const cb of casillas) {
    cb.addEventListener('change', async () => {
      // 🔴 EL ESTADO ANTERIOR SE RECONSTRUYE, NO SE LEE. `change` salta DESPUÉS de que el
      // navegador haya cambiado la casilla, así que `casillas.map((c) => c.checked)` devuelve el
      // estado NUEVO — y revertir con eso dejaba la marca puesta. Lo cazó corriendo
      // `guard:lista-trabajos` con el guardado roto: decía «No se pudo guardar» y se quedaba con
      // el técnico marcado, que es la mitad peligrosa del defecto que este control viene a
      // evitar. La única que ha cambiado es ÉSTA, así que su valor anterior es el contrario.
      const antesMarcados = casillas.map((c) => (c === cb ? !c.checked : c.checked));
      const antesNombres = nombres;
      const ids = marcados().map((c) => Number(c.value));
      const nuevos = marcados().map(nombreDe);

      // Lo que se ve cambia YA: es la respuesta al gesto. Si el guardado falla, vuelve atrás.
      nombres = nuevos;
      pintarResumen();
      casillas.forEach((c) => { c.disabled = true; });
      try {
        await apiRequest(`/admin/jobs/${j.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ assignedUserIds: ids }),
        });
        // LO DICE, y dice QUIÉN queda — no un «guardado» mudo. Los dos literales son los que ya
        // usa el modal del «⋯» desde SCRUM-727b: cero microcopy nueva (regla 30).
        showToast(nuevos.length ? `✓ Técnicos: ${nuevos.join(', ')}` : '✓ Sin asignar');
        // El Trabajo en memoria se pone al día: si no, un repintado posterior resucitaría lo viejo.
        j.asignados = marcados().map((c) => ({ id: Number(c.value), name: nombreDe(c) }));
        hayCambios = true;
      } catch (err) {
        // 🔴 REVERTIR LO QUE SE VE. Sin esto la pantalla afirmaría una asignación que no existe.
        casillas.forEach((c, i) => { c.checked = antesMarcados[i]; });
        nombres = antesNombres;
        pintarResumen();
        avisoDeFallo('No se pudo guardar', err);
      } finally {
        casillas.forEach((c) => { c.disabled = false; });
      }
    });
  }

  menu.addEventListener('toggle', () => {
    if (!menu.open && hayCambios) { hayCambios = false; refrescar(); }
  });

  caja.appendChild(menu);
  return caja;
}

/**
 * Las opciones del filtro: TODO EL EQUIPO, y no solo quien ya tiene trabajos.
 *
 * 🔴 La primera versión las derivaba de la propia lista, y estaba mal por una razón que salió
 * midiendo: si Nadia no tiene ningún trabajo, Nadia no aparecía, y entonces **«¿qué tiene Nadia
 * esta semana?» no se podía ni preguntar**. Esa es exactamente la pregunta del ticket. Un
 * empleado sin trabajos tiene que poder elegirse y contestar «ninguno», que es una respuesta.
 *
 * Los del equipo se completan con los que aparezcan asignados en la lista aunque el equipo no los
 * traiga (uno dado de baja sigue figurando en trabajos viejos): si no, su fila sería inalcanzable.
 *
 * SCRUM-1764 · al operario no se le ofrece: sólo tiene los trabajos suyos, y el filtro es del jefe.
 */
function tecnicosParaElFiltro(jobs, miembros) {
  if (window.appUserRole === 'tecnico') return [];
  const porId = new Map();
  for (const m of Array.isArray(miembros) ? miembros : []) {
    if (m && m.id != null) porId.set(String(m.id), m.name || ('#' + m.id));
  }
  for (const j of jobs) {
    for (const a of Array.isArray(j.asignados) ? j.asignados : []) {
      if (a && a.id != null && !porId.has(String(a.id))) porId.set(String(a.id), a.name);
    }
  }
  return [...porId.entries()].sort((x, y) => String(x[1]).localeCompare(String(y[1]), 'es'));
}

/** ¿Este Trabajo pasa el filtro de técnico? `all` = todos; `sin` = los que no tiene nadie. */
function pasaFiltroTecnico(j, filtro) {
  if (filtro === 'all') return true;
  const nombres = tecnicosDeTrabajo(j);
  if (filtro === 'sin') return nombres.length === 0;
  return (Array.isArray(j.asignados) ? j.asignados : []).some((a) => a && String(a.id) === String(filtro));
}

function renderJobRows(list, jobs, container, todos, equipo, cerradosALaVista = false) {
  list.innerHTML = '';

  // 🔴 CONTROL NEGATIVO DEL FILTRO, escrito en el propio camino: si el filtro no encuentra nada,
  // esto enseña VACÍO y lo dice. Un filtro que al no encontrar nada enseña la lista entera es
  // peor que ninguno — el jefe cree que Miguel tiene 19 trabajos.
  if (!jobs.length) {
    const vacio = document.createElement('div');
    vacio.className = 'customers-card jobs-vacio-filtro';
    vacio.textContent = todos && todos.length
      ? 'No hay trabajos con ese filtro.'
      : 'No hay trabajos con ese estado de cobro.';
    list.appendChild(vacio);
    return;
  }

  // ══ SCRUM-1725g · LA LISTA ES PLANA: UNA FILA POR TRABAJO, SIN CABECERAS DE GRUPO ═══════════════
  //
  // Veredicto del fundador sobre la vuelta anterior (SCRUM-1725 c.22073): quiere «un listado normal
  // como los que tenemos en otros sitios». Medido en yaqu.app el 18-nov-2026
  // (`docs/master/evidencias/SCRUM-1725/g1-patron-listas.mjs`): Presupuestos y Albaranes pintan UN
  // `tbody`, CERO filas de cabecera y el estado como píldora en 10 de 10 y 12 de 12 filas; Trabajos
  // pintaba 5 `tbody`, 7 filas de cabecera y ninguna píldora. Se espeja ese patrón.
  //
  // LO QUE SE VA: los rótulos de grupo («🔨 En curso», «📅 Hoy», «📅 Esta semana», «⏳ Sin agendar»,
  // «🗓 Más adelante», «✅ Terminados…», «🔒 Cerrados») y, con el de Terminados, su subtotal «por
  // cobrar» y su salvedad larga. Decisión firmada por el orquestador por delegación del fundador
  // (SCRUM-1656 c.21978), registrada en SCRUM-1725 c.22076: el cobro queda en la tarjeta «Por
  // cobrar» de arriba (importe + «N sin importe de referencia») y fila a fila («💰 Cobrar el
  // resto (importe)» y «X de Y»). M1 (c.22052, «✅ Terminados» a secas para quien no ve el cobro)
  // queda superado: no hay cabecera para ningún rol.
  //
  // LO QUE SE QUEDA:
  //   · EL ORDEN. La misma secuencia que tenían los grupos, sin sus rótulos: en curso → hoy → esta
  //     semana → sin agendar → más adelante → terminados (c.22076, P2). Trabajos es la cola del día:
  //     los N de la cifra «Para hoy» son las N primeras filas, y la rellena del operario queda
  //     arriba. Dentro de cada tramo manda el orden del servidor (fecha agendada), como antes.
  //   · `grupoDeTrabajo` sigue siendo la ÚNICA regla: ordena aquí, cuenta la cifra «Para hoy» y
  //     decide cuándo «Abrir parte» avisa de que el trabajo era para otro día (SCRUM-1900c; antes
  //     decidía qué «▶ Empezar» iba relleno, SCRUM-1739, y ese botón ya no existe).
  //   · LOS CERRADOS, PLEGADOS (c.22076, P3): «Ver N cerrados» —el literal de siempre— es la última
  //     fila; al pulsarla se añaden con su píldora «Cerrado». Sin eso la lista crecería para siempre
  //     con lo que ya no pide nada. La fila conserva su clase (`jobs-grupo-abrir`): la buscan por
  //     ella `guard:escalera-por-estado` y `censo:clics-del-80`.
  //   · El ESTADO ya no lo dice un rótulo: lo dice cada fila, con la píldora de la ficha (`jobRow`).
  const ahora = new Date();
  // SCRUM-2009 (D2-A) · las citas pasadas, lo primero: son lo que se ha quedado sin hacer.
  const SECUENCIA = ['vencida', 'en_curso', 'hoy', 'semana', 'sin', 'adelante', 'terminado'];
  const porTramo = new Map([...SECUENCIA, 'cerrado'].map((clave) => [clave, []]));
  for (const j of jobs) porTramo.get(grupoDeTrabajo(j, ahora)).push(j);
  const vivos = SECUENCIA.flatMap((clave) => porTramo.get(clave));
  const cerrados = porTramo.get('cerrado');

  const card = document.createElement('div');
  card.className = 'customers-card jobs-card';
  const scroll = document.createElement('div');
  scroll.className = 'table-scroll';
  card.appendChild(scroll);

  const table = document.createElement('table');
  // `table--trabajos` NO es un componente nuevo: es el modificador que le da a la columna de
  // técnicos su hueco en la card de móvil. Sin él habría que cambiar la rejilla COMPARTIDA y se
  // movían las cuatro listas hermanas de golpe.
  table.className = 'table table--cards-mobile table--trabajos';
  scroll.appendChild(table);

  const thead = document.createElement('thead');
  // Los rótulos son los que ya usan las listas hermanas en producción; «Técnicos» lo firmó el
  // fundador el 4-sep-2026 (regla 30, `docs/microcopy/`).
  //
  // ── SCRUM-816 · «ESTADO» Y «FECHA» ERAN LA MISMA PREGUNTA… MIENTRAS HUBO CABECERAS DE GRUPO ──
  // SCRUM-816 retiró el `<th>Estado</th>` porque el estado ya lo decía la cabecera del grupo, y
  // SCRUM-917c retiró la píldora «Sin agendar» por lo mismo (salía en 12 de 13 filas, todas bajo
  // «⏳ Sin agendar · 12»). Las dos decisiones descansaban en esas cabeceras. SCRUM-1725g las quita,
  // así que el estado VUELVE a la fila: sin rótulo y sin píldora no lo diría nadie.
  //
  // «Estado» es el `<th>` de Presupuestos y Albaranes. FIRMADO por el orquestador por delegación
  // del fundador (SCRUM-1656 c.21978), SCRUM-1725 c.22076, y registrado en `docs/microcopy/`.
  //
  // ── SCRUM-917c · «Técnicos» NO ES COLUMNA ─────────────────────────────────────────────────
  // Vive en la línea del cliente (ver `celdaTecnicos`). La alineación del importe está en la hoja.
  thead.innerHTML =
    '<tr><th>Cliente</th><th class="jobs-th-importe">Importe</th>'
    + '<th>Fecha</th><th>Estado</th><th>Acciones</th></tr>';
  table.appendChild(thead);
  // El `colSpan` de la fila «Ver N cerrados» se CUENTA de esta cabecera, no se escribe: dos números
  // a mano para lo mismo se descuadran (los dos `colSpan = 8` de SCRUM-584).
  const columnas = thead.querySelectorAll('th').length;

  const tbody = document.createElement('tbody');
  vivos.forEach((j) => tbody.appendChild(jobRow(j, container, equipo)));
  // SCRUM-1725i (P2 de c.22098) · quien pulsa la pestaña «Cerrado» ya ha pedido los cerrados: se
  // pintan directos. Detrás de «Ver N cerrados» le costarían dos pulsaciones para ver una lista.
  if (cerrados.length && cerradosALaVista) {
    cerrados.forEach((j) => tbody.appendChild(jobRow(j, container, equipo)));
  } else if (cerrados.length) {
    const tr = document.createElement('tr');
    tr.className = 'jobs-grupo-abrir';
    const td = document.createElement('td');
    td.colSpan = columnas;
    const btn = document.createElement('button');
    btn.className = 'btn-ghost btn-sm';
    btn.textContent = `Ver ${cerrados.length} cerrado${cerrados.length !== 1 ? 's' : ''}`;
    btn.addEventListener('click', () => {
      tr.remove();
      cerrados.forEach((j) => tbody.appendChild(jobRow(j, container, equipo)));
    });
    td.appendChild(btn);
    tr.appendChild(td);
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);

  list.appendChild(card);
}

// SCRUM-344 · SECCIÓN PROPIA DEL CIERRE — la excepción escrita en la regla 5: lo destructivo vive
// en el «⋮» SALVO los actos irreversibles, que van en su bloque CON SU EXPLICACIÓN. Aquí el riesgo
// no es el clic accidental (esconder), es NO ENTENDER lo que se hace (explicar).
//
// SE AVISA, NO SE IMPIDE (decisión del fundador): cerrar con saldo puede ser legítimo —cobraste por
// fuera, o lo das por perdido—. Impedirlo obligaría a marcar pagado lo que no se pagó para poder
// cerrar, y ensuciar el dato de cobro es peor que el problema que resuelve.
//
// LAS DOS CARAS: sin saldo por facturar la sección solo EXPLICA y cerrar sigue siendo UN clic, sin
// fricción nueva. La condición y el importe salen de `avisoCierreTrabajo` (jobsCierreTrabajo.js),
// que es la única copia de la regla; aquí no se decide nada.
//
// NI UNA PALABRA SUELTA: todo el texto visible sale de `CIERRE_TEXTOS` (regla 30, con guard). Lo
// único que esta función escribe es el IMPORTE, que es un número y no microcopy.
function jobCierreSection(j, patch) {
  const aviso = avisoCierreTrabajo(j);
  const importeFmt = fmtMoneyEs(aviso.importe, aviso.currency);

  const sec = document.createElement('div');
  sec.className = 'job-cierre';
  sec.style.cssText = 'border-top:1px solid var(--neutral-200);padding-top:12px;display:flex;flex-direction:column;gap:8px;align-items:flex-start';

  const titulo = document.createElement('div');
  titulo.style.cssText = 'font-size:12px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em';
  titulo.textContent = textoCierre('titulo', importeFmt);
  sec.appendChild(titulo);

  const explicacion = document.createElement('div');
  explicacion.style.cssText = 'font-size:12.5px;color:var(--muted);line-height:1.5';
  explicacion.textContent = textoCierre('explicacion', importeFmt);
  sec.appendChild(explicacion);

  if (aviso.haySaldoPendiente) {
    // Inventario AB3: `.alert.warning`, componente existente. Cero tokens nuevos.
    // El importe viaja DENTRO de la frase (va en la ranura, no en un elemento aparte): un número
    // suelto al lado de un aviso obliga al usuario a relacionarlos él.
    const banda = document.createElement('div');
    banda.className = 'alert warning';
    banda.style.cssText = 'width:100%;font-size:12.5px';
    banda.textContent = textoCierre('avisoSaldo', importeFmt);
    sec.appendChild(banda);
  }

  const btnCerrar = document.createElement('button');
  btnCerrar.className = 'btn-ghost btn-sm';
  // AB6 · objetivo al pulgar. `btn-sm` se queda en 30 px (styles.css:442) y esta es la acción que
  // no se puede deshacer: la que menos puede pulsarse por error de puntería.
  btnCerrar.style.minHeight = '44px';
  btnCerrar.textContent = textoCierre('boton', importeFmt);
  btnCerrar.addEventListener('click', deUnaVez(async () => { // SCRUM-1762bi · con la red lenta, un segundo toque no lo manda otra vez
    // AVISO, NO BLOQUEO: se puede seguir. Sin saldo no hay confirm — un clic, como siempre.
    if (aviso.haySaldoPendiente && !window.confirm(textoCierre('confirmar', importeFmt))) return;
    await patch({ status: 'cerrado' }, '🔒 Trabajo cerrado');
  }));
  sec.appendChild(btnCerrar);

  return sec;
}

// ── SCRUM-823 · `jobsModal` y `abrirAgendar` YA NO VIVEN AQUÍ ────────────────────────────────
//
// Se han mudado VERBATIM a `js/jobAgendar.js` (`abrirAgendarTrabajo`), y el motivo es el defecto
// de SCRUM-366 en espejo: viviendo dentro de esta vista, **el detalle del Trabajo no podía
// nombrarlas** — y por eso esta lista era el único sitio del producto donde se agendaba.
//
// Esta vista las sigue usando por el global, que es como se comparte todo en un panel sin bundler
// (regla 4). No cambia ni un comportamiento: cambia quién más puede alcanzarlas.


/**
 * Asignar técnicos SIN entrar en el Trabajo.
 *
 * 🔒 EL CANDADO. Se llega por el «⋯» y hay que CONFIRMAR: dos gestos deliberados, ninguno de
 * ellos el que abre el Trabajo. Una acción que modifica datos disparada con el gesto de navegar
 * se dispara sin querer, y el jefe no se entera hasta que el técnico aparece en una obra que no
 * era la suya. Y al guardar lo DICE — un cambio silencioso no se puede deshacer si no se ve.
 *
 * SUELO: con cero técnicos asignables no se abre un formulario vacío que no lleva a nada; se
 * dice que no hay a quién asignar.
 */
async function abrirAsignar(j, refrescar) {
  const alPulsar = pantallaDeAhora();
  let miembros = [];
  try {
    const r = await apiRequest('/admin/team');
    miembros = (Array.isArray(r) ? r : (r && r.miembros) || []).filter((m) => m && m.id != null);
  } catch {
    showToast('No se pudo cargar el equipo', 'error');
    return;
  }
  if (pantallaDeAhora() !== alPulsar) return; // SCRUM-1762bj · aún no se ha tocado nada: la ventana no se abre encima de otra pantalla

  const cuerpo = document.createElement('div');
  cuerpo.className = 'jobs-modal-cuerpo';

  if (!miembros.length) {
    const nada = document.createElement('div');
    nada.className = 'jobs-modal-vacio';
    nada.textContent = 'Todavía no tienes a nadie en el equipo a quien asignar este trabajo.';
    cuerpo.appendChild(nada);
    jobsModal('Técnicos', cuerpo, () => {});
    return;
  }

  const yaAsignados = new Set((Array.isArray(j.asignados) ? j.asignados : []).map((a) => String(a.id)));
  const casillas = [];
  for (const m of miembros) {
    const fila = document.createElement('label');
    fila.className = 'jobs-asignar-fila';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.value = String(m.id);
    cb.checked = yaAsignados.has(String(m.id));
    const txt = document.createElement('span');
    txt.textContent = m.name || ('#' + m.id);
    fila.appendChild(cb);
    fila.appendChild(txt);
    cuerpo.appendChild(fila);
    casillas.push(cb);
  }

  jobsModal('Técnicos', cuerpo, (pie, cerrar) => {
    const okAsignar = document.createElement('button');
    okAsignar.className = 'btn-primary btn-sm';
    okAsignar.textContent = 'Guardar';
    okAsignar.addEventListener('click', async () => {
      const ids = casillas.filter((c) => c.checked).map((c) => Number(c.value));
      okAsignar.disabled = true;
      try {
        await apiRequest(`/admin/jobs/${j.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ assignedUserIds: ids }),
        });
        cerrar();
        // Lo DICE: quién queda asignado, no un «guardado» mudo.
        const nombres = casillas.filter((c) => c.checked)
          .map((c) => (miembros.find((m) => String(m.id) === c.value) || {}).name)
          .filter(Boolean);
        showToast(nombres.length ? `✓ Técnicos: ${nombres.join(', ')}` : '✓ Sin asignar');
        refrescar();
      } catch (err) {
        okAsignar.disabled = false;
        avisoDeFallo('No se pudo guardar', err);
      }
    });
    pie.appendChild(okAsignar);
  });
}

/**
 * ═══ SCRUM-917c · LA CIFRA GRANDE ES LO QUE FALTA ════════════════════════════════════════════
 *
 * Hoy lo grande era el total del presupuesto y lo que falta iba debajo, pequeño y gris, y dicho al
 * revés: «0,00 € de 417,45 €» obliga a restar (medido: 9 de 13 filas empezaban así). La pregunta
 * del jefe es cuánto le deben, así que eso es lo grande y el total va debajo: «de 417,45 €».
 *
 * `faltaPorCobrarDe` es la MISMA resta que suman la cabecera de Terminados y la cifra «Por
 * cobrar»: la fila y las sumas no pueden contar cosas distintas. El total de referencia es
 * `importeReferencia`, el eje del chip de cobro (SCRUM-363), no el del presupuesto original.
 *
 * Los tres casos, con los textos firmados en el comentario 15881 de SCRUM-917:
 *   · falta algo      → «740,00 €» / «de 1.240,00 €»
 *   · no falta nada   → «✓ Cobrado» / «1.240,00 €»
 *   · no hay eje      → «Sin importe» (hoy era un «—» mudo). Llevaba debajo «no hay presupuesto
 *                       aceptado»: SCRUM-1725j (P3) la deja solo en la ficha.
 *
 * 🔴 Y UN CUARTO QUE NO SE CONSTRUYE: cobrado MAYOR que la referencia. Si cobrar de más es
 * legítimo o un defecto lo decide la Sesión 1, y hasta entonces esas filas se pintan COMO HOY
 * (orquestador, 18-sep-2026). Por eso `importeComoHoy` es el código de antes, sin tocar.
 */
function celdaImporte(j) {
  const td = document.createElement('td');
  td.className = 'cell-amount';
  const cur = j.quote?.currency || 'EUR';
  const falta = faltaPorCobrarDe(j);
  const cobrado = Number(j.totalCobrado || 0);
  const linea = (clase, texto) => {
    const d = document.createElement('div');
    d.className = clase;
    d.textContent = texto;
    td.appendChild(d);
  };
  if (falta === null) {
    // SCRUM-1725j · P3 (FIRMADO, SCRUM-1725 c.22098 por la delegación de SCRUM-1656 c.21978): en la
    // LISTA queda solo «Sin importe». La segunda frase («no hay presupuesto aceptado») salía en 8 de
    // 9 filas y daba tres renglones a una celda que no tenía cifra; el porqué se lee en la ficha.
    linea('jobs-importe-falta jobs-importe-sin', 'Sin importe');
  } else if (!veEstadoDeCobro(window.appUserRole)) {
    // SCRUM-1725 (D1) · el importe, sin lo que falta ni «de»: c.21547 deja el importe y quita el cobro.
    linea('jobs-importe-falta', fmtMoneyEs(j.importeReferencia, cur));
  } else if (cobrado > Number(j.importeReferencia) + 0.005) {
    importeComoHoy(td, j);
  } else if (falta <= 0) {
    linea('jobs-importe-falta jobs-importe-al-dia', '✓ Cobrado');
    linea('jobs-importe-de', fmtMoneyEs(j.importeReferencia, cur));
  } else {
    linea('jobs-importe-falta', fmtMoneyEs(falta, cur));
    linea('jobs-importe-de', `de ${fmtMoneyEs(j.importeReferencia, cur)}`);
  }
  return td;
}

/** El importe de antes de SCRUM-917c, VERBATIM. Sólo lo usa el caso que aún no se decide. */
function importeComoHoy(tdImporte, j) {
  const cobrado = Number(j.totalCobrado || 0);
  const cur = j.quote?.currency || 'EUR';
  const referencia = Number(j.importeReferencia ?? 0);
  const showCobro = !!j.estadoCobro && referencia > 0;
  if (j.quote) {
    const total = document.createElement('div');
    total.className = 'jobs-importe-total';
    total.textContent = fmtMoneyEs(j.quote.total, j.quote.currency);
    tdImporte.appendChild(total);
  } else {
    tdImporte.appendChild(document.createTextNode('—'));
  }
  if (showCobro) {
    const cob = document.createElement('div');
    cob.className = 'jobs-importe-cobrado';
    cob.textContent = `${fmtMoneyEs(cobrado, cur)} de ${fmtMoneyEs(referencia, cur)}`;
    tdImporte.appendChild(cob);
  }
}

/** SCRUM-2008 · los compañeros a quien el técnico puede pasar un trabajo; los carga renderJobsView. */
let companerosParaPasarEnLaLista = [];

/** SCRUM-1762bj · dónde se está ahora. La respuesta que llega tarde no pinta la lista ni abre una ventana encima de otra pantalla. */
const pantallaDeAhora = () => (window.location || {}).hash;

function jobRow(j, container, equipo) {
  const tr = document.createElement('tr');
  tr.className = 'jobs-fila';
  tr.setAttribute('data-trabajo', j.id); // SCRUM-1762bg · para devolver el foco a esta fila cuando la lista se repinta

  const fecha = j.scheduledAt
    ? new Date(j.scheduledAt).toLocaleString('es-ES', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '';

  const isTecnico = window.appUserRole === 'tecnico'; // SCRUM-89: el dinero es admin-only (403)

  const laLista = pantallaDeAhora();
  const repintarYa = (() => {
    const refresh = () => { if (pantallaDeAhora() === laLista) renderJobsView(container); };
    return refresh;
  })();
  // SCRUM-1762bl · se espera a que se deje de escribir en los filtros. El cobro no: usa `repintarYa`.
  const refresh = () => repintarAlSoltar(container, repintarYa);
  // SCRUM-1762bi · `alGuardar` corre solo si ha salido bien, y antes de repintar la lista.
  const patch = async (body, okMsg, alGuardar) => {
    try {
      await apiRequest(`/admin/jobs/${j.id}`, { method: 'PATCH', body: JSON.stringify(body) });
      if (okMsg) showToast(okMsg);
      if (alGuardar) alGuardar();
      refresh();
    } catch (err) {
      // SCRUM-1762bl · la respuesta no llegó: puede estar hecho. Se dice y se vuelve a leer del servidor.
      if (err && err.incierto) { avisarQueNoSeSabe(); if (alGuardar) alGuardar(); if (pantallaDeAhora() === laLista) refresh(); return; }
      // SCRUM-1762bj · si se ha ido, la pregunta no se le abre encima: se le dice que no se ha guardado.
      if (pantallaDeAhora() === laLista) if (preguntarSiTerminar(err, () => patch({ ...body, aunqueFalten: true }, okMsg))) return; // SCRUM-2198af
      if (err?.data?.error === 'invalid_transition') showToast('Ese cambio de estado no está permitido.', 'error');
      else avisoDeFallo('No se pudo guardar', err);
    }
  };

  // ① Cliente, y debajo lo que distingue la fila: el nombre del trabajo y quién lo ejecuta.
  //
  // SCRUM-917c · `tituloPropio` es el nombre que puso el profesional, crudo o `null` (servidor,
  // SCRUM-917d). NO se usa `titulo`, que cae al nombre del cliente cuando no hay otro y repetiría
  // la línea de encima. Los técnicos llegan aquí desde su columna, que desaparece.
  const tdCelda = document.createElement('td');
  tdCelda.className = 'cell-client';
  // ── SCRUM-1725j · EL CUERPO DE LA CELDA, Y LA CURA DEL CLIC EN LA FILA ─────────────────────────
  // Medido (`docs/master/evidencias/SCRUM-1725/c1725j-clic-antes.txt`): en 8 de 16 filas el CENTRO
  // de esta celda caía sobre el desplegable de técnicos, que no navega (y hace bien). Pulsar una
  // fila «en medio» abría un desplegable en vez del Trabajo. No se toca el `click` ni el candado:
  // el desplegable deja de ocupar el centro. Todo lo que la celda decía cuelga ahora de este
  // cuerpo, en el MISMO orden, y la hoja lo reparte en renglones (bloque «S4 · SCRUM-1725j»):
  // quién · qué · tipo y dirección en UN renglón gris, y los técnicos al final de ese renglón, en
  // la mitad derecha. Un `td` no puede ser rejilla sin dejar de ser celda; por eso hay cuerpo.
  const tdCliente = document.createElement('div');
  tdCliente.className = 'jobs-fila-cuerpo';
  tdCelda.appendChild(tdCliente);
  const nombre = document.createElement('b');
  nombre.className = 'jobs-fila-cliente';
  nombre.textContent = j.customer?.name || 'Cliente';
  nombre.title = nombre.textContent;
  tdCliente.appendChild(nombre);
  // SCRUM-1670c · QUÉ CLASE de trabajo es: el tipo de intervención elegido en el alta, entre el
  // cliente y la tarea. Se pinta el RÓTULO que da el servidor (`/admin/me` → `appTiposIntervencion`),
  // nunca una lista escrita aquí: sería una segunda fuente del vocabulario cerrado. Va sin rótulo
  // delante (decisión SCRUM-1670 c.22036: los tres valores se explican solos y en móvil la columna
  // mide unas 19 letras). Sin tipo, o con un valor que el vocabulario no conoce, no nace renglón:
  // el código crudo (`REPARACION_ASISTENCIA`) no es texto para nadie.
  const vocabularioDeTipos = Array.isArray(window.appTiposIntervencion) ? window.appTiposIntervencion : [];
  const tipoConocido = typeof j.tipoIntervencion === 'string' && j.tipoIntervencion
    ? vocabularioDeTipos.find((t) => t && t.valor === j.tipoIntervencion)
    : null;
  const rotuloDelTipo = tipoConocido && typeof tipoConocido.rotulo === 'string' ? tipoConocido.rotulo.trim() : '';
  if (rotuloDelTipo) {
    const tipo = document.createElement('div');
    tipo.className = 'jobs-fila-tipo';
    tipo.textContent = rotuloDelTipo;
    tipo.title = rotuloDelTipo;
    tdCliente.appendChild(tipo);
  }
  // SCRUM-1679 · QUÉ trabajo es, cuando no tiene nombre propio: la tarea («Qué hay que hacer»),
  // que es lo que el alta pide y lo que el operario ya ve en su parte. Sin esto, dos trabajos del
  // mismo cliente eran dos tarjetas iguales. Con nombre propio manda el nombre propio (917c) y la
  // tarea no se repite. Va por `textContent`: es texto del profesional. El recorte a dos líneas es
  // del CSS; `title` deja leerla entera sin abrir la ficha.
  const tarea = !j.tituloPropio && typeof j.queHayQueHacer === 'string' ? j.queHayQueHacer.trim() : '';
  if (tarea) {
    const q = document.createElement('div');
    q.className = 'jobs-fila-tarea';
    q.textContent = tarea;
    q.title = tarea;
    tdCliente.appendChild(q);
  }
  const piezas = [];
  if (j.tituloPropio) {
    const t = document.createElement('span');
    t.className = 'jobs-fila-trabajo';
    t.textContent = j.tituloPropio;
    piezas.push(t);
  }
  // Con equipo, el desplegable de SCRUM-816 (su candado y su vuelta atrás, intactos); sin equipo,
  // los nombres que consten, o nada.
  const tecnicos = celdaTecnicosConDesplegable(j, equipo, refresh);
  if (tecnicos) piezas.push(tecnicos);
  if (piezas.length) {
    const linea = document.createElement('div');
    linea.className = 'jobs-fila-linea';
    piezas.forEach((p, i) => {
      if (i) {
        const sep = document.createElement('span');
        sep.className = 'jobs-fila-sep';
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = '·';
        linea.appendChild(sep);
      }
      linea.appendChild(p);
    });
    tdCliente.appendChild(linea);
  }
  // SCRUM-1679 · DÓNDE es. La dirección del trabajo ya viaja en la lista; se pinta al final de la
  // celda (quién · qué · quién lo hace · dónde) y sólo si existe.
  const direccion = typeof j.direccion === 'string' ? j.direccion.trim() : '';
  if (direccion) {
    const d = document.createElement('div');
    d.className = 'jobs-fila-direccion';
    d.textContent = direccion;
    d.title = direccion;
    tdCliente.appendChild(d);
  }
  tr.appendChild(tdCelda);

  // ② Importe
  tr.appendChild(celdaImporte(j));

  // ── ④ CUÁNDO — la columna que antes eran dos ────────────────────────────────────────────
  //
  // SCRUM-816. Aquí vivían ESTADO y FECHA, una al lado de la otra, contestando lo mismo. Y en la
  // celda de ESTADO se apilaban DOS insignias de dimensiones distintas: una de agenda
  // (`SIN AGENDAR`) y otra de cobro (`PARCIAL`). Apiladas no se leía ninguna.
  //
  // 🔴 EL COBRO NO SE PIERDE, SE DEJA DE REPETIR. Ya estaba dicho dos columnas antes, y mejor:
  // «597,14 € de 1.194,27 €» en la celda de IMPORTE, que es la línea que se pinta justo arriba.
  // La insignia decía lo mismo con una palabra en vez de con las dos cifras. El control de que no
  // se pierde está escrito como test: con eje de cobro, la fila SIGUE diciendo cuánto va cobrado.
  //
  // ── SCRUM-917c · Y SIN FECHA, NADA ────────────────────────────────────────────────────────
  // Aquí iba una píldora «Sin agendar» cuando no había fecha. Medido en staging el 17-sep-2026:
  // salía en 12 de 13 filas, y las doce vivían bajo la cabecera «⏳ Sin agendar · 12», tres
  // píxeles más arriba. SCRUM-816 fundió ESTADO y FECHA porque FECHA salía vacía en 11 de 12
  // filas; hoy ya no estaba vacía, pero repetía su cabecera en 12 de 13 — cambió el relleno, no el
  // problema. El grupo ya lo dice; la fila no lo repite.
  const tdFecha = document.createElement('td');
  tdFecha.className = 'cell-date';
  if (j.scheduledAt) {
    // SCRUM-1725j · el MISMO texto, en un renglón y con la hora en gris: el día manda, la hora
    // acompaña. Se parte por la última coma del formato; si un día no la trae, va entero.
    const corte = fecha.lastIndexOf(', ');
    const dia = document.createElement('span');
    dia.className = 'jobs-fecha-dia';
    dia.textContent = corte > 0 ? fecha.slice(0, corte) : fecha;
    tdFecha.appendChild(dia);
    if (corte > 0) {
      const hora = document.createElement('span');
      hora.className = 'jobs-fecha-hora';
      hora.textContent = fecha.slice(corte);
      tdFecha.appendChild(hora);
    }
    // SCRUM-2009 (D2-A) · «Cita pasada» (T2, firmado en SCRUM-2006 c.23354), junto a la fecha que
    // califica y en rojo suave (`status-pill-rejected`, la píldora de la casa para «mal»). Va en la
    // celda de la FECHA y no en la del estado: el estado sigue diciendo «Agendado», que es verdad;
    // lo que ya no vale es la fecha.
    // (SCRUM-2010 B1: la píldora ya dice «Por hacer»; la fecha, y su «Cita pasada», es el DATO.)
    if (citaPasada(j, new Date())) {
      const vencida = document.createElement('span');
      vencida.className = 'status-pill status-pill-rejected jobs-cita-pasada';
      vencida.textContent = 'Cita pasada';
      tdFecha.appendChild(vencida);
    }
  } else if (JOBS_ESTADO_POR_HACER.includes(j.status)) {
    // SCRUM-2010 B1 · LA FECHA ES UN DATO: un «Por hacer» sin fecha lo DICE, porque la píldora ya no
    // distingue «Sin agendar» de «Agendado». «Sin fecha» la firmó el orquestador por delegación
    // (SCRUM-1656, 11-dic-2026); no es firma del fundador. Solo en «Por hacer»: lo empezado ya tiene
    // fecha (la del alta, SCRUM-1900b), y repetir un rótulo en cada fila es lo que retiró 917c.
    const sinFecha = document.createElement('span');
    sinFecha.className = 'jobs-fecha-dia';
    sinFecha.textContent = 'Sin fecha';
    tdFecha.appendChild(sinFecha);
  }
  tr.appendChild(tdFecha);

  // ── SCRUM-1725g · EL ESTADO, EN LA FILA ───────────────────────────────────────────────────
  // «El grupo ya lo dice» dejó de ser verdad: la lista es plana y no hay grupo que lo diga. La
  // píldora vuelve, y es LA DE LA FICHA —`jobStatusMeta` (api.js), la única copia de la etiqueta y
  // de su clase—: «Sin agendar», «Agendado», «En curso», «Terminado», «Cerrado». Ni un literal
  // escrito aquí. Es el estado de la FSM, no el de cobro: el cobro sigue en la celda de IMPORTE
  // («X de Y»), que es donde SCRUM-816 lo dejó dicho con las dos cifras.
  // Misma celda y misma clase que Presupuestos y Albaranes (`cell-status`): la rejilla compartida
  // de la tarjeta de móvil ya sabe dónde va.
  const tdEstado = document.createElement('td');
  tdEstado.className = 'cell-status';
  const metaDelEstado = typeof jobStatusMeta === 'function' ? jobStatusMeta(j.status) : null;
  if (metaDelEstado) {
    const pildora = document.createElement('span');
    pildora.className = 'status-pill ' + metaDelEstado.pillClass;
    pildora.textContent = metaDelEstado.label;
    tdEstado.appendChild(pildora);
  }
  tr.appendChild(tdEstado);

  // ⑤ Acción principal + el «⋯»
  const tdAcc = document.createElement('td');
  tdAcc.className = 'cell-actions';
  // SCRUM-1562f · la celda lleva DOS zonas: «Ver detalle» (mirar) y `.jobs-acciones` (actuar). Ver
  // el porqué junto a `bDetalle`, más abajo.
  const celda = document.createElement('div');
  celda.className = 'jobs-celda-acciones';
  tdAcc.appendChild(celda);
  const caja = document.createElement('div');
  caja.className = 'jobs-acciones';

  // 🔴 DOS BOTONES CON EL MISMO RÓTULO, uno que navega y otro que cobra. `jobNextAction` devuelve
  // `💰 Cobrar el resto (importe)` para un terminado con saldo — la MISMA cadena que el botón de
  // ejecutar de abajo—, así que la fila sacaba el par y no había forma de saber cuál hacía qué.
  // Se queda el que EJECUTA: el detalle está a un clic en la propia fila.
  //
  // SCRUM-1205 · y SOLO si este profesional puede facturar: `collect-rest` emite una factura y en modo
  // justificante corta con 409 `facturacion_no_disponible`. Mismo criterio que la ficha
  // (`jobNextAction`, SCRUM-1160), que falla cerrado con el modo desconocido. Sin él, `siguiente` ya
  // se salta el cobro y la escalera sigue, así que la fila no se queda con un botón muerto.
  const puedeFacturar = typeof window.facturaFiscalDisponible === 'function' && window.facturaFiscalDisponible();
  const cobraAqui = puedeFacturar && j.status === 'terminado' && j.remaining && j.remaining.amount > 0;
  const siguiente = typeof jobNextAction === 'function' ? jobNextAction(j, !isTecnico) : null;
  // (SCRUM-1739 llevaba aquí la cuenta de si la rellena era la de la escalera, para montarla delante
  // de «Ver detalle». Con el orden fijo de SCRUM-1725j la caja va SIEMPRE delante y la cuenta sobra.)
  // SCRUM-1725j · P4: la acción de la escalera que BAJA al «⋯» (ver dónde se monta el menú).
  let escaleraAlMenu = null;
  if (siguiente && !cobraAqui) {
    const bSiguiente = document.createElement('button');
    // Identidad, no peso ni sitio (como `data-accion="cta"` en la ficha, SCRUM-1725h): es la acción
    // de la escalera esté en la fila o dentro del «⋯».
    bSiguiente.dataset.accion = 'escalera';
    // ── SCRUM-917c · SECUNDARIA: UNA SOLA PRIMARIA EN LA LISTA, Y ES LA DEL DINERO ─────────────
    // Medido en staging el 17-sep-2026: doce «Agendar» verdes idénticos en la misma pantalla. Si
    // todo es primario, nada lo es. La acción NO cambia —la misma escalera, el mismo sitio, el
    // mismo ejecutor—; cambia cuánto pesa. La primaria se reserva para «💰 Cobrar el resto», que
    // es el momento del dinero (AB1).
    bSiguiente.className = 'btn-secondary btn-sm';
    // ── SCRUM-1739 · …SALVO «▶ Empezar»: COMO MUCHO UNA RELLENA POR TARJETA, EL PASO DE HOY ────
    // Regla reconciliada (SCRUM-1739 c.22030, por la delegación de SCRUM-1656 c.21978). La letra de
    // 917c (prototipo aprobado, c.15876) ya no describía la lista desde que N1 (SCRUM-1700) puso
    // «Abrir parte» rellena en EN CURSO: el operario veía su paso de hoy relleno en una tarjeta y
    // con contorno en la de al lado. Lo que queda: como mucho UNA rellena por tarjeta, y es el paso
    // que hace avanzar el trabajo HOY → «▶ Empezar» en el agendado PARA HOY, «Abrir parte» en el
    // en curso, «💰 Cobrar el resto» en el terminado con importe.
    // «Agendar» NO: sigue secundaria, que es exactamente el caso de los doce verdes de arriba. Y el
    // «▶ Empezar» de un agendado para OTRO día, tampoco: no es el paso de hoy, y así el riesgo
    // declarado en c.22030 —un día con muchos agendados pinta varios— queda acotado al grupo
    // «📅 Hoy». «Hoy» lo decide `grupoDeTrabajo`, la MISMA regla que la cabecera del grupo y que la
    // cifra «Para hoy»: una fila rellena fuera del grupo «Hoy» sería una segunda definición de hoy.
    // Va en su propia asignación, con el literal entero, para que el censo de SCRUM-412 lo VEA.
    // SCRUM-1900c · «▶ Empezar» ya no existe (variante B, SCRUM-1900 c.23099): el paso de hoy de un
    // trabajo sin terminar es «Abrir parte», la puerta al parte de abajo. La escalera ya no da relleno.
    bSiguiente.textContent = siguiente.label;
    // ── SCRUM-823 · «Agendar» SE EJECUTA AQUÍ, no lleva al detalle ─────────────────────────────
    //
    // El resto de acciones de la escalera abren el Trabajo, y está bien: firmar, emitir o crear un
    // albarán se hacen mirando el documento. Agendar no: es la agenda del día, y el jefe la reparte
    // sobre la lista entera. Mandarlo al detalle para poner una fecha y volver es justo el paseo que
    // esta pantalla existe para ahorrar.
    //
    // 🔒 Y NO LEVANTA EL CANDADO DE SCRUM-727: sigue siendo un `<button>`, un gesto distinto del
    // que navega —el clic en la fila—. Además pide fecha y hay que confirmar.
    //
    // SCRUM-1900c · aquí también se ejecutaba «▶ Empezar», un PATCH de un clic que este comentario
    // llamaba «reversible»; la FSM no deja volver de `en_curso` (SCRUM-1909). El paso ya no existe:
    // empezar es abrir el primer parte (variante B, SCRUM-1900 c.23099). Y sigue en pie lo de
    // SCRUM-344: 🔒 un acto irreversible no puede ser nunca la acción principal de una fila.
    if (siguiente.kind === 'agendar' && typeof abrirAgendarTrabajo === 'function') {
      bSiguiente.addEventListener('click', () => abrirAgendarTrabajo(j, patch));
    } else {
      // SCRUM-727 · `jobs-detail`, en plural. En singular el router caía en su `default:` y este
      // botón —el del dinero— dejaba al usuario en Inicio, sin aviso ni traza.
      bSiguiente.addEventListener('click', () => {
        if (window.renderAppView) window.renderAppView('jobs-detail', { jobId: j.id });
      });
    }
    // ── SCRUM-1725j · P4 (c.22098): EN CURSO, EL SEGUNDO BOTÓN BAJA AL «⋯» ─────────────────────
    // La fila EN CURSO llevaba cuatro controles («Abrir parte» · «Ver detalle» · «+ Nuevo albarán»
    // o «Emitir albarán» · «⋯») y era la única que partía en dos renglones. El paso de hoy en obra
    // es el parte (N1, SCRUM-1700): es la rellena y se queda. El albarán sigue a UN gesto, primero
    // del «⋯», con su mismo rótulo y su mismo destino; para todos los roles. Solo baja ESTE: una
    // rellena de la escalera (1739) nunca se esconde.
    //
    // SCRUM-1900c · …y LO MISMO EN TODA FILA CON «Abrir parte». Con la variante B (SCRUM-1900 c.23099)
    // el parte es el paso del trabajo también sin agendar y agendado, así que la fila sin agendar
    // tendría cuatro controles («Abrir parte» · «Agendar» · «Ver detalle» · «⋯»). «Agendar» baja al
    // «⋯», primero, con su identidad: agendar pasa a ser opcional (fila L firmada, uso nº25), y el
    // plan aprobado lo deja en secundaria (SCRUM-1656 c.23114). El «⋯» ya traía su «Agendar»: no se
    // repite (ver la entrada de abajo).
    const conPuertaAlParte = Array.isArray(window.ESTADOS_CON_PUERTA_AL_PARTE)
      && window.ESTADOS_CON_PUERTA_AL_PARTE.includes(j.status);
    if (j.status === 'en_curso' || conPuertaAlParte) {
      bSiguiente.className = 'btn-ghost btn-sm';
      escaleraAlMenu = bSiguiente;
    } else {
      caja.appendChild(bSiguiente);
    }
  }

  if (cobraAqui) {
    const cobrarBtn = document.createElement('button');
    cobrarBtn.className = 'btn-primary btn-sm';
    cobrarBtn.textContent = `💰 Cobrar el resto (${fmtMoneyEs(j.remaining.amount, j.remaining.currency)})`;
    cobrarBtn.addEventListener('click', async (ev) => {
      const b = ev.currentTarget;
      const refresh = repintarYa; // SCRUM-1762bl · un botón de cobro ya usado no se queda a la vista
      // SCRUM-2169 · crea una factura y manda un WhatsApp: se pregunta antes, como en la ficha del trabajo. Sin
      // confirmar (o sin la pieza cargada) no se crea ni se manda nada.
      const cli = j.customer || {};
      tragarElRepetidoDelEnvio(); // SCRUM-1762ao · y al contestar, abajo
      const confirmado = typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
        que: 'cobro', canal: 'whatsapp', nombre: cli.name, contacto: window.numeroDeWhatsApp(cli), antes: window.antesDeCobrar(j), junto: b, donde: caja,
      });
      tragarElRepetidoDelEnvio();
      if (!confirmado) return;
      const rotulo = b.textContent;
      b.disabled = true; b.textContent = 'Enviando…';
      const fin = ponerEnMarcha('cobrar:' + j.id);
      try {
        const r = await apiRequest(`/admin/jobs/${j.id}/collect-rest`, { method: 'POST', body: j.siguienteCobro ? JSON.stringify({ quoteId: j.siguienteCobro.quoteId, tramo: j.siguienteCobro.tramo, importe: j.siguienteCobro.importe }) : undefined });
        fin(true);
        const waSent = waCollectRestSent(r.whatsapp);
        showToast(waSent
          ? `💰 Enlace de cobro enviado (${fmtMoneyEs(r.amount, r.currency)})`
          : 'Cobro creado — el WhatsApp falló, reenvíalo desde Cobros', waSent ? 'ok' : 'warn');
        refresh();
      } catch (err) {
        fin(false);
        // SCRUM-1205 · CINTURÓN: si aun así llega el 409 `facturacion_no_disponible` (o un `message`
        // con el marcador), sale el texto FIRMADO de SCRUM-1160, nunca el del servidor.
        // `textoDeErrorDeFacturar` devuelve el `message` tal cual cuando es firmado: si lo cambió, es
        // que era el de «aquí no se factura».
        const data = err && err.data;
        const firmado = data && typeof window.textoDeErrorDeFacturar === 'function'
          ? window.textoDeErrorDeFacturar(data, null) : null;
        if (firmado && firmado !== data.message) showToast(firmado, 'error');
        else if (envioSinRespuestaClara(err)) showToast(ENVIO_NO_SE_SABE.cobro, 'warn'); // SCRUM-2202k · puede haber salido
        else avisoDeFallo('No se pudo generar el cobro', err);
        // SCRUM-1986m · los plazos ya no son los de esta fila: se recarga, para no volver a preguntar con otro importe.
        if (err && err.status === 409 && err.code === 'trabajo_cambiado' && b.isConnected !== false) { refresh(); return; }
        b.disabled = false; b.textContent = rotulo; // SCRUM-2174 · si no, se queda en «Enviando…» y sin importe
      }
    });
    caja.appendChild(cobrarBtn);
    if (isTecnico) { lockActionForRole(cobrarBtn); caja.appendChild(roleLockedNote()); } else seguirEnMarcha('cobrar:' + j.id, cobrarBtn, 'Enviando…');
  }

  // ── El «⋯»: TODO lo que modifica el Trabajo vive aquí ────────────────────────────────────
  const menu = [];
  if (escaleraAlMenu) menu.push(escaleraAlMenu);
  const opcion = (texto, fn) => {
    const b = document.createElement('button');
    b.className = 'btn-ghost btn-sm';
    b.textContent = texto;
    b.addEventListener('click', fn);
    menu.push(b);
    return b;
  };

  // SCRUM-2008 (cierra SCRUM-1738) · al técnico, «Técnicos» abría el selector del jefe, que pide
  // /admin/team (403). En su lugar, y solo si se puede (`puedeOfrecerPasar`), «Pasar a otro técnico».
  if (!isTecnico) {
    opcion('Técnicos', () => abrirAsignar(j, refresh));
  } else if (typeof puedeOfrecerPasar === 'function' && puedeOfrecerPasar(j, companerosParaPasarEnLaLista)) {
    opcion(TEXTOS_PASAR_TRABAJO.opcion, () => abrirPasarTrabajo(j, companerosParaPasarEnLaLista,
      (a) => apiRequest(`/admin/jobs/${j.id}/pasar`, { method: 'POST', body: JSON.stringify({ a }) }), refresh));
  }

  if (j.status === 'pendiente_agendar' || j.status === 'agendado') {
    // SCRUM-823 · la entrada del «⋯» SE QUEDA, y no es un duplicado del botón nuevo: para un
    // Trabajo `agendado` la primaria es su documento, así que **«Reagendar» sólo existe aquí**.
    // Retirarla habría borrado la única forma de cambiar una fecha ya puesta.
    // SCRUM-1900c · si la escalera ya bajó su «Agendar» al «⋯» (arriba), no se pinta otro igual.
    const agendarYaEnElMenu = escaleraAlMenu && escaleraAlMenu.textContent === 'Agendar';
    if (!agendarYaEnElMenu) opcion(j.status === 'agendado' ? 'Reagendar' : 'Agendar', () => abrirAgendarTrabajo(j, patch));
  }
  if (j.status === 'agendado') {
    // SCRUM-1900c · aquí estaba «▶ Empezar» (SCRUM-727b). Sale también del «⋯»: con la variante B
    // (SCRUM-1900 c.23099) empezar es abrir el primer parte, y no queda otra puerta a `en_curso`.
    const ics = document.createElement('a');
    ics.className = 'btn-ghost btn-sm';
    ics.href = `/admin/jobs/${j.id}/ics`;
    ics.textContent = '📆 Añadir a mi calendario';
    menu.push(ics);
  }
  if (j.status === 'en_curso') {
    opcion('✅ Marcar terminado', deUnaVez(() => patch({ status: 'terminado' }, '✅ Trabajo terminado')));
  }
  // Cerrar es el único acto IRREVERSIBLE de la FSM y su explicación no se esconde: se abre en el
  // modal ENTERA, con los textos de `CIERRE_TEXTOS` tal cual (regla 30). Cambia el sitio, no una
  // palabra: aquí el riesgo no es el clic accidental, es no entender lo que se hace.
  if (typeof puedeCerrarTrabajo === 'function' && puedeCerrarTrabajo(j)) {
    opcion('Cerrar trabajo', () => {
      const cuerpo = document.createElement('div');
      cuerpo.className = 'jobs-modal-cuerpo';
      // SCRUM-1762bi · cerrado el trabajo, el aviso se quita. Si falla, se queda: el fallo se lee encima y se puede volver a intentar.
      let cerrarAviso = null;
      cuerpo.appendChild(jobCierreSection(j, (body, okMsg) => patch(body, okMsg, () => cerrarAviso())));
      cerrarAviso = jobsModal('Cerrar trabajo', cuerpo, () => {});
    });
  }

  // ── SCRUM-1562 · LA FICHA, TAMBIÉN SIN RATÓN ──────────────────────────────────────────────
  // El clic en la fila abre el Trabajo, pero un `<tr>` no recibe foco ni teclas. Y los botones de
  // arriba no lo suplen: «Agendar», «▶ Empezar» y «💰 Cobrar el resto» ejecutan aquí, y los que sí
  // llevan a la ficha («+ Nuevo albarán»…) prometen otra cosa en el rótulo. Medido el 18-oct-2026
  // con la sonda de S3. Se resuelve como Presupuestos (`quotesListView.js`, «Ver detalle») y
  // Clientes («📊 Historial»): un control NATIVO dentro de la fila, con el rótulo que ya usa la
  // lista hermana. No se le da `role` a la fila: un `<tr>` con `role=button` deja de ser una fila
  // de tabla para quien la oye.
  //
  // Fantasma, no secundaria: la jerarquía de SCRUM-917c no cambia —la primaria sigue siendo la del
  // dinero, y la acción de la escalera sigue pesando más que mirar—. El clic en la fila se queda.
  // `stopPropagation`, como Presupuestos: no navega dos veces aunque la guarda de abajo dejara de
  // reconocer este botón.
  //
  // ── SCRUM-1562f · …Y FUERA DE `.jobs-acciones` ─────────────────────────────────────────────
  // `.jobs-acciones` es la acción de la ESCALERA: la que cambia con el estado del Trabajo, y la que
  // `guard:escalera-por-estado` compara con la del detalle. «Ver detalle» sale igual en los cinco
  // estados, así que no es la acción de la fila: dentro de esa caja, en un Trabajo CERRADO era el
  // único botón y la lista «proponía» algo que el detalle no propone. Decisión (a) del fundador,
  // SCRUM-1570 c.20161: sale de la caja y el guard no se toca. Sigue siendo el MISMO `<button>`
  // nativo en la misma celda —el teclado de SCRUM-1562 no cambia— y va DELANTE, como en
  // Presupuestos, para que el «⋯» siga cerrando la fila.
  // ── 🔴 SCRUM-1700 · N1 «Abrir parte»: EN OBRA, EL DOCUMENTO ES EL PARTE ──────────────────────
  // Texto FIRMADO (tanda N1-N13 de SCRUM-1686, c.21470): botón principal del Trabajo EN CURSO. Es
  // lo primero que ve el operario del piloto (D1 de SCRUM-1686: en obra, un documento, el parte).
  //
  // FUERA de `.jobs-acciones`, como «Ver detalle» (SCRUM-1562f): esa caja es la ESCALERA
  // (`jobNextAction`), compartida con el detalle y comparada por `guard:escalera-por-estado`.
  // Esto no la cambia ni la sustituye: es la puerta directa al parte desde la lista.
  //
  // ABRE EL BORRADOR DE ESTE TRABAJO, Y SI NO HAY, CREA EL DE ESTA VISITA (D2: un parte por
  // visita). Ni uno nuevo cada vez que se pulsa, ni abrir el FIRMADO de la visita anterior —que ya
  // no se puede tocar— para apuntar lo de hoy.
  //
  // ── SCRUM-1900c · …Y AHORA ES EL PASO DEL TRABAJO HASTA QUE SE TERMINA (variante B) ─────────────
  // Abrir el primer parte EMPIEZA el trabajo (SCRUM-1900 c.23099; servidor en SCRUM-1900b), así que
  // la puerta se ofrece, rellena, en `pendiente_agendar`, `agendado` y `en_curso` — los mismos tres
  // estados y el mismo rótulo que en la ficha (`ESTADOS_CON_PUERTA_AL_PARTE`). Qué abre o crea lo
  // decide `abrirParteDelTrabajo` (jobDocsReparto.js), UNA función para las dos puertas: antes esta
  // abría CUALQUIER borrador, también el de otra visita; ahora sólo el de hoy, como la ficha.
  if (Array.isArray(window.ESTADOS_CON_PUERTA_AL_PARTE) && window.ESTADOS_CON_PUERTA_AL_PARTE.includes(j.status)
      && typeof window.abrirParteDelTrabajo === 'function') {
    const bParte = document.createElement('button');
    // Se OFRECE en los tres estados; se RELLENA sólo donde es el paso de HOY (regla viva de SCRUM-1739
    // c.22030: como mucho una rellena por tarjeta, la del trabajo de hoy): en curso, y agendado PARA
    // HOY según `grupoDeTrabajo` (la misma regla que el grupo «📅 Hoy» y la cifra «Para hoy»). Sin
    // agendar y agendado otro día van con contorno: si no, doce trabajos sin agendar serían los «doce
    // verdes» que midió 917c. En la ficha, una por pantalla, va rellena en los tres. Aprobado por el
    // orquestador por delegación, SCRUM-1656 c.23119 (uso nº30).
    const esElPasoDeHoy = j.status === 'en_curso' || grupoDeTrabajo(j, new Date()) === 'hoy';
    // Va en su propia asignación, con el literal entero, para que el censo de SCRUM-412 lo VEA.
    bParte.className = 'btn-secondary btn-sm';
    if (esElPasoDeHoy) bParte.className = 'btn-primary btn-sm';
    bParte.setAttribute('data-abrir-parte', '1');
    bParte.dataset.filaNoNavega = '1';
    bParte.textContent = 'Abrir parte';
    // El MISMO aviso, literal, que la puerta del detalle (`jobDetailView.js`, SCRUM-652).
    const avisarDelFallo = () => {
      if (typeof showToast === 'function') showToast('No se ha podido abrir el parte. Vuelve a intentarlo.', 'warn');
    };
    bParte.addEventListener('click', (e) => {
      e.stopPropagation();
      window.abrirParteDelTrabajo(j, { boton: bParte, avisarDelFallo });
    });
    celda.appendChild(bParte);
  }

  const bDetalle = document.createElement('button');
  bDetalle.className = 'btn-ghost btn-sm';
  bDetalle.textContent = 'Ver detalle';
  bDetalle.addEventListener('click', (e) => {
    e.stopPropagation();
    if (window.renderAppView) window.renderAppView('jobs-detail', { jobId: j.id });
  });
  // ── SCRUM-1739 · LA RELLENA VA PRIMERA, EN EL DOM Y NO SOLO A LA VISTA ───────────────────────
  // Medido en yaqu.app el 16-nov-2026 (recorrido H6 del operario): en EN CURSO «Abrir parte» abría
  // la tarjeta, y en el agendado «▶ Empezar» iba detrás de «Ver detalle». Cuando la rellena es la
  // acción de la escalera, su caja se monta DELANTE de «Ver detalle». Se cambia el orden del DOM y
  // no un `order` de CSS: el foco del teclado sigue el orden que se ve (SCRUM-1562).
  // El «⋯» sigue CERRANDO la fila (SCRUM-1562f): en ese caso cuelga de la celda, detrás de «Ver
  // detalle», y no de la caja. Los guards lo buscan por la FILA (`tr .overflow-trigger`) y la
  // escalera sigue siendo `.jobs-acciones > button`: ninguno de los dos cambia.
  //
  // ── SCRUM-1725j · ORDEN FIJO: [el paso] · «Ver detalle» · «⋯», SIEMPRE ───────────────────────
  // Hasta aquí había dos órdenes: con rellena iba la caja delante, y sin ella «Ver detalle» abría
  // la celda y el «⋯» colgaba de la caja. Fila a fila, «Ver detalle» bailaba de sitio. Ahora la
  // celda se alinea a la derecha y el orden es uno: «Ver detalle» y «⋯» caen en la misma vertical
  // en todas las filas, y lo que cambia de ancho —el paso— queda a su izquierda. Sigue siendo el
  // orden del DOM (el del foco), sin `order` en la hoja. La caja de la escalera se monta aunque
  // esté vacía (cerrado, o EN CURSO desde P4): los guards cuentan UNA por fila.
  const tresPuntos = menu.length && typeof overflowMenu === 'function' ? overflowMenu(menu) : null;
  celda.appendChild(caja);
  celda.appendChild(bDetalle);
  if (tresPuntos) celda.appendChild(tresPuntos);
  tr.appendChild(tdAcc);

  // La fila abre el Trabajo. Los controles de dentro NO disparan la navegación (guard por
  // target, igual que hacía la tarjeta): sin esto, pulsar «Técnicos» te llevaría al detalle.
  //
  // 🔴 SCRUM-816 · LA GUARDA PREGUNTA POR EL HECHO, NO POR LA FORMA. La lista de etiquetas de
  // abajo se queda —cubre los controles que ya existían— pero no basta: el desplegable de
  // técnicos tiene un `<summary>` y un `<div>` que NO son ninguna de esas seis etiquetas, así que
  // pulsar el hueco entre dos nombres habría navegado al Trabajo en mitad de una asignación.
  // `[data-fila-no-navega]` lo declara el propio control, y por eso un control futuro entra solo:
  // 🔒 una lista de etiquetas se satisface dejando de enumerar.
  tr.addEventListener('click', (e) => {
    if (e.target.closest('[data-fila-no-navega]')) return;
    if (e.target.closest('button, a, input, textarea, select, label')) return;
    if (window.renderAppView) window.renderAppView('jobs-detail', { jobId: j.id });
  });

  return tr;
}
