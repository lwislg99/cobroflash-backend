// public/dashboard/js/gastosEnElEditor.js — SCRUM-1898b · tramo FRONT (S2), pieza (c)
// Versión: Hotfix del piloto (SCRUM-1893).
//
// EL PANEL «+ Gastos de este trabajo ({N})» del editor de presupuesto, cuando el documento nace de un
// trabajo. Vive aparte de `gastosDelTrabajo.js` (la ficha: alta corta y lista) porque es OTRA pantalla:
// ésta habla con la lista del trabajo y aquélla no; aquélla tiene su primaria («Guardar gasto», en su
// modal) y ésta no, porque la primaria del editor es «Generar» y un panel dentro de él no compite con
// ella (una primaria por pantalla, Parte AB). Con esa forma ninguna de las dos es una superficie que
// decida la siguiente acción de un Trabajo (SCRUM-366), y es que no lo es.
//
// Textos, `estadoDeValoracion` e `importeTecleado` son de `gastosDelTrabajo.js` y se leen de
// `window` al LLAMAR. Va antes de `quotesView.js` en `index.html`.

/**
 * (c) · EL COSTE QUE SE CONGELA EN LA LÍNEA. La BASE si el jefe la tiene; si no, el importe del
 * ticket, marcado `deTicket` porque puede llevar IVA dentro (`amount` es ambiguo por diseño,
 * schema.prisma, y la pantalla lo rotula «(ticket)»). `null` si ninguno de los dos es un número.
 */
function costeDelGasto(g) {
  const crudo = g && g.baseAmount;
  const base = crudo === null || crudo === undefined || crudo === '' ? NaN : Number(crudo);
  if (Number.isFinite(base) && base >= 0) return { coste: base, deTicket: false };
  const a = Number(g && g.amount);
  return Number.isFinite(a) && a >= 0 ? { coste: a, deTicket: true } : null;
}

/**
 * (c) · LA LÍNEA que sale de valorar un gasto, con el PRECIO que puso el profesional.
 *
 * 🔴 VALORAR ≠ COPIAR EL COSTE. El precio llega de fuera y nunca se rellena con el coste: si se
 * hiciera, el documento saldría a margen cero sin que nadie lo hubiera decidido (maqueta §② (c)).
 *
 * En PRESUPUESTO: el coste va a `costeUnitario` (el mismo hueco del catálogo, SCRUM-661, así el margen
 * del pie lo cuenta) y el id del gasto a `gastoId` — es lo que el servidor busca para decir que el
 * gasto está «✓ en el presupuesto {N}» (contrato de S1, SCRUM-1898). En FACTURA SUELTA: solo el precio.
 * El emisor reconstruye la línea como `{concept, qty, price, tax}` y descarta lo demás (SCRUM-616), así
 * que un `gastoId` no sobreviviría: el gasto NO queda marcado como valorado (maqueta, Q3).
 */
function lineaDesdeGasto(g, precio, o) {
  const linea = { concept: (g && g.concept) || '', qty: 1, price: precio };
  if (o && o.documentoSuelto) return linea;
  const c = costeDelGasto(g);
  if (c) linea.costeUnitario = c.coste;
  linea.gastoId = Number(g.id);
  return linea;
}

/**
 * (c) · EL PANEL «+ Gastos de este trabajo ({N})» del editor, cuando el documento nace de un trabajo.
 *
 * Lo monta `quotesView.js` SOLO para quien ve la economía (el coste no es del técnico) y SOLO con
 * `template.deTrabajo`. Es un panel junto a las líneas y no otra columna en la tabla: el fundador
 * avisó de que «habrá que darle una vuelta a la vista» (maqueta §② (c)).
 *
 * Se ofrecen los gastos con `valoradoEn === null` que aún no están en ESTE documento. El ya valorado
 * se enseña con su «✓ en el presupuesto {N}» y no se ofrece. El que no trae el dato no aparece: no
 * se ofrece valorar lo que quizá ya está cobrado (fail-closed). Si la lista no carga, no hay botón.
 *
 * `o`: { jobId, documentoSuelto, enElDocumento() → Set de gastoId ya en las líneas,
 *        anadirLinea(inicial), despues() }.
 */
