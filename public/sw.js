// Service Worker — YaQu PWA
// SCRUM-45 (B): estáticos en NETWORK-FIRST — red primero (y refresco de la caché runtime);
// sin red, fallback a la caché = offline se conserva. Antes era cache-first sin revalidación
// y congelaba el dashboard tras cada deploy (bumps manuales v2/v3). El precache del SHELL
// queda SOLO como fallback offline de la primera visita.
// v5 (SCRUM-2176b): cambia la CLAVE con la que se guarda, y al activarse se borran las copias de la v4, que son las
// que salían viejas. No hace falta subirlo por deploy: manda la red.
const CACHE_NAME = 'yaqu-v5';

// Shell de la app. Tiene que llevar TODOS los `<script src>` de dashboard/index.html — y desde
// SCRUM-274 eso ya no es una afirmación en un comentario: lo comprueba
// `tests/scrum274-shell-alineado.test.mjs`, en los DOS sentidos.
//
// La afirmación llevaba tiempo siendo falsa: al medirla, el HTML cargaba 31 scripts y aquí había
// 28. Faltaban `semaforoFiscal.js`, `quoteMargen.js` y `exportView.js` — o sea que la primera
// visita SIN COBERTURA ya se quedaba sin esas tres pantallas, y nada lo decía.
//
// ⚠️ El modo de fallo del otro sentido es peor: `cache.addAll` es ATÓMICO. Una sola ruta que ya
// no exista hace que RECHACE ENTERA — el precache no se queda a medias, se queda en NADA y el
// `install` falla. Por eso el guard mira también SHELL → HTML.
//
// 🔴 SCRUM-670 · ESTA LISTA ES DE POBLACIÓN, NO DE ORDEN, y aquí decía lo contrario. El
// comentario de abajo pedía añadir los scripts «en el mismo orden que el HTML», y **eso ya era
// falso cuando se midió** (2-sep-2026, sobre `main` = c438ffa1): las dos listas coinciden en los
// **71** nombres —cero faltan, cero sobran, cero duplicados— y **difieren en 9 posiciones**; la
// primera es la 34, `albaranActionsRegistry.js` en el índice donde aquí hay `invoiceDetailView.js`.
//
// Y da igual, que es lo que hay que saber: **el precache DESCARGA, no ejecuta**. El orden de
// ejecución lo fijan las dependencias declaradas del índice (`filtroClientes.js` antes de
// `customersView.js`, `tiposDeIva.js` antes de `quotesView.js`, `margenCatalogo.js` y
// `switchTipoArticulo.js` antes de `productsView.js`), y ahí sí importa. Quien añada uno aquí
// puede ponerlo donde quiera: lo que no puede es olvidarse, y de eso ya avisa el guard.
//
// Se corrige porque una frase falsa en un comentario se lee como una medición. (El «71» de arriba
// es un DERIVADO: si alguien lo relee, que lo vuelva a contar en vez de creérselo.)
const SHELL = [
  '/dashboard/',
  '/tokens.css',
  '/dashboard/css/styles.css',
  '/dashboard/js/api.js',
  '/dashboard/js/selectorMetodoCobro.js',
  '/dashboard/js/contacto.js',
  '/dashboard/js/modalHeader.js', // SCRUM-446
  '/dashboard/js/ventanaYAtras.js', // SCRUM-1762bm
  '/dashboard/js/vueltaAlSitio.js', // SCRUM-1762bx
  '/dashboard/js/confirmarEnvio.js', // SCRUM-1907b (S2): confirmación de envío con destinatario
  '/dashboard/js/switchFormaJuridica.js', // SCRUM-574
  '/dashboard/js/filtroClientes.js', // SCRUM-581
  '/dashboard/js/clienteVolverALlamar.js', // SCRUM-1056 (CRM-15)
  '/dashboard/js/etiquetasDelDocumento.js', // SCRUM-595 (DOC-05)
  '/dashboard/js/jobNextAction.js',
  '/dashboard/js/jobAgendar.js', // SCRUM-823: agendar, compartido por la lista y el detalle
  '/dashboard/js/semaforoFiscal.js',
  '/dashboard/js/homeView.js',
  '/dashboard/js/plantillaConOpciones.js', // SCRUM-1545d
  '/dashboard/js/onboardingView.js',
  '/dashboard/js/plansView.js',
  '/dashboard/js/nifEspanol.js', // SCRUM-575
  '/dashboard/js/prefijosPais.js', // SCRUM-578
  '/dashboard/js/borradoEnBloque.js', // SCRUM-1941: customersView.js lee sus textos al pintar
  '/dashboard/js/customersView.js',
  '/dashboard/js/quotesTabs.js', // SCRUM-432
  '/dashboard/js/atajoNuevo.js',
  '/dashboard/js/quotesListView.js',
  '/dashboard/js/quoteMargen.js',
  '/dashboard/js/quoteSuplido.js',
  '/dashboard/js/quoteApartados.js',
  '/dashboard/js/quoteDescuentos.js',
  '/dashboard/js/quoteCaducidad.js', // SCRUM-633
  '/dashboard/js/descuentoPorDefecto.js', // SCRUM-587 (CONT-14)
  '/dashboard/js/formaDePagoPorDefecto.js', // SCRUM-586 (CONT-13)
  '/dashboard/js/formasDePagoDisponibles.js', // SCRUM-2025
  '/dashboard/js/quoteDireccionObra.js', // SCRUM-602 (DOC-12)
  '/dashboard/js/sitiosGuardados.js', // SCRUM-1144
  '/dashboard/js/quoteRevisiones.js',
  '/dashboard/js/quoteAtajosVencimiento.js',
  '/dashboard/js/tiposDeIva.js', // SCRUM-611 (DOC-16)
  '/dashboard/js/textoDelDocumento.js', // SCRUM-593 (DOC-03)
  '/dashboard/js/cuerpoDelDocumentoSuelto.js', // SCRUM-600 (DOC-10)
  '/dashboard/js/buscadorDeClientes.js', // SCRUM-713
  '/dashboard/js/clienteContado.js', // SCRUM-1769c
  '/dashboard/js/quotesView.js',
  '/dashboard/js/quotesDetailView.js',
  '/dashboard/js/switchTipoArticulo.js', // SCRUM-609 (CAT-01)
  '/dashboard/js/economiaVisible.js', // SCRUM-597 (DOC-07): quién ve coste y margen
  '/dashboard/js/documentoAsignados.js', // SCRUM-597 (DOC-07): quién lleva el documento
  '/dashboard/js/margenCatalogo.js', // SCRUM-609
  '/dashboard/js/productsView.js',
  '/dashboard/js/providersView.js',
  '/dashboard/js/tipoDestinatarioPendiente.js', // SCRUM-615
  // SCRUM-776: la fuente única de cómo se llama el documento; la leen al pintar `invoicesView` y
  // `quotesView`, y en el índice va por delante de las dos (SCRUM-867).
  '/dashboard/js/rotulosDelDocumento.js',
  '/dashboard/js/gastosDelTrabajo.js', // SCRUM-1898b: alta corta y lista de la ficha
  '/dashboard/js/gastosEnElEditor.js', // SCRUM-1898b (c): panel del editor
  '/dashboard/js/presupuestoDelTrabajo.js', // SCRUM-1980: elegir partes y gastos del trabajo
  '/dashboard/js/invoicesView.js',
  '/dashboard/js/cobrosView.js', // SCRUM-285 (B4)
  // SCRUM-867: aquí estaba `/dashboard/js/nuevaFacturaModal.js` (SCRUM-289 A0.3). Salió con el
  // fichero, y tenía que salir a la vez: `addAll` es ATÓMICO y una ruta que ya no resuelve tumba
  // el precache ENTERO, dejando sin cobertura la primera visita (SCRUM-274).
  // SCRUM-302 (C2): la LEY del patrón va antes que los registros que la consumen — el mismo
  // orden que en el shell HTML, porque el registro lee sus globales al cargarse.
  '/dashboard/js/patronDetalleAcciones.js',
  '/dashboard/js/invoiceActionsRegistry.js',
  '/dashboard/js/quoteActionsRegistry.js',
  '/dashboard/js/avisoDocumentoSinEnviar.js', // SCRUM-885
  '/dashboard/js/invoiceDetailView.js',
  '/dashboard/js/jobActionsRegistry.js', // SCRUM-316 (G1)
  '/dashboard/js/jobDocsReparto.js', // SCRUM-319 (G4)
  '/dashboard/js/jobCobroHuecos.js', // SCRUM-320 (G5)
  '/dashboard/js/facturaPreEmision.js', // SCRUM-292 (A1)
  '/dashboard/js/jobRailBlocks.js', // SCRUM-318 (G3)
  '/dashboard/js/jobAsignados.js', // SCRUM-650 (T1): quien EJECUTA el trabajo
  '/dashboard/js/jobTrabajoPlegable.js', // SCRUM-917g (F): «El trabajo» plegable
  '/dashboard/js/jobHistorial.js', // SCRUM-2046: la pestaña «Historial» de la ficha
  '/dashboard/js/pasarTrabajo.js', // SCRUM-2008: «Pasar a otro técnico», en la lista y en la ficha
  '/dashboard/js/albaranActionsRegistry.js', // SCRUM-302 (C2)
  '/dashboard/js/albaranAccion.js', // SCRUM-831: el siguiente paso de un albarán, compartido
  '/dashboard/js/invoiceAccion.js', // SCRUM-845: qué se puede hacer con una factura, compartido
  '/dashboard/js/albaranDetailView.js',
  '/dashboard/js/albaranDesdePresupuestoModal.js', // SCRUM-606 (ALB-01)
  '/dashboard/js/albaranesView.js', // SCRUM-301 (C1)
  '/dashboard/js/expensesView.js',
  '/dashboard/js/settingsSubmenus.js', // SCRUM-284
  '/dashboard/js/puertaSerie.js',
  '/dashboard/js/settingsView.js',
  '/dashboard/js/exportView.js',
  '/dashboard/js/libroRegistroView.js',
  '/dashboard/js/facturasRecibidasView.js', // SCRUM-1040 (CON-04)
  '/dashboard/js/teamView.js',
  '/dashboard/js/jobsCierreTrabajo.js', // SCRUM-344
  '/dashboard/js/terminadoSinCobrar.js',
  '/dashboard/js/jobNuevoModal.js',
  '/dashboard/js/jobsView.js',
  '/dashboard/js/signaturePad.js',
  '/dashboard/js/jobDetailView.js',
  '/dashboard/js/voiceInput.js',
  '/dashboard/js/aiQuoteAssistant.js',
  '/dashboard/js/paidViaEtiquetas.js',
  '/dashboard/js/borradorRetenciones.js',
  '/dashboard/js/reportsView.js',
  '/dashboard/js/templatesView.js',
  '/dashboard/js/quoteRequestsView.js',
  '/dashboard/js/customerDetailView.js',
  '/dashboard/js/globalSearch.js',
  '/dashboard/js/distintivoIA.js', // S2 · SCRUM-1927
  '/dashboard/js/importadorVistaPrevia.js', // S2 · SCRUM-1905b
  '/dashboard/js/importadorCatalogo.js', // S2 · SCRUM-2050
  '/dashboard/js/tutorial.js',
  '/dashboard/js/almacenLocal.js',
  '/dashboard/js/estadoFirma.js',
  '/dashboard/js/colaDeFirmas.js',
  // SCRUM-652 (T3 fase C) · la pantalla del parte se precachea POR LA MISMA RAZON que las
  // otras piezas de firma: se firma en obra, y en obra puede no haber cobertura. Un fichero
  // que hay que ir a buscar a la red no esta cuando hace falta.
  '/dashboard/js/parteDetailView.js',
  '/dashboard/js/parteOficinaView.js',
  '/dashboard/js/filtroDesplegable.js', // SCRUM-2198
  '/dashboard/js/traerInstalaciones.js', // SCRUM-2198q
  '/dashboard/js/revisionDeFuera.js', // SCRUM-2198ao
  '/dashboard/js/cuotasPorFacturar.js', // SCRUM-2198ar
  '/dashboard/js/listaPorBloques.js', // SCRUM-2198au
  '/dashboard/js/traerLista.js', // SCRUM-2198ax
  '/dashboard/js/mantenimientosView.js', // SCRUM-2198
  '/dashboard/js/parteTecnicos.js', // SCRUM-2146 · «Técnicos» del parte, elegidos del equipo
  '/dashboard/js/parteVisita.js', // SCRUM-1697 · «Visita n de m» de la cabecera del parte
  '/dashboard/js/parteLista.js', // SCRUM-2198 · la lista de comprobación del parte
  '/dashboard/js/parteFotos.js', // SCRUM-1938 · fotos del parte y pestaña Fotos del trabajo
  '/dashboard/js/resistenciaAlmacen.js',
  // SCRUM-918 · lo usa `app.js` justo cuando NO hay red: si hubiera que ir a buscarlo, no estaría.
  '/dashboard/js/arranqueSinCobertura.js',
  '/dashboard/js/app.js',
  '/dashboard/js/registroServiceWorker.js', // SCRUM-1637f · lo que iba en línea al final de index.html
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// ── SCRUM-2176b · QUÉ SE GUARDA, CON QUÉ CLAVE Y CUÁNDO SE SIRVE ─────────────────────────────
//
// SÓLO los ficheros del panel: una lista de lo que SÍ, no de lo que no. Una ruta de datos nueva queda fuera sin que
// nadie se acuerde de excluirla (antes `/cliente/…`, `/pay/…` o `/albaran/…` se guardaban y salían sin red).
const DEL_PANEL = ['/dashboard/', '/fonts/', '/icons/', '/tokens.css', '/manifest.json'];
function esDelPanel(url) {
  return url.origin === self.location.origin &&
    DEL_PANEL.some((r) => (r.endsWith('/') ? url.pathname.startsWith(r) : url.pathname === r));
}

// UNA copia por fichero: la clave es la ruta SIN la query, la misma con la que el SHELL precachea. El HTML pide
// `api.js?v=<huella>`; con la query en la clave se acumulaba una copia por despliegue y sin red salía la PRIMERA, la
// del día de la instalación (SCRUM-2176 c.24510). Así cada versión pisa a la anterior y la que queda es la última.
function claveDeLaCopia(url) {
  return url.origin + url.pathname;
}
function copiaGuardada(url) {
  return caches.open(CACHE_NAME).then((cache) => cache.match(claveDeLaCopia(url)));
}

// Lo que contesta el proxy mientras YaQu se despliega: el fichero no ha cambiado, es que no hay quien lo dé. Un 4xx o un
// 500 NO están aquí: son respuestas de verdad (sesión caducada, no existe, fallo nuestro) y llegan como son.
const SERVIDOR_CAIDO = [502, 503, 504];

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // API, páginas del cliente final y señales de versión: directo a red, sin copia (el poll de /version DEBE ver el deploy).
  // `/admin/` va además por su nombre: aunque alguien ensanche la lista, los datos del panel no se guardan (SCRUM-622).
  if (url.pathname.startsWith('/admin/') || event.request.method !== 'GET' || !esDelPanel(url)) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Ficheros del panel: NETWORK-FIRST. La respuesta buena refresca la copia; si no hay red, o el servidor está caído,
  // sale la última copia. Sin copia, lo que haya contestado el servidor, tal cual.
  event.respondWith(
    fetch(event.request).then(
      (resp) => {
        if (SERVIDOR_CAIDO.includes(resp.status)) return copiaGuardada(url).then((copia) => copia || resp, () => resp);
        if (resp.ok) {
          const copia = resp.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(claveDeLaCopia(url), copia)).catch(() => {}));
        }
        return resp;
      },
      () => copiaGuardada(url).then((copia) => copia || Response.error()),
    ),
  );
});
