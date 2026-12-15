// public/dashboard/js/plansView.js

// SCRUM-2048 d · EL IVA, EN UN SOLO SITIO: en esta pantalla es cambiar esta línea. En `precios.html` y en
// la portada es HTML estático, siempre con el mismo texto.
// SCRUM-2048 e (14-dic-2026): «IVA incluido», no «+ IVA». Decisión delegada por el fundador al orquestador
// (tarjeta auto-espera-sesion-2, 10:03:54Z; Jira SCRUM-2048 c.23497). Sólo el TEXTO: lo que cobra Stripe no
// se toca aquí.
const PLANES_IVA = 'IVA&nbsp;incluido';

// Los planes de la portada (`index.html`, #precios), con sus mismos textos. AUTÓNOMO es el único que se
// compra aquí, y su precio NO se escribe: sale del servidor (`plans[0]`, el plan `pro`), que es el que
// cobra. Equipo y Empresa no tienen checkout: su botón abre un correo. Que las tres pantallas digan lo
// mismo lo mira tests/scrum2048d-planes-en-las-tres-pantallas.test.mjs.
const PLANES_HABLADOS = [
  { nombre: 'Equipo', mes: '39', anual: '390' },
  { nombre: 'Empresa', mes: '79', anual: '790' },
];
// Cada fila: rótulo y lo que dice en Autónomo · Equipo · Empresa (true = incluido, false = la celda va VACÍA).
// SCRUM-2048 e: mientras el reparto por planes no esté en el código, la tabla dice sólo lo que cada plan
// INCLUYE: nada de «No incluido» ni rayas. Partes, historial e informes los tiene hoy todo el que entra.
const PLANES_FILAS = [
  ['Personas que lo usan', '1', 'hasta 5', 'hasta 15'],
  ['Equipo con roles (admin y operarios)', false, true, true],
  ['Trabajos con cita y asignación a técnicos', false, true, true],
  ['Partes de trabajo y albaranes con fotos y firma', true, true, true],
  ['Historial de cada trabajo: quién cambió qué y cuándo', true, true, true],
  ['Informes y márgenes', true, true, true],
];
const PLANES_APARTE = [
  ['Soporte: ayuda por correo, una revisión al mes y ajustes pequeños', '9&nbsp;€/mes', '19&nbsp;€/mes', '39&nbsp;€/mes'],
  ['Puesta en marcha con 1 mes de seguimiento (pago único)', '99&nbsp;€', '249&nbsp;€', '490&nbsp;€'],
];
const PLANES_EN_TODOS = [
  'Presupuestos ilimitados, enviados por WhatsApp y firmados desde el móvil',
  'Recordatorio automático si el cliente no firma',
  'Catálogo con tus precios de siempre',
  'Clientes con su historial, y proveedores',
  'Gastos con la foto del ticket',
  'Tus datos son tuyos: exportar en CSV cuando quieras',
];

async function renderPlansView(container) {
  container.innerHTML = `<div class="j3e-04391f0"><div class="j3e-d7275d8">Cargando plan…</div></div>`;
  let data;
  try {
    data = await apiRequest('/admin/billing/plans');
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-title">Error cargando el plan</div><div class="empty-state-desc">${err.message}</div></div>`;
    return;
  }

  let annual = false;

  function render() {
    container.innerHTML = buildPlansHtml(data, annual);

    container.querySelector('#toggle-monthly')?.addEventListener('click', () => { annual = false; render(); });
    container.querySelector('#toggle-annual')?.addEventListener('click',  () => { annual = true;  render(); });

    // Hay VARIOS .plan-btn (founding + Pro): querySelectorAll, no querySelector
    // (que solo enganchaba el primero → el botón «Suscribirme» quedaba mudo).
    container.querySelectorAll('.plan-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const planId = e.currentTarget.dataset.plan;
        selectPlan(planId, annual);
      });
    });

    container.querySelectorAll('#portal-btn').forEach((b) => b.addEventListener('click', openPortal));
  }

  render();
}

