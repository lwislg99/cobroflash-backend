// public/dashboard/js/almacenLocal.js — SCRUM-455 (H1 · fase 1)
//
// EL ALMACÉN LOCAL DEL BLOQUE H, Y SU PURGADO.
//
// ═══════════════════════════════════════════════════════════════════════════════════════════
// LA VÍCTIMA
//
// Un fontanero firma un albarán en un sótano, el producto le dice que está guardado, y no lo está
// —porque la escritura local falló y nadie lo comprobó—. Se va de la obra tranquilo y se entera
// tres semanas después, discutiendo con el cliente.
//
// Por eso la regla de este fichero es una sola: **una escritura se da por buena cuando la
// TRANSACCIÓN CONFIRMA, no cuando se lanza.** Todo lo demás es consecuencia.
//
// ═══════════════════════════════════════════════════════════════════════════════════════════
// DOS ALMACENES CONCRETOS, NO UNA CAPA GENÉRICA
//
//   `albaranesPrecargados` — LECTURA: lo que baja para poder abrirse sin red (SCRUM-357 fase 2
//                            decide qué y cuándo; aquí solo se construye dónde cabe).
//   `firmasPendientes`     — ESCRITURA: la cola. El drenado, el orden y los reintentos son de
//                            H3 (SCRUM-358); aquí solo vive.
//
// No hay `Store<T>` ni capa de almacenamiento reutilizable, y es deliberado: una abstracción que
// nadie ha pedido es el defecto de forma que ya costó `exportView.js`.
//
// ⚠️ ESTA FASE NO PINTA NADA. Ni un texto que pueda ver un profesional: los tres estados y su
// microcopy son de H2 (SCRUM-356) y se consumen allí. Aquí solo se devuelven resultados.

// ── La base y sus dos almacenes ────────────────────────────────────────────────────────────
const NOMBRE_BD = 'yaqu';
const VERSION_BD = 1;
const ALBARANES_PRECARGADOS = 'albaranesPrecargados';
const FIRMAS_PENDIENTES = 'firmasPendientes';

/**
 * Las cachés que son NUESTRAS, por prefijo.
 *
 * `sw.js` usa hoy `yaqu-v4` y ese número se sube a mano de vez en cuando. Por prefijo, un bump
 * futuro queda purgado sin tener que acordarse de volver aquí — y lo que no sea nuestro no se
 * toca. Purgar con `caches.keys()` entero sería borrar por si acaso, que es justo lo que el
 * control negativo de este ticket prohíbe.
 */
const PREFIJO_CACHES = 'yaqu-';

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-457 · LAS CLAVES DEL PANEL EN `localStorage` Y `sessionStorage`, Y CUÁLES SOBREVIVEN
//
// LA VÍCTIMA: un profesional cierra sesión en el móvil de la furgoneta que comparte con dos
// compañeros. Dentro se quedan el borrador de presupuesto —con el cliente y los importes— y su
// catálogo de productos recientes CON SUS PRECIOS. Ha hecho lo único que el producto le ofrece
// para protegerse, y no ha servido.
//
// 🔴 Y ESO ES PEOR QUE NO BORRAR: un borrado parcial que se presenta como borrado hace que el
// profesional deje de preocuparse. SCRUM-455 purgó IndexedDB y las cachés; sin esto, el logout
// PARECE que limpia.
//
// `pf_recent_products_*` además no es dato de cliente: son **los precios del profesional**, en un
// aparato que puede acabar en manos de un competidor. Eso no es RGPD, es su negocio.
//
// ⚠️ El desalojo automático del navegador NO es un mecanismo de borrado alegable: no está bajo
// nuestro control, no tiene plazo y no deja constancia.
//
// ───────────────────────────────────────────────────────────────────────────────────────────
// POR QUÉ ESTO ES UN REGISTRO Y NO UN `localStorage.clear()`
//
// Misma regla que 455 aplicó a las cachés, y por dos motivos distintos:
//   1. `clear()` se lleva lo que otro haya dejado en el mismo origen. Borrar por si acaso es
//      justo lo que el control negativo de este ticket prohíbe.
//   2. Y OCULTA EL ERROR DE MAÑANA: con `clear()`, la clave que alguien añada el mes que viene se
//      borra sin que nadie se entere de que existía — y nadie decide nunca si debía sobrevivir.
//
// 🔴 LO QUE IMPIDE QUE ESTO SE QUEDE VIEJO NO ES ESTA LISTA: es el guard de
// `tests/scrum457-logout-purga-claves.test.mjs`, que recorre por AST **todas** las escrituras del
// panel y pone en rojo, CON SU FICHERO Y SU LÍNEA, cualquiera que no esté aquí. Escribir cuatro
// nombres a mano y confiar en acordarse es el defecto de forma de SCRUM-265: lo que hay que
// acordarse de poner, un día no se pone.
// ═══════════════════════════════════════════════════════════════════════════════════════════

/**
 * Cada clave del panel, con su almacén y su decisión. `purga: false` es una EXCEPCIÓN y por eso
 * lleva motivo escrito: una excepción sin motivo es una excepción que nadie puede revisar.
 */
