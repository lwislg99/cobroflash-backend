// src/modules/invoicing/domain/facturaDelTrabajo.ts — SCRUM-1980 Fase 2 (S1)
//
// LA FACTURA DE TODO EL TRABAJO: los partes firmados y los gastos que el profesional ELIGE de un
// trabajo, en UNA factura. «poder abrir una factura de todo el trabajo o con todos los partes y
// gastos, no solo en el parte… y si tienes varios partes poder seleccionar los que quieres añadir a
// la factura» (fundador, 8-dic). Diseño: DISEÑO-1980.md §3 y §4.2.
//
// Es la gemela de `facturaDesdeParte.ts` (SCRUM-1780c) con N partes y M gastos:
//   · GO del fundador a la Fase 2 (SCRUM-1980 c.23246): D1, una ruta que emite POR EL FLUJO DE EMISIÓN
//     EXISTENTE — esto es un LLAMADOR NUEVO de `emitInvoice`, que no se toca — y D2, el ALTER aditivo
//     `expenses.invoice_id` para marcar el gasto cobrado.
//   · Origen `'C7-trabajo'`: un camino propio en la auditoría (SCRUM-347 no deja que dos caminos
//     compartan etiqueta). Va en su commit aislado, con su GO.
//   · LA REGLA DE QUÉ SE PUEDE ELEGIR NO VIVE AQUÍ: es `facturableDelTrabajo` (canon SCRUM-831), la
//     misma que pinta la pantalla. Aquí se comprueba que lo pedido sea elegible SEGÚN ELLA.
//   · EL CANDADO DE VERDAD ES EL WHERE, dentro de la MISMA transacción que emite: los partes se enlazan
//     con `invoiceId: null` y `estado: 'firmado'`, los gastos con `invoiceId: null`, y ningún albarán
//     puede haber salido de esos partes (SCRUM-1986: el parte ya facturado por su albarán). Si cualquiera
//     de los tres cuenta otra cosa, se lanza y la tx deshace la factura y su número: 409
//     `trabajo_algo_ya_facturado`. Exactamente lo pedido, o nada.
//   · La factura nace SIN cobro, como la del parte (SCRUM-1780 c.22237 ②). Concepto TAL CUAL.
//   · Solo admin: el rol lo pone el montaje (`jobs.routes.ts`), como en la gemela.
//
// ⛔ NINGÚN TEXTO DE USUARIO (regla 39): los errores salen por CÓDIGO, sin `message`.
import { prisma } from '../../../core/db/prisma';
import { cabeEnColumnaInt } from '../../../core/validation/enteroDeColumna';
import { exigirTiposDeIvaEmitibles, esErrorTipoIvaNoEmitible, ERROR_TIPO_IVA_NO_EMITIBLE } from '../../../core/validation/tiposIvaEmitibles';
import { actorDeRequest, type ActorAudit } from '../../system/audit.service';
import { facturableDelTrabajo } from '../../jobs/domain/facturableDelTrabajo';
import { emitInvoice } from './invoicing.service';
import { congelarCliente } from './clienteCongelado';
import { congelarEmisorDesdeFicha } from './emisorCongelado';
import { isReceiptNumber } from './invoiceNumber.service';
import { getEmissionMode } from './emission.service';
import { calcVatBreakdown } from './vat.service';
import { sellarTrasEmision, SELLADO_HECHO } from './selladoEstado';
import { exigirLineasFacturables, esErrorSinLineas, ERROR_SIN_LINEAS } from './lineasFacturables';

const ERRORES_FACTURA_DEL_TRABAJO = [
  'invalid_id', 'invalid_body', 'not_found',
  'nada_que_facturar', 'trabajo_sin_cliente', 'facturacion_no_disponible',
  'parte_no_seleccionable', 'gasto_no_seleccionable', 'gasto_sin_precio',
  'trabajo_algo_ya_facturado',
  ERROR_SIN_LINEAS, ERROR_TIPO_IVA_NO_EMITIBLE,
] as const;
type ErrorFacturaDelTrabajo = (typeof ERRORES_FACTURA_DEL_TRABAJO)[number];

type ResultadoFacturarTrabajo =
  | { ok: true; factura: { id: number; number: string; total: string; currency: string }; veriFactu: boolean }
  | { ok: false; status: 400 | 404 | 409; error: ErrorFacturaDelTrabajo; parteId?: number; gastoId?: number; motivo?: string };

/** Lo pedido no se pudo reclamar entero dentro de la tx: otro lo facturó (o lo sacó a un albarán) antes. */
const ALGO_YA_FACTURADO_EN_LA_TX = 'trabajo_algo_ya_facturado_en_la_tx';

/** Motivos del parte que significan «ya va por otro camino de cobro»: para el profesional, una carrera. */
const MOTIVOS_DE_CARRERA = new Set(['facturado', 'en_albaran']);

const esNumero = (v: unknown): boolean =>
  v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));

interface GastoPedido { id: number; precio: number; tipoIva: number }

