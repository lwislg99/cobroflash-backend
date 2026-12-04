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
//
// 🔴 El candado es del SERVIDOR (409 si el parte no es borrador). La pantalla solo deja de ofrecer el
// botón y el texto en un parte firmado: un botón cuya única respuesta es un error no se pinta.
//
// La foto se reduce ANTES de subir con `fotoParaGuardar` (expensesView.js, SCRUM-947): la misma regla
// de tamaño que el gasto. Sin ella cargada, se manda tal cual y el servidor aplica su tope.
//
// Sin `style=` en línea: el aspecto vive en styles.css (bloque «SCRUM-1938»).
(function () {
  'use strict';

  // ── Textos. Los CUATRO nuevos, firmados por delegación del fundador (SCRUM-1656 c.23182, uso nº48);
  // ficha en `docs/microcopy/2026-12-04-SCRUM-1938-fotos-del-parte.md`. «Fotos» reutiliza la palabra
  // del albarán (`ROTULOS_RAIL_ALBARAN.fotos`, SCRUM-302).
  var TEXTOS_FOTOS_DEL_PARTE = {
    titulo: 'Fotos', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23182 (nº48; reutiliza SCRUM-302)
    hacerFoto: '📷 Hacer foto', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23182 (nº48)
    queSeVe: '¿Qué se ve? (opcional)', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23182 (nº48)
    sinFotos: 'Aún no hay fotos.', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23182 (nº48)
  };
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

  // Una miniatura: la foto (abre el binario en una pestaña nueva, el mismo mecanismo que el gasto),
  // su fecha y su texto. Editable → el texto es una casilla que se guarda al salir de ella.
  function pintarFoto(f, editable) {
    var texto = typeof f.texto === 'string' ? f.texto : '';
    var fecha = fechaCorta(f.createdAt);
    return (
      '<li class="parte-foto" data-parte-foto="' + esc(f.id) + '">' +
      '<a class="parte-foto-mini" href="' + esc(urlDe(f)) + '" target="_blank" rel="noopener">' +
      '<img src="' + esc(urlDe(f)) + '" alt="' + esc(texto || fecha) + '" loading="lazy"></a>' +
      '<span class="parte-foto-fecha">' + esc(fecha) + '</span>' +
      (editable
        ? '<input type="text" class="parte-foto-texto" data-parte-foto-texto="' + esc(f.id) + '"' +
          ' maxlength="' + TEXTO_FOTO_MAX + '" autocomplete="off"' +
          ' placeholder="' + esc(TEXTOS_FOTOS_DEL_PARTE.queSeVe) + '"' +
          ' aria-label="' + esc(TEXTOS_FOTOS_DEL_PARTE.queSeVe) + '"' +
          ' value="' + esc(texto) + '">'
        : '<span class="parte-foto-pie">' + esc(texto || SIN_TEXTO) + '</span>') +
      '</li>'
    );
  }

  function pintarGaleria(fotos, editable) {
    if (!fotos || !fotos.length) return '';
    return '<ul class="parte-fotos-galeria" data-parte-fotos-galeria="1">' +
      fotos.map(function (f) { return pintarFoto(f, editable); }).join('') + '</ul>';
  }

  /**
   * La sección «Fotos» del parte, como HTML (la compone `renderParte`).
   *   · borrador: título, «📷 Hacer foto» y, si hay, la galería con su casilla de texto;
   *   · firmado: la galería en solo lectura; sin fotos (o sin poder leerlas), no se pinta nada.
   */
  function pintarFotosHtml(parte, editable) {
    var fotos = listaDeFotos(parte && parte.fotos);
    if (!editable && !(fotos && fotos.length)) return '';
    return (
      '<section class="parte-bloque" data-parte-fotos="1">' +
      '<h4 class="parte-paso-titulo">' + esc(TEXTOS_FOTOS_DEL_PARTE.titulo) + '</h4>' +
      (editable
        ? '<input type="file" data-parte-foto-fichero="1" accept="image/*" capture="environment" hidden>' +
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

  /** data-URI de un fichero: reducido con `fotoParaGuardar` si está, o leído tal cual. */
  function dataUriDe(file) {
    if (typeof window.fotoParaGuardar === 'function') return window.fotoParaGuardar(file);
    return new Promise(function (ok, mal) {
      var rd = new FileReader();
      rd.onload = function () { ok(rd.result); };
      rd.onerror = function () { mal(rd.error); };
      rd.readAsDataURL(file);
    });
  }

  function mimeDe(dataUri, file) {
    var m = /^data:([^;,]+)[;,]/.exec(String(dataUri || ''));
    return m ? m[1] : (file && file.type) || '';
  }

  /**
   * Ata la sección pintada por `pintarFotosHtml`: la cámara, la subida y el texto de cada foto.
   * `o.apiRequest` es el mismo `pedir` de la ficha del parte.
   */
  function atarFotos(contenedor, parte, o) {
    var pedir = (o && o.apiRequest) || window.apiRequest;
    var sec = contenedor && contenedor.querySelector ? contenedor.querySelector('[data-parte-fotos="1"]') : null;
    if (!sec || typeof pedir !== 'function' || !parte) return;
    var editable = !!(parte.puedeEditarContenido && parte.puedeEditarContenido.ok);
    if (!editable) return;
    var base = '/admin/partes/' + parte.id + '/fotos';
    var aviso = sec.querySelector('[data-parte-fotos-aviso="1"]');
    var lista = sec.querySelector('[data-parte-fotos-lista="1"]');
    var fichero = sec.querySelector('[data-parte-foto-fichero="1"]');
    var boton = sec.querySelector('[data-parte-foto-hacer="1"]');

    var decir = function (frase) {
      if (!aviso) return;
      aviso.textContent = frase || '';
      aviso.hidden = !frase;
    };

    var atarTextos = function () {
      var casillas = lista ? lista.querySelectorAll('[data-parte-foto-texto]') : [];
      for (var i = 0; i < casillas.length; i++) {
        (function (casilla) {
          var guardado = casilla.value;
          casilla.addEventListener('change', async function () {
            if (casilla.value === guardado) return; // abrir y cerrar sin tocar no escribe nada
            var valor = casilla.value;
            try {
              // La URL, entera y a la vista: la sonda de SCRUM-1185 no reconstruye `base` (un `var`).
              await pedir('/admin/partes/' + parte.id + '/fotos/' + casilla.getAttribute('data-parte-foto-texto'), {
                method: 'PATCH',
                body: JSON.stringify({ texto: valor }),
              });
              guardado = valor;
              decir('');
            } catch (e) {
              // Lo que no se guardó NO se queda en pantalla como si se hubiera guardado.
              casilla.value = guardado;
              decir(fraseDelError(e));
            }
          });
        }(casillas[i]));
      }
    };

    var repintar = async function () {
      var fotos = listaDeFotos(await pedir(base));
      if (!lista || !fotos) return;
      lista.innerHTML = pintarGaleria(fotos, true);
      atarTextos();
    };

    if (boton && fichero) {
      boton.addEventListener('click', function () { fichero.click(); });
      fichero.addEventListener('change', async function () {
        var file = fichero.files && fichero.files[0];
        if (!file) return;
        boton.disabled = true;
        decir('');
        try {
          var data = await dataUriDe(file);
          await pedir(base, { method: 'POST', body: JSON.stringify({ data: data, mime: mimeDe(data, file) }) });
          await repintar();
        } catch (e) {
          decir(fraseDelError(e));
        } finally {
          boton.disabled = false;
          fichero.value = '';
        }
      });
    }
    atarTextos();
  }

  /**
   * La pestaña «Fotos» de la ficha del trabajo: un grupo por parte (los más recientes primero) con su
   * número y su fecha, y sus miniaturas en solo lectura. Vacío → «Aún no hay fotos.». Si la carga falla
   * no se dice «no hay»: la sección se queda sin lista (el vacío y el fallo no se confunden).
   */
  function trabajoPintarFotos(seccion, jobId, apiRequest) {
    var pedir = apiRequest || window.apiRequest;
    if (!seccion || typeof pedir !== 'function') return Promise.resolve();
    return Promise.resolve(pedir('/admin/jobs/' + jobId + '/fotos')).then(function (r) {
      var grupos = r && Array.isArray(r.grupos) ? r.grupos : null;
      if (!grupos) return;
      var cuerpo = document.createElement('div');
      cuerpo.className = 'trabajo-fotos';
      if (!grupos.length) {
        cuerpo.innerHTML = '<p class="trabajo-fotos-vacio" data-trabajo-fotos-vacio="1">' + esc(TEXTOS_FOTOS_DEL_PARTE.sinFotos) + '</p>';
      } else {
        cuerpo.innerHTML = grupos.map(function (g) {
          var fotos = listaDeFotos(g && g.fotos) || [];
          return '<div class="trabajo-fotos-grupo" data-trabajo-fotos-parte="' + esc(g.parteId) + '">' +
            '<p class="trabajo-fotos-rotulo">' + esc(g.numero) + (g.fecha ? ' · ' + esc(fechaLarga(g.fecha)) : '') + '</p>' +
            pintarGaleria(fotos, false) + '</div>';
        }).join('');
      }
      seccion.appendChild(cuerpo);
    }, function () { /* sin lista: ver arriba */ });
  }

  window.TEXTOS_FOTOS_DEL_PARTE = TEXTOS_FOTOS_DEL_PARTE;
  window.partePintarFotosHtml = pintarFotosHtml;
  window.parteAtarFotos = atarFotos;
  window.trabajoPintarFotos = trabajoPintarFotos;
})();
