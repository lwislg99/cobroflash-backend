// public/dashboard/js/colaDeFirmas.js — SCRUM-358 (H3 · fase 2)
//
// EL PRODUCTOR DE LA COLA: encolar una firma que no ha podido subir.
//
// ═══════════════════════════════════════════════════════════════════════════════════════════
// LO QUE FALTABA
//
// El almacén existe (SCRUM-455) y los tres estados existen (SCRUM-356), pero **nadie escribía en
// `firmasPendientes`**: firmar iba directo al servidor y, si no llegaba, la firma se quedaba en
// pantalla y en ningún sitio más. Esto es lo que convierte lo anterior en producto.
//
// ═══════════════════════════════════════════════════════════════════════════════════════════
// 🔴 EL ORDEN DE LAS OPERACIONES: SE ENCOLA ANTES DE SUBIR
//
// Las dos opciones y lo que cuesta equivocarse:
//
//   SUBIR → ENCOLAR SI FALLA   hay una ventana en la que el proceso puede morir —el pro cierra la
//                              app, iOS la mata, el móvil se queda sin batería— con la firma NI
//                              SUBIDA NI ENCOLADA. Se perdió, y nadie lo sabe.
//   ENCOLAR → SUBIR → QUITAR   la firma no se pierde nunca. El riesgo es el contrario: si el
//                              proceso muere entre la confirmación y el desencolado, queda un
//                              FANTASMA que se reintentará.
//
// **Se encola antes.** Con la asimetría de coste delante no hay empate: un fantasma se reintenta y
// el servidor lo para; una firma perdida no la para nada, y el profesional se entera tres semanas
// después discutiendo con el cliente.
//
// ⚠️ Y LA VENTANA DEL PRIMER CAMINO NO ES TEÓRICA: el `POST` de firmar **no tiene plazo**. El de
// SCRUM-451 cubre sólo GET —abortar una mutación puede duplicar una factura—, así que contra una
// red que acepta y no entrega esa petición **no vuelve nunca**. La ventana no dura milisegundos:
// dura lo que el profesional tarde en cerrar la aplicación.
//
// ═══════════════════════════════════════════════════════════════════════════════════════════
// 🔴 QUIÉN PARA AL FANTASMA — Y NO ES LA CLAVE DE IDEMPOTENCIA. MEDIDO.
//
// La clave de idempotencia que construyó SCRUM-358 (11-ago) es del **ALTA** del albarán, no de la
// firma: el endpoint de firmar **no la acepta**. Se leyó entero
// (`src/modules/jobs/app/routes/albaranes.routes.ts:639-703`) y sus entradas son `signatureData`,
// `firmadoPorNombre`, `firmadoPorCalidad` y `firmadoPorCalidadOtro`. Nada más.
//
// **Al fantasma lo para el propio documento**: `albaran.estado === 'firmado'` devuelve
// **409 `albaran_locked`** (`albaranes.routes.ts:644-646`) y no escribe nada. Firmar es terminal y
// se puede pedir dos veces sin consecuencias en los datos.
//
// Decirlo importa porque la alternativa era añadir la clave al camino de firma, y eso es
// **modificar el camino de emisión y el sellado** — fuera de este carril, y sin necesidad: la
// protección ya está y está medida.

/**
 * 🔴 LA CLAVE ES DETERMINISTA, Y ÉSE ES TODO SU SENTIDO.
 *
 * Se acuña a partir del `albaranId` —el identificador de la API, que no se traduce— y **no cambia
 * entre reintentos**. Un uuid aleatorio parecería más «clave» y sería un defecto: dos intentos de
 * firmar el mismo albarán dejarían DOS entradas en la cola, y el pro subiría su firma dos veces.
 * Siendo determinista, el `keyPath` del almacén hace que el segundo intento **sobrescriba** al
 * primero. Una entrada por albarán, sin código que lo vigile.
 *
 * Se apoya en dos hechos medidos, no en una suposición:
 *   · el albarán SIEMPRE tiene id de servidor —se crea con cobertura, no hay creación sin red—,
 *     así que no hace falta acuñar identidad en el cliente;
 *   · un albarán sólo se puede firmar UNA vez: `firmado` es terminal (`canTransitionAlbaran`).
 *
 * Devuelve `null` si el id no sirve. **Sin clave no se firma** — lo dijo el `keyPath` de
 * SCRUM-455: una firma sin clave es un duplicado esperando a ocurrir.
 */
function claveDeFirma(documentoId, tipo) {
  if (documentoId === null || documentoId === undefined) return null;
  const id = String(documentoId).trim();
  if (!id || id === 'undefined' || id === 'null' || id === 'NaN') return null;
  // SCRUM-652 (T3 fase C) · el TIPO ya estaba en la clave («firma:albaran:7»), y por eso esto se
  // generaliza sin migrar nada: una clave vieja SIGUE SIENDO la clave de su albarán. El default
  // es `albaran` justo para eso — las llamadas de hoy no cambian de valor.
  //
  // 🔴 Y hace falta de verdad: sin el tipo, el albarán 7 y el parte 7 acuñarían LA MISMA clave, y
  // como el `keyPath` del almacén sobrescribe por clave, encolar uno se llevaría por delante la
  // firma del otro. Un documento firmado desapareciendo en silencio.
  return `firma:${tipo || 'albaran'}:${id}`;
}

/**
 * Mete la firma en la cola antes de intentar subirla.
 *
 * Devuelve el resultado del almacén tal cual —GUARDADO, NO_DISPONIBLE o FALLO—, sin aplanarlo:
 * quien llama necesita distinguir «hay red de seguridad» de «no la hay», y son cosas distintas.
 */
async function encolarFirma(documentoId, cuerpo, tipo) {
  const claveIdempotencia = claveDeFirma(documentoId, tipo);
  if (!claveIdempotencia) return { estado: window.FALLO, motivo: 'sin id de documento' };
  // SCRUM-360 fase 3 · queda constancia FUERA de IndexedDB de que este navegador tuvo cola.
  // Sin esto, un desalojo se lleva la cola Y la prueba de que existió, y no hay nada que detectar.
  if (typeof window.marcarQueHuboCola === 'function') window.marcarQueHuboCola();
  return window.guardarFirmaPendiente(
    // SCRUM-358 fase 3 · `encoladaEn` lo añade el drenado para poder ORDENAR. Se pone al encolar
    // y NO se toca al reintentar: es cuándo el cliente firmó, no cuándo se intentó subir.
    // `albaranId` conserva su nombre A PROPÓSITO: es la clave con la que están guardadas las
    // firmas que YA HAY en los móviles. Renombrarlo dejaría huérfana toda cola existente, que es
    // justo lo que esta máquina existe para no hacer. `tipo` dice a dónde va; el default lo pone
    // el que sube, no el que guarda.
    Object.assign({ claveIdempotencia, albaranId: documentoId, tipo: tipo || 'albaran', encoladaEn: Date.now() }, cuerpo || {}, huellaParaLaCola(cuerpo)),
  );
}

/**
 * FIRMA CON RED DE SEGURIDAD: encola, sube, y desencola sólo si el servidor confirma.
 *
 * `subir` es la petición real —se inyecta para que el camino se pueda ejercitar entero contra el
 * banco de red— y devuelve lo que responda el servidor.
 *
 * Devuelve `{ estado, encolada, error }`:
 *   · `estado` es uno de los tres de SCRUM-356, y ③ sólo se alcanza con confirmación del servidor;
 *   · `encolada` dice si hubo red de seguridad, que NO es lo mismo que si la firma subió;
 *   · `error` se propaga para que la vista siga dando su mensaje aprobado — aquí no se redacta
 *     ninguno (regla 30).
 *
 * 🔴 SIN ALMACÉN SE SIGUE FIRMANDO, y es una decisión, no un descuido. Si `firmasPendientes` no
 * está disponible —navegación privada, cuota— el intento sigue adelante: sin red de seguridad,
 * exactamente como el producto se comporta hoy. Lo contrario sería impedir firmar a quien hoy
 * puede, para protegerlo de un caso que sólo ocurre si además falla la red. Y no se le miente: si
 * la subida falla, no hay ③, y el trazo sigue en pantalla (SCRUM-404), que es lo que dice el
 * mensaje ya aprobado del camino de firma.
 */
