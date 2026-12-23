// public/dashboard/js/jobActionsRegistry.js — SCRUM-316 (G1)
//
// EL REGISTRO DECLARATIVO de la LEY del patrón de detalle, aplicada al TRABAJO. Misma forma que
// `invoiceActionsRegistry.js` (B2): la vista PINTA desde aquí y el guard VERIFICA contra aquí.
// Nadie escribe la tabla dos veces.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// ⚠️ ESTA TABLA **NO** VA POR ESTADO DEL TRABAJO, Y ESO NO ES UN OLVIDO
//
// La de factura sí: los destinos cambian entre `pending`, `paid`, `annulled` y `R1`, porque las
// acciones de una factura dependen de su estado. **Las del Trabajo no.**
//
// `[MEDIDO — G0/SCRUM-309, reconfirmado aquí]`: de las 37 acciones del detalle, sus guardas miran
// el estado del **albarán** (`alb.estado`), el del **cobro** (`!paid`) o la existencia de datos
// (`job.quote`, `job.customer.phone`). **Ninguna guarda de la vista ramifica por `job.status`.**
//
// La única excepción vive donde tiene que vivir: `jobNextAction` —la escalera de SCRUM-366— sí
// consulta `job.status` en el nivel «Cobrar» (`terminado` + saldo). Por eso **la primaria no se
// declara aquí**: se declara su SLOT, y quien lo ocupa lo decide la escalera.
//
// Escribir cinco columnas idénticas habría sido peor que no escribirlas: parecería que el destino
// depende del estado —invitando a diferenciarlas— cuando el producto no tiene ese mecanismo.
// Añadirlo es una decisión NUEVA que aprueba el fundador, no un efecto colateral de ordenar.

// Los destinos posibles. Mismos nombres que en factura para que las dos leyes se lean igual.
//   primaria   — el siguiente paso. EXACTAMENTE UNA (o ninguna). La ocupa la escalera.
//   secundaria — máximo DOS, visibles al lado de la primaria.
//   overflow   — el «⋮».
const JOB_ACTION_DESTINOS = ['primaria', 'secundaria', 'overflow'];

// La ley, como números y no como prosa: el guard la lee de aquí en vez de repetirla.
const JOB_PATRON_LEY = { primarias: 1, secundarias: 2 };

