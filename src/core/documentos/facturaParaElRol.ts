// src/core/documentos/facturaParaElRol.ts — SCRUM-1762am
//
// QUÉ SALE DE UNA FACTURA PARA QUIEN NO VE EL DINERO. La hermana de `accesoALaFactura.ts`: aquella dice CUÁLES, ésta QUÉ.
// Decisión del fundador (27-dic-2026, SCRUM-1656; propuesta en SCRUM-1762 c.25191): el operario ve sus facturas sin
// precio y sin PDF.
//
// 🔴 ES UNA LISTA DE LO QUE SÍ SALE, no de lo que se quita. `Invoice` tiene columnas de dinero que no se llaman así
// (`qrData` lleva el importe, `payToken` abre la página del cobro, `dueDate` dice que se debe), y una columna nueva
// nacería viajando. Aquí nace tapada: para que salga, alguien tiene que venir a escribirla.
//
// Quién ve el dinero lo dice `veEconomiaDelNegocio` (lista blanca): un rol que no se reconoce recibe esto.

type Fila = Record<string, unknown>;

/**
 * QUÉ DOCUMENTO ES, con las tres palabras de `tipoDeFactura` (jobDocsReparto.js). Sin esto una rectificativa llega con
 * los mismos conceptos y cantidades que la factura que corrige, y se lee como otro trabajo.
 */
function queDocumentoEs(f: Fila): 'rectificativa' | 'justificante' | 'factura' {
  if (f.type === 'R1') return 'rectificativa';
  return f.type === 'JUST' || String(f.number ?? '').startsWith('J-') ? 'justificante' : 'factura';
}

/**
 * El número, la fecha, el `id` con el que se abre, qué documento es y si está anulada. Lo que cabe en una fila que
 * cuelga de otro documento. ⚠️ `anulada` es sí o no: el estado tal cual diría también si está cobrada. Quien llame
 * tiene que traer `type` y `status` de la base.
 */
export function facturaEnUnaFila(f: Fila) {
  return { id: f.id, number: f.number, createdAt: f.createdAt, documento: queDocumentoEs(f), anulada: f.status === 'annulled' };
}

/** El cliente que lleva escrito la factura y, si es anterior a que se escribiera, el de la ficha. */
function clienteDe(f: Fila) {
  const vivo = f.customer as Fila | null | undefined;
  return {
    customerName: f.customerName ?? null, customerPhone: f.customerPhone ?? null, customerEmail: f.customerEmail ?? null,
    customer: vivo ? { id: vivo.id, name: vivo.name, phone: vivo.phone, email: vivo.email } : null,
  };
}

/** Una factura de la LISTA: su fila y el cliente. */
export function facturaDeListaSinDinero(f: Fila) {
  return { ...facturaEnUnaFila(f), ...clienteDe(f) };
}

/**
 * Las líneas: concepto y cantidad. Las que YaQu añade para restar dinero —el descuento global y los anticipos ya
 * facturados— no son trabajo hecho: no salen, y así tampoco sale el tipo de IVA que llevan escrito en el concepto.
 * Se reconocen por su texto, que escriben `invoiceLines.service.ts` y `finalInvoice.service.ts`, Y por el signo: restan.
 * Así se queda a la vista la que alguien escribió a mano con un texto parecido. La rectificativa le da la vuelta al
 * precio de todas (no a la cantidad), y ahí la que restaba suma.
 * ⚠️ LÍMITE: «Descuento global» escrita a mano y en negativo es igual a la de YaQu, y tampoco sale.
 *
 * La rectificativa de una factura sin líneas lleva una sola, con el total y el número de la original: tampoco es trabajo,
 * y nombraría una factura que quizá no pueda abrir.
 */
function soloEsDinero(l: Fila, esRectificativa: boolean): boolean {
  const concepto = String(l.concept ?? '');
  if (esRectificativa && concepto.startsWith('Rectificación de la factura ')) return true;
  const suma = Number(l.price) * (esRectificativa ? -1 : 1) > 0;
  if (suma) return false;
  if (concepto === 'Descuento global') return true;
  return concepto.startsWith('Menos anticipo facturado ') && / \([0-9-]{10}\)/.test(concepto); // «… F-0007 (2026-12-01)»
}

function lineasSinDinero(lines: unknown, esRectificativa: boolean) {
  if (!Array.isArray(lines)) return [];
  return lines
    .filter((l): l is Fila => !!l && typeof l === 'object' && !soloEsDinero(l as Fila, esRectificativa))
    .map((l) => (l.apartado === true ? { concept: l.concept, apartado: true } : { concept: l.concept, qty: l.qty }));
}

/**
 * La FICHA: lo de la lista y sus conceptos. `demo` es la marca de agua, que no puede faltar en ninguna pantalla, y
 * `asignados`, quién la lleva: nombres, que el operario ya leía (SCRUM-597).
 */
export function facturaDeFichaSinDinero(f: Fila) {
  return { ...facturaDeListaSinDinero(f), demo: f.demo === true, asignados: f.asignados, lines: lineasSinDinero(f.lines, f.type === 'R1') };
}
