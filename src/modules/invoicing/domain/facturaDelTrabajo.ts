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
// SCRUM-2014 Pieza 2 · EL MODO EDITADO. GO del fundador para MODIFICAR este camino (regla 40):
// `panel-yaqu/eventos.log`, tarjeta `go-emision-2014`, «go», 2026-12-11T07:16:53.401Z; y D1 = opción 1
// (`decision-2014-facturar`, 07:02:39Z): en el editor se cambia TODO, como en una factura suelta.
//   · Si el cuerpo trae `lines`, la factura se emite con ESAS líneas (las del editor, validadas por
//     `validarFacturaSuelta`, la misma regla que la suelta) y NO se reconstruyen las del parte. Los
//     partes y gastos que se marcan son los ELEGIDOS (`parteIds`, `gastoIds`), sigan o no en las líneas:
//     la marca sigue a la elección, no al texto.
//   · El candado NO cambia: el mismo WHERE en la misma tx, para los dos modos.
//   · Sin `lines`, el modo de siempre (`gastos: [{ id, precio, tipoIva }]`), intacto: lo usa la pantalla
//     de hoy hasta que S4 conecte el editor.
//
//   · Una línea con `causa` (S2, ISP) se rechaza: el editor no la manda y el portón ISP no tiene GO aquí.
//
// SCRUM-2014f · EL PRESUPUESTO ACEPTADO DEL TRABAJO. Encargo del orquestador, decisión del fundador «sia
// todas las que veas necesarias» (panel, 11-dic 18:11Z) para EMPEZAR; la subida pide su sí aparte.
//   · En el modo editado el cuerpo puede traer `presupuestoId`: el presupuesto aceptado del trabajo, que
//     `facturableDelTrabajo` declara `seleccionable` (su regla: de una vez, sin facturas, mismo cliente…).
//     Las líneas siguen siendo LAS DEL EDITOR (D1-A): el presupuesto solo dice qué se marca.
//   · La factura lleva su `quoteId`. Así cuenta como SU factura para sus dos caminos de siempre
//     (`/admin/quotes/:id/invoice` cuenta por `quoteId`; `invoice-manual` exige cero), y ninguno lo cobra otra vez.
//   · EL CANDADO: dentro de la MISMA tx, el cerrojo de serie (`tomarCerrojoDeSerie`, el que C3 toma antes
//     de su recuento, SCRUM-814) y el recuento de sus facturas, ANTES de pedir número. Con una ya emitida,
//     se lanza sin haber consumido número: 409 `trabajo_algo_ya_facturado`.
//   · Los gastos que el presupuesto valora van en sus líneas: se marcan con la factura (como los elegidos)
//     y no se pueden elegir además por `gastoIds` (sería cobrarlos dos veces en la misma factura).
//
// SCRUM-1986i · LA FACTURA SALE CON LO QUE LOS PARTES DICEN AHORA, O NO SALE (la cura de 1986g). Permiso del
// fundador en `docs/master/SCRUM-1986.md`, tramo 1986i. Se mira en dos momentos y los dos dan 409 `trabajo_cambiado`:
//   · mientras se emite: tras enlazar los partes se releen, y si algo de lo que va en la factura no es lo que se
//     leyó, la tx deshace la factura y su número;
//   · con el editor abierto: sus líneas nacen de una lectura de hace rato. El cuerpo puede traer `partesVistos`,
//     los partes tal como los dio `GET …/facturable`, y si ya no son ésos no se empieza. NO se comparan las líneas
//     de la factura, que en el editor se cambian a mano (D1-A).
//
// ⛔ NINGÚN TEXTO DE USUARIO (regla 39): los errores salen por CÓDIGO, sin `message`. La excepción es el 503 de la
//    espera del número, que lleva el suyo, ya firmado (`cerrojoSaturado.ts`, SCRUM-728).
import { prisma } from '../../../core/db/prisma';
import { cabeEnColumnaInt } from '../../../core/validation/enteroDeColumna';
import { exigirTiposDeIvaEmitibles, esErrorTipoIvaNoEmitible, ERROR_TIPO_IVA_NO_EMITIBLE } from '../../../core/validation/tiposIvaEmitibles';
import { actorDeRequest, type ActorAudit } from '../../system/audit.service';
import { facturableDelTrabajo, lineasDelParteEnOrden } from '../../jobs/domain/facturableDelTrabajo';
import { emitInvoice } from './invoicing.service';
import { congelarCliente } from './clienteCongelado';
import { congelarEmisorDesdeFicha } from './emisorCongelado';
import { isReceiptNumber } from './invoiceNumber.service';
import { getEmissionMode } from './emission.service';
import { calcVatBreakdown } from './vat.service';
import { sellarTrasEmision, SELLADO_HECHO } from './selladoEstado';
import { exigirLineasFacturables, esErrorSinLineas, ERROR_SIN_LINEAS } from './lineasFacturables';
import { esCerrojoSaturado, cuerpoCerrojoSaturado, ESTADO_CERROJO_SATURADO } from './cerrojoSaturado';
import { esErrorGastoYaFacturado } from '../../expenses/domain/gastosYaFacturados'; // SCRUM-2018
// SCRUM-2014 · el modo editado se valida y se congela COMO LA FACTURA SUELTA: sus mismas funciones.
import { validarFacturaSuelta, vencimientoDeLaSuelta, type LineaEntrada, type FormaDePago } from './facturaSuelta';
import { formasDePagoACongelar } from './formasDePagoACongelar';
import { ERROR_CAUSA_LINEA_NO_EMITIBLE } from '../../../core/validation/causaLineaEmitible';
// SCRUM-2014f · el MISMO cerrojo de serie que C3 toma antes de contar sus tramos (re-entrante en la tx).
import { tomarCerrojoDeSerie } from '../../jobs/domain/albaranIdempotencia';
import { resolveBillingPlan } from '../../quotes/domain/billingPlan'; // SCRUM-1986m
import { facturasQueValen } from '../../quotes/domain/facturasQueValen'; // SCRUM-2195
import { facturasDelPresupuesto, rectificadasEntre } from '../../quotes/domain/facturasQueValen.repo';

