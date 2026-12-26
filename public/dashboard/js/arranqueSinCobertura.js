// public/dashboard/js/arranqueSinCobertura.js — SCRUM-918 · ARRANCAR SIN RED NO ES «SESIÓN CADUCADA».
//
// Medido en staging el 17-sep-2026 (Sesión 0 y Sesión 2, corte real): sin red, RECARGAR o REABRIR la
// app acababa en la pantalla de error de Chrome. `app.js` mandaba a /login.html ante CUALQUIER fallo
// de GET /admin/me —también «sin red»— y /login.html no está en el service worker. Con eso, un albarán
// ya descargado para firmar en el sótano no se podía ni abrir.
//
// DECIDIDO (SCRUM-918): sin red la app abre con lo que tiene en local y avisa. Solo manda al login una
// RESPUESTA del servidor: si el servidor contesta, /login.html también carga.
//
// SCRUM-2176 · Y «EL SERVIDOR NO RESPONDE» TAMPOCO ES NINGUNA DE LAS DOS. Durante un despliegue llegan
// 502 o nadie contesta: ni la sesión ha caducado ni el móvil está sin red. Se avisa con su propio texto
// y se vuelve a preguntar solo, unas pocas veces.
//
// Aquí solo viven las DECISIONES y la copia local de la sesión, sin DOM: se ejecutan en `npm test`.

/** La copia de la última respuesta buena de /admin/me. Registrada en `CLAVES_LOCALES` y se PURGA. */
var CLAVE_SESION_SIN_COBERTURA = 'yaqu_sesion_sin_cobertura';

/**
 * Lo lee el profesional arriba de la app cuando ha arrancado sin red. Aprobado por el orquestador por
 * delegación del fundador (SCRUM-918 comentario 15792), sin cambios. Ficha:
 * docs/microcopy/2026-09-17-SCRUM-918-aviso-sin-cobertura.md.
 */
var AVISO_SIN_COBERTURA = 'Sin cobertura. Ves lo que ya tenías en el móvil; lo demás se cargará cuando vuelva la conexión.';

/**
 * SCRUM-2176 · los dos avisos de «el servidor no responde»: mientras se reintenta y al agotarse los
 * intentos (este segundo, con el botón «Reintentar»). Aprobados por el orquestador por delegación del
 * fundador. Ficha: docs/microcopy/2026-12-23-SCRUM-2176-yaqu-no-responde.md.
 */
var AVISO_REINTENTANDO = 'YaQu no responde ahora mismo. Lo estamos intentando otra vez.';
var AVISO_NO_RESPONDE = 'YaQu no responde ahora mismo. Vuelve a intentarlo en un minuto.';

/**
 * Lo que se espera ANTES de cada reintento. Si cada uno falla al momento caen a los 2, 4, 8 y 15 s. Se
 * cuenta desde que acaba el anterior, no desde el principio: contra un servidor que no contesta cada
 * intento dura el plazo de `api.js`, y los que se pasaran de hora saldrían pegados unos a otros.
 */
var ESPERAS_DE_REINTENTO_MS = [2000, 2000, 4000, 7000];

/** Las respuestas del intermediario cuando el servidor no está. Un 500 NO: ahí sí ha contestado YaQu. */
var SERVIDOR_NO_DISPONIBLE = [502, 503, 504];

/** Una copia sirve si es un objeto con negocio. Lo demás es basura o una versión que no conocemos. */
function copiaDeSesionValida(copia) {
  return copia && typeof copia === 'object' && copia.merchantId != null ? copia : null;
}

/**
 * Qué hacer cuando GET /admin/me ha fallado.
 *
 *   · fallo SIN RED (`error.sinRed === true`, lo marca `_pedir` en api.js) → `sin-cobertura`, con la
 *     copia local si la hay (`me` null si no: se avisa igual, pero no hay con qué pintar la app);
 *   · 502, 503 o 504 → `servidor-no-responde`, con la misma copia (SCRUM-2176): de la sesión no dicen nada;
 *   · cualquier otra RESPUESTA (401, 403, 404, 429, 500…) → `login`, como siempre.
 *
 * @returns {{destino: 'login'} | {destino: 'sin-cobertura'|'servidor-no-responde', me: object|null}}
 */
function decidirArranque(error, copiaGuardada) {
  if (error && SERVIDOR_NO_DISPONIBLE.indexOf(error.status) !== -1) {
    return { destino: 'servidor-no-responde', me: copiaDeSesionValida(copiaGuardada) };
  }
  if (!error || error.sinRed !== true) return { destino: 'login' };
  return { destino: 'sin-cobertura', me: copiaDeSesionValida(copiaGuardada) };
}

