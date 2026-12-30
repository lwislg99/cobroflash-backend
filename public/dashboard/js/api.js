// public/dashboard/js/api.js

// Si el backend sirve el dashboard desde el mismo dominio, base = "".
const API_BASE_URL = ""; // mismo origin (http://localhost:3000)

// ═════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-451 · EL PLAZO DE RED VIVE AQUÍ, Y CORTA
//
// LA VÍCTIMA: un profesional con mala cobertura abre una pantalla, la petición se queda en el
// aire, y la pantalla espera PARA SIEMPRE. Ni datos, ni error, ni nada. En SCRUM-448 se midió que
// de 10 vistas que el banco pinta con la petición colgada, **nueve se quedan mudas**.
//
// SCRUM-448 puso el primer plazo de la casa DENTRO de una vista, y dejó dicho que ése era el
// momento de decidir: o baja a un sitio común, o las otras nueve crecen cada una el suyo. Baja.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// 🔴 EL PLAZO ES **SOLO PARA GET**, Y ESO NO ES PEREZA: ESTÁ MEDIDO
//
// Censo por AST sobre `public/` entero (136 llamadas a `apiRequest`, 31 ficheros):
//   · **58 GET «pelados»** —sin opciones, o solo `method:'GET'`—. Cero GET con `headers` o `body`,
//     así que dos peticiones a la misma ruta son LA MISMA petición, sin ambigüedad.
//   · **78 MUTACIONES** (POST 56 · PATCH 10 · PUT 8 · DELETE 4).
//   · Las 4 descargas pesadas (ZIP de portabilidad, XML VeriFactu) NO pasan por aquí: van por
//     `descargarBinario`, con su propio `fetch`. **No les toca este plazo**, y no se les pone uno
//     a ojo: un ZIP de evidencias y un listado de cobros no aguantan lo mismo.
//
// Abortar un GET no cuesta nada: es idempotente y se vuelve a pedir. **Abortar una MUTACIÓN es
// otra cosa**: el servidor ha podido procesarla ya, el profesional ve un error, lo repite, y sale
// una segunda factura. Eso es dinero y es el camino de emisión, así que no se decide aquí.
// Queda PARADO y propuesto al fundador. Las 78 mutaciones siguen exactamente como estaban.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// EL NÚMERO: 10 s, el mismo que ya decidió el fundador en SCRUM-448, y por lo mismo. No hay p95
// de estas rutas en producción y no se inventa; es el umbral clásico a partir del cual una
// persona deja de creer que el sistema trabaja y empieza a creer que está roto. Referencia
// general, no dato nuestro. **Un sitio, una constante**: `cobrosView` ya no tiene el suyo.
// ═════════════════════════════════════════════════════════════════════════════════════════

/** El plazo, en milisegundos. `var` a propósito: así un test puede acortarlo desde `window`. */
var PLAZO_RED_MS = (typeof window !== 'undefined' && window.PLAZO_RED_MS) || 10000;

/**
 * SCRUM-358 (H3 · fase 3) · ESPERAR A LA RED LO QUE LA CASA HAYA DECIDIDO ESPERAR — sin abortar.
 *
 * Vive AQUÍ, junto a la constante, y no en quien la usa. El drenado de la cola de firmas necesita
 * rendirse con una firma para poder pasar a la siguiente —si no, contra una red que acepta y no
 * entrega la primera petición no vuelve nunca y las demás no suben jamás—, y su primera versión se
 * declaró su propio plazo. **El guard de SCRUM-451 lo cazó y tenía razón**: el mecanismo era otro,
 * pero la decisión era la misma —cuánto espera el producto a la red— y ésa vive en un sitio para
 * que el día que se mida cambie en una línea.
 *
 * ⚠️ NO ABORTA NADA, y por eso no es el plazo del `POST`. Abortar una mutación puede duplicar una
 * factura y eso está PARADO (SCRUM-459): aquí sólo se deja de esperar. La petición sigue su curso;
 * si llegó, el reintento se encontrará el 409 del documento ya firmado.
 *
 * Devuelve `{ valor }`, `{ error }` o `{ vencio: true }` — tres salidas, porque significan cosas
 * distintas y quien llama tiene que poder separarlas.
 */
function esperarLoQueLaRed(promesa, ms) {
  const tope = ms || PLAZO_RED_MS;
  return new Promise((resolver) => {
    let vivo = true;
    const t = setTimeout(() => { if (vivo) { vivo = false; resolver({ vencio: true }); } }, tope);
    if (t && t.unref) t.unref();
    promesa.then(
      (valor) => { if (vivo) { vivo = false; clearTimeout(t); resolver({ valor }); } },
      (error) => { if (vivo) { vivo = false; clearTimeout(t); resolver({ error }); } },
    );
  });
}
if (typeof window !== 'undefined') window.esperarLoQueLaRed = esperarLoQueLaRed;

/**
 * 🔴 QUÉ RESPUESTA MANDA: la de la ÚLTIMA petición lanzada para esa ruta, y solo ésa.
 *
 * Abortar NO quita la necesidad de esto: el aborto no es instantáneo, y una respuesta que ya venía
 * de camino puede llegar DESPUÉS de otra más nueva y pintar encima una lista más vieja, sin que
 * nada lo diga. Es el defecto que nadie ve hasta que muerde.
 *
 * ⚠️ Y NO SE DESCARTA LA VIEJA EN SILENCIO, que era lo primero que pensé: está medido que **22
 * rutas se piden desde más de un sitio** —`/admin/jobs/{}` desde 7, `/admin/merchant` desde 6,
 * `/admin/metrics/home` desde 2 en la MISMA vista—. Descartar dejaría a un llamador legítimo sin
 * su respuesta para siempre, y eso es una avería nueva, no un arreglo. Lo que se hace es
 * **compartir**: al que se quedó atrás se le entrega el resultado de la MÁS NUEVA. Nadie se queda
 * sin respuesta y nadie pinta datos viejos.
 */
const _secuenciaPorRuta = Object.create(null);
const _ultimaPorRuta = Object.create(null);

/** Marca el error de un plazo vencido con la MISMA señal que un fallo de red (SCRUM-404). */
function errorDeRedVencido(causa) {
  // No se inventa microcopy: se marca. `sinRed` porque para el profesional es el mismo hecho
  // —no hay cobertura— y las vistas que ya se bifurcan por esa marca siguen valiendo.
  const e = new Error('la petición ha superado el plazo de red');
  e.sinRed = true;
  e.vencido = true;
  e.causaOriginal = causa;
  return e;
}

/** Una petición, de principio a fin. El plazo cubre TAMBIÉN la descarga del cuerpo. */
async function _enviar(url, finalOptions, ctrl) {
  const opciones = ctrl ? { ...finalOptions, signal: ctrl.signal } : finalOptions;
  // 🔴 EL PLAZO CUBRE TAMBIÉN EL CUERPO, y de eso depende que corte algo: `fetch` vuelve con las
  // CABECERAS y el cuerpo se sigue bajando después, así que un plazo que muriera al resolver el
  // `fetch` dejaría vivo justo lo que gasta los datos del profesional.
  //
  // ⚠️ Lo que lo sostiene es el `await` de aquí abajo, no el de dentro de `_pedir`: el `finally`
  // corre cuando `_enviar` sale, y sin ese `await` saldría con la promesa todavía en la mano —
  // limpiando el plazo antes de bajar nada—. Probado en rojo: quitarlo pone el test del cuerpo en
  // rojo; quitar el `await` de `res.json()` NO, porque `_pedir` encadena su promesa igual.
  const plazo = ctrl ? setTimeout(() => ctrl.abort(), PLAZO_RED_MS) : null;
  try {
    return await _pedir(url, opciones);
  } catch (e) {
    if (ctrl && ctrl.signal && ctrl.signal.aborted) throw errorDeRedVencido(e);
    throw e;
  } finally {
    if (plazo) clearTimeout(plazo);
  }
}

/**
 * SCRUM-459 · el error de una MUTACIÓN vencida. `incierto`, y **sin `sinRed`**.
 *
 * La diferencia no es de matiz: `sinRed` significa «no hay cobertura, no salió», y sobre una
 * mutación eso es una afirmación que no podemos hacer — la petición pudo llegar entera y morir la
 * respuesta. Quien lea esta marca tiene que poder decir «no lo sé» y ofrecer reintentar, cosa que
 * solo es segura porque el camino de firma viaja con `claveIdempotencia` (SCRUM-358/425).
 */
function errorDeMutacionIncierta(causa) {
  const e = new Error('no se pudo confirmar si la petición llegó');
  e.incierto = true;
  e.vencido = true;
  e.causaOriginal = causa;
  return e;
}

/** Una MUTACIÓN, con plazo. Mismo corte que las lecturas; distinto significado al vencer. */
async function _enviarMutacion(url, finalOptions, ctrl) {
  const opciones = ctrl ? { ...finalOptions, signal: ctrl.signal } : finalOptions;
  const plazo = ctrl ? setTimeout(() => ctrl.abort(), PLAZO_RED_MS) : null;
  try {
    return await _pedir(url, opciones);
  } catch (e) {
    if (ctrl && ctrl.signal && ctrl.signal.aborted) throw errorDeMutacionIncierta(e);
    throw e;
  } finally {
    if (plazo) clearTimeout(plazo);
  }
}

/**
 * ¿Es esto un cuerpo que `fetch` sabe enviar TAL CUAL?
 *
 * Una cadena, sí — y son las 52 llamadas que ya hacen `JSON.stringify` fuera. Los tipos del
 * navegador (FormData, Blob, URLSearchParams…) también: serializarlos con `JSON.stringify` daría
 * `{}` y perdería el fichero entero sin ningún error. Todo lo demás —un objeto plano, un array—
 * no viaja: hay que serializarlo.
 *
 * Las comprobaciones van con `typeof x !== 'undefined'` porque este mismo fichero se carga en
 * contextos sin DOM (los tests lo evalúan con `new Function`), y ahí `FormData` no existe.
 */
function esCuerpoQueFetchEnvia(body) {
  if (typeof body === 'string') return true;
  const nativos = ['FormData', 'Blob', 'File', 'URLSearchParams', 'ArrayBuffer', 'ReadableStream'];
  for (const nombre of nativos) {
    const Tipo = typeof globalThis !== 'undefined' ? globalThis[nombre] : undefined;
    if (typeof Tipo === 'function' && body instanceof Tipo) return true;
  }
  // Vistas sobre un buffer (Uint8Array y compañía): `fetch` las envía como bytes.
  if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(body)) return true;
  return false;
}

