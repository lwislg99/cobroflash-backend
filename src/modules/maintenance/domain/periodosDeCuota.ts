// src/modules/maintenance/domain/periodosDeCuota.ts — SCRUM-2198an
//
// LOS PERIODOS DE UNA CUOTA: qué días cubre cada uno, cuándo toca facturarlo y quién lo tiene cogido.
//
// Un periodo no tiene fila hasta que pasa algo con él: se factura, se cierra, o cambia el intervalo cuando ya había empezado.
// Mientras, sale de contar meses desde `firstPeriodStart`. Una fila es siempre uno de esos, o de un ritmo anterior y entonces
// acaba antes de `firstPeriodStart`.
//
// 🔴 TODO EL QUE ESCRIBE PERIODOS PASA POR `conLaCuotaSujeta`. El índice único solo impide repetir el primer día: que dos
// no se solapen, y que nadie cambie la cuota a mitad de una factura, lo sostiene ese cerrojo. Orden: quien necesite además
// el de la serie de facturas lo coge ANTES (así anular y emitir no se esperan el uno al otro).
//
// Aquí no se emite nada ni se avisa a nadie.
import type { Prisma } from '@prisma/client';
import { diaNaturalEn } from '../../../core/zonaDelMerchant';
import { aFecha, SOLO_REVISIONES, sumarMeses } from './agendaRevisiones';
import { historialDelPlan } from './revisionDeFuera';

/** Cerrado sin factura de YaQu. */
export const CIERRES = ['fuera_de_yaqu', 'no_se_cobra'] as const;
type Cierre = (typeof CIERRES)[number];
/** Al empezar: entra en la lista estos días ANTES de su primer día, la semana en que se acaba lo ya cubierto. No emite ni avisa. */
const DIAS_ANTES_DE_EMPEZAR = 7;
/** Tras la revisión: los días que se dejan pasar antes de ponerlo arriba en la lista. Solo ordenan: no impiden facturarlo. */
const DIAS_TRAS_LA_REVISION = 7;

const DIA_MS = 86_400_000;
const masDias = (dia: string, dias: number) => new Date(aFecha(dia).getTime() + dias * DIA_MS).toISOString().slice(0, 10);
const deFecha = (f: Date) => f.toISOString().slice(0, 10);
const elMayor = (dias: readonly string[]) => dias.reduce((a, b) => (b > a ? b : a));

type Fila = { periodStart: Date; periodEnd: Date; invoiceId: number | null; closedAs: string | null };
type Dias = { periodStart: string; periodEnd: string };
/** Lo que decide los periodos de una cuota, con los días como `AAAA-MM-DD`. */
type Ritmo = { intervalMonths: number; firstPeriodStart: string | null; endsOn: string | null };
/** Una revisión hecha: qué día se hizo y qué día tocaba. */
type Revision = { hecha: string; tocaba: string };
type EstadoDePeriodo = 'toca' | 'aun_no' | 'esperando_revision' | 'sin_plan_de_revision' | 'baja' | 'de_otro_ritmo' | 'facturado' | Cierre;
interface Periodo extends Dias {
  state: EstadoDePeriodo;
  /** Desde qué día se puede facturar; `null` si no se sabe (falta la revisión) o ya no toca. */
  dueOn: string | null;
  /** Para ordenar la lista. */
  sortOn: string | null;
  invoiceId: number | null;
}

/**
 * El periodo número `n` (el primero es el 0). Siempre se cuenta desde el PRIMER día y no desde el anterior: así el que empieza el 31
 * vuelve al 31 después de febrero. Acaba la víspera del siguiente, incluida.
 */
function periodoNumero(desde: string, meses: number, n: number): Dias {
  return { periodStart: sumarMeses(desde, meses * n), periodEnd: masDias(sumarMeses(desde, meses * (n + 1)), -1) };
}

/**
 * Si dura lo que dice la cuota ahora. Se cuentan los MESES del calendario entre su comienzo y el del siguiente, no los días: del 28/02 al
 * 30/03, y del 31/01 al 27/02, son un mes; y un año es un año también en bisiesto.
 */
