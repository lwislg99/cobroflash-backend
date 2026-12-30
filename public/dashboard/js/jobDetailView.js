// public/dashboard/js/jobDetailView.js — SCRUM-12 (TRABAJO-3)
// Detalle del Trabajo: cabecera (totales + semáforo + barra) → timeline de documentos
// (lista cronológica, patrón customerDetailView) → bloque de cobros (tramos). Layout
// canónico .detail-page. Endpoint solo-lectura GET /admin/jobs/:id.
// ⚠️ Las ACCIONES DE COBRO se renderizan pero se CABLEAN en el paso 3 (STOP AA1.4).

// SCRUM-30: el pill de cobro usa el helper compartido cobroPillClass (api.js); antes duplicado aquí.

// SCRUM-2183: el estado de la factura lo dice `invoiceStatusMeta` (api.js); la copia que vivía aquí
// pintaba «Pendiente» una factura anulada.
// Tipo de documento (copy ya usado en invoiceDetailView).
//
// SCRUM-319 (G4): el RÓTULO se queda aquí —es microcopy— pero la CLASIFICACIÓN se delega en
// `tipoDeFactura` (jobDocsReparto.js). Antes esta función era la única que sabía distinguir un
// justificante de una factura; el reparto habría necesitado su propia copia de esa condición, y
// serían dos sitios decidiendo lo mismo sobre documentos con significados legales distintos.
const JOBDET_DOC_ROTULO = { rectificativa: 'Rectificativa', justificante: 'Justificante', factura: 'Factura' };
function jobDetDocLabel(inv) {
  return JOBDET_DOC_ROTULO[typeof tipoDeFactura === 'function' ? tipoDeFactura(inv) : 'factura'];
}
// SCRUM-14: estado del albarán → copy canónico (brief; regla 30) + pill del inventario AB3.
const JOBDET_ALB_PILL = { borrador: 'status-pill-draft', emitido: 'status-pill-pending', firmado: 'status-pill-accepted' };
function jobDetAlbEstado(e) {
  return e === 'firmado' ? 'Firmado' : e === 'emitido' ? 'Emitido' : 'Borrador';
}
/**
 * SCRUM-1233j · UN SOLO SITIO que compone «<rótulo>: <mensaje>» para los cuatro avisos de esta
 * pantalla que pintaban `(e?.data?.message || e.message)` crudo: con un 500 sin `data.message`
 * eso enseñaba «No se pudo crear el albarán: API 500: internal_error» — la tripa del sistema,
 * detrás de dos puntos, delante de un profesional.
 *
 * Mismo patrón que `avisoDeFallo` (jobsView.js:397): el detalle sale de `mensajeParaPersona`
 * (api.js), que SOLO deja pasar la frase que el servidor escribió para una persona. Sin ella, el
 * rótulo se pinta SOLO, sin los dos puntos — prefijo exacto de lo que ya se pintaba antes.
 *
 * @param {string} rotulo el texto aprobado que ya pintaba cada sitio (regla 30: no se estrena).
 * @param {any} err el error capturado.
 * @returns {string}
 */
function mensajeDeFallo(rotulo, err) {
  const detalle = mensajeParaPersona(err, '');
  return detalle ? rotulo + ': ' + detalle : rotulo;
}

// ── SCRUM-2007b · ELIMINAR UN TRABAJO VACÍO (la pantalla; el servidor es #3624) ─────────────────────
// T3 y T4: LITERALES firmados por el fundador (SCRUM-2006 c.23354, D6 «tal cual»; panel `decisiones-1-11`,
// respuesta `todo-a`, 2026-12-10T18:06:21.009Z). T5 no vive aquí: lo manda el servidor en el 409 y se pinta
// su `message` (contrato en docs/master/SCRUM-2007.md). «Cancelar» lo pone `jobsModal`, como en todos sus modales.
const TEXTOS_ELIMINAR_TRABAJO = Object.freeze({
  boton: 'Eliminar trabajo',                                             // T3
  pregunta: '¿Eliminar este trabajo?',                                   // T4
  explicacion: 'Se borra para siempre, con sus fotos. No se puede deshacer.', // T4
  confirmar: 'Eliminar',                                                 // T4
  // Qué documentos tiene, en el orden del contrato (`documentos` del 409). NO son textos nuevos: son los
  // nombres que ya pinta el producto (ver el registro). Un código que no esté aquí NO se pinta crudo.
  DOCUMENTOS: Object.freeze({
    presupuesto: 'Presupuestos', // borrado de cliente, SCRUM-1868 (`MOTIVOS.tiene_presupuestos`)
    parte: 'Partes',             // título de su sección en esta ficha
    albaran: 'Albaranes',        // título de su sección en esta ficha
    gasto: 'Gastos',             // título de su sección en esta ficha
    cobro: 'Cobros',             // nombre de la pantalla de Cobros (`COBROS_COPY.titulo`)
  }),
});

// ── SCRUM-2127b · ARCHIVAR EL TRABAJO (la pantalla; el servidor es #3787) ───────────────────────────────
// Los rótulos (T6) los firmó el fundador; el resto, el orquestador con la delegación. Literales.
const TEXTOS_ARCHIVAR_TRABAJO = Object.freeze({
  archivar: 'Archivar', // APROBADO por el fundador, SCRUM-2006 comentario 23354 (T6)
  desarchivar: 'Desarchivar', // APROBADO por el fundador, SCRUM-2006 comentario 23354 (T6)
  confirmar: '¿Archivar este trabajo? Dejará de salir en tu lista. Podrás desarchivarlo cuando quieras.', // APROBADO por el orquestador, SCRUM-1656 comentario 23925
  aviso: 'Trabajo archivado. No sale en tu lista de trabajos.', // APROBADO por el orquestador, SCRUM-1656 comentario 23925
  archivado: 'Trabajo archivado.', // APROBADO por el orquestador, SCRUM-1656 comentario 23925
  desarchivado: 'Trabajo desarchivado.', // APROBADO por el orquestador, SCRUM-1656 comentario 23925
  errorArchivar: 'No se pudo archivar el trabajo. Inténtalo de nuevo.', // APROBADO por el orquestador, SCRUM-1656 comentario 23925
  errorDesarchivar: 'No se pudo desarchivar el trabajo. Inténtalo de nuevo.', // APROBADO por el orquestador, SCRUM-1656 comentario 23925
});

// ── S2 · SCRUM-1768 (vuelta 2, c.22113) · LA FICHA DEL TRABAJO, POR PESTAÑAS ─────────────────────────
//
// Las pestañas SON las secciones que ya existen (Lo que falta · Partes · Albaranes · Facturas · El trabajo):
// el rótulo de cada una es el `<h3>` de su sección, así que no hay ni un texto nuevo (regla 39), y una
// sección que el rol no ve no se pinta y no tiene pestaña. Las secciones NO se envuelven: siguen siendo
// hijas directas de la columna (el CSS de SCRUM-1725 cuelga de `.detail-cuerpo > div > .detail-section`);
// sólo ganan `role="tabpanel"` y `hidden`. Sin rutas nuevas: es estado de la página.
//
// `pestanaDeLaFicha` recuerda la abierta ({ jobId, clave }) para que un `refresh()` del mismo Trabajo
// vuelva a ella; `abrirSeccionDeLaFicha` lo usan los huecos de «Lo que falta» antes de llevar a su sección.
let pestanaDeLaFicha = null;
let abrirSeccionDeLaFicha = null;
// SCRUM-1994 · la pestaña que pide OTRA pantalla al llevar a este Trabajo (el resumen de gastos del parte
// lleva a «Gastos»). De UN SOLO USO, como `altaAlbaran` (SCRUM-606): la consume el primer pintado de la
// ficha y se borra, sea o no de ese Trabajo; ninguna otra entrada la hereda.
let pestanaPedidaDeLaFicha = null;
function abrirTrabajoEnPestana(jobId, clave) {
  if (jobId == null || jobId === '' || typeof window.renderAppView !== 'function') return false;
  pestanaPedidaDeLaFicha = { jobId: Number(jobId), pestana: String(clave) };
  window.renderAppView('jobs-detail', { jobId });
  return true;
}

// ⚠️ NOMBRES PROPIOS DENTRO DE ESTA FUNCIÓN (`pst…`), y no `n`, `el`, `destino` o `clave`: el censo de
// SCRUM-601 propaga «deriva del flag» POR NOMBRE dentro del fichero, y leer el `textContent` de un h3 con
// nombres genéricos contagiaba a toasts de facturación que no tienen nada que ver (medido: «factura
// creada» pasaba de «a pelo» a «flag» sin cambiar una letra). La clave de cada pestaña tampoco sale del
// texto: es su `data-seccion` o su posición.
function montarPestanasDeLaFicha(pstColumna, pstJobId, pstTitulo, pstRecordada) {
  abrirSeccionDeLaFicha = null;
  const pstTiene = (pstNodo, pstClase) => String((pstNodo && pstNodo.className) || '').split(/\s+/).includes(pstClase);
  const pstH3De = (pstSec) => [...pstSec.children].find((pstH) => pstH.tagName === 'H3' && pstTiene(pstH, 'detail-section-title'));
  const pstPaneles = [...pstColumna.children].filter((pstSec) => pstSec.tagName && pstTiene(pstSec, 'detail-section') && pstH3De(pstSec));
  if (pstPaneles.length < 2) return null;
  const pstClaves = pstPaneles.map((pstSec, pstI) => (pstSec.dataset && pstSec.dataset.seccion) || `#${pstI}`);

  const pstTira = document.createElement('div');
  pstTira.className = 'detail-pestanas';
  pstTira.setAttribute('role', 'tablist');
  // Se nombra con el título del Trabajo, que ya está en pantalla: ni un rótulo nuevo para el lector.
  if (pstTitulo) {
    pstTitulo.id = pstTitulo.id || 'ficha-trabajo-titulo';
    pstTira.setAttribute('aria-labelledby', pstTitulo.id);
  }
  const pstBotones = pstPaneles.map((pstSec, pstI) => {
    const pstBoton = document.createElement('button');
    pstBoton.type = 'button';
    pstBoton.id = `ficha-pestana-${pstI}`;
    pstBoton.setAttribute('role', 'tab');
    pstBoton.setAttribute('aria-controls', `ficha-panel-${pstI}`);
    // El rótulo ES el h3 de la sección (regla 39: ni un texto nuevo).
    pstBoton.textContent = String(pstH3De(pstSec).textContent || '').trim();
    pstSec.id = `ficha-panel-${pstI}`;
    pstSec.setAttribute('role', 'tabpanel');
    pstSec.setAttribute('aria-labelledby', pstBoton.id);
    pstTira.appendChild(pstBoton);
    return pstBoton;
  });

  const pstAbrir = (pstCual, pstConFoco) => {
    pstBotones.forEach((pstBoton, pstK) => {
      const pstSi = pstK === pstCual;
      // El control segmentado de la casa (quotesTabs, cobrosView): la elegida en relleno, el resto
      // fantasma; `job-toolbar-btn-44` es el opt-in de 44 px de la ficha (SCRUM-962/1172).
      pstBoton.className = 'btn-sm job-toolbar-btn-44 detail-pestana ' + (pstSi ? 'btn-secondary' : 'btn-ghost');
      pstBoton.setAttribute('aria-selected', pstSi ? 'true' : 'false');
      pstBoton.setAttribute('tabindex', pstSi ? '0' : '-1');
      pstPaneles[pstK].hidden = !pstSi;
    });
    pestanaDeLaFicha = { jobId: pstJobId, pestana: pstClaves[pstCual] };
    if (pstConFoco && pstBotones[pstCual].focus) pstBotones[pstCual].focus();
  };
  pstBotones.forEach((pstBoton, pstI) => pstBoton.addEventListener('click', () => pstAbrir(pstI, false)));
  // Teclado del patrón ARIA de pestañas: flechas, Inicio y Fin mueven y abren.
  pstTira.addEventListener('keydown', (pstEv) => {
    const pstAhora = pstBotones.findIndex((pstBoton) => pstBoton.getAttribute('aria-selected') === 'true');
    const pstTotal = pstBotones.length;
    const pstTecla = pstEv && pstEv.key;
    let pstA = -1;
    if (pstTecla === 'ArrowRight') pstA = (pstAhora + 1) % pstTotal;
    else if (pstTecla === 'ArrowLeft') pstA = (pstAhora - 1 + pstTotal) % pstTotal;
    else if (pstTecla === 'Home') pstA = 0;
    else if (pstTecla === 'End') pstA = pstTotal - 1;
    if (pstA < 0) return;
    if (pstEv.preventDefault) pstEv.preventDefault();
    pstAbrir(pstA, true);
  });

  // Cuál se abre: la que estaba (si se repinta este Trabajo) · la que contiene la primaria · la primera.
  // «Contiene la primaria» = una `.btn-primary` QUE SE VE: Albaranes lleva siempre «Consolidar
  // seleccionados» relleno dentro de una barra con `display: none`, y ésa no es la primaria de nadie.
  const pstSeVe = (pstDesde, pstHasta) => {
    for (let pstN = pstDesde; pstN && pstN !== pstHasta; pstN = pstN.parentNode) {
      if (pstN.hidden || (pstN.style && (pstN.style.display === 'none' || /(^|;)\s*display\s*:\s*none/.test(pstN.style.cssText || '')))) return false;
    }
    return true;
  };
  const pstConPrimaria = (pstSec) => (pstSec.querySelectorAll ? [...pstSec.querySelectorAll('.btn-primary')] : [])
    .some((pstBoton) => pstSeVe(pstBoton, pstSec));
  let pstInicial = pstRecordada && pstRecordada.jobId === pstJobId ? pstClaves.indexOf(pstRecordada.pestana) : -1;
  if (pstInicial < 0) pstInicial = pstPaneles.findIndex(pstConPrimaria);
  if (pstInicial < 0) pstInicial = 0;
  pstColumna.insertBefore(pstTira, pstColumna.firstChild);
  pstAbrir(pstInicial, false);

  abrirSeccionDeLaFicha = (pstObjetivo) => {
    const pstI = pstPaneles.findIndex((pstSec) => pstSec === pstObjetivo || (pstSec.contains && pstSec.contains(pstObjetivo)));
    if (pstI >= 0) pstAbrir(pstI, false);
  };
  return pstTira;
}

/**
 * SCRUM-318 (G3) · pinta UN bloque del rail a partir de los datos que devuelve su constructor.
 *
 * Aquí no se decide NADA: si un bloque llega, se pinta entero. Toda la lógica de «¿hay dato?» vive
 * en `jobRailBlocks.js`, que es puro y por eso se puede probar sin navegador. Repartir la decisión
 * entre los dos sitios es como se acaba pintando un bloque que el constructor daba por vacío.
 *
 * El rail es de SOLO LECTURA (regla 4 del patrón B2): esta función crea `div`, `span` y `a`, nunca
 * un `input`, un `select` ni un `button`. Hay un guard que lo comprueba, porque es donde más tienta
 * romperlo («ya que está el teléfono, que se pueda cambiar»).
 */
function pintarBloqueRail(bloque) {
  const sec = document.createElement('div');
  sec.className = 'detail-rail-bloque';
  sec.dataset.bloque = bloque.id;

  const h = document.createElement('h3');
  h.className = 'detail-section-title';
  h.textContent = bloque.titulo;
  sec.appendChild(h);

  for (const linea of bloque.lineas || []) {
    const fila = document.createElement('div');
    fila.className = 'detail-rail-linea';
    // SCRUM-907 · la línea de AVISO (cobrado de más) se distingue por clase, no por estilo en línea.
    if (linea.aviso) fila.classList.add('detail-rail-linea--aviso');
    // SCRUM-982 · la NOTA del cliente: etiqueta encima y el texto con sus saltos de línea. Por
    // clase, como el aviso; el texto sigue entrando por `textContent`, nunca como marcado.
    if (linea.nota) fila.classList.add('detail-rail-linea--nota');

    if (linea.etiqueta) {
      const et = document.createElement('span');
      et.className = 'detail-rail-etiqueta';
      et.textContent = linea.etiqueta;
      fila.appendChild(et);
    }

    // Enlace SOLO si el constructor dio destino. Nada de anclas vacías: un enlace que no lleva a
    // ningún sitio se pulsa igual y parece que falla el móvil, no nosotros.
    let destino = fila;
    if (linea.href) {
      const a = document.createElement('a');
      a.className = 'detail-rail-enlace';
      a.href = linea.href;
      if (/^https?:/i.test(linea.href)) { a.target = '_blank'; a.rel = 'noopener'; }
      fila.appendChild(a);
      destino = a;
    } else if (linea.invoiceId != null) {
      // SCRUM-319 (G4): el justificante de cobro, que baja de la pila al bloque DINERO. Misma
      // navegación que ya usa la ficha de cliente (`appState.invoiceId` + `invoice-detail`), no una
      // inventada para el rail.
      const a = document.createElement('a');
      a.className = 'detail-rail-enlace';
      a.href = '#';
      a.addEventListener('click', (e) => {
        e.preventDefault();
        if (window.renderAppView) { window.appState.invoiceId = linea.invoiceId; window.renderAppView('invoice-detail'); }
      });
      fila.appendChild(a);
      destino = a;
    } else if (linea.quoteId != null) {
      // El presupuesto navega DENTRO del dashboard, no sale a una URL.
      const a = document.createElement('a');
      a.className = 'detail-rail-enlace';
      a.href = '#';
      a.addEventListener('click', (e) => {
        e.preventDefault();
        if (window.renderAppView) window.renderAppView('quotes-detail', { quoteId: linea.quoteId });
      });
      fila.appendChild(a);
      destino = a;
    }

    const txt = document.createElement('span');
    // SCRUM-1762b · el icono ya no es un emoji pegado al texto: es una clase del set del menú
    // (`con-icono--telefono`, `con-icono--whatsapp`) que dibuja el CSS. El texto queda limpio.
    const txtClases = [];
    if (linea.fuerte) txtClases.push('detail-rail-fuerte');
    if (linea.icono) txtClases.push('con-icono', `con-icono--${linea.icono}`);
    if (txtClases.length) txt.className = txtClases.join(' ');
    txt.textContent = linea.texto;
    destino.appendChild(txt);
    sec.appendChild(fila);
  }

  // El enlace suelto del bloque — hoy solo el mapa de DÓNDE, que no llega a pintarse nunca porque
  // no hay dirección. Va debajo del dato del que sale, y sale del MISMO dato.
  if (bloque.enlace && bloque.enlace.href) {
    const a = document.createElement('a');
    a.className = 'detail-rail-enlace detail-rail-enlace--suelto';
    a.href = bloque.enlace.href;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = bloque.enlace.texto;
    sec.appendChild(a);
  }
  return sec;
}

/**
 * SCRUM-1164 · ¿ESTE NEGOCIO ESTÁ EN MODO JUSTIFICANTE? Con `INVOICING_ES_ENABLED` en OFF (todo
 * merchant ES real hoy) el servidor manda `receipt`, y entonces YaQu ni factura ni cobra (regla 24).
 * Los textos que afirman lo contrario se OCULTAN, no se reescriben: ocultar no es inventar copy
 * (decisión del orquestador en SCRUM-1164). Mismo criterio y misma fuente que ya ocultan en
 * `receipt` Planes, el tutorial, Ajustes y el onboarding: `window.appModoEmision`, tal cual lo
 * calculó el servidor (`app.js`, SCRUM-298) — el navegador no recalcula el modo.
 *
 * ⚠️ Compara con `=== 'receipt'` y NO con `facturaFiscalDisponible()`, a propósito: aquello decide si
 * se OFRECE una acción fiscal y falla cerrado (SCRUM-905); esto decide si se CALLA un texto que es
 * verdad en los otros dos modos. Y ocultar no es borrar: el día que el cobro se encienda, el modo
 * cambia y los textos vuelven solos.
 */
function enModoJustificante() {
  return typeof window !== 'undefined' && window.appModoEmision === 'receipt';
}

// SCRUM-1164 (fila A del com. 17240) · los huecos que invitan a FACTURAR o a COBRAR por YaQu. En
// `receipt` no hay factura posible, así que «X entregados sin facturar» + «Facturar lo entregado»
// empujan a una acción que no existe. `sin-cobrar` («X facturados sin cobrar») no puede darse sin
// facturas, pero se nombra igual: es la misma afirmación. Precedente en el servidor:
// `weeklyDigest.service.ts` ya calla el «sin facturar» en este modo.
const HUECOS_SOLO_SI_FACTURA = new Set(['sin-facturar', 'sin-facturar-nada', 'sin-cobrar']);

// SCRUM-1680 (PILOTO-1) · un Trabajo CERRADO no pide «Hacer presupuesto»: se cerró sin él y ya no
// se va a hacer. Medido en yaqu.app el 10-nov-2026 (captura `23-detalle-cerrado-390.png`).
// «Enviar para firmar» del albarán NO se toca: cerrar no vuelve infirmable un albarán emitido
// (decisión de producto, 11-nov-2026, docs/master/SCRUM-1680.md).
const HUECOS_FUERA_SI_CERRADO = new Set(['sin-presupuesto']);

function huecosVisibles(job) {
  let huecos = huecosDeCobro(job);
  if (job && job.status === 'cerrado') huecos = huecos.filter((h) => !HUECOS_FUERA_SI_CERRADO.has(h.id));
  return enModoJustificante() ? huecos.filter((h) => !HUECOS_SOLO_SI_FACTURA.has(h.id)) : huecos;
}

/**
 * SCRUM-320 (G5) · pinta «QUÉ FALTA PARA COBRAR».
 *
 * Aquí no se decide nada: los importes y los huecos salen de `jobCobroHuecos.js`, que es puro y por
 * eso se puede probar sin navegador. Esta función solo los coloca.
 *
 * Cada hueco lleva SU enlace en SU línea. No hay una acción principal de sección: elegir una es el
 * trabajo de la cabecera, y hay una sola cabecera.
 */
function pintarQueFaltaParaCobrar(sec, job, fmt, moneda) {
  const i = importesDeCobro(job);
  // 🔴 SCRUM-917f · EL RÓTULO YA NO AFIRMA «PARA COBRAR». Esta tarjeta se pinta siempre que haya
  // CUALQUIER hueco, y no todos son dinero: un albarán sin firmar y una línea sin entregar no son
  // «lo que falta para cobrar». En un Trabajo cobrado del todo con un albarán pendiente de firma,
  // el rótulo viejo afirmaba algo FALSO. Son dos preguntas distintas y la tarjeta contesta a las
  // dos, así que el rótulo tiene que admitirlo. Texto firmado (com. 15881).
  //
  // ⚠️ El id interno de la sección —`que-falta-para-cobrar` en `SECCIONES_CUERPO`— NO cambia: es
  // una clave de reparto, no un texto, y renombrarla movería la sección de sitio en el ciclo sin
  // que nadie lo pidiera.
  sec.innerHTML = '<h3 class="detail-section-title">Lo que falta</h3>';

  // 🔴 SCRUM-917e (D) · AQUÍ ESTABA LA TABLA DE IMPORTES — Aceptado / Entregado y firmado /
  // Facturado / Cobrado / Te falta por cobrar — y se ha ido ENTERA a la franja del cuerpo.
  //
  // Por qué, medido: entre estas filas, el titular «Total aceptado», la barra y el rail, el mismo
  // «590,00 €» se leía SIETE veces en la misma pantalla. La franja dice las tres cifras que
  // importan (lo que falta, el aceptado y el cobrado) una sola vez cada una.
  //
  // ⚠️ Y NO SE PIERDE INFORMACIÓN, que es la pregunta que hay que hacerse al borrar filas:
  // «Facturado» y «Entregado y firmado» no eran cifras de contexto, eran SÍNTOMAS, y ya se dicen
  // —mejor, porque dicen qué hacer— en los huecos de abajo: «X entregados sin facturar», «X
  // facturados sin cobrar». Lo que desaparece es el número repetido, no el dato.
  // Lo vigila `guard:detalle-trabajo-917` (D.5), que cuenta apariciones en el DOM pintado.
  //
  // La salvedad de SCRUM-423 sobre «Entregado y firmado» —los albaranes SIN_VALORAR no llevan
  // importe, así que un 0,00 € ahí sería una afirmación falsa y no un hueco— sigue viva donde
  // ahora vive ese dato: `huecosDeCobro`, que ya distingue ausencia de cero.

  // SCRUM-907 · cobrado POR ENCIMA de lo aceptado (más de 0,02 €). La franja dice «Cobrado del
  // todo», que es verdad —no falta nada—, y este aviso dice lo que esa franja no puede decir.
  // 🔴 El literal está FIRMADO (SCRUM-887, comentario 15697) y vive en `jobCobroHuecos.js`. No se
  // reescribe ni se le busca una forma nueva: 917 propuso «Se ha cobrado de más» / «El cobro supera
  // el importe aceptado…» y esos dos NO están firmados y no se construyen.
  if (i.cobradoDeMas > 0) {
    const aviso = document.createElement('p');
    aviso.className = 'cobro-aviso';
    aviso.setAttribute('role', 'status');
    aviso.textContent = avisoCobradoDeMas(fmt(i.cobradoDeMas, moneda));
    sec.appendChild(aviso);
  }

  // ── LOS HUECOS, cada uno con su enlace ────────────────────────────────────────────────
  const TEXTO_HUECO = {
    // SCRUM-917f · el caso SIN PRESUPUESTO ACEPTADO, que hasta este corte no se nombraba: sin
    // huecos la sección entera no se pintaba, así que la pantalla callaba. Un silencio se lee
    // igual que «no falta nada», y aquí son cosas opuestas — no es que no falte, es que no se
    // puede saber. Los dos literales están FIRMADOS (com. 15881); aquí no se escribe copy.
    'sin-presupuesto': () => 'Este trabajo no tiene presupuesto aceptado',
    'sin-firmar': (h) => `${h.cantidad} ${h.cantidad === 1 ? 'albarán' : 'albaranes'} sin firmar`,
    'sin-facturar': (h) => `${fmt(h.importe, moneda)} entregados sin facturar`, // APROBADO por el fundador (docs/master/SCRUM-320.md, «N € entregados sin facturar»; marca: SCRUM-1215 comentario 19084)
    'sin-facturar-nada': (h) => `${fmt(h.importe, moneda)} aceptados y sin facturar`, // APROBADO por el fundador (docs/master/SCRUM-320.md, C4, «aceptados y sin facturar»; marca: SCRUM-1215 comentario 19084)
    // SCRUM-423 · copy APROBADA por el asesor el 10-ago-2026 (regla 30). El formato copia el de
    // los otros cuatro, MEDIDO y no supuesto: número delante, sin mayúscula inicial forzada, sin
    // punto final y sin icono. Singular y plural DE VERDAD —nunca `línea(s)`—, regla dura heredada
    // de C6: cambia el sustantivo, así que se alterna la palabra entera, igual que hace
    // `sin-firmar` con albarán/albaranes.
    //
    // 🔴 UNA SOLA CADENA, y ése es el punto: el número y el motivo por el que puede estar
    // INCOMPLETO no se pueden separar. Si fueran dos nodos, un truncado, un ancho estrecho o un
    // futuro «pinta sólo lo primero» dejarían a alguien leyendo el número a secas — que es
    // precisamente el número que no se puede leer solo. Van pegados por construcción, no por
    // acuerdo. Separador « · », el de la casa (el mismo de «Presupuesto #2 · 24 jun · 853,05 €»),
    // y MISMO PESO VISUAL: ni gris, ni más pequeña, ni entre paréntesis — una salvedad que se ve
    // menos que el número al que corrige no es una salvedad. La coletilla llega FIRMADA desde el
    // servidor (`fraseDeCuenta`, C6): aquí no se escribe copy, sólo se coloca.
    'sin-entregar': (h) => {
      // 🔴 SIN NÚMERO, LA COLETILLA SE PINTA SOLA. «1 línea entregada que no sale del presupuesto»
      // ya es una frase completa y verdadera por sí misma, sale de la misma copy firmada y respeta
      // el registro sustantivo-primero de sus vecinas. Las dos alternativas eran peores: «0 líneas
      // del presupuesto sin entregar · …» es una contradicción en una sola línea, y callar es la
      // pantalla que dice «ya puedes facturar» habiendo entregas que el motor no supo atribuir.
      if (!h.cantidad) return h.fraseSinAtribuir;
      const base = `${h.cantidad} ${h.cantidad === 1 ? 'línea' : 'líneas'} del presupuesto sin entregar`;
      return h.fraseSinAtribuir ? `${base} · ${h.fraseSinAtribuir}` : base;
    },
    'sin-cobrar': (h) => `${fmt(h.importe, moneda)} facturados sin cobrar`, // APROBADO por el fundador (docs/master/SCRUM-320.md, «N € facturados sin cobrar»; marca: SCRUM-1215 comentario 19084)
  };
  const TEXTO_ACCION = {
    'hacer-presupuesto': 'Hacer presupuesto',
    'ver-albaranes': 'Ver albaranes',
    'facturar-lo-entregado': 'Facturar lo entregado',
    'facturar-el-trabajo': 'Facturar el trabajo',
    'registrar-cobro': 'Registrar cobro',
  };

  // SCRUM-917f · SÓLO este hueco lleva una segunda línea, y por una razón concreta: los otros
  // cinco enuncian una CANTIDAD que se entiende sola («2 albaranes sin firmar»), y éste enuncia
  // una AUSENCIA, que no se entiende sin decir qué consecuencia tiene. Literal firmado.
  //
  // 🔴 A `sin-entregar` NO se le añade la suya aunque esté propuesta: SCRUM-423 dejó escrito que
  // su número y su salvedad van en UNA SOLA CADENA a propósito, para que un truncado no deje a
  // nadie leyendo el número solo. Partirla en dos nodos aquí sería deshacer eso de rebote.
  const SUBTEXTO_HUECO = {
    'sin-presupuesto': 'Sin un importe de referencia no se puede saber cuánto falta por cobrar.',
  };

  const lista = document.createElement('div');
  lista.className = 'cobro-huecos';
  for (const h of huecosVisibles(job)) {
    const f = document.createElement('div');
    f.className = 'cobro-hueco';
    f.dataset.hueco = h.id;
    const t = document.createElement('span');
    // SCRUM-917f: con subtexto, el hueco pasa a DOS líneas. Se envuelven juntas para que la
    // segunda no se separe de la primera al envolver en móvil — es una explicación de SU línea,
    // no una nota de la tarjeta.
    const sub2 = SUBTEXTO_HUECO[h.id];
    if (sub2) {
      t.className = 'cobro-hueco__texto';
      // Sin clase: hereda el tamaño y el color del hueco, que es lo que tiene que hacer. Una
      // clase sin regla es justo lo que caza `scrum666b`.
      const q = document.createElement('span');
      q.textContent = TEXTO_HUECO[h.id](h);
      const s = document.createElement('span');
      s.className = 'cobro-hueco__s';
      s.textContent = sub2;
      t.append(q, s);
    } else {
      t.textContent = TEXTO_HUECO[h.id](h);
    }
    const a = document.createElement('button');
    a.type = 'button';
    a.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    a.textContent = TEXTO_ACCION[h.accion];
    // Los tres llevan al sitio donde se resuelve: dentro de esta misma pantalla (albaranes y
    // facturas ya tienen su sección tras G4). Navegar, no ejecutar — ejecutar es de la cabecera y
    // de la fila de cada documento, que ya lo hacen y no se duplica aquí.
    a.addEventListener('click', () => {
      // SCRUM-917f · `hacer-presupuesto` es el ÚNICO que sale de esta pantalla, y tiene que
      // hacerlo: lo que falta no está en ninguna sección de este Trabajo, es que no existe el
      // documento. Se navega por el mismo camino que ya usan el detalle de cliente y la lista de
      // facturas —`renderAppView('quotes-new')`, sin estado—, no por uno nuevo.
      // SCRUM-1274 · …pero CON el Trabajo y su cliente. Sin ellos, el presupuesto nacía suelto y al
      // aceptarlo `ensureJobForQuote` creaba un SEGUNDO Trabajo para la misma obra (SCRUM-195).
      if (h.accion === 'hacer-presupuesto') {
        if (window.renderAppView) {
          // Por el argumento que ya existe (`template`, SCRUM-140), sin líneas: no es una plantilla.
          window.renderAppView('quotes-new', {
            template: { deTrabajo: { jobId: job.id, customerId: job.customer && job.customer.id != null ? job.customer.id : null } },
          });
        }
        return;
      }
      // ── SCRUM-2014d · «FACTURAR EL TRABAJO» ABRE LA FACTURA DEL TRABAJO (S6, SCRUM-2014 c.23394 ①) ──────────
      // Iba a ALBARANES porque, sin ninguna factura, la sección FACTURAS no se pintaba. Desde SCRUM-2014
      // (Pieza 1) la pestaña «Facturas» existe también sin facturas cuando ofrece «Factura del trabajo», y ése
      // es el sitio: S6 pulsaba «Facturar el trabajo» bajo «1.556,06 € aceptados y sin facturar» y caía en
      // «Aún no hay albaranes.». Ahora abre la pestaña «Facturas» y pulsa SU «Factura del trabajo»: el MISMO
      // botón, con su misma veta (solo admin, solo con facturación) y su misma pantalla de elegir y «Abrir
      // factura». Solo NAVEGA: no emite nada ni toca el camino de emisión (regla 40); emitir sigue siendo el
      // «Emitir factura» del editor. Se busca el botón por su gancho, no se rehace: una sola puerta.
      // Sin ese botón (técnico, o sin facturación) se queda el destino de antes: ALBARANES, que se monta
      // siempre y es donde se empieza a documentar el trabajo que luego se factura.
      if (h.accion === 'facturar-el-trabajo') { // SCRUM-2014d · a la factura del trabajo
        const seccionFacturas = document.querySelector('[data-seccion="facturas"]');
        const facturaDelTrabajo = seccionFacturas && seccionFacturas.querySelector('[data-emision-de-todo-el-trabajo]');
        if (facturaDelTrabajo) {
          if (typeof abrirSeccionDeLaFicha === 'function') abrirSeccionDeLaFicha(seccionFacturas);
          facturaDelTrabajo.click();
          return;
        }
      }
      const destino = h.accion === 'registrar-cobro' ? '[data-seccion="facturas"]' : '[data-seccion="albaranes"]';
      const el = document.querySelector(destino);
      // SCRUM-1768 (vuelta 2) · la sección vive en su pestaña: se abre ANTES de llevar a ella.
      if (el && typeof abrirSeccionDeLaFicha === 'function') abrirSeccionDeLaFicha(el);
      if (!el || !el.scrollIntoView) return;
      // AB6: movimiento sobrio y respetando la preferencia del sistema.
      const quieto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' });
    });
    f.append(t, a);
    lista.appendChild(f);
  }
  sec.appendChild(lista);
}

// Fila de <dl> inlineada (autocontenida; NO depende de addDefRow de quotesDetailView).
function jdAddRow(dl, term, value) {
  if (value === undefined || value === null || value === '' || value === '—') return;
  const dt = document.createElement('dt');
  dt.textContent = term;
  const dd = document.createElement('dd');
  dd.textContent = value;
  dl.appendChild(dt);
  dl.appendChild(dd);
}

// SCRUM-366: `jobNextAction` ya NO vive aquí — se movió VERBATIM a `js/jobNextAction.js` para
// que el listado pueda usar la MISMA escalera. Vivía dentro de este fichero, así que `jobsView.js`
// no podía nombrarla y escribió la suya: mismo Trabajo, dos acciones distintas. El traslado no
// cambió ni un nivel; lo que cambió es que ahora es alcanzable.

// ── SCRUM-304 (C3) · LA COLUMNA «ACCIÓN» DE LA TABLA DE ALBARANES ────────────────────────────
//
// 🔴 UNA SOLA FUENTE DE VERDAD: la primaria sale del REGISTRO DE C2 resuelto con la ley
// (`destinoEfectivo`), nunca de una jerarquía escrita aquí. Dos tablas de acciones para el mismo
// documento es el defecto de SCRUM-240, y esta vez en la capa de interacción.
//
// ⚠️ EL CONTEXTO NO SE COPIA LITERAL DE C2 — y hasta SCRUM-372 ESO ENVENENABA:
// el MISMO derivado de tres valores viajaba con NOMBRE DISTINTO según el endpoint —
// `estadoFacturacion` en el detalle del albarán y `estadoCobro` en el del Trabajo—, siendo la
// MISMA llamada a `estadoCobroAlbaran`. Copiar el contexto de una vista a otra daba `undefined`, y
// `undefined !== 'facturado'` es TRUE: la fila ofrecía «facturar» sobre albaranes ya facturados
// del todo, sin error y sin que nada se pusiera rojo.
//
// YA NO: los cuatro productores serializan `estadoFacturacion`, y `estadoCobro` queda significando
// SOLO el cobro del Trabajo (`Pagado`/`Parcial`/`Pendiente`) — que es otro dato y otro juego de
// valores. Lo vigila `tests/scrum372-un-dato-un-nombre.test.mjs`.
//
// ⚠️ LO QUE EL RENOMBRE **NO** ARREGLA, y por eso queda dicho: leer un campo que el objeto no trae
// sigue dando `undefined`, y `undefined !== 'facturado'` sigue siendo TRUE. Un nombre único quita
// el vector conocido, no la clase entera.
/** Fecha corta para la columna de la tabla: «12 jul». La hora completa vive en el detalle. */
function albFechaCorta(w) {
  return w ? new Date(w).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) : '';
}

// ── SCRUM-831 · `ctxAlbaranEnFila` y `primariaDeAlbaran` YA NO VIVEN AQUÍ ────────────────────
//
// Se han mudado VERBATIM a `js/albaranAccion.js` (`ctxAlbaranDeFila` · `primariaDeAlbaran`), y el
// motivo es el de SCRUM-366 por TERCERA vez: viviendo dentro de esta vista, **la lista de
// Albaranes no podía preguntarles cuál es el siguiente paso de un albarán** — y por eso era la
// única de las cinco listas de la casa con CERO acciones en la fila.
//
// 🔴 Y AL MUDARLO SE DESTAPÓ UN HUECO QUE ESTABA AQUÍ. El contexto de esta vista declaraba UNA
// sola condición (`valorado-con-pendiente`) y el registro de SCRUM-302 tiene DOS primarias
// contextuales para `firmado`. La otra —`sin-valorar-convertible`, la del parte SIN precios, que
// es el modo POR DEFECTO— **no se evaluaba nunca aquí**, así que en esta ficha un albarán firmado
// sin precios no ofrecía su siguiente paso aunque le tocara. El detalle del albarán sí la
// calculaba. Dos copias del mismo contexto y ésta se había quedado a medias: exactamente lo que
// pasa cuando una regla vive en dos sitios.
//
// Esta vista las sigue usando por el global, que es como se comparte todo en un panel sin bundler
// (regla 4). El que usa el nombre viejo dentro de este fichero es `destinoEnFila`, aquí debajo.
const ctxAlbaranEnFila = (alb) => window.ctxAlbaranDeFila(alb);

/**
 * Destino de UNA acción concreta en la fila, leído del registro de C2.
 *
 * Existe para no reescribir aquí ninguna entrada del registro: copiar los `destinos` de una acción
 * «para consultarlos rápido» es exactamente cómo nacen las dos fuentes de verdad que esta tarea
 * viene a cerrar. Si la acción no está en el registro devuelve `'oculta'`: lo que no está declarado
 * no se pinta.
 */
function destinoEnFila(id, alb) {
  const registro = (typeof window !== 'undefined' && window.ALBARAN_ACTION_REGISTRY) || [];
  const accion = registro.find((a) => a.id === id);
  return accion ? window.destinoEfectivo(accion, alb.estado, ctxAlbaranEnFila(alb)) : 'oculta';
}

// Los rótulos NO se escriben aquí: se leen de `ROTULOS_ALBARAN` (albaranDetailView.js), que ya los
// tiene aprobados. Escribirlos otra vez sería la segunda lista de siempre, y divergirían el día que
// alguien retoque una. `albaranDetailView.js` se carga ANTES que este fichero en `index.html` y hay
// guard de ese orden: si alguien lo cambia, sale rojo en vez de dejar la columna muda.
// PROCEDENCIA NO CONSTA (SCRUM-1652): la sesión los dio por buenos el 5-ago-2026, los cinco tal cual, y SCRUM-304 no tiene firma. Ya no llevan
// `[PENDIENTE microcopy oficial]`, y el guard compara contra el texto aprobado uno a uno.
//
// ⚠️ Y NO ERA SOLO UN RÓTULO: con el marcador, la cabecera medía 29 caracteres de más POR COLUMNA
// y sacaba de pantalla las tres últimas columnas a 390 px. De ahí la regla que salió de aquí —
// CON MARCADOR NO SE JUZGA EL LAYOUT, solo se comprueba que el marcador esté.
const ALB_TABLA_COPY = {
  colNumero: 'Nº',
  colFecha: 'Fecha',
  colEstado: 'Estado',
  colLineas: 'Líneas',
  colAccion: 'Acción',
};

// ── SCRUM-303 (C4) · QUÉ SE ABRE AL PULSAR «NUEVO ALBARÁN», Y POR QUÉ ─────────────────────────
//
// LA MITAD DEL TICKET QUE YA ESTABA HECHA: «se crea vacío y luego se rellena» dejó de ser cierto
// con SCRUM-257 — el albarán nacía YA PRELLENADO, en un solo POST. Medido antes de tocar nada.
// Lo que seguía roto es lo otro: **el documento existía en el instante del clic**, sin que nadie
// lo hubiera mirado y con el número YA QUEMADO. Eso es lo que cierra esta función.
//
// Es PURA a propósito —ni red, ni DOM, ni `await`—: decide qué se abre, y quien llama abre. Así el
// test la ejecuta de verdad sobre los cuatro casos en vez de leer su texto (mismo criterio que
// SCRUM-257(a): un guard de texto pasa en verde con la lógica escrita al revés).
//
// 🔴 EL SUELO, Y ES LA DECISIÓN DEL FUNDADOR DE HOY: «no se pudo LEER el presupuesto» y «el
// presupuesto NO TENÍA líneas» son la misma pantalla vacía y significan cosas OPUESTAS. Se crea
// igualmente en los dos casos —un pro con mala cobertura, de pie y con el cliente delante, NO
// puede quedarse sin poder crear el documento (bloque H)— pero el producto NO MIENTE: cada caso
// dice el suyo. Por eso `motivo` es un código distinto por caso y nunca `null` cuando falta algo.
// ── SCRUM-607 (ALB-02) · los dos literales del interruptor que quita los precios del papel ──
//
// ✅ APROBADOS POR EL ASESOR el 4-sep-2026, PROVISIONALES a la espera de la firma del fundador.
// El registro va en `docs/master/SCRUM-607.md` y NO en `docs/microcopy/`: ese directorio es el
// registro del FUNDADOR y `constaAprobado()` lo barre (SCRUM-726), asi que meter ahi la firma
// del asesor la haria pasar por la suya.
//
// 🔴 EL ROTULO NO DICE «EN EL PDF» pese a ser mas corto, y el motivo es del propio mecanismo: el
// interruptor gobierna LAS DOS superficies —el papel y la pantalla que el cliente abre desde el
// movil—, asi que «en el PDF» describiria la mitad del efecto. El profesional creeria que en el
// movil si se ven.
//
// ⚠️ SIN MARCADOR en pantalla, mismo criterio que `quoteDireccionObra.js` y `filtroClientes.js`.
// Que no se pinte el corchete NO significa que esten firmados por el fundador: eso lo dice
// `ALB_OCULTAR_PRECIOS_SIN_APROBAR`, aqui debajo.
const ALB_OCULTAR_PRECIOS_ROTULO = 'Ocultar precios en el albarán';
const ALB_OCULTAR_PRECIOS_NOTA = 'Tú sigues viendo los precios y puedes facturarlo.';

// Cuantas ranuras estrena esta pieza SIN la firma del fundador. DOS: el rotulo y su nota.
//
// Se queda aunque llegue a 0, por el motivo de `filtroClientes.js` y `quoteDireccionObra.js`: el
// dia que el interruptor gane un tercer texto, ese texto nace sin firma y este numero tiene que
// subir. Borrarlo dejaria el hueco sin sitio donde declararse.
const ALB_OCULTAR_PRECIOS_SIN_APROBAR = 2;

const ALB_MOTIVO = {
  VALORADO: 'valorado',                       // el backend exige precio; el presupuesto no lo trae
  SIN_PRESUPUESTO: 'sin_presupuesto',         // la vista no trae `quote` (el 409 lo pone el backend)
  ILEGIBLE: 'presupuesto_ilegible',           // se pidió y NO se pudo leer  ← no es lo mismo…
  SIN_LINEAS: 'presupuesto_sin_lineas',       // se leyó y no había nada aprovechable  ← …que esto
};

// REGLA 30 · el microcopy lo aprueba el fundador. Hasta que llegue, cada ranura sale con el
// marcador `[PENDIENTE microcopy oficial]` y su texto detrás — el marcador solo NO valdría aquí,
// porque entonces «ilegible» y «sin líneas» dirían LO MISMO y el suelo de arriba sería decorativo.
// El guard compara contra estas constantes, nunca contra un literal: el día que se aprueben los
// textos, el test sigue verde sin tocarlo (patrón de SCRUM-263).
// 🔴 EL TONO NO ES DECORACIÓN: `styles.css` esconde `.alert` cuando NO lleva modificador de color
// (`.alert:not(.success):not(.ok):not(.error):not(.info):not(.warning) { display: none }`). Un
// aviso con la clase pelada existe en el DOM y NO SE VE — el suelo entero de este ticket quedaría
// verde y mudo, que es justo el defecto que viene a cerrar. Lo cazó la captura AB6, no la suite.
const ALB_AVISO_TONO = {
  valorado: 'info',                    // esperado: lo ha pedido el pro marcando la casilla
  sin_presupuesto: 'info',
  presupuesto_ilegible: 'warning',     // algo ha fallado…
  presupuesto_sin_lineas: 'warning',
  descartadas: 'warning',              // …y algo se ha quedado fuera (SCRUM-271)
};

// PROCEDENCIA NO CONSTA (SCRUM-1652): SCRUM-303 c.12446 (5-ago-2026) los da por buenos sin decir quién. Ya NO lleva el marcador
// `[PENDIENTE microcopy oficial]`: los siete textos están decididos y el guard los compara uno a
// uno, así que reescribir uno «que suene mejor» sale rojo. Cambiarlos es cambiar copy aprobada.
const ALB_CREAR_COPY = {
  titulo: 'Nuevo albarán',
  guardar: 'Crear albarán',
  // Singular y plural DE VERDAD: cambian el sustantivo y el verbo, así que se alterna la frase
  // entera (patrón de `exportView.js`). «línea(s)» es abreviatura de programador, y esto lo lee
  // un profesional en obra.
  descartadas: (n) => (n === 1
    ? '1 línea sin cantidad no se ha copiado.'
    : `${n} líneas sin cantidad no se han copiado.`),
  valorado: 'Con precios, las líneas se escriben a mano: el presupuesto no los trae.',
  // «No tiene presupuesto» a secas dejaba dudando si existe y no se ve; la segunda mitad dice qué
  // va a pasar, que es lo que hace falta saber.
  sin_presupuesto: 'Este trabajo no tiene presupuesto, así que empiezas de cero.',
  presupuesto_ilegible: 'No se ha podido leer el presupuesto, así que no se ha rellenado nada. Puedes escribir las líneas a mano.',
  presupuesto_sin_lineas: 'El presupuesto no tiene ninguna línea que se pueda entregar.',
};

// SCRUM-1695 · N13, de dónde salen las líneas del albarán que se va a crear.
// APROBADO por el fundador el 11-nov-2026 (SCRUM-1686 comentario 21471)
const rotuloDesdeElParte = (numero) => `Desde el parte ${numero}`;

function decidirAperturaAlbaran({ modoValoracion, tieneQuote, quoteLeido, lineasQuote }) {
  // VALORADO: `validarLineas` EXIGE precio en todas las líneas y las del presupuesto llegan sin él
  // (decisión del fundador, «sin los precios»), así que prellenar aquí daría un 400 al guardar.
  if (modoValoracion === 'VALORADO') return { lineas: [], descartadas: 0, motivo: ALB_MOTIVO.VALORADO };
  if (!tieneQuote) return { lineas: [], descartadas: 0, motivo: ALB_MOTIVO.SIN_PRESUPUESTO };
  // `quoteLeido === null` es «lo pedí y falló», que NO es «no había líneas». Distinguirlos es el
  // suelo entero de este ticket: confundirlos le diría al pro que el presupuesto estaba vacío.
  if (!quoteLeido) return { lineas: [], descartadas: 0, motivo: ALB_MOTIVO.ILEGIBLE };
  const origen = Array.isArray(lineasQuote) ? lineasQuote : [];
  const lineas = lineasDeQuoteParaAlbaran(origen);
  if (!lineas.length) return { lineas: [], descartadas: origen.length, motivo: ALB_MOTIVO.SIN_LINEAS };
  // Las descartadas se CUENTAN y se avisan: omitir en silencio en un documento que se firma es el
  // defecto de SCRUM-271, y aquí sigue vigente igual que en SCRUM-257.
  return { lineas, descartadas: origen.length - lineas.length, motivo: null };
}

// SCRUM-1740 · el último parte del Trabajo (el de id MAYOR) si está FIRMADO; si no, null. Es el
// criterio de la ruta (S1): con él, el POST sin `lineas` nace con las líneas del parte. Si el
// último es un borrador, no cuenta uno firmado anterior.
function ultimoParteFirmado(partes) {
  const lista = Array.isArray(partes) ? partes.filter((p) => p && Number.isInteger(p.id)) : [];
  if (!lista.length) return null;
  const ultimo = lista.reduce((a, b) => (b.id > a.id ? b : a));
  return ultimo.estado === 'firmado' ? ultimo : null;
}

// SCRUM-1694 · los textos de la sección Partes. Tanda N1-N13 de SCRUM-1686 c.21470, con la firma
// literal del fundador «si firmo» en c.21471 (~12:05 local, 11-nov-2026); cada clave lleva su marca.
//   N7 los dos vacíos (sustituyen a «Aún no hay documentos. Crea un albarán…») · N9 el botón
//   (sustituye a «Parte de trabajo»). N6, el rótulo «Partes», va literal en su `<h3>` (ver allí).
const ROTULOS_PARTES = {
  vacio: 'Aún no hay partes.', // N7 · APROBADO por el fundador el 11-nov-2026 (SCRUM-1686 comentario 21471)
  vacioAlbaranes: 'Aún no hay albaranes.', // N7 · APROBADO por el fundador el 11-nov-2026 (SCRUM-1686 comentario 21471)
  vacioFacturas: 'Aún no hay facturas.', // APROBADO por el orquestador por delegación del fundador el 11-dic-2026 (SCRUM-1656 comentario 23448) · SCRUM-2014e, gemelo de N7
  // SCRUM-1900c · el botón de la ficha lleva ahora el rótulo de la lista (N1); sale «+ Nuevo parte» (N9).
  abrir: 'Abrir parte', // N1 · APROBADO por el fundador el 11-nov-2026 (SCRUM-1686 comentario 21471); a la ficha por SCRUM-1900 c.23098
};

/**
 * SCRUM-1694 · el párrafo de «aún no hay…» de una sección de documentos (Partes y Albaranes).
 * Un solo sitio para el aspecto que ya tenía el vacío de los albaranes: dos copias del mismo estilo
 * en línea divergirían, y el trinquete de SCRUM-713c cuenta cada una.
 */
function parrafoVacioDeSeccion(texto) {
  const p = document.createElement('p');
  p.style.cssText = 'margin:6px 0 0;color:var(--muted);font-size:13px';
  p.textContent = texto;
  return p;
}

// ── SCRUM-257 · las líneas del presupuesto, convertidas en líneas de albarán ──────────────────
//
// SIN PRECIOS, y no es una preferencia estética: el albarán es COMPROBANTE DE ENTREGA (decisión
// del fundador) y `validarLineas` RECHAZA una línea con precio o IVA en modo SIN_VALORAR. Colar
// `price` aquí no daría un albarán con precios: daría un 400 al crear.
//
// SE COPIA UNA VEZ Y NO SE RE-SINCRONIZA NUNCA. El motivo no es la semántica de «foto»:
// `computeAlbaranContentHash` sella estas líneas como el contenido FIRMADO por el cliente. Volver
// a traerlas del presupuesto no actualizaría una vista — rompería la firma.
//
// Las que no pueden ser línea de albarán se DESCARTAN, porque `validarLineas` rechaza el LOTE
// entero si una sola no vale: colarlas convertiría el prellenado en un error al crear. Quien
// llama compara los dos tamaños para avisar — descartar en silencio en un documento que se firma
// es lo que SCRUM-271 vino a cerrar.
// ── SCRUM-367 · AQUÍ SE ATA CADA LÍNEA A SU ORIGEN ────────────────────────────────────
//
// Éste es el único camino que prellena un albarán desde el presupuesto, así que es el único sitio
// donde el vínculo se puede establecer con certeza — después ya no hay forma de saber de qué línea
// salió cada una salvo cruzando textos, que no es un mecanismo: es una apuesta.
//
// ⚠️ EL ÍNDICE ES EL DE `lines`, NO EL DE `out`. Esta función DESCARTA las líneas que no pueden ser
// línea de albarán, así que las dos listas se desalinean en cuanto se cae una: usar la posición de
// salida ataría la línea 3 del albarán a la 3 del presupuesto cuando en realidad es la 4. Un enlace
// desplazado es peor que ninguno, porque C6 se lo creería y respondería sobre la partida
// equivocada.
function lineasDeQuoteParaAlbaran(lines) {
  if (!Array.isArray(lines)) return [];
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const concepto = typeof l?.concept === 'string' ? l.concept.trim() : '';
    const cantidad = Number(l?.qty);
    if (!concepto || !(cantidad > 0)) continue;
    // `unidad` no viene del presupuesto y el albarán la exige: 'ud' es común, neutro y editable
    // por línea. Vacía dejaría un «—» en el papel que alguien lee en obra.
    out.push({ concepto, cantidad, unidad: 'ud', quoteLineIndex: i });
  }
  return out;
}

/**
 * @param altaAlbaran SCRUM-606 (ALB-01) · `{quoteId}` cuando se llega desde el buscador de «Nuevo
 *   albarán» de la pestaña Albaranes, `{parteId}` cuando se llega de «Hacer albarán con este parte»
 *   (SCRUM-1695), `null` en todas las demás navegaciones. Es un argumento de
 *   UN SOLO USO (no vive en `appState`), y lo único que hace es abrir aquí la hoja de alta que ya
 *   existe — no crea nada por su cuenta ni cambia lo que se pinta.
 */
// S2 · SCRUM-1907b · qué MANDA al cliente cada rama del CTA único (claves de `CONFIRMAR_ENVIO_TEXTOS.que`).
// Las que no están (emitir, nuevo…) no envían nada y no piden confirmación.
const ENVIO_DEL_CTA = Object.freeze({ cobrar: 'cobro', recordar: 'recordatorio', firmar: 'albaranAFirmar' });

// SCRUM-1762az · la última ventana de «Consolidar» de cada trabajo: si se sale con el envío en marcha y se vuelve a abrir, el fallo va a ésta.
const ventanaDeConsolidar = new Map();

// `avisoAlVolver` (SCRUM-1986m) · el aviso de error que ya se estaba leyendo cuando la ficha se recarga sola.
async function renderJobDetailView(container, jobId, altaAlbaran, avisoAlVolver) {
  // SCRUM-1768 (vuelta 2) · la pestaña abierta se conserva sólo si se repinta ESTA ficha (un `refresh()`
  // tras guardar algo): el hueco todavía la enseña. Volver al Trabajo desde otra pantalla abre la de
  // defecto, que es la que cuenta lo que toca hacer ahora.
  const recordada = container.querySelector && container.querySelector('.detail-page--trabajo') ? pestanaDeLaFicha : null;
  container.innerHTML = '';
  const id = Number(jobId);
  // SCRUM-1994 · la pestaña pedida (de un solo uso) manda sobre la recordada, y sólo para ESTE Trabajo.
  const pedida = pestanaPedidaDeLaFicha && pestanaPedidaDeLaFicha.jobId === id ? pestanaPedidaDeLaFicha : null;
  pestanaPedidaDeLaFicha = null;

  const page = document.createElement('div');
  // S2 · SCRUM-1725 · `detail-page--trabajo` sólo da a la ficha del Trabajo el lenguaje del parte
  // (tarjeta por bloque, styles.css, bloque «S2 · SCRUM-1725»). `.detail-page` lo comparten cinco
  // fichas; la clase es la frontera para que ninguna otra cambie. Forma, no función.
  page.className = 'detail-page detail-page--trabajo';
  page.dataset.ficha = 'trabajo:' + id; // SCRUM-1762bf
  container.appendChild(page);

  const head = document.createElement('div');
  head.className = 'detail-head';
  page.appendChild(head);
  const headLeft = document.createElement('div');
  // SCRUM-917f: la columna del título necesita clase propia por una razón mecánica, no estética.
  // `.detail-head` es flex, y dentro de un flex un hijo NO encoge por debajo de su contenido: sin
  // `min-width: 0` aquí, el `text-overflow: ellipsis` del título y del subtítulo no llega a actuar
  // NUNCA y un nombre largo sigue empujando el chip de estado y la barra de acciones.
  headLeft.className = 'detail-head-izq';
  // ── SCRUM-317 (G2) · migas + título, en vez de un botón de volver ────────────────────
  //
  // El subtítulo anterior —«Detalle del trabajo, cobros y documentos.»— desaparece: describía
  // LA PANTALLA, no el trabajo, y eso ya lo dicen las migas. Espacio gastado en decir dónde
  // estás cuando lo que hace falta es decir QUÉ es esto.
  //
  // Las migas dicen `Trabajos ›` (no `Presupuestos ›`), que suena obvio y es exactamente el
  // defecto que este ticket arregla.
  const migas = document.createElement('nav');
  migas.className = 'detail-migas';
  migas.setAttribute('aria-label', 'Migas de navegación');
  const migaTrabajos = document.createElement('button');
  migaTrabajos.type = 'button';
  migaTrabajos.className = 'detail-miga-link';
  migaTrabajos.textContent = 'Trabajos';
  migaTrabajos.addEventListener('click', () => { if (window.renderAppView) window.renderAppView('jobs'); });
  const migaSep = document.createElement('span');
  migaSep.className = 'detail-miga-sep';
  migaSep.setAttribute('aria-hidden', 'true');
  migaSep.textContent = '›';
  // SCRUM-917f: aquí vivía `migaActual`, que repetía «cliente · trabajo» tres píxeles encima del
  // título y del subtítulo, que dicen lo mismo. Las migas contestan DÓNDE ESTÁS; QUÉ ESTÁS MIRANDO
  // lo contesta el título, y con más tamaño. Con ella, el nombre del cliente salía CINCO veces en
  // la pantalla, tres de ellas en los 139 px de la cabecera.
  migas.appendChild(migaTrabajos);
  migas.appendChild(migaSep);
  headLeft.appendChild(migas);
  const h2 = document.createElement('h2');
  headLeft.appendChild(h2);
  const sub = document.createElement('p');
  sub.className = 'detail-sub';
  headLeft.appendChild(sub);
  // SCRUM-1672: la CITA, en su propia línea de la cabecera. Antes la ficha no pintaba `scheduledAt`
  // en ningún sitio, y el único día visible (la fecha de alta) se leía como si fuera la cita.
  const cita = document.createElement('p');
  cita.className = 'detail-sub detail-cita';
  headLeft.appendChild(cita);
  const instalacion = document.createElement('p'); // SCRUM-2198af · de qué instalación es
  instalacion.className = 'detail-sub detail-instalacion';
  instalacion.style.display = 'none';
  headLeft.appendChild(instalacion);
  // ── SCRUM-316 (G1) · los DOS chips, en la cabecera y juntos ──────────────────────────
  // Estado del TRABAJO y estado de COBRO. Bajaban del bloque de resumen; aquí están donde el
  // patrón los pide, al lado del título.
  //
  // ⚠️ Están juntos y NO son simétricos, y el código no debe sugerir que lo sean: el primero es
  // un estado con tabla de transiciones y auditoría; el segundo es `estadoCobroFor(cobrado,
  // aceptado)`, una división que se recalcula en cada lectura y que no tiene columna en la BD.
  const chips = document.createElement('div');
  chips.className = 'detail-head-chips';
  headLeft.appendChild(chips);
  head.appendChild(headLeft);

  // ── SCRUM-316 (G1) · LA BARRA DE ACCIONES DE LA CABECERA ─────────────────────────────
  //
  // La ley del patrón (B2, SCRUM-283): UNA primaria · máximo DOS secundarias · el resto en «⋮».
  // Se pinta desde `jobActionsRegistry.js`, la MISMA tabla que verifica el guard: nadie la escribe
  // dos veces y una acción que nadie declaró no llega a la cabecera aunque alguien la cree.
  const headRight = document.createElement('div');
  headRight.className = 'detail-head-acciones';
  head.appendChild(headRight);

  const cubosCabecera = { primaria: [], secundaria: [], overflow: [] };
  // Se COLECTA durante el render y se ENSAMBLA al final: así el orden en que cada sección crea su
  // botón no decide el orden de la cabecera — lo decide el registro.
  const enCabecera = (id, el) => {
    if (!el) return;
    const destino = typeof destinoAccionTrabajo === 'function' ? destinoAccionTrabajo(id) : null;
    if (!destino || !cubosCabecera[destino]) return;
    cubosCabecera[destino].push(el);
  };

  const statusBox = document.createElement('div');
  statusBox.className = 'alert';
  statusBox.style.cssText = 'margin:14px 22px 0;display:none';
  page.appendChild(statusBox);
  // SCRUM-1762an · y SE LLEVA A LA VISTA, como en las fichas del presupuesto y del albarán (SCRUM-1762ai, 1762ak): la caja va encima de
  // todo y casi todo se pulsa más abajo. Con una ventana abierta, el aviso va DENTRO: la caja de la página queda tapada.
  const irAlAviso = (caja) => {
    if (caja.textContent && typeof caja.scrollIntoView === 'function') caja.scrollIntoView({ block: 'nearest' });
  };
  let avisoEnVentana = null; // { ventana, caja } mientras hay una ventana que sabe enseñarlo
  const setStatus = (type, msg) => {
    const caja = avisoEnVentana && avisoEnVentana.ventana.parentNode ? avisoEnVentana.caja : statusBox;
    if (type) caja.setAttribute('role', type === 'error' ? 'alert' : 'status');
    else caja.removeAttribute('role');
    caja.setAttribute('aria-atomic', 'false');
    caja.textContent = msg || '';
    caja.className = 'alert' + (type === 'error' ? ' error' : type === 'success' ? ' success' : '');
    caja.style.display = type || msg ? 'block' : 'none';
    irAlAviso(caja);
    return caja;
  };

  // SCRUM-316 (G1): `cuerpo` es la rejilla del patrón — columna principal + rail derecho. El rail
  // solo se añade si G3 le da contenido (ver el final del render); mientras, `body` ocupa el ancho
  // entero y la pantalla se ve exactamente como hoy.
  const cuerpo = document.createElement('div');
  cuerpo.className = 'detail-cuerpo';
  page.appendChild(cuerpo);
  const body = document.createElement('div');
  cuerpo.appendChild(body);
  body.innerHTML = '<div class="detail-section"><p class="trabf-cargando">Cargando trabajo…</p></div>';

  let job;
  try {
    job = await apiRequest(`/admin/jobs/${id}`);
  } catch {
    body.innerHTML = '';
    setStatus('error', 'No pudimos cargar el trabajo.');
    return;
  }
  body.innerHTML = '';
  if (avisoAlVolver) setStatus('error', avisoAlVolver);

  // SCRUM-31 (F1): refresh se define arriba porque el CTA de cobro se pinta ahora en el
  // HÉROE (antes vivía al fondo, en 'Cobros'). Lo reutilizan también las acciones de albarán/factura.
  const refresh = () => renderJobDetailView(container, job.id);
  // SCRUM-1762bf · lo mismo, si se sigue en esta ficha: la respuesta que llega tarde no se pinta encima de otra pantalla, y su fallo sale flotando.
  // Lo que cobra o factura sigue con `refresh`.
  // SCRUM-1762bl · y sin cortar lo que se esté escribiendo: se espera a salir del campo. Lo que la ficha haya dicho mientras tanto se conserva.
  const refrescar = (() => {
    const refresh = () => {
      const dicho = statusBox.textContent;
      return repintarAlSoltar(container, () => renderJobDetailView(container, job.id, undefined, statusBox.textContent !== dicho ? statusBox.textContent : undefined));
    };
    const refrescar = () => (sigueEnLaFicha(container, page) ? refresh() : undefined);
    return refrescar;
  })();
  const decirFallo = (texto) => avisarSiNoSeVe(setStatus('error', texto));

  // ── SCRUM-317 (G2) · el Trabajo se llama por su nombre ───────────────────────────────
  //     SCRUM-917f · …y el que manda es el nombre DEL TRABAJO, no el del cliente.
  //
  // TÍTULO = el NOMBRE DEL TRABAJO; si el pro no le ha puesto ninguno, el CLIENTE. Las dos ramas
  // salen de datos que el presupuesto no puede quitar (`customerId` es NOT NULL), que es el
  // principio entero de SCRUM-317: un Trabajo sin presupuesto no se queda sin título.
  // SUBTÍTULO = cliente · fecha · presupuesto.
  //
  // ⚠️ POR QUÉ SE DA LA VUELTA: medido en el PASO 0 de 917f, con el Trabajo #3104 el nombre del
  // cliente salía CINCO veces en la pantalla, TRES de ellas dentro de los 139 px de la cabecera
  // (miga, título y subtítulo). El cliente ya vive entero en el rail de la derecha, con su
  // teléfono. Lo que no estaba en ningún sitio destacado era de QUÉ trabajo es esto.
  //
  // ⚠️ EL SEPARADOR SOLO SE PINTA SI HAY ALGO A LOS DOS LADOS. `unirCon` es la única forma de
  // componer estas líneas en esta vista, precisamente para que no exista el camino que produce
  // `Francisco Jiménez · undefined` o un `·` colgando. Filtra vacíos, nulos y espacios: los
  // tres se ven igual de mal y los tres llegan por caminos distintos.
  const unirCon = (sep, ...partes) => partes
    .map((p) => (p == null ? '' : String(p).trim()))
    .filter(Boolean)
    .join(sep);

  // Fecha NEUTRA, sin «desde el»: el Trabajo tiene CINCO estados y «desde el» suena a abierto
  // en uno `terminado` o `cerrado`. La fecha sola es verdad en los cinco.
  const fechaCorta = (v) => {
    if (!v) return '';
    const d = new Date(v);
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  };

  const nombreCliente = (job.customer?.name || '').trim();
  let nombreTrabajo = (job.titulo || '').trim();
  // SCRUM-424: el valor actual de la dirección de la obra, para el campo de «Datos» y para saber
  // si al salir del campo hay algo que guardar. NO se pinta en la cabecera: eso es el rail.
  let direccionObra = (job.direccion || '').trim();

  // La referencia del presupuesto de origen, si lo hay. Un Trabajo puede no tenerlo
  // (`Job.quoteId` es `Int?`), y por eso pasa por `unirCon` como una parte más: si falta, no
  // cuelga ningún separador.
  // SCRUM-1444i · el número lo manda HECHO el servidor, con su revisión y su almohadilla («#12.1»).
  const numPresupuesto = job.quote?.numeroVisible || (job.quote?.number != null ? `#${job.quote.number}` : '');
  const refPresupuesto = numPresupuesto ? `Presupuesto ${numPresupuesto}` : '';

  h2.textContent = nombreTrabajo || nombreCliente || 'Trabajo';
  // SCRUM-1672 · textos firmados en SCRUM-1656 c.21408 (tanda c.21405, entradas 1 y 2): la fecha
  // de alta lleva su rótulo («Abierto el 10 nov») para no leerse como la cita.
  const alta = fechaCorta(job.createdAt);
  sub.textContent = unirCon(' · ', nombreCliente, alta ? `Abierto el ${alta}` : '', refPresupuesto);
  // Un subtítulo vacío no deja un párrafo en blanco empujando la pantalla.
  sub.style.display = sub.textContent ? '' : 'none';
  // «Cita: jue 12 nov, 09:00». Mismo dato y misma zona horaria (la del navegador) que la columna
  // de la lista (jobsView.js `jobRow`); el literal firmado no lleva la coma tras el día de la semana.
  const fechaCita = (v) => {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    const dia = d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/,/g, '');
    const hora = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    return `${dia}, ${hora}`;
  };
  const cuandoCita = fechaCita(job.scheduledAt);
  cita.textContent = cuandoCita ? `Cita: ${cuandoCita}` : '';
  cita.style.display = cuandoCita ? '' : 'none';
  // SCRUM-2198af · dos alarmas del mismo cliente se veían iguales hasta abrir el parte. Solo llega con los mantenimientos encendidos.
  if (job.instalacion) {
    instalacion.textContent = 'Instalación: ' + unirCon(' · ', job.instalacion.nombre, job.instalacion.sitio, job.instalacion.ubicacion); // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25303)
    instalacion.style.display = '';
  }

  // SCRUM-2029 · RESPONSABLE (bloque del rail) dice los ASIGNADOS, o «Sin asignar»: lo mismo que la línea
  // «Quién lo ejecuta» y que la lista. Antes decía quién lo creó (`job.operario`, SCRUM-57), y el mismo
  // trabajo tenía dos responsables en la misma pantalla. El dato sigue llegando; aquí ya no se pinta.
  const responsableName = resumenDeQuien({ nombres: nombresDeAsignados(job.asignados) });

  const cur = job.quote?.currency || 'EUR';
  const aceptado = Number(job.totalAceptado || 0);
  const cobrado = Number(job.totalCobrado || 0);
  // SCRUM-2016 p.2 · lo que falta se mide contra el MAYOR de lo aceptado y lo facturado (opción A del
  // fundador, c.23713). La regla vive en `importesDeCobro` (jobCobroHuecos.js), la misma que pinta
  // «Qué falta para cobrar» y su aviso: una decisión de producto no vive en una vista (SCRUM-831).
  const dineroDeLaFicha = importesDeCobro(job);
  const referencia = dineroDeLaFicha.referencia;
  const pendiente = quedaPorCobrar(referencia, cobrado); // SCRUM-1451d: la misma resta que la lista (terminadoSinCobrar.js)
  const pct = referencia > 0 ? (pendiente > 0 ? Math.min(100, Math.round((cobrado / referencia) * 100)) : 100) : 0;
  const cobroCls = cobroPillClass(job.estadoCobro);
  const jobMeta = jobStatusMeta(job.status); // SCRUM-31 (F1): estado del Trabajo, hoy invisible en el detalle
  const isTecnico = window.appUserRole === 'tecnico'; // SCRUM-89: veta de acciones de dinero (admin-only, 403 backend)
  // SCRUM-1662/1707 (D1, contexto SCRUM-1725 c.21713) · quien no ve el cobro no recibe lo cobrado:
  // el servidor (`trabajoParaElRol`) le manda `totalCobrado`/`estadoCobro` vacíos, y esta ficha
  // DERIVA de ahí «Te falta por cobrar», «Cobrado» y la barra — con lo cobrado a 0 diría que falta el
  // importe entero: una cifra FALSA. Se queda el IMPORTE («Aceptado», firma c.21547 Q1).
  // La pregunta es la MISMA que la lista (`window.veEstadoDeCobro`, S4, SCRUM-1725): una decisión de
  // producto no vive en una vista (SCRUM-831). Si esa función aún no ha llegado (otro PR), cae a su
  // misma lista blanca: sólo el admin; un rol desconocido NO ve (fail-closed, SCRUM-147).
  const veCobro = typeof window.veEstadoDeCobro === 'function'
    ? window.veEstadoDeCobro(window.appUserRole) === true
    : window.appUserRole === 'admin';

  // ── SCRUM-320 (G5) · QUÉ FALTA PARA COBRAR ──────────────────────────────────────────
  //
  // G4 dejó el hueco declarado en `SECCIONES_CUERPO`; aquí se llena. Va la PRIMERA del cuerpo, que
  // es su sitio en el ciclo: qué falta → entregado → facturado.
  //
  // ⚠️ NO TIENE CTA PROPIO. La cabecera contesta «¿cuál es LA siguiente acción?» —una sola, y la
  // elige `jobNextAction`—. Ésta contesta «¿qué falta para cobrar?», que puede tener VARIAS
  // respuestas a la vez. Enumerar huecos no exige elegir uno: cada hueco lleva su propio enlace en
  // su propia línea, así que la escalera no se toca y las dos superficies no pueden contradecirse.
  //
  // Si no hay ningún hueco, la sección NO SE PINTA: no falta nada, y preguntar qué falta cuando no
  // falta nada es ruido (misma regla del hueco que G3 y G4).
  // SCRUM-1662/1707 (D1) · «Lo que falta» es cobro: sus huecos y su exceso salen de lo cobrado.
  if (typeof seccionCobroVisible === 'function' && seccionCobroVisible(job)) {
    // SCRUM-1164 · y en `receipt` cuenta con los huecos que QUEDAN tras ocultar los de facturar: si
    // sólo había ésos, la sección sería un título «Lo que falta» sobre una lista vacía. Va DENTRO de
    // su condición, no sumada a ella: la sección se sigue montando bajo su propio `if` (SCRUM-320).
    if (veCobro && (huecosVisibles(job).length > 0 || importesDeCobro(job).cobradoDeMas > 0)) {
      const cobroSec = document.createElement('div');
      cobroSec.className = 'detail-section';
      body.appendChild(cobroSec);
      pintarQueFaltaParaCobrar(cobroSec, job, fmtMoneyEs, cur);
    }
  }

  // ── Resumen: estado de cobro + total + barra + cobrado/pendiente ──
  const sumSec = document.createElement('div');
  sumSec.className = 'detail-section';
  // SCRUM-917i · aquí NO se cuelga todavía. Se colgaba siempre, antes de saber si tenía algo que
  // decir, y en un Trabajo sin importe (`totalAceptado` null) quedaba en pantalla una sección de
  // 37 px —su relleno y su borde— sin nada dentro. Se cuelga abajo, con la franja, bajo la misma
  // guarda que decide si hay franja: misma regla del hueco que «Lo que falta», justo encima.
  // SCRUM-31 (F1) puso aquí el cliente con tap-to-call. SCRUM-318 (G3) lo sube al rail (bloque
  // CLIENTE), donde vive el contexto y donde ya no compite con el dinero por la misma franja.
  const sumRow = document.createElement('div');
  sumRow.className = 'detail-summary';
  sumSec.appendChild(sumRow);
  // SCRUM-31 (F1): estado del TRABAJO + estado de cobro JUNTOS (antes solo se veía el de cobro).
  // SCRUM-316 (G1): los dos chips suben a la CABECERA (`chips`, creado con el título). Aquí ya no
  // se pintan — tenerlos en los dos sitios sería la misma verdad dicha dos veces.
  //
  // ⚠️ CONFLICTO CON SCRUM-363, RESUELTO CONSERVANDO LAS DOS: 363 decide CUÁNDO hay chip de cobro
  // y 316 decide DÓNDE va. Son respuestas a preguntas distintas y ninguna sustituye a la otra —
  // quedarse con la de 316 habría devuelto el «Parcial» falso a la pantalla, en su sitio nuevo.
  chips.innerHTML =
    `<span class="status-pill ${jobMeta.pillClass}">${esc(jobMeta.label)}</span>` +
    // SCRUM-363 · sin eje de cobro NO se pinta chip. Ni «Parcial», ni «Pendiente», ni un hueco
    // gris: un Trabajo sin importe de referencia no admite ninguna afirmación sobre su dinero, y
    // «Parcial» era una afirmación FALSA que además no se podía deshacer nunca (la pestaña
    // «Pagado» no lo enseñaba jamás, así que el pro perseguía un pago que ya tenía).
    // SCRUM-1164 (fila F) · y en `receipt` tampoco: sin cobro por YaQu el cobrado no se mueve nunca
    // de 0, así que el chip diría «Pendiente» para siempre, cobre el profesional o no. El modo va
    // FUERA de la condición de SCRUM-363, que se queda tal cual: son dos razones distintas para callar.
    (enModoJustificante() ? '' : (job.estadoCobro ? `<span class="status-pill ${cobroCls}">${esc(job.estadoCobro)}</span>` : ''));
  // 🔴 SCRUM-917e (D) · EL DINERO SE DICE UNA VEZ. Aquí había un titular «Total aceptado» a 2,2 rem
  // y, debajo, una barra que repetía «Cobrado X de Y». Entre eso, las cuatro filas de importes de
  // «Qué falta para cobrar» y el bloque DINERO del rail, **«590,00 €» se leía SIETE veces en la
  // misma pantalla** — medido hoy, no heredado del prototipo:
  // `docs/master/evidencias/SCRUM-917/salida-paso0-detalle.txt`. Nueve importes para dos valores.
  // Eso es, medido, la sensación de «rudimentario»: no hay nada mal calculado, hay una pantalla que
  // no elige.
  //
  // Ahora es UNA franja y se acabó: la cifra grande es LO QUE FALTA —que es la pregunta del jefe—,
  // al lado el aceptado y el cobrado una sola vez cada uno, y debajo la barra SIN texto, porque las
  // dos cifras que decía acaban de darse dos centímetros más arriba.
  //
  // ⚠️ SCRUM-651 SE CONSERVA, y es la razón de la guarda: en un Trabajo sin presupuesto
  // `totalAceptado` llega `null`, el `|| 0` de arriba lo volvía 0 y la pantalla anunciaba
  // «Total aceptado 0,00 €», que se lee como «presupuestaste cero» — una afirmación, y falsa.
  // La guarda mira `totalAceptado != null` y NO `aceptado > 0`: un presupuesto aceptado por 0 € es
  // raro pero es un dato que existe. Lo que se calla es lo que NO CONSTA, que es otra cosa.
  // Sin franja, ese caso se queda sin decir cuánto falta: lo recoge la tarjeta «Lo que falta»
  // (SCRUM-917f, bloque E), que para eso pregunta si hay franja antes de repetir una cifra.
  // 🔴 SCRUM-917e (D) · RE-ANCLAJE DE SCRUM-318/363 — SIN EJE NO SE AFIRMA NADA DEL DINERO.
  // El bloque DINERO del rail, que esta franja sustituye, tenía este contrato escrito y medido:
  // con `totalAceptado` 0 y 300 € cobrados pintaba SOLO «Cobrado», y NUNCA «Pendiente», porque un
  // importe derivado sin eje contra el que medirlo es una afirmación que no se puede sostener (es
  // el mismo defecto que SCRUM-363 quitó del chip de cobro). Al bajar el dinero a la franja, ese
  // contrato se quedó sin superficie y la franja lo rompió: medido hoy, con aceptado 0 y cobrado
  // 300 € decía «Cobrado del todo · 0,00 €» encima de un «Cobrado 300,00 €» — la pantalla
  // contradiciéndose en cuatro centímetros.
  //
  // Así que el eje manda sobre el FOCO, no sobre la franja entera: los lados son DATOS MEDIDOS
  // (lo aceptado y lo cobrado, cada uno el suyo) y se siguen diciendo; lo que se calla es lo
  // DERIVADO. Ni un rótulo nuevo: se omite el que había.
  //
  // ⚠️ LA CONDICIÓN DE LA FRANJA NO SE TOCA, y esto NO es un detalle de estilo. El primer intento
  // fue `!= null && (hayEje || cobrado > 0)`, y lo tumbó el control positivo de SCRUM-651: un
  // presupuesto aceptado por 0 € es raro pero es un dato que CONSTA, y esa condición lo escondía.
  // Los dos contratos caben a la vez porque hablan de cosas distintas — 651 de si el dato consta
  // (la franja), 318/363 de si hay eje para derivar (el foco).
  const hayEje = aceptado > 0;
  if (job.totalAceptado != null) {
    // SCRUM-917i · el resumen se cuelga AQUÍ: sólo existe si tiene franja.
    // SCRUM-1768 (vuelta 2, c.22113) · …y se cuelga en la CABECERA, encima de las acciones: el dinero
    // es lo primero que se lee de un Trabajo (AB1), no una tarjeta más entre las pestañas. Es el MISMO
    // nodo con la misma franja dentro; sólo cambia dónde se cuelga.
    sumSec.classList.add('detail-head-dinero');
    head.insertBefore(sumSec, headRight);
    const franja = document.createElement('div');
    franja.className = 'detail-dinero';

    const foco = document.createElement('div');
    // SCRUM-1164 (fila F) · en `receipt` se calla el FOCO («Te falta por cobrar X €» / «Cobrado del
    // todo»): es un DERIVADO del cobrado, y el cobrado por YaQu es 0 para siempre en este modo. Los
    // lados (Aceptado, Cobrado) son datos medidos y se siguen diciendo — mismo reparto que ya hace
    // el caso sin eje de justo arriba: se calla lo derivado, no el dato.
    if (veCobro && hayEje && !enModoJustificante()) {
      const rot = document.createElement('span');
      rot.className = 'detail-dinero__rotulo';
      // «Cobrado del todo» en vez de «Te falta por cobrar 0,00 €»: enseñar un cero donde se espera
      // una deuda obliga a leer el número para entender que no hay nada que hacer.
      rot.textContent = pendiente > 0 ? 'Te falta por cobrar' : 'Cobrado del todo';
      const gr = document.createElement('div');
      gr.className = 'detail-dinero__grande' + (pendiente > 0 ? '' : ' detail-dinero__grande--ok');
      // SCRUM-2016 p.2 · «Cobrado del todo» enseña aquello contra lo que se midió: el trabajo 77 decía
      // «Cobrado del todo 1,21 €» con 72,60 € facturados y cobrados.
      gr.textContent = fmtMoneyEs(pendiente > 0 ? pendiente : referencia, cur);
      foco.append(rot, gr);
    }

    // Aceptado y Cobrado, al lado y en este orden. Son el contexto de la cifra grande, no su
    // competencia: por eso van juntos, pequeños, y NO se repiten en ningún otro sitio.
    const lat = document.createElement('div');
    lat.className = 'detail-dinero__lados';
    // SCRUM-1662/1707 (D1) · sin `veCobro`, sólo el importe: «Cobrado» sería el 0 vacío del servidor.
    const lados = veCobro ? [['Aceptado', aceptado], ['Cobrado', cobrado]] : [['Aceptado', aceptado]];
    for (const [etiqueta, valor] of lados) {
      const l = document.createElement('div');
      l.className = 'detail-dinero__lado';
      const e = document.createElement('span');
      e.textContent = etiqueta;
      const v = document.createElement('b');
      v.className = 'detail-dinero__lado-cifra';
      v.textContent = fmtMoneyEs(valor, cur);
      // El separador va como NODO DE TEXTO, no como cadena suelta. `append(' ')` es DOM válido en
      // el navegador —por eso el guard en Chrome salía verde—, pero era la ÚNICA aparición de esa
      // forma en `public/` (la otra separación del fichero, en la casilla de la factura, ya usa
      // `createTextNode`) y el banco de vistas no la atiende: la vista REVENTABA al montarse y los
      // dos contratos de SCRUM-817 caían en su SUELO, sin llegar a mirar el orden que vigilan.
      l.append(e, document.createTextNode(' '), v);
      lat.appendChild(l);
    }
    franja.append(foco, lat);
    sumRow.appendChild(franja);

    // La barra, debajo y MUDA. No se usa `progressBar()` a propósito: esa función escribe
    // «Cobrado X de Y» dentro, la comparten otras cuatro pantallas y cambiarla aquí las movería a
    // todas. Aquí hace falta la barra sin su texto, así que se pinta la barra, no se toca la
    // función. El ancho es un DATO (el porcentaje cobrado), no un estilo: va por `.style.width`,
    // igual que hace `progressBar`, y es lo único que no puede vivir en la hoja.
    if (veCobro && aceptado > 0) {
      const barra = document.createElement('div');
      barra.className = 'detail-dinero__barra';
      barra.setAttribute('role', 'progressbar');
      barra.setAttribute('aria-valuemin', '0');
      barra.setAttribute('aria-valuemax', '100');
      barra.setAttribute('aria-valuenow', String(Math.round(pct)));
      // El lector de pantalla SÍ necesita el texto que la vista ya no repite.
      // SCRUM-2016 p.2 · el «de» es la misma referencia que el porcentaje (`pct`), no otra cifra.
      barra.setAttribute('aria-label', `Cobrado ${fmtMoneyEs(cobrado, cur)} de ${fmtMoneyEs(referencia, cur)}`);
      const relleno = document.createElement('i');
      relleno.className = 'detail-dinero__barra-relleno';
      relleno.style.width = Math.max(0, Math.min(100, pct)) + '%';
      barra.appendChild(relleno);
      sumSec.appendChild(barra);
    }
  }

  // ── CTA primario del HÉROE — la SIGUIENTE acción del Trabajo (SCRUM-31 F4). jobNextAction
  // decide CUÁL por la escalera aprobada; aquí SOLO se ejecuta, reutilizando endpoints existentes
  // (collect-rest / send-reminder / enviar-para-firmar / emitir / nuevo albarán). Cero lógica nueva.
  // SCRUM-316 (G1): el CTA es la PRIMARIA del patrón y sube a la cabecera. Quién la ocupa lo sigue
  // decidiendo la escalera, con el mismo criterio y la misma llamada: aquí solo cambia DÓNDE se
  // cuelga. Es la única acción que puede ocupar ese hueco, y por eso el registro declara el slot
  // sin declarar su ocupante.
  const nextAct = jobNextAction(job, !isTecnico);
  if (nextAct) {
    // SCRUM-823 · UN SOLO SITIO por el que el mensaje del servidor puede asomar en este CTA.
    // El trinquete de SCRUM-644 cuenta SITIOS, y este ticket añade un camino de fallo más (el del
    // agendado): los dos entran por aquí, así que el número no sube. El texto es el que ya había.
    // SCRUM-1160 · el 409 sin firmar de `collect-rest` pinta el texto firmado (`albaranAccion.js`).
    const falloDelCta = (err) => setStatus('error', (window.errorDeFacturarSinFirmar && window.errorDeFacturarSinFirmar(err?.data))
      || (window.errorDeEmitirSinLineas && window.errorDeEmitirSinLineas(err?.data))
      || mensajeDeFallo('No se pudo completar la acción', err));
    const cta = document.createElement('button');
    // 🔴 SCRUM-380 · SIN `btn-sm`, y el arreglo va POR AQUÍ y no por el CSS.
    //
    // Medido en Chrome a 360 y 390 px: con `btn-sm` este botón salía a **30×124,9 px**. Es la
    // acción que se pulsa de pie, en una obra, con una mano y con guantes — y era el objetivo
    // táctil más pequeño de la pantalla.
    //
    // El primer intento fue subir `.btn-primary.btn-sm` a 44 en móvil, y **chocó con el control
    // negativo de SCRUM-352**: «el bump no debe convertir un `btn-sm` en un botón normal». Ese
    // guard tiene razón y se respeta ENTERO. El defecto no era que `btn-sm` midiera 30: era que
    // **la primaria de una pantalla fuera un `btn-sm`**. Se cambia la clase de ESTE botón y
    // `btn-sm` sigue midiendo 30 para todo lo demás.
    cta.className = 'btn-primary';
    // ── SCRUM-1749 · COMO MUCHO UNA RELLENA POR PANTALLA: EL PASO QUE HACE AVANZAR EL TRABAJO HOY ──
    // Regla reconciliada (SCRUM-1739 c.22030) aplicada a la ficha (SCRUM-1749 c.22041). La escalera
    // NO cambia —misma acción, mismo hueco de la cabecera, mismo ejecutor—: cambia cuánto pesa.
    // Se queda RELLENA sólo cuando es el paso de hoy, igual que en la tarjeta de la lista:
    //   · «💰 Cobrar el resto» (`cobrar`), el momento del dinero;
    //   · «▶ Empezar» de un agendado PARA HOY. «Hoy» lo decide `grupoDeTrabajo` (jobsView.js), la
    //     MISMA regla que la tarjeta, la cabecera del grupo «📅 Hoy» y la cifra «Para hoy»: se LLAMA,
    //     no se copia. Si no está cargada, no se sabe qué es hoy y NO se rellena (falla cerrado).
    // Lo demás —«Agendar», «Recordar pago» y los tres del albarán— va con contorno. En EN CURSO la
    // rellena es la puerta al PARTE de su sección (abajo); un terminado sin resto se queda sin
    // rellena: «como mucho una» es techo, no suelo (c.22041).
    // SCRUM-1900c · «▶ Empezar» ya no existe (variante B, SCRUM-1900 c.23099): el paso de hoy de un
    // trabajo sin terminar es «Abrir parte», en la sección Partes. Al CTA sólo le queda el dinero.
    const esElPasoDeHoy = nextAct.kind === 'cobrar';
    if (!esElPasoDeHoy) cta.className = 'btn-secondary btn-sm job-toolbar-btn-44'; // SCRUM-962 (AB6), como sus vecinas
    cta.textContent = nextAct.label;
    // SCRUM-1725h · la IDENTIDAD del CTA, que no depende de su peso: desde 1749 puede ir relleno o con
    // contorno, y `guard:escalera-por-estado` lo buscaba por `btn-primary` (se quedó ciego y mudo).
    cta.dataset.accion = 'cta';
    // SCRUM-1762ao · cobrar y emitir, uno cada vez: la lista y la ficha del albarán usan las mismas claves.
    const claveDelCta = { cobrar: 'cobrar:' + job.id, emitir: 'emitir:' + nextAct.albaranId }[nextAct.kind];
    cta.addEventListener('click', async () => {
      // 🔴 S2 · SCRUM-1907b · tres de las ramas de abajo MANDAN un WhatsApp al cliente, y «Cobrar el resto»
      // ni lo dice en el rótulo. Antes del POST, la confirmación con el destinatario: el cliente del trabajo,
      // que es el de sus facturas y sus albaranes. Sin confirmar (o sin pieza), no sale nada.
      const queSeEnvia = ENVIO_DEL_CTA[nextAct.kind];
      if (queSeEnvia) {
        const cli = job.customer || {};
        tragarElRepetidoDelEnvio(); // SCRUM-1762ao · y al contestar, abajo
        const confirmado = typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
          que: queSeEnvia, canal: 'whatsapp', nombre: cli.name, contacto: window.numeroDeWhatsApp(cli), junto: cta,
          antes: nextAct.kind === 'cobrar' ? window.antesDeCobrar(job) : '', // SCRUM-2169 · cobrar además crea la factura
        });
        tragarElRepetidoDelEnvio();
        if (!confirmado) return;
      }
      // SCRUM-1748 (c.22021) · emitir no manda nada, pero fija los datos del cliente: también se pregunta.
      if (nextAct.kind === 'emitir') {
        tragarElRepetidoDelEnvio();
        const emitir = typeof window.confirmarEmision === 'function' && await window.confirmarEmision({ junto: cta });
        tragarElRepetidoDelEnvio();
        if (!emitir) return;
      }
      cta.disabled = true;
      const orig = cta.textContent;
      cta.textContent = 'Enviando…';
      const fin = claveDelCta ? ponerEnMarcha(claveDelCta) : () => {};
      try {
        if (nextAct.kind === 'cobrar') {
          const r = await apiRequest(`/admin/jobs/${job.id}/collect-rest`, { method: 'POST', body: job.siguienteCobro ? JSON.stringify({ quoteId: job.siguienteCobro.quoteId, tramo: job.siguienteCobro.tramo, importe: job.siguienteCobro.importe }) : undefined });
          fin(true);
          // SCRUM-126: la factura se crea siempre; el envío es un efecto secundario con su
          // propio resultado en r.whatsapp.sent (ver api.js: waCollectRestSent).
          const waSent = waCollectRestSent(r.whatsapp);
          showToast(waSent
            ? `💰 Enlace de cobro enviado (${fmtMoneyEs(r.amount, r.currency)})`
            : 'Cobro creado — el WhatsApp falló, reenvíalo desde Cobros', waSent ? 'ok' : 'warn');
          refresh();
        } else if (nextAct.kind === 'recordar') {
          const d = await apiRequest(`/admin/invoices/${nextAct.invoiceId}/send-reminder`, { method: 'POST' });
          // SCRUM-115: el endpoint responde 200+ok:true incluso si el envío falló — el
          // resultado real vive en `sent`, no en que la petición haya llegado.
          if (d && d.sent === false) {
            showToast('El WhatsApp del recordatorio falló — reinténtalo desde la factura', 'warn');
            cta.disabled = false; cta.textContent = orig;
          } else {
            showToast('✓ Recordatorio enviado por WhatsApp.');
            refresh();
          }
        } else if (nextAct.kind === 'firmar') {
          const d = await apiRequest(`/admin/albaranes/${nextAct.albaranId}/enviar-para-firmar`, { method: 'POST' })
            .catch((e) => { if (envioSinRespuestaClara(e)) return { sent: false, error: 'envio_sin_confirmar', message: ENVIO_NO_SE_SABE.albaran }; throw e; }); // SCRUM-2202b
          if (d && d.error === 'envio_sin_confirmar') avisoDeNoSeSabe(setStatus('error', mensajeParaPersona({ data: d }, ENVIO_NO_SE_SABE.albaran)));
          else if (waSendFailed(d)) setStatus('error', d.message || 'No se pudo enviar por WhatsApp.');
          else { setStatus('', ''); showToast('✓ Enviado al cliente para firmar.'); } // SCRUM-2202h · la duda de antes ya no es verdad
          cta.disabled = false; cta.textContent = orig; // el albarán sigue emitido: no se refresca
        } else if (nextAct.kind === 'emitir') {
          await apiRequest(`/admin/albaranes/${nextAct.albaranId}/emitir`, { method: 'POST' });
          fin(true);
          showToast('✓ Albarán emitido.');
          refrescar();
        } else if (nextAct.kind === 'nuevo') {
          // SCRUM-303: este atajo creaba un albarán VACÍO de un POST —sin prellenar siquiera— y con
          // el número ya quemado. Ahora abre la MISMA hoja que el botón de la sección: un solo alta
          // nombrada, para que los dos caminos no vuelvan a divergir (SCRUM-366).
          await abrirAltaAlbaran('SIN_VALORAR');
          cta.disabled = false; cta.textContent = orig; // no se refresca: aún no existe nada
        } else if (nextAct.kind === 'agendar') {
          // ── SCRUM-823 · AGENDAR, TAMBIÉN DESDE AQUÍ ─────────────────────────────────────
          //
          // 🔴 ESTA PANTALLA NO SABÍA AGENDAR. `scheduledAt` aparecía CERO veces en este fichero y
          // no tenía ni una transición de estado: la lista era el único sitio del producto donde
          // se ponía una fecha. Por eso `abrirAgendarTrabajo` se ha mudado a `js/jobAgendar.js` —
          // el mismo movimiento que SCRUM-366 hizo con esta escalera, en espejo.
          //
          // Medido ANTES de escribir esto: con un `kind` que este `if/else` no cubre, el botón se
          // quedaba en «Enviando…» deshabilitado para siempre, sin escribir nada y sin decir nada.
          // El rótulo se restaura ANTES de abrir el modal porque abrirlo no es enviar: lo que
          // envía es el botón de dentro, y hasta entonces esto se puede cancelar.
          cta.disabled = false; cta.textContent = orig;
          abrirAgendarTrabajo(job, async (cuerpo, ok) => {
            try {
              await apiRequest(`/admin/jobs/${job.id}`, { method: 'PATCH', body: JSON.stringify(cuerpo) });
              if (ok) showToast(ok);
              refrescar();
            } catch (e) {
              // 🔴 EL MISMO SITIO QUE EL `catch` DE ABAJO, y no una copia. El trinquete de
              // SCRUM-644 cuenta los SITIOS que pintan un `.message` crudo del servidor, y el
              // techo de este fichero era 11: escribir aquí un `setStatus` propio lo subía a 12.
              // **Un trinquete sólo baja.** Los dos caminos —el fallo de la acción y el del
              // agendado— pasan por `falloDelCta`, así que el número no se mueve y el día que
              // alguien traduzca ese mensaje hay UN punto donde hacerlo, no dos.
              avisarSiNoSeVe(falloDelCta(e));
            }
          });
        }
        // SCRUM-1900c · aquí estaba el ejecutor de «▶ Empezar» (PATCH `status: 'en_curso'`). Decía
        // «reversible», y la FSM no deja volver de `en_curso` (SCRUM-1909). Con la variante B el paso
        // no existe: el trabajo empieza al abrir su primer parte, en el servidor.
      } catch (err) {
        fin(false);
        falloDelCta(err);
        if (nextAct.kind === 'cobrar' && envioSinRespuestaClara(err)) avisoDeNoSeSabe(setStatus('error', ENVIO_NO_SE_SABE.cobro)); // SCRUM-2202k · puede haber salido
        if (claveDelCta) avisarSiNoSeVe(statusBox); // SCRUM-1762az · cobrar y emitir
        // SCRUM-1986m · los plazos ya no son los de esta ficha: se recarga, para no volver a preguntar con otro importe.
        if (nextAct.kind === 'cobrar' && err && err.status === 409 && err.code === 'trabajo_cambiado') {
          if (page.parentNode === container) await renderJobDetailView(container, job.id, undefined, statusBox.textContent);
          return;
        }
        cta.disabled = false;
        cta.textContent = orig;
      }
    });
    if (claveDelCta && !cta.disabled) seguirEnMarcha(claveDelCta, cta, 'Enviando…');
    enCabecera('cta', cta);
  }

  // ── SCRUM-1680 (PILOTO-1) · TERMINAR Y CERRAR DESDE LA FICHA ────────────────────────────────
  //
  // Hasta aquí, sólo el «⋯» de la LISTA sabía terminar y cerrar: la ficha de un trabajo en curso no
  // tenía forma de acabarlo. Mismos literales, misma petición y misma condición que la lista
  // (`jobsView.js`, su «⋯»; regla 30: ni una palabra nueva). Dónde va cada una lo dice el registro
  // (`jobActionsRegistry.js`): terminar, secundaria; cerrar, «⋯» con su explicación entera
  // (SCRUM-344). El fallo pasa por `mensajeDeFallo`, como el resto de acciones de esta pantalla.
  const patchTrabajo = async (cuerpo, ok) => {
    try {
      await apiRequest(`/admin/jobs/${job.id}`, { method: 'PATCH', body: JSON.stringify(cuerpo) });
      if (ok) showToast(ok);
      refrescar();
    } catch (e) {
      // SCRUM-1762bf · si se ha ido, la pregunta no se le abre encima: se le dice que no se ha hecho.
      if (sigueEnLaFicha(container, page)) if (preguntarSiTerminar(e, () => patchTrabajo({ ...cuerpo, aunqueFalten: true }, ok))) return; // SCRUM-2198af
      decirFallo(mensajeDeFallo('No se pudo completar la acción', e));
    }
  };
  if (job.status === 'en_curso') {
    const terminarBtn = document.createElement('button');
    terminarBtn.type = 'button';
    // SCRUM-1762b · el ✅ pasa a icono del set del menú (`con-icono--hecho`, dibujado por CSS): el rótulo
    // es el mismo sin el emoji.
    terminarBtn.className = 'btn-secondary btn-sm job-toolbar-btn-44 con-icono con-icono--hecho'; // SCRUM-962 (AB6), como «+ Añadir gasto»
    terminarBtn.textContent = 'Marcar terminado';
    terminarBtn.addEventListener('click', deUnaVez(() => patchTrabajo({ status: 'terminado' }, '✅ Trabajo terminado')));
    enCabecera('btnTerminar', terminarBtn);
  }
  // ── SCRUM-2010 B2 · «VOLVER A EN CURSO» ─────────────────────────────────────────────────────────
  // El servidor deja `terminado → en_curso` (#3639; contrato en docs/master/SCRUM-2010.md, B2), nunca desde
  // `cerrado`. Texto firmado por el fundador (go-2010-reabrir, 2026-12-11T07:16:35.528Z; SCRUM-2010 c.23383).
  // Al «⋯» (registro: `btnVolverAEnCurso`): deshace un paso, no es la acción del día a día. Sin puerta de rol,
  // como «Marcar terminado»: quien puede terminar puede deshacerlo (MI LECTURA de S1 en el contrato). Sin
  // aviso al acertar (sería un texto nuevo): la ficha se relee y la escalera vuelve a la de un trabajo en
  // curso. El 409 `invalid_transition` sale por `patchTrabajo`, como cualquier otro fallo de esta ficha.
  if (job.status === 'terminado') { // SCRUM-2010 B2 · solo terminado (nunca cerrado)
    const volverAEnCursoBtn = document.createElement('button');
    volverAEnCursoBtn.type = 'button';
    volverAEnCursoBtn.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    volverAEnCursoBtn.setAttribute('data-volver-a-en-curso', '1');
    volverAEnCursoBtn.textContent = 'Volver a en curso';
    volverAEnCursoBtn.addEventListener('click', () => patchTrabajo({ status: 'en_curso' }));
    enCabecera('btnVolverAEnCurso', volverAEnCursoBtn);
  }
  // ── SCRUM-2010e · «REAGENDAR», TAMBIÉN DESDE LA FICHA (c.23371, defecto 5 del registro de SCRUM-2010) ──────────
  // Un trabajo `agendado` no tenía en la ficha ninguna forma de mover su cita: «Reagendar» solo vivía en el «⋯»
  // de la fila de la LISTA. Con la cita pasada (la marca «Cita pasada» de 2009) es justo lo que hace falta.
  // Mismo literal, mismo modal y misma petición que la lista (`abrirAgendarTrabajo`, jobAgendar.js, que ya monta
  // esta ficha para «Agendar»): la palabra cambia de sitio, no se estrena (precedente: SCRUM-816, aprobado por el
  // fundador el 7-sep-2026). Al «⋯» (registro: `btnReagendar`), como en la lista; sin puerta de rol, como allí.
  if (job.status === 'agendado' && typeof abrirAgendarTrabajo === 'function') { // SCRUM-2010e · solo agendado
    const reagendarBtn = document.createElement('button');
    reagendarBtn.type = 'button';
    reagendarBtn.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    reagendarBtn.setAttribute('data-reagendar', '1');
    reagendarBtn.textContent = 'Reagendar';
    reagendarBtn.addEventListener('click', () => abrirAgendarTrabajo(job, patchTrabajo));
    enCabecera('btnReagendar', reagendarBtn);
  }
  if (typeof puedeCerrarTrabajo === 'function' && puedeCerrarTrabajo(job)
      && typeof jobCierreSection === 'function' && typeof jobsModal === 'function') {
    const cerrarBtn = document.createElement('button');
    cerrarBtn.type = 'button';
    cerrarBtn.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    cerrarBtn.textContent = 'Cerrar trabajo';
    cerrarBtn.addEventListener('click', () => {
      const cuerpoModal = document.createElement('div');
      cuerpoModal.className = 'jobs-modal-cuerpo';
      let cerrarModal = null;
      // SCRUM-1681 ② · con albaranes emitidos sin firmar, el modal lo dice ANTES de la sección del
      // cierre (texto firmado n.º 4 y su plural, en `jobsCierreTrabajo.js`). Avisa, no bloquea.
      const sinFirmar = typeof albaranesEmitidosSinFirmar === 'function' ? albaranesEmitidosSinFirmar(job) : 0;
      if (sinFirmar > 0 && typeof textoAvisoSinFirmar === 'function') {
        const aviso = document.createElement('p');
        // SCRUM-1681c · `warning`, como el aviso de saldo de `jobCierreSection`: `.alert` a secas lo
        // oculta styles.css (display:none sin modificador de color) — medido en yaqu.app, no se veía.
        aviso.className = 'alert warning';
        aviso.setAttribute('role', 'note');
        aviso.textContent = textoAvisoSinFirmar(sinFirmar);
        cuerpoModal.appendChild(aviso);
      }
      // El modal se cierra ANTES de pedir: la ficha se repinta debajo y no puede quedar un modal
      // de un trabajo que ya está cerrado.
      cuerpoModal.appendChild(jobCierreSection(job, (cuerpo, ok) => {
        if (cerrarModal) cerrarModal();
        return patchTrabajo(cuerpo, ok);
      }));
      cerrarModal = jobsModal('Cerrar trabajo', cuerpoModal, () => {});
    });
    enCabecera('btnCerrar', cerrarBtn);
  }

  // ── SCRUM-1980 (Fase 1) · «PRESUPUESTO DEL TRABAJO» ─────────────────────────────────────────
  // Elegir partes y gastos de ESTE trabajo y abrir el presupuesto en borrador (`presupuestoDelTrabajo.js`).
  // Solo ADMIN, por lista BLANCA (un rol que no se reconoce no lo ve): precios, lo facturado y el coste
  // de los gastos son dinero, y la ruta es `requireRole('admin')`. Sin la pieza cargada, no hay botón.
  // Al «⋯» (registro: `btnPresupuestoDelTrabajo`). Rótulo R2, firmado en SCRUM-1656 c.23278.
  if (window.appUserRole === 'admin' && typeof window.renderPresupuestoDelTrabajo === 'function') {
    const presupuestoTrabajoBtn = document.createElement('button');
    presupuestoTrabajoBtn.type = 'button';
    presupuestoTrabajoBtn.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    presupuestoTrabajoBtn.setAttribute('data-presupuesto-de-todo-el-trabajo', '1');
    presupuestoTrabajoBtn.textContent = window.TEXTOS_PRESUPUESTO_DEL_TRABAJO.boton;
    presupuestoTrabajoBtn.addEventListener('click', () => {
      window.renderPresupuestoDelTrabajo(container, {
        id: job.id,
        customerId: job.customer && job.customer.id != null ? job.customer.id : null,
        currency: cur,
      }, {
        // La ficha es la superficie que habla con la API de Trabajos (SCRUM-366): la pantalla recibe
        // el cargador y solo pinta el veredicto.
        cargar: () => apiRequest(`/admin/jobs/${job.id}/facturable`),
      });
    });
    enCabecera('btnPresupuestoDelTrabajo', presupuestoTrabajoBtn);
  }

  // ── SCRUM-1980 (Fase 2) · «FACTURA DEL TRABAJO» ────────────────────────────────────────────
  // La misma pantalla en modo factura. Solo ADMIN y solo con el documento suelto en FACTURA (la misma
  // veta fail-closed que la factura del parte, nº18 B): sin facturación no se ofrece. Rótulo R1,
  // firmado en SCRUM-1656 c.23292.
  // SCRUM-2014 (Pieza 1, decision-2014-facturar = opcion-1): ya NO va al «⋯». Vive en la barra de su
  // pestaña «Facturas» (abajo, junto a la lista de facturas), como «+ Gasto» en la de Gastos: un sitio por
  // acción y a la vista. Por eso es SECUNDARIA (una pestaña no compite con la primaria de la escalera) y
  // por eso ya no está en `JOB_ACTION_REGISTRY`, que es solo de la cabecera.
  let facturaTrabajoBtn = null;
  if (window.appUserRole === 'admin' && window.appDocumentoSuelto === 'factura'
      && typeof window.renderPresupuestoDelTrabajo === 'function' && window.TEXTOS_FACTURA_DEL_TRABAJO) {
    facturaTrabajoBtn = document.createElement('button');
    facturaTrabajoBtn.type = 'button';
    facturaTrabajoBtn.className = 'btn-secondary btn-sm job-toolbar-btn-44';
    facturaTrabajoBtn.setAttribute('data-emision-de-todo-el-trabajo', '1');
    facturaTrabajoBtn.textContent = window.TEXTOS_FACTURA_DEL_TRABAJO.boton;
    facturaTrabajoBtn.addEventListener('click', () => {
      window.renderPresupuestoDelTrabajo(container, {
        id: job.id,
        customerId: job.customer && job.customer.id != null ? job.customer.id : null,
        currency: cur,
        titulo: job.titulo, // SCRUM-2014 Pieza 2 · para la tira T2 del editor
      }, {
        modo: 'factura',
        // La ficha habla con la API de Trabajos (SCRUM-366): la pantalla recibe el cargador y el emisor.
        cargar: () => apiRequest(`/admin/jobs/${job.id}/facturable`),
        emitir: (cuerpo) => apiRequest(`/admin/jobs/${job.id}/facturar`, { method: 'POST', body: JSON.stringify(cuerpo) }),
      });
    });
  }

  // ── SCRUM-2127b · «ARCHIVAR» Y EL AVISO CON «DESARCHIVAR» ────────────────────────────────────────
  // Archivar es una cuestión de VISTA: saca el trabajo de la lista y nada más (ni estado, ni dinero, ni
  // documentos). Vale en cualquier estado. Las dos rutas son SOLO de admin; a otro rol no se le ofrece el
  // botón, porque a su 403 no le sirve «Inténtalo de nuevo». El aviso sí lo ve: es cierto para él también.
  const puedeArchivar = window.appUserRole === 'admin'; // SCRUM-2127b · solo el jefe
  let archivando = false; // `disabled` solo no basta (SCRUM-1780)
  const cambiarArchivoDelTrabajo = async (archivar, boton) => {
    if (archivando) return;
    if (archivar && !window.confirm(TEXTOS_ARCHIVAR_TRABAJO.confirmar)) return;
    archivando = true;
    boton.disabled = true;
    try {
      await apiRequest(`/admin/jobs/${job.id}/${archivar ? 'archivar' : 'desarchivar'}`, { method: 'POST' });
      showToast(archivar ? TEXTOS_ARCHIVAR_TRABAJO.archivado : TEXTOS_ARCHIVAR_TRABAJO.desarchivado);
      refrescar();
    } catch (err) {
      // Un POST vencido es «no sé si llegó» (SCRUM-459): la ficha se vuelve a leer del servidor.
      if (err && err.incierto) { if (sigueEnLaFicha(container, page)) refrescar(); else avisarQueNoSeSabe(); return; }
      archivando = false;
      boton.disabled = false;
      decirFallo(mensajeParaPersona(err, archivar ? TEXTOS_ARCHIVAR_TRABAJO.errorArchivar : TEXTOS_ARCHIVAR_TRABAJO.errorDesarchivar));
    }
  };
  if (job.archivedAt) {
    const avisoArchivado = document.createElement('div');
    avisoArchivado.className = 'alert info job-archivado';
    avisoArchivado.setAttribute('data-archivo', 'aviso');
    const textoArchivado = document.createElement('span');
    textoArchivado.textContent = TEXTOS_ARCHIVAR_TRABAJO.aviso;
    avisoArchivado.appendChild(textoArchivado);
    if (puedeArchivar) {
      const desarchivarBtn = document.createElement('button');
      desarchivarBtn.type = 'button';
      desarchivarBtn.className = 'btn-secondary btn-sm job-toolbar-btn-44';
      desarchivarBtn.setAttribute('data-archivo', 'desarchivar');
      desarchivarBtn.textContent = TEXTOS_ARCHIVAR_TRABAJO.desarchivar;
      desarchivarBtn.addEventListener('click', () => cambiarArchivoDelTrabajo(false, desarchivarBtn));
      avisoArchivado.appendChild(desarchivarBtn);
    }
    page.insertBefore(avisoArchivado, cuerpo);
  } else if (puedeArchivar) {
    const archivarBtn = document.createElement('button');
    archivarBtn.type = 'button';
    archivarBtn.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    archivarBtn.setAttribute('data-archivo', 'archivar');
    archivarBtn.textContent = TEXTOS_ARCHIVAR_TRABAJO.archivar;
    archivarBtn.addEventListener('click', () => cambiarArchivoDelTrabajo(true, archivarBtn));
    enCabecera('btnArchivarTrabajo', archivarBtn);
  }

  // ── SCRUM-2007b · «ELIMINAR TRABAJO» (T3) ───────────────────────────────────────────────────────
  // `DELETE /admin/jobs/:id` (#3624) borra un trabajo VACÍO con sus fotos; uno con documentos contesta 409.
  // Solo ADMIN, por lista BLANCA: la ruta es `requireRole('admin')` y al técnico le da 403 aunque el trabajo
  // sea suyo. Se ofrece en TODO trabajo del admin: quién está vacío lo decide el SERVIDOR (una decisión de
  // producto no vive en una vista), y el 409 lo dice con T5 y la lista. Al «⋯» (registro:
  // `btnEliminarTrabajo`): irreversible, nunca primaria. Pulsarlo NO borra: abre la confirmación con T4.
  if (window.appUserRole === 'admin' && typeof jobsModal === 'function') { // SCRUM-2007b · solo el jefe
    const T = TEXTOS_ELIMINAR_TRABAJO;
    const eliminarTrabajoBtn = document.createElement('button');
    eliminarTrabajoBtn.type = 'button';
    eliminarTrabajoBtn.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    eliminarTrabajoBtn.setAttribute('data-eliminar-trabajo', 'abrir');
    eliminarTrabajoBtn.textContent = T.boton;

    // 409: el `message` del servidor (T5) y QUÉ documentos tiene. Dentro de la caja de estado de la ficha,
    // en un nodo propio: el siguiente `setStatus` lo borra, como a cualquier otro aviso.
    // El texto pasa por `mensajeParaPersona` (SCRUM-1233): solo la frase que el servidor escribió para una persona.
    const pintarBloqueo = (textoMotivo, cuerpoError) => {
      setStatus('error', '');
      const aviso = document.createElement('div');
      aviso.className = 'job-eliminar-bloqueo';
      aviso.setAttribute('data-eliminar-trabajo', 'bloqueado');
      const motivo = document.createElement('p');
      motivo.textContent = textoMotivo;
      aviso.appendChild(motivo);
      const lista = document.createElement('ul');
      let nombrados = 0;
      (Array.isArray(cuerpoError.documentos) ? cuerpoError.documentos : []).forEach((codigo) => {
        const nombre = Object.prototype.hasOwnProperty.call(T.DOCUMENTOS, codigo) ? T.DOCUMENTOS[codigo] : null;
        if (!nombre) return; // un código sin nombre firmado no se pinta crudo
        const li = document.createElement('li');
        li.textContent = nombre;
        lista.appendChild(li);
        nombrados += 1;
      });
      if (nombrados) aviso.appendChild(lista);
      statusBox.appendChild(aviso);
      if (typeof statusBox.scrollIntoView === 'function') statusBox.scrollIntoView({ block: 'nearest' });
    };

    // `disabled` solo no basta (SCRUM-1780: un `click()` lo atraviesa): bandera de vuelo.
    let eliminando = false;
    const borrarTrabajo = async (cerrarConfirmacion) => {
      if (eliminando) return;
      eliminando = true;
      try {
        await apiRequest(`/admin/jobs/${job.id}`, { method: 'DELETE' });
        cerrarConfirmacion();
        // 204: a la lista de Trabajos, que se relee del servidor y ya no lo trae.
        if (!sigueEnLaFicha(container, page)) showToast('Trabajo eliminado.'); // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-1762 comentario 25321)
        else if (window.renderAppView) window.renderAppView('jobs');
      } catch (err) {
        cerrarConfirmacion();
        // Un DELETE vencido es «no sé si llegó» (SCRUM-459): la ficha se vuelve a leer del servidor.
        if (err && err.incierto) { if (sigueEnLaFicha(container, page)) refrescar(); else avisarQueNoSeSabe(); return; }
        eliminando = false;
        const textoMotivo = mensajeParaPersona(err, '');
        if (err && err.status === 409 && err.code === 'trabajo_con_documentos' && textoMotivo) {
          pintarBloqueo(textoMotivo, err.data || {});
          // El motivo ya está dicho (T5): el control se deshabilita, no se esconde (canon de SCRUM-823).
          eliminarTrabajoBtn.disabled = true;
          if (!sigueEnLaFicha(container, page)) showToast(textoMotivo, 'error'); // SCRUM-1762bf
        } else {
          decirFallo(mensajeDeFallo('No se pudo completar la acción', err));
        }
      }
    };

    const abrirConfirmarEliminar = () => {
      setStatus('', '');
      const cuerpoModal = document.createElement('div');
      cuerpoModal.className = 'jobs-modal-cuerpo';
      const explicacion = document.createElement('p');
      explicacion.className = 'job-eliminar-explicacion';
      explicacion.textContent = T.explicacion;
      cuerpoModal.appendChild(explicacion);
      jobsModal(T.pregunta, cuerpoModal, (pie, cerrar) => {
        const confirmar = document.createElement('button');
        confirmar.type = 'button';
        confirmar.className = 'btn-danger btn-sm job-toolbar-btn-44'; // SCRUM-962/1172 (AB6): 44 px también en escritorio
        confirmar.setAttribute('data-eliminar-trabajo', 'confirmar');
        confirmar.textContent = T.confirmar;
        confirmar.addEventListener('click', () => { confirmar.disabled = true; borrarTrabajo(cerrar); });
        pie.appendChild(confirmar);
      });
    };
    eliminarTrabajoBtn.addEventListener('click', () => abrirConfirmarEliminar());
    enCabecera('btnEliminarTrabajo', eliminarTrabajoBtn);
  }

  // ── Datos: cliente, dirección, presupuesto origen (link por quoteNumber) ──
  // ── SCRUM-817 · EL ORDEN LO MANDA LO QUE SE HACE, NO CÓMO ESTÁN GUARDADOS LOS CAMPOS ─────
  //
  // «Quién ejecuta este trabajo» era el ÚLTIMO bloque de la pantalla, dentro de «Datos» y detrás de
  // las notas internas — debajo del NOMBRE del trabajo, que se escribe una vez y no se vuelve a
  // mirar. Es la decisión que el jefe toma cada mañana, así que sube a lo primero.
  //
  // ⚠️ NO ES UN RÓTULO NUEVO: el título lo trae ya `construirSelectorAsignados`
  // (`jobAsignados.js`, `titulo: 'Quién ejecuta este trabajo'`). Aquí sólo se le da sección propia.
  // ── SCRUM-917g (F) · «EL TRABAJO»: CINCO LÍNEAS PLEGABLES EN UNA TARJETA ───────────────────
  //
  // Las cinco líneas se crean AQUÍ, antes que las secciones que las rellenan: cada bloque de abajo
  // sigue siendo el suyo (los mismos nodos, los mismos guardados) y sólo cambia dónde se cuelga y que
  // el rótulo y el valor los dice la línea. `jobTrabajoPlegable.js` decide qué dice cada una cerrada.
  //
  // 🔴 «Quién lo ejecuta» va TERCERA en el orden del prototipo aprobado, no primera como decidió
  // SCRUM-817. Lo que 817 defendía —que la asignación se lea antes que lo que se escribe una vez—
  // sigue en pie porque la línea CERRADA ya dice los nombres: no hace falta abrirla.
  const textosTrabajo = TEXTOS_EL_TRABAJO;
  const nombresAsignados = typeof nombresDeAsignados === 'function' ? nombresDeAsignados(job.asignados) : '';
  const lineaTipo = construirLineaPlegable(document, { clave: 'tipo', rotulo: textosTrabajo.rotuloTipo });
  // SCRUM-1670 (c.22019) · «Tipo de intervención» (SCRUM-651), justo DEBAJO de «Tipo de trabajo»: las
  // dos dicen qué clase de trabajo es, pero NO son el mismo dato — aquélla es `tipoOperacion` (la
  // bandera fiscal, editable con sus tarjetas); ésta, lo que eligió el profesional al crearlo. SOLO
  // LECTURA (se elige en el alta; un editor pediría textos de guardado sin firmar). La ven jefe y
  // operario. Sin valor o con uno que el servidor no nombra, no hay línea (cero textos nuevos).
  const valorIntervencion = rotuloDeTipoIntervencion(job.tipoIntervencion, window.appTiposIntervencion);
  const lineaIntervencion = valorIntervencion
    ? construirLineaPlegable(document, { clave: 'intervencion', rotulo: ROTULO_TIPO_INTERVENCION, valor: valorIntervencion })
    : null;
  if (lineaIntervencion) lineaIntervencion.sinCuerpo();
  const lineaDatos = construirLineaPlegable(document, {
    clave: 'datos', rotulo: textosTrabajo.rotuloDatos, valor: resumenDeNombre(nombreTrabajo),
  });
  // Con nombres asignados se dicen ya. Sin ellos, el técnico ve «Sin asignar» (no hay nada que
  // esperar), y al jefe NO se le dice nada todavía: si «Sin asignar» o «No tienes equipo» depende de
  // la lista del equipo, que llega después, y decir uno y corregirlo a los 100 ms es parpadear.
  const lineaQuien = construirLineaPlegable(document, {
    clave: 'quien', rotulo: textosTrabajo.rotuloQuien,
    valor: nombresAsignados || (isTecnico ? resumenDeQuien({ nombres: '' }) : ''),
  });
  // SCRUM-1662 (c.21548) · «Qué hay que hacer»: la tarea, que ven el jefe Y el operario. Sólo de
  // LECTURA aquí (se escribe en el alta): un editor pediría textos de guardado que no están firmados
  // (regla 39). Sin tarea no hay línea — cero textos nuevos: no se inventa un «Sin tarea».
  // Va ABIERTA y con el texto dentro, no como valor de la línea cerrada: es un párrafo, no un dato
  // de una palabra, y a 390 px alineado a la derecha se leería roto.
  //
  // SCRUM-1895 (Hotfix del piloto) · Y EL JEFE LA ESCRIBE AQUÍ. Medido por S4: el trabajo que nace de un
  // presupuesto aceptado nace sin tarea, y solo el alta manual la escribía. Los textos que faltaban ya
  // están firmados (SCRUM-1656, uso nº24: `AYUDA_TAREA`, `ERROR_GUARDAR_TAREA`). Para el jefe (admin)
  // la línea sale SIEMPRE, abierta y con su campo; el técnico la sigue leyendo como antes (y sin tarea,
  // sin línea). Se guarda al salir del campo y SOLO si cambió, como el nombre del trabajo de abajo.
  // Lista BLANCA (SCRUM-147): el campo es del admin; un rol desconocido cae del lado del que lee.
  let tarea = typeof job.queHayQueHacer === 'string' ? job.queHayQueHacer.trim() : '';
  const editaTarea = window.appUserRole === 'admin';
  const lineaTarea = (tarea || editaTarea)
    ? construirLineaPlegable(document, { clave: 'tarea', rotulo: ROTULO_TAREA })
    : null;
  if (lineaTarea && !editaTarea) {
    const p = document.createElement('p');
    p.className = 'detail-tarea'; // estilo en styles.css (regla 4: nada en línea, SCRUM-713c)
    p.textContent = tarea;
    lineaTarea.cuerpo.appendChild(p);
  } else if (lineaTarea) {
    const campoTarea = document.createElement('textarea');
    campoTarea.id = 'job-que-hay-que-hacer';
    campoTarea.className = 'detail-tarea-campo'; // estilo en styles.css, el de las notas internas
    campoTarea.rows = 3;
    campoTarea.maxLength = 2000; // el tope del servidor (PATCH /admin/jobs/:id)
    // Se nombra con el rótulo de su línea, como las notas internas: sin copia del texto.
    campoTarea.setAttribute('aria-labelledby', 'job-plega-rotulo-tarea');
    campoTarea.value = tarea;
    const ayudaTarea = document.createElement('p');
    ayudaTarea.className = 'detail-plega-ayuda';
    ayudaTarea.textContent = AYUDA_TAREA;
    lineaTarea.cuerpo.appendChild(campoTarea);
    lineaTarea.cuerpo.appendChild(ayudaTarea);
    campoTarea.addEventListener('blur', async () => {
      if (campoTarea.value.trim() === tarea) campoTarea.removeAttribute('data-sin-guardar'); // SCRUM-1762bp · nada pendiente: el repintado ya puede venir
      if (campoTarea.value.trim() === tarea) return; // nada que guardar
      const nueva = campoTarea.value.trim();
      try {
        await guardandoElCampo(apiRequest(`/admin/jobs/${job.id}`, { method: 'PATCH', body: JSON.stringify({ queHayQueHacer: campoTarea.value }) }));
        campoTarea.removeAttribute('data-sin-guardar');
        tarea = nueva; // SCRUM-1762bl · el campo puede seguir a la vista: lo siguiente se compara con lo guardado
        refrescar();
      } catch {
        if (!seQuedaLoEscrito(container, campoTarea)) {
          campoTarea.value = tarea; // se deshace lo tecleado: mentir sería peor
        }
        decirFallo(ERROR_GUARDAR_TAREA);
      }
    });
  }
  if (lineaTarea) lineaTarea.elemento.open = true;
  const lineaNotas = construirLineaPlegable(document, {
    clave: 'notas', rotulo: textosTrabajo.rotuloNotas, valor: textosTrabajo.notasPrivadas,
  });
  const lineaGastos = construirLineaPlegable(document, { clave: 'gastos', rotulo: textosTrabajo.rotuloGastos });

  const quienSec = document.createElement('div');
  quienSec.className = 'detail-section';
  quienSec.dataset.seccion = 'asignados';

  const infoSec = document.createElement('div');
  infoSec.className = 'detail-section';
  const dl = document.createElement('dl');
  dl.className = 'detail-dl';
  // ── SCRUM-318 (G3) · CLIENTE, TELÉFONO y DIRECCIÓN se van al rail ────────────────────
  //
  // Es el defecto entero de este ticket: estaban AQUÍ, debajo de toda la pila de documentos, y
  // son justo lo que se consulta yendo de camino a la obra —a quién llamo y adónde voy—. La pila
  // crece con el trabajo, así que cuanto más avanzado, más lejos quedaba lo que más se mira.
  //
  // Lo que se queda en «Datos» es lo que se EDITA (el nombre del Trabajo): el rail es contexto de
  // solo lectura y un campo editable no puede vivir ahí (regla 4 del patrón B2).
  // `dl` desaparece con ellas — un `<dl>` vacío pintaría «Sin datos.» debajo de un título.

  // ── SCRUM-317 (G2) · aquí el pro le pone NOMBRE al Trabajo ───────────────────────────
  //
  // Va en «Datos» y no en la cabecera a propósito: la cabecera MUESTRA, no edita — meter un
  // campo ahí obligaría a rediseñarla, que es G1. Esto es la puerta mínima para que el nombre
  // se pueda poner; sin ella, `titulo` seguiría siendo un campo que nadie escribe, que es
  // exactamente el estado del que venimos.
  //
  // Se guarda al salir del campo (blur) y solo si CAMBIÓ: un PATCH por cada tecla sería ruido
  // en la red y en el AuditLog.
  const nombreWrap = document.createElement('div');
  nombreWrap.style.cssText = 'margin-top:12px';
  const nombreLabel = document.createElement('label');
  nombreLabel.setAttribute('for', 'job-nombre');
  nombreLabel.style.cssText = 'display:block;font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);margin-bottom:4px';
  nombreLabel.textContent = 'Nombre del trabajo';
  const nombreInput = document.createElement('input');
  nombreInput.id = 'job-nombre';
  nombreInput.className = 'input';
  nombreInput.type = 'text';
  nombreInput.maxLength = 120; // mismo tope que el backend, para avisar antes de recortar
  // SCRUM-917g: el marcador y la explicación del campo son los firmados en el com. 15881 (antes:
  // «Ej. Reforma baño», sin explicación). La explicación va JUNTO al nombre, que es lo que explica.
  nombreInput.placeholder = textosTrabajo.marcadorNombre;
  nombreInput.value = nombreTrabajo;
  nombreInput.style.minHeight = '44px';
  const nombreAyuda = document.createElement('p');
  nombreAyuda.className = 'detail-plega-ayuda';
  nombreAyuda.textContent = textosTrabajo.ayudaNombre;
  nombreWrap.appendChild(nombreLabel);
  nombreWrap.appendChild(nombreInput);
  nombreWrap.appendChild(nombreAyuda);
  infoSec.appendChild(nombreWrap);

  nombreInput.addEventListener('blur', async () => {
    const nuevo = nombreInput.value.trim();
    if (nuevo === nombreTrabajo) { nombreInput.removeAttribute('data-sin-guardar'); return; } // nada que guardar
    try {
      await guardandoElCampo(apiRequest(`/admin/jobs/${job.id}`, { method: 'PATCH', body: { titulo: nuevo } }));
      nombreInput.removeAttribute('data-sin-guardar');
      nombreTrabajo = nuevo;
      refrescar(); // la cabecera y las migas se recalculan desde el dato, no a mano
    } catch {
      if (!seQuedaLoEscrito(container, nombreInput)) nombreInput.value = nombreTrabajo; // se deshace lo tecleado: mentir sería peor
      decirFallo('No se pudo guardar el nombre del trabajo.');
    }
  });

  // ── SCRUM-424 (G3) · aquí el pro escribe la DIRECCIÓN DE LA OBRA ─────────────────────
  //
  // Va en «Datos», al lado del nombre, y NO en el rail: el rail es contexto de SOLO LECTURA
  // (patrón B2, regla 4) y su propio guard prohíbe que cree un `input`. Lo que se escribe aquí
  // es lo que el rail pinta enfrente, con su enlace a mapa.
  //
  // Sin este campo, `Job.direccion` seguiría sin escritor y el bloque DÓNDE seguiría siendo
  // código inalcanzable — que es el defecto entero del ticket.
  const dirWrap = document.createElement('div');
  dirWrap.style.cssText = 'margin-top:12px';
  const dirLabel = document.createElement('label');
  dirLabel.setAttribute('for', 'job-direccion');
  dirLabel.style.cssText = 'display:block;font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);margin-bottom:4px';
  dirLabel.textContent = 'Dirección de la obra';
  const dirInput = document.createElement('input');
  dirInput.id = 'job-direccion';
  dirInput.className = 'input';
  dirInput.type = 'text';
  dirInput.maxLength = 300; // mismo tope que `JOB_DIRECCION_MAX` en el backend
  dirInput.placeholder = 'Ej. Av. Rey Juan Carlos 145, Leganés';
  dirInput.value = direccionObra;
  dirInput.style.minHeight = '44px';
  dirWrap.appendChild(dirLabel);
  dirWrap.appendChild(dirInput);
  // SCRUM-1144 · «Elegir un sitio guardado», el MISMO control que el editor de presupuestos. Escribe
  // en el campo y le deja el foco, y se GUARDA al salir de él por el `blur` de abajo, igual que lo
  // tecleado: un solo camino de guardado. Sin cliente no hay sitios que ofrecer, y no se pinta.
  const idClienteDelTrabajo = job.customer && job.customer.id != null ? String(job.customer.id) : '';
  if (idClienteDelTrabajo) {
    const selectorDeSitios = window.sitiosGuardados.montarSelector({
      idLista: 'job-sitios-guardados',
      idCliente: () => idClienteDelTrabajo,
      campo: dirInput,
    });
    dirWrap.appendChild(selectorDeSitios.boton);
    dirWrap.appendChild(selectorDeSitios.lista);
  }
  infoSec.appendChild(dirWrap);

  dirInput.addEventListener('blur', async () => {
    const nueva = dirInput.value.trim();
    if (nueva === direccionObra) { dirInput.removeAttribute('data-sin-guardar'); return; } // nada que guardar
    try {
      await guardandoElCampo(apiRequest(`/admin/jobs/${job.id}`, { method: 'PATCH', body: { direccion: nueva } }));
      dirInput.removeAttribute('data-sin-guardar');
      direccionObra = nueva;
      refrescar(); // el rail se repinta desde el dato: el bloque DÓNDE aparece solo
    } catch (e) {
      if (!seQuedaLoEscrito(container, dirInput)) dirInput.value = direccionObra; // se deshace lo tecleado: mentir sería peor
      // El 409 de la firma sellada trae su propio motivo y se enseña TAL CUAL: «no se pudo» sin
      // decir por qué obligaría al profesional a adivinar por qué su trabajo es distinto.
      decirFallo(mensajeParaPersona(e, 'No se pudo guardar la dirección de la obra.'));
    }
  });
  // ── SCRUM-650 (T1) · QUIÉN EJECUTA ESTE TRABAJO — Y PUEDEN SER TRES ─────────────────────
  //
  // El parte de papel de Tecnosel escribe «Israel, Miguel y Jesús.L» en el campo «Técnico». El
  // motor, la tabla `job_assignees` y el filtro de los tres ejes ya estaban en producción: lo que
  // faltaba era el sitio donde el jefe los mete sin tener que elegir a uno y apañarse.
  //
  // ⚠️ NO ES LA AUTORÍA (`job.operario`, congelada al aceptar el presupuesto, SCRUM-52). Esto es QUIÉN
  // EJECUTA (SCRUM-10): un presupuesto lo redacta uno y lo ejecutan tres. Desde SCRUM-2029 el bloque
  // «RESPONSABLE» del rail dice lo mismo que esto, en solo lectura.
  //
  // Va en «Datos» y no en el rail: el rail es contexto de SOLO LECTURA (patrón B2, regla 4) y su
  // guard prohíbe que cree un `input`. Aquí se ESCRIBE.
  //
  // La lista de empleados es admin-only (`/admin/team` va con requireRole('admin')), así que al
  // técnico ni se le pide: ve los nombres y por qué no puede cambiarlos, que es la norma de
  // SCRUM-89 — un gate no deja UI huérfana.
  if (typeof construirSelectorAsignados === 'function') {
    const asigWrap = document.createElement('div');
    asigWrap.style.cssText = 'margin-top:12px';
    quienSec.appendChild(asigWrap);

    (async () => {
      try {
        // Al técnico se le pinta en SOLO LECTURA con los nombres que ya trae el detalle: pedirle
        // /admin/team sería un 403 garantizado y dejaría el bloque sin pintar.
        const miembros = isTecnico
          ? (job.asignados || []).map((a) => ({ id: a.id, name: a.name }))
          : await apiRequest('/admin/team');
        if (!isTecnico) recordarEquipoParaAgendar(miembros); // SCRUM-1762bo · «Reagendar» lo trae puesto
        // 🔴 Con el equipo vacío, `construirSelectorAsignados` LANZA en vez de pintar un selector
        // sin nadie: un cero ahí es «no supe leer», no «no hay empleados». Cae en este catch.
        const sel = construirSelectorAsignados(document, {
          miembros,
          asignados: job.asignados || [],
          puedeEditar: !isTecnico,
          sinTitulo: true, // SCRUM-917g: el rótulo lo dice la línea «Quién lo ejecuta»
        });
        asigWrap.appendChild(sel.elemento);
        // SCRUM-2008 · el técnico asignado puede pasar el trabajo a un compañero, aquí y en el «⋯» de la lista,
        // con la misma pregunta (`puedeOfrecerPasar`). Al pasarlo deja de verlo: vuelve a la lista.
        if (isTecnico && typeof puedeOfrecerPasar === 'function') {
          const companeros = await cargarCompanerosParaPasar(() => apiRequest('/admin/jobs/companeros'));
          if (puedeOfrecerPasar(job, companeros)) {
            const pasar = document.createElement('button');
            pasar.type = 'button';
            pasar.className = 'btn-secondary job-asignados-alta';
            pasar.textContent = TEXTOS_PASAR_TRABAJO.opcion;
            pasar.addEventListener('click', () => abrirPasarTrabajo(job, companeros,
              (a) => apiRequest(`/admin/jobs/${job.id}/pasar`, { method: 'POST', body: JSON.stringify({ a }) }),
              () => { if (window.renderAppView) window.renderAppView('jobs'); }));
            asigWrap.appendChild(pasar);
          }
        }
        // SCRUM-917g · lo que dice la línea CERRADA. «No tienes equipo» sólo cuando se LEYÓ el equipo y
        // no hay a quién asignar (`sel.editable` sin casillas: el negocio de una sola persona); con
        // equipo y sin nadie asignado es «Sin asignar». Y con nombres, los nombres.
        lineaQuien.poner(resumenDeQuien({
          nombres: nombresAsignados,
          sinEquipo: sel.editable && sel.casillas.length === 0,
        }));
        if (sel.editable && sel.casillas.length === 0) {
          // El caso sin equipo tiene su salida: dar de alta a alguien. Sin ella la línea contaba un
          // problema y no ofrecía el arreglo.
          const alta = document.createElement('button');
          alta.type = 'button';
          alta.className = 'btn-secondary job-asignados-alta';
          alta.textContent = textosTrabajo.altaEquipo;
          alta.addEventListener('click', () => { if (window.renderAppView) window.renderAppView('team'); });
          asigWrap.appendChild(alta);
        }

        sel.casillas.forEach((casilla) => {
          casilla.addEventListener('change', async () => {
            // El navegador ya ha cambiado ESTA casilla: lo de antes es su contrario (SCRUM-2029).
            const antes = sel.casillas.map((c) => (c === casilla ? !c.checked : c.checked));
            try {
              // El cuerpo lo arma el módulo: manda SIEMPRE `assignedUserIds` (la lista), que es la
              // que puede llevar tres. Nunca `operarioId`.
              await apiRequest(`/admin/jobs/${job.id}`, {
                method: 'PATCH',
                body: JSON.stringify(cuerpoDeAsignacion(sel.idsMarcados())),
              });
              refrescar();
            } catch (e) {
              // Se deshace la casilla: dejarla marcada diría que se guardó, y no se guardó.
              sel.casillas.forEach((c, i) => { c.checked = antes[i]; });
              // 🔴 NO se pinta el `.message` del servidor (SCRUM-644): un `invalid_assignee` en
              // pantalla es una tubería interna asomando. El texto es de la pantalla y va marcado.
              decirFallo(TEXTOS_ASIGNADOS.noSeGuardo);
            }
          });
        });
      } catch (e) {
        // Incluye el EquipoCiego: se dice que no se pudo leer, en vez de pintar un selector vacío
        // que el jefe leería como «no tengo empleados».
        console.error('[SCRUM-650] selector de asignados:', (e && e.message) || e);
        asigWrap.remove();
        // SCRUM-917g: sin selector la línea no tiene nada que abrir. Se queda diciendo los nombres
        // si los hay (y «Sin asignar» al técnico, ya puesto), pero deja de ser un control.
        lineaQuien.sinCuerpo();
      }
    })();
  }

  // SCRUM-31 (F5): "Ver presupuesto" se mueve a la FILA de presupuesto de la lista 'Documentos'
  // (antes también estaba aquí; se quita para no duplicar).
  // SCRUM-31 (F6): "Datos" pasa a SEGUNDO PLANO — se appendea más abajo, tras Cobros
  // (el cliente ya está en el héroe con tap-to-call; aquí queda como referencia completa).

  // ── Tipo de trabajo (SCRUM-66 · TRABAJO-4) — SCRUM-31 (F6): PLEGADO a una línea editable.
  // Es config que se toca una vez: se muestra el valor actual + "Cambiar", y expande al selector
  // de 2 tarjetas a demanda. La lógica de PATCH y las tarjetas NO cambian (solo el envoltorio).
  // SCRUM-917g (F): ya NO es una sección con su título y su «Cambiar»: es la primera LÍNEA de «El
  // trabajo». La línea cerrada dice el tipo actual; abierta, las tarjetas de siempre. El PATCH y las
  // tarjetas no cambian — sólo el envoltorio, igual que en el F6 de SCRUM-31.
  const tipoSec = document.createElement('div');
  tipoSec.className = 'detail-section';
  let tipoActual = job.tipoOperacion === 'OPERACIONES_SUELTAS' ? 'OPERACIONES_SUELTAS' : 'TRABAJO_UNICO';
  const TIPO_CARDS = [
    { value: 'OPERACIONES_SUELTAS', icon: '🔧', title: 'Varios avisos o visitas sueltas', desc: 'Cada visita es un trabajo independiente para este cliente.' },
    { value: 'TRABAJO_UNICO', icon: '🏗️', title: 'Una obra o reforma de varios días', desc: 'Es un solo trabajo que se factura al concluir.' },
  ];
  const tipoCardOf = (v) => TIPO_CARDS.find((c) => c.value === v) || TIPO_CARDS[1];

  // Las 2 tarjetas + hint (idénticas a antes). Ya no hay vista «colapsada» aparte: la línea de «El
  // trabajo» es la que se pliega, y su valor lo dice `syncTipoCollapsed`. SCRUM-962 (22-sep)
  // arreglaba el «Cambiar» de la vista colapsada de antes con `job-toolbar-btn-44`; ese botón ya
  // no existe desde 917g (com. 16142), así que el arreglo queda sin objeto aquí.
  const tipoExpanded = document.createElement('div');
  const tipoRow = document.createElement('div');
  tipoRow.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap';
  const tipoCardEls = {};
  function paintTipoCards() {
    for (const c of TIPO_CARDS) {
      const sel = c.value === tipoActual;
      tipoCardEls[c.value].style.cssText =
        'flex:1 1 200px;text-align:left;padding:12px 14px;border-radius:12px;cursor:pointer;transition:border-color .15s,background .15s;' +
        (sel ? 'border:2px solid var(--brand,#16a34a);background:#f0fdf4;' : 'border:2px solid var(--border,#e7e9e5);background:#fff;');
    }
  }
  function syncTipoCollapsed() { lineaTipo.poner(tipoCardOf(tipoActual).title); }
  const tipoCollapse = () => lineaTipo.cerrar();
  // SCRUM-120: cambiar el TIPO DE OPERACIÓN es admin-only (bandera fiscal; gate backend por campo).
  // Técnico → sigue viendo el tipo actual (en la línea cerrada), y al abrirla se le dice POR QUÉ no
  // puede cambiarlo, en vez de dejar tarjetas muertas (la norma tras SCRUM-89: un gate nuevo que
  // deja UI huérfana se arregla en el MISMO PR). Antes: un «Cambiar» deshabilitado con esa nota.
  if (isTecnico) tipoSec.appendChild(roleLockedNote());

  for (const c of TIPO_CARDS) {
    const card = document.createElement('button');
    card.type = 'button';
    card.setAttribute('aria-pressed', String(c.value === tipoActual));
    card.innerHTML =
      `<div class="trabf-tipo-icono">${c.icon}</div>` +
      `<div class="trabf-tipo-titulo">${esc(c.title)}</div>` +
      `<div class="trabf-tipo-detalle">${esc(c.desc)}</div>`;
    card.addEventListener('click', async () => {
      if (c.value === tipoActual) { tipoCollapse(); return; } // re-elegir el mismo = solo cerrar
      const prev = tipoActual;
      tipoActual = c.value;
      paintTipoCards();
      TIPO_CARDS.forEach((x) => tipoCardEls[x.value].setAttribute('aria-pressed', String(x.value === tipoActual)));
      try {
        await apiRequest(`/admin/jobs/${job.id}`, { method: 'PATCH', body: JSON.stringify({ tipoOperacion: c.value }) });
        showToast('✓ Tipo de trabajo actualizado.');
        syncTipoCollapsed();
        tipoCollapse(); // SCRUM-31 (F6): reflejar el nuevo valor y volver a plegar
        if (page.isConnected === false) refrescar(); // SCRUM-1762bl · se fue y ha vuelto: la ficha que ve se leyó antes
      } catch (e) {
        tipoActual = prev;
        paintTipoCards();
        TIPO_CARDS.forEach((x) => tipoCardEls[x.value].setAttribute('aria-pressed', String(x.value === tipoActual)));
        decirFallo(mensajeDeFallo('No se pudo guardar el tipo de trabajo', e));
      }
    });
    tipoCardEls[c.value] = card;
    tipoRow.appendChild(card);
  }
  paintTipoCards();
  tipoExpanded.appendChild(tipoRow);
  const tipoHint = document.createElement('p');
  tipoHint.style.cssText = 'margin:8px 0 0;color:var(--muted);font-size:12px';
  tipoHint.textContent = 'Nos ayuda a preparar tus facturas correctamente. Si tienes dudas, confírmalo con tu asesor.';
  // SCRUM-1164 (fila C) · en `receipt` YaQu no prepara facturas: la nota se calla, el selector no.
  if (!enModoJustificante()) tipoExpanded.appendChild(tipoHint);
  if (!isTecnico) tipoSec.appendChild(tipoExpanded);

  syncTipoCollapsed();

  // ── Documentos (SCRUM-31 F5): UNA lista cronológica que FUSIONA presupuesto + albaranes +
  // facturas. Cada fila es un .job-doc-row (icono + qué es + estado/fecha/importe + acciones).
  // Mata el timeline read-only + la triple duplicación (Documentos/Albaranes/Cobros) de antes.
  const invoices = Array.isArray(job.invoices) ? job.invoices : [];
  const albaranes = Array.isArray(job.albaranes) ? job.albaranes : [];
  const docsSec = document.createElement('div');
  docsSec.className = 'detail-section';
  docsSec.dataset.seccion = 'albaranes'; // SCRUM-320: destino del hueco «sin firmar»
  // SCRUM-319 (G4): esta sección ya solo lleva ALBARANES; lo demás salió al rail o a su propio
  // bloque. El rótulo ya existía en el producto: no es microcopy nueva.
  docsSec.innerHTML = '<h3 class="detail-section-title">Albaranes</h3>';

  // ── SCRUM-1694 · PARTES — su propia sección, con TODOS los partes del trabajo ─────────────────
  //
  // Antes el parte no tenía sección: era un botón en la barra de los albaranes que abría el más
  // reciente, y la ficha no listaba ninguno — el segundo parte de un trabajo era inalcanzable
  // desde él (SCRUM-1686 c.21447 ③). D2 firmada (c.21461) y M2 en el máster: un parte por visita,
  // listados dentro del trabajo. La lista viene en el propio GET del trabajo (`partes`, SCRUM-1671).
  //
  // Va ANTES de «Albaranes»: el parte es lo que se rellena en la obra; el albarán sale después.
  const partesDelTrabajo = Array.isArray(job.partes) ? job.partes : [];
  const partesSec = document.createElement('div');
  partesSec.className = 'detail-section';
  partesSec.dataset.seccion = 'partes';
  // El rótulo va LITERAL, como el de «Albaranes»: `tests/_composicion-detalle.mjs` enumera las
  // secciones de la ficha leyendo estos `<h3>`, y ésta está declarada en el diseño (enmienda ⑦ de
  // `docs/diseno/bloque-g.md`). N6, firmado en SCRUM-1686 c.21470/c.21471.
  partesSec.innerHTML = '<h3 class="detail-section-title">Partes</h3>';

  // ── SCRUM-1938 · FOTOS — el histórico de fotos del trabajo, agrupado por parte ─────────────────
  //
  // Las fotos se hacen en el PARTE (antes / después); aquí se ven todas, un grupo por parte. Es una
  // sección más con su `<h3>`, así que el mecanismo de pestañas (SCRUM-1768) la convierte en pestaña
  // sin tocarlo. Va DETRÁS de «Partes»: son las fotos de esos partes. «Fotos» es la palabra firmada
  // (SCRUM-1656 c.23182, nº48; la del albarán). Contenido y vacío, en `parteFotos.js`.
  const fotosSec = document.createElement('div');
  fotosSec.className = 'detail-section';
  fotosSec.dataset.seccion = 'fotos';
  fotosSec.innerHTML = '<h3 class="detail-section-title">Fotos</h3>';
  if (typeof window.trabajoPintarFotos === 'function') window.trabajoPintarFotos(fotosSec, job.id, apiRequest);

  // ── SCRUM-370 · GASTOS DE ESTE TRABAJO ──────────────────────────────────────
  //
  // 🔴 EL DEFECTO NO ERA ESTÉTICO: «+ Añadir gasto» se construyó para el TÉCNICO (SCRUM-135, el
  // alta rápida desde la furgoneta), pero `GET /admin/expenses` es admin-only y su nav está
  // oculto. Metía el gasto, veía el toast, y **no volvía a verlo nunca**. Quien puede crear algo
  // tiene que poder comprobarlo.
  //
  // Se pide a `GET /admin/jobs/:id/gastos`, que hereda el candado del Trabajo (tenencia + la regla
  // de SCRUM-147: un técnico solo ve LOS SUYOS). Por eso NO hace falta comprobar el rol aquí.
  //
  // ⚠️ SIN totales, SIN márgenes y SIN comparar con el presupuesto: eso es rentabilidad por obra y
  // tiene su propio ticket. Y el importe se enseña **tal como está guardado**, sin llamarlo «base»
  // ni «con IVA»: hasta la migración de `Expense` no consta cuál de las dos cosas es, y ponerle
  // nombre sería afirmar algo que no sabemos (SCRUM-403).
  //   → SCRUM-1898b (b) lo CAMBIA solo para el JEFE (decisión del fundador c.23115/c.23116 y textos
  //     firmados nº35/nº36): quién lo apuntó, «○ sin valorar / ✓ en el presupuesto {N}» y el pie
  //     «Coste {X} · Valorado {Y}». Al técnico, lo de siempre más el 📷. El importe sigue sin nombre.
  //
  // SCRUM-1898b (a) · LA LISTA SE PUEDE VOLVER A PEDIR. Tras guardar un gasto desde «+ Gasto», el
  // gasto tiene que VERSE aquí (maqueta §② (a)): antes solo había un toast y la lista no cambiaba.
  // Cada carga vacía la sección y la rellena de nuevo; la línea cerrada se re-escribe con su cuenta.
  //
  // SCRUM-1898b (b) · los nombres de los autores salen del equipo (`/admin/team`, que al técnico le
  // daría 403 — por eso solo se pide con la economía). Si el equipo no carga, la lista se pinta
  // igual, sin autores: un adorno no tumba la lista.
  const veEconomiaDeGastos = typeof window.puedeVerEconomia === 'function' && window.puedeVerEconomia(window.appUserRole);

  // ── SCRUM-1979 · «GASTOS», UNA PESTAÑA MÁS (como Fotos) ──────────────────────────────────────
  //
  // Literal del fundador (8-dic): «los gastos hay que ir a detalles del trabajo quizás añadir un sitio».
  // Estaban dentro de «El trabajo», plegados en su línea de gastos. Ahora la sección cuelga de la
  // columna con su `<h3>` y el mecanismo de pestañas (SCRUM-1768) la hace pestaña sin tocarlo, como a
  // «Fotos» (SCRUM-1938). La línea de «El trabajo» se queda y LLEVA aquí (`lineaGastos.enlazar`).
  // Dentro: «+ Gasto» (el mismo modal de siempre, `abrirAltaDeGasto`) y la lista, con la foto del
  // ticket en miniatura y, al jefe, su pie de totales (nº36). Al operario, sin total: la maqueta de
  // S4 (§②) dice que no ve el total del coste, y esa regla no la cambia este ticket.
  // Rótulo «Gastos»: la palabra de la casa (la entrada del menú, `expensesView.js`); sin texto nuevo.
  const gastosSec = document.createElement('div');
  gastosSec.className = 'detail-section';
  gastosSec.dataset.seccion = 'gastos';
  gastosSec.innerHTML = '<h3 class="detail-section-title">Gastos</h3>';
  if (typeof window.hayAltaDeGasto === 'function' && window.hayAltaDeGasto()) {
    const gastosBarra = document.createElement('div');
    // NI `job-doc-toolbar` (la barra de DOCUMENTOS, que SCRUM-1768 cuenta) NI `gastos-barra` (la barra
    // FIJA abajo de la vista Gastos, SCRUM-920d): ésta es la de la pestaña.
    gastosBarra.className = 'gastos-trabajo-barra';
    const gastosNuevoBtn = document.createElement('button');
    gastosNuevoBtn.type = 'button';
    gastosNuevoBtn.className = 'btn-secondary btn-sm job-toolbar-btn-44'; // secundaria: no roba la pestaña inicial
    gastosNuevoBtn.dataset.gastoNuevo = '1';
    gastosNuevoBtn.textContent = window.TEXTOS_GASTOS_DEL_TRABAJO.boton; // firmado nº35 (SCRUM-1656 c.23140)
    gastosNuevoBtn.addEventListener('click', () => abrirAltaDeGastoDeEsteTrabajo());
    gastosBarra.appendChild(gastosNuevoBtn);
    gastosSec.appendChild(gastosBarra);
  }
  const gastosLista = document.createElement('div');
  gastosSec.appendChild(gastosLista);
  function abrirAltaDeGastoDeEsteTrabajo() {
    window.abrirAltaDeGasto(
      { id: job.id, titulo: job.titulo, quoteId: job.quote && job.quote.id != null ? job.quote.id : null },
      cargarGastosDelTrabajo,
    );
  }
  // SCRUM-917g (F): el rótulo «Gastos de este trabajo» lo dice la línea de «El trabajo»
  // (`TEXTOS_EL_TRABAJO.rotuloGastos`), que desde SCRUM-1979 lleva a esta pestaña; aquí, el contenido.
  function cargarGastosDelTrabajo() {
  gastosLista.innerHTML = '';
  const equipo = veEconomiaDeGastos
    ? apiRequest('/admin/team').then((m) => (Array.isArray(m) ? m : []), () => [])
    : Promise.resolve([]);
  return Promise.all([apiRequest(`/admin/jobs/${job.id}/gastos`), equipo])
    .then(([r, miembros]) => {
      const gastos = (r && r.gastos) || [];
      // Lo que dice la línea CERRADA: «Sin gastos», «1 gasto» o «N gastos». Nunca una suma (arriba).
      // Si la carga FALLA no se llega aquí y la línea no dice nada: el vacío y el fallo no se confunden.
      lineaGastos.poner(resumenDeGastos(gastos.length));
      if (!gastos.length) {
        const vacio = document.createElement('p');
        vacio.style.cssText = 'margin:4px 0 0;font-size:13px;color:var(--muted)';
        vacio.textContent = 'Todavía no hay gastos en este trabajo.';
        gastosLista.appendChild(vacio);
        return;
      }
      // SCRUM-1898b (b) · las filas (📷 para todos; autor, valoración y pie solo para el jefe) las pinta
      // `pintarFilasDeGastos` (gastosDelTrabajo.js), la misma pieza para los dos roles.
      // SCRUM-1979 · `miniatura`: la foto del ticket se ve en la fila, no solo tras pulsar.
      window.pintarFilasDeGastos(gastosLista, gastos, {
        cur,
        fechaCorta: albFechaCorta,
        veEconomia: veEconomiaDeGastos,
        miniatura: true,
        nombres: new Map(miembros.filter((p) => p && p.id != null && p.name).map((p) => [Number(p.id), String(p.name)])),
      });
    })
    // 🔴 El fallo se DICE, y no se confunde con el vacío. Una lista vacía por un 500 y «no hay
    // gastos» se leen IGUAL en pantalla, y una de las dos manda al profesional a meter otra vez
    // algo que ya está guardado — que es justo el daño que este ticket viene a quitar.
    //
    // ⚠️ MICROCOPY: el fundador aprobó el rótulo, los campos y el vacío, no este error. Se usa la
    // FORMA que ya existe en el producto —«No se pudo cargar el albarán» (`albaranDetailView.js`)—
    // en vez de inventar una frase nueva. Señalado para su visto (regla 30).
    .catch(() => {
      const err = document.createElement('p');
      err.style.cssText = 'margin:4px 0 0;font-size:13px;color:var(--muted)';
      err.textContent = 'No se pudieron cargar los gastos.';
      gastosLista.appendChild(err);
    });
  }
  cargarGastosDelTrabajo();

  // ── SCRUM-817 · EL ORDEN DE LA PANTALLA, EN UN SOLO SITIO ───────────────────────────
  //   SCRUM-917g (F) · …y desde el corte F son dos bloques, no seis.
  //
  //   ① albaranes   ② «El trabajo»: tipo · nombre y dirección · quién lo ejecuta · notas · gastos
  //
  // Los `appendChild` vivían repartidos por 300 líneas y el orden de la pantalla no se podía leer sin
  // recorrerlas todas — que es cómo «quién ejecuta» acabó el último sin que nadie lo decidiera.
  // Juntos, el orden ES esta lista. Y el de las CINCO líneas de dentro es el del prototipo aprobado
  // (`docs/prototipos/SCRUM-917/trabajos.html`), que es el orden de `construirBloqueElTrabajo`.
  //
  // 🔴 CADA SECCIÓN SE AÑADE UNA SOLA VEZ, y su contenido se sigue rellenando después: son los
  // MISMOS nodos, sólo cambia cuándo se cuelgan (ahora, dentro del cuerpo de su línea plegable).
  // Nada de re-`appendChild` para mover, que en un DOM de verdad mueve y en un banco puede duplicar.
  lineaTipo.cuerpo.appendChild(tipoSec);
  lineaDatos.cuerpo.appendChild(infoSec);
  lineaQuien.cuerpo.appendChild(quienSec);
  // SCRUM-1662 · las notas internas son del ADMIN: el servidor ya no se las da al operario y su
  // `PATCH {notes}` le devuelve 403. Al que no es admin no se le pinta ni la línea ni el editor
  // (lista blanca, como `veNegocio` del Inicio: un rol desconocido cae al lado seguro, SCRUM-147).
  // La línea se quita DESPUÉS de componer el bloque, para no tocar el orden de SCRUM-817.
  const veNotas = window.appUserRole === 'admin';
  if (veNotas) pintarNotasInternas(lineaNotas.cuerpo, job);
  // SCRUM-1979 · la línea de gastos de «El trabajo» ya no pliega la lista: lleva a la pestaña «Gastos».
  // Sin pestañas (menos de dos secciones), se lleva la vista hasta la sección.
  lineaGastos.enlazar(() => {
    if (typeof abrirSeccionDeLaFicha === 'function') abrirSeccionDeLaFicha(gastosSec);
    if (gastosSec.scrollIntoView) {
      const quieto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      gastosSec.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' });
    }
  });
  body.appendChild(partesSec); // SCRUM-1694: partes, y después albaranes
  body.appendChild(fotosSec); // SCRUM-1938: las fotos de esos partes
  body.appendChild(gastosSec); // SCRUM-1979: los gastos del trabajo, su propia pestaña
  body.appendChild(docsSec);
  // SCRUM-1662 · la tarea va donde vivía antes (el alta la escribía en las notas), justo delante de
  // ellas; `construirBloqueElTrabajo` se salta la que es `null`.
  const bloqueElTrabajo = construirBloqueElTrabajo(document, [lineaTipo, lineaIntervencion, lineaDatos, lineaQuien, lineaTarea, lineaNotas, lineaGastos]);
  body.appendChild(bloqueElTrabajo);
  if (!veNotas) lineaNotas.elemento.remove();

  const docs = []; // { when, el } — se ordena ascendente y se vuelca al final en la lista.
  // Formato de fecha ÚNICO de la lista: día + mes + año + hora. Conserva la HORA (que solo tenía el
  // timeline) y el AÑO (que tenían las secciones) → cero pérdida al fusionar (auditoría F5).
  const docDate = (w) => w ? new Date(w).toLocaleString('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

  // ── SCRUM-31 (F5): "Cobros" y "Albaranes" dejan de ser secciones propias — sus filas van a la
  // lista fusionada 'Documentos'. (docsSec + Datos ya se han montado arriba.)

  // SCRUM-12 paso 3: acciones de cobro. Tras cada acción de estado, re-fetch del
  // GET /admin/jobs/:id → semáforo/barra/timeline/tramos al día. Solo INVOCA endpoints
  // existentes (collect-rest, invoice status, payment-anomaly, confirm-bizum, send-reminder,
  // resend-whatsapp, send-email); no toca su lógica, ni webhooks, ni la cadena de pago.
  // (refresh se define arriba, junto al fetch — SCRUM-31 F1: el CTA del héroe lo necesita antes.)
  const mkBtn = (label, fn) => {
    const b = document.createElement('button');
    b.className = 'btn-secondary btn-sm job-toolbar-btn-44';
    b.textContent = label;
    b.addEventListener('click', fn);
    return b;
  };
  // SCRUM-31 (F3): agrupa las acciones SECUNDARIAS en un «⋯» (overflowMenu) si hay ≥2;
  // con 1 se deja visible (un kebab para una sola acción es peor). Ignora nulos.
  const addSecondary = (acts, els) => {
    const list = els.filter(Boolean);
    if (list.length >= 2) acts.appendChild(overflowMenu(list));
    else list.forEach((el) => acts.appendChild(el));
  };
  // SCRUM-85: payToken (Charge.receiptToken), NUNCA el chargeId — /pay/invoice ya no acepta el id.
  // SCRUM-1233h: sin token, `null` — la barra no ofrece copiar. Antes copiaba la portada.
  const invWaFallback = (inv, payToken, onRetry, rechazo) => {
    const token = payToken || inv.payToken;
    statusBox.querySelectorAll('.wa-fallback-bar').forEach((b) => b.remove());
    statusBox.appendChild(waFallbackBar({
      link: token ? location.origin + '/pay/invoice/' + token : null,
      onEmail: job.customer?.email ? () => apiRequest(`/admin/invoices/${inv.id}/send-email`, { method: 'POST' }) : null,
      emailDisabledReason: job.customer?.email ? null : 'Este cliente no tiene email guardado',
      // S2 · SCRUM-1907b · el correo de respaldo enseña a quién va antes de salir.
      confirmarCorreo: { que: 'factura', nombre: job.customer?.name, contacto: job.customer?.email },
      onRetry,
      rechazo, // SCRUM-2190e
    }));
    irAlAviso(statusBox); // SCRUM-1762an · la barra llega después que el aviso: que se vea entera
  };

  // ── SCRUM-31 (F5): la antigua sección "Albaranes" es ahora la TOOLBAR de la lista 'Documentos'.
  // `albSec = docsSec` (alias): el resto del código de consolidación/albaranes que referencia
  // `albSec` sigue montándose dentro de 'Documentos' sin cambios. Botones (por estado): borrador →
  // [Emitir]+«⋯» · emitido → [PDF][Firmar]+«⋯» · firmado → [PDF][Enviar por WhatsApp].
  const albSec = docsSec;
  const newAlbRow = document.createElement('div');
  newAlbRow.className = 'job-doc-toolbar';
  // ── 🔴 SCRUM-823 · LA PUERTA QUE LA ESCALERA NO VIGILA ──────────────────────────────────
  //
  // La escalera ya no propone crear un albarán en un Trabajo CERRADO. Pero esta barra **no pasa
  // por la escalera**: es un `btn-secondary` de la sección, y seguía ofreciendo dar de alta un
  // documento de entrega sobre algo que se dio por acabado. Arreglar lo que el producto PROPONE y
  // dejar abierto lo que PERMITE es media reparación — el mismo defecto por otra puerta.
  //
  // Se OCULTA la barra entera en vez de deshabilitar el botón: deshabilitar sin decir por qué deja
  // al usuario delante de un control muerto, y decírselo exigiría un texto que nadie ha firmado
  // (regla 30). Un Trabajo cerrado es terminal; la sección sigue listando sus albaranes, que es lo
  // que hay que poder consultar.
  //
  // ⚠️ SÓLO `cerrado`. En `pendiente_agendar` y `agendado` la barra SE QUEDA: ahí la escalera no
  // lo propone —hay algo más urgente que hacer— pero el profesional puede tener su motivo, y el
  // estado es reversible. Cerrar no.
  if (job.status === 'cerrado') newAlbRow.hidden = true;
  const newAlbBtn = document.createElement('button');
  newAlbBtn.className = 'btn-secondary btn-sm job-toolbar-btn-44'; // SCRUM-962 (AB6)
  newAlbBtn.textContent = '+ Nuevo albarán';
  // SCRUM-1740 · UNA sola vez en la ficha: si la primaria de la cabecera ya es `nuevo` (mismo rótulo,
  // misma alta), la barra no lo repite. Medido duplicado en el recorrido H6, fila 20.
  if (!(nextAct && nextAct.kind === 'nuevo')) newAlbRow.appendChild(newAlbBtn);
  // ── SCRUM-917g (F) · LA CASILLA DE PRECIOS YA NO ESTÁ EN ESTA BARRA ─────────────────────────
  //
  // Antes fijaba el modo del albarán ANTES de abrir la hoja de alta (SCRUM-65). La hoja de alta lleva
  // la MISMA casilla dentro (`buildAlbEditor`), así que el modo se sigue eligiendo —con precios o
  // sin ellos— y ya no en dos sitios. Decisión del orquestador, SCRUM-917 com. 16142: se quita la de
  // la barra y se deja SÓLO la de dentro de la hoja; la hoja se abre siempre prellenada desde el
  // presupuesto, y quien marque la casilla de dentro escribe los precios a mano sobre esas líneas.
  //
  // ⚠️ «Dentro del parte» es la HOJA DE ALTA DEL ALBARÁN, no el `ParteTrabajo`: la casilla gobierna
  // el `modoValoracion` del albarán (la palabra «parte» ahí es herencia de cuando el albarán era lo
  // único que había), y llevarla al parte de verdad la ataría a un documento que no gobierna. Lo
  // vigila `scrum817` (re-anclado en este corte). Consecuencia buscada: el alta ya no se abre nunca
  // en modo con precios desde aquí, así que siempre se prellena (SIN_VALORAR).
  //
  // SCRUM-962 (22-sep) le había dado a esta misma casilla (`valoradoLabel`, aquí ya retirada) el
  // `min-height:44px` que dejaba en 1 la deuda de 44 px de este bloque; con la casilla fuera de la
  // barra ese control ya no existe, así que tampoco cuenta (guard-detalle-trabajo-917.mjs).

  // ── SCRUM-652 (fase D) · EL PARTE DE TRABAJO ────────────────────────────────────────
  //
  // ⚠️ OJO CON EL NOMBRE: la casilla de precios (dentro de la hoja de alta del albarán) usa la
  // palabra «parte» para referirse al ALBARÁN —herencia de cuando era lo único que había—. Este
  // botón abre el `ParteTrabajo` de verdad: otro documento, otra tabla, y **sin importes en el móvil**.
  //
  // El rótulo de esa casilla NO se escribe aquí ni siquiera para citarlo: SCRUM-319 cuenta sus
  // apariciones y una cita en un comentario le sube el recuento. Ya me costó un rojo.
  // No se renombra la casilla: no es este carril.
  //
  // ── SCRUM-1694 · «+ NUEVO PARTE» (N9): CREA, SALVO QUE HAYA UN BORRADOR DE HOY ─────────────────
  //
  // Antes decía «Parte de trabajo», vivía en la barra de los albaranes y abría el más reciente
  // aunque fuera de otra visita, ya firmado. Ahora, D2 (SCRUM-1686 c.21461): un parte por visita.
  // Si el trabajo tiene un `borrador` de HOY, abre ése —entrar a mirar no deja partes vacíos—; si
  // no, crea uno nuevo. La regla vive en `borradorDeHoy` (jobDocsReparto.js), con «hoy» contado en
  // la zona del MERCHANT, que es la que usa el alta del parte para su número.
  //
  // 🔴 SIN ZONA NO SE DECIDE: si `/admin/merchant` no contesta, no se sabe qué día es «hoy» para el
  // negocio, y crear a ciegas podría duplicar la visita. Sale el aviso que ya existía y no se crea.
  //
  // La lista se pide FRESCA (`GET /admin/partes`, filtrada por `jobId` en el cliente como antes):
  // la del detalle puede ser de hace un rato si el técnico creó uno desde otra pestaña.
  //
  // El gancho `data-abrir-parte` se conserva: es la identidad de esta acción para SCRUM-652d y el
  // inventario de SCRUM-817 — cambia el rótulo, no la función.
  const partesRow = document.createElement('div');
  partesRow.className = 'job-doc-toolbar';
  // Misma regla que la barra de los albaranes (SCRUM-823): en un trabajo CERRADO no se ofrece dar
  // de alta nada; la sección sigue listando sus partes, que es lo que hay que poder consultar.
  if (job.status === 'cerrado') partesRow.hidden = true;
  const parteBtn = document.createElement('button');
  parteBtn.className = 'btn-secondary btn-sm job-toolbar-btn-44'; // SCRUM-962 (AB6)
  // ── SCRUM-1749 · EN CURSO, EL PASO DE HOY ES EL PARTE (c.22041, opción a) ──────────────────────
  // Se rellena DONDE ESTÁ, con su rótulo firmado (N9): ni texto nuevo ni sitio nuevo. Y sin `btn-sm`:
  // es la primaria de la pantalla en ese estado (SCRUM-380/412). El CTA de la cabecera pasa a
  // contorno en en_curso (arriba). ⚠️ DECLARADO: a 390 px esta rellena queda bajo el pliegue; subirla
  // al hueco de la primaria (opción b) es mejora anotada, no de este ticket.
  //
  // ── SCRUM-1900c · EL MISMO BOTÓN QUE EN LA LISTA (variante B, SCRUM-1900 c.23099) ──────────────
  // Abrir el primer parte EMPIEZA el trabajo (servidor, SCRUM-1900b), así que el parte es el paso
  // del trabajo hasta que se termina: relleno en `pendiente_agendar`, `agendado` y `en_curso`, los
  // MISMOS tres estados que la lista (`ESTADOS_CON_PUERTA_AL_PARTE`), y con su MISMO rótulo, «Abrir
  // parte» (N1). Mover el rótulo firmado de la lista a la ficha lo autoriza SCRUM-1900 c.23098; sale
  // «+ Nuevo parte» (N9). Qué abre o crea lo decide `abrirParteDelTrabajo`, la función de las dos
  // puertas (jobDocsReparto.js): la de aquí, la estricta, que ahora usa también la lista.
  // En `terminado` se sigue ofreciendo, con contorno: apuntar una visita tardía no se quita aquí.
  const conPuerta = Array.isArray(window.ESTADOS_CON_PUERTA_AL_PARTE) && window.ESTADOS_CON_PUERTA_AL_PARTE.includes(job.status);
  if (conPuerta) parteBtn.className = 'btn-primary';
  parteBtn.setAttribute('data-abrir-parte', '1');
  parteBtn.textContent = ROTULOS_PARTES.abrir;
  const avisarDelFalloDelParte = () => {
    if (typeof showToast === 'function') showToast('No se ha podido abrir el parte. Vuelve a intentarlo.', 'warn');
  };
  parteBtn.addEventListener('click', () => {
    if (typeof window.abrirParteDelTrabajo !== 'function') { avisarDelFalloDelParte(); return; }
    window.abrirParteDelTrabajo(job, { boton: parteBtn, avisarDelFallo: avisarDelFalloDelParte });
  });
  partesRow.appendChild(parteBtn);
  partesSec.appendChild(partesRow);

  // La lista: la MISMA tabla que los albaranes de esta ficha (`.table--cards-mobile`, que en móvil
  // la recompone en cards; SCRUM-304) con las cabeceras ya aprobadas de `ALB_TABLA_COPY` y el pill
  // del inventario AB3. Ni componente ni token nuevos. El rótulo del estado es el canónico de la
  // casa para esas dos palabras (`jobDetAlbEstado`, SCRUM-14); un estado que no sea `borrador` o
  // `firmado` sale SIN pill en vez de con una palabra que nadie ha firmado (regla 39).
  // ── SCRUM-915c · «+ Nuevo presupuesto» TAMBIÉN EN LA FILA DEL PARTE FIRMADO ──────────────────
  //
  // Orden del fundador (20-nov-2026): la puerta que 915b puso DENTRO del parte, «que apareciese
  // también a fuera», en esta lista. Es LA MISMA puerta, no otra:
  //   · LA PLANTILLA NO SE ARMA AQUÍ. La arma `window.partePlantillaDelPresupuesto` (parteDetailView,
  //     S4), la misma función que ata el botón de dentro: una sola definición (canon 831). Si no está
  //     cargada, no se pinta botón: mejor ninguno que uno que arme otra cosa.
  //   · SÓLO EN LA FILA `firmado`: la lista ya trae el estado. Lo que la lista NO trae son los
  //     candados ni las líneas, así que al pulsar se pide el parte (`GET /admin/partes/:id`) y decide
  //     la función de S4 con lo mismo que decide dentro.
  //   · Si la función dice que NO (facturado, sin líneas) o el parte no llega, cae a la plantilla de
  //     la ficha (sólo `deTrabajo`, la de SCRUM-1190): el editor nace con este trabajo y su cliente,
  //     sin líneas. Cero texto nuevo (regla 39). Firma: orquestador, c.21978, 20-nov ~16:15 ③.
  //   · Técnico: no se ofrece (SCRUM-89, veta de las acciones de dinero de esta ficha).
  // Rótulo: `+ ${L.quoteNew}`, el de 915b y el de SCRUM-1190. Lo fija `tests/scrum915c-…`.
  // ⚠️ NO ENLAZA parte↔presupuesto: el presupuesto viaja con `job_id`, no con el parte del que nace.
  const botonPresupuestoDelParte = (p) => {
    if (isTecnico || !p || p.estado !== 'firmado') return null;
    if (typeof window.partePlantillaDelPresupuesto !== 'function') return null;
    const L = window.appLocale || {};
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-secondary btn-sm job-toolbar-btn-44 parte-fila-presupuesto';
    b.setAttribute('data-parte-fila-presupuesto', String(p.id));
    b.textContent = `+ ${L.quoteNew || 'Nuevo presupuesto'}`;
    b.addEventListener('click', async () => {
      if (!window.renderAppView) return;
      b.disabled = true;
      let plantilla = null;
      try {
        plantilla = window.partePlantillaDelPresupuesto(await apiRequest('/admin/partes/' + p.id));
      } catch (e) {
        plantilla = null;
      } finally {
        b.disabled = false;
      }
      if (!sigueEnLaFicha(container, page)) return; // SCRUM-1762bf
      window.renderAppView('quotes-new', {
        template: plantilla || { deTrabajo: { jobId: job.id, customerId: job.customer && job.customer.id != null ? job.customer.id : null } },
      });
    });
    return b;
  };

  if (!partesDelTrabajo.length) {
    partesSec.appendChild(parrafoVacioDeSeccion(ROTULOS_PARTES.vacio));
  } else {
    const wrapP = document.createElement('div');
    wrapP.className = 'table-scroll';
    const tablaP = document.createElement('table');
    tablaP.className = 'table table--cards-mobile';
    tablaP.innerHTML =
      `<thead><tr>` +
        `<th>${esc(ALB_TABLA_COPY.colNumero)}</th>` +
        `<th>${esc(ALB_TABLA_COPY.colFecha)}</th>` +
        `<th>${esc(ALB_TABLA_COPY.colEstado)}</th>` +
      `</tr></thead>`;
    const tbodyP = document.createElement('tbody');
    // La fila se monta por DOM, con el NÚMERO en `cell-id` (la convención de `invoicesView.js` y
    // `quotesListView.js`, SCRUM-304) y entero: el profesional lo dicta tal cual.
    partesDelTrabajo.forEach((p) => {
      const tr = document.createElement('tr');
      const tdNumero = document.createElement('td');
      tdNumero.className = 'cell-id';
      const abrir = document.createElement('button');
      abrir.type = 'button';
      abrir.className = 'detail-miga-link'; // 44 px de toque (SCRUM-962)
      abrir.textContent = p.numero;
      abrir.addEventListener('click', () => {
        if (window.renderAppView) window.renderAppView('parte-detail', { parteId: p.id });
      });
      tdNumero.appendChild(abrir);
      const tdFecha = document.createElement('td');
      tdFecha.className = 'cell-date';
      tdFecha.textContent = albFechaCorta(p.fecha);
      const tdEstado = document.createElement('td');
      tdEstado.className = 'cell-status';
      tdEstado.setAttribute('data-parte-fila-estado', String(p.id));
      if (p.estado === 'borrador' || p.estado === 'firmado') {
        const pill = document.createElement('span');
        pill.className = `status-pill ${JOBDET_ALB_PILL[p.estado]}`;
        pill.textContent = jobDetAlbEstado(p.estado);
        tdEstado.appendChild(pill);
      }
      const puertaPresupuesto = botonPresupuestoDelParte(p);
      if (puertaPresupuesto) tdEstado.appendChild(puertaPresupuesto);
      // SCRUM-1780 · «+ Nueva factura» junto a «+ Nuevo presupuesto», con LA MISMA pieza que dentro del
      // parte (`window.parteSalidaFactura`, parteDetailView): visibilidad fail-closed y confirmación antes
      // de emitir (nº18). `job.partes` trae `invoiceId` y `sinValorar` para el admin desde SCRUM-1908 (antes
      // NO los traía: el detalle del trabajo pedía solo id/numero/fecha/estado y la fila callaba), así que aquí
      // no se pide nada. Si la pieza no está cargada, no hay botón: mejor ninguno que otro distinto.
      const puertaFactura = typeof window.parteSalidaFactura === 'function'
        ? window.parteSalidaFactura(p, {
          claseBoton: 'btn-secondary btn-sm job-toolbar-btn-44 parte-fila-presupuesto',
          // SCRUM-1986h · el parte cambió mientras se emitía: se relee la ficha entera y el aviso va en su fila.
          // Si no se pudo leer, la ficha dice que no y no queda ninguna fila: va arriba.
          releerElParte: async () => {
            if (container.firstElementChild !== page) return null; // ya se está en otra pantalla
            await refresh();
            return container.querySelector(`[data-parte-fila-estado="${p.id}"]`) || container.firstElementChild;
          },
        })
        : null;
      if (puertaFactura) tdEstado.appendChild(puertaFactura);
      tr.appendChild(tdNumero);
      tr.appendChild(tdFecha);
      tr.appendChild(tdEstado);
      tbodyP.appendChild(tr);
    });
    tablaP.appendChild(tbodyP);
    wrapP.appendChild(tablaP);
    partesSec.appendChild(wrapP);
  }

  // ── SCRUM-1190 · UN PRESUPUESTO MÁS SOBRE ESTE TRABAJO (el imprevisto, la ampliación) ────────
  //
  // El servidor ya lo cuelga de este Trabajo (`job_id`, SCRUM-195) y al aceptarlo suma su importe
  // (SCRUM-1370); faltaba por dónde pedirlo. Va por el MISMO camino que «Hacer presupuesto» del hueco
  // (SCRUM-1274), así que el editor nace con este Trabajo y su cliente.
  //
  // SÓLO si el Trabajo ya tiene importe aceptado (`totalAceptado != null`): es el COMPLEMENTO EXACTO
  // de la condición del hueco «Hacer presupuesto» (`huecosDeCobro`, `== null`), así que siempre sale
  // uno de los dos y nunca los dos. Con `job.quote` a secas, un presupuesto enviado y sin aceptar
  // enseñaría ambos: dos botones para lo mismo con dos rótulos dirían que son cosas distintas.
  // Rótulo: `+ ${L.quoteNew}`, el de la ficha del cliente para el caso equivalente (abrir el editor
  // atado a la ficha). Reutilización, no texto nuevo: firma del orquestador, 16-oct-2026.
  // No escribe `Quote.esAdicional`: quién pone ese rol está sin decidir (docs/master/SCRUM-1190.md).
  let botonOtroPresupuesto = null; // SCRUM-1768: el ensamblado lo sube a la columna lateral
  if (job.totalAceptado != null) {
    const L = window.appLocale || {};
    const otroPresupuestoBtn = document.createElement('button');
    botonOtroPresupuesto = otroPresupuestoBtn;
    otroPresupuestoBtn.type = 'button';
    otroPresupuestoBtn.className = 'btn-secondary btn-sm job-toolbar-btn-44';
    otroPresupuestoBtn.setAttribute('data-presupuesto-del-trabajo', '1');
    otroPresupuestoBtn.textContent = `+ ${L.quoteNew || 'Nuevo presupuesto'}`;
    otroPresupuestoBtn.addEventListener('click', () => {
      if (!window.renderAppView) return;
      window.renderAppView('quotes-new', {
        template: { deTrabajo: { jobId: job.id, customerId: job.customer && job.customer.id != null ? job.customer.id : null } },
      });
    });
    newAlbRow.appendChild(otroPresupuestoBtn);
  }

  // ── SCRUM-135: "+ Añadir gasto" ya vinculado a ESTE trabajo ──────────────────
  // Es el alta rápida "desde la furgoneta" que SCRUM-107 dejó aparcada hasta que existiera
  // Expense.teamMemberId (SCRUM-109, ya en prod): el técnico compra material y lo registra
  // sin llamar al jefe. Por eso NO lleva veta `isTecnico` — a diferencia de las acciones de
  // dinero, POST /admin/expenses está abierto a técnico a propósito, y la autoría se rellena
  // sola con su teamMemberId. Este es además su ÚNICO camino: el nav de Gastos está oculto
  // para él (app.js), y aquí no hace falta que elija trabajo porque ya está dentro de uno.
  //
  // 🔴 SCRUM-1898b (a) · «+ Gasto» SIEMPRE, tenga presupuesto o no. Antes solo aparecía con
  // `job.quote?.id`, porque el gasto se ataba al presupuesto; desde SCRUM-1898 (servidor, decisión
  // del fundador c.23115) el gasto es del TRABAJO (`jobId`), y la avería sin presupuesto —la típica
  // del piloto— es justo donde más falta hacía.
  //
  // DOS MODALES, según quién lo abre. El JEFE conserva el suyo completo (con el desglose fiscal). El
  // OPERARIO, el corto: foto, concepto e importe (`abrirGastoCorto`, gastosDelTrabajo.js). La
  // pregunta es la de la economía (`puedeVerEconomia`, lista BLANCA): un rol que no se reconoce cae
  // al corto, que enseña menos — el lado seguro.
  //
  // Tras guardar, la lista de esta ficha se VUELVE A PEDIR: el gasto se ve aquí mismo.
  //
  // SCRUM-1979/1982 · la regla de los dos modales vive ya en UN sitio (`abrirAltaDeGasto`,
  // gastosDelTrabajo.js), porque hay tres «+ Gasto» —éste, el de la pestaña «Gastos» y el del parte—
  // y los tres abren lo mismo.
  if (typeof window.hayAltaDeGasto === 'function' && window.hayAltaDeGasto()) {
    const gastoBtn = document.createElement('button');
    gastoBtn.className = 'btn-secondary btn-sm job-toolbar-btn-44'; // SCRUM-962 (AB6)
    gastoBtn.textContent = window.TEXTOS_GASTOS_DEL_TRABAJO.boton; // firmado nº35 (SCRUM-1656 c.23140)
    gastoBtn.addEventListener('click', () => abrirAltaDeGastoDeEsteTrabajo());
    // SCRUM-316 (G1): sube a la cabecera como SECUNDARIA. Un gasto no es un documento — estaba
    // en la barra de DOCUMENTOS por inercia, no por diseño. Si no se crea el botón (falta el modal
    // que tocaría), no hay secundaria y la cabecera se pinta sin ella. (SCRUM-1898b: su guarda ya no
    // es `job.quote?.id`; ver arriba.)
    enCabecera('btnGasto', gastoBtn);
  }

  docsSec.appendChild(newAlbRow);
  // SCRUM-1696 (N8, firmado SCRUM-1686 c.21470/c.21471): se QUITA «El parte sigue sin ser una
  // factura.» de aquí. Hablaba del albarán con el nombre del parte; la frase firmada n.º 3 ya lo explica.

  // ── SCRUM-17 (FISCAL-2): consolidar albaranes en factura recapitulativa ──────
  // Botón visible solo si el Trabajo agrupa operaciones sueltas (SCRUM-66) y hay partes
  // elegibles (firmado + con precios + no facturado). El backend re-valida y hace la ROTURA
  // real por mes natural; el modal muestra el preview honesto de cuántas facturas se crearán.
  // (En modo receipt el backend responde 409; ver nota del PR sobre exponer el modo — SCRUM-81.)
  const consolidaEligibles = albaranes.filter((a) => a.estado === 'firmado' && a.modoValoracion === 'VALORADO' && !a.facturado);
  // SCRUM-905 · y sólo si el modo de emisión factura: en `receipt` la ruta responde 409 siempre.
  const consolidaEnabled = job.tipoOperacion === 'OPERACIONES_SUELTAS' && consolidaEligibles.length > 0
    && typeof window.facturaFiscalDisponible === 'function' && window.facturaFiscalDisponible();
  const consolidaSelected = new Set();
  const consolidaCheckboxes = [];
  const CONSOLIDA_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  const consolidarBtn = document.createElement('button');
  consolidarBtn.className = 'btn-secondary btn-sm job-toolbar-btn-44';
  consolidarBtn.textContent = '🧾 Consolidar en factura';
  consolidarBtn.style.display = consolidaEnabled ? '' : 'none';
  newAlbRow.appendChild(consolidarBtn);
  // SCRUM-89: consolidar = emitir factura recapitulativa (admin-only, 403). Técnico → deshabilitado
  // con explicación (no ocultar), solo cuando de verdad aplica (hay partes elegibles). El listener de
  // setConsolidaMode no dispara con el botón disabled.
  if (isTecnico && consolidaEnabled) {
    lockActionForRole(consolidarBtn);
    newAlbRow.appendChild(roleLockedNote());
  }

  const consolidaBar = document.createElement('div');
  consolidaBar.style.cssText = 'display:none;gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap';
  const consolidaConfirm = document.createElement('button');
  consolidaConfirm.className = 'btn-primary btn-sm job-toolbar-btn-44';
  consolidaConfirm.textContent = 'Consolidar seleccionados';
  const consolidaCancel = document.createElement('button');
  consolidaCancel.className = 'btn-secondary btn-sm job-toolbar-btn-44';
  consolidaCancel.textContent = 'Cancelar';
  const consolidaCount = document.createElement('span');
  consolidaCount.style.cssText = 'font-size:13px;color:var(--muted)';
  consolidaBar.append(consolidaConfirm, consolidaCancel, consolidaCount);
  albSec.appendChild(consolidaBar);

  function updateConsolidaCount() {
    consolidaCount.textContent = `${consolidaSelected.size} ${consolidaSelected.size === 1 ? 'parte seleccionado' : 'partes seleccionados'}`;
    consolidaConfirm.disabled = consolidaSelected.size === 0;
  }
  function setConsolidaMode(on) {
    consolidaSelected.clear();
    consolidaCheckboxes.forEach((c) => { c.wrap.style.display = on ? 'flex' : 'none'; c.checkbox.checked = false; });
    consolidaBar.style.display = on ? 'flex' : 'none';
    consolidarBtn.style.display = on ? 'none' : (consolidaEnabled ? '' : 'none');
    updateConsolidaCount();
  }
  consolidarBtn.addEventListener('click', () => setConsolidaMode(true));
  consolidaCancel.addEventListener('click', () => setConsolidaMode(false));
  consolidaConfirm.addEventListener('click', () => {
    tragarElRepetidoDelEnvio(); // SCRUM-1762ao · y en «Crear», abajo
    const sel = consolidaCheckboxes.filter((c) => consolidaSelected.has(c.alb.id)).map((c) => c.alb);
    if (!sel.length) return;
    // Preview de rotura por mes en cliente (el backend hace la rotura real y autoritativa).
    const byMonth = new Map();
    for (const a of sel) {
      const d = new Date(a.fecha);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!byMonth.has(key)) byMonth.set(key, []);
      byMonth.get(key).push(a);
    }
    const grupos = [...byMonth.keys()].sort().map((k) => {
      const [y, m] = k.split('-').map(Number);
      const arr = byMonth.get(k);
      return { label: `${CONSOLIDA_MESES[m - 1]} ${y}`, count: arr.length, total: arr.reduce((s, a) => s + Number(a.totales?.total || 0), 0) };
    });
    const nF = grupos.length;

    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,28,23,.45);display:flex;align-items:center;justify-content:center;z-index:1000;padding:16px';
    const card = document.createElement('div');
    card.style.cssText = 'background:#fff;border-radius:16px;max-width:420px;width:100%;padding:22px;box-shadow:0 18px 40px -16px rgba(16,24,40,.3)';
    card.innerHTML =
      `<h3 class="trabf-consolidar-titulo">Consolidar en factura</h3>` +
      `<p class="trabf-consolidar-cuenta">Has seleccionado ${sel.length} ${sel.length === 1 ? 'parte' : 'partes'} de ${nF} ${nF === 1 ? 'mes' : 'meses distintos'}.</p>` +
      `<p class="trabf-consolidar-porque">La ley solo permite agrupar partes del mismo mes en una factura, así que se crearán <strong>${nF} factura${nF > 1 ? 's' : ''}</strong>:</p>` +
      `<ul class="trabf-consolidar-lista">` +
      grupos.map((g) => `<li><strong>${esc(g.label)}</strong> — ${g.count} ${g.count === 1 ? 'parte' : 'partes'} · ${esc(fmtMoneyEs(g.total, cur))}</li>`).join('') +
      `</ul>`;
    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:10px;justify-content:flex-end';
    const cancelM = document.createElement('button');
    cancelM.className = 'btn-secondary btn-sm job-toolbar-btn-44';
    cancelM.textContent = 'Cancelar';
    const goM = document.createElement('button');
    goM.className = 'btn-primary btn-sm job-toolbar-btn-44';
    goM.textContent = `Crear ${nF} factura${nF > 1 ? 's' : ''}`;
    cancelM.addEventListener('click', () => overlay.remove());
    goM.addEventListener('click', async () => {
      goM.disabled = true;
      tragarElRepetidoDelEnvio();
      const fin = ponerEnMarcha('consolidar:' + job.id);
      try {
        const res = await apiRequest(`/admin/jobs/${job.id}/consolidar-albaranes`, { method: 'POST', body: JSON.stringify({ albaranIds: sel.map((a) => a.id) }) });
        fin(true);
        overlay.remove();
        showToast(`✓ ${res.facturas.length} ${res.facturas.length === 1 ? 'factura creada' : 'facturas creadas'}.`);
        refresh();
      } catch (e) {
        fin(false);
        goM.disabled = false;
        avisoEnVentana = ventanaDeConsolidar.get(job.id);
        avisarSiNoSeVe(setStatus('error', mensajeParaPersona(e, 'No se pudo consolidar.'))); // SCRUM-1762az
      }
    });
    seguirEnMarcha('consolidar:' + job.id, goM, goM.textContent, () => overlay.remove()); // SCRUM-1762ao · cerrada y vuelta a abrir
    btnRow.append(cancelM, goM);
    // SCRUM-1762an · el error salía en la caja de la página, detrás de esta ventana: no se leía.
    const avisoAqui = document.createElement('div');
    avisoAqui.className = 'alert';
    avisoAqui.style.display = 'none';
    avisoEnVentana = { ventana: overlay, caja: avisoAqui };
    ventanaDeConsolidar.set(job.id, avisoEnVentana);
    card.append(avisoAqui, btnRow);
    overlay.appendChild(card);
    overlay.addEventListener('click', (ev) => { if (ev.target === overlay) overlay.remove(); });
    document.body.appendChild(overlay);
  });

  // ── SCRUM-303 (C4) · PULSAR AQUÍ YA NO CREA NADA ────────────────────────────────────────────
  //
  // Antes este manejador hacía el POST directamente: el albarán existía —con número— antes de que
  // nadie hubiera visto una línea. Ahora solo LEE el presupuesto y abre la hoja; el POST sale del
  // botón de guardar, dentro del sheet. Si el pro sale, no queda nada: ni documento ni hueco en la
  // serie.
  //
  // Lo que NO cambia (SCRUM-257, criterios cerrados del fundador): el mapeo `lineasDeQuoteParaAlbaran`
  // se reutiliza ENTERO y sin tocarlo, se prellena UNA VEZ y no se re-sincroniza nunca —
  // `computeAlbaranContentHash` sella estas líneas como el contenido firmado—, y el 409
  // `job_without_quote` sigue viviendo en el backend, que es quien manda.
  /**
   * SCRUM-303 · EL ALTA DE UN ALBARÁN, EN UN SOLO SITIO.
   *
   * Hay DOS botones que dan de alta —el «+ Nuevo albarán» de la sección y la siguiente acción
   * `nuevo` de la cabecera— y hasta hoy cada uno lo hacía a su manera: el de la sección prellenaba
   * (SCRUM-257) y el de la cabecera creaba un albarán VACÍO de un POST, sin prellenar nada.
   * Mismo Trabajo, dos altas distintas, y la peor era la del camino más corto.
   *
   * Es exactamente el defecto que SCRUM-366 documentó en este fichero: lo que no se puede nombrar
   * se reescribe distinto. Por eso el alta se nombra UNA vez y los dos botones la llaman.
   */
  async function abrirAltaAlbaran(modoValoracion, parteId) {
    // SCRUM-1695 · con un parte ELEGIDO, el albarán sale de ÉSE y no del último: el alta manda su id y las
    // líneas, los precios y si se puede los decide el servidor. Si no está en este trabajo no se abre
    // nada: seguir por el camino de abajo crearía el albarán de otro parte.
    if (parteId !== undefined) {
      const parteElegido = (Array.isArray(job.partes) ? job.partes : []).find((p) => p && p.id === parteId);
      if (!parteElegido) return;
      openAlbCrearSheet({ lineas: [], descartadas: 0, motivo: null, desdeParte: parteElegido, parteId }, modoValoracion);
      return;
    }
    // SCRUM-1740 (c.21982) · con el último parte FIRMADO, las líneas las pone el SERVIDOR: la hoja
    // se abre sin prellenar desde el presupuesto, para que el POST salga SIN `lineas` (con ellas no
    // precarga). Sigue sin crearse nada hasta guardar (SCRUM-303).
    const parteFirmado = modoValoracion === 'SIN_VALORAR' ? ultimoParteFirmado(job.partes) : null;
    if (parteFirmado) {
      openAlbCrearSheet({ lineas: [], descartadas: 0, motivo: null, desdeParte: parteFirmado }, modoValoracion);
      return;
    }
    const tieneQuote = modoValoracion === 'SIN_VALORAR' && job.quote?.id != null;
    // ⚠️ `quoteLeido` arranca en `true` para el caso en que NI SIQUIERA se pide (VALORADO o sin
    // presupuesto a la vista): ahí no ha fallado ninguna lectura, y decir «ilegible» sería
    // mentir igual que decir «vacío». `decidirAperturaAlbaran` ya corta antes por su motivo.
    let quoteLeido = true;
    let lineasQuote = null;
    if (tieneQuote) {
      // Si el presupuesto no se puede leer se abre IGUALMENTE, con las líneas a mano: quedarse
      // sin prellenado es un incordio; no poder crear el albarán estando en obra es un problema
      // (decisión de SCRUM-257, ratificada por el fundador al decidir el suelo de este ticket).
      // Lo que ya NO se hace es presentarlo como si el presupuesto estuviera vacío.
      const q = await apiRequest(`/admin/quotes/${job.quote.id}`).catch(() => null);
      quoteLeido = !!q;
      lineasQuote = q && Array.isArray(q.lines) ? q.lines : [];
      if (!sigueEnLaFicha(container, page)) return; // SCRUM-1762bf · aún no se ha creado nada
    }
    const decision = decidirAperturaAlbaran({ modoValoracion, tieneQuote, quoteLeido, lineasQuote });
    // Y AQUÍ SE ABRE, NO SE CREA. El POST vive dentro del sheet, en el botón de guardar.
    openAlbCrearSheet(decision, modoValoracion);
  }

  newAlbBtn.addEventListener('click', async () => {
    newAlbBtn.disabled = true;
    // SCRUM-917g: el alta se abre SIEMPRE sin precios y prellenada; el modo con precios se elige con
    // la casilla de dentro de la hoja (ver arriba). Antes lo decidía la casilla de la barra.
    const modoValoracion = 'SIN_VALORAR';
    try {
      // SCRUM-257 · el albarán nace PRELLENADO con lo presupuestado, para que el pro tache lo que
      // no ha entregado en vez de teclear la lista entera desde la furgoneta.
      //
      // LAS LÍNEAS SE PIDEN AQUÍ y no vienen en el detalle del Trabajo: ese detalle se carga
      // SIEMPRE, y estas líneas solo hacen falta al crear un albarán. El serializer manda
      // `quote: {id, number, total…}` SIN `lines` —medido—, así que engordarlo habría hecho más
      // pesada la carga de cada día por un botón que se pulsa a veces.
      //
      // ⚠️ SOLO en SIN_VALORAR. En VALORADO el backend EXIGE precio en todas las líneas
      // (`validarLineas`) y las del presupuesto llegan sin él por decisión del fundador («sin los
      // precios»): prellenar ahí daría un 400 al crear. Con precios se rellena a mano, como hoy.
      await abrirAltaAlbaran(modoValoracion);
      newAlbBtn.disabled = false;
    } catch (e) {
      setStatus('error', mensajeDeFallo('No se pudo crear el albarán', e));
      newAlbBtn.disabled = false;
    }
  });

  // SCRUM-31 (F5): el estado vacío ahora es de la LISTA COMPLETA (no solo albaranes) — al final.

  // SCRUM-65: totales orientativos en vivo — MISMA regla de céntimos enteros que el
  // backend (calcAlbaranTotales), para que lo que ve el pro al teclear no desentone
  // ni un céntimo con lo que sale luego en el PDF.

  // Editor de líneas/notas/modo (borrador/emitido). PATCH → version++ en el backend.
  // Inputs creados por DOM (.value directo): sin interpolar valores en HTML.
  // SCRUM-31 (F2): se monta en un BOTTOM-SHEET (openAlbEditorSheet), no inline. La lógica
  // interna (campos, totales, PATCH) NO cambia; solo se parametrizan el CIERRE (onClose) y el
  // DESTINO del error (onError), porque el statusBox de la página queda DETRÁS del overlay.
  // Sin opts → comportamiento inline de antes intacto.
  // SCRUM-303 (C4): `onGuardar` y `textoGuardar` son OPCIONALES y solo los usa la creación. Sin
  // ellos el editor se comporta EXACTAMENTE igual que antes (PATCH sobre un albarán que ya existe),
  // que es lo que mantiene intacta la edición de los albaranes de siempre — incluidos los que hoy
  // están en BORRADOR vacíos y que no se migran ni se borran.

  // SCRUM-31 (F2): abre el editor de líneas en un BOTTOM-SHEET. Reutiliza .modal-overlay/.modal,
  // que en <640px ya es hoja inferior full-width con scroll y slide-from-bottom (styles.css, como
  // customersView). Cada albarán abre su propio sheet. Se monta en document.body para que el
  // position:fixed no dependa de ningún stacking-context de la vista.
  /**
   * SCRUM-170 · HOJA DE «FACTURAR LO ENTREGADO» (se llamó «Facturar parte» hasta SCRUM-1215 c.18283).
   *
   * Enseña lo SERVIDO, lo ya FACTURADO y lo que queda de cada línea, y deja escribir cuánto se
   * factura ahora. Por defecto propone TODO lo pendiente: el caso normal es cobrar lo que falta,
   * y quien quiera partirlo solo tiene que bajar el número.
   *
   * Los topes viven también en el servidor (`validarPeticionParcial`): esto es comodidad, no
   * seguridad — el importe de una factura no puede depender de lo que valide un navegador.
   */


  /**
   * SCRUM-303 (C4) · LA HOJA DE CREAR, QUE ES LA MISMA HOJA DE EDITAR.
   *
   * 🔴 EL CORAZÓN DEL TICKET: **aquí todavía NO existe ningún albarán**. Se abre con las líneas del
   * presupuesto ya puestas, el pro repasa cantidades, y el POST —el único— sale al GUARDAR. Salir
   * con ×, Esc o Cancelar no crea nada y **no quema número**: hasta hoy el documento existía en el
   * instante del clic, con su `ALB-YYYY-NNN` ya reservado, sin que nadie lo hubiera mirado.
   *
   * Un número quemado no se ve en NINGUNA pantalla: deja un hueco en la serie que solo aparece
   * cuando alguien audita. Por eso ese trozo tiene test propio y no se da por supuesto.
   *
   * Reutiliza `.modal-overlay`/`.modal` y `buildAlbEditor` ENTEROS (inventario AB3): ni componente
   * nuevo ni token nuevo. Lo único que cambia es de dónde sale el guardado.
   */
  function openAlbCrearSheet(decision, modoValoracion) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', ALB_CREAR_COPY.titulo);
    const modal = document.createElement('div');
    modal.className = 'modal';
    // SCRUM-446: la cabecera sale del constructor compartido.
    const header = cabeceraModal({ titulo: ALB_CREAR_COPY.titulo });
    const closeBtn = header.querySelector('.modal-close');

    const errEl = document.createElement('div');
    errEl.className = 'alert error';
    errEl.style.cssText = 'display:none;margin:12px 24px 0';

    // EL AVISO DEL SUELO. `motivo` nunca es null cuando falta algo, así que la pantalla vacía
    // siempre dice POR QUÉ está vacía — «no se pudo leer» y «no tenía líneas» son avisos distintos.
    const avisoEl = document.createElement('div');
    avisoEl.style.cssText = 'margin:12px 24px 0';
    // `descartadas` es una ranura más del aviso: se descartaron líneas del presupuesto y hay que
    // DECIRLO. Callarlo en un documento que alguien firma es el defecto de SCRUM-271.
    const claveAviso = decision.motivo || (decision.descartadas ? 'descartadas' : null);
    if (claveAviso) {
      // El tono es OBLIGATORIO: sin él la hoja de estilos lo esconde y el aviso no existe.
      avisoEl.className = `alert ${ALB_AVISO_TONO[claveAviso]}`;
      avisoEl.textContent = claveAviso === 'descartadas'
        ? ALB_CREAR_COPY.descartadas(decision.descartadas)
        : ALB_CREAR_COPY[claveAviso];
    } else {
      avisoEl.className = 'alert';
      avisoEl.style.display = 'none';
    }

    // SCRUM-1184 · LA VISTA PREVIA DEL NÚMERO. Texto FIRMADO por el orquestador (c.17342): «Siguiente
    // número: AB260005.», con el número real. Dice «Siguiente» y no «Se creará como» a propósito: si
    // otro usuario crea un albarán a la vez, el número real puede ser otro. El número lo da el
    // servidor (`GET /admin/albaranes/serie`, año en la zona del merchant, como al emitir).
    // FALLA CERRADO: sin `siguiente` string (409 `serie_sin_anio`, error, red) no se pinta nada.
    const siguienteEl = document.createElement('p');
    siguienteEl.className = 'alb-siguiente-numero';
    siguienteEl.hidden = true;
    apiRequest('/admin/albaranes/serie').then((r) => {
      const n = r && typeof r.siguiente === 'string' ? r.siguiente.trim() : '';
      if (!n) return;
      siguienteEl.textContent = `Siguiente número: ${n}.`;
      siguienteEl.hidden = false;
    }).catch(() => {});

    // SCRUM-1695 · N13: la hoja se abre en blanco porque las líneas las pone el servidor; esto dice cuáles.
    const origenEl = document.createElement('p');
    origenEl.className = 'alb-origen-parte';
    origenEl.hidden = !(decision.desdeParte && decision.desdeParte.numero);
    if (!origenEl.hidden) {
      origenEl.setAttribute('data-alb-origen-parte', String(decision.desdeParte.id));
      origenEl.textContent = rotuloDesdeElParte(decision.desdeParte.numero);
    }

    const bodyEl = document.createElement('div');
    bodyEl.className = 'modal-body';
    modal.append(header, siguienteEl, origenEl, errEl, avisoEl, bodyEl);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    const onKey = (e) => { if (e.key === 'Escape') close(); };
    function close() {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
    }
    closeBtn.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    // Igual que al editar: el fondo NO cierra, para no perder líneas repasadas sin querer.

    // Albarán DE MENTIRA: sin `id` y sin `numero`, porque todavía no existe ninguno. `estado`
    // 'borrador' es lo que le da sentido al nombre ahora — «lo estoy rellenando», no «lo creé
    // vacío y ya lo llenaré».
    const enBlanco = { estado: 'borrador', modoValoracion, lineas: decision.lineas, notas: '' };

    // ⚠️ AQUÍ NO VIAJA `direccionSugerida`, Y NO ES UN OLVIDO. El contexto sí se pasa —abajo, al
    // cerrar las opciones— pero SIN la sugerencia: es una ayuda de la EDICIÓN de un albarán, no de
    // su creación (decisión del asesor, 6-ago-2026).
    // Consecuencia buscada: al crear en blanco no hay placeholder de lugar de entrega. El
    // `ctx = {}` por defecto de `buildAlbEditor` lo hace inofensivo — `ctx.direccionSugerida` es
    // `undefined`, falsy, y el campo sale vacío en lugar de reventar.
    // SCRUM-993 · ¿el cliente puede recibir el envío por WhatsApp? INTERINO con `phone`/`mobile`
    // en vez de `canalDeWhatsApp` — el detalle del Trabajo no manda `customer.tieneNumeroDeContacto`
    // (eso es del detalle del PRESUPUESTO, SCRUM-1166; medido en `jobs.routes.ts:87`, que solo
    // proyecta `{ id, name, phone, mobile }`). Cuando SCRUM-1171 añada el dato preciso al detalle
    // del Trabajo, esta línea se cambia por él (orquestador, SCRUM-993 comentario 17263).
    // 2ª vuelta (opción A, SCRUM-993 comentario 17327): SIN número NO SE OFRECE el botón. La única
    // vía de envío a firmar es WhatsApp, así que sin número su segunda mitad fallaba siempre (409
    // `customer_missing_phone`) DESPUÉS de emitir — congelando al cliente para nada. Y el texto de
    // confirmación sin canal («…y lo envía a firmar.») queda RETIRADO: sin botón, no hay dónde decirlo.
    const tieneCanalWhatsAppInterino = !!(job.customer?.phone || job.customer?.mobile);
    // S2 · SCRUM-1907b · ⑦: debajo de la frase firmada, A QUIÉN sale el albarán (L1). Sin frase (ni nombre
    // ni número que enseñar), el botón NO se monta: fail-closed, como sin canal.
    const fraseDestinatarioAlbaran = typeof window.fraseDeEnvio === 'function'
      ? window.fraseDeEnvio({ que: 'albaranAFirmar', canal: 'whatsapp', nombre: job.customer?.name, contacto: window.numeroDeWhatsApp(job.customer) })
      : null;

    // SCRUM-303 · EL ÚNICO POST DE CREACIÓN, tanto para «Guardar» como para «Entregar y enviar a
    // firmar» (SCRUM-993): el guard de esta pantalla cuenta los sitios que llaman a este endpoint
    // en `jobDetailView.js` y exige que sea UNO — dos altas divergen en cuanto alguien toca una.
    // Toma el CUERPO ya construido: quien lo construye (`onGuardar`, justo abajo, SIN TOCAR — es
    // el receptor que vigila SCRUM-593e/607) sigue siendo el único sitio que decide su forma.
    //
    // SCRUM-1267 · EL ALTA VIAJA CON SU `claveIdempotencia` (el servidor la honra desde SCRUM-358).
    // Si la respuesta se pierde (`incierto`, SCRUM-459, o la red cae a la vuelta) el albarán PUEDE
    // estar creado, y el profesional reintenta. Sin clave, el servidor no puede saber que es el
    // mismo y reserva el número siguiente: DOS albaranes. Con ella, devuelve el original.
    // 🔴 Se acuña UNA vez, al abrir esta hoja, y la reutilizan todos los reintentos y los dos
    // botones («Crear albarán» y «Entregar y enviar a firmar»). Acuñarla en cada clic no protegería
    // de nada. Si el reintento cambia el contenido, el servidor lo rechaza nombrando qué cambió.
    const claveAlta = (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function')
      ? crypto.randomUUID()
      : `alb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
    function crearAlbaran(cuerpo) {
      // SCRUM-1695 · en el único POST, para que valga con los dos botones y también con líneas propias.
      if (decision.parteId) cuerpo.parteId = decision.parteId;
      return apiRequest(`/admin/jobs/${job.id}/albaranes`, {
        method: 'POST',
        body: JSON.stringify({ ...cuerpo, claveIdempotencia: claveAlta }),
      });
    }

    buildAlbEditor(bodyEl, enBlanco, {
      onClose: close,
      onError: (msg) => decirEnLaHoja(errEl, msg),
      textoGuardar: ALB_CREAR_COPY.guardar,
      sinCasillaPrecios: !!decision.parteId, // SCRUM-1695: con un parte elegido, los precios los decide el parte
      lineasDelParte: !!decision.desdeParte, // SCRUM-1762bq
      textoConfirmarEntrega: ALB_ENTREGAR_Y_FIRMAR_CONFIRMACION_CON_WHATSAPP,
      textoDestinatario: fraseDestinatarioAlbaran, // SCRUM-1907b
      onGuardar: async ({ lineas, notas, modoValoracion: modo, docHeaderText, ocultarPreciosEnDocumento, lugarEntrega, fechaEntrega }) => {
        const cuerpo = lineas.length ? { modoValoracion: modo, lineas, notas } : { modoValoracion: modo, notas };
        // SCRUM-607 (ALB-02): la misma trampa que describe `docHeaderText` justo debajo — si no se
        // desestructura aqui, la casilla se pinta, se lee, se manda... y muere en esta linea.
        if (ocultarPreciosEnDocumento !== undefined) cuerpo.ocultarPreciosEnDocumento = ocultarPreciosEnDocumento;
        // SCRUM-593 (DOC-03): sin esto el campo se pintaría, se leería con veredicto... y moriría
        // AQUÍ, en la desestructuración. Es «construido ≠ alcanzable» una capa más abajo, y no lo
        // habría cazado ningún test del editor: el editor sí lo manda.
        // `undefined` = no se pudo leer → no se manda la clave y el servidor no toca la columna.
        if (docHeaderText !== undefined) cuerpo.docHeaderText = docHeaderText;
        if (lugarEntrega !== undefined) cuerpo.lugarEntrega = lugarEntrega; // SCRUM-1762bq
        if (fechaEntrega !== undefined) cuerpo.fechaEntrega = fechaEntrega; // SCRUM-1762bq
        const creado = await crearAlbaran(cuerpo);
        // SCRUM-1740 · si el servidor lo precargó desde el parte, el flujo ATERRIZA en ese borrador
        // (su editor de siempre): ahí se quita o cambia lo que no aplique antes de emitir.
        const precargado = decision.desdeParte && !lineas.length && creado && creado.precargaDelParte
          && Array.isArray(creado.lineas) && creado.lineas.length ? creado : null;
        const nLineas = precargado ? precargado.lineas.length : lineas.length;
        showToast(
          nLineas
            ? `✓ Albarán creado con ${nLineas} ${nLineas === 1 ? 'línea' : 'líneas'}.`
            : '✓ Albarán creado (borrador).',
        );
        if (precargado) openAlbEditorSheet(precargado, { cur, refresh: refrescar, setStatus, direccionSugerida: job.direccion || null });
      },
      // SCRUM-993 · «UN TOQUE»: crea (por `crearAlbaran`, arriba — un solo alta, SCRUM-303), EMITE
      // y ENVÍA A FIRMAR, encadenados. Si el envío falla, el albarán YA está emitido (paso
      // irreversible: SCRUM-841 congela al cliente en ese instante) y el aviso lo dice ANTES que
      // el fallo — texto firmado, SCRUM-993 comentario 17263. No hay reintento automático: la
      // escalera y la fila del albarán siguen ofreciendo «Enviar para firmar» sobre el emitido,
      // que es por donde se reenvía a mano (regla 28: nada de envío automático nuevo).
      //
      // 2ª vuelta (SCRUM-993 comentario 17327) · SOLO LANZA SI FALLA EL ALTA. En cuanto el albarán
      // existe, un error de aquí en adelante NO puede volver al `catch` de la hoja: ése la deja
      // abierta y rehabilita «continuar», y el segundo clic crearía —y EMITIRÍA— OTRO albarán.
      // Medido en el com. 17325: el 409 del envío LANZA en `apiRequest` y no pasa por
      // `waSendFailed`. Así que, creado el albarán, la hoja se cierra y se refresca pase lo que pase.
      // Sin número de contacto, `undefined`: `buildAlbEditor` no monta ni el botón ni su confirmación.
      onEntregarYFirmar: !tieneCanalWhatsAppInterino || !fraseDestinatarioAlbaran ? undefined : async ({ lineas, notas, modoValoracion: modo, docHeaderText, ocultarPreciosEnDocumento, lugarEntrega, fechaEntrega }) => {
        const cuerpo = lineas.length ? { modoValoracion: modo, lineas, notas } : { modoValoracion: modo, notas };
        if (ocultarPreciosEnDocumento !== undefined) cuerpo.ocultarPreciosEnDocumento = ocultarPreciosEnDocumento;
        if (docHeaderText !== undefined) cuerpo.docHeaderText = docHeaderText;
        if (lugarEntrega !== undefined) cuerpo.lugarEntrega = lugarEntrega; // SCRUM-1762bq
        if (fechaEntrega !== undefined) cuerpo.fechaEntrega = fechaEntrega; // SCRUM-1762bq
        // SCRUM-1673 · sin líneas, el `emitir` de abajo es un 409 `albaran_sin_lineas` SEGURO (#3117):
        // crear antes dejaba un borrador vacío con su número reservado y un aviso que no decía qué
        // faltaba. Se corta ANTES del alta con la forma de ese mismo 409, así que la hoja sigue
        // abierta (el `catch` de `buildAlbEditor`) y pinta el texto firmado en c.21707.
        if (!lineas.length) {
          const sinLineas = new Error('albaran_sin_lineas');
          sinLineas.data = { error: 'albaran_sin_lineas' };
          throw sinLineas;
        }
        const creado = await crearAlbaran(cuerpo);
        try {
          await apiRequest(`/admin/albaranes/${creado.id}/emitir`, { method: 'POST' });
        } catch (_) {
          // No emitido: queda el BORRADOR, que la ficha enseña al refrescar con su «Emitir albarán».
          // Texto firmado en SCRUM-993 comentario 17337: dice que el documento YA EXISTE, que es lo
          // que evita volver a intentarlo desde cero. «Borrador» es la palabra de la ficha
          // (`jobDetAlbEstado`), no una nueva. Sin el `.message` crudo del servidor (SCRUM-644).
          showToast(ALB_ENTREGAR_Y_FIRMAR_AVISO_FALLO_EMITIR, 'warn');
          return;
        }
        let envio = null;
        try {
          envio = await apiRequest(`/admin/albaranes/${creado.id}/enviar-para-firmar`, { method: 'POST' });
        } catch (e) {
          envio = envioSinRespuestaClara(e) ? { error: 'envio_sin_confirmar', message: ENVIO_NO_SE_SABE.albaran } : null; // SCRUM-2202b
        }
        // Condición de verdad de la firma (17327): el éxito SOLO con `sent === true`, que el servidor
        // pone únicamente cuando el envío salió (`sendSuccessBody`, `src/lib/sendOutcome.ts`).
        // Cualquier otra cosa —un 409 que lanza, un `sent:false` con 200, una respuesta sin `sent`—
        // es «emitido y no enviado», y sale el aviso firmado en el comentario 17263.
        if (envio && envio.sent === true) showToast('✓ Albarán entregado y enviado a firmar.');
        // SCRUM-2202 · no se sabe si salió: no se dice que falló. La frase, ya aprobada, la trae el servidor.
        else if (envio && envio.error === 'envio_sin_confirmar') showToast(mensajeParaPersona({ data: envio }, ALB_ENTREGAR_Y_FIRMAR_AVISO_FALLO_ENVIO), 'warn');
        else showToast(ALB_ENTREGAR_Y_FIRMAR_AVISO_FALLO_ENVIO, 'warn');
      },
    }, { cur, refresh: refrescar, setStatus });
    (bodyEl.querySelector('.input') || closeBtn).focus();
  }

  albaranes.forEach((alb) => {
    // SCRUM-65: indicador de modo + total orientativo (serializeAlbaran ya trae `totales`).
    const albValorado = alb.modoValoracion === 'VALORADO';
    // SCRUM-304 (C3): FILA DE TABLA, no tarjeta. El número lleva al detalle (C2), que es donde
    // viven todas las acciones; aquí solo va la primaria de su estado.
    const nLineas = Array.isArray(alb.lineas) ? alb.lineas.length : 0;
    const item = document.createElement('tr');
    item.innerHTML =
      // `cell-id` ES la ranura del NÚMERO DEL DOCUMENTO, y no es una elección propia: es lo que
      // hacen `invoicesView.js:354` (`tdNumber`) y `quotesListView.js:194` (`tdId`), las otras dos
      // que usan este mismo patrón. La primera versión de aquí lo puso en `cell-client` y metió el
      // CONTEO de líneas en `cell-id` — o sea, una tercera convención para las mismas ranuras.
      //
      // **Se enseña ENTERO**: acortarlo a «0001» dependería de que todas las filas visibles
      // compartan prefijo, que es una coincidencia de los datos de hoy y deja de ser cierta el 1 de
      // enero. El profesional dicta ese número a su gestoría; medio número es un número equivocado.
      `<td class="cell-id">` +
        `<button type="button" class="detail-miga-link jobdet-alb-link">${esc(alb.numero)}</button>` +
        `<div class="jobdet-alb-fotos"></div>` +
      `</td>` +
      // FECHA CORTA, no `docDate`: «12 jul 2026, 11:15» es la hora de consulta, no lo que distingue
      // una entrega de otra. En la card de móvil ocupa el hueco `cell-date`, pequeño y a un lado.
      `<td class="cell-date">${esc(albFechaCorta(alb.fecha))}</td>` +
      // SCRUM-304: el pill y el badge APILAN en móvil (`.jobdet-alb-estado`). Son dos ejes y los
      // dos hacen falta —una celda de Acción vacía es ambigua entre «facturado del todo» y «no
      // facturable por SIN_VALORAR», y el badge es lo único que lo desambigua—, así que crece el
      // alto en vez del ancho.
      `<td class="jobdet-alb-estado cell-status">` +
        `<span class="status-pill ${JOBDET_ALB_PILL[alb.estado] || 'status-pill-draft'}">${jobDetAlbEstado(alb.estado)}</span>` +
        // SCRUM-17/170: «facturado» NO es un estado del documento — es un derivado de TRES valores
        // contra el libro de líneas. Va como badge aparte del pill a propósito: son DOS EJES, y
        // aplanarlos escondería el parcial, que en una obra por fases es el caso normal.
        // S2 · SCRUM-1725 · el ESPACIO delante de cada badge no es adorno: sin él, la celda se leía
        // «EMITIDOSin precios» (medido en el texto de la ficha a 390 en yaqu.app, 18-nov) y así lo
        // dice un lector de pantalla. Ningún texto nuevo: sólo separa los dos ejes.
        (alb.estadoFacturacion === 'parcial'
          ? ` <span class="job-doc-row__badge">Facturado en parte</span>`
          : (alb.facturado || alb.estadoFacturacion === 'facturado' ? ` <span class="job-doc-row__badge">Facturado</span>` : '')) +
        (albValorado ? '' : ` <span class="job-doc-row__badge">Sin precios</span>`) +
      `</td>` +
      // LÍNEAS se OCULTA en móvil con `col-hide-mobile`, que es lo que la casa hace con lo
      // informativo que no acciona: `invoicesView.js:392` esconde ahí la Fecha y
      // `quotesListView.js:217` el Método. En la card no hay cabecera, así que un «3» suelto no se
      // lee; en la tabla de escritorio lo rotula su columna. El dato sigue en el detalle.
      `<td class="col-hide-mobile">${nLineas}</td>` +
      `<td class="jobdet-alb-actions cell-actions"></td>`;
    const albBody = item.querySelector('td');
    item.querySelector('.jobdet-alb-link').addEventListener('click', () => {
      if (window.renderAppView) window.renderAppView('albaran-detail', { albaranId: alb.id });
    });
    // SCRUM-17: checkbox de selección (modo consolidación) en albaranes elegibles.
    // SCRUM-170: un albarán a MEDIAS tampoco entra en la consolidación (el backend lo rechaza
    // con `albaran_facturado_parcial`); ofrecer el checkbox sería un botón que solo puede fallar.
    if (alb.estado === 'firmado' && alb.modoValoracion === 'VALORADO' && !alb.facturado && alb.estadoFacturacion !== 'parcial' && alb.estadoFacturacion !== 'facturado') {
      const wrap = document.createElement('label');
      wrap.style.cssText = 'display:none;align-items:center;gap:6px;margin:0 0 6px;font-size:13px;color:var(--ink);cursor:pointer';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.addEventListener('change', () => {
        if (cb.checked) consolidaSelected.add(alb.id); else consolidaSelected.delete(alb.id);
        updateConsolidaCount();
      });
      wrap.append(cb, document.createTextNode('Incluir en la factura'));
      albBody.insertBefore(wrap, albBody.firstChild);
      consolidaCheckboxes.push({ alb, checkbox: cb, wrap });
    }
    // SCRUM-31 (fix fechas): ordenar por la fecha de OPERACIÓN `alb.fecha` — la MISMA que se muestra
    // en la fila y la legalmente relevante (determina el mes natural de la recapitulativa, SCRUM-17).
    // Antes ordenaba por firmadoAt (cuándo se firmó el papel, no cuándo se hizo el trabajo) → la fila
    // mostraba una fecha y se colocaba por otra, rompiendo el orden ascendente visible.
    docs.push({ when: alb.fecha, el: item, tipo: 'albaran', clave: 'albaran:' + alb.id });
    const acts = item.querySelector('.jobdet-alb-actions');
    const fotosBox = item.querySelector('.jobdet-alb-fotos');

    // Miniaturas de fotos (GET tenancy-safe; la cookie de sesión viaja en el <img>)
    apiRequest(`/admin/albaranes/${alb.id}/fotos`).then((fotos) => {
      (fotos || []).forEach((f) => {
        const img = document.createElement('img');
        img.src = `/admin/attachments/${f.id}`;
        img.alt = 'Foto del albarán';
        img.loading = 'lazy';
        img.style.cssText = 'width:56px;height:56px;object-fit:cover;border-radius:8px;border:1px solid var(--border)';
        fotosBox.appendChild(img);
      });
    }).catch(() => {});

    // `pdfBtn` y `fotoBtn` VIVÍAN AQUÍ y se han borrado con sus botones, no dejado «por si acaso»:
    // un constructor de botón que ya no llama nadie es código que se pudre sin que nada lo diga, y
    // el siguiente que lo lea creerá que la fila todavía ofrece esas acciones. Lo que sí se queda
    // es el bloque de miniaturas de arriba: eso es LECTURA, y la fila sigue enseñando las fotos.
    // SCRUM-300 (C5): `direccionSugerida` viaja como UN STRING, no como el `job` entero — el
    // editor necesita un dato, no acceso a media pantalla. Es la precarga del lugar de entrega,
    // y solo como placeholder (ver `buildAlbEditor`).
    const editBtn = () => mkBtn('Editar líneas', () => openAlbEditorSheet(alb, { cur, refresh: refrescar, setStatus, direccionSugerida: job.direccion || null }));

    // SCRUM-302 (C2) · LA FILA YA NO ES UNA BARRA DE ACCIONES: ES UNA ENTRADA.
    //
    // Emitir, firmar, el PDF, enviar para firmar, enviar por WhatsApp y añadir foto SE HAN IDO a
    // la página del albarán, que las hace de verdad (no las delega). Aquí queda el enlace.
    //
    // ── LO QUE NO SE HA IDO, Y NO ES OLVIDO ────────────────────────────────────────────────
    // «Editar líneas» y «Facturar lo entregado» siguen aquí porque su mecanismo VIVE aquí:
    // `openAlbEditorSheet` y `openFacturarParcialSheet` están anidadas dentro de
    // `renderJobDetailView`, no son globales, y la página solo puede NAVEGAR hasta ellas.
    // Borrarlas de la fila no las movería: las dejaría inalcanzables desde los dos sitios, y los
    // botones de la página pasarían a ser callejones sin salida.
    //
    // Sacarlas es su propio ticket —y el de facturar toca el camino del dinero, así que no se
    // hace de paso (regla 37). Mientras tanto esto NO es una promesa de comentario:
    // `tests/scrum302-sin-callejones.test.mjs` deriva de la página qué acciones navegan hasta
    // aquí y exige que la fila las conserve.
    // ── SCRUM-304 (C3) · UNA SOLA ACCIÓN: LA PRIMARIA DE SU ESTADO, SEGÚN C2 ─────────────────
    //
    // El rótulo sale de `ROTULOS_ALBARAN`, que ya los tiene aprobados. Y el botón NAVEGA al detalle
    // cuando el ejecutor vive allí: es el precedente que el fundador aprobó en SCRUM-366 para la
    // lista de Trabajos —«un solo ejecutor, en el detalle; la lista dice qué toca y lleva hasta
    // allí»—. Duplicar aquí la ejecución sería el mismo defecto un nivel más abajo.
    //
    // ⚠️ SIN PRIMARIA NO SE PINTA NADA. En `firmado` sin nada pendiente, C2 dice que no hay
    // siguiente paso: la celda vacía SIGNIFICA «nada que hacer» y es información. Rellenarla para
    // que la columna «se vea completa» sería inventar un paso que no toca.
    const primaria = primariaDeAlbaran(alb);
    // SCRUM-905 · SIN RÓTULO FIRMADO NO SE PINTA: ni el id interno (lo que salía antes con el `||`) ni
    // el marcador. Mismo criterio que SCRUM-831 en la lista de Albaranes.
    const rotulo = primaria && typeof ROTULOS_ALBARAN !== 'undefined' ? ROTULOS_ALBARAN[primaria.id] : null;
    if (primaria && rotulo) {
      if (primaria.id === 'btnFacturar') {
        // El ÚNICO cuyo mecanismo vive aquí (`openFacturarParcialSheet`, anidada en esta vista):
        // éste ejecuta. Es también el puente que `scrum302-sin-callejones` exige conservar.
        const bt = mkBtn(rotulo, () => openFacturarParcialSheet(alb, { refresh, setStatus, customer: job.customer }));
        acts.appendChild(bt);
        // Admin-only como toda emisión (S1): al técnico se le DESHABILITA con explicación, nunca
        // se le esconde (norma de SCRUM-89).
        if (isTecnico) { lockActionForRole(bt); acts.appendChild(roleLockedNote()); }
      } else {
        acts.appendChild(mkBtn(rotulo, () => {
          if (window.renderAppView) window.renderAppView('albaran-detail', { albaranId: alb.id });
        }));
      }
    }

    // ── «Editar líneas»: SOLO en borrador, y esto ARREGLA UNA CONTRADICCIÓN QUE YA EXISTÍA ──────
    //
    // La fila lo pintaba SIEMPRE, mientras el registro de C2 declara
    // `borrador: secundaria · emitido: oculta · firmado: oculta`. O sea que la fila y el registro
    // llevaban discrepando desde antes de esta tarea: la segunda fuente de verdad estaba viva y no
    // la veía nadie, porque solo aparece al CONTRASTAR los dos censos, no al leer cualquiera suelto.
    //
    // Sigue estando en `borrador` —no se puede quitar— porque `openAlbEditorSheet` está anidada en
    // esta vista y el botón del detalle solo NAVEGA hasta aquí (`PUENTES_A_LA_FILA`). Quitarlo
    // dejaría ese botón como callejón sin salida, que es lo que `scrum302-sin-callejones` vigila.
    if (destinoEnFila('btnEditarLineas', alb) !== 'oculta') acts.appendChild(editBtn());
    // SCRUM-1535f · con dos botones, su caja les da los 8 px: la celda no puede (es `table-cell`) y salían pegados.
    if (acts.querySelectorAll('button').length > 1) {
      const juntos = document.createElement('div');
      juntos.className = 'jobdet-alb-juntos';
      while (acts.firstChild) juntos.appendChild(acts.firstChild);
      acts.appendChild(juntos);
    }
  });

  // SCRUM-31 (F5): cada factura es una fila .job-doc-row de la lista fusionada (no una sección aparte).
  invoices.forEach((inv) => {
      const paid = String(inv.status).toLowerCase() === 'paid';
      const anulada = String(inv.status).toLowerCase() === 'annulled';
      const estadoFactura = window.invoiceStatusMeta(String(inv.status || '').toLowerCase());
      const item = document.createElement('div');
      item.className = 'job-doc-row';
      const when = paid ? (inv.paidAt || inv.createdAt) : inv.createdAt;
      // SCRUM-1808b · etiqueta de un cobro cancelado (literal firmado: SCRUM-1532 c.22455), espejo de la
      // ficha de factura (SCRUM-1532e). Pill neutra del inventario: cancelar no es un error.
      const pillCobroCancelado = inv.estadoDelCobro === 'cancelled'
        ? '<span class="status-pill status-pill-draft">Cobro cancelado</span>'
        : '';
      // SCRUM-2016c · una recapitulativa junta varios trabajos: la fila sigue con el importe del documento
      // («Marcar pagada» cobra la factura entera) y dice cuánto es de éste, que es lo que suma la franja.
      const notaVariosTrabajos = juntaVariosTrabajos(inv)
        ? `<div class="job-doc-row__meta">${esc(avisoVariosTrabajos(fmtMoneyEs(importeEnElTrabajo(inv), inv.currency || cur)))}</div>`
        : '';
      item.innerHTML =
        `<div class="job-doc-row__icon" aria-hidden="true">${paid ? '💰' : '🧾'}</div>` +
        `<div class="job-doc-row__body">` +
          `<div class="job-doc-row__title">${inv.stageLabel ? esc(inv.stageLabel) + ' · ' : ''}${jobDetDocLabel(inv)} ${esc(inv.number)}</div>` +
          `<div class="job-doc-row__meta">` +
            `<span class="status-pill ${estadoFactura.pillClass}">${esc(estadoFactura.label)}</span>` +
            pillCobroCancelado +
            `<span>${esc(docDate(when))}</span>` +
            `<span class="job-doc-row__amount">${fmtMoneyEs(inv.total, inv.currency || cur)}</span>` +
          `</div>` +
          notaVariosTrabajos +
          `<div class="jobdet-inv-actions job-doc-row__actions"></div>` +
        `</div>`;
            docs.push({
        // El tipo va INLINE a propósito: con una variable de por medio el derivador del guard no
        // puede resolverlo por AST y avisa de un tipo sin sección — que es exactamente su trabajo.
        when, el: item, tipo: tipoDeFactura(inv), clave: tipoDeFactura(inv) + ':' + inv.id,
        // SCRUM-319: a qué factura se ancla si es rectificativa. `rectifiesId` ya existía en el
        // modelo y no llegaba a esta pantalla; ahora sí (serializer, aditivo y de solo lectura).
        rectificaClave: inv.rectifiesId != null ? 'factura:' + inv.rectifiesId : null,
      });
      const acts = item.querySelector('.jobdet-inv-actions');
      // SCRUM-885 · el documento del cobro no le ha llegado al cliente (ni email ni WhatsApp). Va en
      // la fila y no sólo en el toast: el toast se va, y un WhatsApp que falla DESPUÉS sólo se ve
      // aquí al volver a abrir el trabajo. Inventario AB3: `.alert.warning`, cero componentes nuevos.
      const avisoEnvio = avisoDocumentoSinEnviar(inv.envioDocumento);
      if (avisoEnvio.mostrar) {
        const banda = document.createElement('div');
        banda.className = 'alert warning job-doc-row__aviso';
        banda.setAttribute('role', 'status');
        banda.textContent = avisoEnvio.texto;
        acts.before(banda);
      }
      // SCRUM-2190: una anulada no se cobra, no se recuerda y no se reenvía, como en la ficha de factura
      // (`invoiceActionsRegistry.js`, columna `annulled`).
      if (!paid && !anulada) {
        // SCRUM-2190h: si una rectificativa se llevó el importe entero (lo dice el servidor), ya no se debe: ni marcar, ni recordar,
        // ni reenviar. Se quedan «Cancelar cobro» y «Confirmar Bizum recibido»: el dinero que ya entró no se esconde.
        const seDebe = !inv.rectificadaPorElTotal;
        // SCRUM-1804 (PARTE S de SCRUM-1316) · con alguna línea al 10 %, decir cómo se cobró es
        // OBLIGATORIO (SCRUM-1316 c.22438). Lo dice el SERVIDOR (`conIvaAlDiez`, de `llevaLineaAlDiez`)
        // y lo hace cumplir él (422); aquí se adelanta. Es el contrato de la ficha de factura
        // (`invoiceDetailView.js`, SCRUM-1316l), con UNA diferencia a propósito: aquí el selector sale
        // SOLO en facturas con línea al 10 %; las demás siguen exactamente como hoy (decisión del
        // orquestador, registro SCRUM-1804). Textos: los de `COPY_IVA_10` y `selectorMetodoCobro.js`.
        const conIvaAlDiez = inv.conIvaAlDiez === true;
        let selMetodo = null;
        let errorMetodo = null;
        let inpFechaCobro = null; // SCRUM-1832 · la fecha de cobro, con la pieza de SCRUM-1618
        // Marcar como PAGADA → PUT /admin/invoices/:id/status. Verificación de importe A21.2:
        // si el importe recibido no cuadra → payment-anomaly y la factura NO se marca pagada.
        const marcarBtn = mkBtn('Marcar como PAGADA', async () => {
          // SCRUM-1804 · sin medio y con línea al 10 %, T3 ANTES de preguntar nada: el servidor lo
          // rechazaría igual, y así no se pregunta un importe que luego no sirve.
          if (conIvaAlDiez && selMetodo && typeof window.metodoElegido === 'function' && !window.metodoElegido(selMetodo)) {
            // SCRUM-1834 · T3 JUNTO al selector, no en la barra de estado de arriba: a 390 el foco
            // baja al selector y la barra queda fuera de pantalla (medido en la r42 de SCRUM-1804b).
            errorMetodo.hidden = false;
            selMetodo.focus();
            return;
          }
          // SCRUM-43: confirmación ligera ANTES del flujo A21.2
          // (el prompt de importe recibido sigue intacto tras ella)
          if (!window.confirm(`¿Marcar como pagada la factura ${inv.number} de ${fmtMoneyEs(inv.total, inv.currency || cur)}?`)) return;
          const totalNum = Number(inv.total);
          const raw = window.prompt('¿Qué importe has recibido? (€)\nSi coincide con el total, confirma tal cual.', totalNum.toFixed(2));
          if (raw === null) return;
          const received = Number(String(raw).replace(',', '.'));
          if (!Number.isFinite(received) || received < 0) { setStatus('error', 'Importe no válido.'); return; }
          const soltar = ocuparBoton(marcarBtn); // SCRUM-1762an · un envío cada vez
          if (Math.abs(received - totalNum) > 0.009) {
            try {
              const a = await apiRequest(`/admin/invoices/${inv.id}/payment-anomaly`, { method: 'POST', body: JSON.stringify({ amount: received }) });
              setStatus('error', '⚠️ ' + (a.message || 'Importe distinto anotado. La factura sigue pendiente.'));
            } catch { setStatus('error', 'No se pudo anotar el importe. Inténtalo de nuevo.'); }
            soltar();
            return; // JAMÁS pagada con importe distinto
          }
          try {
            // SCRUM-1804 · el método viaja SOLO si se eligió (`cuerpoConMetodo`); sin selector, el de siempre.
            let cuerpoPagada = selMetodo && typeof window.cuerpoConMetodo === 'function'
              ? window.cuerpoConMetodo({ status: 'paid' }, selMetodo)
              : { status: 'paid' };
            // SCRUM-1832 · la fecha, con la misma regla: solo si se escribió. Cuál vale lo dice el servidor.
            if (typeof window.cuerpoConFechaDeCobro === 'function') cuerpoPagada = window.cuerpoConFechaDeCobro(cuerpoPagada, inpFechaCobro);
            await apiRequest(`/admin/invoices/${inv.id}/status`, { method: 'PUT', body: JSON.stringify(cuerpoPagada) });
            refresh(); // el semáforo/barra/timeline actualizados = feedback (como invoice-detail)
          } catch (e) {
            setStatus('error', mensajeDeFallo('Error actualizando estado', e));
            soltar();
          }
        });

        // Confirmar Bizum → POST /admin/charges/:chargeId/confirm-bizum (doble toque). Solo con chargeId.
        // SCRUM-1840 · y solo con el cobro `pending` (el único que el servidor deja confirmar; con otro
        // estado su POST da 409 `charge_not_pending` DESPUÉS de dos toques). Sin `estadoDelCobro`
        // servido cae CERRADO, como «Cancelar cobro» (SCRUM-1808b).
        // SCRUM-1855 · y solo con Bizum manual ENCENDIDO, como la ficha de factura (SCRUM-402): apagado, el POST da 409.
        let bizumBtn = null;
        if (inv.chargeId && inv.estadoDelCobro === 'pending' && window.appBizumManualEnabled) {
          const amountTxt = fmtMoneyEs(inv.total, inv.currency || cur);
          const custName = job.customer?.name || 'el cliente';
          const bz = document.createElement('button');
          bz.className = 'btn-secondary btn-sm job-toolbar-btn-44';
          bz.textContent = '📲 Confirmar Bizum recibido';
          let armed = false;
          let caduca; // SCRUM-1762bj · el reloj de la pregunta en curso, como en la ficha de la factura (SCRUM-1762bh)
          bz.addEventListener('click', async (ev) => {
            tragarClicRepetido(ev)(); // SCRUM-1762ao · un doble clic no contesta a la pregunta
            if (!armed) {
              armed = true;
              bz.className = 'btn-primary btn-sm job-toolbar-btn-44';
              bz.textContent = `¿Has recibido ${amountTxt} de ${custName} en tu Bizum? Sí, confirmar`;
              caduca = setTimeout(() => { if (armed) { armed = false; bz.className = 'btn-secondary btn-sm job-toolbar-btn-44'; bz.textContent = '📲 Confirmar Bizum recibido'; } }, 6000);
              return;
            }
            clearTimeout(caduca); // contestada: este reloj quitaba el «Confirmando…», y si falla y se vuelve a preguntar, la pregunta nueva
            bz.disabled = true;
            bz.textContent = 'Confirmando…';
            const fin = ponerEnMarcha('bizum:' + inv.chargeId);
            try {
              const confirmado = await apiRequest(`/admin/charges/${inv.chargeId}/confirm-bizum`, { method: 'POST' });
              fin(true);
              showToast('✓ Bizum confirmado: factura cobrada.');
              // SCRUM-885 · el cobro SÍ está hecho, así que el ✓ se queda; si además el documento no
              // ha salido, se dice aparte. La fila que pinta `refresh()` lo conserva.
              const avisoEnvio = avisoDocumentoSinEnviar(confirmado && confirmado.envioDocumento);
              if (avisoEnvio.mostrar) showToast(avisoEnvio.texto, 'warn');
              refresh();
            } catch (e) {
              fin(false);
              const msgs = { bizum_disabled: 'Los cobros por Bizum no están activados todavía.', charge_not_pending: 'Este cobro ya no está pendiente.' };
              setStatus('error', msgs[e?.data?.error] || 'No se pudo confirmar el Bizum.');
              avisarSiNoSeVe(statusBox); // SCRUM-1762az
              bz.disabled = false; armed = false; bz.className = 'btn-secondary btn-sm job-toolbar-btn-44'; bz.textContent = '📲 Confirmar Bizum recibido';
            }
          });
          seguirEnMarcha('bizum:' + inv.chargeId, bz, 'Confirmando…');
          bizumBtn = bz;
        }

        // SCRUM-1808b · «Cancelar cobro», espejo de la ficha de factura (SCRUM-1532d; GO y literales
        // firmados: SCRUM-1532 c.22430). Solo con el cobro `pending` —la única transición del máster— y
        // sin `paidAt`; sin `estadoDelCobro` servido cae CERRADO. Va al «⋯»: un acto que no se deshace no
        // es primario. Tras cancelar, `refresh()` repinta y el botón ya no está. Los errores pintan solo
        // los literales de aquel botón, nunca lo que diga el servidor (SCRUM-644).
        let cancelarCobroBtn = null;
        if (inv.chargeId && inv.estadoDelCobro === 'pending' && !inv.paidAt) {
          const CONFIRMAR_CANCELAR_COBRO = '¿Cancelar este cobro? El cliente ya no podrá pagarlo con este enlace.';
          // SCRUM-1863 · el error va JUNTO a la fila de esta factura, no en la barra de estado de arriba:
          // el botón vive en el «⋯» de abajo y, a 390, la barra quedaba fuera de pantalla (r42 de
          // SCRUM-1808b: top −100 con scrollY 592). Espejo de T3 (SCRUM-1834). Nace al primer error.
          let errorCancelar = null;
          cancelarCobroBtn = mkBtn('Cancelar cobro', async () => {
            if (!window.confirm(CONFIRMAR_CANCELAR_COBRO)) return;
            cancelarCobroBtn.disabled = true;
            if (errorCancelar) errorCancelar.hidden = true;
            try {
              await apiRequest(`/admin/charges/${inv.chargeId}/cancel`, { method: 'POST' });
            } catch (e) {
              const error = e?.data?.error;
              if (!errorCancelar) {
                errorCancelar = document.createElement('p');
                errorCancelar.className = 'alert error job-doc-row__aviso';
                errorCancelar.id = 'cancelar-cobro-inv-' + inv.id + '-error';
                errorCancelar.setAttribute('role', 'alert');
                acts.parentNode.insertBefore(errorCancelar, acts);
              }
              errorCancelar.textContent = error === 'charge_not_pending'
                ? 'Este cobro ya no está pendiente.'
                : (error === 'document_already_paid'
                  ? 'Este documento ya consta como pagado: su cobro no se puede cancelar.'
                  : 'Error actualizando estado: inténtalo de nuevo');
              errorCancelar.hidden = false;
              errorCancelar.scrollIntoView({ block: 'nearest' });
              cancelarCobroBtn.disabled = false;
              return;
            }
            refresh();
          });
        }

        // Recordar pago → POST /admin/invoices/:id/send-reminder (solo si el cliente tiene teléfono).
        // SCRUM-126: este botón (distinto del de la CTA del héroe, arriba) nunca miró el
        // resultado del envío — mostraba "✓ Recordatorio enviado" aunque hubiera fallado.
        // Mismo bug que SCRUM-115 arregló en otro sitio del mismo fichero; este quedó fuera.
        const recordarBtn = seDebe && job.customer?.phone ? mkBtn('Recordar pago', async () => {
          // S2 · SCRUM-1907b · el destinatario a la vista antes del POST.
          const okRecordar = typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
            que: 'recordatorio', canal: 'whatsapp', nombre: job.customer.name, contacto: window.numeroDeWhatsApp(job.customer), junto: recordarBtn, donde: acts,
          });
          if (!okRecordar) return;
          const soltar = ocuparBoton(recordarBtn); // SCRUM-1762an · un envío cada vez
          try {
            const d = await apiRequest(`/admin/invoices/${inv.id}/send-reminder`, { method: 'POST' });
            if (waSendFailed(d)) {
              setStatus('error', 'El WhatsApp del recordatorio falló — reinténtalo desde la factura.');
              soltar();
            } else {
              showToast('✓ Recordatorio enviado por WhatsApp.');
              refresh();
            }
          } catch { setStatus('error', 'Error al enviar el recordatorio.'); soltar(); }
        }) : null;

        // Reenviar por WhatsApp → POST /admin/invoices/:id/resend-whatsapp (+ waFallbackBar en fallo).
        const wa = mkBtn('Reenviar por WhatsApp', async () => {
          // S2 · SCRUM-1907b · ídem: la factura, por WhatsApp, al cliente del trabajo.
          const cliWa = job.customer || {};
          const okWa = typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
            que: 'factura', canal: 'whatsapp', nombre: cliWa.name, contacto: window.numeroDeWhatsApp(cliWa), junto: wa, donde: acts, // `acts`: el «⋯» se cierra al pulsar
          });
          if (!okWa) return;
          wa.disabled = true;
          const orig = wa.textContent;
          wa.textContent = 'Enviando…';
          try {
            const d = await apiRequest(`/admin/invoices/${inv.id}/resend-whatsapp`, { method: 'POST' });
            if (waSendFailed(d)) { // Meta puede rechazar: 200 + sent:false + mensaje legible
              setStatus('error', d.message || 'No se pudo enviar por WhatsApp.');
              invWaFallback(inv, d.pay_token, () => wa.click());
              wa.disabled = false; wa.textContent = orig;
            } else {
              showToast('✓ Factura reenviada por WhatsApp.');
              refresh();
            }
          } catch (e) {
            setStatus('error', mensajeParaPersona(e, 'No se pudo enviar por WhatsApp.')); // SCRUM-1233l
            invWaFallback(inv, e?.data?.pay_token, () => wa.click(), e?.data);
            wa.disabled = false; wa.textContent = orig;
          }
        });
        // Enlace de pago público (ya existía; NO es acción de cobro). SCRUM-85: payToken, no chargeId.
        let payLink = null;
        // SCRUM-2190g: sin enlace si una rectificativa se llevó el importe entero (lo dice el servidor); su página ya no cobra.
        if (inv.payToken && !inv.rectificadaPorElTotal) {
          payLink = document.createElement('a');
          payLink.className = 'btn-ghost btn-sm job-toolbar-btn-44';
          payLink.style.textDecoration = 'none';
          payLink.href = `/pay/invoice/${inv.payToken}`;
          payLink.target = '_blank';
          payLink.textContent = 'Enlace de pago';
        }
        // SCRUM-89: reparto por ROL. Admin = layout F3 (Marcar + Bizum visibles + «⋯»(Recordar·Reenviar·
        // Enlace)). Técnico = TODAS las de dinero VISIBLES pero DESHABILITADAS + UNA explicación por grupo
        // (no ocultar: que aprenda que el cobro es del admin); el "Enlace de pago" (no es dinero) sí es suyo.
        if (isTecnico) {
          const bloqueados = [seDebe && marcarBtn, bizumBtn, recordarBtn, seDebe && wa, cancelarCobroBtn].filter(Boolean);
          bloqueados.forEach((b) => acts.appendChild(lockActionForRole(b)));
          if (bloqueados.length) acts.appendChild(roleLockedNote());
          if (payLink) acts.appendChild(payLink);
        } else {
          // SCRUM-1804 · «¿Cómo lo has cobrado?» encima de las acciones, solo con línea al 10 %, con la
          // pieza común (`selectorMetodoCobro.js`, opciones servidas). Sin opciones servidas devuelve
          // `null` y la fila queda como hoy (el servidor sigue exigiendo el medio).
          if (conIvaAlDiez && seDebe && typeof window.pintarSelectorMetodo === 'function') {
            const zonaMetodo = document.createElement('div');
            zonaMetodo.className = 'job-doc-row__aviso';
            acts.parentNode.insertBefore(zonaMetodo, acts);
            selMetodo = window.pintarSelectorMetodo(zonaMetodo, { id: 'metodo-cobro-inv-' + inv.id });
            if (selMetodo) {
              selMetodo.required = true;
              selMetodo.setAttribute('aria-required', 'true');
              // SCRUM-1834 · T3 vive aquí, pegado al selector que recibe el foco, igual que T4. Nace
              // escondido; lo enseña «Marcar como PAGADA» sin medio y lo esconde elegir uno.
              errorMetodo = document.createElement('p');
              errorMetodo.className = 'alert error';
              errorMetodo.id = 'metodo-cobro-inv-' + inv.id + '-error';
              errorMetodo.setAttribute('role', 'alert');
              errorMetodo.textContent = window.COPY_IVA_10 ? window.COPY_IVA_10.eligeMetodo : '';
              errorMetodo.hidden = true;
              selMetodo.parentNode.appendChild(errorMetodo);
              // T4 al elegir un medio de los que el SERVIDOR sirve con aviso. Un aviso, no un bloqueo.
              const avisoEfectivo = document.createElement('p');
              avisoEfectivo.className = 'alert warning';
              avisoEfectivo.id = 'metodo-cobro-inv-' + inv.id + '-aviso';
              avisoEfectivo.setAttribute('role', 'status');
              avisoEfectivo.textContent = window.COPY_IVA_10 ? window.COPY_IVA_10.avisoEfectivo : '';
              avisoEfectivo.hidden = true;
              selMetodo.parentNode.appendChild(avisoEfectivo);
              selMetodo.setAttribute('aria-describedby', errorMetodo.id + ' ' + avisoEfectivo.id);
              selMetodo.addEventListener('change', () => {
                if (window.metodoElegido(selMetodo)) errorMetodo.hidden = true;
                avisoEfectivo.hidden = !(window.COPY_IVA_10 && typeof window.avisoDeEfectivoVisible === 'function'
                  && window.avisoDeEfectivoVisible(true, window.metodoElegido(selMetodo), inv.metodosConAvisoIvaAlDiez));
              });
            }
          }
          // SCRUM-1832 · la fecha de cobro, debajo del método si lo hay (mismo orden que la ficha de
          // factura) y en toda factura pendiente: no depende del IVA. Textos: `COPY_FECHA_DE_COBRO`.
          if (seDebe && String(inv.status).toLowerCase() === 'pending' && typeof window.pintarFechaDeCobro === 'function') {
            const zonaFecha = document.createElement('div');
            zonaFecha.className = 'job-doc-row__aviso';
            acts.parentNode.insertBefore(zonaFecha, acts);
            inpFechaCobro = window.pintarFechaDeCobro(zonaFecha, { id: 'fecha-cobro-inv-' + inv.id });
          }
          if (seDebe) acts.appendChild(marcarBtn);
          if (bizumBtn) acts.appendChild(bizumBtn);
          addSecondary(acts, [recordarBtn, seDebe ? wa : null, payLink, cancelarCobroBtn]);
        }
      }
  });

  // ── SCRUM-31 (F5): fila del PRESUPUESTO (📝). Solo aparecía en el timeline como documento; se
  // preserva aquí. Única acción: "Ver presupuesto" (SOLO el botón es clicable, no la fila — F5 dec.3).
  if (job.quote) {
    const item = document.createElement('div');
    item.className = 'job-doc-row';
    item.innerHTML =
      `<div class="job-doc-row__icon" aria-hidden="true">📝</div>` +
      `<div class="job-doc-row__body">` +
        `<div class="job-doc-row__title">Presupuesto ${esc(numPresupuesto)}</div>` +
        `<div class="job-doc-row__meta"><span>${esc(docDate(job.createdAt))}</span><span class="job-doc-row__amount">${fmtMoneyEs(job.quote.total, cur)}</span></div>` +
        `<div class="job-doc-row__actions"></div>` +
      `</div>`;
    const qBtn = mkBtn('Ver presupuesto', () => { if (window.renderAppView) window.renderAppView('quotes-detail', { quoteId: job.quote.id }); });
    item.querySelector('.job-doc-row__actions').appendChild(qBtn);
    docs.push({ when: job.createdAt, el: item, tipo: 'presupuesto', clave: 'presupuesto:' + job.quote.id });
  }

  // ── SCRUM-319 (G4) · EL REPARTO DE LA PILA ──────────────────────────────────────────
  //
  // Una sola lista por fecha juntaba objetos con ciclos de vida y significados legales distintos.
  // El reparto lo decide `jobDocsReparto.js`, la misma tabla que verifica el guard.
  //
  // El orden CRONOLÓGICO ASCENDENTE se conserva dentro de cada sección: era la única forma de leer
  // el histórico y partirlo no es motivo para perderlo.
  docs.sort((a, b) => new Date(a.when || 0) - new Date(b.when || 0));
  const reparto = repartirDocumentos(docs);

  // ⚠️ NADA SE PIERDE. Un tipo que la tabla no conozca NO se descarta: cae en `desconocidos` y se
  // pinta con el resto. Un documento que desaparece en un reordenamiento es mudo, y es el peor
  // resultado posible de aquella tarea. El guard falla si esta lista no está vacía; la pantalla,
  // aun así, lo enseña — la red y el aviso son dos cosas distintas.
  //
  // SCRUM-304: `enSuSeccion` vivía aquí y SE HA BORRADO con su único llamante (los albaranes, que
  // ahora son tabla), no dejado «por si acaso»: un ayudante que ya no llama nadie es código que se
  // pudre sin que nada lo diga, y el siguiente que lo lea creerá que hay secciones montándose por
  // ahí. Es la misma norma que aplicó C2 al borrar `pdfBtn` y `fotoBtn` de esta misma vista.

  // ALBARANES — su sección, con su acción (`+ Nuevo albarán`, ya en la barra de arriba).
  //
  // SCRUM-304 (C3): TABLA, no lista de tarjetas. Diez albaranes eran diez bloques que había que
  // releer uno a uno porque los botones cambiaban de sitio; ahora son diez líneas con la misma
  // columna de acción. `.table`/`.table-wrap` son del inventario AB3 (ya los usan otras cinco
  // pantallas): ni componente nuevo ni token nuevo.
  //
  // El estado vacío NO se toca: ya existía y sigue siendo el mismo. Una tabla con cabecera y nada
  // debajo es justo lo que el ticket pide evitar, así que la cabecera solo se monta si hay filas.
  // SCRUM-1694 · N7 (firmado SCRUM-1686 c.21470/c.21471) sustituye al vacío viejo, que salía
  // aunque el trabajo tuviera un parte firmado: ahora los partes tienen su sección y su vacío.
  const vacioAlb = parrafoVacioDeSeccion(ROTULOS_PARTES.vacioAlbaranes);
  if (!reparto.albaranes.length) {
    docsSec.appendChild(vacioAlb);
  } else {
    // ── SCRUM-304 · EN MÓVIL NO ES UNA TABLA: ES UNA PILA DE CARDS ──────────────────────────
    //
    // El patrón YA EXISTÍA y no había que inventarlo — se descubrió al mirar el resto del producto
    // en vez de seguir quitando columnas. `.table-scroll` + `.table--cards-mobile` (styles.css,
    // A18.1) recompone cada fila como card por debajo de 640 px: la cabecera se oculta, las celdas
    // pasan a bloques de una rejilla y **las acciones ganan `min-height: 44px`**.
    //
    // Se elige ÉSTE y no `.table--stack-mobile` porque es el que usa `albaranesView.js` (C1,
    // SCRUM-301): la lista global del MISMO documento. Dos formas móviles para el mismo albarán
    // según la pantalla sería el defecto de SCRUM-240 en la capa visual.
    const wrap = document.createElement('div');
    wrap.className = 'table-scroll';
    const tabla = document.createElement('table');
    tabla.className = 'table table--cards-mobile';
    tabla.innerHTML =
      `<thead><tr>` +
        `<th>${esc(ALB_TABLA_COPY.colNumero)}</th>` +
        `<th>${esc(ALB_TABLA_COPY.colFecha)}</th>` +
        `<th>${esc(ALB_TABLA_COPY.colEstado)}</th>` +
        `<th class="col-hide-mobile">${esc(ALB_TABLA_COPY.colLineas)}</th>` +
        `<th>${esc(ALB_TABLA_COPY.colAccion)}</th>` +
      `</tr></thead>`;
    const tbody = document.createElement('tbody');
    reparto.albaranes.forEach((d) => tbody.appendChild(d.el));
    tabla.appendChild(tbody);
    wrap.appendChild(tabla);
    docsSec.appendChild(wrap);
  }

  // ── FACTURAS — lo FACTURADO, en su propia sección de la columna principal ────────────
  //
  // Decisión del fundador: ni al rail, ni al bloque DINERO con los justificantes —eso sería el
  // error de B4 en dirección contraria—, ni fuera de la pantalla: que el Trabajo enseñe el ciclo
  // completo (entregado → facturado → cobrado) es el diferencial del producto.
  //
  // ⚠️ LA RECTIFICATIVA CUELGA DE SU ORIGINAL, nunca suelta. Como fila más de una lista ordenada
  // por fecha es legalmente ilegible: no dice a qué factura corrige. Aquí va anidada dentro de la
  // fila de su factura, así que leerlas juntas es la única forma de leerlas.
  //
  // SCRUM-2014 (Pieza 1) · LA SECCIÓN EXISTE TAMBIÉN SIN FACTURAS si hay «Factura del trabajo» que
  // ofrecer (admin y documento suelto en factura, la veta de arriba): antes solo nacía con alguna, y un
  // trabajo sin facturar —justo el que se quiere facturar— no tenía pestaña donde ofrecerlo.
  // SCRUM-2014e (c.23394 ③) · sin facturas, la barra con el botón y DEBAJO el vacío «Aún no hay
  // facturas.», gemelo de los de Partes y Albaranes. Faltaba a propósito hasta tener el texto firmado
  // (canon de SCRUM-823: no se tapa un hueco con un rótulo sin firmar); firma en SCRUM-1656 c.23448.
  // (SCRUM-319 sigue en pie: la LISTA solo se monta si queda algo; la sección, solo si hay lista o botón:
  // el vacío NO crea la sección.)
  const restantes = reparto.facturas.concat(reparto.desconocidos);
  let lista = null;
  if (restantes.length) {
    lista = document.createElement('div');
    lista.className = 'job-doc-list';
    restantes.forEach((d) => {
      lista.appendChild(d.el);
      // Sus rectificativas, justo debajo y sangradas: el vínculo se ve, no se deduce.
      const suyas = reparto.anclada.filter((r) => r.rectificaClave === d.clave);
      if (!suyas.length) return;
      const nido = document.createElement('div');
      nido.className = 'job-doc-rectificativas';
      suyas.forEach((r) => nido.appendChild(r.el));
      lista.appendChild(nido);
    });
  }
  if (lista || facturaTrabajoBtn) {
    const factSec = document.createElement('div');
    factSec.className = 'detail-section';
    factSec.dataset.seccion = 'facturas'; // SCRUM-320: destino del hueco «sin cobrar»
    factSec.innerHTML = '<h3 class="detail-section-title">Facturas</h3>';
    if (facturaTrabajoBtn) {
      // La barra de la pestaña, gemela de `gastos-trabajo-barra` (misma regla CSS): arriba, debajo del h3.
      const facturasBarra = document.createElement('div');
      facturasBarra.className = 'facturas-trabajo-barra';
      facturasBarra.appendChild(facturaTrabajoBtn);
      factSec.appendChild(facturasBarra);
    }
    // Sin facturas, sin lista vacía: la barra y su vacío (SCRUM-2014e).
    if (lista) factSec.appendChild(lista);
    else factSec.appendChild(parrafoVacioDeSeccion(ROTULOS_PARTES.vacioFacturas));
    body.appendChild(factSec);
  }

  // Los de `rail-presupuesto` y `rail-dinero` NO se pintan aquí: el rail los construye por su
  // cuenta desde `job` (SCRUM-318). Sus filas salen de la pila y sus elementos se descartan — el
  // documento sigue en pantalla, en el rail, y el guard de «nada se pierde» lo comprueba por clave.

  // ── SCRUM-316 (G1) · ENSAMBLADO de la cabecera, en el orden de la ley ────────────────
  // primaria · secundarias · «⋮». El «⋮» reutiliza `overflowMenu` de AB3 (a11y, teclado, hoja
  // inferior en móvil). Si no estuviera cargado, las acciones del overflow se pintan sueltas:
  // perder el menú no puede costar una acción (misma decisión que en factura y en SCRUM-31).
  cubosCabecera.primaria.forEach((b) => headRight.appendChild(b));
  cubosCabecera.secundaria.forEach((b) => headRight.appendChild(b));
  if (cubosCabecera.overflow.length) {
    if (typeof overflowMenu === 'function') headRight.appendChild(overflowMenu(cubosCabecera.overflow));
    else cubosCabecera.overflow.forEach((b) => headRight.appendChild(b));
  }

  // ── SCRUM-318 (G3) · EL RAIL DERECHO, CON SU CONTENIDO ──────────────────────────────
  //
  // G1 dejó la rejilla y los cinco bloques declarados; aquí se llenan. Los constructores viven en
  // `jobRailBlocks.js` y son PUROS: devuelven datos, no DOM. Esta función solo pinta — así el
  // test del enlace a mapa («el href sale del mismo dato que se lee») no necesita navegador.
  //
  // LA REGLA DEL HUECO: un constructor sin dato devuelve `null` y su bloque no existe. Ni «—», ni
  // «Sin datos», ni un título con el cuerpo vacío.
  //
  // ⚠️ HOY «DÓNDE» NO SALE NUNCA: `Job.direccion` es campo propio y nadie lo escribe (medido). Y
  // NO se sustituye por la del cliente —que además no existe en el modelo—: un enlace a mapa que
  // lleva al sitio equivocado es peor que no tenerlo, porque el que no existe no se sigue.
  const bloquesRail = (typeof construirBloquesRail === 'function'
    ? construirBloquesRail(job, { fmtMoney: fmtMoneyEs, fechaCorta, responsableName, contacto: window.contactoDelCliente })
    : []).filter(Boolean);

  // SCRUM-1768 · LA COLUMNA LATERAL. En escritorio la ficha son dos columnas reales: a la izquierda
  // el trabajo que se hace (lo que falta, partes, albaranes, facturas); a la derecha el contexto (el
  // rail) y los datos del trabajo («El trabajo»), con «+ Nuevo presupuesto» junto al presupuesto.
  // `lateral` NO es el rail: el rail sigue siendo el `aside` de solo lectura (patrón B2, regla 4) y
  // va dentro tal cual. En móvil `lateral` se disuelve (styles.css, bloque «S2 · SCRUM-1768»): las
  // pestañas primero y el rail detrás del panel abierto (SCRUM-2031); «El trabajo» es la última pestaña.
  const lateral = document.createElement('div');
  lateral.className = 'detail-lateral';
  if (bloquesRail.length) {
    const rail = document.createElement('aside');
    rail.className = 'detail-rail';
    rail.setAttribute('aria-label', 'Contexto del trabajo');
    for (const b of bloquesRail) rail.appendChild(pintarBloqueRail(b));
    lateral.appendChild(rail);
  }
  if (botonOtroPresupuesto) {
    botonOtroPresupuesto.hidden = newAlbRow.hidden; // Trabajo cerrado: oculto, como su barra (SCRUM-1190)
    lateral.appendChild(botonOtroPresupuesto);
  }
  // SCRUM-1768 (vuelta 2) · «El trabajo» vuelve a la columna principal, la ÚLTIMA (tras Facturas): es una
  // pestaña más. Se mueve el mismo nodo; la lateral se queda con el contexto (rail + presupuesto).
  body.appendChild(bloqueElTrabajo);
  // ── SCRUM-2046 c · HISTORIAL — quién asignó el trabajo, lo movió de estado o de cita, y cuándo ──
  //
  // Una sección más con su `<h3>`: el mecanismo de pestañas (SCRUM-1768) la hace pestaña sin tocarlo. Va
  // detrás de los documentos y delante de «El trabajo», que cierra la ficha (SCRUM-1768). Solo el jefe, por
  // lista blanca: a cualquier otro rol ni se le pinta ni se le pide (la ruta le da 403). Las frases, en
  // `jobHistorial.js`.
  if (window.appUserRole === 'admin' && typeof window.pintarHistorialDelTrabajo === 'function') {
    const historialSec = document.createElement('div');
    historialSec.className = 'detail-section';
    historialSec.dataset.seccion = 'historial';
    historialSec.innerHTML = '<h3 class="detail-section-title">Historial</h3>';
    body.insertBefore(historialSec, bloqueElTrabajo);
    apiRequest(`/admin/jobs/${job.id}/historial`)
      .then((r) => window.pintarHistorialDelTrabajo(historialSec, r, { fechaHora: docDate }))
      // El fallo se DICE y no se confunde con el vacío, como en «Gastos».
      .catch((e) => {
        console.error('[SCRUM-2046] historial del trabajo:', (e && e.message) || e);
        historialSec.appendChild(parrafoVacioDeSeccion(window.TEXTOS_HISTORIAL_DEL_TRABAJO.fallo));
      });
  }
  cuerpo.appendChild(lateral);
  cuerpo.classList.add('detail-cuerpo--con-rail');
  montarPestanasDeLaFicha(body, job.id, h2, pedida || recordada);

  // ── SCRUM-606 (ALB-01) · SE LLEGA DESDE EL BUSCADOR DE PRESUPUESTO, CON LA HOJA ABIERTA ────
  //
  // Va AL FINAL y no antes: la hoja se monta sobre una pantalla ya pintada, así que si el
  // profesional la cierra encuentra el Trabajo detrás y no un contenedor a medias.
  //
  // 🔴 AQUÍ NO SE CREA NADA, y por eso este bloque llama a `abrirAltaAlbaran` en vez de hacer su
  // propio POST: es la MISMA puerta que usan los dos botones de esta pantalla (SCRUM-303), con su
  // prellenado, su origen por línea y su «no existe hasta que se guarda». Es el tercer llamante y
  // el guard de SCRUM-303 lo cuenta.
  //
  // ⚠️ `SIN_VALORAR` y no la casilla: es el default del modelo y **el único modo que prellena** —
  // en `VALORADO` el backend exige precio en todas las líneas y las del presupuesto llegan sin él
  // (decisión del fundador en SCRUM-257), así que prellenar ahí daría un 400 al guardar. Quien
  // quiera precios los pone desde la casilla de esta misma pantalla, como hoy.
  //
  // `quoteId` NO se vuelve a comprobar contra `job.quote`, y no es un descuido: el prellenado se
  // ancla SIEMPRE en `Job.quoteId`, que es el único sentido en que `quoteLineIndex` significa algo
  // (ver `presupuestosParaAlbaran.ts`), y ese campo se escribe UNA vez al crear el Trabajo y no lo
  // reescribe nadie — medido por AST el 5-sep-2026: 5 escrituras sobre `job`, 1 sola con `quoteId`.
  // Así que el presupuesto elegido y el del prellenado son el mismo por construcción. Si el
  // Trabajo no tuviera ninguno, `decidirAperturaAlbaran` ya lo dice con su texto aprobado.
  if (altaAlbaran && typeof abrirAltaAlbaran === 'function') {
    abrirAltaAlbaran('SIN_VALORAR', altaAlbaran.parteId); // SCRUM-1695: con `parteId`, de ESE parte
  }
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-386 · LAS DOS HOJAS DEL ALBARÁN, FUERA DE `renderJobDetailView`
//
// Vivían ANIDADAS dentro de la vista del Trabajo, y por eso la página del albarán (SCRUM-302)
// no podía hacerlas: solo NAVEGAR hasta ellas. La fila tenía que conservar sus botones para no
// dejar callejones sin salida, que es la deuda que C2 declaró y esto salda.
//
// ⚠️ ES UNA MUDANZA, NO UNA MEJORA. El cuerpo de las tres funciones es el mismo carácter por
// carácter; lo único que cambia son las firmas, porque lo que antes se capturaba del ámbito de
// fuera ahora entra por parámetro. Se recibe DESESTRUCTURADO con los mismos nombres para que el
// cuerpo no se toque — una función que capturaba cuatro cosas y ahora recibe tres no es la
// misma función aunque el diff parezca inocente.
// ═══════════════════════════════════════════════════════════════════════════════════════════

function albTotalesJS(lineas) {
  let baseCents = 0, cuotaCents = 0;
  for (const l of lineas) {
    if (l.precioUnitario === undefined || l.precioUnitario === null || !Number.isFinite(l.precioUnitario)) continue;
    const lineaBaseCents = Math.round(l.precioUnitario * (Number(l.cantidad) || 0) * 100);
    const lineaCuotaCents = Math.round(lineaBaseCents * ((Number(l.tipoIva) || 0) / 100));
    baseCents += lineaBaseCents; cuotaCents += lineaCuotaCents;
  }
  return { base: baseCents / 100, total: (baseCents + cuotaCents) / 100 };
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-772 (VOZ-ALB) · QUÉ VALOR DIJO EL MODELO, SACADO DEL MOTIVO QUE YA VIAJA
//
// `tipoIvaRechazado` llega desde SCRUM-760 con el motivo de `invalidTipoIva`, que YA NOMBRA el
// valor recibido. Aquí no se reescribe ese motivo ni se abre un segundo canal: se saca de él el
// número para poder decírselo al profesional.
//
// 🔴 LAS TRES FORMAS SON LAS DE `invalidTipoIva`, MEDIDAS EJECUTÁNDOLA (no leídas):
//
//   'no es un número: abc'                          → el valor va DESPUÉS de los dos puntos
//   'fuera de rango (0 a 1): 100'                   → idem
//   '15 % no es un tipo de IVA español. Admitidos: 0 %, 2 %, …'  → 🔴 va DELANTE
//
// La tercera es la que obliga a mirar el principio ANTES que los dos puntos: un «lo de después
// del `:`» —que es lo primero que uno escribe— devolvería «0 %, 2 %, 4 %…» de la lista de
// admitidos, o sea le diría al profesional que dijo algo que no dijo.
//
// Devuelve `null` si el motivo no encaja en ninguna de las tres. Quien lo use NO debe inventarse
// un número: sin valor no hay aviso, porque el aviso firmado lo lleva dentro.
function vozIvaValorDicho(motivo) {
  const m = String(motivo == null ? '' : motivo).trim();
  if (!m) return null;
  // Forma 3: empieza por el propio valor en porcentaje.
  const delante = m.match(/^(-?\d+(?:[.,]\d+)?\s*%)/);
  if (delante) return delante[1].trim();
  // Formas 1 y 2: lo que sigue a los PRIMEROS dos puntos.
  const i = m.indexOf(': ');
  if (i < 0) return null;
  const cola = m.slice(i + 2).trim();
  return cola || null;
}

// ── SCRUM-993 · «UN TOQUE»: crear + emitir + enviar a firmar, encadenados ─────────────────────
//
// FIRMADO por el orquestador por delegación permanente (regla 39), SCRUM-993 comentario 17261
// (rótulo) y 17263 (texto del fallo de envío), 27-sep-2026. Ficha en
// `docs/microcopy/2026-09-27-SCRUM-993-un-toque.md`.
//
// ⚠️ DECLARADAS AQUÍ, junto a `buildAlbEditor` que las usa, y NO junto a `ALB_CREAR_COPY`: ese
// bloque vive DENTRO del recorte que `tests/scrum303-albaran-una-pantalla.test.mjs` extrae con dos
// anclas de texto («ESCÁNER CIEGO») y le exige un techo de 4000 caracteres — el mismo motivo que ya
// dejó escrito el comentario de `frontEjecutable`: «se movió el código nuevo en vez de tocar el
// guard ajeno».
const ALB_ENTREGAR_Y_FIRMAR_LABEL = 'Entregar y enviar a firmar';
// El texto NOMBRA el canal solo si el cliente puede recibirlo por él — condición de la propia
// firma (com. 17262/17263): decirlo cuando no va a pasar sería una promesa falsa.
const ALB_ENTREGAR_Y_FIRMAR_CONFIRMACION_CON_WHATSAPP =
  'Esto emite el albarán —los datos del cliente quedan fijos en el documento— y lo envía a firmar por WhatsApp.';
// El envío puede fallar DESPUÉS de un paso irreversible (emitir ya congeló al cliente): el aviso
// dice primero lo que SÍ pasó, y solo entonces lo que falló — misma forma que el ya firmado de
// `collect-rest` (SCRUM-126, «Cobro creado — el WhatsApp falló, reenvíalo desde Cobros»). «Desde
// el trabajo» es cierto: la escalera y la fila del albarán (`albaranAccion.js`) ofrecen «Enviar
// para firmar» sobre un albarán ya emitido, las dos en esta misma pantalla.
const ALB_ENTREGAR_Y_FIRMAR_AVISO_FALLO_ENVIO =
  'Albarán emitido — el envío por WhatsApp falló, reenvíalo desde el trabajo.';
// Emitir falló DESPUÉS de crear: el albarán existe, en borrador, en la lista de este trabajo.
// Firmado en SCRUM-993 comentario 17337.
const ALB_ENTREGAR_Y_FIRMAR_AVISO_FALLO_EMITIR =
  'No se pudo completar la entrega. El albarán queda en borrador en este trabajo.';

function buildAlbEditor(box, alb, { onClose, onError, onGuardar, textoGuardar, onEntregarYFirmar, textoConfirmarEntrega, textoDestinatario, sinCasillaPrecios, lineasDelParte } = {}, ctx = {}) {
  // SCRUM-386 · lo que antes venía del ámbito de `renderJobDetailView`. Se desestructura con
  // los MISMOS nombres a propósito: así el cuerpo de abajo no cambia ni un carácter, y la
  // mudanza se puede comprobar comparando textos en vez de leyendo.
  const { cur, refresh, setStatus } = ctx;
  box.innerHTML = '';
  // SCRUM-65: el modo solo se puede TOCAR en 'borrador' (congelado desde 'emitido' —
  // el backend devolvería 409 albaran_locked si se intentase cambiar después).
  const modoEditable = alb.estado === 'borrador';
  let modo = alb.modoValoracion === 'VALORADO' ? 'VALORADO' : 'SIN_VALORAR';
  // SCRUM-1712 ① · el técnico no ve ni escribe precios (403 desde #3123): casilla, columnas,
  // total, «ocultar» y dictado preguntan a `esTecnico`. Test: scrum1673b-albaran-remates-front.
  const esTecnico = window.appUserRole === 'tecnico';

  const modoRow = document.createElement('div');
  modoRow.style.cssText = 'margin-bottom:10px';
  // Técnico en borrador: ni casilla ni rótulo (el «modo congelado tras emitir» mentiría ahí).
  if (modoEditable && !esTecnico && !sinCasillaPrecios) {
    const lbl = document.createElement('label');
    lbl.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:13px;color:var(--ink);cursor:pointer';
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.checked = modo === 'VALORADO';
    chk.addEventListener('change', () => {
      modo = chk.checked ? 'VALORADO' : 'SIN_VALORAR';
      [...rows.children].forEach(syncRowToModo);
      updateTotales();
      syncOcultarRow(); // SCRUM-607: sin precios no hay nada que ocultar
    });
    lbl.appendChild(chk);
    // SCRUM-1696 · N12 (firmado SCRUM-1686 c.21470/c.21471): la casilla nombra al documento que es.
    lbl.appendChild(document.createTextNode('Incluir precios en el albarán'));
    modoRow.appendChild(lbl);
    // SCRUM-1696 · N8: «El parte sigue sin ser una factura.» se quita también de la hoja de alta.
  } else if (!modoEditable) {
    const p = document.createElement('p');
    p.style.cssText = 'margin:0;font-size:12px;color:var(--muted)';
    p.textContent = modo === 'VALORADO' ? 'Con precios (modo congelado tras emitir).' : 'Sin precios (modo congelado tras emitir).';
    modoRow.appendChild(p);
  }
  box.appendChild(modoRow);

  // ── SCRUM-607 (ALB-02) · «no ensenes los precios en el papel» ────────────────────────────
  //
  // El profesional deja el material en la obra y entrega un albaran. Hasta hoy o entregaba un
  // documento con sus margenes a la vista de quien no deberia verlos, o no entregaba nada.
  //
  // 🔴 SOLO CON PRECIOS. Sin ellos no hay nada que ocultar, y una casilla que no hace nada es
  // peor que ninguna: el pro la marca, no cambia el papel, y deja de fiarse del resto.
  //
  // 🔴 Y SIGUE VISIBLE EN `emitido`, a diferencia de la casilla de arriba. Ese es el caso real:
  // «ya lo emiti y ahora me lo piden sin precios». Se congela al FIRMAR.
  var ocultarPrecios = alb.ocultarPreciosEnDocumento === true;
  var ocultarEditable = alb.estado === 'borrador' || alb.estado === 'emitido';
  const ocultarRow = document.createElement('div');
  ocultarRow.style.cssText = 'margin-bottom:10px';
  const ocultarChk = document.createElement('input');
  ocultarChk.type = 'checkbox';
  ocultarChk.checked = ocultarPrecios;
  ocultarChk.setAttribute('data-ocultar-precios', '1');
  ocultarChk.disabled = !ocultarEditable;
  ocultarChk.addEventListener('change', () => { ocultarPrecios = ocultarChk.checked; });
  const ocultarLbl = document.createElement('label');
  ocultarLbl.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:13px;color:var(--ink);cursor:pointer';
  ocultarLbl.appendChild(ocultarChk);
  // ⚠️ MICROCOPY SIN APROBAR (regla 30). Sale del sitio unico `ALB_OCULTAR_PRECIOS_ROTULO`, con
  // la grafia que CUENTA el censo de SCRUM-402, para que aprobarlo lo apague de una vez.
  ocultarLbl.appendChild(document.createTextNode(ALB_OCULTAR_PRECIOS_ROTULO));
  ocultarRow.appendChild(ocultarLbl);
  const ocultarHint = document.createElement('p');
  ocultarHint.style.cssText = 'margin:2px 0 0;color:var(--muted);font-size:12px';
  ocultarHint.textContent = ALB_OCULTAR_PRECIOS_NOTA;
  // SCRUM-1164 (fila B) · «…y puedes facturarlo» es falso en `receipt`: la nota se calla, la casilla
  // (que sí hace lo que dice) se queda.
  if (!enModoJustificante()) ocultarRow.appendChild(ocultarHint);
  // Se muestra u oculta con el modo, sin re-pintar nada: el pro marca «con precios» y aparece.
  function syncOcultarRow() { ocultarRow.style.display = modo === 'VALORADO' ? '' : 'none'; }
  syncOcultarRow();
  // SCRUM-1712 ① · al técnico no se le monta: su nota («Tú sigues viendo los precios…») le mentiría.
  if (!esTecnico) box.appendChild(ocultarRow);

  const rows = document.createElement('div');
  // Muestra/oculta las columnas precio+IVA de una fila según el modo actual.
  function syncRowToModo(r) {
    r.querySelectorAll('.alb-precio-field').forEach((el) => { el.style.display = modo === 'VALORADO' && !esTecnico ? '' : 'none'; });
  }
  const mkRow = (l) => {
    const r = document.createElement('div');
    r.style.cssText = 'display:flex;gap:6px;margin-bottom:6px;align-items:center;flex-wrap:wrap';
    const c = document.createElement('input');
    c.className = 'input'; c.placeholder = 'Concepto'; c.style.cssText = 'flex:3;min-width:0';
    c.value = l.concepto || '';
    const q = document.createElement('input');
    q.className = 'input'; q.placeholder = 'Cant.'; q.type = 'number'; q.min = '0'; q.step = 'any';
    q.style.cssText = 'flex:1;min-width:64px';
    if (l.cantidad !== undefined && l.cantidad !== null) q.value = l.cantidad;
    const u = document.createElement('input');
    u.className = 'input'; u.placeholder = 'Unidad (ud, m, h…)'; u.style.cssText = 'flex:1;min-width:80px';
    u.value = l.unidad || '';
    // SCRUM-65: precio unitario + IVA%, solo visibles/exigidos en modo VALORADO.
    const p = document.createElement('input');
    p.className = 'input alb-precio-field'; p.placeholder = 'Precio ud.'; p.type = 'number'; p.min = '0'; p.step = 'any';
    p.style.cssText = 'flex:1;min-width:80px';
    if (l.precioUnitario !== undefined && l.precioUnitario !== null) p.value = l.precioUnitario;
    const iv = document.createElement('input');
    iv.className = 'input alb-precio-field'; iv.placeholder = 'IVA %'; iv.type = 'number'; iv.min = '0'; iv.max = '100'; iv.step = 'any';
    iv.style.cssText = 'flex:1;min-width:64px';
    iv.value = (l.tipoIva !== undefined && l.tipoIva !== null) ? l.tipoIva : 21;
    // ── SCRUM-303 · EL ORIGEN VIAJA CON LA FILA (y sin él, SCRUM-367 se queda en nada) ────────
    //
    // `quoteLineIndex` NO tiene input: no se teclea, se hereda del presupuesto. Pero el guardado
    // reconstruye cada línea **desde los inputs**, así que sin guardarlo en la fila se perdería
    // aquí — exactamente el mismo fallo que SCRUM-367 cerró en `validarLineas`, una capa más
    // arriba. Aquel ticket demostró que el backend lo CONSERVA; nadie comprobó que el front lo
    // MANDE, y no lo hacía: editar un albarán desde esta hoja ya borraba el origen hoy.
    //
    // Es lo que le da de comer a C6 («quedan 3 metros por entregar»). Perderlo no da error: da un
    // albarán que ya no sabe de qué partida salió.
    if (l.quoteLineIndex !== undefined && l.quoteLineIndex !== null && l.quoteLineIndex !== '') {
      r.dataset.quoteLineIndex = String(l.quoteLineIndex);
    }
    [q, p, iv].forEach((inp) => inp.addEventListener('input', updateTotales));
    const del = document.createElement('button');
    del.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    del.textContent = '✕';
    del.setAttribute('aria-label', 'Quitar línea');
    del.addEventListener('click', () => { r.remove(); updateTotales(); });
    r.appendChild(c); r.appendChild(q); r.appendChild(u); r.appendChild(p); r.appendChild(iv); r.appendChild(del);
    syncRowToModo(r);
    return r;
  };
  const lineas = Array.isArray(alb.lineas) ? alb.lineas : [];
  lineas.forEach((l) => rows.appendChild(mkRow(l)));
  if (!lineas.length) rows.appendChild(mkRow({}));
  box.appendChild(rows);

  const addRow = document.createElement('button');
  addRow.className = 'btn-ghost btn-sm job-toolbar-btn-44';
  addRow.textContent = '+ Añadir línea';
  addRow.addEventListener('click', () => { rows.appendChild(mkRow({})); updateTotales(); });
  box.appendChild(addRow);

  // ── SCRUM-71 (punto 3) · DICTAR EL PARTE EN OBRA ──────────────────────────────────
  //
  // «He cambiado dos grifos monomando y he estado tres horas» → líneas. El operario dicta
  // con una mano, a pleno sol, con guantes: por eso la revisión va en HOJA INFERIOR (el
  // bottom sheet de AB3/SCRUM-31 F2, que `.modal-overlay .modal` ya da por debajo de 640 px)
  // y NO en un modal de escritorio con checkboxes pequeños.
  //
  // «LA VOZ PROPONE, EL HUMANO CORRIGE», y aquí se lleva más lejos que en presupuestos: las
  // líneas aceptadas **caen en las filas de arriba**, que ya son editables y no se guardan
  // hasta que el pro pulse guardar. No hay una pantalla paralela que «confirme» nada — se
  // aterriza en el formulario que ya conoce. Un presupuesto se rehace; un albarán lo firma
  // el cliente y desde `emitido` se congela, así que la última palabra tiene que ser suya.
  //
  // GATE doble: el flag PROPIO del albarán (`VOICE_ALBARAN_ENABLED`, servido por /admin/me) y
  // el `voiceSupportProbe()` de VZ-1 — si el navegador no vale, el micro NO se pinta y queda
  // el formulario de siempre. Degradación silenciosa: jamás un botón roto.
  // Escape local, y aquí NO es defensa de manual: el concepto viene de un MODELO DE
  // LENGUAJE a partir de lo que alguien dictó. Es la entrada menos controlada de toda la
  // pantalla, va a `innerHTML`, y no se depende de ningún helper global que cargue en otro
  // fichero (la lección de SCRUM-153c: una dependencia invisible cuyo fallo es inyección).
  const escVoz = (v) => String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const vozDisponible = window.appVoiceAlbaranEnabled === true
    && typeof voiceSupportProbe === 'function' && voiceSupportProbe()
    && typeof attachVoiceInput === 'function';

  if (vozDisponible) {
    const btnDictar = document.createElement('button');
    btnDictar.type = 'button';
    btnDictar.className = 'btn-secondary btn-sm job-toolbar-btn-44';
    btnDictar.style.cssText = 'margin-left:8px;min-height:44px'; // target al pulgar (AB6)
    btnDictar.textContent = '🎤 Dictar el parte';
    btnDictar.addEventListener('click', () => abrirHojaDictado());
    box.appendChild(btnDictar);
    // SCRUM-1925 P5 · tercera puerta, además del flag y del navegador: que su tarea de IA se sirva.
    if (typeof iaMostrarSoloSiDisponible === 'function') iaMostrarSoloSiDisponible(TAREAS_IA_DE_PANTALLA.lineasDictadasAlbaran, btnDictar);
    else btnDictar.hidden = true;

    function abrirHojaDictado() {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      overlay.innerHTML = `
        <div class="modal trabf-voz" role="dialog" aria-modal="true" aria-labelledby="voz-t">
          <div class="modal-body">
            <p class="trabf-voz-entradilla">
              Cuenta lo que has hecho, como se lo contarías a un compañero. Luego lo repasas.
            </p>
            <textarea id="voz-txt" rows="4" class="input trabf-voz-texto"
              placeholder="Ej: he cambiado dos grifos monomando y he estado tres horas"></textarea>
            <button class="btn-primary trabf-voz-generar" id="voz-gen">
              Convertir en líneas
            </button>
            <div class="alert trabf-voz-error" id="voz-err"></div>
            <div id="voz-res" class="trabf-voz-propuesta"></div>
          </div>
        </div>`;
      // SCRUM-446: la cabecera sale del constructor compartido.
      overlay.querySelector('.modal').prepend(cabeceraModal({ titulo: "🎤 Dictar el parte", idTitulo: "voz-t", idCierre: "voz-x" }));
      document.body.appendChild(overlay);

      const cerrar = () => overlay.remove();
      overlay.querySelector('#voz-x').onclick = cerrar;
      overlay.addEventListener('click', (e) => { if (e.target === overlay) cerrar(); });
      document.addEventListener('keydown', function esc(e) {
        if (e.key === 'Escape') { cerrar(); document.removeEventListener('keydown', esc); }
      });

      const ta = overlay.querySelector('#voz-txt');
      const btnGen = overlay.querySelector('#voz-gen');
      const err = overlay.querySelector('#voz-err');
      const res = overlay.querySelector('#voz-res');

      // El micro de VZ-1 sobre el textarea: SIEMPRE editable (la voz propone, el humano
      // corrige) y con su degradación propia si el permiso falla.
      attachVoiceInput(ta);
      ta.focus();

      btnGen.addEventListener('click', async () => {
        const texto = (ta.value || '').trim();
        if (!texto) { ta.focus(); return; }
        btnGen.disabled = true;
        const orig = btnGen.textContent;
        btnGen.textContent = 'Convirtiendo…';
        err.style.display = 'none';
        try {
          const d = await apiRequest('/admin/ai/suggest-albaran-lines', {
            method: 'POST',
            body: JSON.stringify({ albaranId: alb.id, description: texto }),
          });
          pintarPropuesta(Array.isArray(d.lines) ? d.lines : []);
        } catch (e) {
          err.textContent = mensajeParaPersona(e, 'No se pudieron generar las líneas.');
          err.style.display = 'block';
        } finally {
          btnGen.disabled = false;
          btnGen.textContent = orig;
        }
      });

      function pintarPropuesta(lineas) {
        res.innerHTML = '';
        if (!lineas.length) {
          err.textContent = 'No he sacado ninguna línea. Prueba a contarlo con más detalle.';
          err.style.display = 'block';
          return;
        }
        const titulo = document.createElement('p');
        titulo.style.cssText = 'font-size:13px;font-weight:600;margin:0 0 8px';
        titulo.textContent = 'Repasa antes de añadirlas al parte:';
        res.appendChild(titulo);

        const marcas = [];
        lineas.forEach((l, i) => {
          const fila = document.createElement('label');
          // ≥44 px y toda la fila es el target: en obra no se acierta a un checkbox de 16 px.
          fila.style.cssText = 'display:flex;gap:10px;align-items:flex-start;padding:10px;'
            + 'min-height:44px;border:1px solid var(--border);border-radius:10px;'
            + 'margin-bottom:6px;background:var(--surface-2);cursor:pointer';
          const chk = document.createElement('input');
          chk.type = 'checkbox'; chk.checked = true;
          chk.style.cssText = 'margin-top:3px;width:20px;height:20px;flex-shrink:0';
          marcas.push({ chk, linea: l });
          const txt = document.createElement('div');
          // SIN_VALORAR: ni se pide ni se muestra precio. El saneado del servidor ya lo
          // garantiza (SCRUM-71 puntos 1-2), pero la pantalla no puede contradecirlo —
          // enseñar un precio que luego no se guarda sería peor que no enseñarlo.
          const detalle = `${l.cantidad} ${l.unidad}`
            + (modo === 'VALORADO' && l.precioUnitario != null && !esTecnico ? ` · ${l.precioUnitario} €/ud` : '');
          txt.innerHTML = `<div class="trabf-voz-concepto">${escVoz(l.concepto)}</div>`
            + `<div class="trabf-voz-detalle">${escVoz(detalle)}</div>`;

          // ── SCRUM-772 · QUE EL RECHAZO DEL IVA SE VEA ─────────────────────────────────────
          //
          // El motivo viajaba desde SCRUM-760 y MORÍA AQUÍ: medido por el camino real (🎤 →
          // «Convertir» → «Añadir al parte») con el modelo devolviendo 100, el profesional NO
          // VEÍA NADA y la línea entraba con 21. El dato ya estaba; sólo faltaba pintarlo.
          //
          // 🔴 LAS DOS COSAS QUE EL TEXTO TIENE QUE DECIR, y por eso está escrito así:
          //   · EL NÚMERO QUE LLEGÓ — sin él, el profesional no sabe si falló el micro, el
          //     modelo o él.
          //   · QUE EL 21 ES UN RELLENO, no una decisión suya. Sin esa frase, el 21 que pone el
          //     sistema se lee como el 21 que él eligió, y ahí el defecto se vuelve invisible
          //     justo cuando acierta por casualidad.
          //
          // NO BLOQUEA (decisión del fundador): es un aviso al lado de la línea. La casilla sigue
          // marcada, «Añadir al parte» sigue funcionando y la línea entra con su 21.
          //
          // Sólo en VALORADO: en SIN_VALORAR no hay columna de IVA que corregir, así que avisar
          // de un IVA que no se va a pedir sería ruido sobre una pantalla que ni lo enseña.
          //
          // Texto FIRMADO por el asesor (6-sep-2026). Si no se puede saber qué valor llegó, no se
          // pinta: el aviso lleva el número dentro y uno inventado sería peor que ninguno.
          const dichoIva = modo === 'VALORADO' ? vozIvaValorDicho(l.tipoIvaRechazado) : null;
          if (dichoIva) {
            const aviso = document.createElement('div');
            aviso.setAttribute('data-aviso-iva', '');
            aviso.style.cssText = 'color:var(--warn,#8a5a00);font-size:12.5px;margin-top:4px;line-height:1.35';
            aviso.textContent = `No he entendido el IVA (dijiste ${dichoIva}). Está puesto el 21 %; cámbialo si no es.`;
            txt.appendChild(aviso);
          }

          fila.append(chk, txt);
          res.appendChild(fila);
        });

        const anadir = document.createElement('button');
        anadir.className = 'btn-primary';
        anadir.style.cssText = 'width:100%;margin-top:10px;min-height:44px';
        anadir.textContent = 'Añadir al parte';
        anadir.addEventListener('click', () => {
          marcas.filter((m) => m.chk.checked).forEach((m) => {
            const l = m.linea;
            rows.appendChild(mkRow({
              concepto: l.concepto,
              cantidad: l.cantidad,
              unidad: l.unidad,
              // En SIN_VALORAR no se arrastra precio ni IVA: esas columnas ni se ven.
              ...(modo === 'VALORADO'
                ? { precioUnitario: l.precioUnitario, tipoIva: l.tipoIva != null ? l.tipoIva * 100 : undefined }
                : {}),
            }));
          });
          updateTotales();
          cerrar();
          showToast('✓ Líneas añadidas — repásalas antes de guardar');
        });
        res.appendChild(anadir);
      }
    }
  }

  // Total orientativo (base + total, SIN desglose de cuota — igual que PDF/backend).
  const totalesBox = document.createElement('p');
  totalesBox.style.cssText = 'margin:8px 0 0;font-size:13px;color:var(--ink);font-weight:600;text-align:right';
  box.appendChild(totalesBox);
  function readRowsForTotales() {
    return [...rows.children].map((r) => {
      const inputs = r.querySelectorAll('input');
      return {
        cantidad: Number(String(inputs[1].value).replace(',', '.')),
        precioUnitario: modo === 'VALORADO' && inputs[3].value !== '' ? Number(String(inputs[3].value).replace(',', '.')) : null,
        tipoIva: modo === 'VALORADO' ? Number(String(inputs[4].value).replace(',', '.')) : null,
      };
    });
  }
  function updateTotales() {
    if (modo !== 'VALORADO' || esTecnico) { totalesBox.textContent = ''; return; }
    const t = albTotalesJS(readRowsForTotales());
    totalesBox.textContent = `Base: ${fmtMoneyEs(t.base, cur)} · Total orientativo: ${fmtMoneyEs(t.total, cur)}`;
  }
  updateTotales();

  // ── SCRUM-300 (C5): LUGAR y FECHA de entrega ───────────────────────────────────────
  // Contenido mínimo obligatorio del albarán. Se editan AQUÍ —preparando el documento— y no en
  // el momento de firmar: teclear una dirección con el cliente delante y las manos sucias es
  // justo la fricción en obra que el ticket manda evitar.
  //
  // ⚠️ Los rótulos y las ayudas NO se escriben aquí: llegan servidos por `/admin/me` desde
  // `albaranFirmante.ts` (regla 30). Sin ellos el bloque no se pinta.
  const rotAlb = window.appAlbaranRotulos || {};
  const ayuAlb = window.appAlbaranAyudas || {};
  let lugarEl = null, fEntregaEl = null;
  if (rotAlb.lugarEntrega && rotAlb.fechaEntrega) {
    const campoAlb = (labelText, ayudaText, el) => {
      const w = document.createElement('div');
      w.style.cssText = 'margin-top:8px';
      const l = document.createElement('label');
      l.style.cssText = 'display:block;font-size:12px;font-weight:600;color:var(--ink);margin-bottom:3px';
      l.textContent = labelText;
      w.appendChild(l);
      if (ayudaText) {
        const p = document.createElement('p');
        p.style.cssText = 'margin:0 0 6px;font-size:12px;color:var(--muted);line-height:1.45';
        p.textContent = ayudaText;
        w.appendChild(p);
      }
      w.appendChild(el);
      box.appendChild(w);
      return w;
    };

    lugarEl = document.createElement('input');
    lugarEl.type = 'text';
    lugarEl.className = 'input';
    lugarEl.style.cssText = 'width:100%;min-height:44px';
    lugarEl.maxLength = 300;
    lugarEl.value = alb.lugarEntrega || '';
    // ⚠️ SUELO del ticket: si no hay dirección de obra se deja VACÍO. La sugerencia entra solo
    // como PLACEHOLDER —sugiere, no rellena—: una dirección equivocada en un documento de
    // entrega es peor que ninguna. Hoy `Job.direccion` es null para cualquier merchant real
    // (SCRUM-374), así que lo normal es que no haya nada que sugerir y lo escriba el profesional.
    //
    // ⚠️ Llega por `ctx.direccionSugerida` —UN STRING—, no por el `Job` entero, y no es un rodeo:
    // cuando esta función vivía anidada en `renderJobDetailView` cogía `job` por CLAUSURA, y al
    // sacarla al nivel superior (SCRUM-386/320) esa clausura desapareció. Pasarle el Job le daría
    // acceso a toda la pantalla e invitaría al acoplamiento siguiente; necesita UN DATO. Y con
    // `ctx = {}` por defecto, quien no lo pase obtiene `undefined` —falsy—: sin sugerencia, no
    // pantalla rota. El modo de fallo es el bueno.
    if (ctx.direccionSugerida && !lugarEl.value) lugarEl.placeholder = ctx.direccionSugerida;
    campoAlb(rotAlb.lugarEntrega, ayuAlb.lugarEntrega, lugarEl);

    // ⚠️ Columna PROPIA (`Albaran.fechaEntrega`), NO `Albaran.fecha`: un albarán se prepara un
    // día y se entrega otro, y `fecha` además es la clave del mes natural de la recapitulativa
    // (art. 13). Escribir una sobre la otra movería la factura de mes sin que nadie lo pidiera.
    fEntregaEl = document.createElement('input');
    fEntregaEl.type = 'date';
    fEntregaEl.className = 'input';
    fEntregaEl.style.cssText = 'width:100%;min-height:44px';
    fEntregaEl.value = alb.fechaEntrega ? String(alb.fechaEntrega).slice(0, 10) : '';
    campoAlb(rotAlb.fechaEntrega, ayuAlb.fechaEntrega, fEntregaEl);
  }

  // ── SCRUM-593 (DOC-03) · EL TEXTO DE CABECERA DEL ALBARÁN, ALCANZABLE ──────────────────
  //
  // Se monta AQUÍ, encima de las notas, porque ése es el orden en el PAPEL: la cabecera arriba y
  // el bloque final abajo. Un formulario que los ofrece al revés que el documento obliga a
  // traducir mentalmente lo que se está escribiendo.
  //
  // 🔴 SÓLO LA CABECERA. El PIE de este documento ya existe y es `notas` —el textarea de justo
  // debajo, que ya se imprime—. Montar aquí un segundo campo de pie daría dos sitios para lo
  // mismo y al día siguiente nadie sabría cuál manda.
  //
  // ⚠️ EL RÓTULO SALE CON MARCADOR y no se inventa aquí: sigue sin firmarlo el fundador, así que
  // lo pone la pieza (`textoDelDocumento.js`), que es el único sitio donde vive. Derivarlo de
  // «Observaciones» sería inventar microcopy (regla 30).
  //
  // Si la pieza no está cargada, el bloque NO SE PINTA — mismo criterio que los rótulos servidos
  // de `lugarEntrega`/`fechaEntrega`: mejor sin campo que con un campo sin rótulo.
  let cabeceraDoc = null;
  if (typeof window.textoDelDocumentoMontar === 'function') {
    cabeceraDoc = document.createElement('div');
    window.textoDelDocumentoMontar(cabeceraDoc, { docHeaderText: alb.docHeaderText || '' }, ['docHeaderText']);
    box.appendChild(cabeceraDoc);
  }

  const notas = document.createElement('textarea');
  notas.className = 'input';
  notas.placeholder = 'Notas del albarán (opcional)';
  notas.style.cssText = 'width:100%;margin-top:8px;min-height:56px';
  notas.value = alb.notas || '';
  box.appendChild(notas);

  const saveRow = document.createElement('div');
  saveRow.style.cssText = 'display:flex;gap:8px;margin-top:8px;flex-wrap:wrap';
  const save = document.createElement('button');
  save.className = 'btn-primary btn-sm job-toolbar-btn-44';
  save.textContent = textoGuardar || 'Guardar cambios';
  save.addEventListener('click', async () => {
    const out = leerLineasDelFormulario();
    // SCRUM-361 (H6 · fase 2): la versión que ESTE editor abrió viaja con el guardado. Sin ella el
    // servidor no tiene contra qué comparar y la segunda de dos ediciones a la vez pisa a la
    // primera en silencio. `alb.version` viene de `serializeAlbaran` — ya venía, no se añade campo.
    // ⚠️ Es la de cuando se abrió el editor, NO una releída al guardar: releerla aquí volvería a
    // dar siempre «coincide» y el mecanismo entero no serviría para nada.
    // SCRUM-593 (DOC-03): se lee con el VEREDICTO de la pieza, no leyendo el nodo a pelo. Si el
    // campo no estuviera montado, un lector mudo devolvería `null` —indistinguible de «el
    // profesional lo dejó en blanco»— y guardar BORRARÍA un texto ya escrito. Con veredicto, si
    // no se pudo leer NO se manda el campo, y lo guardado se queda como estaba.
    const leidoCab = cabeceraDoc && typeof window.textoDelDocumentoLeer === 'function'
      ? window.textoDelDocumentoLeer(cabeceraDoc, ['docHeaderText'])
      : { ok: false };

    const body = { lineas: out, notas: notas.value, version: alb.version };
    if (leidoCab.ok) body.docHeaderText = leidoCab.valores.docHeaderText;
    // SCRUM-300: se mandan SIEMPRE que el bloque exista, también vacíos — vaciar el lugar de
    // entrega es una decisión legítima del pro y el backend la respeta ('' → null). No tocan
    // `fecha`, que sigue siendo la del documento.
    if (lugarEl) body.lugarEntrega = lugarEl.value;
    if (fEntregaEl) body.fechaEntrega = fEntregaEl.value;
    // Solo se manda modoValoracion cuando es EDITABLE (borrador); en 'emitido' el
    // backend lo rechaza con 409 aunque el valor no cambie — mejor ni ofrecerlo.
    if (modoEditable) body.modoValoracion = modo;
    // SCRUM-607 (ALB-02): se manda mientras el backend lo acepte —`borrador` y `emitido`—; en
    // `firmado` responderia 409 aunque el valor no cambiara, asi que ni se ofrece ni se manda.
    if (ocultarEditable) body.ocultarPreciosEnDocumento = ocultarPrecios;
    save.disabled = true;
    if (onError) onError(''); // SCRUM-1762ab · el fallo de antes no se queda puesto mientras se reintenta
    try {
      // SCRUM-303: en creación, ÉSTE es el único sitio del que sale el POST — y por eso no hay
      // albarán ni número hasta aquí. En edición no cambia nada: sigue siendo el PATCH de antes.
      if (onGuardar) {
        // SCRUM-593 (DOC-03): la creación es OTRA puerta —`onGuardar` hace el POST— y si el
        // campo no viajara por aquí, lo tecleado al crear se perdería en silencio. Es el defecto
        // de SCRUM-424 (el PATCH lo guarda y el create no) visto desde el navegador.
        // SCRUM-1762bq · los dos botones leen la hoja por el mismo sitio: con dos listas de campos,
        // el lugar y la fecha de entrega no estaban en ninguna.
        await onGuardar(leerDatosDeCreacion());
      } else {
        await apiRequest(`/admin/albaranes/${alb.id}`, { method: 'PATCH', body: JSON.stringify(body) });
        showToast('✓ Albarán actualizado (nueva versión).');
      }
      if (onClose) onClose(); // cierra el sheet antes de re-renderizar
      refresh();
    } catch (e) {
      const msg = mensajeParaPersona(e, 'No se pudo guardar el albarán.');
      if (onError) onError(msg); else setStatus('error', msg); // el error se ve DENTRO del sheet
      save.disabled = false;
    }
  });
  saveRow.appendChild(save);

  // SCRUM-993 · EXTRAÍDA, VERBATIM, para poder reutilizarla desde el botón «Entregar y enviar a
  // firmar» sin copiarla — mismo criterio que SCRUM-366 con la escalera: es un TRASLADO, no un
  // rediseño. Ni una línea de dentro cambia; solo cambia que ahora tiene nombre y se puede llamar
  // desde dos sitios (la declaración de función SUBE por hoisting: `save.addEventListener`, más
  // arriba, ya podía llamarla). `tests/scrum993-boton-un-toque.test.mjs` fija que el camino de
  // «Guardar» sigue llamándola tal cual y que la propia función no ha cambiado de conducta.
  function leerLineasDelFormulario() {
    const out = [];
    for (const r of rows.children) {
      const inputs = r.querySelectorAll('input');
      const c = inputs[0].value.trim(), qv = inputs[1].value, u = inputs[2].value.trim();
      const pv = inputs[3].value, ivv = inputs[4].value;
      if (!c && !qv && !u) continue; // fila totalmente vacía se ignora
      const linea = { concepto: c, cantidad: Number(String(qv).replace(',', '.')), unidad: u };
      // SCRUM-303 · y el origen vuelve a salir con ella. ⚠️ FAMILIA SCRUM-271: `dataset` devuelve
      // SIEMPRE cadena, y `Number('')` es 0 — un índice ausente se convertiría en «la primera
      // partida del presupuesto», en silencio. Se exige que sean dígitos ANTES de convertir.
      const origen = r.dataset.quoteLineIndex;
      if (typeof origen === 'string' && /^\d+$/.test(origen)) linea.quoteLineIndex = Number(origen);
      if (modo === 'VALORADO') {
        linea.precioUnitario = Number(String(pv).replace(',', '.'));
        linea.tipoIva = Number(String(ivv).replace(',', '.'));
      }
      out.push(linea);
    }
    return out;
  }

  // SCRUM-993 · los datos de creación en la forma que espera `onGuardar`/`onEntregarYFirmar`
  // (SOLO se usa en la hoja de ALTA: las dos opciones son exclusivas de `onGuardar`). Extraída del
  // cuerpo de `save` de más arriba para no duplicarla en el botón nuevo.
  function leerDatosDeCreacion() {
    const leidoCab = cabeceraDoc && typeof window.textoDelDocumentoLeer === 'function'
      ? window.textoDelDocumentoLeer(cabeceraDoc, ['docHeaderText'])
      : { ok: false };
    return {
      lineas: leerLineasDelFormulario(), notas: notas.value, modoValoracion: modo,
      // SCRUM-607: sin esto, marcar la casilla al crear se perderia en silencio (como en SCRUM-424).
      ocultarPreciosEnDocumento: ocultarPrecios,
      ...(leidoCab.ok ? { docHeaderText: leidoCab.valores.docHeaderText } : {}),
      // SCRUM-1762bq · igual que en el PATCH de arriba: si el bloque está pintado, viajan, también vacíos.
      ...(lugarEl ? { lugarEntrega: lugarEl.value } : {}),
      ...(fEntregaEl ? { fechaEntrega: fEntregaEl.value } : {}),
    };
  }

  // ── SCRUM-993 · «UN TOQUE»: SOLO en la hoja de ALTA (mismo criterio que `onGuardar`: la edición
  // de un albarán que ya existe no tiene nada que «entregar», ya se entregó). El primer clic NO
  // ejecuta nada — abre la confirmación DENTRO de la misma hoja, mismo patrón que «LA REVISIÓN
  // ANTES DE EMITIR» de facturas (SCRUM-292): un paso irreversible se enseña antes de darlo, no se
  // pregunta «¿seguro?» de un texto que no dice qué va a pasar.
  let entregar = null;
  let confirmBox = null;
  if (onEntregarYFirmar) {
    entregar = document.createElement('button');
    entregar.id = 'alb-entregar-firmar';
    entregar.className = 'btn-secondary btn-sm job-toolbar-btn-44';
    entregar.textContent = ALB_ENTREGAR_Y_FIRMAR_LABEL;
    saveRow.appendChild(entregar);

    // SCRUM-993 · sin estilo en línea (regla 4 / SCRUM-713c): `.alert.info` es el MISMO componente
    // de fondo que ya usa «LA REVISIÓN ANTES DE EMITIR» (SCRUM-292) y `.modal-footer` el mismo que
    // ya reparte los botones de esa hoja. Visibilidad por `hidden`, no por `style.display`.
    confirmBox = document.createElement('div');
    confirmBox.id = 'alb-confirmar-entrega';
    confirmBox.className = 'alert info';
    confirmBox.hidden = true;
    const confirmTexto = document.createElement('p');
    confirmTexto.textContent = textoConfirmarEntrega || ALB_ENTREGAR_Y_FIRMAR_CONFIRMACION_CON_WHATSAPP;
    confirmBox.appendChild(confirmTexto);
    // S2 · SCRUM-1907b · L1 (firmada, SCRUM-1656 uso nº27) DEBAJO de la frase firmada de SCRUM-993, sin tocarla.
    if (textoDestinatario) {
      const confirmDestinatario = document.createElement('p');
      confirmDestinatario.setAttribute('data-confirmar-envio-frase', '');
      confirmDestinatario.textContent = textoDestinatario;
      confirmBox.appendChild(confirmDestinatario);
    }
    const confirmRow = document.createElement('div');
    confirmRow.className = 'alb-confirmar-fila';
    const confirmContinuar = document.createElement('button');
    confirmContinuar.id = 'alb-confirmar-continuar';
    confirmContinuar.className = 'btn-primary btn-sm job-toolbar-btn-44';
    confirmContinuar.textContent = ALB_ENTREGAR_Y_FIRMAR_LABEL;
    const confirmCancelar = document.createElement('button');
    confirmCancelar.id = 'alb-confirmar-cancelar';
    confirmCancelar.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    confirmCancelar.textContent = 'Cancelar';
    confirmRow.append(confirmContinuar, confirmCancelar);
    confirmBox.appendChild(confirmRow);

    // `saveRow` lleva su propio `display:flex` en línea (preexistente): alternarla por `hidden`
    // perdería contra esa regla inline (mayor especificidad que el `[hidden]` del user-agent), así
    // que se apaga con `style.display` — `confirmBox`, sin estilo en línea, sí usa `hidden`.
    entregar.addEventListener('click', () => {
      // SCRUM-1762bq · sin líneas escritas, las pone el servidor desde el parte y aquí no se han visto:
      // no se manda a firmar. Se crea el borrador, como «Crear albarán», y se abre con ellas a la vista.
      if (lineasDelParte && !leerLineasDelFormulario().length) { save.click(); return; }
      saveRow.style.display = 'none';
      confirmBox.hidden = false;
    });
    confirmCancelar.addEventListener('click', () => {
      confirmBox.hidden = true;
      saveRow.style.display = 'flex';
    });
    confirmContinuar.addEventListener('click', async () => {
      confirmContinuar.disabled = true;
      confirmCancelar.disabled = true;
      if (onError) onError(''); // SCRUM-1762ab
      try {
        await onEntregarYFirmar(leerDatosDeCreacion());
        if (onClose) onClose();
        refresh();
      } catch (e) {
        const msg = (window.errorDeEmitirSinLineas && window.errorDeEmitirSinLineas(e?.data)) // SCRUM-1673
          || mensajeParaPersona(e, 'No se pudo completar la entrega.');
        if (onError) onError(msg); else setStatus('error', msg);
        confirmContinuar.disabled = false;
        confirmCancelar.disabled = false;
      }
    });
  }

  const cancelEd = document.createElement('button');
  cancelEd.className = 'btn-secondary btn-sm job-toolbar-btn-44';
  cancelEd.textContent = 'Cancelar';
  cancelEd.addEventListener('click', () => { if (onClose) onClose(); else box.style.display = 'none'; });
  saveRow.appendChild(cancelEd);
  box.appendChild(saveRow);
  if (confirmBox) box.appendChild(confirmBox);
}

// SCRUM-1762z · la caja va arriba de la hoja y «Guardar», al final: con varias líneas el fallo quedaba fuera de la vista.
function decirEnLaHoja(caja, msg) {
  caja.textContent = msg;
  caja.style.display = msg ? 'block' : 'none';
  if (!msg) return;
  if (typeof caja.scrollIntoView === 'function') caja.scrollIntoView({ block: 'nearest' });
  avisarSiNoSeVe(caja); // SCRUM-1762bf · la hoja se cerró con el guardado en marcha
}

function openAlbEditorSheet(alb, ctx) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `Editar albarán ${alb.numero}`);
  const modal = document.createElement('div');
  modal.className = 'modal';
  // SCRUM-446: la cabecera sale del constructor compartido.
  const header = cabeceraModal({ titulo: `Editar albarán ${alb.numero}` });
  const closeBtn = header.querySelector('.modal-close');
  // Banner de error PROPIO del sheet (el statusBox de la página queda detrás del overlay).
  const errEl = document.createElement('div');
  errEl.className = 'alert error';
  errEl.style.cssText = 'display:none;margin:12px 24px 0';
  const bodyEl = document.createElement('div');
  bodyEl.className = 'modal-body';
  modal.append(header, errEl, bodyEl);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  const onKey = (e) => { if (e.key === 'Escape') close(); };
  function close() {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  }
  closeBtn.addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  // NO se cierra al pulsar el fondo: evita perder líneas sin querer (usa ×, Cancelar o Esc).

  buildAlbEditor(bodyEl, alb, {
    onClose: close,
    onError: (msg) => decirEnLaHoja(errEl, msg),
  }, ctx);
  // Foco al primer campo (Concepto) para teclear directo; si no hay, al botón de cerrar.
  (bodyEl.querySelector('.input') || closeBtn).focus();
}


// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-386 · LA HOJA DE FACTURAR PARCIAL, FUERA DE LA VISTA DEL TRABAJO
//
// Movida con GO explícito del fundador, que corrigió la regla al darlo: la 38 se mide POR
// FICHERO Y POR LADO, no por el nombre de la función. El camino de emisión vive en el SERVIDOR
// (la ruta, `emitInvoice`, `applyVeriFactu`, el sellado). Esto es `public/dashboard/js/`
// haciendo un `apiRequest`: un CLIENTE del camino de emisión, no el camino.
//
// ⚠️ MUDANZA: cuerpo byte-idéntico y la línea del `apiRequest` sin tocar ni un carácter.
// ═══════════════════════════════════════════════════════════════════════════════════════════

function openFacturarParcialSheet(alb, ctx) {
  // SCRUM-386 · lo que antes venía del ámbito de `renderJobDetailView`. Desestructurado con
  // los MISMOS nombres: el cuerpo de abajo no cambia ni un carácter, y eso se comprueba
  // comparando textos, no leyendo el diff.
  const { refresh, setStatus } = ctx;
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  // APROBADO · SCRUM-1215 comentario 18283 (6-oct-2026): la hoja se llama como el botón que la
  // abre (`ROTULOS_ALBARAN.btnFacturar`, c.17496). Antes decía «parte» (una porción) en la misma
  // ficha que tiene la entrada al «Parte de trabajo» (el documento).
  overlay.setAttribute('aria-label', `Facturar lo entregado del albarán ${alb.numero}`);
  const modal = document.createElement('div');
  modal.className = 'modal';
  // SCRUM-446: la cabecera sale del constructor compartido.
  const header = cabeceraModal({ titulo: `Facturar lo entregado · ${alb.numero}` }); // APROBADO · SCRUM-1215 comentario 18283
  const closeBtn = header.querySelector('.modal-close');

  const err = document.createElement('div');
  err.className = 'alert error';
  err.style.display = 'none';

  const body = document.createElement('div');
  body.className = 'modal-body';
  const inputs = [];
  (alb.pendientes || []).forEach((p) => {
    if (p.pendiente <= 0) return; // lo ya cobrado no se vuelve a ofrecer
    const fila = document.createElement('div');
    fila.style.cssText = 'display:flex;gap:10px;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border)';
    const izq = document.createElement('div');
    izq.style.cssText = 'min-width:0;flex:1';
    izq.innerHTML =
      `<div class="trabf-entregado-concepto">${esc(p.concepto || 'Sin concepto')}</div>` +
      `<div class="trabf-entregado-cuenta">Servido ${p.servida}${p.unidad ? ' ' + esc(p.unidad) : ''}` +
      (p.facturada > 0 ? ` · ya facturado ${p.facturada}` : '') +
      ` · queda <strong>${p.pendiente}</strong></div>`;
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.min = '0';
    inp.max = String(p.pendiente);
    inp.step = '0.001';
    inp.value = String(p.pendiente); // por defecto, lo que queda
    inp.style.cssText = 'width:110px;min-height:44px'; // target al pulgar (AB6)
    inp.setAttribute('aria-label', `Cantidad a facturar de ${p.concepto || 'la línea'}`);
    inputs.push({ index: p.index, input: inp, max: p.pendiente });
    fila.append(izq, inp);
    body.appendChild(fila);
  });

  const footer = document.createElement('div');
  footer.className = 'modal-footer';
  const cancelar = document.createElement('button');
  cancelar.className = 'btn-secondary';
  cancelar.type = 'button';
  cancelar.textContent = 'Cancelar';
  const emitir = document.createElement('button');
  emitir.className = 'btn-primary';
  emitir.type = 'button';
  emitir.textContent = 'Emitir factura';
  footer.append(cancelar, emitir);

  const cerrar = () => overlay.remove();
  closeBtn.addEventListener('click', cerrar);
  cancelar.addEventListener('click', cerrar);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) cerrar(); });

  // SCRUM-271: el aviso de «se cae alguna línea» necesita recordar si ya se dio, porque la
  // segunda pulsación es la que confirma. Cualquier cambio en un campo lo vuelve a armar, para
  // que una confirmación no se herede de una situación distinta de la que se está mirando.
  let avisadoDeLineasSinCantidad = false;
  for (const { input } of inputs) {
    input.addEventListener('input', () => { avisadoDeLineasSinCantidad = false; });
  }

  // ── SCRUM-292 (A1) · LA REVISIÓN ANTES DE EMITIR ──────────────────────────────────────
  //
  // Una factura sin NIF del cliente se emite, se envía y se cobra — y queda FUERA del registro.
  // En pantalla es idéntica a una registrada, así que el profesional no se entera. Esta puerta
  // ELIMINA el caso en vez de avisar de él: con NIF, la derivación tiene lo que necesita.
  //
  // ⚠️ NO TOCA EL CAMINO DE EMISIÓN (regla 38). Vive ANTES: quien decide el tipo de factura sigue
  // siendo `registro.builder.ts`, sin una línea cambiada. Aquí solo se pide el dato que falta.
  //
  // ⚠️ CON NIF NO PASA NADA: ni pregunta, ni fricción, ni un clic más. Tiene control positivo.
  //
  // ⚠️ EL CLIENTE ENTRA POR `ctx`, EN SU PROPIA LÍNEA. SCRUM-386 sacó esta hoja del ámbito de la
  // vista, y su guard comprueba dos cosas: que no capture nada de `renderJobDetailView` —por eso
  // aquí no se puede tocar `job`— y que la desestructuración siga siendo
  // `const { refresh, setStatus } = ctx;` LITERAL. Añadir `customer` a esa línea la rompería.
  //
  // ⚠️ REGLA 26 · ni una palabra sobre el registro, VeriFactu, la AEAT o el calendario: esa
  // pregunta se responde SOLO con el guion H2. Procedencia: SCRUM-292.
  //
  // 17-ago-2026: los cinco textos de este bloque están APROBADOS y `MARCA_A1` se BORRA. La regla 26
  // sigue exactamente igual de viva: ninguno de ellos nombra el registro, VeriFactu, la AEAT ni el
  // calendario — hablan del NIF del cliente y de si falta algo para emitir, y de nada más.
  //
  // ⚠️ Y la línea de estado ya NO pinta lo mismo en sus dos ramas: ése era el defecto. Conforme y
  // no conforme dicen cosas distintas, que es para lo que existe la caja.
  const clienteA1 = (ctx && ctx.customer) || {};
  const revisionInicial = revisionPreEmision(clienteA1);

  const cajaRevision = document.createElement('div');
  cajaRevision.className = 'preemision';
  cajaRevision.dataset.estado = revisionInicial.estado;
  {
    // LO QUE VA A SALIR, antes de que sea irreversible (regla 29: emitida no se toca).
    //
    // ⚠️ LAS DOS RAMAS LLEVAN MARCADOR, no solo una. Un rótulo que depende de una condición es
    // justo donde un guard de literales se queda ciego: al pasar el valor a una expresión deja de
    // ver el texto y pasa en verde sin comprobar nada. Procedencia: SCRUM-292.
    const linea = document.createElement('p');
    linea.className = 'preemision__linea';
    linea.textContent = revisionInicial.decidible ? 'Todo listo para emitir.' : 'Revisa lo que falta antes de emitir.';
    cajaRevision.appendChild(linea);

    if (revisionInicial.faltaNif) {
      const lbl = document.createElement('label');
      lbl.className = 'preemision__label';
      lbl.setAttribute('for', 'preemision-nif');
      lbl.textContent = 'NIF del cliente (se guardará en su ficha)'; // procedencia: SCRUM-292
      const inp = document.createElement('input');
      inp.id = 'preemision-nif';
      inp.className = 'input';
      inp.maxLength = 20; // el mismo tope que ya valida el backend
      cajaRevision.append(lbl, inp);
    }
  }
  body.appendChild(cajaRevision);

  // SCRUM-1762ao · un envío cada vez. Se apaga ANTES de guardar el NIF, que también es una petición, y se suelta en cada salida.
  tragarElRepetidoDelEnvio(); // el que abre esta hoja
  const clave = 'facturar-albaran:' + alb.id;
  const rotuloEmitir = emitir.textContent;
  const soltarEmitir = () => { emitir.disabled = false; emitir.textContent = rotuloEmitir; };
  seguirEnMarcha(clave, emitir, 'Emitiendo…', cerrar); // la hoja se cerró y se ha vuelto a abrir

  emitir.addEventListener('click', async () => {
    if (emitir.disabled) return;
    tragarElRepetidoDelEnvio();
    const todas = inputs.map((i) => ({ index: i.index, cantidad: Number(i.input.value) }));
    const lineas = todas.filter((l) => l.cantidad > 0);

    // ── LA PUERTA ─────────────────────────────────────────────────────────────────────
    // Sin NIF no se emite por este camino sin que el profesional haya visto la pregunta. Si lo
    // rellena, se guarda en `Customer.taxId` por la ruta que YA existe. Si lo deja vacío, se
    // para: no se emite a medias.
    if (revisionInicial.faltaNif) {
      const campo = document.getElementById('preemision-nif');
      const nif = String((campo && campo.value) || '').trim();
      if (!nif) {
        err.textContent = 'Escribe el NIF del cliente. Sin él no se puede emitir la factura.'; // procedencia: SCRUM-292
        err.style.display = 'block';
        return;
      }
      emitir.disabled = true;
      try {
        await apiRequest(`/admin/customers/${clienteA1.id}`, {
          method: 'PATCH', body: JSON.stringify({ taxId: nif }),
        });
        clienteA1.taxId = nif; // en memoria, para que la revisión deje de disparar
        revisionInicial.faltaNif = false;
      } catch {
        err.textContent = 'No hemos podido guardar el NIF en la ficha del cliente. Inténtalo otra vez.'; // procedencia: SCRUM-292
        err.style.display = 'block';
        soltarEmitir();
        return;
      }
      if (!overlay.parentNode) return; // la han cerrado mientras se guardaba: eso es cancelar
    }

    if (lineas.length === 0) {
      err.textContent = 'Indica qué cantidad quieres facturar de al menos una línea.';
      err.style.display = 'block';
      soltarEmitir();
      return;
    }
    // SCRUM-271: antes solo avisaba si se caían TODAS. Con tres líneas y una sin cantidad se
    // emitía la factura con dos, EN SILENCIO — el pro pedía facturar tres y no se enteraba de
    // haber perdido una. No corrompe un valor: OMITE una línea, y eso en facturación es peor.
    //
    // AVISA Y NO BLOQUEA, a propósito: facturar solo parte de las líneas es un uso legítimo —
    // para eso existe esta pantalla—, así que impedirlo rompería el flujo. La segunda pulsación
    // confirma, que es lo que convierte «no se enteró» en «lo decidió».
    if (lineas.length < todas.length && !avisadoDeLineasSinCantidad) {
      err.textContent = 'Revisa las líneas sin cantidad: no se facturarán.';
      err.style.display = 'block';
      avisadoDeLineasSinCantidad = true;
      soltarEmitir();
      return;
    }
    emitir.disabled = true;
    emitir.textContent = 'Emitiendo…';
    const fin = ponerEnMarcha(clave);
    try {
      const d = await apiRequest(`/admin/albaranes/${alb.id}/facturar-parcial`, {
        method: 'POST', body: JSON.stringify({ lineas }),
      });
      fin(true);
      cerrar();
      // El sellado que falla NO se calla (mismo criterio que la consolidación).
      showToast(d && d.veriFactu === false ? '⚠️ Factura emitida, revisa su registro' : '✓ Factura emitida.');
      if (d && d.message) setStatus('error', d.message);
      refresh();
    } catch (e) {
      fin(false);
      err.textContent = mensajeParaPersona(e, 'No se pudo emitir la factura.');
      err.style.display = 'block';
      avisarSiNoSeVe(err); // SCRUM-1762az · la hoja se cerró
      soltarEmitir();
    }
  });

  modal.append(header, err, body, footer);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
}

window.renderJobDetailView = renderJobDetailView;
window.abrirTrabajoEnPestana = abrirTrabajoEnPestana; // SCRUM-1994
// SCRUM-1994 · la lista de gastos de un Trabajo, para el resumen del parte. Vive AQUÍ y no en el parte: la
// API de Trabajos se habla desde las superficies de Trabajo (guard estructural de SCRUM-366).
window.pedirGastosDelTrabajo = (jobId, pedir) => (pedir || apiRequest)(`/admin/jobs/${encodeURIComponent(jobId)}/gastos`);

// ── SCRUM-427 · NOTAS INTERNAS en el detalle del Trabajo ──────────────────────────────────────
//
// ⚠️ NO SE CREA NINGÚN ALMACENAMIENTO, y medirlo antes fue lo que evitó construir uno de más.
// `Job.notes` ya existía y estaba enchufado de punta a punta MENOS la pantalla: se persiste, la
// API lo devuelve (`jobs.routes.ts:250`), se escribe por `PATCH` con tope de 2.000 y gate POR CAMPO
// (SCRUM-120, que se lo da al operario a propósito), y hasta viaja al calendario dentro del
// `DESCRIPTION:` del `.ics`. Lo único que faltaba era poder verlo y escribirlo desde aquí.
//
// Y ya había un editor: en la LISTA de trabajos (`jobsView.js`). O sea que el defecto real no era
// «no existen las notas», era que **la nota que escribes desde la lista es invisible desde la
// pantalla donde trabajas** — y quien abre el detalle no tiene forma de saber que existe.
//
// ⚠️ `Quote.internalNotes` es OTRA COSA y no se toca: son las notas del PRESUPUESTO, tienen su
// propia sección en Presupuestos y su indicador en esa lista. Dos trabajos del mismo presupuesto
// compartirían esa nota; la del trabajo es del trabajo.
//
// MICROCOPY: el rótulo y la píldora se reutilizaron LITERAL de la sección que ya existe en
// Presupuestos (`quotesDetailView.js`), no inventados — y siguen siendo esos mismos textos, ahora
// como la línea «Notas internas» y su valor «Solo tú las ves» dentro de «El trabajo» (SCRUM-917g).
// El marcador del campo SÍ cambió: «Lo que necesites recordar de este trabajo.», firmado en el
// com. 15881 de SCRUM-917, dice de qué trabajo son las notas; el del Presupuesto no lo dice porque
// allí son las del presupuesto.
function pintarNotasInternas(body, job) {
  const sec = document.createElement('div');
  sec.className = 'detail-section';
  sec.dataset.seccion = 'notas';

  // SCRUM-917g (F): el rótulo «Notas internas» y la píldora «Solo tú las ves» ya no van aquí: los dice
  // la línea de «El trabajo» (rótulo a la izquierda, «Solo tú las ves» como su valor a la derecha).
  // El campo se nombra con el rótulo de su línea (`aria-labelledby`) y no con una copia del texto.
  const ta = document.createElement('textarea');
  ta.id = 'job-notas-internas';
  ta.value = job.notes || '';
  ta.rows = 3;
  ta.setAttribute('aria-labelledby', 'job-plega-rotulo-notas');
  // El marcador FIRMADO en el com. 15881 (antes: «Anota detalles del trabajo, acuerdos verbales,
  // recordatorios…», el mismo que la sección de notas del Presupuesto).
  ta.placeholder = TEXTOS_EL_TRABAJO.marcadorNotas;
  ta.style.cssText = 'width:100%;resize:vertical;font:inherit;font-size:14px;padding:10px 12px;'
    + 'border:1px solid var(--neutral-200);border-radius:var(--r-md);color:var(--body);background:var(--surface)';
  sec.appendChild(ta);

  // Guardar al perder el foco, igual que en la lista: dos superficies que guardan el mismo campo
  // de dos maneras distintas acabarían enseñando cosas distintas del mismo trabajo.
  //
  // ⚠️ Y solo si CAMBIÓ. Sin esa comparación, abrir el detalle y cerrarlo mandaría un PATCH por
  // cada visita — escrituras que nadie pidió sobre un campo que otra pantalla también toca.
  ta.addEventListener('blur', () => {
    if ((job.notes || '') === ta.value) delete ta.dataset.sinGuardar; // SCRUM-1762bp · como en los otros campos
    if ((job.notes || '') === ta.value) return;
    const mandadas = ta.value; // SCRUM-1762bp · se puede seguir escribiendo mientras se guardan: lo de después también se guarda al salir
    guardandoElCampo(apiRequest(`/admin/jobs/${job.id}`, { method: 'PATCH', body: JSON.stringify({ notes: ta.value }) }))
      .then(() => { ta.removeAttribute('data-sin-guardar'); job.notes = mandadas; showToast('✓ Notas guardadas'); })
      // SCRUM-1762bl · lo escrito se queda en el campo: un repintado que esperara se lo llevaría.
      .catch(() => { ta.setAttribute('data-sin-guardar', ''); showToast('No se pudieron guardar las notas', 'error'); });
  });

  body.appendChild(sec);
}
