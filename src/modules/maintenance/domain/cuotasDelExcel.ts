// src/modules/maintenance/domain/cuotasDelExcel.ts — SCRUM-2198ap
//
// LAS CUOTAS QUE TRAE UN EXCEL DE INSTALACIONES: qué cuota sale de cada fila, guardarlas y quitarlas al deshacer. Lo que dice cada celda
// lo lee `leerCuotaDelExcel.ts`; qué vale como cuota lo decide `cuotaSchema`, la misma regla que en la ficha.
//
// · Una cuota que ya está NO SE PISA NUNCA. Solo se pone donde no hay.
// · O entra con todo lo que decía la fila, o no entra y se dice. Si faltase algo que el Excel sí decía, al traerlo otra vez ya no se
//   podría completar: la instalación ya tendría cuota. Lo único que puede faltar es «facturado hasta», si la fila no lo trae.
// · Aquí no se emite nada, no se crean periodos y no se avisa a nadie.
import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { calcVatBreakdown } from '../../invoicing/domain/vat.service';
import type { Duda } from '../../system/domain/importadorCatalogo/motor';
import type { SignoDecimal } from '../../system/domain/importadorCatalogo/importeEs';
import { aFecha, sumarMeses } from './agendaRevisiones';
import { cuotaSchema } from './cuotaDeInstalacion';
import { sinImporte, type CuotaLeida } from './leerCuotaDelExcel';

/** Lo que contesta la persona para todo el Excel. `null`: aún no lo ha dicho. */
export type RespuestasDeCuota = {
  conIva: boolean | null;
  /** Solo cuentan si el Excel no trae esa columna. */
  iva: number | null; meses: number | null;
  cuando: z.infer<typeof cuotaSchema>['billWhen'] | null;
  /** Una fecha suelta en «facturado hasta»: ¿es el último día cobrado, o el día en que empieza lo siguiente? */
  hasta: 'cubierto' | 'empieza' | null;
  decimal: SignoDecimal | null;
};
type DatosDeCuota = Omit<z.infer<typeof cuotaSchema>, 'updatedAt'>;
/** `total`: lo que sumará cada factura, con el IVA. */
export type CuotaQueNace = DatosDeCuota & { total: number };

/** Los nombres que ya ofrece la ficha (SCRUM-2198 c.25378). Salen en la factura. */
const CONCEPTO = { mantenimiento: 'Mantenimiento', conexion: 'Conexión con la central' } as const;

const DIA_MS = 86_400_000;
const alDiaSiguiente = (dia: string) => new Date(aFecha(dia).getTime() + DIA_MS).toISOString().slice(0, 10);
const esFinDeMes = (dia: string) => alDiaSiguiente(dia).endsWith('-01');

/**
 * Las líneas, con el precio SIN IVA. Si los importes ya lo llevaban, se busca el precio con el que la factura vuelve a dar JUSTO el
 * importe del Excel, echando la cuenta de la propia factura: con dos decimales, si no con los cuatro que admite un precio, y si no
 * moviendo el último una diezmilésima cada vez. `justo: false`, si no lo hay.
 */
function lineasDeLosImportes(importes: readonly { concept: string; valor: number }[], tax: number, conIva: boolean) {
  const lineas = (precios: readonly number[]) => importes.map(({ concept }, i) => ({ concept, qty: 1, price: precios[i], tax }));
  const total = (precios: readonly number[]) => { const { base, cuota } = calcVatBreakdown(lineas(precios)); return Math.round((base + cuota) * 100); };
  const hecho = (precios: readonly number[], justo: boolean) => ({ lines: lineas(precios), total: total(precios) / 100, justo });
  const valores = importes.map((i) => i.valor);
  if (!conIva) return hecho(valores, true);
  const pedido = Math.round(valores.reduce((s, v) => s + v, 0) * 100);
  const sinIva = (decimales: number) => valores.map((v) => Number((v / (1 + tax)).toFixed(decimales)));
  for (const precios of [sinIva(2), sinIva(4)]) if (total(precios) === pedido) return hecho(precios, true);
  const cerca = sinIva(4), ultimo = cerca.length - 1;
  for (let paso = 1; paso <= 100; paso++) {
    for (const lado of [1, -1]) {
      const precios = [...cerca.slice(0, ultimo), Number((cerca[ultimo] + (lado * paso) / 10_000).toFixed(4))];
      if (precios[ultimo] >= 0 && total(precios) === pedido) return hecho(precios, true);
    }
  }
  return hecho(cerca, false);
}