function esDeEsteRitmo(p: Dias, intervalMonths: number): boolean {
  const mes = (dia: string) => Number(dia.slice(0, 4)) * 12 + Number(dia.slice(5, 7));
  return mes(masDias(p.periodEnd, 1)) - mes(p.periodStart) === intervalMonths;
}

/** `30/06/2027` como último día incluido se escribe `01/07/2027`: del mismo día al mismo día. */
const escrito = (dia: string) => dia.split('-').reverse().join('/');
/**
 * Lo que dice en la factura una línea de la cuota: su concepto y el periodo. Si el concepto lleva una descripción (detrás de un salto de
 * línea, SCRUM-603), el periodo va al final de la primera línea, que es el título. Partirlos es cosa del PDF: aquí no se parte nada.
 */
export function conceptoConPeriodo(concepto: string, p: Dias): string {
  return concepto.replace(/\s*(?=\n|$)/, `, periodo del ${escrito(p.periodStart)} al ${escrito(masDias(p.periodEnd, 1))}`);
}

/** Los que han empezado a día `hasta`, en orden. */
function empezados({ firstPeriodStart, intervalMonths }: Ritmo, hasta: string): Dias[] {
  const salida: Dias[] = [];
  if (!firstPeriodStart) return salida;
  for (let n = 0; ; n++) {
    const p = periodoNumero(firstPeriodStart, intervalMonths, n);
    if (p.periodStart > hasta) return salida;
    salida.push(p);
  }
}

/** La revisión de un periodo: la que se hizo esos días, o la que tocaba esos días aunque se hiciera antes o después. */
function suRevision(p: Dias, revisiones: readonly Revision[]): string | null {
  const dentro = (dia: string) => dia >= p.periodStart && dia <= p.periodEnd;
  return revisiones.filter((r) => dentro(r.hecha) || dentro(r.tocaba)).map((r) => r.hecha).sort()[0] ?? null;
}

/**
 * Los periodos de una cuota: los que tienen fila, los que ya han empezado y el siguiente. `revisiones` es `null` si la instalación no
 * tiene ningún plan de revisión.
 */
function periodosDeLaCuota(cuota: Ritmo & { billWhen: string }, filas: readonly Fila[], revisiones: readonly Revision[] | null, hoy: string): Periodo[] {
  const hastaHoy = empezados(cuota, hoy);
  const siguiente = cuota.firstPeriodStart ? [periodoNumero(cuota.firstPeriodStart, cuota.intervalMonths, hastaHoy.length)] : [];
  const conFila = new Map(filas.map((f) => [deFecha(f.periodStart), f]));
  const dias = new Map([...hastaHoy, ...siguiente].map((p) => [p.periodStart, p]));
  for (const [periodStart, f] of conFila) dias.set(periodStart, { periodStart, periodEnd: deFecha(f.periodEnd) });

  return [...dias.values()].sort((a, b) => (a.periodStart < b.periodStart ? -1 : 1)).map((p) => {
    const fila = conFila.get(p.periodStart);
    const sinDia = (state: EstadoDePeriodo): Periodo => ({ ...p, state, dueOn: null, sortOn: null, invoiceId: fila?.invoiceId ?? null });
    if (fila && fila.invoiceId !== null) return sinDia('facturado');
    if (fila && fila.closedAs !== null) return sinDia(fila.closedAs as Cierre);
    if (cuota.endsOn && p.periodStart > cuota.endsOn) return sinDia('baja');
    // 🔴 Conserva las fechas de antes, y el precio de entonces no está guardado: con el de ahora, un año saldría al precio de un mes.
    if (!esDeEsteRitmo(p, cuota.intervalMonths)) return sinDia('de_otro_ritmo');
    let dueOn: string, sortOn: string;
    if (cuota.billWhen === 'tras_revision') {
      if (!revisiones) return sinDia('sin_plan_de_revision');
      const hecha = suRevision(p, revisiones);
      if (!hecha) return sinDia('esperando_revision');
      dueOn = elMayor([hecha, p.periodStart]);
      sortOn = elMayor([masDias(hecha, DIAS_TRAS_LA_REVISION), p.periodStart]);
    } else {
      dueOn = sortOn = cuota.billWhen === 'al_acabar' ? masDias(p.periodEnd, 1) : masDias(p.periodStart, -DIAS_ANTES_DE_EMPEZAR);
    }
    return { ...p, state: dueOn <= hoy ? 'toca' : 'aun_no', dueOn, sortOn, invoiceId: null };
  });
}

