// public/dashboard/js/reportsView.js
// Vista de Informes: P&L mensual con gráfico SVG (sin dependencias externas)

async function renderReportsView(container) {
  container.innerHTML = '';

  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:20px;max-width:960px';
  container.appendChild(wrap);

  // ── Header ──────────────────────────────────────────────────────────────
  const header = document.createElement('div');
  header.className = 'customers-card';
  header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap';

  const titleBlock = document.createElement('div');
  titleBlock.innerHTML = `
    <h2 style="margin:0 0 4px;font-size:18px;font-weight:700;color:var(--ink)">Informe de rentabilidad</h2>
    <p style="margin:0;font-size:13px;color:var(--neutral-400)">Ingresos, gastos y beneficio neto por mes.</p>
  `;
  header.appendChild(titleBlock);

  // Selector de año
  const yearRow = document.createElement('div');
  yearRow.style.cssText = 'display:flex;align-items:center;gap:8px';
  const yearSelect = document.createElement('select');
  yearSelect.style.cssText = 'padding:6px 10px;border:1.5px solid var(--neutral-200);border-radius:8px;font-size:13px;background:#fff;cursor:pointer';
  const currentYear = new Date().getFullYear();
  for (let y = currentYear; y >= currentYear - 4; y--) {
    const opt = document.createElement('option');
    opt.value = String(y);
    opt.textContent = String(y);
    yearSelect.appendChild(opt);
  }
  yearRow.appendChild(yearSelect);

  // Botones de exportar
  const exportRow = document.createElement('div');
  exportRow.className = 'informes-exportar'; // SCRUM-1158c: enganche de su regla de 44 px en styles.css
  exportRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';

  function makeExportBtn(label, href) {
    const a = document.createElement('a');
    a.href = href;
    a.className = 'btn-secondary btn-sm';
    a.style.textDecoration = 'none';
    a.innerHTML = `⬇ ${label}`;
    return a;
  }

  const btnInv  = makeExportBtn('Facturas CSV',     '/admin/exports/invoices.csv');
  const btnExp  = makeExportBtn('Gastos CSV',        '/admin/exports/expenses.csv');
  const btnQuot = makeExportBtn('Presupuestos CSV',  '/admin/exports/quotes.csv');
  // SCRUM-1183 · `jobs.csv` existía desde SCRUM-25 y suelto no lo bajaba nadie: sólo salía dentro
  // del paquete de «Descargar datos». Lleva el mismo año que los otros (abajo), pero NO filtra por
  // la misma fecha: quotes.csv va por alta (`createdAt`) y jobs.csv por fecha PREVISTA
  // (`CAMPO_FECHA_TRABAJOS`, SCRUM-106), así que un trabajo sin agendar no sale en ningún año
  // (SCRUM-1183b, medido en yaqu.app). Rótulo firmado en SCRUM-1183 comentario 19799.
  const btnJobs = makeExportBtn('Trabajos CSV',      '/admin/exports/jobs.csv');
  const btnCust = makeExportBtn('Clientes CSV',      '/admin/exports/customers.csv'); // A11.4 (RGPD)
  exportRow.appendChild(btnInv);
  exportRow.appendChild(btnExp);
  exportRow.appendChild(btnQuot);
  exportRow.appendChild(btnJobs);
  exportRow.appendChild(btnCust);

  // VeriFactu XML (registro RRSIF) — solo aplica a negocios de España con NIF;
  // se descarga vía fetch para poder mostrar el aviso del backend si no aplica.
  const btnVf = document.createElement('button');
  btnVf.className = 'btn-secondary btn-sm';
  btnVf.innerHTML = '⬇ VeriFactu XML';
  btnVf.title = 'Registro de facturación RRSIF del año (España, RD 1007/2023)';
  btnVf.addEventListener('click', async () => {
    const year = yearSelect.value;
    btnVf.disabled = true;
    try {
      // SCRUM-405: por la forma común. ERA EL CUARTO SITIO con el defecto, y no estaba en el
      // censo de SCRUM-356 —que solo miró `exportView.js`—: lo encontró el guard por AST. Aquí
      // pesa más que en los otros tres, porque lo que se descarga es el registro VeriFactu: con
      // un portal cautivo, el profesional se guardaba la página de login del router como
      // `verifactu_2026.xml`.
      await descargarBinario(`/admin/exports/verifactu.xml?year=${year}`, {
        tipoEsperado: 'xml',
        nombrePorDefecto: `verifactu_${year}.xml`,
      });
    } catch (e) {
      if (e && e.code === ERROR_NO_ES_FICHERO) { showToast(mensajeDescargaFallida(e), 'error'); return; }
      showToast('Error de red al descargar el XML.', 'error');
    } finally {
      btnVf.disabled = false;
    }
  });
  // SCRUM-1165 · el botón y su título citan el RD 1007/2023: afirman que YaQu produce el registro
  // de facturación reglamentario, y eso solo es verdad en modo `fiscal` (reglas 7/17/26; con
  // `INVOICING_ES_ENABLED` en OFF el servidor da 404). Se OCULTA fuera de `fiscal`: en `receipt`,
  // en `demo` (cero claims fiscales hasta SIF-1, también en el demo) y con el modo desconocido o
  // ausente, porque falla cerrado. El texto no se reescribe: ocultar no es copy nuevo. La
  // condición es el modo, no un borrado: el día que el interruptor se encienda, vuelve solo.
  if (window.appModoEmision === 'fiscal') exportRow.appendChild(btnVf);

  const rightBlock = document.createElement('div');
  rightBlock.style.cssText = 'display:flex;flex-direction:column;gap:8px;align-items:flex-end';
  rightBlock.appendChild(yearRow);
  rightBlock.appendChild(exportRow);
  header.appendChild(rightBlock);
  wrap.appendChild(header);

  // ── Área de contenido ────────────────────────────────────────────────────
  const alertEl = document.createElement('div');
  alertEl.className = 'alert';
  alertEl.style.display = 'none';
  wrap.appendChild(alertEl);

  const chartCard = document.createElement('div');
  chartCard.className = 'customers-card';
  wrap.appendChild(chartCard);

  const summaryCard = document.createElement('div');
  summaryCard.className = 'customers-card';
  wrap.appendChild(summaryCard);

  // ── IVA repercutido (modelo 303) ─────────────────────────────────────────
  const vatCard = document.createElement('div');
  vatCard.className = 'customers-card';
  wrap.appendChild(vatCard);

  // ── SCRUM-1049 (CON-07, mitad 2/2) · Resumen del trimestre ───────────────
  // Borrador para el asesor: IVA repercutido, IVA soportado y gastos, con lo que el
  // servidor YA sabe dar hoy (regla 24: sin retenciones ni resultado — eso es SCRUM-1048,
  // bloqueado esperando al asesor, y no se pinta ni con hueco ni con marcador).
  const resumenCard = document.createElement('div');
  resumenCard.className = 'customers-card';
  wrap.appendChild(resumenCard);

  // ── SCRUM-1721 · Borrador 111/115 (borradorRetenciones.js) ────────────────
  const retencionesCard = document.createElement('div');
  retencionesCard.className = 'customers-card';
  retencionesCard.setAttribute('data-rol', 'borrador-retenciones');
  wrap.appendChild(retencionesCard);
  const loadRetenciones = window.montarBorradorRetenciones(retencionesCard);

  // ── Analytics: funnel + rentabilidad por servicio ────────────────────────
  const funnelCard = document.createElement('div');
  funnelCard.className = 'customers-card';
  wrap.appendChild(funnelCard);

  const servicesCard = document.createElement('div');
  servicesCard.className = 'customers-card';
  wrap.appendChild(servicesCard);

  loadAnalytics(funnelCard, servicesCard);

  // A16.1 (X2): cobros por método + € por recordatorios + pendiente por antigüedad
  const x2Card = document.createElement('div');
  x2Card.className = 'customers-card';
  x2Card.style.display = 'none';
  wrap.appendChild(x2Card);

  // J8: métricas de coste y entrega de WhatsApp (se oculta si aún no hay envíos)
  const waCard = document.createElement('div');
  waCard.className = 'customers-card';
  waCard.style.display = 'none';
  wrap.appendChild(waCard);
  loadWhatsAppMetrics(waCard);

  // SCRUM-2159: solicitudes de /consultoria/, encima del funnel. Nace oculta: la enseña quien la carga.
  const solicitudesCard = document.createElement('div');
  solicitudesCard.className = 'customers-card';
  solicitudesCard.setAttribute('data-rol', 'solicitudes-consultoria');
  solicitudesCard.hidden = true;
  wrap.appendChild(solicitudesCard);

  // V0-3: funnel de PLATAFORMA — solo se pinta para cuentas owner (el endpoint devuelve 403 al resto)
  const platformCard = document.createElement('div');
  platformCard.className = 'customers-card';
  platformCard.style.display = 'none';
  wrap.appendChild(platformCard);
  const embudo = apiRequest('/admin/metrics/platform-funnel');
  loadPlatformFunnel(platformCard, embudo);
  cargarSolicitudesConsultoria(solicitudesCard, embudo.then(() => true, () => false));

  let modoBeneficio = 'iva'; // SCRUM-1134: se conserva entre cambios de año

  async function load(year) {
    chartCard.innerHTML = '<p style="color:var(--neutral-400);font-size:13px;padding:8px 0">Cargando…</p>';
    summaryCard.innerHTML = '';

    let data;
    try {
      data = await apiRequest(`/admin/reports/pl?year=${year}`);
    } catch {
      chartCard.innerHTML = '<p style="color:var(--red-600);font-size:13px">Error al cargar los datos.</p>';
      return;
    }

    const { months, totals, prevYear, currency } = data;
    // SCRUM-739 · AL SITIO ÚNICO. Antes: `toLocaleString('es-ES')`, que por CLDR **no agrupa
    // los enteros de cuatro cifras** — esta pantalla escribía `6050,00` donde el resto del
    // producto escribe `6.050,00`, y fallaba justo entre 1.000 y 9.999 €, que es el trabajo
    // corriente de un fontanero. Por encima de 10.000 volvía a coincidir, y eso es lo que lo
    // hacía invisible.
    //
    // SIN símbolo a propósito: aquí el `€` va en un `<span>` aparte o en la cabecera de la
    // columna. `fmtImporteEs` es la VARIANTE del sitio único —la misma que el backend ya
    // tenía en `formatImporteEs`—, no un formateador nuevo.
    const fmt = (n) => fmtImporteEs(n, currency);

    // ── Tarjetas KPI ─────────────────────────────────────────────────────
    chartCard.innerHTML = '';

    // SCRUM-1134 (CON-06): el servidor ya manda con/sin IVA por separado (SCRUM-1047);
    // aquí solo se pinta. `tieneBase` cubre un backend viejo sin desplegar (aditivo).
    const tieneBase = totals.revenueBase !== undefined && totals.expensesBase !== undefined;
    if (tieneBase) {
      // Lenguaje heredado de `.customers-tabs`/`.customers-tab` (AB3): «uno de N» ya
      // resuelto en el sistema, no un segundo dialecto visual para el mismo gesto.
      const modoTabs = document.createElement('div');
      modoTabs.className = 'customers-tabs';
      modoTabs.style.marginBottom = '14px';
      const modos = [
        { id: 'iva', label: 'Con IVA' },
        { id: 'base', label: 'Sobre la base' },
      ];
      const botonesModo = modos.map((m) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'customers-tab';
        b.textContent = m.label;
        b.setAttribute('aria-pressed', String(m.id === modoBeneficio));
        b.addEventListener('click', () => {
          if (modoBeneficio === m.id) return;
          modoBeneficio = m.id;
          botonesModo.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          renderKpis();
        });
        modoTabs.appendChild(b);
        return b;
      });
      chartCard.appendChild(modoTabs);
    }

    const kpiWrap = document.createElement('div');
    kpiWrap.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:14px;margin-bottom:8px';
    chartCard.appendChild(kpiWrap);

    // Regla 7 (sin claims fiscales): lo que queda fuera de la base no se calla ni se
    // suma a ella — se dice cuánto es. Vacío = `.alert:empty` lo oculta solo.
    const baseNota = document.createElement('div');
    baseNota.className = 'alert warning';
    baseNota.style.marginBottom = '20px';
    chartCard.appendChild(baseNota);

    function renderKpis() {
      const sobreBase = tieneBase && modoBeneficio === 'base';
      const kpis = sobreBase
        ? [
            { label: 'Ingresos (base)',        value: totals.revenueBase,  prev: null, color: 'var(--green-600)' },
            { label: 'Gastos (base)',           value: totals.expensesBase, prev: null, color: 'var(--red-600)' },
            { label: 'Beneficio sobre la base', value: totals.profitBase,   prev: null, color: totals.profitBase >= 0 ? 'var(--green-600)' : 'var(--red-600)' },
          ]
        : [
            { label: 'Ingresos totales', value: totals.revenue,  prev: prevYear.revenue,  color: 'var(--green-600)' },
            { label: 'Gastos totales',   value: totals.expenses, prev: prevYear.expenses, color: 'var(--red-600)' },
            { label: 'Beneficio neto',   value: totals.profit,   prev: prevYear.profit,   color: totals.profit >= 0 ? 'var(--green-600)' : 'var(--red-600)' },
          ];
      // A15.3 (MANT-1): € que nacieron del ciclo de mantenimientos — solo en el modo con IVA
      if (!sobreBase && Number(totals.maintenance) > 0) {
        kpiWrap.style.gridTemplateColumns = 'repeat(auto-fit,minmax(140px,1fr))';
        kpis.push({ label: '🔧 De mantenimientos', value: totals.maintenance, prev: null, color: 'var(--green-600)' });
      }

      kpiWrap.innerHTML = '';
      kpis.forEach(({ label, value, prev, color }) => {
        const pct = (prev !== null && prev !== undefined && prev !== 0)
          ? Math.round((value - prev) / Math.abs(prev) * 100) : null;
        const sign = pct === null ? '' : pct >= 0 ? '▲' : '▼';
        const pctColor = pct === null ? 'var(--neutral-400)' : pct >= 0 ? 'var(--green-600)' : 'var(--red-600)';
        const kpi = document.createElement('div');
        kpi.className = 'kpi-card';
        kpi.innerHTML = `
          <div class="kpi-label">${label}</div>
          <div class="kpi-value" style="color:${color};font-size:22px">${fmt(value)} <span style="font-size:12px;font-weight:400;color:var(--neutral-400)">${currency === 'EUR' ? '€' : currency}</span></div>
          ${pct !== null ? `<div class="kpi-sub" style="color:${pctColor}">${sign} ${Math.abs(pct)}% vs ${year - 1}</div>` : ''}
        `;
        kpiWrap.appendChild(kpi);
      });

      const sinDesglose = sobreBase ? (Number(totals.revenueSinDesglose?.count) || 0) : 0;
      const sinClasificar = sobreBase ? (Number(totals.expensesSinClasificar?.count) || 0) : 0;
      if (sinDesglose > 0 || sinClasificar > 0) {
        const moneda = currency === 'EUR' ? '€' : currency;
        const partes = [];
        if (sinDesglose > 0) partes.push(`${sinDesglose} factura${sinDesglose === 1 ? '' : 's'} (${fmt(totals.revenueSinDesglose.importe)} ${moneda})`);
        if (sinClasificar > 0) partes.push(`${sinClasificar} gasto${sinClasificar === 1 ? '' : 's'} (${fmt(totals.expensesSinClasificar.importe)} ${moneda})`);
        baseNota.textContent = `${partes.join(' y ')} sin desglose de IVA no entran en el cálculo sobre la base.`;
      } else {
        baseNota.textContent = '';
      }
    }

    renderKpis();

    // ── Gráfico SVG de barras ─────────────────────────────────────────────
    const chartTitle = document.createElement('h3');
    chartTitle.style.cssText = 'margin:0 0 12px;font-size:13px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em';
    chartTitle.textContent = `Desglose mensual ${year}`;
    chartCard.appendChild(chartTitle);

    chartCard.appendChild(buildBarChart(months, currency));

    // Leyenda
    const legend = document.createElement('div');
    legend.style.cssText = 'display:flex;gap:16px;margin-top:10px;font-size:12px;color:var(--neutral-500)';
    legend.innerHTML = `
      <span><span style="display:inline-block;width:10px;height:10px;background:#22c55e;border-radius:2px;margin-right:4px"></span>Ingresos</span>
      <span><span style="display:inline-block;width:10px;height:10px;background:#ef4444;border-radius:2px;margin-right:4px"></span>Gastos</span>
      <span><span style="display:inline-block;width:10px;height:10px;background:#2563eb;border-radius:2px;margin-right:4px"></span>Beneficio</span>
    `;
    chartCard.appendChild(legend);

    // ── Tabla resumen mensual ─────────────────────────────────────────────
    summaryCard.innerHTML = `
      <h3 style="margin:0 0 14px;font-size:13px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em">Resumen mensual</h3>
    `;

    const tableWrap = document.createElement('div');
    tableWrap.className = 'table-scroll';
    const table = document.createElement('table');
    table.className = 'table';
    table.style.minWidth = '520px';
    table.innerHTML = `
      <thead>
        <tr>
          <th>Mes</th>
          <th style="text-align:right">Ingresos</th>
          <th style="text-align:right">Gastos</th>
          <th style="text-align:right">Beneficio</th>
          <th style="text-align:right">Margen</th>
        </tr>
      </thead>
    `;
    const tbody = document.createElement('tbody');

    months.forEach(m => {
      const margin = m.revenue > 0 ? Math.round(m.profit / m.revenue * 100) : (m.revenue === 0 && m.expenses === 0 ? null : -100);
      const profitColor = m.profit >= 0 ? 'var(--green-700)' : 'var(--red-600)';
      // 🔴 SCRUM-764 · EL MARGEN NEGATIVO SE VE, TAMBIÉN AQUÍ.
      //
      // Medido en navegador ANTES de tocar: un mes con −2.000,00 € pintaba el Beneficio en
      // `rgb(220,38,38)` y, EN LA MISMA FILA, el −50 % en `rgb(107,117,111)` — el gris de
      // siempre. Un rojo al lado de un gris se lee como que el porcentaje está bien.
      //
      // La REGLA no se escribe aquí: es `margenCatalogo.bajoCoste`, la misma que decide en la
      // ficha del catálogo (SCRUM-764). Si cada pantalla comparara `< 0` por su cuenta, acabarían
      // decidiendo distinto — y este fichero es la prueba de que pasa: calcula su margen sin
      // usar el módulo, y por eso el aviso llegó aquí un ticket más tarde.
      //
      // ⚠️ VA EN LÍNEA Y NO EN LA CLASE `margen--bajo-coste`, y no es por comodidad: MEDIDO, un
      // `style="color:…"` en línea GANA a la clase (se inyectó la regla en la página y el color
      // no se movió de `rgb(107,117,111)`). Todas las celdas de esta tabla se colorean en línea
      // —`profitColor`, dos líneas arriba, es la de al lado—, así que el token se comparte y el
      // mecanismo es el del fichero. `null` (mes sin actividad, «—») no se pinta: `bajoCoste`
      // devuelve `false` porque «no se sabe» no es «va mal».
      const marginColor = window.margenCatalogo.bajoCoste(margin)
        ? 'var(--danger-ink)' : 'var(--neutral-500)';
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:600">${m.label}</td>
        <td style="text-align:right;color:var(--green-700)">${m.revenue > 0 ? fmt(m.revenue) : '<span style="color:var(--neutral-300)">—</span>'}</td>
        <td style="text-align:right;color:var(--red-600)">${m.expenses > 0 ? fmt(m.expenses) : '<span style="color:var(--neutral-300)">—</span>'}</td>
        <td style="text-align:right;font-weight:600;color:${profitColor}">${fmt(m.profit)}</td>
        <td style="text-align:right;color:${marginColor}">${margin !== null ? margin + '%' : '—'}</td>
      `;
      tbody.appendChild(tr);
    });

    // Fila de totales
    const totalMargin = totals.revenue > 0 ? Math.round(totals.profit / totals.revenue * 100) : null;
    // SCRUM-764 · el TOTAL del año también. Esta celda no traía color —hereda— así que sólo se
    // le pone uno cuando hay algo que decir; el año bueno se queda exactamente como estaba.
    const totalMarginColor = window.margenCatalogo.bajoCoste(totalMargin) ? 'var(--danger-ink)' : '';
    const trTotal = document.createElement('tr');
    trTotal.style.cssText = 'background:var(--neutral-50);font-weight:700;border-top:2px solid var(--neutral-200)';
    trTotal.innerHTML = `
      <td>TOTAL ${year}</td>
      <td style="text-align:right;color:var(--green-700)">${fmt(totals.revenue)}</td>
      <td style="text-align:right;color:var(--red-600)">${fmt(totals.expenses)}</td>
      <td style="text-align:right;color:${totals.profit >= 0 ? 'var(--green-700)' : 'var(--red-600)'}">${fmt(totals.profit)}</td>
      <td style="text-align:right${totalMarginColor ? ';color:' + totalMarginColor : ''}">${totalMargin !== null ? totalMargin + '%' : '—'}</td>
    `;
    tbody.appendChild(trTotal);

    table.appendChild(tbody);
    tableWrap.appendChild(table);
    summaryCard.appendChild(tableWrap);

    // ── SCRUM-228 · desglose por empleado ─────────────────────────────────
    //
    // EL INVARIANTE MANDA EN EL DISEÑO: las filas suman SIEMPRE lo que dice el pie. Con todo
    // seleccionado el pie es el TOTAL del año y coincide con el KPI de arriba; en cuanto se
    // deselecciona algo, el pie cambia de nombre y avisa — un subtotal parcial no puede
    // parecerse a un total, que es justo cómo se pierde la confianza en una pantalla de dinero.
    if (Array.isArray(data.byEmployee) && data.byEmployee.length > 1) {
      summaryCard.appendChild(buildDesgloseEmpleado(data.byEmployee, year, fmt, currency));
    }

    // Actualizar links de exportar con el año
    btnInv.href  = `/admin/exports/invoices.csv?from=${year}-01-01&to=${year}-12-31`;
    btnExp.href  = `/admin/exports/expenses.csv?from=${year}-01-01&to=${year}-12-31`;
    btnQuot.href = `/admin/exports/quotes.csv?from=${year}-01-01&to=${year}-12-31`;
    btnJobs.href = `/admin/exports/jobs.csv?from=${year}-01-01&to=${year}-12-31`;
  }

  // ── Carga del bloque IVA (modelo 303) ────────────────────────────────────
  const currentQuarter = Math.floor(new Date().getMonth() / 3) + 1;
  let vatQuarter = currentQuarter;

  async function loadVat(year) {
    vatCard.innerHTML = '<p style="color:var(--neutral-400);font-size:13px;padding:8px 0">Cargando IVA…</p>';

    let data;
    try {
      data = await apiRequest(`/admin/reports/vat?year=${year}&quarter=${vatQuarter}`);
    } catch {
      vatCard.innerHTML = '<p style="color:var(--red-600);font-size:13px">Error al cargar el resumen de IVA.</p>';
      return;
    }

    // SCRUM-739 · AL SITIO ÚNICO. Antes: `toLocaleString('es-ES')`, que por CLDR **no agrupa
    // los enteros de cuatro cifras** — esta pantalla escribía `6050,00` donde el resto del
    // producto escribe `6.050,00`, y fallaba justo entre 1.000 y 9.999 €, que es el trabajo
    // corriente de un fontanero. Por encima de 10.000 volvía a coincidir, y eso es lo que lo
    // hacía invisible.
    //
    // SIN símbolo a propósito: aquí el `€` va en un `<span>` aparte o en la cabecera de la
    // columna. `fmtImporteEs` es la VARIANTE del sitio único —la misma que el backend ya
    // tenía en `formatImporteEs`—, no un formateador nuevo.
    const fmt = (n) => fmtImporteEs(n);

    vatCard.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:14px">
        <div>
          <h3 style="margin:0 0 4px;font-size:13px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em">IVA repercutido · modelo 303</h3>
          <p style="margin:0;font-size:12px;color:var(--neutral-400)">Facturas emitidas del ${data.from} al ${data.to} (devengo). Las rectificativas restan.</p>
        </div>
        <div id="vat-quarter-row" style="display:flex;gap:4px"></div>
      </div>
    `;

    // Selector de trimestre (segmented)
    const qRow = vatCard.querySelector('#vat-quarter-row');
    for (let q = 1; q <= 4; q++) {
      const b = document.createElement('button');
      b.className = q === vatQuarter ? 'btn-primary btn-sm' : 'btn-ghost btn-sm';
      b.textContent = `${q}T`;
      b.addEventListener('click', () => { vatQuarter = q; loadVat(yearSelect.value); });
      qRow.appendChild(b);
    }

    if (!data.rates.length && !data.excluded.count) {
      // 🔴 SCRUM-1049 · HALLAZGO DE PASO: era `vatCard.innerHTML +=`, y eso BORRA los 4 botones
      // de trimestre que se acaban de appendChild-ear tres líneas arriba (la lección de
      // SCRUM-515: un `innerHTML` después de un interactivo se lo lleva por delante). En un
      // trimestre sin facturas, el profesional se quedaba sin forma de volver a otro trimestre.
      // Con `appendChild` los botones sobreviven — mismo patrón que ya usa el bloque de abajo.
      const vacio = document.createElement('p');
      vacio.className = 'report-vat-empty';
      vacio.textContent = 'Sin facturas emitidas en este trimestre.';
      vatCard.appendChild(vacio);
      return;
    }

    const tableWrap = document.createElement('div');
    tableWrap.className = 'table-scroll';
    const table = document.createElement('table');
    table.className = 'table';
    table.style.minWidth = '420px';
    table.innerHTML = `
      <thead><tr>
        <th>Tipo IVA</th>
        <th style="text-align:right">Base imponible</th>
        <th style="text-align:right">Cuota</th>
      </tr></thead>
    `;
    const tbody = document.createElement('tbody');
    data.rates.forEach((r) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:600">${fmtTipoIvaEs(r.rate / 100)}%</td>
        <td style="text-align:right">${fmtMoneyEs(r.base, data.currency)}</td>
        <td style="text-align:right;font-weight:600">${fmtMoneyEs(r.cuota, data.currency)}</td>
      `;
      tbody.appendChild(tr);
    });
    const trTotal = document.createElement('tr');
    trTotal.style.cssText = 'background:var(--neutral-50);font-weight:700;border-top:2px solid var(--neutral-200)';
    trTotal.innerHTML = `
      <td>TOTAL ${vatQuarter}T ${data.year}</td>
      <td style="text-align:right">${fmtMoneyEs(data.totals.base, data.currency)}</td>
      <td style="text-align:right;color:var(--green-700)">${fmtMoneyEs(data.totals.cuota, data.currency)}</td>
    `;
    tbody.appendChild(trTotal);
    table.appendChild(tbody);
    tableWrap.appendChild(table);
    vatCard.appendChild(tableWrap);

    if (data.excluded.count > 0) {
      const note = document.createElement('p');
      note.style.cssText = 'margin:10px 0 0;font-size:12px;color:var(--neutral-500)';
      note.textContent = `⚠ ${data.excluded.count} ${data.excluded.count === 1 ? 'factura sin desglose de líneas' : 'facturas sin desglose de líneas'} (total ${fmtMoneyEs(data.excluded.total, data.currency)}) ${data.excluded.count === 1 ? 'no incluida' : 'no incluidas'} en el cuadro — revísalas a mano.`;
      vatCard.appendChild(note);
    }
  }

  // ── SCRUM-1049 (CON-07, mitad 2/2) · Resumen del trimestre ────────────────
  //
  // Selector de trimestre PROPIO, independiente del de «IVA repercutido» de arriba: es su propio
  // componente (yaqu-premium-ui: una pantalla/componente por cambio, sin tocar el de al lado).
  //
  // 🔴 SCRUM-1147 · LAS CIFRAS DE IVA LAS DA EL SERVIDOR, NO ESTA PANTALLA.
  //
  // Hasta SCRUM-1147 el soportado se sumaba AQUÍ, fila a fila, sobre `recibidas.json`, mientras
  // `GET /admin/reports/resumen-trimestre` (SCRUM-1048) calculaba lo mismo en el servidor y nadie
  // lo llamaba: dos cálculos de la misma cifra fiscal. Medido antes de cambiarlo (2000 lotes
  // aleatorios por los dos caminos): 0 diferencias — se retira el de aquí sin mover ninguna cifra.
  //   · IVA repercutido, IVA soportado deducible, diferencia y facturas sin desglose
  //       → GET /admin/reports/resumen-trimestre. Aquí NO se suma ni se resta nada.
  //   · Gastos del trimestre → GET /admin/reports/pl: 3 meses del año que caen en el trimestre
  //     (no es una cifra de IVA y el resumen no la trae).
  //   · La nota firmada «N gastos… no los has marcado como IVA deducible» y los avisos del libro
  //     → GET /admin/libros/recibidas.json, SOLO para contar. ⚠️ No se pasa al endpoint: su
  //     `noDeducible + sinClasificar` NO es ese N (distinto en 1718 de 2000 lotes) y cablearlo
  //     cambiaría el significado de un texto firmado. Lo trae SCRUM-1151 (S1).
  // Retenciones: siguen fuera; el endpoint las declara no disponibles (falta el ALTER de A2).
  const currentQuarterR = Math.floor(new Date().getMonth() / 3) + 1;
  let resumenQuarter = currentQuarterR;
  // SCRUM-624 · céntimos y LUEGO se divide, como ya hace `suma()` más abajo en este mismo
  // fichero: no se suma una tercera convención de redondeo (`Math.round(x*100)/100` en la
  // misma expresión) a las que ya conviven aquí.
  const r2 = (n) => {
    const centimos = Math.round(n * 100);
    return centimos / 100;
  };

  async function loadResumenTrimestre(year) {
    resumenCard.innerHTML = '<p style="color:var(--neutral-400);font-size:13px;padding:8px 0">Cargando…</p>';

    let resumen, recibidas, pl;
    try {
      [resumen, recibidas, pl] = await Promise.all([
        apiRequest(`/admin/reports/resumen-trimestre?year=${year}&quarter=${resumenQuarter}`),
        apiRequest(`/admin/libros/recibidas.json?ano=${year}&trimestre=${resumenQuarter}`),
        apiRequest(`/admin/reports/pl?year=${year}`),
      ]);
    } catch {
      resumenCard.innerHTML = '<p style="color:var(--red-600);font-size:13px">Error al cargar el resumen del trimestre.</p>';
      return;
    }

    const fmt = (n) => fmtMoneyEs(n, pl.currency || 'EUR');

    // ⚠️ SOLO innerHTML AQUÍ, ANTES de colgar ningún listener (lección de SCRUM-515: un
    // `innerHTML` después de un botón interactivo se lo lleva por delante). Todo lo que sigue
    // usa `appendChild`.
    resumenCard.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:6px">
        <div>
          <h3 style="margin:0 0 4px;font-size:13px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em">Resumen del trimestre</h3>
          <p style="margin:0;font-size:12px;color:var(--neutral-400)">Borrador de trabajo con los números de tu cuenta — para llevarle a tu asesor, no es una presentación a Hacienda.</p>
        </div>
        <div id="resumen-quarter-row" style="display:flex;gap:4px"></div>
      </div>
    `;

    const qRow = resumenCard.querySelector('#resumen-quarter-row');
    for (let q = 1; q <= 4; q++) {
      const b = document.createElement('button');
      b.className = q === resumenQuarter ? 'btn-primary btn-sm' : 'btn-ghost btn-sm';
      b.textContent = `${q}T`;
      b.addEventListener('click', () => { resumenQuarter = q; loadResumenTrimestre(yearSelect.value); });
      qRow.appendChild(b);
    }

    const now = new Date();
    if (Number(year) === now.getFullYear() && resumenQuarter === currentQuarterR) {
      const badge = document.createElement('p');
      badge.className = 'resumen-trimestre-badge';
      badge.textContent = 'Trimestre en curso — cifras provisionales, puede haber más movimientos antes de que acabe.';
      resumenCard.appendChild(badge);
    }

    const monthsQ = (pl.months || []).slice((resumenQuarter - 1) * 3, (resumenQuarter - 1) * 3 + 3);
    const gastosTotal = monthsQ.reduce((s, m) => s + (m.expenses || 0), 0);

    // SOLO se cuenta, para la nota firmada (ver la cabecera): aquí ya no se suma ninguna cuota.
    const noDeducibleCount = (recibidas.filas || []).filter((f) => f.deducible !== 'Sí').length;

    // Trimestre sin datos = estado vacío con mensaje (aceptación #3), no tres «0,00 €» sin
    // explicar. Los TRES orígenes tienen que estar vacíos a la vez: uno solo con datos ya es
    // un trimestre con actividad.
    const sinDatos = resumen.invoiceCount === 0 && recibidas.miradas === 0
      && monthsQ.every((m) => (m.revenue || 0) === 0 && (m.expenses || 0) === 0);

    if (sinDatos) {
      const vacio = document.createElement('p');
      vacio.className = 'resumen-trimestre-vacio';
      vacio.textContent = 'Sin movimientos en este trimestre.';
      resumenCard.appendChild(vacio);
      return;
    }

    const kpiWrap = document.createElement('div');
    kpiWrap.className = 'resumen-trimestre-kpis';
    // ✅ «Diferencia (repercutido − soportado)» FIRMADO por el orquestador por delegación del
    // fundador (regla 39, SCRUM-1147, 26-sep-2026). Nombra la OPERACIÓN, no su significado fiscal:
    // aquí no va «a pagar», «a compensar» ni «a devolver» (reglas 7/24). Puede salir negativa y se
    // pinta tal cual, sin palabras.
    const bloques = [
      { label: 'IVA repercutido', value: resumen.ivaRepercutido.totalCuota, color: 'var(--neutral-900)' },
      { label: 'IVA soportado (deducible)', value: resumen.ivaSoportado.totalCuotaDeducible, color: 'var(--neutral-900)' },
      { label: 'Diferencia (repercutido − soportado)', value: resumen.diferencia, color: 'var(--neutral-900)' },
      { label: 'Gastos del trimestre', value: r2(gastosTotal), color: 'var(--red-600)' },
    ];
    bloques.forEach(({ label, value, color }) => {
      const kpi = document.createElement('div');
      kpi.className = 'kpi-card';
      kpi.innerHTML = `
        <div class="kpi-label">${label}</div>
        <div class="kpi-value" style="color:${color};font-size:20px">${fmt(value)}</div>
      `;
      kpiWrap.appendChild(kpi);
    });
    resumenCard.appendChild(kpiWrap);

    // Lo que se queda FUERA de los números de arriba, con su motivo — nunca en silencio.
    const notas = [];
    const sinDesglose = resumen.facturasSinDesglose || { count: 0, importe: 0 };
    if (sinDesglose.count > 0) {
      notas.push(`⚠ ${sinDesglose.count} ${sinDesglose.count === 1 ? 'factura' : 'facturas'} sin desglose de líneas (${fmt(sinDesglose.importe)}) no ${sinDesglose.count === 1 ? 'incluida' : 'incluidas'} en el repercutido.`);
    }
    // `avisos[0]` es siempre el aviso de formato de `/recibidas.json` (SCRUM-1040); el resto son
    // los que importan aquí («N gastos sin datos de IVA no figuran…», ya aprobado en ese ticket).
    for (const a of (recibidas.avisos || []).slice(1)) notas.push(`⚠ ${a}`);
    if (noDeducibleCount > 0) {
      // ✅ Texto APROBADO por el fundador (Jira SCRUM-1049, comentario de firma; corrige la
      // propuesta inicial de S2): la versión anterior podía leerse como que YaQu decide qué es
      // deducible, y esa decisión es del asesor. LITERAL, con la concordancia de singular/plural
      // que el trinquete de SCRUM-377 exige (el plural perezoso no vale).
      const uno = noDeducibleCount === 1;
      notas.push(`ℹ ${noDeducibleCount} ${uno ? 'gasto' : 'gastos'} de este trimestre no ${uno ? 'lo has' : 'los has'} marcado como IVA deducible, así que no se ${uno ? 'ha' : 'han'} sumado aquí. Revísa${uno ? 'lo' : 'los'} con tu asesor si crees que ${uno ? 'debería' : 'deberían'} entrar.`);
    }
    if (notas.length) {
      const notasWrap = document.createElement('div');
      notasWrap.className = 'resumen-trimestre-notas';
      for (const n of notas) {
        const p = document.createElement('p');
        p.className = 'resumen-trimestre-nota';
        p.textContent = n;
        notasWrap.appendChild(p);
      }
      resumenCard.appendChild(notasWrap);
    }
  }

  yearSelect.addEventListener('change', () => { load(yearSelect.value); loadVat(yearSelect.value); loadResumenTrimestre(yearSelect.value); loadRetenciones(yearSelect.value); loadX2(x2Card, yearSelect.value); });
  load(currentYear);
  loadVat(currentYear);
  loadResumenTrimestre(currentYear);
  loadRetenciones(currentYear);
  loadX2(x2Card, currentYear); // A16.1
}

/**
 * SCRUM-499 · EL PIE DEL REGISTRO — cuántos de estos cobros los apuntó una PERSONA.
 *
 * Devuelve el `<p>` del pie, o cadena vacía cuando no hay ninguno.
 *
 * 🔴 Microcopy APROBADA (regla 30) y LITERAL: «Marcados a mano: {n} cobros · {importe}», en
 * singular «Marcado a mano: 1 cobro · {importe}». No se adorna ni se traduce.
 *
 * 🔴 CON CERO NO SE PINTA. Mismo criterio que la celda vacía de Cobros (SCRUM-285): un hecho que no
 * existe no ocupa sitio hablando de sí mismo. Y `undefined` —un servidor que todavía no manda el
 * campo— se comporta igual que el cero: la pantalla no inventa un «0 cobros».
 *
 * El formateador entra por parámetro para poder ejercer esta función sin navegador.
 */
function pieDeMarcadosAMano(marcadosAMano, fmtMoney) {
  var n = marcadosAMano && Number(marcadosAMano.count);
  if (!n || n < 1) return '';
  var uno = n === 1;
  return '<p style="margin:10px 0 0;font-size:12.5px;color:var(--muted)">'
    + (uno ? 'Marcado' : 'Marcados') + ' a mano: ' + n + ' ' + (uno ? 'cobro' : 'cobros')
    + ' · ' + fmtMoney(marcadosAMano.eur) + '</p>';
}

// ── A16.1 (X2): cómo te pagan + € por recordatorios + pendiente por antigüedad ──
async function loadX2(card, year) {
  let d;
  try { d = await apiRequest(`/admin/reports/x2?year=${year}`); } catch { return; }
  const hasAny = (d.byMethod && d.byMethod.length) || d.pendingTotal > 0 || d.reminderEur > 0;
  if (!hasAny) { card.style.display = 'none'; return; }
  card.style.display = 'block';

  // SCRUM-398 · las etiquetas salen de `paidViaEtiquetas.js`, que es la ÚNICA fuente y está atada
  // por guard al conjunto cerrado de `paidVia.ts`. El mapa que había aquí declaraba `bizum`,
  // `bank` y `mercadopago` —tres valores que NADIE escribe— y le faltaban los que sí llegan
  // (`bizum_auto`, `card:stripe`, `mp`). Cuatro vocabularios distintos para el mismo dato.
  const maxEur = Math.max(1, ...(d.byMethod || []).map((m) => m.eur));
  const methodRows = (d.byMethod || []).map((m) => `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
      <span style="width:150px;flex:none;font-size:13px;color:var(--body)">${etiquetaMetodoCobro(m.method)}</span>
      <div style="flex:1;background:var(--neutral-100);border-radius:6px;height:10px;overflow:hidden">
        <div style="width:${Math.round((m.eur / maxEur) * 100)}%;height:100%;background:var(--green-600);border-radius:6px"></div>
      </div>
      <span style="width:130px;flex:none;text-align:right;font-size:13px;font-variant-numeric:tabular-nums">${fmtMoneyEs(m.eur)} <span style="color:var(--muted)">(${m.count})</span></span>
    </div>`).join('');

  // ── SCRUM-499 · EL PIE DEL REGISTRO ───────────────────────────────────────────────────────
  //
  // Cuántos de estos cobros los apuntó una PERSONA en vez de una pasarela. Hasta SCRUM-491 ese
  // hecho ocupaba la columna del MÉTODO —salía «✍️ Marcado a mano» donde va por dónde entró el
  // dinero—, y desde entonces viajaba sin sitio donde vivir. Éste es su sitio.
  //
  // 🔴 VA EN UN PIE, NO EN UNA FILA, y no es estética: es una propiedad del CONJUNTO. Una fila más
  // dentro de la lista se leería como un método más y su importe se sumaría dos veces —esos euros
  // YA están repartidos entre las filas de arriba, por su método—. Fuera de la lista no se puede
  // confundir con dinero que se cuenta otra vez.
  //
  // 🔴 CON CERO NO SE PINTA. Mismo criterio que la celda vacía de Cobros (SCRUM-285): un hecho que
  // no existe no ocupa sitio hablando de sí mismo.
  //
  // Microcopy APROBADA (regla 30) y literal: «Marcados a mano: {n} cobros · {importe}», en singular
  // «Marcado a mano: 1 cobro · {importe}». No se adorna.
  //
  // Vive en una función y no suelto dentro de `loadX2` para que la tanda pueda EJERCERLO —el
  // singular, el plural y el cero— en vez de comprobarlo con una expresión regular sobre el
  // fuente: una regex dice que el texto está escrito, no que se pinte cuando toca.
  const pieMarcados = pieDeMarcadosAMano(d.marcadosAMano, fmtMoneyEs);

  const agingRows = (d.aging || []).map((b) => `
    <div class="kpi-card" style="text-align:center">
      <div class="kpi-label">${b.label}</div>
      <div class="kpi-value" style="font-size:17px;${b.bucket === '60+' && b.count ? 'color:var(--red-600)' : ''}">${fmtMoneyEs(b.eur)}</div>
      <div style="font-size:11.5px;color:var(--muted)">${b.count} ${b.count === 1 ? 'cobro' : 'cobros'}</div>
    </div>`).join('');

  card.innerHTML = `
    <h3 style="margin:0 0 4px;font-size:13px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em">Cómo te pagan · ${year}</h3>
    <p style="margin:0 0 14px;font-size:12.5px;color:var(--muted)">Cobros completados por método de pago.</p>
    ${methodRows || '<p style="font-size:13px;color:var(--muted)">Aún no hay cobros este año.</p>'}
    ${pieMarcados}
    ${d.reminderEur > 0 ? `
      <div style="margin-top:12px;background:var(--brand-tint);border:1px solid #bbf7d0;border-radius:10px;padding:10px 14px;font-size:13px;color:var(--ink)">
        ⏰ <strong>${fmtMoneyEs(d.reminderEur)}</strong> cobrados en las 72 h siguientes a un recordatorio automático — dinero que el sistema fue a buscar solo.
      </div>` : ''}
    ${d.pendingTotal > 0 ? `
      <h3 style="margin:20px 0 4px;font-size:13px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em">Pendiente de cobro por antigüedad</h3>
      <p style="margin:0 0 12px;font-size:12.5px;color:var(--muted)">Foto de hoy: ${fmtMoneyEs(d.pendingTotal)} aún sin cobrar.</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px">${agingRows}</div>` : ''}
  `;
}

// ── Analytics: funnel de conversión + rentabilidad por servicio ──────────
async function loadAnalytics(funnelCard, servicesCard) {
  funnelCard.innerHTML = '<p style="color:var(--neutral-400);font-size:13px;padding:8px 0">Cargando funnel…</p>';
  servicesCard.innerHTML = '';

  let funnel, services;
  try {
    [funnel, services] = await Promise.all([
      apiRequest('/admin/metrics/funnel'),
      apiRequest('/admin/metrics/services'),
    ]);
  } catch {
    funnelCard.innerHTML = '<p style="color:var(--red-600);font-size:13px">Error al cargar analytics.</p>';
    return;
  }

  renderFunnel(funnelCard, funnel);
  renderServices(servicesCard, services);
}

// ── J8: métricas de coste y entrega de WhatsApp (mes en curso) ──────────────
async function loadWhatsAppMetrics(card) {
  let data;
  try {
    data = await apiRequest('/admin/metrics/whatsapp');
  } catch (err) {
    return; // error → no se pinta
  }
  const m = data && data.month;
  const ch = (data && data.channel) || { templateToday: 0, windowToday: 0, windowMonth: 0, savedEurMonth: 0 };
  // A5.4: la tarjeta también aparece si TODO viajó gratis por ventana este mes
  if (!m || (m.total === 0 && ch.windowMonth === 0)) return;
  card.style.display = '';

  // SCRUM-436 · esta MISMA pantalla ya pintaba dinero con `fmtMoneyEs` (`:338`, `:347`, `:388`…):
  // el formateador de al lado imprimía «9999,99 €» donde el otro imprime «9.999,99 €», y los dos
  // se veían a la vez. Además forzaba «€» ignorando la moneda y daba «NaN €» con un dato ilegible.
  const fmtEur = (n) => fmtMoneyEs(n);

  // 🔴 SCRUM-530 · TRES CASOS, NO DOS. Aquí sólo se pintaba cuando la alerta estaba ACTIVA, y la
  // alerta exige una muestra mínima (`alert.minimo`, hoy 10 envíos en 7 días). Para un fontanero
  // del Pioneer que manda 3 mensajes en una semana eso era SILENCIO — con 2 fallos de 3 dentro.
  //
  //   🔒 Una alerta que nunca se activa y una alerta que no tiene datos se leen IGUAL
  //      y significan lo contrario.
  //
  // El mínimo NO se escribe aquí: viaja en el DTO, porque la misma regla en dos sitios es cómo
  // una de las dos se queda atrás. El texto de este tercer caso está aprobado (SCRUM-1124,
  // comentario 17002, firma delegada del orquestador): consta en
  // `docs/microcopy/2026-09-25-SCRUM-1124-muestra-insuficiente-whatsapp.md`.
  const al = data.alert || {};
  const muestraCorta = al.active !== true
    && typeof al.minimo === 'number'
    && Number(al.sample || 0) < al.minimo;
  const alertHtml = al.active
    ? `<div class="alert warning" style="display:block;margin:0 0 14px">⚠ Tasa de entrega de los últimos 7 días: <strong>${al.deliveryRate7d}%</strong> (por debajo del 90%). Revisa el runbook R1/R2.</div>`
    : muestraCorta
      ? `<div class="alert" style="display:block;margin:0 0 14px">Aún no hay suficientes envíos para calcular esto: <strong>${Number(al.sample || 0)}</strong> de <strong>${al.minimo}</strong> en los últimos 7 días.</div>`
      : '';

  // A5.4: plantilla (pagada) vs ventana (gratis) — el ahorro se enseña
  const savedHtml = ch.windowMonth > 0
    ? ` · <strong>${ch.windowMonth}</strong> por ventana (0 €) — ahorro ~<strong>${fmtEur(ch.savedEurMonth)}</strong>`
    : '';

  const kpis = [
    { label: 'Enviados', value: m.sent },
    { label: 'Entregados', value: m.delivered },
    { label: 'Leídos', value: m.read },
    { label: 'Fallidos', value: m.failed },
    { label: 'Por ventana (0 €)', value: ch.windowMonth },
  ];

  card.innerHTML = `
    <h3 style="margin:0 0 4px;font-size:13px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em">WhatsApp · este mes</h3>
    <p style="margin:0 0 16px;font-size:12px;color:var(--neutral-400)">Coste estimado: <strong>${fmtEur(m.costEur)}</strong> · ${m.total} plantilla${m.total !== 1 ? 's' : ''}${savedHtml}<br/>Hoy: ${ch.templateToday} plantilla${ch.templateToday !== 1 ? 's' : ''} · ${ch.windowToday} por ventana</p>
    ${alertHtml}
    <div style="display:flex;gap:18px;flex-wrap:wrap;margin-bottom:16px">
      ${kpis.map((k) => `<div><div style="font-size:22px;font-weight:800;color:var(--ink);font-variant-numeric:tabular-nums">${k.value}</div><div style="font-size:12px;color:var(--muted)">${k.label}</div></div>`).join('')}
    </div>
  `;

  if (data.byTemplate && data.byTemplate.length) {
    const rows = data.byTemplate.map((t) => `
      <tr style="border-top:1px solid var(--border)">
        <td style="padding:6px 8px 6px 0;color:var(--ink)">${t.templateName}</td>
        <td style="padding:6px 8px;text-align:right">${t.enviados}</td>
        <td style="padding:6px 8px;text-align:right">${t.entregados}</td>
        <td style="padding:6px 8px;text-align:right;font-weight:700">${t.deliveryRate === null ? '—' : t.deliveryRate + '%'}</td>
      </tr>`).join('');
    const tbl = document.createElement('div');
    tbl.style.cssText = 'overflow-x:auto';
    tbl.innerHTML = `<table style="width:100%;border-collapse:collapse;font-size:12.5px">
      <thead><tr style="text-align:left;color:var(--neutral-500)">
        <th style="padding:4px 8px 4px 0">Plantilla</th><th style="padding:4px 8px;text-align:right">Enviados</th>
        <th style="padding:4px 8px;text-align:right">Entregados</th><th style="padding:4px 8px;text-align:right">Tasa</th>
      </tr></thead><tbody>${rows}</tbody></table>`;
    card.appendChild(tbl);
  }
}

// ── V0-3: funnel de PLATAFORMA (solo owner; 403 para el resto → no se pinta) ──
async function loadPlatformFunnel(card, embudo) {
  let data;
  try {
    data = await embudo;
  } catch (err) {
    return; // no-owner (403) o error: la sección simplemente no aparece
  }
  card.style.display = '';

  const s = data.steps || {};
  const stages = [
    { label: 'Registrados',   value: s.registered || 0 },
    { label: 'Con 1ª quote',  value: s.firstQuote || 0 },
    { label: 'Han enviado',   value: s.sent || 0 },
    { label: 'Con aceptada',  value: s.accepted || 0 },
    { label: 'Han cobrado',   value: s.collected || 0 },
  ];
  const maxVal = Math.max(...stages.map((x) => x.value), 1);

  card.innerHTML = `
    <h3 style="margin:0 0 4px;font-size:13px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em">Funnel de plataforma · merchants (solo owner)</h3>
    <p style="margin:0 0 16px;font-size:12px;color:var(--neutral-400)">registro → 1ª quote → enviada → aceptada → cobrada</p>
  `;

  const bars = document.createElement('div');
  bars.style.cssText = 'display:flex;flex-direction:column;gap:10px;margin-bottom:16px';
  stages.forEach((st) => {
    const pct = Math.round((st.value / maxVal) * 100);
    const row = document.createElement('div');
    row.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:3px">
        <span style="color:var(--neutral-600);font-weight:600">${st.label}</span>
        <span style="color:var(--neutral-700)"><strong>${st.value}</strong></span>
      </div>
      <div style="background:var(--neutral-100);border-radius:6px;height:14px;overflow:hidden">
        <div style="width:${pct}%;height:100%;background:var(--green-600);border-radius:6px"></div>
      </div>
    `;
    bars.appendChild(row);
  });
  card.appendChild(bars);

  // Desgloses de atribución: cómo se cobra y cómo se crean las quotes
  const fmtPairs = (obj, money) => Object.entries(obj || {})
    // SCRUM-436 · el QUINTO, y no lo vio ninguna persona: lo cazó el censo de este ticket mientras
    // se escribía. Llevaba `minimumFractionDigits` pero NO `maximumFractionDigits` ni agrupado, así
    // que imprimía «1000,00 €» y además podía soltar más de dos decimales.
    .map(([k, v]) => `${k}: <strong>${money ? (v.count + ' · ' + fmtMoneyEs(v.amount)) : v}</strong>`)
    .join(' · ') || '—';
  const meta = document.createElement('p');
  meta.style.cssText = 'margin:0 0 14px;font-size:12px;color:var(--muted)';
  meta.innerHTML = `paid_via → ${fmtPairs(data.paidVia, true)}<br/>quote_created_via → ${fmtPairs(data.quoteCreatedVia, false)}`;
  card.appendChild(meta);

  // A9.2: POR FUENTE — registros → activados (1er presupuesto) → con 1er cobro.
  // El cuadro de mando de la campaña de demos: qué canal trae altas que cobran.
  if (Array.isArray(data.bySource) && data.bySource.length) {
    const src = document.createElement('div');
    src.style.cssText = 'overflow-x:auto;margin-bottom:16px';
    src.innerHTML = `
      <div style="font-size:12px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px">Por fuente de adquisición</div>
      <table style="width:100%;border-collapse:collapse;font-size:12.5px">
        <thead><tr style="text-align:left;color:var(--neutral-500)">
          <th style="padding:4px 8px 4px 0">Fuente</th>
          <th style="padding:4px 8px;text-align:right">Registros</th>
          <th style="padding:4px 8px;text-align:right">Activados (1ª quote)</th>
          <th style="padding:4px 8px;text-align:right">Con 1er cobro</th>
        </tr></thead>
        <tbody>${data.bySource.map((r) => `
          <tr style="border-top:1px solid var(--border)">
            <td style="padding:6px 8px 6px 0;color:var(--ink);font-weight:600">${r.source}</td>
            <td style="padding:6px 8px;text-align:right">${r.registered}</td>
            <td style="padding:6px 8px;text-align:right">${r.activated}</td>
            <td style="padding:6px 8px;text-align:right;font-weight:700;color:var(--green-700)">${r.collected}</td>
          </tr>`).join('')}
        </tbody>
      </table>`;
    card.appendChild(src);
  }

  // Tabla compacta por merchant: TODOS. SCRUM-1818b quitó el tope de 15, porque el fundador tiene
  // que llegar a cualquier comercio para cambiarle el plan (columna «Plan», `selectorDePlan`).
  const rows = data.merchants || [];
  const table = document.createElement('div');
  table.style.cssText = 'overflow-x:auto';
  table.innerHTML = `
    <table style="width:100%;border-collapse:collapse;font-size:12.5px">
      <thead><tr style="text-align:left;color:var(--neutral-500)">
        <th style="padding:4px 8px 4px 0">Merchant</th><th style="padding:4px 8px">Fuente</th>
        <th style="padding:4px 8px">Plan</th><th style="padding:4px 8px;text-align:right">Quotes</th>
        <th style="padding:4px 8px;text-align:right">Enviadas</th><th style="padding:4px 8px;text-align:right">Aceptadas</th>
        <th style="padding:4px 8px;text-align:right">Cobrado</th>
      </tr></thead>
      <tbody>${rows.map((m, i) => `
        <tr style="border-top:1px solid var(--border)">
          <td style="padding:6px 8px 6px 0;color:var(--ink);font-weight:600">${m.name}</td>
          <td style="padding:6px 8px;color:var(--muted)">${m.acquisitionSource || 'orgánico'}</td>
          <td style="padding:6px 8px;color:var(--muted)" data-plan-fila="${i}"></td>
          <td style="padding:6px 8px;text-align:right">${m.quotes}</td>
          <td style="padding:6px 8px;text-align:right">${m.sent}</td>
          <td style="padding:6px 8px;text-align:right">${m.accepted}</td>
          <td style="padding:6px 8px;text-align:right" class="amount">${fmtImporteEs(m.collectedAmount)} €</td>
        </tr>`).join('')}
      </tbody>
    </table>`;
  // SCRUM-1818b · la celda «Plan» de cada fila lleva su selector (DOM, no innerHTML: el nombre del
  // comercio va al aria-label y a la confirmación como texto, nunca como HTML).
  rows.forEach((m, i) => {
    const celda = table.querySelector(`[data-plan-fila="${i}"]`);
    if (celda) celda.appendChild(selectorDePlan(m));
  });
  card.appendChild(table);
}

