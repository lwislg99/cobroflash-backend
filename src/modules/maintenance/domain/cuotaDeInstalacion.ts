// src/modules/maintenance/domain/cuotaDeInstalacion.ts — SCRUM-2198ak
//
// LA CUOTA DE UNA INSTALACIÓN: qué se cobra en cada periodo, cada cuánto, desde cuándo y cuándo se factura.
//
// Aquí solo se guarda el dato. No emite ninguna factura, no crea periodos y no avisa a nadie. Una por instalación.
// Los fallos son códigos, uno por campo: la frase la pone la pantalla.
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { DECIMALES_PRECIO_UNITARIO } from '../../../core/validation/schemas';
import { invalidTipoIva } from '../../../core/validation/fiscalInput';
import { diaExiste } from '../../../core/zonaDelMerchant';
import { aFecha } from './agendaRevisiones';
import { conLaCuotaSujeta, recolocarPeriodos } from './periodosDeCuota'; // SCRUM-2198an

/** Cuándo sale en «toca facturar». No hay valor por defecto: lo elige la empresa. */
const CUANDO_SE_FACTURA = ['al_empezar', 'al_acabar', 'tras_revision'] as const;
const CONCEPTOS_MAX = 50;
/** Tope de la suma sin IVA: con el IVA más alto sigue cabiendo de sobra en `Invoice.total`, que es Decimal(12, 2). */
const SIN_IVA_MAX = 7_500_000;

const codigo = (error: string) => ({ error });
const decimales = (n: number) => (v: number) => Number(v.toFixed(n)) === v;
const dia = (error: string) => z.string(codigo(error)).refine((s) => /^20\d{2}-\d{2}-\d{2}$/.test(s) && diaExiste(s), codigo(error)).nullable();

/** La forma y las reglas de `Invoice.lines`: precio SIN IVA en euros y `tax` en fracción (0.21). */
const conceptoSchema = z.strictObject({
  concept: z.string(codigo('falta_concepto')).trim().min(1, codigo('falta_concepto')).max(200, codigo('falta_concepto')),
  qty: z.number(codigo('cantidad')).positive(codigo('cantidad')).refine(decimales(2), codigo('cantidad')),
  price: z.number(codigo('precio')).nonnegative(codigo('precio')).refine(decimales(DECIMALES_PRECIO_UNITARIO), codigo('precio')),
  tax: z.number(codigo('iva')).refine((v) => invalidTipoIva(v) === null, codigo('iva')),
}, codigo('conceptos'));

/** Todo es obligatorio, aunque sea `null`: un campo que no llega es un error, nunca «bórralo». */
export const cuotaSchema = z.strictObject({
  lines: z.array(conceptoSchema, codigo('conceptos')).min(1, codigo('conceptos')).max(CONCEPTOS_MAX, codigo('demasiados_conceptos')),
  intervalMonths: z.number(codigo('cada_cuanto')).int(codigo('cada_cuanto')).min(1, codigo('cada_cuanto')).max(60, codigo('cada_cuanto')),
  firstPeriodStart: dia('desde'),
  billWhen: z.enum(CUANDO_SE_FACTURA, codigo('cuando')),
  batteryIncluded: z.boolean(codigo('bateria')).nullable(),
  endsOn: dia('hasta'),
  /** La versión que se tenía delante; `null` si no había cuota. Si otra persona guardó entre medias, se dice y no se pisa. */
  updatedAt: z.iso.datetime(codigo('version')).nullable(),
}).refine(({ lines }) => lines.reduce((suma, l) => suma + l.qty * l.price, 0) <= SIN_IVA_MAX, { ...codigo('total_alto'), path: ['lines'] });
type Cuota = z.infer<typeof cuotaSchema>;

const COLUMNAS_DE_CUOTA = {
  id: true, lines: true, intervalMonths: true, firstPeriodStart: true, billWhen: true, batteryIncluded: true, endsOn: true, updatedAt: true,
} as const;
type FilaDeCuota = Prisma.MaintenanceFeeGetPayload<{ select: typeof COLUMNAS_DE_CUOTA }>;

const deFecha = (f: Date | null) => f?.toISOString().slice(0, 10) ?? null;
const cuotaParaFuera = ({ id: _id, ...cuota }: FilaDeCuota) => ({
  ...cuota, firstPeriodStart: deFecha(cuota.firstPeriodStart), endsOn: deFecha(cuota.endsOn), updatedAt: cuota.updatedAt.toISOString(),
});
type CuotaParaFuera = ReturnType<typeof cuotaParaFuera>;

/** Lo que cuenta de una cuota, en un orden fijo: Postgres guarda las claves de un JSON en el suyo. */
const huella = (c: Omit<Cuota, 'updatedAt'> | CuotaParaFuera) => JSON.stringify([
  (c.lines as Cuota['lines']).map((l) => [l.concept, l.qty, l.price, l.tax]),
  c.intervalMonths, c.firstPeriodStart, c.billWhen, c.batteryIncluded, c.endsOn,
]);

