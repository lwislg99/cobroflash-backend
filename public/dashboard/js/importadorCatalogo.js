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
      // SCRUM-2185 · solo las tarifas: los productos que ya están y qué precio cambiaría. Proveedores no la tiene.
      comparar: function (cuerpo) { return apiRequest('/admin/products/import/comparar', { method: 'POST', body: JSON.stringify(cuerpo) }); },
      actualizar: function (cuerpo) { return apiRequest('/admin/products/import/actualizar', { method: 'POST', body: JSON.stringify(cuerpo) }); },
      deshacer: function (cuerpo) { return apiRequest('/admin/products/import/actualizar/deshacer', { method: 'POST', body: JSON.stringify(cuerpo) }); },
      // Lo que exige `fichaDeActualizacion`: el nombre y algún importe, también si solo trae el coste.
      bastaParaComparar: function (cols) {
        const precios = PRECIOS.filter(function (r) { return cols.indexOf(r) >= 0; }).length;
        return cols.indexOf('nombre') >= 0 && precios <= 1 && (precios === 1 || cols.indexOf('coste') >= 0);
      },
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

  // SCRUM-2185 · «Ya están en tu catálogo». Firmados por el orquestador por delegación del fundador; ficha en
  // docs/microcopy/2026-12-23-SCRUM-2185-actualizar-precios.md. NO reformular.
  const YA = {
    titulo: 'Ya están en tu catálogo',
    guia: 'Marca los que quieras actualizar. Los demás se quedan como están.',
    queEsElPrecio: '¿Qué es el precio de este archivo?',
    loQuePago: 'Lo que yo pago',
    loQueCobro: 'Lo que yo cobro',
    precio: 'Precio', coste: 'Coste', margen: 'Margen',
    marcarTodos: 'Marcar todos',
    sinCambios: function (n) { return n === 1 ? '1 producto sin cambios' : n + ' productos sin cambios'; },
    rotuloActualizar: function (n) { return n === 1 ? 'Actualizar 1 producto' : 'Actualizar ' + n + ' productos'; },
    documentos: 'Tus presupuestos y facturas ya hechos no cambian. Tus plantillas tampoco.',
    aviso: {
      cambio_grande: function () { return 'Revisa: cambia más de la mitad'; },
      bajo_coste: function () { return 'Revisa: el precio queda por debajo del coste'; },
      nombre_distinto: function (p) { return 'En tu catálogo se llama «' + p.nombre + '»'; },
    },
    costeIlegible: function (v) { return 'Revisa: el coste no se entiende, se queda el que tenías (' + v + ')'; },
    costeIlegibleSinCoste: 'Revisa: el coste no se entiende y no se guarda',
    motivo: {
      varios_candidatos: 'Hay más de un producto que encaja. No lo cambiamos.',
      repetido_en_el_fichero: 'Sale más de una vez en el archivo. No lo cambiamos.',
      cambio_entre_medias: 'Ha cambiado mientras lo revisabas. No lo cambiamos.',
    },
    hecho: function (n) { return n === 1 ? '1 producto actualizado' : n + ' productos actualizados'; },
    deshacer: 'Deshacer la actualización',
    confirmar: '¿Volver a los precios de antes?',
    cancelar: 'Cancelar',
    deshecho: 'Hemos vuelto a los precios de antes.',
    noDevueltos: function (n) {
      return n === 1 ? '1 se queda como está: lo has cambiado después.' : n + ' se quedan como están: los has cambiado después.';
    },
    noCompara: 'No hemos podido comprobar qué productos ya están en tu catálogo. Vuelve a elegir el archivo.',
    noActualiza: 'No sabemos si se han cambiado todos los precios. Vuelve a elegir el archivo para comprobarlo.',
    noDeshace: 'No hemos podido recuperar todos los precios de antes. Vuelve a intentarlo.',
    noEsLaUltima: 'Has actualizado precios otra vez después. Solo se puede deshacer la última actualización.',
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
        // SCRUM-2185 · lo que ya está en el catálogo. `marcados` por id de producto; nace vacío y así se queda si nadie marca.
        comp: null, compPedida: est ? est.compPedida + 1 : 0, compPendiente: false, precioEs: null, marcados: {}, actualizando: false,
      };
    }

    function setAlert(tipo, msg) {
      alertEl.textContent = msg || '';
      alertEl.className = 'alert' + (tipo === 'error' ? ' error' : '') + (msg ? '' : ' csv-oculto');
      // SCRUM-1762z · «Importar» está al final de una lista larga y este aviso, arriba: sin traerlo, el fallo no se ve.
      if (tipo === 'error' && typeof alertEl.scrollIntoView === 'function') alertEl.scrollIntoView({ block: 'nearest' });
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
        comparar();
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
      olvidarComparacion();
      setAlert(null, '');
      est.mapeo = leerMapeo();
      const listo = mapeoCompleto() && !(est.mapeo.columnas.indexOf('precio_con_iva') >= 0 && est.iva === null);
      if (listo) { pintarPreguntas(); return analizar(); }
      actualizar();
      return comparar(); // SCRUM-2185: un archivo que solo trae el coste no se importa, pero sí actualiza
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

    // ── SCRUM-2185 · LOS QUE YA ESTÁN EN EL CATÁLOGO ─────────────────────────────────────────
    // Importar los salta, como siempre. Aquí se ve el antes y el después de cada uno y se cambian SOLO los marcados.
    const HUECO_YA_ESTAN = [
      '<section class="imp-ya csv-oculto" id="imp-ya" aria-labelledby="imp-ya-titulo">',
      '<h4 class="imp-titulo imp-ya-titulo" id="imp-ya-titulo">' + esc(YA.titulo) + '</h4>',
      '<div id="imp-ya-pregunta"></div>',
      '<div id="imp-ya-lista"></div>',
      '<p class="alert error csv-oculto" id="imp-ya-error" role="alert"></p>',
      '<div id="imp-ya-resultado" role="status"></div>',
      '</section>',
    ].join('');

    /** Una columna o una respuesta ha cambiado: lo comparado ya no vale, ni lo marcado, ni qué era el precio. */
    function olvidarComparacion() {
      est.compPedida++;
      est.comp = null;
      est.compPendiente = false;
      est.precioEs = null;
      est.marcados = {};
      pintarYaEstan();
    }

    function tocaComparar() {
      if (!ficha.comparar) return false;
      const puestas = est.mapeo.columnas.filter(function (c) { return c !== 'ignorar'; });
      return ficha.bastaParaComparar(puestas) && puestas.every(function (c, i) { return puestas.indexOf(c) === i; })
        && !preguntas().some(function (q) { return q.puesta === null; });
    }

    /** Pregunta al servidor cuáles ya están. No escribe nada. Lo que se había marcado se desmarca: el «después» es otro. */
    async function comparar() {
      if (!tocaComparar()) return;
      const yo = ++est.compPedida;
      est.compPendiente = true;
      est.marcados = {};
      pintarYaEstan();
      actualizarBoton();
      let d = null;
      try {
        const cuerpo = cuerpoDelPlan();
        if (est.precioEs !== null) cuerpo.precioEs = est.precioEs;
        d = await ficha.comparar(cuerpo);
      } catch (err) { d = null; }
      if (yo !== est.compPedida) return;
      est.compPendiente = false;
      // En un libro, las columnas que se ven son las de UNA hoja: si el servidor ha comparado otra, no se enseña nada.
      const vale = !!d && Array.isArray(d.productos) && Array.isArray(d.filasQueYaEstan)
        && JSON.stringify(d.hoja || null) === JSON.stringify(est.plan.hoja || null);
      est.comp = vale ? d : null;
      if (!vale) setAlert('error', YA.noCompara);
      // Con la importación ya hecha, la vista previa no está: queda solo este bloque.
      if (paso.querySelector('#imp-preguntas')) actualizar(); else pintarYaEstan();
    }

    /** Hay algo que decir de los que ya están: alguno casa, o hay filas que no se tocan. */
    function hayYaEstan() { return !!est.comp && est.comp.filasQueYaEstan.length > 0; }

    function pintarYaEstan() {
      const caja = paso.querySelector('#imp-ya');
      if (!caja) return;
      const lista = paso.querySelector('#imp-ya-lista');
      const conResultado = !!paso.querySelector('#imp-ya-resultado').firstChild;
      mostrar('#imp-ya', hayYaEstan() || conResultado);
      errorYaEstan('');
      if (!hayYaEstan()) { lista.innerHTML = ''; pintarQueEsElPrecio(); return; }
      pintarQueEsElPrecio();
      const c = est.comp;
      // La cabecera de «Precio» que no se ha contestado: ni lista ni botón, solo la pregunta.
      const casillas = c.productos.map(filaYaEsta).join('');
      // SCRUM-2185c · el servidor manda una entrada por FILA; el mismo nombre con el mismo motivo se dice una vez.
      const dichos = new Set();
      const noTocados = c.noTocados.filter(function (f) {
        const clave = JSON.stringify([f.nombre, f.motivo]);
        return !dichos.has(clave) && dichos.add(clave);
      }).map(function (f) {
        return '<li><strong>' + esc(f.nombre) + '</strong>: ' + esc(YA.motivo[f.motivo] || '') + '</li>';
      }).join('');
      lista.innerHTML = [
        (casillas ? '<p class="csv-guia">' + esc(YA.guia) + '</p>' : ''),
        (casillas ? '<label class="imp-ya-marca imp-ya-todos"><input type="checkbox" id="imp-ya-todos"/><span>' + esc(YA.marcarTodos) + '</span></label>' : ''),
        (casillas ? '<ul class="imp-ya-filas">' + casillas + '</ul>' : ''),
        (c.sinCambios ? '<p class="csv-guia" id="imp-ya-sin-cambios">' + esc(YA.sinCambios(c.sinCambios)) + '</p>' : ''),
        (noTocados ? '<ul class="imp-resultado" id="imp-ya-no-tocados">' + noTocados + '</ul>' : ''),
        (casillas ? '<p class="csv-guia">' + esc(YA.documentos) + '</p>' : ''),
        (casillas ? '<button type="button" class="btn-primary" id="imp-ya-actualizar"></button>' : ''),
      ].join('');
      if (!casillas) return;
      const todas = lista.querySelectorAll('.imp-ya-casilla');
      const todos = lista.querySelector('#imp-ya-todos');
      const alMarcar = function () {
        const n = Object.keys(est.marcados).length;
        todos.checked = n === todas.length;
        todos.indeterminate = n > 0 && n < todas.length;
        actualizarBotonYa();
      };
      todas.forEach(function (casilla) {
        casilla.onchange = function () {
          const id = casilla.getAttribute('data-ya-id');
          if (casilla.checked) est.marcados[id] = true; else delete est.marcados[id];
          alMarcar();
        };
      });
      todos.onchange = function () {
        est.marcados = {};
        todas.forEach(function (casilla) {
          casilla.checked = todos.checked;
          if (todos.checked) est.marcados[casilla.getAttribute('data-ya-id')] = true;
        });
        alMarcar();
      };
      lista.querySelector('#imp-ya-actualizar').onclick = actualizarMarcados;
      actualizarBotonYa();
    }

    /** Nace sin respuesta. Solo se rehace si aparece o se va: repintarla le quitaría el foco al teclado. */
    function pintarQueEsElPrecio() {
      const hueco = paso.querySelector('#imp-ya-pregunta');
      const toca = hayYaEstan() && est.comp.preguntaPrecio;
      if (!toca) { hueco.innerHTML = ''; return; }
      if (!hueco.firstChild) {
        hueco.innerHTML = '<fieldset class="segmented-field imp-pregunta"><legend class="segmented-legend">' + esc(YA.queEsElPrecio) + '</legend><div class="segmented">'
          + [['coste', YA.loQuePago], ['venta', YA.loQueCobro]].map(function (r) {
            return '<label class="segmented-option"><input type="radio" class="segmented-input" name="imp-r-precio-es" value="' + r[0] + '"/><span>' + esc(r[1]) + '</span></label>';
          }).join('') + '</div></fieldset>';
      }
      hueco.querySelectorAll('.segmented-input').forEach(function (radio) {
        radio.checked = radio.value === est.precioEs;
        radio.onchange = function () { est.precioEs = radio.value; return comparar(); };
      });
    }

    /** «10,00 € → 12,00 €» si cambia; el valor a secas si no. Un hueco es «—»: no se sabe, que no es cero. */
    function antesYDespues(antes, despues, escribir) {
      const pon = function (v) { return v === null || v === undefined ? '—' : escribir(v); };
      return pon(antes) === pon(despues) ? esc(pon(despues)) : esc(pon(antes)) + ' → <strong>' + esc(pon(despues)) + '</strong>';
    }

    function filaYaEsta(p) {
      const margen = function (x) { return window.margenCatalogo.margenDesde(x.coste, x.precio); };
      const porCiento = function (v) { return fmtTipoIvaEs(v / 100) + ' %'; };
      const dato = function (rotulo, html) { return '<div><dt>' + esc(rotulo) + '</dt><dd>' + html + '</dd></div>'; };
      const avisos = p.avisos.map(function (a) { return YA.aviso[a] ? YA.aviso[a](p) : ''; })
        .concat((p.dudas || []).map(function (d) {
          if (d.motivo !== 'coste_no_se_entiende') return '';
          return p.antes.coste === null ? YA.costeIlegibleSinCoste : YA.costeIlegible(d.valor || '');
        })).filter(Boolean);
      // Se nombra como en el archivo, que es lo que la persona tiene delante; si en su catálogo se llama de otra
      // forma, lo dice el aviso.
      return '<li class="imp-ya-fila' + (avisos.length ? ' imp-fila--duda' : '') + '">'
        + '<label class="imp-ya-marca"><input type="checkbox" class="imp-ya-casilla" data-ya-id="' + p.id + '"/><span class="imp-fila-nombre">' + esc(p.nombreEnArchivo) + '</span></label>'
        + '<dl class="imp-ya-importes">'
        + dato(YA.precio, antesYDespues(p.antes.precio, p.despues.precio, dinero))
        + dato(YA.coste, antesYDespues(p.antes.coste, p.despues.coste, dinero))
        + dato(YA.margen, antesYDespues(margen(p.antes), margen(p.despues), porCiento))
        + '</dl>'
        + avisos.map(function (t) { return '<p class="imp-ya-aviso">' + esc(t) + '</p>'; }).join('')
        + '</li>';
    }

    function actualizarBotonYa() {
      const btn = paso.querySelector('#imp-ya-actualizar');
      if (!btn) return;
      const n = Object.keys(est.marcados).length;
      btn.textContent = YA.rotuloActualizar(n);
      btn.disabled = n === 0 || est.compPendiente || est.actualizando || est.ejecutando;
    }

    function errorYaEstan(msg) {
      const p = paso.querySelector('#imp-ya-error');
      p.textContent = msg;
      p.classList.toggle('csv-oculto', !msg);
    }

    async function actualizarMarcados() {
      if (est.actualizando || est.compPendiente || est.ejecutando || !est.comp) return;
      const c = est.comp;
      const elegidos = c.productos.filter(function (p) { return est.marcados[p.id]; });
      if (!elegidos.length) return;
      est.actualizando = true;
      errorYaEstan('');
      actualizarBotonYa();
      actualizarBoton();
      try {
        const cuerpo = cuerpoDelPlan();
        cuerpo.huella = c.huella;
        cuerpo.mapeo = c.mapeo;
        if (c.precioEs !== null) cuerpo.precioEs = c.precioEs;
        // El «antes» y el «después» van tal cual se han visto: el servidor no cambia otra cosa.
        cuerpo.marcados = elegidos.map(function (p) { return { id: p.id, antes: p.antes, despues: p.despues }; });
        const d = await ficha.actualizar(cuerpo);
        est.actualizando = false;
        pintarActualizado(d, elegidos);
        alTerminar();
      } catch (err) {
        est.actualizando = false;
        const conocido = err && err.data && err.data.error === 'fichero_distinto';
        errorYaEstan(conocido ? textoError(ficha, err, true) : YA.noActualiza);
        actualizarBotonYa();
      }
      actualizarBoton();
    }

    function pintarActualizado(d, elegidos) {
      const quedan = (d.noActualizados || []).map(function (x) {
        const p = elegidos.find(function (e) { return e.id === x.id; });
        return '<li><strong>' + esc(p ? p.nombreEnArchivo : '') + '</strong>: ' + esc(YA.motivo[x.motivo] || textoMotivo(x.motivo)) + '</li>';
      }).join('');
      const caja = paso.querySelector('#imp-ya-resultado');
      caja.innerHTML = '<p class="imp-ya-hecho" id="imp-ya-hecho">' + esc(YA.hecho(d.actualizados)) + '</p>'
        + (quedan ? '<ul class="imp-resultado">' + quedan + '</ul>' : '')
        + (d.lote ? '<button type="button" class="btn-secondary" id="imp-ya-deshacer">' + esc(YA.deshacer) + '</button>' : '');
      // Lo que se veía ya no es lo que hay: la lista y la pregunta se van. `comp` se queda: dice qué filas no importar.
      paso.querySelector('#imp-ya-lista').innerHTML = '';
      paso.querySelector('#imp-ya-pregunta').innerHTML = '';
      est.marcados = {};
      const btn = caja.querySelector('#imp-ya-deshacer');
      if (btn) btn.onclick = function () { preguntarDeshacer(btn, d.lote); };
    }

    function preguntarDeshacer(btn, lote) {
      const caja = document.createElement('div');
      caja.className = 'alert info';
      caja.id = 'imp-ya-confirmar';
      caja.setAttribute('role', 'group');
      caja.innerHTML = '<p>' + esc(YA.confirmar) + '</p><div class="imp-botonera">'
        + '<button type="button" class="btn-primary" id="imp-ya-si">' + esc(YA.deshacer) + '</button>'
        + '<button type="button" class="btn-ghost" id="imp-ya-no">' + esc(YA.cancelar) + '</button></div>';
      btn.hidden = true;
      errorYaEstan('');
      btn.insertAdjacentElement('afterend', caja);
      const no = caja.querySelector('#imp-ya-no');
      no.onclick = function () { caja.remove(); btn.hidden = false; btn.focus(); };
      caja.querySelector('#imp-ya-si').onclick = async function () {
        const si = caja.querySelector('#imp-ya-si');
        if (si.disabled) return;
        si.disabled = true;
        no.disabled = true;
        let frase = null;
        try {
          const d = await ficha.deshacer({ lote: lote });
          frase = [d.devueltos > 0 || !d.noDevueltos ? YA.deshecho : '', d.noDevueltos ? YA.noDevueltos(d.noDevueltos) : ''].filter(Boolean).join(' ');
        } catch (err) {
          const codigo = err && err.data && err.data.error;
          if (codigo === 'ya_deshecha') frase = YA.deshecho;
          else if (codigo === 'no_es_la_ultima') frase = YA.noEsLaUltima;
          else errorYaEstan(YA.noDeshace); // se puede repetir: el servidor sigue por donde se quedó
        }
        caja.remove();
        if (frase === null) { btn.hidden = false; return; }
        btn.remove();
        const p = paso.querySelector('#imp-ya-hecho');
        p.textContent = frase;
        alTerminar();
      };
      no.focus();
    }

    // Importar hace lo mismo que antes con los que ya están (saltarlos), pero también con los que solo casan por el
    // código: el alta mira el nombre, y entrarían repetidos. La vista previa lo cuenta YA así: se importa lo que se ve.
    function planSinLosQueYaEstan() {
      const p = est.plan;
      if (!hayYaEstan()) return p;
      const ya = {};
      est.comp.filasQueYaEstan.forEach(function (n) { ya[n] = true; });
      const filas = p.filas.map(function (f) {
        if (ya[f.fila]) return { fila: f.fila, estado: 'ignorada', motivo: 'ya_existe', datos: null, dudas: [] };
        if (f.estado === 'importar' && est.comp.precioEs === 'coste') return { fila: f.fila, estado: 'rechazada', motivo: 'sin_precio', datos: null, dudas: [] };
        return f;
      });
      const contadas = filas.filter(function (f) { return f.motivo !== 'cabecera'; }); // como `motor.ts` (SCRUM-2185e)
      const n = function (e) { return contadas.filter(function (f) { return f.estado === e; }).length; };
      return Object.assign({}, p, {
        filas: filas, recuento: { entrada: contadas.length, importar: n('importar'), rechazadas: n('rechazada'), ignoradas: n('ignorada') },
      });
    }
    /** Las que ya están y las repetidas del archivo: quitada la primera, su repetida pasaría a entrar sin haberse visto. */
    function filasQueNoEntran() {
      if (!hayYaEstan()) return [];
      return planSinLosQueYaEstan().filas.filter(function (f) { return f.motivo === 'ya_existe' || f.motivo === 'duplicada_en_el_fichero'; })
        .map(function (f) { return f.fila; });
    }
    /** El servidor llama «excluida por la persona» a lo que esta pantalla le quita: se dice el motivo de verdad. */
    function motivosDelResultado(porMotivo) {
      const m = Object.assign({}, porMotivo);
      if (!m.excluida_por_la_persona) return m;
      delete m.excluida_por_la_persona;
      const quitadas = filasQueNoEntran();
      planSinLosQueYaEstan().filas.forEach(function (f) { if (quitadas.indexOf(f.fila) >= 0) m[f.motivo] = (m[f.motivo] || 0) + 1; });
      return m;
    }

    // ── PASO 1 · LA VISTA PREVIA ─────────────────────────────────────────────────────────────
    function pintarVista() {
      const p = est.plan;
      const filaMax = Math.min(p.filas.length, MAX_OPCIONES_CABECERA);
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
        (ficha.comparar ? HUECO_YA_ESTAN : ''),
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
      const p = planSinLosQueYaEstan();
      pintarYaEstan();
      recalculando(false);
      const faltaRespuesta = pintarPreguntas();
      const completo = mapeoCompleto();
      const listo = completo && !faltaRespuesta;
      // Si lo único que falta es contestar, la pregunta ya lo dice: «Revisa las columnas» sobraría.
      // Y si el archivo solo trae el coste, no le falta el precio: sirve para actualizar los que ya están.
      mostrar('#imp-revisa', !completo && !faltaRespuesta && !est.compPendiente && !hayYaEstan());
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
      const x = planSinLosQueYaEstan().recuento.importar;
      btn.textContent = x === 1 ? ficha.uno : ficha.varios(x);
      btn.disabled = est.pendiente || est.compPendiente || est.actualizando || x === 0;
    }

    // ── PASO 2 · ejecutar el plan que se ve ──────────────────────────────────────────────────
    async function ejecutar() {
      if (est.ejecutando || est.pendiente || est.compPendiente || est.actualizando) return;
      const btn = paso.querySelector('#imp-importar');
      est.ejecutando = true;
      btn.disabled = true;
      btn.textContent = 'Importando…';
      actualizarBotonYa();
      setAlert(null, '');
      try {
        const cuerpo = cuerpoDelPlan();
        cuerpo.huella = est.huella;
        if (hayYaEstan()) {
          cuerpo.excluidas = filasQueNoEntran();
          if (est.comp.precioEs !== null) cuerpo.precioEs = est.comp.precioEs;
        }
        const d = await ficha.ejecutar(cuerpo);
        const motivos = listaDeMotivos(motivosDelResultado(d.porMotivo || {}));
        const ya = paso.querySelector('#imp-ya');
        paso.innerHTML = [
          '<h4 class="imp-titulo">Importación terminada</h4>',
          '<p class="imp-recuento" id="imp-recuento-final" role="status">' + esc(C.textoRecuentoFinal(d.recuento)) + '</p>',
          motivos,
          '<button class="btn-primary csv-boton-14" id="imp-fin">Cerrar</button>',
        ].join('');
        paso.querySelector('#imp-fin').onclick = cerrar;
        est.ejecutando = false;
        // Importar los nuevos no cierra la puerta a actualizar los que ya estaban, ni a deshacerlo.
        if (ya && !ya.classList.contains('csv-oculto')) {
          paso.querySelector('#imp-fin').insertAdjacentElement('beforebegin', ya);
          actualizarBotonYa();
        }
        alTerminar();
      } catch (err) {
        est.ejecutando = false;
        setAlert('error', textoError(ficha, err, true));
        actualizarBoton();
        actualizarBotonYa();
      }
    }

    pintarElegir();
  }

  // Para el test: leídos de AQUÍ, no copiados en otro sitio. Colgados de la función, no en otra global.
  abrirImportadorCatalogo.textos = { FICHAS: FICHAS, MOTIVO: MOTIVO, DUDA: DUDA, PREGUNTA: PREGUNTA, YA: YA, textoError: textoError, lecturasDe: lecturasDe, DE_BAJA: ROTULO_DE_BAJA };
  window.abrirImportadorCatalogo = abrirImportadorCatalogo;
})();
