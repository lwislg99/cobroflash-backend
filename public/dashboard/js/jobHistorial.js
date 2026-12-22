// public/dashboard/js/jobHistorial.js — SCRUM-2046 c · Versión 1.11 (piloto) · S2
//
// EL HISTORIAL DEL TRABAJO: quién lo asignó, lo movió de estado o de cita, y cuándo. Petición del
// PILOTO-1. Lo ve solo el jefe. La ruta (`GET /admin/jobs/:id/historial`, S1) manda claves, nombres ya
// resueltos y fechas, del más nuevo al más viejo; aquí se convierten en las frases firmadas.
//
// Lo que NO sale todavía, por decisión del orquestador (SCRUM-1656 c.23485): `operario_asignado` (guarda al autor
// del presupuesto, no a quien lo hizo) y `tipo_operacion_elegido`. Un movimiento sin frase no se pinta;
// nunca se enseña su clave.
//
// Va ANTES de `jobDetailView.js` en `index.html`, que lo consume. `jobStatusMeta` y `fmtMoneyEs` (api.js),
// `JOBS_ESTADOS_DE_LA_LISTA` (jobsView.js) y `parteEnHorasYMinutos` (parteDetailView.js) se buscan al PINTAR,
// no al cargar.

// Fichas en `docs/microcopy/2026-12-11-SCRUM-2046-historial-del-trabajo.md` y, los gastos y las horas, en
// `docs/microcopy/2026-12-21-SCRUM-2046-gastos-y-horas-en-el-historial.md`.
const TEXTOS_HISTORIAL_DEL_TRABAJO = Object.freeze({
  vacio: 'Aún no hay cambios apuntados en este trabajo.', // APROBADO por el orquestador por delegación del fundador el 11-dic-2026 (SCRUM-1656 comentario 23479)
  fallo: 'No se pudo cargar el historial.', // APROBADO por el orquestador por delegación del fundador el 11-dic-2026 (SCRUM-1656 comentario 23486)
  asigno: (quien, tecnico) => `${quien} asignó el trabajo a ${tecnico}`, // APROBADO por el orquestador por delegación del fundador el 11-dic-2026 (SCRUM-1656 comentario 23479)
  quito: (quien, tecnico) => `${quien} quitó a ${tecnico}`, // APROBADO por el orquestador por delegación del fundador el 11-dic-2026 (SCRUM-1656 comentario 23479)
  paso: (quien, de, a) => `${quien} pasó el trabajo de ${de} a ${a}`, // APROBADO por el orquestador por delegación del fundador el 11-dic-2026 (SCRUM-1656 comentario 23479)
  estado: (quien, antes, despues) => `${quien} cambió el estado de ${antes} a ${despues}`, // APROBADO por el orquestador por delegación del fundador el 11-dic-2026 (SCRUM-1656 comentario 23479)
  cita: (quien, cuando) => `${quien} cambió la cita al ${cuando}`, // APROBADO por el orquestador por delegación del fundador el 11-dic-2026 (SCRUM-1656 comentario 23479)
  sinCita: (quien) => `${quien} quitó la cita`, // APROBADO por el orquestador por delegación del fundador el 11-dic-2026 (SCRUM-1656 comentario 23485)
  creo: (quien) => `${quien} creó el trabajo`, // APROBADO por el orquestador por delegación del fundador el 11-dic-2026 (SCRUM-1656 comentario 23479)
  empezo: (quien) => `${quien} empezó el trabajo`, // APROBADO por el orquestador por delegación del fundador el 11-dic-2026 (SCRUM-1656 comentario 23483)
  gasto: (quien, concepto, importe) => `${quien} apuntó un gasto: ${concepto}, ${importe}`, // APROBADO por el orquestador por delegación del fundador el 21-dic-2026 (SCRUM-2046 comentario 23867)
  horas: (quien, duracion, numero) => `${quien} apuntó ${duracion} en el parte ${numero}`, // APROBADO por el orquestador por delegación del fundador el 21-dic-2026 (SCRUM-2046 comentario 23867)
  reloj: (quien, numero) => `${quien} puso en marcha el reloj en el parte ${numero}`, // APROBADO por el orquestador por delegación del fundador el 21-dic-2026 (SCRUM-2046 comentario 23867)
  // SCRUM-2008 · T8: el técnico que pasó el trabajo a un compañero (`trabajo_pasado`). Ficha en
  // `docs/microcopy/2026-12-10-SCRUM-2008-pasar-trabajo.md`.
  pasado: (de, a, fecha) => `Pasado de ${de} a ${a} el ${fecha}.`, // APROBADO por el fundador el 10-dic-2026 (SCRUM-2008 comentario 23359)
});

/** Los nombres que se pueden escribir: quien no tiene nombre no se inventa ni sale como «null». */
function nombresDelHistorial(lista) {
  return (Array.isArray(lista) ? lista : [])
    .filter((t) => t && t.nombre)
    .map((t) => String(t.nombre));
}

/**
 * La etiqueta firmada de un estado, o '' si la clave no es de las cinco. Se pregunta antes a la lista
 * porque `jobStatusMeta` contesta «Por hacer» a lo que no conoce, y aquí eso sería contar algo que no pasó.
 */
function etiquetaDelEstadoEnElHistorial(clave) {
  if (typeof jobStatusMeta !== 'function' || typeof JOBS_ESTADOS_DE_LA_LISTA === 'undefined') return '';
  return JOBS_ESTADOS_DE_LA_LISTA.includes(clave) ? jobStatusMeta(clave).label : '';
}