// ── SCRUM-2159 · solicitudes de consultoría (solo el dueño de la plataforma) ──────────────────────
// Ruta de S1: `GET /admin/plataforma/consultoria`; la puerta vive en el servidor.
// ✅ MICROCOPY FIRMADA: SCRUM-1656 c.24246, byte a byte.
// Todo entra con `textContent`: lo escribió una persona de fuera en un formulario público.
function nodoConsultoria(etiqueta, clase, texto) {
  const n = document.createElement(etiqueta);
  if (clase) n.className = clase;
  if (texto != null) n.textContent = texto;
  return n;
}

function solicitudConsultoria(s) {
  const li = nodoConsultoria('li', 'consultoria-solicitud');
  const cabecera = nodoConsultoria('div', 'consultoria-cabecera');
  cabecera.appendChild(nodoConsultoria('strong', 'consultoria-nombre', s.nombre));
  const fecha = nodoConsultoria('time', 'consultoria-fecha',
    new Date(s.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }));
  fecha.setAttribute('datetime', s.fecha);
  cabecera.appendChild(fecha);
  li.appendChild(cabecera);

  const datos = nodoConsultoria('dl', 'consultoria-datos');
  for (const [rotulo, valor] of [['Empresa', s.empresa], ['Contacto', s.contacto], ['Personas', s.personas], ['Mensaje', s.texto]]) {
    if (!valor) continue; // sin mensaje, esa línea no sale
    const par = nodoConsultoria('div', rotulo === 'Mensaje' ? 'consultoria-dato consultoria-mensaje' : 'consultoria-dato');
    par.appendChild(nodoConsultoria('dt', '', rotulo));
    const dd = nodoConsultoria('dd', '');
    dd.textContent = valor;
    par.appendChild(dd);
    datos.appendChild(par);
  }
  li.appendChild(datos);
  return li;
}