/** Solo lee: no pide una transacción. */
type LectorDeCuota = Pick<Prisma.TransactionClient, 'maintenanceFee'>;
export async function leerCuota(db: LectorDeCuota, merchantId: number, equipmentId: number) {
  const fila = await db.maintenanceFee.findFirst({ where: { merchantId, equipmentId }, select: COLUMNAS_DE_CUOTA });
  return fila && cuotaParaFuera(fila);
}

type Hecho = { fee: CuotaParaFuera | null } | { conflicto: CuotaParaFuera | null } | { conPeriodos: true } | { hastaAntes: true } | { noAntesDe: string };

/** Hace algo con la cuota SUJETA: mientras, nadie factura un periodo suyo ni la cambia. Si no la hay, no hay nada que sujetar. */
async function conSuFila(tx: Prisma.TransactionClient, merchantId: number, equipmentId: number, hacer: (tx: Prisma.TransactionClient) => Promise<Hecho>): Promise<Hecho> {
  const cuota = await tx.maintenanceFee.findFirst({ where: { merchantId, equipmentId }, select: { id: true } });
  return cuota ? conLaCuotaSujeta(tx, merchantId, [cuota.id], hacer) : hacer(tx);
}

/**
 * Crea o cambia la cuota. Repetir lo que ya está guardado no escribe. Con la transacción que tiene el cerrojo. SCRUM-2198an: el intervalo
 * y el primer día, con algo ya facturado, solo cambian de ahí en adelante; `hoy` decide qué periodos han empezado.
 */
export const guardarCuota = (tx: Prisma.TransactionClient, merchantId: number, equipmentId: number, datos: Cuota, hoy: string) =>
  conSuFila(tx, merchantId, equipmentId, (tx: Prisma.TransactionClient) => guardarSujeta(tx, merchantId, equipmentId, datos, hoy));
async function guardarSujeta(tx: Prisma.TransactionClient, merchantId: number, equipmentId: number, { updatedAt, ...datos }: Cuota, hoy: string): Promise<Hecho> {
  const actual = await leerCuota(tx, merchantId, equipmentId);
  if (actual && huella(actual) === huella(datos)) return { fee: actual };
  if ((actual?.updatedAt ?? null) !== (updatedAt && new Date(updatedAt).toISOString())) return { conflicto: actual };
  const suya = await tx.maintenanceFee.findFirst({ where: { merchantId, equipmentId }, select: { id: true } });
  const r = actual && suya ? await recolocarPeriodos(tx, merchantId, suya.id, actual, datos, hoy) : { firstPeriodStart: datos.firstPeriodStart, conHistoria: false };
  if ('noAntesDe' in r) return r;
  const c = { firstPeriodStart: r.firstPeriodStart, endsOn: datos.endsOn };
  // Con algo ya facturado el primer día es el de lo que queda por venir, y la baja puede caer dentro de lo facturado.
  if (!r.conHistoria && c.firstPeriodStart && c.endsOn && !(c.endsOn >= c.firstPeriodStart)) return { hastaAntes: true };
  const columnas = {
    ...datos,
    firstPeriodStart: c.firstPeriodStart && aFecha(c.firstPeriodStart),
    endsOn: datos.endsOn && aFecha(datos.endsOn),
  };
  if (actual) await tx.maintenanceFee.updateMany({ where: { merchantId, equipmentId }, data: columnas });
  else await tx.maintenanceFee.create({ data: { merchantId, equipmentId, ...columnas } });
  return { fee: await leerCuota(tx, merchantId, equipmentId) };
}

/**
 * Quita la cuota. Si alguno de sus periodos ya está facturado o cerrado no se puede: se perdería qué está cobrado, y al
 * volver a ponerla se cobraría otra vez. Para eso está la fecha de baja.
 */
export const quitarCuota = (tx: Prisma.TransactionClient, merchantId: number, equipmentId: number, updatedAt: string) =>
  conSuFila(tx, merchantId, equipmentId, (tx: Prisma.TransactionClient) => quitarSujeta(tx, merchantId, equipmentId, updatedAt));
async function quitarSujeta(tx: Prisma.TransactionClient, merchantId: number, equipmentId: number, updatedAt: string): Promise<Hecho> {
  const fila = await tx.maintenanceFee.findFirst({ where: { merchantId, equipmentId }, select: COLUMNAS_DE_CUOTA });
  if (!fila) return { fee: null };
  if (fila.updatedAt.toISOString() !== new Date(updatedAt).toISOString()) return { conflicto: cuotaParaFuera(fila) };
  const cobrados = await tx.maintenanceFeePeriod.count({ where: { merchantId, feeId: fila.id, OR: [{ invoiceId: { not: null } }, { closedAs: { not: null } }] } });
  if (cobrados > 0) return { conPeriodos: true };
  await tx.maintenanceFeePeriod.deleteMany({ where: { merchantId, feeId: fila.id } });
  await tx.maintenanceFee.deleteMany({ where: { merchantId, equipmentId } });
  return { fee: null };
}