/**
 * Las frases de UN movimiento; `[]` = no hay nada firmado que decir y la fila no se pinta.
 *
 * Asignación: se comparan los dos conjuntos. Uno sale y uno entra → «pasó el trabajo de X a Y». En
 * cualquier otro caso, una frase por técnico, que es lo que dicen las firmadas. Quien sigue no se nombra.
 *
 * Estado: `pendiente_agendar` y `agendado` se leen los dos «Por hacer» (SCRUM-2010). Un cambio entre
 * ellos no se cuenta: lo que pasó es la cita, y esa tiene su propia fila.
 *
 * Gasto y horas: sin concepto, sin importe legible o sin número de parte no hay frase entera. Un importe
 * ilegible NO llega a `fmtMoneyEs`, que lo escribiría «0,00 €». Solo `minutos: null` es el reloj corriendo.
 */
function frasesDelMovimiento(m, fechaHora) {
  if (!m) return [];
  const T = TEXTOS_HISTORIAL_DEL_TRABAJO;
  const quien = m.quien && m.quien.nombre ? String(m.quien.nombre) : '';
  // Sin quién, la frase empieza por su verbo: se quita el hueco y sube la mayúscula.
  const decir = (frase) => {
    if (quien) return frase;
    const resto = frase.trim();
    return resto.charAt(0).toUpperCase() + resto.slice(1);
  };

  if (m.tipo === 'gasto') {
    const { concepto, importe, moneda } = m.gasto || {};
    return concepto && Number.isFinite(importe)
      ? [decir(T.gasto(quien, String(concepto), fmtMoneyEs(importe, moneda || undefined)))] : [];
  }
  if (m.tipo === 'horas') {
    const { minutos, parteNumero } = m.horas || {};
    if (!parteNumero) return [];
    if (minutos === null) return [decir(T.reloj(quien, String(parteNumero)))];
    return Number.isFinite(minutos)
      ? [decir(T.horas(quien, window.parteEnHorasYMinutos(minutos), String(parteNumero)))] : [];
  }
  if (m.tipo !== 'cambio') return [];

  if (m.accion === 'trabajo_asignacion_cambiada') {
    const antes = Array.isArray(m.antes) ? m.antes : [];
    const despues = Array.isArray(m.despues) ? m.despues : [];
    const esta = (lista, t) => lista.some((otro) => otro && t && otro.id === t.id);
    const salen = nombresDelHistorial(antes.filter((t) => !esta(despues, t)));
    const entran = nombresDelHistorial(despues.filter((t) => !esta(antes, t)));
    if (salen.length === 1 && entran.length === 1) return [decir(T.paso(quien, salen[0], entran[0]))];
    return [
      ...salen.map((n) => decir(T.quito(quien, n))),
      ...entran.map((n) => decir(T.asigno(quien, n))),
    ];
  }
  if (m.accion === 'trabajo_estado_cambiado') {
    const antes = etiquetaDelEstadoEnElHistorial(m.antes);
    const despues = etiquetaDelEstadoEnElHistorial(m.despues);
    return antes && despues && antes !== despues ? [decir(T.estado(quien, antes, despues))] : [];
  }
  if (m.accion === 'trabajo_cita_cambiada') {
    if (m.despues === null) return [decir(T.sinCita(quien))];
    const cuando = fechaHora(m.despues);
    return cuando ? [decir(T.cita(quien, cuando))] : [];
  }
  if (m.accion === 'trabajo_creado') return [decir(T.creo(quien))];
  if (m.accion === 'trabajo_empezado') return [decir(T.empezo(quien))];
  // SCRUM-2008 · T8. Sin los dos nombres o sin fecha no hay frase entera que decir, y no se pinta.
  if (m.accion === 'trabajo_pasado') {
    const de = nombresDelHistorial(m.antes)[0];
    const a = nombresDelHistorial(m.despues)[0];
    const fecha = fechaHora(m.fecha);
    return de && a && fecha ? [T.pasado(de, a, fecha)] : [];
  }
  return [];
}

/**
 * Pinta la lista en `caja`. `o.fechaHora`: el formato de fecha y hora de la ficha (`docDate`), para que la
 * misma fecha no se lea de dos maneras en la misma pantalla.
 *
 * Una respuesta sin `movimientos` LANZA: «no lo pude leer» no es «no hay cambios», y quien llama pinta el
 * fallo.
 */
function pintarHistorialDelTrabajo(caja, respuesta, o) {
  if (!respuesta || !Array.isArray(respuesta.movimientos)) throw new Error('historial sin lista de movimientos');
  const { fechaHora } = o;
  const lista = document.createElement('ul');
  lista.className = 'trabajo-historial';
  let filas = 0;
  for (const m of respuesta.movimientos) {
    const frases = frasesDelMovimiento(m, fechaHora);
    if (!frases.length) continue;
    const fila = document.createElement('li');
    fila.className = 'trabajo-historial__fila';
    const que = document.createElement('div');
    que.className = 'trabajo-historial__que';
    for (const f of frases) {
      const linea = document.createElement('p');
      linea.className = 'trabajo-historial__frase';
      linea.textContent = f;
      que.appendChild(linea);
    }
    const cuando = document.createElement('time');
    cuando.className = 'trabajo-historial__fecha';
    cuando.setAttribute('datetime', String(m.fecha || ''));
    cuando.textContent = fechaHora(m.fecha);
    fila.append(que, cuando);
    lista.appendChild(fila);
    filas += 1;
  }
  caja.appendChild(filas ? lista : parrafoVacioDeSeccion(TEXTOS_HISTORIAL_DEL_TRABAJO.vacio));
}

if (typeof window !== 'undefined') {
  window.TEXTOS_HISTORIAL_DEL_TRABAJO = TEXTOS_HISTORIAL_DEL_TRABAJO;
  window.pintarHistorialDelTrabajo = pintarHistorialDelTrabajo;
}
