/**
 * SCRUM-1898 · QUIÉN PUEDE QUÉ CON UN GASTO DEL TRABAJO (tramo servidor).
 *
 * Decisiones del fundador: SCRUM-1898 c.23115 (el gasto es del TRABAJO; el operario «si que lo pueda
 * corregir» mientras no esté valorado) y la maqueta `MAQUETA-GASTOS-OPERARIO.md` §① y §③.
 *
 * UNA SOLA REGLA PARA TODO: un técnico llega a un gasto por un TRABAJO que puede abrir, con EL MISMO
 * candado que la ficha (`GET /admin/jobs/:id`): tenencia por `merchantId` y, para quien solo ve sus
 * trabajos (`seesOnlyOwnJobs`), autor o asignado (`esSuyoElTrabajo`, los tres ejes de SCRUM-1706).
 * No se reescribe: se llama a las dos funciones que ya deciden eso en Trabajos.
 *
 * El rol que ve todos los trabajos (el admin) pasa sin consultar: su permiso no cambia aquí.
 */
import { prisma } from '../../../core/db/prisma';
import { seesOnlyOwnJobs } from '../../../core/http/roleCapabilities';
import type { Prisma } from '@prisma/client';
import { esSuyoElTrabajo, SELECT_DUENOS, whereSuyoElTrabajo } from '../../jobs/domain/accesoAlTrabajo';
import { trabajoDelPresupuesto } from './expenses.service';
import { numeroVisibleDelPresupuesto } from '../../quotes/domain/revision'; // SCRUM-1898b
import { precioConDto } from '../../../core/utils/utils'; // SCRUM-1898c · el importe valorado, con el dto de la línea

export interface QuienLlama {
  merchantId: number;
  userRole?: string | null;
  teamMemberId?: number | null;
}

/** ¿Puede quien llama abrir ESTE trabajo? El candado de la ficha, sin copiarlo. */
async function puedeAbrirElTrabajo(quien: QuienLlama, jobId: number): Promise<boolean> {
  const job = await prisma.job.findFirst({
    where: { id: jobId, merchantId: quien.merchantId },   // regla 2
    select: { id: true, ...SELECT_DUENOS },
  });
  if (!job) return false;
  if (!seesOnlyOwnJobs(quien.userRole)) return true;
  return esSuyoElTrabajo(job, quien.teamMemberId);
}

/**
 * ¿Puede quien llama VER este gasto? Sí, si el gasto sale en la lista de un trabajo que puede abrir
 * (`GET /admin/jobs/:id/gastos`): por su `jobId` o, en los históricos, por su presupuesto. Es la
 * misma unión que la lista, así que la foto no puede abrirse más que la fila de la que sale.
 */
export async function puedeVerElGasto(
  quien: QuienLlama,
  gasto: { jobId: number | null; quoteId: number | null },
): Promise<boolean> {
  if (!seesOnlyOwnJobs(quien.userRole)) return true;
  const trabajos = new Set<number>();
  if (gasto.jobId != null) trabajos.add(gasto.jobId);
  if (gasto.quoteId != null) {
    const delPresupuesto = await trabajoDelPresupuesto(quien.merchantId, gasto.quoteId);
    if (delPresupuesto != null) trabajos.add(delPresupuesto);
  }
  for (const jobId of trabajos) {
    if (await puedeAbrirElTrabajo(quien, jobId)) return true;
  }
  return false;
}

/**
 * SCRUM-2027 · `puedeVerElGasto` PARA LISTAR: el `where` de los gastos que puede ver quien llama, por la
 * misma unión (su `jobId` o el presupuesto, original o adicional, de un trabajo suyo). `null` = ve todos.
 */
export async function whereGastosVisibles(quien: QuienLlama): Promise<Prisma.ExpenseWhereInput | null> {
  if (!seesOnlyOwnJobs(quien.userRole)) return null;
  const suyos = await prisma.job.findMany({
    where: { merchantId: quien.merchantId, ...whereSuyoElTrabajo(quien.teamMemberId) },   // regla 2
    select: { id: true, quoteId: true },
  });
  const trabajos = suyos.map((j) => j.id);
  return {
    OR: [
      { jobId: { in: trabajos } },
      { quoteId: { in: suyos.map((j) => j.quoteId).filter((id): id is number => id != null) } },
      { quote: { jobId: { in: trabajos } } },
    ],
  };
}