/** El código de `cuotaSchema` → el aviso de la fila. */
const AVISO_DEL_CODIGO: Readonly<Record<string, string>> = { iva: 'cuota_iva_no_admitido', total_alto: 'cuota_demasiado_alta', desde: 'cuota_fecha_no_se_entiende', cada_cuanto: 'cuota_cada_no_se_entiende' };

type Columnas = { iva: boolean; meses: boolean };
type LectorDeCuotas = Pick<Prisma.TransactionClient, 'maintenanceFee'>;
type Instalacion = { leida: CuotaLeida | null; dudas: Duda[]; yaTiene: boolean };

/**
 * Qué cuota sale de cada fila, para la vista previa y para importar. `null` si el Excel no trae ningún importe: entonces todo sigue
 * como si esto no existiera.
 */
export async function cuotasDelArchivo(
  db: LectorDeCuotas, merchantId: number, leidas: readonly (CuotaLeida | null)[], columnas: Columnas, respuestas: RespuestasDeCuota, hoy: string,
) {
  if (!leidas.some((l) => l !== null)) return null;
  const conCuota = new Set((await db.maintenanceFee.findMany({ where: { merchantId }, select: { equipmentId: true } })).map((c) => c.equipmentId));
  const { conIva, cuando } = respuestas;
  /** Por instalación: la que ya está, por su número; la que nace, por su referencia. Con una fila por detector son varias filas. */
  const vistas = new Map<number | string, Instalacion>();
  const fechasSueltas: string[] = [], dudosos: string[] = [];

  /** El primer día que factura YaQu; `null` si no se sabe. */
  function desdeCuando(hasta: CuotaLeida['hasta'], dudas: Duda[]): string | null {
    if (hasta === null) { dudas.push({ motivo: 'cuota_sin_facturado_hasta', roles: ['facturado_hasta'] }); return null; }
    if ('siguiente' in hasta) return hasta.siguiente;
    const finDeMes = esFinDeMes(hasta.dia);
    if (!finDeMes) fechasSueltas.push(hasta.dia); // a fin de mes no hace falta preguntar: es el último día cubierto
    if (respuestas.hasta === null) return finDeMes ? alDiaSiguiente(hasta.dia) : null;
    if (respuestas.hasta === 'cubierto') return alDiaSiguiente(hasta.dia);
    if (finDeMes) dudas.push({ motivo: 'cuota_desde_fin_de_mes', valor: hasta.dia, roles: ['facturado_hasta'] });
    return hasta.dia;
  }

  function cuotaDe(leida: CuotaLeida, dudas: Duda[]): CuotaQueNace | null {
    const no = (motivo: string, roles: readonly string[], valor?: string) => { dudas.push({ motivo, ...(valor && { valor }), roles }); return null; };
    if (leida.dudoso !== null) dudosos.push(leida.dudoso);
    if (leida.dudas.length > 0) { dudas.push(...leida.dudas); return null; }
    const tax = columnas.iva ? leida.iva : respuestas.iva, meses = columnas.meses ? leida.meses : respuestas.meses;
    if (columnas.iva && tax === null) return no('cuota_sin_iva', ['iva']);
    if (columnas.meses && meses === null) return no('cuota_sin_cada', ['cada_factura']);
    if (conIva === null || tax === null || meses === null || cuando === null) return null; // falta contestar: lo dice `faltaContestar`
    const deImportes = (['mantenimiento', 'conexion'] as const).flatMap((k) => (leida[k] ? [{ concept: CONCEPTO[k], valor: leida[k] }] : []));
    if (deImportes.length === 0) return no('cuota_a_cero', ['cuota', 'cuota_conexion']);
    // «Cuota mensual» y se factura cada tres meses: no se sabe si el importe es de un mes o de los tres.
    if (leida.mesesDelTitulo.some((m) => m !== meses)) return no('cuota_de_otro_periodo', ['cuota', 'cuota_conexion'], String(meses));
    const { lines, total, justo } = lineasDeLosImportes(deImportes, tax, conIva);
    const suyas: Duda[] = [];
    const firstPeriodStart = desdeCuando(leida.hasta, suyas);
    const vale = cuotaSchema.safeParse({ lines, intervalMonths: meses, firstPeriodStart, billWhen: cuando, batteryIncluded: leida.bateria, endsOn: null, updatedAt: null });
    if (!vale.success) {
      const { message, path } = vale.error.issues[0];
      return no(AVISO_DEL_CODIGO[message] ?? 'cuota_importe_no_se_entiende', path[0] === 'firstPeriodStart' ? ['facturado_hasta'] : ['cuota', 'cuota_conexion']);
    }
    dudas.push(...suyas);
    if (!justo) dudas.push({ motivo: 'cuota_no_cuadra', valor: total.toFixed(2), roles: ['cuota', 'cuota_conexion'] });
    // Dos periodos enteros sin facturar, o uno que empieza más allá del siguiente: casi siempre es el año mal escrito.
    if (firstPeriodStart && (sumarMeses(firstPeriodStart, meses * 2) <= hoy || firstPeriodStart > sumarMeses(hoy, meses + 1))) {
      dudas.push({ motivo: 'cuota_fecha_lejos', valor: firstPeriodStart, roles: ['facturado_hasta'] });
    }
    const { updatedAt: _version, ...datos } = vale.data;
    return { ...datos, total };
  }

  /** Dos filas de la misma instalación dicen lo mismo si nada de lo que traen las dos se contradice. */
  const claves = ['mantenimiento', 'conexion', 'iva', 'meses', 'hasta', 'bateria'] as const;
  const contradice = (a: CuotaLeida, b: CuotaLeida) => b.dudas.length > 0 || claves.some((k) => b[k] !== null && JSON.stringify(a[k]) !== JSON.stringify(b[k]));

  return {
    yaTiene: (equipmentId: number) => conCuota.has(equipmentId),
    /** La cuota que pone esta fila en su instalación, o `null`. Lo que haya que decir va a `dudas`. */
    deLaFila(instalacion: number | string, leida: CuotaLeida | null, dudas: Duda[]): CuotaQueNace | null {
      let suya = vistas.get(instalacion);
      if (!suya) {
        suya = { leida: null, dudas, yaTiene: typeof instalacion === 'number' && conCuota.has(instalacion) };
        vistas.set(instalacion, suya);
        if (suya.yaTiene && leida && !sinImporte(leida)) dudas.push({ motivo: 'ya_tiene_cuota', roles: ['cuota', 'cuota_conexion'] });
      }
      if (suya.yaTiene || !leida || sinImporte(leida)) return null;
      if (suya.leida) {
        if (contradice(suya.leida, leida)) dudas.push({ motivo: 'cuota_distinta_en_otra_fila', roles: ['cuota', 'cuota_conexion'] });
        return null;
      }
      suya.leida = leida;
      return cuotaDe(leida, dudas);
    },
    /** Al acabar con las filas: las instalaciones de las que ninguna trae importe se dicen en la primera suya. */
    cerrar() { for (const i of vistas.values()) if (!i.leida && !i.yaTiene) i.dudas.push({ motivo: 'cuota_sin_importe', roles: ['cuota', 'cuota_conexion'] }); },
    /** Lo que queda por contestar, y las dos preguntas que solo salen si alguna fila las necesita, con un ejemplo suyo. */
    preguntas() {
      const hasta = fechasSueltas.length > 0 ? { filas: fechasSueltas.length, ejemplo: fechasSueltas[0] } : null;
      const decimal = dudosos.length > 0 ? { filas: dudosos.length, ejemplo: dudosos[0] } : null;
      const faltaContestar = Object.entries({
        conIva: conIva === null, iva: !columnas.iva && respuestas.iva === null, meses: !columnas.meses && respuestas.meses === null, cuando: cuando === null,
        hasta: hasta !== null && respuestas.hasta === null, decimal: decimal !== null && respuestas.decimal === null,
      }).flatMap(([cual, falta]) => (falta ? [cual] : []));
      return { hasta, decimal, faltaContestar };
    },
  };
}

