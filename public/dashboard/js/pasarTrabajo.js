// public/dashboard/js/pasarTrabajo.js — SCRUM-2008 · Versión 1.11 (piloto) · S4
//
// EL TÉCNICO ASIGNADO PASA EL TRABAJO A UN COMPAÑERO. Petición del PILOTO-1. La regla vive en el servidor
// (`src/modules/jobs/domain/pasarTrabajo.ts`, `POST /admin/jobs/:id/pasar`); aquí solo se decide si se PINTA
// la opción, y con la MISMA pregunta en la lista y en la ficha (canon de S4: una decisión de producto no vive
// en una vista).
//
// La opción NO se pinta (SCRUM-2008 c.23685) si el dueño apagó el interruptor, si el trabajo está terminado o
// cerrado, si quien mira no es un técnico asignado, o si no hay ningún compañero a quien pasarlo. Lo que no se
// puede explicar con un texto firmado, se quita. Si aun así llega un «no» del servidor, sale el genérico de la
// casa («No se pudo guardar»), salvo el fichaje en marcha, que tiene el suyo (T9).
//
// Ningún aviso nuevo: el compañero lo ve en su lista y en su Inicio porque ya es suyo (J6, regla 28).
//
// Las dos llamadas a la API las pone QUIEN LLAMA (la lista y la ficha), como `jobAgendar.js` recibe su
// `patch`: este módulo decide y pinta la hoja; quien habla con `/admin/jobs/` es la pantalla, que es la que
// además consulta la escalera (SCRUM-366).
//
// Ficha en `docs/microcopy/2026-12-10-SCRUM-2008-pasar-trabajo.md`.
const TEXTOS_PASAR_TRABAJO = Object.freeze({
  opcion: 'Pasar a otro técnico', // APROBADO por el fundador el 10-dic-2026 (SCRUM-2008 comentario 23359)
  titulo: '¿A quién se lo pasas?', // APROBADO por el fundador el 10-dic-2026 (SCRUM-2008 comentario 23359)
  pasar: 'Pasar', // APROBADO por el fundador el 10-dic-2026 (SCRUM-2008 comentario 23359)
  nota: 'Dejarás de verlo en tu lista. El parte que hayas empezado se queda en el trabajo.', // APROBADO por el fundador el 10-dic-2026 (SCRUM-2008 comentario 23359)
  fichaje: 'Para primero tu fichaje y luego pásalo.', // APROBADO por el fundador el 10-dic-2026 (SCRUM-2008 comentario 23359)
});

/** Los estados en los que se ofrece. Es la lista del servidor (`ESTADOS_QUE_SE_PUEDEN_PASAR`). */
const ESTADOS_QUE_SE_PUEDEN_PASAR = Object.freeze(['pendiente_agendar', 'agendado', 'en_curso']);

let companerosParaPasar = null; // la promesa, UNA por carga de página

/**
 * Los compañeros a quien se le puede pasar, una sola vez. Solo la pide el técnico con el interruptor
 * encendido: al dueño no le hace falta, y con el interruptor apagado no hay nada que ofrecer. Si falla, `[]`:
 * la opción no se pinta, que es el lado seguro.
 */
function cargarCompanerosParaPasar(pedir) {
  if (window.appUserRole !== 'tecnico' || window.appTecnicosPuedenPasar === false) return Promise.resolve([]);
  if (!companerosParaPasar) {
    companerosParaPasar = Promise.resolve().then(pedir)
      .then((r) => (r && Array.isArray(r.companeros) ? r.companeros.filter((c) => c && c.id != null) : []))
      .catch(() => []);
  }
  return companerosParaPasar;
}

/** ¿Es este técnico uno de los asignados? La tabla puente o, en un trabajo viejo, la columna. */
function esAsignadoDelTrabajo(j, yo) {
  if (yo == null || !j) return false;
  const lista = Array.isArray(j.asignados) ? j.asignados : [];
  if (lista.length) return lista.some((a) => a && String(a.id) === String(yo));
  return j.assignedUserId != null && String(j.assignedUserId) === String(yo);
}

/** ¿Se ofrece «Pasar a otro técnico» en este trabajo? `companeros`: lo que devolvió `cargarCompanerosParaPasar`. */
function puedeOfrecerPasar(j, companeros) {
  return window.appUserRole === 'tecnico'
    && window.appTecnicosPuedenPasar !== false
    && !!j && ESTADOS_QUE_SE_PUEDEN_PASAR.includes(j.status)
    && esAsignadoDelTrabajo(j, window.appTeamMemberId)
    && Array.isArray(companeros) && companeros.length > 0;
}

/**
 * La hoja: «¿A quién se lo pasas?», un compañero, «Pasar». `enviar(a)` hace el POST (lo pone quien llama). Al acabar llama a `alPasar()` (la lista se
 * refresca y el trabajo deja de salir; la ficha vuelve a la lista).
 */
function abrirPasarTrabajo(j, companeros, enviar, alPasar) {
  const T = TEXTOS_PASAR_TRABAJO;
  const cuerpo = document.createElement('div');
  cuerpo.className = 'jobs-modal-cuerpo';
  const radios = [];
  for (const c of companeros) {
    const fila = document.createElement('label');
    fila.className = 'jobs-asignar-fila';
    const r = document.createElement('input');
    r.type = 'radio';
    r.name = `pasar-trabajo-${j.id}`;
    r.value = String(c.id);
    const txt = document.createElement('span');
    txt.textContent = c.nombre || ('#' + c.id);
    fila.append(r, txt);
    cuerpo.appendChild(fila);
    radios.push(r);
  }
  const nota = document.createElement('p');
  nota.className = 'jobs-modal-nota';
  nota.textContent = T.nota;
  cuerpo.appendChild(nota);

  jobsModal(T.titulo, cuerpo, (pie, cerrar) => {
    const okPasar = document.createElement('button');
    okPasar.className = 'btn-primary btn-sm';
    okPasar.textContent = T.pasar;
    okPasar.disabled = true; // sin elegir a nadie no hay a quién pasarlo
    radios.forEach((r) => r.addEventListener('change', () => { okPasar.disabled = !radios.some((x) => x.checked); }));
    okPasar.addEventListener('click', async () => {
      const elegido = radios.find((r) => r.checked);
      if (!elegido) return;
      okPasar.disabled = true;
      try {
        await enviar(Number(elegido.value));
        cerrar();
        if (typeof alPasar === 'function') alPasar();
      } catch (err) {
        okPasar.disabled = false;
        const codigo = err && err.data && err.data.error;
        if (codigo === 'fichaje_en_marcha') showToast(T.fichaje, 'error');
        else avisoDeFallo('No se pudo guardar', err);
      }
    });
    pie.appendChild(okPasar);
  });
}

if (typeof window !== 'undefined') {
  window.TEXTOS_PASAR_TRABAJO = TEXTOS_PASAR_TRABAJO;
  window.cargarCompanerosParaPasar = cargarCompanerosParaPasar;
  window.puedeOfrecerPasar = puedeOfrecerPasar;
  window.abrirPasarTrabajo = abrirPasarTrabajo;
}
