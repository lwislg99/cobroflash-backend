// public/dashboard/js/importadorCatalogo.js
// SCRUM-2050 · LA PANTALLA DEL IMPORTADOR DE PRODUCTOS Y DE PROVEEDORES (S2; el servidor es de S1).
//
// Es la vista previa de clientes (`importadorVistaPrevia.js`) con OTRAS columnas y, en las tarifas, con
// PREGUNTAS. Lo común —recuento, letras de columna, motivos que ya estaban firmados— se toma de allí
// (`abrirImportadorVistaPrevia.comun`): un texto firmado escrito en dos sitios son dos textos.
//
// EL NAVEGADOR NO PARSEA NADA: sube los BYTES y el servidor decide (contrato en docs/master/SCRUM-2050.md).
//
// PRIMERO LA PREGUNTA, DESPUÉS EL RECUENTO. Mientras falte una respuesta el servidor rechaza TODAS las
// filas, y enseñar ese recuento sería decir «0 de 3» a quien trae un fichero correcto. Así que, con una
// pregunta pendiente, ni recuento, ni filas, ni botón de importar.
//   · `precio_con_o_sin_iva`: una columna «PVP». La respuesta ES la columna: precio con IVA o sin él.
//   · `falta_el_iva`: hay precio con IVA y no se ha dicho el tipo. No se supone ninguno (SCRUM-646).
//   · `precio_dudoso`: «1.234» sin nada en la columna que aclare si el punto es de miles o decimal.
//
// Microcopy: SCRUM-2050 c.23629 (errores y preguntas) y el lote del 17-dic, SCRUM-1656 c.23743;
// ficha en docs/microcopy/2026-12-17-SCRUM-2050-importador-catalogo.md. NO reformular.
(function () {
  'use strict';

  const MAX_FILAS_VISTAS = 200;
  const MAX_OPCIONES_CABECERA = 50;
  const PRECIOS = ['precio', 'precio_con_iva'];

  // Los roles de cada ficha del servidor (`ROLES` en productos.ts y proveedores.ts), «dejar fuera»
  // primero. El test compara los dos conjuntos: si el servidor añade uno, cae allí.
  const FICHAS = {
    productos: {
      titulo: '⬆ Importar productos desde CSV o Excel',
      uno: 'Importar 1 producto',
      varios: function (n) { return 'Importar ' + n + ' productos'; },
      mapeoNoValido: 'Revisa las columnas: falta el nombre o el precio, o hay una puesta dos veces.',
      yaExiste: 'Ya estaba en tu catálogo',
      roles: {
        ignorar: '— dejar fuera —', nombre: 'Nombre', descripcion: 'Descripción', precio: 'Precio sin IVA',
        precio_con_iva: 'Precio con IVA', coste: 'Coste', referencia: 'Referencia (SKU)',
        ref_proveedor: 'Referencia del proveedor', unidad: 'Unidad', activo: 'Activo',
      },
      // Lo mismo que exige `basta` en el servidor: el nombre y UNO de los dos precios.
      basta: function (cols) {
        return cols.indexOf('nombre') >= 0 && PRECIOS.filter(function (r) { return cols.indexOf(r) >= 0; }).length === 1;
      },
      detalle: function (p) { return [dinero(p.price), p.sku]; },
      analizar: function (cuerpo) { return apiRequest('/admin/products/import/analizar', { method: 'POST', body: JSON.stringify(cuerpo) }); },
      ejecutar: function (cuerpo) { return apiRequest('/admin/products/import/ejecutar', { method: 'POST', body: JSON.stringify(cuerpo) }); },
    },
    proveedores: {
      titulo: '⬆ Importar proveedores desde CSV o Excel',
      uno: 'Importar 1 proveedor',
      varios: function (n) { return 'Importar ' + n + ' proveedores'; },
      mapeoNoValido: 'Revisa las columnas: falta el nombre o hay una puesta dos veces.',
      yaExiste: 'Ya estaba en tus proveedores',
      roles: {
        ignorar: '— dejar fuera —', nombre: 'Nombre', razon_social: 'Razón social', nif: 'NIF/CIF',
        telefono: 'Teléfono', correo: 'Email', notas: 'Notas',
      },
      basta: function (cols) { return cols.indexOf('nombre') >= 0 || cols.indexOf('razon_social') >= 0; },
      detalle: function (p) { return [p.phone, p.email, p.taxId]; },
      analizar: function (cuerpo) { return apiRequest('/admin/providers/import/analizar', { method: 'POST', body: JSON.stringify(cuerpo) }); },
      ejecutar: function (cuerpo) { return apiRequest('/admin/providers/import/ejecutar', { method: 'POST', body: JSON.stringify(cuerpo) }); },
    },
  };

  // SCRUM-2099 · el rótulo de `activo` en la columna con la marca `alReves` (solo productos). Firmado por el
  // orquestador por delegación del fundador; ficha en docs/microcopy/2026-12-21-SCRUM-2099-hoja-leida-y-de-baja.md.
  const ROTULO_DE_BAJA = 'De baja (“Sí” = no activo)'; // APROBADO por delegación del fundador · SCRUM-1656 comentario 23779

  // Motivos de fila que clientes no tiene. Los demás salen de `comun.MOTIVO`.
  const MOTIVO = {
    antes_de_la_cabecera: 'Está encima de la fila de los títulos',
    sin_precio: 'No tiene precio',
    precio_no_es_importe: 'El precio no se entiende',
    precio_mas_de_dos_decimales: 'El precio tiene más de dos decimales',
    precio_dudoso: 'No sabemos si el punto separa miles o decimales',
    falta_el_iva: 'Falta decir qué IVA lleva el precio',
    precio_cero_o_negativo: 'El precio es cero o negativo',
    precio_demasiado_grande: 'El precio es demasiado grande',
  };

  // Dudas de una fila que SÍ se importa.
  const DUDA = {
    coste_mayor_que_el_precio: function (v) { return 'Revisa: el coste es mayor que el precio (' + v + ')'; },
    coste_no_se_entiende: function (v) { return 'Revisa: el coste no se entiende, se importa sin él (' + v + ')'; },
    activo_no_se_entiende: function (v) { return 'Revisa: no sabemos si está activo, se importa como activo (' + v + ')'; },
    referencia_demasiado_larga: function (v) { return larga('referencia', v); },
    ref_proveedor_demasiado_larga: function (v) { return larga('ref_proveedor', v); },
    unidad_demasiado_larga: function (v) { return larga('unidad', v); },
    nif_no_valido: function (v) { return 'Revisa: NIF/CIF no válido, se importa sin él (' + v + ')'; },
    telefono_no_valido: function (v) { return 'Revisa: teléfono no válido, se importa sin él (' + v + ')'; },
    correo_no_valido: function (v) { return 'Revisa: email no válido, se importa sin él (' + v + ')'; },
  };
  function larga(rol, v) {
    return 'Revisa: ' + FICHAS.productos.roles[rol] + ' es demasiado larga, se importa sin ella (' + v + ')';
  }

  const PREGUNTA = {
    // `llevanIva` y no `tipo`: scrum601 sigue los textos por NOMBRE, y «tipo» es de los documentos.
    llevanIva: function (cabecera) { return 'Los precios de “' + cabecera + '”, ¿llevan el IVA dentro?'; },
    conIva: 'Sí, con IVA',
    sinIva: 'No, sin IVA',
    iva: '¿Qué IVA llevan los precios de tu tarifa? Lo quitamos para guardar el precio sin IVA.',
    punto: function (valor) { return 'En “' + valor + '”, ¿el punto separa los miles o los decimales?'; },
    coma: function (valor) { return 'En “' + valor + '”, ¿la coma separa los miles o los decimales?'; },
    miles: function (importe) { return 'Miles: ' + importe; },
    decimales: function (importe) { return 'Decimales: ' + importe; },
  };

  // Errores de las rutas, por CÓDIGO (`err.data.error`).
  function textoError(ficha, err, alEjecutar) {
    const d = (err && err.data) || {};
    switch (d.error) {
      case 'sin_fichero': return 'No hemos recibido ningún archivo. Vuelve a elegirlo.';
      case 'formato_no_admitido': return 'Este archivo no lo podemos leer. Guárdalo como Excel (.xlsx) o CSV y vuelve a subirlo.';
      case 'fichero_ilegible': return 'No hemos podido leer el archivo. Ábrelo en Excel, guárdalo otra vez y vuelve a subirlo.';
      case 'fichero_vacio': return 'El archivo está vacío.';
      case 'demasiadas_filas': return 'El archivo tiene más de ' + d.max + ' filas. Pártelo en varios.';
      case 'mapeo_no_valido': return ficha.mapeoNoValido;
      case 'excluidas_no_validas': return 'Algo ha fallado con las filas que quitaste. Vuelve a cargar la vista previa.';
      case 'iva_no_valido': return 'Elige qué IVA llevan los precios.';
      case 'decimal_no_valido': return 'Dinos si el punto separa los miles o los decimales.';
      case 'fichero_distinto': return 'El archivo ha cambiado desde la vista previa. Vuelve a subirlo.';
      default: return alEjecutar ? 'No hemos podido importar el archivo.' : 'No hemos podido leer el archivo.';
    }
  }

  function dinero(n) { return fmtMoneyEs(Number(n), (window.appLocale && window.appLocale.currency) || 'EUR'); }

  /**
   * «1.234» / «1,234»: el único caso que el servidor no sabe leer (`puedeSerMiles` en importeEs.ts).
   * Devuelve sus dos lecturas y qué `decimal` significa cada una, o `null` si el valor no es dudoso.
   */
  function lecturasDe(valor) {
    const m = /^-?([1-9]\d{0,2})([.,])(\d{3})$/.exec(String(valor == null ? '' : valor).replace(/[\s€]|EUR/gi, ''));
    if (!m) return null;
    const es = window.fmtMoneyEsSinRedondear;
    return {
      valor: String(valor).trim(), signo: m[2],
      miles: { texto: es(Number(m[1] + m[3])), decimal: m[2] === '.' ? ',' : '.' },
      decimales: { texto: es(Number(m[1] + '.' + m[3])), decimal: m[2] },
    };
  }

  /**
   * El valor dudoso que se enseña en la pregunta. Lo trae la fila en `dudas` (SCRUM-2050e) y,
   * de respaldo, se busca en las muestras de la columna del precio (las 5 primeras). Si no está en ninguno de
   * los dos sitios no hay pregunta: la fila sale rechazada con su motivo.
   */
  function buscarDudoso(plan) {
    const dudosas = plan.filas.filter(function (f) { return f.motivo === 'precio_dudoso'; });
    if (!dudosas.length) return null;
    const candidatos = [];
    dudosas.forEach(function (f) { (f.dudas || []).forEach(function (d) { if (d.motivo === 'precio_dudoso') candidatos.push(d.valor); }); });
    plan.columnas.forEach(function (c) { if (PRECIOS.indexOf(c.rol) >= 0) candidatos.push.apply(candidatos, c.muestras); });
    for (let i = 0; i < candidatos.length; i++) { const l = lecturasDe(candidatos[i]); if (l) return l; }
    return null;
  }

  /**
   * @param {'productos'|'proveedores'} cual
   * @param {{alTerminar?: function}} opciones `alTerminar`: recarga la lista de la pantalla que lo abrió.
   */
  function abrirImportadorCatalogo(cual, opciones) {
    const ficha = FICHAS[cual];
    const C = window.abrirImportadorVistaPrevia.comun;
    const esc = C.esc;
    const J = C.JERARQUIA;
    const alTerminar = (opciones && opciones.alTerminar) || function () {};
    const textoMotivo = function (m) { return m === 'ya_existe' ? ficha.yaExiste : (MOTIVO[m] || C.MOTIVO[m] || ''); };
    const textosDuda = function (f) {
      return (f.dudas || []).map(function (d) { return DUDA[d.motivo] ? DUDA[d.motivo](d.valor || '') : null; }).filter(Boolean);
    };

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = [
      '<div class="modal imp-modal">',
      '<div class="modal-body">',
      '<div class="alert csv-oculto" id="imp-alert" role="alert"></div>',
      '<div id="imp-paso"></div>',
      '</div>',
      '</div>',
    ].join('');
    overlay.querySelector('.modal').prepend(cabeceraModal({ titulo: ficha.titulo, idCierre: 'imp-cerrar' }));
    document.body.appendChild(overlay);

    const cerrar = function () { overlay.remove(); };
    overlay.querySelector('#imp-cerrar').onclick = cerrar;
    overlay.addEventListener('click', function (e) { if (e.target === overlay) cerrar(); });

    const alertEl = overlay.querySelector('#imp-alert');
    const paso = overlay.querySelector('#imp-paso');

    let est;
    function reiniciar(base64) {
      est = {
        base64: base64 || null, codificacion: null, plan: null, huella: null, inicial: [], mapeo: null,
        iva: null, decimal: null, dudoso: null, pedida: est ? est.pedida + 1 : 0, pendiente: false, ejecutando: false,
      };
    }

    function setAlert(tipo, msg) {
      alertEl.textContent = msg || '';
      alertEl.className = 'alert' + (tipo === 'error' ? ' error' : '') + (msg ? '' : ' csv-oculto');
    }
    function mostrar(sel, si) { paso.querySelector(sel).classList.toggle('csv-oculto', !si); }

    // ── PASO 0 · elegir el fichero ───────────────────────────────────────────────────────────
    function pintarElegir() {
      reiniciar();
      setAlert(null, '');
      paso.innerHTML = [
        '<p class="csv-guia">',
        'Sube el <strong>.csv</strong> o el <strong>.xlsx</strong> de tu Excel. Da igual el orden de las columnas: ',
        'te diremos qué hemos entendido antes de importar nada.',
        '</p>',
        '<div id="imp-dropzone" class="csv-dropzone">',
        '<div class="csv-dropzone-texto">',
        '📂 Arrastra tu fichero o <button type="button" class="csv-dropzone-enlace imp-elegir" id="imp-elegir">haz click para elegirlo</button>',
        '</div>',
        '<input type="file" id="imp-fichero" accept=".csv,.txt,.xlsx,.ods,.docx" hidden/>',
        '</div>',
      ].join('');
      const input = paso.querySelector('#imp-fichero');
      const zona = paso.querySelector('#imp-dropzone');
      // El clic del botón sube hasta la zona: un solo oyente abre el selector, con ratón y con teclado.
      zona.addEventListener('click', function (e) { if (e.target !== input) input.click(); });
      zona.addEventListener('dragover', function (e) { e.preventDefault(); zona.classList.add('imp-arrastrando'); });
      zona.addEventListener('dragleave', function () { zona.classList.remove('imp-arrastrando'); });
      zona.addEventListener('drop', function (e) {
        e.preventDefault();
        zona.classList.remove('imp-arrastrando');
        if (e.dataTransfer.files && e.dataTransfer.files[0]) leerFichero(e.dataTransfer.files[0]);
      });
      input.addEventListener('change', function (e) { if (e.target.files[0]) leerFichero(e.target.files[0]); });
    }

    function leerFichero(file) {
      const reader = new FileReader();
      reader.onload = function (e) {
        reiniciar(C.base64DeBytes(new Uint8Array(e.target.result)));
        analizar(null);
      };
      reader.readAsArrayBuffer(file);
    }

    // ── La llamada a /analizar. Sin `est.mapeo`: la propuesta. Con él: el plan de la persona. ──
    /** Lo mismo para /analizar y para /ejecutar: lo que se importa es lo que se vio. */
    function cuerpoDelPlan() {
      const cuerpo = { fichero: est.base64, codificacion: est.codificacion || undefined };
      if (est.mapeo) {
        cuerpo.mapeo = est.mapeo;
        cuerpo.excluidas = [];
        if (est.mapeo.columnas.indexOf('precio_con_iva') >= 0 && est.iva !== null) cuerpo.iva = est.iva;
        if (est.decimal !== null) cuerpo.decimal = est.decimal;
      }
      return cuerpo;
    }

    // Una petición vieja que vuelve tarde NO pinta: manda la última (`pedida`).
    async function analizar() {
      const yo = ++est.pedida;
      const nueva = !est.mapeo;
      est.pendiente = true;
      if (nueva) setAlert(null, 'Leyendo el archivo…');
      else recalculando(true);
      try {
        const d = await ficha.analizar(cuerpoDelPlan());
        if (yo !== est.pedida) return;
        est.pendiente = false;
        est.plan = d;
        est.huella = d.huella;
        est.codificacion = d.codificacion || est.codificacion;
        est.mapeo = { filaCabecera: d.mapeo.filaCabecera, columnas: d.mapeo.columnas.slice() };
        est.dudoso = buscarDudoso(d) || est.dudoso;
        setAlert(null, '');
        if (nueva) {
          est.inicial = d.columnas.map(function (c) { return { origen: c.origen, cabecera: c.cabecera, pregunta: c.pregunta || null }; });
          pintarVista();
        }
        actualizar();
      } catch (err) {
        if (yo !== est.pedida) return;
        est.pendiente = false;
        // Sin plan nuevo no queda nada que enseñar: ni el recuento de antes ni un botón que importe otra cosa.
        if (nueva) pintarElegir();
        else ['#imp-recuento', '#imp-problemas', '#imp-detalle', '#imp-importar'].forEach(function (s) { mostrar(s, false); });
        setAlert('error', textoError(ficha, err, false));
      }
    }

    /** Algo ha cambiado (una columna, la fila de títulos o una respuesta): se recalcula si ya se puede. */
    function cambiar() {
      est.pedida++; // lo que estuviera en camino ya no vale
      est.pendiente = false;
      setAlert(null, '');
      est.mapeo = leerMapeo();
      const listo = mapeoCompleto() && !(est.mapeo.columnas.indexOf('precio_con_iva') >= 0 && est.iva === null);
      if (listo) { pintarPreguntas(); return analizar(); }
      actualizar();
      return undefined;
    }

    function leerMapeo() {
      const columnas = [];
      paso.querySelectorAll('.imp-rol').forEach(function (sel) { columnas[Number(sel.getAttribute('data-col'))] = sel.value; });
      const cab = paso.querySelector('#imp-cabecera').value;
      return { filaCabecera: cab === '' ? null : Number(cab), columnas: columnas };
    }

    /** Lo que exige `mapeoValido` en el servidor: lo imprescindible, y cada cosa en UNA columna. */
    function mapeoCompleto() {
      const puestas = est.mapeo.columnas.filter(function (c) { return c !== 'ignorar'; });
      return ficha.basta(puestas) && puestas.every(function (c, i) { return puestas.indexOf(c) === i; });
    }

    // ── LAS PREGUNTAS ────────────────────────────────────────────────────────────────────────
    /** La columna «PVP» por la que hay que preguntar: la primera, y solo si el precio no es ya OTRA columna. */
    function columnaPorPreguntar() {
      const j = est.inicial.findIndex(function (c) { return c.pregunta === 'precio_con_o_sin_iva'; });
      if (j < 0) return -1;
      const otra = est.mapeo.columnas.some(function (r, i) { return i !== j && PRECIOS.indexOf(r) >= 0; });
      return !otra && ['ignorar'].concat(PRECIOS).indexOf(est.mapeo.columnas[j]) >= 0 ? j : -1;
    }

    /** Cada pregunta que toca ahora: `puesta` es la respuesta dada, o `null` si sigue pendiente. */
    function preguntas() {
      const lista = [];
      const j = columnaPorPreguntar();
      if (j >= 0) {
        const rol = est.mapeo.columnas[j];
        lista.push({
          id: 'tipo', texto: PREGUNTA.llevanIva(est.inicial[j].cabecera), puesta: rol === 'ignorar' ? null : rol,
          respuestas: [['precio_con_iva', PREGUNTA.conIva], ['precio', PREGUNTA.sinIva]],
          contestar: function (v) { paso.querySelector('.imp-rol[data-col="' + j + '"]').value = v; },
        });
      }
      if (est.mapeo.columnas.indexOf('precio_con_iva') >= 0) {
        lista.push({
          id: 'iva', texto: PREGUNTA.iva, puesta: est.iva === null ? null : String(est.iva),
          // Los tipos de la casa (`tiposDeIva.js`), sin el 0: un precio «con IVA» al 0 % es un precio sin IVA.
          respuestas: window.tiposDeIva.TIPOS_ES.filter(function (t) { return t > 0; })
            .map(function (t) { return [String(t / 100), fmtTipoIvaEs(t / 100) + ' %']; }),
          contestar: function (v) { est.iva = Number(v); },
        });
      }
      const d = est.dudoso;
      if (d) {
        lista.push({
          id: 'decimal', texto: (d.signo === ',' ? PREGUNTA.coma : PREGUNTA.punto)(d.valor), puesta: est.decimal,
          respuestas: [[d.miles.decimal, PREGUNTA.miles(d.miles.texto)], [d.decimales.decimal, PREGUNTA.decimales(d.decimales.texto)]],
          contestar: function (v) { est.decimal = v; },
        });
      }
      return lista;
    }

    /**
     * El control segmentado de siempre (`.segmented`, radios de verdad). Cada pregunta tiene su hueco fijo
     * y solo se rehace si cambia lo que dice: repintarlo en cada respuesta le quitaría el foco al teclado.
     */
    function pintarPreguntas() {
      const lista = preguntas();
      ['tipo', 'iva', 'decimal'].forEach(function (id) {
        const hueco = paso.querySelector('#imp-q-' + id);
        const q = lista.find(function (x) { return x.id === id; });
        const html = !q ? '' : '<fieldset class="segmented-field imp-pregunta"><legend class="segmented-legend">' + esc(q.texto) + '</legend>'
          + '<div class="segmented">' + q.respuestas.map(function (r) {
            return '<label class="segmented-option"><input type="radio" class="segmented-input" name="imp-r-' + id + '" value="' + esc(r[0]) + '"/>'
              + '<span>' + esc(r[1]) + '</span></label>';
          }).join('') + '</div></fieldset>';
        if (hueco.getAttribute('data-pintado') !== html) {
          hueco.innerHTML = html;
          hueco.setAttribute('data-pintado', html);
        }
        hueco.querySelectorAll('.segmented-input').forEach(function (radio) {
          radio.checked = radio.value === q.puesta;
          radio.onchange = function () { q.contestar(radio.value); return cambiar(); };
        });
      });
      mostrar('#imp-preguntas', lista.length > 0);
      return lista.some(function (q) { return q.puesta === null; });
    }

    // ── PASO 1 · LA VISTA PREVIA ─────────────────────────────────────────────────────────────
    function pintarVista() {
      const p = est.plan;
      const filaMax = Math.min(p.recuento.entrada, MAX_OPCIONES_CABECERA);
      const opcionesCab = ['<option value="">Sin fila de títulos</option>'];
      for (let n = 1; n <= filaMax; n++) opcionesCab.push('<option value="' + n + '">Fila ' + n + '</option>');
      if (p.mapeo.filaCabecera > filaMax) {
        opcionesCab.push('<option value="' + p.mapeo.filaCabecera + '">Fila ' + p.mapeo.filaCabecera + '</option>');
      }
      // SCRUM-2099 · en la columna que el motor lee AL REVÉS (`alReves`: «Baja», «Descatalogado»…), la opción
      // `activo` dice lo que de verdad hará con el «Sí». Solo cambia el rótulo: el valor y lo importado, igual.
      const opcionesRol = function (c) {
        return Object.keys(ficha.roles).map(function (r) {
          const rotulo = c && c.alReves && r === 'activo' ? ROTULO_DE_BAJA : ficha.roles[r];
          return '<option value="' + r + '">' + esc(rotulo) + '</option>';
        }).join('');
      };
      const titulos = p.columnas.map(function (c, j) {
        return '<th scope="col" class="imp-th" data-th-col="' + j + '"><span class="imp-letra">Columna ' + C.letraColumna(j) + '</span>'
          + '<span class="imp-cabecera-original">' + (c.cabecera ? esc(c.cabecera) : '(sin título)') + '</span></th>';
      });
      const selectores = p.columnas.map(function (c, j) {
        return '<td><select class="imp-rol csv-campo-select" data-col="' + j + '" aria-label="Columna ' + C.letraColumna(j) + '">' + opcionesRol(c) + '</select></td>';
      });
      const notas = p.columnas.map(function (c, j) { return '<td class="imp-td-nota" data-nota-col="' + j + '"></td>'; });
      const nMuestras = Math.max.apply(null, [0].concat(p.columnas.map(function (c) { return c.muestras.length; })));
      const muestras = [];
      for (let i = 0; i < nMuestras; i++) {
        muestras.push('<tr>' + p.columnas.map(function (c) {
          return '<td class="imp-muestra">' + esc(c.muestras[i] == null ? '' : c.muestras[i]) + '</td>';
        }).join('') + '</tr>');
      }

      paso.innerHTML = [
        // SCRUM-2099 · qué hoja del libro se ha leído (solo si trae más de una); `textoHoja` ya escapa el nombre.
        (C.textoHoja(p.hoja) ? '<p class="csv-guia" id="imp-hoja">' + C.textoHoja(p.hoja) + '</p>' : ''),
        '<div class="imp-preguntas csv-oculto" id="imp-preguntas">',
        '<div id="imp-q-tipo"></div><div id="imp-q-iva"></div><div id="imp-q-decimal"></div>',
        '</div>',
        '<div class="imp-recuento csv-oculto" id="imp-recuento" role="status" aria-live="polite"></div>',
        '<div class="imp-problemas csv-oculto" id="imp-problemas"></div>',
        '<h4 class="imp-titulo">Así hemos entendido tus columnas</h4>',
        '<p class="csv-guia">Cambia cualquier columna si no es lo que pone. El recuento se actualiza al momento.</p>',
        '<label class="imp-etiqueta" for="imp-cabecera">Fila de los títulos</label>',
        '<select id="imp-cabecera" class="imp-cabecera csv-campo-select">' + opcionesCab.join('') + '</select>',
        '<p class="imp-columnas-resumen" id="imp-columnas-resumen"></p>',
        '<p class="imp-sin-nombre imp-revisa csv-oculto" id="imp-revisa" role="status">' + esc(ficha.mapeoNoValido) + '</p>',
        '<div class="imp-tabla-scroll"><table class="imp-tabla">',
        '<thead><tr>' + titulos.join('') + '</tr><tr>' + selectores.join('') + '</tr><tr>' + notas.join('') + '</tr></thead>',
        '<tbody>' + muestras.join('') + '</tbody>',
        '</table></div>',
        (p.origen === 'csv' ? '<button class="btn-ghost imp-acentos" id="imp-acentos">¿Se ven raros los acentos? Probar de otra forma</button>' : ''),
        '<div id="imp-detalle" class="csv-oculto">',
        '<h4 class="imp-titulo">Fila a fila</h4>',
        '<ol class="imp-filas" id="imp-filas"></ol>',
        '<p class="csv-guia csv-oculto" id="imp-recorte"></p>',
        '</div>',
        '<div class="imp-botonera">',
        '<button class="btn-primary csv-oculto" id="imp-importar"></button>',
        '<button class="btn-secondary" id="imp-otro">Elegir otro archivo</button>',
        '</div>',
      ].join('');

      const cab = paso.querySelector('#imp-cabecera');
      cab.value = p.mapeo.filaCabecera == null ? '' : String(p.mapeo.filaCabecera);
      cab.addEventListener('change', cambiar);
      paso.querySelectorAll('.imp-rol').forEach(function (sel) {
        sel.value = p.mapeo.columnas[Number(sel.getAttribute('data-col'))];
        sel.addEventListener('change', cambiar);
      });
      paso.querySelector('#imp-importar').onclick = ejecutar;
      paso.querySelector('#imp-otro').onclick = pintarElegir;
      const acentos = paso.querySelector('#imp-acentos');
      if (acentos) {
        acentos.onclick = function () {
          const otra = est.codificacion === 'windows-1252' ? 'utf-8' : 'windows-1252';
          reiniciar(est.base64);
          est.codificacion = otra;
          return analizar();
        };
      }
    }

    /** Todo lo que depende de las columnas y de las respuestas. Con algo pendiente, ni recuento ni filas ni botón. */
    function actualizar() {
      const p = est.plan;
      recalculando(false);
      const faltaRespuesta = pintarPreguntas();
      const completo = mapeoCompleto();
      const listo = completo && !faltaRespuesta;
      // Si lo único que falta es contestar, la pregunta ya lo dice: «Revisa las columnas» sobraría.
      mostrar('#imp-revisa', !completo && !faltaRespuesta);
      ['#imp-recuento', '#imp-detalle', '#imp-importar'].forEach(function (s) { mostrar(s, listo); });

      let casadas = 0;
      est.mapeo.columnas.forEach(function (rol, j) {
        const ini = est.inicial[j];
        const fuera = rol === 'ignorar';
        if (!fuera) casadas++;
        paso.querySelector('[data-th-col="' + j + '"]').setAttribute('data-col-estado', fuera ? 'sin_destino' : 'casada');
        paso.querySelector('[data-nota-col="' + j + '"]').innerHTML = fuera && ini.origen === 'ninguno' && !ini.pregunta
          ? '<p class="imp-nota">No sabemos qué es esta columna. Elige un campo o déjala fuera.</p>' : '';
      });
      const sueltas = est.mapeo.columnas.length - casadas;
      const partes = [casadas ? J.casadas(casadas) : '', sueltas ? J.sinDestino(sueltas) : ''].filter(Boolean);
      paso.querySelector('#imp-columnas-resumen').textContent = partes.length ? J.columnas + partes.join(' · ') : '';

      if (!listo) { mostrar('#imp-problemas', false); return; }

      paso.querySelector('#imp-recuento').textContent = C.textoRecuento(p.recuento);
      const porMotivo = {};
      let conDuda = 0;
      p.filas.forEach(function (f) {
        if (f.estado === 'rechazada') porMotivo[f.motivo] = (porMotivo[f.motivo] || 0) + 1;
        if (f.estado === 'importar' && textosDuda(f).length) conDuda++;
      });
      const motivos = listaDeMotivos(porMotivo);
      paso.querySelector('#imp-problemas').innerHTML = (motivos ? '<p class="imp-problemas-titulo">' + esc(J.noEntrara) + '</p>' + motivos : '')
        + (conDuda ? '<p class="imp-problemas-revisar">' + esc(J.paraRevisar(conDuda)) + '</p>' : '');
      mostrar('#imp-problemas', !!motivos || conDuda > 0);

      paso.querySelector('#imp-filas').innerHTML = p.filas.slice(0, MAX_FILAS_VISTAS).map(pintarFila).join('');
      const recortadas = p.filas.length > MAX_FILAS_VISTAS;
      paso.querySelector('#imp-recorte').textContent = recortadas ? 'Se ven las primeras ' + MAX_FILAS_VISTAS + ' filas de ' + p.filas.length + '.' : '';
      mostrar('#imp-recorte', recortadas);
      actualizarBoton();
    }

    function listaDeMotivos(porMotivo) {
      const li = Object.keys(porMotivo).map(function (m) { return '<li>' + esc(textoMotivo(m)) + ': ' + porMotivo[m] + '</li>'; });
      return li.length ? '<ul class="imp-resultado">' + li.join('') + '</ul>' : '';
    }

    function pintarFila(f) {
      const pill = f.estado === 'importar'
        ? '<span class="status-pill status-pill-accepted">Se importa</span>'
        : f.estado === 'rechazada'
          ? '<span class="status-pill status-pill-rejected">Rechazada</span>'
          : '<span class="status-pill status-pill-draft">Ignorada</span>';
      const dato = f.datos ? ficha.detalle(f.datos).filter(Boolean).join(' · ') : '';
      const cuerpo = f.datos
        ? '<span class="imp-fila-nombre">' + esc(f.datos.name) + '</span>' + (dato ? '<span class="imp-fila-dato">' + esc(dato) + '</span>' : '')
        : '<span class="imp-fila-motivo">' + esc(textoMotivo(f.motivo)) + '</span>';
      // Una fila que no entra ya dice su motivo: sus dudas no se enseñan.
      const dudas = f.estado === 'importar' ? textosDuda(f) : [];
      return '<li class="imp-fila' + (dudas.length ? ' imp-fila--duda' : '') + '" data-fila="' + f.fila + '" data-estado="' + f.estado + '">'
        + '<span class="imp-fila-num">Fila ' + f.fila + '</span>' + pill + cuerpo
        + dudas.map(function (t) { return '<span class="imp-fila-duda">' + esc(t) + '</span>'; }).join('')
        + '</li>';
    }

    function recalculando(si) {
      const r = paso.querySelector('#imp-recuento');
      if (!r) return;
      r.classList.toggle('imp-recuento--cargando', si);
      if (si && !r.querySelector('.imp-recalculando')) {
        const s = document.createElement('span');
        s.className = 'imp-recalculando';
        s.textContent = 'Recalculando…';
        r.appendChild(s);
      }
      actualizarBoton();
    }

    function actualizarBoton() {
      const btn = paso.querySelector('#imp-importar');
      if (!btn || !est.plan || est.ejecutando) return;
      const x = est.plan.recuento.importar;
      btn.textContent = x === 1 ? ficha.uno : ficha.varios(x);
      btn.disabled = est.pendiente || x === 0;
    }

    // ── PASO 2 · ejecutar el plan que se ve ──────────────────────────────────────────────────
    async function ejecutar() {
      if (est.ejecutando || est.pendiente) return;
      const btn = paso.querySelector('#imp-importar');
      est.ejecutando = true;
      btn.disabled = true;
      btn.textContent = 'Importando…';
      setAlert(null, '');
      try {
        const cuerpo = cuerpoDelPlan();
        cuerpo.huella = est.huella;
        const d = await ficha.ejecutar(cuerpo);
        paso.innerHTML = [
          '<h4 class="imp-titulo">Importación terminada</h4>',
          '<p class="imp-recuento" id="imp-recuento-final" role="status">' + esc(C.textoRecuentoFinal(d.recuento)) + '</p>',
          listaDeMotivos(d.porMotivo || {}),
          '<button class="btn-primary csv-boton-14" id="imp-fin">Cerrar</button>',
        ].join('');
        paso.querySelector('#imp-fin').onclick = cerrar;
        alTerminar();
      } catch (err) {
        est.ejecutando = false;
        setAlert('error', textoError(ficha, err, true));
        actualizarBoton();
      }
    }

    pintarElegir();
  }

  // Para el test: leídos de AQUÍ, no copiados en otro sitio. Colgados de la función, no en otra global.
  abrirImportadorCatalogo.textos = { FICHAS: FICHAS, MOTIVO: MOTIVO, DUDA: DUDA, PREGUNTA: PREGUNTA, textoError: textoError, lecturasDe: lecturasDe, DE_BAJA: ROTULO_DE_BAJA };
  window.abrirImportadorCatalogo = abrirImportadorCatalogo;
})();
