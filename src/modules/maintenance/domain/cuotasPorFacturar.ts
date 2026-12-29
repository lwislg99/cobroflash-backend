// src/modules/maintenance/domain/cuotasPorFacturar.ts — SCRUM-2198ar
//
// QUÉ CUOTAS TOCA FACTURAR EN TODA LA EMPRESA: cada instalación con SU periodo, el más atrasado de los que están sin cobrar.
//
// Qué periodos tiene una cuota y cómo está cada uno lo decide `leerPeriodos`, la misma lectura que hace quien factura. Aquí no se
// vuelve a calcular: se le da una base ya leída de una vez, para que 2.500 instalaciones no sean 10.000 consultas.
//
// Solo lee. No emite, no avisa y no guarda nada; quien factura lo vuelve a mirar todo con la cuota sujeta.
import { prisma } from '../../../core/db/prisma';
import { ERROR_CAUSA_LINEA_NO_EMITIBLE } from '../../../core/validation/causaLineaEmitible';
import { ERROR_TIPO_IVA_NO_EMITIBLE, tipoIvaNoEmitible } from '../../../core/validation/tiposIvaEmitibles';
import { loQueTocaFacturar } from '../../invoicing/domain/facturaDeLaCuota';
import { ERROR_SIN_LINEAS, esErrorSinLineas, exigirLineasFacturables } from '../../invoicing/domain/lineasFacturables';
import { calcVatBreakdown } from '../../invoicing/domain/vat.service';
import { REVISION_DE_FUERA } from '../../system/customerEvents.service';
import { COLUMNAS_DE_PLAN, SOLO_REVISIONES } from './agendaRevisiones';
import { leerPeriodos } from './periodosDeCuota';

/** `falta_algo`: no se puede facturar hasta que alguien arregle la cuota. `state` dice qué. */
export const ESTADO_DE_CUOTA = ['toca', 'falta_algo', 'esperando_revision', 'aun_no'] as const;
type EstadoDeCuota = (typeof ESTADO_DE_CUOTA)[number];

// ── La base ya leída ─────────────────────────────────────────────────────────────────────────────────

type Fila = Record<string, unknown>;
type Donde = Record<string, unknown>;

/**
 * Una tabla en memoria que entiende las condiciones que usa `leerPeriodos` y ninguna más. 🔴 Una condición o una columna que no
 * conoce FALLA: si mañana esa lectura filtra por algo nuevo, esta lista da un error, y no un estado equivocado con buena cara.
 */
function mesa<F extends Fila>(filas: readonly F[], ...claves: (keyof F & string)[]) {
  const por = new Map(claves.map((k) => {
    const montones = new Map<unknown, F[]>();
    for (const f of filas) { const suyo = montones.get(f[k]); if (suyo) suyo.push(f); else montones.set(f[k], [f]); }
    return [k, montones];
  }));
  const cumple = (f: F, k: string, quiere: unknown): boolean => {
    if (!(k in f)) throw new Error(`cuotasPorFacturar: no se ha leído la columna ${k}`);
    if (quiere === null || typeof quiere !== 'object') return f[k] === quiere;
    const [op, ...mas] = Object.keys(quiere);
    if (mas.length === 0 && op === 'in') return (quiere as { in: unknown[] }).in.includes(f[k]);
    if (mas.length === 0 && op === 'not') return f[k] !== (quiere as { not: unknown }).not;
    throw new Error(`cuotasPorFacturar: no entiende la condición de ${k}`);
  };
  const findMany = async ({ where }: { where: Donde }): Promise<F[]> => {
    // Por su índice, también con `in`: si no, cada instalación recorrería la tabla entera.
    const pide = (k: string) => (typeof where[k] === 'number' ? [where[k]] : (where[k] as { in?: unknown[] } | undefined)?.in);
    const clave = claves.find(pide);
    const suyas = clave ? (pide(clave) as unknown[]).flatMap((v) => por.get(clave)?.get(v) ?? []) : filas;
    return suyas.filter((f) => Object.entries(where).every(([k, quiere]) => cumple(f, k, quiere)));
  };
  return { findMany, findFirst: async (que: { where: Donde }) => (await findMany(que))[0] ?? null };
}