const ERRORES_FACTURA_DEL_TRABAJO = [
  'invalid_id', 'invalid_body', 'not_found',
  'nada_que_facturar', 'trabajo_sin_cliente', 'facturacion_no_disponible',
  'parte_no_seleccionable', 'gasto_no_seleccionable', 'gasto_sin_precio',
  'presupuesto_no_seleccionable', // SCRUM-2014f
  'trabajo_algo_ya_facturado', 'trabajo_cambiado',
  ERROR_SIN_LINEAS, ERROR_TIPO_IVA_NO_EMITIBLE,
  // SCRUM-2014 · los del modo editado: los de la suelta, y el cliente que no es el del trabajo.
  'cliente_distinto_del_trabajo', 'lineas_invalidas', 'vencimiento_invalido', 'formas_de_pago_invalidas',
  ERROR_CAUSA_LINEA_NO_EMITIBLE,
] as const;
type ErrorFacturaDelTrabajo = (typeof ERRORES_FACTURA_DEL_TRABAJO)[number];

type ResultadoFacturarTrabajo =
  | { ok: true; factura: { id: number; number: string; total: string; currency: string }; veriFactu: boolean }
  | { ok: false; status: 400 | 404 | 409; error: ErrorFacturaDelTrabajo; parteId?: number; gastoId?: number; presupuestoId?: number; motivo?: string };

/** Lo pedido no se pudo reclamar entero dentro de la tx: otro lo facturó (o lo sacó a un albarán) antes. */
const ALGO_YA_FACTURADO_EN_LA_TX = 'trabajo_algo_ya_facturado_en_la_tx';
/** Un parte o un gasto ya no dice lo que se leyó para hacer la factura (SCRUM-1986i). */
const TRABAJO_CAMBIADO_EN_LA_TX = 'trabajo_cambiado_en_la_tx';

/** Motivos del parte que significan «ya va por otro camino de cobro»: para el profesional, una carrera. */
const MOTIVOS_DE_CARRERA = new Set(['facturado', 'en_albaran']);

const esNumero = (v: unknown): boolean =>
  v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));

