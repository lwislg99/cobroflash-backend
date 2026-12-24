// public/dashboard/js/libroRegistroView.js — SCRUM-296 (A6)
//
// EL LIBRO DE FACTURAS EMITIDAS. Es lo primero que pide un asesor, y cualquier facturador lo
// tiene. Lo que ninguno puede enseñar es la columna de la derecha: **cada asiento con su
// presupuesto firmado, su albarán y su cobro**. Ningún facturador puede, porque no tiene los tres
// objetos atados; nosotros sí.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// 🔴 AQUÍ UN FALLO NO PUEDE PARECER UN LIBRO VACÍO
//
// Un libro vacío no se lee como «no encontré nada»: se lee como **«no facturaste nada»**, y ante
// Hacienda eso es una afirmación. Por eso esta pantalla NO pinta tabla cuando la carga falla:
// pinta un aviso. Y cuando el servidor dice que miró facturas y no salió ningún asiento, tampoco
// dice «no tienes» — avisa de que el libro no cuadra y da los dos números (`miradas` frente a
// asientos). «No tienes ninguna» solo se muestra cuando el servidor confirma que miró CERO.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// 🔴 LOS IMPORTES ILEGIBLES NO SE PINTAN COMO 0,00 €
//
// El servidor los manda como `null` (familia SCRUM-271: `Number('')` es 0). Un cero pintado sería
// un asiento que AFIRMA que esa factura no cobró nada. Salen como «—» y con su aviso arriba, con
// el número de factura delante.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// MICROCOPY: CADA RANURA DICE SU ESTADO (regla 30)
//
// 17 rótulos de esta pantalla los aprobó el fundador el 19-ago-2026, en tres addenda del registro
// congelado de SCRUM-709 (`docs/MICROCOPY_APROBADA_SIN_APLICAR.md` :355, :396 y :425): 15 llevan
// la cita en su misma línea (SCRUM-1428c) y `colTrazas` y `sinTrazas`, en el comentario de encima.
// `colIsp` y `valorIsp` los firmó Javier el 12-nov-2026 (SCRUM-1051 c.21750). `menu` no tiene
// aprobación (se retiró el 19-ago, registro :414) y `cargando` es la cadena común del panel
// (SCRUM-1428 c.18325). «No tienes facturas» y «se han revisado y no ha salido ninguna» son los dos
// mensajes que esta pantalla existe para no confundir. El guard (`tests/scrum296-pantalla-libro.test.mjs`) compara ranura a ranura contra
// estas constantes, así que el día que se aprueben los textos sigue verde sin tocarlo — patrón de
// SCRUM-263/303.
//
// SCRUM-1041 (24-dic-2026): los 5 avisos de excepción dicen SOLO el hecho, sin consejo, y ya no
// llevan marcador (autorizado por el fundador). El fondo —aconsejar algo, bloquear la descarga o
// decir el importe que queda fuera— sigue siendo del asesor: `docs/legal/PREGUNTAS_ASESOR.md` §21.
(function () {
  // SCRUM-406 · el ÚNICO contacto del producto. No es microcopy: es el destino, el mismo que ya
  // usan las páginas legales y la guía de inicio. ⚠️ Está escrito a mano en 6 sitios (privacidad ×3,
  // términos, tutorial.js y aquí): el día que cambie hay que cambiarlo en todos, y el que se olvide
  // deja un canal muerto sin que nadie se entere. Unificarlo es hallazgo aparte, no se hace aquí.
  // SCRUM-406 · una sola fuente (). El aviso de aquí arriba era exacto y ya no aplica.
  const CONTACTO = window.CONTACTO_YAQU;

  const COPY = {
    titulo: 'Libro registro de facturas expedidas', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:362 (SCRUM-709)
    menu: 'Libro de registro',
    cargando: 'Cargando…', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1215 comentario 24774)
    // SCRUM-1232 · firmado SÓLO junto al filtro de justificantes (comentario 17435): con él, el
    // recuento cuenta facturas de verdad y la frase es cierta. Antes decía «1 facturas».
    recuento: (n) => n === 1 ? '1 factura' : n + ' facturas', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:364 (SCRUM-709)
    error: 'No se ha podido cargar el libro. Vuelve a intentarlo.', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:432 (SCRUM-709)
    // Los dos vacíos, que existen para NO decir lo mismo:
    vacioDeVerdad: 'Todavía no has emitido ninguna factura.', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:433 (SCRUM-709)
    // El singular lo aprobó el orquestador por delegación del fundador, 24-dic-2026 (SCRUM-1656 c.21978).
    descuadre: (miradas) => miradas === 1 ? 'Se ha revisado 1 factura y no ha salido ningún asiento.' : 'Se han revisado ' + miradas + ' facturas y no ha salido ningún asiento.', // APROBADO por el fundador, 24-dic-2026: SCRUM-1041 c.24647, docs/microcopy/2026-12-24-SCRUM-1041-avisos-del-libro.md
    avisoIlegibles: (numeros) => 'No se han podido leer los importes de estas facturas: ' + numeros.join(', ') + '.', // APROBADO por el fundador, 24-dic-2026: SCRUM-1041 c.24647, docs/microcopy/2026-12-24-SCRUM-1041-avisos-del-libro.md
    avisoAjenas: 'Se han descartado facturas que no son de este negocio.', // APROBADO por el fundador, 24-dic-2026: SCRUM-1041 c.24647, docs/microcopy/2026-12-24-SCRUM-1041-avisos-del-libro.md
    avisoSinNumero: (n) => n + (n === 1 ? ' factura sin número no aparece como asiento.' : ' facturas sin número no aparecen como asiento.'), // APROBADO por el fundador, 24-dic-2026: SCRUM-1041 c.24647, docs/microcopy/2026-12-24-SCRUM-1041-avisos-del-libro.md
    colNumero: 'Número', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:365 (SCRUM-709)
    colFecha: 'Fecha', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:366 (SCRUM-709)
    colTipo: 'Tipo', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:367 (SCRUM-709)
    colBase: 'Base', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:368 (SCRUM-709)
    colCuota: 'IVA', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:369 (SCRUM-709)
    // SCRUM-1051h · P3, FIRMADA (SCRUM-1051 c.21750 punto 5): la columna y su valor, literales; los
    // mismos de `COPY_ISP_COLUMNA` / `COPY_ISP_VALOR_SI` del servidor. Para «no» no hay texto: vacía.
    colIsp: 'ISP',
    // APROBADO por Javier (jefe J; vale como fundador según dos-equipos.md), 12-nov-2026, SCRUM-1051 c.21750 punto 5
    valorIsp: 'Sí',
    colTotal: 'Total', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:370 (SCRUM-709)
    colEstado: 'Estado', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:371 (SCRUM-709)
    // 19-ago-2026 · APROBADA con su frase larga, y el criterio se anota porque alguien lo
    // rediscutira: es la UNICA cabecera de esta tabla que no es un termino fiscal. Las otras siete
    // —Numero, Fecha, Tipo, Base, IVA, Total, Estado— las impone la norma; esta no.
    colTrazas: 'De dónde viene y dónde acabó',
    trazaPresupuestoFirmado: 'Presupuesto firmado', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:402 (SCRUM-709)
    trazaPresupuestoSinFirmar: 'Presupuesto sin firmar', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:403 (SCRUM-709)
    // ⚠️ El literal es solo «Albarán»: el numero se concatena al pintar (`:328`), asi que lo que
    // se aprobo —«Albarán {número}»— es el RESULTADO, no esta cadena.
    trazaAlbaran: 'Albarán', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:435 (SCRUM-709)
    trazaCobro: 'Cobro', // APROBADA (fundador, 19-ago-2026): docs/MICROCOPY_APROBADA_SIN_APLICAR.md:372 (SCRUM-709)
    trazaNoSellado: 'Albarán posterior al sello', // APROBADO por el fundador, 24-dic-2026: SCRUM-1041 c.24647, docs/microcopy/2026-12-24-SCRUM-1041-avisos-del-libro.md
    // 19-ago-2026 · APROBADA, y el criterio importa: «factura suelta» YA es el vocabulario del
    // codigo (`facturaSuelta.ts`, `modoDocumentoSuelto`). Un sinonimo nuevo habria creado DOS
    // nombres para el mismo hecho — el defecto que acaba de aparecer con el rotulo del menu.
    sinTrazas: 'Factura suelta',
    // SCRUM-1055e · los tres textos FIRMADOS por el fundador en SCRUM-1055 c.22857 ③ (26-nov-2026).
    // Registro: docs/microcopy/2026-11-26-SCRUM-1055-cobro-sin-fecha.md. El plural es «{n}» + la cola
    // de abajo (como `trazaAlbaran` + número); el singular va entero porque es otra frase.
    etiquetaSinFechaCobro: 'Fecha de cobro sin indicar', // APROBADO por el fundador el 26-nov-2026 (SCRUM-1055 comentario 22857)
    explicacionSinFechaCobro: 'Esta factura se marcó como cobrada sin indicar el día en que entró el dinero. Se ha tomado el día en que se marcó. Si entró otro día, corrígelo antes de pasarle el trimestre a tu asesor.', // APROBADO por el fundador el 26-nov-2026 (SCRUM-1055 comentario 22857)
    resumenSinFechaCobroUna: '1 factura cobrada sin fecha de cobro indicada.', // APROBADO por el fundador el 26-nov-2026 (SCRUM-1055 comentario 22857)
    resumenSinFechaCobroVarias: 'facturas cobradas sin fecha de cobro indicada.', // APROBADO por el fundador el 26-nov-2026 (SCRUM-1055 comentario 22857)
  };

  /**
   * 🔴 LOS DOS ESTADOS APROBADOS, Y SOLO ESOS (fundador, 19-ago-2026).
   *
   * Hasta hoy esta columna pintaba el valor CRUDO de la base de datos, así que un profesional veía
   * `paid` y `pending` **en inglés** en un libro fiscal.
   *
   * 19-ago-2026 · entra `annulled` (aprobado). MEDIDO que son los TRES únicos que puede tener una
   * factura: se escriben `pending`, `paid` y `annulled`, y el libro NO filtra por estado
   * (`libroRegistro.repo.ts:81` solo lo selecciona). `already_paid` NO cuenta — es un campo de
   * respuesta de la API, y lo dice `librosAeat.ts:88`.
   *
   * ⚠️ LA PUERTA SE QUEDA ABIERTA A PROPÓSITO: lo que no esté en esta tabla pasa TAL CUAL. Hoy no
   * sobra ninguno, pero el día que nazca un cuarto estado se verá en crudo —feo y HONESTO— en vez
   * de caer en una traducción por analogía, que sería inventarse microcopy fiscal.
   */
  const ESTADO_VISIBLE = { paid: 'Cobrada', pending: 'Pendiente', annulled: 'Anulada' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  function fechaCorta(v) {
    if (!v) return '—';
    const d = new Date(v);
    return isNaN(d) ? '—' : d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  /**
   * Importe. `null` NO es cero: sale «—». Y el formato es el de España con su símbolo, porque un
   * libro de registro se imprime y se entrega — 9.999,99 € tiene que caber y leerse.
   *
   * SCRUM-436 · El «—» se queda: es una decisión deliberada de ESTA pantalla y la única correcta
   * en un libro de registro. Lo que cambia es QUIÉN formatea: `fmtMoneyEsOAusente` (api.js), que
   * delega en el `fmtMoneyEs` de la casa.
   *
   * 🔴 Y no es cosmético. Este `Intl` propio NO llevaba `useGrouping: 'always'`, así que en es-ES
   * imprimía «9999,99 €» — **justo lo que el comentario de arriba exige que NO pase**, y lo que
   * A18.2 (AB6) arregló en el formateador compartido. Cada copia del formato reintroduce el
   * defecto que la original ya había corregido.
   */
  function euros(v, moneda) {
    return fmtMoneyEsOAusente(v, moneda || 'EUR');
  }

  /** Una marca de trazabilidad. Reutiliza el inventario AB3 (`badge`), sin CSS nuevo. */
  function marca(texto, tono) {
    const s = document.createElement('span');
    s.className = 'badge ' + (tono || 'badge-slate');
    s.textContent = texto;
    s.style.cssText = 'margin:0 4px 4px 0;display:inline-block';
    return s;
  }

  function renderLibroRegistroView(container) {
    container.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'data-card';
    container.appendChild(card);

    const header = document.createElement('div');
    header.className = 'data-card-header';
    card.appendChild(header);

    const left = document.createElement('div');
    const title = document.createElement('h2');
    title.textContent = COPY.titulo;
    title.style.cssText = 'margin:0;font-size:18px';
    left.appendChild(title);
    const subtitle = document.createElement('p');
    subtitle.id = 'libro-recuento';
    subtitle.textContent = COPY.cargando;
    subtitle.style.cssText = 'margin:2px 0 0;font-size:13px;color:var(--muted)';
    left.appendChild(subtitle);
    header.appendChild(left);

    // El cuerpo no existe hasta que llegan los datos: es lo que impide que un fallo se lea como
    // una tabla vacía.
    const body = document.createElement('div');
    card.appendChild(body);

    cargar();

    async function cargar() {
      try {
        pintar(await apiRequest('/admin/libro-registro'));
      } catch (err) {
        pintarError(err);
      }
    }

    function pintarError(err) {
      subtitle.textContent = '';
      body.innerHTML = '';
      // ⚠️ `.alert` sin modificador de tono está OCULTA por CSS (lección de SCRUM-303/350): un
      // aviso invisible aquí sería exactamente el fallo que se lee como «no facturaste».
      const aviso = document.createElement('div');
      aviso.className = 'alert error';
      aviso.style.cssText = 'margin:16px';
      aviso.textContent = COPY.error;
      body.appendChild(aviso);
      const detalle = document.createElement('p');
      detalle.style.cssText = 'margin:0 16px 16px;font-size:12px;color:var(--muted)';
      detalle.textContent = String((err && err.message) || err || '');
      body.appendChild(detalle);
    }

    // SCRUM-406 · `mailto` es OPCIONAL y se pinta como NODO aparte, no dentro del texto: un enlace
    // cosido a una palabra concreta se rompería en silencio al cambiar el copy. Y así pasó: el
    // aviso ya no dice «escríbenos» (SCRUM-1041) y el contacto sigue estando al lado.
    function avisar(texto, tono, mailto) {
      const a = document.createElement('div');
      // ⚠️ EL TONO SALE DE ESTA LISTA, NO DE LA IMAGINACIÓN. `styles.css` OCULTA
      // (`display:none`) toda `.alert` que no lleve `success|ok|error|info|warning`, así que un
      // tono inventado no se ve raro: NO SE VE. Escribí `'warn'` y el aviso de importes
      // ilegibles desapareció; lo cazó la CAPTURA, no el conteo de nodos — el nodo estaba ahí.
      const TONOS = ['success', 'ok', 'error', 'info', 'warning'];
      a.className = 'alert ' + (TONOS.includes(tono) ? tono : 'warning');
      a.style.cssText = 'margin:16px 16px 0';
      a.textContent = texto;
      if (mailto) {
        const enlace = document.createElement('a');
        enlace.href = 'mailto:' + mailto;
        enlace.textContent = ' ' + mailto;
        enlace.style.cssText = 'color:inherit;font-weight:600';
        a.appendChild(enlace);
      }
      body.appendChild(a);
    }

    function pintar(libro) {
      const asientos = libro && Array.isArray(libro.asientos) ? libro.asientos : null;
      // `miradas` tiene que venir SIEMPRE: es el número que distingue «no había» de «no supe
      // leer». Si no viene, la respuesta está incompleta y se trata como fallo, no como cero.
      if (!asientos || typeof libro.miradas !== 'number') {
        pintarError(new Error('respuesta_incompleta'));
        return;
      }

      body.innerHTML = '';
      subtitle.textContent = COPY.recuento(asientos.length);

      if (Array.isArray(libro.importesIlegibles) && libro.importesIlegibles.length > 0) {
        avisar(COPY.avisoIlegibles(libro.importesIlegibles), 'warning', CONTACTO);
      }
      if (libro.ajenas > 0) avisar(COPY.avisoAjenas, 'warning');
      if (libro.sinNumero > 0) avisar(COPY.avisoSinNumero(libro.sinNumero), 'warning');
      // SCRUM-1055e · el recuento del periodo (servidor de 1055c). `cobrosSinFilas` NO se pinta:
      // qué decir de las facturas cobradas sin filas lo decide el fundador (SCRUM-1055 c.22882).
      const sinFecha = libro.cobrosSinFechaDeclarada;
      if (typeof sinFecha === 'number' && sinFecha > 0) {
        avisar(sinFecha === 1 ? COPY.resumenSinFechaCobroUna
          : sinFecha + ' ' + COPY.resumenSinFechaCobroVarias, 'warning');
      }

      if (asientos.length === 0) {
        // Las dos ramas que NO se pueden confundir.
        if (libro.miradas > 0) avisar(COPY.descuadre(libro.miradas), 'warning');
        else {
          const vacio = document.createElement('p');
          vacio.style.cssText = 'margin:24px 16px;color:var(--muted);font-size:14px';
          vacio.textContent = COPY.vacioDeVerdad;
          body.appendChild(vacio);
        }
        return;
      }

      // Envoltorio con scroll PROPIO: un libro tiene ocho columnas y en un móvil de 360 px no
      // caben. Scrollea la tabla, nunca la página.
      // `.table-scroll` + `.table`: el inventario AB3, no una clase nueva. Escribí `data-table`
      // de mi cosecha y el CSS no la conocía — la tabla salió sin padding, con el importe pegado
      // al estado. Se vio en la CAPTURA, no en el conteo de nodos.
      //
      // NO lleva `table--cards-mobile` (el patrón de Facturas), y es una decisión: esa variante
      // apila la fila en una rejilla de CINCO áreas fijas —id, cliente, fecha, importe, estado— y
      // este libro tiene ocho columnas, con la de trazabilidad sin sitio en esa rejilla. Un libro
      // de registro es un documento ANCHO: scrollea dentro de su envoltorio, y la página no.
      const scroll = document.createElement('div');
      scroll.className = 'table-scroll';
      scroll.style.cssText = 'margin-top:8px';
      body.appendChild(scroll);

      const tabla = document.createElement('table');
      tabla.className = 'table';
      scroll.appendChild(tabla);

      const thead = document.createElement('thead');
      const trh = document.createElement('tr');
      for (const c of [COPY.colNumero, COPY.colFecha, COPY.colTipo, COPY.colBase, COPY.colCuota,
        COPY.colIsp, COPY.colTotal, COPY.colEstado, COPY.colTrazas]) {
        const th = document.createElement('th');
        th.textContent = c;
        // SIN `nowrap`: cuando los rótulos llevaban un marcador de 29 caracteres delante, forzarlos a
        // una línea empujaba la tabla a 2.277 px de scroll (medido en el banco AB6). Los
        // encabezados envuelven; los datos —número, fecha, importes— siguen en una sola línea,
        // que es donde importa.
        th.style.cssText = 'text-align:left;vertical-align:bottom';
        trh.appendChild(th);
      }
      thead.appendChild(trh);
      tabla.appendChild(thead);

      const tbody = document.createElement('tbody');
      tabla.appendChild(tbody);

      for (const a of asientos) {
        const tr = document.createElement('tr');
        tr.dataset.numero = a.numero;

        const celda = (texto, extra) => {
          const td = document.createElement('td');
          td.textContent = texto;
          if (extra) td.style.cssText = extra;
          tr.appendChild(td);
          return td;
        };

        celda(a.numero, 'white-space:nowrap;font-variant-numeric:tabular-nums');
        celda(fechaCorta(a.fecha), 'white-space:nowrap');
        // ⛔ LOS VALORES DE ESTA COLUMNA NO SE TRADUCEN, Y ES UNA DECISIÓN FISCAL, NO DE PRODUCTO.
        // Salen crudos del dato: `F1` es el código de tipo de factura de la AEAT y `JUST` es
        // nuestro. Qué debe leer ahí un profesional lo dictamina el ASESOR, no el fundador — por eso
        // la CABECERA («Tipo») sí está aprobada y sus VALORES siguen esperando (regla 30).
        //
        // ⚠️ Y no llevan marcador porque nunca lo llevaron: se pintan tal cual desde
        // `libroRegistro.ts:204` (`tipo: f.type`). Ponerles uno ahora sería microcopy nueva.
        celda(a.tipo || '—');
        celda(euros(a.base, a.moneda), 'white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums');
        celda(euros(a.cuota, a.moneda), 'white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums');
        // SCRUM-1051h · «Sí» si alguna parte del desglose es inversión del sujeto pasivo (S2).
        celda(Array.isArray(a.porTipo) && a.porTipo.some((t) => t && t.causa === 'S2') ? COPY.valorIsp : '');
        const tdTotal = celda(euros(a.total, a.moneda),
          'white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums;font-weight:600');
        if (a.importeIlegible) {
          tdTotal.dataset.ilegible = '1';
          tdTotal.style.color = 'var(--muted)';
        }
        celda(ESTADO_VISIBLE[a.estado] || a.estado || '—');

        // ── La columna que ningún facturador puede pintar ───────────────────────────────────
        // SIN tope de ancho, y es una decisión MEDIDA: le puse un `max-width:280px` creyendo que
        // evitaría que la tabla se estirase, y el banco dijo que no cambiaba el ancho (760 px a
        // 360, 1.246 a 1.280) y ENGORDABA las filas —262 px contra 244 a 360—, porque obliga a
        // envolver más marcas. Lo que estiraba la tabla eran los encabezados con `nowrap`.
        const tdTrazas = document.createElement('td');
        const e = a.enlaces || {};
        let alguna = false;
        if (e.presupuestoId != null) {
          alguna = true;
          tdTrazas.appendChild(e.presupuestoFirmado
            ? marca(COPY.trazaPresupuestoFirmado, 'badge-green')
            : marca(COPY.trazaPresupuestoSinFirmar, 'badge-amber'));
        }
        if (Array.isArray(e.albaranes)) {
          for (const alb of e.albaranes) {
            alguna = true;
            tdTrazas.appendChild(marca(COPY.trazaAlbaran + ' ' + (alb.numero || alb.albaranId), 'badge-slate'));
          }
        }
        if (e.albaranesNoSellados > 0) {
          alguna = true;
          tdTrazas.appendChild(marca(COPY.trazaNoSellado + ' ×' + e.albaranesNoSellados, 'badge-amber'));
        }
        if (e.cobroId != null) {
          alguna = true;
          tdTrazas.appendChild(marca(COPY.trazaCobro, 'badge-green'));
        }
        // SCRUM-1055e · junto a «Cobro», la pastilla de Aviso de la casa. La explicación va en el
        // `title` (la vista no tiene otro mecanismo de ayuda) y la marca NO es pulsable: en una
        // pantalla táctil el `title` no se ve, y eso queda declarado en el registro de 1055e.
        if (a.cobroSinFechaDeclarada === true) {
          alguna = true;
          const sinFechaMarca = marca(COPY.etiquetaSinFechaCobro, 'badge-amber');
          sinFechaMarca.title = COPY.explicacionSinFechaCobro;
          sinFechaMarca.dataset.senal = 'cobro-sin-fecha';
          tdTrazas.appendChild(sinFechaMarca);
        }
        // La factura suelta (SCRUM-289) es legítima y tiene que VERSE como tal, no salir en blanco
        // — una celda vacía se lee como «falta un dato».
        if (!alguna) tdTrazas.appendChild(marca(COPY.sinTrazas, 'badge-slate'));
        tr.appendChild(tdTrazas);

        tbody.appendChild(tr);
      }
    }
  }

  window.renderLibroRegistroView = renderLibroRegistroView;
  window.LIBRO_COPY = COPY; // el guard de microcopy compara contra las constantes, no contra literales
})();
