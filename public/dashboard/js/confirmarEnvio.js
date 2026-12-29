// public/dashboard/js/confirmarEnvio.js — SCRUM-1907b (Hotfix del piloto, SCRUM-1893) · S2
//
// 🔴 NADA SALE HACIA UN CLIENTE SIN QUE QUIEN PULSA VEA A QUIÉN VA.
//
// El fundador, literal (SCRUM-1907): «controlar muy bien que no se mande algo por error a un cliente al
// correo o al wasap». Precedente medido el 2-dic: un cobro de prueba llegó al número del fundador. Hasta
// aquí, ningún botón de envío enseñaba el destinatario antes del POST, y «Cobrar el resto» mandaba un
// WhatsApp sin decirlo.
//
// UNA pieza para TODAS las vías humanas de envío (censo de S5, SCRUM-1907 c.23095): el botón NO envía;
// abre, EN LA PÁGINA y junto a él, la confirmación con el destinatario, y solo «Enviar» deja pasar el
// POST. Es el patrón que ya existía dos veces a mano (`jobDetailView.js`, «Entregar y enviar a firmar»;
// `parteDetailView.js`, «+ Nueva factura»): `.alert.info` + `.alb-confirmar-fila`, sin modal y sin
// título (no hay ninguno firmado).
//
// TEXTOS FIRMADOS por el orquestador con la delegación del fundador (SCRUM-1656, uso nº27), literales:
//   L1  «Vas a enviar {QUÉ} por {CANAL} a {NOMBRE} · {CONTACTO}.»
//   L1b sin contacto: «Vas a enviar {QUÉ} por {CANAL} a {NOMBRE}.»
//   L1c sin nombre: {NOMBRE} = «este cliente»
//   L2  {QUÉ} · L3 {CANAL} · L4 «Enviar» / «Cancelar»
//
// 🔴 FAIL-CLOSED (firmado también): sin nada que enseñar —ni nombre ni contacto—, NO se envía. Tampoco
// con un {QUÉ} o un {CANAL} que no estén en la lista: la pieza no inventa palabras.

const CONFIRMAR_ENVIO_TEXTOS = Object.freeze({
  // L2 · APROBADO por el orquestador, SCRUM-1656 c.23103 (uso nº27)
  que: Object.freeze({
    presupuesto: 'el presupuesto',
    factura: 'la factura',
    recordatorio: 'un recordatorio de pago',
    albaran: 'el albarán',
    albaranAFirmar: 'el albarán para que lo firme',
    cobro: 'la petición de cobro',
    justificante: 'el justificante', // APROBADO por el orquestador, SCRUM-1656 c.24320 (SCRUM-2169)
  }),
  canal: Object.freeze({ whatsapp: 'WhatsApp', correo: 'correo' }), // L3 · APROBADO por el orquestador, SCRUM-1656 c.23103 (uso nº27)
  // SCRUM-1688 · la pregunta del parte. APROBADO por el orquestador, 23-dic-2026 (SCRUM-1656 c.21978)
  parte: Object.freeze({
    pregunta: '¿Enviar este parte a {cliente}?',
    destino: 'Le llegará por WhatsApp al {teléfono}.',
    enviar: 'Sí, enviar',
  }),
  esteCliente: 'este cliente', // L1c · APROBADO por el orquestador, SCRUM-1656 c.23103 (uso nº27)
  enviar: 'Enviar', // L4 · APROBADO por el orquestador, SCRUM-1656 c.23103 (uso nº27)
  cancelar: 'Cancelar', // L4 · APROBADO por el orquestador, SCRUM-1656 c.23103 (uso nº27)
});

// SCRUM-1748 · la otra pregunta de esta pieza: antes de EMITIR un albarán (no manda nada a nadie).
const CONFIRMAR_EMISION_TEXTOS = Object.freeze({
  aviso: 'Al emitir el albarán, los datos del cliente quedan fijos en el documento.', // APROBADO por el orquestador, SCRUM-1656 c.24236
  seguir: 'Emitir albarán', // APROBADO por el orquestador, SCRUM-1656 c.24236
  cancelar: 'Cancelar', // APROBADO por el orquestador, SCRUM-1656 c.24236
});

