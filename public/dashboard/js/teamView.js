// public/dashboard/js/teamView.js
//
// SCRUM-136: HUB único de Equipo. Antes el equipo vivía en TRES sitios que listaban el mismo
// roster de tres formas distintas: esta pantalla (alta/roles), "Operarios" (dinero por
// operario) y el panel del Inicio (presupuestos del mes). El pro no sabía dónde iba cada
// cosa. Ahora la lista lleva el resumen dentro y "Operarios" desaparece como apartado.
//
// El resumen llega YA resuelto en `m.resumen` (GET /admin/team, una sola petición).
//
// ⚠️ DOS VENTANAS DISTINTAS, escritas al lado del número a propósito: los presupuestos son
// del MES en curso (se atribuyen por quien los creó) y los trabajos son del HISTÓRICO
// completo (por quien los originó). Son preguntas distintas y así lo agregan los servicios
// que ya existían; presentarlas bajo una etiqueta común diría algo falso.

// A20.3: el schema guarda 'tecnico', pero al pro se le dice "Operario" en TODA la app.
// Antes homeView escribía "Técnico" y estas dos pantallas "Operario", para el mismo valor.
function teamRoleLabel(member) {
  if (member.isOwner) return 'Propietario';
  return member.role === 'admin' ? 'Admin' : 'Operario';
}

function teamRoleClass(member) {
  if (member.isOwner) return 'status-pill-accepted';
  return member.role === 'admin' ? 'status-pill-accepted' : 'status-pill-pending';
}