function buildPlansHtml({ currentPlan, planExpiresAt, plans, founding, suscripcionViva }, annual) {
  const plan = plans[0]; // el plan `pro`: en esta pantalla, «Autónomo» (el único con checkout)
  if (!plan) return `<div class="empty-state"><div class="empty-state-title">Sin planes disponibles</div></div>`;
  // V0-4: founding visible solo si quedan plazas y aún no tiene plan de pago.
  // SCRUM-1402k (P2, c.20832): ni a quien ya tiene una suscripción viva. La decide el servidor
  // (`tieneSuscripcionViva`), así que esta pantalla no lleva su propia lista de planes de pago.
  const showFounding = founding && founding.seatsLeft > 0 && currentPlan !== 'pro' && currentPlan !== 'founding' && !suscripcionViva;

  const isTrialExpired = currentPlan === 'trial' && planExpiresAt && new Date(planExpiresAt) < new Date();
  const trialDaysLeft  = planExpiresAt
    ? Math.max(0, Math.ceil((new Date(planExpiresAt) - new Date()) / (1000 * 60 * 60 * 24)))
    : null;
  const isCurrent = currentPlan === plan.id;
  // SCRUM-1402k: con una suscripción viva (Pro o no) la tarjeta ofrece gestionarla, no otra.
  const conSuscripcion = isCurrent || suscripcionViva === true;
  // SCRUM-1402k (c.20866): a quien tiene una suscripción viva de Equipo no se le enseña la tarjeta de
  // Pro; le queda el botón de gestionar de debajo. Sin texto nuevo.
  const ocultaPro = currentPlan === 'equipo' && suscripcionViva === true;

  // SCRUM-345 · El rotulo «cobros» de la tarjeta de prueba caducada apuntaba a `invoices.csv`, que
  // el propio auditor llama `facturas.csv`. Se pulsaba «cobros», bajaba algo, se abria, y eran
  // FACTURAS: el peor caso, porque sale un fichero REAL que no es el que se pidio y el profesional
  // se lo lleva a su gestoria creyendolo. Llevaba escrito y sin decidir en DOS entradas de master
  // (SCRUM-343:55-58 y SCRUM-321:121) — cuarta vez que un aviso escrito no impide nada.
  //
  // Decision del fundador (10-ago-2026): se REAPUNTA el enlace, no se renombra el rotulo. El boton
  // dice «cobros», existe una exportacion de cobros de verdad y quien lo pulsa quiere cobros: lo
  // que estaba mal era el destino. Renombrarlo dejaria esta pantalla sin acceso a cobros — una
  // perdida de funcion disfrazada de arreglo de copy — y ademas exigiria microcopy nueva.
  const statusHtml = isTrialExpired ? `
    <div class="j3e-480940b customers-card">
      <div class="j3e-a2600b0">⏳</div>
      <div>
        <div class="j3e-626dca9">Tu prueba ha terminado, elige un plan para seguir</div>
        <div class="j3e-e627574">Puedes ver tus datos, pero para crear y enviar presupuestos necesitas una suscripción activa.</div>
        <div class="j3e-d56471a">
          Tus datos son tuyos y NUNCA se borran — exporta cuando quieras:
          <a href="/admin/exports/quotes.csv" class="j3e-4a12b6e">presupuestos</a> ·
          <a href="/admin/exports/charges.csv" class="j3e-4a12b6e">cobros</a> ·
          <a href="/admin/exports/expenses.csv" class="j3e-4a12b6e">gastos</a>
        </div>
      </div>
    </div>
  ` : currentPlan === 'trial' ? `
    <div class="j3e-857bdd4 customers-card">
      <div class="j3e-a2600b0">🎉</div>
      <div>
        <div class="j3e-b6de9e3">Periodo de prueba gratuito</div>
        <div class="j3e-8ad4db4">
          ${trialDaysLeft !== null ? `${trialDaysLeft} día${trialDaysLeft !== 1 ? 's' : ''} restante${trialDaysLeft !== 1 ? 's' : ''}` : 'Tiempo limitado'}
        </div>
      </div>
    </div>
  ` : `
    <div class="j3e-857bdd4 customers-card">
      <div class="j3e-a2600b0">✅</div>
      <div>
        <div class="j3e-b6de9e3">Plan activo: <strong>${currentPlan === 'founding' ? 'Founding (9,90 €/mes de por vida, mientras mantengas la suscripción activa)' : currentPlan === 'equipo' ? 'Equipo' : 'Autónomo'}</strong></div>
        ${planExpiresAt ? `<div class="j3e-8ad4db4">Próxima renovación: ${new Date(planExpiresAt).toLocaleDateString('es', { day: '2-digit', month: 'long', year: 'numeric' })}</div>` : ''}
      </div>
    </div>
  `;

  // El número grande es lo que se cobra en el periodo elegido, con las cifras de la portada; el otro
  // periodo va debajo. `importes` recibe los dos precios ya escritos.
  const importes = (mes, anual) => (annual
    ? `<span class="planes-precio">${anual}<small>/año ${PLANES_IVA}</small></span>
       <span class="planes-otro">Ahorras 2 meses</span>`
    : `<span class="planes-precio">${mes}<small>/mes ${PLANES_IVA}</small></span>
       <span class="planes-otro">o ${anual}/año ${PLANES_IVA}</span>`);
  const ctaPrice = `${annual ? `${plan.priceAnnual} €/año` : `${fmtMoneyEs(plan.price)}/mes`} ${PLANES_IVA}`;

  const hablemos = (asunto, resto) => `<a class="btn btn-secondary planes-cta"
    href="mailto:${window.CONTACTO_YAQU || 'hola@yaqu.app'}?subject=${encodeURIComponent(asunto)}">Hablemos<span class="planes-oculto"> ${resto}</span></a>`;

  const celda = (v) => (v === true
    ? '<td role="cell"><span class="planes-si" aria-hidden="true"></span><span class="planes-oculto">Incluido</span></td>'
    : v === false
      ? '<td role="cell"></td>'
      : `<td role="cell">${v}</td>`);
  const fila = ([rotulo, ...celdas]) => `<tr role="row"><th role="rowheader" scope="row">${rotulo}</th>${celdas.map(celda).join('')}</tr>`;

  // SCRUM-1164 (#7) · la misma regla que las dos filas de arriba, y se quedó fuera: «cobras con
  // tarjeta · Bizum y transferencia» describe cobros que en `receipt` no ocurren por ninguna vía
  // (regla 24). Se oculta, no se reescribe.
  // SCRUM-2048 e (14-dic-2026): donde la línea de arriba no se pinta (`receipt`), la comisión se anuncia como lo que
  // es, algo que aún no se puede usar. Texto elegido por el fundador (tarjeta comision-tarjeta-portada,
  // 11:27:15Z, «proximamente»); el mismo que la portada y `precios.html`. La rama de la comisión real no cambia.
  const notaComision = window.appModoEmision === 'receipt'
    ? '<p class="planes-nota">Cobro con tarjeta (próximamente): 0,9&nbsp;% por cobro</p>'
    : '<p class="planes-nota">+ 0,9 % solo cuando cobras con tarjeta · Bizum y transferencia, gratis</p>';

  // V0-4 (W1): banner founding sobre Pro. El texto, el de la portada (SCRUM-2048). Las plazas que quedan,
  // sólo si alguien ha comprado DE VERDAD: la regla de SCRUM-330, que aquí faltaba («Quedan 20 de 20»).
  const pintarPlazas = showFounding && founding.taken > 0;
  const foundingHtml = showFounding ? `
    <div class="planes-oferta">
      <div>
        Oferta fundadores en el plan Autónomo: <s>19,90&nbsp;€</s>
        <strong>9,90&nbsp;€/mes para siempre</strong> (${PLANES_IVA}), mientras mantengas la suscripción activa
        ${pintarPlazas ? `<span class="planes-plazas">Quedan ${founding.seatsLeft} de ${founding.seatsTotal} plazas</span>` : ''}
      </div>
      <button class="btn-secondary plan-btn planes-cta" data-plan="founding">
        Quiero mi plaza founding — 9,90&nbsp;€/mes ${PLANES_IVA}
      </button>
    </div>
  ` : '';

  return `
    <div class="j3e-5521062">
      ${statusHtml}
      ${foundingHtml}

      ${ocultaPro ? '' : `<div class="customers-card">
        <div class="j3e-e791a2c">
          <div class="j3e-3fe60ac">
            <button id="toggle-monthly" class="${!annual ? 'j3e-fbb8fe6' : 'j3e-c3d1d19'}">
              Mensual
            </button>
            <button id="toggle-annual" class="${annual ? 'j3e-fbb8fe6' : 'j3e-c3d1d19'}">
              Anual <span class="j3e-5c97094">-17%</span>
            </button>
          </div>
        </div>

        ${!conSuscripcion ? `<p class="planes-nota">Sin permanencia · Cancela cuando quieras</p>` : `
          <button id="portal-btn" class="planes-gestionar btn-secondary">
            Gestionar suscripción / facturación
          </button>
        `}
        ${notaComision}

        <table class="planes" role="table" aria-label="Planes y precios">
          <thead role="rowgroup">
            <tr role="row">
              <td role="cell" class="planes-hueco"></td>
              <th role="columnheader" scope="col">
                <span class="planes-nombre">Autónomo</span>
                ${importes(fmtMoneyEs(plan.price), `${plan.priceAnnual}&nbsp;€`)}
                ${isCurrent ? '<span class="planes-actual">Plan actual</span>' : ''}
                ${!conSuscripcion ? `<button class="btn-primary btn-sm plan-btn planes-cta" data-plan="${plan.id}">Suscribirme<span class="planes-oculto"> — ${ctaPrice}</span></button>` : ''}
              </th>
              ${PLANES_HABLADOS.map((p) => `<th role="columnheader" scope="col">
                <span class="planes-nombre">${p.nombre}</span>
                ${importes(`${p.mes}&nbsp;€`, `${p.anual}&nbsp;€`)}
                ${hablemos(`Plan ${p.nombre}`, `del plan ${p.nombre}`)}
              </th>`).join('')}
            </tr>
          </thead>
          <tbody role="rowgroup">${PLANES_FILAS.map(fila).join('')}</tbody>
          <tbody role="rowgroup">
            <tr role="row"><th role="rowheader" scope="rowgroup" colspan="4" class="planes-titulo">Aparte del plan, solo si lo quieres</th></tr>
            ${PLANES_APARTE.map(([rotulo, ...precios]) => fila([rotulo, ...precios.map((v) => `${v} ${PLANES_IVA}`)])).join('')}
          </tbody>
        </table>

        <div class="planes-pie">
          <section>
            <h3 class="planes-titulo">En todos los planes</h3>
            <ul class="planes-lista">${PLANES_EN_TODOS.map((t) => `<li>${t}</li>`).join('')}</ul>
          </section>
          <section>
            <h3 class="planes-titulo">A tu medida <span class="planes-desde">desde 149&nbsp;€/mes ${PLANES_IVA}</span></h3>
            <p class="planes-medida">Para más de 15 personas, o necesidades propias. YaQu adaptado a tu empresa, con nosotros al lado.</p>
            ${hablemos('Plan a tu medida', 'del plan a tu medida')}
          </section>
        </div>
      </div>`}

      ${currentPlan !== 'trial' && (!conSuscripcion || ocultaPro) ? `
        <div class="j3e-cfd7bd7">
          <button id="portal-btn" class="btn-ghost btn-sm">Gestionar suscripción / facturación</button>
        </div>
      ` : ''}
    </div>
  `;
}