// SCRUM-2169 · «Cobrar el resto» no solo manda un WhatsApp: CREA la factura. Va delante del destinatario (`antes`).
const COBRO_TEXTOS = Object.freeze({
  resto: 'Esto genera la factura de lo que queda por cobrar. Una factura generada no se puede editar ni borrar.', // APROBADO por el orquestador, SCRUM-1656 c.24320
  siguiente: 'Esto genera la factura del siguiente cobro. Una factura generada no se puede editar ni borrar.', // APROBADO por el orquestador, SCRUM-1656 c.24321
  // SCRUM-2169b · las mismas dos, con el importe de la factura que va a salir.
  restoConImporte: 'Esto genera la factura de lo que queda por cobrar, {importe}. Una factura generada no se puede editar ni borrar.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-1656 comentario 25363)
  siguienteConImporte: 'Esto genera la factura del siguiente cobro, de {importe}. Una factura generada no se puede editar ni borrar.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-1656 comentario 25363)
});

/**
 * Qué factura va a crear «Cobrar el resto». El servidor factura SOLO el siguiente tramo: decir «lo
 * que queda por cobrar» es verdad cuando ese tramo es todo lo pendiente. Si no lo es, o la pantalla no puede
 * saberlo (falta un dato, otra moneda), se dice «el siguiente cobro», que es cierto siempre.
 *
 * SCRUM-2169b · y por cuánto. El importe es el de `siguienteCobro`: lo calcula el servidor como la factura, es el mismo que
 * se manda al pulsar, y si ya no es ése no se factura (SCRUM-2202f). Sin él —o si no se sabe la moneda— la frase va sin importe:
 * nunca se pone el de `remaining` ni el de `nextStage`, que pueden ser los de otra factura.
 */
function antesDeCobrar(job) {
  const resta = job && job.remaining;
  const cobro = job && job.siguienteCobro;
  const tramo = cobro ? { amount: cobro.importe, currency: monedaDelCobro(job) } : job && job.nextStage;
  const centimos = (x) => Math.round(Number(x && x.amount) * 100);
  const esTodoLoPendiente = !!resta && !!tramo && resta.currency === tramo.currency && centimos(resta) === centimos(tramo);
  if (cobro && tramo.currency && centimos(tramo) > 0) {
    const conImporte = esTodoLoPendiente ? COBRO_TEXTOS.restoConImporte : COBRO_TEXTOS.siguienteConImporte;
    return conImporte.replace('{importe}', () => fmtMoneyEs(cobro.importe, tramo.currency));
  }
  return esTodoLoPendiente ? COBRO_TEXTOS.resto : COBRO_TEXTOS.siguiente;
}

/** La moneda del trabajo, o `''` si no viene o si sus presupuestos no coinciden: `siguienteCobro` no la trae. */
function monedaDelCobro(job) {
  const vistas = [job.remaining, job.nextStage, job.quote].filter(Boolean).map((x) => x.currency);
  return job.remaining && vistas.every((m) => m && m === vistas[0]) ? vistas[0] : '';
}

function textoLimpio(v) {
  return typeof v === 'string' ? v.trim() : (typeof v === 'number' ? String(v) : '');
}

/**
 * 🔴 EL NÚMERO AL QUE SALE EL WHATSAPP, o `''` si la pantalla NO LO SABE.
 *
 * El servidor escribe al MÓVIL y, si no hay, al fijo (`canalDeWhatsApp`, `src/core/contacto/canalDeWhatsApp.ts`).
 * Enseñar `phone` cuando el cliente tiene móvil sería enseñar un número al que NO va el envío: peor que no
 * enseñar ninguno. Así que solo se devuelve número si el cliente trae el campo `mobile` (lleno o vacío):
 * la ficha del trabajo lo trae; la del presupuesto, a propósito, no (`quoteAdmin.ts`, SCRUM-1166). Sin él,
 * `''` y la frase sale con el nombre (L1b).
 */
function numeroDeWhatsApp(cliente) {
  if (!cliente || typeof cliente !== 'object' || !('mobile' in cliente)) return '';
  return textoLimpio(cliente.mobile) || textoLimpio(cliente.phone);
}

/**
 * La frase de la confirmación, o `null` = NO SE PUEDE CONFIRMAR (y por tanto no se envía).
 * `que` y `canal` son las CLAVES de `CONFIRMAR_ENVIO_TEXTOS`, no textos.
 */
