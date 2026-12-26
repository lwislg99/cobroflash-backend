// src/modules/jobs/domain/facturasPorSuDocumento.ts — SCRUM-2015 (BUG del PILOTO)
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// LAS FACTURAS QUE LLEGAN AL TRABAJO POR SU DOCUMENTO, Y NO POR SU PRESUPUESTO.
//
// Medido por S4 el 10-dic-2026 (+qa/46, trabajo 77): la F260006, emitida desde «Factura del trabajo»
// (SCRUM-1980), no salía en la ficha del trabajo (`invoices: []`). La ficha juntaba solo las facturas
// de los PRESUPUESTOS del trabajo (`Invoice.quoteId`), y hay dos emisiones que nacen SIN presupuesto
// y escriben `quoteId: null`:
//   · la factura del TRABAJO (`C7-trabajo`, `facturaDelTrabajo.ts`) marca sus partes
//     (`ParteTrabajo.invoiceId`) y sus gastos (`Expense.invoiceId`);
//   · la factura del PARTE (`C7-parte`, `facturaDesdeParte.ts`) marca su parte.
// Esas marcas son lo ÚNICO que ata esas facturas a su trabajo: `Invoice` no tiene relación con
// `Job`, ni con `ParteTrabajo`, ni con `Expense` (columnas sueltas). Aquí se leen.
//
// ⛔ SOLO LECTURA (regla 40). Nada de aquí escribe ni toca cómo se emite: las marcas las escriben los
// emisores, en la misma transacción que emiten, y esto solo las sigue.
//
// ── POR QUÉ LA RECTIFICATIVA VA DENTRO ─────────────────────────────────────────────────────
// La R1 de una factura de presupuesto ya entra sola (copia su `quoteId`). La de una de éstas solo la
// une `rectifiesId`. Sin ella en la lista, la pantalla no sabe que la original está rectificada
// (`facturasVigentes`, SCRUM-1272) y la seguiría contando como facturada. Es el mismo criterio que la
// puerta de las facturas del técnico (`accesoALaFactura.ts`: «la rectificativa de una suya es suya»).
//
// ── LO QUE NO ENTRA, Y POR QUÉ (resto declarado en docs/master/SCRUM-2015.md) ──────────────
// Las facturas de ALBARÁN sin presupuesto (`C7-parcial` y `C7-recapitulativa`). La recapitulativa
// junta albaranes de VARIOS trabajos en una sola factura: ponerla entera en la ficha de cada uno
// contaría el mismo importe varias veces. Eso es una decisión de producto, no una lectura.
//
// 🔴 REGLA 2 en las tres lecturas: todas llevan el `merchantId` del trabajo, y al repartir se vuelve a
// comprobar que la factura es del merchant del trabajo. Una marca que apunte fuera no trae nada.
import { Prisma, type PrismaClient } from '@prisma/client';

/** Lo que este módulo le pide a la base: solo leer partes, gastos y facturas. */
type LectorDeFacturas = Pick<PrismaClient, 'parteTrabajo' | 'expense' | 'invoice'>;

/** Lo mínimo de cada factura para la lista y el dinero (lo que ya pedía `QUOTE_SELECT.Invoice`).
 * `quoteId` (SCRUM-2016): el cobrado del trabajo ya suma las de sus presupuestos; con él se salta la
 * que llega también por un parte o un gasto, para no contarla dos veces. */
const SELECT_FACTURA_POR_DOCUMENTO = {
  id: true, merchantId: true, status: true, total: true, createdAt: true, rectifiesId: true, quoteId: true,
  type: true, // SCRUM-2139
} as const;
export type FacturaPorDocumento = Prisma.InvoiceGetPayload<{ select: typeof SELECT_FACTURA_POR_DOCUMENTO }>;

/**
 * SCRUM-2139 · ¿cuenta en «{x} en facturas», el pie de «Por cobrar» de Trabajos? Un justificante sin
 * cobrar no: no es una factura, y ni el listado de Facturas ni el Inicio lo cuentan. El COBRADO sí se
 * queda: también está en `totalCobrado`, y el pie resta uno del otro. El eje y el chip no usan esto.
 * Vive aquí y no en `jobs.routes.ts` porque aquél emite facturas y no nombra este tipo (SCRUM-1260c).
 */
