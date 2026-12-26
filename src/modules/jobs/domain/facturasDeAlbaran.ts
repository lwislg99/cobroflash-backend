// src/modules/jobs/domain/facturasDeAlbaran.ts — SCRUM-2016, punto 3
//
// LAS FACTURAS DE ALBARÁN SIN PRESUPUESTO, Y QUÉ PARTE DE CADA UNA ES DE CADA TRABAJO.
//
// Decisión del fundador (SCRUM-2016 c.23713): cuentan como las demás en el trabajo —facturado, cobrado
// y falta por cobrar—, y una recapitulativa «cuenta en cada trabajo solo su parte».
//
// Son dos emisiones, las dos con `quoteId: null`, y cada una deja su propia marca:
//   · la RECAPITULATIVA (`C7-recapitulativa`) marca sus albaranes (`Albaran.invoiceId`), y esos
//     albaranes pueden ser de VARIOS trabajos;
//   · la PARCIAL (`C7-parcial`) escribe el libro (`AlbaranLineaFacturada`): un albarán, un trabajo.
// La tercera de albarán (`C7-albaran`) lleva el presupuesto en `quoteId`: ya llega con las facturas de
// los presupuestos, y aquí se deja fuera (`quoteId: null` en la consulta).
//
// Al ANULAR una factura, o al RECTIFICARLA ENTERA, la ruta suelta las dos marcas (SCRUM-153/170/2195): no
// llega aquí; la ficha la enseña por `facturasSoltadas`. La rectificativa PARCIAL sí llega: la une
// `rectifiesId`, y se reparte con los mismos pesos que la original.
//
// 🔴 Quien sume dinero de un trabajo suma `parteDelTrabajo`, NUNCA `total` (que es la factura entera).
//
// ⛔ SOLO LECTURA (regla 40): sigue las marcas que escriben los emisores. 🔴 REGLA 2: todas las lecturas
// llevan el `merchantId` del trabajo, y al repartir se comprueba otra vez.
import { Prisma, type PrismaClient } from '@prisma/client';

type LectorDeAlbaranes = Pick<PrismaClient, 'albaran' | 'albaranLineaFacturada' | 'invoice'>;

export const SELECT_FACTURA_DE_ALBARAN = {
  id: true, merchantId: true, status: true, total: true, createdAt: true, rectifiesId: true, quoteId: true,
  type: true, // SCRUM-2139
} as const;
/** Una factura de albarán vista desde UN trabajo: `total` es la factura entera; `parteDelTrabajo`, lo suyo. */
export type FacturaDeAlbaran =
  Prisma.InvoiceGetPayload<{ select: typeof SELECT_FACTURA_DE_ALBARAN }> & { parteDelTrabajo: Prisma.Decimal };

/** Lo que pesa un albarán en su factura: sus líneas con IVA, sin redondear (cantidad × precio × (100 + IVA)). */
export function pesoDelAlbaran(lineas: unknown): Prisma.Decimal {
  let peso = new Prisma.Decimal(0);
  for (const l of Array.isArray(lineas) ? lineas : []) {
    const cifra = (v: unknown) => new Prisma.Decimal(Number(v) || 0); // como la emisión: lo ilegible es 0
    peso = peso.plus(cifra(l?.cantidad).times(cifra(l?.precioUnitario)).times(cifra(l?.tipoIva).plus(100)));
  }
  return peso;
}

/**
 * Reparte el total de una factura entre los trabajos que la forman, en proporción a su peso y al
 * céntimo: cada uno se queda con sus céntimos enteros y los que sobran van, de uno en uno, a quien más
 * fracción perdió (a igualdad, al trabajo de id menor). 🔴 La suma de las partes ES el total, siempre:
 * redondear cada parte por su lado pierde o inventa céntimos de una factura ya emitida.
 *
 * Con pesos que suman cero se reparte a partes iguales. La emisión no lo permite (exige importe), pero
 * dividir por cero dejaría sin dinero a todos los trabajos de esa factura.
 */
export function repartirEntreTrabajos(total: Prisma.Decimal, pesos: Map<number, Prisma.Decimal>): Map<number, Prisma.Decimal> {
  const trabajos = [...pesos.keys()].sort((a, b) => a - b);
  const centimos = new Prisma.Decimal(total).times(100).round();
  const signo = centimos.isNegative() ? -1 : 1; // la rectificativa se reparte igual que su original
  const suma = trabajos.reduce((s, id) => s.plus(pesos.get(id)!), new Prisma.Decimal(0));
  const exactos = trabajos.map((id) => {
    const exacto = suma.isZero()
      ? centimos.abs().div(trabajos.length)
      : centimos.abs().times(pesos.get(id)!).div(suma);
    return { id, enteros: exacto.floor(), resto: exacto.minus(exacto.floor()) };
  });
  const sobran = centimos.abs().minus(exactos.reduce((s, e) => s.plus(e.enteros), new Prisma.Decimal(0))).toNumber();
  const conUnoMas = new Set(
    [...exactos].sort((a, b) => b.resto.comparedTo(a.resto) || a.id - b.id).slice(0, sobran).map((e) => e.id),
  );
  return new Map(exactos.map((e) => [e.id, e.enteros.plus(conUnoMas.has(e.id) ? 1 : 0).times(signo).div(100)]));
}