/**
 * El error solo se enseña si el embudo ha contestado: es lo que prueba que mira el dueño. Sin eso, a
 * un cliente sin red se le descubriría una tarjeta que no es suya.
 */
async function cargarSolicitudesConsultoria(card, embudoContesto) {
  const ocultar = () => { card.hidden = true; card.replaceChildren(); };
  const empezar = () => {
    const titulo = nodoConsultoria('h3', 'consultoria-titulo', 'Solicitudes de consultoría');
    titulo.tabIndex = -1;
    card.replaceChildren(titulo);
    card.hidden = false;
    return titulo;
  };

  let data;
  try {
    data = await apiRequest('/admin/plataforma/consultoria');
    if (!Array.isArray(data?.solicitudes)) throw new Error('solicitudes: respuesta sin lista');
  } catch (err) {
    if (err.status === 403 || !(await embudoContesto)) return ocultar();
    empezar();
    const aviso = nodoConsultoria('p', 'consultoria-aviso', 'No se han podido cargar las solicitudes. Vuelve a intentarlo.');
    aviso.setAttribute('role', 'alert');
    card.appendChild(aviso);
    const boton = nodoConsultoria('button', 'btn-secondary consultoria-reintentar', 'Reintentar');
    boton.type = 'button';
    boton.addEventListener('click', async () => {
      boton.disabled = true;
      await cargarSolicitudesConsultoria(card, embudoContesto);
      // El botón pulsado ya no existe: el foco va al título (o al nuevo botón), no al principio de la página.
      (card.querySelector('.consultoria-reintentar') || card.querySelector('.consultoria-titulo'))?.focus();
    });
    card.appendChild(boton);
    return;
  }

  empezar();
  if (!data.solicitudes.length) {
    card.appendChild(nodoConsultoria('p', 'consultoria-aviso', 'Todavía no hay solicitudes.'));
    return;
  }
  const lista = nodoConsultoria('ul', 'consultoria-lista');
  data.solicitudes.forEach((s) => lista.appendChild(solicitudConsultoria(s)));
  card.appendChild(lista);
  if (data.hayMas) card.appendChild(nodoConsultoria('p', 'consultoria-aviso', 'Se enseñan las 200 más recientes. Hay más.'));
}