function fraseDeEnvio(datos) {
  const d = datos || {};
  const que = CONFIRMAR_ENVIO_TEXTOS.que[d.que];
  const canal = CONFIRMAR_ENVIO_TEXTOS.canal[d.canal];
  if (!que || !canal) return null;
  const nombre = textoLimpio(d.nombre);
  const contacto = textoLimpio(d.contacto);
  if (!nombre && !contacto) return null;
  const quien = nombre || CONFIRMAR_ENVIO_TEXTOS.esteCliente;
  return contacto
    ? 'Vas a enviar ' + que + ' por ' + canal + ' a ' + quien + ' · ' + contacto + '.'
    : 'Vas a enviar ' + que + ' por ' + canal + ' a ' + quien + '.';
}

/** SCRUM-1688 · la pregunta del parte: `[pregunta, destino]`. `null` sin teléfono: no se envía. */
function preguntaDelParte(datos) {
  const T = CONFIRMAR_ENVIO_TEXTOS;
  const contacto = textoLimpio(datos.contacto);
  if (!contacto) return null;
  const quien = textoLimpio(datos.nombre) || T.esteCliente;
  return [T.parte.pregunta.replace('{cliente}', () => quien), T.parte.destino.replace('{teléfono}', () => contacto)];
}

/**
 * Pide la confirmación JUNTO al botón `junto` y resuelve `true` solo si se pulsa «Enviar».
 *
 *   datos = { que, canal, nombre, contacto, junto, donde?, antes? }
 *   · `donde`: dónde se pinta la caja (detrás de él), si `junto` vive en algo que se cierra al pulsar —el
 *     menú «⋯» (`overflowMenu`) se lleva consigo lo que se le cuelgue—. Por defecto, `junto`.
 *   · `antes`: una frase YA FIRMADA que va delante de la del destinatario (⑦, «Esto emite el albarán…»).
 *
 * Resuelve `false` —y no pinta nada— si no hay frase (fail-closed), si `junto` no está colgado de la
 * página, o si ya hay una confirmación abierta para ese botón (un segundo clic no abre otra).
 */
function confirmarEnvio(datos) {
  const d = datos || {};
  const delParte = d.que === 'parte' && d.canal === 'whatsapp' ? preguntaDelParte(d) : null;
  const frase = delParte ? delParte[1] : fraseDeEnvio(d); // sin teléfono, «parte» no está en L2: `null`
  if (!frase) return Promise.resolve(false);
  return preguntarJuntoA({
    junto: d.junto, donde: d.donde, antes: delParte ? delParte[0] : d.antes, frase: frase, marca: 'data-confirmar-envio',
    alAbrirYCerrar: d.antes ? null : tragarElRepetidoDelEnvio, // con `antes` no es solo un envío (cobrar, entregar): queda como estaba
    seguir: delParte ? CONFIRMAR_ENVIO_TEXTOS.parte.enviar : CONFIRMAR_ENVIO_TEXTOS.enviar, marcaSeguir: 'data-confirmar-envio-enviar', cancelar: CONFIRMAR_ENVIO_TEXTOS.cancelar,
  });
}

/**
 * SCRUM-1748 · Pregunta ANTES de emitir un albarán: resuelve `true` solo si se pulsa «Emitir albarán».
 * Emitir fija los datos del cliente en el documento, y dos sitios lo hacían con un solo toque.
 *   datos = { junto, donde? }, como en `confirmarEnvio`.
 */
function confirmarEmision(datos) {
  const d = datos || {};
  return preguntarJuntoA({
    junto: d.junto, donde: d.donde, frase: CONFIRMAR_EMISION_TEXTOS.aviso, marca: 'data-confirmar-emision',
    seguir: CONFIRMAR_EMISION_TEXTOS.seguir, marcaSeguir: 'data-confirmar-emision-seguir', cancelar: CONFIRMAR_EMISION_TEXTOS.cancelar,
  });
}

