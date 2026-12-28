// src/modules/invoicing/domain/facturaDeLaCuota.ts — SCRUM-2198an
//
// LA FACTURA DE UNA CUOTA DE MANTENIMIENTO: UNA factura, de UN periodo, de UNA instalación. Gemela de `facturaDesdeParte.ts`: llama a
// `emitInvoice`, que no se toca, y coge el periodo en la MISMA transacción. O salen las dos cosas o ninguna, tampoco el número.
//
// Permiso del fundador (regla 40), 2026-12-28T17:13:22.412Z, uuid 27e4fbb3-acdf-448e-bbb6-c26cefce7b48, SCRUM-2198 c.25357: «sí, añade
// las cuotas de mantenimiento a la base de datos, deja emitir sus facturas una por alarma y sin recordatorios automáticos, y súbelo
// apagado con sus pruebas nuevas». Y 2026-12-28T18:58:14.329Z, uuid 8e3ca690-07f0-4c1b-b407-c216a36b6815, para el origen nuevo y las listas
// de pruebas que lo nombran.
//
// 🔴 NO EMITE TODAVÍA PARA NADIE, tampoco con `MAINTENANCE_ENABLED` puesto: lo cierra `LOS_RECORDATORIOS_LAS_EXCLUYEN`, aquí debajo.
//
// · Solo se factura lo que TOCA (`periodosDeCuota.ts`), y lo que se estaba viendo: el cuerpo trae el periodo, el importe y la versión de la
//   cuota. Si algo ya no coincide, 409 y no se factura.
// · EL CANDADO: el cerrojo de serie, luego la fila de la cuota, y con las dos se vuelve a leer todo antes de pedir número. Quien llega
//   segundo ve el periodo cogido y recibe qué factura lo cobra.
// · Nace SIN cobro, con el vencimiento y las formas de pago de la factura suelta. No se envía ni avisa a nadie.
//
// ⛔ Ningún texto de usuario en los errores: salen por CÓDIGO (regla 39). La excepción es el 503 de `cerrojoSaturado.ts`, ya firmado.
import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../core/db/prisma';
import { cabeEnColumnaInt } from '../../../core/validation/enteroDeColumna';
import { exigirTiposDeIvaEmitibles, esErrorTipoIvaNoEmitible, ERROR_TIPO_IVA_NO_EMITIBLE } from '../../../core/validation/tiposIvaEmitibles';
import { ERROR_CAUSA_LINEA_NO_EMITIBLE } from '../../../core/validation/causaLineaEmitible';
import { diaExiste, diaNaturalEn } from '../../../core/zonaDelMerchant';
import { zonaAlPintar } from '../../../core/zonaAlPintar';
import { actorDeRequest, type ActorAudit } from '../../system/audit.service';
import { tomarCerrojoDeSerie } from '../../jobs/domain/albaranIdempotencia';
import { conceptoConPeriodo, conLaCuotaSujeta, leerPeriodos, tomarPeriodo } from '../../maintenance/domain/periodosDeCuota';
import { emitInvoice } from './invoicing.service';
import { congelarCliente } from './clienteCongelado';
import { congelarEmisorDesdeFicha } from './emisorCongelado';
import { isReceiptNumber } from './invoiceNumber.service';
import { getEmissionMode, motivoSiiSinEmision } from './emission.service';
import { calcVatBreakdown } from './vat.service';
import { vencimientoDeLaSuelta } from './facturaSuelta';
import { formasDePagoACongelar } from './formasDePagoACongelar';
import { sellarTrasEmision, SELLADO_HECHO } from './selladoEstado';
import { exigirLineasFacturables, esErrorSinLineas, ERROR_SIN_LINEAS } from './lineasFacturables';
import { esCerrojoSaturado, cuerpoCerrojoSaturado, ESTADO_CERROJO_SATURADO } from './cerrojoSaturado';

/**
 * 🔴 EL CANDADO. «Sin recordatorios automáticos» es parte del permiso, y `invoiceReminder.service.ts` (J2) aún los manda a los 7 y a los 14
 * días de cualquier factura pendiente. Se pone a `true` en el MISMO cambio en que ese fichero deje fuera las facturas que tienen un
 * `maintenanceFeePeriod`: si se pone antes, cae `scrum2198an-candado-recordatorios`. No lo abre ninguna variable, empresa ni petición.
 */