async function apiRequest(path, options = {}) {
  const url = API_BASE_URL + path;

  const finalOptions = {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  };

  // ─────────────────────────────────────────────────────────────────────────────────────────
  // SCRUM-704 · UN `body` QUE NO ES CADENA VIAJA COMO «[object Object]»
  //
  // `fetch` no serializa nada: a lo que no es un cuerpo válido le aplica `String(x)`, y de un
  // objeto plano eso sale **"[object Object]"**. Medido, no deducido:
  //
  //     new Request(url, { body: { direccion: 'Av. Rey Juan Carlos 145' } })  ->  "[object Object]"
  //
  // Con `Content-Type: application/json`, al servidor le llega basura que no parsea, y el campo
  // NO SE GUARDA. Le pasaba a dos: el nombre del Trabajo y **la dirección de la obra** — que es
  // donde se presenta el técnico. Si el jefe la corrige y no se guarda, el técnico va a la
  // dirección vieja: un desplazamiento perdido, de los que Tecnosel apunta como coste real.
  //
  // 🔴 POR QUÉ NORMALIZAR Y NO «SERIALIZAR SIEMPRE», que es el arreglo que parece obvio y rompe
  // 52 sitios. Censo por AST sobre `public/` (SCRUM-704): de **55** llamadas con `body`,
  // **52 ya mandan `JSON.stringify(...)`**, 2 mandaban objeto y 1 manda una cadena o `undefined`.
  // La convención de la casa es serializar FUERA. Un `JSON.stringify` incondicional aquí les
  // metería la cadena DENTRO DE OTRA CADENA —`"{\"a\":1}"` en vez de `{"a":1}`— y el servidor
  // recibiría un string donde espera un objeto: cambiaría un fallo silencioso por otro, y en 52
  // sitios en vez de 2.
  //
  // Así que sólo se serializa lo que NO es ya un cuerpo que `fetch` sepa enviar. Los 52 pasan
  // intactos POR CONSTRUCCIÓN, no por una lista de excepciones.
  //
  // ⚠️ Se arregla AQUÍ y no en los dos llamadores: arreglar los dos deja la puerta abierta para el
  // siguiente, y el siguiente tampoco daría error. Éste es el único punto por el que pasan todos.
  if (finalOptions.body !== undefined && finalOptions.body !== null && !esCuerpoQueFetchEnvia(finalOptions.body)) {
    finalOptions.body = JSON.stringify(finalOptions.body);
  }

  const metodo = String(finalOptions.method || 'GET').toUpperCase();

  // ─────────────────────────────────────────────────────────────────────────────────────────
  // SCRUM-459 · LAS MUTACIONES TAMBIÉN TIENEN PLAZO, Y SU VENCIMIENTO SIGNIFICA OTRA COSA
  //
  // Hasta hoy salían «sin plazo y sin secuencia», y un POST contra una red que ACEPTA la conexión
  // y no entrega **no vuelve nunca**: no da error, da silencio. El profesional que acaba de
  // recoger una firma en una obra se queda mirando la pantalla sin saber si llegó.
  //
  // 🔴 PERO UN POST VENCIDO NO ES «FALLÓ»: ES «NO LO SÉ». Son TRES estados —llegó, no llegó, y no
  // se sabe— y por eso NO se reutiliza `errorDeRedVencido`, que marca `sinRed`. Las vistas que se
  // bifurcan por esa marca dirían «no hay cobertura» sobre algo que puede estar guardado, y eso
  // invita a repetir la operación. «No se envió» cuando sí se envió es peor que «no sé si se envió».
  //
  // La secuencia por ruta NO se aplica aquí: descartar una mutación por vieja sería tirar una
  // escritura que el profesional dio por hecha.
  if (metodo !== 'GET' || finalOptions.body) {
    const ctrlMut = typeof AbortController === 'function' ? new AbortController() : null;
    return _enviarMutacion(url, finalOptions, ctrlMut);
  }

  let mia = (_secuenciaPorRuta[path] = (_secuenciaPorRuta[path] || 0) + 1);
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const promesa = _enviar(url, finalOptions, ctrl);
  _ultimaPorRuta[path] = promesa;

  let resultado; let fallo = null;
  try { resultado = await promesa; } catch (e) { fallo = e; }

  // Si mientras tanto salió otra para esta misma ruta, la que manda es la suya — y se espera, para
  // que quien preguntó primero también reciba lo último. El bucle cubre el caso de que la más
  // nueva quede a su vez superada mientras se la espera.
  while (_secuenciaPorRuta[path] !== mia) {
    mia = _secuenciaPorRuta[path];
    try { resultado = await _ultimaPorRuta[path]; fallo = null; }
    catch (e) { fallo = e; resultado = undefined; }
  }

  if (fallo) throw fallo;
  return resultado;
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-1925 P5 · UN BOTÓN DE IA SE PINTA SOLO SI SU TAREA SE SIRVE.
//
// Con Gemini apagado (SCRUM-1919) cinco botones de IA seguían pintados y contestaban «sin IA» al
// pulsarlos: botones muertos. El servidor dice qué tareas sirve el cerebro DE ESTE comercio en
// `GET /admin/ia/disponible` → `{ adaptador, tareas: [{ tarea, tareaVersion }] }` (SCRUM-1925 P4);
// en producción `tareas: []`.
//
// Falla CERRADO: el botón nace oculto y solo se enseña si la respuesta llega y nombra su tarea. Sin
// red, 5xx o una forma rara → oculto. Un botón que no hará nada es peor que no verlo. Ocultar no es
// escribir: aquí no hay texto nuevo.
//
// Las tareas de abajo NO están hoy en el registro del servidor (`REGISTRO_TAREAS`, que solo tiene
// `importador.mapeo_columnas`): por eso los cinco botones salen ocultos. Darles tarea es un cambio
// revisado del registro; cuando llegue, su id tiene que ser EXACTAMENTE el de aquí, o cambiarse aquí.
const TAREAS_IA_DE_PANTALLA = Object.freeze({
  sugerirLineasPresupuesto: 'presupuesto.sugerir_lineas', // «✨ Sugerir con IA» y «🎤 Dictar el trabajo»
  leerTicketGasto: 'gasto.leer_ticket',                   // «Leer ticket»
  ordenarDictadoParte: 'parte.ordenar_dictado',           // «Ordenar en líneas»
  lineasDictadasAlbaran: 'albaran.sugerir_lineas',        // «🎤 Dictar el parte»
});

// Una petición por carga de página: la lista solo cambia con un despliegue. Un fallo NO se guarda,
// para que la siguiente pantalla vuelva a preguntar en vez de quedarse ciega hasta recargar.
let _iaTareasPendiente = null;
function iaTareasDisponibles() {
  if (_iaTareasPendiente) return _iaTareasPendiente;
  const pedida = (async () => {
    try {
      const d = await apiRequest('/admin/ia/disponible');
      if (!d || !Array.isArray(d.tareas)) return null;
      return new Set(d.tareas.map((t) => (t && typeof t.tarea === 'string' ? t.tarea : null)).filter(Boolean));
    } catch (_) {
      return null;
    }
  })();
  const promesa = pedida.then((tareas) => {
    if (!tareas) { _iaTareasPendiente = null; return new Set(); }
    return tareas;
  });
  _iaTareasPendiente = promesa;
  return promesa;
}

/**
 * Oculta YA `elementos` y los enseña solo si `tarea` se sirve. Devuelve si se enseñaron.
 * Usa el atributo `hidden` (regla global `[hidden]` de styles.css, SCRUM-731), que gana a cualquier
 * `style.display` que la pantalla ponga después, así que no pisa la lógica propia de cada botón.
 */
function iaMostrarSoloSiDisponible(tarea, elementos) {
  const lista = (Array.isArray(elementos) ? elementos : [elementos]).filter(Boolean);
  lista.forEach((el) => { el.hidden = true; });
  return iaTareasDisponibles().then((tareas) => {
    const hay = typeof tarea === 'string' && tareas.has(tarea);
    if (hay) lista.forEach((el) => { el.hidden = false; });
    return hay;
  }, () => false);
}

async function _pedir(url, finalOptions) {
  // SCRUM-404 · UN FALLO DE RED Y UN RECHAZO DEL SERVIDOR PIDEN COSAS DISTINTAS AL PROFESIONAL:
  // esperar a tener cobertura, o llamar por teléfono. Sin envolver el `fetch` los dos llegaban
  // igual —un `TypeError: Failed to fetch`, en inglés— y quien mostrara el error no podía
  // distinguirlos.
  //
  // Se MARCA `sinRed` y NO se toca el `message`: los demás llamadores siguen viendo exactamente
  // lo que veían. Quien quiera distinguir, mira la marca.
  let res;
  try {
    res = await fetch(url, finalOptions);
  } catch (errRed) {
    const e = new Error(errRed && errRed.message ? errRed.message : 'fallo de red');
    e.sinRed = true;
    e.causaOriginal = errRed;
    throw e;
  }

  if (!res.ok) {
    let data = null;
    try { data = await res.json(); } catch { /* respuesta no JSON */ }

    // Prueba caducada: en vez de un error feo, llevamos al usuario a Planes
    // (cerrando cualquier modal abierto) para que pueda suscribirse.
    if (res.status === 403 && data && data.error === 'trial_expired') {
      document.querySelectorAll('.modal-overlay').forEach((m) => m.remove());
      const nav = document.querySelector('.nav-item[data-view="plans"]');
      if (nav) nav.click();
      else window.location.hash = '#plans';
      const e = new Error('Tu prueba ha terminado. Elige un plan para continuar.');
      e.status = 403; e.data = data; e.handled = true;
      throw e;
    }

    // SCRUM-151: el MENSAJE HUMANO gana al código técnico. Esto componía siempre
    // `API 409: no_more_invoices_for_payment_terms` y muchas vistas lo enseñan tal cual, así que
    // CUALQUIER endpoint sin `message` acababa mostrándole al usuario un identificador interno.
    // Arreglarlo aquí lo arregla también para todo lo que venga después. El código sigue
    // disponible en `err.code` y en `err.data` para quien decida POR código (que es lo correcto:
    // ramificar por texto es lo que nunca hay que hacer).
    const err = new Error(data?.message || `API ${res.status}: ${data?.error || res.statusText}`);
    err.status = res.status;
    err.code   = data?.error || null;
    err.data   = data;
    throw err;
  }

  if (res.status === 204) return null;
  return res.json();
}

/**
 * SCRUM-1233 · QUÉ SE LE ENSEÑA A UNA PERSONA CUANDO UNA PETICIÓN FALLA. Un solo sitio.
 *
 * `err.message` NO sirve para pintar: `_pedir` lo rellena con `data.message` si el servidor lo mandó,
 * pero si no, con `API 500: internal_error`; sin red, con el `Failed to fetch` del navegador. Leído
 * desde la pantalla, las tres cosas son iguales, y dos de ellas le enseñan la tripa del sistema a
 * un fontanero.
 *
 * La regla: se pinta el mensaje del servidor SOLO cuando viene en `data.message`, que es donde
 * escribimos una frase para una persona. Cualquier otra cosa cae en `respaldo`, el texto aprobado
 * de la pantalla que llama. Nunca al revés.
 *
 * SCRUM-1233d · LA OTRA MITAD: un texto aprobado que lanza NUESTRO código, no el servidor. La
 * primera versión solo leía `data.message`, así que un `throw new Error(TEXTO_APROBADO)` local caía
 * siempre al respaldo: en Gastos, una foto que no se abre decía «Error al guardar.» en vez de su
 * texto firmado. Leer `err.message` a secas NO es el arreglo —ahí vive también el «Failed to fetch»
 * del navegador—, así que quien lanza el texto lo MARCA con `errorParaPersona(texto)`, y solo lo
 * marcado se pinta. Un `Error` local sin marca sigue cayendo al respaldo: falla hacia el lado seguro.
 *
 * @param {any} err el error que lanzó `apiRequest`, o uno de `errorParaPersona`.
 * @param {string} respaldo el texto aprobado de la pantalla; `''` si la pantalla ya dice lo suyo.
 * @returns {string}
 */
function mensajeParaPersona(err, respaldo) {
  const texto = err && err.data && err.data.message;
  if (typeof texto === 'string' && texto.trim()) return texto;
  const propio = err && err.textoAprobado;
  return (typeof propio === 'string' && propio.trim()) ? propio : respaldo;
}
if (typeof window !== 'undefined') window.mensajeParaPersona = mensajeParaPersona;

/**
 * SCRUM-1233d · el `Error` que lanza el PANEL cuando lo que tiene que leer la persona es un texto
 * aprobado. `err.message` sigue siendo ese texto (quien compare con `===` no cambia); la marca
 * `textoAprobado` es lo que `mensajeParaPersona` lee.
 *
 * @param {string} texto un texto YA aprobado; esta función no crea microcopy.
 * @returns {Error}
 */
function errorParaPersona(texto) {
  const err = new Error(texto);
  err.textoAprobado = texto;
  return err;
}
if (typeof window !== 'undefined') window.errorParaPersona = errorParaPersona;

// -------- SCRUM-405 · LA ÚNICA FORMA DE DESCARGAR UN FICHERO --------
//
// EL DEFECTO QUE CIERRA: tres descargas comprobaban `res.ok` y llamaban a `res.blob()` sin mirar
// NADA más. Un portal cautivo —la wifi de cortesía de una obra, la del bar de al lado— responde
// **200 con el HTML de su página de login**. `res.ok` es `true`, el blob se guarda, y el
// profesional se lleva a casa un `yaqu-datos-2026-08-07.zip` que por dentro es la pantalla de
// acceso de un router. Se entera el día que se lo abre su asesor.
//
// 🔴 Y LO QUE DE VERDAD ARREGLA ESTE BLOQUE NO SON LOS TRES SITIOS: ES QUITAR LA FORMA DE EN MEDIO.
// Los tres eran el mismo código copiado, y el tercero se escribió en SCRUM-325 imitando a los dos
// anteriores. Mientras la forma siga siendo copiable, el cuarto nace mal. Por eso existe esta
// función y por eso hay un guard (`tests/scrum405-descarga-verificada.test.mjs`) que pone en rojo
// cualquier `.blob()` que no pase por aquí, NOMBRANDO fichero y línea.
//
// ⚠️ HASTA DÓNDE LLEGA LA COMPROBACIÓN — y no llega más lejos:
//
//   · **Detectar un portal cautivo CON CERTEZA no se puede desde el navegador**, y esto no lo
//     intenta. Un portal que devolviera `200` con `Content-Type: application/zip` y basura dentro
//     pasaría esta comprobación entera.
//   · Lo que sí se puede, y es lo que hace: **no entregar como fichero algo que evidentemente no
//     lo es.** Si la respuesta dice `text/html`, o dice un tipo que no es el que se pidió, no se
//     descarga nada.
//   · **NO se usa `navigator.onLine`.** Miente exactamente en este escenario —el móvil está
//     conectadísimo… al router del bar— y además hoy tiene CERO usos en el árbol (medido en
//     SCRUM-356). No se estrena aquí.
//
// SIN MICROCOPY: esta función lanza un error con CÓDIGO y **la vista decide el texto**. Ramificar
// por código y no por texto es la regla de SCRUM-151, y además impide que un helper compartido se
// convierta en dueño de microcopy que aprueba el fundador (regla 30).

/** El código del error cuando la respuesta no es el fichero que decía ser. */
const ERROR_NO_ES_FICHERO = 'respuesta_no_es_fichero';

// SCRUM-405 · el mensaje de «esto no es tu fichero». **MICROCOPY APROBADA** por el asesor el
// 10-ago-2026 (regla 30). Reformular estos dos textos es cambio de máster, no edición.
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// SON DOS CAUSAS DISTINTAS, Y HASTA HOY PINTABAN EL MISMO TEXTO
//
// La condición que las dispara es `esHtml || !cuadra`. Cuando la causa era la segunda, el mensaje
// del portal cautivo **mentía**: culpaba a la wifi de la obra y mandaba al profesional a gastar
// datos móviles para arreglar algo que no estaba en su red.

/**
 * CASO A · la respuesta es una PÁGINA: wifi de obra o de bar que intercepta la descarga.
 *
 * ⚠️ CORTO A PROPÓSITO. La primera redacción aprobada tenía 157 caracteres —unos 9,5 s de
 * lectura— en un toast que se va a los 5 s: el profesional lo veía desaparecer justo antes de la
 * parte que dice QUÉ HACER. El asesor lo acortó al medirlo. Lo que se cayó es la explicación de
 * POR QUÉ, que en un toast no la lee nadie; lo que se conserva es qué ha pasado y qué puede hacer.
 */
const MSG_DESCARGA_PORTAL_CAUTIVO =
  'Esta red ha devuelto su pantalla de acceso en vez de tu archivo. '
  + 'Prueba con datos móviles u otra red.';

/**
 * CASO B · llegó algo que no es el tipo esperado y NO es una página.
 *
 * 🔴 La última frase es la que de verdad importa, y es justo la que faltaba: le impide gastar
 * datos, cambiar de sitio o culpar a la wifi de la obra. Y pone la culpa donde está. No promete
 * ningún canal de contacto a propósito — no se le da un sitio al que escribir sin haber
 * comprobado que existe.
 */
const MSG_DESCARGA_TIPO_INESPERADO =
  'Lo que ha llegado no es tu archivo. Vuelve a intentarlo; '
  + 'si sigue pasando no es tu conexión, es cosa nuestra.';

/**
 * Qué mensaje toca para un error de descarga.
 *
 * ⚠️ El CASO B es el POR DEFECTO, y no por comodidad: si no consta que la respuesta fuera una
 * página, no se puede afirmar que la culpa sea de la red. Equivocarse hacia «es cosa nuestra» le
 * cuesta al profesional un reintento; equivocarse hacia «es tu wifi» le cuesta datos, un viaje y
 * la sospecha de que su conexión está mal. La asimetría decide el defecto.
 */
function mensajeDescargaFallida(err) {
  return err && err.esHtml === true ? MSG_DESCARGA_PORTAL_CAUTIVO : MSG_DESCARGA_TIPO_INESPERADO;
}

/**
 * Descarga un binario y lo entrega al navegador. Lanza si algo no cuadra; NO pinta nada.
 *
 * @param {string} url
 * @param {{tipoEsperado: string, nombrePorDefecto: string}} opciones
 *        `tipoEsperado` es una subcadena del `Content-Type` (p. ej. `'zip'`, `'csv'`).
 * @returns {Promise<{nombre: string, res: Response}>} el nombre con el que se guardó y la
 *        respuesta, para que quien llama pueda leer sus cabeceras (`X-Yaqu-Filas`, etc.).
 */
async function descargarBinario(url, { tipoEsperado, nombrePorDefecto }) {
  const res = await fetch(url, { credentials: 'same-origin' });

  if (!res.ok) {
    // El error de estado se deja pasar TAL CUAL: cada pantalla lo trata a su manera (una lee el
    // JSON del cuerpo, otra solo avisa) y unificarlo aquí les quitaría información.
    const err = new Error(`descarga ${res.status}`);
    err.status = res.status;
    err.respuesta = res;
    throw err;
  }

  const tipo = (res.headers.get('content-type') || '').toLowerCase();
  const esHtml = tipo.includes('text/html');
  const cuadra = tipo.includes(String(tipoEsperado).toLowerCase());
  if (esHtml || !cuadra) {
    const err = new Error(`la respuesta no es un fichero (${tipo || 'sin Content-Type'})`);
    err.code = ERROR_NO_ES_FICHERO;
    err.tipoRecibido = tipo || null;
    err.tipoEsperado = tipoEsperado;
    // SCRUM-405 · CUÁL de las dos causas fue. `tipoRecibido` ya viajaba, pero nadie lo miraba y las
    // dos causas acababan pintando el mismo texto. Esto lo hace explícito para que la elección del
    // mensaje no dependa de volver a parsear el Content-Type en cada pantalla.
    err.esHtml = esHtml;
    throw err;
  }

  // El nombre lo decide el SERVIDOR: lleva la fecha o el periodo, y a veces una señal (el
  // `INCOMPLETO` del paquete de datos). Esa señal tiene que llegar al fichero guardado.
  const cd = res.headers.get('content-disposition') || '';
  const m = /filename="([^"]+)"/.exec(cd);
  const nombre = m ? m[1] : nombrePorDefecto;

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);

  return { nombre, res };
}

