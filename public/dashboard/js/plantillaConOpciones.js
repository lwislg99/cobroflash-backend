// public/dashboard/js/plantillaConOpciones.js — SCRUM-1545d
//
// Guardar como plantilla un presupuesto de 3 opciones (desde su ficha) y usarla (en el presupuesto rápido).
// Los textos son los del editor (`quotesView.js`, «Guardar como plantilla»): aquí no nace ninguno.
(function () {
  'use strict';
  // Las tres opciones del presupuesto rápido (openQuickQuoteModal): allí ni el nombre ni la recomendada se cambian.
  const NIVELES = [['good', 'Básico'], ['better', 'Estándar'], ['best', 'Premium']];
  const LO_QUE_CABE_EN_UNA_LINEA = ['concept', 'qty', 'price', 'tax'];
  const COBROS = ['FULL_UPFRONT', 'FIFTY_FIFTY']; // las dos que ofrece el presupuesto rápido

  const trae = (tpl) => !!tpl && Array.isArray(tpl.tiers) && tpl.tiers.length > 0;
  // La ficha (`quoteAdmin.ts`) manda el cobro dentro de `decision`; la plantilla, arriba.
  const cobroDe = (doc) => (doc.decision ? doc.decision.paymentTerms : doc.paymentTerms) || null;
  const monedaDelRapido = () => (window.appLocale && window.appLocale.currency) || 'EUR';

  /**
   * Lo que el presupuesto rápido sabe representar, o `null` si el documento no cabe ahí: tres niveles, una línea por
   * nivel, el mismo concepto y el mismo IVA, cantidad 1 y nada más en la línea (descuento, descripción, suplido, coste…).
   */
  function paraElRapido(doc) {
    if (!trae(doc) || doc.tiers.length !== 3) return null;
    const paymentTerms = cobroDe(doc) || 'FULL_UPFRONT';
    if (!COBROS.includes(paymentTerms) || doc.hasCustomPlan || Number(doc.discountGlobalAmount) > 0) return null;
    if ((doc.currency || 'EUR') !== monedaDelRapido()) return null;
    const niveles = NIVELES.map(([id]) => doc.tiers.find((t) => t.id === id));
    if (niveles.some((t, i) => !t || t.label !== NIVELES[i][1] || !!t.recommended !== (t.id === 'better')
      || !Array.isArray(t.lines) || t.lines.length !== 1)) return null;
    const lineas = niveles.map((t) => t.lines[0]);
    const una = lineas[0];
    const cabe = lineas.every((l) => l.concept === una.concept && Number(l.tax) === Number(una.tax) && Number(l.qty) === 1
      && Number(l.price) > 0 && Object.keys(l).every((k) => LO_QUE_CABE_EN_UNA_LINEA.includes(k) || !l[k]));
    if (!cabe) return null;
    return {
      concept: una.concept, tax: Number(una.tax), paymentTerms,
      levels: niveles.map((t) => ({ id: t.id, label: t.label, price: String(t.lines[0].price), includes: t.description || '' })),
    };
  }

  /** ¿Se ofrece «Usar»? No, si trae opciones que el rápido no sabe representar: el editor cargaría una sola, sin decirlo. */
  const seOfrece = (tpl) => !trae(tpl) || paraElRapido(tpl) !== null;

  /** Abre el presupuesto rápido en «3 opciones» ya relleno. `false` si la plantilla no trae opciones que quepan. */
  function usar(tpl) {
    const tiers = paraElRapido(tpl);
    if (!tiers) return false;
    openQuickQuoteModal({ tiers });
    return true;
  }

  function guardar(quote, avisar) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal plantilla-opciones">
        <div class="modal-body">
          <p class="plantilla-opciones__nota">Dale un nombre a esta plantilla para reutilizarla en futuros presupuestos.</p>
          <div class="alert" id="tpl-op-alert"></div>
          <div class="field">
            <label for="tpl-op-nombre">Nombre de la plantilla</label>
            <input type="text" id="tpl-op-nombre" placeholder="Ej. Revisión caldera estándar" />
          </div>
          <button class="btn-primary" id="tpl-op-guardar">Guardar plantilla</button>
        </div>
      </div>`;
    overlay.querySelector('.modal').prepend(cabeceraModal({ titulo: '💾 Guardar plantilla', idCierre: 'tpl-op-cerrar' }));
    document.body.appendChild(overlay);
    const cerrar = () => overlay.remove();
    overlay.querySelector('#tpl-op-cerrar').onclick = cerrar;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) cerrar(); });
    const campo = overlay.querySelector('#tpl-op-nombre');
    const alerta = overlay.querySelector('#tpl-op-alert');
    const boton = overlay.querySelector('#tpl-op-guardar');
    const fallo = (t) => { alerta.textContent = t; alerta.className = 'alert error'; boton.disabled = false; boton.textContent = 'Guardar plantilla'; };
    boton.onclick = async () => {
      const escrito = campo.value.trim();
      if (!escrito) return fallo('Escribe un nombre para la plantilla.');
      boton.disabled = true; boton.textContent = 'Guardando…';
      try {
        const lista = await apiRequest('/admin/templates');
        if (!Array.isArray(lista)) throw new Error('lista_ilegible');
        const llano = (s) => String(s || '').trim().toLocaleLowerCase('es');
        const previa = lista.find((t) => llano(t.name) === llano(escrito));
        const nombre = previa ? previa.name : escrito;
        if (previa && !window.confirm(`Ya tienes una plantilla llamada "${nombre}". ¿Quieres sustituirla? Esta acción no se puede deshacer.`)) {
          boton.disabled = false; boton.textContent = 'Guardar plantilla';
          return undefined;
        }
        const cuerpo = { currency: quote.currency || 'EUR', lines: quote.lines, tiers: quote.tiers, paymentTerms: cobroDe(quote) };
        if (previa) await apiRequest(`/admin/templates/${previa.id}`, { method: 'PUT', body: JSON.stringify(cuerpo) });
        else await apiRequest('/admin/templates', { method: 'POST', body: JSON.stringify({ name: nombre, ...cuerpo }) });
        cerrar();
        avisar(previa ? `Plantilla "${nombre}" actualizada.` : `Plantilla "${nombre}" guardada. Puedes usarla con el botón "📋 Usar plantilla".`);
      } catch (_e) { fallo('Error al guardar la plantilla.'); }
      return undefined;
    };
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') boton.click(); });
    setTimeout(() => campo.focus(), 80);
  }

  /** El botón de la ficha, o `null` si no toca: quien no es admin (el servidor se lo niega) o si el documento no cabe en el rápido. */
  function boton(quote, avisar) {
    if (window.appUserRole !== 'admin' || !paraElRapido(quote)) return null;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-secondary plantilla-opciones__guardar';
    b.textContent = '💾 Guardar como plantilla';
    b.addEventListener('click', () => guardar(quote, avisar));
    return b;
  }

  window.plantillaConOpciones = Object.freeze({ trae, paraElRapido, seOfrece, usar, boton });
})();