export function cuentaEnFacturas(inv: { type: string; status: string }): boolean {
  return inv.type !== 'JUST' || inv.status === 'paid';
}

/** Lo que hace falta de una factura para sumarla en el dinero de un trabajo. */
export interface FacturaDelDinero {
  id: number;
  status: string;
  total: Prisma.Decimal | string | number;
  createdAt: Date;
  type: string;
  /** Solo en las de albarán (`facturasDeAlbaran`): lo que cuenta en este trabajo. */
  parteDelTrabajo?: Prisma.Decimal;
}

/**
 * SCRUM-363 · lo FACTURADO del Trabajo: suma de sus facturas. (Vivía en `jobs.routes.ts`; SCRUM-2150 la trae
 * aquí porque el Inicio necesita la misma cuenta y aquel fichero solo exporta su router, SCRUM-982.)
 *
 * Es el segundo candidato a importe de referencia, y existe porque el primero puede no estar: un
 * Trabajo sin presupuesto (SCRUM-51) no tiene `totalAceptado`, pero si se le ha emitido factura,
 * ESA es la cifra contra la que su cobro significa algo.
 *
 * 🔴 SCRUM-2016 p.2 · SIN LAS ANULADAS. Hasta aquí se sumaban todas, anuladas incluidas, porque lo
 * facturado solo decidía si HABÍA eje. Desde la opción A del fundador (c.23713) el eje es el MAYOR de lo
 * aceptado y lo facturado, y una anulada contada subiría «lo que falta por cobrar» con un dinero que
 * nadie debe. Es lo mismo que suma la pantalla (`facturasVigentes`, jobCobroHuecos.js, SCRUM-1272): la
 * R1 viene con el total negado y netea su original sola; la anulada se salta.
 *
 * 🔴 SCRUM-2015 → SCRUM-2016 · ENTRAN TODAS LAS DEL TRABAJO (`facturasDelTrabajo`), no solo las de
 * presupuesto. SCRUM-2015 las dejó fuera a propósito porque el COBRADO no veía las de parte y trabajo,
 * y dejó escrito que cuando las viera esta función las recibiría en las dos llamadas. SCRUM-2016 p.1
 * (#3627) hizo que `recalcJobCobradoForJob` las sume: ya las ve. Lo fijan
 * `tests/scrum2015-factura-en-la-ficha` (el trabajo sin presupuesto) y `tests/scrum2016b-…`.
 *
 * 🔴 SCRUM-2016c · DE CADA FACTURA, LO QUE ES DE ESTE TRABAJO (`parteDelTrabajo`), y el total solo si no
 * hay reparto. Una recapitulativa sumada entera en cada trabajo contaría el mismo dinero varias veces. Se
 * suma en `Decimal`: con `Number`, el céntimo de coma flotante haría «Parcial» un trabajo cobrado entero.
 */
export function totalFacturadoDe(facturas: FacturaDelDinero[]): number {
  let total = new Prisma.Decimal(0);
  for (const inv of facturas) {
    if (String(inv?.status ?? '').toLowerCase() === 'annulled') continue;
    total = total.plus(inv?.parteDelTrabajo ?? inv?.total ?? 0);
  }
  return total.toNumber();
}

/** Un trabajo y los presupuestos por los que le llegan los gastos históricos (`job_id` NULL, SCRUM-1898). */
interface TrabajoALeer{ id: number; merchantId: number; quoteIds: number[] }

/** Una marca de factura en un documento del trabajo (parte o gasto). */
interface MarcaDeFactura{ invoiceId: number | null }

/** Los ids que marcan unos documentos: sin nulos, sin repetir y ascendentes. */
function idsMarcados(...listas: MarcaDeFactura[][]): number[] {
  const ids = new Set<number>();
  for (const l of listas) for (const m of l) if (m.invoiceId != null) ids.add(m.invoiceId);
  return [...ids].sort((a, b) => a - b);
}

/** Las facturas con esos ids y sus rectificativas, del merchant (regla 2). */
function whereFacturasMarcadas(merchantId: number | { in: number[] }, ids: number[]): Prisma.InvoiceWhereInput {
  return { merchantId, OR: [{ id: { in: ids } }, { rectifiesId: { in: ids } }] };
}

