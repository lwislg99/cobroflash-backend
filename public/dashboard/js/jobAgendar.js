// public/dashboard/js/jobAgendar.js — SCRUM-823
//
// AGENDAR UN TRABAJO, EN UN SOLO SITIO Y ALCANZABLE DESDE LAS DOS PANTALLAS.
//
// ─────────────────────────────────────────────────────────────────────────────────────────────
// POR QUÉ EXISTE ESTE FICHERO — ES EL DEFECTO DE SCRUM-366, EN ESPEJO
//
// SCRUM-366 sacó `jobNextAction` de dentro de `jobDetailView.js` porque la lista **no podía
// nombrarla aunque quisiera**, y por eso escribió la suya: mismo Trabajo, dos respuestas.
//
// Aquí pasa exactamente lo mismo del revés. `abrirAgendar` y `jobsModal` vivían DENTRO de
// `jobsView.js`, así que el detalle no podía alcanzarlas — y eso, medido, es lo que hacía que
// **esta lista fuera el único sitio del producto donde se agenda un Trabajo**: `scheduledAt`
// aparece **0 veces** en `jobDetailView.js` y no tiene ni una transición de estado.
//
// 🔴 Y NO ES TEÓRICO. Medido en Edge el 8-sep-2026, antes de tocar nada: doblando la escalera
// para que devolviera `kind: 'agendar'`, el detalle **pintaba el botón**, se pulsaba, y se quedaba
// en **«Enviando…» deshabilitado para siempre** — cero escrituras, cero avisos, ninguna modal.
// Un CTA muerto que además afirma que está enviando algo. Es lo que la propia escalera prohíbe en
// su comentario («nunca un CTA muerto»), y habría entrado por la puerta de atrás.
//
// ⚠️ ESTO ES UN TRASLADO, NO UN REDISEÑO — la misma disciplina que SCRUM-366. Las dos funciones se
// mueven VERBATIM desde `jobsView.js`: mismo marcado, mismas clases, mismos textos, mismo
// comportamiento. Cambiar el criterio y moverlo en el mismo PR haría imposible saber cuál de las
// dos cosas rompió qué.
//
// Depende de `showToast` (api.js), así que este script CARGA DESPUÉS de api.js y ANTES de las dos
// vistas que lo usan. Las clases (`jobs-modal*`) ya están en la hoja y no se tocan.

// ── SCRUM-1762bg · EL FOCO DE LOS AVISOS ─────────────────────────────────────────────────────────
// Al abrir, el foco entra en la ventana y no en un botón: el Intro que la abrió, aún apretado, no confirma nada. Tab da la vuelta dentro.
// Al cerrar, vuelve a donde estaba; si la acción repinta la pantalla, al mismo botón ya repintado; y si ya no está, al título de la pantalla.
const PARADAS_DEL_TABULADOR = 'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])';
const sePuedeEnfocar = (n) => Boolean(n && n.isConnected && !n.disabled && n.getClientRects().length > 0);
const enfocar = (n) => { if (n && typeof n.focus === 'function') n.focus({ preventScroll: true }); };
const nadieTieneElFoco = () => !document.activeElement || document.activeElement === document.body;

/** Apunta quién tiene el foco ahora. Devuelve cómo encontrarlo después, aunque la pantalla se haya repintado: el nodo, o `null`. */
function apuntarQuienAbre(boton) {
  // Las opciones del «⋯» desaparecen con su menú: quien queda es el «⋯».
  const quien = document.querySelector('.overflow-trigger[aria-expanded="true"]') || boton || (nadieTieneElFoco() ? null : document.activeElement);
  if (!quien || typeof quien.closest !== 'function') return () => null;
  const fila = quien.closest('[data-trabajo]');
  const zona = fila ? `#view-container [data-trabajo="${fila.getAttribute('data-trabajo')}"]` : '#view-container';
  const rotulo = (n) => n.getAttribute('aria-label') || n.textContent.trim();
  const suRotulo = rotulo(quien);
  const suPantalla = window.location.hash;
  return () => {
    if (sePuedeEnfocar(quien)) return quien;
    if (window.location.hash !== suPantalla) return null;
    const donde = document.querySelector(zona);
    return donde ? Array.from(donde.querySelectorAll('button, a[href]')).find((n) => rotulo(n) === suRotulo && sePuedeEnfocar(n)) || null : null;
  };
}

function enfocarElTitulo() {
  const titulo = document.getElementById('view-title');
  if (!titulo) return;
  titulo.setAttribute('tabindex', '-1');
  enfocar(titulo);
}