/** Todo lo que necesita `leerPeriodos` para cualquier cuota de la empresa, en cinco consultas como mucho. */
async function baseYaLeida(merchantId: number) {
  const [cuotas, periodos] = await Promise.all([
    prisma.maintenanceFee.findMany({
      where: { merchantId },
      select: { id: true, merchantId: true, equipmentId: true, lines: true, intervalMonths: true, firstPeriodStart: true, billWhen: true, endsOn: true, updatedAt: true },
    }),
    prisma.maintenanceFeePeriod.findMany({
      where: { merchantId }, select: { id: true, merchantId: true, feeId: true, periodStart: true, periodEnd: true, invoiceId: true, closedAs: true },
    }),
  ]);
  // Las revisiones solo cuentan en las cuotas que se facturan después de una. Los trabajos van enteros, también los que siguen abiertos:
  // el historial de un plan pregunta por los dos.
  const esperan = cuotas.filter((c) => c.billWhen === 'tras_revision').map((c) => c.equipmentId);
  const [planes, trabajos, deFuera] = esperan.length === 0 ? [[], [], []] : await Promise.all([
    prisma.maintenancePlan.findMany({ where: { merchantId, ...SOLO_REVISIONES }, orderBy: { id: 'asc' }, select: { ...COLUMNAS_DE_PLAN, merchantId: true, proposeQuote: true } }),
    prisma.job.findMany({
      where: { merchantId, maintenancePlanId: { not: null } }, orderBy: { id: 'asc' },
      select: { id: true, merchantId: true, status: true, maintenancePlanId: true, scheduledAt: true, maintenanceDueOn: true, maintenanceCompletedOn: true, archivedAt: true },
    }),
    prisma.customerEvent.findMany({
      where: { merchantId, type: REVISION_DE_FUERA }, orderBy: { id: 'asc' },
      select: { id: true, merchantId: true, customerId: true, type: true, detail: true, createdAt: true, meta: true },
    }),
  ]);
  const db = {
    maintenanceFee: mesa(cuotas, 'equipmentId'), maintenanceFeePeriod: mesa(periodos, 'feeId'), maintenancePlan: mesa(planes, 'id', 'equipmentId'),
    job: mesa(trabajos, 'maintenancePlanId'),
  };
  // Lo apuntado de fuera se guarda por CLIENTE y su plan va dentro de `meta`, así que quien lo lee recorre todo lo del cliente. A cada
  // instalación se le dan solo los apuntes de sus planes: con todas del mismo cliente, si no, serían las instalaciones al cuadrado.
  const porPlan = new Map<unknown, typeof deFuera>();
  for (const e of deFuera) { const plan = (e.meta as { planId?: unknown } | null)?.planId; const suyos = porPlan.get(plan); if (suyos) suyos.push(e); else porPlan.set(plan, [e]); }
  const susPlanes = new Map<unknown, number[]>();
  for (const p of planes) { const suyos = susPlanes.get(p.equipmentId); if (suyos) suyos.push(p.id); else susPlanes.set(p.equipmentId, [p.id]); }
  const dbDe = (equipmentId: number) => ({
    ...db, customerEvent: mesa((susPlanes.get(equipmentId) ?? []).flatMap((id) => porPlan.get(id) ?? [])),
  }) as unknown as Parameters<typeof leerPeriodos>[0];
  return { cuotas, dbDe };
}

// ── Una fila por instalación ─────────────────────────────────────────────────────────────────────────

type Linea = { qty: number; price: number; tax: number; causa?: unknown };
type Leida = NonNullable<Awaited<ReturnType<typeof leerPeriodos>>>;

/** De una cuota con varios periodos sin cobrar se enseña uno: el primero que toca y, si no toca ninguno, el que pide hacer algo. */
const CUAL_SE_ENSENA = ['toca', 'de_otro_ritmo', 'esperando_revision', 'sin_plan_de_revision', 'aun_no'] as const;