/**
 * Junta listas de facturas: UNA vez cada una —una factura puede llegar por el presupuesto Y por el
 * parte, o por el parte Y el gasto— y por fecha (luego id, para que el orden no lo decida la base).
 */
export function juntarFacturas<T extends { id: number; createdAt: Date | string }>(...listas: T[][]): T[] {
  const vistas = new Map<number, T>();
  for (const l of listas) for (const f of l) if (!vistas.has(f.id)) vistas.set(f.id, f);
  return [...vistas.values()].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() || a.id - b.id,
  );
}

/** ¿Es este gasto de este trabajo? El criterio de `orDeLosGastosDelTrabajo` (SCRUM-1898), sobre una fila. */
function gastoDelTrabajo(g: { jobId: number | null; quoteId: number | null }, t: TrabajoALeer): boolean {
  return g.jobId === t.id || (g.quoteId != null && t.quoteIds.includes(g.quoteId));
}

/**
 * LA LECTURA, para uno o para muchos trabajos (la ficha pasa uno; la lista, sus 200 filas): siempre
 * TRES consultas como mucho, crezca o no la lista (el N+1 que SCRUM-58 quitó).
 *
 * `partesLeidos`: si quien llama ya leyó los partes de UN trabajo (la ficha los lee para pintarlos,
 * y SCRUM-1671 fija que se leen una vez), se le pasan y no se vuelven a pedir. Solo vale con un
 * trabajo: esas filas no dicen de qué trabajo son, las acota la consulta que las leyó.
 */
export async function facturasPorSuDocumento(
  db: LectorDeFacturas,
  trabajos: TrabajoALeer[],
  partesLeidos?: MarcaDeFactura[],
): Promise<Map<number, FacturaPorDocumento[]>> {
  const salida = new Map<number, FacturaPorDocumento[]>();
  if (trabajos.length === 0) return salida;
  if (partesLeidos && trabajos.length !== 1) throw new Error('facturasPorSuDocumento: partes leídos con más de un trabajo');

  const jobIds = trabajos.map((t) => t.id);
  const merchants = [...new Set(trabajos.map((t) => t.merchantId))];
  const quoteIds = [...new Set(trabajos.flatMap((t) => t.quoteIds))];

  const [partes, gastos] = await Promise.all([
    partesLeidos
      ? Promise.resolve(partesLeidos.map((p) => ({ invoiceId: p.invoiceId, jobId: jobIds[0], merchantId: merchants[0] })))
      : db.parteTrabajo.findMany({
          where: { merchantId: { in: merchants }, jobId: { in: jobIds }, invoiceId: { not: null } }, // regla 2
          select: { jobId: true, merchantId: true, invoiceId: true },
        }),
    db.expense.findMany({
      where: {
        merchantId: { in: merchants }, invoiceId: { not: null }, // regla 2
        OR: [{ jobId: { in: jobIds } }, ...(quoteIds.length ? [{ quoteId: { in: quoteIds } }] : [])],
      },
      select: { jobId: true, quoteId: true, merchantId: true, invoiceId: true },
    }),
  ]);

  // Qué facturas marca cada trabajo, comprobando que la marca es de SU merchant.
  const marcadasPor = new Map<number, Set<number>>();
  for (const t of trabajos) {
    const ids = idsMarcados(
      partes.filter((p) => p.jobId === t.id && p.merchantId === t.merchantId),
      gastos.filter((g) => g.merchantId === t.merchantId && gastoDelTrabajo(g, t)),
    );
    if (ids.length) marcadasPor.set(t.id, new Set(ids));
  }
  const todas = [...new Set([...marcadasPor.values()].flatMap((s) => [...s]))];
  if (todas.length === 0) return salida;

  const facturas = await db.invoice.findMany({
    where: whereFacturasMarcadas({ in: merchants }, todas),
    select: SELECT_FACTURA_POR_DOCUMENTO,
  });

  for (const t of trabajos) {
    const suyas = marcadasPor.get(t.id);
    if (!suyas) continue;
    const lista = facturas.filter((f) => f.merchantId === t.merchantId
      && (suyas.has(f.id) || (f.rectifiesId != null && suyas.has(f.rectifiesId))));
    if (lista.length) salida.set(t.id, juntarFacturas(lista));
  }
  return salida;
}