// SCRUM-1762an · EL SEGUNDO CLIC DE UN DOBLE CLIC NO HACE NADA, ni al abrir la pregunta de un envío ni al cerrarla. La caja aparece y se
// va moviendo la página, y ese clic caía en lo que quedara debajo: a veces en «Enviar», sin que nadie hubiera leído a quién iba. Con la
// pieza de Productos (SCRUM-1762y2, `productsView.js`): solo se traga lo repetido en el mismo sitio, y ninguna petición cambia.
// El último clic se apunta aquí porque la pregunta puede abrirse después de un `await`, cuando el suyo ya ha pasado.
let ultimoClicDeEnvio = null;
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  // «Reintentar» pulsa el botón de enviar por código: el clic de la persona, el que se repite, es el suyo.
  document.addEventListener('click', function (e) { if (e.isTrusted !== false) ultimoClicDeEnvio = e; }, true);
}
function tragarElRepetidoDelEnvio() {
  if (ultimoClicDeEnvio && typeof tragarClicRepetido === 'function') tragarClicRepetido(ultimoClicDeEnvio)();
}

// SCRUM-1762ao · UN ENVÍO CADA VEZ, TAMBIÉN SI LA PANTALLA SE REPINTA. Apagar el botón no basta: la lista o la ficha se vuelven a pintar con
// la petición en marcha y el botón nacía encendido. Lo que está en marcha se recuerda aquí, por su `clave`.
//   · `ponerEnMarcha(clave)` al enviar. Devuelve `fin(bien)`, que hay que llamar SIEMPRE al contestar y antes de repintar.
//   · `seguirEnMarcha(clave, boton, rotulo)` al pintar. Si está en marcha, el botón nace bloqueado; al acabar mal se suelta, y al acabar bien
//     se queda como está, porque quien envió repinta. Con `alAcabarBien`, además se le avisa (una ventana que ya no vale).
const enviosEnMarcha = new Map(); // clave → lo que se ha pintado mientras tanto
function ponerEnMarcha(clave) {
  const pintados = [];
  enviosEnMarcha.set(clave, pintados);
  return function fin(bien) {
    if (enviosEnMarcha.get(clave) !== pintados) return;
    enviosEnMarcha.delete(clave);
    revisarLuego(); // SCRUM-1762bl
    pintados.forEach(function (acabar) { acabar(bien); });
  };
}
function seguirEnMarcha(clave, boton, rotulo, alAcabarBien) {
  const pintados = enviosEnMarcha.get(clave);
  if (!pintados) return;
  const antes = boton.textContent;
  boton.disabled = true;
  boton.textContent = rotulo;
  pintados.push(function (bien) {
    if (bien) { if (alAcabarBien) alAcabarBien(); return; }
    boton.disabled = false;
    boton.textContent = antes;
  });
}

/**
 * SCRUM-1762az · Y SI FALLA, QUE SE LEA. El aviso se pinta en la pantalla que mandó el envío; si se ha salido de ella, esa caja ya no está en
 * el documento y no lo ve nadie. Entonces el MISMO texto sale en el aviso flotante, como en la lista de Trabajos. Con la caja puesta, nada más.
 */
function avisarSiNoSeVe(caja) {
  if (/\bwarning\b/.test(caja.className) && caja.textContent && caja.isConnected === false) { showToast(caja.textContent, 'warn'); return; } // SCRUM-2202b · el ámbar de «no se sabe»
  if (caja.isConnected === false && caja.textContent) showToast(caja.textContent, 'error');
}

/**
 * SCRUM-1762bf · Y SI LA RESPUESTA LLEGA TARDE, NO MUEVE A NADIE DE DONDE ESTÉ NI PINTA ENCIMA. ¿Sigue en su hueco la ficha que mandó el envío?
 * Vale también si entretanto se ha repintado: se mira de qué es (`data-ficha`), no si es el mismo nodo.
 */
function sigueEnLaFicha(container, page) {
  return [...container.children].some(function (n) { return n.dataset && n.dataset.ficha === page.dataset.ficha; });
}

/** SCRUM-1762bf · la respuesta no llegó y ya no se está en la ficha, que es la que se vuelve a leer sola. */
function avisarQueNoSeSabe() {
  showToast('No hemos podido confirmar si se ha hecho. Comprueba tu conexión y vuelve a mirarlo.', 'warn'); // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-1762 comentario 25321)
}