/** Lo que impide facturar esta cuota, con los mismos códigos que da la ruta que emite. Aquí solo avisa: quien decide es ella. */
function loQueLeFalta(cuota: Leida, lineas: Linea[]): string | null {
  if (cuota.faltaElPrimerDia) return 'falta_primer_dia';
  try {
    exigirLineasFacturables(lineas); // el portón de quien emite, no otra cuenta
  } catch (e) {
    if (esErrorSinLineas(e)) return ERROR_SIN_LINEAS;
    throw e;
  }
  if (tipoIvaNoEmitible(lineas) !== null) return ERROR_TIPO_IVA_NO_EMITIBLE;
  return lineas.some((l) => l.causa != null) ? ERROR_CAUSA_LINEA_NO_EMITIBLE : null;
}

function filaDeCuota(cuota: Leida) {
  const lineas = (Array.isArray(cuota.lines) ? cuota.lines : []) as Linea[];
  const falta = loQueLeFalta(cuota, lineas);
  const elegido = CUAL_SE_ENSENA.map((estado) => cuota.periodos.find((p) => p.state === estado)).find(Boolean) ?? null;
  // Todo cobrado o de baja: no hay nada que hacer con ella. Si no se sabe desde cuándo se cobra, sí: ponerlo.
  if (!elegido && !cuota.faltaElPrimerDia) return null;
  const state = falta ?? (elegido?.state as string);
  const estado: EstadoDeCuota = state === 'toca' || state === 'aun_no' || state === 'esperando_revision' ? state : 'falta_algo';
  const { base, cuota: iva } = calcVatBreakdown(lineas as Parameters<typeof calcVatBreakdown>[0]);
  return {
    estado, state, periodStart: elegido?.periodStart ?? null, periodEnd: elegido?.periodEnd ?? null, dueOn: elegido?.dueOn ?? null, sortOn: elegido?.sortOn ?? null,
    /** Cuántos periodos MÁS tocan ya. Se facturan de uno en uno, el más antiguo primero. */
    alsoDue: cuota.periodos.filter((p) => p.state === 'toca' && p !== elegido).length,
    amount: { base: base.toFixed(2), vat: iva.toFixed(2), total: (base + iva).toFixed(2) }, updatedAt: cuota.updatedAt,
  };
}
export type CuotaDeLaLista = NonNullable<ReturnType<typeof filaDeCuota>>;

/** Las cuotas de la empresa con algo pendiente, por instalación, y el día de hoy en su zona. */
export async function cuotasPendientes(merchantId: number, zona: string): Promise<Map<number, CuotaDeLaLista>> {
  const { cuotas, dbDe } = await baseYaLeida(merchantId);
  const filas = new Map<number, CuotaDeLaLista>();
  for (const { equipmentId } of cuotas) {
    const leida = await leerPeriodos(dbDe(equipmentId), merchantId, equipmentId, zona);
    const fila = leida && filaDeCuota(leida);
    if (fila) filas.set(equipmentId, fila);
  }
  return filas;
}

/** Lo que le pasa a UNA cuota. Lo demás que contesta quien factura vale para toda la empresa. */
const DE_UNA_CUOTA: readonly unknown[] = [null, 'falta_primer_dia', ERROR_SIN_LINEAS, ERROR_TIPO_IVA_NO_EMITIBLE, ERROR_CAUSA_LINEA_NO_EMITIBLE];

/**
 * Por qué esta empresa no puede facturar ninguna cuota, o `null`; y su moneda. Se le pregunta a quien factura, por una instalación
 * cualquiera, porque lo de la empresa es lo primero que mira: aquí no se escribe otra vez quién puede y quién no. Si esa la acaban de
 * borrar, o su cuota, se pregunta por otra. Tras unas pocas se deja sin saber: quien factura lo vuelve a mirar.
 */
export async function loQueImpideATodas(merchantId: number, instalaciones: readonly number[]) {
  for (const id of instalaciones.slice(0, 5)) {
    const dice = await loQueTocaFacturar(merchantId, id).catch((e: { status?: number }) => { if (e.status === 404) return null; throw e; });
    if (dice?.amount) return { blockedBy: DE_UNA_CUOTA.includes(dice.blockedBy) ? null : dice.blockedBy, currency: dice.amount.currency };
  }
  return { blockedBy: null, currency: null };
}