// -------- UI helpers compartidos (carga / error) --------

// Pinta un estado de error con botón de reintento dentro de `container`.
// onRetry se llama al pulsar "Reintentar". Reutilizable por cualquier vista.
function uiErrorState(container, message, onRetry) {
  if (!container) return;
  container.innerHTML = `
    <div class="state-error" role="alert" aria-live="assertive">
      <div class="state-error-ico" aria-hidden="true">⚠️</div>
      <div class="state-error-msg">${message || 'No pudimos cargar la información.'}</div>
      ${onRetry ? '<button type="button" class="state-error-retry">Reintentar</button>' : ''}
    </div>`;
  if (onRetry) {
    container.querySelector('.state-error-retry')?.addEventListener('click', onRetry);
  }
}
window.uiErrorState = uiErrorState;

// Marca un campo como inválido (origen del error) y lo enfoca. Limpia los
// previos dentro de `scope` para no acumular marcas.
function uiMarkFieldError(el, scope) {
  (scope || document).querySelectorAll('.input-error').forEach((n) => n.classList.remove('input-error'));
  if (!el) return;
  el.classList.add('input-error');
  el.focus?.();
  const clear = () => { el.classList.remove('input-error'); el.removeEventListener('input', clear); };
  el.addEventListener('input', clear);
}
window.uiMarkFieldError = uiMarkFieldError;

// ═════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-360 (H5 · fase 1) · ¿ESTÁ LA APLICACIÓN INSTALADA EN LA PANTALLA DE INICIO?
//
// No es una curiosidad: **es la mitigación entera de H5**. iOS borra el origen completo —service
// worker, caché e IndexedDB— cuando pasan 7 días sin abrir la aplicación, y con él se llevaría una
// firma pendiente de subir. **Las aplicaciones añadidas a la pantalla de inicio están EXENTAS de
// ese borrado; una pestaña normal, no.** Así que saber en cuál estamos es saber si hay riesgo.
//
// ⚠️ VIVE AQUÍ, Y NO EN UN FICHERO NUEVO, por dos motivos medidos: `api.js` es el PRIMER script del
// dashboard —así que la función existe antes que cualquier vista— y ya está en el precache del
// service worker (`sw.js:23`). Un fichero nuevo habría que meterlo en ese precache, y el service
// worker no se toca en esta fase.
//
// 🔴 TRES ESTADOS, NO DOS, y ésta es la decisión que sostiene el dato:
//
//   · `instalada`   — se pudo evaluar y la respuesta es sí;
//   · `pestana`     — se pudo evaluar y la respuesta es no;
//   · `desconocido` — **NO SE PUDO EVALUAR**.
//
// «No está instalada» y «no supe mirar» son lo CONTRARIO: el primero dice que hay riesgo, el
// segundo no dice nada. Colapsarlos en un booleano daría un recuento tranquilo y falso — parecería
// que sabemos que N están en pestaña cuando en realidad no pudimos preguntárselo a nadie.

/** Los tres estados posibles. Cerrado a propósito: quien lo lea no tiene que adivinar. */
var ENTORNO_INSTALADA = 'instalada';
var ENTORNO_PESTANA = 'pestana';
var ENTORNO_DESCONOCIDO = 'desconocido';

/**
 * En qué contexto se está ejecutando la aplicación.
 *
 * Dos vías, y las dos hacen falta: `display-mode: standalone` es el estándar, y
 * `navigator.standalone` es **la única que responde en Safari de iPhone** — que es el caso peor
 * del parque medido en H0 y justo el que sufre el borrado a los 7 días.
 */
function entornoDeLaApp() {
  var puedeMatchMedia = typeof window !== 'undefined' && typeof window.matchMedia === 'function';
  var tieneLegacy = typeof window !== 'undefined' && window.navigator
    && typeof window.navigator.standalone === 'boolean';

  // Si NINGUNA de las dos vías se puede consultar, no se contesta: se dice que no se sabe.
  if (!puedeMatchMedia && !tieneLegacy) return ENTORNO_DESCONOCIDO;

  if (puedeMatchMedia && window.matchMedia('(display-mode: standalone)').matches) return ENTORNO_INSTALADA;
  if (tieneLegacy && window.navigator.standalone === true) return ENTORNO_INSTALADA;
  return ENTORNO_PESTANA;
}
window.entornoDeLaApp = entornoDeLaApp;
window.ENTORNO_INSTALADA = ENTORNO_INSTALADA;
window.ENTORNO_PESTANA = ENTORNO_PESTANA;
window.ENTORNO_DESCONOCIDO = ENTORNO_DESCONOCIDO;

// P-A66-3: dinero SIEMPRE en formato español también dentro del BO — espejo
// del formatMoneyEs del servidor (core/utils). "2.383,70 €", nunca "2383.70 EUR".
/** Un número utilizable. Lo ilegible se trata como 0, que es lo que hacía `fmtMoneyEs` ya. */
function numeroSeguroDeDinero(n) {
  const v = Number(n);
  return Number.isFinite(v) ? v : 0;
}

/**
 * SCRUM-739 · LAS OPCIONES DEL DINERO, EN UN SOLO SITIO.
 *
 * Estaban escritas dentro de `fmtMoneyEs` y no se mueve ni un valor al sacarlas: son las mismas.
 * Lo que cambia es que ahora `fmtImporteEs` —la variante SIN símbolo— las comparte, así que las
 * dos no pueden divergir. El backend deja escrito el aviso que esto convierte en imposible:
 * *«comparte cuerpo con `formatMoneyEs` a propósito —mismo `Intl`, mismas opciones— salvo
 * `style`. Si divergieran, el símbolo dejaría de ser lo único que las separa.»*
 */
function opcionesDeDinero(currency) {
  return {
    style: 'currency',
    currency: currency || 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  };
}

/**
 * SCRUM-743 · LO ÚNICO QUE LAS TRES FORMAS COMPARTEN, Y LO ÚNICO QUE NO PUEDE DIVERGIR.
 *
 * Estaba escrito DOS veces —una en cada función—, y es justo lo que lleva cuatro tickets
 * rompiéndose: `es-ES` no agrupa los enteros de cuatro cifras por CLDR, así que cada copia del
 * formato reintrodujo `1500` donde el producto escribe `1.500`. Aquí está una vez. Lo que separa a
 * las tres formas es sólo lo que TIENE que separarlas: el símbolo y los decimales.
 */
var AGRUPA_SIEMPRE = { useGrouping: 'always' };

/**
 * SCRUM-743 · LA TERCERA FORMA: un NÚMERO agrupado, **sin forzar decimales**.
 *
 * No es dinero: es el rótulo de un eje, una cantidad. 🔴 `1,5` sigue siendo `1,5` y NO `1,50` —
 * las dos formas de dinero fijan el mínimo en 2 decimales, y pasar por ellas **añadiría decimales
 * que hoy no están**, que es cambiar lo que se ve y no cómo se escribe.
 *
 * Gemela de `formatNumeroEs` (`core/utils/utils.ts`), como lo son las otras dos.
 */
function opcionesDeNumero() {
  return { style: 'decimal', minimumFractionDigits: 0, maximumFractionDigits: 2 };
}

function fmtMoneyEs(n, currency = 'EUR') {
  const safe = numeroSeguroDeDinero(n);
  const opts = opcionesDeDinero(currency);
  // A18.2 (AB6 "9.999,99 €"): es-ES por defecto NO agrupa los miles de 4 cifras
  // (CLDR); useGrouping 'always' fuerza el punto SIEMPRE. Fallback en cascada.
  try {
    return new Intl.NumberFormat('es-ES', { ...opts, ...AGRUPA_SIEMPRE }).format(safe);
  } catch {
    try { return new Intl.NumberFormat('es-ES', opts).format(safe); }
    catch { return safe.toFixed(2) + ' ' + currency; }
  }
}
window.fmtMoneyEs = fmtMoneyEs;

/**
 * ─────────────────────────────────────────────────────────────────────────────────────────
 * SCRUM-739 · EL IMPORTE **SIN SÍMBOLO**, para donde el símbolo no va en la cifra.
 *
 * Hay pantallas donde el `€` NO puede ir pegado al número: la columna de una tabla lo lleva en
 * la cabecera, y el KPI de Informes lo pinta en un `<span>` más pequeño aparte. Forzarles
 * `fmtMoneyEs` metería un símbolo por celda, o dos donde ya hay uno.
 *
 * 🔴 ESTO NO ES UN SEXTO FORMATEADOR: es la variante que el BACKEND YA TIENE
 * (`formatImporteEs`, SCRUM-636) y que al front se le quedó sin traer. Ésa es la razón medida de
 * que exista este ticket: `reportsView.js` necesitaba un número sin símbolo, no había ninguno, y
 * se escribió su propio `toLocaleString` — que en `es-ES` **no agrupa los enteros de cuatro
 * cifras**. Resultado: la pantalla de Informes escribía `6050,00` donde el resto del producto
 * escribe `6.050,00`, y fallaba justo entre 1.000 y 9.999 €, que es el trabajo corriente de un
 * fontanero. Por encima de 10.000 volvía a coincidir, que es lo que lo hacía difícil de ver.
 *
 * ── POR QUÉ SE DERIVA DE LAS PARTES Y NO SE REESCRIBEN LAS OPCIONES ──────────────────────
 *
 * Se le pide al MISMO formateador que descomponga el resultado (`formatToParts`) y se le quita
 * la pieza de la moneda. El separador de miles, los decimales y el redondeo salen de la misma
 * llamada que `fmtMoneyEs`, así que **no pueden divergir**: no es que se hayan escrito iguales,
 * es que son la misma. Copiar las opciones habría sido la quinta copia del formato — justo lo
 * que este ticket viene a cerrar.
 *
 * ⚠️ Se quita la pieza `currency` y se recorta el espacio que la acompañaba (en `es-ES` va
 * detrás, con espacio duro). Se recorta a los DOS lados a propósito: en otras plazas el símbolo
 * va delante, y este código no tiene por qué saber en cuál está.
 *
 * Mismo respaldo que el backend: si `Intl` falla, se escribe algo legible en vez de romper la
 * pantalla.
 * ─────────────────────────────────────────────────────────────────────────────────────────
 */
function fmtImporteEs(n, currency = 'EUR') {
  const safe = numeroSeguroDeDinero(n);
  const opts = opcionesDeDinero(currency);
  const sinSimbolo = (o) => new Intl.NumberFormat('es-ES', o)
    .formatToParts(safe)
    .filter((p) => p.type !== 'currency')
    .map((p) => p.value)
    .join('')
    .replace(/^[\s ]+|[\s ]+$/g, '');
  try {
    return sinSimbolo({ ...opts, ...AGRUPA_SIEMPRE });
  } catch {
    try { return sinSimbolo(opts); }
    catch { return safe.toFixed(2); }
  }
}
window.fmtImporteEs = fmtImporteEs;

/**
 * SCRUM-743 · UN NÚMERO AGRUPADO, SIN FORZAR DECIMALES. Gemela de `formatNumeroEs` del backend.
 *
 * Para lo que NO es dinero: el rótulo de un eje, una cantidad. Comparte `AGRUPA_SIEMPRE` con las
 * otras dos —que es lo que estaba roto en las cuatro copias que hubo— y NADA más: sus decimales
 * son suyos, y ahí está el filo del ticket.
 *
 * 🔴 `1,5` SIGUE SIENDO `1,5`. Pasarlo por una forma de dinero lo escribiría `1,50` — añadiría
 * un decimal que hoy no está. En un albarán ya firmado eso es cambiar lo impreso, que es peor
 * que el defecto que se viene a arreglar.
 */