const CLAVES_LOCALES = [
  {
    patron: /^pf_quote_draft_/, almacen: 'localStorage', purga: true,
    motivo: 'El borrador de presupuesto: cliente, conceptos e importes. Datos de un tercero que '
      + 'no ha consentido quedarse en el móvil de nadie.',
  },
  {
    patron: /^pf_recent_products_/, almacen: 'localStorage', purga: true,
    motivo: 'El catálogo reciente CON PRECIOS. No es dato del cliente: es el negocio del '
      + 'profesional, y quien coja el móvil después puede ser su competencia.',
  },
  {
    // SCRUM-360 fase 3 · la marca de «este navegador llegó a tener firmas en cola».
    patron: /^yaqu_hubo_cola$/, almacen: 'localStorage', purga: true,
    motivo: 'SE PURGA, y el motivo no es de privacidad: es que el logout YA vacía '
      + '`firmasPendientes` a propósito. Si la marca sobreviviera, al volver a entrar veríamos '
      + '«hubo cola» + «almacén vacío» y le diríamos al profesional que ha PERDIDO algo que '
      + 'borramos nosotros. Un aviso que grita en falso se ignora, y entonces no avisa del bueno.',
  },
  {
    // SCRUM-890 · la constancia de una firma encolada que el servidor rechazó al vaciar la cola.
    patron: /^yaqu_firma_rechazada_/, almacen: 'localStorage', purga: true,
    motivo: 'SE PURGA: dice qué documento de qué cliente no llegó a firmarse en este móvil, y se '
      + 'escribió para que lo lea ESTE profesional. Además el logout ya vacía `firmasPendientes`: '
      + 'un aviso de «vuelve a firmar» de otra sesión sería un aviso sobre algo que ya no es suyo.',
  },
  {
    // SCRUM-1675 (S4) · lo dictado en un parte y su propuesta sin añadir, por parte, para que una
    // recarga en la obra no se lo lleve (`parteDetailView.js`).
    patron: /^yaqu_parte_dictado_/, almacen: 'localStorage', purga: true,
    motivo: 'SE PURGA: es lo que el operario dictó en la obra —qué se hizo, en casa de qué cliente, '
      + 'y a veces su nombre o los detalles de su instalación—. Se guardó para que lo recupere ESTE '
      + 'profesional tras una recarga, no para que lo lea quien coja el móvil después de cerrar sesión.',
  },
  {
    // SCRUM-2198 · lo contestado en la lista de comprobación que aún no ha subido (`parteLista.js`).
    patron: /^yaqu_parte_lista_/, almacen: 'localStorage', purga: true,
    motivo: 'SE PURGA: dice qué se encontró mal en la instalación de un cliente. Está aquí hasta que suba, para '
      + 'quien la está revisando, no para quien coja el móvil después de cerrar sesión.',
  },
  {
    // SCRUM-2198r · lo escrito en un parte que aún no ha subido (`parteDetailView.js`).
    patron: /^yaqu_parte_escrito_/, almacen: 'localStorage', purga: true,
    motivo: 'SE PURGA: son las notas, la dirección de la obra y lo que se hizo en casa de un cliente. Está aquí hasta '
      + 'que suba, para quien lo escribió, no para quien coja el móvil después de cerrar sesión.',
  },
  {
    patron: /^yaqu_sesion_sin_cobertura$/, almacen: 'localStorage', purga: true,
    motivo: 'SCRUM-918 · SE PURGA: es la copia de la última respuesta de /admin/me —nombre, negocio, '
      + 'rol— para poder arrancar la app SIN RED. Tras cerrar sesión no debe arrancar nada: quien '
      + 'coja el móvil después vería el nombre y el negocio de otro profesional.',
  },
  {
    patron: /^yaqu_tips_shown$/, almacen: 'localStorage', purga: false,
    motivo: 'SOBREVIVE. Es el «no me lo vuelvas a enseñar» de los consejos: no hay dato personal '
      + 'ni de negocio, no lleva merchant, y es una preferencia DEL APARATO. Purgarlo devolvería '
      + 'el tour entero a cada cierre de sesión sin proteger absolutamente nada.',
  },
  {
    // SCRUM-584 (CONT-11) · qué columnas ha encendido el profesional en la lista de clientes.
    patron: /^yaqu\.clientes\.columnas$/, almacen: 'localStorage', purga: false,
    motivo: 'SOBREVIVE, por el mismo motivo que `yaqu_tips_shown`: es una preferencia DE VISTA y '
      + 'DEL APARATO —qué columnas se enseñan en la tabla—, sin merchant, sin dato de cliente y '
      + 'sin un solo precio. No hay nada que proteger de quien coja el móvil después: ve la misma '
      + 'tabla que vería igualmente. Y purgarla sí tendría coste: el profesional que enciende '
      + '«Email» y «Notas» porque en el móvil no le caben las cuatro columnas ocultas tendría que '
      + 'volver a encenderlas cada vez que cierra sesión, que es justo la molestia que el selector '
      + 'venía a quitar.',
  },
  {
    // SCRUM-1075 · el descarte de «Tu resumen del trimestre ya está listo», por merchant+usuario+trimestre.
    patron: /^yaqu_resumen_t_/, almacen: 'localStorage', purga: true,
    motivo: 'SE PURGA: la clave lleva el merchantId y el teamMemberId dentro (a diferencia de '
      + '`yaqu_tips_shown`, que es del aparato y no de nadie). Dejarla tras el logout sería un '
      + 'rastro de qué comerciante ha usado este móvil, y no protege nada: es solo un «no me lo '
      + 'vuelvas a enseñar este trimestre», barato de volver a descartar.',
  },
  {
    patron: /^voiceUnsupported$/, almacen: 'sessionStorage', purga: false,
    motivo: 'SOBREVIVE. Es el resultado de probar si el micrófono de ESTE aparato funciona '
      + '(iOS en PWA lo declara y está roto). No hay dato de nadie; borrarlo solo haría repetir '
      + 'una prueba que ya se sabe que falla. Y sí hace falta decidirlo: `sessionStorage` NO se '
      + 'vacía al cerrar sesión, porque la pestaña es la misma.',
  },
];

// ── Los tres resultados ────────────────────────────────────────────────────────────────────
//
// 🔴 «Está guardado» y «no supe guardarlo» NO pueden ser el mismo valor, y «no supe» tiene dos
// causas que no son la misma cosa:
//
//   GUARDADO      la transacción CONFIRMÓ. Es el único que autoriza a decirle a nadie que está.
//   NO_DISPONIBLE este navegador no da almacén: navegación privada de Safari, permiso denegado,
//                 IndexedDB ausente. No es culpa de este intento y reintentar no arregla nada.
//   FALLO         el almacén está, pero ESTA escritura no confirmó: cuota agotada, transacción
//                 abortada. Reintentar puede tener sentido.
//
// Separar los dos últimos es la lección de SCRUM-360: un booleano los colapsa y produce un
// recuento tranquilo y falso. Quién los pinta y con qué palabras es de H2, no de aquí.
const GUARDADO = 'GUARDADO';
const NO_DISPONIBLE = 'NO_DISPONIBLE';
const FALLO = 'FALLO';

/**
 * 🔴 LOS TRAMOS DE MIGRACIÓN, DECIDIDOS HOY CON EL ALMACÉN VACÍO — que es cuando es gratis.
 *
 * IndexedDB tiene versión y `onupgradeneeded`. Un almacén cuyo número de versión sube sin camino
 * de migración escrito **pierde datos en silencio**, y lo que se perdería aquí son FIRMAS de un
 * cliente que ya no está delante para volver a firmar.
 *
 * LA DECISIÓN: subir `VERSION_BD` sin escribir el tramo correspondiente **hace fallar la apertura
 * ruidosamente**, en vez de dejar pasar el upgrade y perder la cola.
 *
 * Es incómodo a propósito. La alternativa cómoda —recrear los almacenes al subir de versión— es
 * una línea más corta y borra la cola de firmas sin decir nada; quedarse sin almacén se nota el
 * mismo día y no destruye nada, porque `firmasPendientes` sigue en disco esperando a que alguien
 * escriba su tramo.
 *
 * ⚠️ REGLA QUE NO SE RELAJA: ningún tramo futuro puede borrar ni recrear `firmasPendientes`. Los
 * datos que hay dentro son de un cliente que firmó.
 *
 * La clave es la versión **de la que se parte**. `0` es la instalación desde cero.
 */
const TRAMOS = {
  0: (bd) => {
    // `albaranesPrecargados` va por el `id` del albarán, que es el identificador de la API y no
    // se traduce.
    bd.createObjectStore(ALBARANES_PRECARGADOS, { keyPath: 'id' });

    // 🔴 `firmasPendientes` va por `claveIdempotencia`, la que SCRUM-358 decidió y que el alta
    // del servidor ya acepta. No es una elección de estilo: al ir en el `keyPath`, una firma SIN
    // clave **no entra** —IndexedDB la rechaza—, y una firma sin clave de idempotencia es un
    // duplicado esperando a ocurrir en cuanto la cola reintente.
    //
    // El RESTO del contenido no se valida aquí a propósito: qué campos lleva una firma en cola lo
    // decide H3, y adelantarlo sería inventar.
    bd.createObjectStore(FIRMAS_PENDIENTES, { keyPath: 'claveIdempotencia' });
  },
};