// SCRUM-1762bl · EL REPINTADO NO CORTA LO QUE SE ESTÁ ESCRIBIENDO. Con el foco en un campo de texto de la pantalla se espera a que salga de él
// (de ese y del siguiente, si pasa a otro) y a que lo suyo se haya guardado. Es UNO: varios seguidos se quedan en el último, y si entretanto la
// pantalla se ha ido o se ha vuelto a pintar, sobra. Los cobros y las facturas no pasan por aquí: repintan siempre al momento.
let repintadoPendiente = null; // { container, hoja, repintar }
let camposGuardando = 0;
let conElDedoPuesto = false; // entre apretar y soltar: repintar ahí se llevaría el botón que se está pulsando

function seEstaEscribiendo(container) {
  const n = document.activeElement;
  if (!n || n.readOnly || typeof container.contains !== 'function' || !container.contains(n)) return false;
  return n.tagName === 'TEXTAREA' || n.tagName === 'SELECT' || n.isContentEditable === true
    || (n.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|file|range|color|image)$/.test(n.type));
}
const hayTextoSinGuardar = (container) => Boolean(container.querySelector && container.querySelector('[data-sin-guardar]'));

function repintarAlSoltar(container, repintar) {
  if (!seEstaEscribiendo(container) && !camposGuardando && !hayTextoSinGuardar(container)) { repintadoPendiente = null; return repintar(); }
  repintadoPendiente = { container, hoja: container.children[0], repintar };
  return undefined;
}
function revisarElPendiente() {
  const p = repintadoPendiente;
  if (!p) return;
  if (p.container.children[0] !== p.hoja) { repintadoPendiente = null; return; }
  // Al salir del campo se puede haber pulsado algo: su pregunta y su envío acaban antes.
  if (conElDedoPuesto || enviosEnMarcha.size || p.container.querySelector('[data-confirmando-envio]')) return;
  repintarAlSoltar(p.container, p.repintar);
}
function revisarLuego() { if (repintadoPendiente) setTimeout(revisarElPendiente, 0); }
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('pointerdown', function () { conElDedoPuesto = true; }, true);
  ['pointerup', 'pointercancel'].forEach(function (e) { document.addEventListener(e, function () { conElDedoPuesto = false; revisarLuego(); }, true); });
  ['focusin', 'focusout', 'change', 'click'].forEach(function (e) { document.addEventListener(e, revisarLuego, true); });
}

/** SCRUM-1762bl · el guardado de un campo al salir de él: hasta que conteste no se repinta, o se vería el valor de antes. La petición es la misma. */
async function guardandoElCampo(peticion) {
  camposGuardando += 1;
  try { return await peticion; } finally { camposGuardando -= 1; revisarLuego(); }
}

/**
 * SCRUM-1762bp · EL GUARDADO DE UN CAMPO HA FALLADO: ¿se queda lo escrito? Sí, si la persona ha seguido (en ese campo, en otro o guardando otro):
 * quitárselo de debajo es perderlo, o guardar un trozo. El campo queda marcado, la ficha no se repinta encima y al volver a salir de él se reintenta.
 */
function seQuedaLoEscrito(container, campo) {
  const sigue = campo.hasAttribute('data-sin-guardar') || camposGuardando > 0 || seEstaEscribiendo(container);
  if (sigue) campo.setAttribute('data-sin-guardar', '');
  return sigue;
}