interface GastoPedido { id: number; precio: number; tipoIva: number }

/** El modo de siempre: el servidor rehace las líneas de los partes y pone el precio de cada gasto. */
interface PedidoDeSiempre { modo: 'siempre'; parteIds: number[]; gastos: GastoPedido[] }
/** SCRUM-2014 · el modo editado: las líneas las trae el editor; aquí solo se eligen partes y gastos. */
interface PedidoEditado { modo: 'editado'; parteIds: number[]; gastoIds: number[]; customerId?: number; presupuestoId?: number; vistos?: Map<number, string>; cuerpo: Record<string, unknown> }

/** Ids de una lista: enteros de la columna y sin repetir. `null` = mal formada. */
function idsDeLista(crudo: unknown): number[] | null {
  if (!Array.isArray(crudo)) return null;
  const ids = crudo.map(Number);
  if (ids.some((id) => !cabeEnColumnaInt(id)) || new Set(ids).size !== ids.length) return null;
  return ids;
}

/** SCRUM-1986i · lo que de las líneas de un parte llega a la factura, para comparar dos lecturas. */
const huellaDeLineas = (lineas: unknown): string =>
  JSON.stringify(Array.isArray(lineas) ? lineas.map((l) => [l?.concept, l?.qty, l?.price, l?.tax]) : null);

/** SCRUM-1986i · `[{ id, lineas }]`, uno por parte elegido y ninguno más. `null` = mal formado. */
function leerVistos(crudo: unknown, parteIds: number[]): Map<number, string> | null {
  if (!Array.isArray(crudo) || crudo.length !== parteIds.length) return null;
  const vistos = new Map<number, string>();
  for (const v of crudo) if (Array.isArray(v?.lineas)) vistos.set(Number(v.id), huellaDeLineas(v.lineas));
  return parteIds.every((id) => vistos.has(id)) ? vistos : null;
}

/**
 * El cuerpo, en uno de sus DOS modos (el que decide es `lines`):
 *   · de siempre: `{ parteIds: number[], gastos: [{ id, precio, tipoIva }] }`. `tipoIva` en PORCENTAJE (21),
 *     la unidad del parte (`ParteTrabajo.lineas[].tipoIva`) y del gasto (`Expense.vatRate`); a la factura
 *     va en fracción, como las líneas del parte.
 *   · SCRUM-2014, editado: `{ parteIds, gastoIds, lines, payMethods?, dueDate?, customerId? }`. Lo que manda
 *     el editor de la factura suelta (`cuerpoDelDocumentoSuelto`) más lo elegido. Las líneas se validan
 *     después, con la regla de la suelta. SCRUM-1986i: y `partesVistos?: [{ id, lineas }]`, lo que se vio de cada uno.
 * Repetidos, mal formados o los dos modos mezclados → `invalid_body`.
 */
function leerCuerpo(body: any): PedidoDeSiempre | PedidoEditado | 'invalid_body' | 'gasto_sin_precio' {
  const parteIds = idsDeLista(body?.parteIds ?? []);
  if (!parteIds) return 'invalid_body';
  if (body?.lines !== undefined) {
    // Dos formas de poner precio a un gasto en el mismo cuerpo: no se adivina cuál manda.
    if (body?.gastos !== undefined) return 'invalid_body';
    const gastoIds = idsDeLista(body?.gastoIds ?? []);
    if (!gastoIds) return 'invalid_body';
    let customerId: number | undefined;
    if (body?.customerId !== undefined && body?.customerId !== null) {
      customerId = Number(body.customerId);
      if (!cabeEnColumnaInt(customerId)) return 'invalid_body';
    }
    // SCRUM-2014f · el presupuesto aceptado del trabajo, si se factura con él.
    let presupuestoId: number | undefined;
    if (body?.presupuestoId !== undefined && body?.presupuestoId !== null) {
      presupuestoId = Number(body.presupuestoId);
      if (!cabeEnColumnaInt(presupuestoId)) return 'invalid_body';
    }
    let vistos: Map<number, string> | undefined;
    if (body?.partesVistos !== undefined) {
      const leidos = leerVistos(body.partesVistos, parteIds);
      if (!leidos) return 'invalid_body';
      vistos = leidos;
    }
    return { modo: 'editado', parteIds, gastoIds, customerId, presupuestoId, vistos, cuerpo: body };
  }
  // `gastoIds` sin líneas: el gasto iría sin precio. Solo existe en el modo editado.
  if (body?.gastoIds !== undefined) return 'invalid_body';
  // SCRUM-2014f · el presupuesto tampoco: el modo de siempre rehace las líneas de los partes y no las suyas.
  if (body?.presupuestoId !== undefined) return 'invalid_body';
  const gastosCrudo = body?.gastos ?? [];
  if (!Array.isArray(gastosCrudo)) return 'invalid_body';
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
  return { modo: 'siempre', parteIds, gastos };
}

