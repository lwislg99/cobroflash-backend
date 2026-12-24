// public/dashboard/js/templatesView.js
// Vista para gestionar plantillas de presupuesto guardadas.

async function renderTemplatesView(container) {
  container.innerHTML = '';

  // SCRUM-432 (B1 · incremento 3): la MISMA tira que el historial. Sin ella aquí, entrar en
  // Plantillas sería un callejón: la pestaña llevaría a una pantalla sin forma de volver.
  renderPestanasPresupuestos(container, 'templates');

  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:20px;max-width:860px';
  container.appendChild(wrap);

  // ── Header ──────────────────────────────────────────────────────────────
  const header = document.createElement('div');
  header.className = 'data-card-header customers-card plantillas-cabecera'; // SCRUM-1148: 44 px
  header.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap';
  header.innerHTML = `
    <div>
      <h2 class="plant-titulo">Plantillas de presupuesto</h2>
      <p class="plant-subtitulo">Guarda trabajos frecuentes como plantillas para crear presupuestos más rápido.</p>
    </div>
    <a href="#" class="btn-primary btn-sm">+ Nuevo presupuesto</a>
  `;
  // Con `onclick=` en el marcado, la política CSP no lo corre.
  header.querySelector('a').addEventListener('click', (e) => {
    e.preventDefault();
    if (window.renderAppView) renderAppView('quotes-new');
  });
  wrap.appendChild(header);

  const alertEl = document.createElement('div');
  alertEl.className = 'alert';
  alertEl.style.display = 'none';
  wrap.appendChild(alertEl);

  function setAlert(type, msg) {
    alertEl.textContent = msg || '';
    alertEl.className = 'alert';
    if (type === 'success') alertEl.classList.add('success');
    if (type === 'error')   alertEl.classList.add('error');
    alertEl.style.display = (type || msg) ? 'block' : 'none';
  }

  // ── Tabla ────────────────────────────────────────────────────────────────
  const tableCard = document.createElement('div');
  tableCard.className = 'data-card';
  wrap.appendChild(tableCard);

  const tableScroll = document.createElement('div');
  tableScroll.className = 'table-scroll';
  tableCard.appendChild(tableScroll);

  const table = document.createElement('table');
  table.className = 'table table--stack-mobile table--plantillas'; // feedback fundador 6-jul
  tableScroll.appendChild(table);

  async function loadTemplates() {
    table.innerHTML = `<thead><tr>
      <th>Nombre</th>
      <th>Líneas</th>
      <th>Moneda</th>
      <th>Actualizada</th>
      <th class="plant-col-acciones"></th>
    </tr></thead>`;

    const tbody = document.createElement('tbody');
    table.appendChild(tbody);

    let templates;
    try {
      templates = await apiRequest('/admin/templates');
    } catch {
      tbody.innerHTML = `<tr><td colspan="5" class="plant-error">Error al cargar las plantillas.</td></tr>`;
      return;
    }

    if (!templates || templates.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5">
            <div class="empty-state">
              <div class="empty-state-icon">📋</div>
              <div class="empty-state-title">Sin plantillas</div>
              <div class="empty-state-desc">Abre un presupuesto, rellena las líneas y pulsa "💾 Guardar como plantilla".</div>
            </div>
          </td>
        </tr>`;
      return;
    }

    templates.forEach(function (tpl) {
      const lineCount = Array.isArray(tpl.lines) ? tpl.lines.length : 0;
      const updated   = new Date(tpl.updatedAt).toLocaleDateString('es-ES', { day:'2-digit', month:'short', year:'numeric' });

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="cell-title">
          <span>${escTpl(tpl.name)}</span>
          ${lineCount > 0 ? `<div class="plant-conceptos">${(tpl.lines).slice(0,3).map(l=>escTpl(l.concept||'')).join(' · ')}${lineCount>3?'…':''}</div>` : ''}
        </td>
        <td><span class="status-pill status-pill-draft">${window.plantillaConOpciones.trae(tpl) ? '3 opciones' : `${lineCount} línea${lineCount!==1?'s':''}`}</span></td>
        <td class="col-hide-mobile plant-moneda">${escTpl(tpl.currency)}</td>
        <td class="plant-fecha">${updated}</td>
        <td class="cell-actions"></td>
      `;

      const actionsCell = tr.querySelector('.cell-actions');
      const actDiv = document.createElement('div');
      actDiv.style.cssText = 'display:flex;gap:6px;justify-content:flex-end';

      // Usar plantilla → ir a nuevo presupuesto
      const btnUse = document.createElement('button');
      btnUse.className = 'btn-primary btn-sm';
      btnUse.textContent = '📋 Usar';
      btnUse.onclick = () => {
        // SCRUM-140: la plantilla va como ARGUMENTO de la navegación. Antes viajaba por
        // `sessionStorage['pf_load_template']` y el ORDEN importaba: SCRUM-134 tuvo que arreglar
        // aquí un off-by-one (se navegaba ANTES de escribir, y como el editor lee SÍNCRONO dentro
        // de esa misma navegación, abría la plantilla de la vez anterior). Con un argumento no
        // hay "antes" ni "después" que respetar — la clase entera desaparece.
        // SCRUM-1545d · el editor no tiene opciones y perdería dos: ésta se usa en el presupuesto rápido.
        if (window.plantillaConOpciones.usar(tpl)) return;
        if (window.renderAppView) renderAppView('quotes-new', { template: tpl });
      };
      if (window.plantillaConOpciones.seOfrece(tpl)) actDiv.appendChild(btnUse);

      // SCRUM-1317 · renombrar y borrar una plantilla son admin en el servidor (`PUT` y `DELETE
      // /admin/templates/:id`). Al operario no se le pintan: usar la plantilla sigue siendo suyo.
      if (window.appUserRole !== 'admin') {
        actionsCell.appendChild(actDiv);
        tbody.appendChild(tr);
        return;
      }

      // Renombrar
      const btnRename = document.createElement('button');
      btnRename.className = 'btn-ghost btn-sm';
      btnRename.textContent = 'Renombrar';
      btnRename.onclick = () => showRenameModal(tpl, loadTemplates, setAlert);
      actDiv.appendChild(btnRename);

      // Borrar
      const btnDel = document.createElement('button');
      // SCRUM-786 (AB6): irreversible — objetivo táctil de 44px, opt-in sin tocar `.btn-sm`.
      btnDel.className = 'btn-danger btn-sm accion-irreversible-btn-44';
      btnDel.textContent = 'Borrar';
      btnDel.onclick = async () => {
        if (!confirm(`¿Borrar la plantilla "${tpl.name}"? Esta acción no se puede deshacer.`)) return;
        btnDel.disabled = true;
        try {
          await apiRequest(`/admin/templates/${tpl.id}`, { method: 'DELETE' });
          setAlert('success', `Plantilla "${tpl.name}" eliminada.`);
          await loadTemplates();
        } catch {
          setAlert('error', 'Error al borrar la plantilla.');
          btnDel.disabled = false;
        }
      };
      actDiv.appendChild(btnDel);

      actionsCell.appendChild(actDiv);
      tbody.appendChild(tr);
    });
  }

  await loadTemplates();
}

