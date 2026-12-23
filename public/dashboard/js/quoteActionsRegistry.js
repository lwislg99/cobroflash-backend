// public/dashboard/js/quoteActionsRegistry.js — SCRUM-421
//
// LA TABLA DEL PRESUPUESTO. Solo la tabla: la LEY (destinos, reglas, resolutor, marcador de
// microcopy) vive en `patronDetalleAcciones.js`, la misma que usan albarán y factura. Un cuarto
// registro con reglas propias habrían sido las cuatro listas de siempre.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LOS SEIS ESTADOS, cerrados y verificados uno a uno por la sesión que especificó el ticket
//
//   draft · pending_approval · sent · accepted · rejected · expired
//
// ⚠️ `already_accepted` y `already_rejected` NO son estados: son CUERPOS DE RESPUESTA HTTP
// (`res.json({ ok: true, status: … })`), el patrón de idempotencia del proyecto. Meterlos en esta
// tabla habría creado dos columnas que el modelo no tiene, y entonces ninguna transición cuadra.
//
// ⚠️ Y `Quote.status` es un **String LIBRE**, no un enum: el modelo no cierra el conjunto. Por eso
// la tabla sola no basta y viene con su escáner (`tests/scrum421-registro-acciones-presupuesto`),
// que lee `src/` por AST y falla si alguien escribe un estado que no esté aquí. Registro y guard
// son UNA SOLA PIEZA: una tabla que promete cobertura sin nada que la contraste es peor que no
// empezarla, porque parece hecha.

const QUOTE_STATES = ['draft', 'pending_approval', 'sent', 'accepted', 'rejected', 'expired'];