// ── LEER ─────────────────────────────────────────────────────────────────────────────────────────────

/** Solo lee: no pide una transacción. Quien va a escribir le pasa la suya, con la cuota ya sujeta. */
type Lector = Pick<Prisma.TransactionClient, 'maintenanceFee' | 'maintenanceFeePeriod' | 'maintenancePlan' | 'job' | 'customerEvent'>;
const COLUMNAS_DE_PERIODO = { id: true, periodStart: true, periodEnd: true, invoiceId: true, closedAs: true } as const;

/**
 * Las revisiones hechas del plan que cuenta: el que va al mismo ritmo que la cuota y, si no lo hay, el de intervalo más LARGO (con una
 * anual y una trimestral, la anual). Los pausados solo cuentan si no hay ninguno en marcha. `null` si no tiene ningún plan.
 */
async function revisionesDeLaInstalacion(db: Lector, merchantId: number, equipmentId: number, cadaCuanto: number, zona: string): Promise<Revision[] | null> {
  const todos = await db.maintenancePlan.findMany({
    where: { merchantId, ...SOLO_REVISIONES, equipmentId }, select: { id: true, intervalMonths: true, active: true, lastDoneOn: true },
  });
  if (todos.length === 0) return null;
  const candidatos = todos.some((p) => p.active) ? todos.filter((p) => p.active) : todos;
  const cuenta = candidatos.some((p) => p.intervalMonths === cadaCuanto) ? cadaCuanto : Math.max(...candidatos.map((p) => p.intervalMonths));
  const suyas: Revision[] = [];
  for (const { id, lastDoneOn } of candidatos.filter((p) => p.intervalMonths === cuenta)) {
    // Las firmadas en YaQu y las que se apuntan hechas a distancia o en papel; lo deshecho no sale (SCRUM-2198am).
    for (const h of (await historialDelPlan(db, merchantId, id, zona))?.done ?? []) suyas.push({ hecha: h.doneOn, tocaba: h.dueOn ?? h.doneOn });
    // La última que consta en el plan puede no estar ahí: la trajo el Excel o se escribió a mano.
    if (lastDoneOn) suyas.push({ hecha: deFecha(lastDoneOn), tocaba: deFecha(lastDoneOn) });
  }
  return suyas;
}

/** La cuota de una instalación con sus periodos a día de hoy en la `zona` de la empresa; `null` si no tiene. */
export async function leerPeriodos(db: Lector, merchantId: number, equipmentId: number, zona: string) {
  const hoy = diaNaturalEn(new Date(), zona);
  const cuota = await db.maintenanceFee.findFirst({
    where: { merchantId, equipmentId },
    select: { id: true, lines: true, intervalMonths: true, firstPeriodStart: true, billWhen: true, endsOn: true, updatedAt: true },
  });
  if (!cuota) return null;
  const ritmo = {
    intervalMonths: cuota.intervalMonths, billWhen: cuota.billWhen,
    firstPeriodStart: cuota.firstPeriodStart && deFecha(cuota.firstPeriodStart), endsOn: cuota.endsOn && deFecha(cuota.endsOn),
  };
  const filas = await db.maintenanceFeePeriod.findMany({ where: { merchantId, feeId: cuota.id }, select: COLUMNAS_DE_PERIODO });
  const revisiones = cuota.billWhen === 'tras_revision' ? await revisionesDeLaInstalacion(db, merchantId, equipmentId, cuota.intervalMonths, zona) : [];
  return {
    hoy, feeId: cuota.id, lines: cuota.lines, updatedAt: cuota.updatedAt.toISOString(), billWhen: cuota.billWhen,
    faltaElPrimerDia: ritmo.firstPeriodStart === null, periodos: periodosDeLaCuota(ritmo, filas, revisiones, hoy),
  };
}