/**
 * LA LECTURA, para uno o para muchos trabajos: cuatro consultas como mucho, crezca o no la lista.
 * Un trabajo sin facturas de albarán no está en el mapa.
 */
export async function facturasDeAlbaran(
  db: LectorDeAlbaranes,
  trabajos: Array<{ id: number; merchantId: number }>,
): Promise<Map<number, FacturaDeAlbaran[]>> {
  const salida = new Map<number, FacturaDeAlbaran[]>();
  if (trabajos.length === 0) return salida;
  const merchantId = { in: [...new Set(trabajos.map((t) => t.merchantId))] }; // regla 2, en las cuatro

  const propios = await db.albaran.findMany({
    where: { merchantId, jobId: { in: trabajos.map((t) => t.id) } },
    select: { id: true, merchantId: true, jobId: true, invoiceId: true },
  });
  if (propios.length === 0) return salida;
  const libro = await db.albaranLineaFacturada.findMany({
    where: { merchantId, albaranId: { in: propios.map((a) => a.id) } },
    select: { albaranId: true, merchantId: true, invoiceId: true },
  });

  const recapitulativas = [...new Set(propios.flatMap((a) => (a.invoiceId == null ? [] : [a.invoiceId])))];
  const marcadas = [...new Set([...recapitulativas, ...libro.map((l) => l.invoiceId)])];
  if (marcadas.length === 0) return salida;

  const [facturas, hermanos] = await Promise.all([
    db.invoice.findMany({
      where: { merchantId, quoteId: null, OR: [{ id: { in: marcadas } }, { rectifiesId: { in: marcadas } }] },
      select: SELECT_FACTURA_DE_ALBARAN,
    }),
    // TODOS los albaranes de esas recapitulativas, también los de trabajos que no se han pedido: sin
    // ellos no se sabe qué parte es de cada uno.
    recapitulativas.length === 0 ? Promise.resolve([]) : db.albaran.findMany({
      where: { merchantId, invoiceId: { in: recapitulativas } },
      select: { merchantId: true, jobId: true, invoiceId: true, lineas: true },
    }),
  ]);

  // Cuánto pesa cada trabajo en cada factura marcada.
  const pesos = new Map<number, { merchantId: number; porTrabajo: Map<number, Prisma.Decimal> }>();
  const apuntar = (invoiceId: number, deQuien: number, jobId: number, peso: Prisma.Decimal) => {
    const f = pesos.get(invoiceId) ?? { merchantId: deQuien, porTrabajo: new Map<number, Prisma.Decimal>() };
    if (f.merchantId !== deQuien) return;
    f.porTrabajo.set(jobId, (f.porTrabajo.get(jobId) ?? new Prisma.Decimal(0)).plus(peso));
    pesos.set(invoiceId, f);
  };
  for (const a of hermanos) apuntar(a.invoiceId!, a.merchantId, a.jobId, pesoDelAlbaran(a.lineas));
  // La parcial es de UN albarán, luego de UN trabajo: es entera suya, y su peso no reparte nada.
  const porAlbaran = new Map(propios.map((a) => [a.id, a]));
  for (const l of libro) {
    const a = porAlbaran.get(l.albaranId);
    if (a && a.merchantId === l.merchantId) apuntar(l.invoiceId, a.merchantId, a.jobId, new Prisma.Decimal(1));
  }

  const pedidos = new Map(trabajos.map((t) => [t.id, t.merchantId]));
  for (const f of [...facturas].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id)) {
    const suyo = pesos.get(f.rectifiesId ?? f.id);
    if (!suyo || suyo.merchantId !== f.merchantId) continue;
    for (const [jobId, parteDelTrabajo] of repartirEntreTrabajos(f.total, suyo.porTrabajo)) {
      if (pedidos.get(jobId) !== f.merchantId) continue;
      salida.set(jobId, [...(salida.get(jobId) ?? []), { ...f, parteDelTrabajo }]);
    }
  }
  return salida;
}

/** Los trabajos a los que toca una factura de albarán (los de una recapitulativa pueden ser varios). */
export async function trabajosDeLaFacturaDeAlbaran(
  db: Pick<PrismaClient, 'albaran' | 'albaranLineaFacturada'>,
  invoiceId: number,
  merchantId: number,
): Promise<number[]> {
  const libro = await db.albaranLineaFacturada.findMany({ where: { merchantId, invoiceId }, select: { albaranId: true } }); // regla 2
  const albaranes = await db.albaran.findMany({
    where: { merchantId, OR: [{ invoiceId }, { id: { in: libro.map((l) => l.albaranId) } }] }, // regla 2
    select: { jobId: true },
  });
  return [...new Set(albaranes.map((a) => a.jobId))].sort((a, b) => a - b);
}
