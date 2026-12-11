// public/dashboard/js/albaranActionsRegistry.js — SCRUM-302 (C2)
//
// LA TABLA DEL ALBARÁN. Solo la tabla: la LEY (destinos, reglas, resolutor, marcador de microcopy)
// vive en `patronDetalleAcciones.js` y es la misma que usa la factura. Dos registros de acciones
// habrían sido las dos listas de siempre.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LOS ESTADOS, MEDIDOS — la premisa del ticket estaba equivocada
//
// El enunciado hablaba de un estado «Enviado». **No existe.** Medido en `prisma/schema.prisma`
// (`estado String @default("borrador") // borrador | emitido | firmado`) y en
// `albaran.service.ts` (`ALBARAN_ESTADOS = ['borrador', 'emitido', 'firmado']`).
//
// Lo que sí existe es un DERIVADO: «enviado para firmar» es `enviadoParaFirmaAt != null &&
// estado === 'emitido'` — lo dice el propio schema, y NO es un estado nuevo (la Parte L queda
// intacta). Pintarlo como estado habría metido en la tabla una columna que el modelo no tiene, y
// entonces ninguna transición cuadraría.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// «FACTURADO» TAMPOCO ES UN ESTADO, Y APLANARLO PIERDE EL CASO NORMAL
//
// Es un DERIVADO de tres valores (`estadoCobroAlbaran`, `albaranFacturacion.ts`):
// `sin_facturar` · `parcial` · `facturado`, calculado contra `AlbaranLineaFacturada`. En una obra
// por fases, **`parcial` es lo habitual**: se factura lo servido y queda pendiente el resto.
// Aplanarlo a un booleano «facturado sí/no» borraría justo ese caso — por eso aquí no es una
// columna de la tabla, sino CONTEXTO que decide si la acción de facturar tiene sentido hoy.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LO QUE NO SE CONSTRUYE, Y POR QUÉ (medido en A0.2)
//
// **Las líneas del albarán NO se pueden casar con las del presupuesto.** No hay campo que las
// ate: `AlbaranLineaFacturada` referencia `lineaIndex` —el índice dentro del Json del ALBARÁN— y
// `invoiceId`; del presupuesto, nada. Así que esta página **no ofrece ninguna vista de
// «albarán vs presupuesto»**: sería una correspondencia inventada por coincidencia de concepto.

const ALBARAN_STATES = ['borrador', 'emitido', 'firmado'];

