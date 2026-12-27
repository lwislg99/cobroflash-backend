// public/dashboard/js/importadorVistaPrevia.js
// SCRUM-1905b · LA VISTA PREVIA EDITABLE DEL IMPORTADOR DE CLIENTES (S2; el motor es de S1, SCRUM-1905).
//
// La lección del 3-dic (SCRUM-1879 c.23151): con el fichero real del piloto entraron 0 de 192; con
// UNA columna reasignada a mano, 192 de 192. Por eso esta pantalla existe para una cosa: que la
// persona vea lo que se ha entendido y pueda reasignar CUALQUIER columna, con el recuento a la
// vista y recalculado al momento.
//
// EL NAVEGADOR NO PARSEA NADA (SCRUM-312). Sube los BYTES y el servidor decide:
//   · POST /admin/customers/import/analizar {fichero, codificacion?}            → el plan propuesto
//   · POST /admin/customers/import/analizar {fichero, codificacion, mapeo}      → el plan con SU mapeo
//   · POST /admin/customers/import/ejecutar {fichero, codificacion, huella, mapeo, excluidas}
// El plan no trae las celdas crudas: trae, por columna, hasta 5 MUESTRAS y, por fila, el cliente que
// saldría y su estado/motivo. Así que la vista previa es la tabla de COLUMNAS (título, selector,
// muestras) y debajo la lista FILA A FILA (nota de diseño aprobada con el lote, SCRUM-1656 c.23156).
//
// LAS TRES LEYES (SCRUM-1905):
//   ① el código manda y el modelo solo SUGIERE: la sugerencia «✦» es un botón; jamás se aplica sola.
//   ② todo es editable: cada columna y la fila de los títulos.
//   ③ el recuento cuadra SIEMPRE y SIEMPRE está a la vista: «Entraron N → X · Y · Z».
//
// Microcopy: lote firmado por el orquestador por delegación, SCRUM-1656 c.23156 (uso nº40); los
// textos reutilizados son los ya firmados del modal anterior (SCRUM-985/1022/1136). NO reformular.
(function () {
  'use strict';

  // Los roles del motor (`ROLES` en motor.ts), en el orden en que se ofrecen: «dejar fuera» primero,
  // como en el modal de siempre. El test compara este CONJUNTO con el del motor: si el motor añade
  // un rol, cae allí.
  const ROLES = ['ignorar', 'nombre', 'apellidos', 'telefono', 'correo', 'contacto', 'nif',
    'direccion', 'cp', 'ciudad', 'provincia', 'notas'];

  // Rótulos: los de SCRUM-1136 c.17445 donde ya existían, y «Apellidos» / «Contacto…» de c.23156.
  const ROTULO_ROL = {
    ignorar: '— dejar fuera —', nombre: 'Nombre', apellidos: 'Apellidos', telefono: 'Teléfono',
    correo: 'Email', contacto: 'Contacto (teléfono o email)', nif: 'NIF/CIF', direccion: 'Dirección',
    cp: 'Código postal', ciudad: 'Población', provincia: 'Provincia', notas: 'Notas',
  };

  // Motivos de FILA del plan (no importadas) y de la EJECUCIÓN. Códigos estables del motor.
  const MOTIVO = {
    titulo: 'Parece un título',
    fila_vacia: 'Fila vacía',
    cabecera: 'Es la fila de los títulos',
    cabecera_repetida: 'Repite la fila de los títulos',
    fila_de_totales: 'Es una fila de totales',
    sin_nombre: 'No tiene nombre',
    nif_no_valido: 'El NIF/CIF no es válido',
    solo_nombre: 'Solo tiene nombre: falta un teléfono, email o NIF',
    duplicada_en_el_fichero: 'Repetida en el archivo',
    excluida_por_la_persona: 'La has dejado fuera',
    ya_existe: 'Ya estaba en tus clientes',
    sin_llave: 'Sin teléfono, email ni NIF para comprobar si ya existe',
    error_al_guardar: 'No se pudo guardar: vuelve a intentarlo',
  };

  // Dudas de una fila que SÍ se importa: se marcan para revisar.
  function textoDuda(d) {
    if (d.motivo === 'antes_de_la_cabecera') return 'Revisa: está encima de la fila de los títulos';
    if (d.motivo === 'valor_de_mas') return 'Revisa: trae un dato de más (' + (d.valor || '') + ')';
    if (d.motivo === 'cp_no_valido') return 'Revisa: código postal raro (' + (d.valor || '') + ')';
    if (d.motivo === 'nif_no_valido') return 'Revisa: NIF/CIF no válido, se importa sin él (' + (d.valor || '') + ')';
    return null; // un código que esta pantalla no conoce no se pinta como texto inventado
  }

  // Errores de las dos rutas, por CÓDIGO (`err.data.error`).
  function textoError(err, alEjecutar) {
    const d = (err && err.data) || {};
    switch (d.error) {
      case 'sin_fichero': return 'No hemos recibido ningún archivo. Vuelve a elegirlo.';
      case 'formato_no_admitido': return 'Este archivo no lo podemos leer. Guárdalo como Excel (.xlsx) o CSV y vuelve a subirlo.'; // SCRUM-2050 comentario 23629
      case 'fichero_ilegible': return 'No hemos podido leer el archivo. Ábrelo en Excel, guárdalo otra vez y vuelve a subirlo.'; // ídem
      case 'fichero_vacio': return 'El archivo está vacío.';
      case 'demasiadas_filas': return 'El archivo tiene más de ' + d.max + ' filas. Pártelo en varios.';
      case 'fichero_distinto': return 'El archivo ha cambiado desde la vista previa. Vuelve a subirlo.';
      case 'mapeo_no_valido': return 'Revisa las columnas: falta el Nombre o hay una que no vale.';
      default: return alEjecutar ? 'No hemos podido importar el archivo.' : 'No hemos podido leer el archivo.';
    }
  }

  // SCRUM-1975 · LA JERARQUÍA de la vista previa (pedido del fundador, 8-dic: más bonita y cómoda una vez
  // elegido el fichero; la cita literal, en el ticket): arriba, lo que NO entrará; sobre la tabla, cómo quedan las
  // columnas. Firmados por delegación del fundador (SCRUM-1656 c.23296); ficha en
  // `docs/microcopy/2026-12-09-SCRUM-1975-jerarquia-importador.md`. Los motivos de fila son los de `MOTIVO`
  // (c.23156) con la forma «{motivo}: {n}» del resultado final. El distintivo de «con sugerencia» es el de la leyenda
  // que va JUSTO debajo (`distintivoIA`, 1927): no se pinta otro, una procedencia se dice una vez.
  const TEXTOS_JERARQUIA = {
    columnas: 'Columnas: ', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23296
    casadas: function (n) { return n === 1 ? '1 casada' : n + ' casadas'; }, // APROBADO por delegación del fundador · SCRUM-1656 comentario 23296
    conSugerencia: function (n) { return n + ' con sugerencia'; }, // APROBADO por delegación del fundador · SCRUM-1656 comentario 23296
    sinDestino: function (n) { return n + ' sin destino'; }, // APROBADO por delegación del fundador · SCRUM-1656 comentario 23296
    noEntrara: 'Lo que no entrará', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23296
    paraRevisar: function (n) { return n === 1 ? '1 fila para revisar' : n + ' filas para revisar'; }, // APROBADO por delegación del fundador · SCRUM-1656 comentario 23296
  };

  // SCRUM-1956k · LO ADIVINADO SE MARCA PARA REVISARLO. Decisión del fundador (panel, 2026-12-11T06:52:44Z): que las
  // abreviaturas muy claras se adivinen «pero aun asi te deje modificarlo». El motor las marca con origen
  // `abreviatura` (SCRUM-1956i); aquí se dice junto al desplegable de esa columna, con el título tal cual llegó.
  const TEXTO_DEDUCIDA = function (cabecera) { return 'Lo hemos deducido del título «' + cabecera + '». Cámbialo si no es.'; }; // APROBADO por delegación del fundador · SCRUM-1656 comentario 23432

  // SCRUM-1956u · EL NIF QUE NO VALE SE ESCRIBE A MANO, O SE ACEPTA LA SUGERENCIA (fundador, SCRUM-1936 c.23340). Nada se
  // aplica solo, y quien decide si vale es el servidor: aquí no se valida. Ficha en
  // `docs/microcopy/2026-12-24-SCRUM-1956-nif-a-mano.md`.
  const TEXTOS_NIF = {
    campo: 'NIF/CIF correcto', // APROBADO por delegación del fundador · SCRUM-1656 comentario 24963
    guardar: 'Guardar NIF', // APROBADO por delegación del fundador · SCRUM-1656 comentario 24963
    usar: function (nif) { return 'Usar ' + nif; }, // APROBADO por delegación del fundador · SCRUM-1656 comentario 24963
    porLaLetra: 'Por el número, la letra sería esta. Compruébalo antes de usarlo.', // APROBADO por delegación del fundador · SCRUM-1656 comentario 24963
    porElDigito: 'Por el número, el último dígito sería este. Compruébalo antes de usarlo.', // APROBADO por delegación del fundador · SCRUM-1656 comentario 24963
    tampoco: 'Ese NIF/CIF tampoco es válido. Revísalo.', // APROBADO por delegación del fundador · SCRUM-1656 comentario 24963
    corregido: 'NIF/CIF corregido por ti', // APROBADO por delegación del fundador · SCRUM-1656 comentario 24963
  };

  /** SCRUM-1975 · el estado de UNA columna: 'sugerencia' (de la IA, pendiente de elegir) · 'sin_destino' · 'casada'. */
  function estadoDeColumna(ini, rolAhora, conIA) {
    if (ini && ini.sugerencia && ROTULO_ROL[ini.sugerencia.rol] && rolAhora !== ini.sugerencia.rol && conIA) return 'sugerencia';
    return rolAhora === 'ignorar' ? 'sin_destino' : 'casada';
  }

  // SCRUM-2099 · QUÉ HOJA SE HA LEÍDO, cuando el libro trae más de una (antes se leía la primera que servía y no se
  // decía cuál). Firmado por el orquestador por delegación del fundador (SCRUM-1656 c.23779); ficha en
  // `docs/microcopy/2026-12-21-SCRUM-2099-hoja-leida-y-de-baja.md`. Devuelve HTML con el nombre ESCAPADO: el nombre
  // de la hoja lo escribe quien hizo el archivo. Con una sola hoja, o sin nombre, no se dice nada.
  function textoHoja(h) {
    if (!h || !(h.total > 1) || !h.nombre) return '';
    return 'Hemos leído la hoja “' + esc(h.nombre) + '”, de las ' + h.total + ' que tiene el archivo. Si tu lista está en otra, ponla la primera y vuelve a subirlo.'; // APROBADO por delegación del fundador · SCRUM-1656 comentario 23779
  }

  const MAX_FILAS_VISTAS = 200;
  const MAX_OPCIONES_CABECERA = 50;

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * SCRUM-1927 · el ✦ de procedencia, del componente compartido (`distintivoIA.js`, cargado ANTES; el
   * orden se declara en el banco). Sin fallback a propósito: si faltara, la pantalla lo enseña roto.
   * Devuelve '' con cualquier origen que no sea 'ia'.
   */
  function distintivo(origen) { return window.distintivoIA.procedencia(origen); }

  /** A, B, … Z, AA, AB… — la letra de la columna, como en la hoja de cálculo. */
  function letraColumna(i) {
    let s = '';
    let n = i + 1;
    while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }

  function textoRecuento(r) {
    const entrada = r.entrada === 1 ? 'Entró 1 fila' : 'Entraron ' + r.entrada + ' filas';
    return entrada + ' → se importarán ' + r.importar + ' · rechazadas ' + r.rechazadas + ' · ignoradas ' + r.ignoradas;
  }
  function textoRecuentoFinal(r) {
    const entrada = r.entrada === 1 ? 'Entró 1 fila' : 'Entraron ' + r.entrada + ' filas';
    return entrada + ' → creados ' + r.creadas + ' · rechazadas ' + r.rechazadas + ' · ignoradas ' + r.ignoradas;
  }

  /** Bytes → base64 sin pasar por texto (los acentos se deciden en el servidor). */
  function base64DeBytes(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  /** `alCerrar` (SCRUM-2198q): quien lo abre desde otra pantalla se entera de que se ha cerrado, haya importado o no. */
  function abrirImportadorVistaPrevia(opciones) {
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
    overlay.querySelector('.modal').prepend(cabeceraModal({
      titulo: '⬆ Importar clientes desde CSV o Excel', idCierre: 'imp-cerrar',
    }));
    document.body.appendChild(overlay);

    const cerrar = function () { overlay.remove(); if (opciones && typeof opciones.alCerrar === 'function') opciones.alCerrar(); };
    overlay.querySelector('#imp-cerrar').onclick = cerrar;
    overlay.addEventListener('click', function (e) { if (e.target === overlay) cerrar(); });

    const alertEl = overlay.querySelector('#imp-alert');
    const paso = overlay.querySelector('#imp-paso');

    // `base64`: los BYTES tal cual, que viajan en cada llamada. `inicial`: las columnas de la
    // PRIMERA propuesta — de ahí salen el aviso «No sabemos…», la corrección y la sugerencia ✦,
    // que el plan con el mapeo de la persona ya no trae (su origen pasa a ser «persona»).
    const est = {
      base64: null, codificacion: null, desdeFichero: false,
      // `origenIA`: el `cerebro.origen` de la PRIMERA propuesta ('ia' | 'codigo'). Solo con 'ia' se pinta
      // el ✦ (SCRUM-1927, candado ④); el plan con el mapeo de la persona siempre trae 'codigo'.
      plan: null, huella: null, inicial: [], mapeo: null, origenIA: null,
      pedida: 0, pendiente: false, ejecutando: false,
      // SCRUM-1956k · las columnas cuyo desplegable la persona ha cambiado a mano (índice → true): su marca de
      // «lo hemos deducido» ya no sale, aunque vuelva a elegir lo mismo. Se vacía con cada propuesta nueva.
      tocadas: {},
      // SCRUM-1956u · `nifs`: los que la persona ha guardado, en orden ({fila, columna, de, nif}); `borradores`: lo
      // escrito sin guardar (clave → texto), para que repintar la lista no lo borre. Los dos son de ESTE fichero:
      // se vacían en `analizar` con cada propuesta nueva (otro fichero, u otra forma de leer los acentos).
      nifs: [], borradores: {},
    };

    function setAlert(tipo, msg) {
      alertEl.textContent = msg || '';
      alertEl.className = 'alert' + (tipo ? ' ' + tipo : '') + (msg ? '' : ' csv-oculto');
      // SCRUM-1762z · «Importar» está al final de una lista larga y este aviso, arriba: sin traerlo, el fallo no se ve.
      if (tipo === 'error' && typeof alertEl.scrollIntoView === 'function') alertEl.scrollIntoView({ block: 'nearest' });
    }

    // ── PASO 0 · elegir el fichero (textos firmados de SCRUM-985/1022) ───────────────────────
    function pintarElegir() {
      setAlert(null, '');
      paso.innerHTML = [
        '<p class="csv-guia">',
        'Sube el <strong>.csv</strong> o el <strong>.xlsx</strong> de tu Excel. Da igual el orden de las columnas: ',
        'te diremos qué hemos entendido antes de importar nada.',
        '</p>',
        '<div id="imp-dropzone" class="csv-dropzone">',
        '<div class="csv-dropzone-texto">',
        '📂 Arrastra tu fichero o <span class="csv-dropzone-enlace">haz click para elegirlo</span>',
        '</div>',
        '<input type="file" id="imp-fichero" accept=".csv,.txt,.xlsx,.ods,.docx" hidden/>',
        '</div>',
        '<div class="csv-separador">— o pega el contenido —</div>',
        '<textarea id="imp-pegar" rows="4" placeholder="nombre;telefono;email" class="csv-pegar"></textarea>',
        '<button class="btn-secondary csv-boton-8" id="imp-seguir">Continuar</button>',
      ].join('');

      const input = paso.querySelector('#imp-fichero');
      const zona = paso.querySelector('#imp-dropzone');
      zona.addEventListener('click', function () { input.click(); });
      zona.addEventListener('dragover', function (e) { e.preventDefault(); zona.classList.add('imp-arrastrando'); });
      zona.addEventListener('dragleave', function () { zona.classList.remove('imp-arrastrando'); });
      zona.addEventListener('drop', function (e) {
        e.preventDefault();
        zona.classList.remove('imp-arrastrando');
        if (e.dataTransfer.files && e.dataTransfer.files[0]) leerFichero(e.dataTransfer.files[0]);
      });
      input.addEventListener('change', function (e) { if (e.target.files[0]) leerFichero(e.target.files[0]); });

      paso.querySelector('#imp-seguir').onclick = function () {
        const pegado = paso.querySelector('#imp-pegar').value.trim();
        if (!pegado) { setAlert('error', 'No hemos recibido ningún archivo. Vuelve a elegirlo.'); return; }
        // El texto PEGADO ya viene decodificado: se manda en UTF-8 y la pregunta de los acentos no aplica.
        est.base64 = base64DeBytes(new TextEncoder().encode(pegado));
        est.desdeFichero = false;
        return analizar('utf-8', null);
      };
    }

    function leerFichero(file) {
      const reader = new FileReader();
      reader.onload = function (e) {
        est.base64 = base64DeBytes(new Uint8Array(e.target.result));
        est.desdeFichero = true;
        analizar(null, null);
      };
      reader.readAsArrayBuffer(file);
    }

    // ── La llamada a /analizar. Sin `mapeo`: la propuesta. Con él: el plan de la persona. ────
    // Una petición vieja que vuelve tarde NO pinta: manda la última (`pedida`).
    async function analizar(codificacion, mapeo) {
      const yo = ++est.pedida;
      est.pendiente = true;
      if (!est.plan) setAlert('info', 'Leyendo el archivo…');
      else marcarRecalculando(true);
      try {
        const cuerpo = { fichero: est.base64, codificacion: codificacion || undefined };
        // Con mapeo, también `excluidas` (vacío: esta pantalla no excluye filas a mano), igual que en
        // /ejecutar: así los dos planes se construyen con los mismos datos.
        if (mapeo) { cuerpo.mapeo = mapeo; cuerpo.excluidas = []; }
        else { est.nifs = []; est.borradores = {}; }
        const d = await apiRequest('/admin/customers/import/analizar', { method: 'POST', body: JSON.stringify(cuerpo) });
        if (yo !== est.pedida) return;
        est.pendiente = false;
        const nueva = !mapeo;
        est.plan = d;
        est.huella = d.huella;
        est.codificacion = d.codificacion || codificacion || null;
        est.mapeo = { filaCabecera: d.mapeo.filaCabecera, columnas: d.mapeo.columnas.slice() };
        if (est.nifs.length) est.mapeo.nifs = est.nifs.slice();
        setAlert(null, '');
        if (nueva) {
          est.origenIA = (d.cerebro && d.cerebro.origen) || null;
          est.tocadas = {};
          est.inicial = d.columnas.map(function (c) {
            return { rol: c.rol, origen: c.origen, cabecera: c.cabecera, correccion: c.correccion || null, sugerencia: c.sugerencia || null };
          });
          pintarVista();
        } else {
          actualizar();
        }
      } catch (err) {
        if (yo !== est.pedida) return;
        est.pendiente = false;
        marcarRecalculando(false);
        setAlert('error', textoError(err, false));
        actualizarBoton();
      }
    }

    function recalcular() {
      est.mapeo = leerMapeo();
      actualizarBoton();
      return analizar(est.codificacion, est.mapeo);
    }

    function leerMapeo() {
      const columnas = [];
      paso.querySelectorAll('.imp-rol').forEach(function (sel) {
        columnas[Number(sel.getAttribute('data-col'))] = sel.value;
      });
      const cab = paso.querySelector('#imp-cabecera').value;
      const mapeo = { filaCabecera: cab === '' ? null : Number(cab), columnas: columnas };
      if (est.nifs.length) mapeo.nifs = est.nifs.slice();
      return mapeo;
    }

    // ── PASO 1 · LA VISTA PREVIA ───────────────────────────────────────────────────────────
    function pintarVista() {
      const p = est.plan;
      const ncol = p.ncol;

      const filaMax = Math.min(p.recuento.entrada, MAX_OPCIONES_CABECERA);
      const opcionesCab = ['<option value="">Sin fila de títulos</option>'];
      for (let n = 1; n <= filaMax; n++) opcionesCab.push('<option value="' + n + '">Fila ' + n + '</option>');
      if (p.mapeo.filaCabecera && p.mapeo.filaCabecera > filaMax) {
        opcionesCab.push('<option value="' + p.mapeo.filaCabecera + '">Fila ' + p.mapeo.filaCabecera + '</option>');
      }

      const titulos = [];
      const selectores = [];
      const notas = [];
      for (let j = 0; j < ncol; j++) {
        const c = p.columnas[j];
        titulos.push('<th scope="col" class="imp-th" data-th-col="' + j + '">'
          + '<span class="imp-letra">Columna ' + letraColumna(j) + '</span>'
          + '<span class="imp-cabecera-original">' + (c.cabecera ? esc(c.cabecera) : '(sin título)') + '</span>'
          + '</th>');
        const opciones = ROLES.map(function (r) {
          return '<option value="' + r + '">' + esc(ROTULO_ROL[r]) + '</option>';
        }).join('');
        selectores.push('<td><select class="imp-rol csv-campo-select" data-col="' + j + '"'
          + ' aria-label="Columna ' + letraColumna(j) + '">' + opciones + '</select></td>');
        notas.push('<td class="imp-td-nota" data-nota-col="' + j + '"></td>');
      }
      const nMuestras = Math.max.apply(null, [0].concat(p.columnas.map(function (c) { return c.muestras.length; })));
      const muestras = [];
      for (let i = 0; i < nMuestras; i++) {
        muestras.push('<tr>' + p.columnas.map(function (c) {
          return '<td class="imp-muestra">' + esc(c.muestras[i] == null ? '' : c.muestras[i]) + '</td>';
        }).join('') + '</tr>');
      }
      const haySugerencias = est.inicial.some(function (c) { return !!c.sugerencia; });

      paso.innerHTML = [
        // SCRUM-2099 · qué hoja del libro se ha leído, ENCIMA del recuento (solo si el libro trae más de una).
        (textoHoja(p.hoja) ? '<p class="csv-guia" id="imp-hoja">' + textoHoja(p.hoja) + '</p>' : ''),
        '<div class="imp-recuento" id="imp-recuento" role="status" aria-live="polite"></div>',
        // SCRUM-1975 ② · lo que no entrará, ARRIBA (antes, solo en la lista fila a fila, al final).
        '<div class="imp-problemas csv-oculto" id="imp-problemas"></div>',
        '<h4 class="imp-titulo">Así hemos entendido tus columnas</h4>',
        '<p class="csv-guia">Cambia cualquier columna si no es lo que pone. El recuento se actualiza al momento.</p>',
        '<label class="imp-etiqueta" for="imp-cabecera">Fila de los títulos</label>',
        '<select id="imp-cabecera" class="imp-cabecera csv-campo-select">' + opcionesCab.join('') + '</select>',
        // SCRUM-1975 ① · cómo quedan las columnas, de un vistazo; cada columna lleva además su marca de color.
        '<p class="imp-columnas-resumen" id="imp-columnas-resumen"></p>',
        // SCRUM-1927 · el ✦ lo pone SOLO el componente (firma nº49, SCRUM-1656 c.23190), y solo con origen 'ia'.
        (haySugerencias && distintivo(est.origenIA)
          ? '<p class="imp-leyenda-ia">' + distintivo(est.origenIA) + 'Sugerencia automática: no cambia nada hasta que la eliges.</p>' : ''),
        '<div class="imp-tabla-scroll">',
        '<table class="imp-tabla">',
        '<thead><tr>' + titulos.join('') + '</tr><tr>' + selectores.join('') + '</tr><tr>' + notas.join('') + '</tr></thead>',
        '<tbody>' + muestras.join('') + '</tbody>',
        '</table>',
        '</div>',
        '<p class="imp-sin-nombre csv-oculto" id="imp-sin-nombre">Elige qué columna es el Nombre para poder importar.</p>',
        (p.origen === 'csv' && est.desdeFichero
          ? '<button class="btn-ghost imp-acentos" id="imp-acentos">¿Se ven raros los acentos? Probar de otra forma</button>' : ''),
        '<h4 class="imp-titulo">Fila a fila</h4>',
        '<ol class="imp-filas" id="imp-filas"></ol>',
        '<p class="csv-guia csv-oculto" id="imp-recorte"></p>',
        '<div class="imp-botonera">',
        '<button class="btn-primary" id="imp-importar"></button>',
        '<button class="btn-secondary" id="imp-otro">Elegir otro archivo</button>',
        '</div>',
      ].join('');

      paso.querySelector('#imp-cabecera').value = p.mapeo.filaCabecera == null ? '' : String(p.mapeo.filaCabecera);
      paso.querySelectorAll('.imp-rol').forEach(function (sel) {
        sel.value = p.mapeo.columnas[Number(sel.getAttribute('data-col'))];
        // SCRUM-1956k · el cambio A MANO (solo la persona dispara `change`) quita la marca de esa columna.
        sel.addEventListener('change', function () { est.tocadas[sel.getAttribute('data-col')] = true; });
        sel.addEventListener('change', recalcular);
      });
      paso.querySelector('#imp-cabecera').addEventListener('change', recalcular);
      paso.querySelector('#imp-importar').onclick = ejecutar;
      paso.querySelector('#imp-otro').onclick = function () {
        est.plan = null; est.inicial = []; est.mapeo = null; est.pedida++;
        pintarElegir();
      };
      const acentos = paso.querySelector('#imp-acentos');
      if (acentos) {
        acentos.onclick = function () {
          est.plan = null;
          return analizar(est.codificacion === 'windows-1252' ? 'utf-8' : 'windows-1252', null);
        };
      }
      actualizar();
    }

    /** Lo que cambia con cada recálculo: recuento, notas de columna, filas y botón. */
    function actualizar() {
      const p = est.plan;
      marcarRecalculando(false);
      paso.querySelector('#imp-recuento').textContent = textoRecuento(p.recuento);

      for (let j = 0; j < p.ncol; j++) {
        const celda = paso.querySelector('[data-nota-col="' + j + '"]');
        const ini = est.inicial[j] || {};
        const rolAhora = est.mapeo.columnas[j];
        const partes = [];
        if (ini.correccion && rolAhora === ini.correccion.a) {
          partes.push('<p class="imp-nota">Ponía ' + esc(ROTULO_ROL[ini.correccion.de]) + ', pero trae '
            + esc(ROTULO_ROL[ini.correccion.a]) + ': la hemos cambiado.</p>');
        }
        if (ini.origen === 'ninguno' && rolAhora === 'ignorar') {
          partes.push('<p class="imp-nota">No sabemos qué es esta columna. Elige un campo o déjala fuera.</p>');
        }
        // SCRUM-1956k · adivinada por abreviatura y sin tocar: se dice, con la forma de las notas de columna (texto,
        // no solo color) y el desplegable la anuncia. El título viene del fichero: se escapa.
        let deducida = false;
        if (ini.origen === 'abreviatura' && ini.cabecera && rolAhora === ini.rol && !est.tocadas[j]) {
          deducida = true;
          partes.push('<p class="imp-nota" id="imp-deducida-' + j + '" data-deducida-col="' + j + '">'
            + esc(TEXTO_DEDUCIDA(ini.cabecera)) + '</p>');
        }
        const sel = paso.querySelector('.imp-rol[data-col="' + j + '"]');
        if (sel) sel.removeAttribute('aria-describedby');
        if (sel && deducida) sel.setAttribute('aria-describedby', 'imp-deducida-' + j);
        // Sin origen 'ia' detrás no hay sugerencia que enseñar (candado ④ de SCRUM-1927). Elegida o
        // editada por la persona (`rolAhora` ya es el sugerido), el botón y su ✦ se van.
        if (ini.sugerencia && ROTULO_ROL[ini.sugerencia.rol] && rolAhora !== ini.sugerencia.rol && distintivo(est.origenIA)) {
          partes.push('<button type="button" class="imp-sugerencia" data-sugerencia-col="' + j + '" data-rol="'
            + esc(ini.sugerencia.rol) + '">Sugerencia: ' + esc(ROTULO_ROL[ini.sugerencia.rol]) + '</button>'
            + distintivo(est.origenIA));
        }
        celda.innerHTML = partes.join('');
        const boton = celda.querySelector('.imp-sugerencia');
        if (boton) {
          boton.onclick = function () {
            const sel = paso.querySelector('.imp-rol[data-col="' + boton.getAttribute('data-sugerencia-col') + '"]');
            sel.value = boton.getAttribute('data-rol');
            return recalcular();
          };
        }
      }

      // SCRUM-1975 ① · cada columna, su marca; y la línea que las cuenta (las partes en 0 no salen).
      const conIA = !!distintivo(est.origenIA);
      const cuenta = { casada: 0, sugerencia: 0, sin_destino: 0 };
      for (let j = 0; j < p.ncol; j++) {
        const e = estadoDeColumna(est.inicial[j], est.mapeo.columnas[j], conIA);
        cuenta[e]++;
        const th = paso.querySelector('[data-th-col="' + j + '"]');
        if (th) th.setAttribute('data-col-estado', e);
      }
      const J = TEXTOS_JERARQUIA;
      const partesCol = [];
      if (cuenta.casada) partesCol.push(J.casadas(cuenta.casada));
      if (cuenta.sugerencia) partesCol.push(J.conSugerencia(cuenta.sugerencia));
      if (cuenta.sin_destino) partesCol.push(J.sinDestino(cuenta.sin_destino));
      paso.querySelector('#imp-columnas-resumen').textContent = partesCol.length ? J.columnas + partesCol.join(' · ') : '';

      // SCRUM-1975 ② · lo que no entrará (las RECHAZADAS, por motivo) y las que entran con duda, arriba.
      // Las ignoradas no son un problema (títulos, vacías, la cabecera): ya las cuenta el recuento.
      const porMotivo = {};
      let conDuda = 0;
      p.filas.forEach(function (f) {
        if (f.estado === 'rechazada') porMotivo[f.motivo] = (porMotivo[f.motivo] || 0) + 1;
        if (f.estado === 'importar' && (f.dudas || []).map(textoDuda).filter(Boolean).length) conDuda++;
      });
      const motivos = Object.keys(porMotivo).map(function (m) {
        return '<li>' + esc(MOTIVO[m] || m) + ': ' + porMotivo[m] + '</li>';
      });
      const problemas = paso.querySelector('#imp-problemas');
      problemas.innerHTML = (motivos.length ? '<p class="imp-problemas-titulo">' + esc(J.noEntrara) + '</p><ul class="imp-resultado">' + motivos.join('') + '</ul>' : '')
        + (conDuda ? '<p class="imp-problemas-revisar">' + esc(J.paraRevisar(conDuda)) + '</p>' : '');
      problemas.classList.toggle('csv-oculto', !motivos.length && !conDuda);

      const vistas = p.filas.slice(0, MAX_FILAS_VISTAS);
      const conFoco = document.activeElement && paso.contains(document.activeElement) ? document.activeElement.id : '';
      paso.querySelector('#imp-filas').innerHTML = vistas.map(pintarFila).join('');
      conectarNifs();
      // Repintar la lista quita el foco a quien estaba en ella: vuelve a su sitio, o al campo si el botón ya no está.
      if (/^imp-nif-/.test(conFoco)) {
        const suyo = paso.querySelector('#' + conFoco) || paso.querySelector('#' + conFoco.replace(/^imp-nif-[a-z]+-/, 'imp-nif-campo-'));
        if (suyo) suyo.focus();
      }
      const recorte = paso.querySelector('#imp-recorte');
      if (p.filas.length > MAX_FILAS_VISTAS) {
        recorte.textContent = 'Se ven las primeras ' + MAX_FILAS_VISTAS + ' filas de ' + p.filas.length + '.';
        recorte.classList.remove('csv-oculto');
      } else {
        recorte.textContent = '';
        recorte.classList.add('csv-oculto');
      }
      actualizarBoton();
    }

    function pintarFila(f) {
      const pill = f.estado === 'importar'
        ? '<span class="status-pill status-pill-accepted">Se importa</span>'
        : f.estado === 'rechazada'
          ? '<span class="status-pill status-pill-rejected">Rechazada</span>'
          : '<span class="status-pill status-pill-draft">Ignorada</span>';
      let cuerpo;
      if (f.estado === 'importar' && f.cliente) {
        const c = f.cliente;
        const contacto = [c.mobile, c.phone, c.email, c.taxId].filter(Boolean).join(' · ');
        cuerpo = '<span class="imp-fila-nombre">' + esc(c.name) + '</span>'
          + (contacto ? '<span class="imp-fila-dato">' + esc(contacto) + '</span>' : '');
      } else {
        cuerpo = '<span class="imp-fila-motivo">' + esc(MOTIVO[f.motivo] || f.motivo || '') + '</span>';
      }
      const dudas = (f.dudas || []).map(textoDuda).filter(Boolean);
      return '<li class="imp-fila' + (dudas.length ? ' imp-fila--duda' : '') + '" data-fila="' + f.fila
        + '" data-estado="' + f.estado + '">'
        + '<span class="imp-fila-num" id="imp-num-' + f.fila + '">Fila ' + f.fila + '</span>' + pill + cuerpo
        + dudas.map(function (t) { return '<span class="imp-fila-duda">' + esc(t) + '</span>'; }).join('')
        + pintarNifs(f)
        + '</li>';
    }

    // ── SCRUM-1956u · El NIF que no vale: campo, «Guardar NIF» y, si la hay, la sugerencia con su botón. ─────────
    /** Solo donde sirve: la fila se importa, le falta justo una llave, o ya se corrigió (para poder cambiarlo). */
    function nifEditable(f, n) {
      return f.estado === 'importar' || f.motivo === 'solo_nombre' || n.corregido !== undefined;
    }

    function pintarNifs(f) {
      return (f.nifs || []).filter(function (n) { return nifEditable(f, n); }).map(function (n) {
        const k = f.fila + '-' + n.columna;
        const guardado = n.corregido !== undefined ? n.corregido : n.escrito !== undefined ? n.escrito : n.de;
        const valor = est.borradores[k] !== undefined ? est.borradores[k] : guardado;
        const malo = n.escrito !== undefined;
        const s = n.corregido === undefined ? n.sugerencia : null;
        return '<div class="imp-nif" data-nif="' + k + '" data-fila="' + f.fila + '" data-col="' + n.columna + '" data-de="' + esc(n.de) + '">'
          + (n.corregido !== undefined ? '<p class="imp-nif-ok">' + esc(TEXTOS_NIF.corregido) + '</p>' : '')
          + '<label class="imp-nif-etiqueta" id="imp-nif-et-' + k + '" for="imp-nif-campo-' + k + '">' + esc(TEXTOS_NIF.campo) + '</label>'
          // Encima del campo: debajo, la lista (que tiene su propio scroll) lo dejaba fuera de la vista en el móvil.
          + (malo ? '<p class="imp-nif-mal" id="imp-nif-mal-' + k + '">' + esc(TEXTOS_NIF.tampoco) + '</p>' : '')
          + '<div class="imp-nif-linea">'
          + '<input type="text" class="input imp-nif-campo" id="imp-nif-campo-' + k + '" value="' + esc(valor) + '" maxlength="20"'
          + ' autocomplete="off" autocapitalize="characters" spellcheck="false"'
          + (malo ? ' aria-invalid="true" aria-describedby="imp-nif-mal-' + k + '"' : '') + '/>'
          + '<button type="button" class="btn-secondary imp-nif-guardar" id="imp-nif-guardar-' + k + '">'
          + esc(TEXTOS_NIF.guardar) + '</button>'
          + '</div>'
          + (s ? '<div class="imp-nif-linea"><button type="button" class="imp-sugerencia" id="imp-nif-usar-' + k + '" data-nif-sugerido="' + esc(s.nif) + '"'
            + ' aria-describedby="imp-nif-nota-' + k + '">' + esc(TEXTOS_NIF.usar(s.nif)) + '</button>'
            + '<p class="imp-nota imp-nif-nota" id="imp-nif-nota-' + k + '">' + esc(s.cambia === 'digito' ? TEXTOS_NIF.porElDigito : TEXTOS_NIF.porLaLetra) + '</p></div>' : '')
          + '</div>';
      }).join('');
    }

    function conectarNifs() {
      paso.querySelectorAll('.imp-nif').forEach(function (caja) {
        const k = caja.getAttribute('data-nif');
        const campo = caja.querySelector('.imp-nif-campo');
        const usar = caja.querySelector('[data-nif-sugerido]');
        const boton = caja.querySelector('.imp-nif-guardar');
        // El nombre dice también la fila: hay un campo y un botón iguales en cada una.
        const nombrar = function (control, rotulo) { control.setAttribute('aria-labelledby', rotulo + ' imp-num-' + caja.getAttribute('data-fila')); };
        nombrar(campo, 'imp-nif-et-' + k);
        nombrar(boton, boton.id);
        if (usar) nombrar(usar, usar.id);
        const guardar = function () { return guardarNif(caja, campo.value); };
        campo.addEventListener('input', function () { est.borradores[k] = campo.value; });
        campo.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); guardar(); } });
        boton.onclick = guardar;
        if (usar) usar.onclick = function () { return guardarNif(caja, usar.getAttribute('data-nif-sugerido')); };
      });
    }

    /** Guarda el NIF de UNA celda y recalcula. Vaciar el de una ya guardada la deja como venía en el archivo. */
    function guardarNif(caja, nif) {
      if (est.ejecutando) return undefined;
      const fila = Number(caja.getAttribute('data-fila'));
      const columna = Number(caja.getAttribute('data-col'));
      const otros = est.nifs.filter(function (n) { return n.fila !== fila || n.columna !== columna; });
      const deshacer = !String(nif).trim() && otros.length < est.nifs.length;
      delete est.borradores[caja.getAttribute('data-nif')];
      // Al final: si dos corregidas coinciden, cede la última que se tocó, y las demás no cambian.
      est.nifs = deshacer ? otros : otros.concat([{ fila: fila, columna: columna, de: caja.getAttribute('data-de'), nif: nif }]);
      return recalcular();
    }

    function marcarRecalculando(si) {
      const r = paso.querySelector('#imp-recuento');
      if (!r) return;
      if (si) {
        r.classList.add('imp-recuento--cargando');
        if (!r.querySelector('.imp-recalculando')) {
          const s = document.createElement('span');
          s.className = 'imp-recalculando';
          s.textContent = 'Recalculando…';
          r.appendChild(s);
        }
      } else {
        r.classList.remove('imp-recuento--cargando');
      }
      actualizarBoton();
    }

    /** El botón dice cuántos van a entrar; sin Nombre, sin filas o recalculando, no se puede pulsar. */
    function actualizarBoton() {
      const btn = paso.querySelector('#imp-importar');
      if (!btn || !est.plan) return;
      const conNombre = !!est.mapeo && est.mapeo.columnas.indexOf('nombre') >= 0;
      const aviso = paso.querySelector('#imp-sin-nombre');
      if (aviso) aviso.classList.toggle('csv-oculto', conNombre);
      if (est.ejecutando) return;
      const x = est.plan.recuento.importar;
      btn.textContent = x === 1 ? 'Importar 1 cliente' : 'Importar ' + x + ' clientes';
      btn.disabled = est.pendiente || !conNombre || x === 0;
    }

    // ── PASO 2 · ejecutar el plan EDITADO ──────────────────────────────────────────────────
    async function ejecutar() {
      if (est.ejecutando || est.pendiente) return;
      const btn = paso.querySelector('#imp-importar');
      est.ejecutando = true;
      btn.disabled = true;
      btn.textContent = 'Importando…';
      setAlert(null, '');
      try {
        const d = await apiRequest('/admin/customers/import/ejecutar', {
          method: 'POST',
          body: JSON.stringify({
            fichero: est.base64, codificacion: est.codificacion || undefined, huella: est.huella,
            mapeo: est.mapeo, excluidas: [],
          }),
        });
        pintarResultado(d);
        if (typeof window.loadCustomers === 'function') window.loadCustomers();
      } catch (err) {
        est.ejecutando = false;
        setAlert('error', textoError(err, true));
        actualizarBoton();
      }
    }

    function pintarResultado(d) {
      const motivos = Object.keys(d.porMotivo || {}).map(function (m) {
        return '<li>' + esc(MOTIVO[m] || m) + ': ' + d.porMotivo[m] + '</li>';
      }).join('');
      paso.innerHTML = [
        '<h4 class="imp-titulo">Importación terminada</h4>',
        '<p class="imp-recuento" id="imp-recuento-final" role="status">' + esc(textoRecuentoFinal(d.recuento)) + '</p>',
        (motivos ? '<ul class="imp-resultado">' + motivos + '</ul>' : ''),
        '<p class="imp-recuento csv-oculto" id="imp-deshecha" role="status"></p>',
        '<button class="btn-primary csv-boton-14" id="imp-fin">Cerrar</button>',
      ].join('');
      paso.querySelector('#imp-fin').onclick = cerrar;
      ofrecerDeshacer(d);
    }

    // ── SCRUM-1941 · «Deshacer esta importación». Sólo si esta ejecución creó alguno (el servidor
    // devuelve su `lote`). El modal (borradoEnBloque.js) dice cuántos se eliminan y cuáles se quedan
    // porque ya se han usado; el criterio es el del servidor.
    function ofrecerDeshacer(d) {
      var lote = d && typeof d.lote === 'string' ? d.lote : null;
      var BB = window.borradoEnBloque;
      if (!lote || !BB || window.appUserRole !== 'admin') return;
      var T = BB.TEXTOS_IMPORTACION;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-secondary csv-boton-14';
      btn.id = 'imp-deshacer';
      btn.textContent = T.boton;
      paso.querySelector('#imp-fin').insertAdjacentElement('beforebegin', btn);
      // Las dos rutas, ESCRITAS en la llamada: la sonda de SCRUM-1185 sólo conecta una llamada con su
      // ruta si lleva el literal (con la ruta en una variable sale «llamada opaca»).
      btn.onclick = function () {
        BB.abrir({
          titulo: T.boton,
          textos: T,
          previa: function () { return apiRequest('/admin/customers/import/lote/' + encodeURIComponent(lote) + '/previa'); },
          ejecutar: function () { return apiRequest('/admin/customers/import/lote/' + encodeURIComponent(lote) + '/deshacer', { method: 'POST' }); },
          alTerminar: function (r) {
            var hecho = BB.fraseDelHecho(r, T);
            var p = paso.querySelector('#imp-deshecha');
            p.textContent = hecho || T.ninguno;
            p.classList.remove('csv-oculto');
            // Lo eliminado ya no se puede volver a deshacer: el botón se va.
            if (hecho) btn.remove();
            if (typeof window.loadCustomers === 'function') window.loadCustomers();
          },
          alFallar: function () { if (typeof window.loadCustomers === 'function') window.loadCustomers(); },
        });
      };
    }

    pintarElegir();
  }

  // Para el test: los roles y los literales, leídos de AQUÍ y no copiados en otro sitio. Van colgados
  // de la propia función, no en otra global que nada del producto consumiría (trinquete SCRUM-1185).
  abrirImportadorVistaPrevia.textos = { ROLES: ROLES, ROTULO_ROL: ROTULO_ROL, MOTIVO: MOTIVO, JERARQUIA: TEXTOS_JERARQUIA, DEDUCIDA: TEXTO_DEDUCIDA, HOJA: textoHoja, NIF: TEXTOS_NIF };
  // SCRUM-2050 · lo que comparte con el importador de productos y proveedores (`importadorCatalogo.js`).
  abrirImportadorVistaPrevia.comun = {
    esc: esc, letraColumna: letraColumna, textoRecuento: textoRecuento, textoRecuentoFinal: textoRecuentoFinal,
    base64DeBytes: base64DeBytes, MOTIVO: MOTIVO, JERARQUIA: TEXTOS_JERARQUIA, textoHoja: textoHoja,
  };
  window.abrirImportadorVistaPrevia = abrirImportadorVistaPrevia;
})();
