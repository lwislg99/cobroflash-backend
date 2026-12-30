// public/dashboard/js/parteFotos.js — SCRUM-1938 · FOTOS EN EL PARTE (antes / después)
//
// Pedido del piloto: en el PARTE, el operario hace fotos —cómo estaba el sitio y cómo queda—, cada una
// con su fecha y un texto opcional; y en la ficha del TRABAJO se ven todas, agrupadas por parte.
// Diseño: `DISEÑO-1938-FOTOS-PARTE.md` (opción A, SCRUM-1938 c.23184).
//
// Dos piezas, las dos aquí para que los textos vivan en UN sitio:
//   · `partePintarFotosHtml(parte, editable)` + `parteAtarFotos(contenedor, parte, o)` — la sección
//     «Fotos» del parte, entre Materiales y las firmas (el orden del papel: lo que se hizo, la prueba
//     en imágenes y al final las firmas que lo cierran). Las fotos vienen en el propio
//     `GET /admin/partes/:id` (`parte.fotos`): la ficha del parte sigue pidiendo una sola cosa.
//   · `trabajoPintarFotos(seccion, jobId, apiRequest)` — la pestaña «Fotos» de la ficha del trabajo
//     (`GET /admin/jobs/:id/fotos`), agrupada por parte.
//   · SCRUM-1945 (v2, feedback del fundador): tocar una miniatura abre el VISOR en esta misma pantalla
//     (`abrirVisor`, el modal de la casa), en el parte y en el trabajo; y en borrador, «Quitar» bajo cada
//     foto (`DELETE /admin/partes/:id/fotos/:fotoId`, 409 si el parte ya está firmado).
//
// 🔴 El candado es del SERVIDOR (409 si el parte no es borrador). La pantalla solo deja de ofrecer el
// botón y el texto en un parte firmado: un botón cuya única respuesta es un error no se pinta.
//
// La foto se reduce ANTES de subir con `fotoParaGuardar(file, 'obra')` (expensesView.js, SCRUM-947 y
// SCRUM-2045): lado mayor 1600 px en JPEG a 0,8, la pequeña tal cual. Ya no hay atajo «sin ella, tal
// cual»: era el camino por el que una foto de 16 MP entraba entera en la base de datos.
//
// SCRUM-2045 · los inputs NO llevan `capture` (petición del PILOTO-1, 11-dic-2026: «ademas de sacar
// fotos con el movil elegirlas de la galeria»): con él, el móvil abría la cámara sin dejar elegir.
//
// Sin `style=` en línea: el aspecto vive en styles.css (bloque «SCRUM-1938»).
(function () {
  'use strict';

  // ── Textos. Los CUATRO nuevos, firmados por delegación del fundador (SCRUM-1656 c.23182, uso nº48);
  // ficha en `docs/microcopy/2026-12-04-SCRUM-1938-fotos-del-parte.md`. «Fotos» reutiliza la palabra
  // del albarán (`ROTULOS_RAIL_ALBARAN.fotos`, SCRUM-302).
  var TEXTOS_FOTOS_DEL_PARTE = {
    titulo: 'Fotos', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23182 (nº48; reutiliza SCRUM-302)
    hacerFoto: '📷 Hacer o elegir foto', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23478 (SCRUM-2045)
    queSeVe: '¿Qué se ve? (opcional)', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23182 (nº48)
    sinFotos: 'Aún no hay fotos.', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23182 (nº48)
  };
  // ── SCRUM-1945 · el visor y «Quitar». Los TRES nuevos, firmados por delegación del fundador (SCRUM-1656
  // c.23193, uso nº51). El botón «Quitar» reutiliza el de los tramos (`tramoQuitar`, c.23182), el título
  // del visor es «Fotos» (arriba) y el ✕ es el «Cerrar» de `cabeceraModal`: aquí no entra nada más.
  var TEXTOS_VISOR_FOTOS = {
    anterior: 'Foto anterior', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23193 (nº51)
    siguiente: 'Foto siguiente', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23193 (nº51)
    confirmarQuitar: '¿Quitar esta foto del parte?', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23193 (nº51)
  };
  // ── SCRUM-1974 · las fotos que cuelgan del TRABAJO (pestaña «Fotos» del trabajo). Los DOS nuevos, firmados
  // por delegación del fundador (SCRUM-1656 c.23245); ficha en `docs/microcopy/2026-12-08-SCRUM-1974-fotos-del-trabajo.md`.
  var TEXTOS_FOTOS_DEL_TRABAJO = {
    delTrabajo: 'Del trabajo', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23245
    confirmarQuitar: '¿Quitar esta foto del trabajo?', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23245
  };
  // ── SCRUM-1981 · las fotos de un PRESUPUESTO. UNO nuevo (la pregunta de «Quitar»), firmado por el orquestador
  // por delegación del fundador (SCRUM-1656 c.23308); el resto se reutiliza (título, «Hacer o elegir foto», vacío, «Quitar»).
  var TEXTOS_FOTOS_DEL_DOCUMENTO = {
    confirmarQuitarPresupuesto: '¿Quitar esta foto del presupuesto?', // APROBADO por el orquestador por delegación del fundador el 9-dic-2026 (SCRUM-1656 comentario 23308)
  };
  // SCRUM-1999 · la casilla del presupuesto. Ficha: docs/microcopy/2026-12-24-SCRUM-1999-fotos-en-el-pdf.md.
  var TEXTOS_FOTOS_EN_EL_PDF = {
    casilla: 'Añadir las fotos al PDF', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1999 comentario 24850)
    ayuda: 'Tu cliente las verá en una hoja aparte, al final del presupuesto.', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1999 comentario 24850)
    aceptado: 'Tu cliente ya ha aceptado este presupuesto: las fotos ya no se pueden cambiar.', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1656 comentario 24930)
  };
  // ── SCRUM-1995 · la pista del grupo de un parte FIRMADO en la pestaña del trabajo: sin ella, el «Quitar»
  // que falta parecía un fallo (medida de S3, SCRUM-1995 c.23284). UNO nuevo, firmado por delegación del
  // fundador (SCRUM-1656 c.23293); ficha en `docs/microcopy/2026-12-09-SCRUM-1995-pista-foto-firmada.md`.
  var TEXTOS_FOTOS_FIRMADAS = {
    parteFirmado: 'Parte firmado: sus fotos ya no se pueden quitar.', // APROBADO por el orquestador por delegación del fundador el 9-dic-2026 (SCRUM-1656 comentario 23293)
  };
  // SCRUM-2198 · la foto la usa un punto de la lista de comprobación. Ficha: `docs/microcopy/2026-12-27-SCRUM-2198-lista-en-pantalla-del-parte.md`.
  var TEXTOS_FOTO_EN_LA_LISTA = {
    quitarAntes: 'Esta foto está en la lista de comprobación. Quítala antes del punto que la lleva.',
  };
  /**
   * «Quitar», el literal firmado de los tramos del mismo parte (SCRUM-1939, c.23182): se LEE de allí
   * (`window.PARTE_TEXTOS`, parteDetailView.js), no se copia. La sección editable solo existe dentro de esa
   * ficha, así que siempre está.
   */
  function rotuloQuitar() {
    var t = window.PARTE_TEXTOS;
    return (t && typeof t.tramoQuitar === 'string') ? t.tramoQuitar : '';
  }
  /** El mismo tope que el servidor (`TEXTO_FOTO_MAX`, fotosDelParte.ts). */
  var TEXTO_FOTO_MAX = 500;
  /** Sin texto: un guion, que no es una palabra (diseño §2.1). */
  var SIN_TEXTO = '—';

  function esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fechaCorta(w) {
    if (!w) return '';
    var d = new Date(w);
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  }

  function fechaLarga(w) {
    if (!w) return '';
    var d = new Date(w);
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  /** La URL del binario: la que manda el servidor, o la de siempre con el id. */
  function urlDe(f) {
    return f && typeof f.url === 'string' && f.url ? f.url : '/admin/attachments/' + Number(f && f.id);
  }

  /** Lo que llegó como lista de fotos, o `null` si no es una lista («no pude mirar» ≠ «no hay»). */
  function listaDeFotos(x) {
    return Array.isArray(x) ? x.filter(function (f) { return f && f.id !== undefined && f.id !== null; }) : null;
  }

  // Una miniatura: la foto (SCRUM-1945: un BOTÓN que abre el visor en esta misma pantalla; antes era un
  // enlace que abría el binario en otra pestaña), su fecha y su texto. Editable → el texto es una casilla
  // que se guarda al salir de ella, y debajo «Quitar».
  // SCRUM-1974: `conTexto` separa la casilla de texto de «Quitar». En la pestaña del trabajo se puede quitar
  // (parte en borrador, o foto del trabajo) pero el texto se sigue editando solo en el parte. Sin él, manda
  // `editable`, como hasta ahora.
  function pintarFoto(f, editable, conTexto) {
    var casilla = conTexto === undefined ? editable : conTexto;
    var texto = typeof f.texto === 'string' ? f.texto : '';
    var fecha = fechaCorta(f.createdAt);
    return (
      '<li class="parte-foto" data-parte-foto="' + esc(f.id) + '">' +
      '<button type="button" class="parte-foto-mini" data-parte-foto-ver="' + esc(f.id) + '">' +
      '<img src="' + esc(urlDe(f)) + '" alt="' + esc(texto || fecha) + '" loading="lazy"></button>' +
      '<span class="parte-foto-fecha">' + esc(fecha) + '</span>' +
      (casilla
        ? '<input type="text" class="parte-foto-texto" data-parte-foto-texto="' + esc(f.id) + '"' +
          ' maxlength="' + TEXTO_FOTO_MAX + '" autocomplete="off"' +
          ' placeholder="' + esc(TEXTOS_FOTOS_DEL_PARTE.queSeVe) + '"' +
          ' aria-label="' + esc(TEXTOS_FOTOS_DEL_PARTE.queSeVe) + '"' +
          ' value="' + esc(texto) + '">'
        : '<span class="parte-foto-pie">' + esc(texto || SIN_TEXTO) + '</span>') +
      (editable
        ? '<button type="button" class="parte-foto-quitar" data-parte-foto-quitar="' + esc(f.id) + '">' + esc(rotuloQuitar()) + '</button>'
        : '') +
      '</li>'
    );
  }

  // ═══ SCRUM-1945 · EL VISOR ═══════════════════════════════════════════════════════════════════
  //
  // El modal de la casa (`.modal-overlay` > `.modal` + `cabeceraModal`, como `jobNuevoModal.js` o el
  // dictado), con la foto en grande, su fecha y su texto, y ‹ › si hay más de una. Se cierra con el ✕,
  // tocando fuera, con Esc y con el «atrás» del móvil: al abrir se apila UNA entrada en el historial
  // (`pushState` con la MISMA url, así el enrutador por hash no se entera) y el `popstate` la cierra;
  // cerrar por otro camino la consume con `history.back()`, para no dejar un «atrás» muerto.
  // Sin `history` (banco, navegador raro) el visor funciona igual, sin el atrás.

  /**
   * Abre el visor sobre `fotos` (las de UNA galería) empezando por la de índice `indice`.
   * Devuelve el overlay, o `null` si no hay nada que enseñar.
   */
  function abrirVisor(fotos, indice, origen) {
    var lista = listaDeFotos(fotos);
    if (!lista || !lista.length || !document.body) return null;
    var i = Math.min(Math.max(0, Number(indice) || 0), lista.length - 1);
    var varias = lista.length > 1;

    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay foto-visor-fondo';
    overlay.setAttribute('data-foto-visor', '1');
    var caja = document.createElement('div');
    caja.className = 'modal foto-visor';
    caja.setAttribute('role', 'dialog');
    caja.setAttribute('aria-modal', 'true');
    caja.setAttribute('aria-label', TEXTOS_FOTOS_DEL_PARTE.titulo);
    caja.innerHTML =
      '<div class="foto-visor-escena">' +
        (varias ? '<button type="button" class="foto-visor-nav foto-visor-anterior" data-foto-visor-anterior="1" aria-label="' + esc(TEXTOS_VISOR_FOTOS.anterior) + '">‹</button>' : '') +
        '<img class="foto-visor-img" data-foto-visor-img="1" src="" alt="">' +
        (varias ? '<button type="button" class="foto-visor-nav foto-visor-siguiente" data-foto-visor-siguiente="1" aria-label="' + esc(TEXTOS_VISOR_FOTOS.siguiente) + '">›</button>' : '') +
      '</div>' +
      '<p class="foto-visor-pie">' +
        '<span class="foto-visor-fecha" data-foto-visor-fecha="1"></span>' +
        '<span class="foto-visor-texto" data-foto-visor-texto="1"></span>' +
      '</p>';
    var cerrarBtn = null;
    if (typeof window.cabeceraModal === 'function') {
      var cab = window.cabeceraModal({ titulo: TEXTOS_FOTOS_DEL_PARTE.titulo, sinAyuda: true });
      caja.insertBefore(cab, caja.firstChild);
      cerrarBtn = cab.querySelector('.modal-close');
    }
    overlay.appendChild(caja);

    var img = caja.querySelector('[data-foto-visor-img="1"]');
    var fechaEl = caja.querySelector('[data-foto-visor-fecha="1"]');
    var textoEl = caja.querySelector('[data-foto-visor-texto="1"]');
    var ant = caja.querySelector('[data-foto-visor-anterior="1"]');
    var sig = caja.querySelector('[data-foto-visor-siguiente="1"]');

    var pintar = function () {
      var f = lista[i];
      var texto = typeof f.texto === 'string' && f.texto ? f.texto : '';
      img.setAttribute('src', urlDe(f));
      img.setAttribute('alt', texto || fechaLarga(f.createdAt));
      fechaEl.textContent = fechaLarga(f.createdAt);
      // SCRUM-1762v · la foto de un gasto sin guardar no trae ni fecha ni texto: ahí no va un guion suelto.
      textoEl.textContent = texto || (fechaEl.textContent ? SIN_TEXTO : '');
      if (ant) ant.disabled = i === 0;
      if (sig) sig.disabled = i === lista.length - 1;
    };
    var ir = function (paso) {
      var j = i + paso;
      if (j < 0 || j >= lista.length) return;
      i = j;
      pintar();
    };

    var historia = window.history && typeof window.history.pushState === 'function' ? window.history : null;
    var apilado = false;
    var abierto = true;
    var alTeclear = function (e) {
      if (e.key === 'Escape') cerrar();
      else if (e.key === 'ArrowLeft') ir(-1);
      else if (e.key === 'ArrowRight') ir(1);
    };
    var alVolver = function () { apilado = false; cerrar(); };
    function cerrar() {
      if (!abierto) return;
      abierto = false;
      overlay.remove();
      document.removeEventListener('keydown', alTeclear);
      window.removeEventListener('popstate', alVolver);
      if (apilado && historia) { apilado = false; historia.back(); }
      if (origen && typeof origen.focus === 'function') origen.focus();
    }

    if (cerrarBtn) cerrarBtn.addEventListener('click', cerrar);
    if (ant) ant.addEventListener('click', function () { ir(-1); });
    if (sig) sig.addEventListener('click', function () { ir(1); });
    overlay.addEventListener('click', function (e) { if (e.target === overlay) cerrar(); });
    document.addEventListener('keydown', alTeclear);
    // Deslizar con el dedo, en el móvil: ‹ › sin tener que apuntar.
    var x0 = null;
    caja.addEventListener('touchstart', function (e) { x0 = e.touches && e.touches[0] ? e.touches[0].clientX : null; });
    caja.addEventListener('touchend', function (e) {
      var t = e.changedTouches && e.changedTouches[0];
      if (x0 === null || !t) return;
      var dx = t.clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 50) ir(dx < 0 ? 1 : -1);
    });

    pintar();
    document.body.appendChild(overlay);
    if (historia) {
      try {
        historia.pushState({ fotoVisor: 1 }, '');
        apilado = true;
        window.addEventListener('popstate', alVolver);
      } catch (e) { apilado = false; }
    }
    if (cerrarBtn && typeof cerrarBtn.focus === 'function') cerrarBtn.focus();
    return overlay;
  }

  /** Ata cada miniatura de `raiz` al visor, sobre la galería que devuelve `fotosDe()` (la vigente). */
  function atarVisor(raiz, fotosDe) {
    var botones = raiz && raiz.querySelectorAll ? raiz.querySelectorAll('[data-parte-foto-ver]') : [];
    for (var k = 0; k < botones.length; k++) {
      (function (boton) {
        boton.addEventListener('click', function () {
          var fotos = listaDeFotos(fotosDe()) || [];
          var id = boton.getAttribute('data-parte-foto-ver');
          var idx = -1;
          for (var j = 0; j < fotos.length; j++) if (String(fotos[j].id) === id) { idx = j; break; }
          if (idx >= 0) abrirVisor(fotos, idx, boton);
        });
      }(botones[k]));
    }
  }

  function pintarGaleria(fotos, editable, conTexto) {
    if (!fotos || !fotos.length) return '';
    return '<ul class="parte-fotos-galeria" data-parte-fotos-galeria="1">' +
      fotos.map(function (f) { return pintarFoto(f, editable, conTexto); }).join('') + '</ul>';
  }

  /**
   * La sección «Fotos» del parte, como HTML (la compone `renderParte`).
   *   · borrador: título, «📷 Hacer o elegir foto» y, si hay, la galería con su casilla de texto;
   *   · firmado: la galería en solo lectura; sin fotos (o sin poder leerlas), no se pinta nada.
   */
  function pintarFotosHtml(parte, editable) {
    var fotos = listaDeFotos(parte && parte.fotos);
    if (!editable && !(fotos && fotos.length)) return '';
    return (
      '<section class="parte-bloque" data-parte-fotos="1">' +
      '<h4 class="parte-paso-titulo">' + esc(TEXTOS_FOTOS_DEL_PARTE.titulo) + '</h4>' +
      (editable
        ? '<input type="file" data-parte-foto-fichero="1" accept="image/*" hidden>' +
          '<button type="button" class="parte-fotos-hacer" data-parte-foto-hacer="1">' + esc(TEXTOS_FOTOS_DEL_PARTE.hacerFoto) + '</button>'
        : '') +
      '<p class="parte-fotos-aviso" data-parte-fotos-aviso="1" role="alert" hidden></p>' +
      '<div data-parte-fotos-lista="1">' + pintarGaleria(fotos, editable) + '</div>' +
      '</section>'
    );
  }

  /** La frase que el servidor escribió para una persona (los 409/413/415 firmados), o nada. */
  function fraseDelError(e) {
    if (typeof window.mensajeParaPersona === 'function') return window.mensajeParaPersona(e, '');
    return (e && e.data && typeof e.data.message === 'string') ? e.data.message : '';
  }

  /**
   * SCRUM-307 (T1) · una foto que NO SE SUBE, se dice. Sin cobertura, o con un error del servidor sin
   * frase propia, `fraseDelError` da '' y la foto se perdía sin una palabra. Es el texto que ya enseña
   * el albarán en el mismo caso (`albaranDetailView.js`). Si el servidor dice por qué, manda su frase.
   */
  function fraseDeNoSubida(e) {
    return fraseDelError(e) || 'No se pudo subir la foto.';
  }

  /**
   * SCRUM-2198aa · quitar una foto del parte o cambiar su texto, y que no llegue: sin frase del servidor, la general de los cambios del parte, que
   * se LEE de allí como «Quitar».
   */
  function fraseDeNoGuardado(e) {
    return fraseDelError(e) || (window.PARTE_TEXTOS || {}).noSeGuardoElCambio || '';
  }

  // SCRUM-1762cd · EL TEXTO DE UNA FOTO QUE NO SE HA GUARDADO SE QUEDA EN SU CASILLA, con el aviso pegado a esa foto, y salir otra vez de ella lo
  // intenta de nuevo. Vive aquí, por cuenta y por foto, y no en la casilla: subir o quitar otra foto, o repintar el parte, las hace nuevas.
  var TEXTOS_DE_FOTO = {};
  /** `guardado`: lo que tiene YaQu. `texto`: lo escrito sin guardar, o `null`. `frase`: lo que se ha dicho de ello. */
  function textoDeFoto(id) {
    var clave = (typeof window.cuentaDeEsteMovil === 'function' ? window.cuentaDeEsteMovil() : '') + ':' + id;
    return TEXTOS_DE_FOTO[clave] || (TEXTOS_DE_FOTO[clave] = { guardado: '', texto: null, frase: '', enviando: false });
  }
  /** ¿YaQu ha dicho que no a esto? El parte firmado, la foto que ya no está o un texto que no vale: repetirlo no sirve. */
  function noVaAEntrar(e) {
    return !!e && (e.status === 409 || ((e.status === 400 || e.status === 404) && !!e.code));
  }

  /** data-URI de una foto de obra, reducida con `fotoParaGuardar` (SCRUM-2045: sin atajo «tal cual»). */
  function dataUriDe(file) {
    return window.fotoParaGuardar(file, 'obra');
  }

  function mimeDe(dataUri, file) {
    var m = /^data:([^;,]+)[;,]/.exec(String(dataUri || ''));
    return m ? m[1] : (file && file.type) || '';
  }

  /** Sube una foto a la ruta `base` de su parte. Devuelve lo que contesta el servidor (`attachmentId`). */
  async function subirFoto(pedir, base, file) {
    var data = await dataUriDe(file);
    return pedir(base, { method: 'POST', body: JSON.stringify({ data: data, mime: mimeDe(data, file) }) });
  }
  /** SCRUM-2198t · «Salir» espera también a que se reduzca la foto y a que quede en su punto de la lista. */
  function queSalirEspere(promesa) {
    return typeof window.parteApuntarLoQueSube === 'function' ? window.parteApuntarLoQueSube(promesa) : promesa;
  }

  /**
   * Ata la sección pintada por `pintarFotosHtml`: la cámara, la subida y el texto de cada foto.
   * `o.apiRequest` es el mismo `pedir` de la ficha del parte.
   */
  function atarFotos(contenedor, parte, o) {
    var pedir = (o && o.apiRequest) || window.apiRequest;
    var sec = contenedor && contenedor.querySelector ? contenedor.querySelector('[data-parte-fotos="1"]') : null;
    if (!sec || !parte) return;
    var lista = sec.querySelector('[data-parte-fotos-lista="1"]');
    // SCRUM-1945 · la galería VIGENTE (la del parte; tras subir o quitar, la que devolvió el servidor).
    var actuales = listaDeFotos(parte.fotos) || [];
    var fotosDe = function () { return actuales; };
    // El visor va en los DOS estados: un parte firmado también se mira.
    atarVisor(lista, fotosDe);
    var editable = !!(parte.puedeEditarContenido && parte.puedeEditarContenido.ok);
    if (!editable || typeof pedir !== 'function') return { actuales: fotosDe };
    var base = '/admin/partes/' + parte.id + '/fotos';
    var aviso = sec.querySelector('[data-parte-fotos-aviso="1"]');
    var fichero = sec.querySelector('[data-parte-foto-fichero="1"]');
    var boton = sec.querySelector('[data-parte-foto-hacer="1"]');

    var decir = function (frase) {
      if (!aviso) return;
      aviso.textContent = frase || '';
      aviso.hidden = !frase;
    };

    /** SCRUM-1762ca · y si ya no se está en la ficha, el mismo texto en el aviso flotante. Solo para lo que NO se ha guardado. */
    var siSeHaIdo = function () {
      if (aviso && typeof window.avisarSiNoSeVe === 'function') window.avisarSiNoSeVe(aviso);
    };

    var atarTextos = function () {
      var casillas = lista ? lista.querySelectorAll('[data-parte-foto-texto]') : [];
      for (var i = 0; i < casillas.length; i++) {
        (function (casilla) {
          var id = casilla.getAttribute('data-parte-foto-texto');
          var est = textoDeFoto(id);
          if (est.texto === casilla.value && !est.enviando) est.texto = null; // llegó, y lo que se perdió fue la respuesta
          if (est.texto === null) est.guardado = casilla.value;
          else { casilla.value = est.texto; if (!est.enviando) avisarDelTexto(id, est.frase); }
          casilla.addEventListener('change', function () {
            if (casilla.value === est.guardado && est.texto === null) return; // abrir y cerrar sin tocar no escribe nada
            return guardarTexto(id, est, casilla.value);
          });
          // Lo que no se guardó, sin tener que volver a teclearlo.
          casilla.addEventListener('blur', function () {
            if (est.texto !== null && !est.enviando) return guardarTexto(id, est, casilla.value);
          });
        }(casillas[i]));
      }
    };
    var laFoto = function (id) { return contenedor.querySelector('[data-parte-foto="' + id + '"]'); };
    /** El aviso de UNA foto, pegado a ella. Sin frase, se quita. `false` si esa foto ya no se ve. */
    var avisarDelTexto = function (id, frase) {
      var foto = laFoto(id);
      var previo = foto && foto.querySelector('[data-parte-fotos-aviso]');
      if (previo) previo.remove();
      var casilla = foto && foto.querySelector('[data-parte-foto-texto]');
      if (casilla && frase) {
        var dicho = document.createElement('p');
        dicho.className = 'parte-fotos-aviso';
        dicho.setAttribute('role', 'alert');
        dicho.setAttribute('data-parte-fotos-aviso', id);
        dicho.textContent = frase;
        casilla.insertAdjacentElement('afterend', dicho);
      }
      return !!casilla;
    };
    /** De uno en uno: lo que se escriba mientras viaja sale detrás, y manda lo último. */
    var guardarTexto = async function (id, est, escrito) {
      est.texto = escrito;
      if (est.enviando) return;
      est.enviando = true;
      var valor;
      do {
        valor = est.texto;
        try {
          // La URL, entera y a la vista: la sonda de SCRUM-1185 no reconstruye `base` (un `var`).
          await pedir('/admin/partes/' + parte.id + '/fotos/' + id, {
            method: 'PATCH',
            body: JSON.stringify({ texto: valor }),
          });
          est.guardado = valor;
          if (est.texto === valor) { est.texto = null; avisarDelTexto(id, ''); }
          decir('');
        } catch (e) {
          if (noVaAEntrar(e)) {
            // Lo que YaQu rechaza NO se queda en pantalla como si se hubiera guardado.
            est.texto = null;
            avisarDelTexto(id, '');
            var suya = laFoto(id) && laFoto(id).querySelector('[data-parte-foto-texto]');
            if (suya) suya.value = est.guardado;
            decir(fraseDeNoGuardado(e));
            siSeHaIdo();
          } else if (est.texto === valor) {
            est.frase = fraseDeNoGuardado(e);
            if (!avisarDelTexto(id, est.frase) && typeof window.showToast === 'function') window.showToast(est.frase, 'error');
            var dicho = laFoto(id) && laFoto(id).querySelector('[data-parte-fotos-aviso]');
            if (dicho && dicho.scrollIntoView) dicho.scrollIntoView({ block: 'nearest' }); // como el de los campos (SCRUM-1475): con la foto abajo no se veía
          }
        }
      } while (est.texto !== null && est.texto !== valor);
      est.enviando = false;
    };

    // SCRUM-1945 · «Quitar»: pregunta, manda el DELETE y repinta con la galería que devuelve el servidor.
    // Si el servidor dice que no (409, parte ya firmado en otro móvil), se dice su frase y la foto se queda.
    var atarQuitar = function () {
      var botones = lista ? lista.querySelectorAll('[data-parte-foto-quitar]') : [];
      for (var i = 0; i < botones.length; i++) {
        (function (boton) {
          boton.addEventListener('click', async function () {
            if (!window.confirm(TEXTOS_VISOR_FOTOS.confirmarQuitar)) return;
            boton.disabled = true;
            decir('');
            var quitada = false;
            try {
              // La URL, entera y a la vista: la sonda de SCRUM-1185 no reconstruye `base` (un `var`).
              var quedan = await pedir('/admin/partes/' + parte.id + '/fotos/' + boton.getAttribute('data-parte-foto-quitar'), {
                method: 'DELETE',
              });
              quitada = true;
              pintarLista(listaDeFotos(quedan) || (await pedir(base)));
            } catch (e) {
              boton.disabled = false;
              // Ya no está (el intento de antes llegó y la respuesta no): se enseña lo que queda, y no hay nada que decir.
              if (!quitada && e && e.code === 'not_found') { try { await repintar(); return; } catch (_e) { /* se dice abajo */ } }
              decir(e && e.code === 'foto_en_la_lista' ? TEXTOS_FOTO_EN_LA_LISTA.quitarAntes : quitada ? fraseDelError(e) : fraseDeNoGuardado(e));
              if (!quitada) siSeHaIdo();
            }
          });
        }(botones[i]));
      }
    };

    var pintarLista = function (fotos) {
      var l = listaDeFotos(fotos);
      if (!lista || !l) return;
      actuales = l;
      lista.innerHTML = pintarGaleria(l, true);
      atarTextos();
      atarQuitar();
      atarVisor(lista, fotosDe);
    };

    var repintar = async function () {
      pintarLista(await pedir(base));
    };

    if (boton && fichero) {
      boton.addEventListener('click', function () { fichero.click(); });
      fichero.addEventListener('change', async function () {
        var file = fichero.files && fichero.files[0];
        if (!file) return;
        var subida = false;
        boton.disabled = true;
        decir('');
        try {
          await queSalirEspere(subirFoto(pedir, base, file));
          subida = true;
          await repintar();
        } catch (e) {
          decir(subida ? fraseDelError(e) : fraseDeNoSubida(e)); // subida y sin releer: no es «no se subió»
          if (!subida) siSeHaIdo();
        } finally {
          boton.disabled = false;
          fichero.value = '';
        }
      });
    }
    atarTextos();
    atarQuitar();
    // SCRUM-2198 · la lista de comprobación sube por aquí las fotos de sus puntos, y salen también en esta galería.
    return {
      actuales: fotosDe,
      fraseDeNoSubida: fraseDeNoSubida,
      subir: function (file) {
        return queSalirEspere((async function () {
          var r = await subirFoto(pedir, base, file);
          try { await repintar(); } catch (e) { /* subida está: la galería la enseñará al volver a abrir */ }
          return r.attachmentId;
        }()));
      },
    };
  }

  /**
   * La pestaña «Fotos» de la ficha del trabajo: arriba, si el servidor dice a dónde iría (`destino`),
   * «📷 Hacer o elegir foto»; debajo, las fotos que cuelgan del TRABAJO («Del trabajo») y un grupo por parte (los más
   * recientes primero) con su número y su fecha. Vacío → «Aún no hay fotos.». Si la carga falla no se dice
   * «no hay»: la sección se queda sin lista (el vacío y el fallo no se confunden).
   *
   * SCRUM-1974 (literal del fundador, 8-dic: «las fotos no se pueden añadir ni eliminar en el trabajo
   * completo»): ya no es solo un escaparate.
   *   · «Hacer o elegir foto» sube al parte en BORRADOR más reciente (`POST /admin/partes/:id/fotos`, la ruta de
   *     SCRUM-1938) y, si no hay ninguno, al trabajo (`POST /admin/jobs/:id/fotos`). Lo decide el servidor.
   *   · «Quitar», con las reglas de siempre: en un parte en borrador, la ruta de SCRUM-1945 (el servidor
   *     cierra con 409 si entretanto se firmó, y se DICE su frase); en un parte firmado, no se ofrece; las
   *     del trabajo, por su ruta. Siempre pregunta antes. El texto de cada foto se edita en el parte.
   */
  /**
   * SCRUM-1981 · la sección «Fotos» de un DOCUMENTO (hoy, el presupuesto): `GET {url}` → `{ editable, fotos }`.
   * Con `editable`, «📷 Hacer o elegir foto» (`POST {url}`) y «Quitar» bajo cada foto (`DELETE o.rutaQuitar(fotoId)`, con la
   * pregunta `o.confirmarQuitar`); sin él, solo la galería, y sin fotos no se pinta nada. El visor, el de
   * siempre. Si la carga falla no se pinta nada: el vacío y el fallo no se confunden. El candado es del
   * servidor (409); la pantalla solo deja de ofrecer lo que la contestaría.
   * SCRUM-1999 · con `o.guardarEnElPdf(fotos)` y si el servidor dice `enElPdf`, la casilla «Añadir las fotos al PDF».
   * Se ve si el presupuesto admite cambios y hay fotos (o si está puesta, para poder quitarla). Dice siempre lo
   * GUARDADO: si no se puede guardar, se vuelve a preguntar al servidor cómo está y se lee por qué. Que las fotos valgan
   * para el PDF lo decide él al marcarla, y su 409 trae la frase.
   */
  function documentoPintarFotos(contenedor, o) {
    var pedir = (o && o.apiRequest) || window.apiRequest;
    var url = o && o.url;
    if (!contenedor || !url || typeof pedir !== 'function' || typeof (o && o.rutaQuitar) !== 'function') return Promise.resolve();
    return Promise.resolve(pedir(url)).then(function (r) {
      var fotos = listaDeFotos(r && r.fotos);
      if (!fotos) return;
      var editable = !!(r && r.editable === true);
      if (!editable && !fotos.length) return;
      var sec = document.createElement('section');
      sec.className = 'detail-section';
      sec.setAttribute('data-documento-fotos', '1');
      sec.innerHTML =
        '<h3 class="detail-section-title">' + esc(TEXTOS_FOTOS_DEL_PARTE.titulo) + '</h3>' +
        (editable
          ? '<input type="file" data-documento-foto-fichero="1" accept="image/*" hidden>' +
            '<button type="button" class="parte-fotos-hacer" data-documento-foto-hacer="1">' + esc(TEXTOS_FOTOS_DEL_PARTE.hacerFoto) + '</button>'
          : '') +
        '<p class="parte-fotos-aviso" data-documento-fotos-aviso="1" role="alert" hidden></p>' +
        (typeof o.guardarEnElPdf === 'function' && typeof r.enElPdf === 'boolean'
          ? '<div class="fotos-en-el-pdf" data-documento-fotos-pdf-caja="1" hidden>' +
            '<label><input type="checkbox" data-documento-fotos-pdf="1" aria-describedby="fotos-en-el-pdf-ayuda"><span>' + esc(TEXTOS_FOTOS_EN_EL_PDF.casilla) + '</span></label>' +
            '<p id="fotos-en-el-pdf-ayuda">' + esc(TEXTOS_FOTOS_EN_EL_PDF.ayuda) + '</p></div>'
          : '') +
        '<div data-documento-fotos-lista="1"></div>';
      contenedor.appendChild(sec);
      var lista = sec.querySelector('[data-documento-fotos-lista="1"]');
      var aviso = sec.querySelector('[data-documento-fotos-aviso="1"]');
      var casilla = sec.querySelector('[data-documento-fotos-pdf="1"]');
      var cajaPdf = sec.querySelector('[data-documento-fotos-pdf-caja="1"]');
      var marcada = false;
      var actuales = fotos;
      var decir = function (frase) {
        if (!aviso) return;
        aviso.textContent = frase || '';
        aviso.hidden = !frase;
      };
      // SCRUM-1999g · el cliente ha aceptado con la ficha abierta. El 409 no trae frase: se pregunta cómo está y, si ya
      // no admite cambios, se dice y se deja de ofrecer lo que el servidor va a rechazar.
      var seAcepto = function (e) { return !!(e && e.data && e.data.error === 'presupuesto_congelado'); };
      var releer = async function () {
        var ahora = null;
        try { ahora = await pedir(url); } catch (_) { /* sigue lo último que dijo */ }
        if (ahora && ahora.editable === false) {
          editable = false;
          if (boton) boton.hidden = true;
          decir(TEXTOS_FOTOS_EN_EL_PDF.aceptado);
        }
        pintarLista(listaDeFotos(ahora && ahora.fotos) || actuales, ahora);
        return ahora;
      };
      // La casilla enseña lo que dice el servidor en su última respuesta.
      var ajustarCasilla = function (res) {
        if (!casilla) return;
        if (res && typeof res.enElPdf === 'boolean') marcada = res.enElPdf;
        casilla.checked = marcada;
        cajaPdf.hidden = !editable || (!actuales.length && !marcada);
      };
      if (casilla) {
        casilla.addEventListener('change', async function () {
          var pide = casilla.checked;
          var conFoco = document.activeElement === casilla; // al desactivarla se pierde, y con teclado hay que volver
          casilla.disabled = true;
          decir('');
          try {
            ajustarCasilla(await o.guardarEnElPdf(pide));
          } catch (e) {
            // Puede haberse guardado sin llegar la respuesta, o haber aceptado el cliente: se pregunta cómo está.
            var ahora = await releer();
            if (editable && (!ahora || ahora.enElPdf !== pide)) decir(fraseDelError(e) || window.TEXTO_ERROR_GENERICO);
          } finally {
            casilla.disabled = false;
            if (conFoco && !cajaPdf.hidden) casilla.focus();
          }
        });
      }
      var pintarLista = function (l, res) {
        if (!lista || !l) return;
        actuales = l;
        ajustarCasilla(res);
        lista.innerHTML = l.length
          ? pintarGaleria(l, editable, false)
          : '<p class="trabajo-fotos-vacio" data-documento-fotos-vacio="1">' + esc(TEXTOS_FOTOS_DEL_PARTE.sinFotos) + '</p>';
        atarVisor(lista, function () { return actuales; });
        if (!editable) return;
        var botones = lista.querySelectorAll('[data-parte-foto-quitar]');
        for (var i = 0; i < botones.length; i++) {
          (function (boton) {
            boton.addEventListener('click', async function () {
              if (!window.confirm(o.confirmarQuitar)) return;
              boton.disabled = true;
              decir('');
              try {
                // La ruta la escribe ENTERA quien llama (o.rutaQuitar): la sonda de SCRUM-1185 no reconstruye url + id.
                var quedan = await pedir(o.rutaQuitar(boton.getAttribute('data-parte-foto-quitar')), { method: 'DELETE' });
                if (!listaDeFotos(quedan && quedan.fotos)) quedan = await pedir(url);
                pintarLista(listaDeFotos(quedan && quedan.fotos), quedan);
              } catch (e) {
                boton.disabled = false;
                decir(fraseDelError(e));
                if (seAcepto(e)) await releer();
              }
            });
          }(botones[i]));
        }
      };
      var boton = sec.querySelector('[data-documento-foto-hacer="1"]');
      var fichero = sec.querySelector('[data-documento-foto-fichero="1"]');
      if (boton && fichero) {
        boton.addEventListener('click', function () { fichero.click(); });
        fichero.addEventListener('change', async function () {
          var file = fichero.files && fichero.files[0];
          if (!file) return;
          var subida = false;
          boton.disabled = true;
          decir('');
          try {
            var data = await dataUriDe(file);
            await pedir(url, { method: 'POST', body: JSON.stringify({ data: data, mime: mimeDe(data, file) }) });
            subida = true;
            var r2 = await pedir(url);
            ajustarCasilla(r2);
            pintarLista(listaDeFotos(r2 && r2.fotos));
          } catch (e) {
            decir(subida ? fraseDelError(e) : fraseDeNoSubida(e));
            if (seAcepto(e)) await releer();
          } finally {
            boton.disabled = false;
            fichero.value = '';
          }
        });
      }
      pintarLista(fotos, r);
    }, function () { /* sin lista: ver arriba */ });
  }

  function trabajoPintarFotos(seccion, jobId, apiRequest) {
    var pedir = apiRequest || window.apiRequest;
    if (!seccion || typeof pedir !== 'function') return Promise.resolve();
    var url = '/admin/jobs/' + jobId + '/fotos';
    return Promise.resolve(pedir(url)).then(function (r) {
      var grupos = r && Array.isArray(r.grupos) ? r.grupos : null;
      if (!grupos) return;
      var destino = r && r.destino && (r.destino.tipo === 'parte' || r.destino.tipo === 'trabajo') ? r.destino : null;
      var cuerpo = document.createElement('div');
      cuerpo.className = 'trabajo-fotos';
      cuerpo.innerHTML =
        (destino
          ? '<input type="file" data-trabajo-foto-fichero="1" accept="image/*" hidden>' +
            '<button type="button" class="parte-fotos-hacer" data-trabajo-foto-hacer="1">' + esc(TEXTOS_FOTOS_DEL_PARTE.hacerFoto) + '</button>'
          : '') +
        '<p class="parte-fotos-aviso" data-trabajo-fotos-aviso="1" role="alert" hidden></p>' +
        '<div class="trabajo-fotos-lista" data-trabajo-fotos-lista="1"></div>';
      seccion.appendChild(cuerpo);
      var lista = cuerpo.querySelector('[data-trabajo-fotos-lista="1"]');
      var aviso = cuerpo.querySelector('[data-trabajo-fotos-aviso="1"]');
      var decir = function (frase) {
        if (!aviso) return;
        aviso.textContent = frase || '';
        aviso.hidden = !frase;
      };

      var pintarLista = function (res) {
        var gs = res && Array.isArray(res.grupos) ? res.grupos : null;
        if (!gs || !lista) return;
        var delTrabajo = listaDeFotos(res.delTrabajo) || [];
        var html = '';
        if (delTrabajo.length) {
          html += '<div class="trabajo-fotos-grupo" data-trabajo-fotos-trabajo="1">' +
            '<p class="trabajo-fotos-rotulo">' + esc(TEXTOS_FOTOS_DEL_TRABAJO.delTrabajo) + '</p>' +
            pintarGaleria(delTrabajo, true, false) + '</div>';
        }
        html += gs.map(function (g) {
          var fotos = listaDeFotos(g && g.fotos) || [];
          // SCRUM-1995 · parte firmado: no hay «Quitar», y se DICE por qué con el candado del parte. Solo con
          // `editable === false` explícito: si el servidor no lo dice, no se afirma que esté firmado.
          var firmado = g.editable === false && fotos.length > 0;
          return '<div class="trabajo-fotos-grupo" data-trabajo-fotos-parte="' + esc(g.parteId) + '">' +
            '<p class="trabajo-fotos-rotulo">' + esc(g.numero) + (g.fecha ? ' · ' + esc(fechaLarga(g.fecha)) : '') + '</p>' +
            (firmado
              ? '<p class="trabajo-fotos-candado" data-trabajo-fotos-candado="1">' + esc(TEXTOS_FOTOS_FIRMADAS.parteFirmado) + '</p>'
              : '') +
            pintarGaleria(fotos, g.editable === true, false) + '</div>';
        }).join('');
        if (!html) html = '<p class="trabajo-fotos-vacio" data-trabajo-fotos-vacio="1">' + esc(TEXTOS_FOTOS_DEL_PARTE.sinFotos) + '</p>';
        lista.innerHTML = html;
        // SCRUM-1945 · cada grupo abre el visor con SUS fotos: ‹ › no salta a las de otro parte.
        // SCRUM-1974 · y cada «Quitar» va a la ruta de SU grupo, con SU pregunta.
        var nodoTrabajo = lista.querySelector('[data-trabajo-fotos-trabajo="1"]');
        if (nodoTrabajo) {
          atarVisor(nodoTrabajo, function () { return delTrabajo; });
          atarQuitarDelGrupo(nodoTrabajo, TEXTOS_FOTOS_DEL_TRABAJO.confirmarQuitar, function (fotoId) {
            return '/admin/jobs/' + jobId + '/fotos/' + fotoId;
          });
        }
        gs.forEach(function (g) {
          var nodo = lista.querySelector('[data-trabajo-fotos-parte="' + esc(g && g.parteId) + '"]');
          var fotos = listaDeFotos(g && g.fotos) || [];
          if (!nodo) return;
          atarVisor(nodo, function () { return fotos; });
          if (g.editable === true) {
            atarQuitarDelGrupo(nodo, TEXTOS_VISOR_FOTOS.confirmarQuitar, function (fotoId) {
              return '/admin/partes/' + g.parteId + '/fotos/' + fotoId;
            });
          }
        });
      };

      var repintar = async function () { pintarLista(await pedir(url)); };

      // «Quitar»: pregunta, manda el DELETE y repinta la pestaña entera (el histórico lo lee de la tabla).
      // Si el servidor dice que no (409: el parte se firmó en otro móvil), se dice su frase y la foto se queda.
      function atarQuitarDelGrupo(nodo, pregunta, rutaDe) {
        var botones = nodo.querySelectorAll('[data-parte-foto-quitar]');
        for (var i = 0; i < botones.length; i++) {
          (function (boton) {
            boton.addEventListener('click', async function () {
              if (!window.confirm(pregunta)) return;
              boton.disabled = true;
              decir('');
              try {
                await pedir(rutaDe(boton.getAttribute('data-parte-foto-quitar')), { method: 'DELETE' });
                await repintar();
              } catch (e) {
                boton.disabled = false;
                decir(fraseDelError(e));
              }
            });
          }(botones[i]));
        }
      }

      var boton = cuerpo.querySelector('[data-trabajo-foto-hacer="1"]');
      var fichero = cuerpo.querySelector('[data-trabajo-foto-fichero="1"]');
      if (boton && fichero && destino) {
        var rutaSubida = destino.tipo === 'parte'
          ? '/admin/partes/' + Number(destino.parteId) + '/fotos'
          : '/admin/jobs/' + jobId + '/fotos';
        boton.addEventListener('click', function () { fichero.click(); });
        fichero.addEventListener('change', async function () {
          var file = fichero.files && fichero.files[0];
          if (!file) return;
          var subida = false;
          boton.disabled = true;
          decir('');
          try {
            var data = await dataUriDe(file);
            await pedir(rutaSubida, { method: 'POST', body: JSON.stringify({ data: data, mime: mimeDe(data, file) }) });
            subida = true;
            await repintar();
          } catch (e) {
            decir(subida ? fraseDelError(e) : fraseDeNoSubida(e));
          } finally {
            boton.disabled = false;
            fichero.value = '';
          }
        });
      }
      pintarLista(r);
    }, function () { /* sin lista: ver arriba */ });
  }

  window.TEXTOS_FOTOS_DEL_PARTE = TEXTOS_FOTOS_DEL_PARTE;
  window.TEXTOS_VISOR_FOTOS = TEXTOS_VISOR_FOTOS; // SCRUM-1945
  window.TEXTOS_FOTOS_DEL_TRABAJO = TEXTOS_FOTOS_DEL_TRABAJO; // SCRUM-1974
  window.TEXTOS_FOTOS_FIRMADAS = TEXTOS_FOTOS_FIRMADAS; // SCRUM-1995
  window.TEXTOS_FOTOS_DEL_DOCUMENTO = TEXTOS_FOTOS_DEL_DOCUMENTO; // SCRUM-1981
  window.documentoPintarFotos = documentoPintarFotos; // SCRUM-1981
  window.abrirVisorDeFotos = abrirVisor; // SCRUM-1945
  window.partePintarFotosHtml = pintarFotosHtml;
  window.parteAtarFotos = atarFotos;
  window.PARTE_FOTOS_TEXTOS = TEXTOS_FOTOS_DEL_PARTE; // SCRUM-2198 · `parteLista.js` lee el botón de aquí
  window.trabajoPintarFotos = trabajoPintarFotos;
})();