// id                 borrador        emitido           firmado          (contexto)
const ALBARAN_ACTION_REGISTRY = [
  // El siguiente paso de cada estado. En `firmado` la primaria es CONTEXTUAL: facturar solo tiene
  // sentido si el albarán lleva precios y queda algo por facturar — y esa condición la responde
  // el derivado de tres valores, no un booleano.
  { id: 'btnEmitir',        destinos: { borrador: 'primaria',   emitido: 'oculta',     firmado: 'oculta' } },
  // SCRUM-1302 (F) · los dos ENVÍOS van por WhatsApp: sin canal su único desenlace es 409
  // `customer_missing_phone`, así que `requiere` los oculta (el patrón de SCRUM-993 en el Trabajo).
  { id: 'btnEnviarFirmar',  destinos: { borrador: 'oculta',     emitido: 'primaria',   firmado: 'oculta' },
    requiere: 'cliente-con-whatsapp' },
  { id: 'btnFacturar',      destinos: { borrador: 'oculta',     emitido: 'oculta',     firmado: 'primaria' },
    cuando: 'valorado-con-pendiente' },
  // SCRUM-290 (A0.4) · LA OTRA MITAD DE LA PRIMARIA DE `firmado`, y son EXCLUYENTES por
  // construcción: `btnFacturar` es para el albarán VALORADO (precios en el propio parte,
  // SCRUM-170) y ésta para el SIN_VALORAR —el valor por DEFECTO, el parte que no lleva precios—,
  // que hasta A0.4 no se podía facturar de ninguna manera. Un albarán es de un modo o del otro,
  // nunca de los dos, así que nunca hay dos primarias.
  //
  // No se funden en una: fundirlas haría desaparecer una de las dos según el contexto, que es el
  // fallo mudo que este registro existe para cazar (misma razón que btnBizum/btnTogglePaid en B2).
  { id: 'btnConvertirFactura', destinos: { borrador: 'oculta',  emitido: 'oculta',     firmado: 'primaria' },
    cuando: 'sin-valorar-convertible' },

  // Secundarias: como mucho dos por estado (regla 2).
  //
  // SCRUM-1991 · «FIRMAR AQUÍ MISMO» TAMBIÉN EN BORRADOR (decisión del fundador por botón, 8-dic
  // 17:29Z, sobre DISEÑO-1984). La Parte L NO cambia: borrador→firmado no existe y no se inventa. La
  // ficha ENCADENA las dos transiciones que ya existen (emitir → firmar) y lo hace en ese orden solo
  // DESPUÉS de que el cliente haya firmado en el pad: si se echa atrás, el albarán sigue en borrador
  // (`albaranDetailView.js`, `btnFirmarAqui`). «Emitir» se queda de primaria (SCRUM-1983 explica su
  // porqué), así que la firma entra de secundaria y, con el tope de dos, «Descargar PDF» del BORRADOR
  // pasa al «⋮»: el papel que se entrega es el emitido o el firmado, y en esos dos sigue a la vista.
  { id: 'btnFirmarAqui',    destinos: { borrador: 'secundaria', emitido: 'secundaria', firmado: 'oculta' } },
  { id: 'btnPdf',           destinos: { borrador: 'overflow',   emitido: 'secundaria', firmado: 'secundaria' } },
  { id: 'btnWhatsApp',      destinos: { borrador: 'oculta',     emitido: 'oculta',     firmado: 'secundaria' },
    requiere: 'cliente-con-whatsapp' },
  { id: 'btnEditarLineas',  destinos: { borrador: 'secundaria', emitido: 'oculta',     firmado: 'oculta' } },

  // El resto, al «⋮» (regla 3).
  //
  // SCRUM-1215 (lote 3, c.17494) · la foto NO se ofrece en `firmado`: el servidor la rechaza SIEMPRE
  // en ese estado (`POST /admin/albaranes/:id/fotos` → 409 `albaran_locked`, «Un albarán firmado
  // está congelado»). Un botón cuya única respuesta posible es un error no se pinta.
  // SCRUM-1302 (G) · y tampoco con las diez plazas llenas: su único desenlace es 409 `max_fotos`.
  { id: 'btnFoto',          destinos: { borrador: 'overflow',   emitido: 'overflow',   firmado: 'oculta' },
    requiere: 'caben-fotos' },
  { id: 'btnVerTrabajo',    destinos: { borrador: 'overflow',   emitido: 'overflow',   firmado: 'overflow' } },
  // SCRUM-302 · DUPLICAR. En una reforma de tres semanas cada dia es un parte: duplicar el de
  // ayer y ajustar cantidades ahorra casi todo el trabajo. Va al «⋮» en los TRES estados —
  // tambien en 'firmado', que es justo el caso normal: se duplica el parte de ayer, ya cerrado.
  // Que se lleva y que NO lo decide `albaranDuplicado.ts`, no esta tabla.
  { id: 'btnDuplicar',      destinos: { borrador: 'overflow',   emitido: 'overflow',   firmado: 'overflow' } },
];

if (typeof window !== 'undefined') {
  window.ALBARAN_ACTION_REGISTRY = ALBARAN_ACTION_REGISTRY;
  window.ALBARAN_STATES = ALBARAN_STATES;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ALBARAN_ACTION_REGISTRY, ALBARAN_STATES };
}