/**
 * Las versiones del salto `desde → hasta` que NO tienen tramo escrito.
 *
 * PURA sobre sus argumentos, y publicada, por el mismo motivo que `rutasMuertas` en SCRUM-450:
 * hoy `VERSION_BD` es 1 y **no existe ningún salto posible**, así que un guard que solo mirase el
 * salto real sería cierto sobre un conjunto vacío y verde para siempre. Con esto, el mecanismo se
 * ejercita contra un corpus sintético aunque el producto todavía no tenga versiones que saltar.
 */
function tramosQueFaltan(desde, hasta, tramos = TRAMOS) {
  const faltan = [];
  for (let v = desde; v < hasta; v += 1) {
    if (typeof tramos[v] !== 'function') faltan.push(v);
  }
  return faltan;
}

/** ¿Hay IndexedDB en este navegador? Safari en navegación privada es el caso real. */
function hayIndexedDB() {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch (_e) {
    // Acceder a la propiedad puede LANZAR con ciertas políticas de privacidad.
    return false;
  }
}

/** Abre la base aplicando los tramos. Rechaza si no hay almacén o si falta un tramo. */
function abrirAlmacen(nombre = NOMBRE_BD, version = VERSION_BD, tramos = TRAMOS) {
  return new Promise((resolve, reject) => {
    if (!hayIndexedDB()) {
      reject(new Error('NO_DISPONIBLE: este navegador no ofrece IndexedDB'));
      return;
    }
    let peticion;
    try {
      peticion = indexedDB.open(nombre, version);
    } catch (e) {
      reject(e);
      return;
    }

    peticion.onupgradeneeded = (ev) => {
      const bd = peticion.result;
      const desde = ev.oldVersion;

      const faltan = tramosQueFaltan(desde, version, tramos);
      if (faltan.length) {
        // Lanzar aquí ABORTA el upgrade: la apertura falla y NO se pierde nada de lo que ya
        // estuviera guardado. Es el fallo ruidoso, elegido a conciencia.
        throw new Error(
          `Falta el tramo de migración para la versión ${faltan.join(', ')} de «${nombre}». ` +
          'Subir VERSION_BD sin escribirlo perdería la cola de firmas en silencio.',
        );
      }
      for (let v = desde; v < version; v += 1) tramos[v](bd);
    };

    // SCRUM-890 · medido con dos pestañas en Chromium (17-sep): una conexión que no atiende
    // `versionchange` bloquea la subida de versión de otra pestaña. Y al rechazar por `blocked` la
    // petición NO se cancela: la conexión llega después, y si nadie la cierra la subida siguiente no
    // pasa mientras esta pestaña siga abierta. Toda conexión se cierra sola al pedirse otra versión,
    // también la que llega tarde.
    peticion.onsuccess = () => {
      const bd = peticion.result;
      bd.onversionchange = () => { try { bd.close(); } catch (_e) { /* ya cerrada */ } };
      resolve(bd);
    };
    peticion.onerror = () => reject(peticion.error || new Error('no se pudo abrir el almacén'));
    peticion.onblocked = () => reject(new Error('la apertura quedó bloqueada por otra pestaña'));
  });
}

/**
 * 🔴 EL CORAZÓN DE ESTE FICHERO: escribe y **espera a que la transacción confirme**.
 *
 * `peticion.onsuccess` dispara cuando la operación se ejecutó, pero la transacción todavía puede
 * abortar después —cuota agotada, error en otra operación de la misma `tx`— y entonces el dato NO
 * está en disco. Resolver ahí es exactamente cómo el producto acaba diciendo «guardado» sobre algo
 * que no lo está. Sólo `tx.oncomplete` significa que está.
 */
function escribirConfirmando(bd, almacen, valor) {
  return new Promise((resolve) => {
    let tx;
    try {
      tx = bd.transaction(almacen, 'readwrite');
    } catch (e) {
      resolve({ estado: FALLO, motivo: String((e && e.message) || e) });
      return;
    }
    let motivoDelFallo = null;
    try {
      // La petición se nombra a propósito: es la que NO hay que escuchar para dar por buena la
      // escritura. Su `onsuccess` dice «la operación se ejecutó», no «el dato está en disco».
      const peticion = tx.objectStore(almacen).put(valor);
      void peticion;
    } catch (e) {
      // `put` lanza en el acto si el valor no encaja con el `keyPath` — una firma sin
      // `claveIdempotencia`, por ejemplo.
      motivoDelFallo = String((e && e.message) || e);
    }

    tx.oncomplete = () => resolve({ estado: GUARDADO });
    tx.onabort = () => resolve({
      estado: FALLO,
      motivo: motivoDelFallo || String((tx.error && tx.error.message) || 'transacción abortada'),
    });
    tx.onerror = () => resolve({
      estado: FALLO,
      motivo: motivoDelFallo || String((tx.error && tx.error.message) || 'error en la transacción'),
    });
    if (motivoDelFallo) { try { tx.abort(); } catch (_e) { /* ya abortada */ } }
  });
}

/** Lee todo lo de un almacén. */
function leerTodo(bd, almacen) {
  return new Promise((resolve) => {
    let tx;
    try {
      tx = bd.transaction(almacen, 'readonly');
    } catch (e) {
      resolve({ estado: FALLO, motivo: String((e && e.message) || e), datos: [] });
      return;
    }
    const peticion = tx.objectStore(almacen).getAll();
    peticion.onsuccess = () => resolve({ estado: GUARDADO, datos: peticion.result || [] });
    tx.onabort = () => resolve({ estado: FALLO, motivo: 'transacción abortada', datos: [] });
    tx.onerror = () => resolve({ estado: FALLO, motivo: 'error en la transacción', datos: [] });
  });
}

/** Envoltorio común: abrir, hacer, y traducir «no se pudo abrir» a NO_DISPONIBLE. */
async function conElAlmacen(hacer, abrir = abrirAlmacen) {
  let bd;
  try {
    bd = await abrir();
  } catch (e) {
    return { estado: NO_DISPONIBLE, motivo: String((e && e.message) || e) };
  }
  try {
    return await hacer(bd);
  } finally {
    try { bd.close(); } catch (_e) { /* ya cerrada */ }
  }
}

// ── La superficie que consumirán H2 y H3 ───────────────────────────────────────────────────

/**
 * 🔴 CON PLAZO (SCRUM-307, T4 y T5): un almacén atascado no contesta ni bien ni mal, y detrás hay alguien esperando a
 * que responda un botón. El plazo sale del común de `api.js`: una quinta parte.
 *
 * Vencido es `FALLO`: no se ha podido mirar, que no es «no hay»; y al escribir, no es «no se ha guardado». Lo pedido
 * NO se cancela y puede entrar después: `alFinal` es la promesa de cómo acaba de verdad. Las operaciones entran en el
 * orden en que se pidieron.
 */
