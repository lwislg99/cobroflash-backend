// public/dashboard/js/albaranDetailView.js — SCRUM-302 (C2)
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-404 · POR QUÉ HAY DOS MENSAJES DISTINTOS AL FALLAR UNA FIRMA
//
// «Sin conexión» y «el servidor la rechazó» piden al profesional acciones OPUESTAS: en el primer
// caso espera a tener cobertura y reintenta; en el segundo, reintentar no va a servir de nada y
// lo que toca es mirar qué pasa. Un único mensaje genérico —el «Failed to fetch» de antes— le
// hace probar diez veces algo que nunca va a funcionar, o rendirse cuando bastaba con esperar.
//
// Y los lee CON EL CLIENTE DELANTE: no pueden sonar a error suyo ni obligarle a dar
// explicaciones.
//
// Los textos son MICROCOPY SIN APROBAR (regla 30): van con marcador hasta que el fundador los fije.
// ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * Qué mensaje toca según la causa. PURA para poder afirmar en un test QUE SON DISTINTOS: si los
 * dos casos acabaran diciendo lo mismo, el mecanismo no existiría aunque el código pareciera
 * tenerlo.
 *
 * `sinRed` lo marca `api.js` al envolver el `fetch` (SCRUM-404).
 */
function mensajeDeFalloAlFirmar(e, estado) {
  // SCRUM-1191 · la firma NO se guardó en el móvil porque la cola llegó al tope (y hay firmas
  // pendientes: `firmarConRedDeSeguridad` sólo marca `e.sinEspacio` con cola > 0). Texto APROBADO en
  // SCRUM-469. Si el servidor contestó con un motivo propio, manda ese: no es cosa de espacio.
  if (e && e.sinEspacio && !(e.data && e.data.message)
    && typeof TEXTO_SIN_ESPACIO_PARA_FIRMA === 'string') return TEXTO_SIN_ESPACIO_PARA_FIRMA;
  // SCRUM-919 · Aprobado por el orquestador por delegación del fundador (SCRUM-919 comentario 15799).
  // Sin red y con la firma YA guardada en el móvil (estado ①) se dice eso, para que no se vuelva a
  // firmar. Si no se pudo guardar, se queda el texto de antes, que es el que es verdad.
  // SCRUM-2198ae · con algo más del parte sin subir, al llegar a YaQu el parte ya no será el que se firmó.
  if (e && e.sinRed && estado && estado.encolada && estado.quedaAlgoSinSubir) return 'Sin conexión. La firma está guardada en este móvil. Hay un cambio del parte sin subir: puede que tengas que volver a firmar.'; // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25302)
  if (e && e.sinRed && estado && estado.encolada) return 'Sin conexión. La firma está guardada en este móvil y se enviará cuando vuelva la señal con YaQu abierto. No hace falta volver a firmar.';
  if (e && e.sinRed) return 'No se ha podido conectar. La firma sigue en pantalla: inténtalo otra vez cuando tengas señal.';
  const detalle = mensajeParaPersona(e, ''); // SCRUM-1233l
  return 'No hemos podido registrar la firma' + (detalle ? ` (${detalle})` : '');
}
if (typeof window !== 'undefined') window.mensajeDeFalloAlFirmar = mensajeDeFalloAlFirmar;

// ── SCRUM-1353 · LO QUE ESTE MÓVIL SABE DE LA FIRMA Y EL SERVIDOR NO ───────────────────────────
//
// Medido en SCRUM-1351: un albarán con su firma guardada en la cola se reabría igual que uno sin
// firmar, y volver a firmarlo REEMPLAZABA la guardada sin decirlo. Y una firma que el servidor
// rechazó para siempre al subir la cola desaparecía sin que esta pantalla lo contara.
//
// Los dos textos están en `docs/microcopy/2026-10-01-SCRUM-1353-firma-guardada-y-rechazo.md`.
// Cada uno en UN literal, tal cual se firmó (SCRUM-1353 comentario 17881): no se parten.
const TEXTO_YA_HAY_FIRMA_GUARDADA = 'Ya hay una firma de este albarán guardada en este móvil. Si firmas otra vez, la nueva sustituye a la anterior.';
const TEXTO_FIRMA_RECHAZADA_ALBARAN = 'La firma que quedó pendiente no se ha podido registrar. Vuelve a firmar el albarán.';
// La pista del pad cuando firma el CLIENTE. Mismo literal que el parte (`TEXTOS.pistaFirma`),
// firmado en `docs/microcopy/2026-09-04-SCRUM-720-rotulos-del-parte.md`.
const PISTA_FIRMA_DEL_CLIENTE = 'Pide al cliente que firme con el dedo dentro del recuadro.';

/**
 * ¿Hay una firma de ESTE albarán esperando en la cola del móvil? `null` = no se pudo leer.
 *
 * Tres respuestas y no dos: sin almacén no se sabe, y «no se sabe» no puede pintarse como «no hay».
 *
 * ⚠️ Se mira la CLAVE de la cola (`firma:albaran:<id>`), que es la que decide qué firma reemplaza
 * a cuál. No vale preguntárselo a `estadoDeLaFirmaDelAlbaran(id, false, cola)`: con el servidor
 * sin confirmar contesta ① también con la cola VACÍA, y la caja saldría en todo albarán sin firmar
 * (lo cazó el test del viaje, SCRUM-1351, antes de salir de esta máquina).
 */
async function firmaDeEsteAlbaranEnCola(albaranId) {
  try {
    const cola = await window.leerFirmasPendientes();
    if (!cola || cola.estado !== window.GUARDADO) return null;
    const clave = 'firma:albaran:' + String(albaranId);
    return (cola.firmas || []).some((f) => f && f.claveIdempotencia === clave);
  } catch (_e) {
    return null;
  }
}

/**
 * El aviso de una firma encolada que el servidor rechazó al subirla, o `null` si no hay nada
 * cierto que decir.
 *
 * 🔴 CON `invalid_id` NO SE DICE: el texto promete que volver a firmar sirve, y con ese código
 * repetir da el mismo no. Callar ahí es peor que avisar, pero afirmar algo falso es peor que callar.
 */
async function avisoDeFirmaRechazada(albaranId) {
  if (typeof window.leerRechazosDeFirma !== 'function') return null;
  let r;
  try { r = await window.leerRechazosDeFirma(); } catch (_e) { return null; }
  if (!r || r.estado !== window.GUARDADO || !Array.isArray(r.rechazos)) return null;
  const clave = 'firma:albaran:' + String(albaranId);
  const rechazo = r.rechazos.find((x) => x && x.clave === clave);
  if (!rechazo || rechazo.codigo === 'invalid_id') return null;
  return TEXTO_FIRMA_RECHAZADA_ALBARAN;
}
if (typeof window !== 'undefined') {
  window.TEXTO_YA_HAY_FIRMA_GUARDADA = TEXTO_YA_HAY_FIRMA_GUARDADA;
  window.TEXTO_FIRMA_RECHAZADA_ALBARAN = TEXTO_FIRMA_RECHAZADA_ALBARAN;
}

// ── SCRUM-1460 · LA COPIA DEL CLIENTE, JUSTO DESPUÉS DE FIRMAR EN EL PAD ───────────────────────
//
// Firmar en el pad NO manda la copia: SCRUM-47 lo hizo manual a propósito (el cliente está delante
// y el profesional decide), y sólo la firma remota la envía sola (SCRUM-49). Medido en yaqu.app el
// 6-oct-2026: tras «Confirmar firma» lo único que se leía era «A salvo — Guardado en YaQu», que es
// verdad sobre la firma y suena a «ya está todo».
//
// Ficha: `docs/microcopy/2026-10-06-SCRUM-1460-recordatorio-de-la-copia.md`.
// Los literales son de c.18330; c.18374 amplía CUÁNDO salen (también al cerrar el pad si la firma
// subió por la cola con él abierto) sin tocarlos.
const TEXTO_COPIA_SIN_ENVIAR = 'El cliente todavía no tiene su copia. Envíasela por WhatsApp.'; // APROBADO · SCRUM-1460 comentario 18330
const TEXTO_COPIA_SIN_WHATSAPP = 'No podemos enviarle la copia por WhatsApp a este cliente. Descarga el PDF para dársela.'; // APROBADO · SCRUM-1460 comentario 18330
const TEXTO_COPIA_NO_LLEGO_POR_EL_TOPE = 'La copia firmada no le llegó a tu cliente: ese día ya había recibido el máximo de mensajes. Envíasela por WhatsApp o descarga el PDF.'; // APROBADO por el orquestador por delegación del fundador el 30-dic-2026 (SCRUM-1762 comentario 25439)
const TEXTO_COPIA_NO_SE_SABE = 'No hemos podido comprobar si tu cliente tiene su copia firmada. Vuelve a abrir el albarán.'; // APROBADO por el orquestador por delegación del fundador el 30-dic-2026 (SCRUM-1762 comentario 25441)

/**
 * El recordatorio de la copia que toca en esta ficha, o `null`. PURO: ni DOM ni red.
 *
 * 🔴 SÓLO EN LA FICHA QUE QUEDA AL CERRARSE EL PAD: al confirmar la firma, o al cerrarlo cuando la
 * firma subió por la cola mientras estaba abierto (c.18374). Son los momentos en que «todavía no
 * tiene su copia» es cierto seguro Y hay alguien mirando: la ficha no sabe si la copia se mandó, y
 * una ficha recargada o abierta mañana lo diría también después de enviarla.
 *
 * Cada texto nombra un botón, y sólo sale si ese botón está en la barra. «No podemos enviarle»
 * pide además SABER que el cliente no puede recibir WhatsApp: sin el dato no se afirma.
 */
function recordatorioDeLaCopia({ recienFirmadoEnElPad, estado, ofreceEnviarPorWhatsApp, ofreceDescargarPdf, clienteConWhatsApp }) {
  if (recienFirmadoEnElPad !== true || estado !== 'firmado') return null;
  if (ofreceEnviarPorWhatsApp) return { via: 'whatsapp', tono: 'info', texto: TEXTO_COPIA_SIN_ENVIAR };
  if (clienteConWhatsApp === false && ofreceDescargarPdf) return { via: 'pdf', tono: 'warning', texto: TEXTO_COPIA_SIN_WHATSAPP };
  return null;
}

/**
 * SCRUM-1762bu · lo que dice el servidor de la copia (`copiaFirmada`), o `null` si no hay nada que avisar. PURO.
 *
 * La firma en remoto manda la copia sola: si no salió, nadie se lo decía al profesional. Se quita solo cuando una copia sale.
 * Sin el botón de enviar no se manda a pulsarlo: queda el texto del PDF, con las condiciones de `recordatorioDeLaCopia`.
 */
function avisoDeLaCopiaFirmada({ copiaFirmada, estado, ofreceEnviarPorWhatsApp, ofreceDescargarPdf, clienteConWhatsApp }) {
  if (estado !== 'firmado' || !copiaFirmada) return null;
  if (copiaFirmada.estado === 'no_se_pudo_leer') return { via: 'no-se-sabe', tono: 'info', texto: TEXTO_COPIA_NO_SE_SABE };
  if (copiaFirmada.estado !== 'fallo') return null;
  if (ofreceEnviarPorWhatsApp && ofreceDescargarPdf && copiaFirmada.motivo === 'tope_del_cliente') {
    return { via: 'whatsapp', tono: 'warning', texto: TEXTO_COPIA_NO_LLEGO_POR_EL_TOPE };
  }
  if (ofreceEnviarPorWhatsApp) return { via: 'whatsapp', tono: 'warning', texto: TEXTO_COPIA_SIN_ENVIAR };
  if (clienteConWhatsApp === false && ofreceDescargarPdf) return { via: 'pdf', tono: 'warning', texto: TEXTO_COPIA_SIN_WHATSAPP };
  return null;
}

// ── SCRUM-1374 · EL DETALLE ABIERTO SE ENTERA DE QUE SU FIRMA HA SUBIDO ────────────────────────
//
// La cola avisa de lo que el servidor ya tiene (`alConfirmarseFirmas`, SCRUM-1373; el contrato
// está en `docs/master/SCRUM-1373.md`). Repintar es de esta pantalla porque sólo ella sabe cuándo
// es seguro: el aviso llega al volver la red, y puede caer con el pad de firma abierto.
//
// Una sola escucha viva para esta vista: cada pintado suelta la del pintado anterior.
let dejarDeEscucharLaColaDelAlbaran = null;

/** ¿Hay un pad de firma en pantalla? Se mira el DOM, que es donde vive: el pad no avisa al cerrarse. */
function hayPadDeFirmaAbierto() {
  return !!document.querySelector('[data-sp-aviso]');
}

