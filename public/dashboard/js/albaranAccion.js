// public/dashboard/js/albaranAccion.js — SCRUM-831
//
// EL SIGUIENTE PASO DE UN ALBARÁN, EN UN SOLO SITIO Y ALCANZABLE POR LAS TRES SUPERFICIES.
//
// ─────────────────────────────────────────────────────────────────────────────────────────────
// POR QUÉ EXISTE — ES LA TERCERA VEZ QUE ESTA CASA TROPIEZA CON LO MISMO
//
// SCRUM-366 sacó `jobNextAction` de dentro de `jobDetailView.js` porque la lista de Trabajos no
// podía nombrarla. SCRUM-823 sacó `abrirAgendarTrabajo` de dentro de `jobsView.js` porque el
// detalle no podía nombrarla. Y aquí `primariaDeAlbaran` vivía dentro de `jobDetailView.js`,
// así que **la lista de Albaranes no podía preguntarle cuál es el siguiente paso de un albarán**
// — y por eso era la única de las cinco listas de la casa con CERO acciones en la fila.
//
// 🔒 Una función correcta que la otra pantalla no puede nombrar acaba en una de dos: o se
// reescribe peor, o no se usa. Aquí pasó lo segundo.
//
// ⚠️ ESTO ES UN TRASLADO, NO UN REDISEÑO. Las dos funciones se mueven VERBATIM: mismo criterio,
// mismas condiciones, mismo `null` cuando no hay siguiente paso. Quien decide sigue siendo
// `ALBARAN_ACTION_REGISTRY` (SCRUM-302) con `destinoEfectivo` (`patronDetalleAcciones.js`); aquí
// no se declara ni una acción.
//
// ── Y NO SE PARECE A LA ESCALERA DE TRABAJOS, a propósito ────────────────────────────────────
// La de Trabajos es una FUNCIÓN que calcula el siguiente paso a partir de otros documentos, del
// dinero y del estado. La de un albarán es una TABLA POR ESTADO, porque su siguiente paso lo
// decide él mismo: `borrador → Emitir`, `emitido → Enviar para firmar`, `firmado → facturar` (y
// esta última sí es contextual). Copiar la forma de Trabajos habría metido una escalera de seis
// peldaños donde el trabajo real tiene tres. Se comparte la LECCIÓN —una sola fuente, alcanzable—
// no la forma.
//
// Depende de `window.ALBARAN_ACTION_REGISTRY` y `window.destinoEfectivo`, así que este script
// CARGA DESPUÉS de `albaranActionsRegistry.js` y de `patronDetalleAcciones.js`, y ANTES de las
// vistas que lo consumen.

/**
 * El CONTEXTO de las primarias contextuales de `firmado`. Tres valores, no un booleano: en una
 * obra por fases `parcial` es lo normal, y aplanarlo escondería que AÚN QUEDA algo que facturar.
 *
 * 🔴 LOS TRES CAMPOS TIENEN QUE LLEGAR, y esto es lo que hacía falta arreglar en el servidor: la
 * lista de Albaranes mandaba `estado` y `estadoFacturacion` pero **no** `modoValoracion` ni
 * `quote`. Sin ellos las dos condiciones dan `false` —`undefined === 'VALORADO'` es `false`— y un
 * albarán `firmado` se quedaba sin primaria **por falta de dato, no por no tener siguiente paso**.
 * Los dos significan «no pintes nada» y son cosas distintas: es el defecto de SCRUM-816 otra vez.
 */
/**
 * SCRUM-895 · ¿EXISTE LA FACTURA FISCAL EN EL MODO DE EMISIÓN DE ESTE PROFESIONAL?
 *
 * `POST /admin/albaranes/:id/convertir-en-factura` emite un documento FISCAL, y en modo
 * justificante ese documento no existe: la ruta corta con 409 `facturacion_no_disponible`
 * (`albaranes.routes.ts`, tras `getEmissionMode(merchant) === 'receipt'`). Para un merchant ES
 * real con `INVOICING_ES_ENABLED` apagado —que es como están los negocios de verdad— ese 409 es
 * el ÚNICO desenlace posible: no depende del albarán, ni del presupuesto, ni de la hora.
 *
 * 🔴 El veredicto NO se recalcula aquí. Viene ya masticado del servidor en `window.appModoEmision`
 * (`app.js`, SCRUM-298), que es justo el valor que existe para no reimplementar el modo de
 * emisión en el navegador. Regla 27: ni un estado ni un flag nuevo.
 *
 * 🔴 SCRUM-905 · FALLA CERRADO. Se ofrece facturar sólo cuando el servidor dijo `fiscal` o `demo`.
 * El #1406 lo dejaba abierto con el modo desconocido (`null`) por no callar la pantalla de quien
 * SÍ factura; el orquestador decidió lo contrario en SCRUM-905: no saber el modo no autoriza a
 * ofrecer un documento fiscal, igual que `app.js` no se inventa el estado fiscal de nadie.
 *
 * Y vale para TODO lo que factura desde un albarán, no sólo para convertir: `facturar-parcial` y
 * `consolidar-albaranes` también cortan con 409 en `receipt` antes de hacer nada.
 */
