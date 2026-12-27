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

/** El número, la fecha y el `id` con el que se abre. Lo que cabe en una fila que cuelga de otro documento. */
export function facturaEnUnaFila(f: Fila) {
  return { id: f.id, number: f.number, createdAt: f.createdAt };
}

/** El cliente que lleva escrito la factura y, si es anterior a que se escribiera, el de la ficha. */
function clienteDe(f: Fila) {
  const vivo = f.customer as Fila | null | undefined;
  return {
    customerName: f.customerName ?? null, customerPhone: f.customerPhone ?? null, customerEmail: f.customerEmail ?? null,
    customer: vivo ? { id: vivo.id, name: vivo.name, phone: vivo.phone, email: vivo.email } : null,
  };
}

/** Una factura de la LISTA: número, fecha y cliente. */
export function facturaDeListaSinDinero(f: Fila) {
  return { ...facturaEnUnaFila(f), ...clienteDe(f) };
}

/**
 * Las líneas: concepto y cantidad. Las que YaQu añade para restar dinero —el descuento global y los anticipos ya
 * facturados— no son trabajo hecho: no salen, y así tampoco sale el tipo de IVA que llevan escrito en el concepto.
 * Se reconocen por su texto, que escriben `invoiceLines.service.ts` y `finalInvoice.service.ts`, y no por el signo: en
 * una rectificativa van en negativo todas.
 */
function soloEsDinero(l: Fila): boolean {
  const concepto = String(l.concept ?? '');
  return concepto === 'Descuento global' || concepto.startsWith('Menos anticipo facturado ');
}

function lineasSinDinero(lines: unknown) {
  if (!Array.isArray(lines)) return [];
  return lines
    .filter((l): l is Fila => !!l && typeof l === 'object' && !soloEsDinero(l as Fila))
    .map((l) => (l.apartado === true ? { concept: l.concept, apartado: true } : { concept: l.concept, qty: l.qty }));
}

/**
 * La FICHA: lo de la lista y sus conceptos. `demo` es la marca de agua, que no puede faltar en ninguna pantalla, y
 * `asignados`, quién la lleva: nombres, que el operario ya leía (SCRUM-597).
 */
export function facturaDeFichaSinDinero(f: Fila) {
  return { ...facturaDeListaSinDinero(f), demo: f.demo === true, asignados: f.asignados, lines: lineasSinDinero(f.lines) };
}