/**
 * ¿A DÓNDE puede colgar un gasto quien llama? `null` = a donde dice; si no, el código de error.
 *
 * Para el técnico, cada referencia que apunte a un TRABAJO tiene que pasar el candado: el `jobId`
 * directamente y el `quoteId` por el trabajo de su presupuesto. Un presupuesto que aún no tiene
 * trabajo no apunta a ninguno y pasa como hasta hoy (su tenencia la mira `assertRefsOwned`).
 * Los códigos son los de «no existe en tu cuenta»: el trabajo ajeno no se distingue del que no
 * existe, igual que la ficha da 404 en los dos casos.
 */
export async function destinoPermitido(
  quien: QuienLlama,
  refs: { jobId?: number | null; quoteId?: number | null },
): Promise<'job_not_found' | 'quote_not_found' | null> {
  if (!seesOnlyOwnJobs(quien.userRole)) return null;
  if (refs.jobId != null && !(await puedeAbrirElTrabajo(quien, refs.jobId))) return 'job_not_found';
  if (refs.quoteId != null) {
    const delPresupuesto = await trabajoDelPresupuesto(quien.merchantId, refs.quoteId);
    if (delPresupuesto != null && !(await puedeAbrirElTrabajo(quien, delPresupuesto))) return 'quote_not_found';
  }
  return null;
}

/**
 * ¿Está VALORADO el gasto? Hoy (maqueta §③, Q3 sin columna) = su id aparece como `gastoId` en una
 * línea de algún presupuesto del negocio: en `lines` o en las `lines` de un `tiers`.
 *
 * CÓMO SE MIDE, declarado: contención jsonb (`array_contains` de Prisma = `@>`), con el id como
 * número y como texto, porque la línea es JSON libre y nada fija aún el tipo de `gastoId`. Cuenta
 * CUALQUIER presupuesto, en cualquier estado (borrador, archivado…): ante la duda, valorado.
 *
 * 🔴 FAIL-CLOSED: si la consulta falla, se responde «valorado». Sin saber, no se deja corregir ni
 * borrar — lo contrario dejaría borrar un gasto que ya está en un presupuesto.
 */
async function estaValorado(merchantId: number, gastoId: number): Promise<boolean> {
  try {
    const marcas = [{ gastoId }, { gastoId: String(gastoId) }];
    const enUnPresupuesto = await prisma.quote.findFirst({
      where: {
        merchantId,   // regla 2
        OR: [
          ...marcas.map((m) => ({ lines: { array_contains: [m] } })),
          ...marcas.map((m) => ({ tiers: { array_contains: [{ lines: [m] }] } })),
        ],
      },
      select: { id: true },
    });
    return enUnPresupuesto != null;
  } catch (err) {
    console.error('[estaValorado]', (err as Error)?.message || err);
    return true;
  }
}

/** El id de gasto que lleva una línea: número entero, o su texto en dígitos. Lo demás no cuenta. */
// SCRUM-2014f · exportada (sin cambiar nada más): la factura del trabajo lee con ELLA qué gastos valora el
// presupuesto que factura, para que «valorado en» y «cobrado con» se lean con la misma regla.
export function gastoIdDeLaLinea(linea: unknown): number | null {
  const v = (linea as { gastoId?: unknown } | null)?.gastoId;
  if (typeof v === 'number' && Number.isInteger(v)) return v;
  if (typeof v === 'string' && /^\d+$/.test(v)) return Number(v);
  return null;
}

const comoLista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/**
 * SCRUM-1898c · el IMPORTE con que una línea valora su gasto, para el pie «Coste {X} · Valorado {Y}»
 * (nº36, S2): `qty × price` CON EL DESCUENTO DE LA LÍNEA (`precioConDto`, el mismo que usa
 * `calcTotal`), sin IVA, redondeado a céntimos. Es lo que el cliente va a pagar por esa línea: sin el
 * `dto` el pie mentiría al alza (decisión del orquestador, 3-dic). El descuento GLOBAL del presupuesto
 * no se reparte aquí: es del documento, no de la línea. Si falta `qty` o `price` como número, `null`:
 * no hay número que dar, y S2 no pinta el pie (fail-closed) en vez de pintar un cero inventado.
 */
