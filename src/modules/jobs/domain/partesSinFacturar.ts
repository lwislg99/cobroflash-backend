// src/modules/jobs/domain/partesSinFacturar.ts — SCRUM-2198 (pieza a)
//
// LOS PARTES FIRMADOS, CON IMPORTE Y SIN FACTURA. Con el último precio puesto salían de «Partes por valorar»
// y no entraban en ninguna otra lista: la bandeja de pendientes (`pendientesFacturar.service.ts`) solo mira
// albaranes. Ahí se perdía dinero.
//
// NINGUNA REGLA NUEVA sobre qué se puede facturar: son las que ya deciden, importadas.
//   · Sin factura = `ParteTrabajo.invoiceId` nulo. Anular o rectificar entera la suelta (`soltarLoFacturado`,
//     SCRUM-2195), así que el parte vuelve solo.
//   · Ya en un albarán, facturado o no: se cobra por él (SCRUM-1695) → fuera.
//   · Falta algún precio o IVA: `lineasDelParteParaFactura` da `null`, su factura no saldría y el parte ya está en
//     «Partes por valorar»: las dos listas no se pisan.
//   · El importe lo da quien llama, con la función que pinta el total de la ficha del parte (sin IVA). Aquí no se
//     calcula ninguno: la fila y el parte que abre no pueden decir cifras distintas.
//
// EL PRESUPUESTO. Un parte de un trabajo con presupuesto aceptado, o ya facturado, puede ser trabajo que ese
// presupuesto cobra. La emisión lo permite (SCRUM-1780 c.22244 ③); esta lista no invita a ello: lo deja fuera y
// lo CUENTA (`conPresupuesto`), para que la pantalla lo diga y un trabajo de más no se pierda en silencio.
//
// Sin tope de filas: una lista cortada callaría justo lo que viene a decir.
// ⛔ SOLO LECTURA.
import type { PrismaClient } from '@prisma/client';
import { lineasDelParteParaFactura } from '../../invoicing/domain/facturaDesdeParte';
import { facturasQueValen } from '../../quotes/domain/facturasQueValen';
import { facturasDelPresupuesto, rectificadasEntre } from '../../quotes/domain/facturasQueValen.repo';
import { partesEnAlbaran } from './albaranDeEsteParte';

type Lector = Pick<PrismaClient, 'parteTrabajo' | 'albaran' | 'job' | 'quote' | 'invoice'>;

export interface ParteSinFacturar {
  id: number;
  numero: string;
  jobId: number | null;
  customerId: number | null;
  obra: string | null;
  firmadoAt: Date | null;
  /** SCRUM-1762ar · lo que se firmó (cliente y zona), si el parte lo lleva. */
  papelCongelado?: unknown;
  /** Sin IVA: el mismo total que enseña el parte al abrirlo. */
  total: number;
}

/** De estos trabajos, los que cobra un presupuesto: aceptado, o con alguna factura que sigue valiendo. */
async function trabajosConPresupuesto(db: Lector, merchantId: number, jobIds: number[]): Promise<Set<number>> {
  if (jobIds.length === 0) return new Set();
  const jobs = await db.job.findMany({ where: { merchantId, id: { in: jobIds } }, select: { id: true, quoteId: true } });
  // Los dos sentidos del vínculo: `Job.quoteId` (el original) y `Quote.jobId` (los adicionales).
  const quotes = await db.quote.findMany({
    where: {
      merchantId, // regla 2
      OR: [{ id: { in: jobs.flatMap((j) => (j.quoteId == null ? [] : [j.quoteId])) } }, { jobId: { in: jobIds } }],
    },
    select: { id: true, jobId: true, status: true },
  });
  const cobran = new Set(quotes.filter((q) => q.status === 'accepted').map((q) => q.id));
  // Uno a uno, con la lectura que ya usa el plan de cobro: solo quedan los que no se han aceptado, y son pocos.
  for (const q of quotes) {
    if (cobran.has(q.id)) continue;
    const facturas = await facturasDelPresupuesto(db, merchantId, q.id);
    if (facturasQueValen(facturas, await rectificadasEntre(merchantId, facturas)).length > 0) cobran.add(q.id);
  }
  return new Set([
    ...jobs.filter((j) => j.quoteId != null && cobran.has(j.quoteId)).map((j) => j.id),
    ...quotes.flatMap((q) => (q.jobId != null && cobran.has(q.id) ? [q.jobId] : [])),
  ]);
}

/** Los partes por facturar del negocio, el que más tiempo lleva firmado primero. `totalDelParte`: el de su ficha. */
export async function partesSinFacturar(
  db: Lector, merchantId: number, totalDelParte: (parte: { id: number; lineas: unknown }) => number,
): Promise<{ partes: ParteSinFacturar[]; conPresupuesto: number }> {
  const firmados = await db.parteTrabajo.findMany({
    where: { merchantId, estado: 'firmado', invoiceId: null }, // regla 2
    select: { id: true, numero: true, jobId: true, customerId: true, obra: true, firmadoAt: true, lineas: true, papelCongelado: true },
    orderBy: [{ firmadoAt: 'asc' }, { id: 'asc' }],
  });
  const conImporte = firmados.flatMap(({ lineas, ...p }) => {
    if (!lineasDelParteParaFactura(lineas)) return [];
    const total = totalDelParte({ ...p, lineas });
    return total > 0 ? [{ ...p, total }] : [];
  });
  if (conImporte.length === 0) return { partes: [], conPresupuesto: 0 };

  const enAlbaran = await partesEnAlbaran(db, merchantId, conImporte.map((p) => p.id));
  const sueltos = conImporte.filter((p) => !enAlbaran.has(p.id));
  const jobIds = [...new Set(sueltos.flatMap((p) => (p.jobId == null ? [] : [p.jobId])))];
  const delPresupuesto = await trabajosConPresupuesto(db, merchantId, jobIds);
  const partes = sueltos.filter((p) => p.jobId == null || !delPresupuesto.has(p.jobId));
  return { partes, conPresupuesto: sueltos.length - partes.length };
}
