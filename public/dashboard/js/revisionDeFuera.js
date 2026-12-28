// public/dashboard/js/revisionDeFuera.js — SCRUM-2198ao · UNA REVISIÓN QUE NO SE HIZO CON LA VISITA DE YAQU
//
// Se hizo a distancia, o en papel. Aquí se apunta, se ve junto a las firmadas y se deshace. La pantalla que lo usa es
// `mantenimientosView.js`, que ya está detrás de `MAINTENANCE_ENABLED` y solo es del administrador.
//
// Lo apuntado a mano no es un parte: no lleva firma ni lista, y no se pinta como si las tuviera. Tampoco se dice que valga
// por una visita. Los días van y vienen como `AAAA-MM-DD`, y se comparan como texto.
(function () {
  'use strict';

  // Ficha: docs/microcopy/2026-12-28-SCRUM-2198-revision-de-fuera.md.
  const TEXTOS = {
    yaHecha: 'Ya está hecha', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    apuntar: 'Apuntar revisión', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    cancelar: 'Cancelar', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    deshacer: 'Deshacer', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    noDeshacer: 'No, dejarla', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    siDeshacer: 'Sí, deshacer', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    verTrabajo: 'Ver el trabajo', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    verOtras: 'Ver las otras {n}', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)

    como: '¿Cómo se hizo?', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    aDistancia: 'A distancia', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    enPapel: 'En papel', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    dia: 'Día en que se hizo', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    quien: 'Quién la hizo', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    propietario: 'El propietario', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    otra: 'Otra persona', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    nombre: 'Nombre', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    nota: 'Nota (opcional)', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    contara: 'La próxima se contará desde ese día.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    tocara: 'La próxima tocará el {fecha}.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    aMano: 'Queda apuntada a mano: sin firma, sin lista de comprobación y sin parte de YaQu.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)

    hechas: 'Revisiones hechas', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    firmada: 'Firmada en YaQu', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    sinFirma: 'Apuntada a mano, sin firma', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    antes: 'Última antes de usar YaQu: {fecha}', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    ninguna: 'Aún no hay ninguna revisión hecha.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    errorHechas: 'No se han podido cargar las revisiones hechas.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    seguro: '¿Deshacer esta revisión? La última y la próxima fecha volverán a ser las de antes.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    apuntada: 'Revisión apuntada.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    sinConexion: 'No hay conexión. No se ha apuntado.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)

    noSabemos: 'No sabemos si se ha apuntado. Pulsa otra vez «Apuntar revisión»: no se apunta dos veces.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25382)
    noSabemosYSeCerro: 'No sabemos si se ha apuntado.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25382): solo la primera frase

    faltaComo: 'Di cómo se hizo.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    faltaDia: 'Pon el día en que se hizo.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    diaFuturo: 'Ese día aún no ha llegado.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    faltaQuien: 'Di quién la hizo.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    yaNoEsta: 'Esa persona ya no está en tu equipo. Elige otra.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    hayPosterior: 'Ya consta una revisión del {fecha}. Aquí solo se apuntan las posteriores.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    tieneVisita: 'Esta revisión tiene una visita puesta.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    haCambiado: 'Esto ha cambiado. Míralo antes de seguir.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    otraDespues: 'No se puede deshacer: hay otra revisión hecha.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    visitaDespues: 'No se puede deshacer: ya hay una visita puesta para la siguiente.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
    fechaDespues: 'No se puede deshacer: después se cambió la próxima fecha.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
  };
  const COMO = { remote: 'aDistancia', paper: 'enPapel' };
  const NO_SE_DESHACE = { revision_posterior: 'otraDespues', visita_abierta: 'visitaDespues', fecha_cambiada: 'fechaDespues' };
  const A_LA_VISTA = 5;

  const poner = (texto, valores) => texto.replace(/\{(\w+)\}/g, (_, k) => String(valores[k]));
  const enDia = (ymd) => String(ymd).split('-').reverse().join('/');
  const generico = () => window.equiposCliente.TEXTOS.generico;

  function boton(accion, clase, texto, alPulsar, deCual) {
    const b = createElement('button', clase, texto);
    b.type = 'button';
    b.dataset.mant = accion;
    if (deCual) b.setAttribute('aria-label', `${texto}: ${deCual}`);
    b.addEventListener('click', () => alPulsar(b));
    return b;
  }

  /** Lo que da el servidor (`sumarMeses`): si el mes de llegada no tiene ese día, el último que tenga. */
  function sumarMeses(ymd, meses) {
    const [y, m, d] = ymd.split('-').map(Number);
    const total = y * 12 + (m - 1) + meses;
    const anio = Math.floor(total / 12);
    const mes = (total % 12) + 1;
    const dia = Math.min(d, new Date(Date.UTC(anio, mes, 0)).getUTCDate());
    return [anio, String(mes).padStart(2, '0'), String(dia).padStart(2, '0')].join('-');
  }

  function claveNueva() {
    const c = window.crypto;
    return c && c.randomUUID ? c.randomUUID() : `rf-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  }

  /** Pide y pinta en `zona`. No toca el turno de la pantalla: abrir esto no cancela lo que ella esté cargando. */
  function cargar(zona, pedir, pintar, textoDeError) {
    window.uiSkeletonCards(zona, 1);
    zona.setAttribute('aria-busy', 'true');
    return pedir().then((datos) => {
      zona.removeAttribute('aria-busy');
      zona.replaceChildren();
      pintar(datos);
    }).catch((err) => {
      zona.removeAttribute('aria-busy');
      if (err && err.handled) return;
      window.uiErrorState(zona, textoDeError, () => cargar(zona, pedir, pintar, textoDeError));
    });
  }

  // ── APUNTARLA ────────────────────────────────────────────────────────────────────────────────────────────────────
  /** Un recuadro con su nombre dentro, como los filtros, y debajo lo que le falte. */
  function campo(id, rotulo, control, clase) {
    const caja = createElement('div', 'rfuera-campo' + (clase ? ' ' + clase : ''));
    const recuadro = createElement('div', 'filtro' + (control.tagName === 'SELECT' ? '' : ' rfuera-escrito'));
    const nombre = createElement('label', 'filtro__rotulo', rotulo);
    nombre.htmlFor = id;
    control.id = id;
    control.className = 'filtro__campo';
    recuadro.append(nombre, control);
    caja.appendChild(recuadro);
    return caja;
  }

  /**
   * `alApuntar(plan)`: el plan con sus fechas nuevas. `recargar()`: lo que se ve ya no es lo que hay. `verVisita(jobId)`:
   * el botón que la abre. `textos`: los que ya están firmados en la pantalla de fuera.
   * La clave del envío nace aquí y no cambia al reintentar: si se perdió la respuesta, el servidor reconoce la misma.
   */
  function abrir(hueco, plan, { hoy, alApuntar, recargar, cancelar, verVisita, textos }) {
    const claveEnvio = claveNueva();
    return cargar(hueco, () => apiRequest('/admin/team'), (gente) => {
      const equipo = gente.filter((m) => !m.isOwner && m.status !== 'suspended'); // a los suspendidos el servidor no los acepta
      const id = (k) => `rfuera-${plan.id}-${k}`;
      const form = createElement('form', 'rfuera-form');
      form.noValidate = true;

      const como = createElement('fieldset', 'rfuera-como');
      como.appendChild(createElement('legend', 'rfuera-como__rotulo', TEXTOS.como));
      const radios = Object.keys(COMO).map((k) => {
        const opcion = createElement('label', 'rfuera-opcion');
        const r = document.createElement('input');
        r.type = 'radio';
        r.name = 'how';
        r.value = k;
        opcion.append(r, createElement('span', '', TEXTOS[COMO[k]]));
        como.appendChild(opcion);
        return r;
      });

      const dia = document.createElement('input');
      dia.type = 'date';
      dia.name = 'doneOn';
      if (hoy) dia.max = hoy;
      const quien = document.createElement('select');
      quien.name = 'quien';
      const nombre = document.createElement('input');
      nombre.type = 'text';
      nombre.name = 'doneByName';
      nombre.maxLength = 120;
      nombre.autocomplete = 'off';
      const nota = document.createElement('textarea');
      nota.name = 'note';
      nota.maxLength = 500;
      nota.rows = 2;
      [['', ''], ['propietario', TEXTOS.propietario]].concat(equipo.map((m) => [String(m.id), m.name]), [['otra', TEXTOS.otra]]).forEach(([v, texto]) => {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = texto;
        quien.appendChild(o);
      });
      quien.value = equipo.length ? '' : 'propietario';

      const suNombre = campo(id('nombre'), TEXTOS.nombre, nombre, 'rfuera-ancho');
      suNombre.hidden = true;
      quien.addEventListener('change', () => { suNombre.hidden = quien.value !== 'otra'; });
      const cuando = createElement('p', 'rfuera-dice', TEXTOS.contara);
      cuando.setAttribute('aria-live', 'polite');
      dia.addEventListener('input', () => {
        const vale = dia.value >= '2000-01-01' && (!hoy || dia.value <= hoy); // a medio escribir, el año es 0002
        cuando.textContent = vale ? poner(TEXTOS.tocara, { fecha: enDia(sumarMeses(dia.value, plan.intervalMonths)) }) : TEXTOS.contara;
      });

      const aviso = createElement('p', 'rfuera-error');
      aviso.id = id('aviso');
      aviso.setAttribute('role', 'alert');
      aviso.hidden = true;
      const DONDE = { como, dia, quien, nombre };
      const callar = () => {
        aviso.hidden = true;
        aviso.textContent = '';
        aviso.classList.remove('rfuera-error--no-se-sabe');
        Object.keys(DONDE).forEach((k) => { DONDE[k].removeAttribute('aria-describedby'); DONDE[k].removeAttribute('aria-invalid'); });
        window.uiMarkFieldError(null, form);
      };
      /** Lo que falla en un campo se dice debajo de él; lo demás, encima de los botones. */
      function decir(texto, donde) {
        callar();
        aviso.textContent = texto;
        aviso.hidden = false;
        if (!donde) {
          form.insertBefore(aviso, pie);
          aviso.setAttribute('tabindex', '-1');
          aviso.focus(); // mientras guardaba, el botón pulsado estaba apagado y perdió el foco
          return;
        }
        const control = DONDE[donde];
        (donde === 'como' ? como : control.closest('.rfuera-campo')).appendChild(aviso);
        control.setAttribute('aria-describedby', aviso.id);
        if (donde === 'como') { radios[0].focus(); return; }
        control.setAttribute('aria-invalid', 'true');
        window.uiMarkFieldError(control, form);
      }

      const pie = createElement('div', 'rfuera-pie');
      const si = createElement('button', 'btn btn-primary', TEXTOS.apuntar);
      si.type = 'submit';
      si.dataset.mant = 'apuntar';
      pie.append(boton('cancelar', 'btn btn-secondary', TEXTOS.cancelar, cancelar), si);
      form.append(como, campo(id('dia'), TEXTOS.dia, dia), campo(id('quien'), TEXTOS.quien, quien), suNombre,
        campo(id('nota'), TEXTOS.nota, nota, 'rfuera-ancho rfuera-nota'), cuando, createElement('p', 'rfuera-dice', TEXTOS.aMano), pie);

      function alFallar(err) {
        if (err && err.handled) return;
        if (window.envioSinRespuestaClara(err)) { // pudo llegar: ni se dice que falló ni que se apuntó
          if (!form.isConnected) { window.showToast(TEXTOS.noSabemosYSeCerro, 'warn'); return; } // sin botón a la vista, no se promete
          decir(TEXTOS.noSabemos);
          aviso.classList.add('rfuera-error--no-se-sabe');
          return;
        }
        const { error: codigo, details } = (err && err.data) || {};
        const detalles = details || {};
        if (codigo === 'key_reused' || codigo === 'already_undone') {
          window.showToast(TEXTOS.haCambiado, 'warn');
          recargar();
          return;
        }
        // Si se cerró mientras se guardaba, el formulario ya no lo ve nadie.
        const decirlo = form.isConnected ? decir : (texto) => window.showToast(texto, 'error');
        if (detalles.motivo === 'fecha_en_el_futuro') decirlo(TEXTOS.diaFuturo, 'dia');
        else if (codigo === 'later_revision_exists') decirlo(poner(TEXTOS.hayPosterior, { fecha: enDia(detalles.lastDoneOn) }), 'dia');
        else if (codigo === 'invalid_assignee') decirlo(TEXTOS.yaNoEsta, 'quien');
        else if (codigo === 'visit_already_open') {
          decirlo(TEXTOS.tieneVisita);
          if (form.isConnected) aviso.append(' ', verVisita(detalles.jobId));
        } else if (codigo === 'not_found') decirlo(textos.yaNoEsta);
        else decirlo(window.mensajeParaPersona(err, generico()));
      }

      form.addEventListener('input', callar); // ya lo está arreglando
      let enviando = false; // dos toques seguidos son uno
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (enviando) return;
        callar();
        const marcada = radios.find((r) => r.checked);
        const suyo = nombre.value.trim();
        if (!marcada) { decir(TEXTOS.faltaComo, 'como'); return; }
        if (!dia.value) { decir(TEXTOS.faltaDia, 'dia'); return; }
        if (!quien.value) { decir(TEXTOS.faltaQuien, 'quien'); return; }
        if (quien.value === 'otra' && !suyo) { decir(TEXTOS.faltaQuien, 'nombre'); return; }
        // Solo aquí se sabe que no salió. Si la red cae con la petición en camino pudo llegar, y no se dice que no.
        if (window.navigator.onLine === false) { decir(TEXTOS.sinConexion); return; }
        const cuerpo = { doneOn: dia.value, how: marcada.value, claveEnvio };
        if (quien.value === 'otra') cuerpo.doneByName = suyo;
        else cuerpo.doneById = quien.value === 'propietario' ? null : Number(quien.value);
        if (nota.value.trim()) cuerpo.note = nota.value.trim();
        enviando = true;
        window.congelarMientrasGuarda(form, () => apiRequest(`/admin/maintenance/planes/${plan.id}/revisiones-de-fuera`, { method: 'POST', body: JSON.stringify(cuerpo) }))
          .finally(() => { enviando = false; })
          .then((r) => { window.showToast(TEXTOS.apuntada); alApuntar(r.plan); }, alFallar);
      });
      hueco.appendChild(form);
      radios[0].focus();
    }, textos.errorEquipo);
  }

  // ── LAS HECHAS: las firmadas en YaQu y las apuntadas a mano, la más reciente arriba. ─────────────────────────────
  /** Plegada: se pide al abrirla. `plan.hechasALaVista` la conserva abierta cuando la ficha se vuelve a pintar. */
  function hechas(plan, { alDeshacer, recargar, verTrabajo }) {
    const caja = createElement('details', 'mant-mas rfuera-hechas');
    const abre = createElement('summary', '', TEXTOS.hechas);
    abre.dataset.mant = 'hechas';
    const dentro = createElement('div', '');
    caja.append(abre, dentro);

    function pintar(r) {
      if (!r.done.length && !r.lastDoneOn) { dentro.appendChild(createElement('p', 'rfuera-dice', TEXTOS.ninguna)); return; }
      const lista = createElement('ul', 'rfuera-lista');
      const filas = r.done.map(fila);
      lista.append(...filas.slice(0, A_LA_VISTA));
      if (filas.length) dentro.appendChild(lista);
      const resto = filas.slice(A_LA_VISTA);
      const laDeAntes = () => {
        if (r.lastDoneOn && !r.done.some((h) => h.doneOn === r.lastDoneOn)) dentro.appendChild(createElement('p', 'rfuera-dice', poner(TEXTOS.antes, { fecha: enDia(r.lastDoneOn) })));
      };
      if (!resto.length) { laDeAntes(); return; }
      const mas = boton('ver-otras', 'mant-accion', poner(TEXTOS.verOtras, { n: resto.length }), () => {
        lista.append(...resto);
        mas.remove();
        laDeAntes();
        resto[0].setAttribute('tabindex', '-1');
        resto[0].focus();
      });
      dentro.appendChild(mas);
    }

    function fila(h) {
      const li = createElement('li', 'rfuera-hecha');
      const dice = createElement('div', 'rfuera-hecha__dice');
      dice.appendChild(createElement('span', 'rfuera-hecha__dia', enDia(h.doneOn)));
      li.appendChild(dice);
      if (h.signed) {
        dice.appendChild(createElement('span', '', TEXTOS.firmada));
        li.appendChild(boton('ver-trabajo', 'mant-accion', TEXTOS.verTrabajo, () => verTrabajo(h.jobId), enDia(h.doneOn)));
        return li;
      }
      const autor = h.doneBy && (h.doneBy.kind === 'owner' ? TEXTOS.propietario : h.doneBy.name);
      dice.append(createElement('span', '', [TEXTOS[COMO[h.origin]], autor].filter(Boolean).join(' · ')), createElement('span', '', TEXTOS.sinFirma));
      if (h.note) dice.appendChild(createElement('span', 'rfuera-hecha__nota', h.note));
      if (h.canUndo) li.appendChild(botonDeDeshacer(h, li));
      return li;
    }

    function botonDeDeshacer(h, li) {
      const deshacer = boton('deshacer', 'mant-accion', TEXTOS.deshacer, () => {
        deshacer.hidden = true;
        const pregunta = createElement('div', 'rfuera-seguro');
        const aviso = createElement('p', 'rfuera-error');
        aviso.setAttribute('role', 'alert');
        aviso.hidden = true;
        const no = boton('no-deshacer', 'btn btn-secondary', TEXTOS.noDeshacer, () => { pregunta.remove(); deshacer.hidden = false; deshacer.focus(); });
        const si = boton('si-deshacer', 'btn btn-secondary', TEXTOS.siDeshacer, () => {
          if (si.disabled) return; // el segundo toque
          aviso.hidden = true;
          window.congelarMientrasGuarda(pregunta, () => apiRequest(`/admin/maintenance/planes/${plan.id}/revisiones-de-fuera/${h.id}`, { method: 'DELETE' }))
            .then((r) => alDeshacer(r.plan), (err) => {
              if (err && err.handled) return;
              const { error: codigo, details } = (err && err.data) || {};
              if (codigo === 'not_found') { window.showToast(TEXTOS.haCambiado, 'warn'); recargar(); return; }
              const motivo = codigo === 'cannot_undo' && NO_SE_DESHACE[(details || {}).motivo];
              const texto = motivo ? TEXTOS[motivo] : window.mensajeParaPersona(err, generico());
              if (!pregunta.isConnected) { window.showToast(texto, 'error'); return; }
              aviso.textContent = texto;
              aviso.hidden = false;
              no.focus();
            });
        });
        const botones = createElement('div', 'rfuera-pie');
        botones.append(no, si);
        pregunta.append(createElement('p', '', TEXTOS.seguro), aviso, botones);
        li.appendChild(pregunta);
        no.focus();
      }, enDia(h.doneOn));
      return deshacer;
    }

    let pedida = false;
    const alAbrir = () => {
      plan.hechasALaVista = caja.open;
      if (!caja.open || pedida) return;
      pedida = true;
      cargar(dentro, () => apiRequest(`/admin/maintenance/planes/${plan.id}/historial`), pintar, TEXTOS.errorHechas);
    };
    caja.addEventListener('toggle', alAbrir);
    if (plan.hechasALaVista) { caja.open = true; alAbrir(); }
    return caja;
  }

  window.revisionDeFuera = {
    abrir,
    hechas,
    titulo: TEXTOS.apuntar,
    boton: (deQue, clase, alPulsar) => boton('ya-hecha', clase, TEXTOS.yaHecha, alPulsar, deQue),
  };
})();