// ── ESCRIBIR ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * Que ninguna de estas instalaciones se borre mientras se le pone la cuota: borrarla desde la ficha del cliente no coge el cerrojo de la
 * empresa. `false` si alguna ya no está: hay que volver a mirar.
 */
export async function sujetarInstalaciones(tx: Prisma.TransactionClient, merchantId: number, ids: readonly number[]): Promise<boolean> {
  if (ids.length === 0) return true;
  return await tx.$executeRaw`SELECT id FROM equipments WHERE merchant_id = ${merchantId}::int AND id = ANY(${[...ids]}::int[]) ORDER BY id FOR KEY SHARE` === ids.length;
}

/** Con las instalaciones sujetas, o recién creadas en esta transacción. El mismo instante en las dos fechas: así se sabe si alguien la cambia. */
export async function ponerCuotas(tx: Prisma.TransactionClient, merchantId: number, importLote: string, alta: Date, cuotas: readonly { equipmentId: number; cuota: CuotaQueNace }[]) {
  if (cuotas.length === 0) return;
  await tx.maintenanceFee.createMany({
    data: cuotas.map(({ equipmentId, cuota: { total: _total, ...c } }) => ({
      ...c, merchantId, equipmentId, importLote, createdAt: alta, updatedAt: alta,
      firstPeriodStart: c.firstPeriodStart && aFecha(c.firstPeriodStart), endsOn: c.endsOn && aFecha(c.endsOn),
    })),
  });
}