function fmtNumeroEs(n) {
  const v = Number(n);
  const safe = Number.isFinite(v) ? v : 0;
  const opts = opcionesDeNumero();
  try {
    return new Intl.NumberFormat('es-ES', { ...opts, ...AGRUPA_SIEMPRE }).format(safe);
  } catch {
    try { return new Intl.NumberFormat('es-ES', opts).format(safe); }
    // Sin `toFixed`: forzaría los decimales que esta forma existe para NO poner.
    catch { return String(safe); }
  }
}
window.fmtNumeroEs = fmtNumeroEs;

/**
 * SCRUM-1608 · EL TIPO DE IVA PARA UN RÓTULO: 0.075 → «7,5», 0.21 → «21». Sin el signo, que lo pone
 * quien rotula. Gemela de `rotuloDeTipo(tipoEnPorcentaje(x))` del backend, la que usa el PDF desde
 * SCRUM-1447: el tipo se redondea a la CENTÉSIMA de punto, nunca a entero (`toFixed(0)` pintaba «8»).
 */
function fmtTipoIvaEs(taxFrac) {
  const v = Number(taxFrac);
  return fmtNumeroEs(Number.isFinite(v) ? Math.round(v * 10000) / 100 : 0);
}
window.fmtTipoIvaEs = fmtTipoIvaEs;

/**
 * ─────────────────────────────────────────────────────────────────────────────────────────
 * SCRUM-436 · EL MISMO IMPORTE, PERO DISTINGUIENDO EL AUSENTE DEL CERO
 *
 * `fmtMoneyEs` trata el dato ilegible o ausente como **0,00 €**, y para casi todas las pantallas
 * eso está bien: un total que aún no se ha calculado se enseña a cero y no pasa nada.
 *
 * En un **libro de registro** no: ahí `null` NO es cero — es «no hay dato», y se imprime y se
 * entrega. Decir «0,00 €» donde no se sabe nada es afirmar un importe que nadie ha calculado.
 *
 * Esta variante existe para eso y **NO reimplementa el formato**: delega en `fmtMoneyEs`, así que
 * el separador de miles, los decimales, la posición del símbolo y la moneda son los mismos POR
 * CONSTRUCCIÓN. Lo único que añade es la decisión sobre el ausente.
 *
 * @param {*} n         el importe
 * @param {string} [currency='EUR']
 * @param {string} [ausente='—']  qué se pinta cuando no hay dato
 */
function fmtMoneyEsOAusente(n, currency = 'EUR', ausente = '—') {
  if (n === null || n === undefined || n === '') return ausente;
  // Un texto que no es un número tampoco es un importe: `fmtMoneyEs` lo daría por 0,00 € y aquí
  // eso volvería a ser la afirmación que esta función existe para no hacer.
  if (!Number.isFinite(Number(n))) return ausente;
  return fmtMoneyEs(n, currency);
}
window.fmtMoneyEsOAusente = fmtMoneyEsOAusente;

/**
 * SCRUM-2050d · EL IMPORTE TAL COMO SE HA LEÍDO, sin redondear a céntimos: 1.234 → «1,234 €», 1234 → «1.234,00 €».
 *
 * Para preguntar cómo se lee un precio escrito «1.234»: `fmtMoneyEs` pintaría «1,23 €», que no es lo que pone en
 * el archivo. Mismas opciones y mismo agrupado que las demás; lo único suyo es el máximo de decimales.
 */
function fmtMoneyEsSinRedondear(n, currency = 'EUR', decimales = 3) { // SCRUM-2198ak · 4 en el precio por unidad de una cuota
  const safe = numeroSeguroDeDinero(n);
  const opts = { ...opcionesDeDinero(currency), maximumFractionDigits: decimales };
  try {
    return new Intl.NumberFormat('es-ES', { ...opts, ...AGRUPA_SIEMPRE }).format(safe);
  } catch {
    return fmtMoneyEs(safe, currency);
  }
}
window.fmtMoneyEsSinRedondear = fmtMoneyEsSinRedondear;

// A6.2: toast compartido de TODO el BO (una sola voz para el feedback de acción).
// kind: 'ok' (verde marca) · 'warn' (ámbar) · 'error' (rojo). Sustituye a los
// alert() del navegador. Uno cada vez; aria-live para lectores de pantalla.
// ═════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-443 · EL TOAST DE ERROR SE PUEDE LEER ENTERO, Y SE PUEDE QUITAR
//
// El defecto, medido: los errores duraban **5 s fijos** y el mensaje de error más largo del
// producto son **136 caracteres ≈ 7,5 s de lectura**. O sea que había errores que **se iban por la
// mitad**, y el profesional no podía ni recuperarlos ni pararlos: `showToast` no registraba ningún
// listener, no pintaba cierre y no tenía `cursor:pointer`.
//
// Se queda sabiendo que algo falló y sin saber qué.
//
// ⚠️ ESTO CAMBIA EL CONTENEDOR, JAMÁS EL CONTENIDO. Ni un texto se toca aquí.

/**
 * Cuánto tiempo tiene que estar un aviso en pantalla, DERIVADO DE SU LONGITUD.
 *
 * 🔴 EL NÚMERO NO SE ELIGE: SE CALCULA. Un «pongamos 10 segundos» vuelve a romperse el día que
 * alguien escriba un mensaje más largo — que es exactamente cómo hemos llegado hasta aquí, con un
 * 5 fijo puesto cuando los mensajes eran cortos.
 *
 * `MS_POR_CARACTER` sale de la velocidad de lectura habitual (~3,3 palabras/s a ~5,5 caracteres por
 * palabra ≈ 18 car/s ≈ 55 ms/car), redondeada al alza. `MS_BASE` es el tiempo de darse cuenta de
 * que ha aparecido algo antes de empezar a leerlo.
 *
 * El SUELO de 5 s es el valor que había: esto sólo puede alargar, nunca acortar.
 */
const TOAST_MS_BASE = 1500;
const TOAST_MS_POR_CARACTER = 60;
const TOAST_MS_MIN_ERROR = 5000;
const TOAST_MS_MAX = 15000;
/** Los avisos de ÉXITO no se tocan: un «guardado» quiere irse rápido y estorbar lo mínimo. */
const TOAST_MS_OK = 3000;

/**
 * `null` = **no se cierra solo**; se queda hasta que el profesional lo cierre.
 *
 * 🔴 Esto lo destapó el propio guard de este ticket, y merece explicarse porque el primer intento
 * estaba mal: yo había puesto un tope de 15 s, y con un mensaje de 300 caracteres —que necesita
 * ~16,7 s— el tope RECORTABA por debajo de lo legible. O sea que había reconstruido el defecto
 * original, más arriba: un mensaje que se va antes de poder leerse.
 *
 * Un tope hace falta —un aviso de 25 s tapando la pantalla es intrusivo—, pero la salida no era
 * subirlo hasta que cupiera el mensaje más largo imaginable. **Si un aviso no cabe en el tope, lo
 * que no puede hacer es irse solo.** Ahora que los errores llevan botón de cierre, quedarse es una
 * opción honesta: el profesional lo lee al ritmo que sea y lo quita cuando termina.
 */
function duracionToast(msg, kind) {
  // SCRUM-2202k · la duda de un cobro dura lo que un error: 3 s no dan para leerla. Los demás avisos, como siempre.
  if (kind !== 'error' && msg !== ENVIO_NO_SE_SABE.cobro) return TOAST_MS_OK;
  const largo = String(msg == null ? '' : msg).length;
  const necesita = Math.max(TOAST_MS_MIN_ERROR, TOAST_MS_BASE + largo * TOAST_MS_POR_CARACTER);
  return necesita > TOAST_MS_MAX ? null : necesita;
}

/**
 * ¿Es un aviso de una sola línea?
 *
 * El `border-radius: 999px` está pensado para una línea: con tres, los extremos curvos se comen las
 * esquinas del texto. Por debajo de este largo cabe en una línea a 14px dentro del ancho máximo del
 * toast (480px, y la pantalla menos 32px en móvil); por encima, se usa un radio normal.
 */
const TOAST_LARGO_UNA_LINEA = 45;

/**
 * SCRUM-444 · CUÁNTOS AVISOS CABEN A LA VEZ.
 *
 * Con más de esto en pantalla ya no hay nada que leer, hay una pared. Al llegar el que sobra se
 * retira el MÁS ANTIGUO —el que más tiempo ha tenido para leerse—, y queda declarado como el
 * único caso en que este ticket sigue perdiendo un aviso.
 */
const TOAST_MAX_A_LA_VEZ = 4;

/** La pila donde viven. Se crea sola la primera vez que hace falta. */
function pilaDeToasts() {
  let pila = document.getElementById('yaqu-toasts');
  if (pila) return pila;
  pila = document.createElement('div');
  pila.id = 'yaqu-toasts';
  // Columna INVERSA: el más nuevo aparece abajo, junto al pulgar y donde estaba el toast único de
  // siempre. Los anteriores suben, así que nada salta de sitio bajo el dedo.
  // SCRUM-1762ab · de lado a lado y centrados dentro. Con `left:50%` el navegador solo les daba la MITAD del ancho: a 390 px, un aviso
  // largo medía 195 px de ancho y salía a media pantalla de alto. La pila no se come ningún clic: solo sus avisos.
  pila.style.cssText = `
    position:fixed; bottom:90px; left:16px; right:16px;
    z-index:400; display:flex; flex-direction:column-reverse; gap:8px;
    align-items:center; pointer-events:none;
  `;
  document.body.appendChild(pila);
  // El aviso que ya estaba al abrir la ventana sube con ella, y el que sigue al cerrarla baja: arriba se quedaría sobre la cabecera.
  // El observador corre antes de pintar, así que cerrar y avisar en el mismo paso no da un salto.
  if (typeof MutationObserver === 'function') {
    new MutationObserver(() => { if (pila.children.length) colocarPila(pila); }).observe(document.body, { childList: true });
  }
  return pila;
}

/** SCRUM-1762aa · Con una ventana abierta los avisos van arriba y por delante: detrás no se veían, y abajo se comían el clic de sus botones. */
function colocarPila(pila) {
  const hayVentana = [...document.querySelectorAll('.modal-overlay, #home-prefs-backdrop')].some((v) => v.style.display !== 'none');
  pila.classList.toggle('sobre-ventana', hayVentana);
}

// ── SCRUM-622 · UN `kind` QUE NO SE RECONOCE NO SE PINTA DE VERDE ──────────────────────────
//
// Aquí había `colors[kind] || colors.ok`, y esa red convertía «no sé qué es esto» en «todo ha
// ido bien». Las dos equivocaciones NO cuestan lo mismo: pintar de verde un aviso que el código
// no entiende le dice al profesional que está todo correcto; pintarlo de ámbar solo le dice que
// mire. El desempate va al lado CARO.
//
// 🔴 NO ERA TEÓRICO, Y NO LO DESCUBRÍ YO: `productsView.js` ya tuvo que sortearlo. Su comentario
// dice, con todas las letras, «`'info'` NO EXISTE — showToast solo admite ok|warn|error y
// cualquier otra cosa cae al verde de éxito», y por eso eligió `'warn'`. La trampa ya había
// condicionado código: basta un `'Error'` con mayúscula para que un fallo salga en verde.
//
// `'warn'` y no `'error'`: un `kind` desconocido no es necesariamente un fallo, así que gritar
// tampoco sería honesto. Ámbar no afirma ninguna de las dos cosas. Y NO introduce nada nuevo —
// `warn` ya existía y ya se usa.
const TOAST_COLORES = { ok: 'var(--brand, #16a34a)', warn: '#b45309', error: '#b91c1c' };

/** El color de un toast. Un `kind` que no se reconoce cae en ÁMBAR, nunca en el verde de éxito. */
function colorDeToast(kind) {
  if (kind === true) kind = 'warn'; // compat: llamadas antiguas `showToast(msg, true)`
  return Object.prototype.hasOwnProperty.call(TOAST_COLORES, kind)
    ? TOAST_COLORES[kind]
    : TOAST_COLORES.warn;
}
if (typeof window !== 'undefined') window.colorDeToast = colorDeToast;