/**
 * El cuerpo: `{ parteIds: number[], gastos: [{ id, precio, tipoIva }] }`. `tipoIva` en PORCENTAJE (21),
 * la unidad del parte (`ParteTrabajo.lineas[].tipoIva`) y del gasto (`Expense.vatRate`); a la factura
 * va en fracción, como las líneas del parte. Repetidos o mal formados → `invalid_body`.
 */
function leerCuerpo(body: any): { parteIds: number[]; gastos: GastoPedido[] } | 'invalid_body' | 'gasto_sin_precio' {
  const parteIdsCrudo = body?.parteIds ?? [];
  const gastosCrudo = body?.gastos ?? [];
  if (!Array.isArray(parteIdsCrudo) || !Array.isArray(gastosCrudo)) return 'invalid_body';
  const parteIds = parteIdsCrudo.map(Number);
  if (parteIds.some((id) => !cabeEnColumnaInt(id)) || new Set(parteIds).size !== parteIds.length) return 'invalid_body';
  const gastos: GastoPedido[] = [];
  for (const g of gastosCrudo) {
    const id = Number(g?.id);
    if (!cabeEnColumnaInt(id)) return 'invalid_body';
    // VALORAR ≠ COPIAR EL COSTE (1898b): el precio lo pone el profesional; sin él no hay línea.
    if (!esNumero(g?.precio) || Number(g.precio) < 0) return 'gasto_sin_precio';
    if (!esNumero(g?.tipoIva)) return 'invalid_body';
    gastos.push({ id, precio: Number(g.precio), tipoIva: Number(g.tipoIva) });
  }
  if (new Set(gastos.map((g) => g.id)).size !== gastos.length) return 'invalid_body';
  return { parteIds, gastos };
}