// ── ESCRIBIR ─────────────────────────────────────────────────────────────────────────────────────────

/** 🔴 LA PUERTA. Bloquea la fila de esas cuotas hasta que acabe la transacción y entonces deja escribir. Lo que se mire, DENTRO. */
export async function conLaCuotaSujeta<T>(tx: Prisma.TransactionClient, merchantId: number, cuotas: readonly number[], hacer: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  await tx.$executeRaw`SELECT id FROM maintenance_fees WHERE merchant_id = ${merchantId}::int AND id = ANY(${[...cuotas]}::int[]) ORDER BY id FOR UPDATE`;
  return hacer(tx);
}

const LIBRE = { invoiceId: null, closedAs: null } as const;

/** Que el periodo tenga fila. Con la cuota sujeta nadie la crea entre mirar y escribir. */
async function conFila(tx: Prisma.TransactionClient, merchantId: number, feeId: number, p: Dias) {
  const periodStart = aFecha(p.periodStart), periodEnd = aFecha(p.periodEnd);
  const ya = await tx.maintenanceFeePeriod.findFirst({ where: { merchantId, feeId, periodStart }, select: { id: true } });
  if (!ya) await tx.maintenanceFeePeriod.create({ data: { merchantId, feeId, periodStart, periodEnd } });
  return { feeId, periodStart, periodEnd };
}

/** Ata el periodo a su factura SI sigue libre, y dice si lo ha hecho. Con la cuota sujeta y en la transacción que emite. */
export async function tomarPeriodo(tx: Prisma.TransactionClient, merchantId: number, feeId: number, p: Dias, invoiceId: number): Promise<boolean> {
  const suya = await conFila(tx, merchantId, feeId, p);
  const { count } = await tx.maintenanceFeePeriod.updateMany({ where: { merchantId, ...suya, ...LIBRE }, data: { invoiceId } });
  return count === 1;
}

/** Lo cierra sin factura de YaQu, o lo vuelve a abrir (`null`). Uno facturado no se toca. Con la cuota sujeta. */
export async function cerrarPeriodo(tx: Prisma.TransactionClient, merchantId: number, feeId: number, p: Dias, closedAs: Cierre | null): Promise<boolean> {
  const suya = await conFila(tx, merchantId, feeId, p);
  const { count } = await tx.maintenanceFeePeriod.updateMany({ where: { merchantId, ...suya, invoiceId: null }, data: { closedAs } });
  return count === 1;
}

/**
 * La factura se ha anulado, o rectificado entera: su periodo queda libre con las MISMAS fechas y se puede volver a facturar. Devuelve lo
 * soltado para que quede escrito en la auditoría, y nada si la factura no era de una cuota.
 */
export async function soltarPeriodosDeCuota(tx: Prisma.TransactionClient, merchantId: number, invoiceId: number) {
  const suyos = await tx.maintenanceFeePeriod.findMany({ where: { merchantId, invoiceId }, select: { feeId: true, periodStart: true, periodEnd: true } });
  if (suyos.length === 0) return {};
  await conLaCuotaSujeta(tx, merchantId, suyos.map((p) => p.feeId), (tx: Prisma.TransactionClient) =>
    tx.maintenanceFeePeriod.updateMany({ where: { merchantId, invoiceId }, data: { invoiceId: null } }));
  return { periodosDeCuota: suyos.map((p) => ({ feeId: p.feeId, periodStart: deFecha(p.periodStart), periodEnd: deFecha(p.periodEnd) })) };
}