function showToast(msg, kind = 'ok') {
  // Compat: llamadas antiguas showToast(msg, true) = warn
  if (kind === true) kind = 'warn';
  const pila = pilaDeToasts();
  colocarPila(pila);

  // ── ① EL MISMO AVISO OTRA VEZ NO SE APILA: SE REFRESCA ──────────────────────────────────
  //
  // Medido: «No se pudieron guardar las notas» existe en DOS sitios (`jobsView` y `jobDetailView`)
  // y se dispara al perder el foco. Si el profesional corrige, vuelve a salir del campo y vuelve a
  // fallar, el mensaje es EL MISMO — y dos copias idénticas apiladas ocupan el doble sin decir
  // nada nuevo. Se reinicia el reloj del que ya está: sigue siendo verdad y vuelve a estar entero.
  const yaEsta = [...pila.children].find(
    (n) => n.dataset.kind === kind && n.dataset.msg === String(msg == null ? '' : msg),
  );
  if (yaEsta) {
    clearTimeout(Number(yaEsta.dataset.timer));
    programarCierre(yaEsta, msg, kind);
    return;
  }

  const toast = document.createElement('div');
  toast.className = 'yaqu-toast';
  toast.dataset.kind = kind;
  toast.dataset.msg = String(msg == null ? '' : msg);
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', kind === 'error' ? 'assertive' : 'polite');
  const unaLinea = String(msg == null ? '' : msg).length <= TOAST_LARGO_UNA_LINEA;
  toast.style.cssText = `
    background:${colorDeToast(kind)}; color:#fff; max-width:min(100%,480px); box-sizing:border-box;
    padding:10px 20px; border-radius:${unaLinea ? '999px' : '14px'}; font-size:14px; font-weight:600;
    box-shadow:0 4px 12px rgba(0,0,0,0.2); pointer-events:auto;
    display:flex; align-items:center; gap:12px; text-align:left;
  `;
  const texto = document.createElement('span');
  texto.textContent = msg;
  toast.appendChild(texto);

  // ── CERRARLO A MANO ─────────────────────────────────────────────────────────────────────
  //
  // Sólo en los errores: son los únicos que duran lo bastante como para estorbar, y los únicos
  // que alguien puede querer quitarse de encima antes de tiempo. Un «guardado» de 3 s con una
  // aspa al lado es ruido.
  //
  // ⚠️ SE REUTILIZA `.modal-close`, el patrón de cierre que YA existe en la casa (seis
  // componentes: modales de IA, importador CSV, clientes, gastos, inicio…). No se inventa un
  // segundo botón de cerrar con otra pinta y otro tamaño.
  if (kind === 'error') {
    const cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.className = 'modal-close';
    // `aria-label="Cerrar"` NO es microcopy nueva: es el literal que ya usan `invoiceDetailView`,
    // `jobDetailView` y `settingsView` con este mismo patrón. Reutilizar no es inventar (regla 30)
    // — y aquí un marcador sería peor que en ningún sitio: un lector de pantalla leería en voz
    // alta «PENDIENTE microcopy oficial» a alguien que sólo quiere cerrar un aviso.
    cerrar.setAttribute('aria-label', 'Cerrar');
    cerrar.innerHTML = '&times;';
    cerrar.style.cssText = 'flex:0 0 auto; width:24px; height:24px; font-size:16px; background:rgba(255,255,255,.22); color:#fff';
    cerrar.addEventListener('click', () => toast.remove());
    toast.appendChild(cerrar);
  }

  pila.appendChild(toast);

  // ── ② EL TOPE, Y EL ÚNICO AVISO QUE ESTE TICKET SIGUE PUDIENDO PERDER ───────────────────
  //
  // Se retira el MÁS ANTIGUO, que es el que más tiempo ha tenido para leerse. Con cuatro avisos
  // simultáneos ya no hay nada que leer: hay una pared tapando la pantalla.
  while (pila.children.length > TOAST_MAX_A_LA_VEZ) {
    clearTimeout(Number(pila.firstElementChild.dataset.timer));
    pila.firstElementChild.remove();
  }

  programarCierre(toast, msg, kind);
}

/**
 * Le pone (o le renueva) el reloj a un aviso.
 *
 * 🔴 Aparte para que **refrescar un aviso repetido sea exactamente lo mismo que estrenarlo**: si el
 * cierre se programara en dos sitios, el repetido acabaría con otra duración que el original y
 * nadie se enteraría. `null` = no se cierra solo (SCRUM-443); sólo pasa en errores, que llevan
 * botón — un aviso que no se va y no se puede quitar sería una trampa, no una mejora.
 */
function programarCierre(toast, msg, kind) {
  const ms = duracionToast(msg, kind);
  if (ms === null) { delete toast.dataset.timer; return; }
  toast.dataset.timer = String(setTimeout(() => toast.remove(), ms));
}

window.showToast = showToast;
window.duracionToast = duracionToast;

// Rellena un <tbody> con filas-esqueleto mientras carga una lista. Se sustituyen
// al pintar los datos (tbody.innerHTML = ''). cols = nº de columnas de la tabla.
const ANCHOS_ESQUELETO_FILA = ['skeleton-linea--a', 'skeleton-linea--b', 'skeleton-linea--c', 'skeleton-linea--d'];
function uiSkeletonRows(tbody, cols, rows = 6) {
  if (!tbody) return;
  let html = '';
  for (let r = 0; r < rows; r++) {
    let tds = '';
    for (let c = 0; c < cols; c++) {
      // Anchos variados, 45–87 %: los pone styles.css (`.skeleton-linea--a…d`), no un estilo en línea.
      tds += `<td><span class="skeleton skeleton-linea ${ANCHOS_ESQUELETO_FILA[(r + c) % 4]}"></span></td>`;
    }
    html += `<tr class="skeleton-row" aria-hidden="true">${tds}</tr>`;
  }
  tbody.innerHTML = html;
}
window.uiSkeletonRows = uiSkeletonRows;

// SCRUM-126: `sent` es la ÚNICA verdad sobre si una notificación (WhatsApp/email) salió,
// en los 9 endpoints de envío del dashboard — nunca `ok` (eso era el punto ciego: un 200
// se lee como éxito si nadie mira el cuerpo). Un solo sitio que lo sepa, para que ningún
// consumidor futuro vuelva a mirar el campo equivocado.
function waSendFailed(result) {
  return !!result && result.sent === false;
}
window.waSendFailed = waSendFailed;

// SCRUM-2202b · CUANDO NO SE SABE SI SALIÓ, NO SE DICE QUE HA FALLADO. Las frases son las del servidor, ya aprobadas (el
// presupuesto en `quotesAdmin.routes.ts`, el albarán en `unEnvioCadaVez.ts`): aquí hacen falta para cuando no llega respuesta.
const ENVIO_NO_SE_SABE = {
  presupuestoWhatsApp: 'No sabemos si el WhatsApp ha salido. Pregúntale a tu cliente antes de volver a enviarlo.',
  presupuestoCorreo: 'No sabemos si el email ha salido. Pregúntale a tu cliente antes de volver a enviarlo.',
  albaran: 'Este envío todavía no está confirmado. Espera unos minutos y vuelve a mirar.',
  cobro: 'No sabemos si el cobro ha salido. Míralo en Cobros antes de volver a intentarlo.', // SCRUM-2202k · firmada el 29-dic-2026, SCRUM-2202 comentario 25409
};
window.ENVIO_NO_SE_SABE = ENVIO_NO_SE_SABE;

/** Lo que LANZÓ un envío: sin respuesta (red cortada o plazo vencido) o un 5xx sin frase. Un 4xx, o lo que trae motivo, es un no claro. */
function envioSinRespuestaClara(err) {
  if (!err || mensajeParaPersona(err, '')) return false;
  return !err.status || err.status >= 500;
}
window.envioSinRespuestaClara = envioSinRespuestaClara;

/** El aviso de «no se sabe» va en el ámbar de la casa, no en rojo. Sigue anunciándose igual al lector de pantalla. */
function avisoDeNoSeSabe(caja) {
  if (!caja) return;
  caja.classList.remove('error');
  caja.classList.add('warning');
}
window.avisoDeNoSeSabe = avisoDeNoSeSabe;

// Mismo criterio para el subobjeto anidado de collect-rest (`whatsapp:{sent,error,message}`
// — la factura SÍ se creó, `ok` de la respuesta es siempre true; el envío es un efecto
// secundario con su propio resultado).
function waCollectRestSent(whatsapp) {
  return !!whatsapp && whatsapp.sent === true;
}
window.waCollectRestSent = waCollectRestSent;

// A20.5 (J5): acciones de FALLBACK cuando un envío de WhatsApp falla — SIEMPRE
// se ofrecen las tres salidas: Copiar enlace · Enviar por email · Reintentar.
// Devuelve el elemento para insertarlo junto al mensaje de error de la vista.
//
// SCRUM-1233h · «Copiar enlace» SÓLO si hay enlace. Sin `link` no se pinta: antes dos pantallas
// pasaban `location.origin` cuando la factura aún no tenía cobro, y el botón copiaba la PORTADA de
// yaqu.app con el aviso «✓ Enlace copiado». El profesional se la mandaba al cliente creyendo que
// era su factura (medido el 18-oct en la ficha del Trabajo: sin teléfono, cobro no creado y error
// de red, los tres). Un enlace falso con forma de bueno es peor que no ofrecer copiar nada; el
// email y el reintento se quedan. Quien llama pasa `null` cuando no tiene token, nunca la portada.
// ⚠️ DIVERGE A PROPÓSITO de la LETRA de A20.5 («SIEMPRE … Copiar enlace»), no de su intención: la
// regla daba por hecho que había enlace. Declarado en docs/master/SCRUM-1233.md §1233h; la enmienda
// está PENDIENTE del fundador, no aprobada.
//
// SCRUM-1233i · «Enviar por email» SÓLO si hay algo que hacer con él: `onEmail` (se envía) o
// `emailDisabledReason` (se ve desactivado y dice por qué). Sin ninguno de los dos salía un botón
// ACTIVO SIN OYENTE: se pulsaba y no pasaba nada. Ningún llamador de hoy cae ahí (los cuatro pasan
// uno de los dos); lo pide el del albarán, que no tiene envío por email y para el que el único
// motivo que existe («sin email guardado») sería falso. Misma divergencia de A20.5, misma declaración.
// S2 · SCRUM-1907b · `confirmarCorreo` = `{ que, nombre, contacto }`: con él, el botón de correo NO envía hasta que se
// confirma junto a él con el destinatario (`confirmarEnvio.js`). Sin él, como siempre: lo añade cada pantalla
// en su rama (las de J1 y S4, cuando entre ésta). Si se pasa y la confirmación no puede pintarse, NO se envía.
// SCRUM-1233k · APROBADO por el orquestador, SCRUM-1656 c.24236: el correo que falla sin motivo del servidor.
const TEXTO_CORREO_NO_SALIO = 'No se pudo enviar el email. Puedes reintentarlo.';
// SCRUM-2190e · `rechazo` = lo que contestó el servidor. Si la factura está anulada o rectificada entera, ya no se cobra: ni
// se copia su enlace de pago (no se abre) ni se reintenta (contestará lo mismo). El correo se queda: manda el documento.
// SCRUM-1297 · `alCopiar`: qué hacer DESPUÉS de copiar. Hoy solo lo pasa el presupuesto; sin él, nada cambia. La copia va
// primero y sin esperar a nada: Safari solo deja copiar dentro del toque.
function waFallbackBar({ link, onEmail, onRetry, emailDisabledReason, confirmarCorreo, rechazo, alCopiar }) {
  const yaNoSeCobra = ['invoice_annulled', 'invoice_rectified'].includes(rechazo && rechazo.error);
  const bar = document.createElement('div');
  bar.className = 'wa-fallback-bar';
  bar.style.cssText = 'display:flex;align-items:flex-start;gap:8px;flex-wrap:wrap;margin-top:8px';

  if (link && !yaNoSeCobra) {
    const copyBtn = document.createElement('button');
    copyBtn.className = 'btn-secondary btn-sm';
    copyBtn.textContent = '📋 Copiar enlace';
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(link);
        showToast('✓ Enlace copiado — mándaselo por SMS o desde tu WhatsApp');
      } catch {
        // Cerrar el cuadro con «Cancelar» no es haber copiado.
        if (window.prompt('Copia el enlace:', link) === null) return;
      }
      if (alCopiar) await alCopiar();
    });
    bar.appendChild(copyBtn);
  }

  if (onEmail || emailDisabledReason) {
    const emailBtn = document.createElement('button');
    emailBtn.className = 'btn-secondary btn-sm';
    emailBtn.textContent = '✉️ Enviar por email';
    if (emailDisabledReason) {
      emailBtn.disabled = true;
      emailBtn.title = emailDisabledReason;
      emailBtn.style.opacity = '.55';
    } else {
      emailBtn.addEventListener('click', async () => {
        if (confirmarCorreo) {
          const confirmado = typeof window.confirmarEnvio === 'function'
            && await window.confirmarEnvio(Object.assign({}, confirmarCorreo, { canal: 'correo', junto: emailBtn }));
          if (!confirmado) return;
        }
        emailBtn.disabled = true;
        emailBtn.textContent = 'Enviando…';
        try {
          const result = await onEmail();
          // SCRUM-115: apiRequest() solo rechaza en HTTP≠2xx. Los 2 endpoints /send-email
          // responden 200+sent:false cuando el envío falla — sin este chequeo, esta barra
          // (compartida por facturas, presupuestos y trabajos) siempre decía "✓ Enviado".
          if (waSendFailed(result)) throw { data: result, message: result.message };
          showToast('✓ Enviado por email'); emailBtn.textContent = '✉️ Enviado';
        } catch (e) {
          const motivo = mensajeParaPersona(e, '');
          if (e && e.noSeSabe) showToast(e.noSeSabe, 'warn'); // SCRUM-2202b · lo marca quien envía
          else showToast(motivo ? 'Email falló: ' + motivo : TEXTO_CORREO_NO_SALIO, 'error');
          emailBtn.disabled = false; emailBtn.textContent = '✉️ Enviar por email';
        }
      });
    }
    bar.appendChild(emailBtn);
  }

  if (onRetry && !yaNoSeCobra) {
    const retryBtn = document.createElement('button');
    retryBtn.className = 'btn-ghost btn-sm';
    retryBtn.textContent = '↻ Reintentar WhatsApp';
    retryBtn.addEventListener('click', () => { bar.remove(); onRetry(); });
    bar.appendChild(retryBtn);
  }
  return bar;
}
window.waFallbackBar = waFallbackBar;

// A6.2: esqueleto para listas de TARJETAS (solicitudes, gastos…): mismas
// proporciones que una fila-card real para que la carga no "salte".
const ANCHOS_ESQUELETO_TARJETA = ['skeleton-tarjeta--a', 'skeleton-tarjeta--b', 'skeleton-tarjeta--c'];
function uiSkeletonCards(container, cards = 4) {
  if (!container) return;
  let html = '';
  for (let i = 0; i < cards; i++) {
    html += `
      <div class="customers-card skeleton-tarjeta ${ANCHOS_ESQUELETO_TARJETA[i % 3]}" aria-hidden="true">
        <span class="skeleton"></span>
        <span class="skeleton"></span>
      </div>`;
  }
  container.innerHTML = html;
}
window.uiSkeletonCards = uiSkeletonCards;

// progressBar(pct, estado, {cobrado, aceptado, currency}) — barra de % cobrado COMPARTIDA
// (SCRUM-11 → extraída en SCRUM-12). Devuelve label "Cobrado X de Y · %" + barra .progress.
// estado 'Parcial' pinta ámbar; ancho = dato (inline). Tokens de styles.css:487-495.
function progressBar(pct, estado, { cobrado = 0, aceptado = 0, currency = 'EUR' } = {}) {
  const p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const partial = estado === 'Parcial' ? ' progress-fill--partial' : '';
  return `
    <div>
      <div class="pcobro-rotulo">
        <span class="pcobro-texto">Cobrado <b class="pcobro-importe">${fmtMoneyEs(cobrado, currency)}</b> de <b class="pcobro-importe">${fmtMoneyEs(aceptado, currency)}</b></span>
        <span class="pcobro-porcentaje">${p}%</span>
      </div>
      <div class="progress" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="Cobrado ${p}% de ${fmtMoneyEs(aceptado, currency)}">
        <div class="progress-fill${partial}" style="width:${p}%"></div>
      </div>
    </div>`;
}
window.progressBar = progressBar;