// ── SCRUM-1818b · cambiar el plan de un comercio desde el funnel (solo fundador) ──────────────────
// Ruta de S1 (SCRUM-1818): `PUT /admin/plataforma/merchants/:id/plan` con `{ plan }`; la puerta de
// fundador vive en el servidor. Escribe SOLO `merchants.plan`: no toca Stripe ni cobra nada.
// ✅ MICROCOPY FIRMADA: SCRUM-1656 c.22694, byte a byte. Las opciones son los valores LITERALES de
// `PLANES_CONOCIDOS` (`src/core/entitlements.ts`): lo que se ve es exactamente lo que se escribe.
const PLANES_DE_YAQU = ['trial', 'pro', 'founding', 'equipo'];
const MENSAJES_CAMBIO_DE_PLAN = {
  400: 'Ese plan no existe. Los que hay: trial, pro, founding, equipo.',
  403: 'Solo la cuenta del fundador puede cambiar planes.',
  404: 'Ese comercio ya no existe.',
};
const MENSAJE_CAMBIO_DE_PLAN_FALLIDO = 'No se pudo cambiar el plan. Inténtalo otra vez.';

function selectorDePlan(m) {
  const caja = document.createElement('div');
  caja.className = 'funnel-plan';
  const sel = document.createElement('select');
  sel.className = 'input';
  sel.setAttribute('aria-label', `Plan de ${m.name}`);
  PLANES_DE_YAQU.forEach((p) => {
    const o = document.createElement('option');
    o.value = p;
    o.textContent = p;
    sel.appendChild(o);
  });
  let actual = m.plan;
  // Un plan que no está en la lista no se disfraza de otro: el selector arranca sin elegir.
  const ponerActual = () => {
    if (PLANES_DE_YAQU.includes(actual)) sel.value = actual;
    else sel.selectedIndex = -1;
  };
  ponerActual();

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn-secondary btn-sm';
  btn.textContent = 'Cambiar plan';
  // Solo se puede pulsar con un plan DISTINTO elegido: «cambiar» al mismo no es un cambio.
  const sincronizar = () => { btn.disabled = !sel.value || sel.value === actual; };
  sel.addEventListener('change', sincronizar);
  sincronizar();

  btn.addEventListener('click', async () => {
    const nuevo = sel.value;
    if (!nuevo || nuevo === actual) return;
    const pregunta = `¿Cambiar el plan de ${m.name} de ${actual} a ${nuevo}? Solo cambia el plan dentro de YaQu: no toca Stripe ni cobra nada.`;
    if (!window.confirm(pregunta)) {
      ponerActual();
      sincronizar();
      return;
    }
    btn.disabled = true;
    sel.disabled = true;
    try {
      await apiRequest(`/admin/plataforma/merchants/${encodeURIComponent(m.id)}/plan`, { method: 'PUT', body: JSON.stringify({ plan: nuevo }) });
      actual = nuevo;
      showToast(`Plan de ${m.name}: ${nuevo}.`);
    } catch (e) {
      // Solo los literales firmados, nunca el texto del servidor (SCRUM-644).
      showToast(MENSAJES_CAMBIO_DE_PLAN[e && e.status] || MENSAJE_CAMBIO_DE_PLAN_FALLIDO, 'error');
      ponerActual();
    } finally {
      sel.disabled = false;
      sincronizar();
    }
  });

  caja.appendChild(sel);
  caja.appendChild(btn);
  return caja;
}