const LOS_RECORDATORIOS_LAS_EXCLUYEN: boolean = false;

/** Lo que no se puede facturar, con su código. Lanzado dentro de la transacción, la deshace: ni factura ni número. */
class NoSeFactura extends Error {
  constructor(readonly status: 400 | 404 | 409, readonly cuerpo: { error: string; details?: unknown }) { super(cuerpo.error); }
}
const no = (error: string, details?: unknown) => new NoSeFactura(409, details === undefined ? { error } : { error, details });

type Linea = { concept: string; qty: number; price: number; tax: number };
type Leida = NonNullable<Awaited<ReturnType<typeof leerPeriodos>>>;

/** Las líneas de la factura: una por concepto de la cuota, y cada una dice el periodo. */
function lineasDeLaCuota(lines: unknown, periodo: { periodStart: string; periodEnd: string }): Linea[] {
  return (Array.isArray(lines) ? lines : []).map((l) => ({
    concept: conceptoConPeriodo(String(l?.concept ?? ''), periodo), qty: Number(l?.qty), price: Number(l?.price), tax: Number(l?.tax),
  }));
}
const importeDe = (lines: unknown) => {
  const { base, cuota } = calcVatBreakdown((Array.isArray(lines) ? lines : []) as Linea[]);
  return { base: base.toFixed(2), vat: cuota.toFixed(2), total: (base + cuota).toFixed(2) };
};

const COLUMNAS_DE_LA_EMPRESA = {
  id: true, email: true, country: true, flags: true, timezone: true, defaultCurrency: true, llevaLibrosPorSii: true,
  name: true, legalName: true, taxId: true, address: true, logoUrl: true, whatsappPhone: true,
  iban: true, clabe: true, bizumPhone: true, connectStatus: true, stripeAccountId: true,
} as const;
type Empresa = Prisma.MerchantGetPayload<{ select: typeof COLUMNAS_DE_LA_EMPRESA }>;

/** Lo que impide facturar esta cuota sea cual sea el periodo; `null` si nada. Los mismos portones que la factura suelta (reglas 24 y SII). */
function loQueLoImpide(empresa: Empresa, cuota: Leida): string | null {
  if (!LOS_RECORDATORIOS_LAS_EXCLUYEN) return 'facturacion_no_disponible';
  if (getEmissionMode(empresa) === 'receipt') return motivoSiiSinEmision(empresa) ?? 'facturacion_no_disponible';
  if (cuota.faltaElPrimerDia) return 'falta_primer_dia';
  try {
    exigirLineasFacturables(cuota.lines as Linea[]);
    exigirTiposDeIvaEmitibles(cuota.lines as Linea[]);
  } catch (e) {
    if (esErrorSinLineas(e)) return ERROR_SIN_LINEAS;
    if (esErrorTipoIvaNoEmitible(e)) return ERROR_TIPO_IVA_NO_EMITIBLE;
    throw e;
  }
  // Una línea sin IVA por inversión del sujeto pasivo pide el NIF y el tipo de cliente. La cuota no la admite, y si apareciera no se emite.
  if ((cuota.lines as Array<{ causa?: unknown }>).some((l) => l.causa != null)) return ERROR_CAUSA_LINEA_NO_EMITIBLE;
  return null;
}

/** Solo lee: no pide una transacción. */
type LectorDeInstalacion = Pick<Prisma.TransactionClient, 'equipment'>;
async function laInstalacion(db: LectorDeInstalacion, merchantId: number, equipmentId: number) {
  const instalacion = await db.equipment.findFirst({ where: { id: equipmentId, merchantId, parentId: null }, select: { customerId: true } });
  if (!instalacion) throw new NoSeFactura(404, { error: 'not_found' });
  return instalacion;
}
async function laEmpresa(merchantId: number) {
  const empresa = await prisma.merchant.findUnique({ where: { id: merchantId }, select: COLUMNAS_DE_LA_EMPRESA });
  if (!empresa) throw new NoSeFactura(404, { error: 'not_found' });
  return { empresa, zona: zonaAlPintar(empresa), currency: empresa.defaultCurrency || 'EUR' };
}

const COLUMNAS_DE_FACTURA = { id: true, number: true, total: true, currency: true, status: true } as const;
const facturaParaFuera = (f: Prisma.InvoiceGetPayload<{ select: typeof COLUMNAS_DE_FACTURA }>) => ({ ...f, total: f.total.toString() });