/** El Intro con el que se ha cerrado la ventana, aún apretado, no pulsa el botón al que vuelve el foco. Una pulsación nueva sí. */
function tragarIntroApretado(e) {
  if (e.repeat && e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); return; }
  document.removeEventListener('keydown', tragarIntroApretado, true);
}

let dejarDeVigilarElFoco = null; // el de la última ventana cerrada
function devolverElFoco(quienAbrio) {
  const destino = quienAbrio();
  if (destino) enfocar(destino); else enfocarElTitulo();
  document.addEventListener('keydown', tragarIntroApretado, true);

  // Guardar repinta la pantalla después de cerrar, y se lleva el botón. Se mira 10 s, y solo se toca el foco si nadie lo tiene.
  // SCRUM-1762bk · y si la persona lo lleva a otro sitio o se pone a teclear, se deja de mirar: el repintado también se lleva su campo, y lo que
  // seguía escribiendo pulsaba el botón. Perderlo por el repintado no avisa con `focusin`; llevárselo a otro sitio, sí.
  const pantalla = document.getElementById('view-container');
  if (!pantalla || typeof MutationObserver !== 'function') return;
  let alTitulo = 0;
  let puesto = destino; // dónde lo ha dejado esta función, si no es el título
  const vigia = new MutationObserver(() => {
    const enElTitulo = document.activeElement && document.activeElement.id === 'view-title';
    if (!nadieTieneElFoco() && !enElTitulo) return;
    const otraVez = quienAbrio();
    clearTimeout(alTitulo);
    if (otraVez) { puesto = otraVez; enfocar(otraVez); }
    else if (!enElTitulo) alTitulo = setTimeout(() => { if (nadieTieneElFoco()) enfocarElTitulo(); }, 400);
  });
  const seLoLleva = (e) => { if (e.target !== puesto && e.target.id !== 'view-title') parar(); };
  const teclea = (e) => { if (e.key && e.key.length === 1 && !e.repeat) parar(); };
  const parar = () => {
    vigia.disconnect();
    clearTimeout(alTitulo);
    clearTimeout(fin);
    document.removeEventListener('pointerdown', parar, true);
    window.removeEventListener('focusin', seLoLleva, true);
    window.removeEventListener('keydown', teclea, true);
    dejarDeVigilarElFoco = null;
  };
  const fin = setTimeout(parar, 10000);
  vigia.observe(pantalla, { childList: true, subtree: true });
  document.addEventListener('pointerdown', parar, true);
  window.addEventListener('focusin', seLoLleva, true);
  window.addEventListener('keydown', teclea, true);
  dejarDeVigilarElFoco = parar;
}

/**
 * El modal de la casa. No estrena componente: `.modal-overlay` + `.modal` son los que ya usan el
 * resto de pantallas, y el `Escape`/clic fuera se comportan igual que allí.
 *
 * Se mueve aquí porque `abrirAgendarTrabajo` lo necesita; `jobsView.js` lo sigue usando por el
 * global, que es como se comparte todo en un panel sin bundler (regla 4).
 */