function conPlazo(abierta, plazo = PLAZO_RED_MS / 5) {
  let reloj;
  const vencido = new Promise((resolve) => {
    reloj = setTimeout(() => resolve({ estado: FALLO, motivo: 'no_contesta', alFinal: abierta }), plazo);
  });
  return Promise.race([abierta, vencido]).finally(() => clearTimeout(reloj));
}

/** Encola una firma. Devuelve GUARDADO sólo si la transacción confirmó. */
function guardarFirmaPendiente(firma) {
  return conPlazo(conElAlmacen((bd) => escribirConfirmando(bd, FIRMAS_PENDIENTES, firma)));
}

/**
 * Saca UNA firma de la cola, por su clave. SCRUM-358 (H3 · fase 2).
 *
 * 🔴 CONFIRMA IGUAL QUE AL ESCRIBIR, y aquí el motivo es el simétrico: dar por desencolado algo
 * que sigue dentro deja un fantasma que se reintentará; pero decir «no se pudo quitar» cuando sí
 * se quitó hace que el producto insista sobre una firma que ya no existe. Sólo `tx.oncomplete`
 * distingue las dos.
 *
 * Quitar algo que no está NO es un fallo: `delete` sobre una clave ausente es válido en IndexedDB,
 * y desencolar dos veces es un caso corriente en cuanto haya reintentos.
 *
 * Con `encoladaEn`, solo si la que hay es ESA (SCRUM-307, T5): la clave es del documento, y puede haberse vuelto a firmar.
 */
function quitarFirmaPendiente(clave, encoladaEn) {
  return conPlazo(conElAlmacen((bd) => new Promise((resolve) => {
    let tx;
    try {
      tx = bd.transaction(FIRMAS_PENDIENTES, 'readwrite');
    } catch (e) {
      resolve({ estado: FALLO, motivo: String((e && e.message) || e) });
      return;
    }
    let motivoDelFallo = null;
    try {
      const firmas = tx.objectStore(FIRMAS_PENDIENTES);
      if (encoladaEn === undefined) firmas.delete(clave);
      else {
        const hay = firmas.get(clave);
        hay.onsuccess = () => { if (hay.result && hay.result.encoladaEn === encoladaEn) firmas.delete(clave); };
      }
    } catch (e) {
      motivoDelFallo = String((e && e.message) || e);
    }
    tx.oncomplete = () => resolve({ estado: GUARDADO });
    tx.onabort = () => resolve({ estado: FALLO, motivo: motivoDelFallo || 'transacción abortada' });
    tx.onerror = () => resolve({ estado: FALLO, motivo: motivoDelFallo || 'error en la transacción' });
    if (motivoDelFallo) { try { tx.abort(); } catch (_e) { /* ya abortada */ } }
  })));
}