function importeDeLaLinea(linea: unknown): number | null {
  const l = linea as { qty?: unknown; price?: unknown; dto?: unknown } | null;
  if (typeof l?.qty !== 'number' || typeof l?.price !== 'number') return null;
  const importe = Math.round(l.qty * precioConDto(l.price, l.dto) * 100) / 100;
  return Number.isFinite(importe) ? importe : null;
}

type DondeEstaValorado = { quoteId: number; numeroVisible: string | null; importe: number | null };

/**
 * SCRUM-1898b · DÓNDE ESTÁ VALORADO cada gasto de una lista: `{ quoteId, numeroVisible }`, o nada.
 *
 * La MISMA condición que `estaValorado` (el `gastoId` en `lines` o en las de un `tiers`, como número
 * o como texto) y la misma población: cualquier presupuesto del negocio. UNA consulta para toda la
 * página, nunca una por gasto. Si un gasto sale en varios, manda el de id más bajo (el primero).
 * El número es el que pinta la casa (`numeroVisibleDelPresupuesto`, con su revisión).
 *
 * SCRUM-1898c · y el `importe` de ESA línea (`importeDeLaLinea`). Si el mismo gasto aparece en DOS
 * líneas, manda la PRIMERA que se encuentra —presupuesto de id más bajo, y dentro de él `lines` y
 * luego las de cada `tier`, en su orden—: importe y presupuesto salen siempre de la misma línea.
 *
 * A diferencia de `estaValorado`, aquí un fallo NO se traga: lanza, y la lista responde error. Un
 * «sin valorar» inventado por una consulta caída se leería como dinero pendiente de cobrar.
 */
export async function dondeEstanValorados(
  merchantId: number,
  gastoIds: number[],
): Promise<Map<number, DondeEstaValorado>> {
  const salida = new Map<number, DondeEstaValorado>();
  if (!gastoIds.length) return salida;
  const marcas = gastoIds.flatMap((gastoId) => [{ gastoId }, { gastoId: String(gastoId) }]);
  const presupuestos = await prisma.quote.findMany({
    where: {
      merchantId,   // regla 2
      OR: [
        ...marcas.map((m) => ({ lines: { array_contains: [m] } })),
        ...marcas.map((m) => ({ tiers: { array_contains: [{ lines: [m] }] } })),
      ],
    },
    select: { id: true, quoteNumber: true, revision: true, lines: true, tiers: true },
    orderBy: { id: 'asc' },
  });
  const buscados = new Set(gastoIds);
  for (const q of presupuestos) {
    const lineas = [
      ...comoLista(q.lines),
      ...comoLista(q.tiers).flatMap((t) => comoLista((t as { lines?: unknown } | null)?.lines)),
    ];
    for (const linea of lineas) {
      const id = gastoIdDeLaLinea(linea);
      if (id != null && buscados.has(id) && !salida.has(id)) {
        salida.set(id, { quoteId: q.id, numeroVisible: numeroVisibleDelPresupuesto(q), importe: importeDeLaLinea(linea) });
      }
    }
  }
  return salida;
}

/**
 * ¿Puede quien llama CORREGIR o BORRAR este gasto? (decisión del fundador c.23115)
 *
 * Solo su AUTOR —el `teamMemberId` de la sesión, el mismo que el alta escribe desde SCRUM-109—, y
 * solo mientras el gasto NO esté valorado. El gasto del jefe (`teamMemberId` null), el de un
 * compañero y el que no existe dan lo mismo: `false`. El admin no pasa por aquí: su permiso es el
 * de siempre, y lo decide la ruta.
 */
export async function puedeTocarSuGasto(quien: QuienLlama, gastoId: number): Promise<boolean> {
  if (quien.teamMemberId == null) return false;
  const gasto = await prisma.expense.findFirst({
    where: { id: gastoId, merchantId: quien.merchantId },   // regla 2
    select: { id: true, teamMemberId: true },
  });
  if (!gasto || gasto.teamMemberId == null || gasto.teamMemberId !== quien.teamMemberId) return false;
  return !(await estaValorado(quien.merchantId, gastoId));
}
