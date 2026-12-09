// src/modules/jobs/domain/facturableDelTrabajo.ts — SCRUM-1980 Fase 1 (S1)
//
// «poder abrir una factura de todo el trabajo o con todos los partes y gastos… y si tienes varios
// partes poder seleccionar los que quieres añadir a la factura y al presupuesto» (fundador, 8-dic).
// Diseño: DISEÑO-1980.md §3 y §4.1. Esta pieza es la «S1-a»: QUÉ se puede elegir de un trabajo.
//
// LA REGLA VIVE AQUÍ Y SOLO AQUÍ (canon SCRUM-831): la pantalla de selección solo la pinta. Un parte
// es seleccionable si (§3, en este orden, y el primer motivo que falla es el que se dice):
//   1. `estado = firmado`                                   → si no, `sin_firmar`
//   2. `invoiceId = null`                                   → si no, `facturado` (+ su factura)
//   3. ningún albarán salió de él (`Albaran.parteId`)       → si no, `en_albaran` (+ ese albarán)
//      — facturado o no: si ya salió hacia un albarán, su camino de cobro es ése (§1.6)
//   4. todas sus líneas con precio e IVA                    → si no, `sin_precio`
//   5. el mismo cliente que el trabajo                      → si no, `otro_cliente`
//
// ⛔ SOLO LECTURA. Nada de aquí escribe: el presupuesto nace en BORRADOR en el editor de siempre
// (`quotes-new`) y los partes NO se marcan (§3: un presupuesto no cobra, como en SCRUM-915b).
// `lineasDelParteParaFactura` y `calcVatBreakdown` se IMPORTAN tal cual, sin tocarlos (regla 38):
// la línea que aquí se enseña es la misma que la factura del parte (SCRUM-1780) emitiría, y su
// importe sale del mismo motor de IVA.
//
// ⛔ SIN TEXTO DE USUARIO (regla 39): los motivos viajan como CÓDIGO; los rótulos son del front.
import { prisma } from '../../../core/db/prisma';
import { lineasDelParteParaFactura } from '../../invoicing/domain/facturaDesdeParte';
import { calcVatBreakdown } from '../../invoicing/domain/vat.service';
import { listExpenses } from '../../expenses/domain/expenses.service';
import { dondeEstanValorados } from '../../expenses/domain/accesoAlGasto';

const MOTIVOS_NO_SELECCIONABLE =['sin_firmar', 'facturado', 'en_albaran', 'sin_precio', 'otro_cliente'] as const;
export type MotivoNoSeleccionable = (typeof MOTIVOS_NO_SELECCIONABLE)[number];

export interface LineaDeDocumento { concept: string; qty: number; price: number; tax: number }
export interface DocumentoQueLaTiene { tipo: 'factura' | 'albaran'; id: number; numero: string }

export interface ParteFacturable {
  id: number;
  numero: string;
  fecha: Date | string;
  nLineas: number;
  /** Las líneas que irían al documento (`{concept, qty, price, tax}`, tax en fracción). `null` sin precios. */
  lineas: LineaDeDocumento[] | null;
  /** Importes del parte, del mismo motor que la factura. `null` si el parte no tiene precios. */
  base: number | null;
  ivaPorTipo: Array<{ tipo: number; base: number; cuota: number }> | null;
  total: number | null;
  seleccionable: boolean;
  motivo?: MotivoNoSeleccionable;
  documento?: DocumentoQueLaTiene;
}

export interface GastoFacturable {
  id: number;
  concept: string;
  fecha: Date | string | null;
  /** El coste de referencia: la base si el jefe la tiene; si no, el importe del ticket (`deTicket`). */
  coste: number | null;
  deTicket: boolean;
  /** Dónde está ya valorado (`dondeEstanValorados`, SCRUM-1898b). `null` = libre para el presupuesto. */
  valoradoEn: unknown;
  /**
   * SCRUM-1980 F2 · la factura que ya lo cobró (`Expense.invoiceId`, que escribe SOLO la factura del
   * trabajo). `null` = nadie lo ha facturado. Un gasto facturado no se elige NI para la factura NI para
   * el presupuesto: ya está cobrado.
   */
  facturadoEn: DocumentoQueLaTiene | null;
}