/**
 * ¿El fallo es del MÓVIL? Solo si no hubo respuesta Y el navegador dice que no tiene red. `onLine` a
 * `false` es fiable; a `true` no promete internet, pero entonces no se puede afirmar «sin cobertura».
 */
function esFaltaDeCobertura(error, enLinea) {
  return !!error && error.sinRed === true && enLinea === false;
}

/**
 * SCRUM-2188 · ¿ha fallado YaQu, y no el móvil? Solo elige QUÉ AVISO se lee: no decide si algo se ha enviado, que lo
 * dice siempre una respuesta del servidor (SCRUM-356). `null` = ha contestado, pero algo que no se pudo leer.
 */
function fallaDeYaqu(error) {
  return !esFaltaDeCobertura(error, navigator.onLine);
}

/**
 * SCRUM-2176 · volver a preguntar hasta que el servidor conteste, UNA petición detrás de otra.
 *
 * Sin DOM ni red propios: todo llega de fuera. `pedir` es siempre el mismo GET.
 *   · `esperar(ms)` → `true` si la ha cortado un gesto (vuelve la red o «Reintentar»), `false` si venció;
 *     con `null` no vence nunca: solo un gesto. Un gesto empieza la serie otra vez.
 *   · `avisar` recibe 'sin-cobertura', 'reintentando' o 'agotado'.
 * Sin cobertura no se insiste: se espera a la red. Agotados los intentos, se para.
 *
 * @returns lo que devuelva `pedir`, o `null` si el servidor ha mandado al login.
 */
async function insistirHastaQueConteste(errorInicial, { pedir, esperar, avisar, enLinea, irAlLogin }) {
  let error = errorInicial;
  let hechos = 0;
  for (;;) {
    const sinCobertura = esFaltaDeCobertura(error, enLinea());
    const quedan = !sinCobertura && hechos < ESPERAS_DE_REINTENTO_MS.length;
    avisar(sinCobertura ? 'sin-cobertura' : (quedan ? 'reintentando' : 'agotado'));
    if (await esperar(quedan ? ESPERAS_DE_REINTENTO_MS[hechos] : null)) {
      hechos = 0;
      if (!sinCobertura) avisar('reintentando');
    } else {
      hechos += 1;
    }
    try {
      return await pedir();
    } catch (e) {
      if (decidirArranque(e, null).destino === 'login') { irAlLogin(); return null; }
      error = e;
    }
  }
}

/** Guarda la copia. Un almacén lleno o bloqueado no puede tumbar un arranque que ya ha ido bien. */
function guardarCopiaDeSesion(almacen, me) {
  try {
    if (almacen && copiaDeSesionValida(me)) almacen.setItem(CLAVE_SESION_SIN_COBERTURA, JSON.stringify(me));
  } catch (_e) { /* sin almacén no hay copia: sin red se avisará sin app */ }
}

/** Lee la copia; ilegible o ausente es `null`, nunca una sesión inventada. */
function leerCopiaDeSesion(almacen) {
  try {
    if (!almacen) return null;
    const crudo = almacen.getItem(CLAVE_SESION_SIN_COBERTURA);
    return crudo ? copiaDeSesionValida(JSON.parse(crudo)) : null;
  } catch (_e) {
    return null;
  }
}

if (typeof window !== 'undefined') {
  window.CLAVE_SESION_SIN_COBERTURA = CLAVE_SESION_SIN_COBERTURA;
  window.AVISO_SIN_COBERTURA = AVISO_SIN_COBERTURA;
  window.AVISO_REINTENTANDO = AVISO_REINTENTANDO;
  window.AVISO_NO_RESPONDE = AVISO_NO_RESPONDE;
  window.decidirArranque = decidirArranque;
  window.esFaltaDeCobertura = esFaltaDeCobertura;
  window.fallaDeYaqu = fallaDeYaqu;
  window.insistirHastaQueConteste = insistirHastaQueConteste;
  window.guardarCopiaDeSesion = guardarCopiaDeSesion;
  window.leerCopiaDeSesion = leerCopiaDeSesion;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CLAVE_SESION_SIN_COBERTURA, AVISO_SIN_COBERTURA,
    AVISO_REINTENTANDO, AVISO_NO_RESPONDE, ESPERAS_DE_REINTENTO_MS,
    esFaltaDeCobertura, insistirHastaQueConteste,
    copiaDeSesionValida, decidirArranque, guardarCopiaDeSesion, leerCopiaDeSesion,
  };
}