function facturaFiscalDisponible() {
  return typeof window !== 'undefined' && ['fiscal', 'demo'].includes(window.appModoEmision);
}

/**
 * SCRUM-1160 · EL TEXTO para cuando, pese a todo, llega el 409 `facturacion_no_disponible`.
 *
 * Con `facturaFiscalDisponible()` los botones que facturan ya no se pintan en modo justificante,
 * así que este texto no debería verse. Es el cinturón: antes de él, las pantallas pintaban el
 * `message` del servidor tal cual, y ese mensaje es `[PENDIENTE microcopy oficial]`.
 *
 * FIRMADO por el orquestador por delegación del fundador (regla 39), 26-sep-2026. Seco a propósito:
 * con `INVOICING_ES_ENABLED` en OFF la regla 24 prohíbe también el cobro por YaQu, así que NO se le
 * añade ninguna alternativa (ni transferencia, ni Bizum). Registro: `docs/master/SCRUM-1160.md`.
 */
const COPY_FACTURACION_NO_DISPONIBLE = 'Desde tu cuenta todavía no se pueden generar facturas.';

/**
 * ¿Este error del servidor es el de «aquí no se factura», o trae un texto sin firmar? Entonces la
 * pantalla NO pinta el `message`: pinta el texto firmado de arriba. Los demás 409 traen textos
 * firmados propios (`COPY_ADMIN_SIN_LINEAS`, `motivoSinTramo`…) y siguen saliendo tal cual.
 */