// LAS ACCIONES DE **TRABAJO** de la cabecera.
//
// Pertenencia por REGLA, no por gusto: una acción entra en la cabecera si actúa sobre el Trabajo
// ENTERO y no vive dentro de un bloque que posee otro ticket. Medido por el endpoint que llama su
// handler y por la sección a la que se cuelga:
//
//   · `cta`       → `/admin/jobs/:id/collect-rest` · albaranes · … (lo elige la escalera)
//   · `btnGasto`  → un GASTO del Trabajo. Hoy vive en `newAlbRow` (la barra de DOCUMENTOS) y un
//                   gasto **no es un documento**: está mal aparcado, no reasignado por gusto.
//
// FUERA, y cada una por su motivo medido:
//   · `+ Nuevo albarán` y `🧾 Consolidar en factura` — sí son de Trabajo, pero crean y reparten
//     DOCUMENTOS, que es **G4** y el ticket lo declara fuera de alcance.
//   · `Cambiar` (tipo de trabajo) — no es una acción sobre el Trabajo: es el editor plegado de UN
//     campo, dentro de su propia sección. Subirlo a la cabecera dejaría el botón arriba y lo que
//     abre fuera de pantalla. La ley ordena acciones, no controles de formulario.
//   · Todo lo demás del censo — por documento (`alb.estado`), por factura (`!paid`) o interno de
//     un modal.
//
// ⚠️ SALEN DOS FILAS, NO TRES: la ley permite hasta DOS secundarias y la medición da UNA. El hueco
// se queda vacío. Rellenarlo habría exigido promover un control que no es una acción o invadir G4,
// y las dos cosas son peores que una cabecera con una secundaria.
//
// ── SCRUM-1680 (PILOTO-1) · TERMINAR Y CERRAR, TAMBIÉN DESDE LA FICHA ─────────────────────────
// Medido en yaqu.app el 10-nov-2026 (SCRUM-1658): «Marcar terminado» y «Cerrar trabajo» sólo
// existían en el «⋯» de la LISTA. Quien estaba en la ficha no podía acabar el trabajo. Las dos
// actúan sobre el Trabajo entero, así que entran por la regla de arriba, con los literales y la
// petición de la lista (`jobsView.js`, su «⋯»):
//   · `btnTerminar` → SECUNDARIA: la segunda de la ley, que estaba libre. Reversible y del día a día.
//   · `btnCerrar`   → «⋯»: es el único acto irreversible de la FSM, y SCRUM-344 lo deja fuera de la
//                     vista; al pulsarlo abre el modal con su explicación ENTERA (`jobCierreSection`).
// La primaria NO cambia: la escalera (`jobNextAction`) no se toca —un `kind` nuevo obligaría a
// tocar también la lista (guard de SCRUM-823)—.
const JOB_ACTION_REGISTRY = [
  // id              destino        acciones sobre el Trabajo entero
  { id: 'cta',         destino: 'primaria', fuente: 'jobNextAction' },
  { id: 'btnGasto',    destino: 'secundaria' },
  { id: 'btnTerminar', destino: 'secundaria' },
  { id: 'btnCerrar',   destino: 'overflow' },
  // SCRUM-1980 (Fase 1) · «Presupuesto del trabajo»: elegir partes y gastos y abrir el presupuesto. Actúa
  // sobre el Trabajo ENTERO (todos sus partes y gastos), así que entra por la regla de arriba. Al «⋯» y no
  // a secundaria: las DOS de la ley ya están ocupadas (`btnGasto`, `btnTerminar`) y el diseño pedía una
  // tercera; firmado así por el orquestador (SCRUM-1656 c.23278). Solo admin (lo decide la vista).
  { id: 'btnPresupuestoDelTrabajo', destino: 'overflow' },
  // SCRUM-1980 (Fase 2) puso aquí «Factura del trabajo» (`btnFacturaDelTrabajo`, al «⋯»). SCRUM-2014
  // (decision-2014-facturar = opcion-1) la saca de la cabecera: vive en la barra de su pestaña «Facturas»,
  // y una acción de pestaña no es de este registro.
  // SCRUM-2007b · «Eliminar trabajo» (T3, SCRUM-2006 c.23354): borra el trabajo VACÍO entero
  // (`DELETE /admin/jobs/:id`). Al «⋯»: es irreversible, y un acto irreversible no es nunca la acción
  // principal (canon de SCRUM-823). Solo admin (lo decide la vista; la ruta es `requireRole('admin')`).
  { id: 'btnEliminarTrabajo', destino: 'overflow' },
  // SCRUM-2127b · «Archivar» (T6, SCRUM-2006 c.23354): lo saca de la lista sin tocar nada más. Al «⋯», como en
  // el presupuesto: las dos secundarias de la ley están ocupadas y no es el paso del día. Solo admin (la ruta
  // es `requireRole('admin')`). «Desarchivar» no es de la cabecera: vive en el aviso de la ficha.
  { id: 'btnArchivarTrabajo', destino: 'overflow' },
  // SCRUM-2010 B2 · «Volver a en curso» (firmado por el fundador, go-2010-reabrir; SCRUM-2010 c.23383): deshace
  // «Marcar terminado» (`terminado → en_curso`, nunca desde cerrado). Al «⋯»: las dos secundarias de la ley
  // están ocupadas y deshacer un paso no es la acción del día a día. Solo con el trabajo terminado.
  { id: 'btnVolverAEnCurso', destino: 'overflow' },
  // SCRUM-2010e · «Reagendar» (literal del «⋯» de la lista desde SCRUM-727b): mueve la cita de un trabajo
  // AGENDADO. Al «⋯», como en la lista: es una corrección, no el paso del día (ese es «Abrir parte»).
  { id: 'btnReagendar', destino: 'overflow' },
];

// LOS BLOQUES DEL RAIL DERECHO — **estructura, no contenido**.
//
// El contenido es G3 y el ticket lo deja explícitamente fuera. Lo que sí hace falta hoy es que
// exista el sitio: sin la rejilla y sin los bloques declarados, G3 no tiene dónde ir y acabaría
// inventándose su propio contenedor, que es como nacen dos maquetaciones para una pantalla.
//
// Cada bloque se pinta SOLO si G3 le da contenido. Hoy ninguno lo tiene, así que el rail no se
// pinta y el cuerpo ocupa el ancho entero: la estructura está declarada y probada sin que se
// publique una columna vacía.
//
// Los RÓTULOS no viven aquí: son microcopy sin aprobar (regla 30) y llegan con G3.
const JOB_RAIL_BLOQUES = ['cliente', 'donde', 'dinero', 'presupuesto', 'responsable'];

/**
 * Destino de una acción declarada. Devuelve null si la acción no está en el registro — que es lo
 * que hace al guard capaz de cazar una acción de cabecera pintada a mano.
 */
function destinoAccionTrabajo(id) {
  const a = JOB_ACTION_REGISTRY.find((x) => x.id === id);
  return a ? a.destino : null;
}

// Doble vida: global para el <script> clásico del dashboard (regla 4: vanilla, sin bundler) y
// module.exports para que el guard IMPORTE esta misma tabla en Node en vez de re-declararla.
if (typeof window !== 'undefined') {
  window.JOB_ACTION_REGISTRY = JOB_ACTION_REGISTRY;
  window.JOB_ACTION_DESTINOS = JOB_ACTION_DESTINOS;
  window.JOB_PATRON_LEY = JOB_PATRON_LEY;
  window.JOB_RAIL_BLOQUES = JOB_RAIL_BLOQUES;
  window.destinoAccionTrabajo = destinoAccionTrabajo;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    JOB_ACTION_REGISTRY, JOB_ACTION_DESTINOS, JOB_PATRON_LEY, JOB_RAIL_BLOQUES, destinoAccionTrabajo,
  };
}