/** LO QUE TOCA FACTURAR de una instalación: sus periodos con su estado, el importe de cada uno y, si no se puede, por qué. Solo lee. */
export async function loQueTocaFacturar(merchantId: number, equipmentId: number) {
  await laInstalacion(prisma, merchantId, equipmentId);
  const { empresa, zona, currency } = await laEmpresa(merchantId);
  const cuota = await leerPeriodos(prisma, merchantId, equipmentId, zona);
  if (!cuota) return { today: diaNaturalEn(new Date(), zona), blockedBy: 'sin_cuota', amount: null, updatedAt: null, periods: [] };
  const facturas = new Map((await prisma.invoice.findMany({
    where: { merchantId, id: { in: cuota.periodos.flatMap((p) => p.invoiceId ?? []) } }, select: COLUMNAS_DE_FACTURA,
  })).map((f) => [f.id, facturaParaFuera(f)]));
  return {
    today: cuota.hoy, blockedBy: loQueLoImpide(empresa, cuota), amount: { ...importeDe(cuota.lines), currency }, updatedAt: cuota.updatedAt,
    periods: cuota.periodos.map(({ invoiceId, ...p }) => ({ ...p, invoice: invoiceId === null ? null : facturas.get(invoiceId) ?? null })),
  };
}

const dia = z.string().refine((s) => /^20\d{2}-\d{2}-\d{2}$/.test(s) && diaExiste(s));
/** Lo que se estaba viendo. Todo obligatorio. */
const vistoSchema = z.strictObject({ periodStart: dia, periodEnd: dia, total: z.string().regex(/^\d{1,8}\.\d{2}$/), updatedAt: z.iso.datetime() });
type Visto = z.infer<typeof vistoSchema>;

/** El periodo pedido, si sigue siendo el que se veía y toca. Si no, lanza. */
function exigirQueToque(empresa: Empresa, cuota: Leida | null, visto: Visto) {
  if (!cuota) throw no('sin_cuota');
  const periodo = cuota.periodos.find((p) => p.periodStart === visto.periodStart && p.periodEnd === visto.periodEnd);
  // Lo primero: a quien repite, o llega segundo, se le dice que ya está y cuál es, aunque la cuota haya cambiado después.
  if (periodo && periodo.invoiceId !== null) throw no('periodo_ya_facturado', { invoiceId: periodo.invoiceId });
  const impide = loQueLoImpide(empresa, cuota);
  if (impide) throw no(impide);
  if (!periodo || cuota.updatedAt !== new Date(visto.updatedAt).toISOString() || importeDe(cuota.lines).total !== visto.total) throw no('cuota_cambiada');
  if (periodo.state !== 'toca') throw no('periodo_no_facturable', { state: periodo.state, dueOn: periodo.dueOn });
  return { cuota, periodo };
}