function showRenameModal(tpl, onSuccess, setAlert) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal plant-modal">
      <div class="modal-body">
        <div class="alert error" id="rename-tpl-aviso" role="alert" hidden></div>
        <div class="field">
          <label>Nombre</label>
          <input type="text" id="rename-tpl-input" value="${escTpl(tpl.name)}" />
        </div>
        <button class="btn-primary plant-guardar" id="rename-tpl-btn">Guardar</button>
      </div>
    </div>
  `;
  // SCRUM-446: la cabecera sale del constructor compartido.
  overlay.querySelector('.modal').prepend(cabeceraModal({ titulo: "Renombrar plantilla", idCierre: "rename-tpl-close" }));
  document.body.appendChild(overlay);

  const close = () => overlay.remove();
  overlay.querySelector('#rename-tpl-close').onclick = close;
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  const input = overlay.querySelector('#rename-tpl-input');
  const btn   = overlay.querySelector('#rename-tpl-btn');
  setTimeout(() => { input.focus(); input.select(); }, 80);

  // SCRUM-1762z · el fallo se dice dentro de la ventana, que tapa el aviso de la página. Si ya la cerraron, en la página.
  const avisar = (msg) => {
    if (msg && !overlay.parentNode) return setAlert('error', msg);
    const caja = overlay.querySelector('#rename-tpl-aviso');
    caja.textContent = msg;
    caja.hidden = !msg;
  };

  const save = async () => {
    const name = input.value.trim();
    if (!name) return;
    avisar('');
    btn.disabled = true;
    try {
      await apiRequest(`/admin/templates/${tpl.id}`, {
        method: 'PUT',
        body: JSON.stringify({ name }),
      });
      close();
      setAlert('success', 'Plantilla renombrada.');
      await onSuccess();
    } catch {
      avisar('Error al renombrar.');
      btn.disabled = false;
    }
  };

  btn.onclick = save;
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
}

function escTpl(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