async function renderTeamView(container) {
  container.innerHTML = '';

  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:20px;max-width:860px';
  container.appendChild(wrap);

  // Header card con botón Invitar
  const header = document.createElement('div');
  header.className = 'customers-card equipo-cabecera';
  header.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap';
  header.innerHTML = `
    <div>
      <h2 class="j3e-96e52bd">Equipo</h2>
      <p class="j3e-cfca14c">Quién trabaja contigo y qué lleva cada uno. Los operarios pueden crear presupuestos y registrar gastos, pero no tocan la configuración.</p>
    </div>
    <button class="btn-primary btn-sm" id="btn-invite-member">+ Añadir miembro</button>
  `;
  wrap.appendChild(header);

  // Alert
  const alertBox = document.createElement('div');
  alertBox.className = 'alert';
  alertBox.style.display = 'none';
  wrap.appendChild(alertBox);

  function setAlert(type, msg) {
    alertBox.textContent = msg || '';
    alertBox.className = 'alert';
    if (type === 'success') alertBox.classList.add('success');
    if (type === 'error')   alertBox.classList.add('error');
    alertBox.style.display = (type || msg) ? 'block' : 'none';
  }

  // SCRUM-136: lista de CARDS, no tabla. Cada miembro trae ahora su resumen (5 cifras), y
  // eso en una tabla obliga a 9 columnas que en móvil se apilan en una torre ilegible. La
  // card es el patrón que ya usa la vista que absorbemos (operariosView) y el resto de listas
  // con dinero de la casa (AB3).
  const listWrap = document.createElement('div');
  listWrap.style.cssText = 'display:flex;flex-direction:column;gap:12px';
  wrap.appendChild(listWrap);

  async function loadMembers() {
    uiSkeletonCards(listWrap, 3);

    let members;
    try {
      members = await apiRequest('/admin/team');
    } catch {
      uiErrorState(listWrap, 'No pudimos cargar el equipo.', loadMembers);
      return;
    }

    listWrap.innerHTML = '';

    // El propietario SIEMPRE viene (se sintetiza en backend), así que "sin equipo" es
    // "sólo estoy yo", no una lista vacía: por eso el estado vacío mira si hay ALGUIEN MÁS.
    if (members.filter((m) => !m.isOwner).length === 0) {
      const vacio = document.createElement('div');
      vacio.className = 'customers-card';
      vacio.innerHTML = `<div class="empty-state"><div class="empty-state-icon">👷</div>
        <div class="empty-state-title">Trabaja en equipo</div>
        <div class="empty-state-desc">Invita a tus operarios: podrán crear presupuestos desde la obra y registrar gastos del trabajo, y tú apruebas los que pasen de tu umbral.</div>
      </div>`;
      listWrap.appendChild(vacio);
      return;
    }

    members.forEach((m) => {
      const tr = document.createElement('div');
      tr.className = 'customers-card';
      tr.style.cssText = 'display:flex;flex-direction:column;gap:10px';

      const roleLabel  = teamRoleLabel(m);
      const roleClass  = teamRoleClass(m);
      const statusLabel = { active: 'Activo', invited: 'Invitado', suspended: 'Suspendido' }[m.status] || m.status;
      const statusClass = { active: 'status-pill-accepted', invited: 'status-pill-pending', suspended: 'status-pill-rejected' }[m.status] || '';
      const r = m.resumen || { presupuestosEnviados: 0, presupuestosAceptados: 0, trabajosAbiertos: 0, trabajosTotales: 0, pendiente: 0 };
      const cur = (window.appLocale && window.appLocale.currency) || 'EUR';

      tr.innerHTML = `
        <div class="j3e-cbd0db6">
          <div class="j3e-59eddc6">
            <div class="j3e-a18b13b">${esc(m.name)}</div>
            <div class="j3e-7e7db4c">${esc(m.email)}</div>
            <div class="j3e-fe7b497">
              <span class="status-pill ${roleClass}">${roleLabel}</span>
              ${m.isOwner ? '' : ` <span class="status-pill ${statusClass}">${statusLabel}</span>`}
            </div>
          </div>
          <div class="j3e-eaf29aa">
            <div class="j3e-7fc448e">Pendiente de cobrar</div>
            <div class="j3e-4cd37f7">${fmtMoneyEs(r.pendiente, cur)}</div>
          </div>
        </div>
        <div class="j3e-dda368b">
          <span>Presupuestos <b class="j3e-8f90438">${r.presupuestosEnviados}</b> <span class="j3e-eb43d1f">este mes</span>${r.presupuestosEnviados > 0 ? ` · ${r.presupuestosAceptados} aceptados` : ''}</span>
          <span>Trabajos abiertos <b class="j3e-8f90438">${r.trabajosAbiertos}</b> <span class="j3e-eb43d1f">de ${r.trabajosTotales} en total</span></span>
        </div>
        <div class="cell-actions"></div>
      `;

      // SCRUM-148: la card entera abre el detalle del miembro. Botón propio y no un
      // onclick en la card: las acciones (Editar/Suspender) viven dentro, y una card
      // clicable con botones dentro obliga a stopPropagation en cada uno — un olvido ahí
      // significa "pulsé Suspender y se me abrió otra pantalla".
      const verBtn = document.createElement('button');
      verBtn.className = 'btn-ghost btn-sm';
      verBtn.textContent = 'Ver su trabajo →';
      verBtn.addEventListener('click', () => renderTeamMemberDetail(container, m));
      tr.querySelector('.cell-actions').appendChild(verBtn);

      const actionsCell = tr.querySelector('.cell-actions');

      if (!m.isOwner) {
        const actionsDiv = document.createElement('div');
        actionsDiv.style.cssText = 'display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap';

        if (m.status !== 'suspended') {
          // Botón editar
          const btnEdit = document.createElement('button');
          btnEdit.className = 'btn-ghost btn-sm';
          btnEdit.textContent = 'Editar';
          btnEdit.onclick = () => showEditModal(m, loadMembers, setAlert);
          actionsDiv.appendChild(btnEdit);

          // Reenviar invitación si está en invited
          if (m.status === 'invited') {
            const btnResend = document.createElement('button');
            btnResend.className = 'btn-secondary btn-sm';
            btnResend.textContent = 'Reenviar';
            btnResend.onclick = async () => {
              btnResend.disabled = true;
              try {
                // SCRUM-131: mirar `sent`, NO `ok`. El backend responde 200 aunque el email no
                // salga (la invitación se regenera y vive 7 días), así que un `await` sin error
                // NO significa "entregada" — decirlo era justo la mentira que cierra este ticket.
                const r = await apiRequest(`/admin/team/${m.id}/resend`, { method: 'POST' });
                if (r && r.sent === false) {
                  setAlert('error', r.message || 'No se pudo enviar el email. Puedes reintentarlo.');
                } else {
                  setAlert('success', `Invitación reenviada a ${m.email}`);
                }
              } catch {
                setAlert('error', 'Error al reenviar la invitación.');
              }
              btnResend.disabled = false;
            };
            actionsDiv.appendChild(btnResend);
          }

          // Suspender
          const btnSuspend = document.createElement('button');
          btnSuspend.className = 'btn-danger btn-sm';
          btnSuspend.textContent = 'Suspender';
          btnSuspend.onclick = async () => {
            if (!confirm(`¿Suspender el acceso de ${m.name}? Podrás reactivarlo invitándole de nuevo.`)) return;
            btnSuspend.disabled = true;
            try {
              await apiRequest(`/admin/team/${m.id}`, { method: 'DELETE' });
              setAlert('success', `${m.name} ha sido suspendido.`);
              await loadMembers();
            } catch {
              setAlert('error', 'Error al suspender el miembro.');
              btnSuspend.disabled = false;
            }
          };
          actionsDiv.appendChild(btnSuspend);
        } else {
          // Reactivar (re-invitar)
          const btnReactivate = document.createElement('button');
          btnReactivate.className = 'btn-secondary btn-sm';
          btnReactivate.textContent = 'Reactivar';
          btnReactivate.onclick = () => showInviteModal(loadMembers, setAlert, m);
          actionsDiv.appendChild(btnReactivate);
        }

        actionsCell.appendChild(actionsDiv);
      }

      listWrap.appendChild(tr);
    });
  }

  await loadMembers();

  document.getElementById('btn-invite-member').onclick = () => abrirAltaSiCabe(loadMembers, setAlert);
}