export interface FacturableDelTrabajo {
  partes: ParteFacturable[];
  gastos: GastoFacturable[];
  /** Para el aviso (no bloquea): lo que el trabajo ya tiene facturado, venga de donde venga. */
  yaFacturadoDelTrabajo: { importe: number; n: number };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Mano de obra primero, luego materiales (el orden de `renderParte`); dentro, el orden guardado. */
function ordenDeBloque(bloque: unknown): number {
  return bloque === 'mano_obra' ? 0 : bloque === 'materiales' ? 1 : 2;
}

/** Las líneas del parte en el orden del documento. Sin precio o IVA en alguna, `null` (no se elige a medias). */
function lineasDelParteEnOrden(lineas: unknown): LineaDeDocumento[] | null {
  const filas = Array.isArray(lineas) ? lineas : [];
  const ordenadas = filas
    .map((l, i) => ({ l, i }))
    .sort((a, b) => ordenDeBloque(a.l?.bloque) - ordenDeBloque(b.l?.bloque) || a.i - b.i)
    .map((x) => x.l);
  return lineasDelParteParaFactura(ordenadas);
}

/** Base, IVA por tipo y total de unas líneas, con `calcVatBreakdown` (el motor de la factura). */
function importesDeLineas(lineas: LineaDeDocumento[]) {
  const d = calcVatBreakdown(lineas);
  return {
    base: d.base,
    ivaPorTipo: d.entries.map((e) => ({ tipo: e.rate, base: e.base, cuota: e.cuota })),
    total: round2(d.base + d.cuota),
  };
}

/** El coste de un gasto: la BASE si la hay; si no, el importe del ticket. Mismo criterio que `costeDelGasto` (gastosEnElEditor.js). */
function costeDelGasto(g: { baseAmount?: unknown; amount?: unknown }): { coste: number | null; deTicket: boolean } {
  const crudo = g.baseAmount;
  const base = crudo === null || crudo === undefined || crudo === '' ? NaN : Number(crudo);
  if (Number.isFinite(base) && base >= 0) return { coste: base, deTicket: false };
  const a = Number(g.amount);
  return Number.isFinite(a) && a >= 0 ? { coste: a, deTicket: true } : { coste: null, deTicket: true };
}

/**
 * LA REGLA de §3, pura. Recibe lo ya leído (todo de ESTE merchant y de ESTE trabajo) y decide.
 * `albaranDelParte`: parteId → el albarán que salió de él. `facturas`: invoiceId → su número.
 */
function parteFacturable(
  p: { id: number; numero: string; fecha: Date | string; estado: string; invoiceId: number | null; customerId: number | null; lineas: unknown },
  ctx: { customerIdDelTrabajo: number | null; albaranDelParte: Map<number, { id: number; numero: string }>; facturas: Map<number, string> },
): ParteFacturable {
  const lineas = lineasDelParteEnOrden(p.lineas);
  const importes = lineas ? importesDeLineas(lineas) : null;
  const fila: ParteFacturable = {
    id: p.id,
    numero: p.numero,
    fecha: p.fecha,
    nLineas: Array.isArray(p.lineas) ? p.lineas.length : 0,
    lineas,
    base: importes ? importes.base : null,
    ivaPorTipo: importes ? importes.ivaPorTipo : null,
    total: importes ? importes.total : null,
    seleccionable: false,
  };
  if (p.estado !== 'firmado') return { ...fila, motivo: 'sin_firmar' };
  if (p.invoiceId != null) {
    return { ...fila, motivo: 'facturado', documento: { tipo: 'factura', id: p.invoiceId, numero: ctx.facturas.get(p.invoiceId) ?? '' } };
  }
  const alb = ctx.albaranDelParte.get(p.id);
  if (alb) return { ...fila, motivo: 'en_albaran', documento: { tipo: 'albaran', id: alb.id, numero: alb.numero } };
  if (!lineas || lineas.length === 0) return { ...fila, motivo: 'sin_precio' };
  // 🔴 Un parte sin cliente NO es «del mismo cliente»: falla cerrado (no se adivina el destinatario).
  if (p.customerId == null || p.customerId !== ctx.customerIdDelTrabajo) return { ...fila, motivo: 'otro_cliente' };
  return { ...fila, seleccionable: true };
}

/**
 * La carga. Toda consulta lleva `merchantId` (regla 2): un parte, albarán, gasto o factura de otro
 * negocio con el mismo número de trabajo no se cuela. Quien llama ya comprobó que el trabajo es suyo.
 */
export async function facturableDelTrabajo(
  merchantId: number,
  job: { id: number; quoteId: number | null; customerId: number | null },
): Promise<FacturableDelTrabajo> {
  const partesRaw = await prisma.parteTrabajo.findMany({
    where: { merchantId, jobId: job.id },
    orderBy: [{ fecha: 'asc' }, { id: 'asc' }],
    select: { id: true, numero: true, fecha: true, estado: true, invoiceId: true, customerId: true, lineas: true },
  });
  const parteIds = partesRaw.map((p) => p.id);
  const albaranesDeParte = parteIds.length
    ? await prisma.albaran.findMany({
        where: { merchantId, parteId: { in: parteIds } },
        orderBy: { id: 'asc' },
        select: { id: true, numero: true, parteId: true },
      })
    : [];
  const albaranDelParte = new Map<number, { id: number; numero: string }>();
  for (const a of albaranesDeParte) {
    if (a.parteId != null && !albaranDelParte.has(a.parteId)) albaranDelParte.set(a.parteId, { id: a.id, numero: a.numero });
  }

  // ── Lo ya facturado del trabajo, venga de donde venga (§2.2: presupuesto, señal, parte, albarán) ──
  const adicionales = await prisma.quote.findMany({ where: { merchantId, jobId: job.id }, select: { id: true } });
  const quoteIds = [...new Set([job.quoteId, ...adicionales.map((q) => q.id)].filter((q): q is number => q != null))];
  const albaranesDelTrabajo = await prisma.albaran.findMany({
    where: { merchantId, jobId: job.id },
    select: { id: true, invoiceId: true },
  });
  const libro = albaranesDelTrabajo.length
    ? await prisma.albaranLineaFacturada.findMany({
        where: { merchantId, albaranId: { in: albaranesDelTrabajo.map((a) => a.id) } },
        select: { invoiceId: true },
      })
    : [];
  // ── Gastos: los del trabajo por los DOS caminos (SCRUM-1898). Se leen ANTES que las facturas porque
  //    la factura que cobró un gasto (SCRUM-1980 F2) también es «lo ya facturado del trabajo».
  const gastosRaw = await listExpenses(merchantId, { delTrabajo: { jobId: job.id, quoteIds } });
  const idsGasto = gastosRaw.map((g: any) => g.id as number);
  const facturaDelGasto = new Map<number, number>();
  if (idsGasto.length) {
    const marcas = await prisma.expense.findMany({
      where: { merchantId, id: { in: idsGasto } },
      select: { id: true, invoiceId: true },
    });
    for (const m of marcas) if (m.invoiceId != null) facturaDelGasto.set(m.id, m.invoiceId);
  }

  const idsFactura = [...new Set([
    ...partesRaw.map((p) => p.invoiceId),
    ...albaranesDelTrabajo.map((a) => a.invoiceId),
    ...libro.map((l) => l.invoiceId),
    ...facturaDelGasto.values(),
  ].filter((i): i is number => i != null))];
  const orFacturas: any[] = [];
  if (idsFactura.length) orFacturas.push({ id: { in: idsFactura } });
  if (quoteIds.length) orFacturas.push({ quoteId: { in: quoteIds } });
  const facturasDelTrabajo = orFacturas.length
    ? await prisma.invoice.findMany({
        where: { merchantId, OR: orFacturas },
        select: { id: true, number: true, total: true, status: true },
      })
    : [];
  const facturas = new Map<number, string>(facturasDelTrabajo.map((f) => [f.id, f.number]));
  // Una anulada no cuenta como facturada para el aviso; su número sí se sigue diciendo en la fila.
  const vivas = facturasDelTrabajo.filter((f) => f.status !== 'annulled');
  const yaFacturadoDelTrabajo = {
    importe: round2(vivas.reduce((s, f) => s + Number(f.total || 0), 0)),
    n: vivas.length,
  };

  const partes = partesRaw.map((p) => parteFacturable(p, {
    customerIdDelTrabajo: job.customerId, albaranDelParte, facturas,
  }));

  // ── Gastos, con dónde están valorados (1898b) y la factura que los cobró (F2) ──
  const valorados = await dondeEstanValorados(merchantId, idsGasto);
  const gastos: GastoFacturable[] = gastosRaw
    .map((g: any) => {
      const fid = facturaDelGasto.get(g.id);
      return {
        id: g.id,
        concept: String(g.concept ?? ''),
        fecha: g.date ?? null,
        ...costeDelGasto(g),
        valoradoEn: valorados.get(g.id) ?? null,
        facturadoEn: fid == null ? null : { tipo: 'factura' as const, id: fid, numero: facturas.get(fid) ?? '' },
      };
    })
    .sort((a, b) => new Date(a.fecha ?? 0).getTime() - new Date(b.fecha ?? 0).getTime() || a.id - b.id);

  return { partes, gastos, yaFacturadoDelTrabajo };
}