/** Cuántas cuotas quedan de cada lote, y cuándo se trajeron. */
export async function cuotasPorLote(db: LectorDeCuotas, merchantId: number) {
  const lotes = new Map<string, { createdAt: Date; cuotas: number }>();
  for (const { importLote, createdAt } of await db.maintenanceFee.findMany({ where: { merchantId, importLote: { not: null } }, select: { importLote: true, createdAt: true } })) {
    if (importLote === null) continue;
    const suyo = lotes.get(importLote);
    if (suyo) suyo.cuotas += 1; else lotes.set(importLote, { createdAt, cuotas: 1 });
  }
  return lotes;
}

export type CuotaDelLote = { id: number; equipmentId: number; name: string; motivo: 'cuota_facturada' | 'cuota_cambiada' | null };
type LectorDelLote = Pick<Prisma.TransactionClient, 'maintenanceFee' | 'maintenanceFeePeriod' | 'equipment'>;
/** Las cuotas que trajo un lote y, de las que no se pueden quitar, por qué: ya tienen un periodo facturado o cerrado, o alguien las cambió. */
export async function cuotasDelLote(db: LectorDelLote, merchantId: number, lote: string): Promise<CuotaDelLote[]> {
  const suyas = await db.maintenanceFee.findMany({ where: { merchantId, importLote: lote }, orderBy: { id: 'asc' }, select: { id: true, equipmentId: true, createdAt: true, updatedAt: true } });
  if (suyas.length === 0) return [];
  const cobradas = new Set((await db.maintenanceFeePeriod.findMany({
    where: { merchantId, OR: [{ invoiceId: { not: null } }, { closedAs: { not: null } }] }, select: { feeId: true },
  })).map((p) => p.feeId));
  const nombres = new Map((await db.equipment.findMany({ where: { merchantId, id: { in: suyas.map((c) => c.equipmentId) } }, select: { id: true, name: true } })).map((e) => [e.id, e.name]));
  return suyas.map((cuota) => ({
    id: cuota.id, equipmentId: cuota.equipmentId, name: nombres.get(cuota.equipmentId) ?? '',
    motivo: cobradas.has(cuota.id) ? 'cuota_facturada' : cuota.updatedAt.getTime() !== cuota.createdAt.getTime() ? 'cuota_cambiada' : null,
  }));
}

/**
 * Bloquea esas cuotas hasta que acabe la transacción y entonces deja hacer: mientras, nadie factura un periodo suyo ni las cambia. Es la
 * misma puerta, con el mismo nombre, que trae SCRUM-2198an en `periodosDeCuota.ts`: al juntarse las dos, se queda la de allí.
 */
async function conLaCuotaSujeta<T>(tx: Prisma.TransactionClient, merchantId: number, cuotas: readonly number[], hacer: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  await tx.$executeRaw`SELECT id FROM maintenance_fees WHERE merchant_id = ${merchantId}::int AND id = ANY(${[...cuotas]}::int[]) ORDER BY id FOR UPDATE`;
  return hacer(tx);
}

/**
 * Antes de mirar qué se quita de un lote: sus instalaciones y luego sus cuotas, en el orden en que las coge quien guarda una cuota y quien
 * borra una instalación. Si el lote no trajo cuotas no hace nada.
 */
export async function sujetarCuotasDelLote(tx: Prisma.TransactionClient, merchantId: number, lote: string) {
  const suyas = await tx.maintenanceFee.findMany({ where: { merchantId, importLote: lote }, select: { id: true, equipmentId: true } });
  if (suyas.length === 0) return;
  await tx.$executeRaw`SELECT id FROM equipments WHERE merchant_id = ${merchantId}::int AND id = ANY(${suyas.map((c) => c.equipmentId)}::int[]) ORDER BY id FOR UPDATE`;
  await conLaCuotaSujeta(tx, merchantId, suyas.map((c) => c.id), async () => undefined);
}

/** Quita estas cuotas, con sus periodos sin cobrar. Ya sujetas y miradas (`cuotasDelLote`). */
export async function quitarCuotasDelLote(tx: Prisma.TransactionClient, merchantId: number, lote: string, ids: readonly number[]) {
  if (ids.length === 0) return;
  await conLaCuotaSujeta(tx, merchantId, ids, async (tx: Prisma.TransactionClient) => {
    await tx.maintenanceFeePeriod.deleteMany({ where: { merchantId, feeId: { in: [...ids] }, invoiceId: null, closedAs: null } });
    await tx.maintenanceFee.deleteMany({ where: { merchantId, importLote: lote, id: { in: [...ids] } } });
  });
}