// SCRUM-1678 (S1; cruce J3 declarado en docs/equipo/dos-equipos.md §3.4) · EL LÍMITE, ANTES DEL
// FORMULARIO. Antes el admin rellenaba nombre y correo y sólo al enviar le salía «Tu plan incluye 1
// usuario». Ahora el clic pregunta al servidor cuántas plazas quedan y, si no queda ninguna, enseña
// SU mensaje —el mismo literal del 409 `user_limit`, cero textos nuevos— sin abrir el formulario.
// Si la consulta falla, se abre como antes: el 409 del POST sigue siendo la red.
async function abrirAltaSiCabe(onSuccess, setAlert) {
  let plazas = null;
  try {
    plazas = await apiRequest('/admin/team/plazas');
  } catch {
    plazas = null;
  }
  if (plazas && plazas.lleno === true && typeof plazas.mensaje === 'string' && plazas.mensaje.trim()) {
    setAlert('error', plazas.mensaje);
    return;
  }
  showInviteModal(onSuccess, setAlert);
}

function showInviteModal(onSuccess, setAlert, prefill = null) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="j3e-0fd8744 modal">
      <div class="modal-body">
        <div class="j3e-6b99de8 alert error" id="invite-alert"></div>
        <form id="invite-form" class="j3e-c7da915">
          <div class="field">
            <label>Nombre</label>
            <input name="name" type="text" required placeholder="Ej. María García" value="${prefill ? esc(prefill.name) : ''}"/>
          </div>
          <div class="field">
            <label>Email</label>
            <input name="email" type="email" required placeholder="correo@empresa.com" value="${prefill ? esc(prefill.email) : ''}" ${prefill ? 'readonly' : ''}/>
          </div>
          <div class="field">
            <label>Rol</label>
            <select name="role">
              <option value="tecnico" ${!prefill || prefill.role === 'tecnico' ? 'selected' : ''}>Operario — puede crear presupuestos</option>
              <option value="admin" ${prefill && prefill.role === 'admin' ? 'selected' : ''}>Admin — acceso completo</option>
            </select>
          </div>
          <button type="submit" class="btn-primary" id="btn-submit-invite">Enviar invitación</button>
        </form>
      </div>
    </div>
  `;
  // SCRUM-446: la cabecera sale del constructor compartido.
  overlay.querySelector('.modal').prepend(cabeceraModal({ titulo: `${prefill ? 'Reactivar miembro' : 'Invitar miembro'}`, idCierre: "modal-close-invite" }));
  document.body.appendChild(overlay);

  overlay.querySelector('#modal-close-invite').onclick = () => overlay.remove();
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

  overlay.querySelector('#invite-form').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const btn = overlay.querySelector('#btn-submit-invite');
    const alertEl = overlay.querySelector('#invite-alert');

    const name  = form.name.value.trim();
    const email = form.email.value.trim().toLowerCase();
    const role  = form.role.value;

    btn.disabled = true;
    btn.textContent = 'Enviando…';

    try {
      // SCRUM-131: el alta puede ir bien y el email NO salir. El miembro queda creado y su
      // invitación es válida 7 días, así que no es un error del alta — pero decir "invitación
      // enviada" cuando no salió deja al admin esperando a alguien que nunca recibió nada.
      const creado = await apiRequest('/admin/team', {
        method: 'POST',
        body: JSON.stringify({ name, email, role }),
      });
      overlay.remove();
      if (creado && creado.sent === false) {
        setAlert('error', `${name} está añadido, pero no se pudo enviar el email a ${email}. Usa "Reenviar" para intentarlo de nuevo.`);
      } else {
        setAlert('success', `Invitación enviada a ${email}`);
      }
      await onSuccess();
    } catch (err) {
      // A10.3 (W3): al tope de usuarios, mensaje digno con la oferta Equipo
      const msg = err?.data?.error === 'user_limit'
        ? mensajeParaPersona(err, 'Has llegado al límite de usuarios de tu plan.') // SCRUM-1233
        : err?.data?.error === 'email_is_owner'
        ? 'Ese email es el del propietario de la cuenta.'
        : 'Error al enviar la invitación.';
      alertEl.textContent = msg;
      alertEl.classList.add('alert', 'error'); // J3: SCRUM-1756h · className borraría la clase j3e- de su estilo
      alertEl.style.display = 'block';
      btn.disabled = false;
      btn.textContent = 'Enviar invitación';
    }
  };
}

function showEditModal(member, onSuccess, setAlert) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="j3e-b4a851b modal">
      <div class="modal-body">
        <form id="edit-form" class="j3e-c7da915">
          <div class="field">
            <label>Nombre</label>
            <input name="name" type="text" required value="${esc(member.name)}"/>
          </div>
          <div class="field">
            <label>Rol</label>
            <select name="role">
              <option value="tecnico" ${member.role === 'tecnico' ? 'selected' : ''}>Operario</option>
              <option value="admin"   ${member.role === 'admin'   ? 'selected' : ''}>Admin</option>
            </select>
          </div>
          <button type="submit" class="btn-primary" id="btn-submit-edit">Guardar cambios</button>
        </form>
      </div>
    </div>
  `;
  // SCRUM-446: la cabecera sale del constructor compartido.
  overlay.querySelector('.modal').prepend(cabeceraModal({ titulo: "Editar miembro", idCierre: "modal-close-edit" }));
  document.body.appendChild(overlay);

  overlay.querySelector('#modal-close-edit').onclick = () => overlay.remove();
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

  overlay.querySelector('#edit-form').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const btn = overlay.querySelector('#btn-submit-edit');
    btn.disabled = true;

    try {
      await apiRequest(`/admin/team/${member.id}`, {
        method: 'PUT',
        body: JSON.stringify({ name: form.name.value.trim(), role: form.role.value }),
      });
      overlay.remove();
      setAlert('success', 'Miembro actualizado.');
      await onSuccess();
    } catch {
      setAlert('error', 'Error al actualizar.');
      btn.disabled = false;
    }
  };
}