/**
 * SCRUM-1191 · ¿Se deja de encolar esta firma por falta de sitio? Sólo `true` con las tres cosas:
 * la cola se ha podido leer, tiene firmas pendientes y `hayEspacioParaOtraFirma` dice SIN_ESPACIO.
 *
 * · Si ESTE documento ya está en la cola, encolar lo sobrescribe (misma clave) y la cola no crece:
 *   no se le quita la red a un reintento.
 * · NO_SE_SABE, o no poder leer la cola, NO bloquea: se encola igual (decisión de SCRUM-360).
 */
async function noCabeOtraFirma(clave, cuerpo) {
  if (typeof window.leerFirmasPendientes !== 'function' || typeof window.hayEspacioParaOtraFirma !== 'function') return false;
  let cola;
  try { cola = await window.leerFirmasPendientes(); } catch (_e) { return false; }
  if (!cola || cola.estado !== window.GUARDADO || !Array.isArray(cola.firmas)) return false;
  const pendientes = cola.firmas.length;
  if (pendientes === 0) return false;
  if (cola.firmas.some((f) => f && f.claveIdempotencia === clave)) return false;
  let tamano;
  try { tamano = JSON.stringify(cuerpo || {}).length; } catch (_e) { tamano = undefined; }
  let espacio;
  try { espacio = await window.hayEspacioParaOtraFirma(pendientes, tamano); } catch (_e) { return false; }
  return Boolean(espacio && espacio.estado === window.SIN_ESPACIO);
}

/**
 * SCRUM-1302 · La marca `yaqu_hubo_cola` se pone al ENCOLAR, antes de subir, y sólo la retiraba el
 * drenado. Una firma que sube a la primera sale de la cola pero dejaba la marca, y el arranque
 * siguiente leía «hubo cola y el almacén está vacío»: avisaba de una pérdida que no hubo (medido
 * en Chromium contra yaqu.app, 10 de 10 arranques).
 *
 * Mismo criterio que el drenado: se retira SÓLO si la cola se ha podido leer y está vacía. Si
 * queda otra firma, o no se puede leer, la marca se queda — sigue habiendo algo que perder.
 */