/** La caja, una sola para las dos preguntas. `false` sin pintar nada si no hay dónde o ya hay una abierta. */
function preguntarJuntoA(d) {
  const antes = textoLimpio(d.antes);
  const junto = d.junto;
  const donde = d.donde || junto;
  if (!junto || !donde || !donde.parentNode) return Promise.resolve(false);
  if (junto.dataset && junto.dataset.confirmandoEnvio === '1') return Promise.resolve(false);
  const doc = junto.ownerDocument || document;

  return new Promise(function (resolve) {
    const caja = doc.createElement('div');
    caja.className = 'alert info';
    caja.setAttribute(d.marca, '');
    caja.setAttribute('role', 'group');
    caja.setAttribute('data-fila-no-navega', ''); // SCRUM-2169 · en la lista de Trabajos, tocar la pregunta no abre el trabajo
    if (antes) {
      const pAntes = doc.createElement('p');
      pAntes.textContent = antes;
      caja.appendChild(pAntes);
    }
    const p = doc.createElement('p');
    p.setAttribute(d.marca + '-frase', '');
    p.textContent = d.frase;
    caja.appendChild(p);
    const fila = doc.createElement('div');
    fila.className = 'alb-confirmar-fila';
    const enviar = doc.createElement('button');
    enviar.type = 'button';
    enviar.className = 'btn-primary';
    enviar.setAttribute(d.marcaSeguir, '');
    enviar.textContent = d.seguir;
    const cancelar = doc.createElement('button');
    cancelar.type = 'button';
    cancelar.className = 'btn-ghost';
    cancelar.setAttribute(d.marca + '-cancelar', '');
    cancelar.textContent = d.cancelar;
    fila.appendChild(enviar);
    fila.appendChild(cancelar);
    caja.appendChild(fila);

    // El botón de origen se esconde mientras se decide: no hay dos caminos a la vez.
    const ocultoAntes = junto.hidden;
    if (junto.dataset) junto.dataset.confirmandoEnvio = '1';
    junto.hidden = true;
    donde.insertAdjacentElement('afterend', caja);
    if (d.alAbrirYCerrar) d.alAbrirYCerrar();

    let decidido = false;
    function cerrar(resultado) {
      if (decidido) return;
      decidido = true;
      if (caja.parentNode) caja.parentNode.removeChild(caja);
      junto.hidden = ocultoAntes;
      if (junto.dataset) delete junto.dataset.confirmandoEnvio;
      if (d.alAbrirYCerrar) d.alAbrirYCerrar();
      resolve(resultado);
    }
    enviar.addEventListener('click', function () { cerrar(true); });
    cancelar.addEventListener('click', function () { cerrar(false); });
    if (typeof cancelar.focus === 'function') cancelar.focus();
  });
}

// SCRUM-2155 · por qué no se puede enviar, ESCRITO y no solo al pasar el ratón (en un móvil no hay ratón).
// Los tres textos, firmados: SCRUM-2155 c.24188 (delegación de SCRUM-1656 c.21978).
const SIN_TELEFONO_TEXTOS = Object.freeze({
  conCorreo: 'El cliente no tiene teléfono de WhatsApp configurado.',
  sinNada: 'El cliente no tiene teléfono ni correo guardados. Sin uno de los dos no se puede enviar desde YaQu.',
  anadir: 'Añadir teléfono',
});

/** El motivo y la salida: «Añadir teléfono» abre la ficha del cliente. Lo pintan las fichas de factura y presupuesto. */
function avisoSinTelefono(cliente) {
  const c = cliente || {};
  const caja = document.createElement('div');
  caja.className = 'detail-falta';
  caja.setAttribute('data-falta-telefono', '');
  const p = document.createElement('p');
  p.textContent = c.email ? SIN_TELEFONO_TEXTOS.conCorreo : SIN_TELEFONO_TEXTOS.sinNada;
  caja.appendChild(p);
  if (c.id != null) {
    const abrir = document.createElement('button');
    abrir.type = 'button';
    abrir.className = 'btn-ghost btn-sm';
    abrir.textContent = SIN_TELEFONO_TEXTOS.anadir;
    abrir.addEventListener('click', function () {
      if (!window.renderAppView) return;
      window.appState = window.appState || {};
      window.appState.customerId360 = c.id;
      window.renderAppView('customer-360');
    });
    caja.appendChild(abrir);
  }
  return caja;
}

if (typeof window !== 'undefined') {
  window.avisoSinTelefono = avisoSinTelefono;
  window.CONFIRMAR_ENVIO_TEXTOS = CONFIRMAR_ENVIO_TEXTOS;
  window.fraseDeEnvio = fraseDeEnvio;
  window.numeroDeWhatsApp = numeroDeWhatsApp;
  window.confirmarEnvio = confirmarEnvio;
  window.antesDeCobrar = antesDeCobrar; // SCRUM-2169 · la lista y la ficha del trabajo
  window.confirmarEmision = confirmarEmision; // SCRUM-1748 · la ficha del albarán y la del trabajo
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SIN_TELEFONO_TEXTOS, avisoSinTelefono, CONFIRMAR_ENVIO_TEXTOS, fraseDeEnvio, numeroDeWhatsApp, confirmarEnvio,
    CONFIRMAR_EMISION_TEXTOS, confirmarEmision, COBRO_TEXTOS, antesDeCobrar,
  };
}
