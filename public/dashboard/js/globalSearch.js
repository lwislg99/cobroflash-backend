// public/dashboard/js/globalSearch.js
// Búsqueda global: clientes, presupuestos, facturas, trabajos, partes y gastos en tiempo real.

(function () {
  // SCRUM-2125 · EL BUSCADOR NO TRADUCE: pinta la etiqueta y la clase que le da la pieza de CADA documento
  // (api.js): `quoteStatusMeta` los presupuestos e `invoiceStatusMeta` las facturas. Tenía un mapa único
  // para los dos, sin `pending_approval` ni `annulled`: esos dos salían con el identificador.
  function pill(meta) {
    return `<span class="status-pill ${meta.pillClass}">${esc(meta.label)}</span>`;
  }

  // P-A66-3: es-ES compartido (api.js)
  function fmt(n, cur) {
    return fmtMoneyEs(n, cur || (window.appLocale && window.appLocale.currency) || 'EUR');
  }

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function highlight(text, q) {
    if (!q || !text) return esc(text);
    const re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
    return esc(text).replace(re, '<mark style="background:#fef9c3;border-radius:2px;padding:0 1px">$1</mark>');
  }

  function dinero(n, cur) {
    return `<span style="font-size:12.5px;font-weight:600">${fmt(Number(n), cur)}</span>`;
  }

  // La fila de un documento: lo que lo nombra, de quién es y, a la derecha, lo que ya venga pintado.
  // Sin `principal` (un presupuesto sin número) no se deja el hueco.
  function fila(principal, secundario, q, derecha) {
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <div>
                ${principal ? `<span style="font-size:13.5px;font-weight:600;color:var(--neutral-900)">${highlight(principal, q)}</span>` : ''}
                <span style="font-size:12.5px;color:var(--neutral-500);margin-left:6px">${highlight(secundario, q)}</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">${derecha}</div>
            </div>`;
  }

  let debounceTimer;
  let currentFocusIdx = -1;
  let allItems = [];

  document.addEventListener('DOMContentLoaded', function () {
    const input    = document.getElementById('global-search-input');
    const dropdown = document.getElementById('global-search-dropdown');
    if (!input || !dropdown) return;

    // Atajo `/` para abrir la búsqueda desde cualquier pantalla
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement !== input
          && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        input.focus();
        input.select();
      }
    });

    // Foco: mostrar borde verde
    input.addEventListener('focus', function () {
      input.style.borderColor = 'var(--green-500)';
      input.style.background = '#fff';
      input.style.boxShadow = '0 0 0 3px rgba(34,197,94,.12)';
    });

    // Blur
    input.addEventListener('blur', function () {
      input.style.borderColor = 'var(--neutral-200)';
      input.style.background = 'var(--neutral-50)';
      input.style.boxShadow = '';
    });

    // Cerrar al hacer click fuera
    document.addEventListener('mousedown', function (e) {
      const wrap = document.getElementById('global-search-wrap');
      if (wrap && !wrap.contains(e.target)) closeDropdown();
    });

    // Navegación con teclado
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeDropdown(); input.blur(); return; }

      const items = dropdown.querySelectorAll('[data-idx]');
      if (!items.length) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        currentFocusIdx = (currentFocusIdx + 1) % items.length;
        updateFocus(items);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        currentFocusIdx = (currentFocusIdx - 1 + items.length) % items.length;
        updateFocus(items);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const focused = dropdown.querySelector('[data-idx].focused');
        if (focused) focused.click();
      }
    });

    function updateFocus(items) {
      items.forEach((el, i) => {
        if (i === currentFocusIdx) {
          el.classList.add('focused');
          el.style.background = 'var(--neutral-50)';
          el.scrollIntoView({ block: 'nearest' });
        } else {
          el.classList.remove('focused');
          el.style.background = '';
        }
      });
    }

    function closeDropdown() {
      dropdown.style.display = 'none';
      currentFocusIdx = -1;
      allItems = [];
    }

    // Búsqueda con debounce
    input.addEventListener('input', function () {
      const q = input.value.trim();
      clearTimeout(debounceTimer);

      if (q.length < 2) { closeDropdown(); return; }

      debounceTimer = setTimeout(async () => {
        let data;
        try {
          data = await apiRequest(`/admin/search?q=${encodeURIComponent(q)}`);
        } catch { return; }

        renderDropdown(data, q);
      }, 220);
    });

    function renderDropdown(data, q) {
      const { customers = [], quotes = [], invoices = [], jobs = [], partes = [], expenses = [] } = data;
      const total = customers.length + quotes.length + invoices.length + jobs.length + partes.length + expenses.length;

      if (total === 0) {
        dropdown.innerHTML = `<div style="padding:20px;text-align:center;color:var(--neutral-400);font-size:13.5px">Sin resultados para "<strong>${esc(q)}</strong>"</div>`;
        dropdown.style.display = 'block';
        allItems = [];
        return;
      }

      const L = window.appLocale || {};
      let html = '';
      let idx = 0;
      allItems = [];

      function section(title, items, renderFn) {
        if (!items.length) return '';
        let s = `<div style="padding:8px 12px 4px;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--neutral-400)">${title}</div>`;
        items.forEach(item => {
          const { h, action } = renderFn(item, q);
          allItems.push(action);
          s += `<div data-idx="${idx++}" style="padding:9px 14px;cursor:pointer;transition:background .08s;border-radius:4px;margin:0 4px"
                     onmouseenter="this.style.background='var(--neutral-50)'"
                     onmouseleave="this.style.background=''"
                     class="gs-item">${h}</div>`;
        });
        return s;
      }

      html += section('Clientes', customers, (c, q) => ({
        h: `<div style="display:flex;align-items:center;gap:10px">
              <span style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,var(--green-500),#22d3ee);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:10px;color:var(--green-900);flex-shrink:0">${esc((c.name||'?').slice(0,2).toUpperCase())}</span>
              <div>
                <div style="font-size:13.5px;font-weight:600;color:var(--neutral-900)">${highlight(c.name, q)}</div>
                <div style="font-size:12px;color:var(--neutral-400)">${c.phone ? highlight(c.phone, q) + ' · ' : ''}${c.email ? highlight(c.email, q) : ''}</div>
              </div>
            </div>`,
        action: { type: 'customer', id: c.id },
      }));

      // SCRUM-1482 · el número es el texto que manda el servidor ya hecho (`numeroVisible`,
      // SCRUM-1483): aquí no se compone. `q2.id` es el id de la tabla —de toda la plataforma—:
      // abre la ficha y no se pinta. Sin número del servidor, la fila no lleva ninguno.
      html += section(L.quotePlural || 'Presupuestos', quotes, (q2, q) => ({
        h: fila(q2.numeroVisible, q2.customer?.name, q, `${dinero(q2.total, q2.currency)}${pill(window.quoteStatusMeta(q2.status))}`),
        action: { type: 'quote', id: q2.id },
      }));

      html += section('Facturas', invoices, (inv, q) => ({
        h: fila(inv.number, inv.customer?.name, q, `${dinero(inv.total, inv.currency)}${pill(window.invoiceStatusMeta(inv.status))}`),
        action: { type: 'invoice', id: inv.id },
      }));

      // SCRUM-2027 · los tres rótulos, firmados en SCRUM-2027 c.24004. El título del trabajo ya viene
      // hecho (sin nombre propio es el cliente: entonces no se repite al lado).
      html += section('Trabajos', jobs, (j, q) => ({
        h: fila(j.titulo, j.customer?.name === j.titulo ? '' : j.customer?.name, q, pill(window.jobStatusMeta(j.status))),
        action: { type: 'job', id: j.id },
      }));

      html += section('Partes', partes, (p, q) => ({
        h: fila(p.numero, [p.customer?.name, p.obra].filter(Boolean).join(' · '), q, ''),
        action: { type: 'parte', id: p.id },
      }));

      // La ficha del gasto es solo del jefe: al operario se le abre el trabajo del que cuelga.
      html += section('Gastos', expenses, (g, q) => ({
        h: fila(g.concept, '', q, dinero(g.amount, g.currency)),
        action: window.appUserRole === 'tecnico' ? { type: 'job', id: g.jobId } : { type: 'expense', id: g.id },
      }));

      html += `<div style="padding:8px 14px;border-top:1px solid var(--neutral-100);font-size:11.5px;color:var(--neutral-400);text-align:center">
                 ↑↓ para navegar · Enter para abrir · Esc para cerrar
               </div>`;

      dropdown.innerHTML = html;
      dropdown.style.display = 'block';
      currentFocusIdx = -1;

      // Click handlers
      dropdown.querySelectorAll('[data-idx]').forEach((el) => {
        el.addEventListener('click', function () {
          const i = Number(this.dataset.idx);
          const action = allItems[i];
          if (!action) return;

          closeDropdown();
          input.value = '';
          navigate(action);
        });
      });
    }

    function navigate(action) {
      if (!window.renderAppView) return;
      if (action.type === 'customer') {
        window.appState = window.appState || {};
        window.appState.customerId360 = action.id;
        renderAppView('customer-360');
      } else if (action.type === 'quote') {
        window.appState = window.appState || {};
        window.appState.quoteId = action.id;
        renderAppView('quotes-detail');
      } else if (action.type === 'invoice') {
        window.appState = window.appState || {};
        window.appState.invoiceId = action.id;
        renderAppView('invoice-detail');
      } else if (action.type === 'job') {
        renderAppView('jobs-detail', { jobId: action.id });
      } else if (action.type === 'parte') {
        renderAppView('parte-detail', { parteId: action.id });
      } else if (action.type === 'expense') {
        renderAppView('expenses-detail', { expenseId: action.id });
      }
    }
  });
})();