/**
 * CAMBIAR EL INTERVALO O EL PRIMER DÍA. Sin nada facturado ni cerrado, se empieza de cero con lo nuevo. Con algo, lo ya empezado se queda
 * como era (se le crea su fila con el ritmo VIEJO) y lo nuevo cuenta desde el día siguiente. Si se escribe otro primer día:
 *   · más tarde: vale, y el hueco es a propósito;
 *   · antes: vale hasta el día siguiente a lo último facturado o cerrado. Lo que no estaba cobrado desde ese día se vuelve a contar con el
 *     ritmo nuevo, así que no se pierde ningún día; por eso no puede caer en medio de uno, que dejaría sus primeros días sin cobrar.
 * Devuelve ese primer día, o `noAntesDe` si no vale el que se pide. `conHistoria`: si queda algo de antes. Con la cuota sujeta.
 */
export async function recolocarPeriodos(
  tx: Prisma.TransactionClient, merchantId: number, feeId: number, antes: Ritmo, pedido: Ritmo, hoy: string,
): Promise<{ firstPeriodStart: string | null; conHistoria: boolean } | { noAntesDe: string }> {
  const filas = await tx.maintenanceFeePeriod.findMany({ where: { merchantId, feeId }, select: COLUMNAS_DE_PERIODO });
  const cogidas = filas.filter((f) => f.invoiceId !== null || f.closedAs !== null);
  const primero = antes.firstPeriodStart;
  const conHistoria = primero !== null && (cogidas.length > 0 || filas.some((f) => deFecha(f.periodStart) < primero));
  if (pedido.intervalMonths === antes.intervalMonths && pedido.firstPeriodStart === primero) return { firstPeriodStart: primero, conHistoria };
  // Las filas libres que sobran, por su número: no son un cobro, solo fechas del ritmo viejo.
  const quitar = async (sobran: typeof filas) => {
    const ids = sobran.filter((f) => !cogidas.includes(f)).map((f) => f.id);
    if (ids.length > 0) await tx.maintenanceFeePeriod.deleteMany({ where: { merchantId, feeId, ...LIBRE, id: { in: ids } } });
  };
  if (!conHistoria) {
    await quitar(filas);
    return { firstPeriodStart: pedido.firstPeriodStart, conHistoria };
  }

  // Lo de delante de uno cogido también se queda: si no, quedaría un hueco sin cobrar en medio.
  const hasta = elMayor([hoy, ...cogidas.map((f) => deFecha(f.periodStart))]);
  const suyos = empezados(antes, hasta).filter((p) => !antes.endsOn || p.periodStart <= antes.endsOn);
  const finDeLoCogido = cogidas.map((f) => deFecha(f.periodEnd));
  const desde = masDias(elMayor([masDias(primero, -1), ...suyos.map((p) => p.periodEnd), ...finDeLoCogido]), 1);
  const elPedido = pedido.firstPeriodStart === primero ? desde : pedido.firstPeriodStart;
  if (elPedido === null) return { noAntesDe: desde };
  if (elPedido < desde) {
    const cogidoHasta = finDeLoCogido.length > 0 ? elMayor(finDeLoCogido) : null;
    if (cogidoHasta !== null && elPedido <= cogidoHasta) return { noAntesDe: masDias(cogidoHasta, 1) };
    const deAntes = [...suyos, ...filas.map((f) => ({ periodStart: deFecha(f.periodStart), periodEnd: deFecha(f.periodEnd) }))];
    const partido = deAntes.find((p) => p.periodStart < elPedido && p.periodEnd >= elPedido);
    if (partido) return { noAntesDe: masDias(partido.periodEnd, 1) };
  }
  // Desde aquí cuenta lo nuevo. Si hay hueco, desde donde acaba lo de antes.
  const corte = elPedido < desde ? elPedido : desde;
  const seQuedan = suyos.filter((p) => p.periodStart < corte);
  for (const p of seQuedan) await conFila(tx, merchantId, feeId, p);
  await quitar(filas.filter((f) => deFecha(f.periodStart) >= corte));
  return { firstPeriodStart: elPedido, conHistoria: seQuedan.length > 0 || filas.some((f) => deFecha(f.periodStart) < corte) };
}