// SCRUM-820 (encima de d03b1950) · LA COPIA QUE VIVÍA AQUÍ SE HA IDO A `quoteStatusMeta` (api.js).
//
// Era la quinta copia del diccionario, y d03b1950 la dejó censada y vigilada en vez de cerrarla —
// decisión razonable entonces, porque el ticket hablaba de la lista. Se cierra ahora porque **este
// mapa era el que tenía los literales buenos**: «Caducado» en masculino (los demás dicen
// «Caducada», que es la forma de la FACTURA) y «Pendiente de aprobación» sin abreviar. Al llevarlos
// a la pieza, esta copia deja de ser la referencia y pasa a ser lo que era: una copia.
//
// Sus dos estados propios —`paid` y `pending`, derivados del cobro— viajaron con ella, y NO era
// opcional: sin eso, esta misma línea habría pasado a pintar «—» donde hoy dice «Pagado».
//
// El comentario original decía «mismas etiquetas de estado que el filtro de Presupuestos»: hoy es
// verdad de veras, porque las dos leen del mismo sitio en vez de parecerse.
function quoteStatusLabel(status) {
  return quoteStatusMeta(status).label;
}

// ── SCRUM-148: detalle de UN miembro ─────────────────────────────────────────
// Qué lleva ese miembro: sus presupuestos y sus trabajos. No duplica las pantallas de
// Presupuestos y Trabajos — las MISMAS rutas con un filtro por autor (?teamMemberId /
// ?operarioId), así que lo que se ve aquí y lo que se ve allí no puede divergir.
//
// ⚠️ Las dos atribuciones siguen siendo distintas (y así se rotula): un presupuesto es de
// quien lo CREÓ (Quote.teamMemberId) y un trabajo de quien lo ORIGINÓ (Job.operarioId,
// congelado en el accept, SCRUM-52). No se homogeneizan.
//
// El propietario no tiene id de miembro: viaja como 'owner' porque su autoría se guarda
// como null y un id vacío no puede significar "el dueño" por descuido (ver el backend).
async function renderTeamMemberDetail(container, member) {
  const clave = member.isOwner ? 'owner' : String(member.id);
  const cur = (window.appLocale && window.appLocale.currency) || 'EUR';

  container.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:20px;max-width:860px';
  container.appendChild(wrap);

  const head = document.createElement('div');
  head.className = 'customers-card';
  head.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap';
  head.innerHTML = `
    <div>
      <h2 class="j3e-96e52bd">${esc(member.name)}</h2>
      <div><span class="status-pill ${teamRoleClass(member)}">${teamRoleLabel(member)}</span></div>
    </div>
  `;
  const volver = document.createElement('button');
  volver.className = 'btn-secondary btn-sm';
  volver.textContent = '← Volver a Equipo';
  volver.addEventListener('click', () => renderTeamView(container));
  head.appendChild(volver);
  wrap.appendChild(head);

  const bloques = document.createElement('div');
  bloques.style.cssText = 'display:flex;flex-direction:column;gap:20px';
  wrap.appendChild(bloques);

  const seccion = (titulo, nota) => {
    const s = document.createElement('div');
    s.innerHTML = `<div class="j3e-b927614">${esc(titulo)}</div>
      <div class="j3e-eec70bf">${esc(nota)}</div>`;
    const cuerpo = document.createElement('div');
    s.appendChild(cuerpo);
    bloques.appendChild(s);
    return cuerpo;
  };

  const cuerpoTrabajos = seccion('Trabajos', 'De los que originó. Histórico completo.');
  const cuerpoPresupuestos = seccion('Presupuestos', 'De los que creó. Los 100 más recientes.');
  uiSkeletonCards(cuerpoTrabajos, 2);
  uiSkeletonCards(cuerpoPresupuestos, 2);

  const vacio = (texto) => `<div class="j3e-809faf4 customers-card">${esc(texto)}</div>`;

  // Las dos listas se piden a la vez pero se pintan por separado: si una falla, la otra
  // se ve igual — un fallo en presupuestos no puede dejar la pantalla en blanco.
  // SCRUM-2127b · el número de la fila (`teamOverview.service.ts`) cuenta TODOS los suyos, archivados incluidos,
  // y el rótulo de aquí dice «Histórico completo»: la lista pide las dos mitades. Si falla cualquiera, se dice
  // el fallo: media lista contradiría al número. Y sin tope de 50, que ya las hacía contar distinto.
  const deEseMiembro = `operarioId=${encodeURIComponent(clave)}`;
  Promise.all([
    apiRequest(`/admin/jobs?${deEseMiembro}`),
    apiRequest(`/admin/jobs?archivados=1&${deEseMiembro}`),
  ])
    .then(([jobs, archivados]) => {
      const lista = (Array.isArray(jobs) ? jobs : [])
        .concat((Array.isArray(archivados) ? archivados : []).filter((j) => j && j.archivedAt));
      if (!lista.length) { cuerpoTrabajos.innerHTML = vacio('Sin trabajos a su nombre.'); return; }
      cuerpoTrabajos.innerHTML = '';
      lista.forEach((j) => {
        const card = document.createElement('div');
        card.className = 'customers-card';
        card.style.cssText = 'display:flex;justify-content:space-between;gap:12px;align-items:center;cursor:pointer;margin-bottom:8px';
        card.innerHTML = `
          <div class="j3e-3922d32">
            <div class="j3e-22c45d3">${esc(j.titulo || 'Trabajo')}</div>
            <div class="j3e-fc85ba5">${esc(j.customer?.name || '')} · <span class="status-pill ${cobroPillClass(j.estadoCobro)}">${esc(j.estadoCobro || '')}</span></div>
          </div>
          <div class="j3e-f38982b">${fmtMoneyEs(j.totalAceptado || 0, cur)}</div>
        `;
        const abrirTrabajo = () => { if (window.renderAppView) window.renderAppView('jobs-detail', { jobId: j.id }); };
        card.addEventListener('click', abrirTrabajo);
        // SCRUM-1639c · con teclado, como Gastos (#3009): la tarjeta no contiene controles, así que ella
        // es el botón; su nombre accesible es su propio texto (sin aria-label: sería texto nuevo).
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrirTrabajo(); }
        });
        cuerpoTrabajos.appendChild(card);
      });
    })
    .catch(() => { cuerpoTrabajos.innerHTML = vacio('No pudimos cargar sus trabajos.'); });

  apiRequest(`/admin/quotes?teamMemberId=${encodeURIComponent(clave)}`)
    .then((quotes) => {
      const lista = Array.isArray(quotes) ? quotes : [];
      if (!lista.length) { cuerpoPresupuestos.innerHTML = vacio('Sin presupuestos a su nombre.'); return; }
      cuerpoPresupuestos.innerHTML = '';
      lista.slice(0, 50).forEach((q) => {
        const card = document.createElement('div');
        card.className = 'customers-card';
        card.style.cssText = 'display:flex;justify-content:space-between;gap:12px;align-items:center;cursor:pointer;margin-bottom:8px';
        // OJO a los nombres: `listQuotesAdmin` NO devuelve `total` ni `quoteNumber` — los
        // renombra a `totalAmount` y `number`. Leer `q.total` daba 0,00 € en pantalla con el
        // importe correcto en la BD, y ningún test de backend lo habría visto: solo salió en
        // el click-through.
        card.innerHTML = `
          <div class="j3e-3922d32">
            <div class="j3e-22c45d3">${esc(q.customerName || 'Cliente')}</div>
            <div class="j3e-fc85ba5">#${esc(String(q.number ?? q.id))} · ${esc(quoteStatusLabel(q.status))}</div>
          </div>
          <div class="j3e-f38982b">${fmtMoneyEs(q.totalAmount || 0, q.currency || cur)}</div>
        `;
        const abrirPresupuesto = () => { if (window.renderAppView) window.renderAppView('quotes-detail', { quoteId: q.id }); };
        card.addEventListener('click', abrirPresupuesto);
        // SCRUM-1639c · igual que la tarjeta del trabajo, de arriba.
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrirPresupuesto(); }
        });
        cuerpoPresupuestos.appendChild(card);
      });
    })
    .catch(() => { cuerpoPresupuestos.innerHTML = vacio('No pudimos cargar sus presupuestos.'); });
}

function esc(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