/** El dominio: comprobar, emitir y coger el periodo en UNA transacción, y el sellado después. */
async function facturarCuota(args: { merchantId: number; equipmentId: number; visto: Visto; actor: ActorAudit }) {
  const { merchantId, equipmentId, visto, actor } = args;
  const { customerId } = await laInstalacion(prisma, merchantId, equipmentId);
  const { empresa, zona, currency } = await laEmpresa(merchantId);
  // En frío, para no hacer cola por algo que ya se sabe que no. Lo que vale es la segunda vez, con la cuota sujeta.
  const { cuota: { feeId } } = exigirQueToque(empresa, await leerPeriodos(prisma, merchantId, equipmentId, zona), visto);

  // Congelados FUERA de la tx, como las gemelas (SCRUM-729 / SCRUM-665).
  const clienteCongelado = await congelarCliente(prisma, merchantId, customerId);
  const emisorCongelado = congelarEmisorDesdeFicha(empresa);

  const factura = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    // El de serie ANTES que la cuota: es el orden en que los coge quien anula, y al revés se esperarían el uno al otro.
    await tomarCerrojoDeSerie(tx, merchantId);
    return conLaCuotaSujeta(tx, merchantId, [feeId], async (tx: Prisma.TransactionClient) => {
      // La instalación sigue ahí y es del mismo cliente (se pueden juntar dos fichas de cliente).
      if ((await laInstalacion(tx, merchantId, equipmentId)).customerId !== customerId) throw no('cuota_cambiada');
      const { cuota, periodo } = exigirQueToque(empresa, await leerPeriodos(tx, merchantId, equipmentId, zona), visto);
      if (cuota.feeId !== feeId) throw no('cuota_cambiada'); // la quitaron y pusieron otra: la sujeta es la vieja
      const lines = lineasDeLaCuota(cuota.lines, periodo);
      // Ya mirado en la cuota (`loQueLoImpide`). Aquí, sobre lo que de verdad se emite y antes de pedir número (SCRUM-246 / SCRUM-771).
      exigirLineasFacturables(lines);
      exigirTiposDeIvaEmitibles(lines);
      const { total } = importeDe(lines); // SCRUM-624 · del mismo desglose que se guarda
      const inv = await emitInvoice(tx, {
        merchantId, customerId, total, currency, type: 'F1', lines, quoteId: null, actor,
        origen: 'C7-mantenimiento', // SCRUM-2198an: un periodo de la cuota de una instalación → factura
        clienteCongelado, emisorCongelado,
        dueDate: vencimientoDeLaSuelta(undefined, new Date()),
        payMethods: formasDePagoACongelar({ presupuesto: null, merchant: empresa, importe: Number(total), moneda: currency }) ?? undefined,
      });
      if (isReceiptNumber(inv.number)) throw no('facturacion_no_disponible');
      if (!(await tomarPeriodo(tx, merchantId, feeId, periodo, inv.id))) throw no('cuota_cambiada');
      return inv;
    });
  });

  // Sellado FUERA de la tx, como las gemelas (SCRUM-173/205). Un fallo aquí no revierte (regla 29).
  const veriFactu = (await sellarTrasEmision(factura, empresa, prisma)).estado === SELLADO_HECHO;
  return { ok: true, factura: { id: factura.id, number: factura.number, total: factura.total.toString(), currency: factura.currency }, veriFactu };
}

/** A quien se encuentra el periodo facturado se le dice con qué factura, para que no tenga que buscarla. */
async function conSuFactura(merchantId: number, { error, details }: NoSeFactura['cuerpo']) {
  if (error !== 'periodo_ya_facturado') return details === undefined ? { error } : { error, details };
  const suya = await prisma.invoice.findFirst({ where: { merchantId, id: (details as { invoiceId: number }).invoiceId }, select: COLUMNAS_DE_FACTURA });
  return { error, details: { invoice: suya && facturaParaFuera(suya) } };
}

function idDeLaRuta(req: Request): number {
  const id = Number(req.params.id);
  if (!cabeEnColumnaInt(id)) throw new NoSeFactura(400, { error: 'invalid_id' });
  return id;
}
async function contestarFallo(req: Request, res: Response, ruta: string, err: unknown) {
  if (err instanceof NoSeFactura) return res.status(err.status).json(await conSuFactura(req.merchantId, err.cuerpo));
  if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());
  console.error(`[${ruta}]`, err instanceof Error ? err.message : err);
  return res.status(500).json({ error: 'internal_error' });
}

/** `GET /admin/maintenance/instalaciones/:id/cuota/periodos`. El interruptor y el rol los pone el montaje. */
export async function verPeriodos(req: Request, res: Response) {
  try {
    return res.json(await loQueTocaFacturar(req.merchantId, idDeLaRuta(req)));
  } catch (err) { return contestarFallo(req, res, 'GET /admin/maintenance/instalaciones/:id/cuota/periodos', err); }
}

/** `POST /admin/maintenance/instalaciones/:id/cuota/facturar`. Emite UNA factura. El interruptor y el rol los pone el montaje. */
export async function emitirPeriodo(req: Request, res: Response) {
  try {
    const equipmentId = idDeLaRuta(req);
    const visto = vistoSchema.safeParse({ periodStart: req.body?.periodStart, periodEnd: req.body?.periodEnd, total: req.body?.total, updatedAt: req.body?.updatedAt });
    if (!visto.success) throw new NoSeFactura(400, { error: 'validation_error', details: { donde: visto.error.issues[0].path.join('.') } });
    return res.status(201).json(await facturarCuota({ merchantId: req.merchantId, equipmentId, visto: visto.data, actor: actorDeRequest(req) }));
  } catch (err) { return contestarFallo(req, res, 'POST /admin/maintenance/instalaciones/:id/cuota/facturar', err); }
}