async function retirarLaMarcaSiNoQuedaNada() {
  if (typeof window.olvidarQueHuboCola !== 'function' || typeof window.leerFirmasPendientes !== 'function') return;
  let cola;
  try { cola = await window.leerFirmasPendientes(); } catch (_e) { return; }
  if (cola && cola.estado === window.GUARDADO && Array.isArray(cola.firmas) && cola.firmas.length === 0) {
    window.olvidarQueHuboCola();
  }
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-307 (T4) · PARAR EL TIEMPO SIN COBERTURA
//
// Se guarda aquí ANTES de mandarlo, como la firma, y con la hora a la que se pulsó. Repetirlo no hace daño:
// va con el número del tramo, y si ese tramo ya no corre el servidor contesta `tramo_no_corriendo`.
//
// 🔴 LA HORA. Al servidor no le llega la del móvil, que puede ir mal: le llega CUÁNTO HACE que se pulsó, y él
// lo resta de su reloj. Y comprueba que cae después del inicio y en el mismo día.
//
// 🔴 EL PARO VA ANTES QUE LA FIRMA DE ESE PARTE. Firmado, el servidor ya no deja parar y el tiempo quedaría
// corriendo para siempre. Mientras un paro no suba, la firma de su parte espera en la cola.
// ═══════════════════════════════════════════════════════════════════════════════════════════
/** Lo que no cambia reintentando. Lo demás (sin red, 5xx, sesión caducada) se queda guardado. */
const PAROS_QUE_NO_VALEN = [
  '400:invalid_id', '400:tramo_hora_invalida', '400:tramo_fin_en_el_futuro', '400:tramo_pide_hora_de_fin',
  '400:tramo_fin_antes_que_inicio', '404:not_found', '409:parte_locked',
];

/** Un intento. `subido`, `no_vale` (el servidor lo ha leído y dice que no) o `pendiente`. */
async function intentarElParo(paro, pedir) {
  const cuerpo = { tramoId: paro.tramoId };
  if (paro.fin) cuerpo.fin = paro.fin; else cuerpo.haceMs = Date.now() - paro.pulsadoEn;
  try {
    const r = await pedir(`/admin/partes/${paro.parteId}/tramos/parar`, { method: 'POST', body: JSON.stringify(cuerpo) });
    // Sin `tiempo` no es nuestro servidor quien contesta: el HTML de un portal cautivo, por ejemplo.
    return r && r.tiempo ? { como: 'subido', tiempo: r.tiempo } : { como: 'pendiente' };
  } catch (error) {
    if (error && error.code === 'tramo_no_corriendo') return { como: 'subido', tiempo: error.data && error.data.tiempo };
    const noVale = !!error && PAROS_QUE_NO_VALEN.includes(error.status + ':' + error.code);
    return { como: noVale ? 'no_vale' : 'pendiente', error, tiempo: error && error.data && error.data.tiempo };
  }
}

/** Los que se han quedado por subir desde esta misma página, por si el almacén deja de contestar. */
const parosDeEstaPagina = new Map();
async function olvidarElParo(clave) {
  parosDeEstaPagina.delete(clave);
  await window.quitarParoPendiente(clave);
}

/** Los guardados, o `null` si no se han podido leer. Sin almacén en el navegador no puede haber ninguno. */
async function parosDeEsteMovil() {
  try {
    if (typeof window.leerParosPendientes !== 'function' || !window.indexedDB) return [];
    const r = await window.leerParosPendientes();
    return r.estado === window.GUARDADO ? r.paros : null;
  } catch (_e) {
    return null;
  }
}
const losQueSeSabe = async () => (await parosDeEsteMovil()) || [...parosDeEstaPagina.values()];
const esDelParte = (parteId) => (p) => String(p.parteId) === String(parteId);

/**
 * El botón «Parar». Devuelve `{ tiempo }` si ha llegado o `{ pendiente }` si queda guardado en este móvil.
 * Lanza si el servidor dice que no, o si ni llega ni se ha podido guardar: entonces no se ha parado nada.
 *
 * SCRUM-1762ce · `antes` es lo que tiene que acabar para mandarlo (un cambio de hora en marcha). Se guarda sin esperarlo, con la hora del toque:
 * si la página se cierra en ese rato, el paro está. Si YaQu no quiere esa hora se queda, marcado, igual que en la cola: el tiempo sigue corriendo
 * y una firma de ese parte que estuviera esperando no puede subir.
 */
const parosEnMarcha = new Map(); // los lleva su botón: al vaciar la cola no se mandan otra vez
async function pararConRedDeSeguridad(paro, pedir, { antes } = {}) {
  const nuevo = { ...paro, pulsadoEn: Date.now() };
  let guardado = null;
  try { guardado = await window.guardarParoPendiente(nuevo); } catch (_e) { /* sin red de seguridad, como antes */ }
  const aSalvo = !!guardado && guardado.estado === window.GUARDADO;
  const clave = aSalvo ? guardado.paro.clave : null;
  const marcha = { sale: null, saltado: false };
  if (aSalvo) parosEnMarcha.set(clave, marcha);
  if (antes) await antes;
  marcha.sale = intentarElParo(nuevo, pedir);
  const r = await marcha.sale;
  parosEnMarcha.delete(clave);
  if (r.como === 'pendiente') {
    if (aSalvo) {
      const pendiente = { ...guardado.paro, mio: true };
      parosDeEstaPagina.set(pendiente.clave, pendiente);
      return { pendiente };
    }
    throw r.error || new Error('paro_sin_guardar');
  }
  if (aSalvo && r.como === 'no_vale' && r.error.status === 400) {
    const rechazado = { ...guardado.paro, rechazado: r.error.code };
    await window.guardarParoPendiente(rechazado);
    throw Object.assign(r.error, { paroRechazado: { ...rechazado, mio: true } });
  }
  if (aSalvo) await olvidarElParo(guardado.paro.clave);
  if (r.como === 'no_vale') throw r.error;
  // Una firma que lo esperaba se quedó en la cola: ya puede subir. Si se están subiendo otras, al acabar esas.
  if (marcha.saltado) esperarDrenadosEnVuelo().then(() => drenarSiNoSeEstaDrenando());
  return { tiempo: r.tiempo };
}

const oyentesDeParos = new Set();
/** Avisa de lo que ha pasado con un paro guardado: `{ parteId, tiempo?, noVale? }`. Devuelve cómo dejar de oír. */
function alSubirseUnParo(fn) {
  oyentesDeParos.add(fn);
  return () => { oyentesDeParos.delete(fn); };
}

/**
 * SCRUM-307t9 · ¿se ha quedado algo sin subir POR LA RED en este vaciado? Es lo único que se vuelve a intentar solo. Si YaQu ha
 * contestado (409, 400, 401, 5xx…), no. Un portal cautivo no es YaQu: contesta una página, que no se puede leer como respuesta
 * (`SyntaxError`). Y si la red se corta con la respuesta a medias, tampoco (`TypeError`).
 */
let seCortoLaRed = false;
const esDeLaRed = (e) => !!e && (e.sinRed === true || e.incierto === true || e.name === 'SyntaxError' || e.name === 'TypeError');
function apuntarElCorte(si) { if (si) seCortoLaRed = true; }

let subiendoParos = null;
/** Sube los de esta cuenta. De uno en uno, y una sola pasada a la vez. No lanza nunca. */
function subirParosPendientes() {
  if (!subiendoParos) subiendoParos = subirLosParos().catch(() => {}).finally(() => { subiendoParos = null; });
  return subiendoParos;
}
async function subirLosParos() {
  for (const paro of await losQueSeSabe()) {
    if (!paro.mio || paro.rechazado) continue;
    const suya = parosEnMarcha.get(paro.clave);
    if (suya) {
      suya.saltado = true;
      // Todavía espera a un cambio de hora: aquí no se espera con él, que ese cambio puede estar esperando a esta pasada.
      if (!suya.sale) { apuntarElCorte(true); continue; }
      const va = await suya.sale;
      if (va.como === 'pendiente') apuntarElCorte(!va.error || esDeLaRed(va.error));
      continue;
    }
    const r = await intentarElParo(paro, window.apiRequest);
    if (r.como === 'pendiente') { apuntarElCorte(!r.error || esDeLaRed(r.error)); continue; }
    // Uno que no vale se queda, marcado: la firma de ese parte sigue esperando y la ficha lo dice. Con el parte
    // ya firmado, o que ya no es suyo, no queda nada que arreglar.
    if (r.como === 'no_vale' && r.error.status === 400) {
      const { mio, ...suyo } = paro;
      if (parosDeEstaPagina.has(paro.clave)) parosDeEstaPagina.set(paro.clave, { ...paro, rechazado: r.error.code });
      await window.guardarParoPendiente({ ...suyo, rechazado: r.error.code });
    } else {
      await olvidarElParo(paro.clave);
    }
    if (r.tiempo && typeof window.apuntarEnLaCopia === 'function') window.apuntarEnLaCopia(paro.parteId, { tiempo: r.tiempo }).catch(() => {});
    for (const fn of [...oyentesDeParos]) {
      try { fn({ parteId: paro.parteId, tiempo: r.tiempo, noVale: r.como === 'no_vale' ? r.error.code : null }); } catch (_e) { /* el de al lado sigue */ }
    }
  }
}

/** Antes de mandar la firma de un parte, su paro. Si no sube, la firma tampoco: se queda en la cola, como sin red. */
async function elParoVaPrimero(documentoId, tipo) {
  if (tipo !== 'parte' && tipo !== 'parte-tecnico') return;
  const suyo = async () => (await losQueSeSabe()).some((p) => p.mio && esDelParte(documentoId)(p));
  if (!(await suyo())) return;
  await subirParosPendientes();
  if (await suyo()) throw Object.assign(new Error('paro_pendiente'), { sinRed: true });
}

/**
 * Al vaciar la cola, ¿qué firmas de parte esperan? Las que tienen un paro sin subir. Y si no se ha podido mirar,
 * todas, pero SOLO DOS PASADAS seguidas: a la tercera suben. Una firma de cliente que no sube nunca es peor que un
 * tiempo que sigue corriendo. Entre pasada y pasada, medio minuto, o antes si vuelve la red o la pantalla.
 */
const PASADAS_A_CIEGAS = 3;
let aCiegas = 0;
async function firmasDeParteQueEsperan(firmas) {
  const deParte = (f) => String(f.tipo).startsWith('parte');
  if (!firmas.some(deParte)) return () => false;
  const leidos = await parosDeEsteMovil();
  aCiegas = leidos ? 0 : aCiegas + 1;
  const todas = !leidos && aCiegas < PASADAS_A_CIEGAS;
  if (todas) {
    const reloj = setTimeout(drenarSiNoSeEstaDrenando, 30000);
    if (reloj && reloj.unref) reloj.unref();
  }
  const paros = leidos || [...parosDeEstaPagina.values()];
  return (f) => deParte(f) && (todas || paros.some(esDelParte(f.albaranId)));
}

/**
 * SCRUM-2198ae · UNA FIRMA DE PARTE CON RESPUESTAS DE LA LISTA SIN SUBIR. Primero suben ellas y después la firma, y las dos
 * van en la misma entrada de la cola: da igual que YaQu se cierre entre medias, porque repetir las respuestas no cambia nada.
 *
 * Si YaQu no las admite tal como se firmaron —otra persona contestó ese punto, o ya no está una foto—, la firma no sube: se
 * rechaza como `parte_cambiado`, que pide firmar otra vez. Si el parte ya no se puede tocar (entró antes la otra firma), la
 * firma sigue, y es el servidor quien mira si lo que hay es lo que se vio.
 */
async function subirConSuLista(parteId, lista, pedir, mandarLaFirma) {
  if (!lista) return mandarLaFirma();
  try {
    const r = await pedir(`/admin/partes/${parteId}`, { method: 'PATCH', body: JSON.stringify({ checklist: lista.sube }) });
    // Sin `checklist` no es nuestro servidor quien contesta: el HTML de un portal cautivo, por ejemplo.
    if (!r || !r.checklist) throw Object.assign(new Error('lista_sin_confirmar'), { sinRed: true });
    if (window.parteLista) window.parteLista.haSubido(parteId, lista.sube, r);
  } catch (e) {
    if (e && (e.code === 'punto_cambiado' || e.status === 400)) {
      throw Object.assign(new Error('parte_cambiado'), { status: 409, code: 'parte_cambiado' });
    }
    if (!e || e.code !== 'parte_locked') throw e;
  }
  return mandarLaFirma();
}
/**
 * En la cola, la huella de una firma con lista va marcada. Una pestaña con el YaQu de antes no conoce `lista`: mandaría la firma
 * con su huella y sin las respuestas, y se sellaría menos de lo que se enseñó. Marcada no casa: `parte_cambiado`, y se firma otra vez.
 */
const CON_LISTA = 'con-lista:';
const huellaParaLaCola = (cuerpo) => (cuerpo && cuerpo.lista ? { huella: CON_LISTA + cuerpo.huella } : {});
const huellaDeLaCola = (huella) => (String(huella).startsWith(CON_LISTA) ? huella.slice(CON_LISTA.length) : huella);

/** SCRUM-307 (T5) · el almacén no contestó a tiempo: cuando conteste, y si fue bien, se hace lo que quedó pendiente. */
function cuandoConteste(r, hacer) {
  if (r && r.alFinal) r.alFinal.then((fin) => (fin && fin.estado === window.GUARDADO ? hacer() : null)).catch(() => {});
}

/**
 * SCRUM-307 (T5) · El servidor ya ha dicho qué hace con esta firma: fuera de la cola.
 *
 * Si guardarla no contestó a tiempo, puede entrar DESPUÉS y se volvería a mandar. Se quita cuando entre, sin que nadie
 * espere, y solo ESA: si entre tanto se ha vuelto a firmar, la nueva se queda.
 */
async function sacarDeLaCola(clave, encolado, encoladaEn, habiaCola) {
  if (encolado && encolado.alFinal) {
    // Si antes no había ninguna, ya no queda nada que perder. Dejar la marca, si YaQu se cierra ahora, avisaría de
    // firmas borradas que no hubo.
    if (!habiaCola && typeof window.olvidarQueHuboCola === 'function') window.olvidarQueHuboCola();
    cuandoConteste(encolado, async () => {
      await window.quitarFirmaPendiente(clave, encoladaEn);
      await retirarLaMarcaSiNoQuedaNada();
    });
    return;
  }
  const quitada = await window.quitarFirmaPendiente(clave);
  cuandoConteste(quitada, retirarLaMarcaSiNoQuedaNada);
}

/**
 * SCRUM-307 (T7) · CUÁL DE DOS FIRMAS DEL MISMO DOCUMENTO SE HA QUEDADO EL SERVIDOR.
 *
 * Guarda una sola. Si se firma dos veces y vale la primera, la segunda se descarta, y hay que decirlo. Se apunta aquí,
 * en memoria, qué trazos se han mandado y qué contestó. Uno es `false` si seguro que no es el que tiene (contestó «ya la
 * tengo» la primera vez que se le mandó) y `true` si puede serlo. Si no se sabe con cuál se quedó, no se dice nada.
 */
const firmasMandadas = new Map();
function lasDe(clave) {
  if (!firmasMandadas.has(clave)) firmasMandadas.set(clave, { trazos: new Map(), vale: null, ultima: null });
  return firmasMandadas.get(clave);
}

/**
 * SCRUM-307t9 · un cerrojo del navegador, común a todas las pestañas. Si se cierra la pestaña que lo tiene, se suelta solo.
 * Donde no los hay, se sigue como antes: el servidor guarda una sola firma y a la segunda le dice que ya la tiene.
 */
const losCerrojos = () => (window.navigator && window.navigator.locks) || null;

/** Hace `hacer(tengoElCerrojo)` con el cerrojo pedido. Si el navegador no lo da, `sinCerrojo()`. Lo que ya ha empezado no se repite. */
async function conCerrojo(nombre, opciones, hacer, sinCerrojo) {
  const cerrojos = losCerrojos();
  if (!cerrojos) return sinCerrojo();
  let empezado = false;
  try {
    return await cerrojos.request(nombre, opciones, (mio) => { empezado = true; return hacer(mio); });
  } catch (e) {
    if (empezado) throw e;
    return sinCerrojo();
  }
}

/** Se manda con su cerrojo echado. La que se da en el recuadro no espera a nadie; el vaciado no manda una que ya se está mandando. */
function mandarYApuntar(clave, trazo, mandar, alVaciar) {
  const hacer = () => mandarSinCerrojo(clave, trazo, mandar);
  return conCerrojo('yaqu-' + clave, { ifAvailable: true }, (mio) => {
    if (!mio && alVaciar) throw Object.assign(new Error('se está mandando'), { sinRed: true });
    return hacer();
  }, hacer);
}

/** Manda una firma y apunta qué dijo el servidor. Devuelve, o lanza, lo mismo que `mandar`. */
async function mandarSinCerrojo(clave, trazo, mandar) {
  const las = lasDe(clave);
  const primeraVez = !las.trazos.has(trazo);
  // Si se corta, puede haber llegado. Con el móvil sin red no ha salido de aquí, y no cuenta como mandado.
  if (primeraVez && !(window.navigator && window.navigator.onLine === false)) las.trazos.set(trazo, true);
  try {
    const respuesta = await mandar();
    if (window.confirmaElServidor(respuesta)) las.vale = trazo;
    return respuesta;
  } catch (e) {
    if (primeraVez && (elServidorYaLaTiene(e) || elServidorLaRechaza(e))) las.trazos.set(trazo, false);
    throw e;
  }
}

/** Con el documento ya firmado: ¿la última que se dio en este móvil NO es la que tiene el servidor, y vale una anterior? */
function seDescartoLaUltima(las) {
  if (!las.ultima) return false;
  if (las.vale) return las.vale !== las.ultima;
  return !las.trazos.get(las.ultima) && [...las.trazos.values()].some(Boolean);
}

/** El texto firmado: `docs/microcopy/2026-12-26-SCRUM-307-segunda-firma-descartada.md`. */
function decirQueValeLaAnterior() {
  if (typeof window.showToast === 'function') window.showToast('Ya había subido la firma anterior. Es la que vale.', 'warn');
}

/** Se llama cuando el servidor TIENE la firma del documento. Lo dice una vez por firma dada. */
function decirSiSeDescarto(clave) {
  const las = lasDe(clave);
  if (!seDescartoLaUltima(las)) return;
  las.ultima = null;
  decirQueValeLaAnterior();
}

async function firmarConRedDeSeguridad(documentoId, cuerpo, subir, tipo) {
  const clave = claveDeFirma(documentoId, tipo);
  if (!clave) {
    // El suelo: sin clave no se firma. Una firma que no se puede identificar no se puede
    // desencolar, y una cola de la que no se puede sacar nada sube la misma firma para siempre.
    const e = new Error('No se ha podido preparar la firma.');
    e.sinClave = true;
    throw e;
  }

  Object.assign(lasDe(clave), { ultima: cuerpo.signatureData, ultimaEn: null }); // SCRUM-307 (T7)
  // SCRUM-1191 · EL TOPE, ANTES DE ENCOLAR. `sinEspacio` sólo se marca con firmas YA pendientes:
  // el aviso aprobado dice «Conéctate para subir las que tienes pendientes», y con la cola vacía
  // (el disco lo llenó otra cosa) sería falso — entonces se encola como siempre.
  const sinEspacio = await noCabeOtraFirma(clave, cuerpo);
  const encoladaEn = Date.now();
  lasDe(clave).ultimaEn = encoladaEn; // SCRUM-307t9
  const habiaCola = typeof window.huboColaAlgunaVez === 'function' && window.huboColaAlgunaVez();
  const encolado = sinEspacio ? null : await encolarFirma(documentoId, { ...cuerpo, encoladaEn }, tipo);
  // Sin contestar no se dice «guardada»: puede que entre, y puede que no.
  const puedeEntrar = Boolean(encolado && encolado.alFinal);
  const encolada = Boolean(encolado && encolado.estado === window.GUARDADO);

  let respuesta;
  try {
    await elParoVaPrimero(documentoId, tipo);
    respuesta = await mandarYApuntar(clave, cuerpo.signatureData, subir);
  } catch (error) {
    // 🔴 SCRUM-1302 · EL 409 `albaran_locked` / `parte_locked` TAMBIÉN AQUÍ ES «YA LA TIENE». El
    // drenado lo sabía (`elServidorYaLaTiene`) y la firma directa no: con el detalle abierto y viejo
    // —la cola subió la firma al volver la red y esa pantalla no se enteró—, firmar o «Reintentar»
    // devolvía ②, la vista decía que no se había podido registrar una firma que SÍ estaba
    // registrada, y la firma volvía a la cola con el servidor ya en firmado. Es la MISMA función
    // que usa el drenado, no una segunda regla. Se desencola aunque este intento no la encolara:
    // puede venir de uno anterior, con la misma clave. Sin `respuesta`: las vistas repintan
    // pidiendo el documento al servidor, que es quien sabe con qué firma se quedó.
    if (elServidorYaLaTiene(error)) {
      await sacarDeLaCola(clave, encolado, encoladaEn, habiaCola);
      await olvidarElRechazo(clave);
      if (!puedeEntrar) await retirarLaMarcaSiNoQuedaNada();
      decirSiSeDescarto(clave);
      return { estado: window.FIRMA_A_SALVO, encolada, yaLaTenia: true };
    }
    // SCRUM-890 · el servidor ha LEÍDO la firma y la rechaza por el documento: reintentarla da el
    // mismo no. Sale de la cola; el trazo sigue en pantalla porque la vista relanza el error.
    if (elServidorLaRechaza(error)) {
      if (encolada || puedeEntrar) await sacarDeLaCola(clave, encolado, encoladaEn, habiaCola);
      return { estado: window.FIRMA_SOLO_EN_ESTE_MOVIL, encolada, error, rechazada: true };
    }
    // No se desencola: es justo el caso para el que existe la cola.
    // SCRUM-1191 · la marca va EN el error, como `sinRed` (api.js) y `sinClave`: las vistas ya le
    // pasan el error a `mensajeDeFalloAlFirmar`, que así dice el aviso sin cambiar su llamada.
    if (sinEspacio && error && typeof error === 'object') error.sinEspacio = true;
    return { estado: window.FIRMA_SOLO_EN_ESTE_MOVIL, encolada, error, sinEspacio };
  }

  if (!window.confirmaElServidor(respuesta)) {
    // Respondió algo que no es una confirmación —el HTML de un portal cautivo, por ejemplo—. No
    // subió: se queda en la cola.
    return { estado: window.FIRMA_SOLO_EN_ESTE_MOVIL, encolada, respuesta, sinEspacio };
  }

  // Confirmada: fuera de la cola. Si el desencolado fallara, queda un fantasma —y el 409
  // `albaran_locked` del servidor lo para—, pero el estado que se devuelve es el que el servidor
  // ya ha declarado: la firma ESTÁ a salvo, y eso no depende de que el móvil sepa olvidarla.
  if (encolada || puedeEntrar) await sacarDeLaCola(clave, encolado, encoladaEn, habiaCola);
  await olvidarElRechazo(clave);
  if (!puedeEntrar) await retirarLaMarcaSiNoQuedaNada();
  return { estado: window.FIRMA_A_SALVO, encolada, respuesta };
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-358 · FASE 3 · EL DRENADO — que la cola se vacíe SOLA
//
// Hasta aquí la cola guardaba y no vaciaba: una firma encolada se quedaba dentro hasta que el
// profesional volviera a pulsar «Firmar aquí mismo» en ese albarán. Por eso el aviso hubo que
// degradarlo a «no suben solas todavía». Esto lo devuelve a la verdad.
//
// 🔴 SE DRENA AL ABRIR LA APLICACIÓN, y no es una elección de comodidad: en iOS **no hay
// Background Sync** (0 % en Safari, medido en H0) y el push está descartado (regla 36). No existe
// ningún momento en el que el navegador nos despierte. El único momento que tenemos es éste.
//
// 🔴 EL ORDEN ES EL MISMO QUE EN LA FASE 2, Y POR EL MISMO MOTIVO: se desencola CUANDO EL SERVIDOR
// CONFIRMA, nunca cuando se lanza. Una firma que desaparece de la cola sin confirmación es una
// firma perdida — y aquí es peor que en la fase 2, porque ya no hay nadie detrás que la reintente.


/**
 * El orden de subida: **la más antigua primero**.
 *
 * No hay dependencia entre firmas —cada una es de un albarán distinto— así que el orden no cambia
 * el resultado. Cambia QUIÉN se queda fuera si algo va mal, y por eso se elige: la más antigua es
 * la que lleva más tiempo en riesgo. Si el navegador desaloja el almacén (iOS a los 7 días, H5) o
 * la cuota se agota, lo que se pierde es lo más viejo. Subir eso primero es reducir el daño del
 * peor caso, no ordenar por ordenar.
 *
 * Una firma SIN `encoladaEn` va **primero**: sólo puede venir de una versión anterior a la fase 3,
 * así que lleva ahí más tiempo que cualquiera con marca. Tratarla como la más nueva la dejaría
 * siempre la última — justo la que peor lo tiene.
 */
function ordenDeDrenado(firmas) {
  return [...(firmas || [])].sort((a, b) => {
    const ta = Number(a && a.encoladaEn);
    const tb = Number(b && b.encoladaEn);
    const va = Number.isFinite(ta) ? ta : -Infinity;
    const vb = Number.isFinite(tb) ? tb : -Infinity;
    if (va !== vb) return va - vb;
    // Empate: por clave, para que el orden sea estable y el test pueda afirmarlo.
    return String(a.claveIdempotencia).localeCompare(String(b.claveIdempotencia));
  });
}

/**
 * 🔴 UN 409 `albaran_locked` ES UN ÉXITO, y es la sutileza de esta fase.
 *
 * Significa «este albarán ya está firmado»: el servidor LO TIENE. Que llegue como error HTTP no lo
 * convierte en un fallo nuestro — es el caso normal de un reintento cuya petición anterior sí
 * llegó y cuya respuesta se perdió.
 *
 * Si se tratara como fallo, esa firma **no saldría de la cola jamás**: cada apertura reintentaría,
 * cada reintento daría 409, y el contador le diría al profesional que tiene algo pendiente que
 * lleva semanas a salvo. La cola no se vaciaría nunca y el aviso mentiría en la otra dirección.
 *
 * Se mira `err.code`, no el texto: ramificar por mensaje es lo que nunca hay que hacer, y `api.js`
 * expone el código justo para esto.
 */
function elServidorYaLaTiene(error) {
  // SCRUM-652 · `parte_locked` es el gemelo exacto de `albaran_locked`, y tiene que estar aquí o
  // la firma de un parte reintentado NO SALDRÍA DE LA COLA JAMÁS: cada apertura daría 409, cada
  // 409 se leería como fallo, y el contador le diría al profesional que tiene pendiente algo que
  // lleva semanas a salvo. Se mira el código, nunca el texto.
  return !!error && error.status === 409 &&
    (error.code === 'albaran_locked' || error.code === 'parte_locked');
}

/**
 * 🔴 SCRUM-890 · UN RECHAZO DEFINITIVO: el servidor ha leído la firma y dice que ESE documento no
 * se puede firmar así. Reintentarla da el mismo no, en cada apertura, para siempre.
 *
 * Es una LISTA DE CÓDIGOS, no «cualquier 4xx» ni «cualquier 409», y la asimetría es la de siempre:
 * un rechazo que se queda en la cola cuesta una petición de más; una firma buena que sale de la
 * cola no la recupera nadie. Cada código de la lista depende SÓLO de lo que viaja en la cola —el
 * trazo, el firmante— o de un documento que no dice qué se hizo, y ninguno cambia reintentando.
 *
 * Y NO están, porque pueden llegarle a una firma válida:
 *   · `invalid_transition` (409) — SCRUM-358 lo dejó escrito: el albarán aún no está emitido;
 *     sacar esa firma de la cola sería perderla.
 *   · 401 sesión caducada · 403 prueba o permiso · 404 otra cuenta abierta en el mismo móvil (el
 *     documento es de otro merchant, no «no existe») · 408/429 transitorios · 5xx y el 503 del
 *     cerrojo.
 *   · un código que nadie haya pensado: se queda dentro hasta que alguien lo añada aquí.
 *
 * `parte_vacio` sale aunque la oficina ponga líneas después, y a propósito: el cliente firmó un
 * parte SIN líneas; subirla más tarde le haría firmar un contenido que no vio.
 * Se mira `status` Y `code`, nunca el texto; el 409 de «ya la tiene» se descarta ANTES.
 */
const RECHAZOS_DEFINITIVOS = [
  '409:parte_vacio',
  // SCRUM-307 (T2) · el parte ya no es el que se vio al firmar. Reintentar no lo devuelve: hay que
  // enseñarlo como está y firmar otra vez. Sólo lo recibe una firma que lleva su `huella`.
  '409:parte_cambiado',
  '400:firma_invalida',
  '400:firma_sin_nombre',
  '400:calidad_firmante_invalida',
  '400:calidad_firmante_otro_vacio',
  '413:firma_demasiado_grande',
  // SCRUM-890 (com. 15668/15670) · depende sólo de lo que viaja en la cola: reintentar no lo cambia.
  '400:invalid_id',
];

function elServidorLaRechaza(error) {
  if (!error || error.sinRed || elServidorYaLaTiene(error)) return false;
  return RECHAZOS_DEFINITIVOS.indexOf(error.status + ':' + error.code) !== -1;
}

/**
 * 🔴 SCRUM-890 · LA CONSTANCIA DE UN RECHAZO AL VACIAR, que es lo que la pantalla del documento lee.
 *
 * `drenarAlAbrir` corre al arrancar y nadie mira su resultado; la firma rechazada sale de la cola.
 * Sin esto, el rechazo existía sólo en una variable que moría al terminar el drenado.
 *
 * Devuelve true sólo si la constancia QUEDÓ ESCRITA. Quien llama no saca la firma de la cola si no:
 * mejor un reintento de más en la próxima apertura que un rechazo que no ve nadie.
 */
async function dejarConstanciaDelRechazo(firma, codigo) {
  if (typeof window.guardarRechazoDeFirma !== 'function') return false;
  try {
    const r = await window.guardarRechazoDeFirma({
      clave: firma.claveIdempotencia,
      tipo: firma.tipo || 'albaran',
      documentoId: firma.albaranId,
      codigo: codigo || null,
      rechazadaEn: Date.now(),
    });
    return !!r && r.estado === window.GUARDADO;
  } catch (_e) {
    return false;
  }
}

/**
 * SCRUM-890 · Esa firma ha llegado al servidor: la constancia de un rechazo anterior ya no es verdad.
 * Best-effort: si no se puede borrar, el aviso sobra hasta la próxima firma buena, y eso no pierde nada.
 */
async function olvidarElRechazo(clave) {
  if (typeof window.olvidarRechazoDeFirma !== 'function') return;
  try { await window.olvidarRechazoDeFirma(clave); } catch (_e) { /* best-effort */ }
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-1373 · EL DRENADO DICE QUÉ FIRMAS HA CONFIRMADO EL SERVIDOR
//
// Hasta aquí el drenado sólo repintaba la home. Una pantalla abierta sobre el documento —el
// detalle de un albarán que sigue «emitido», ofreciendo firmar— no tenía forma de saber que su
// firma acababa de subir.
//
// 🔴 AVISA, NO REPINTA. Quien sabe cuándo es seguro repintar una pantalla es la propia pantalla:
// un repintado lanzado desde aquí al volver la red puede caer con el pad de firma abierto y
// llevarse lo que alguien estaba haciendo. Aquí sólo se dice QUÉ ha quedado a salvo; qué hacer
// con eso lo decide quien escucha.
//
// EL CONTRATO (también en `docs/master/SCRUM-1373.md`, que es donde lo lee quien no estuvo):
//   · `window.alConfirmarseFirmas(fn)` suscribe y devuelve la función que DESUSCRIBE.
//   · `fn` recibe una lista, nunca vacía, de `{ tipo, documentoId }`:
//       `tipo`        'albaran' | 'parte' | 'parte-tecnico' — el de la entrada de la cola
//                     (una entrada vieja sin tipo es 'albaran', como al subirla);
//       `documentoId` el id del documento en la API, tal cual se encoló.
//   · Entra en la lista una firma que el servidor TIENE y que ha SALIDO de la cola: la que acaba
//     de subir y la que ya tenía (409 «ya firmado»). No entra la rechazada ni la que falló.
//   · Se avisa UNA vez por drenado, al terminar. Un drenado que no confirma nada no avisa.
// ═══════════════════════════════════════════════════════════════════════════════════════════
const oyentesDeFirmasConfirmadas = new Set();

function alConfirmarseFirmas(fn) {
  if (typeof fn !== 'function') return () => {};
  oyentesDeFirmasConfirmadas.add(fn);
  return () => { oyentesDeFirmasConfirmadas.delete(fn); };
}

/** SCRUM-307t9 · con dos pestañas solo una sube la firma. La otra se entera por aquí: antes lo sabía porque la mandaba también. */
let lasOtrasPestanas = null;
function oirALasOtrasPestanas(w) {
  if (typeof w.BroadcastChannel !== 'function') return;
  lasOtrasPestanas = new w.BroadcastChannel('yaqu-cola');
  lasOtrasPestanas.onmessage = (e) => {
    // Si la que ha entrado es la última que se dio aquí, es la que vale: sin esto se diría que vale la anterior.
    for (const c of e.data.confirmadas) {
      const las = lasDe(claveDeFirma(c.documentoId, c.tipo));
      if (c.entro && c.entro === las.ultimaEn) las.vale = las.ultima;
    }
    avisarDeFirmasConfirmadas(e.data.confirmadas);
    avisarDeRechazos(e.data.rechazadas);
    if (typeof window.pintarFirmasPendientesEnHome === 'function') Promise.resolve(window.pintarFirmasPendientesEnHome()).catch(() => {});
  };
}
function avisarDeRechazos(rechazadas) {
  if (rechazadas.length) for (const fn of [...oyentesDeRechazos]) { try { fn(rechazadas); } catch (_e) { /* el de al lado sigue */ } }
}

/** Un oyente que lanza no tumba el drenado ni deja sin aviso a los demás. */
function avisarDeFirmasConfirmadas(confirmadas) {
  if (!confirmadas.length) return;
  for (const fn of [...oyentesDeFirmasConfirmadas]) {
    try { fn(confirmadas.map((c) => ({ tipo: c.tipo, documentoId: c.documentoId }))); } catch (_e) { /* el de al lado sigue */ }
  }
  for (const c of confirmadas) decirSiSeDescarto(claveDeFirma(c.documentoId, c.tipo)); // SCRUM-307 (T7)
}

/** SCRUM-2198ae · lo mismo para las que YaQu ha RECHAZADO al vaciar la cola: `fn` recibe `[{ tipo, documentoId }]`. */
const oyentesDeRechazos = new Set();
function alRechazarseFirmas(fn) {
  oyentesDeRechazos.add(fn);
  return () => { oyentesDeRechazos.delete(fn); };
}

/**
 * Vacía la cola: sube lo que pueda y deja dentro lo que no.
 *
 * `subirFirma(firma)` hace la petición real; se inyecta para poder ejercitar el camino entero
 * contra el banco de red.
 *
 * Devuelve `{ estado, subidas, yaEstaban, quedan, fallidas, rechazadas }`. `rechazadas` (SCRUM-890)
 * son las que el servidor rechazó por el documento y han SALIDO de la cola: se dice cuáles y con
 * qué código, porque salir en silencio sería otro fallo mudo.
 *
 * 🔴 EL SUELO: si no se consigue LEER la cola, NO se dice «nada pendiente». Se devuelve el estado
 * del almacén tal cual —NO_DISPONIBLE o FALLO— y `quedan: null`. «Cola vacía» y «no supe mirarla»
 * son la misma pantalla y significan lo contrario, y aquí el segundo le dice al profesional que
 * está todo a salvo.
 */
async function drenarFirmasPendientes(subirFirma, opciones) {
  const plazo = (opciones && opciones.plazoMs) || 0;   // 0 = el de la casa (api.js)

  const cola = await window.leerFirmasPendientes();
  if (!cola || cola.estado !== window.GUARDADO || !Array.isArray(cola.firmas)) {
    // SCRUM-307 (T5) · en cuanto el almacén conteste se vuelve a intentar, sin esperar a que vuelva la red.
    cuandoConteste(cola, () => esperarDrenadosEnVuelo().then(drenarSiNoSeEstaDrenando));
    return {
      estado: (cola && cola.estado) || window.FALLO,
      subidas: 0, yaEstaban: 0, quedan: null, fallidas: [], rechazadas: [],
    };
  }

  let subidas = 0;
  let yaEstaban = 0;
  const confirmadas = [];   // SCRUM-1373 · las que el servidor tiene y han salido de la cola
  // `entro` · cuándo se dio la que YaQu acaba de guardar. Es para las otras pestañas: con «ya la tenía» no se sabe cuál es.
  const confirmada = (firma, entro) => confirmadas.push({ tipo: firma.tipo || 'albaran', documentoId: firma.albaranId, entro });
  const fallidas = [];
  const rechazadas = [];
  const sinEntrar = []; // SCRUM-2198ae · las mismas, para la pantalla que las esté enseñando
  let resueltas = 0; // SCRUM-307 (T5) · el servidor ya ha dicho qué hace con ellas, hayan salido de la cola o no

  const espera = await firmasDeParteQueEsperan(cola.firmas); // SCRUM-307 (T4)

  for (const firma of ordenDeDrenado(cola.firmas)) {
    if (espera(firma)) {
      fallidas.push({ clave: firma.claveIdempotencia, motivo: 'paro_pendiente' });
      continue;
    }
    // 🔴 UNA QUE FALLA NO BLOQUEA A LAS DEMÁS — pero tampoco se salta EN SILENCIO: cae en
    // `fallidas` con su motivo, para que quien mire pueda decir cuál y por qué.
    const r = await window.esperarLoQueLaRed(mandarYApuntar(firma.claveIdempotencia, firma.signatureData, async () => subirFirma(firma), !(opciones && opciones.sinEsperar)), plazo);

    apuntarElCorte(r.error ? esDeLaRed(r.error) : !window.confirmaElServidor(r.valor)); // sin contestar a tiempo, tampoco confirma
    if (r.vencio) {
      fallidas.push({ clave: firma.claveIdempotencia, motivo: 'no respondió a tiempo' });
      continue;
    }
    if (r.error) {
      if (elServidorYaLaTiene(r.error)) {
        // Ya está a salvo: sale de la cola igual que si la hubiéramos subido nosotros.
        const quitada = await window.quitarFirmaPendiente(firma.claveIdempotencia);
        resueltas += 1;
        cuandoConteste(quitada, () => avisarDeFirmasConfirmadas([{ tipo: firma.tipo || 'albaran', documentoId: firma.albaranId }]));
        await olvidarElRechazo(firma.claveIdempotencia);
        if (quitada && quitada.estado === window.GUARDADO) { yaEstaban += 1; confirmada(firma); }
        else fallidas.push({ clave: firma.claveIdempotencia, motivo: 'el servidor la tiene y no se pudo sacar de la cola' });
        continue;
      }
      if (elServidorLaRechaza(r.error)) {
        // SCRUM-890 · rechazada por el documento: el mismo no en cada apertura. Sale, y se DICE —
        // primero la constancia y DESPUÉS fuera de la cola: al revés, un proceso que muera en medio
        // deja un rechazo que no ve nadie.
        if (!(await dejarConstanciaDelRechazo(firma, r.error.code))) {
          fallidas.push({ clave: firma.claveIdempotencia, motivo: 'el servidor la rechaza y no se pudo dejar constancia' });
          continue;
        }
        const quitada = await window.quitarFirmaPendiente(firma.claveIdempotencia);
        resueltas += 1;
        if (quitada && quitada.estado === window.GUARDADO) {
          rechazadas.push({ clave: firma.claveIdempotencia, codigo: r.error.code || null });
          sinEntrar.push({ tipo: firma.tipo || 'albaran', documentoId: firma.albaranId });
        } else {
          fallidas.push({ clave: firma.claveIdempotencia, motivo: 'el servidor la rechaza y no se pudo sacar de la cola' });
        }
        continue;
      }
      fallidas.push({ clave: firma.claveIdempotencia, motivo: String((r.error && r.error.message) || r.error) });
      continue;
    }
    if (!window.confirmaElServidor(r.valor)) {
      // Respondió algo que no es una confirmación —el HTML de un portal cautivo—. No subió.
      fallidas.push({ clave: firma.claveIdempotencia, motivo: 'la respuesta no confirma' });
      continue;
    }

    // CONFIRMADA. Sólo aquí sale de la cola.
    const quitada = await window.quitarFirmaPendiente(firma.claveIdempotencia);
    resueltas += 1;
    cuandoConteste(quitada, () => avisarDeFirmasConfirmadas([{ tipo: firma.tipo || 'albaran', documentoId: firma.albaranId }]));
    await olvidarElRechazo(firma.claveIdempotencia);
    if (quitada && quitada.estado === window.GUARDADO) { subidas += 1; confirmada(firma, firma.encoladaEn); }
    else fallidas.push({ clave: firma.claveIdempotencia, motivo: 'subió y no se pudo sacar de la cola' });
  }

  const despues = await window.leerFirmasPendientes();
  const quedan = (despues && despues.estado === window.GUARDADO && Array.isArray(despues.firmas))
    ? despues.firmas.length
    : null;   // se pudo drenar y no se pudo releer: no se inventa un cero

  // Si la cola quedó vacía DE VERDAD —leída y sin nada—, ya no hay nada que perder: se retira la
  // marca. Dejarla puesta haría que el siguiente arranque avisara de una pérdida que no hubo.
  //
  // 🔴 SCRUM-1354 · PERO SÓLO SI ESTE DRENADO LA VACIÓ. Si la encontró ya vacía no ha drenado nada
  // y no sabe POR QUÉ está vacía: puede ser que el navegador se la llevara. Antes la borraba igual,
  // y si llegaba al arranque antes que `detectarDesalojo` una pérdida real salía «sin pérdida». La
  // marca de una cola vacía es del detector, que es quien la consume al avisar.
  const teniaAlgo = cola.firmas.length > 0;
  // SCRUM-307 (T5) · y si el almacén no contesta al releer, pero el servidor ya ha respondido a TODAS, tampoco queda nada
  // que perder. Dejarla avisaría de firmas borradas que están en YaQu.
  const nadaQuePerder = quedan === 0 || Boolean(despues && despues.alFinal && resueltas === cola.firmas.length);
  if (teniaAlgo && nadaQuePerder && typeof window.olvidarQueHuboCola === 'function') window.olvidarQueHuboCola();
  avisarDeFirmasConfirmadas(confirmadas);
  avisarDeRechazos(sinEntrar);
  if (lasOtrasPestanas && (confirmadas.length || sinEntrar.length)) lasOtrasPestanas.postMessage({ confirmadas, rechazadas: sinEntrar });
  return { estado: window.GUARDADO, subidas, yaEstaban, quedan, fallidas, rechazadas };
}

/**
 * Sube UNA firma de la cola por el mismo endpoint que el botón de firmar.
 *
 * ⚠️ Se envía SÓLO lo que el servidor acepta —`signatureData`, `firmadoPorNombre`,
 * `firmadoPorCalidad`, `firmadoPorCalidadOtro`, medido en
 * `src/modules/jobs/app/routes/albaranes.routes.ts:639-703`—. `claveIdempotencia`, `albaranId` y
 * `encoladaEn` son NUESTROS: sirven para manejar la cola y no viajan. El endpoint de firmar **no
 * acepta clave de idempotencia** y metérsela sería tocar el sellado.
 *
 * 🔴 SCRUM-1229 · `firmadoTecnicoNombre` también viaja: es el nombre que lee
 * `/admin/partes/:id/firmar-tecnico` (`partes.routes.ts`). Sin él, la firma del técnico encolada
 * sin cobertura subía sin nombre, el servidor la rechazaba (400) y salía de la cola como rechazada:
 * se perdía. Las firmas de albarán y de cliente no lo llevan, así que para ellas nada cambia.
 *
 * SCRUM-307 (T2) · `huella` es la del contenido que se vio al firmar un PARTE, tal cual la dio el
 * servidor. Una firma guardada antes no la lleva, y sube como siempre.
 *
 * SCRUM-2198ab · la del técnico dice además cuánto hace que se firmó (`firmadaHaceMs`), nunca la hora del móvil: YaQu lo resta de
 * SU reloj y lo usa solo para el día en que consta la revisión. Si la cuenta no sale (el reloj se movió), no se manda.
 *
 * SCRUM-2198ae · `lista` solo la lleva la de un parte firmado con respuestas sin subir: ver `subirConSuLista`.
 */
function subirFirmaDeLaCola(firma) {
  const cuerpo = { signatureData: firma.signatureData };
  for (const campo of ['firmadoPorNombre', 'firmadoPorCalidad', 'firmadoPorCalidadOtro', 'firmadoTecnicoNombre', 'huella']) {
    if (firma[campo] !== undefined) cuerpo[campo] = firma[campo];
  }
  const hace = firma.tipo === 'parte-tecnico' && firma.encoladaEn > 0 ? Date.now() - firma.encoladaEn : null;
  if (Number.isSafeInteger(hace) && hace >= 0) cuerpo.firmadaHaceMs = hace;
  // 🔴 A SU ENDPOINT, y el default importa: una firma encolada por una versión ANTERIOR a
  // SCRUM-652 no tiene `tipo`, y es de un albarán por construcción —era lo único que se podía
  // firmar—. Sin el default se quedaría sin ruta y sin subir, después de haber sobrevivido a la
  // falta de cobertura que la puso ahí.
  // 🔴 SCRUM-653 · EL MAPA GUARDA LA RUTA ENTERA, NO LA BASE.
  //
  // Antes era `{ albaran: '/admin/albaranes', parte: '/admin/partes' }` y se le pegaba
  // `/${id}/firmar`. La firma del TÉCNICO no cambia la base: cambia el SUFIJO
  // (`/firmar-tecnico`), así que con el mapa viejo no había forma de expresarla sin meter un `if`
  // aquí dentro. Con la ruta entera, añadir un tipo es añadir una línea.
  //
  // ⚠️ `albaran` sigue PRIMERO y sigue siendo el default: una firma encolada por una versión
  // anterior no tiene `tipo`, y es de un albarán por construcción.
  const RUTAS = {
    albaran: (id) => `/admin/albaranes/${id}/firmar`,
    parte: (id) => `/admin/partes/${id}/firmar`,
    'parte-tecnico': (id) => `/admin/partes/${id}/firmar-tecnico`,
  };
  const base = RUTAS[firma.tipo || 'albaran'];
  if (!base) {
    // Ni se adivina ni se cae al albarán: subir la firma de un documento desconocido a la ruta
    // equivocada es peor que no subirla. Se queda en la cola y se dice cuál.
    return Promise.reject(Object.assign(new Error(`tipo de documento desconocido: ${firma.tipo}`), { tipoDesconocido: true }));
  }
  if (firma.lista) cuerpo.lista = firma.lista;
  if (firma.lista) cuerpo.huella = huellaDeLaCola(firma.huella);
  return subirConSuLista(firma.albaranId, firma.lista, window.apiRequest, () => window.apiRequest(base(firma.albaranId), {
    method: 'POST',
    body: JSON.stringify(cuerpo),
  }));
}

/**
 * El drenado tal y como lo dispara la aplicación al abrirse.
 *
 * No lanza nunca: cerrar la cola no puede tumbar el arranque del dashboard. Y **repinta el aviso**
 * al terminar, porque el contador es el ÚNICO sitio donde el profesional ve que el drenado
 * funcionó: si sube una firma y el número no se mueve, para él no ha pasado nada.
 */
const drenadosEnVuelo = new Set();
/**
 * SCRUM-1354 · Resuelve cuando no queda ningún drenado a medias. No lanza nunca.
 *
 * Lo usa el detector de desalojo del arranque: entre que el drenado saca la última firma y retira
 * la marca hay una lectura de la cola, y un detector que mirase justo ahí vería «hubo cola y está
 * vacía» de una cola que se acaba de subir entera. El drenado tiene plazo (el de `api.js`), así
 * que esto no espera para siempre.
 */
function esperarDrenadosEnVuelo() {
  return Promise.allSettled([...drenadosEnVuelo]).then(() => undefined);
}

function drenarAlAbrir() {
  const antes = [...drenadosEnVuelo]; // SCRUM-307t9 · nunca dos a la vez: el segundo, detrás
  const p = antes.length ? Promise.allSettled(antes).then(cuandoNoVacieOtraPestana) : cuandoNoVacieOtraPestana();
  drenadosEnVuelo.add(p);
  const soltar = () => { drenadosEnVuelo.delete(p); };
  p.then(soltar, soltar);
  return p;
}

/**
 * SCRUM-307t9 · si otra pestaña está vaciando la cola, se espera a que acabe y se mira lo que quede. Pasado un minuto se vacía igual:
 * el móvil la puede tener parada, y la firma no subiría. Si las dos mandan la misma, YaQu guarda una y a la otra le dice que ya la tiene.
 */
const ESPERA_A_LA_OTRA_PESTANA_MS = 60000;
function cuandoNoVacieOtraPestana() {
  if (!losCerrojos()) return drenarAlAbrirDeVerdad();
  const rendirse = new AbortController();
  const reloj = setTimeout(() => rendirse.abort(), ESPERA_A_LA_OTRA_PESTANA_MS);
  return conCerrojo('yaqu-cola', { signal: rendirse.signal }, () => { clearTimeout(reloj); return drenarAlAbrirDeVerdad(); },
    () => { clearTimeout(reloj); return drenarAlAbrirDeVerdad(rendirse.signal.aborted); });
}

/** `sinEsperar` · también las que otra pestaña dice estar mandando. */
async function drenarAlAbrirDeVerdad(sinEsperar) {
  seCortoLaRed = false;
  // SCRUM-307 (T3) · leer las copias de los partes borra las caducadas. Aquí, para que se vayan al abrir YaQu
  // aunque nadie abra un parte. Nadie espera por ello.
  if (typeof window.leerCopiasDePartes === 'function') window.leerCopiasDePartes().catch(() => {});
  if (typeof window.leerFirmasPendientes !== 'function') return null;
  let r = null;
  try {
    await subirParosPendientes(); // SCRUM-307 (T4) · primero los paros: con el parte firmado ya no entran
    r = await drenarFirmasPendientes(subirFirmaDeLaCola, { sinEsperar });
  } catch (_e) {
    r = null;   // el drenado es best-effort; lo que NO puede es quedarse a medias sin decirlo
  }
  try {
    if (typeof window.pintarFirmasPendientesEnHome === 'function') {
      await window.pintarFirmasPendientesEnHome();
    }
  } catch (_e) { /* la home puede no estar montada todavía */ }
  return r;
}

// Frontend vanilla, sin bundler: se publica en `window` como el resto del dashboard.
/**
 * 🔴 SCRUM-919 · LA COLA TAMBIÉN SE VACÍA AL VOLVER LA RED Y AL VOLVER A PRIMER PLANO.
 *
 * Medido por la Sesión 0 con corte real (17-sep-2026): sólo se vaciaba al RECARGAR. Ni el evento
 * `online` ni sacar el móvil del bolsillo la tocaban, así que una firma hecha en un sótano se quedaba
 * en el móvil hasta que alguien recargaba la app.
 *
 * Sigue sin haber Background Sync ni push (ver `app.js`): esto sólo funciona CON YaQu ABIERTO, y el
 * texto del pad lo dice así.
 *
 * El cerrojo evita dos vaciados a la vez (`online` y `visibilitychange` suelen llegar juntos al salir
 * de un sótano). Aun sin él, la idempotencia de hoy (clave de idempotencia + `*_locked` = ya la tiene)
 * impediría una firma doble; el cerrojo ahorra la segunda subida.
 */
let vaciadoEnCurso = null;
function drenarSiNoSeEstaDrenando() {
  if (vaciadoEnCurso) return vaciadoEnCurso;
  vaciadoEnCurso = drenarAlAbrir().finally(() => { vaciadoEnCurso = null; });
  return vaciadoEnCurso;
}

/**
 * SCRUM-307t9 · AL ABRIR Y AL VOLVER, SI FALLA POR LA RED SE INTENTA TRES VECES MÁS, Y YA.
 *
 * El navegador dice «hay red» antes de que la haya: la primera petición falla en milisegundos y la firma se quedaba en el móvil hasta
 * el siguiente gesto. Medido en Chromium: 5 de 30 veces, y siempre si la red tarda 2 s. Y si al abrir ya cree que la hay, no avisa
 * nunca. `primero` es el vaciado con el que se empieza. Si llega otra señal, manda la nueva. Si se pierde la red o entra otra cuenta mientras se espera, no se insiste.
 */
const REINTENTOS_DE_LA_COLA_MS = [3000, 10000, 30000];
let vuelta = 0;
async function insistirConLaCola(primero) {
  const mia = ++vuelta;
  const quien = window.cuentaDeEsteMovil();
  for (const espera of [0, ...REINTENTOS_DE_LA_COLA_MS]) {
    if (espera) {
      await new Promise((r) => { const reloj = setTimeout(r, espera); if (reloj && reloj.unref) reloj.unref(); });
      if (mia !== vuelta || window.navigator.onLine === false || window.cuentaDeEsteMovil() !== quien) return;
    }
    await (espera ? drenarSiNoSeEstaDrenando() : primero);
    if (!seCortoLaRed) return;
  }
}

/** Engancha el vaciado a `online` y a `visibilitychange` → visible. Una sola vez por ventana. */
function activarDrenadoAlVolver(win, doc) {
  const w = win || window; const d = doc || document;
  if (!w || !d || typeof w.addEventListener !== 'function' || typeof d.addEventListener !== 'function') return false;
  if (w.__yaquDrenadoAlVolver) return false;
  w.__yaquDrenadoAlVolver = true;
  oirALasOtrasPestanas(w); // SCRUM-307t9
  w.addEventListener('online', () => { insistirConLaCola(drenarSiNoSeEstaDrenando()); });
  d.addEventListener('visibilitychange', () => { if (d.visibilityState === 'visible') insistirConLaCola(drenarSiNoSeEstaDrenando()); });
  return true;
}

window.pararConRedDeSeguridad = pararConRedDeSeguridad;   // SCRUM-307 (T4)
window.subirParosPendientes = subirParosPendientes;
window.olvidarElParo = olvidarElParo;
window.alSubirseUnParo = alSubirseUnParo;
window.subirFirmaDeLaCola = subirFirmaDeLaCola;
window.drenarAlAbrir = drenarAlAbrir;
window.esperarDrenadosEnVuelo = esperarDrenadosEnVuelo;   // SCRUM-1354
window.drenarSiNoSeEstaDrenando = drenarSiNoSeEstaDrenando;   // SCRUM-919
window.activarDrenadoAlVolver = activarDrenadoAlVolver;
window.insistirConLaCola = insistirConLaCola;   // SCRUM-307t9
window.claveDeFirma = claveDeFirma;
window.encolarFirma = encolarFirma;
window.firmarConRedDeSeguridad = firmarConRedDeSeguridad;
window.ordenDeDrenado = ordenDeDrenado;
window.elServidorYaLaTiene = elServidorYaLaTiene;
window.elServidorLaRechaza = elServidorLaRechaza;
window.drenarFirmasPendientes = drenarFirmasPendientes;
window.subirConSuLista = subirConSuLista;   // SCRUM-2198ae
window.alRechazarseFirmas = alRechazarseFirmas;
window.alConfirmarseFirmas = alConfirmarseFirmas;   // SCRUM-1373
window.decirQueValeLaAnterior = decirQueValeLaAnterior;   // SCRUM-307 (T7)
