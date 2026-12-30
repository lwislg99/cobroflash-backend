// public/dashboard/js/parteLista.js — SCRUM-2198 (tarea 10) · LA LISTA DE COMPROBACIÓN EN LA HOJA DEL PARTE
//
// Un parte de revisión trae `checklist` en `GET /admin/partes/:id`; los demás no, y aquí no se pinta nada. Cada
// punto se contesta «Bien», «Mal» o «No aplica», con nota y fotos si hacen falta. `parteDetailView.js` llama a:
//   · `parteLista.pintar(parte, editable)` — el HTML; `''` si el parte no lleva lista.
//   · `parteLista.atar(contenedor, parte, o)` — el cable. Devuelve lo que la firma necesita saber, o `null`.
//   · `parteLista.algoContestado(parte)`, `parteLista.paraFirmar(parte)` y `parteLista.sinSubirAlFirmar(parte)`.
//   · `parteLista.haSubido(parteId, sube, r)` — la firma ha subido con ella lo que faltaba (`colaDeFirmas.js`).
//
// LO QUE SE VE = lo que dijo el servidor + los CAMBIOS que aún no ha confirmado, punto a punto. Un guardado manda
// la lista entera (así la pide la ruta), en la fila de guardados del parte y armada cuando le toca: dos seguidos no
// se pisan. Al confirmarse se quitan solo los cambios que viajaron; lo tocado entre medias sigue pendiente.
// Los cambios se copian al móvil: ni sin cobertura ni al recargar se pierde lo contestado.
(function () {
  'use strict';

  // Firmados: `docs/microcopy/2026-12-27-SCRUM-2198-lista-en-pantalla-del-parte.md`, `puntoCambiado` y `guardadoEnYaqu` en
  // `2026-12-27-SCRUM-2198-dos-moviles.md`. Lo que ya existía se LEE de donde está firmado
  // («Quitar», «Añadir», «No se ha podido guardar…» y «📷 Hacer o elegir foto»).
  var TEXTOS_LISTA = {
    bien: 'Bien',
    mal: 'Mal',
    noAplica: 'No aplica',
    sinContestar: 'Sin contestar',
    notaOFoto: 'Nota o foto',
    nota: 'Nota',
    notaDeUnMal: 'Escribe qué falla. Sin nota, el punto sigue sin contestar.',
    quitarRespuesta: 'Quitar respuesta',
    quitarFotoDelPunto: 'Quitar la foto de este punto',
    verFoto: 'Ver la foto',
    faltaUno: 'Falta 1 de {total}',
    faltanVarios: 'Faltan {n} de {total}',
    todoContestado: 'Todo contestado',
    siguiente: 'Siguiente',
    siguienteSinContestar: 'Siguiente sin contestar',
    llevas: '{n} de {total}',
    piezas: 'Piezas cambiadas',
    pieza: 'Pieza',
    cantidad: 'Cantidad',
    deQue: '¿De qué equipo?',
    deLaInstalacion: 'De la instalación',
    cantidadMal: 'La cantidad tiene que ser mayor que 0 y no pasar de 9.999.',
    sinSubir: 'No se ha podido guardar en YaQu. Queda en este móvil y lo volvemos a intentar mientras tengas el parte abierto.',
    sinSubirNiCopia: 'No se ha podido guardar en YaQu. No cierres el parte: lo volvemos a intentar.',
    yaFirmado: 'El parte ya está firmado. Lo último que marcaste en la lista no se ha guardado.',
    fotoQuitada: 'Una foto de la lista ya no está en el parte y la hemos quitado del punto.',
    demasiadasPiezas: 'No caben más de 100 piezas.',
    listaCambiada: 'La lista no se ha podido guardar. Sal del parte y vuelve a abrirlo: lo que has marcado sigue en este móvil.',
    puntoCambiado: 'Este punto ha cambiado mientras lo contestabas. Mira lo que hay y elige.',
    guardadoEnYaqu: 'Guardado en YaQu',
    paraFirmar: '{bien} bien · {mal} mal · {noAplica} no aplica · {sin} sin contestar',
  };
  var RESULTADOS = [
    { valor: 'bien', texto: TEXTOS_LISTA.bien },
    { valor: 'mal', texto: TEXTOS_LISTA.mal },
    { valor: 'no_aplica', texto: TEXTOS_LISTA.noAplica },
  ];
  /** Los rechazos de la ruta por lo que se mandó (`{ error, donde }`). Reintentar solo daría el mismo no. */
  var TEXTO_POR_CODIGO = {
    piezas_no_validas: TEXTOS_LISTA.demasiadasPiezas,
    cantidad_no_valida: TEXTOS_LISTA.cantidadMal,
    fotos_no_validas: TEXTOS_LISTA.listaCambiada,
    forma_no_valida: TEXTOS_LISTA.listaCambiada,
    casilla_no_valida: TEXTOS_LISTA.listaCambiada,
    casilla_repetida: TEXTOS_LISTA.listaCambiada,
    resultado_no_valido: TEXTOS_LISTA.listaCambiada,
    nota_no_valida: TEXTOS_LISTA.listaCambiada,
    elemento_no_valido: TEXTOS_LISTA.listaCambiada,
    descripcion_no_valida: TEXTOS_LISTA.listaCambiada,
  };
  /** Los mismos topes que el servidor (`listasDeAlarmas.ts`). */
  var NOTA_MAX = 500;
  var PIEZA_MAX = 160;
  var CANTIDAD_MAX = 9999;
  var CADA_CUANTO_SE_REINTENTA_MS = 30000;
  var VIDA_DE_LA_COPIA_MS = 7 * 24 * 60 * 60 * 1000;

  function esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function poner(plantilla, valores) {
    return plantilla.replace(/\{(\w+)\}/g, function (_, k) { return valores[k]; });
  }
  /** El rótulo firmado de lo que aún no está en YaQu (`estadoFirma.js`, SCRUM-356). */
  function soloEnEsteMovil() { return ((window.TEXTO_FIRMA || {})[window.FIRMA_SOLO_EN_ESTE_MOVIL] || {}).etiqueta || ''; }
  function firmado(clave) { return (window.PARTE_TEXTOS || {})[clave] || ''; }

  function listaDe(parte) {
    var l = parte && parte.checklist;
    return l && Array.isArray(l.items) && Array.isArray(l.casillas) && l.casillas.length ? l : null;
  }
  function claveDe(c) { return c.puntoId + '/' + (c.elementoId === null || c.elementoId === undefined ? '' : c.elementoId); }
  function vacia(c) { return { puntoId: c.puntoId, elementoId: c.elementoId, resultado: null, nota: null, fotos: [] }; }
  /** La regla del servidor (`contestado`, listasDeAlarmas.ts): un «mal» sin nota sigue pendiente. */
  function contestada(r) {
    return !!r && !r.choque && !!r.resultado && (r.resultado !== 'mal' || !!(r.nota && r.nota.trim()));
  }
  /** Lo que cuenta de un punto para YaQu, con la nota como él la guarda. */
  function loQueViaja(r) { return { resultado: r.resultado, nota: (r.nota && r.nota.trim()) || null, fotos: r.fotos }; }
  function dicenLoMismo(a, b) {
    var x = loQueViaja(a);
    var y = loQueViaja(b);
    return x.resultado === y.resultado && x.nota === y.nota;
  }
  function porClave(respuestas) {
    var m = {};
    (respuestas || []).forEach(function (r) { m[claveDe(r)] = r; });
    return m;
  }

  // ── LO QUE AÚN NO HA LLEGADO A YAQU ─────────────────────────────────────────────────────────────
  // Uno por parte, y sobrevive a un repintado de la ficha. Al móvil van solo los cambios y las piezas. `vista` es la
  // ficha que está en pantalla y `enVuelo` el guardado en marcha: puede acabar cuando ya se ha repintado.
  //
  // SCRUM-2198p · otro móvil puede tener el mismo parte. Cada cambio lleva `antes`, lo que había en YaQu al tocarlo:
  // con eso el servidor junta lo de los dos. Si los dos contestaron lo mismo de otra forma, el cambio queda con `choque` y no
  // se manda hasta que la persona elige.
  var MEMORIA = {};

  function idDelParte(parteId) {
    var n = Number(parteId);
    return Number.isInteger(n) && n > 0 ? n : null;
  }
  function nuevaMemoria() {
    return { cambios: {}, piezas: null, piezasAntes: null, piezaNueva: null, secciones: null, detalles: {}, sitio: null, vista: null, enVuelo: null };
  }
  function haySinGuardar(m) { return Object.keys(m.cambios).length > 0 || m.piezas !== null; }
  function hayQueMandar(m) { return m.piezas !== null || Object.keys(m.cambios).some(function (k) { return !m.cambios[k].choque; }); }
  /**
   * Casa lo pendiente con lo que hay en YaQu. Una copia de antes de SCRUM-2198p no trae `antes`: si allí no hay nada, o
   * hay lo mismo, sube; si hay otra cosa no se sabe quién fue el último, y se pregunta.
   */
  function casar(lista, m) {
    var guardadas = porClave(lista.respuestas);
    Object.keys(m.cambios).forEach(function (k) {
      var c = m.cambios[k];
      var hay = guardadas[k];
      if (c.antes === undefined) {
        c.antes = hay ? Object.assign(loQueViaja(hay), { fotos: [] }) : null;
        if (hay) c.choque = true;
      }
      if (c.choque && dicenLoMismo(c, hay || vacia(c))) delete c.choque;
    });
    if (m.piezas && !m.piezasAntes) m.piezasAntes = []; // de esas solo se sabe que están: se suman, no quitan ninguna
  }
  /** SCRUM-2198z · la regla es la del parte (`parteDetailView.js`): la misma para todo lo que se queda en el móvil. */
  function deOtraCuenta(g) { return typeof window.parteEsDeOtraCuenta === 'function' && window.parteEsDeOtraCuenta(g); }
  /** La copia de esta cuenta no pisa la de otra: el sitio lo dice la ficha, que guarda igual lo dictado. */
  function sitioDeLaCopia(parteId) {
    var n = idDelParte(parteId);
    return typeof window.parteSitioEnEsteMovil === 'function' ? window.parteSitioEnEsteMovil('yaqu_parte_lista_', n) : n;
  }
  function memoriaDe(parteId) {
    if (MEMORIA[parteId]) return MEMORIA[parteId];
    var m = nuevaMemoria();
    var n = sitioDeLaCopia(parteId);
    try {
      var g = n === null ? null : JSON.parse(window.localStorage.getItem(`yaqu_parte_lista_${n}`) || 'null');
      if (g && Number(g.guardadoEn) > Date.now() - VIDA_DE_LA_COPIA_MS) {
        m.cambios = g.cambios || {};
        m.piezas = Array.isArray(g.piezas) ? g.piezas : null;
        m.piezasAntes = Array.isArray(g.piezasAntes) ? g.piezasAntes : null;
        m.piezaNueva = g.piezaNueva || null;
      }
    } catch (e) { /* sin almacén: no hay nada que recuperar */ }
    MEMORIA[parteId] = m;
    return m;
  }
  /** Deja en el móvil lo que falta por subir. `false` si el móvil no lo admite: entonces no se dice que está. */
  function copiarAlMovil(parteId, m) {
    var n = sitioDeLaCopia(parteId);
    if (n === null || (typeof window.sesionCerradaEnEsteMovil === 'function' && window.sesionCerradaEnEsteMovil())) return false;
    try {
      if (!haySinGuardar(m) && !m.piezaNueva) { window.localStorage.removeItem(`yaqu_parte_lista_${n}`); return true; }
      window.localStorage.setItem(`yaqu_parte_lista_${n}`, JSON.stringify({
        cambios: m.cambios, piezas: m.piezas, piezasAntes: m.piezasAntes, piezaNueva: m.piezaNueva, guardadoEn: Date.now(),
        cuenta: (typeof window.cuentaDeEsteMovil === 'function' && window.cuentaDeEsteMovil()) || undefined,
      }));
      return true;
    } catch (e) { return false; }
  }

  /** SCRUM-2198t · ¿queda algo de alguna lista sin subir? Lo de la memoria, y lo que otro día se quedó en este móvil. Solo mira. */
  function quedaSinSubir() {
    if (Object.keys(MEMORIA).some(function (id) { return haySinGuardar(MEMORIA[id]) || !!MEMORIA[id].piezaNueva; })) return true;
    return window.parteGuardadoEnEsteMovil('yaqu_parte_lista_', function (g) {
      if (deOtraCuenta(g)) return false;
      return Object.keys(g.cambios || {}).length > 0 || Array.isArray(g.piezas) || !!g.piezaNueva;
    });
  }

  /** ¿Dicen lo mismo, también en las fotos? */
  function sonIguales(a, b) { return dicenLoMismo(a, b) && a.fotos.slice().sort().join() === b.fotos.slice().sort().join(); }
  function mismasPiezas(a, b) {
    var claves = function (ps) { return (ps || []).map(function (p) { return JSON.stringify([p.elementoId, p.descripcion, p.cantidad]); }).sort().join(); };
    return claves(a) === claves(b);
  }
  /** SCRUM-2198ae · ¿queda algo que NO esté ya en YaQu? La firma puede haberlo subido por su cuenta. */
  function quedaAlgoDistinto(lista, m) {
    var guardadas = porClave(lista.respuestas);
    return Object.keys(m.cambios).some(function (k) { return !sonIguales(m.cambios[k], guardadas[k] || vacia(m.cambios[k])); })
      || (m.piezas !== null && !mismasPiezas(m.piezas, lista.piezas));
  }

  /** Lo que se ve: lo del servidor con lo pendiente encima. Un cambio de un punto que ya no toca no cuenta. */
  function vistaDe(lista, m) {
    var guardadas = porClave(lista.respuestas);
    var ver = {};
    lista.casillas.forEach(function (c) {
      var k = claveDe(c);
      ver[k] = m.cambios[k] || guardadas[k] || vacia(c);
    });
    return ver;
  }

  // ── PINTAR ──────────────────────────────────────────────────────────────────────────────────────
  function nombreDe(e) { return e ? e.nombre + (e.ubicacion ? ' · ' + e.ubicacion : '') : ''; }

  /**
   * Las secciones, en el orden de la lista. Dentro, los puntos de la instalación uno a uno y los que se repiten,
   * por equipo: con un solo punto repetido, el equipo es el renglón y el punto se dice una vez, encima.
   */
  function seccionesDe(lista) {
    var equipos = {};
    (lista.elementos || []).forEach(function (e) { equipos[e.id] = e; });
    var porPunto = {};
    lista.casillas.forEach(function (c) { (porPunto[c.puntoId] = porPunto[c.puntoId] || []).push(c); });
    var secciones = [];
    lista.items.forEach(function (p) {
      var s = secciones.filter(function (x) { return x.nombre === p.seccion; })[0];
      if (!s) { s = { nombre: p.seccion, grupos: [], claves: [], repetidos: [] }; secciones.push(s); }
      var suyas = porPunto[p.id] || [];
      if (suyas.some(function (c) { return c.elementoId !== null; })) {
        // Los repetidos de la sección van juntos, donde salió el primero: se comprueba equipo a equipo.
        if (!s.repetidos.length) s.grupos.push({ repetidos: s.repetidos });
        s.repetidos.push({ punto: p, casillas: suyas });
      } else {
        suyas.forEach(function (c) { s.grupos.push({ filas: [{ casilla: c, titulo: p.texto, nombre: p.texto }] }); });
      }
    });
    secciones.forEach(function (s) {
      s.grupos = s.grupos.reduce(function (todos, g) {
        if (!g.repetidos) return todos.concat([g]);
        if (g.repetidos.length === 1) {
          var unico = g.repetidos[0];
          return todos.concat([{
            rotulo: unico.punto.texto,
            filas: unico.casillas.map(function (c) {
              var n = nombreDe(equipos[c.elementoId]);
              return { casilla: c, titulo: n, nombre: unico.punto.texto + ', ' + n };
            }),
          }]);
        }
        return todos.concat((lista.elementos || []).map(function (e) {
          return {
            rotulo: nombreDe(e),
            filas: g.repetidos.reduce(function (f, r) {
              return f.concat(r.casillas.filter(function (c) { return c.elementoId === e.id; }).map(function (c) {
                return { casilla: c, titulo: r.punto.texto, nombre: r.punto.texto + ', ' + nombreDe(e) };
              }));
            }, []),
          };
        }).filter(function (x) { return x.filas.length; }));
      }, []);
      s.grupos.forEach(function (g) { g.filas.forEach(function (f) { s.claves.push(claveDe(f.casilla)); }); });
    });
    return secciones;
  }

  function idDeFila(clave) { return 'parte-lista-' + clave.replace(/[^a-z0-9-]/gi, '_'); }

  function pintarFotos(r, editable, nombre) {
    if (!r.fotos.length) return '';
    return '<ul class="parte-lista-fotos">' + r.fotos.map(function (id) {
      return '<li><button type="button" class="parte-foto-mini" data-lista-foto-ver="' + esc(id) + '" aria-label="' +
        esc(TEXTOS_LISTA.verFoto + ': ' + nombre) + '"><img src="/admin/attachments/' + Number(id) + '" alt="" loading="lazy"></button>' +
        (editable ? '<button type="button" class="parte-foto-quitar" data-lista-foto-quitar="' + esc(id) + '" aria-label="' +
          esc(TEXTOS_LISTA.quitarFotoDelPunto + ': ' + nombre) + '">' + esc(firmado('tramoQuitar')) + '</button>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  /** La nota y las fotos de un punto. Solo se arma para el que se abre: con setenta puntos, no están las setenta. */
  function pintarDetalle(clave, r, nombre) {
    var id = idDeFila(clave);
    return '<label class="parte-campo-rotulo" for="' + id + '-nota">' + esc(TEXTOS_LISTA.nota) + '</label>' +
      '<textarea class="parte-lista-nota" id="' + id + '-nota" data-lista-nota="1" rows="2" maxlength="' + NOTA_MAX + '"' +
      ' aria-describedby="' + id + '-pista">' + esc(r.nota || '') + '</textarea>' +
      '<p class="parte-lista-pista" id="' + id + '-pista" data-lista-pista="1"' + (r.resultado === 'mal' ? '' : ' hidden') + '>' +
      esc(TEXTOS_LISTA.notaDeUnMal) + '</p>' +
      '<div data-lista-fotos="1">' + pintarFotos(r, true, nombre) + '</div>' +
      '<p class="parte-lista-aviso" data-lista-foto-aviso="1" role="alert" hidden></p>' +
      '<div class="parte-lista-acciones">' +
      '<button type="button" class="parte-lista-accion" data-lista-foto="1">' + esc((window.PARTE_FOTOS_TEXTOS || {}).hacerFoto) + '</button>' +
      '<button type="button" class="parte-lista-accion" data-lista-borrar="1"' + (r.resultado ? '' : ' hidden') + '>' +
      esc(TEXTOS_LISTA.quitarRespuesta) + '</button></div>';
  }

  /** Los dos contestaron este punto de otra forma: lo que hay en YaQu y lo de aquí, y se pulsa lo que vale. */
  function pintarChoque(clave, r, hay) {
    var id = idDeFila(clave);
    var opcion = function (de, x, rotulo) {
      return '<button type="button" class="parte-lista-elegir" data-lista-elegir="' + de + '" aria-describedby="' + id + '-choque">' +
        '<span class="parte-lista-dicho" data-resultado="' + esc(x.resultado || '') + '">' + esc(textoDe(x)) + '</span>' +
        ' <span class="parte-lista-de">' + esc(rotulo) + '</span>' +
        (x.nota ? ' <span class="parte-lista-nota-fija">' + esc(x.nota) + '</span>' : '') + '</button>';
    };
    return '<div class="parte-lista-choque" data-lista-choque="1" data-parte-campo-no-guardado="checklist">' +
      '<p class="parte-lista-aviso" id="' + id + '-choque" role="alert" tabindex="-1">' + esc(TEXTOS_LISTA.puntoCambiado) + '</p>' +
      '<div class="parte-lista-elecciones">' + opcion('suya', hay, TEXTOS_LISTA.guardadoEnYaqu) + opcion('mia', r, soloEnEsteMovil()) + '</div></div>';
  }
  function textoDe(r) {
    var suyo = RESULTADOS.filter(function (x) { return x.valor === r.resultado; })[0];
    return suyo ? suyo.texto : TEXTOS_LISTA.sinContestar;
  }

  function pintarFila(f, r, hay, editable, abierto) {
    var clave = claveDe(f.casilla);
    if (!editable) {
      return '<li class="parte-lista-punto parte-lista-punto-fijo" data-lista-casilla="' + esc(clave) + '">' +
        '<span class="parte-lista-texto">' + esc(f.titulo) + '</span> ' +
        '<span class="parte-lista-dicho" data-resultado="' + esc(r.resultado || '') + '">' + esc(textoDe(r)) + '</span>' +
        (r.nota ? '<p class="parte-lista-nota-fija">' + esc(r.nota) + '</p>' : '') + pintarFotos(r, false, f.nombre) + '</li>';
    }
    return '<li class="parte-lista-punto" data-lista-casilla="' + esc(clave) + '" data-lista-nombre="' + esc(f.nombre) + '">' +
      dentroDeLaFila(f, r, hay, abierto) + '</li>';
  }
  /** Lo de dentro de un punto que se puede contestar. Aparte, porque cambia solo cuando llega lo de otro móvil. */
  function dentroDeLaFila(f, r, hay, abierto) {
    var clave = claveDe(f.casilla);
    var id = idDeFila(clave);
    var texto = '<span class="parte-lista-texto">' + esc(f.titulo) + '</span>';
    if (r.choque) return texto + pintarChoque(clave, r, hay || vacia(f.casilla));
    return texto +
      '<div class="parte-lista-controles"><div class="parte-lista-opciones" role="radiogroup" aria-label="' + esc(f.nombre) + '">' +
      RESULTADOS.map(function (x) {
        return '<label class="parte-lista-opcion" data-resultado="' + x.valor + '"><input type="radio" name="' + id + '" value="' + x.valor + '"' +
          (r.resultado === x.valor ? ' checked' : '') + '><span>' + esc(x.texto) + '</span></label>';
      }).join('') + '</div>' +
      '<button type="button" class="parte-lista-mas" data-lista-mas="1" aria-expanded="' + (abierto ? 'true' : 'false') + '" aria-controls="' + id +
      '-detalle" aria-label="' + esc(TEXTOS_LISTA.notaOFoto + ': ' + f.nombre) + '"' + (r.nota || r.fotos.length ? ' data-lista-lleva="1"' : '') + '>' +
      esc(TEXTOS_LISTA.notaOFoto) + '</button></div>' +
      '<div class="parte-lista-detalle" id="' + id + '-detalle" data-lista-detalle="1"' + (abierto ? '' : ' hidden') + '>' +
      (abierto ? pintarDetalle(clave, r, f.nombre) : '') + '</div>';
  }

  function piezasDe(lista, m) { return m.piezas || lista.piezas || []; }
  function pintarPiezas(lista, m, editable) {
    var equipos = lista.elementos || [];
    var piezas = piezasDe(lista, m);
    if (!editable && !piezas.length) return '';
    var nueva = m.piezaNueva || {};
    return '<h5 class="parte-lista-subtitulo">' + esc(TEXTOS_LISTA.piezas) + '</h5>' +
      (piezas.length ? '<ul class="parte-lista-piezas-puestas">' + piezas.map(function (p, i) {
        var de = equipos.filter(function (e) { return e.id === p.elementoId; })[0];
        var dicho = String(p.cantidad).replace('.', ',') + ' × ' + p.descripcion;
        return '<li><span>' + esc(dicho) + (de ? ' <span class="parte-lista-de">' + esc(nombreDe(de)) + '</span>' : '') + '</span>' +
          (editable ? '<button type="button" class="parte-tarea-quitar" data-lista-pieza-quitar="' + i + '" aria-label="' +
            esc(firmado('tramoQuitar') + ': ' + dicho) + '">' + esc(firmado('tramoQuitar')) + '</button>' : '') + '</li>';
      }).join('') + '</ul>' : '') +
      (editable
        ? '<div class="parte-lista-pieza-nueva">' +
          '<label><span class="parte-campo-rotulo">' + esc(TEXTOS_LISTA.pieza) + '</span>' +
          '<input type="text" data-lista-pieza="descripcion" maxlength="' + PIEZA_MAX + '" autocomplete="off" value="' + esc(nueva.descripcion || '') + '"></label>' +
          '<label><span class="parte-campo-rotulo">' + esc(TEXTOS_LISTA.cantidad) + '</span>' +
          '<input type="number" data-lista-pieza="cantidad" inputmode="decimal" min="0" max="' + CANTIDAD_MAX + '" step="any" value="' + esc(nueva.cantidad || '1') + '"></label>' +
          (equipos.length
            ? '<label class="parte-lista-pieza-de"><span class="parte-campo-rotulo">' + esc(TEXTOS_LISTA.deQue) + '</span><select data-lista-pieza="elementoId">' +
              '<option value="">' + esc(TEXTOS_LISTA.deLaInstalacion) + '</option>' + equipos.map(function (e) {
                return '<option value="' + esc(e.id) + '"' + (String(nueva.elementoId) === String(e.id) ? ' selected' : '') + '>' + esc(nombreDe(e)) + '</option>';
              }).join('') + '</select></label>'
            : '') +
          '<button type="button" class="parte-lista-accion" data-lista-pieza-anadir="1">' + esc(firmado('aManoAnadir')) + '</button></div>' +
          '<p class="parte-lista-aviso" data-lista-pieza-aviso="1" role="alert" hidden></p>'
        : '');
  }

  function cuantas(claves, ver) { return claves.filter(function (k) { return contestada(ver[k]); }).length; }
  function textoDeLoQueFalta(faltan, total) {
    if (!faltan) return TEXTOS_LISTA.todoContestado;
    return poner(faltan === 1 ? TEXTOS_LISTA.faltaUno : TEXTOS_LISTA.faltanVarios, { n: faltan, total: total });
  }

  function pintar(parte, editable) {
    var lista = listaDe(parte);
    if (!lista) return '';
    var m = editable ? memoriaDe(parte.id) : nuevaMemoria();
    casar(lista, m);
    var guardadas = porClave(lista.respuestas);
    var ver = vistaDe(lista, m);
    var secciones = seccionesDe(lista);
    var total = lista.casillas.length;
    var hechas = cuantas(Object.keys(ver), ver);
    // Se abre la primera sección con algo pendiente. Firmado, las que tienen algo que mirar.
    var primera = secciones.filter(function (s) { return cuantas(s.claves, ver) < s.claves.length; })[0];
    if (editable && !m.secciones) { m.secciones = {}; if (primera) m.secciones[primera.nombre] = true; }
    return '<section class="parte-lista" data-parte-lista="1" aria-labelledby="parte-lista-titulo">' +
      '<h4 class="parte-lista-titulo" id="parte-lista-titulo">' + esc(lista.nombre) + '</h4>' +
      (lista.instalacion ? '<p class="parte-lista-instalacion">' + esc(nombreDe(lista.instalacion)) + '</p>' : '') +
      secciones.map(function (s, i) {
        var abierta = editable ? !!m.secciones[s.nombre]
          : s.claves.some(function (k) { return !contestada(ver[k]) || ver[k].resultado === 'mal'; });
        return '<details class="parte-plegable" data-lista-seccion="' + i + '"' + (abierta ? ' open' : '') + '><summary class="parte-plegable-cabeza">' +
          '<span class="parte-plegable-titulo">' + esc(s.nombre) + '</span><span class="parte-plegable-resumen" data-lista-llevas="1">' +
          esc(poner(TEXTOS_LISTA.llevas, { n: cuantas(s.claves, ver), total: s.claves.length })) + '</span></summary>' +
          s.grupos.map(function (g) {
            return (g.rotulo ? '<p class="parte-lista-comun">' + esc(g.rotulo) + '</p>' : '') + '<ul class="parte-lista-puntos">' +
              g.filas.map(function (f) { return pintarFila(f, ver[claveDe(f.casilla)], guardadas[claveDe(f.casilla)], editable, !!m.detalles[claveDe(f.casilla)]); }).join('') + '</ul>';
          }).join('') + '</details>';
      }).join('') +
      '<div class="parte-lista-piezas" data-lista-piezas="1">' + pintarPiezas(lista, m, editable) + '</div>' +
      (editable
        ? '<input type="file" accept="image/*" data-lista-fichero="1" hidden>' +
          '<div class="parte-lista-barra"><p class="parte-lista-faltan" data-lista-faltan="1" role="status">' +
          esc(textoDeLoQueFalta(total - hechas, total)) + '</p>' +
          '<button type="button" class="parte-lista-siguiente" data-lista-siguiente="1" aria-label="' + esc(TEXTOS_LISTA.siguienteSinContestar) + '"' + (hechas === total ? ' hidden' : '') + '>' +
          esc(TEXTOS_LISTA.siguiente) + '</button></div>'
        : '<p class="parte-lista-faltan">' + esc(textoDeLoQueFalta(total - hechas, total)) + '</p>') +
      '</section>';
  }

  /** Los cambios que se pueden mandar: todos menos los que esperan a que se elija. */
  function losQueViajan(m) {
    var enviados = {};
    Object.keys(m.cambios).forEach(function (k) { if (!m.cambios[k].choque) enviados[k] = m.cambios[k]; });
    return enviados;
  }
  function cuerpoPara(lista, m, enviados) {
    var cuerpo = {
      respuestas: lista.casillas.filter(function (c) { return enviados[claveDe(c)]; }).map(function (c) {
        var r = enviados[claveDe(c)];
        return Object.assign({ puntoId: c.puntoId, elementoId: c.elementoId, antes: r.antes }, loQueViaja(r));
      }),
    };
    if (m.piezas !== null) { cuerpo.piezas = m.piezas; cuerpo.piezasAntes = m.piezasAntes; }
    return cuerpo;
  }

  // ── EL CABLE ────────────────────────────────────────────────────────────────────────────────────
  /**
   * `o`: `pedir` · `enOrden(fn)`, la fila de guardados del parte · `alGuardar(r)`, lo que contestó el servidor ·
   * `releer()`, repinta la ficha · `fotos`, lo que devuelve `parteAtarFotos` · `visita`, lo que dura de un repintado a otro ·
   * `decirSiSeHaIdo(texto, e)`, lo no guardado, si ya no se ve el parte (SCRUM-1762ca).
   */
  function atar(contenedor, parte, o) {
    var lista = listaDe(parte);
    var sec = lista && contenedor.querySelector ? contenedor.querySelector('[data-parte-lista]') : null;
    if (!sec) return null;
    var fotosDelParte = function () { return (o.fotos && o.fotos.actuales()) || []; };
    var verFoto = function (id, boton) {
      var foto = fotosDelParte().filter(function (f) { return String(f.id) === String(id); })[0] || { id: Number(id) };
      if (typeof window.abrirVisorDeFotos === 'function') window.abrirVisorDeFotos([foto], 0, boton);
    };
    var avisoDeSubida = null;
    // `data-parte-campo-no-guardado` es lo que mira «Firmar»: con un aviso nuevo, no pone el pad encima.
    var avisar = function (texto, pendiente) {
      if (avisoDeSubida) avisoDeSubida.remove();
      avisoDeSubida = null;
      if (!texto) return;
      avisoDeSubida = document.createElement('p');
      avisoDeSubida.className = 'parte-lista-aviso';
      avisoDeSubida.setAttribute('role', 'alert');
      avisoDeSubida.setAttribute('data-lista-aviso', '1');
      if (pendiente) avisoDeSubida.setAttribute('data-parte-campo-no-guardado', 'checklist');
      avisoDeSubida.textContent = texto;
      var barra = sec.querySelector('.parte-lista-barra');
      if (barra) barra.insertBefore(avisoDeSubida, barra.firstChild);
      else sec.insertBefore(avisoDeSubida, sec.firstChild);
    };

    var m = memoriaDe(parte.id);
    if (!(parte.puedeEditarContenido && parte.puedeEditarContenido.ok)) {
      sec.addEventListener('click', function (e) {
        var ver = e.target.closest('[data-lista-foto-ver]');
        if (ver) verFoto(ver.getAttribute('data-lista-foto-ver'), ver);
      });
      // Se firmó con algo de aquí sin subir: ya no cabe, y se dice.
      var perdido = quedaAlgoDistinto(lista, m);
      m = nuevaMemoria();
      copiarAlMovil(parte.id, m);
      delete MEMORIA[parte.id];
      // SCRUM-2198ae · la copia se borra aquí, y la ficha se repinta más veces: si una firma entra y la otra no, dos seguidas.
      if (perdido && o.visita) o.visita.listaSinGuardar = true;
      perdido = perdido || !!(o.visita && o.visita.listaSinGuardar);
      if (perdido) avisar(TEXTOS_LISTA.yaFirmado);
      return null;
    }

    var secciones = seccionesDe(lista);
    var claves = secciones.reduce(function (t, s) { return t.concat(s.claves); }, []);
    var filas = {};
    var comoSePinta = {};
    secciones.forEach(function (s) { s.grupos.forEach(function (g) { g.filas.forEach(function (f) { comoSePinta[claveDe(f.casilla)] = f; }); }); });
    Array.prototype.forEach.call(sec.querySelectorAll('[data-lista-casilla]'), function (n) { filas[n.getAttribute('data-lista-casilla')] = n; });
    var detallesDeSeccion = sec.querySelectorAll('[data-lista-seccion]');
    var faltan = sec.querySelector('[data-lista-faltan]');
    var siguiente = sec.querySelector('[data-lista-siguiente]');
    var respuesta = function (k) { return vistaDe(listaDe(parte), m)[k]; };
    var sigueEnPantalla = function () { return contenedor.querySelector('[data-parte-lista]') === sec; };

    var contar = function () {
      var ver = vistaDe(listaDe(parte), m);
      var quedan = claves.length - cuantas(claves, ver);
      var texto = textoDeLoQueFalta(quedan, claves.length);
      if (faltan.textContent !== texto) faltan.textContent = texto; // igual no se reescribe: el lector lo repetiría
      siguiente.hidden = !quedan;
      secciones.forEach(function (s, i) {
        detallesDeSeccion[i].querySelector('[data-lista-llevas]').textContent = poner(TEXTOS_LISTA.llevas, { n: cuantas(s.claves, ver), total: s.claves.length });
      });
    };

    // ── Lo que llega de otro móvil ──
    var enYaqu = function (k) { return porClave(listaDe(parte).respuestas)[k]; };
    var foco = function (n) { if (n) n.focus({ preventScroll: true }); };
    var alSalir = null;
    var repintarFila = function (k, yaSalio) {
      var fila = filas[k];
      var en = document.activeElement;
      var dentro = !!(en && en.closest && en.closest('[data-lista-casilla]') === fila);
      // Escribiendo la nota no se le quita de debajo: se enseña al salir de ella.
      if (dentro && !yaSalio && respuesta(k).choque && en.hasAttribute('data-lista-nota')) { alSalir = k; return; }
      var era = !dentro ? '' : en.hasAttribute('data-lista-nota') ? '[data-lista-nota]' : en.hasAttribute('data-lista-mas') ? '[data-lista-mas]' : 'input:checked';
      fila.innerHTML = dentroDeLaFila(comoSePinta[k], respuesta(k), enYaqu(k), !!m.detalles[k]);
      // Al aviso y no a un botón: quien iba a pulsar la barra espaciadora no ha elegido nada.
      if (dentro) foco(fila.querySelector('[data-lista-choque] p') || fila.querySelector(era) || fila.querySelector('input[type="radio"]'));
    };
    /** Lo que enseña la pantalla, para repintar solo lo que cambie: con setenta puntos y la mano encima, no todo. */
    var loQueSeVe = function () {
      var ver = vistaDe(listaDe(parte), m);
      var guardadas = porClave(listaDe(parte).respuestas);
      var puntos = {};
      claves.forEach(function (k) {
        puntos[k] = JSON.stringify([loQueViaja(ver[k]), ver[k].choque ? loQueViaja(guardadas[k] || vacia(ver[k])) : null]);
      });
      return { puntos: puntos, piezas: JSON.stringify(piezasDe(listaDe(parte), m)) };
    };
    var ponerAlDia = function (seVeia) {
      var ahora = loQueSeVe();
      claves.forEach(function (k) {
        if (ahora.puntos[k] === seVeia.puntos[k]) return;
        if (respuesta(k).choque) filas[k].closest('[data-lista-seccion]').setAttribute('open', '');
        repintarFila(k);
      });
      if (ahora.piezas !== seVeia.piezas) {
        var en = document.activeElement;
        var campo = en && en.closest && en.closest('[data-lista-piezas]') === zonaPiezas ? en.getAttribute('data-lista-pieza') || 'descripcion' : '';
        zonaPiezas.innerHTML = pintarPiezas(listaDe(parte), m, true);
        if (campo) foco(campoDePieza(campo));
      }
      contar();
    };

    // ── Guardar ──
    var esperandoTurno = false;
    var reloj = null;
    var loHanPedido = false; // SCRUM-1762ca · lo que sube solo al abrir el parte no avisa fuera de él
    var enElMovil = true;
    var apuntar = function () { enElMovil = copiarAlMovil(parte.id, m); };
    /** Solo lo tocado: lo demás puede haberlo cambiado otro. Un punto vaciado viaja vacío, que es como se borra. */
    var cuerpoDeLaLista = function (enviados) { return cuerpoPara(listaDe(m.vista.parte), m, enviados); };
    var dejarDeReintentar = function () {
      if (reloj) clearInterval(reloj);
      reloj = null;
      window.removeEventListener('online', reintentar);
    };
    function reintentar() {
      if (!sigueEnPantalla()) { dejarDeReintentar(); return; }
      guardarLaLista();
    }
    var volverAIntentarlo = function () {
      if (reloj) return;
      reloj = setInterval(reintentar, CADA_CUANTO_SE_REINTENTA_MS);
      if (reloj && reloj.unref) reloj.unref();
      window.addEventListener('online', reintentar);
    };
    /** Una foto que se quitó del parte desde otro sitio tumbaría todos los guardados: se quita de su punto. */
    var soltarFotosQueNoEstan = async function () {
      var hay = await o.pedir('/admin/partes/' + parte.id + '/fotos');
      if (!Array.isArray(hay)) return false;
      var estan = hay.map(function (f) { return f.id; });
      var ver = vistaDe(listaDe(parte), m);
      var tocadas = claves.filter(function (k) { return ver[k].fotos.some(function (id) { return estan.indexOf(id) === -1; }); });
      tocadas.forEach(function (k) {
        tocar(k, { fotos: ver[k].fotos.filter(function (id) { return estan.indexOf(id) !== -1; }) });
        ponerFotos(k);
      });
      if (tocadas.length) apuntar();
      return tocadas.length > 0;
    };
    /** El 409 de un punto que otro contestó de otra forma. `false` si no dice cuál: entonces es un fallo como los demás. */
    var apuntarChoques = function (datos) {
      var vista = m.vista;
      if (!datos || !datos.checklist || !Array.isArray(datos.puntos)) return false;
      var seVeia = vista.loQueSeVe();
      vista.parte.checklist = datos.checklist;
      var tocados = datos.puntos.filter(function (p) {
        var c = m.cambios[claveDe(p)];
        if (!c) return false;
        c.choque = true;
        return true;
      });
      casar(datos.checklist, m);
      apuntar();
      vista.ponerAlDia(seVeia);
      return tocados.length > 0;
    };
    /** Queda en este móvil, o no: «no cierres el parte» ya no vale, que se ha cerrado. */
    var decirQueNoSubio = function (e) {
      if (loHanPedido) o.decirSiSeHaIdo(enElMovil ? TEXTOS_LISTA.sinSubir : window.PARTE_TEXTOS.noSeGuardoElCambio, e);
    };
    var enviarLista = async function (segundaVez) {
      var enviados = losQueViajan(m);
      var piezasEnviadas = m.piezas;
      try {
        var r = await o.pedir('/admin/partes/' + parte.id, { method: 'PATCH', body: JSON.stringify({ checklist: cuerpoDeLaLista(enviados) }) });
        var vista = m.vista;
        var seVeia = vista.loQueSeVe();
        if (r && r.checklist) vista.parte.checklist = r.checklist;
        // Solo lo que viajó: lo que se ha tocado mientras tanto es otro objeto y sigue pendiente, sobre lo que acaba de entrar.
        Object.keys(enviados).forEach(function (k) {
          if (m.cambios[k] === enviados[k]) delete m.cambios[k];
          else if (m.cambios[k]) m.cambios[k].antes = loQueViaja(enviados[k]);
        });
        m.piezasAntes = m.piezas === piezasEnviadas ? null : piezasEnviadas || m.piezasAntes;
        if (m.piezas === piezasEnviadas) m.piezas = null;
        casar(listaDe(vista.parte), m);
        apuntar();
        vista.alGuardar(r);
        dejarDeReintentar();
        avisar(segundaVez ? TEXTOS_LISTA.fotoQuitada : '');
        vista.ponerAlDia(seVeia);
      } catch (e) {
        var codigo = e && e.code;
        if (codigo === 'punto_cambiado' && apuntarChoques(e.data)) {
          // De ese envío no entró nada: lo que no choca vuelve a salir.
          if (hayQueMandar(m)) { await enviarLista(segundaVez); return; }
          dejarDeReintentar();
          avisar('');
          if (loHanPedido) o.decirSiSeHaIdo(window.PARTE_TEXTOS.noSeGuardoElCambio, e);
          return;
        }
        if (codigo === 'parte_locked' && m.vista.sigueEnPantalla() && await o.releer()) { // repintado: allí se dice que esto no entró
          o.decirSiSeHaIdo(TEXTOS_LISTA.yaFirmado);
          return;
        }
        if (codigo === 'fotos_no_validas' && !segundaVez) {
          var soltadas = false;
          try { soltadas = await soltarFotosQueNoEstan(); } catch (_e) { /* no se pudo mirar: se dice abajo */ }
          if (soltadas) { await enviarLista(true); return; }
        }
        var suyo = Object.prototype.hasOwnProperty.call(TEXTO_POR_CODIGO, codigo) ? TEXTO_POR_CODIGO[codigo] : '';
        if (suyo) dejarDeReintentar(); else volverAIntentarlo();
        avisar(suyo || (enElMovil ? TEXTOS_LISTA.sinSubir : TEXTOS_LISTA.sinSubirNiCopia), true);
        if (codigo === 'parte_locked') o.decirSiSeHaIdo(TEXTOS_LISTA.yaFirmado);
        else if (suyo) o.decirSiSeHaIdo(suyo, e);
        else decirQueNoSubio(e);
      }
    };
    function guardarLaLista() {
      if (esperandoTurno || !hayQueMandar(m)) return;
      esperandoTurno = true;
      // El cuerpo se arma cuando le toca, no ahora: lo que se marque mientras espera va en el mismo envío.
      o.enOrden(async function () {
        await m.enVuelo; // el de la ficha de antes de repintar, si queda alguno
        esperandoTurno = false;
        if (!hayQueMandar(m)) return;
        m.enVuelo = enviarLista(false);
        await m.enVuelo;
      });
    }
    var tocar = function (k, que) {
      var hay = enYaqu(k);
      m.cambios[k] = Object.assign({}, respuesta(k), que, m.cambios[k] ? {} : { antes: hay ? loQueViaja(hay) : null });
    };
    var cambiar = function (k, que) {
      loHanPedido = true;
      tocar(k, que);
      m.sitio = k;
      apuntar();
      contar();
      var fila = filas[k];
      var r = m.cambios[k];
      if (o.alCambiar) o.alCambiar();
      if (r.choque) return; // una foto que acaba de subir: el punto está enseñando las dos respuestas
      var mas = fila.querySelector('[data-lista-mas]');
      if (r.nota || r.fotos.length) mas.setAttribute('data-lista-lleva', '1'); else mas.removeAttribute('data-lista-lleva');
      var pista = fila.querySelector('[data-lista-pista]');
      if (pista) pista.hidden = r.resultado !== 'mal';
      var borrar = fila.querySelector('[data-lista-borrar]');
      if (borrar) borrar.hidden = !r.resultado;
    };

    /** La respuesta es la elegida, tal como se ha enseñado. Las fotos no se eligen: se quedan las de los dos. */
    var elegir = function (k, cual) {
      loHanPedido = true;
      var mia = m.cambios[k];
      var hay = enYaqu(k) || vacia(mia);
      var eran = (mia.antes || vacia(mia)).fotos;
      var fotos = hay.fotos.filter(function (id) { return eran.indexOf(id) === -1 || mia.fotos.indexOf(id) !== -1; })
        .concat(mia.fotos.filter(function (id) { return eran.indexOf(id) === -1 && hay.fotos.indexOf(id) === -1; }));
      delete m.cambios[k];
      var vale = cual === 'mia' ? mia : hay;
      if (cual === 'mia' || JSON.stringify(fotos) !== JSON.stringify(hay.fotos)) tocar(k, { resultado: vale.resultado, nota: vale.nota, fotos: fotos });
      m.sitio = k;
      if (vale.resultado === 'mal' && !contestada(vale)) m.detalles[k] = true;
      apuntar();
      repintarFila(k);
      contar();
      guardarLaLista();
    };

    // ── Un punto ──
    var abrirDetalle = function (k, abierto) {
      var fila = filas[k];
      var detalle = fila.querySelector('[data-lista-detalle]');
      if (abierto && !detalle.firstChild) detalle.innerHTML = pintarDetalle(k, respuesta(k), fila.getAttribute('data-lista-nombre'));
      detalle.hidden = !abierto;
      fila.querySelector('[data-lista-mas]').setAttribute('aria-expanded', abierto ? 'true' : 'false');
      if (abierto) m.detalles[k] = true; else delete m.detalles[k];
    };
    function ponerFotos(k) {
      var hueco = filas[k].querySelector('[data-lista-fotos]');
      if (hueco) hueco.innerHTML = pintarFotos(respuesta(k), true, filas[k].getAttribute('data-lista-nombre'));
    }
    var avisarDeFoto = function (k, texto) {
      var hueco = filas[k].querySelector('[data-lista-foto-aviso]');
      if (hueco) { hueco.textContent = texto || ''; hueco.hidden = !texto; }
    };
    var irAlSiguiente = function () {
      var ver = vistaDe(listaDe(parte), m);
      var desde = claves.indexOf(m.sitio) + 1;
      var k = claves.slice(desde).concat(claves.slice(0, desde)).filter(function (x) { return !contestada(ver[x]); })[0];
      if (!k) return;
      m.sitio = k;
      filas[k].closest('[data-lista-seccion]').setAttribute('open', '');
      var destino = filas[k].querySelector('input[type="radio"]');
      if (ver[k].choque) destino = filas[k].querySelector('[data-lista-elegir]');
      else if (ver[k].resultado === 'mal') { abrirDetalle(k, true); destino = filas[k].querySelector('[data-lista-nota]'); }
      if (filas[k].scrollIntoView) filas[k].scrollIntoView({ block: 'center', behavior: 'instant' });
      destino.focus({ preventScroll: true });
    };

    // ── Piezas ──
    var zonaPiezas = sec.querySelector('[data-lista-piezas]');
    var campoDePieza = function (n) { return zonaPiezas.querySelector('[data-lista-pieza="' + n + '"]'); };
    var ponerPiezas = function (piezas, donde) {
      loHanPedido = true;
      if (m.piezas === null) m.piezasAntes = listaDe(parte).piezas || [];
      m.piezas = piezas;
      apuntar();
      zonaPiezas.innerHTML = pintarPiezas(listaDe(parte), m, true);
      campoDePieza(donde).focus();
      guardarLaLista();
    };
    var anadirPieza = function () {
      var descripcion = campoDePieza('descripcion').value.replace(/\s+/g, ' ').trim();
      var cantidad = Number(campoDePieza('cantidad').value);
      var de = campoDePieza('elementoId');
      var aviso = zonaPiezas.querySelector('[data-lista-pieza-aviso]');
      aviso.hidden = true;
      if (!descripcion) { campoDePieza('descripcion').focus(); return; }
      if (!(cantidad > 0 && cantidad <= CANTIDAD_MAX)) {
        aviso.textContent = TEXTOS_LISTA.cantidadMal;
        aviso.hidden = false;
        campoDePieza('cantidad').focus();
        return;
      }
      m.piezaNueva = null;
      ponerPiezas(piezasDe(listaDe(parte), m).concat([{ elementoId: de && de.value ? Number(de.value) : null, descripcion: descripcion, cantidad: cantidad }]), 'descripcion');
    };

    // ── Los gestos, desde la sección: con setenta puntos, un escuchador y no trescientos ──
    var claveDelNodo = function (n) { var f = n.closest('[data-lista-casilla]'); return f ? f.getAttribute('data-lista-casilla') : null; };
    var fichero = sec.querySelector('[data-lista-fichero]');
    var puntoDeLaFoto = null;
    sec.addEventListener('change', async function (e) {
      var n = e.target;
      if (n === fichero) {
        var file = fichero.files && fichero.files[0];
        var k = puntoDeLaFoto;
        if (!file || !k) return;
        var boton = filas[k].querySelector('[data-lista-foto]');
        boton.disabled = true;
        avisarDeFoto(k, '');
        try {
          var id = await o.fotos.subir(file);
          var ya = respuesta(k).fotos;
          if (ya.indexOf(id) === -1) { cambiar(k, { fotos: ya.concat([id]) }); ponerFotos(k); guardarLaLista(); }
        } catch (err) {
          avisarDeFoto(k, o.fotos.fraseDeNoSubida(err));
          o.decirSiSeHaIdo(o.fotos.fraseDeNoSubida(err), err);
        } finally {
          boton.disabled = false;
          fichero.value = '';
        }
        return;
      }
      if (n.getAttribute('type') === 'radio') {
        var clave = claveDelNodo(n);
        cambiar(clave, { resultado: n.value });
        if (n.value === 'mal') abrirDetalle(clave, true);
        guardarLaLista();
      } else if (n.hasAttribute('data-lista-nota')) guardarLaLista();
    });
    sec.addEventListener('input', function (e) {
      var n = e.target;
      if (n.hasAttribute('data-lista-nota')) cambiar(claveDelNodo(n), { nota: n.value });
      else if (n.hasAttribute('data-lista-pieza')) {
        var de = campoDePieza('elementoId');
        var texto = campoDePieza('descripcion').value;
        m.piezaNueva = texto.trim() ? { descripcion: texto, cantidad: campoDePieza('cantidad').value, elementoId: de ? de.value : '' } : null;
        apuntar();
      }
    });
    sec.addEventListener('focusout', function (e) {
      if (alSalir === null || !e.target.hasAttribute('data-lista-nota')) return;
      var k = alSalir;
      alSalir = null;
      var dentroDe = !!e.relatedTarget && e.relatedTarget.closest('[data-lista-casilla]') === filas[k];
      repintarFila(k, true);
      if (dentroDe) foco(filas[k].querySelector('[data-lista-choque] p'));
    });
    sec.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.hasAttribute('data-lista-pieza')) { e.preventDefault(); anadirPieza(); }
    });
    sec.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b === siguiente) { irAlSiguiente(); return; }
      if (b.hasAttribute('data-lista-pieza-anadir')) { anadirPieza(); return; }
      if (b.hasAttribute('data-lista-pieza-quitar')) {
        var fuera = Number(b.getAttribute('data-lista-pieza-quitar'));
        ponerPiezas(piezasDe(listaDe(parte), m).filter(function (_, i) { return i !== fuera; }), 'descripcion');
        return;
      }
      var k = claveDelNodo(b);
      if (b.hasAttribute('data-lista-elegir')) elegir(k, b.getAttribute('data-lista-elegir'));
      else if (b.hasAttribute('data-lista-mas')) abrirDetalle(k, b.getAttribute('aria-expanded') !== 'true');
      else if (b.hasAttribute('data-lista-foto')) { puntoDeLaFoto = k; fichero.click(); }
      else if (b.hasAttribute('data-lista-foto-ver')) verFoto(b.getAttribute('data-lista-foto-ver'), b);
      else if (b.hasAttribute('data-lista-foto-quitar')) {
        cambiar(k, { fotos: respuesta(k).fotos.filter(function (id) { return String(id) !== b.getAttribute('data-lista-foto-quitar'); }) });
        ponerFotos(k);
        filas[k].querySelector('[data-lista-foto]').focus();
        guardarLaLista();
      } else if (b.hasAttribute('data-lista-borrar')) {
        Array.prototype.forEach.call(filas[k].querySelectorAll('input[type="radio"]'), function (r) { r.checked = false; });
        cambiar(k, { resultado: null });
        filas[k].querySelector('input[type="radio"]').focus();
        guardarLaLista();
      }
    });
    Array.prototype.forEach.call(detallesDeSeccion, function (d, i) {
      d.addEventListener('toggle', function () { m.secciones[secciones[i].nombre] = d.open; });
    });

    m.vista = { parte: parte, alGuardar: o.alGuardar, loQueSeVe: loQueSeVe, ponerAlDia: ponerAlDia, sigueEnPantalla: sigueEnPantalla };
    // Lo que quedó sin subir la última vez que se abrió este parte.
    guardarLaLista();
    return {
      haySinGuardar: function () { return haySinGuardar(m) || !!m.piezaNueva; },
      /** SCRUM-2198ae · ¿va en la firma todo lo que falta por subir? Lo que espera a que se elija, y una pieza a medio escribir, no. */
      vaTodoEnLaFirma: function () {
        return !!porSubir(parte) && !m.piezaNueva && !Object.keys(m.cambios).some(function (k) { return m.cambios[k].choque; });
      },
      reintentar: guardarLaLista,
    };
  }

  // ── SCRUM-2198ae · FIRMAR CON RESPUESTAS QUE AÚN NO HAN SUBIDO ──────────────────────────────────
  // Se firma lo que se ve: lo de YaQu más lo de este móvil. Con la firma viajan la lista que había en YaQu, la que se
  // enseñó y lo que falta por subir, y el servidor solo la da por buena si lo que hay es justo lo que se enseñó.

  /** Lo pendiente que puede ir en la firma, o `null`. */
  function porSubir(parte) {
    if (!listaDe(parte) || !(parte.puedeEditarContenido && parte.puedeEditarContenido.ok)) return null;
    var m = memoriaDe(parte.id);
    casar(listaDe(parte), m);
    return hayQueMandar(m) ? m : null;
  }
  function loQueSeFirma(parte) {
    var lista = listaDe(parte);
    var m = porSubir(parte);
    if (!m) return { ver: vistaDe(lista, nuevaMemoria()), piezas: lista.piezas || [] };
    return { ver: vistaDe(lista, Object.assign(nuevaMemoria(), { cambios: losQueViajan(m) })), piezas: piezasDe(lista, m) };
  }
  /** `{ antes, vista, sube }` para la firma, o `null` si no falta nada por subir. Copia de verdad: la ficha sigue viva. */
  function sinSubirAlFirmar(parte) {
    var m = porSubir(parte);
    if (!m) return null;
    var lista = listaDe(parte);
    var firma = loQueSeFirma(parte);
    var comoViaja = function (de) {
      return lista.casillas.filter(function (c) { return de[claveDe(c)]; }).map(function (c) {
        return Object.assign({ puntoId: c.puntoId, elementoId: c.elementoId }, loQueViaja(de[claveDe(c)]));
      });
    };
    return JSON.parse(JSON.stringify({
      antes: { respuestas: comoViaja(porClave(lista.respuestas)), piezas: lista.piezas || [] },
      vista: { respuestas: comoViaja(firma.ver), piezas: firma.piezas },
      sube: cuerpoPara(lista, m, losQueViajan(m)),
    }));
  }
  /** La firma ha subido lo que faltaba. Se olvida de aquí lo que sea igual; lo que se tocó después sigue pendiente. */
  function haSubido(parteId, sube, r) {
    var m = memoriaDe(parteId);
    var vista = m.vista;
    if (vista && !vista.sigueEnPantalla()) vista = null;
    var seVeia = vista && vista.loQueSeVe();
    if (vista && r && r.checklist) vista.parte.checklist = r.checklist;
    (sube.respuestas || []).forEach(function (x) {
      var c = m.cambios[claveDe(x)];
      if (!c) return;
      if (sonIguales(c, x)) delete m.cambios[claveDe(x)]; else c.antes = loQueViaja(x);
    });
    if (sube.piezas && m.piezas) {
      if (mismasPiezas(m.piezas, sube.piezas)) { m.piezas = null; m.piezasAntes = null; } else m.piezasAntes = sube.piezas;
    }
    copiarAlMovil(parteId, m);
    if (!vista) {
      // Con la ficha cerrada, a su copia: si no, al abrirla sin red saldría sin contestar lo que ya está en YaQu.
      if (r && typeof window.apuntarEnLaCopia === 'function') window.apuntarEnLaCopia(parteId, r).catch(function () {});
      return;
    }
    vista.alGuardar(r);
    vista.ponerAlDia(seVeia);
  }

  /** ¿Hay algún punto contestado? Entonces el parte dice qué se hizo, aunque no lleve material. */
  function algoContestado(parte) {
    if (!listaDe(parte)) return false;
    var ver = loQueSeFirma(parte).ver;
    return Object.keys(ver).some(function (k) { return contestada(ver[k]); });
  }

  /** Lo que se enseña antes de firmar: la cuenta, lo que está mal con su nota, y las piezas. */
  function paraFirmar(parte) {
    var lista = listaDe(parte);
    if (!lista) return [];
    var firma = loQueSeFirma(parte);
    var ver = firma.ver;
    var n = { bien: 0, mal: 0, no_aplica: 0, sin: 0 };
    var malas = [];
    seccionesDe(lista).forEach(function (s) {
      s.grupos.forEach(function (g) {
        g.filas.forEach(function (f) {
          var r = ver[claveDe(f.casilla)];
          n[contestada(r) ? r.resultado : 'sin'] += 1;
          if (r.resultado === 'mal') malas.push({ rotulo: TEXTOS_LISTA.mal, valor: f.nombre + (r.nota ? ': ' + r.nota : '') });
        });
      });
    });
    return [{ rotulo: lista.nombre, valor: poner(TEXTOS_LISTA.paraFirmar, { bien: n.bien, mal: n.mal, noAplica: n.no_aplica, sin: n.sin }) }]
      .concat(malas, firma.piezas.length
        ? [{ rotulo: TEXTOS_LISTA.piezas, valor: firma.piezas.map(function (p) { return String(p.cantidad).replace('.', ',') + ' × ' + p.descripcion; }).join('; ') }]
        : []);
  }

  window.parteLista = { pintar: pintar, atar: atar, algoContestado: algoContestado, paraFirmar: paraFirmar, sinSubirAlFirmar: sinSubirAlFirmar, haSubido: haSubido, quedaSinSubir: quedaSinSubir };
  window.PARTE_LISTA_TEXTOS = TEXTOS_LISTA;
})();