// SCRUM-30: mapeo ÚNICO del estado de cobro → clase de status-pill. Antes DUPLICADO inline en
// jobsView/jobDetailView/operariosView (mismos umbrales/colores): Pagado→accepted (verde),
// Parcial→pending (ámbar), Pendiente→draft (neutro). Default draft (defensivo). Regla AB/AB3.
function cobroPillClass(estadoCobro) {
  return { Pagado: 'status-pill-accepted', Parcial: 'status-pill-pending', Pendiente: 'status-pill-draft' }[estadoCobro] || 'status-pill-draft';
}
window.cobroPillClass = cobroPillClass;

// SCRUM-37 · ESTADO DEL PLAN DE TRAMOS — ÚNICA copia en el front de la regla del invariante.
//
// ⚠️ ESTO DUPLICA UNA REGLA DEL SERVIDOR, Y ES A PROPÓSITO. El pro tiene que ver el descuadre
// MIENTRAS edita, no enterarse por un 409 después de guardar; para eso hace falta calcular en
// el navegador. Pero duplicar una regla de dinero es exactamente el patrón que ya ha mordido
// dos veces este mes —`vat_default` pisando el IVA por línea, y el total guardado ganando al
// bruto de las líneas (SCRUM-141)—: dos fuentes que empiezan de acuerdo y se separan sin que
// nadie lo note.
//
// Tres cosas hacen que aquí sea seguro y no una bomba con temporizador:
//   1. **UNA sola copia.** Antes había ya una en `quotesView.js` (`customStagesValid`, SCRUM-27)
//      y el editor de SCRUM-37 iba a ser la segunda. Ahora las dos llaman aquí.
//   2. **Mismas unidades que el servidor**: `percentage` es FRACCIÓN (0,3 = 30 %), y la suma se
//      hace sin redondear cada tramo y con el mismo margen (SCRUM-1986j). Comparar manzanas con manzanas es lo que permite…
//   3. …un **test DIFERENCIAL** (`tests/scrum37-plan-front-vs-back.test.mjs`): las mismas
//      entradas van a esta función y a `validateCustomBillingPlan`/`validarEdicionPlan` del
//      dominio, y tienen que coincidir. No es un guard que comprueba que aquí «se mencione» a
//      los emitidos: es uno que falla el día que las dos verdades discrepan, que es el fallo real.
//
// El 409 del servidor sigue ahí y sigue mandando. Esto es para que no haga falta llegar a él.
function planTramosEstado(tramos, emitidas) {
  const lista = Array.isArray(tramos) ? tramos : [];
  const yaEmitidos = Number.isFinite(Number(emitidas)) ? Math.max(0, Math.trunc(Number(emitidas))) : 0;

  if (lista.length === 0) {
    return { ok: false, sumaPct: 0, error: 'El plan de cobro debe tener al menos un tramo.' };
  }
  // El plan no puede encoger por debajo de lo ya facturado: esas facturas existen, con su
  // `stageLabel`, y una emitida no se edita ni se borra (regla 29).
  if (lista.length < yaEmitidos) {
    return {
      ok: false,
      sumaPct: 0,
      error: `Ya hay ${yaEmitidos} ${yaEmitidos === 1 ? 'tramo facturado' : 'tramos facturados'}: el plan no puede tener menos.`,
    };
  }

  // OJO CON LAS UNIDADES: `percentage` es FRACCIÓN (0,3 = 30 %) y se suma tal cual, como en el
  // servidor. Lo que se PINTA («Suman 130 %») son PUNTOS PORCENTUALES, con sus decimales: equivocarse
  // de unidad ahí es enseñar un número falso al pro. Lo cazó el test diferencial: había puesto `/100`.
  // SCRUM-1986j · y sin redondear cada tramo: así daba por bueno un plan que no sumaba 100.
  let suma = 0;
  const enPuntos = () => Math.round(suma * 1e6) / 1e4;
  for (const t of lista) {
    const label = typeof t?.label === 'string' ? t.label.trim() : '';
    if (!label) return { ok: false, sumaPct: enPuntos(), error: 'Cada tramo necesita una etiqueta (p. ej. "Anticipo").' };
    const pct = Number(t?.percentage);
    if (!Number.isFinite(pct) || pct <= 0) {
      return { ok: false, sumaPct: enPuntos(), error: `El tramo "${label}" debe tener un porcentaje mayor que 0.` };
    }
    suma += pct;
  }
  // La suma cuenta TODOS los tramos, emitidos incluidos. Repartir el 100 % «de lo que queda»
  // es el error natural del pro y es justo lo que hay que delatar en vivo.
  if (Math.abs(suma - 1) > 1e-9) {
    return { ok: false, sumaPct: enPuntos(), error: 'Los tramos deben sumar exactamente el 100 %.' };
  }
  return { ok: true, sumaPct: enPuntos(), error: '' };
}
window.planTramosEstado = planTramosEstado;

// SCRUM-153: estado de la FACTURA → etiqueta + clase de status-pill CANÓNICA.
//
// Antes esto era un ternario DUPLICADO inline en invoicesView (listado) e invoiceDetailView
// (detalle), y los dos terminaban igual: `: 'PENDIENTE'`. Es decir, **cualquier estado que no
// fuese `paid` ni `expired` se pintaba como PENDIENTE** — así que una factura ANULADA salía en
// pantalla como pendiente de cobro. La ruta de anulación existía y sellaba bien; lo que mentía
// era la pantalla, que es donde el pro toma la decisión de perseguir el cobro.
//
// El fallo real no era el estado que faltaba: era **el `else` que se lo tragaba**. Por eso aquí
// lo desconocido NO cae a «pendiente»: cae a un estado visible y raro (el propio código en
// mayúsculas, con pill neutra), para que un estado nuevo sin mapear se vea en vez de disfrazarse
// del más inocente. Mismo criterio que `cobroPillClass` y `jobStatusMeta`, un paso más lejos.
//
// ANULADA usa la pill `rejected` igual que VENCIDA: las dos dicen «de aquí no viene dinero».
// La ETIQUETA las distingue, que es lo que exige DESIGN.md — el color no es el único canal.
function invoiceStatusMeta(status) {
  const M = {
    paid:     { label: 'PAGADA',    pillClass: 'status-pill-accepted' },
    pending:  { label: 'PENDIENTE', pillClass: 'status-pill-pending' },
    expired:  { label: 'VENCIDA',   pillClass: 'status-pill-rejected' },
    annulled: { label: 'ANULADA',   pillClass: 'status-pill-rejected' },
  };
  return M[status] || { label: String(status || '—').toUpperCase(), pillClass: 'status-pill-draft' };
}
window.invoiceStatusMeta = invoiceStatusMeta;

// SCRUM-1762am · lo que distingue a una factura cuando el servidor no manda su estado (el operario): si es una
// rectificativa u otro documento, y si está anulada. Los rótulos son los del trabajo (jobDetailView.js) y los de aquí
// arriba. Al administrador no le llegan `documento` ni `anulada`: sale vacío y su pantalla no cambia.
function distintivosDeFactura(inv) {
  const d = [];
  if (inv.documento && inv.documento !== 'factura') {
    d.push({ label: JOBDET_DOC_ROTULO[inv.documento], pillClass: inv.documento === 'rectificativa' ? 'status-pill-rejected' : 'status-pill-draft' });
  }
  if (inv.anulada === true) d.push(invoiceStatusMeta('annulled'));
  return d;
}
window.distintivosDeFactura = distintivosDeFactura;

// ── SCRUM-820 · ESTADO DEL PRESUPUESTO → etiqueta + clase, EN UN SOLO SITIO ─────────────────
//
// LA VÍCTIMA: el fontanero que abre Presupuestos y lee DRAFT, SENT, ACCEPTED y REJECTED. Y la
// app contradiciéndose: el MISMO presupuesto salía «Aceptado» en Inicio y ACCEPTED en la lista.
// Medido corriendo, con las dos pantallas pintadas y el mismo dato: discrepaban los SEIS estados.
//
// 🔴 NO ES UN MAPA NUEVO. Había CUATRO copias del mismo diccionario en este directorio
// —`customerDetailView`, `globalSearch`, `homeView` y el medio-mapa de `quotesListView`— y cada
// una traducía un subconjunto distinto. La contradicción no era un olvido: era que nadie leía del
// mismo sitio. Se toma el más completo (el de `customerDetailView`, con sus claves y su mapa de
// clases) y se trae AQUÍ, que es donde ya viven `invoiceStatusMeta`, `cobroPillClass` y
// `jobStatusMeta`. Mismo patrón `{label, pillClass}`, para no estrenar forma.
//
// LOS LITERALES SON LOS QUE YA ESTÁN EN PRODUCCIÓN, sin cambiar una letra (regla 30). Donde dos
// copias discrepaban se ha tomado la de la pantalla de Presupuestos, que es la que se arregla:
//   · `expired` → «Caducado» (y no «Caducada», que es la forma de la FACTURA).
//   · `pending_approval` → «Pendiente de aprobación», que es el literal que LA PROPIA LISTA ya
//     usa en su filtro (`quotesListView.js:73`). Y ahí estaba la contradicción más fina de todas:
//     se filtraba por «Pendiente de aprobación» y la fila respondía «PENDIENTE APROBACIÓN». El
//     jefe filtra por lo que ve escrito, así que manda el del filtro. Hay tres formas vivas
//     —ésta, «PENDIENTE APROBACIÓN» y «Pend. aprob.»— y van reportadas para que el fundador firme
//     una; aquí no se inventa una cuarta.
//
// 🔴 Y EL RESPALDO NO VUELCA EL IDENTIFICADOR. Un estado sin mapear no puede disfrazarse del más
// inocente —ésa es la lección de SCRUM-153 y se respeta— pero tampoco se le escupe `pending_x` a
// la cara a un profesional. Cae al guion que este mismo fichero ya usa de respaldo, con pill
// neutra. El rótulo definitivo («qué poner cuando no se reconoce el estado») está propuesto y sin
// firmar: hasta que llegue, un guion dice menos que un identificador y miente mucho menos.
function quoteStatusMeta(status) {
  const M = {
    draft:            { label: 'Borrador',             pillClass: 'status-pill-draft' },
    sent:             { label: 'Enviado',              pillClass: 'status-pill-pending' },
    accepted:         { label: 'Aceptado',             pillClass: 'status-pill-accepted' },
    rejected:         { label: 'Rechazado',            pillClass: 'status-pill-rejected' },
    expired:          { label: 'Caducado',             pillClass: 'status-pill-draft' },
    pending_approval: { label: 'Pendiente de aprobación', pillClass: 'status-pill-approval' },
    // 🔴 LOS DOS DERIVADOS DEL COBRO, y NO son un extra: sin ellos esta pieza convierte en «—» un
    // estado que el servidor SÍ manda. `listQuotesAdmin` (`src/modules/system/quoteAdmin.ts:79-91`)
    // sustituye `draft` por `paid` o `pending` cuando el presupuesto tiene cobro, y ESA es la ruta
    // que alimenta la LISTA (`quotesAdmin.routes.ts:65`) — no sólo la ficha de un miembro.
    //
    // Medido sobre esta misma rama antes de añadirlos: un presupuesto ya cobrado caía al respaldo y
    // se pintaba «—». Mejor que el `PAID` en inglés de antes, pero se perdía el dato: «pagado» y
    // «no lo reconozco» acababan diciendo lo mismo en pantalla.
    //
    // Los literales NO son nuevos: son los de `teamView.js`, que es de donde vienen estos dos
    // estados y el único mapa que los tiene en MASCULINO. Es el mismo criterio que ya decidió
    // «Caducado» y no «Caducada»: un presupuesto es masculino; la factura es la que es «Pagada».
    paid:             { label: 'Pagado',               pillClass: 'status-pill-accepted' },
    pending:          { label: 'Pendiente',            pillClass: 'status-pill-pending' },
  };
  return M[String(status || '').toLowerCase()] || { label: '—', pillClass: 'status-pill-draft' };
}
window.quoteStatusMeta = quoteStatusMeta;

// SCRUM-31 (F1): estado del TRABAJO (FSM Parte L) → etiqueta + clase de status-pill CANÓNICA.
// Antes hand-styled en JOB_STATE_META (jobsView, deuda SCRUM-11). El color codifica la
// disponibilidad de cobro (verde=terminado→cobrar · ámbar=en curso · neutro=aún no / cerrado);
// la ETIQUETA distingue el estado exacto (el color no es el único canal, DESIGN.md). Sin azul:
// el sistema canónico solo tiene accepted/pending/draft/rejected.
//
// SCRUM-2010 B1 (decision-2010-estados = «b», eventos.log 2026-12-11T07:03:38.048Z) · SE VEN CUATRO:
// Por hacer → En curso → Terminado → Cerrado. `pendiente_agendar` y `agendado` siguen GUARDÁNDOSE igual
// (el portal y el historial del cliente buscan `agendado`), pero los dos se ven «Por hacer» (T1 de SCRUM-2006
// c.23354): tener fecha es un DATO, y la fila lo dice en su celda de fecha. Y Cerrado deja el gris del
// principio por el verde del final (la clase de Terminado): el final ya no se confunde con un trabajo sin
// empezar, y la etiqueta sigue distinguiendo los dos finales (el color no es el único canal).
function jobStatusMeta(status) {
  const M = {
    pendiente_agendar: { label: 'Por hacer',   pillClass: 'status-pill-draft' },
    agendado:          { label: 'Por hacer',   pillClass: 'status-pill-draft' },
    en_curso:          { label: 'En curso',    pillClass: 'status-pill-pending' },
    terminado:         { label: 'Terminado',   pillClass: 'status-pill-accepted' },
    cerrado:           { label: 'Cerrado',     pillClass: 'status-pill-accepted' },
  };
  return M[status] || M.pendiente_agendar;
}
window.jobStatusMeta = jobStatusMeta;