function jobsModal(titulo, cuerpo, acciones, boton) {
  if (dejarDeVigilarElFoco) dejarDeVigilarElFoco();
  const quienAbrio = apuntarQuienAbre(boton); // `boton`: solo si quien llama lo apaga mientras pregunta al servidor, y así pierde el foco
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const panel = document.createElement('div');
  panel.className = 'modal jobs-modal';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', titulo);
  panel.setAttribute('tabindex', '-1');

  const h = document.createElement('div');
  h.className = 'jobs-modal-titulo';
  h.textContent = titulo;
  panel.appendChild(h);
  panel.appendChild(cuerpo);

  const pie = document.createElement('div');
  pie.className = 'jobs-modal-pie';
  let cerrada = false;
  const cerrar = () => {
    document.removeEventListener('keydown', onKey, true);
    overlay.remove();
    if (!cerrada) devolverElFoco(quienAbrio);
    cerrada = true;
  };
  function onKey(e) {
    if (e.key === 'Escape') cerrar();
    // Un botón de la ventana se pulsa una vez, por mucho que se tenga apretado el Intro.
    else if (e.key === 'Enter' && e.repeat && e.target && e.target.tagName === 'BUTTON') e.preventDefault();
    // Si el foco se ha quedado fuera (al desactivarse el botón que lo tenía), el Tab sigue desde la ventana.
    else if (e.key === 'Tab' && !overlay.contains(document.activeElement)) enfocar(panel);
  }
  const cancelar = document.createElement('button');
  cancelar.className = 'btn-secondary btn-sm';
  cancelar.textContent = 'Cancelar';
  cancelar.setAttribute('data-cierra-ventana', ''); // SCRUM-1762bm · «Atrás» la cierra por aquí
  cancelar.addEventListener('click', cerrar);
  pie.appendChild(cancelar);
  acciones(pie, cerrar);
  panel.appendChild(pie);

  // Un tope a cada lado: al llegar a él, el Tab da la vuelta. Entre los dos manda el navegador (día, mes y hora de una fecha; círculos).
  const tope = (alLlegar) => {
    const n = document.createElement('span');
    n.setAttribute('tabindex', '0');
    n.addEventListener('focus', alLlegar);
    return n;
  };
  const paradas = () => Array.from(panel.querySelectorAll(PARADAS_DEL_TABULADOR)).filter(sePuedeEnfocar);
  overlay.appendChild(tope(() => enfocar(paradas().pop())));
  overlay.appendChild(panel);
  overlay.appendChild(tope(() => enfocar(paradas()[0])));
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) cerrar();
    // SCRUM-1762bp · si este clic la ha cerrado, el segundo de un doble clic no pulsa lo que queda debajo.
    if (cerrada && e.detail > 0 && typeof tragarClicRepetido === 'function') tragarClicRepetido(e)();
  });
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(overlay);
  enfocar(panel);
  return cerrar;
}

/**
 * Agendar. El `datetime-local` sale de la fila y entra aquí: dentro de la fila era lo que la
 * hacía gigante, y quitarlo sin más habría borrado la única forma de agendar que hay en todo el
 * producto.
 *
 * `patch(cuerpo, mensaje)` lo pone QUIEN LLAMA: la lista y el detalle refrescan cosas distintas
 * después de guardar, y ésa es la única diferencia legítima entre las dos. Lo que se decide aquí
 * —qué campos se escriben y con qué texto se confirma— es lo mismo para las dos.
 *
 * Los dos rótulos («Agendar» / «Reagendar») son los que ya estaban en pantalla en el «⋯» desde
 * SCRUM-727b: este ticket no estrena ni uno (regla 30).
 */
/**
 * SCRUM-1704 · la fecha que «Agendar» PROPONE cuando el trabajo aún no tiene ninguna: el SIGUIENTE
 * DÍA LABORABLE a las 9:00, en la hora local del navegador (decisión del orquestador, SCRUM-1704
 * c.21502). Laborable = de lunes a viernes; los festivos no se conocen aquí y no se adivinan.
 * «Siguiente» = a partir de mañana: un viernes, un sábado o un domingo proponen el lunes.
 *
 * Devuelve el valor de un `datetime-local` («AAAA-MM-DDTHH:MM») armado con los campos LOCALES de
 * la fecha, así que no pasa por UTC y cae en la misma hora local que pinta el reagendar.
 * Proponer no es guardar: sólo rellena el campo, y nada se escribe hasta pulsar «Agendar».
 */