function montarGastosDelTrabajoEnEditor(contenedor, o) {
  const T = window.TEXTOS_GASTOS_DEL_TRABAJO;
  const opc = o || {};
  const cur = opc.cur || 'EUR';
  const dinero = (n) => (typeof fmtMoneyEs === 'function' ? fmtMoneyEs(n, cur) : String(n));
  let gastos = [];

  const caja = document.createElement('div');
  caja.className = 'gastos-editor';
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'btn-ghost btn-sm gastos-editor__abrir';
  boton.hidden = true;
  const panel = document.createElement('div');
  panel.className = 'gastos-editor__panel';
  panel.dataset.panel = 'gastos-del-trabajo';
  panel.hidden = true;
  caja.append(boton, panel);
  contenedor.appendChild(caja);

  const yaEnElDocumento = () => {
    try { return opc.enElDocumento ? opc.enElDocumento() : new Set(); } catch (_) { return new Set(); }
  };
  const ofrecibles = () => {
    const dentro = yaEnElDocumento();
    return gastos.filter((g) => window.estadoDeValoracion(g) === 'sin_valorar' && !dentro.has(Number(g.id)) && costeDelGasto(g));
  };
  const actualizarBoton = () => {
    const n = ofrecibles().length;
    boton.textContent = T.botonPanel(n);
    boton.hidden = n === 0;
  };
  const cerrar = () => { panel.innerHTML = ''; panel.hidden = true; };

  function abrir() {
    panel.innerHTML = '';
    const titulo = document.createElement('h4');
    titulo.className = 'gastos-editor__titulo';
    titulo.textContent = 'Gastos de este trabajo'; // el rótulo firmado de la ficha (TEXTOS_EL_TRABAJO.rotuloGastos)
    panel.appendChild(titulo);

    const ofrecer = new Set(ofrecibles().map((g) => Number(g.id)));
    const elegidas = [];
    const anadir = document.createElement('button');
    const contar = () => {
      const n = elegidas.filter((e) => e.casilla.checked).length;
      anadir.textContent = T.anadirLineas(n);
      anadir.disabled = n === 0;
    };

    for (const g of gastos) {
      const estado = window.estadoDeValoracion(g);
      if (estado === 'valorado') {
        const fila = document.createElement('div');
        fila.className = 'gastos-editor__fila gastos-editor__fila--valorado';
        fila.dataset.gastoPanel = String(g.id);
        const c = document.createElement('span');
        c.className = 'gastos-editor__concepto';
        c.textContent = g.concept || '—';
        const v = document.createElement('span');
        v.className = 'gastos-editor__valorado';
        v.textContent = T.enPresupuesto(g.valoradoEn.numeroVisible);
        fila.append(c, v);
        panel.appendChild(fila);
        continue;
      }
      if (!ofrecer.has(Number(g.id))) continue;
      const coste = costeDelGasto(g);
      const fila = document.createElement('div');
      fila.className = 'gastos-editor__fila';
      fila.dataset.gastoPanel = String(g.id);

      const marca = document.createElement('label');
      marca.className = 'gastos-editor__marca';
      const casilla = document.createElement('input');
      casilla.type = 'checkbox';
      const c = document.createElement('span');
      c.className = 'gastos-editor__concepto';
      c.textContent = g.concept || '—';
      marca.append(casilla, c);

      // «Coste» es el rótulo que ya lleva el campo de coste de la línea (campoLinea("Coste")).
      const costeTxt = document.createElement('span');
      costeTxt.className = 'gastos-editor__coste';
      costeTxt.textContent = `Coste ${dinero(coste.coste)}${coste.deTicket ? ` ${T.ticket}` : ''}`;
      fila.append(marca, costeTxt);

      if (g.tieneFoto) {
        const ver = document.createElement('button');
        ver.type = 'button';
        ver.className = 'btn-ghost btn-sm gastos-editor__foto';
        ver.textContent = '📷';
        ver.setAttribute('aria-label', 'Verla');
        ver.addEventListener('click', () => window.open(`/admin/expenses/${encodeURIComponent(g.id)}/foto`, '_blank', 'noopener'));
        fila.appendChild(ver);
      }

      const campo = document.createElement('label');
      campo.className = 'gastos-editor__precio';
      const rotulo = document.createElement('span');
      rotulo.textContent = T.precioAlCliente;
      const precio = document.createElement('input');
      precio.type = 'text';
      precio.setAttribute('inputmode', 'decimal');
      precio.autocomplete = 'off';
      precio.dataset.precio = String(g.id);
      precio.value = ''; // 🔴 NACE VACÍO: valorar no es copiar el coste.
      campo.append(rotulo, precio);
      const aviso = document.createElement('span');
      aviso.className = 'gastos-editor__aviso';
      aviso.setAttribute('role', 'alert');
      aviso.textContent = T.ponUnPrecio;
      aviso.hidden = true;
      fila.append(campo, aviso);
      panel.appendChild(fila);

      casilla.addEventListener('change', () => { if (!casilla.checked) aviso.hidden = true; contar(); });
      precio.addEventListener('input', () => {
        aviso.hidden = true;
        if (String(precio.value || '').trim() && !casilla.checked) { casilla.checked = true; contar(); }
      });
      elegidas.push({ g, casilla, precio, aviso });
    }

    const nota = document.createElement('p');
    nota.className = 'gastos-editor__nota';
    nota.textContent = T.costeNoPasa;
    panel.appendChild(nota);

    const pie = document.createElement('div');
    pie.className = 'gastos-editor__pie';
    const cancelar = document.createElement('button');
    cancelar.type = 'button';
    cancelar.className = 'btn-ghost btn-sm';
    cancelar.textContent = 'Cancelar';
    cancelar.addEventListener('click', cerrar);
    anadir.type = 'button';
    anadir.className = 'btn-secondary btn-sm';
    anadir.addEventListener('click', () => {
      const marcadas = elegidas.filter((e) => e.casilla.checked);
      let falta = false;
      const lineas = [];
      for (const e of marcadas) {
        const p = window.importeTecleado(e.precio.value);
        if (!(p >= 0)) { e.aviso.hidden = false; falta = true; continue; }
        lineas.push(lineaDesdeGasto(e.g, p, { documentoSuelto: !!opc.documentoSuelto }));
      }
      if (falta || !lineas.length) return;
      for (const l of lineas) opc.anadirLinea(l);
      cerrar();
      actualizarBoton();
      if (typeof opc.despues === 'function') opc.despues();
    });
    pie.append(cancelar, anadir);
    panel.appendChild(pie);
    contar();
    panel.hidden = false;
  }

  boton.addEventListener('click', () => { if (panel.hidden) abrir(); else cerrar(); });

  const pedida = apiRequest(`/admin/jobs/${encodeURIComponent(opc.jobId)}/gastos`)
    .then((r) => { gastos = (r && Array.isArray(r.gastos)) ? r.gastos : []; actualizarBoton(); })
    // Sin la lista no hay nada que ofrecer: ni botón ni error. El editor sigue igual que antes de
    // este ticket, que es exactamente lo que el profesional tenía.
    .catch(() => { gastos = []; boton.hidden = true; });
  return { pedida, actualizar: actualizarBoton };
}

if (typeof window !== 'undefined') {
  window.costeDelGasto = costeDelGasto;
  window.lineaDesdeGasto = lineaDesdeGasto;
  window.montarGastosDelTrabajoEnEditor = montarGastosDelTrabajoEnEditor;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { costeDelGasto, lineaDesdeGasto };
}
