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
//
// SCRUM-2014f · EL PRESUPUESTO ACEPTADO DEL TRABAJO (S1). «la factura del trabajo nace con las líneas de
// ese presupuesto, no con base 0» (encargo del orquestador; decisión del fundador «sia todas las que veas
// necesarias», panel, 11-dic 18:11Z). Si el trabajo viene de un presupuesto ACEPTADO (`Job.quoteId`), aquí
// se dice si su factura puede salir por la factura del trabajo y con QUÉ líneas. LA MISMA REGLA que sus dos
// caminos de siempre, para que ninguno de los tres pueda cobrarlo otra vez:
//   · `POST /admin/quotes/:id/invoice` (C3) emite por TRAMOS contando las facturas con su `quoteId`;
//   · `POST /admin/quotes/:id/invoice-manual` (C4), sin plan, solo si no tiene NINGUNA.
// La factura del trabajo lleva su `quoteId`, así que cuenta como su factura para los dos. Por eso solo se
// ofrece un presupuesto que se cobra de UNA vez (plan de 0 o 1 tramo) y sin ninguna factura: con un plan de
// dos tramos, C3 vería «1 emitida» y emitiría el segundo tramo de algo ya cobrado entero.
// Las líneas son las que C3/C4 emitirían (mismas funciones, importadas sin tocar: regla 38).
import { prisma } from '../../../core/db/prisma';
import { lineasDelParteParaFactura } from '../../invoicing/domain/facturaDesdeParte';
import { calcVatBreakdown } from '../../invoicing/domain/vat.service';
import { listExpenses } from '../../expenses/domain/expenses.service';
import { dondeEstanValorados, gastoIdDeLaLinea } from '../../expenses/domain/accesoAlGasto';
import { resolveBillingPlan, distributeStageAmounts } from '../../quotes/domain/billingPlan';
import { facturasQueValen } from '../../quotes/domain/facturasQueValen'; // SCRUM-2195
import { rectificadasEntre } from '../../quotes/domain/facturasQueValen.repo';
import { numeroVisibleDelPresupuesto } from '../../quotes/domain/revision';
import {
  lineasParaFacturar, tieneDescuentoGlobalConVariosIva, stageLinesReconciled, grossOfLines,
} from '../../invoicing/domain/invoiceLines.service';
import { partirPorSuplido } from '../../invoicing/domain/suplidos';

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

/**
 * SCRUM-2014f · por qué el presupuesto aceptado NO puede ir en la factura del trabajo (el primero que falla):
 *   `facturado`         → ya tiene alguna factura con su `quoteId` que sigue valiendo (+ la primera; SCRUM-2195)
 *   `otro_cliente`      → no es del cliente del trabajo
 *   `por_tramos`        → su plan tiene 2 tramos o más: se cobra por tramos, por su camino (C3)
 *   `descuento_global_varios_iva` → el caso C de SCRUM-887: no se factura por ningún camino
 *   `sin_precio`        → no tiene ninguna línea con importe
 *   `gasto_facturado`   → valora un gasto que ya cobró otra factura: con él dentro se cobraría dos veces
 */
//   `con_suplidos`      → lleva suplidos: el editor de la factura no conserva la marca y saldrían con IVA
//   `con_causa`         → una línea lleva causa (S2/E…): la factura del trabajo no la admite (falla cerrado)
//   `gasto_ajeno`       → valora un gasto que no es de este trabajo: aquí no se puede marcar como cobrado
const MOTIVOS_PRESUPUESTO_NO_SELECCIONABLE = [
  'facturado', 'otro_cliente', 'por_tramos', 'descuento_global_varios_iva', 'sin_precio',
  'con_suplidos', 'con_causa', 'gasto_facturado', 'gasto_ajeno',
] as const;
export type MotivoPresupuestoNoSeleccionable = (typeof MOTIVOS_PRESUPUESTO_NO_SELECCIONABLE)[number];