// id                    draft         pending_approval   sent          accepted      rejected      expired
const QUOTE_ACTION_REGISTRY = [
  // ── El siguiente paso de cada estado. Uno por columna, y ninguna columna sin él. ────────────
  { id: 'btnEnviarAprobacion', destinos: { draft: 'oculta',     pending_approval: 'oculta',     sent: 'oculta',      accepted: 'oculta',    rejected: 'oculta',    expired: 'oculta' },
    cuando: 'requiere-aprobacion' },
  { id: 'btnEnviar',           destinos: { draft: 'primaria',   pending_approval: 'oculta',     sent: 'oculta',      accepted: 'oculta',    rejected: 'oculta',    expired: 'oculta' } },
  // `pending_approval` es el presupuesto que espera el visto bueno de dentro de la empresa: su
  // siguiente paso NO es enviarlo, es aprobarlo. Sin esta fila, ese estado se quedaba sin primaria
  // y era un callejón sin salida en el primer documento del ciclo.
  { id: 'btnAprobar',          destinos: { draft: 'oculta',     pending_approval: 'primaria',   sent: 'oculta',      accepted: 'oculta',    rejected: 'oculta',    expired: 'oculta' } },
  // En `sent` la pelota está en el cliente y el profesional no puede aceptar por él: lo que sí
  // puede es recordárselo. Es la acción que mueve el dinero desde aquí.
  { id: 'btnRecordar',         destinos: { draft: 'oculta',     pending_approval: 'oculta',     sent: 'primaria',    accepted: 'oculta',    rejected: 'oculta',    expired: 'oculta' } },
  // Aceptado: el siguiente paso es COBRAR. SCRUM-984 (opción R, firmada 21-sep-2026): aquí estaba
  // `btnCrearTrabajo` («Crear trabajo»), y no describía nada que la pantalla hiciera: el Trabajo ya
  // no nace en un botón sino al aceptar (`ensureJobForQuote`, desde el 5-jul, `cc39cd71`; lo llaman
  // `quotes.routes.ts`, `quotesAdmin.routes.ts` y `whatsappIncoming.routes.ts`). La primaria del
  // estado pasa a ser la que la pantalla ya pinta, «Generar factura» («Cobrar ahora» hasta SCRUM-2155).
  { id: 'btnCobrar',           destinos: { draft: 'oculta',     pending_approval: 'oculta',     sent: 'oculta',      accepted: 'primaria',  rejected: 'oculta',    expired: 'oculta' } },
  // Rechazado y caducado comparten salida: **duplicar y volver a intentarlo**. Es lo único que
  // hace avanzar el dinero desde ahí, y sin ella los dos estados eran un final.
  { id: 'btnDuplicar',         destinos: { draft: 'overflow',   pending_approval: 'overflow',   sent: 'overflow',    accepted: 'overflow',  rejected: 'primaria',  expired: 'primaria' } },

  // ── Secundarias: como mucho dos por estado (regla 2). ──────────────────────────────────────
  { id: 'btnPdf',              destinos: { draft: 'secundaria', pending_approval: 'secundaria', sent: 'secundaria',  accepted: 'secundaria', rejected: 'secundaria', expired: 'secundaria' } },
  { id: 'btnEditarLineas',     destinos: { draft: 'secundaria', pending_approval: 'secundaria', sent: 'oculta',      accepted: 'oculta',    rejected: 'oculta',    expired: 'oculta' } },
  { id: 'btnWhatsApp',         destinos: { draft: 'oculta',     pending_approval: 'oculta',     sent: 'secundaria',  accepted: 'overflow',  rejected: 'oculta',    expired: 'secundaria' } },
  // SCRUM-984 · del presupuesto aceptado al albarán, con un toque. La tabla dice el estado (solo
  // `accepted`); la pantalla añade el dato: si no hay un Trabajo con ESTE presupuesto de origen que
  // quien mira pueda ver, el botón no se pinta (`albaranOrigen` del detalle, la misma regla que el
  // buscador de Albaranes). Entró en `accepted` a costa de `btnWhatsApp`, que pasó al «⋮» para
  // quedarse en dos secundarias (regla 2 de la ley).
  { id: 'btnNuevoAlbaran',     destinos: { draft: 'oculta',     pending_approval: 'oculta',     sent: 'oculta',      accepted: 'secundaria', rejected: 'oculta',    expired: 'oculta' } },

  // ── El resto, al «⋮» (regla 3). ────────────────────────────────────────────────────────────
  { id: 'btnVerCliente',       destinos: { draft: 'overflow',   pending_approval: 'overflow',   sent: 'overflow',    accepted: 'overflow',  rejected: 'overflow',  expired: 'overflow' } },
  { id: 'btnMarcarRechazado',  destinos: { draft: 'oculta',     pending_approval: 'oculta',     sent: 'overflow',    accepted: 'oculta',    rejected: 'oculta',    expired: 'oculta' } },
  // SCRUM-1273 · aquí estaba la fila «Borrar», que no existía en ningún sitio: ni ruta ni botón.
  // Se ARCHIVA en vez de borrar (decisión del orquestador, c.17511): un borrador puede haber salido
  // de casa por el enlace copiado a mano. Archivar saca el presupuesto de la LISTA y nada más (c.19605).
  // SCRUM-1917b · en los seis estados: la ruta archiva la FSM entera, con factura o con cobro
  // (SCRUM-1917, `ESTADOS_ARCHIVABLES`). Lo que no se borra (SCRUM-1897), se archiva.
  { id: 'btnArchivar',         destinos: { draft: 'overflow',   pending_approval: 'overflow',   sent: 'overflow',    accepted: 'overflow',  rejected: 'overflow',  expired: 'overflow' } },
  // SCRUM-1897b · ELIMINAR, ahora sí con ruta (`DELETE /admin/quotes/:id`, SCRUM-1897). El fundador lo
  // pidió (HOTFIX-PILOTO 4/14) y firmó el alcance («1 vale», SCRUM-1897 c.23101): se borra lo que no
  // tiene factura, ni cobro, ni aceptación. Por eso `accepted` es `oculta`; la factura y el cobro no
  // son estados, los mira la ficha con el dato (`invoices`, `charge`). Lo aceptado se ARCHIVA (1917).
  // SCRUM-1922 · DÓNDE: la firma nº28 (SCRUM-1656 c.23106) pide «botón en la cabecera junto a
  // «Archivar»», y la ley deja dos secundarias. En `rejected` queda hueco (sólo «Descargar PDF») →
  // `secundaria`, botón. En los demás las dos están ocupadas → `overflow`, y la ficha lo pone en el
  // MISMO «⋯» de la cabecera que «Archivar». Tabla y pantalla dicen lo mismo en los seis estados.
  { id: 'btnEliminar',         destinos: { draft: 'overflow',   pending_approval: 'overflow',   sent: 'overflow',    accepted: 'oculta',    rejected: 'secundaria', expired: 'overflow' } },
];