/** ¿Viene ESTE albarán entre lo confirmado? Un parte con el mismo número no es este albarán. */
function vieneEsteAlbaran(confirmadas, albaranId) {
  return (Array.isArray(confirmadas) ? confirmadas : [])
    .some((c) => c && c.tipo === 'albaran' && String(c.documentoId) === String(albaranId));
}
//
// LA PÁGINA DE DETALLE DEL ALBARÁN. Hasta hoy el albarán no tenía página: vivía como una FILA
// dentro de la pila de DOCUMENTOS del Trabajo, con sus acciones apretadas en la fila.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LA LEY NO SE ESCRIBE AQUÍ
//
// Qué acción va de primaria, cuáles de secundarias y cuáles al «⋮» lo dice
// `albaranActionsRegistry.js`, y la regla que lo gobierna vive en `patronDetalleAcciones.js` —
// la MISMA que usa la factura. Esta vista solo CREA los botones (con su handler) y los coloca
// donde el registro diga. Si mañana cambia el patrón, cambia en un sitio.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LOS RÓTULOS (regla 30: los aprueba el fundador, no esta sesión)
//
// `ROTULOS` es el ÚNICO sitio donde vive el texto de una acción. Ninguno se ha redactado aquí:
//   · cuatro los aprobó el fundador para este ticket — son NUEVOS en el árbol;
//   · los otros cinco se reutilizan LETRA POR LETRA de la fila del Trabajo, que es de donde
//     estas mismas acciones se están mudando. Reutilizar no es redactar: el rótulo aprobado
//     para «emitir este albarán» no cambia de significado por cambiar de superficie.
//
// El `||` del fondo NO es decorativo. Una acción que el registro declare y que nadie haya
// rotulado se pinta con el marcador VISIBLE, no con un hueco: un botón sin texto es un botón
// que el pro no puede usar y que nadie ve en una captura.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// EL RAIL ES DE SOLO LECTURA, Y ESO INCLUYE LO QUE **NO** ENSEÑA
//
// Trabajo, cliente, dirección, estado de facturación y lo que queda por facturar. Lo que NO hay
// —y no por olvido— es ninguna comparación entre las líneas del albarán y las del presupuesto:
// **no existe campo que las ate** (medido en A0.2; el libro de facturadas referencia el índice
// de la línea del ALBARÁN, del presupuesto nada). Enseñarlas emparejadas sería inventar una
// correspondencia por coincidencia de concepto.

// El nombre lleva sufijo A PROPÓSITO: los scripts clásicos del dashboard comparten ámbito
// léxico, y un `const ROTULOS` a secas es el tipo de nombre que otra pantalla vuelve a declarar
// tarde o temprano. Dos `const` iguales = SyntaxError EN PARSEO y la pantalla desaparece sin
// 500 ni log (caso `copyRojo`, SCRUM-210).
// ⚠️ ESTE OBJETO ESTUVO PARTIDO EN DOS Y SEIS BOTONES SE QUEDARON SIN RÓTULO.
//
// Una edición de otro carril (`34a494f`) cerró el objeto a la mitad para colar una constante
// entre medias, y bautizó la cola `_FIN_ROTULOS`. El JS seguía siendo VÁLIDO —dos objetos bien
// formados— y el guard del marcador seguía verde, así que nada petó: `ROTULOS_ALBARAN[id]`
// devolvía `undefined` para los seis de la cola y el `||` los mandaba, uno por uno, al marcador
// `[PENDIENTE microcopy oficial]`. En `borrador` los TRES botones de la barra decían eso, y así
// llegó a main. **Un texto de relleno que se pinta es peor que un hueco: parece intencionado.**
//
// Por eso ya no depende de que nadie vuelva a partirlo: `tests/scrum302-rotulos-completos.test.mjs`
// deriva del AST los botones que la vista CREA y exige que todos tengan rótulo aquí.
const ROTULOS_ALBARAN = {
  // Aprobados para ESTE ticket (nuevos en el árbol)
  btnFacturar: 'Facturar lo entregado', // APROBADO · SCRUM-1215 comentario 17496 (lote 3)
  // SCRUM-895 · APROBADO por el fundador el 17-sep-2026 (comentario 15699), por delegación de la
  // elección entre tres alternativas. Consta en: SCRUM-895 comentario 15699. Va pegado a `btnFacturar` porque es de él de quien hay que
  // distinguirlo: son las DOS mitades excluyentes de la primaria de `firmado` —aquélla para el
  // albarán VALORADO, ésta para el SIN_VALORAR—, y lo único que las separa a ojos del profesional
  // es DE DÓNDE SALEN LOS PRECIOS. Por eso el rótulo los nombra: es lo que evita que se ponga a
  // teclear importes a mano cuando su cliente ya los aceptó.
  //
  // 27 caracteres, el más largo de la barra (sus hermanos van de 13 a 21), y se aceptó a sabiendas.
  // «Facturar este parte» es más corto y calla justo eso; «Facturar lo entregado» se descartó
  // porque serían dos acciones distintas con el mismo rótulo en el código.
  //
  // Hasta hoy esta clave NO EXISTÍA, y `mk()` caía al respaldo `ROTULOS_ALBARAN[id] || MARCADOR`:
  // el botón principal de un albarán firmado decía literalmente `[PENDIENTE microcopy oficial]`.
  btnConvertirFactura: 'Facturar con el presupuesto',
  btnFirmarAqui: 'Firmar aquí mismo', // APROBADO · SCRUM-1215 comentario 17494 (lote 3)
  btnVerTrabajo: 'Ver trabajo', // APROBADO · SCRUM-1215 comentario 17494 (lote 3)
  // SCRUM-302 · APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1656 comentario 24610): es la palabra del ticket y la que usa
  // todo el mundo en un menu de desbordamiento. Describe lo que hace sin adornarlo.
  btnDuplicar: 'Duplicar',
  // Reutilizados letra por letra de la fila del Trabajo (jobDetailView.js), de donde se mudan
  btnEmitir: 'Emitir', // APROBADO · SCRUM-1215 comentario 17494 (lote 3)
  btnEnviarFirmar: 'Enviar para firmar', // APROBADO · SCRUM-1215 comentario 17494 (lote 3)
  // SCRUM-302 · APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1656 comentario 24610): VERBO, como sus dos vecinos de la barra.
  // «PDF» a secas venía de una fila estrecha y aquí parecía una etiqueta de formato perdida entre
  // dos acciones.
  btnPdf: 'Descargar PDF',
  btnWhatsApp: 'Enviar por WhatsApp', // APROBADO · SCRUM-1215 comentario 17494 (lote 3)
  btnEditarLineas: 'Editar líneas', // APROBADO · SCRUM-1215 comentario 17494 (lote 3): lleva al Trabajo, donde se editan
  btnFoto: '📷 Añadir foto', // APROBADO · SCRUM-1215 comentario 18283 (lote 3): en borrador y emitido; en firmado no se ofrece
};

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-1983 · QUÉ ES ESTE PAPEL, Y POR QUÉ «EMITIR»
//
// Literal del fundador (8-dic, AB260001): «no entiendo lo de emitir un albarán, por qué lo ponemos
// ahí». La ficha no decía en ningún sitio qué es un albarán ni qué cambia al emitirlo.
//
// Los dos, FIRMADOS por el orquestador por delegación del fundador: SCRUM-1656 comentario 23279.
// Ficha: `docs/microcopy/2026-12-09-SCRUM-1983-ficha-del-albaran.md`.
//   · el primero, arriba y en los tres estados: dice QUÉ es el documento;
//   · el segundo, SÓLO en borrador y atado a «Emitir» por `aria-describedby`: dice qué hace el
//     botón. No dice «se numera» y es a propósito (misma firma): el número existe desde la creación,
//     y lo que de verdad pasa al emitir es que se congelan los datos del cliente (SCRUM-841).
// ═══════════════════════════════════════════════════════════════════════════════════════════
const TEXTO_QUE_ES_EL_ALBARAN = 'Este albarán recoge lo que se ha entregado o hecho en la obra. Cuando el cliente lo firma, queda constancia de la entrega.'; // APROBADO · SCRUM-1656 comentario 23279 (L1)
const TEXTO_POR_QUE_EMITIR = 'Al emitirlo se fijan los datos del cliente y queda listo para firmar. Si el cliente está delante, «Firmar aquí mismo» hace las dos cosas de una vez.'; // APROBADO · SCRUM-1656 comentario 23279 (L2)

// SCRUM-905 · la franja mientras convierte. Aprobado por el orquestador por delegación del fundador
// (SCRUM-905 comentario 15696): reutiliza «Convirtiendo…», que ya está en producción en la IA de líneas.
const ESTADO_CONVIRTIENDO = 'Convirtiendo…';

// SCRUM-1762ak · lo que salió bien, en el aviso flotante: la caja de la ficha se la lleva el repintado. Con la ficha igual que antes, sin
// esto no se sabía si había salido. APROBADOS por el orquestador por delegación del fundador el 27-dic-2026 (SCRUM-1762 comentario 25201).
const TEXTO_ALBARAN_ENVIADO = 'Albarán enviado por WhatsApp.'; // APROBADO · SCRUM-1762 comentario 25201
// SCRUM-2202e · el de la ficha del trabajo para este mismo envío. APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2202 comentario 25344).
const TEXTO_ENVIADO_PARA_FIRMAR = '✓ Enviado al cliente para firmar.';
const TEXTO_FOTO_ANADIDA = 'Foto añadida.'; // APROBADO · SCRUM-1762 comentario 25201

// SCRUM-302 · PROCEDENCIA NO CONSTA (SCRUM-1652): la sesión lo dio por bueno el 5-ago-2026 (34a494fc8) y nadie lo firma en el ticket. Dice lo que SÍ trae ANTES de lo que no: el
// profesional necesita saber que su trabajo está ahí, no empezar por una carencia. Y el «nunca»
// hace el trabajo pesado — convierte una ausencia en una REGLA; sin él, se lee como que esta vez
// ha fallado algo y se vuelve a intentar. No se explica el motivo legal: eso es razonamiento
// nuestro, no suyo. Él necesita saber qué tiene delante.
const COPY_DUPLICADO_CREADO = 'Duplicado creado. Trae las líneas y las notas del original; la firma y las fotos no se copian nunca.';

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-460 · LOS DOS TEXTOS DE «SIN COBERTURA» — **APROBADOS** por el asesor el 11-ago-2026.
//
// ⚠️ LA (a) DICE «NO ESTÁ DESCARGADO», NO «NO SE DESCARGÓ», y el matiz es la corrección del
// asesor: **no falló nada**. Simplemente la política de precarga no eligió este albarán. «No se
// descargó» insinúa una avería nuestra y manda al profesional a buscar un culpable que no existe.
//
// LA CAJA, MEDIDA CON EL CSS REAL:
//   `.view-container` padding 12 px a cada lado (≤768 px) + `.alert` padding 14 px a cada lado
//   → ancho útil: **338 px a 390** · **268 px a 320**
//   `.alert` font-size 13,5 px · line-height 1,5 → **~20 px de alto por línea**
//   Con Inter a 13,5 px (avance medio ~0,50 em ≈ 6,8 px/carácter): **~49 caracteres/línea a 390**
//   y **~39 a 320**.
// ═══════════════════════════════════════════════════════════════════════════════════════════
const COPY_ALBARAN_SIN_PRECARGA = 'Este albarán no está descargado y ahora no hay cobertura. '
  + 'Podrás abrirlo cuando tengas señal.';
const COPY_SIN_RED_NO_SE_CREA = 'Sin cobertura no puedes crear albaranes, solo firmar los que ya '
  + 'llevas descargados.';
// SCRUM-1150d · con un 5xx, la ficha decía «No se pudo cargar el albarán: API 500: internal_error».
const COPY_ALBARAN_NO_SE_PUDO_CARGAR = 'No se pudo cargar el albarán. Inténtalo de nuevo.'; // APROBADO · SCRUM-1150 comentario 19658

/**
 * El albarán precargado, si lo hay. Devuelve `null` cuando no está o no se pudo mirar el almacén.
 *
 * ⚠️ NO LANZA: esto corre dentro del `catch` de la carga, y un fallo aquí dejaría al profesional
 * con una excepción en vez de con un aviso — peor que el problema que viene a resolver.
 */
async function albaranDesdePrecarga(albaranId) {
  try {
    if (typeof window.leerAlbaranPrecargado !== 'function') return null;
    const r = await window.leerAlbaranPrecargado(albaranId);
    if (!r || !r.albaran) return null;
    const a = r.albaran;
    // 🔴 EL PAQUETE Y LA PANTALLA NO TIENEN LA MISMA FORMA, y sin traducirlo el profesional abre en
    // el sótano una ficha que dice «Cliente —» y «Trabajo —». Lo cazó el test de modo avión, no una
    // lectura: el paquete es PLANO por minimización (`clienteNombre`, `jobTitulo`) y el rail lee
    // `alb.customer.name` y `alb.job.titulo`.
    //
    // ⚠️ Lo que NO viaja se deja AUSENTE a propósito: `estadoFacturacion` y `pendientes` no están en
    // el paquete —son contexto de cobro, no de firma (SCRUM-458)— y el rail ya pinta «—» para lo
    // que falta. Inventar un `'no facturado'` aquí sería afirmar algo que nadie ha comprobado.
    return {
      ...a,
      job: { id: a.jobId, titulo: a.jobTitulo ?? null, direccion: null },
      customer: { name: a.clienteNombre ?? '' },
    };
  } catch (_e) {
    return null;
  }
}

// LOS RÓTULOS DEL RAIL — APROBADOS por el fundador el 6-ago-2026 (regla 30). Una palabra cada uno.
// Consta en: SCRUM-1502 comentario 20702 (P3, «firmo los rótulos del rail»: contesta a la pregunta
// 3 de c.20701, que nombra este bloque, «Presupuesto» y «Fotos»). Hasta el 24-oct no citaba nada.
//
// `presupuesto` es «Presupuesto», NO «Presupuesto origen», y el motivo lleva un paso más allá el
// del enlace: sale de `Job.quoteId`, así que es el presupuesto **DEL TRABAJO**. Llamarlo «origen»
// afirmaría que el albarán DERIVA de él — justo lo que no se puede sostener en `SIN_VALORAR`. A
// secas nombra el documento relacionado sin decir de dónde viene nada. Y encaja con sus vecinos,
// que también son de una palabra: Trabajo, Cliente, Dirección, Facturación.
//
// `fotos` es «Fotos», no «Evidencias»: es la palabra del profesional —«le hice una foto»—, y
// «evidencia» es la nuestra. En pantalla manda la suya.
//
// La clave se renombró con el rótulo (`presupuestoOrigen` → `presupuesto`): si la pantalla deja
// de afirmar la procedencia, el código no puede seguir nombrándola.
const ROTULOS_RAIL_ALBARAN = {
  presupuesto: 'Presupuesto',
  fotos: 'Fotos',
};