/** El dominio: tenancy, portones, emisión y marcas en UNA transacción, y el sellado después. */
async function facturarTrabajoDeMerchant(args: {
  merchantId: number;
  jobId: unknown;
  body: unknown;
  actor: ActorAudit;
}): Promise<ResultadoFacturarTrabajo> {
  const { merchantId, actor } = args;
  const jobId = Number(args.jobId);
  if (!cabeEnColumnaInt(jobId)) return { ok: false, status: 400, error: 'invalid_id' };
  const pedido = leerCuerpo(args.body);
  if (pedido === 'invalid_body') return { ok: false, status: 400, error: 'invalid_body' };
  if (pedido === 'gasto_sin_precio') return { ok: false, status: 400, error: 'gasto_sin_precio' };

  // Tenancy (regla 2): 404 y no 403, como el parte y el albarán.
  const job = await prisma.job.findFirst({
    where: { id: jobId, merchantId },
    select: { id: true, quoteId: true, customerId: true },
  });
  if (!job) return { ok: false, status: 404, error: 'not_found' };
  if (pedido.parteIds.length === 0 && pedido.gastos.length === 0) return { ok: false, status: 409, error: 'nada_que_facturar' };

  const merchant = await prisma.merchant.findUnique({
    where: { id: merchantId },
    select: {
      id: true, email: true, country: true, flags: true, defaultCurrency: true, taxId: true,
      name: true, legalName: true, address: true, logoUrl: true, whatsappPhone: true,
      llevaLibrosPorSii: true,
    },
  });
  if (!merchant) return { ok: false, status: 404, error: 'not_found' };
  // El mismo portón que el parte y el albarán (regla 24): documento fiscal puro.
  if (getEmissionMode(merchant) === 'receipt') return { ok: false, status: 409, error: 'facturacion_no_disponible' };

  // El cliente es el del TRABAJO: la regla ya exige que cada parte elegible sea suyo (`otro_cliente`).
  const customerId = job.customerId;
  if (customerId === null || customerId === undefined) return { ok: false, status: 409, error: 'trabajo_sin_cliente' };
  const cliente = await prisma.customer.findFirst({ where: { id: customerId, merchantId }, select: { id: true } });
  if (!cliente) return { ok: false, status: 409, error: 'trabajo_sin_cliente' };

  // ── LO PEDIDO, CONTRA LA REGLA (la misma que pinta la pantalla) ──
  const facturable = await facturableDelTrabajo(merchantId, job);
  const pedidosP = new Set(pedido.parteIds);
  for (const id of pedido.parteIds) {
    const fila = facturable.partes.find((p) => p.id === id);
    if (!fila) return { ok: false, status: 409, error: 'parte_no_seleccionable', parteId: id };
    if (!fila.seleccionable) {
      if (fila.motivo && MOTIVOS_DE_CARRERA.has(fila.motivo)) return { ok: false, status: 409, error: 'trabajo_algo_ya_facturado', parteId: id };
      return { ok: false, status: 409, error: 'parte_no_seleccionable', parteId: id, motivo: fila.motivo };
    }
  }
  const pedidoG = new Map(pedido.gastos.map((g) => [g.id, g]));
  for (const g of pedido.gastos) {
    const fila = facturable.gastos.find((x) => x.id === g.id);
    if (!fila) return { ok: false, status: 409, error: 'gasto_no_seleccionable', gastoId: g.id };
    if (fila.facturadoEn) return { ok: false, status: 409, error: 'trabajo_algo_ya_facturado', gastoId: g.id };
  }

  // ── LAS LÍNEAS: partes por fecha (y dentro, mano de obra y luego materiales), después los gastos ──
  const invoiceLines: Array<{ concept: string; qty: number; price: number; tax: number }> = [];
  for (const p of facturable.partes) if (pedidosP.has(p.id) && p.lineas) invoiceLines.push(...p.lineas);
  for (const fila of facturable.gastos) {
    const g = pedidoG.get(fila.id);
    if (g) invoiceLines.push({ concept: fila.concept, qty: 1, price: g.precio, tax: g.tipoIva / 100 });
  }

  try {
    // ANTES de pedir número (SCRUM-246 / SCRUM-771), igual que la gemela.
    exigirLineasFacturables(invoiceLines);
    exigirTiposDeIvaEmitibles(invoiceLines);
  } catch (e) {
    if (esErrorSinLineas(e)) return { ok: false, status: 409, error: ERROR_SIN_LINEAS };
    if (esErrorTipoIvaNoEmitible(e)) return { ok: false, status: 409, error: ERROR_TIPO_IVA_NO_EMITIBLE };
    throw e;
  }

  // SCRUM-624 · el total sale del mismo desglose que se guarda.
  const bd = calcVatBreakdown(invoiceLines);
  const total = (bd.base + bd.cuota).toFixed(2);

  // Congelados FUERA de la tx (SCRUM-729 / SCRUM-665).
  const clienteCongelado = await congelarCliente(prisma, merchantId, customerId);
  const emisorCongelado = congelarEmisorDesdeFicha(merchant);

  const parteIds = [...pedidosP];
  const gastoIds = [...pedidoG.keys()];
  let invoice;
  try {
    invoice = await prisma.$transaction(async (tx) => {
      // 1) Emitir. Sin presupuesto (`quoteId: null`): los precios son los del parte y los del gasto.
      const inv = await emitInvoice(tx, {
        merchantId, customerId, total,
        currency: merchant.defaultCurrency || 'EUR', type: 'F1',
        lines: invoiceLines,
        quoteId: null,
        actor,
        origen: 'C7-trabajo', // SCRUM-1980 F2: partes y gastos de un trabajo → una factura
        clienteCongelado,
        emisorCongelado,
      });
      if (isReceiptNumber(inv.number)) throw new Error('facturacion_no_disponible');

      // 2) RECLAMAR lo pedido, en la misma tx y condicionado. Una segunda petición simultánea espera al
      //    bloqueo de las filas, reevalúa el WHERE y cuenta menos: se lanza y se deshace todo.
      if (parteIds.length) {
        const enlazados = await tx.parteTrabajo.updateMany({
          where: { id: { in: parteIds }, merchantId, jobId: job.id, estado: 'firmado', invoiceId: null },
          data: { invoiceId: inv.id },
        });
        if (enlazados.count !== parteIds.length) throw new Error(ALGO_YA_FACTURADO_EN_LA_TX);
        // SCRUM-1986 · un parte que salió hacia un albarán cobra por ese albarán: ninguno puede tener uno.
        const enAlbaran = await tx.albaran.count({ where: { merchantId, parteId: { in: parteIds } } });
        if (enAlbaran !== 0) throw new Error(ALGO_YA_FACTURADO_EN_LA_TX);
      }
      if (gastoIds.length) {
        const marcados = await tx.expense.updateMany({
          where: { id: { in: gastoIds }, merchantId, invoiceId: null },
          data: { invoiceId: inv.id },
        });
        if (marcados.count !== gastoIds.length) throw new Error(ALGO_YA_FACTURADO_EN_LA_TX);
      }
      return inv;
    });
  } catch (e: any) {
    if (e?.message === ALGO_YA_FACTURADO_EN_LA_TX) return { ok: false, status: 409, error: 'trabajo_algo_ya_facturado' };
    if (e?.message === 'facturacion_no_disponible') return { ok: false, status: 409, error: 'facturacion_no_disponible' };
    throw e;
  }

  // Sellado FUERA de la tx, como la gemela (SCRUM-173/205). Un fallo aquí no revierte (regla 29).
  const veriFactu = (await sellarTrasEmision(invoice, merchant, prisma)).estado === SELLADO_HECHO;
  return {
    ok: true,
    factura: { id: invoice.id, number: invoice.number, total: invoice.total.toString(), currency: invoice.currency },
    veriFactu,
  };
}

/** El handler de `POST /admin/jobs/:id/facturar`. Lo monta `jobs.routes.ts` detrás de `requireRole('admin')`. */
export async function facturarTrabajo(req: any, res: any) {
  try {
    const r = await facturarTrabajoDeMerchant({
      merchantId: req.merchantId, jobId: req.params?.id, body: req.body, actor: actorDeRequest(req),
    });
    if (!r.ok) {
      const { ok: _ok, status, ...cuerpo } = r;
      return res.status(status).json(cuerpo);
    }
    return res.status(201).json({ ok: true, factura: r.factura, veriFactu: r.veriFactu });
  } catch (err: any) {
    console.error('[POST /admin/jobs/:id/facturar]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
}