// SCRUM-31 (F3, AB3 aprobado): menú de acciones secundarias (kebab «⋯»). Agrupa elementos de
// acción YA creados (botones/enlaces con sus handlers intactos): 1 primaria visible + el resto
// aquí. Desktop = popover anclado con flip; ≤640px = hoja inferior (reutiliza .modal-overlay/.modal
// como F2). Teclado (↑↓/Home/End/Enter/Esc/Tab), foco al abrir→1.er ítem y al cerrar→trigger,
// cierre por clic-fuera/scroll, uno abierto a la vez. Nunca esconde primaria / Marcar PAGADA / PDF.
const VENTANA_ABIERTA = '.modal-overlay, dialog[open], [role="dialog"]';
let overflowOpenClose = null; // el que esté abierto; se cierra al abrir otro
function overflowMenu(actionEls, { label = 'Más acciones' } = {}) {
  const items = (actionEls || []).filter(Boolean);
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'overflow-trigger btn-ghost btn-sm';
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-label', label);
  trigger.textContent = '⋯';

  let panel = null, overlay = null;
  // preventScroll: enfocar un ítem NO debe desplazar la página (si lo hace, dispararía onScroll
  // y el popover se cerraría solo al abrir). El popover ya está posicionado junto al trigger.
  function focusItem(i) { const n = items.length; if (n) items[((i % n) + n) % n].focus({ preventScroll: true }); }
  const onDocPointer = (e) => {
    if ((panel && panel.contains(e.target)) || trigger.contains(e.target)) return;
    close(false);
  };
  // SCRUM-1762bb · en el móvil, tocar la capa gris la cierra con el `click`, lo último del toque. Cerrando al apoyar el dedo, el `click` caía
  // en lo de debajo: un «Cobrar», o el propio «⋯», que reabría. Al arrastrar no hay `click`: el navegador manda `pointercancel`.
  const onCapa = (e) => { if (e.target === overlay) close(false); };
  // SCRUM-1762bc · si la página aún se desliza por un arrastre, el toque solo la frena y no hay `click`: se levanta el dedo y la capa se queda.
  let sinClic = 0;
  const onLevantar = (e) => { if (e.target === overlay) { clearTimeout(sinClic); sinClic = setTimeout(() => close(false), 350); } };
  // SCRUM-1762bc · con «Atrás», o si algo abre otra pantalla, el menú se va con la suya. Se escucha solo mientras está abierto.
  const pantalla = () => window.location.hash + ' ' + ((window.appState || {}).view || '');
  let suPantalla = '', vigia = null;
  const onAtras = () => close(false);
  const onKey = (e) => {
    if (!panel) return;
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return; } // el que abrió el menú, aún apretado, no elige
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); focusItem(i + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusItem(i - 1); }
    else if (e.key === 'Home') { e.preventDefault(); focusItem(0); }
    else if (e.key === 'End') { e.preventDefault(); focusItem(items.length - 1); }
    else if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Tab') { close(false); }
  };
  // SCRUM-1762ba · al pulsar, el «⋯» baja 1 px (`:active`) y el navegador lo compensa desplazando la página 1 px: el menú se cerraba
  // nada más abrirse. Hasta 2 px desde donde estaba AL ABRIR, en cualquier sentido, no es un desplazamiento de nadie.
  let alAbrir = { x: 0, y: 0 };
  const onScroll = (e) => {
    const deLaPagina = e.type === 'scroll' && e.target === document;
    if (deLaPagina && Math.abs(window.scrollY - alAbrir.y) <= 2 && Math.abs(window.scrollX - alAbrir.x) <= 2) return;
    close(false);
  };
  function close(restoreFocus) {
    if (!panel && !overlay) return;
    if (overlay) overlay.remove(); else if (panel) panel.remove();
    panel = overlay = null;
    trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onDocPointer, true);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('scroll', onScroll, true);
    window.removeEventListener('resize', onScroll, true);
    window.removeEventListener('popstate', onAtras);
    if (vigia) vigia.disconnect();
    vigia = null;
    clearTimeout(sinClic);
    overflowOpenClose = null;
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }
  function open() {
    if (overflowOpenClose) overflowOpenClose();
    const mobile = window.innerWidth <= 640;
    alAbrir = { x: window.scrollX, y: window.scrollY };
    if (mobile) {
      overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      overlay.addEventListener('click', onCapa);
      overlay.addEventListener('pointercancel', onCapa);
      overlay.addEventListener('pointerup', onLevantar);
      panel = document.createElement('div');
      panel.className = 'modal overflow-sheet';
      overlay.appendChild(panel);
      document.body.appendChild(overlay);
    } else {
      panel = document.createElement('div');
      panel.className = 'overflow-menu';
      document.body.appendChild(panel);
    }
    panel.setAttribute('role', 'menu');
    panel.setAttribute('aria-label', label);
    items.forEach((el) => panel.appendChild(el));
    if (!mobile) {
      const r = trigger.getBoundingClientRect();
      panel.style.minWidth = Math.max(180, Math.round(r.width)) + 'px';
      const pw = panel.offsetWidth, ph = panel.offsetHeight;
      const left = Math.max(8, Math.min(r.right - pw, window.innerWidth - pw - 8));
      let top = r.bottom + 6;
      if (top + ph > window.innerHeight - 8) top = Math.max(8, r.top - ph - 6); // flip arriba
      panel.style.left = left + 'px';
      panel.style.top = top + 'px';
    }
    trigger.setAttribute('aria-expanded', 'true');
    overflowOpenClose = () => close(false);
    document.addEventListener('keydown', onKey, true);
    suPantalla = pantalla();
    window.addEventListener('popstate', onAtras);
    if (typeof MutationObserver === 'function') {
      vigia = new MutationObserver(() => { if (pantalla() !== suPantalla) close(false); });
      vigia.observe(document.getElementById('view-container') || document.body, { childList: true, subtree: true });
    }
    if (!mobile) { document.addEventListener('pointerdown', onDocPointer, true); window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', onScroll, true); }
    focusItem(0);
  }

  items.forEach((el) => {
    el.setAttribute('role', 'menuitem');
    el.tabIndex = -1;
    el.classList.remove('btn-secondary', 'btn-ghost', 'btn-primary', 'btn-sm');
    el.classList.add('overflow-item');
    el.addEventListener('click', (e) => {
      // SCRUM-1762bc · el segundo toque de un doble toque caía en lo que queda debajo al quitarse el menú.
      if (e.detail > 0 && typeof tragarClicRepetido === 'function') tragarClicRepetido(e)();
      // Con teclado, el foco vuelve al «⋯», salvo que la opción se lo haya llevado, haya abierto una ventana o cambiado de pantalla.
      const foco = document.activeElement;
      const suelto = e.detail === 0 && (!foco || foco === document.body || items.includes(foco));
      close(false); // activar un ítem cierra el menú
      if (suelto && trigger.isConnected && pantalla() === suPantalla && !document.querySelector(VENTANA_ABIERTA)) trigger.focus({ preventScroll: true });
    });
  });
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (trigger.getAttribute('aria-expanded') === 'true') close(true); else open();
  });
  trigger.addEventListener('keydown', (e) => {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return; } // el Intro que eligió la opción, aún apretado
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); open(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); open(); focusItem(items.length - 1); }
  });
  return trigger;
}
window.overflowMenu = overflowMenu;

// SCRUM-89: acción vetada por ROL (técnico/operario) — DESHABILITAR CON EXPLICACIÓN, no ocultar
// (que aprenda que el cobro lo hace el admin). El botón queda visible pero disabled; la explicación
// se pone UNA vez por grupo (roleLockedNote), no por botón. La seguridad real la da el 403 del backend.
function lockActionForRole(btn) {
  if (!btn) return btn;
  btn.disabled = true;
  btn.classList.add('role-locked');
  btn.setAttribute('aria-disabled', 'true');
  btn.title = 'Solo para administradores';
  return btn;
}
function roleLockedNote() {
  const p = document.createElement('p');
  p.className = 'role-locked-note';
  p.textContent = 'Esta acción es solo para administradores. Pídeselo a quien gestiona la cuenta.';
  return p;
}
window.lockActionForRole = lockActionForRole;
window.roleLockedNote = roleLockedNote;

/**
 * 🔴 SCRUM-1285 · UN GUARDADO EN VUELO CONGELA SU FORMULARIO. Es el PATRÓN, no un parche.
 *
 * El defecto medido (S4, ejecutando): mientras volvía un PATCH, la persona seguía tecleando; al
 * llegar la respuesta la pantalla se repintaba con lo del servidor y **lo tecleado desaparecía sin
 * aviso**. En el plan de cobro era peor: teclear REHABILITABA «Guardar plan», salía un segundo
 * PATCH, y con la latencia invertida **ganaba el viejo y la base revertía**.
 *
 * La causa común es que el formulario seguía vivo mientras su foto ya iba por el cable. La regla:
 * **mientras hay un guardado en vuelo, NINGÚN control de su zona se puede tocar** — ni los campos
 * (no hay nada que perder) ni los botones (no hay segundo envío). Al volver, cada control recupera
 * EXACTAMENTE el `disabled` que tenía: un tramo ya facturado sigue bloqueado, no se desbloquea
 * por haber pasado por aquí.
 *
 * Por qué congelar y no «fusionar lo tecleado con la respuesta»: fusionar exige decidir quién gana
 * campo a campo, y avisar de un descarte exige un texto nuevo (regla 39). Congelar no pierde nada,
 * no decide nada y no necesita ninguna frase: el control apagado ya lo dice.
 *
 * ⚠️ Esto es la mitad de la PANTALLA. Dos pestañas, o dos personas, siguen pudiendo pisarse: eso
 * sólo lo para el servidor comprobando contra qué versión escribe (la condición DENTRO del
 * `update`, como SCRUM-1276).
 *
 * @param zona    el nodo que contiene TODOS los controles del formulario (y su botón de guardar).
 * @param guardar función que lanza el guardado y devuelve su promesa.
 * @returns la misma promesa: resuelve o rechaza igual, ya con la zona descongelada.
 */
function congelarMientrasGuarda(zona, guardar) {
  const controles = zona ? Array.from(zona.querySelectorAll('input, select, textarea, button')) : [];
  const antes = controles.map((el) => el.disabled);
  controles.forEach((el) => { el.disabled = true; });
  const soltar = () => controles.forEach((el, i) => { el.disabled = antes[i]; });
  let enVuelo;
  try {
    enVuelo = Promise.resolve(guardar());
  } catch (e) {
    soltar();
    return Promise.reject(e);
  }
  return enVuelo.then((v) => { soltar(); return v; }, (e) => { soltar(); throw e; });
}
window.congelarMientrasGuarda = congelarMientrasGuarda;

// Copy aprobado por el fundador (23-jul, docs/Sprint Scrum/SESION_ACTUAL_SCRUM-69.md) — NO reformular.
// SCRUM-210: vivía dentro de invoicesView.js; se mudó aquí SIN tocar una letra porque ahora lo
// comparten dos superficies — la bandeja de pendientes (SCRUM-69) y el aviso ámbar de plazo
// vencido del semáforo fiscal. Copy aprobado duplicado es copy que acaba divergiendo, y este
// además tiene que ser reproducible desde el AuditLog.
function copyRojo(mesLabel) {
  return `El plazo de este mes venció — ya no se puede agrupar en una recapitulativa de `
    + `${mesLabel}. Puedes facturar estos partes igualmente (factura individual o `
    + `recapitulativa del mes en curso); si tienes dudas, consúltalo con tu asesor.`;
}
window.copyRojo = copyRojo;

// WA-0b · chip de entrega de WhatsApp (J4). Recibe `waDelivery` del detalle
// ({status, templateName, at} | null) y devuelve el HTML del chip, o '' si no hay envío.
// Estados de Meta: sent → delivered → read | failed. Microcopy clara para el merchant.
function waDeliveryChip(waDelivery, opciones) {
  if (!waDelivery || !waDelivery.status) return '';
  const map = {
    queued:    { cls: 'wa-chip-sent',      glyph: '🕓', label: 'En cola' },
    sent:      { cls: 'wa-chip-sent',      glyph: '✓',  label: 'Enviado' },
    delivered: { cls: 'wa-chip-delivered', glyph: '✓✓', label: 'Entregado' },
    read:      { cls: 'wa-chip-read',      glyph: '✓✓', label: 'Leído' },
    failed:    { cls: 'wa-chip-failed',    glyph: '⚠',  label: 'No entregado' },
  };
  // SCRUM-1518c · un estado que no conocemos NO es un envío: no hay chip. Antes caía en `map.sent`, y
  // lo que escribe el cliente (`received`) salía «WhatsApp: Enviado», como si lo hubiéramos mandado
  // nosotros. Es el criterio de 1518b en la pestaña: lo que no es un envío no se enseña como envío.
  // `hasOwnProperty`: con `map[status]` a pelo, «toString» o «constructor» encuentran el prototipo.
  if (!Object.prototype.hasOwnProperty.call(map, waDelivery.status)) return '';
  const m = map[waDelivery.status];
  let when = '';
  // SCRUM-986 · `sinFecha`: la LISTA lo pide para no ensanchar la columna de estado (con la fecha el
  // chip mide ~200 px y parte en dos líneas el ID, la fecha y el importe de TODAS las filas). El
  // detalle no lo pasa y sigue igual. Lo que cuenta —el estado— no cambia.
  if (waDelivery.at && !(opciones && opciones.sinFecha)) {
    const d = new Date(waDelivery.at);
    if (!isNaN(d)) when = ' · ' + d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
  }
  const title = 'WhatsApp' + (waDelivery.templateName ? ' (' + waDelivery.templateName + ')' : '');
  return `<span class="wa-chip ${m.cls}" title="${title}">`
    + `<span class="wa-chip-glyph">${m.glyph}</span> WhatsApp: ${m.label}${when}</span>`;
}
window.waDeliveryChip = waDeliveryChip;