// Reutilizado LETRA POR LETRA del precedente que ya funciona (`jobDetailView.js`, las miniaturas
// de la fila): es el mismo objeto en otra superficie. Reutilizar no es redactar.
const ALT_FOTO_ALBARAN = 'Foto del albarán';

// SCRUM-1375 · EL ESTADO DE FACTURACIÓN, CON PALABRAS. La ficha escribía el valor del dato tal
// cual («sin_facturar», con su guion bajo). La fila y la píldora dicen LO MISMO: dos vocabularios
// para un hecho es lo que se quiso evitar al firmarlo. Ficha:
// `docs/microcopy/2026-10-02-SCRUM-1375-facturacion-del-albaran.md`.
const TEXTOS_FACTURACION_ALBARAN = {
  sin_facturar: 'Sin facturar', // APROBADO · SCRUM-1375 comentario 18203
  parcial: 'Facturado en parte', // APROBADO · SCRUM-1375 comentario 18203
  facturado: 'Facturado', // APROBADO · SCRUM-1375 comentario 18203
};

/** El texto de un `estadoFacturacion`, o `null` si el código no lo conoce: lo desconocido NO se pinta crudo. */
function textoDeFacturacion(valor) {
  return Object.prototype.hasOwnProperty.call(TEXTOS_FACTURACION_ALBARAN, valor)
    ? TEXTOS_FACTURACION_ALBARAN[valor] : null;
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-379 · LA ESCRITURA SALIÓ BIEN Y LA RECARGA NO: QUÉ SE DICE
//
// PROCEDENCIA NO CONSTA (SCRUM-1652): SCRUM-379 c.12499 (6-ago-2026) dice «Microcopy firmada» sin decir quién. Dice las dos cosas y EN ESTE ORDEN: primero que la
// acción SÍ ocurrió —que es lo que evita que el profesional la repita— y después que lo que
// tiene delante puede estar desactualizado.
//
// No es el texto de SCRUM-375 y no puede serlo: allí lo que falla es la ACCIÓN.
const COPY_ALBARAN_SIN_REFRESCO = 'Hecho. No hemos podido actualizar la pantalla: recárgala para ver cómo ha quedado.';

/**
 * Qué se le dice al profesional tras una acción. PURO: ni DOM ni red.
 *
 * 🔴 VIVE AQUÍ ARRIBA, EXPORTADO, POR EL MISMO MOTIVO QUE EL DECISOR DE SCRUM-375: el fallo que
 * cierra este ticket **no se ve leyendo la pantalla**. Se ve preguntando «¿qué dice cuando la
 * escritura fue bien y la recarga no?», y esa combinación no se puede provocar dentro del handler
 * sin un navegador. Aquí sí, y la suite la ejecuta.
 *
 * La regla que codifica: **si la escritura ocurrió, el mensaje lo dice — pase lo que pase con la
 * recarga**. Un fallo de lectura no se presenta como uno de escritura (ésa es la mitad de 375), y
 * tampoco puede presentarse como NADA (ésta es la de 379: sin mensaje, el pro repite la acción).
 *
 * El tono importa y no es decoración: un `.alert` sin tono está OCULTO por CSS
 * (`styles.css:1667`), así que un desenlace sin tono sería un mensaje que nadie ve.
 */
function resultadoAccionAlbaran({ escrituraOk, recargaOk, errorEscritura }) {
  if (!escrituraOk) return { tono: 'error', texto: errorEscritura, seEscribio: false };
  if (!recargaOk) return { tono: 'info', texto: COPY_ALBARAN_SIN_REFRESCO, seEscribio: true };
  // Todo fue bien: la pantalla recargada ES el mensaje. Un «hecho» sobre una ficha que ya se ve
  // actualizada es ruido, y el ruido enseña a ignorar los avisos que sí importan.
  return { tono: null, texto: '', seEscribio: true };
}

if (typeof module !== 'undefined' && module.exports) {
  // SCRUM-375 dejó escrito por qué esto hace falta: sin el `module.exports`, el decisor de arriba
  // solo se podría comprobar LEYENDO su texto, que es justo lo que no distingue «lo gestiona» de
  // «se pierde por otro sitio».
  module.exports = { COPY_ALBARAN_SIN_REFRESCO, resultadoAccionAlbaran, recordatorioDeLaCopia };
}

// EL CONTRATO CON LA FILA DEL TRABAJO, en un sitio que una máquina puede leer.
//
// Clave = acción de esta página que NO hace el trabajo, solo navega. Valor = la función de
// `jobDetailView.js` que tiene el mecanismo de verdad y que por eso NO se puede borrar de la fila.
//
// `btnVerTrabajo` no está aquí y no es un olvido: ese botón navega porque navegar ES lo que hace.
// Es la diferencia entre un destino y un callejón sin salida, y el guard la respeta.
const PUENTES_A_LA_FILA = {
  btnFacturar: 'openFacturarParcialSheet',
  btnEditarLineas: 'openAlbEditorSheet',
};

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-1661 · LA FICHA ENSEÑA LO MISMO QUE EL PAPEL
//
// Hasta el 11-nov-2026 la ficha no pintaba ni una línea ni un importe (medido en yaqu.app con el
// AB260006: «Pendiente de facturar · 4 líneas» y nada más). El profesional tenía que abrir
// «Editar líneas» o el PDF para saber qué había puesto.
//
// DECISIÓN (SCRUM-1661, 11-nov-2026, opción A): con `ocultarPreciosEnDocumento` encendido, líneas
// sin precio, importe ni total, IGUAL QUE EL PDF Y EL ENLACE DE FIRMA — «si pantalla y papel no
// coinciden, el interruptor deja de hacer su trabajo». El decisor es el de `albaranPrecios.ts`
// (`documentoEnsenaPrecios`), y además hace falta que el servidor mande `totales`: lo que el
// servidor no manda (1707: el operario no recibe precios) no se calcula aquí.
//
// ⚠️ NO es el pad de obra. Al pad sigue sin llegarle ni un importe (SCRUM-466/468): allí firma un
// tercero. Esta ficha la mira el profesional.
//
// CERO TEXTO NUEVO (regla 39): cabeceras, «Base:», «Total:», la leyenda y «Sin líneas.» son, letra
// por letra, los de `src/modules/jobs/app/routes/albaranPublicVista.ts` (`renderLineasAlbaran`).
// ═══════════════════════════════════════════════════════════════════════════════════════════
const CABECERAS_LINEAS_ALBARAN = ['Concepto', 'Cant.', 'Unidad'];
const CABECERAS_IMPORTES_ALBARAN = ['PRECIO UD.', 'IMPORTE'];
const TEXTO_SIN_LINEAS_ALBARAN = 'Sin líneas.';
const LEYENDA_IMPORTES_ALBARAN =
  'Importes orientativos; el IVA y la factura se emitirán conforme a la normativa vigente.';

function pintarLineasDelAlbaran(alb, esc) {
  const caja = document.createElement('div');
  caja.className = 'albaran-lineas';
  const lineas = Array.isArray(alb.lineas) ? alb.lineas : [];
  if (!lineas.length) {
    caja.innerHTML = `<p class="albaran-lineas__vacio">${esc(TEXTO_SIN_LINEAS_ALBARAN)}</p>`;
    return caja;
  }
  const t = alb.totales;
  const conImportes = alb.modoValoracion === 'VALORADO' && alb.ocultarPreciosEnDocumento !== true
    && !!t && Number.isFinite(Number(t.total));
  const dinero = (n) => (typeof window.fmtMoneyEs === 'function' ? window.fmtMoneyEs(n) : Number(n).toFixed(2));
  const cantidad = (v) => {
    if (v === null || v === undefined || v === '') return '';
    const n = Number(v);
    return Number.isFinite(n) && typeof window.fmtNumeroEs === 'function' ? window.fmtNumeroEs(n) : String(v);
  };
  const num = 'albaran-lineas__num';
  const cabecera = CABECERAS_LINEAS_ALBARAN.map((h, i) => `<th${i ? ` class="${num}"` : ''}>${esc(h)}</th>`).join('')
    + (conImportes ? CABECERAS_IMPORTES_ALBARAN.map((h) => `<th class="${num}">${esc(h)}</th>`).join('') : '');
  const fila = (l) => {
    const base = `<td class="albaran-lineas__concepto">${esc(l && l.concepto)}</td>`
      + `<td class="${num}">${esc(cantidad(l && l.cantidad))}</td><td class="${num}">${esc(l && l.unidad)}</td>`;
    if (!conImportes) return `<tr>${base}</tr>`;
    // Igual que el papel: una línea VALORADA sin precio deja las dos celdas VACÍAS. «0,00 €» sería
    // afirmar que no cuesta nada.
    if (l.precioUnitario === undefined || l.precioUnitario === null) return `<tr>${base}<td class="${num}"></td><td class="${num}"></td></tr>`;
    const importe = Number(l.precioUnitario) * Number(l.cantidad);
    return `<tr>${base}<td class="${num}">${esc(dinero(Number(l.precioUnitario)))}</td>`
      + `<td class="${num} albaran-lineas__importe">${esc(dinero(importe))}</td></tr>`;
  };
  // SCRUM-1983 · `--con-importes`: con cinco columnas, en el móvil cada línea va en dos renglones
  // (concepto arriba, cifras debajo); la forma, en `styles.css`. Sin importes caben las tres en uno.
  caja.innerHTML = `<table class="preview-lines-table albaran-lineas__tabla${conImportes ? ' albaran-lineas__tabla--con-importes' : ''}"><thead><tr>${cabecera}</tr></thead>`
    + `<tbody>${lineas.map(fila).join('')}</tbody></table>`
    // Base y Total, SIN cuota, como el papel; las cifras las da el servidor (`calcAlbaranTotales`).
    + (conImportes
      ? '<div class="albaran-lineas__totales">'
        + `<p class="albaran-lineas__base">Base: ${esc(dinero(t.base))}</p>`
        + `<p class="albaran-lineas__total">Total: ${esc(dinero(t.total))}</p>`
        + `<p class="albaran-lineas__leyenda">${esc(LEYENDA_IMPORTES_ALBARAN)}</p>`
        + '</div>'
      : '');
  return caja;
}

async function renderAlbaranDetailView(container, albaranId, opciones = {}) {
  if (dejarDeEscucharLaColaDelAlbaran) { dejarDeEscucharLaColaDelAlbaran(); dejarDeEscucharLaColaDelAlbaran = null; }
  container.innerHTML = '';
  const page = document.createElement('div');
  // SCRUM-1983 · `--albaran`: la hoja deja de ser una tarjeta y sus bloques lo son, sobre el lienzo,
  // como la ficha del Trabajo (`--trabajo`, SCRUM-1768) y el parte. La forma, en `styles.css`.
  page.className = 'detail-page detail-page--albaran';
  page.dataset.albaran = String(albaranId);
  container.appendChild(page);
  // SCRUM-1762ak · la ficha de ESTE albarán que esté en pantalla, o `null` si quien la miraba se ha ido a otro sitio.
  const enPantallaEste = () => [...container.querySelectorAll('.detail-page--albaran')]
    .find((p) => p.dataset.albaran === String(albaranId)) || null;

  // SCRUM-379 · escribe en la ficha QUE ESTÁ EN PANTALLA, no en la del cierre léxico.
  //
  // Una recarga empieza por `container.innerHTML = ''`, que deja el `page` de la invocación
  // ANTERIOR huérfano — fuera del documento. El `setStatus` de aquel cierre seguía funcionando sin
  // error y pintaba en un nodo desconectado: el aviso existía y **nadie lo veía**. Justo el modo de
  // fallo que este ticket cierra, escondido en el mecanismo con el que se avisa de él.
  //
  // SCRUM-1762ak · y SE LLEVA A LA VISTA: la caja va encima de todo y los botones, más abajo. Con la ficha bajada, medido a
  // 390 y a 1280, ni un fallo se veía. `quieta` es para el «Procesando…» de antes de una pregunta, que sale junto al botón.
  let enviando = false; // SCRUM-1762az · con un envío en marcha: si falla y esta ficha ya no está, el fallo se dice igual (`avisarSiNoSeVe`)
  const setStatus = (tipo, texto, { quieta = false, noSeSabe = false } = {}) => {
    const enPantalla = enPantallaEste() || page;
    let box = enPantalla.querySelector('.alb-status');
    if (!box) {
      box = document.createElement('div');
      box.className = 'alb-status';
      enPantalla.prepend(box);
    }
    box.className = 'alb-status alert ' + (tipo === 'error' ? 'error' : 'info');
    if (noSeSabe) avisoDeNoSeSabe(box); // SCRUM-2202b
    box.textContent = texto || '';
    box.style.display = texto ? 'block' : 'none';
    box.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
    box.setAttribute('aria-atomic', 'false');
    if (texto && !quieta && typeof box.scrollIntoView === 'function') box.scrollIntoView({ block: 'nearest' });
    if (enviando && tipo === 'error') avisarSiNoSeVe(box);
  };

  let alb;
  let sinRed = false;
  try {
    alb = await apiRequest(`/admin/albaranes/${albaranId}`);
  } catch (e) {
    // ═══════════════════════════════════════════════════════════════════════════════════════
    // SCRUM-460 (H1 · fase 3) · SI NO HAY RED, SE MIRA LO PRECARGADO ANTES DE RENDIRSE.
    //
    // Es el punto entero del bloque H: el profesional está en un sótano y lo único que necesita es
    // abrir el albarán y que se lo firmen. Si bajó, se abre.
    //
    // ⚠️ El albarán precargado trae MENOS campos que el del servidor, y a propósito (minimización
    // del art. 32, SCRUM-458): no vienen presupuesto, estado de facturación ni pendientes. Por eso
    // se marca `sinRed`: lo que falta es ausencia, no un cero, y pintarlo como cero sería afirmar.
    const precargado = await albaranDesdePrecarga(albaranId);
    if (precargado) {
      alb = precargado;
      sinRed = true;
    } else {
      // SCRUM-379 · LOS DOS CAMINOS POR LOS QUE FALLA UNA RECARGA, y este es el probable.
      //
      // Cuando esta vista se invoca PARA REFRESCAR tras una acción, un GET que falla no es «no se
      // pudo abrir la ficha»: la acción del profesional YA OCURRIÓ. Decirle aquí «No se pudo cargar
      // el albarán» le informa de la lectura y le calla lo único que necesita saber —que su acción
      // salió— así que vuelve a pulsar. Quien invoca sabe en qué caso está y pasa el aviso.
      if (opciones.avisoSiNoCarga) { setStatus('info', opciones.avisoSiNoCarga); return; }
      // 🔴 EL CONTROL NEGATIVO DEL TICKET: sin red y sin precarga, se DICE. Ni pantalla en blanco,
      // ni formulario vacío que invite a firmar algo que no se ha cargado.
      if (e && e.sinRed) { setStatus('error', COPY_ALBARAN_SIN_PRECARGA); return; }
      // SCRUM-1150d · el mensaje humano del servidor, si lo trae; si no, el firmado. Nunca el crudo.
      setStatus('error', mensajeParaPersona(e, COPY_ALBARAN_NO_SE_PUDO_CARGAR));
      return;
    }
  }

  // 🔴 EL LÍMITE SE CUENTA CUANDO IMPORTA. Crear albaranes sin red quedó FUERA DE ALCANCE POR
  // DECISIÓN, y un límite que no se cuenta se vive como una avería: el profesional que busca el
  // botón de «+ Nuevo albarán» estando en el sótano cree que el producto está roto. Se dice justo
  // aquí, que es el único momento en que está mirando una copia descargada.
  if (sinRed) setStatus('info', COPY_SIN_RED_NO_SE_CREA);

  // SCRUM-1460 · `extra` viaja UNA vez, de quien refresca a la ficha que sale de ese refresco. La
  // recarga siguiente no lo lleva: lo que dependía de él deja de pintarse.
  // SCRUM-1762ak · y sólo si esta ficha sigue en pantalla. Medido: con la red lenta, quien subía una foto y se iba a la lista se
  // encontraba el albarán pintado encima al llegar la respuesta.
  const recargar = async (extra) => (enPantallaEste() ? renderAlbaranDetailView(container, albaranId,
    { ...extra, avisoSiNoCarga: COPY_ALBARAN_SIN_REFRESCO }) : undefined);

  /**
   * SCRUM-379 · REFRESCAR DESPUÉS DE UNA ESCRITURA QUE YA SALIÓ BIEN.
   *
   * Aquí estaba el defecto: `recargar()` se llamaba **sin `await`**, así que su rechazo no entraba
   * en el `catch` del handler — se iba como promesa sin gestionar. Y el desenlace no era un mensaje
   * equivocado (eso es SCRUM-375): era **silencio**. El profesional hacía la acción, la escritura
   * ocurría, la pantalla no cambiaba, y lo natural es que la REPITIERA.
   *
   * Va SIEMPRE con `await` y **fuera del `try` de la escritura**: un fallo de lectura no es uno de
   * escritura. Y el rechazo se gestiona aquí dentro, de modo que la promesa que esta función
   * devuelve no puede quedar sin gestionar aunque alguien vuelva a olvidarse del `await`.
   */
  const refrescar = async (extra) => {
    let recargaOk = true;
    try { await recargar(extra); } catch { recargaOk = false; }
    const r = resultadoAccionAlbaran({ escrituraOk: true, recargaOk });
    if (r.texto) setStatus(r.tono, r.texto);
    return r;
  };

  // SCRUM-1374 · con la firma en la cola y esta ficha abierta, el drenado la sube y aquí seguía
  // «emitido», ofreciendo «Firmar aquí mismo». Un albarán que el servidor ya da por firmado no
  // tiene nada que esperar de la cola, y no escucha.
  //
  // SCRUM-1420 · si el aviso llega con el pad abierto no se repinta, pero SE RECUERDA: al cerrarse
  // el pad (`onClose`, más abajo) la ficha se pone al día. Antes se tiraba, y cerrar el pad dejaba
  // «emitido» con el servidor ya firmado.
  let subioConElPadAbierto = false;
  // SCRUM-1762bn · si YaQu la ha rechazado hay que volver a firmar: el aviso que acaba de pintarse, a la vista.
  const ensenarElRechazo = () => container.querySelector('[data-firma-rechazada]')?.scrollIntoView?.({ block: 'center' });
  if (alb.estado !== 'firmado' && typeof window.alConfirmarseFirmas === 'function') {
    const alSaberDeLaCola = async (firmas) => {
      // Esta ficha ya no es la que está en pantalla (se navegó, o se repintó): se suelta sola.
      if (container.querySelector('.detail-page') !== page) { dejar(); return; }
      if (!vieneEsteAlbaran(firmas, alb.id)) return;
      // 🔴 Con el pad abierto NO se repinta: alguien está firmando, o leyendo el aviso del pad.
      if (hayPadDeFirmaAbierto()) { subioConElPadAbierto = true; return; }
      // Por `refrescar`, como toda recarga de esta pantalla: la firma YA salió, y si la lectura
      // falla se dice eso, no se deja una promesa rechazada sin dueño (SCRUM-379).
      await refrescar();
      ensenarElRechazo();
    };
    const oyentes = [window.alConfirmarseFirmas(alSaberDeLaCola)];
    // SCRUM-1762bn · y si la rechaza: la ficha seguía diciendo que la firma estaba guardada en este móvil.
    if (typeof window.alRechazarseFirmas === 'function') oyentes.push(window.alRechazarseFirmas(alSaberDeLaCola));
    const dejar = () => oyentes.forEach((soltar) => soltar());
    dejarDeEscucharLaColaDelAlbaran = dejar;
  }

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ── CABECERA ────────────────────────────────────────────────────────────────────────────
  const head = document.createElement('div');
  head.className = 'detail-head';
  head.innerHTML =
    `<div><div class="detail-total-label">Albarán</div>` +
    `<h2 class="albf-numero">${esc(alb.numero || '—')}</h2></div>`;
  page.appendChild(head);

  // SCRUM-1983 ① · qué es este documento, en llano, justo debajo de su número.
  const contexto = document.createElement('p');
  contexto.className = 'albaran-contexto';
  contexto.dataset.albaranContexto = '1';
  contexto.textContent = TEXTO_QUE_ES_EL_ALBARAN;
  page.appendChild(contexto);

  // ── EL ESTADO, Y SUS DOS DERIVADOS ──────────────────────────────────────────────────────
  // El estado del MODELO es uno de tres (borrador|emitido|firmado). Lo demás que se enseña aquí
  // son DERIVADOS y se pintan como tales, no como estados: «enviado para firmar» y el estado de
  // facturación, que tiene TRES valores y por eso no se aplana a un sí/no.
  //
  // SCRUM-49d · «enviado para firmar» sólo si Meta lo ACEPTÓ o lo ENTREGÓ. `enviadoParaFirma` dice
  // que se INTENTÓ: su marca se escribe antes de llamar a Meta, y el 18-oct el #46 la llevaba con
  // los dos intentos en `failed`. Fallido, sin rastro o sin poder leerlo: no se afirma nada, y la
  // píldora no sale. Si el servidor no trae `entregaParaFirmar`, tampoco: no se sabe.
  const enviadoYAceptado = !!alb.enviadoParaFirma && !!alb.entregaParaFirmar
    && (alb.entregaParaFirmar.estado === 'entregado' || alb.entregaParaFirmar.estado === 'aceptado');
  // SCRUM-1663 · la MISMA píldora que la lista, pedida a la lista (`claseDeEstadoDeAlbaran`,
  // `albaranesView.js`): sin su color se leía como un rótulo suelto. Si no está, la neutra, que es
  // también lo que la lista le da a un estado que no conoce.
  const clasePildoraDeEstado = (estado) => (typeof window.claseDeEstadoDeAlbaran === 'function'
    ? window.claseDeEstadoDeAlbaran(estado) : 'status-pill status-pill-draft');
  // SCRUM-1663 · la de facturación, con el COLOR que le da la lista (`claseCobro`, `albaranesView.js`):
  // facturado en verde, en parte en ámbar.
  const clasePildoraDeFacturacion = (valor) => (valor === 'parcial'
    ? 'status-pill status-pill-pending' : 'status-pill status-pill-accepted');
  const chips = document.createElement('div');
  chips.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 16px';
  chips.innerHTML =
    `<span class="${clasePildoraDeEstado(alb.estado)}">${esc(alb.estado)}</span>` +
    (enviadoYAceptado ? '<span class="status-pill status-pill-pending">enviado para firmar</span>' : '') +
    // SCRUM-1375 · las mismas palabras que la fila «Facturación» de abajo. Un valor que no se
    // conoce no lleva píldora: la fila ya pinta su raya.
    (alb.estadoFacturacion !== 'sin_facturar' && textoDeFacturacion(alb.estadoFacturacion)
      ? `<span class="${clasePildoraDeFacturacion(alb.estadoFacturacion)}">${esc(textoDeFacturacion(alb.estadoFacturacion))}</span>` : '');
  page.appendChild(chips);

  // ── SCRUM-356 (H2) · DÓNDE ESTÁ LA FIRMA, que no es lo mismo que «guardada» ──────────────
  //
  // «Firmado» dice que hay firma; no dice si está a salvo. Un pro que lee «firmado» y se va de la
  // obra está suponiendo ③ —confirmada por el servidor—, y hasta que H3 encole eso es cierto,
  // porque hoy la firma va directa a la API. El día que haya cola dejará de serlo, y en silencio
  // si nadie lo pinta.
  //
  // La cola se CONSULTA, no se produce: encolar y drenar son de H3 (SCRUM-358). Y sólo puede
  // DEGRADAR a ①, nunca ascender — entre «el servidor lo tiene» y «este móvil cree que aún debe
  // subirlo», gana la lectura que no promete nada.
  // SCRUM-1353 · UNA caja para los dos casos que la pintan (firmado, y firma guardada en el móvil):
  // la segunda no trae un segundo estilo en línea — el trinquete de SCRUM-713c lo cazó en el CI.
  // SCRUM-1421 · su separación con la barra de acciones la da la clase (`styles.css`), no un estilo
  // en línea: lo que vaya en este sitio entra por aquí y hereda el mismo hueco.
  const cajaDeFirma = (html) => {
    const cajaFirma = document.createElement('div');
    cajaFirma.className = 'albaran-caja-firma';
    cajaFirma.innerHTML = html;
    page.appendChild(cajaFirma);
    return cajaFirma;
  };
  if (alb.estado === 'firmado') {
    let enCola = [];
    try {
      const cola = await window.leerFirmasPendientes();
      if (cola && cola.estado === window.GUARDADO) enCola = cola.firmas || [];
    } catch (_e) {
      // Sin almacén no hay cola que degrade nada: el estado lo declara el servidor, que ya habló.
    }
    cajaDeFirma(window.pintarEstadoDeFirma(
      window.estadoDeLaFirmaDelAlbaran(alb.id, true, enCola),
    ));
  }

  // ── SCRUM-1353 · SIN FIRMAR PARA EL SERVIDOR, PERO ESTE MÓVIL SABE ALGO MÁS ──────────────
  //
  // Dos hechos que sólo viven aquí, y que hasta hoy esta pantalla no contaba:
  //   · hay una firma de este albarán en la cola → la MISMA caja del estado ①, que es verdad
  //     palabra por palabra aunque el servidor siga diciendo «emitido»;
  //   · el servidor rechazó para siempre la que estaba en la cola → hay que volver a firmar.
  // Si ya volvió a firmar (hay una nueva en la cola), el rechazo es viejo y no se repite.
  let firmaGuardadaAqui = false;
  if (alb.estado !== 'firmado') {
    firmaGuardadaAqui = (await firmaDeEsteAlbaranEnCola(alb.id)) === true;
    if (firmaGuardadaAqui) {
      cajaDeFirma(window.pintarEstadoDeFirma(window.FIRMA_SOLO_EN_ESTE_MOVIL)).dataset.firmaGuardadaAqui = '1';
    } else {
      const rechazada = await avisoDeFirmaRechazada(alb.id);
      if (rechazada) {
        const aviso = document.createElement('div');
        aviso.className = 'alert warning';
        aviso.setAttribute('role', 'alert');
        aviso.dataset.firmaRechazada = '1';
        aviso.textContent = rechazada;
        // SCRUM-1376 · dentro del MISMO envoltorio que la caja de arriba: suelto en la página, su
        // borde tocaba la barra de acciones. Sin estilo nuevo: la separación es la que ya había.
        cajaDeFirma('').appendChild(aviso);
      }
    }
  }

  // ── ACCIONES · una primaria, dos secundarias, el resto en «⋮» ───────────────────────────
  // Se cuelga de la página más abajo, ya con los botones resueltos: el recordatorio de la copia
  // (SCRUM-1460) va justo encima y depende de cuáles se ofrecen.
  const acts = document.createElement('div');
  acts.className = 'job-doc-toolbar';

  // SCRUM-1762ak · UN ENVÍO CADA VEZ, con las piezas de Productos (SCRUM-1762y, `productsView.js`). Medido: el segundo clic de un
  // doble clic en «Enviar», ya sin la pregunta, caía en el botón que queda debajo —a 1280, «Facturar con el presupuesto», y
  // FACTURABA—; y con la red lenta se podía repetir la acción entera: dos WhatsApp, dos fotos, dos copias.
  let ultimoClic = null;
  page.addEventListener('click', (e) => { ultimoClic = e; }, true); // el de la caja de la pregunta también, que no nos llega
  const tragarElRepetido = (clic) => (clic && typeof tragarClicRepetido === 'function' ? tragarClicRepetido(clic) : () => {});
  const unEnvioCadaVez = async (boton, clic, envio) => {
    const soltar = typeof ocuparBoton === 'function' ? ocuparBoton(boton) : () => {};
    const acabar = tragarElRepetido(clic);
    enviando = true;
    try { await envio(); } finally {
      enviando = false;
      soltar();
      acabar();
      // El foco se quedaba en ninguna parte: la pregunta se va, o la ficha se repinta. Vuelve al mismo botón; si ya no está, al
      // «⋯» de donde salió o al primero de la barra. Si alguien se ha ido a otro sitio, no se le quita.
      const ficha = enPantallaEste();
      const barra = ficha && ficha.querySelector('.job-doc-toolbar');
      const ahora = document.activeElement;
      if (barra && (!ahora || ahora === document.body)) {
        const destino = barra.querySelector(`[data-accion="${boton.dataset.accion}"]`)
          || (boton.classList.contains('overflow-item') && barra.querySelector('.overflow-trigger')) || barra.querySelector('button');
        if (destino) destino.focus({ preventScroll: true });
      }
    }
  };

  // Solo la usa «Emitir»: su botón es el que se bloquea.
  const post = (ruta, body) => unEnvioCadaVez(acts.querySelector('[data-accion="btnEmitir"]'), ultimoClic, async () => {
    setStatus('info', TEXTO_PROCESANDO);
    const fin = ponerEnMarcha('emitir:' + alb.id); // SCRUM-1762ao
    try {
      await apiRequest(`/admin/albaranes/${alb.id}${ruta}`, {
        method: 'POST', body: body ? JSON.stringify(body) : undefined,
      });
      fin(true);
    } catch (e) {
      fin(false);
      // SCRUM-1983 · el 409 `albaran_sin_lineas` llega SIN `message` (#3117) y aquí se pintaba
      // «API 409…». El texto firmado (SCRUM-1673 c.21707) vive en `albaranAccion.js`, como en la
      // ficha del Trabajo: el mismo error dice lo mismo en las dos superficies que emiten.
      const sinLineas = typeof errorDeEmitirSinLineas === 'function' ? errorDeEmitirSinLineas(e?.data) : null;
      setStatus('error', sinLineas || mensajeParaPersona(e, TEXTO_ERROR_GENERICO)); // SCRUM-1233k
      return;
    }
    await refrescar();
  });

  /**
   * SCRUM-128 · LA COMPROBACIÓN VA JUNTO A LA LLAMADA, no en un helper.
   *
   * Un envío de WhatsApp responde **200 aunque Meta lo rechace**: el resultado viene DENTRO del
   * cuerpo. Dar por enviado lo que no salió es el fallo mudo que aquel ticket cerró — el pro cree
   * que su cliente tiene el parte y no lo tiene.
   *
   * Las dos primeras versiones de esta página lo escondieron: una dentro del `post` genérico y
   * otra dentro de un `enviar()`. Su guard cazó las dos, porque mide la distancia entre la RUTA y
   * la comprobación — y tiene razón más allá del guard: quien lee el handler tiene que ver que
   * aquí se comprueba, sin ir a buscarlo a otra función.
   */
  const mk = (id, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.accion = id;
    b.textContent = ROTULOS_ALBARAN[id] || TEXTO_ROTULO_SIN_MAPEAR;
    b.addEventListener('click', onClick);
    return b;
  };

  // SCRUM-49e · SI EL WHATSAPP «PARA FIRMAR» NO SALE, EL ENLACE SE PUEDE COPIAR.
  //
  // El aviso de fallo ya dice «Copia el enlace y mándaselo por SMS o llámale» (`sendOutcome.ts`), y
  // aquí no había nada que copiar. El token lo escribe el envío ANTES de llamar a Meta, así que tras
  // un fallo suele existir, pero la ficha que está en pantalla puede ser de antes del primer envío:
  // se RELEE. Sin token no se pinta nada — un enlace que no lleva a ningún sitio es peor que ninguno
  // (SCRUM-1233h). La barra es la compartida (`waFallbackBar`): sus textos, ninguno nuevo.
  // SCRUM-2202b · `noSeSabe`: puede haber salido, así que se copia el enlace pero no se ofrece reintentar.
  const ofrecerCopiarEnlaceDeFirma = async (noSeSabe = false) => {
    let token = null;
    try { token = (await apiRequest(`/admin/albaranes/${alb.id}`)).firmaToken || null; } catch { token = null; }
    if (!token || typeof waFallbackBar !== 'function') return;
    const box = (container.querySelector('.detail-page') || page).querySelector('.alb-status');
    if (!box || box.style.display === 'none') return;
    box.querySelectorAll('.wa-fallback-bar').forEach((b) => b.remove());
    const barra = waFallbackBar({
      link: location.origin + '/albaran/' + token,
      onRetry: noSeSabe ? null : () => {
        const b = (container.querySelector('.detail-page') || page).querySelector('[data-accion="btnEnviarFirmar"]');
        if (b) b.click();
      },
    });
    barra.querySelectorAll('button').forEach((b) => b.classList.add('job-toolbar-btn-44')); // SCRUM-1762ak · medían 30
    box.appendChild(barra);
  };

  // SCRUM-2169 · los dos WhatsApp de esta ficha preguntan antes, debajo de la barra (el «⋯» se cierra al pulsar).
  // Sin confirmar, o sin la pieza cargada, no sale nada.
  // SCRUM-2169c · el número no viaja con el albarán (SCRUM-1302 F): se pide a la ficha del cliente AL PULSAR. Si no
  // llega, la pregunta sale igual, solo con el nombre.
  const confirmarA = async (que, junto) => {
    const cli = alb.customer || {};
    const acabar = tragarElRepetido(ultimoClic); // SCRUM-1762ak · el botón se esconde y el de al lado ocupa su sitio
    let ficha = null;
    if (cli.id) {
      junto.disabled = true;
      setStatus('info', TEXTO_PROCESANDO, { quieta: true });
      try { ficha = await apiRequest(`/admin/customers/${cli.id}`); } catch { ficha = null; }
      setStatus('info', '');
      junto.disabled = false;
    }
    acabar();
    return typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
      que, canal: 'whatsapp', nombre: cli.name, contacto: window.numeroDeWhatsApp(ficha), junto, donde: acts,
    });
  };

  // SCRUM-2202b · si no se sabe si salió, se dice eso, en ámbar, y devuelve `true`. Un no claro lo dice cada botón como siempre.
  const decirQueNoSeSabe = (texto) => {
    setStatus('error', texto, { noSeSabe: true });
    return true;
  };
  const noSeSabeSiSalio = (d) => !!d && d.error === 'envio_sin_confirmar' && decirQueNoSeSabe(mensajeParaPersona({ data: d }, ENVIO_NO_SE_SABE.albaran));
  // Sin respuesta (plazo o red), o un 5xx sin motivo: no se sabe si salió (SCRUM-2202g). Un rechazo claro no entra aquí.
  const seAcaboElPlazo = (e) => envioSinRespuestaClara(e) && decirQueNoSeSabe(ENVIO_NO_SE_SABE.albaran);

  // Los handlers son los MISMOS endpoints que usaba la fila del Trabajo: la página no inventa
  // caminos nuevos, se lleva los que ya existían.
  const botones = {
    // SCRUM-1748 (c.22021) · emitir fija los datos del cliente: se pregunta antes, debajo de la barra. Sin la
    // pieza cargada no se emite.
    btnEmitir: () => mk('btnEmitir', async (ev) => {
      tragarElRepetido(ev)(); // SCRUM-1762ak · el segundo clic abría «Firmar aquí mismo» encima de la pregunta
      const confirmado = typeof window.confirmarEmision === 'function'
        && await window.confirmarEmision({ junto: ev.currentTarget, donde: acts });
      if (!confirmado) return;
      await post('/emitir');
    }),
    btnEnviarFirmar: () => mk('btnEnviarFirmar', async (ev) => {
      const boton = ev.currentTarget;
      if (!await confirmarA('albaranAFirmar', ev.currentTarget)) return;
      await unEnvioCadaVez(boton, ultimoClic, async () => {
        setStatus('info', TEXTO_PROCESANDO);
        let d;
        try {
          d = await apiRequest(`/admin/albaranes/${alb.id}/enviar-para-firmar`, { method: 'POST' });
          if (noSeSabeSiSalio(d)) { await ofrecerCopiarEnlaceDeFirma(true); return; }
          if (waSendFailed(d)) { setStatus('error', d?.message || TEXTO_ERROR_GENERICO); await ofrecerCopiarEnlaceDeFirma(); return; }
        } catch (e) {
          if (seAcaboElPlazo(e)) { await ofrecerCopiarEnlaceDeFirma(true); return; }
          setStatus('error', mensajeParaPersona(e, TEXTO_ERROR_GENERICO)); // SCRUM-1233k
          await ofrecerCopiarEnlaceDeFirma();
          return;
        }
        // SCRUM-379 · el WhatsApp YA SALIÓ. Repetir esto manda un segundo aviso al cliente y quema
        // una de sus tres plazas diarias de J6, así que el silencio de antes no era gratis.
        await refrescar();
        if (d?.sent === true) showToast(TEXTO_ENVIADO_PARA_FIRMAR); // SCRUM-2202e · solo si el servidor dice que salió
      });
    }),
    // ⚠️ LOS DOS PUENTES QUE QUEDAN, y son un CONTRATO con la fila del Trabajo.
    //
    // `btnFacturar` y `btnEditarLineas` no hacen el trabajo: llevan al Trabajo, donde SÍ está el
    // mecanismo. Sus dos hojas (`openFacturarParcialSheet`, `openAlbEditorSheet`) viven ANIDADAS
    // dentro de `renderJobDetailView` — medido: columna 2, no son globales — así que desde aquí
    // no se pueden invocar sin sacarlas antes, y eso es un refactor de otra pantalla (y el de
    // facturar toca el camino del dinero).
    //
    // Consecuencia dura, y por eso está escrita: mientras estos dos naveguen, la fila NO puede
    // quedarse solo con el enlace — tiene que conservar «Editar líneas» y «Facturar parte» o
    // estos botones se convierten en callejones sin salida. Lo vigila
    // `tests/scrum302-sin-callejones.test.mjs`, que lo DERIVA de este fichero: no es una promesa
    // de comentario.
    btnFacturar: () => mk('btnFacturar', () => {
      if (window.renderAppView) window.renderAppView('jobs-detail', { jobId: alb.job?.id });
    }),
    /**
     * SCRUM-290 (A0.4) · CONVERTIR EN FACTURA. Cantidades del parte, precios del presupuesto
     * firmado — y lo añadido en obra NO se factura: el backend crea un presupuesto adicional que
     * el cliente firma.
     *
     * El aviso de lo que quedó fuera se pinta SIEMPRE que venga, incluso con la factura emitida
     * bien: es la mitad de la información y callarla dejaría al profesional creyendo que ha
     * facturado todo lo que hizo.
     */
    btnConvertirFactura: () => {
      const convertirEnFactura = async () => {
        setStatus('info', ESTADO_CONVIRTIENDO);
        const fin = ponerEnMarcha('convertir:' + alb.id);
        let d;
        try {
          d = await apiRequest(`/admin/albaranes/${alb.id}/convertir-en-factura`, { method: 'POST' });
          fin(true);
        } catch (e) {
          fin(false);
          // Los motivos del 409 son diagnóstico y vienen en claro: se enseñan tal cual porque
          // «no se pudo» sin decir por qué obliga a adivinar si falta el presupuesto o las líneas.
          const motivos = e?.data?.motivos;
          setStatus('error', Array.isArray(motivos) && motivos.length
            ? motivos.join(' · ')
            : mensajeParaPersona(e, TEXTO_ERROR_GENERICO)); // SCRUM-1233k
          return false;
        }
        // SCRUM-379 · el refresco va FUERA del `try` de la escritura, y por `refrescar` —nunca por
        // `recargar()` a pelo—. Aquí pesa más que en ningún otro sitio de esta pantalla: LA FACTURA
        // YA ESTÁ EMITIDA y no se puede borrar (regla 29). Si el rechazo del refresco se fuera como
        // promesa sin gestionar, el profesional no leería nada, la pantalla no cambiaría y lo
        // natural sería que repitiese — emitiendo una segunda factura que tampoco se puede deshacer.
        await refrescar();
        // El aviso de lo que quedó fuera va DESPUÉS del refresco, que pinta su propio estado: antes,
        // lo borraría, y el profesional se quedaría creyendo que facturó todo lo que hizo.
        if (Array.isArray(d?.paraAdicional) && d.paraAdicional.length) {
          setStatus('info', TEXTO_PROCESANDO);
        }
        return true;
      };
      const boton = mk('btnConvertirFactura', async (ev) => {
        let hecha = false;
        await unEnvioCadaVez(boton, ev, async () => { hecha = await convertirEnFactura(); });
        if (hecha) boton.disabled = true; // SCRUM-1762ao · hecha y sin poder repintar: no se ofrece otra vez
      });
      seguirEnMarcha('convertir:' + alb.id, boton, boton.textContent);
      return boton;
    },
    // FIRMAR ES DE VERDAD AQUÍ. El rótulo aprobado dice «aquí mismo» y tiene que ser cierto: un
    // botón que promete firmar y te manda a otra pantalla a buscar otro botón es peor que no
    // tenerlo. El componente de firma ya es global (`signaturePad.js`), así que esto es la MISMA
    // mecánica en otra superficie, no una nueva.
    btnFirmarAqui: () => mk('btnFirmarAqui', async () => {
      if (!window.openSignaturePad) { setStatus('error', 'El componente de firma no está cargado.'); return; }
      // SCRUM-1353 · firmar encima de una firma guardada la REEMPLAZA (la clave de la cola es por
      // albarán). Se puede —un cliente que firmó mal en un sótano tiene que poder repetir—, pero
      // no en silencio. Se pregunta a la cola EN EL CLIC y no al pintar: quien firma sin red y
      // cancela el pad sigue en esta misma pantalla, que se pintó cuando aún no había nada.
      if ((await firmaDeEsteAlbaranEnCola(alb.id)) === true && !window.confirm(TEXTO_YA_HAY_FIRMA_GUARDADA)) return;
      // ── SCRUM-1991 · DESDE EL BORRADOR, LA FICHA ENCADENA EMITIR → FIRMAR ──────────────────────
      //
      // Decisión del fundador por botón (8-dic 17:29Z, DISEÑO-1984 «encadenar»). La Parte L no
      // cambia: `borrador → firmado` NO existe. Se recorren las dos transiciones que sí existen, y
      // en este orden: PRIMERO firma el cliente en el pad (sin escribir nada), y SÓLO al confirmar
      // se emite y se sube la firma. Si se echa atrás, el albarán sigue en borrador, como si nada.
      //
      // Sin líneas, `emitir` es un 409 `albaran_sin_lineas` seguro (#3117): se dice ANTES de abrir
      // el pad, con el texto firmado, para no pedirle al cliente una firma que no va a ninguna parte.
      const desdeBorrador = alb.estado === 'borrador';
      if (desdeBorrador && !(Array.isArray(alb.lineas) && alb.lineas.length)
        && typeof errorDeEmitirSinLineas === 'function') {
        setStatus('error', errorDeEmitirSinLineas({ error: 'albaran_sin_lineas' }));
        return;
      }
      // Emitir es idempotente en el servidor, pero si ya salió en ESTE pad no se repite: un
      // reintento de la firma (fallo de red en el segundo paso) sólo reintenta la firma.
      let emitidoEnEstePad = false;
      // SCRUM-307 (T6) · para que el pad se entere si esta firma sube desde la cola.
      const documento = { tipo: 'albaran', id: alb.id };
      window.openSignaturePad({
        title: 'Firma del cliente',
        documento,
        // SCRUM-1215 · el albarán no pasaba pista y vivía de la del pad por defecto, que era ésta.
        // La del pad ha pasado a no nombrar a nadie (c.18205); aquí firma el cliente, y se dice.
        hint: PISTA_FIRMA_DEL_CLIENTE,
        // ── SCRUM-466 · EL FIRMANTE VE LO QUE FIRMA ──────────────────────────────────────
        //
        // Medido en SCRUM-463: desde aquí se firmaba SIN VER NADA del albarán. Esta pantalla ni
        // siquiera leía `alb.lineas` —cero apariciones en código—, así que el cliente ponía su
        // firma sobre un documento que no tenía delante. Un albarán firmado sirve para ganar la
        // discusión de «yo no pedí eso»; si quien firma no vio las líneas, prueba mucho menos de
        // lo que le vendemos al profesional.
        //
        // Se le pasan los CUATRO que ya sellamos en v:3 —líneas, cliente, fecha y lugar—, porque
        // «no se sella lo que no se enseña, y no se enseña menos de lo que se sella».
        //
        // 🔴 Y NI UN IMPORTE: no se pasa `precioUnitario`, ni `totales`, ni `modoValoracion`. Que
        // no LLEGUEN hasta aquí es lo que hace imposible que se pinten por descuido, igual que en
        // SCRUM-452 con el PDF.
        //
        // ⚠️ SCRUM-468 · ESTO **DIVERGE A PROPÓSITO** DEL ENLACE REMOTO, que desde hoy SÍ enseña
        // importes. No es un olvido y no se «unifica» (decisión del fundador, 11-ago-2026):
        //
        //   · en el enlace remoto firma **el cliente** —le llegó a su WhatsApp—, y no puede firmar
        //     viendo menos de lo que se sella: su PDF lleva Base y Total;
        //   · **aquí firma quien esté delante** —el portero, la pareja, el encargado— y enseñarle
        //     precios es revelar condiciones comerciales a un tercero. Lo que se firma en obra
        //     acredita la **ENTREGA**, no el precio.
        //
        // Fijado en `tests/scrum468-firma-ve-lo-que-firma.test.mjs`, con el motivo dentro del rojo.
        albaran: {
          cliente: (alb.customer && alb.customer.name) || '',
          // SCRUM-1762bs · el día que dirá el papel: el de entrega escrito (un DÍA, en UTC) o, sin él, `fecha`.
          fecha: alb.fechaEntrega ? new Date(alb.fechaEntrega).toLocaleDateString('es-ES', { timeZone: 'UTC' })
            : alb.fecha ? new Date(alb.fecha).toLocaleDateString('es-ES') : '',
          lugar: alb.lugarEntrega || '',
          lineas: (Array.isArray(alb.lineas) ? alb.lineas : [])
            .map((l) => ({ concepto: l && l.concepto, cantidad: l && l.cantidad, unidad: l && l.unidad })),
        },
        // SCRUM-300 (C5): QUIÉN firma y EN CALIDAD DE QUÉ. `sugerencia` es eso —una sugerencia—:
        // el campo se pinta VACÍO y el chip lo rellena de un toque. Prerrellenarlo pondría en
        // boca del firmante una declaración que no ha hecho; si firma el encargado y nadie lo
        // corrige, guardaríamos un nombre falso.
        //
        // ⚠️ Las dos ramas de C5 cablearon esto en `jobDetailView.js`, que era donde vivía el
        // botón cuando se escribieron. SCRUM-302 lo trajo aquí: el rótulo aprobado promete
        // «aquí mismo». Va donde está el botón hoy, no donde estaba.
        firmante: { sugerencia: (alb.customer && alb.customer.name) || '' },
        onConfirm: async (dataUri, declaracion) => {
          // SCRUM-404 · EL ERROR SUBE, y ése es el mecanismo entero: el pad NO cierra hasta que
          // esto resuelve, así que un fallo deja el trazo en pantalla y se reintenta sin pedirle
          // al cliente que firme otra vez.
          //
          // ⚠️ Antes hacía `setStatus(...); return;`: se tragaba el error, el pad ya se había
          // cerrado antes de llamar aquí, y la firma se perdía.
          // SCRUM-358 (H3 · fase 2) · LA FIRMA ENTRA EN LA COLA ANTES DE INTENTAR SUBIR.
          //
          // El orden no es indiferente: si se subiera primero y se encolara al fallar, habría una
          // ventana en la que el proceso puede morir —el pro cierra la app, iOS la mata— con la
          // firma ni subida ni encolada. Y esa ventana no dura milisegundos: el POST de firmar no
          // tiene plazo (el de SCRUM-451 cubre sólo GET), así que contra una red que acepta y no
          // entrega no vuelve nunca. Dura lo que el pro tarde en cerrar la aplicación.
          //
          // El riesgo del orden elegido es el fantasma —encolada y ya subida—, y lo para el propio
          // servidor: `firmado` es terminal y devuelve 409 `albaran_locked` sin escribir nada.
          //
          // 🔴 Y SCRUM-404 SIGUE MANDANDO: el error SUBE. Que la firma esté a salvo en la cola no
          // autoriza a cerrar el pad en silencio — el pro se iría creyendo que subió, que es
          // exactamente el fallo mudo que el bloque H existe para evitar. Sin confirmación del
          // servidor no hay ③, así que se relanza el mensaje aprobado y el trazo sigue en pantalla.
          // SCRUM-1991 · el primer paso del encadenado. Si falla, el error SUBE (SCRUM-404) y el
          // trazo sigue en el pad: no se ha escrito nada, el albarán sigue en borrador.
          if (desdeBorrador && !emitidoEnEstePad) {
            try {
              await apiRequest(`/admin/albaranes/${alb.id}/emitir`, { method: 'POST' });
            } catch (e) {
              const sinLineas = typeof errorDeEmitirSinLineas === 'function' ? errorDeEmitirSinLineas(e && e.data) : null;
              throw new Error(sinLineas || mensajeDeFalloAlFirmar(e));
            }
            emitidoEnEstePad = true;
          }
          const cuerpo = Object.assign({ signatureData: dataUri }, declaracion || {});
          let resultado;
          try {
            resultado = await window.firmarConRedDeSeguridad(alb.id, cuerpo, () =>
              apiRequest(`/admin/albaranes/${alb.id}/firmar`, {
                method: 'POST',
                body: JSON.stringify(cuerpo),
              }));
          } catch (e) {
            throw new Error(mensajeDeFalloAlFirmar(e));
          }
          if (resultado.estado !== window.FIRMA_A_SALVO) {
            throw new Error(mensajeDeFalloAlFirmar(resultado.error, { encolada: resultado.encolada }));
          }
          // SCRUM-379 · el peor de los cinco para el profesional, aunque los datos aguanten: sin
          // aviso vuelve a pulsar «Firmar aquí mismo», le pide al cliente que firme POR SEGUNDA VEZ
          // delante de él, y al terminar lee «Este albarán ya está firmado» (409). Ningún dato
          // roto y la peor escena. «Inocuo en datos» no es inocuo.
          //
          // SCRUM-1460 · y la ficha que sale de ESTE refresco es la única que recuerda la copia.
          await refrescar({ recienFirmadoEnElPad: true });
        },
        // SCRUM-1420 · el pad avisa al cerrarse, por el camino que sea y ya fuera del DOM (contrato
        // en `docs/master/SCRUM-1420.md`). Sólo se lee si la cola avisó mientras estaba abierto, y
        // sólo si esta ficha sigue siendo la de pantalla: tras confirmar con éxito ya se repintó.
        onClose: async () => {
          // SCRUM-1991 · emitido en este pad y la firma no llegó a subir (se cerró tras un fallo): el
          // albarán ya es `emitido` (estado legítimo, editable y firmable) y la ficha decía borrador.
          if (emitidoEnEstePad && !subioConElPadAbierto && container.querySelector('.detail-page') === page) {
            await refrescar();
            return;
          }
          if (!subioConElPadAbierto) return;
          subioConElPadAbierto = false;
          if (container.querySelector('.detail-page') !== page) return;
          // SCRUM-1460 (c.18374) · también aquí se recuerda la copia: la firma subió por la cola,
          // que no envía nada, y quien cierra el pad está mirando la ficha.
          await refrescar({ recienFirmadoEnElPad: true });
          ensenarElRechazo();
        },
      });
    }),
    btnPdf: () => mk('btnPdf', () => window.open(`/admin/albaranes/${alb.id}/pdf`, '_blank')),
    btnWhatsApp: () => mk('btnWhatsApp', async (ev) => {
      const boton = ev.currentTarget;
      if (!await confirmarA('albaran', ev.currentTarget)) return;
      await unEnvioCadaVez(boton, ultimoClic, async () => {
        setStatus('info', TEXTO_PROCESANDO);
        let d;
        try {
          d = await apiRequest(`/admin/albaranes/${alb.id}/enviar-whatsapp`, { method: 'POST' });
          if (noSeSabeSiSalio(d)) return;
          if (waSendFailed(d)) { setStatus('error', d?.message || TEXTO_ERROR_GENERICO); return; }
        } catch (e) {
          if (seAcaboElPlazo(e)) return;
          setStatus('error', mensajeParaPersona(e, TEXTO_ERROR_GENERICO)); // SCRUM-1233k
          return;
        }
        await refrescar({ copiaRecienEnviada: !!d && d.sent === true }); // SCRUM-1762bu · su fila se escribe sin esperarla: esta lectura puede no verla aún
        if (d && d.sent === true) showToast(TEXTO_ALBARAN_ENVIADO); // solo si el servidor dice que salió
      });
    }),
    btnEditarLineas: () => mk('btnEditarLineas', () => {
      if (window.renderAppView) window.renderAppView('jobs-detail', { jobId: alb.job?.id });
    }),
    // La foto también se sube aquí, por el endpoint de siempre.
    btnFoto: () => mk('btnFoto', (ev) => {
      const boton = ev.currentTarget;
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/jpeg,image/png,image/webp';
      input.style.display = 'none';
      page.appendChild(input);
      // SCRUM-2045 · la foto se REDUCE antes de subir (`fotoParaGuardar(file, 'obra')`, expensesView.js:
      // 1600 px en JPEG a 0,8, la pequeña tal cual). Ya NO se mira el peso del fichero ELEGIDO: la foto de un
      // móvil de 16 MP pesa 6,9 MB y se rechazaba aunque reducida cabe de sobra. Lo que se manda no pasa de
      // 1,5 MB (`FOTO_TECHO_DATAURI`), y el tope de 5 MB lo sigue poniendo el servidor (413).
      input.addEventListener('change', () => unEnvioCadaVez(boton, null, async () => { // SCRUM-1762ak
        const file = input.files && input.files[0];
        if (!file) return;
        let data;
        setStatus('info', TEXTO_PROCESANDO);
        try {
          data = await fotoParaGuardar(file, 'obra');
        } catch {
          setStatus('error', 'No se pudo subir la foto.');
          input.value = '';
          return;
        }
        const mime = (/^data:([^;,]+)[;,]/.exec(String(data)) || [])[1] || file.type;
        let subida;
        try {
          subida = await apiRequest(`/admin/albaranes/${alb.id}/fotos`, {
            method: 'POST', body: JSON.stringify({ data, mime }),
          });
        } catch (e) {
          setStatus('error', mensajeParaPersona(e, 'No se pudo subir la foto.')); // SCRUM-1233l
          return;
        }
        // SCRUM-379 · el residuo más difícil de deshacer de los cinco: cada POST crea un
        // Attachment, y hoy NO hay borrado de fotos en ningún sitio del producto (solo
        // `GET /admin/attachments/:id`). Una foto subida dos veces se queda en el albarán y
        // gasta una de las 10 plazas. Y la señal que el pro busca para saber si funcionó son
        // justo las miniaturas que la recarga fallida no llega a pintar. (SCRUM-382 decide qué
        // hacer con las duplicadas que ya existan; aquí se corta que se sigan creando así.)
        await refrescar();
        if (subida && !subida.already) showToast(TEXTO_FOTO_ANADIDA); // `already`: esa foto ya estaba, no se ha añadido ninguna
      }));
      input.click();
    }),
    // SCRUM-302 · duplicar: el POST crea el parte nuevo y se navega a EL, no al original —
    // quedarse en el de ayer haria pensar que no ha pasado nada.
    btnDuplicar: () => mk('btnDuplicar', async (ev) => {
      await unEnvioCadaVez(ev.currentTarget, ev, async () => { // SCRUM-1762ak
        setStatus('info', TEXTO_PROCESANDO);
        try {
          const copia = await apiRequest(`/admin/albaranes/${alb.id}/duplicar`, { method: 'POST' });
          // SCRUM-1762bd · si se ha ido a otra pantalla no se le mueve de allí: se le dice que está creado.
          if (!enPantallaEste()) { showToast(COPY_DUPLICADO_CREADO); return; }
          // El aviso tiene que sobrevivir a la navegación: un `setStatus` aquí se pierde al
          // re-renderizar. Marca de UN SOLO USO, que la vista consume al montar.
          if (window.appState) window.appState.avisoDuplicado = true;
          if (window.renderAppView) window.renderAppView('albaran-detail', { albaranId: copia.id });
        } catch (e) { setStatus('error', mensajeParaPersona(e, TEXTO_ERROR_GENERICO)); } // SCRUM-1233l
      });
    }),
    btnVerTrabajo: () => mk('btnVerTrabajo', () => {
      if (window.renderAppView) window.renderAppView('jobs-detail', { jobId: alb.job?.id });
    }),
  };

  // El CONTEXTO de la primaria contextual: facturar solo es el siguiente paso si el albarán lleva
  // precios y queda algo pendiente. Sale del derivado de TRES valores, no de un booleano.
  //
  // 🔴 SCRUM-895 · ESTE DERIVADO ESTUVO ESCRITO DOS VECES, y por eso se arregla aquí.
  //
  // SCRUM-831 sacó `ctxAlbaranDeFila` a `albaranAccion.js` para que las TRES superficies —la
  // lista de Albaranes, la ficha del Trabajo y esta pantalla— preguntaran al mismo sitio, pero
  // esta pantalla se quedó con su copia inline: mismas condiciones, mismo criterio, otro fichero.
  // Mientras fueron idénticas no se notó. Al añadir la condición del modo de emisión dejarían de
  // serlo, y la lista escondería el botón imposible mientras el detalle lo seguiría ofreciendo
  // —o al revés, según a quién le tocara el siguiente arreglo—. Dos resolutores de la misma ley
  // es justo el defecto que `albaranAccion.js` vino a cerrar.
  //
  // ⚠️ Sin contexto se OCULTAN las dos primarias contextuales, que es como falla el resto de esta
  // pantalla (`destinoEfectivo` devuelve `'oculta'` ante una condición que nadie sabe responder).
  // Un respaldo que recalculara el criterio aquí volvería a abrir la segunda fuente.
  const ctx = typeof ctxAlbaranDeFila === 'function' ? ctxAlbaranDeFila(alb) : {};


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

  // SCRUM-1899 P4 · el callejón (firmado, sin precios, sin presupuesto) se DICE. El criterio vive
  // en `albaranAccion.js`, junto a `sin-valorar-convertible`, del que es la negación.
  const sinSalidaDeFactura = typeof window.albaranFirmadoSinSalidaDeFactura === 'function'
    && window.albaranFirmadoSinSalidaDeFactura(alb);

  const cubos = { primaria: [], secundaria: [], overflow: [] };
  for (const accion of (window.ALBARAN_ACTION_REGISTRY || [])) {
    const destino = window.destinoEfectivo(accion, alb.estado, ctx);
    if (destino === 'oculta' || destino === 'seccion-propia') continue;
    // SCRUM-1899 P4 · en el callejón «Ver trabajo» sale del «⋮» y va DENTRO de la franja que lo
    // explica (abajo): es la salida, y una salida escondida en un menú es otra vez el silencio.
    // Mismo botón y misma navegación (`botones.btnVerTrabajo`); sólo cambia dónde se pinta.
    if (accion.id === 'btnVerTrabajo' && sinSalidaDeFactura) continue;
    // SCRUM-1353 · con una firma de este albarán ya guardada en el móvil no se ofrece mandarlo a
    // firmar por WhatsApp: serían dos firmas compitiendo en dos dispositivos, y desde aquí la otra
    // no se ve. «Firmar aquí mismo» se queda (avisa antes de reemplazar).
    if (accion.id === 'btnEnviarFirmar' && firmaGuardadaAqui) continue;
    const crear = botones[accion.id];
    if (!crear) continue; // acción declarada sin botón: la caza el guard, no se inventa aquí
    const b = crear();
    // SCRUM-1665 · la primaria de la pantalla nunca usa la variante pequeña (DESIGN.md §5, SCRUM-412).
    b.className = destino === 'primaria' ? 'btn-primary'
      : (destino === 'secundaria' ? 'btn-secondary btn-sm' : 'btn-ghost btn-sm');
    // SCRUM-786 (AB6): «Emitir» es irreversible (regla 29) — objetivo táctil de 44px, solo este
    // botón del carrusel, sin tocar el resto de acciones ni `.btn-sm` en general.
    if (accion.id === 'btnEmitir') b.classList.add('accion-irreversible-btn-44');
    if (accion.id === 'btnEmitir') seguirEnMarcha('emitir:' + alb.id, b, b.textContent); // SCRUM-1762ao · la ficha se ha vuelto a pintar
    // SCRUM-786d · re-medido el 19-oct (ESTADO-DEL-PRODUCTO.md, tras el cambio a rejilla de 1206e):
    // «Descargar PDF» y «Editar líneas» siguen a 30 px. Mismo opt-in de SCRUM-962/1172
    // (`job-toolbar-btn-44`), sin tocar `.btn-sm` global ni `styles.css` (es de S2).
    // SCRUM-1762ak · «Enviar por WhatsApp», que medía 30, igual.
    if (accion.id === 'btnPdf' || accion.id === 'btnEditarLineas' || accion.id === 'btnWhatsApp') b.classList.add('job-toolbar-btn-44');
    // SCRUM-1983 · «Firmar aquí mismo» entra en la barra del borrador (1991) y es el botón que se pulsa
    // con el cliente delante: mismo opt-in de 44 px que sus vecinas (medido a 30,5 sin él, banco 1983).
    if (accion.id === 'btnFirmarAqui') b.classList.add('job-toolbar-btn-44');
    cubos[destino].push(b);
  }

  // ── SCRUM-1460 · EL RECORDATORIO DE LA COPIA, encima de los botones que nombra ──────────
  // Se decide con los botones YA resueltos, no con una segunda lectura del registro: el texto
  // manda a pulsar uno, y tiene que ser uno que esté en la barra.
  const enLaBarra = (id) => [...cubos.primaria, ...cubos.secundaria, ...cubos.overflow]
    .some((b) => b.dataset.accion === id);
  const deLaCopia = {
    recienFirmadoEnElPad: opciones.recienFirmadoEnElPad,
    copiaFirmada: alb.copiaFirmada,
    estado: alb.estado,
    ofreceEnviarPorWhatsApp: enLaBarra('btnWhatsApp'),
    ofreceDescargarPdf: enLaBarra('btnPdf'),
    clienteConWhatsApp: ctx['cliente-con-whatsapp'],
  };
  const copia = recordatorioDeLaCopia(deLaCopia) || (opciones.copiaRecienEnviada === true ? null : avisoDeLaCopiaFirmada(deLaCopia));
  if (copia) {
    const aviso = document.createElement('div');
    aviso.className = 'alert ' + copia.tono;
    aviso.setAttribute('role', 'status');
    aviso.dataset.copiaSinEnviar = copia.via;
    aviso.textContent = copia.texto;
    // En el envoltorio de la caja «A salvo», como el rechazo (SCRUM-1376): sin estilo nuevo.
    cajaDeFirma('').appendChild(aviso);
  }
  // SCRUM-1899 P4 · LA FRANJA HONESTA, encima de la barra: el texto firmado y su salida.
  if (sinSalidaDeFactura && botones.btnVerTrabajo) {
    const franja = document.createElement('div');
    franja.className = 'alert info';
    franja.setAttribute('role', 'status');
    franja.dataset.albaranSinSalidaDeFactura = '1';
    const texto = document.createElement('p');
    // FIRMADO: SCRUM-1656 c.23171 (uso nº45 de la delegación, opción C elegida por el fundador),
    // literal de S4 con la letra intacta. EN LÍNEA y no en una constante, para que el censo de
    // SCRUM-601 lo LEA (precedente de SCRUM-1780). El botón es «Ver trabajo», que ya existe en la
    // casa (`ROTULOS_ALBARAN.btnVerTrabajo`) y se reutiliza, como pide esa misma firma.
    texto.textContent = 'Este albarán va sin precios y su trabajo no tiene presupuesto firmado: desde aquí no se puede facturar.';
    franja.appendChild(texto);
    const ver = botones.btnVerTrabajo();
    // En el callejón ES la primaria de la pantalla (la única salida): sin `btn-sm`, como el CTA del
    // Trabajo en SCRUM-380 — lo exige `scrum412-primaria-nunca-es-sm`.
    ver.className = 'btn-primary';
    franja.appendChild(ver);
    page.appendChild(franja);
  }
  page.appendChild(acts);

  const avisoA = avisoEstadoNoReconocido(document, window.ALBARAN_ACTION_REGISTRY || [], alb.estado);
  if (avisoA) acts.appendChild(avisoA);
  for (const b of cubos.primaria) acts.appendChild(b);
  for (const b of cubos.secundaria) acts.appendChild(b);
  if (cubos.overflow.length) {
    acts.appendChild(typeof overflowMenu === 'function'
      ? overflowMenu(cubos.overflow)
      : (() => { const d = document.createElement('div'); cubos.overflow.forEach((b) => d.appendChild(b)); return d; })());
  }

  // ── SCRUM-1983 ② · EL PORQUÉ DE «EMITIR», debajo de la barra y atado al botón ──────────────
  // Sólo en borrador, y sólo si la barra ofrece los DOS botones que el texto nombra: decir que
  // «Firmar aquí mismo» hace las dos cosas sin ese botón a la vista sería mandar a buscar uno que no
  // está. Va por `aria-describedby`, así que un lector de pantalla lo oye al llegar a «Emitir».
  const btnEmitirEnLaBarra = cubos.primaria.find((b) => b.dataset.accion === 'btnEmitir');
  if (alb.estado === 'borrador' && btnEmitirEnLaBarra && enLaBarra('btnFirmarAqui')) {
    const porque = document.createElement('p');
    porque.className = 'albaran-porque-emitir';
    porque.id = `albaran-porque-emitir-${alb.id}`;
    porque.dataset.albaranPorqueEmitir = '1';
    porque.textContent = TEXTO_POR_QUE_EMITIR;
    btnEmitirEnLaBarra.setAttribute('aria-describedby', porque.id);
    page.appendChild(porque);
  }

  // ── SCRUM-302 · EL AVISO DEL DUPLICADO, al aterrizar ────────────────────────────────────
  //
  // 🔴 POR QUÉ HACE FALTA: al duplicar un albarán FIRMADO se aterriza en el duplicado, y la única
  // señal de que la firma NO ha viajado es el chip `borrador`. Hay que DEDUCIRLO — medido: esta
  // página **no pinta la firma en ningún estado**, así que ni siquiera queda un hueco donde antes
  // se veía. Duplicar un documento firmado y que el resultado no diga que la firma no viajó es la
  // clase de silencio que alguien descubre el día que enseña el papel equivocado.
  //
  // ⚠️ ESTO ES UN PARCHE SOBRE UN HUECO, NO SU SOLUCIÓN. Que la firma se vea en esta página es
  // `FIRMADO POR`, y eso es **SCRUM-300** (bloque C5, bloqueado por su migración). Cuando 300
  // entre, este aviso sigue siendo útil, pero el problema de fondo se arregla allí — que nadie lea
  // esto dentro de dos meses y crea que está resuelto.
  //
  // Se consume la marca (un solo uso): si se quedara puesta, el aviso reaparecería en cada visita
  // a la ficha, y un aviso permanente deja de leerse.
  if (window.appState && window.appState.avisoDuplicado) {
    window.appState.avisoDuplicado = false;
    setStatus('info', COPY_DUPLICADO_CREADO);
  }

  // ── SCRUM-1661 · LAS LÍNEAS DEL ALBARÁN, Y SU TOTAL ─────────────────────────────────────
  // Va FUERA del rail, a propósito: el enlace al presupuesto cuelga del rail y unas líneas pegadas a
  // él se leerían como procedencia (`tests/scrum302-presupuesto-y-fotos.test.mjs`).
  //
  // SCRUM-1983 ③④ · EL CUERPO, COMO EL PARTE: las líneas en su tarjeta a la izquierda y los datos del
  // trabajo en una tarjeta lateral a la derecha (`.detail-cuerpo--con-rail`, la rejilla de SCRUM-316
  // que ya usa la ficha del Trabajo). Hasta hoy el rail colgaba de la página, debajo de las líneas,
  // en una rejilla a todo el ancho: «una fila perdida». En el móvil va UNA columna, las líneas
  // primero: es lo que se firma. La forma, en `styles.css` (bloque SCRUM-1983): ni un estilo en línea.
  const cuerpo = document.createElement('div');
  cuerpo.className = 'detail-cuerpo detail-cuerpo--con-rail albaran-cuerpo';
  page.appendChild(cuerpo);
  cuerpo.appendChild(pintarLineasDelAlbaran(alb, esc));

  // ── RAIL DE SOLO LECTURA ────────────────────────────────────────────────────────────────
  const rail = document.createElement('div');
  rail.className = 'detail-rail albaran-rail';
  // SCRUM-1983 ④ · LA REJILLA DE SCRUM-1206e SE VA, Y SU PORQUÉ TAMBIÉN. 1206e repartía el rail en
  // `auto-fit` de 220 px porque colgaba de la página SIN cuerpo y se estiraba a todo el ancho (982 px
  // a 1280 para 243 de contenido). Ahora vive donde `.detail-rail` se diseñó para vivir: la columna
  // derecha de `.detail-cuerpo--con-rail`. Una fila debajo de otra, en su tarjeta, y el texto libre
  // (presupuesto, cabecera, observaciones, fotos) ya tiene el ancho entero de la tarjeta sin pedirlo.
  // SCRUM-1206d · UN solo estilo de rótulo para TODO el rail, en versalitas. Hasta el 17-oct
  // convivían dos: estas filas en versalitas y las de abajo (presupuesto, observaciones, fotos)
  // con `.detail-rail-etiqueta`, gris y en minúscula — medido en yaqu.app, albaranes #46 y #48.
  // Es el estilo Label de `DESIGN.md` (MAYÚSCULAS, `:147`) con la forma rótulo-arriba/valor-abajo
  // que describe en `:213`; lo que `DESIGN.md` no hace es nombrar el rail entre sus usos, y ese
  // hueco es la causa de que convivieran los dos. Aplicarlo aquí lo decidió el orquestador,
  // 17-oct-2026. Por eso va en una constante: el rótulo que se añada mañana al rail sale igual
  // que los demás sin tener que adivinar la clase.
  const CLASE_ROTULO_RAIL = 'detail-total-label';
  const fila = (etiqueta, valor) =>
    `<div><span class="${CLASE_ROTULO_RAIL}">${esc(etiqueta)}</span><div>${esc(valor ?? '—')}</div></div>`;
  const pendientes = Array.isArray(alb.pendientes) ? alb.pendientes.filter((p) => p.pendiente > 0) : [];
  // SCRUM-1741 (decisión c.21957) · sin título no hay fila: «TRABAJO —» no informa. Y no se rellena
  // con el nombre del cliente, que ya va justo debajo (SCRUM-917d quitó esa repetición).
  const tituloDelTrabajo = String(alb.job?.titulo ?? '').trim();
  // SCRUM-1686b · quien no ve la economía no factura: esas dos filas no se le pintan. La píldora de arriba se queda, a propósito.
  const veFacturacion = typeof window.puedeVerEconomia === 'function' && window.puedeVerEconomia(window.appUserRole);
  rail.innerHTML =
    (tituloDelTrabajo ? fila('Trabajo', tituloDelTrabajo) : '') +
    fila('Cliente', alb.customer?.name) +
    fila('Dirección', alb.job?.direccion) +
    (veFacturacion ? fila('Facturación', textoDeFacturacion(alb.estadoFacturacion)) : '') +
    // El «parcial» se enseña con su detalle: decir «parcial» sin decir QUÉ queda es la mitad del
    // dato, y es el caso normal en una obra por fases.
    (veFacturacion && pendientes.length ? fila('Pendiente de facturar', `${pendientes.length} ${pendientes.length === 1 ? 'línea' : 'líneas'}`) : '');
  cuerpo.appendChild(rail);

  // ── ① PRESUPUESTO ORIGEN · ENLACE DEL **DOCUMENTO**, EN EL RAIL ─────────────────────────
  //
  // 🔴 POR QUÉ VIVE AQUÍ Y NO JUNTO A LAS LÍNEAS, que es donde parecería más útil:
  //
  // Sí existe un vínculo línea a línea —`AlbaranLinea.quoteLineIndex`, desde SCRUM-367— pero **no
  // cubre todos los casos**: no lo hay en modo SIN_VALORAR, solo lo escribe el prellenado, y el
  // índice no sabe de QUÉ presupuesto es. Un enlace pegado a las líneas AFIRMA que esas líneas
  // vienen de ese presupuesto, y eso es cierto solo a veces. Colocarlo lejos no es estética: es
  // la diferencia entre decir «este parte nació de este presupuesto» (verdad, siempre) y «cada
  // línea de aquí sale de allí» (mentira, a menudo).
  //
  // Y LA PROXIMIDAD ES LA QUE AFIRMA, no el rótulo: cambiarle el texto no salvaría a un enlace
  // colocado dentro de la tabla. Por eso el guard mide DÓNDE cuelga —el rail—, y exige además que
  // las líneas no entren en el rail: `tests/scrum302-presupuesto-y-fotos.test.mjs`.
  //
  // SIN DATO, SIN FILA (regla del rail, fundador 6-ago-2026): si el Trabajo no vino de un
  // presupuesto (`Job.quoteId` es nullable) esta fila NO se pinta. Nada de «Presupuesto: —»: no
  // informa de nada y se come una línea de una pantalla de 390 px. Mismo criterio que G3 en
  // `jobRailBlocks.js:77`.
  //
  // ⚠️ Y NO CONTRADICE lo decidido para `fila()` ahí arriba, que sí pinta el guion. Allí el
  // peligro era esconder un «0 €» legítimo, porque **en dinero el cero significa algo**. Un
  // enlace ausente no significa nada: o hay documento o no lo hay.
  if (alb.quote && alb.quote.id != null) {
    const filaQuote = document.createElement('div');
    // SCRUM-1206d · `--nota` pone el rótulo ENCIMA del valor, como en las filas de arriba; al lado,
    // en versalitas, se leía como otra cosa. La regla de 44 px del enlace sigue (`.detail-rail-linea a`).
    filaQuote.className = 'detail-rail-linea detail-rail-linea--nota';
    const etiquetaQuote = document.createElement('span');
    etiquetaQuote.className = CLASE_ROTULO_RAIL;
    etiquetaQuote.textContent = ROTULOS_RAIL_ALBARAN.presupuesto || TEXTO_ROTULO_SIN_MAPEAR;
    filaQuote.appendChild(etiquetaQuote);
    // Navegación DENTRO del dashboard, con la misma llamada que ya usa el rail del Trabajo
    // (`jobRailBlocks`/`jobDetailView`): un `href` de verdad a otra URL recargaría la app entera.
    const enlaceQuote = document.createElement('a');
    enlaceQuote.className = 'detail-rail-enlace';
    enlaceQuote.href = '#';
    enlaceQuote.textContent = `#${alb.quote.number ?? alb.quote.id}`;
    enlaceQuote.addEventListener('click', (e) => {
      e.preventDefault();
      if (window.renderAppView) window.renderAppView('quotes-detail', { quoteId: alb.quote.id });
    });
    // Dentro de su caja: suelto, `--nota` (que estira a sus hijos) lo ensanchaba a toda la fila —
    // 320 px a 390 de pantalla, medido— y se pulsaba tocando el hueco vacío de la derecha.
    const valorQuote = document.createElement('div');
    valorQuote.appendChild(enlaceQuote);
    filaQuote.appendChild(valorQuote);
    rail.appendChild(filaQuote);
  }

  // ── SCRUM-1206 · LOS DOS TEXTOS DEL DOCUMENTO, LEÍDOS ───────────────────────────────────
  //
  // El PDF los imprime y esta ficha no los enseñaba: el profesional sólo podía leer lo que
  // escribió descargando el papel. Van en el ORDEN DEL PAPEL (`albaranPdf.service.ts`): la
  // cabecera arriba, las observaciones abajo.
  //
  // Los rótulos, firmados por el orquestador (SCRUM-1206, 16-oct-2026, delegación del fundador):
  //   · `docHeaderText` va SIN RÓTULO, como en el PDF (SCRUM-593: «en el pdf final … solo aparece
  //     el texto sin rótulo»). «Añadir texto en el documento» es el rótulo del FORMULARIO: encima
  //     de un texto ya guardado se lee como un botón que no hace nada.
  //   · `notas` lleva «Observaciones» porque ES el bloque «Observaciones» del papel: el PDF
  //     imprime `notas` bajo ese título y el albarán no tiene otro pie (`schema.prisma`, junto a
  //     `docHeaderText`). Mismo campo, mismo rótulo: se lee de la pieza, no se copia aquí.
  //
  // La fila es la de la nota del cliente en el rail del Trabajo (SCRUM-982): etiqueta encima,
  // los saltos del profesional respetados y una palabra larga partida en 360 px. El RÓTULO no:
  // es el del resto de este rail (SCRUM-1206d, `CLASE_ROTULO_RAIL`). Sin más estilo en línea que su
  // ancho en la rejilla (SCRUM-1206e; desde SCRUM-1983 ni ése: el rail es una columna) y por `textContent`: el texto lo escribe el profesional.
  // SIN DATO, SIN FILA.
  const filaDeTexto = (etiqueta, valor) => {
    if (valor == null || String(valor).trim() === '') return;
    const filaTexto = document.createElement('div');
    filaTexto.className = 'detail-rail-linea detail-rail-linea--nota';
    if (etiqueta) {
      const et = document.createElement('span');
      et.className = CLASE_ROTULO_RAIL;
      et.textContent = etiqueta;
      filaTexto.appendChild(et);
    }
    const texto = document.createElement('span');
    texto.textContent = String(valor);
    filaTexto.appendChild(texto);
    rail.appendChild(filaTexto);
  };
  filaDeTexto(null, alb.docHeaderText);
  filaDeTexto(window.TD_TITULO_OBSERVACIONES || TEXTO_ROTULO_SIN_MAPEAR, alb.notas);

  // ── ② LAS FOTOS DEL PARTE ───────────────────────────────────────────────────────────────
  //
  // El camino de lectura YA EXISTE entero y esta página no abre ninguno nuevo: lista con
  // `GET /:id/fotos` y sirve el binario con `GET /admin/attachments/:id`, que es exactamente lo
  // que hace la fila del Trabajo hoy (`jobDetailView.js`, las miniaturas). Misma mecánica, otra
  // superficie — la cookie de sesión viaja en el `<img>`, así que la tenencia la sigue guardando
  // el backend y no hace falta token en la URL.
  //
  // SIN DATO, SIN FILA — la misma regla que la fila del presupuesto: sin fotos no hay bloque, y
  // un rótulo sobre un hueco vacío hace pensar que algo se ha perdido. Y el `catch` es mudo a
  // propósito, igual que en el precedente: que no carguen las miniaturas no puede tapar con un
  // error rojo la ficha del albarán, que sí ha cargado.
  apiRequest(`/admin/albaranes/${alb.id}/fotos`).then((fotos) => {
    const lista = Array.isArray(fotos) ? fotos : [];
    if (!lista.length) return;
    const filaFotos = document.createElement('div');
    filaFotos.className = 'detail-rail-linea detail-rail-linea--nota'; // rótulo encima (SCRUM-1206d)
    const etiquetaFotos = document.createElement('span');
    etiquetaFotos.className = CLASE_ROTULO_RAIL;
    etiquetaFotos.textContent = ROTULOS_RAIL_ALBARAN.fotos || TEXTO_ROTULO_SIN_MAPEAR;
    filaFotos.appendChild(etiquetaFotos);
    const galeria = document.createElement('div');
    galeria.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
    for (const f of lista) {
      const img = document.createElement('img');
      img.src = `/admin/attachments/${f.id}`;
      img.alt = ALT_FOTO_ALBARAN;
      img.loading = 'lazy';
      img.style.cssText = 'width:56px;height:56px;object-fit:cover;border-radius:8px;border:1px solid var(--border)';
      galeria.appendChild(img);
    }
    filaFotos.appendChild(galeria);
    rail.appendChild(filaFotos);
  }).catch(() => {});
}

if (typeof window !== 'undefined') window.renderAlbaranDetailView = renderAlbaranDetailView;