// ── RÓTULOS · REGLA 30: NINGUNO ESTÁ APROBADO ────────────────────────────────────────────────
//
// Van con marcador visible, como hicieron `albaranesView` y la pantalla del Libro registro antes
// de que el asesor los firmara. El marcador NO es un recordatorio para el equipo: **se ve en
// pantalla a propósito**, para que nadie encienda por descuido texto que nadie ha aprobado.
//
// 17-ago-2026: el fundador APROBÓ los doce rótulos, así que se quitaron las marcas y
// `MARCA_MICROCOPY` se BORRA — dejarla sin consumidores es dejar a mano lo que alguien reenchufa.
// Tres cambiaron al aprobarse, y el motivo se conserva porque vale para el siguiente registro de
// acciones: MISMA ACCIÓN, MISMAS PALABRAS que en el detalle de factura. «PDF» pasó a «Descargar
// PDF», «WhatsApp» a «Enviar por WhatsApp» y «Recordar al cliente» a «Enviar recordatorio».
const QUOTE_ACTION_ROTULOS = {
  btnEnviarAprobacion: 'Enviar a aprobación',
  btnEnviar:           'Enviar al cliente',
  btnAprobar:          'Aprobar',
  btnRecordar:         'Enviar recordatorio',
  btnCobrar:           'Generar factura', // APROBADO por el orquestador, SCRUM-2155 c.24188 (decía «Cobrar ahora»)
  btnDuplicar:         'Duplicar',
  btnPdf:              'Descargar PDF',
  btnEditarLineas:     'Editar líneas',
  btnWhatsApp:         'Enviar por WhatsApp',
  btnNuevoAlbaran:     'Nuevo albarán',
  btnVerCliente:       'Ver cliente',
  btnMarcarRechazado:  'Marcar como rechazado',
  btnArchivar:         'Archivar', // APROBADO por el orquestador, SCRUM-1273 comentario 19605 (T1)
  btnEliminar:         'Eliminar presupuesto', // APROBADO por el orquestador, SCRUM-1656 c.23106 (T1 y T3 de SCRUM-1897b)
};

/**
 * Destino de una acción del presupuesto en un estado. Devuelve null si la acción no está en la
 * tabla o el estado no es uno de los seis: la pantalla que pregunta falla cerrada (no la pinta).
 * SCRUM-1273 · lo pregunta la ficha para «Archivar»: la respuesta vive aquí, no en la vista.
 */
function destinoAccionPresupuesto(id, estado) {
  const a = QUOTE_ACTION_REGISTRY.find((x) => x.id === id);
  if (!a || !QUOTE_STATES.includes(estado)) return null;
  return a.destinos[estado] || null;
}

if (typeof window !== 'undefined') {
  window.QUOTE_ACTION_REGISTRY = QUOTE_ACTION_REGISTRY;
  window.QUOTE_STATES = QUOTE_STATES;
  window.QUOTE_ACTION_ROTULOS = QUOTE_ACTION_ROTULOS;
  window.destinoAccionPresupuesto = destinoAccionPresupuesto;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { QUOTE_ACTION_REGISTRY, QUOTE_STATES, QUOTE_ACTION_ROTULOS, destinoAccionPresupuesto };
}
