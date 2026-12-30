// public/dashboard/js/signaturePad.js — SCRUM-14 (ALBARAN-1)
// Canvas de firma reutilizable en el DASHBOARD: el cliente firma EN EL MÓVIL DEL PRO
// (decisión fundador 13-jul; sin página pública ni link remoto). Patrón visual del
// canvas de firma de la landing de decisión, adaptado a componente vanilla con los
// tokens de DESIGN.md. Uso: window.openSignaturePad({ title, hint, onConfirm }).
// onConfirm recibe el data-URI PNG de la firma; el modal se cierra solo al confirmar.
//
// SCRUM-300 (C5): admite además la DECLARACIÓN de quien firma (nombre + en calidad de qué), que
// es lo que convierte un garabato anónimo en una prueba de entrega.
//   opts.firmante = { sugerencia: 'Nombre del cliente', calidades: [{id, etiqueta, libre}] }
//   onConfirm(dataUri, { firmadoPorNombre, firmadoPorCalidad, firmadoPorCalidadOtra })
// Sin `opts.firmante` el componente se comporta EXACTAMENTE como antes (nadie más lo usa hoy).
(function () {
  // ⚠️ AQUÍ NO SE ESCRIBE NI UN TEXTO, Y ES LA DECISIÓN IMPORTANTE DE ESTE FICHERO.
  //
  // La rama `scrum-300-campos-albaran` copiaba los rótulos y las ranuras a este fichero y ataba
  // las dos listas con un test. Funciona, pero sigue habiendo DOS copias de una microcopy que
  // acaba en un documento que se puede leer en un juzgado. El criterio de la casa (SCRUM-289,
  // escrito) es el otro: **el navegador la RECIBE**. Llegan servidas por `/admin/me` desde
  // `albaranFirmante.ts`, que es su fuente única (regla 30).
  //
  // Sin ellas el bloque NO se pinta y se firma como se firmaba: preferimos perder los campos
  // nuevos a inventarnos un texto.
  // SCRUM-466: el resumen del albarán se monta con `innerHTML`, y su contenido lo escribe el
  // profesional (conceptos, nombre del cliente). Misma forma que en `albaranDetailView.js`.
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // SCRUM-743 · LA CANTIDAD, CON LA FORMA DEL PDF Y DE LA PANTALLA REMOTA. Aquí se escribía en crudo
  // («2.5», «12345») mientras el papel y el canal remoto dicen «2,5» y «12.345». Misma semántica que
  // `fmtCantidadAlbaran` del servidor (`albaranPublicVista.ts`): vacío se queda vacío, lo que no es
  // un número se deja como venía, y un número va por `fmtNumeroEs` (api.js), gemela de
  // `formatNumeroEs`. No toca lo que se sella: la huella es de la cantidad como número.
  const cantidadDeLinea = (v) => {
    if (v === null || v === undefined || v === '') return '';
    const n = Number(v);
    if (!Number.isFinite(n)) return String(v);
    return typeof window.fmtNumeroEs === 'function' ? window.fmtNumeroEs(n) : String(v);
  };

  const rotulos = () => (window.appAlbaranRotulos || {});
  const ayudas = () => (window.appAlbaranAyudas || {});
  const calidades = () => (Array.isArray(window.appAlbaranFirmanteOpciones) ? window.appAlbaranFirmanteOpciones : []);

  function openSignaturePad(opts) {
    const onConfirm = (opts && opts.onConfirm) || function () {};
    const title = (opts && opts.title) || 'Firma del cliente';
    // SCRUM-1229 · `hint: null` = SIN pista, distinto de «no la pasé». SCRUM-1215 · la pista por
    // defecto ya no nombra a nadie: la del cliente la pasa quien abre el pad para el cliente.
    const hint = opts && opts.hint === null
      ? null
      : ((opts && opts.hint) || 'Firma con el dedo dentro del recuadro.'); // APROBADO · SCRUM-1215 comentario 18205
    const firmante = (opts && opts.firmante) || null;

    const overlay = document.createElement('div');
    // 🔴 SCRUM-466 · `align-items:flex-start` + `overflow:auto`, y no es cosmética.
    //
    // Con `align-items:center` una tarjeta MÁS ALTA que la pantalla se centra y **su parte de
    // arriba queda fuera y sin forma de alcanzarla**. Medido al añadir el albarán: a 320×568 la
    // tarjeta pasó a 700 px de alto — el firmante habría perdido de vista justo lo que este ticket
    // existe para enseñarle, y en el móvil más pequeño, que es donde se firma en obra.
    //
    // Antes no se notaba porque la tarjeta cabía. Lo rompió este cambio y lo arregla este cambio.
    overlay.style.cssText =
      'position:fixed;inset:0;background:rgba(15,28,23,.45);z-index:1200;display:flex;' +
      'align-items:flex-start;justify-content:center;padding:16px;overflow:auto';
    const card = document.createElement('div');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', title);
    card.style.cssText =
      'background:var(--surface,#fff);border-radius:16px;box-shadow:0 18px 50px rgba(15,28,23,.22);width:100%;max-width:520px';
    overlay.appendChild(card);

    // 🔴 SCRUM-1742 · LA TARJETA YA NO CRECE: TRES PISOS, Y SÓLO EL DE EN MEDIO SE DESPLAZA.
    //
    // Medido en yaqu.app el 16-nov-2026, a 390×844: el pad del técnico medía 901 px y el del cliente
    // 1.195; el recuadro del cliente EMPEZABA en y=925, fuera de la ventana, y «Confirmar firma»
    // quedaba cortado o fuera. Se podía desplazar, pero el dedo sobre el recuadro DIBUJA: con el
    // recuadro ocupando la pantalla no había por dónde tirar.
    //
    //   cabeza · el título (quién firma).
    //   cuerpo · el resumen de lo que se firma, quién firma y la pista. Es lo ÚNICO que se desplaza.
    //   pie    · la confirmación, el recuadro, el aviso y los botones. Siempre a la vista.
    //
    // El alto lo pone `.firma-pad` en `styles.css` (la ventana menos el margen, con un suelo: por
    // debajo de él la tarjeta vuelve a desplazarse entera, que es para lo que el fondo conserva su
    // `overflow:auto`). Sin esa hoja el pad se comporta como antes: más alto, pero entero.
    // Lo mide en navegador `scripts/guard-pad-de-firma-cabe.mjs`.
    card.className = 'firma-pad';
    card.innerHTML =
      `<h3 class="firma-pad__titulo">${title}</h3>`;
    const cuerpo = document.createElement('div');
    cuerpo.className = 'firma-pad__cuerpo';
    card.appendChild(cuerpo);
    const pie = document.createElement('div');
    pie.className = 'firma-pad__pie';
    card.appendChild(pie);

    // ═════════════════════════════════════════════════════════════════════════════════════
    // SCRUM-466 · EL ALBARÁN, ENCIMA DEL RECUADRO Y EN LA MISMA PANTALLA
    //
    // Hasta ahora, quien firmaba en el móvil del profesional NO VEÍA NADA de lo que firmaba:
    // medido y ejercitado en SCRUM-463 — ni las líneas, ni la cantidad, ni el cliente. Nos
    // habíamos gastado un bloque entero (SCRUM-438) congelando cinco campos para que nadie
    // pudiera discutirlos, y el firmante no había leído ninguno.
    //
    // Va AQUÍ y no en una pantalla previa por decisión del fundador: el albarán arriba y el
    // recuadro debajo, a la vez. Es lo que hace defendible el «lo vio» — estaba mirándolo
    // mientras firmaba.
    //
    // SCRUM-1762bw · Y LO PRIMERO DEL CUERPO. Iba el último: a 390×844 la hoja se abría sin enseñar ni
    // una línea, y quien firma tiene el móvil de otro en la mano y no sabe que hay que bajar.
    //
    // 🔴 SIN IMPORTES. NINGUNO: ni unitario, ni de línea, ni total. **Un albarán no lleva
    // importes** (regla del producto, fundador 11-ago-2026), y el motivo no es de maquetación:
    // quien firma en obra no es necesariamente quien acordó el precio —un inquilino, un
    // administrador de finca, el empleado de la tienda—. Hacerle firmar un importe convierte un
    // acuse de «esto se ha hecho» en una aceptación de precio de alguien sin autoridad sobre él.
    // Hay guard que lo vigila con un albarán VALORADO, que es donde es fácil que se cuele.
    const alb = (opts && opts.albaran) || null;
    let resumen = null, rotuloNombre = null;
    if (alb) {
      resumen = document.createElement('div');
      resumen.className = 'firma-albaran';
      resumen.setAttribute('data-firma-albaran', '1');
      resumen.style.cssText =
        'border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:14px;' +
        'background:var(--surface-2,#f8f9f7)';

      const cab = document.createElement('div');
      cab.style.cssText = 'font-size:13px;color:var(--muted);margin-bottom:8px;line-height:1.5';
      // Cliente, fecha y lugar: los tres van SELLADOS en v:3, así que se enseñan. «No se sella lo
      // que no se enseña, y no se enseña menos de lo que se sella.»
      const trozos = [];
      if (alb.cliente) trozos.push(esc(alb.cliente));
      if (alb.fecha) trozos.push(esc(alb.fecha));
      if (alb.lugar) trozos.push(esc(alb.lugar));
      cab.innerHTML = trozos.join(' · ');
      if (trozos.length) resumen.appendChild(cab);

      // SCRUM-1977 · `alb.datos` = [{ rotulo, valor }]: el resto de lo que el documento lleva (en el
      // parte, REF, tipo, técnicos, horas, desplazamientos, km, notas — lo que su PDF imprime y su
      // sello cubre). Rótulos y valores los trae quien abre el pad: aquí no se escribe texto. Sin
      // `datos` (el albarán) no se pinta nada y el pad es el de siempre.
      const datos = Array.isArray(alb.datos)
        ? alb.datos.filter((d) => d && d.rotulo && d.valor !== null && d.valor !== undefined && String(d.valor) !== '')
        : [];
      if (datos.length) {
        const dl = document.createElement('dl');
        dl.className = 'firma-albaran-datos';
        dl.setAttribute('data-firma-datos', '1');
        dl.innerHTML = datos.map((d) => `<dt>${esc(d.rotulo)}</dt><dd>${esc(d.valor)}</dd>`).join('');
        resumen.appendChild(dl);
      }

      const filas = Array.isArray(alb.lineas) ? alb.lineas : [];
      // SCRUM-1683 · `linea.grupo` = el rótulo que encabeza las líneas seguidas que lo comparten (en el parte,
      // su bloque). Lo trae quien abre el pad. Sin `grupo` (el albarán) sale la tabla única de siempre.
      const grupos = [];
      for (const l of filas) {
        const rotulo = (l && l.grupo) || '';
        const ultimo = grupos[grupos.length - 1];
        if (ultimo && ultimo.rotulo === rotulo) ultimo.filas.push(l);
        else grupos.push({ rotulo, filas: [l] });
      }
      // SCRUM-2198as · `alb.soloSuLista`: un parte de revisión sin conceptos. Lo que se firma es su lista, que ya va arriba en `datos`.
      if (!grupos.length && !alb.soloSuLista) grupos.push({ rotulo: '', filas: [] });
      grupos.forEach((g) => {
        if (g.rotulo) {
          const cabecera = document.createElement('p');
          cabecera.className = 'firma-albaran-grupo';
          cabecera.setAttribute('data-firma-grupo', '1');
          cabecera.textContent = g.rotulo;
          resumen.appendChild(cabecera);
        }
        const tabla = document.createElement('table');
        tabla.style.cssText = 'width:100%;border-collapse:collapse;font-size:14px';
        tabla.innerHTML = g.filas.length
          ? g.filas.map((l) =>
            `<tr><td class="firma-pad__concepto">${esc(l && l.concepto)}</td>` +
            `<td class="firma-pad__cantidad">` +
            `${esc(cantidadDeLinea(l && l.cantidad))}${l && l.unidad ? ' ' + esc(l.unidad) : ''}</td></tr>`).join('')
          : '<tr><td class="firma-pad__sin-lineas">Sin líneas.</td></tr>';
        resumen.appendChild(tabla);
      });
      cuerpo.appendChild(resumen);
    }

    // ── SCRUM-300: quién firma, ANTES del recuadro ───────────────────────────
    // ⚠️ EN OBRA EL CAMPO VA VACÍO, con la sugerencia como un CHIP DE UN TOQUE. Prerrellenarlo
    // pondría en boca del firmante una declaración que no ha hecho: si firma el encargado y nadie
    // lo corrige, guardaríamos un nombre falso — que se impugna y arrastra al documento entero.
    // (La página pública de firma SÍ lo precarga, y no es una incoherencia: allí quien tiene el
    // móvil en la mano es normalmente el cliente. Superficies distintas, riesgos distintos.)
    // SCRUM-919 · cada documento puede traer SUS ayudas (el parte no habla del albarán).
    const ROT = rotulos(), AYU = (opts && opts.ayudas) || ayudas(), CALS = calidades();
    // Sin microcopy servida no se pinta nada: se firma como se firmaba antes de la 300.
    const hayCopy = !!(ROT.firmadoPorNombre && CALS.length);
    let nombreEl = null, otraEl = null;
    if (firmante && hayCopy) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'margin-bottom:12px';
      const lab = document.createElement('label');
      lab.setAttribute('for', 'sp-nombre');
      lab.style.cssText = 'display:block;font-size:13px;font-weight:600;color:var(--ink);margin-bottom:4px';
      lab.textContent = ROT.firmadoPorNombre;
      wrap.appendChild(lab);
      rotuloNombre = lab;
      nombreEl = document.createElement('input');
      nombreEl.id = 'sp-nombre';
      nombreEl.type = 'text';
      nombreEl.autocomplete = 'name';
      nombreEl.maxLength = 160; // tope del asesor: truncar un nombre legal en un documento firmado sale caro
      nombreEl.style.cssText = 'width:100%;min-height:44px;padding:10px 12px;font-size:16px;font-family:inherit;color:var(--ink);background:var(--surface,#fff);border:1.5px solid var(--border);border-radius:10px';
      wrap.appendChild(nombreEl);
      cuerpo.appendChild(wrap);

      // SCRUM-1742 · `firmante.nombreInicial`: el nombre con el que NACE el campo. Lo pasa SÓLO el
      // pad del técnico, y sólo cuando el parte nombra a UN técnico (`parteDetailView.js`): es el
      // usuario de la app y su nombre ya está escrito en el documento que firma. Se puede cambiar y
      // borrar. Para el CLIENTE no se pasa nunca: ahí sigue mandando el aviso de arriba (SCRUM-300).
      if (typeof firmante.nombreInicial === 'string' && firmante.nombreInicial.trim()) {
        nombreEl.value = firmante.nombreInicial.trim();
      }

      if (firmante.sugerencia && AYU.chipNombreCliente) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.textContent = AYU.chipNombreCliente.replace('%s', firmante.sugerencia);
        chip.style.cssText =
          'min-height:44px;margin-top:8px;padding:8px 16px;font-size:14px;font-weight:600;font-family:inherit;color:#166534;background:#ecfdf5;border:1.5px solid #a7f3d0;border-radius:999px;cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        chip.addEventListener('click', () => {
          nombreEl.value = firmante.sugerencia;
          // Marca de que ese nombre lo pusimos NOSOTROS y no el profesional. Es lo que permite
          // borrarlo si luego declara que firmó otra persona, sin tocar lo que él haya tecleado.
          nombreEl.dataset.deSugerencia = '1';
          chip.remove();
          nombreEl.focus();
          syncOk();
        });
        wrap.appendChild(chip);
      }
      // SCRUM-1762bw · debajo de la casilla: entre el rótulo y ella la empujaba tres renglones, fuera de la vista.
      if (AYU.firmadoPorNombre) {
        const ayuda = document.createElement('p');
        ayuda.id = 'sp-nombre-ayuda';
        ayuda.style.cssText = 'margin:8px 0 0;font-size:12px;color:var(--muted);line-height:1.45';
        ayuda.textContent = AYU.firmadoPorNombre;
        nombreEl.setAttribute('aria-describedby', ayuda.id);
        wrap.appendChild(ayuda);
      }

      // Teclear a mano deja de ser «sugerencia nuestra»: pasa a ser lo que él ha dicho.
      nombreEl.addEventListener('input', () => {
        delete nombreEl.dataset.deSugerencia;
        syncOk();
      });

      // SCRUM-1229 · `firmante.sinCalidad`: el TÉCNICO del parte no declara «en calidad de qué».
      // Es un empleado identificado, y darle esa ranura sería dejarle decir que firma en nombre
      // del cliente (SCRUM-653 c.14494; `partes.routes.ts`, ruta `/firmar-tecnico`).
      if (!firmante.sinCalidad) {
        // En calidad de qué: SIN opción marcada por defecto, por la misma razón que el nombre, y
        // porque el comentario de `firmadoPorCalidad` en `prisma/schema.prisma` lo dice.
        const idLibre = (CALS.find((c) => c.libre) || {}).id;
        const lista = document.createElement('div');
        lista.setAttribute('role', 'radiogroup');
        // SCRUM-1683 · la pregunta se LEE. Sólo iba en `aria-label`: quien mira veía seis opciones sueltas.
        if (ROT.firmadoPorCalidad) {
          const pregunta = document.createElement('p');
          pregunta.id = 'sp-calidad-pregunta';
          pregunta.className = 'firma-pad__pregunta';
          pregunta.textContent = ROT.firmadoPorCalidad;
          cuerpo.appendChild(pregunta);
          lista.setAttribute('aria-labelledby', pregunta.id);
        }
        // SCRUM-1762bw · de dos en dos: en columna eran 274 px.
        lista.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0 14px';
        CALS.forEach((c) => {
          const fila = document.createElement('label');
          fila.className = 'firma-pad__calidad';
          fila.style.cssText = 'display:flex;align-items:center;gap:8px;min-width:0;min-height:44px;font-size:13px;line-height:1.25;color:var(--ink);cursor:pointer';
          const radio = document.createElement('input');
          radio.type = 'radio';
          radio.name = 'sp-calidad';
          radio.value = c.id;
          radio.style.cssText = 'width:20px;height:20px;accent-color:var(--brand,#16a34a);flex:none';
          const txt = document.createElement('span');
          txt.textContent = c.etiqueta;
          fila.appendChild(radio);
          fila.appendChild(txt);
          lista.appendChild(fila);
          if (c.libre) {
            otraEl = document.createElement('input');
            otraEl.type = 'text';
            otraEl.maxLength = 120;
            otraEl.hidden = true;
            otraEl.setAttribute('aria-label', c.etiqueta);
            otraEl.style.cssText = 'width:100%;min-height:44px;padding:10px 12px;font-size:16px;font-family:inherit;color:var(--ink);background:var(--surface,#fff);border:1.5px solid var(--border);border-radius:10px;grid-column:1/-1';
            // «Otro» EXIGE su texto: la ranura sola no dice nada, así que el botón sigue bloqueado
            // hasta que se escriba. Mismo criterio que el backend (`resolverCalidadFirmante`).
            otraEl.addEventListener('input', () => syncOk());
            lista.appendChild(otraEl);
          }
        });
        lista.addEventListener('change', () => {
          const sel = lista.querySelector('input[name="sp-calidad"]:checked');
          if (otraEl) {
            otraEl.hidden = !sel || sel.value !== idLibre;
            if (!otraEl.hidden) otraEl.focus();
          }
          // 🔴 SCRUM-300: el nombre PRECARGADO se borra al cambiar de opción.
          //
          // Si el pro declara que firmó alguien que no es el cliente, dejar ahí el nombre del
          // cliente que pusimos nosotros sellaría una declaración falsa —y encima con nuestra
          // sugerencia como culpable—. Solo se borra si sigue siendo NUESTRA sugerencia intacta:
          // lo que haya tecleado él no se toca nunca.
          if (nombreEl && nombreEl.dataset.deSugerencia === '1' && sel && sel.value !== 'el_propio_cliente') {
            nombreEl.value = '';
            delete nombreEl.dataset.deSugerencia;
            nombreEl.focus();
          }
          syncOk();
        });
        cuerpo.appendChild(lista);
      }
    }

    // SCRUM-1762bw · la pista habla del recuadro, así que va la última: encima tapaba lo que se firma.
    if (hint !== null) {
      const pista = document.createElement('div');
      pista.innerHTML = `<p class="firma-pad__pista">${hint}</p>`;
      cuerpo.appendChild(pista);
    }

    // SCRUM-307 · `alb.aviso`: algo que quien firma tiene que saber ANTES de trazar (en el parte, que hay un
    // cambio sin guardar y no va en lo que se firma). El texto lo trae quien abre el pad. Va pegado al
    // resumen y en el PIE, que es lo que no se desplaza: dentro del cuerpo, en un móvil, quedaba tapado.
    if (alb && alb.aviso) {
      const antes = document.createElement('p');
      antes.className = 'alert warning firma-pad__aviso';
      antes.setAttribute('data-firma-aviso', '1');
      antes.textContent = alb.aviso;
      pie.appendChild(antes);
    }

    // Los dos textos APROBADOS (asesor, 11-ago-2026), justo encima del recuadro. Salen de
    // `ALBARAN_ROTULOS`, su fuente única: aquí no se escribe microcopy (regla 30).
    if (ROT.confirmacionFirma) {
      const conf = document.createElement('p');
      conf.setAttribute('data-firma-confirmacion', '1');
      conf.style.cssText = 'margin:0 0 6px;font-size:14px;color:var(--ink);font-weight:600';
      conf.textContent = ROT.confirmacionFirma;
      pie.appendChild(conf);
    }
    if (ROT.recuadroFirma) {
      const rot = document.createElement('label');
      rot.style.cssText = 'display:block;font-size:13px;color:var(--muted);margin-bottom:6px';
      rot.textContent = ROT.recuadroFirma;
      pie.appendChild(rot);
    }

    // Canvas nítido en pantallas retina (escala por devicePixelRatio)
    //
    // SCRUM-307 (T9) · y si se GIRA el móvil con el pad abierto, el recuadro cabe en la ventana nueva. Sin trazo se
    // hace de nuevo, con la medida de quien lo abre ahí. Con trazo la imagen NO se toca —ni un píxel, ni su tamaño—:
    // sólo se enseña más pequeña y entera, así que lo que se manda es lo que se ve.
    let cssW, cssH;
    let escala = 1; // cuánto se ha encogido en pantalla: el dedo se pasa a la medida de la imagen dividiendo
    const anchoQueCabe = () => Math.min(470, Math.max(240, window.innerWidth - 80));
    // SCRUM-1742 · en una ventana BAJA el recuadro cede 40 px al cuerpo: un móvil de 390×844 deja
    // unos 664 útiles con las barras del navegador, y con 190 de recuadro lo de arriba se quedaba
    // en una rendija. El ancho ya variaba con la ventana; ahora también el alto.
    const altoQueToca = () => (window.innerHeight < 700 ? 150 : 190);
    const canvas = document.createElement('canvas');
    canvas.style.cssText =
      'display:block;background:#fff;border:1px solid var(--border);border-radius:12px;touch-action:none;cursor:crosshair';
    pie.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    function estrenarRecuadro() {
      cssW = anchoQueCabe();
      cssH = altoQueToca();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.scale(dpr, dpr);
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0f1c17';
      ensenarRecuadro();
    }
    function ensenarRecuadro() {
      escala = Math.min(1, anchoQueCabe() / cssW);
      canvas.style.width = `${cssW * escala}px`;
      canvas.style.height = `${cssH * escala}px`;
    }
    estrenarRecuadro();

    // Sólo si cambia el ANCHO: el teclado y la barra del navegador cambian el alto, y ahí el recuadro no se mueve.
    let anchoDeVentana = window.innerWidth;
    function alGirar() {
      if (window.innerWidth === anchoDeVentana) return;
      anchoDeVentana = window.innerWidth;
      if (hasInk) ensenarRecuadro(); else estrenarRecuadro();
    }
    window.addEventListener('resize', alGirar);

    let drawing = false;
    let hasInk = false;

    function pos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / escala, y: (e.clientY - r.top) / escala };
    }
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      // SCRUM-1742 · AL EMPEZAR EL TRAZO, LO QUE SE FIRMA ESTÁ DELANTE (SCRUM-466: «el albarán arriba y
      // el recuadro debajo, a la vez»). El resumen es lo primero del cuerpo (SCRUM-1762bw), así que se
      // vuelve arriba. El recuadro no se mueve: vive en el pie.
      if (alb) cuerpo.scrollTop = 0;
      drawing = true;
      const p = pos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      e.preventDefault();
      const p = pos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      trazoSinMandar = true;
      if (!hasInk) {
        hasInk = true;
        syncOk();
      }
    });
    const endStroke = () => { drawing = false; };
    canvas.addEventListener('pointerup', endStroke);
    canvas.addEventListener('pointercancel', endStroke);

    // SCRUM-404 · El aviso vive DENTRO del modal, no en la pantalla de detrás: si el envío falla,
    // el profesional sigue aquí con el cliente delante y tiene que leer qué pasa sin cambiar de
    // sitio. Va ANTES de los botones para que quede junto al que va a volver a pulsar.
    const aviso = document.createElement('p');
    aviso.setAttribute('data-sp-aviso', '');
    aviso.setAttribute('role', 'status');
    aviso.style.cssText = 'margin:12px 0 0;font-size:13px;color:var(--red-600,#dc2626);display:none';
    pie.appendChild(aviso);
    function mostrarAviso(texto) { aviso.textContent = texto; aviso.style.display = 'block'; }
    function limpiarAviso() { aviso.textContent = ''; aviso.style.display = 'none'; }

    // SCRUM-1683 · POR QUÉ «CONFIRMAR FIRMA» ESTÁ APAGADO: uno a la vez, encima de los botones y sólo mientras
    // falte. El hueco está SIEMPRE (`.firma-pad__falta` reserva su línea): el motivo se va con el primer punto
    // del trazo, y si se llevara su alto la tarjeta se movería debajo del dedo que está firmando.
    const falta = document.createElement('p');
    falta.id = 'sp-falta';
    falta.className = 'firma-pad__falta';
    falta.setAttribute('data-sp-falta', '');
    falta.setAttribute('aria-live', 'polite');
    pie.appendChild(falta);

    const btnRow = document.createElement('div');
    // SCRUM-1742 · la clase sube los tres botones a 44 px de alto (`styles.css`, regla acotada como
    // las de SCRUM-962: `.btn-sm` en general no se toca). Medían 30.
    btnRow.className = 'firma-pad__botones';
    btnRow.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:8px';
    pie.appendChild(btnRow);

    const clearBtn = document.createElement('button');
    clearBtn.className = 'btn-ghost btn-sm';
    clearBtn.textContent = 'Borrar';
    clearBtn.addEventListener('click', () => {
      hasInk = false;
      estrenarRecuadro(); // en blanco, y a la medida de esta ventana
      syncOk();
    });

    // Confirmar exige TRAZO **y** NOMBRE, y si la ranura es la libre, también su texto.
    //
    // Decisión del fundador (6-ago-2026): la COLUMNA es nullable —por los albaranes firmados antes
    // de C5, que no tienen estos campos y siguen siendo válidos— pero el FORMULARIO lo exige,
    // porque es EL valor del ticket: C5 existe porque «guardamos un trazo sin nombre», y un nombre
    // opcional deja el mismo trazo sin nombre en cuanto alguien tenga prisa. En una obra, siempre.
    //
    // Se bloquea el BOTÓN en vez de dejar pulsar y contestar con un error: el pro está de pie, con
    // las manos sucias y el cliente delante. El 400 del backend es el respaldo, no el camino.
    function syncOk() {
      // ⚠️ La CALIDAD sigue siendo opcional: no marcar nada es una respuesta válida y no bloquea.
      // Lo obligatorio es el nombre, y el texto libre SOLO si se ha elegido la ranura «Otro».
      const nombreOk = !nombreEl || nombreEl.value.trim().length > 0;
      const libreOk = !otraEl || otraEl.hidden || otraEl.value.trim().length > 0;
      const listo = hasInk && nombreOk && libreOk;
      okBtn.disabled = !listo;
      okBtn.style.opacity = listo ? '1' : '.6';
      // Los tres, APROBADO por el orquestador por delegación del fundador el 23-dic-2026 (SCRUM-1656 comentario 23940).
      falta.textContent = !nombreOk ? 'Falta el nombre de quien firma.'
        : !libreOk ? 'Falta escribir en calidad de qué firma.'
        : !hasInk ? 'Falta la firma en el recuadro.' : '';
    }
    btnRow.appendChild(clearBtn);

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn-secondary btn-sm';
    cancelBtn.textContent = 'Cancelar';
    cancelBtn.setAttribute('data-cierra-ventana', ''); // SCRUM-1762bm · «Atrás», sin trazo, la cierra por aquí
    btnRow.appendChild(cancelBtn);

    const okBtn = document.createElement('button');
    okBtn.className = 'btn-primary btn-sm';
    okBtn.textContent = 'Confirmar firma';
    okBtn.setAttribute('aria-describedby', falta.id);
    btnRow.appendChild(okBtn);
    syncOk(); // nace apagado, y diciendo por qué

    // SCRUM-1420 · EL PAD DICE CUÁNDO SE HA CERRADO. Quien lo abre sabe de su `onConfirm`, pero no
    // de «Cancelar», Escape ni el clic en el fondo: esos se cierran aquí dentro. Contrato en
    // `docs/master/SCRUM-1420.md`: UNA vez por pad (este `close` se puede llamar dos veces: lo
    // tiene el llamador y además está Escape), DESPUÉS de quitar el pad del DOM, y un `onClose`
    // que lance no impide el cierre. Sin `opts.onClose` el componente hace lo de siempre.
    const onClose = opts && typeof opts.onClose === 'function' ? opts.onClose : null;
    let cerrado = false;
    let confirmada = false;
    function close() {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', alGirar);
      overlay.remove();
      if (cerrado) return;
      cerrado = true;
      dejarDeEscuchar();
      if (!onClose) return;
      try { onClose({ confirmada }); } catch (_e) { /* el pad ya está cerrado: un oyente roto no lo reabre */ }
    }
    // SCRUM-307 (T6 y T7) · LA FIRMA PUEDE SUBIR DESDE LA COLA CON EL PAD ABIERTO. Si ya se intentó y hay un aviso puesto
    // —el que pide repetirla o el de «guardada en este móvil»—, termina como si hubiera subido a la primera. Si hay un
    // intento en marcha se le deja acabar: el servidor sólo guarda una, y si ese intento falla ya no se dice que falta
    // (`yaSubio`, abajo). `opts.documento` = { tipo, id }, los de la cola.
    // Si se cierra con un trazo nuevo sin mandar, ése ya no va a ninguna parte, y se dice.
    const documento = (opts && opts.documento) || null;
    let yaSubio = false;
    let hayAviso = false;
    let trazoSinMandar = false;
    const dejarDeEscuchar = documento && typeof window.alConfirmarseFirmas === 'function'
      ? window.alConfirmarseFirmas((subidas) => {
        if (!subidas.some((f) => f.tipo === documento.tipo && String(f.documentoId) === String(documento.id))) return;
        yaSubio = true;
        if (!hayAviso) return;
        confirmada = true;
        close();
        if (hasInk && trazoSinMandar) window.decirQueValeLaAnterior();
      })
      : () => {};
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    cancelBtn.addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

    // ─────────────────────────────────────────────────────────────────────────────────────
    // SCRUM-404 · PRIMERO SE CONFIRMA QUE EL TRABAJO ESTÁ A SALVO; DESPUÉS SE CIERRA LA PANTALLA.
    // CERRAR ES LO ÚLTIMO, NUNCA LO PRIMERO.
    //
    // Antes esto era `close(); onConfirm(...)`: el modal desaparecía ANTES de que la firma
    // llegara a ningún sitio. Un envío fallido —el sótano sin cobertura— dejaba el trazo en
    // ninguna parte, y había que pedirle al cliente que firmara OTRA VEZ, delante de él. Ningún
    // dato roto y la peor escena posible; es la misma lección que SCRUM-379.
    //
    // ⚠️ El trazo vive SOLO EN MEMORIA mientras esta pantalla está abierta. **No se persiste**:
    // guardar una firma en el dispositivo es decisión de H5 y arrastra consecuencias de
    // privacidad que aquí no se valoran.
    // ─────────────────────────────────────────────────────────────────────────────────────
    const okTextoInicial = okBtn.textContent;
    okBtn.addEventListener('click', async () => {
      if (!hasInk) return;
      const dataUri = canvas.toDataURL('image/png');

      // 🔴 SUELO: un `toDataURL` que no produce imagen NO se envía. Una firma vacía guardada como
      // buena es peor que un error — queda un albarán «firmado» con un trazo que no existe, y
      // nadie lo mira hasta el día que hace falta como prueba.
      if (!esTrazoUtil(dataUri)) {
        mostrarAviso('No se ha recogido el trazo. Pídele que firme otra vez dentro del recuadro.');
        return;
      }

      // SCRUM-300: la declaración viaja en un SEGUNDO argumento, así que un llamador que solo
      // espere `onConfirm(dataUri)` sigue funcionando exactamente igual.
      // ⚠️ `firmadoPorCalidadOtro` (sin «a» final): es el nombre que leen las DOS rutas de firma.
      const sel = card.querySelector('input[name="sp-calidad"]:checked');
      const declaracion = nombreEl
        ? {
            firmadoPorNombre: nombreEl.value.trim(),
            firmadoPorCalidad: sel ? sel.value : '',
            firmadoPorCalidadOtro: otraEl ? otraEl.value : '',
          }
        : null;

      okBtn.disabled = true;
      okBtn.textContent = 'Guardando…';
      limpiarAviso();
      hayAviso = false;
      trazoSinMandar = false;
      try {
        // Se ESPERA al llamador. Si `onConfirm` no devuelve una promesa, `await` la resuelve
        // igual y el comportamiento es el de siempre: cerrar a continuación.
        await onConfirm(dataUri, declaracion);
      } catch (e) {
        if (yaSubio) { confirmada = true; close(); return; }
        hayAviso = true;
        // NO se cierra: el trazo sigue en el canvas y el botón vuelve a estar disponible, así que
        // se reintenta sin volver a molestar al cliente.
        mostrarAviso((e && e.message) || 'La firma no se ha enviado. No cierres esta pantalla: vuelve a intentarlo.');
        okBtn.disabled = false;
        okBtn.textContent = 'Reintentar';
        return;
      }
      okBtn.textContent = okTextoInicial;
      confirmada = true;
      close(); // ← LO ÚLTIMO, y solo si el envío fue bien.
    });

    document.body.appendChild(overlay);
    if (resumen) acortarResumen({ cuerpo, resumen, rotuloNombre, nombreEl });
    return { close };
  }

  // SCRUM-1762bw · PENDIENTE DE FIRMA: `docs/microcopy/2026-12-30-SCRUM-1762-ver-todo-lo-que-se-firma.md`.
  const TEXTO_VER_TODO = 'Ver todo lo que se firma ({n} más)';

  /**
   * SCRUM-1762bw · UN RESUMEN LARGO NO EMPUJA FUERA LO DEMÁS. Si no cabe, enseña el principio y un botón que
   * dice cuántas filas faltan y las abre todas. Se MIDE, no se cuenta: el sitio depende del móvil y de lo largo
   * que sea cada concepto. Lo tapado sigue en la hoja; aquí no se decide nada de lo que se guarda ni se sella.
   *
   * · Primero se recogen las líneas, quedando tres, y los datos del parte, hasta que se vea la casilla del
   *   nombre. En un parte sin líneas, sólo con su lista, son los datos los que se quedan en tres.
   * · En un móvil bajo no basta: sigue la tercera hasta que se lea «Nombre de quien firma», para que se note
   *   que debajo hay más. La segunda sólo se recoge si el resumen no cabe, y una queda siempre.
   *
   * Sin medidas (un banco sin navegador) no se recoge nada: se enseña todo, que es el lado bueno.
   */
  function acortarResumen({ cuerpo, resumen, rotuloNombre, nombreEl }) {
    if (!cuerpo.clientHeight) return;
    const seVe = (el) => el.getBoundingClientRect().bottom <= cuerpo.getBoundingClientRect().bottom + 0.5;
    const casilla = nombreEl || resumen, rotulo = rotuloNombre || resumen;
    if (seVe(casilla)) return;

    const lineas = [...resumen.querySelectorAll('tr')].map((tr) => [tr]);
    const datos = [...resumen.querySelectorAll('dt')].map((dt) => [dt, dt.nextElementSibling]);
    const MINIMO = 3;
    const tapadas = [];
    const poner = (fila, tapada) => {
      fila.forEach((el) => { el.hidden = tapada; });
      if (ficha) ficha.hidden = datos.every(([dt]) => dt.hidden);
      // Un bloque del parte sin ninguna línea a la vista no deja su rótulo suelto.
      const tabla = fila[0].closest('table');
      if (!tabla) return;
      tabla.hidden = [...tabla.querySelectorAll('tr')].every((tr) => tr.hidden);
      const grupo = tabla.previousElementSibling;
      if (grupo && grupo.hasAttribute('data-firma-grupo')) grupo.hidden = tabla.hidden;
    };
    const ficha = resumen.querySelector('dl');
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'firma-pad__ver-todo';
    boton.setAttribute('data-firma-ver-todo', '');
    const decir = () => { boton.textContent = TEXTO_VER_TODO.replace('{n}', tapadas.length); };
    const recoger = (filas, hastaVer) => {
      for (const fila of filas.reverse()) {
        if (seVe(hastaVer)) return;
        poner(fila, true);
        tapadas.push(fila);
        decir();
      }
    };
    decir();
    resumen.appendChild(boton);
    recoger(lineas.slice(MINIMO), casilla);
    const minimoDatos = lineas.length ? 0 : MINIMO;
    recoger(datos.slice(minimoDatos), casilla);
    recoger(datos.slice(1, minimoDatos), rotulo);
    recoger(lineas.slice(2, MINIMO), rotulo);
    recoger(lineas.slice(1, 2), resumen);

    const abrir = () => {
      tapadas.forEach((fila) => poner(fila, false));
      boton.remove();
    };
    // El botón ocupa más que una línea: por una sola no compensa, si con ella se sigue leyendo lo de abajo.
    if (tapadas.length < 2) {
      abrir();
      if (!tapadas.length || seVe(rotulo)) return;
      poner(tapadas[0], true);
      resumen.appendChild(boton);
    }
    boton.addEventListener('click', () => {
      abrir();
      resumen.tabIndex = -1; // el botón que tenía el foco ya no está: se queda en lo que acaba de abrir
      resumen.focus({ preventScroll: true });
    });
  }

  /**
   * SCRUM-404 · ¿ESTE `toDataURL` ES UNA FIRMA DE VERDAD?
   *
   * Un canvas que falla no lanza: devuelve `"data:,"` —o una cadena minúscula— y eso, enviado
   * como firma, produce un albarán «firmado» con un trazo que no existe. El error se descubriría
   * el día que la firma haga falta como prueba, que es el peor día para descubrirlo.
   *
   * PURA a propósito, y expuesta: así su rojo se ejercita sin navegador.
   */
  function esTrazoUtil(dataUri) {
    if (typeof dataUri !== 'string') return false;
    if (!/^data:image\/png;base64,/.test(dataUri)) return false;
    // Un PNG de 1×1 transparente ronda los 100 caracteres de base64. Por debajo de eso no hay
    // trazo posible: el umbral separa «lienzo con algo» de «lienzo que no se pudo leer».
    return dataUri.length > 200;
  }

  window.openSignaturePad = openSignaturePad;
  window.esTrazoUtil = esTrazoUtil; // SCRUM-404: expuesta para su test
})();