// SCRUM-2155 y SCRUM-1558 (b) · la etiqueta del correo, gemela de la de WhatsApp. Recibe `ultimoCorreo`
// ({status, at} | null) de la ficha del presupuesto; `at` es cuándo se intentó. Los estados son los de
// `ESTADOS_CORREO` (constanciaCorreo.ts). Uno que no esté aquí no pinta nada, como arriba.
function correoDeliveryChip(ultimoCorreo) {
  if (!ultimoCorreo) return '';
  const map = {
    aceptado_sin_confirmacion: { cls: 'wa-chip-sent',      glyph: '✓',  label: 'Correo: Enviado' },
    aceptado_sin_identificador: { cls: 'wa-chip-sent',     glyph: '✓',  label: 'Correo: Enviado' },
    entregado:                 { cls: 'wa-chip-delivered', glyph: '✓✓', label: 'Correo: Entregado' },
    reclamado:                 { cls: 'wa-chip-delivered', glyph: '✓✓', label: 'Correo: Entregado' }, // a spam, pero le llegó
    rebotado:                  { cls: 'wa-chip-failed',    glyph: '⚠',  label: 'Correo: No entregado' },
    fallo_envio:               { cls: 'wa-chip-failed',    glyph: '⚠',  label: 'Correo: No enviado' },
  };
  if (!Object.prototype.hasOwnProperty.call(map, ultimoCorreo.status)) return '';
  const m = map[ultimoCorreo.status];
  const d = ultimoCorreo.at ? new Date(ultimoCorreo.at) : null;
  const when = d && !isNaN(d) ? ' · ' + d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) : '';
  return `<span class="wa-chip ${m.cls}"><span class="wa-chip-glyph">${m.glyph}</span> ${m.label}${when}</span>`;
}
window.correoDeliveryChip = correoDeliveryChip;

// SCRUM-1032 (CRM-02) · llamar, escribir por WhatsApp o mandar un correo al cliente con UN TOQUE.
//
// Es un ENLACE del navegador (`tel:`, `wa.me`, `mailto:`), no un envío de YaQu: no manda nada solo
// y no pasa por el anti-spam J6 (regla 28). Lo comparten la lista de Clientes y la ficha, para que
// las dos normalicen igual. Sin dato válido NO hay enlace (nunca un botón muerto): el llamador
// pinta el texto tal cual, o nada.
//
// La normalización es la del servidor (`normalizePhone`, utils.ts): quita espacios, guiones,
// paréntesis y puntos, y un `+` o `00` delante; 8 a 15 dígitos o no es un teléfono. `wa.me` lleva
// SÓLO dígitos. `tel:` lleva `+` cuando el número ya trae prefijo (lo escribió con `+`/`00`, o tiene
// 11 dígitos o más: los teléfonos se guardan con prefijo, «34600000000»); uno corto se marca tal
// cual, sin inventarle un país. WhatsApp va al móvil (`Móvil (WhatsApp)`) y, si no hay, al teléfono.
function digitosDeTelefono(v) {
  if (v === null || v === undefined) return null;
  let p = String(v).trim().replace(/[\s\-().]/g, '');
  let conPrefijo = false;
  if (p.startsWith('+')) { p = p.slice(1); conPrefijo = true; }
  else if (p.startsWith('00')) { p = p.slice(2); conPrefijo = true; }
  if (!/^\d{8,15}$/.test(p)) return null;
  return { digitos: p, marcable: (conPrefijo || p.length >= 11 ? '+' : '') + p };
}
function contactoDelCliente(c) {
  const fijo = digitosDeTelefono(c && c.phone);
  const movil = digitosDeTelefono(c && c.mobile);
  const mismo = !!(fijo && movil && fijo.digitos === movil.digitos);
  const tel = (d, texto) => ({ texto: String(texto).trim(), href: 'tel:' + d.marcable });
  const correo = c && c.email ? String(c.email).trim() : '';
  const destinoWa = movil || fijo;
  return {
    telefono: fijo ? tel(fijo, c.phone) : null,
    movil: movil && !mismo ? tel(movil, c.mobile) : null,
    whatsapp: destinoWa ? { href: 'https://wa.me/' + destinoWa.digitos } : null,
    correo: /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(correo) ? { texto: correo, href: 'mailto:' + correo } : null,
  };
}
window.contactoDelCliente = contactoDelCliente;

// SCRUM-1004 (CRM-04) · la URL de «abrir en mapa» por dirección, para la ficha del cliente.
// Sin proveedor de mapas nuevo (regla del ticket): Google Maps por búsqueda de texto, sin clave.
//
// ⚠️ MISMA FÓRMULA que `jobRailBlocks.js` (el carril del Trabajo), a propósito NO compartida: ese
// fichero es funciones puras sin ninguna dependencia —se `require()` a pelo en
// `tests/scrum424-donde-tiene-dato.test.mjs`, sin `window` ni bundler— y engancharlo a un global
// de `api.js` le rompería esa garantía por una fórmula de una línea. Si el proveedor cambia algún
// día, se cambia en los dos sitios.
function hrefAbrirEnMapa(direccion) {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(direccion);
}
window.hrefAbrirEnMapa = hrefAbrirEnMapa;

// -------- Admin – Merchant --------

function getMerchantProfile() {
  // GET /admin/merchant
  return apiRequest("/admin/merchant");
}

function updateMerchantProfile(payload) {
  // PUT /admin/merchant
  return apiRequest("/admin/merchant", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

// -------- Admin – Clientes --------

function getCustomers(search = "") {
  const query = search ? `?search=${encodeURIComponent(search)}` : "";
  return apiRequest(`/admin/customers${query}`);
}

function createCustomer(payload) {
  return apiRequest("/admin/customers", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function updateCustomer(id, payload) {
  return apiRequest(`/admin/customers/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

// -------- Presupuestos (Quotes) – creación antigua --------

function createQuote(payload) {
  // POST /quote/create
  return apiRequest("/quote/create", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// -------- Admin – Presupuestos (historial + detalle + decisión) --------

// Lista de presupuestos para el BO
async function getQuotesList(search) {
  const params = new URLSearchParams();
  if (search && search.trim() !== "") {
    params.set("search", search.trim());
  }

  const query = params.toString() ? `?${params.toString()}` : "";
  return apiRequest(`/admin/quotes${query}`);
}

// Detalle completo de un presupuesto
async function getQuoteDetailAdmin(id) {
  return apiRequest(`/admin/quotes/${id}`);
}

// Alias para no romper nada si algún sitio llama a getQuoteDetail
async function getQuoteDetail(id) {
  return getQuoteDetailAdmin(id);
}

// Aceptar desde el BO
async function acceptQuoteAdmin(id, payload = {}) {
  return apiRequest(`/admin/quotes/${id}/accept`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Rechazar desde el BO
async function rejectQuoteAdmin(id, payload = {}) {
  return apiRequest(`/admin/quotes/${id}/reject`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// -------- Admin – Productos --------

function getProducts(search = "", limit = 20) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  params.set("limit", String(limit));
  return apiRequest(`/admin/products?${params.toString()}`);
}

// ═════════════════════════════════════════════════
// SCRUM-2201 · LA COMA NO SE PIERDE en las casillas `type="number"`
//
// Con el navegador en inglés, esas casillas se comen la coma sin avisar: «12,50» entraba como 1250 y
// se guardaba. Un solo oyente para todo el panel, también para las ventanas que se abren después:
// la coma entra como punto. En un navegador que ya la entiende no se toca lo que se teclea.
//
// Al pegar se mira el número entero: «1.234,56» y «1,234.56» son 1234,56. Lo que no se entiende, o
// tiene dos lecturas («1,234» en inglés), NO entra: una casilla vacía se ve, otro número no.
// ═════════════════════════════════════════════════
(function () {
  if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;

  // El idioma de la casilla es el del navegador, no `navigator.language` (medido: pueden ser distintos).
  const comaPropia = Intl.NumberFormat().format(1.5).includes(',');
  const SEPARADOR = comaPropia ? ',' : '.';

  // Los enteros, como estaban: años, horas y minutos, desplazamientos, números de serie.
  const ENTERAS = '[inputmode="numeric"], #libro-anio, #facturas-recibidas-anio, #pp-years';
  // El descuento de línea pide teclado de enteros, pero admite decimales.
  const DESCUENTO_DE_LINEA = '.quote-line__dto input';

  function admiteDecimales(el) {
    if (!el || el.tagName !== 'INPUT' || el.type !== 'number') return false;
    return !el.matches(ENTERAS) || el.matches(DESCUENTO_DE_LINEA);
  }

  /** Lo que tiene que entrar; `undefined` si el navegador ya lo hace bien, `null` si no se entiende. */
  function comoDecimal(texto) {
    const s = texto.replace(/[\s€]/g, '');
    if (/^-?\d*\.\d*$/.test(s)) return undefined;
    if (/^-?\d*,\d*$/.test(s)) {
      if (comaPropia) return undefined;
      return /^-?[1-9]\d{0,2},\d{3}$/.test(s) ? null : s.replace(',', '.');
    }
    const conMiles = /^(-?\d{1,3}(?:\.\d{3})+),(\d*)$/.exec(s) || /^(-?\d{1,3}(?:,\d{3})+)\.(\d*)$/.exec(s);
    if (conMiles) return conMiles[1].replace(/[.,]/g, '') + SEPARADOR + conMiles[2];
    if (/^-?\d{1,3}(?:(?:\.\d{3}){2,}|(?:,\d{3}){2,})$/.test(s)) return s.replace(/[.,]/g, '');
    return null;
  }

  // `execCommand` y no `value =`: respeta el cursor, la selección y deshacer, y dispara el `input` de siempre.
  const meter = (texto) => {
    metiendo = true;
    try { return document.execCommand('insertText', false, texto); } finally { metiendo = false; }
  };

  // SCRUM-2201b · «1.234,56» TECLEADO. El primer punto entra como decimal, así que se leía 1,23456. Al
  // llegar el OTRO separador ya no hay duda: lo de antes eran miles. La casilla no dice qué se tecleó ni
  // dónde está el cursor, así que se apunta aparte, y solo mientras se escribe seguido y por el final:
  // cualquier otra cosa (moverse, seleccionar, deshacer, pegar) borra el apunte y se queda como estaba.
  let escrito = { el: null, texto: '' };
  const olvidar = (e) => {
    // El aviso de selección llega tarde: si es de antes de la primera cifra, no va con lo que se escribe (SCRUM-2201e).
    if (e && e.type === 'select' && e.timeStamp < escrito.desde) return;
    escrito = { el: null, texto: '' };
  };
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || /^(Arrow|Home|End|Page|Delete|Tab|Enter|Escape)/.test(e.key || '')) olvidar();
  }, true);
  for (const tipo of ['pointerdown', 'focusin', 'select', 'compositionstart']) document.addEventListener(tipo, olvidar, true);
  document.addEventListener('input', (e) => {
    // La casilla solo tiene la cifra que se acaba de teclear: se empieza a apuntar.
    if (e.inputType === 'insertText' && /^\d$/.test(e.data || '') && e.target.value === e.data) escrito = { el: e.target, texto: e.data, desde: e.timeStamp };
  }, true);

  /** Los miles que ya están escritos, si `separador` viene a decir que lo eran; si no, `null`. */
  function milesEscritos(el, separador) {
    if (escrito.el !== el) return null;
    const miles = separador === ',' ? /^[1-9]\d{0,2}(\.\d{3})+$/ : /^[1-9]\d{0,2}(,\d{3})+$/;
    if (!miles.test(escrito.texto)) return null;
    // Y si hay algo seleccionado ahora mismo, aunque su aviso no haya llegado, no se está escribiendo por el final.
    if (typeof document.getSelection === 'function' && String(document.getSelection())) return null;
    // Y la casilla tiene que decir eso mismo: el primer separador como decimal y los demás, perdidos.
    const [primero, ...resto] = escrito.texto.split(/[.,]/);
    return el.value === `${primero}.${resto.join('')}` ? primero + resto.join('') : null;
  }

  function apuntar(e) {
    if (escrito.el !== e.target) return;
    if (e.inputType === 'insertText' && /^[\d.,]$/.test(e.data || '')) escrito.texto += e.data;
    else if (e.inputType === 'deleteContentBackward') escrito.texto = escrito.texto.slice(0, -1);
    else olvidar();
  }

  let compuesto = null;
  let metiendo = false;
  document.addEventListener('beforeinput', (e) => {
    if (metiendo) return;
    const miles = e.cancelable && /^[.,]$/.test(e.data || '') && admiteDecimales(e.target) ? milesEscritos(e.target, e.data) : null;
    if (miles) {
      e.preventDefault();
      olvidar();
      e.target.select();
      meter(miles + SEPARADOR);
      return;
    }
    apuntar(e);
    if (!e.data || !/[.,]/.test(e.data) || !admiteDecimales(e.target)) return;
    // Un teclado que compone la palabra no deja cancelar: se arregla al terminar, abajo.
    if (!e.cancelable) { compuesto = e.data; return; }
    const entra = comoDecimal(e.data);
    if (entra === undefined) return;
    e.preventDefault();
    if (entra) meter(entra);
  }, true);

  document.addEventListener('compositionstart', () => { compuesto = null; }, true);
  document.addEventListener('compositionend', (e) => {
    const texto = compuesto;
    compuesto = null;
    if (!texto || texto !== e.data || !admiteDecimales(e.target)) return;
    const entra = comoDecimal(texto);
    if (entra === undefined) return;
    // La casilla ya se ha comido la coma: se quita lo que dejó y se pone el número.
    for (let i = texto.replace(/[^\d.-]/g, '').length; i > 0; i--) document.execCommand('delete');
    if (entra) meter(entra);
  }, true);
})();

/**
 * SCRUM-1762bt · la frase del país, ENTERA: una para «presupuesto» y otra para «cotización». No se compone con la palabra
 * suelta porque cambia todo lo que concuerda con ella («este presupuesto» / «esta cotización»).
 */
function fraseDelPais(conPresupuesto, conCotizacion) {
  return window.appLocale && window.appLocale.quote === 'Presupuesto' ? conPresupuesto : conCotizacion;
}
window.fraseDelPais = fraseDelPais;