export interface PresupuestoFacturable {
  id: number;
  /** El número que ve el profesional (`#12`, `#12.1`); `null` si no tiene. */
  numero: string | null;
  /** Las líneas que su factura llevaría (las de C3/C4), `tax` en fracción. */
  lineas: Array<LineaDeDocumento & { description?: string }>;
  base: number;
  ivaPorTipo: Array<{ tipo: number; base: number; cuota: number }>;
  total: number;
  /** Los gastos de ESTE trabajo que el presupuesto valora: van dentro de sus líneas y se marcan con él. */
  gastoIds: number[];
  seleccionable: boolean;
  motivo?: MotivoPresupuestoNoSeleccionable;
  documento?: DocumentoQueLaTiene;
}

export interface FacturableDelTrabajo {
  partes: ParteFacturable[];
  gastos: GastoFacturable[];
  /** Para el aviso (no bloquea): lo que el trabajo ya tiene facturado, venga de donde venga. */
  yaFacturadoDelTrabajo: { importe: number; n: number };
  /**
   * SCRUM-2014f · el presupuesto ACEPTADO del que viene el trabajo (`Job.quoteId`). AUSENTE si el trabajo
   * no viene de ninguno o el suyo no está aceptado: entonces todo es como antes.
   */
  presupuesto?: PresupuestoFacturable;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Mano de obra primero, luego materiales (el orden de `renderParte`); dentro, el orden guardado. */
function ordenDeBloque(bloque: unknown): number {
  return bloque === 'mano_obra' ? 0 : bloque === 'materiales' ? 1 : 2;
}

/** Las líneas del parte en el orden del documento. Sin precio o IVA en alguna, `null` (no se elige a medias). */
export function lineasDelParteEnOrden(lineas: unknown): LineaDeDocumento[] | null {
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

/** El presupuesto tal como se lee para decidir (las columnas que miran C3 y C4). */
interface PresupuestoLeido {
  id: number; customerId: number; quoteNumber: number | null; revision: number;
  lines: unknown; discountGlobalAmount: unknown; total: unknown;
  paymentTerms: string | null; customBillingPlan: unknown;
}

/**
 * SCRUM-2014f · LAS LÍNEAS QUE SU FACTURA LLEVARÍA: exactamente las de C3 (un tramo, reconciliadas con
 * el total firmado) o las de C4 (sin plan, el documento entero). Sin cabeceras de apartado.
 */
export function lineasDeLaFacturaDelPresupuesto(q: Partial<PresupuestoLeido>, nTramos: number): any[] {
  const delPresupuesto = lineasParaFacturar(q); // SCRUM-887: el dto aplicado, el global como línea
  if (nTramos === 1) {
    const plan = resolveBillingPlan(q as any);
    return stageLinesReconciled(delPresupuesto, plan, 0, distributeStageAmounts(q.total as any, plan)[0]);
  }
  const planManual = [{ index: 0, percentage: 1, label: 'manual_total' }];
  return stageLinesReconciled(delPresupuesto, planManual, 0, grossOfLines(delPresupuesto));
}

/**
 * SCRUM-2014f · LA REGLA del presupuesto, pura. `facturasSuyas`: las facturas con su `quoteId` (de este
 * merchant), en orden de id. `gastos`: los del trabajo ya resueltos, para saber cuáles valora y si alguno
 * está cobrado.
 */
function presupuestoFacturable(
  q: PresupuestoLeido,
  ctx: { customerIdDelTrabajo: number | null; facturasSuyas: Array<{ id: number; number: string }>; gastos: GastoFacturable[] },
): PresupuestoFacturable {
  const nTramos = resolveBillingPlan(q as any).length;
  const conCalculo = nTramos <= 1 && !tieneDescuentoGlobalConVariosIva(q as any);
  const crudas = conCalculo ? lineasDeLaFacturaDelPresupuesto(q, nTramos) : [];
  const lineas = crudas.map((l: any) => ({
    concept: String(l.concept ?? ''),
    qty: Number(l.qty),
    price: Number(l.price),
    tax: Number(l.tax),
    ...(typeof l.description === 'string' && l.description.trim() ? { description: l.description } : {}),
  }));
  const importes = importesDeLineas(lineas);
  // Los gastos que VALORA: los de sus propias líneas (no `valoradoEn`, que da el PRIMER presupuesto que lo
  // nombra y en una revisión sería el original). Uno que no es de este trabajo no se puede marcar aquí.
  const idsValorados = [...new Set(
    (Array.isArray(q.lines) ? q.lines : []).map(gastoIdDeLaLinea).filter((id): id is number => id != null),
  )];
  const gastosSuyos = ctx.gastos.filter((g) => idsValorados.includes(g.id));
  const gastoAjeno = idsValorados.some((id) => !gastosSuyos.some((g) => g.id === id));
  const fila: PresupuestoFacturable = {
    id: q.id,
    numero: numeroVisibleDelPresupuesto({ quoteNumber: q.quoteNumber, revision: q.revision }),
    lineas,
    ...importes,
    gastoIds: gastosSuyos.map((g) => g.id),
    seleccionable: false,
  };
  const primera = ctx.facturasSuyas[0];
  if (primera) return { ...fila, motivo: 'facturado', documento: { tipo: 'factura', id: primera.id, numero: primera.number } };
  // 🔴 Igual que el parte: sin cliente en el trabajo NO es «del mismo cliente» (falla cerrado).
  if (ctx.customerIdDelTrabajo == null || q.customerId !== ctx.customerIdDelTrabajo) return { ...fila, motivo: 'otro_cliente' };
  if (nTramos > 1) return { ...fila, motivo: 'por_tramos' };
  if (tieneDescuentoGlobalConVariosIva(q as any)) return { ...fila, motivo: 'descuento_global_varios_iva' };
  const numerica = (l: LineaDeDocumento) => [l.qty, l.price, l.tax].every(Number.isFinite);
  if (!lineas.length || !lineas.every(numerica) || !lineas.some((l) => l.qty * l.price !== 0)) return { ...fila, motivo: 'sin_precio' };
  const suplidos = partirPorSuplido(crudas);
  if (!suplidos.ok || suplidos.suplidos.length > 0) return { ...fila, motivo: 'con_suplidos' };
  if (crudas.some((l: any) => l.causa !== undefined && l.causa !== null)) return { ...fila, motivo: 'con_causa' };
  if (gastosSuyos.some((g) => g.facturadoEn)) return { ...fila, motivo: 'gasto_facturado' };
  if (gastoAjeno) return { ...fila, motivo: 'gasto_ajeno' };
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
        select: { id: true, number: true, total: true, status: true, quoteId: true, type: true, rectifiesId: true },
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

  // ── SCRUM-2014f · el presupuesto ACEPTADO del que viene el trabajo (solo `Job.quoteId`, el original) ──
  // `findMany` y no `findFirst`: el id es único y así la forma de consulta es la que el resto ya usa.
  const [aceptado] = job.quoteId == null
    ? []
    : await prisma.quote.findMany({
        where: { id: job.quoteId, merchantId, status: 'accepted' }, // regla 2
        select: {
          id: true, customerId: true, quoteNumber: true, revision: true, lines: true,
          discountGlobalAmount: true, total: true, paymentTerms: true, customBillingPlan: true,
        },
      });
  if (!aceptado) return { partes, gastos, yaFacturadoDelTrabajo };
  // Las suyas que siguen VALIENDO: lo mismo que miran C3 y C4 (`facturasQueValen`, SCRUM-2195).
  const delPresupuesto = facturasDelTrabajo.filter((f) => f.quoteId === aceptado.id);
  const facturasSuyas = facturasQueValen(delPresupuesto, await rectificadasEntre(merchantId, delPresupuesto))
    .sort((a, b) => a.id - b.id)
    .map((f) => ({ id: f.id, number: f.number }));
  const presupuesto = presupuestoFacturable(aceptado as PresupuestoLeido, {
    customerIdDelTrabajo: job.customerId, facturasSuyas, gastos,
  });
  return { partes, gastos, yaFacturadoDelTrabajo, presupuesto };
}