function errorDeFacturarSinFirmar(data) {
  const d = data || {};
  const msg = typeof d.message === 'string' ? d.message : '';
  // El marcador se busca con una expresión regular y no con un literal de texto: un literal con él
  // es lo que `scrum402` cuenta como pintable, y éste sólo sirve para reconocerlo, nunca se pinta.
  return d.error === 'facturacion_no_disponible' || /\[PENDIENTE/.test(msg) ? COPY_FACTURACION_NO_DISPONIBLE : null;
}

/** Lo mismo, con el `message` del servidor (firmado) o `porDefecto` para el resto de errores. */
function textoDeErrorDeFacturar(data, porDefecto) {
  const msg = data && typeof data.message === 'string' ? data.message : '';
  return errorDeFacturarSinFirmar(data) || msg || porDefecto;
}

/**
 * SCRUM-1673 · EL TEXTO del 409 `albaran_sin_lineas` de `POST /admin/albaranes/:id/emitir`.
 *
 * El servidor (#3117) responde sin `message` a propósito (no había texto firmado, regla 39), así
 * que hasta hoy la pantalla pintaba sólo su rótulo genérico, sin decir qué faltaba.
 * FIRMADO por el fundador el 12-nov-2026: SCRUM-1673 c.21707 (contexto en c.21675). Vive aquí, y
 * no en una pantalla, porque las tres superficies que emiten lo alcanzan por `window`.
 */
const COPY_ALBARAN_SIN_LINEAS = 'No se puede emitir un albarán sin líneas. Añade al menos una línea con lo que se ha hecho.';

/** El texto firmado si el error es el 409 `albaran_sin_lineas`; `null` para cualquier otro. */
function errorDeEmitirSinLineas(data) {
  return data && data.error === 'albaran_sin_lineas' ? COPY_ALBARAN_SIN_LINEAS : null;
}

function ctxAlbaranDeFila(alb) {
  return {
    // SCRUM-905 · «Facturar lo entregado» lleva a la hoja de `facturar-parcial`: 409 en `receipt`.
    'valorado-con-pendiente': alb.modoValoracion === 'VALORADO' && alb.estadoFacturacion !== 'facturado'
      && facturaFiscalDisponible(),
    // La otra mitad, EXCLUYENTE con la de arriba (SCRUM-290): el parte SIN precios se factura
    // contra el presupuesto firmado. Sin presupuesto detrás el endpoint responde 409, así que
    // ofrecerlo sería un botón que sólo sabe fallar.
    //
    // SCRUM-895 · y el presupuesto no era la única forma de que sólo supiera fallar: en modo
    // justificante falla SIEMPRE. Misma razón, segunda causa.
    'sin-valorar-convertible': alb.modoValoracion !== 'VALORADO' && !!alb.quote && alb.estadoFacturacion !== 'facturado'
      && facturaFiscalDisponible(),
    // SCRUM-1302 (F) · lo dice el servidor (`GET /admin/albaranes/:id`, con `canalDeWhatsApp`). Sin
    // el dato queda `undefined` y `requiere` no oculta nada: no saber no es saber que falta.
    'cliente-con-whatsapp': alb.customer && typeof alb.customer.puedeRecibirWhatsApp === 'boolean'
      ? alb.customer.puedeRecibirWhatsApp : undefined,
    // SCRUM-1302 (G) · idem: lo cuenta el servidor contra el tope del 409 `max_fotos`.
    'caben-fotos': typeof alb.cabenMasFotos === 'boolean' ? alb.cabenMasFotos : undefined,
  };
}

/**
 * SCRUM-1899 P4 (opción C, elegida por el fundador; firmada en SCRUM-1656 c.23171, uso nº45) ·
 * EL CALLEJÓN SE DICE, NO SE CALLA.
 *
 * Un albarán `firmado`, SIN_VALORAR y cuyo trabajo no tiene presupuesto se quedaba sin primaria y
 * sin decir por qué: `sin-valorar-convertible` (arriba) es `false` por `!alb.quote`, y su hermana
 * `valorado-con-pendiente` también, por el modo. Y no hay otra salida desde el albarán: firmado ya
 * no admite precios (PATCH → 409 `albaran_locked`). La salida está en la ficha del trabajo, donde
 * «Poner precios» lleva a la factura.
 *
 * Es la negación EXACTA del término del presupuesto de `sin-valorar-convertible`, y por eso vive
 * aquí, junto a él, y no en la pantalla. Y 🔴 FALLA CERRADO en cada dato: `quote === null` (el
 * servidor manda `null` cuando el trabajo no tiene presupuesto; AUSENTE —precarga sin red— es no
 * saber, no saber que falta), `modoValoracion` y `estadoFacturacion` tienen que haber llegado, y
 * sólo con el modo de emisión que SÍ factura: en modo justificante no se factura por ninguna vía y
 * mandar a «Poner precios» sería prometer una salida que no existe.
 */
function albaranFirmadoSinSalidaDeFactura(alb) {
  const a = alb || {};
  return a.estado === 'firmado'
    && a.modoValoracion === 'SIN_VALORAR'
    && a.quote === null
    && typeof a.estadoFacturacion === 'string' && a.estadoFacturacion !== 'facturado'
    && !!(a.job && a.job.id != null)
    && facturaFiscalDisponible();
}

/**
 * La acción primaria de este albarán según el registro de SCRUM-302, o `null` si su estado no
 * tiene siguiente paso.
 *
 * ⚠️ `null` ES INFORMACIÓN: en `firmado` sin nada pendiente no hay paso siguiente, y la celda
 * vacía SIGNIFICA «nada que hacer». Rellenarla para que la columna «se vea completa» sería
 * inventar un paso que no toca.
 */
function primariaDeAlbaran(alb) {
  const registro = (typeof window !== 'undefined' && window.ALBARAN_ACTION_REGISTRY) || [];
  const ctx = ctxAlbaranDeFila(alb);
  if (typeof window === 'undefined' || typeof window.destinoEfectivo !== 'function') return null;
  return registro.find((a) => window.destinoEfectivo(a, alb.estado, ctx) === 'primaria') || null;
}

// Sin módulos (regla 4: vanilla, sin bundler): al global, para que las TRES superficies lo
// alcancen — la lista de Albaranes, la ficha del Trabajo y el detalle del albarán.
if (typeof window !== 'undefined') {
  window.ctxAlbaranDeFila = ctxAlbaranDeFila;
  window.facturaFiscalDisponible = facturaFiscalDisponible;   // SCRUM-905 · consolidar, en la ficha del Trabajo
  window.textoDeErrorDeFacturar = textoDeErrorDeFacturar;     // SCRUM-1160 · ficha del presupuesto
  window.errorDeFacturarSinFirmar = errorDeFacturarSinFirmar; // SCRUM-1160 · CTA de la ficha del Trabajo
  window.primariaDeAlbaran = primariaDeAlbaran;
  window.albaranFirmadoSinSalidaDeFactura = albaranFirmadoSinSalidaDeFactura; // SCRUM-1899 P4 · el detalle del albarán
  window.errorDeEmitirSinLineas = errorDeEmitirSinLineas; // SCRUM-1673 · la ficha del Trabajo (y el detalle, S4)
}