function renderFunnel(card, data) {
  const c = data.current || {};
  const p = data.previous || {};
  const L = window.appLocale || {};
  const quoteWord = L.quotePlural || 'Cotizaciones';

  // Embudo: Enviadas → Aceptadas → Facturadas → Cobradas
  const stages = [
    { label: 'Enviadas',   value: c.sent || 0,      prev: p.sent || 0,      color: '#22c55e' },
    { label: 'Aceptadas',  value: c.accepted || 0,  prev: p.accepted || 0,  color: '#16a34a' },
    { label: 'Facturadas', value: c.invoiced || 0,  prev: p.invoiced || 0,  color: '#2563eb' },
    { label: 'Cobradas',   value: c.collected || 0, prev: p.collected || 0, color: '#1d4ed8' },
  ];
  const maxVal = Math.max(...stages.map(s => s.value), 1);

  card.innerHTML = `
    <h3 style="margin:0 0 4px;font-size:13px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em">Funnel de conversión · ${quoteWord}</h3>
    <p style="margin:0 0 16px;font-size:12px;color:var(--neutral-400)">Mes actual vs mes anterior</p>
  `;

  const bars = document.createElement('div');
  bars.style.cssText = 'display:flex;flex-direction:column;gap:10px';
  stages.forEach(s => {
    const pct = Math.round((s.value / maxVal) * 100);
    const diff = s.value - s.prev;
    const diffTxt = diff === 0 ? '' : (diff > 0 ? `▲ ${diff}` : `▼ ${Math.abs(diff)}`);
    const diffColor = diff >= 0 ? 'var(--green-600)' : 'var(--red-600)';
    const row = document.createElement('div');
    row.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:3px">
        <span style="color:var(--neutral-600);font-weight:600">${s.label}</span>
        <span style="color:var(--neutral-700)"><strong>${s.value}</strong> <span style="color:${diffColor};font-size:11px">${diffTxt}</span></span>
      </div>
      <div style="background:var(--neutral-100);border-radius:6px;height:14px;overflow:hidden">
        <div style="width:${pct}%;height:100%;background:${s.color};border-radius:6px;transition:width .4s"></div>
      </div>
    `;
    bars.appendChild(row);
  });
  card.appendChild(bars);

  // KPIs: tasa de aceptación + tiempo de respuesta + pendientes
  const kpis = document.createElement('div');
  kpis.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;margin-top:18px';
  const accRate = data.acceptanceRate != null ? data.acceptanceRate + '%' : '—';
  const respTime = c.avgResponseHours != null ? c.avgResponseHours + ' h' : '—';
  kpis.innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Tasa de aceptación</div><div class="kpi-value" style="font-size:20px;color:var(--green-600)">${accRate}</div></div>
    <div class="kpi-card"><div class="kpi-label">Tiempo medio de respuesta</div><div class="kpi-value" style="font-size:20px">${respTime}</div></div>
    <div class="kpi-card"><div class="kpi-label">Sin responder</div><div class="kpi-value" style="font-size:20px;color:var(--neutral-500)">${c.awaiting || 0}</div></div>
  `;
  card.appendChild(kpis);

  // Motivos de rechazo
  if (Array.isArray(data.rejectionReasons) && data.rejectionReasons.length) {
    const rej = document.createElement('div');
    rej.style.cssText = 'margin-top:18px';
    rej.innerHTML = `<h4 style="margin:0 0 8px;font-size:12px;font-weight:700;color:var(--neutral-500);text-transform:uppercase">Motivos de rechazo (este mes)</h4>`;
    const list = document.createElement('div');
    list.style.cssText = 'display:flex;flex-direction:column;gap:5px';
    data.rejectionReasons.forEach(r => {
      const item = document.createElement('div');
      item.style.cssText = 'display:flex;justify-content:space-between;font-size:13px;color:var(--neutral-600)';
      item.innerHTML = `<span>${escReport(r.reason)}</span><span style="font-weight:600">${r.count}</span>`;
      list.appendChild(item);
    });
    rej.appendChild(list);
    card.appendChild(rej);
  }
}

function renderServices(card, data) {
  const services = (data && data.services) || [];
  card.innerHTML = `
    <h3 style="margin:0 0 4px;font-size:13px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em">Rentabilidad por servicio</h3>
    <p style="margin:0 0 14px;font-size:12px;color:var(--neutral-400)">Qué servicios cotizas más y cuáles cierras mejor.</p>
  `;

  if (!services.length) {
    card.innerHTML += '<p style="color:var(--neutral-400);font-size:13px">Aún no hay suficientes datos. Envía cotizaciones para ver estadísticas por servicio.</p>';
    return;
  }

  // SCRUM-739 · AL SITIO ÚNICO. Antes: `toLocaleString('es-ES')`, que por CLDR **no agrupa
  // los enteros de cuatro cifras** — esta pantalla escribía `6050,00` donde el resto del
  // producto escribe `6.050,00`, y fallaba justo entre 1.000 y 9.999 €, que es el trabajo
  // corriente de un fontanero. Por encima de 10.000 volvía a coincidir, y eso es lo que lo
  // hacía invisible.
  //
  // SIN símbolo a propósito: aquí el `€` va en un `<span>` aparte o en la cabecera de la
  // columna. `fmtImporteEs` es la VARIANTE del sitio único —la misma que el backend ya
  // tenía en `formatImporteEs`—, no un formateador nuevo.
  const fmt = (n) => fmtImporteEs(n);
  const tableWrap = document.createElement('div');
  tableWrap.className = 'table-scroll';
  const table = document.createElement('table');
  table.className = 'table';
  table.style.minWidth = '520px';
  table.innerHTML = `
    <thead><tr>
      <th>Servicio</th>
      <th style="text-align:right">Veces cotizado</th>
      <th style="text-align:right">Aceptación</th>
      <th style="text-align:right">Precio medio</th>
      <th style="text-align:right">Ingresos</th>
    </tr></thead>
  `;
  const tbody = document.createElement('tbody');
  services.slice(0, 20).forEach(s => {
    const accColor = s.acceptanceRate >= 50 ? 'var(--green-600)' : s.acceptanceRate >= 25 ? 'var(--neutral-600)' : 'var(--red-600)';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="font-weight:600">${escReport(s.name)}</td>
      <td style="text-align:right">${s.quoted}</td>
      <td style="text-align:right;color:${accColor};font-weight:600">${s.acceptanceRate}%</td>
      <td style="text-align:right;color:var(--neutral-500)">${fmtMoneyEs(s.avgPrice, (window.appLocale && window.appLocale.currency) || 'EUR')}</td>
      <td style="text-align:right;color:var(--green-700);font-weight:600">${fmtMoneyEs(s.revenue, (window.appLocale && window.appLocale.currency) || 'EUR')}</td>
    `;
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  tableWrap.appendChild(table);
  card.appendChild(tableWrap);
}

function escReport(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ── Gráfico SVG de barras agrupadas ──────────────────────────────────────
function buildBarChart(months, currency) {
  const W = 860, H = 220;
  const padL = 56, padR = 10, padT = 12, padB = 28;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const maxVal = Math.max(...months.flatMap(m => [m.revenue, m.expenses, Math.abs(m.profit)]), 1);
  const scaleY = (v) => chartH - (Math.abs(v) / maxVal) * chartH;
  const barW = Math.floor(chartW / months.length / 3) - 2;
  const groupW = chartW / months.length;

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', H);
  svg.style.overflow = 'visible';

  const defs = document.createElementNS(svgNS, 'defs');
  svg.appendChild(defs);

  // Línea base Y=0
  const baseline = chartH + padT;
  const baseLine = document.createElementNS(svgNS, 'line');
  baseLine.setAttribute('x1', String(padL)); baseLine.setAttribute('x2', String(W - padR));
  baseLine.setAttribute('y1', String(baseline)); baseLine.setAttribute('y2', String(baseline));
  baseLine.setAttribute('stroke', '#e7e9e3'); baseLine.setAttribute('stroke-width', '1');
  svg.appendChild(baseLine);

  // Líneas horizontales de referencia
  [0.25, 0.5, 0.75, 1].forEach(f => {
    const y = padT + chartH - f * chartH;
    const line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', String(padL)); line.setAttribute('x2', String(W - padR));
    line.setAttribute('y1', String(y)); line.setAttribute('y2', String(y));
    line.setAttribute('stroke', '#f1f2ee'); line.setAttribute('stroke-width', '1');
    svg.appendChild(line);

    const label = document.createElementNS(svgNS, 'text');
    label.setAttribute('x', String(padL - 6));
    label.setAttribute('y', String(y + 4));
    label.setAttribute('text-anchor', 'end');
    label.setAttribute('font-size', '10');
    label.setAttribute('fill', '#949b92');
    // SCRUM-743 · el hueco que SCRUM-739 dejó DECLARADO, y no por olvido: este rótulo es un
    // ENTERO y las dos formas de dinero fuerzan dos decimales, así que pasarlo por ellas habría
    // escrito `6.050,00` en un eje donde hoy pone `6050` — añadir decimales donde no los hay es
    // cambiar lo que se ve. `fmtNumeroEs` agrupa y no toca los decimales: `6050` → `6.050`.
    label.textContent = fmtNumeroEs(Math.round(maxVal * f));
    svg.appendChild(label);
  });

  // Barras por mes
  months.forEach((m, i) => {
    const cx = padL + i * groupW + groupW / 2;

    const bars = [
      { value: m.revenue,  color: '#22c55e', offset: -barW - 2 },
      { value: m.expenses, color: '#ef4444', offset: 0 },
      { value: m.profit,   color: '#2563eb', offset: barW + 2 },
    ];

    bars.forEach(({ value, color, offset }) => {
      if (value === 0) return;
      const bh = Math.max(2, (Math.abs(value) / maxVal) * chartH);
      const bx = cx + offset - barW / 2;
      const by = value >= 0 ? baseline - bh : baseline;

      const rect = document.createElementNS(svgNS, 'rect');
      rect.setAttribute('x', String(bx));
      rect.setAttribute('y', String(by));
      rect.setAttribute('width', String(barW));
      rect.setAttribute('height', String(bh));
      rect.setAttribute('fill', color);
      rect.setAttribute('rx', '3');
      rect.setAttribute('opacity', '0.85');

      // Tooltip
      const title = document.createElementNS(svgNS, 'title');
      title.textContent = `${m.label}: ${fmtImporteEs(value, currency)} ${currency}`;
      rect.appendChild(title);

      svg.appendChild(rect);
    });

    // Etiqueta del mes
    const txt = document.createElementNS(svgNS, 'text');
    txt.setAttribute('x', String(cx));
    txt.setAttribute('y', String(baseline + 16));
    txt.setAttribute('text-anchor', 'middle');
    txt.setAttribute('font-size', '10');
    txt.setAttribute('fill', '#6b756f');
    txt.textContent = m.label;
    svg.appendChild(txt);
  });

  const wrapper = document.createElement('div');
  wrapper.style.cssText = 'overflow-x:auto;-webkit-overflow-scrolling:touch';
  wrapper.appendChild(svg);
  return wrapper;
}


// ── SCRUM-228 · desglose por empleado, con el invariante a la vista ─────────────────────────
//
// Cada fila es un cubo de una PARTICIÓN que hace el backend (`desgloseEmpleado.ts`): toda
// factura y todo gasto cae en exactamente uno. Aquí no se recalcula nada ni se filtra nada —
// sumar-seleccionados es aritmética sobre números ya repartidos.
//
// La fila «Sin asignar» recoge lo que no se puede atribuir a nadie: facturas nacidas de un
// albarán o de una recapitulativa, que no tienen presupuesto y por tanto no tienen empleado.
// Es fea a propósito. La alternativa —descartarlas, que es lo que hace hoy la pantalla de
// Equipo (SCRUM-236)— deja unas cifras que no suman el total y nadie avisa.
function buildDesgloseEmpleado(filas, year, fmt, currency) {
  const box = document.createElement('div');
  box.style.cssText = 'margin-top:26px;padding-top:22px;border-top:1px solid var(--neutral-200)';

  // Microcopy OFICIAL: aprobado por el fundador el 29-jul-2026 (regla 30).
  // Consta en: SCRUM-1502 comentario 20514.
  box.innerHTML = `
    <h3 style="margin:0 0 4px;font-size:13px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em">Desglose por empleado</h3>
    <p style="margin:0 0 14px;font-size:12.5px;color:var(--neutral-500)">Toca para quitar o añadir a la suma.</p>
  `;

  const sel = new Set(filas.map((f) => f.key)); // todo seleccionado: el pie es el total del año

  const chips = document.createElement('div');
  chips.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px';
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Empleados incluidos en la suma');

  const tableWrap = document.createElement('div');
  tableWrap.className = 'table-scroll';
  const table = document.createElement('table');
  table.className = 'table';
  table.style.minWidth = '460px';
  table.innerHTML = `
    <thead>
      <tr>
        <th>Empleado</th>
        <th style="text-align:right">Ingresos</th>
        <th style="text-align:right">Gastos</th>
        <th style="text-align:right">Beneficio</th>
      </tr>
    </thead>
  `;
  const tbody = document.createElement('tbody');
  table.appendChild(tbody);
  tableWrap.appendChild(table);

  const pintar = () => {
    tbody.innerHTML = '';
    const dentro = filas.filter((f) => sel.has(f.key));

    dentro.forEach((f) => {
      const tr = document.createElement('tr');
      const nombre = f.esSinAsignar
        ? `${f.label} <span class="badge badge-slate" style="margin-left:6px">sin presupuesto</span>`
        : f.label + (f.esPropietario ? ' <span style="color:var(--neutral-400);font-weight:400">· tú</span>' : '');
      tr.innerHTML = `
        <td style="font-weight:600">${nombre}</td>
        <td style="text-align:right;color:var(--green-700)">${f.revenue !== 0 ? fmt(f.revenue) : '<span style="color:var(--neutral-300)">—</span>'}</td>
        <td style="text-align:right;color:var(--red-600)">${f.expenses !== 0 ? fmt(f.expenses) : '<span style="color:var(--neutral-300)">—</span>'}</td>
        <td style="text-align:right;font-weight:600;color:${f.profit >= 0 ? 'var(--green-700)' : 'var(--red-600)'}">${fmt(f.profit)}</td>
      `;
      tbody.appendChild(tr);
    });

    if (dentro.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="4" style="text-align:center;color:var(--neutral-400);padding:22px 0;font-size:13px">Sin nadie seleccionado. Toca un nombre para volver a sumarlo.</td>';
      tbody.appendChild(tr);
      return;
    }

    const suma = (c) => dentro.reduce((a, f) => a + Math.round(Number(f[c]) * 100), 0) / 100;
    const todos = dentro.length === filas.length;
    const pie = document.createElement('tr');
    pie.style.cssText = 'background:var(--neutral-50);font-weight:700;border-top:2px solid var(--neutral-200)';
    // Con todo dentro esto ES el total del año y cuadra con el KPI. Con una selección parcial
    // NO se llama «total»: el nombre cambia y dice cuántos hay dentro.
    pie.innerHTML = `
      <td>${todos ? 'TOTAL ' + year : `Seleccionados (${dentro.length} de ${filas.length})`}</td>
      <td style="text-align:right;color:var(--green-700)">${fmt(suma('revenue'))}</td>
      <td style="text-align:right;color:var(--red-600)">${fmt(suma('expenses'))}</td>
      <td style="text-align:right;color:${suma('profit') >= 0 ? 'var(--green-700)' : 'var(--red-600)'}">${fmt(suma('profit'))}</td>
    `;
    tbody.appendChild(pie);
  };

  filas.forEach((f) => {
    const b = document.createElement('button');
    b.type = 'button';
    // SCRUM-384 · el `style="min-height:44px"` que había aquí SE RETIRÓ, y no solo por redundante.
    //
    // La base ya da 44 px en móvil a `.btn-secondary`/`.btn-primary` sueltas desde SCRUM-352
    // (`.btn-primary:not(.btn-sm)`), así que el objetivo táctil de AB6 se cumple sin esto. Pero
    // al ser INLINE ganaba siempre: a 1280 px forzaba 44 donde la casa da 36, y este botón de
    // filtro era 8 px más alto que sus hermanos en escritorio sin que nadie lo hubiera decidido.
    //
    // Clases del inventario: seleccionado = primario.
    b.textContent = f.label;
    const sincronizar = () => {
      const on = sel.has(f.key);
      b.className = on ? 'btn-primary' : 'btn-secondary';
      b.setAttribute('aria-pressed', String(on));
    };
    b.addEventListener('click', () => {
      if (sel.has(f.key)) sel.delete(f.key); else sel.add(f.key);
      sincronizar();
      pintar();
    });
    sincronizar();
    chips.appendChild(b);
  });

  box.appendChild(chips);
  box.appendChild(tableWrap);
  pintar();
  return box;
}

// SCRUM-499 · el pie se exporta para que la tanda pueda EJERCERLO (singular, plural y cero) sobre
// la funcion que corre, no sobre una copia. Mismo patron que `cobrosView.js` y `paidViaEtiquetas.js`.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { pieDeMarcadosAMano };
}