async function selectPlan(planId, annual) {
  // A10.1 (regla 25): founding exige leer y aceptar el ALCANCE BETA antes del
  // checkout. El backend además lo bloquea (412) si no hay aceptación vigente.
  if (planId === 'founding') {
    const accepted = await openAlcanceModal();
    if (!accepted) return; // canceló — sin aceptación no hay checkout
  }
  try {
    const res = await apiRequest('/admin/billing/checkout', {
      method: 'POST',
      body: JSON.stringify({ plan: planId, annual: !!annual }),
    });
    if (res.checkoutUrl) window.location.href = res.checkoutUrl;
  } catch (err) {
    const msg = err?.data?.error === 'alcance_not_accepted'
      ? 'Lee y acepta el alcance de la beta para continuar.'
      : 'No se pudo iniciar el pago: ' + err.message;
    showToast(msg, 'error');
  }
}

// A10.1: modal de aceptación del alcance — el texto completo se lee en su
// página (/legal/alcance-beta, iframe); checkbox obligatorio → POST accept.
function openAlcanceModal() {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="j3e-765d57b modal">
        <div class="modal-body">
          <iframe src="/legal/alcance-beta" title="Alcance de la beta"
            class="j3e-36a245b"></iframe>
          <p class="j3e-b37c531">
            También puedes <a href="/legal/alcance-beta" target="_blank" rel="noopener">abrirlo en una pestaña</a>.
          </p>
          <label class="j3e-2ddb7ed">
            <input type="checkbox" id="alc-check" class="j3e-8640d47"/>
            <span>He leído y acepto el alcance de la beta</span>
          </label>
          <button class="j3e-ec4c999 btn-primary" id="alc-continue" disabled>
            Aceptar y continuar al pago
          </button>
        </div>
      </div>`;
    // SCRUM-446: la cabecera sale del constructor compartido.
    overlay.querySelector('.modal').prepend(cabeceraModal({ titulo: "Alcance de la oferta Founding", idCierre: "alc-close" }));
    document.body.appendChild(overlay);

    const done = (val) => { overlay.remove(); resolve(val); };
    overlay.querySelector('#alc-close').addEventListener('click', () => done(false));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) done(false); });

    const check = overlay.querySelector('#alc-check');
    const btn = overlay.querySelector('#alc-continue');
    check.addEventListener('change', () => {
      btn.disabled = !check.checked;
      btn.style.opacity = check.checked ? '1' : '.5';
    });
    btn.addEventListener('click', async () => {
      btn.disabled = true; btn.textContent = 'Registrando…';
      try {
        await apiRequest('/admin/billing/accept-alcance', { method: 'POST' });
        done(true);
      } catch (err) {
        btn.disabled = false; btn.textContent = 'Aceptar y continuar al pago';
        showToast('No se pudo registrar la aceptación: ' + err.message, 'error');
      }
    });
  });
}

async function openPortal() {
  try {
    const res = await apiRequest('/admin/billing/portal', { method: 'POST' });
    if (res.portalUrl) window.location.href = res.portalUrl;
  } catch (err) {
    showToast('No se pudo abrir el portal: ' + err.message, 'error');
  }
}
