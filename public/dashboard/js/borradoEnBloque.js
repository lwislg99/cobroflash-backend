// public/dashboard/js/borradoEnBloque.js — SCRUM-1941
//
// BORRAR CLIENTES EN BLOQUE y DESHACER UNA IMPORTACIÓN: el mismo modal para las dos cosas.
//   · Lista de Clientes, barra de selección → «Eliminar seleccionados» (customersView.js)
//   · Resumen del importador → «Deshacer esta importación» (importadorVistaPrevia.js)
//
// Abrir → previa (no escribe nada) → «Eliminar» → borrado. El modal dice CUÁNTOS se eliminan y CUÁLES
// no, con su motivo; el criterio es el del servidor (`contarLoQueSeBorra`, SCRUM-1868), aquí no se
// decide nada. El botón «Eliminar» sólo se habilita con una previa en pantalla que borre alguno.
//
// Textos: R1-R11, firma nº52 del orquestador por delegación del fundador (SCRUM-1656 comentario 23198;
// registro en docs/microcopy/2026-12-04-SCRUM-1941-borrado-en-bloque.md). «Cancelar», «Eliminar»,
// «Esto no se puede deshacer.», los motivos y el genérico NO son nuevos: son los de «Eliminar cliente»
// (SCRUM-1868, `window.borrarCliente.TEXTOS`), leídos de allí para que no haya dos copias.
(function () {
  'use strict';

  var TEXTOS_SELECCION = {
    boton: 'Eliminar seleccionados', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R1)
    titulo: 'Eliminar clientes seleccionados', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R2)
    seBorranUno: 'Se elimina 1 cliente con sus documentos, sus sitios y sus equipos.', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R3)
    seBorranVarios: 'Se eliminan {n} clientes con sus documentos, sus sitios y sus equipos.', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R3)
    enUsoUno: '1 no se puede eliminar porque está en uso:', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R4)
    enUsoVarios: '{m} no se pueden eliminar porque están en uso:', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R4)
    ninguno: 'Ninguno de los seleccionados se puede eliminar: todos están en uso.', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R5)
    hechoUno: '1 cliente eliminado', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R6)
    hechoVarios: '{n} clientes eliminados', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R6)
  };

  var TEXTOS_IMPORTACION = {
    // El botón y el título del modal son el mismo texto firmado (R7): no hay título aparte.
    boton: 'Deshacer esta importación', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R7)
    seBorranUno: 'Se elimina el cliente que creó esta importación.', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R8)
    seBorranVarios: 'Se eliminan los {n} clientes que creó esta importación.', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R8)
    enUsoUno: '1 ya se ha usado y se queda:', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R9)
    enUsoVarios: '{m} ya se han usado y se quedan:', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R9)
    ninguno: 'Todos los clientes de esta importación ya se han usado: no se elimina ninguno.', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R10)
    hechoUno: 'Importación deshecha: 1 cliente eliminado.', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R11)
    hechoVarios: 'Importación deshecha: {n} clientes eliminados.', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23198, firma nº52, R11)
  };

  var lista = function (v) { return Array.isArray(v) ? v : []; };

  /**
   * Las frases de la previa, con su singular y su plural de verdad. Puro. `seBorran`/`enUso` son
   * `null` cuando su cuenta es cero; `ninguno` sólo cuando no se borra ninguno.
   */
  function frasesDeLaPrevia(previa, T) {
    var p = previa || {};
    var n = lista(p.seBorran).length;
    var m = lista(p.enUso).length;
    return {
      seBorran: n === 0 ? null : (n === 1 ? T.seBorranUno : T.seBorranVarios.replace('{n}', String(n))),
      enUso: m === 0 ? null : (m === 1 ? T.enUsoUno : T.enUsoVarios.replace('{m}', String(m))),
      ninguno: n === 0 ? T.ninguno : null,
    };
  }

  /** El aviso tras borrar: cuántos se fueron DE VERDAD (lo que dice el servidor). `null` con cero. */
  function fraseDelHecho(resultado, T) {
    var n = lista((resultado || {}).borrados).length;
    if (n === 0) return null;
    return n === 1 ? T.hechoUno : T.hechoVarios.replace('{n}', String(n));
  }

  /** Los rótulos firmados de los motivos (SCRUM-1868); un código que no está en la tabla no se pinta. */
  function rotulosDeMotivos(motivos) {
    var tabla = (window.borrarCliente && window.borrarCliente.TEXTOS.MOTIVOS) || {};
    return lista(motivos).filter(function (k) { return Object.prototype.hasOwnProperty.call(tabla, k); })
      .map(function (k) { return tabla[k]; });
  }

  /**
   * El modal. `o`: { titulo, textos, previa: () => Promise, ejecutar: () => Promise, alTerminar(resultado) }.
   * `previa` y `ejecutar` son las llamadas a la API: quien abre decide QUÉ lista (selección o lote).
   */
  function abrir(o) {
    var T = o.textos;
    var C = window.borrarCliente.TEXTOS; // Cancelar · Eliminar · irreversible · genérico (SCRUM-1868)
    var el = function (tag, clase, texto) {
      var n = document.createElement(tag);
      if (clase) n.className = clase;
      if (texto !== undefined) n.textContent = texto;
      return n;
    };

    var overlay = el('div', 'modal-overlay');
    overlay.dataset.rol = 'modal-borrado-en-bloque';
    var modal = el('div', 'modal');
    var cerrar = function () { overlay.remove(); };
    modal.appendChild(window.cabeceraModal({ titulo: o.titulo, sinCierre: true }));
    var cuerpo = el('div', 'modal-body');
    var previa = el('div', 'fusion-previa');
    var aviso = el('div', 'alert error');
    aviso.dataset.rol = 'aviso-borrado-en-bloque';
    cuerpo.appendChild(previa);
    cuerpo.appendChild(aviso);
    modal.appendChild(cuerpo);

    var pie = el('div', 'modal-footer');
    // Los botones, en la forma que lee el censo de clases de botón (SCRUM-352): `createElement(tag,
    // 'clases', texto)` con las clases LITERALES en la llamada. Es `el` con el nombre del helper de las
    // vistas; local a `abrir`, no pisa el global.
    var createElement = el;
    var boton = function (b, accion) { b.type = 'button'; b.dataset.accion = accion; return b; };
    var cancelar = boton(createElement('button', 'btn btn-secondary', C.cancelar), 'cancelar-borrado-en-bloque');
    var confirmar = boton(createElement('button', 'btn btn-danger', C.confirmar), 'confirmar-borrado-en-bloque');
    confirmar.disabled = true;
    var cerrarBtn = boton(createElement('button', 'btn btn-secondary', C.cerrar), 'cerrar-borrado-en-bloque');
    cerrarBtn.hidden = true;
    pie.appendChild(cancelar);
    pie.appendChild(confirmar);
    pie.appendChild(cerrarBtn);
    modal.appendChild(pie);

    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) cerrar(); });
    cancelar.addEventListener('click', cerrar);
    cerrarBtn.addEventListener('click', cerrar);

    // `true` sólo con una previa que borre alguno en pantalla: el botón desactivado Y el clic que no llama.
    var listo = false;
    var mostrarError = function (texto) { aviso.textContent = texto || ''; };

    function pintar(p) {
      previa.innerHTML = '';
      var f = frasesDeLaPrevia(p, T);
      if (f.seBorran) previa.appendChild(el('p', 'fusion-linea fusion-contados', f.seBorran));
      if (f.enUso) {
        previa.appendChild(el('h4', 'fusion-previa-titulo', f.enUso));
        var ul = el('ul', 'borrado-bloque-lista');
        lista(p.enUso).forEach(function (c) {
          var li = el('li');
          li.appendChild(el('span', 'borrado-bloque-nombre', c && c.nombre ? c.nombre : ''));
          var motivos = rotulosDeMotivos(c && c.motivos);
          if (motivos.length) li.appendChild(el('span', 'borrado-bloque-motivos', motivos.join(' · ')));
          ul.appendChild(li);
        });
        previa.appendChild(ul);
      }
      if (f.ninguno) {
        // Con clase de color: un `.alert` sin ella NO se pinta (styles.css, «Sin clase de color… no ocupa espacio»).
        previa.appendChild(el('div', 'alert warning', f.ninguno));
        listo = false;
        confirmar.disabled = true;
        confirmar.hidden = true;
        cancelar.hidden = true;
        cerrarBtn.hidden = false;
        return;
      }
      previa.appendChild(el('p', 'fusion-irreversible', C.irreversible));
      listo = true;
      confirmar.disabled = false;
    }

    confirmar.addEventListener('click', function () {
      if (!listo) return;
      listo = false;
      confirmar.disabled = true;
      cancelar.disabled = true;
      mostrarError('');
      o.ejecutar().then(function (r) {
        cerrar();
        o.alTerminar(r);
      }, function (err) {
        // Puede que una parte entrara antes del fallo: quien abrió recarga y la lista dice la verdad.
        cancelar.disabled = false;
        mostrarError(window.mensajeParaPersona(err, C.generico));
        if (typeof o.alFallar === 'function') o.alFallar(err);
      });
    });

    o.previa().then(pintar, function (err) { mostrarError(window.mensajeParaPersona(err, C.generico)); });
  }

  var api = {
    TEXTOS_SELECCION: TEXTOS_SELECCION,
    TEXTOS_IMPORTACION: TEXTOS_IMPORTACION,
    frasesDeLaPrevia: frasesDeLaPrevia,
    fraseDelHecho: fraseDelHecho,
    abrir: abrir,
  };
  if (typeof window !== 'undefined') window.borradoEnBloque = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