function propuestaDeAgenda(ahora) {
  const d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1, 9, 0, 0, 0);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  const dos = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T09:00`;
}

// ── SCRUM-1762bo · QUIÉN VA, EN LA MISMA VENTANA ─────────────────────────────────────────────────
// La lista y la ficha ya leen el equipo al pintarse y lo dejan aquí: así la ventana lo trae puesto. Si aún no ha llegado, se pide al abrir.
let equipoParaAgendar = null;
function recordarEquipoParaAgendar(miembros) {
  if (Array.isArray(miembros) && miembros.length) equipoParaAgendar = miembros;
}

/**
 * El bloque «Técnicos» de «Agendar». Devuelve `{ elemento, cuerpo() }`, o `null` si solo está el dueño; `cuerpo()` es lo que se añade a la petición: NADA si no se ha
 * cambiado a nadie, para no pisar una asignación hecha mientras tanto. Mientras el equipo llega se reserva su sitio: la fecha y los botones no se mueven.
 */
function tecnicosAlAgendar(j) {
  const elemento = document.createElement('div');
  elemento.className = 'jobs-agendar-tecnicos';
  const asignados = (Array.isArray(j.asignados) ? j.asignados : []).filter((a) => a && a.id != null);
  let selector = null;
  let alAbrir = '';
  const marcados = () => selector.idsMarcados().join();
  const pintar = (equipo) => {
    const asignables = tecnicosAsignables(equipo); // sin equipo leído, lanza: no es «no hay nadie»
    // Delante, los que ya van y en su orden: con veinte se ven sin desplazar, y el primero sigue siendo el primero al guardar.
    const yaVan = asignados.map((a) => asignables.find((m) => m.id === a.id) || a);
    const resto = asignables.filter((m) => m.status !== 'suspended' && !asignados.some((a) => a.id === m.id));
    elemento.replaceChildren();
    if (!yaVan.length && !resto.length) return; // solo está el dueño: no hay a quién elegir
    const rotulo = document.createElement('div');
    rotulo.className = 'jobs-modal-label';
    rotulo.id = 'jobs-agendar-tecnicos';
    rotulo.textContent = 'Técnicos';
    elemento.setAttribute('role', 'group');
    elemento.setAttribute('aria-labelledby', rotulo.id);
    selector = construirSelectorAsignados(document, { miembros: yaVan.concat(resto), asignados, puedeEditar: true, sinTitulo: true });
    alAbrir = marcados();
    elemento.appendChild(rotulo);
    elemento.appendChild(selector.elemento);
  };

  if (equipoParaAgendar) {
    pintar(equipoParaAgendar);
    if (!selector) return null;
  } else {
    elemento.classList.add('jobs-agendar-tecnicos--espera');
    const nota = document.createElement('div');
    nota.className = 'jobs-modal-nota';
    nota.setAttribute('role', 'status');
    nota.textContent = 'Cargando…';
    elemento.appendChild(nota);
    apiRequest('/admin/team').then((equipo) => { pintar(equipo); recordarEquipoParaAgendar(equipo); })
      .catch(() => { nota.textContent = 'No se pudo cargar el equipo'; });
  }
  return { elemento, cuerpo: () => (selector && marcados() !== alAbrir ? cuerpoDeAsignacion(selector.idsMarcados()) : {}) };
}

function abrirAgendarTrabajo(j, patch) {
  const cuerpo = document.createElement('div');
  cuerpo.className = 'jobs-modal-cuerpo';
  const dt = document.createElement('input');
  dt.type = 'datetime-local';
  dt.className = 'input';
  dt.id = 'jobs-agendar-fecha';
  if (j.scheduledAt) {
    // Al reagendar manda la fecha guardada, como hasta ahora.
    const d = new Date(j.scheduledAt);
    dt.value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  } else {
    dt.value = propuestaDeAgenda(new Date());
  }
  const lab = document.createElement('label');
  lab.className = 'jobs-modal-label';
  lab.setAttribute('for', dt.id);
  lab.textContent = 'Fecha y hora';
  cuerpo.appendChild(lab);
  cuerpo.appendChild(dt);
  // SCRUM-1762bo · repartir es del jefe: el operario ni ve el bloque ni pide el equipo (le daría 403).
  const tecnicos = window.appUserRole === 'admin' ? tecnicosAlAgendar(j) : null;
  if (tecnicos) cuerpo.appendChild(tecnicos.elemento);

  jobsModal(j.status === 'agendado' ? 'Reagendar' : 'Agendar', cuerpo, (pie, cerrar) => {
    const okAgendar = document.createElement('button');
    okAgendar.className = 'btn-primary btn-sm';
    okAgendar.textContent = j.status === 'agendado' ? 'Reagendar' : 'Agendar';
    okAgendar.addEventListener('click', () => {
      if (!dt.value) { showToast('Elige fecha y hora primero.', 'warn'); return; }
      cerrar();
      patch({ status: 'agendado', scheduledAt: new Date(dt.value).toISOString(), ...(tecnicos ? tecnicos.cuerpo() : {}) }, '📅 Trabajo agendado');
    });
    pie.appendChild(okAgendar);
  });
  setTimeout(() => dt.focus(), 0);
}

// Sin módulos (regla 4: vanilla, sin bundler): se cuelgan del global para que las DOS vistas las
// alcancen. Es exactamente lo que faltaba — las funciones eran correctas y no eran NOMBRABLES
// desde fuera de `jobsView.js`.
if (typeof window !== 'undefined') {
  window.jobsModal = jobsModal;
  window.abrirAgendarTrabajo = abrirAgendarTrabajo;
  window.propuestaDeAgenda = propuestaDeAgenda;
  window.recordarEquipoParaAgendar = recordarEquipoParaAgendar;
}