/** Las firmas que siguen en la cola. El orden y el drenado son de H3. */
function leerFirmasPendientes() {
  return conPlazo(conElAlmacen(async (bd) => {
    const r = await leerTodo(bd, FIRMAS_PENDIENTES);
    return { estado: r.estado, motivo: r.motivo, firmas: r.datos || [] };
  }));
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-890 · LA CONSTANCIA DE UNA FIRMA RECHAZADA AL VACIAR LA COLA
//
// Vive en `localStorage`, una clave por firma (`yaqu_firma_rechazada_<claveIdempotencia>`), y NO en
// esta base. Medido el 17-sep con el dashboard de main: un almacén nuevo obliga a subir VERSION_BD, y
// una pestaña que siga abierta con el JS de antes se queda sin almacén —`VersionError`— y un parte
// firmado sin red cierra el pad y no queda en NINGUNA cola. Aquí no hay firma que perder: sólo un
// aviso, sin datos del cliente.
//
// Tampoco va dentro de `firmasPendientes`: todo lo que lee la cola la CUENTA (el contador de la home,
// el desalojo, el tope de espacio) y el drenado la intentaría subir.
//
// Mismos tres estados que el resto del fichero. `setItem` lanza con la cuota llena o en Safari
// privado: eso es FALLO, y quien llama deja la firma en la cola.
const PREFIJO_FIRMA_RECHAZADA = 'yaqu_firma_rechazada_';

function teclasDelNavegador() {
  try {
    return typeof localStorage !== 'undefined' && localStorage ? localStorage : null;
  } catch (_e) {
    return null;
  }
}

/** `{ clave, tipo, documentoId, codigo, rechazadaEn }`. GUARDADO sólo si quedó escrita y se relee. */
async function guardarRechazoDeFirma(rechazo) {
  const teclas = teclasDelNavegador();
  if (!teclas) return { estado: NO_DISPONIBLE, motivo: 'este navegador no ofrece localStorage' };
  if (!rechazo || !rechazo.clave) return { estado: FALLO, motivo: 'constancia sin clave' };
  try {
    const valor = JSON.stringify(rechazo);
    teclas.setItem(PREFIJO_FIRMA_RECHAZADA + rechazo.clave, valor);
    if (teclas.getItem(PREFIJO_FIRMA_RECHAZADA + rechazo.clave) !== valor) {
      return { estado: FALLO, motivo: 'la constancia no se relee igual que se escribió' };
    }
    return { estado: GUARDADO };
  } catch (e) {
    return { estado: FALLO, motivo: String((e && e.message) || e) };
  }
}

/** Las constancias de rechazo que hay en este móvil. */
async function leerRechazosDeFirma() {
  const teclas = teclasDelNavegador();
  if (!teclas) return { estado: NO_DISPONIBLE, motivo: 'este navegador no ofrece localStorage', rechazos: [] };
  try {
    const rechazos = [];
    for (let i = 0; i < teclas.length; i += 1) {
      const k = teclas.key(i);
      if (typeof k !== 'string' || !k.startsWith(PREFIJO_FIRMA_RECHAZADA)) continue;
      try { rechazos.push(JSON.parse(teclas.getItem(k))); } catch (_e) { /* ilegible: no se afirma nada */ }
    }
    return { estado: GUARDADO, rechazos };
  } catch (e) {
    return { estado: FALLO, motivo: String((e && e.message) || e), rechazos: [] };
  }
}

/** Borra la constancia de UNA firma: se llama cuando esa firma sube con éxito. */
async function olvidarRechazoDeFirma(clave) {
  const teclas = teclasDelNavegador();
  if (!teclas) return { estado: NO_DISPONIBLE, motivo: 'este navegador no ofrece localStorage' };
  try {
    teclas.removeItem(PREFIJO_FIRMA_RECHAZADA + clave);
    return { estado: GUARDADO };
  } catch (e) {
    return { estado: FALLO, motivo: String((e && e.message) || e) };
  }
}

/** Guarda un albarán precargado. QUÉ se precarga y cuándo es de SCRUM-357 fase 2. */
function guardarAlbaranPrecargado(albaran) {
  return conPlazo(conElAlmacen((bd) => escribirConfirmando(bd, ALBARANES_PRECARGADOS, albaran)));
}

/** Los albaranes precargados que hay hoy en el móvil. */
function leerAlbaranesPrecargados() {
  return conPlazo(conElAlmacen(async (bd) => {
    const r = await leerTodo(bd, ALBARANES_PRECARGADOS);
    return { estado: r.estado, motivo: r.motivo, albaranes: r.datos || [] };
  }));
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-307 (T3) · LA COPIA DE LOS PARTES QUE YA SE ABRIERON EN ESTE MÓVIL
//
// Un parte abierto por la mañana no se podía volver a abrir en el sótano. Se guarda lo que el servidor
// mandó, y sin cobertura se enseña eso, diciendo que es una copia y de cuándo.
//
// 🔴 EN SU PROPIA BASE. Un almacén nuevo dentro de `yaqu` obligaría a subir su versión, y una pestaña
// abierta con el JS de antes se quedaría sin la cola de firmas (medido en SCRUM-890). Por lo mismo nace
// ya con `parosPendientes`, que es del paso siguiente (parar el tiempo sin cobertura): añadirlo después
// sería subir ésta.
//
// 🔴 CADA COPIA ES DE UNA CUENTA: negocio, persona y rol. Cerrar sesión lo borra todo, pero una sesión
// caducada no pasa por ahí. Solo se lee lo de la cuenta que está dentro, y al guardar o leer se borra lo
// que haya de otra.
//
// 🔴 LISTA CERRADA DE LO QUE SE GUARDA. Lo que no esté aquí no llega al móvil aunque el servidor lo
// mande: ni importes, ni datos de oficina, ni teléfonos, ni los trazos de las firmas, ni las fotos.
// ═══════════════════════════════════════════════════════════════════════════════════════════
const NOMBRE_BD_PARTES = 'yaqu-partes';
const VERSION_BD_PARTES = 1;
const COPIAS_DE_PARTES = 'copias';
const PAROS_PENDIENTES = 'parosPendientes';
const TRAMOS_PARTES = {
  0: (bd) => {
    bd.createObjectStore(COPIAS_DE_PARTES, { keyPath: 'clave' });
    bd.createObjectStore(PAROS_PENDIENTES, { keyPath: 'clave' });
  },
};
/** Una semana de trabajo, y como mucho veinte: los últimos abiertos. */
const COPIA_CADUCA_MS = 7 * 24 * 60 * 60 * 1000;
const COPIAS_COMO_MUCHO = 20;

const CAMPOS_DE_LA_COPIA = [
  'id', 'jobId', 'clienteNombre', 'numero', 'fecha', 'obra', 'referencia', 'entrada', 'salida',
  'desplazamientos', 'kilometros', 'tecnicos', 'tipo', 'notas', 'estado', 'firmoElCliente', 'firmoElTecnico',
  'firmadoPorNombre', 'firmadoTecnicoNombre', 'puedeEditarContenido', 'queHayQueHacer', 'queHayQueHacerPropio', 'checklist',
  'visitaN', 'visitaM', 'tiempo', 'huella',
];
/** Lo que un guardado puede cambiar. Su respuesta no trae todo lo demás: el nombre del cliente llega vacío. */
const CAMPOS_QUE_SE_GUARDAN = [
  'obra', 'referencia', 'entrada', 'salida', 'desplazamientos', 'kilometros', 'tecnicos', 'tipo', 'notas', 'lineas',
  'queHayQueHacerPropio', 'checklist', 'tiempo', 'huella',
];
const CAMPOS_DE_UNA_LINEA = ['id', 'bloque', 'unds', 'descripcion', 'datosNoRespaldados'];

function soloCampos(de, campos) {
  const sale = {};
  for (const c of campos) if (de && de[c] !== undefined) sale[c] = de[c];
  return sale;
}

/** Lo que del parte cabe en la copia. Solo trae las claves que `parte` tenga. */
function loQueCabeEnLaCopia(parte) {
  const sale = soloCampos(parte, CAMPOS_DE_LA_COPIA);
  if (parte && Array.isArray(parte.lineas)) sale.lineas = parte.lineas.map((l) => soloCampos(l, CAMPOS_DE_UNA_LINEA));
  // Copia de verdad, también por dentro: lo que se guarda no puede cambiar porque alguien toque el original.
  return JSON.parse(JSON.stringify(sale));
}

/** Quién está dentro ahora mismo. `null` si aún no se sabe: entonces ni se guarda ni se lee nada. */
function cuentaDeEsteMovil() {
  const negocio = window.appMerchantId;
  if (negocio === undefined || negocio === null) return null;
  return [negocio, window.appTeamMemberId ?? 'titular', window.appUserRole || ''].join(':');
}

/** Cerrar sesión borra las copias. Una respuesta que llegue después no puede volver a escribirlas. */
let copiasCerradas = false;
/** De una en una y en orden: dos escrituras a la vez podrían dejar la vieja encima de la nueva. */
let colaDeCopias = Promise.resolve();

/** Por aquí pasan la firma, «Parar», abrir la ficha y cerrar sesión: con plazo, siempre. */
function conLaBaseDePartes(hacer, plazo) {
  return conPlazo(conElAlmacen(hacer, () => abrirAlmacen(NOMBRE_BD_PARTES, VERSION_BD_PARTES, TRAMOS_PARTES)), plazo);
}

/**
 * Lee las copias, deja que `cambiar(mias, cuenta)` diga qué se escribe y borra lo que sobra: lo de otra
 * cuenta, lo caducado y lo que pase del tope. Todo en UNA transacción. Devuelve las que quedan, de la
 * más reciente a la más antigua.
 */
function tocarCopias(cambiar) {
  const turno = colaDeCopias.then(async () => {
    const cuenta = cuentaDeEsteMovil();
    if (cuenta === null) return { estado: NO_DISPONIBLE, motivo: 'sin_cuenta', copias: [] };
    const r = await conLaBaseDePartes((bd) => new Promise((resolve) => {
      if (copiasCerradas || cuentaDeEsteMovil() !== cuenta) {
        resolve({ estado: NO_DISPONIBLE, motivo: 'sesion_cerrada', copias: [] });
        return;
      }
      const tx = bd.transaction(COPIAS_DE_PARTES, 'readwrite');
      const almacen = tx.objectStore(COPIAS_DE_PARTES);
      let quedan = [];
      almacen.getAll().onsuccess = (ev) => {
        const ahora = Date.now();
        const mias = new Map();
        for (const c of ev.target.result || []) {
          if (c.cuenta === cuenta && Math.abs(ahora - c.guardadaEn) < COPIA_CADUCA_MS) mias.set(c.clave, c);
          else almacen.delete(c.clave);
        }
        const escribir = cambiar(mias, cuenta);
        if (escribir) { mias.set(escribir.clave, escribir); almacen.put(escribir); }
        quedan = [...mias.values()].sort((a, b) => b.guardadaEn - a.guardadaEn);
        for (const sobra of quedan.splice(COPIAS_COMO_MUCHO)) almacen.delete(sobra.clave);
      };
      tx.oncomplete = () => resolve({ estado: GUARDADO, copias: quedan });
      const sinConfirmar = () => resolve({ estado: FALLO, motivo: String((tx.error && tx.error.message) || 'transacción abortada'), copias: [] });
      tx.onabort = sinConfirmar;
      tx.onerror = sinConfirmar;
    }));
    return { copias: [], ...r };
  });
  colaDeCopias = turno.catch(() => {});
  return turno;
}

const claveDeCopia = (cuenta, parteId) => `${cuenta}:${parteId}`;

/** Guarda lo que el SERVIDOR acaba de mandar de un parte. */
function guardarCopiaDeParte(parte) {
  if (!parte || parte.id === undefined || parte.id === null || !Array.isArray(parte.lineas)) {
    return Promise.resolve({ estado: FALLO, motivo: 'parte_incompleto' });
  }
  const copia = loQueCabeEnLaCopia(parte); // AHORA: después la pantalla lo seguirá tocando
  return tocarCopias((_mias, cuenta) => ({
    clave: claveDeCopia(cuenta, parte.id), cuenta, guardadaEn: Date.now(), parte: copia,
  }));
}

/**
 * Tras un guardado que ha entrado: la copia pasa a lo que contesta el servidor, pero SOLO si partía de lo
 * mismo (`huellaDeAntes`). Si no, alguien más ha tocado el parte y la copia se queda como estaba, con su
 * huella: firmar sobre ella acabará en el rechazo de T2, no en una firma de lo que no se vio.
 */
function apuntarEnLaCopia(parteId, respuesta) {
  const cambios = soloCampos(loQueCabeEnLaCopia(respuesta), CAMPOS_QUE_SE_GUARDAN);
  return tocarCopias((mias, cuenta) => {
    const copia = mias.get(claveDeCopia(cuenta, parteId));
    if (!copia) return null;
    if (respuesta.huella !== undefined && respuesta.huellaDeAntes !== copia.parte.huella) return null;
    return { ...copia, guardadaEn: Date.now(), parte: { ...copia.parte, ...cambios } };
  });
}

/** La copia de un parte de ESTA cuenta, o `null`. Con `estado`: «no hay» y «no pude mirar» no son lo mismo. */
async function leerCopiaDeParte(parteId) {
  const r = await leerCopiasDePartes();
  return { estado: r.estado, motivo: r.motivo, copia: r.copias.find((c) => String(c.parte.id) === String(parteId)) || null };
}

/** Las copias de esta cuenta, de la más reciente a la más antigua. */
function leerCopiasDePartes() {
  return tocarCopias(() => null);
}

// ── SCRUM-307 (T4) · LOS «PARAR» QUE AÚN NO HAN SUBIDO ──────────────────────────────────────────────
// Uno por parte y cuenta: `{ clave, cuenta, parteId, tramoId, pulsadoEn, fin?, rechazado? }`. Solo números
// y horas, ningún dato del cliente. No caducan y NO se borran al entrar otra cuenta: es tiempo trabajado que
// solo está aquí. Cada uno lo sube quien lo paró; cerrar sesión sí los borra, y se pregunta antes.

function tocarParos(hacer) {
  return conLaBaseDePartes((bd) => new Promise((resolve) => {
    if (copiasCerradas) { resolve({ estado: NO_DISPONIBLE, motivo: 'sesion_cerrada' }); return; }
    const tx = bd.transaction(PAROS_PENDIENTES, 'readwrite');
    let sale;
    hacer(tx.objectStore(PAROS_PENDIENTES), (v) => { sale = v; });
    tx.oncomplete = () => resolve({ estado: GUARDADO, sale });
    tx.onabort = () => resolve({ estado: FALLO, motivo: 'transacción abortada' });
    tx.onerror = () => resolve({ estado: FALLO, motivo: 'error en la transacción' });
  }));
}

/** GUARDADO solo cuando el navegador confirma que está escrito. */
async function guardarParoPendiente(paro) {
  const cuenta = cuentaDeEsteMovil();
  if (cuenta === null) return { estado: NO_DISPONIBLE, motivo: 'sin_cuenta' };
  const entero = { ...paro, cuenta, clave: claveDeCopia(cuenta, paro.parteId) };
  const r = await tocarParos((almacen) => { almacen.put(entero); });
  return { estado: r.estado, motivo: r.motivo, paro: entero };
}

/** Todos los que hay, con `mio`: los de otra cuenta no se suben ni se enseñan, pero cuentan. */
async function leerParosPendientes() {
  const cuenta = cuentaDeEsteMovil();
  const r = await tocarParos((almacen, dar) => { const todos = almacen.getAll(); todos.onsuccess = () => dar(todos.result); });
  return { estado: r.estado, motivo: r.motivo, paros: (r.sale || []).map((p) => ({ ...p, mio: p.cuenta === cuenta })) };
}

function quitarParoPendiente(clave) {
  return tocarParos((almacen) => { almacen.delete(clave); });
}

/** El servidor dice que este parte ya no existe, o ya no es de quien pregunta: la copia tampoco se queda. */
function olvidarCopiaDeParte(parteId) {
  const turno = colaDeCopias.then(() => {
    const cuenta = cuentaDeEsteMovil();
    if (cuenta === null) return { estado: NO_DISPONIBLE };
    return conLaBaseDePartes((bd) => new Promise((resolve) => {
      const tx = bd.transaction(COPIAS_DE_PARTES, 'readwrite');
      tx.objectStore(COPIAS_DE_PARTES).delete(claveDeCopia(cuenta, parteId));
      tx.oncomplete = () => resolve({ estado: GUARDADO });
      tx.onabort = () => resolve({ estado: FALLO, motivo: 'transacción abortada' });
    }));
  });
  colaDeCopias = turno.catch(() => {});
  return turno;
}

/**
 * 🔴 EL PURGADO DEL LOGOUT — art. 32 RGPD, y va desde el primer día.
 *
 * No se añade almacenamiento hoy y se purga en otro ticket: entre las dos cosas hay una ventana en
 * la que nombres, teléfonos, direcciones e importes de los clientes de un profesional se quedan en
 * un móvil que se pierde, se vende o se comparte en la furgoneta DESPUÉS de cerrar sesión.
 *
 * ⚠️ El desalojo automático del navegador NO es un mecanismo de borrado alegable: no está bajo
 * nuestro control, no tiene plazo y no deja constancia.
 *
 * SE BORRA LO NUESTRO POR SU NOMBRE, no «todo»:
 *   · las claves de `localStorage`/`sessionStorage` del registro `CLAVES_LOCALES` (SCRUM-457), no
 *     `localStorage.clear()`;
 *   · los almacenes de las dos bases (`yaqu` y `yaqu-partes`) con `clear()`, uno a uno — no `deleteDatabase`, que se lleva por delante
 *     cualquier almacén que otro ticket añada a esta misma base sin enterarse;
 *   · las cachés con el prefijo `yaqu-`, no `caches.keys()` entero.
 *
 * Purgar dos veces seguidas no revienta: `clear()` sobre un almacén vacío es válido, y una caché
 * que ya no está simplemente no se borra.
 */
/**
 * SCRUM-457 · Vacía UN almacén de teclas del navegador, por nombre y solo lo nuestro.
 *
 * Se recorre lo que HAY guardado y se borra lo que casa con un patrón de purga. Al revés —recorrer
 * los patrones y borrar— no valdría: `pf_quote_draft_<merchantId>` no es una clave, es una familia,
 * y el móvil de la furgoneta tiene una por cada compañero que haya entrado.
 *
 * Las claves que NO son nuestras se quedan. No sabemos de quién son y borrar por si acaso es lo que
 * este ticket prohíbe; la que sea nuestra y no esté en el registro la caza el guard, en rojo, con
 * su fichero y su línea — no en silencio aquí.
 *
 * @returns {{borradas: string[], motivo?: string}}
 */
function purgarClavesDe(nombreAlmacen, almacen) {
  const borradas = [];
  if (!almacen) return { borradas };
  try {
    const patrones = CLAVES_LOCALES.filter((c) => c.almacen === nombreAlmacen && c.purga);
    // Se listan las claves ANTES de borrar: en el navegador, `key(i)` se reindexa al eliminar y un
    // bucle que borre mientras recorre se salta la mitad. Es el defecto clásico de este API.
    const claves = [];
    for (let i = 0; i < (almacen.length || 0); i++) {
      const k = almacen.key(i);
      if (typeof k === 'string') claves.push(k);
    }
    for (const k of claves) {
      if (patrones.some((p) => p.patron.test(k))) { almacen.removeItem(k); borradas.push(k); }
    }
  } catch (e) {
    return { borradas, motivo: String((e && e.message) || e) };
  }
  return { borradas };
}

async function purgarDatosLocales() {
  const resultado = { estado: GUARDADO, almacenes: [], partes: [], caches: [], claves: [], motivo: undefined };

  copiasCerradas = true;
  // SCRUM-457 · Las teclas del navegador van PRIMERO, y son síncronas: no pueden quedarse a medias
  // porque IndexedDB no esté disponible. Que Safari en privado no dé almacén no puede ser el motivo
  // por el que el borrador de un cliente se quede en el móvil.
  for (const [nombre, almacen] of [
    ['localStorage', typeof localStorage !== 'undefined' ? localStorage : null],
    ['sessionStorage', typeof sessionStorage !== 'undefined' ? sessionStorage : null],
  ]) {
    const r = purgarClavesDe(nombre, almacen);
    resultado.claves.push(...r.borradas);
    if (r.motivo) { resultado.estado = FALLO; resultado.motivo = resultado.motivo || r.motivo; }
  }

  const vaciar = (losDeAqui) => (bd) => new Promise((resolve) => {
    const nombres = losDeAqui.filter(
      (n) => bd.objectStoreNames.contains(n),
    );
    if (!nombres.length) { resolve({ estado: GUARDADO, vaciados: [] }); return; }
    let tx;
    try {
      tx = bd.transaction(nombres, 'readwrite');
    } catch (e) {
      resolve({ estado: FALLO, motivo: String((e && e.message) || e), vaciados: [] });
      return;
    }
    for (const n of nombres) tx.objectStore(n).clear();
    // Igual que al escribir: vaciado CONFIRMADO, no vaciado lanzado. Decir que se purgó sin que
    // la transacción confirme es el mismo defecto con las consecuencias del RGPD.
    tx.oncomplete = () => resolve({ estado: GUARDADO, vaciados: nombres });
    tx.onabort = () => resolve({ estado: FALLO, motivo: 'transacción abortada', vaciados: [] });
    tx.onerror = () => resolve({ estado: FALLO, motivo: 'error en la transacción', vaciados: [] });
  });
  // SCRUM-307 (T5) · la cola de firmas se vacía SIN plazo: cerrar sesión no sigue hasta que consta.
  const enAlmacen = await conElAlmacen(vaciar([ALBARANES_PRECARGADOS, FIRMAS_PENDIENTES]));
  // SCRUM-307 · y las copias de los partes. La puerta se cerró arriba: lo que ya estuviera escribiéndose
  // acaba antes de este vaciado, y lo que llegue después no entra.
  const enPartes = await conLaBaseDePartes(vaciar([COPIAS_DE_PARTES, PAROS_PENDIENTES]), PLAZO_RED_MS);

  resultado.almacenes = enAlmacen.vaciados || [];
  resultado.partes = enPartes.vaciados || [];
  // SCRUM-457 · un FALLO ya anotado NO se pisa con un NO_DISPONIBLE. Son cosas distintas y la peor
  // manda: «este navegador no da IndexedDB» es una limitación conocida; «había un almacén y algo
  // que debía borrarse no se borró» es un dato que sigue en el móvil. Colapsarlos daría un recuento
  // tranquilo y falso, que es justo lo que separó los tres estados en SCRUM-455.
  for (const r of [enAlmacen, enPartes]) {
    if (r.estado === GUARDADO || resultado.estado === FALLO || (resultado.estado !== GUARDADO && r.estado !== FALLO)) continue;
    resultado.estado = r.estado;
    resultado.motivo = r.motivo;
  }

  // La Cache API va aparte: puede estar disponible aunque IndexedDB no lo esté, así que su
  // purgado NO puede depender de que el almacén se haya abierto.
  try {
    if (typeof caches !== 'undefined' && caches && typeof caches.keys === 'function') {
      const nombres = await caches.keys();
      const nuestras = nombres.filter((n) => String(n).startsWith(PREFIJO_CACHES));
      for (const n of nuestras) await caches.delete(n);
      resultado.caches = nuestras;
    }
  } catch (e) {
    resultado.estado = FALLO;
    resultado.motivo = resultado.motivo || String((e && e.message) || e);
  }

  return resultado;
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-460 (H1 · fase 3) · BAJAR EL PAQUETE Y GUARDARLO
//
// 🔴 LOS NÚMEROS DE PRODUCCIÓN, MEDIDOS POR EL FUNDADOR EL 10-AGO-2026, CAMBIAN QUÉ ES EL CASO
// NORMAL: 42 trabajos · 35 no cerrados · **0 agendados hoy o mañana** · 26 sin agendar en absoluto
// (62 %) · **1 tocado en los últimos 7 días**. Con esos datos la precarga bajaría **como mucho un
// albarán en toda la producción**.
//
// **La unión vacía deja de ser el caso raro: es el que va a ocurrir casi siempre.** Por eso esto
// distingue TRES cosas y no dos, y por eso el suelo no es una formalidad de cierre:
//
//   · `NADA_QUE_PRECARGAR` — no había nada. Es cierto, y hay que decirlo.
//   · `NO_SE_PUDO`        — no supe mirar. Es un fallo, y hay que decirlo DISTINTO.
//   · `PRECARGADO`        — precargué N, y **N se puede ver**.
//
// Un profesional que abre la app, ve que «está preparado» y baja al sótano con cero albaranes
// precargados es exactamente la víctima de H1. Los tres primeros valores no se colapsan nunca.
// ═══════════════════════════════════════════════════════════════════════════════════════════

const PRECARGADO = 'PRECARGADO';
const NADA_QUE_PRECARGAR = 'NADA_QUE_PRECARGAR';
const NO_SE_PUDO = 'NO_SE_PUDO';

/**
 * Baja el paquete y lo guarda. **Nunca lanza**: quien la llama no puede quedarse a medias.
 *
 * ⚠️ RESPETA LOS TRES RESULTADOS DEL ALMACÉN (SCRUM-455): un albarán solo cuenta como guardado si
 * su transacción CONFIRMÓ. `NO_DISPONIBLE` (este navegador no da IndexedDB) y `FALLO` (lo hay y
 * esta escritura no confirmó) **no se colapsan**: el primero no se arregla reintentando y el
 * segundo sí.
 *
 * SCRUM-2188 · `falla: 'servidor'` acompaña a `NO_SE_PUDO` solo cuando quien ha fallado es YaQu. Sin red, y cuando lo
 * que falla es guardar en el móvil, no va: el aviso de esos dos casos es otro.
 *
 * @returns {Promise<{estado: string, n: number, motivo?: string, falla?: 'servidor'}>}
 */
async function precargarAlbaranes() {
  let paquete;
  try {
    paquete = await apiRequest('/admin/precarga');
  } catch (e) {
    // Sin red no se puede precargar, y eso NO es «no había nada»: es que no se supo mirar.
    const deYaqu = typeof window.fallaDeYaqu === 'function' && window.fallaDeYaqu(e);
    const motivo = (e && e.message) || 'no se pudo pedir el paquete';
    return deYaqu ? { estado: NO_SE_PUDO, n: 0, falla: 'servidor', motivo } : { estado: NO_SE_PUDO, n: 0, motivo };
  }

  // El productor ya distingue «no se pudo» de «no había nada» (SCRUM-458). No se reinterpreta aquí:
  // colapsarlo en el cliente destruiría la distinción que el servidor se molestó en hacer.
  if (!paquete || paquete.estado !== 'LISTA') {
    return { estado: NO_SE_PUDO, n: 0, falla: 'servidor', motivo: (paquete && paquete.motivo) || 'el servidor no pudo construir el paquete' };
  }

  const albaranes = Array.isArray(paquete.albaranes) ? paquete.albaranes : [];
  if (!albaranes.length) return { estado: NADA_QUE_PRECARGAR, n: 0 };

  let guardados = 0;
  let motivo;
  for (const a of albaranes) {
    const r = await guardarAlbaranPrecargado(a);
    if (r && r.estado === GUARDADO) guardados++;
    else if (!motivo) motivo = (r && (r.motivo || r.estado)) || 'la escritura no confirmó';
  }

  // 🔴 GUARDAR A MEDIAS ES «NO SE PUDO», no «precargué algunos». El profesional que lea «precargado»
  // y le falte justo el albarán que iba a firmar está peor que si no le hubiéramos dicho nada.
  if (guardados < albaranes.length) {
    return { estado: NO_SE_PUDO, n: guardados, motivo: motivo || 'no se guardaron todos' };
  }
  return { estado: PRECARGADO, n: guardados };
}

/**
 * Un albarán precargado por su `id`, o `null` si no está.
 *
 * ⚠️ Devuelve `{estado, albaran}` y no solo el albarán: «no está precargado» y «no se pudo mirar el
 * almacén» son cosas distintas, y quien pinte el aviso tiene que poder distinguirlas. Colapsarlas
 * en `null` es cómo se acaba diciendo «no está disponible» cuando en realidad sí lo estaba.
 */
async function leerAlbaranPrecargado(id) {
  const r = await leerAlbaranesPrecargados();
  if (r.estado !== GUARDADO) return { estado: r.estado, motivo: r.motivo, albaran: null };
  const albaran = (r.albaranes || []).find((a) => String(a.id) === String(id)) || null;
  return { estado: GUARDADO, albaran };
}

// Frontend vanilla, sin bundler: se publica en `window` como el resto del dashboard.
window.GUARDADO = GUARDADO;
window.NO_DISPONIBLE = NO_DISPONIBLE;
window.FALLO = FALLO;
window.ALBARANES_PRECARGADOS = ALBARANES_PRECARGADOS;
window.FIRMAS_PENDIENTES = FIRMAS_PENDIENTES;
window.NOMBRE_BD = NOMBRE_BD;
window.VERSION_BD = VERSION_BD;
window.TRAMOS = TRAMOS;
window.tramosQueFaltan = tramosQueFaltan;
window.abrirAlmacen = abrirAlmacen;
window.guardarFirmaPendiente = guardarFirmaPendiente;
window.leerFirmasPendientes = leerFirmasPendientes;
window.quitarFirmaPendiente = quitarFirmaPendiente;   // SCRUM-358 (H3 fase 2)
window.guardarRechazoDeFirma = guardarRechazoDeFirma;   // SCRUM-890
window.leerRechazosDeFirma = leerRechazosDeFirma;
window.olvidarRechazoDeFirma = olvidarRechazoDeFirma;
window.guardarAlbaranPrecargado = guardarAlbaranPrecargado;
window.leerAlbaranesPrecargados = leerAlbaranesPrecargados;
// SCRUM-307 (T3) · las copias de los partes
window.cuentaDeEsteMovil = cuentaDeEsteMovil; // SCRUM-2198r
window.sesionCerradaEnEsteMovil = () => copiasCerradas; // SCRUM-2198r · un reintento a medias no puede volver a escribir
window.guardarCopiaDeParte = guardarCopiaDeParte;
window.apuntarEnLaCopia = apuntarEnLaCopia;
window.leerCopiaDeParte = leerCopiaDeParte;
window.leerCopiasDePartes = leerCopiasDePartes;
window.olvidarCopiaDeParte = olvidarCopiaDeParte;
window.guardarParoPendiente = guardarParoPendiente;   // SCRUM-307 (T4)
window.leerParosPendientes = leerParosPendientes;
window.quitarParoPendiente = quitarParoPendiente;
window.purgarDatosLocales = purgarDatosLocales;
// SCRUM-457 · el registro se publica para que el guard mida LA MISMA lista que usa el purgado. Dos
// copias son dos cosas que se separan, y la que se separa siempre es la que nadie ejecuta.
window.CLAVES_LOCALES = CLAVES_LOCALES;
// SCRUM-460 (H1 fase 3)
window.PRECARGADO = PRECARGADO;
window.NADA_QUE_PRECARGAR = NADA_QUE_PRECARGAR;
window.NO_SE_PUDO = NO_SE_PUDO;
window.precargarAlbaranes = precargarAlbaranes;
window.leerAlbaranPrecargado = leerAlbaranPrecargado;