/** Modo de siempre: partes por fecha (y dentro, mano de obra y luego materiales), después los gastos. */
function lineasDeLoElegido(
  facturable: Awaited<ReturnType<typeof facturableDelTrabajo>>,
  pedido: PedidoDeSiempre,
): Array<{ concept: string; qty: number; price: number; tax: number }> {
  const pedidosP = new Set(pedido.parteIds);
  const pedidoG = new Map(pedido.gastos.map((g) => [g.id, g]));
  const lineas: Array<{ concept: string; qty: number; price: number; tax: number }> = [];
  for (const p of facturable.partes) if (pedidosP.has(p.id) && p.lineas) lineas.push(...p.lineas);
  for (const fila of facturable.gastos) {
    const g = pedidoG.get(fila.id);
    if (g) lineas.push({ concept: fila.concept, qty: 1, price: g.precio, tax: g.tipoIva / 100 });
  }
  return lineas;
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
  const gastoIdsPedidos = pedido.modo === 'editado' ? pedido.gastoIds : pedido.gastos.map((g) => g.id);
  const presupuestoId = pedido.modo === 'editado' ? pedido.presupuestoId : undefined; // SCRUM-2014f
  if (pedido.parteIds.length === 0 && gastoIdsPedidos.length === 0 && presupuestoId === undefined) return { ok: false, status: 409, error: 'nada_que_facturar' };

  const merchant = await prisma.merchant.findUnique({
    where: { id: merchantId },
    select: {
      id: true, email: true, country: true, flags: true, defaultCurrency: true, taxId: true,
      name: true, legalName: true, address: true, logoUrl: true, whatsappPhone: true,
      llevaLibrosPorSii: true,
      // SCRUM-2014 · los cinco que mira `formasDePagoActivas`: el modo editado congela las formas como la suelta.
      iban: true, clabe: true, bizumPhone: true, connectStatus: true, stripeAccountId: true,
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

  // ── SCRUM-2014 · MODO EDITADO: el cliente es el del trabajo, y las líneas, con la regla de la suelta ──
  let lineasEditadas: LineaEntrada[] | undefined;
  let dueDatePedido: Date | null | undefined;
  let payMethodsPedidos: FormaDePago[] | undefined;
  if (pedido.modo === 'editado') {
    // Los partes los firmó ESTE cliente: la factura no puede salir a nombre de otro.
    if (pedido.customerId !== undefined && pedido.customerId !== customerId) return { ok: false, status: 409, error: 'cliente_distinto_del_trabajo' };
    const val = validarFacturaSuelta({ ...pedido.cuerpo, customerId });
    // Solo el CÓDIGO: el `message` de la suelta lo pinta su editor, que ya lo tiene (regla 39).
    if (!val.ok) return { ok: false, status: 400, error: val.error as ErrorFacturaDelTrabajo };
    // La CAUSA (S2, inversión del sujeto pasivo) NO entra por este camino: el editor no la manda
    // (`quotesView.js`, `lineasQueCobran`) y admitirla exigiría el portón ISP, que lee `tipoDestinatario`
    // (trinquete SCRUM-615) y no tiene GO aquí. Falla CERRADO: una línea con causa no se emite.
    if (val.lineas.some((l) => l.causa !== undefined)) return { ok: false, status: 409, error: ERROR_CAUSA_LINEA_NO_EMITIBLE };
    lineasEditadas = val.lineas;
    dueDatePedido = val.dueDate;
    payMethodsPedidos = val.payMethods;
  }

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
  // SCRUM-1986i · lo que dice cada parte elegido en ESTA lectura, y si es lo que tenía delante el editor.
  const leidas = new Map(facturable.partes.filter((p) => pedidosP.has(p.id)).map((p) => [p.id, huellaDeLineas(p.lineas)]));
  const vistos = pedido.modo === 'editado' ? pedido.vistos : undefined;
  for (const id of pedido.parteIds) {
    if (vistos && vistos.get(id) !== leidas.get(id)) return { ok: false, status: 409, error: 'trabajo_cambiado' };
  }
  for (const id of gastoIdsPedidos) {
    const fila = facturable.gastos.find((x) => x.id === id);
    if (!fila) return { ok: false, status: 409, error: 'gasto_no_seleccionable', gastoId: id };
    if (fila.facturadoEn) return { ok: false, status: 409, error: 'trabajo_algo_ya_facturado', gastoId: id };
  }

  // ── SCRUM-2014f · EL PRESUPUESTO, CONTRA SU REGLA (la misma que pinta la pantalla) ──
  // Sus gastos van en sus líneas: se marcan con él. Se calculan aquí y se reclaman en la tx.
  let gastoIdsDelPresupuesto: number[] = [];
  if (presupuestoId !== undefined) {
    const pres = facturable.presupuesto;
    if (!pres || pres.id !== presupuestoId) return { ok: false, status: 409, error: 'presupuesto_no_seleccionable', presupuestoId };
    if (!pres.seleccionable) {
      // Facturado mientras tanto (él o un gasto suyo): para el profesional es una carrera, como el parte.
      if (pres.motivo === 'facturado' || pres.motivo === 'gasto_facturado') return { ok: false, status: 409, error: 'trabajo_algo_ya_facturado', presupuestoId };
      return { ok: false, status: 409, error: 'presupuesto_no_seleccionable', presupuestoId, motivo: pres.motivo };
    }
    gastoIdsDelPresupuesto = pres.gastoIds;
    // Elegido aparte, el gasto saldría DOS veces en la misma factura: en su línea del presupuesto y en la suya.
    const repetido = gastoIdsPedidos.find((id) => gastoIdsDelPresupuesto.includes(id));
    if (repetido !== undefined) return { ok: false, status: 409, error: 'gasto_no_seleccionable', gastoId: repetido };
  }

  // ── LAS LÍNEAS: las del editor (SCRUM-2014) o, en el modo de siempre, las rehechas de lo elegido ──
  const invoiceLines: LineaEntrada[] = pedido.modo === 'editado' ? lineasEditadas! : lineasDeLoElegido(facturable, pedido);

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
  const gastoIds = [...gastoIdsPedidos, ...gastoIdsDelPresupuesto];
  const currency = merchant.defaultCurrency || 'EUR';
  // SCRUM-2014 · el paso Condiciones del editor, congelado COMO LA SUELTA (SCRUM-1787i/s): sin vencimiento
  // en el cuerpo, a 30 días; sin formas, las activas hoy. El modo de siempre no las manda, como hasta hoy.
  const condiciones = pedido.modo === 'editado'
    ? {
        dueDate: vencimientoDeLaSuelta(dueDatePedido, new Date()),
        payMethods: payMethodsPedidos ?? formasDePagoACongelar({ presupuesto: null, merchant, importe: Number(total), moneda: currency }) ?? undefined,
      }
    : {};
  // SCRUM-2195 · las rectificadas enteras de ese presupuesto: leídas fuera, como los congelados.
  const rectificadas = presupuestoId === undefined
    ? undefined
    : await rectificadasEntre(merchantId, await facturasDelPresupuesto(prisma, merchantId, presupuestoId));
  let invoice;
  try {
    invoice = await prisma.$transaction(async (tx) => {
      // 0) SCRUM-2014f · con presupuesto: el cerrojo de serie y, DENTRO, la pregunta de C3 — ¿tiene ya
      //    alguna factura? — ANTES de pedir número (SCRUM-814: contar fuera del cerrojo no protege nada).
      //    Y que siga aceptado y sea de este negocio. Si no, se lanza sin haber consumido número.
      if (presupuestoId !== undefined) {
        await tomarCerrojoDeSerie(tx, merchantId);
        const emitidas = await tx.invoice.count({ where: { quoteId: presupuestoId, merchantId } });
        // SCRUM-2195 · solo cierran las que siguen valiendo: anulada o rectificada entera, se vuelve a facturar.
        const suyas = emitidas === 0 ? 0 : facturasQueValen(await facturasDelPresupuesto(tx, merchantId, presupuestoId), rectificadas).length;
        if (suyas !== 0) throw new Error(ALGO_YA_FACTURADO_EN_LA_TX);
        const sigue = await tx.quote.count({ where: { id: presupuestoId, merchantId, status: 'accepted' } });
        if (sigue !== 1) throw new Error(ALGO_YA_FACTURADO_EN_LA_TX);
        // SCRUM-1986m · y que se siga cobrando de una vez, la misma regla que lo ofrece (`facturableDelTrabajo`).
        const plazos = await tx.quote.findFirst({ where: { id: presupuestoId, merchantId }, select: { paymentTerms: true, customBillingPlan: true } });
        if (!plazos || resolveBillingPlan(plazos).length > 1) throw new Error(TRABAJO_CAMBIADO_EN_LA_TX);
      }
      // 1) Emitir. Sin presupuesto (`quoteId: null`): los precios son los del parte y los del gasto. Con él
      //    (SCRUM-2014f), su `quoteId`: cuenta como su factura para C3 y C4.
      const inv = await emitInvoice(tx, {
        merchantId, customerId, total,
        currency, type: 'F1',
        lines: invoiceLines,
        quoteId: presupuestoId ?? null,
        actor,
        origen: 'C7-trabajo', // SCRUM-1980 F2: partes y gastos de un trabajo → una factura
        clienteCongelado,
        emisorCongelado,
        ...condiciones,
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
        // SCRUM-1986i · y lo que dicen AHORA, DETRÁS del enlace (como 1986g): desde ahí las filas son nuestras.
        const releidos = await tx.parteTrabajo.findMany({ where: { id: { in: parteIds }, merchantId }, select: { id: true, customerId: true, lineas: true } });
        for (const id of parteIds) {
          const ahora = releidos.find((p) => p.id === id);
          if (!ahora || ahora.customerId !== customerId || huellaDeLineas(lineasDelParteEnOrden(ahora.lineas)) !== leidas.get(id)) throw new Error(TRABAJO_CAMBIADO_EN_LA_TX);
        }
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
        // SCRUM-1986i · del gasto, el modo de siempre pone el CONCEPTO (el precio y el IVA los trae el cuerpo). En el
        // editado las líneas son las del editor.
        if (pedido.modo === 'siempre') {
          const gastosAhora = await tx.expense.findMany({ where: { id: { in: gastoIds }, merchantId }, select: { id: true, concept: true } });
          if (gastosAhora.some((g) => String(g.concept ?? '') !== facturable.gastos.find((x) => x.id === g.id)?.concept)) throw new Error(TRABAJO_CAMBIADO_EN_LA_TX);
        }
      }
      return inv;
    });
  } catch (e: any) {
    if (e?.message === ALGO_YA_FACTURADO_EN_LA_TX) return { ok: false, status: 409, error: 'trabajo_algo_ya_facturado' };
    if (e?.message === TRABAJO_CAMBIADO_EN_LA_TX) return { ok: false, status: 409, error: 'trabajo_cambiado' };
    // SCRUM-2018 · la barrera de `crearFacturaEmitida`: un gasto de las líneas se facturó DESPUÉS de la comprobación
    // de arriba (que ya lo rechaza en frío). Es la misma carrera, y la pantalla ya la dice (R21): mismo código.
    if (esErrorGastoYaFacturado(e)) return { ok: false, status: 409, error: 'trabajo_algo_ya_facturado' };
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
    if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());
    console.error('[POST /admin/jobs/:id/facturar]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
}
