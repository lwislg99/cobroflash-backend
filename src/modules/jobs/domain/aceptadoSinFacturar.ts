// src/modules/jobs/domain/aceptadoSinFacturar.ts — SCRUM-2150
//
// LO ACEPTADO QUE AÚN NO SE HA FACTURADO, sumado sobre los trabajos sin cerrar. Lo pide el Inicio.
//
// Es la cifra que Trabajos pinta como «{x} aceptado sin facturar» (`resumenDeLaLista`, jobsView.js,
// SCRUM-2032): de cada trabajo, lo que falta por cobrar menos lo que ya está en facturas sin cobrar. Qué
// es aceptado, qué está facturado y contra qué se mide NO se decide aquí: son las mismas funciones que
// usa la fila de la lista (`serializeJob`). Lo que este fichero repite —juntar los presupuestos de un
// trabajo y la resta— está aquí porque el router de Trabajos no puede exportar nada (SCRUM-982) y la
// pantalla corre en el navegador. Que no diverjan lo fija `tests/scrum2150-aceptado-sin-facturar.test.mjs`:
// las dos rutas de verdad, sobre las mismas filas.
//
// ⛔ SOLO LECTURA.
import type { PrismaClient } from '@prisma/client';
import { totalAceptadoDelTrabajo } from './dineroDelTrabajo';
import { cuentaEnFacturas, facturasPorSuDocumento, juntarFacturas, totalFacturadoDe, type FacturaDelDinero } from './facturasPorSuDocumento';
import { facturasDeAlbaran } from './facturasDeAlbaran';
import { importeDeReferencia } from './job.service';

type Lector = Pick<PrismaClient, 'job' | 'quote' | 'parteTrabajo' | 'expense' | 'invoice' | 'albaran' | 'albaranLineaFacturada'>;

/** De un trabajo: contra qué se mide su cobro (`null` = no se sabe), lo cobrado y lo que hay en facturas. */
interface DineroDeUnTrabajo { referencia: number | null; cobrado: number; facturado: number; moneda: string }

/**
 * `null` = hay más de una moneda y sumarlas no da un importe; no es lo mismo que 0. Un trabajo sin
 * importe de referencia (SCRUM-363) no entra: no se sabe cuánto falta.
 */
function sumar(trabajos: DineroDeUnTrabajo[]): number | null {
  let importe = 0;
  let enFacturasCts = 0;
  const monedas = new Set<string>();
  for (const t of trabajos) {
    if (t.referencia === null) continue;
    const falta = Math.max(0, t.referencia - t.cobrado);
    if (falta === 0) continue;
    importe += falta;
    enFacturasCts += Math.round(Math.min(falta, Math.max(0, t.facturado - t.cobrado)) * 100);
    monedas.add(t.moneda);
  }
  if (monedas.size > 1) return null;
  return (Math.round(importe * 100) - enFacturasCts) / 100;
}

/** Sin el tope de 200 filas de la lista: una suma cortada se leería como el todo. */
export async function aceptadoSinFacturarDelNegocio(db: Lector, merchantId: number): Promise<number | null> {
  const jobs = await db.job.findMany({
    where: { merchantId, status: { not: 'cerrado' } }, // regla 2 · SCRUM-2150
    select: { id: true, merchantId: true, quoteId: true, totalAceptado: true, totalCobrado: true },
  });
  if (jobs.length === 0) return 0;

  // Los dos sentidos del vínculo, como en la lista: `Job.quoteId` (el original) y `Quote.jobId`.
  const quotes = await db.quote.findMany({
    where: {
      merchantId, // regla 2
      OR: [
        { id: { in: jobs.flatMap((j) => (j.quoteId == null ? [] : [j.quoteId])) } },
        { jobId: { in: jobs.map((j) => j.id) } },
      ],
    },
    select: {
      id: true, jobId: true, status: true, total: true, currency: true,
      Invoice: { select: { id: true, status: true, total: true, createdAt: true, type: true } },
    },
  });
  // El original, el primero: de él salen el importe aceptado y la moneda.
  const conSusPresupuestos = jobs.map((job) => ({
    job,
    quotes: [
      ...quotes.filter((q) => q.id === job.quoteId),
      ...quotes.filter((q) => q.jobId === job.id && q.id !== job.quoteId),
    ],
  }));

  const [porDocumento, deAlbaran] = await Promise.all([
    facturasPorSuDocumento(db, conSusPresupuestos.map(({ job, quotes: suyos }) => ({
      id: job.id, merchantId, quoteIds: suyos.map((q) => q.id),
    }))),
    facturasDeAlbaran(db, jobs),
  ]);

  return sumar(conSusPresupuestos.map(({ job, quotes: suyos }) => {
    const facturas = juntarFacturas<FacturaDelDinero>(
      suyos.flatMap((q) => q.Invoice), porDocumento.get(job.id) ?? [], deAlbaran.get(job.id) ?? [],
    );
    return {
      referencia: importeDeReferencia(totalAceptadoDelTrabajo(job.totalAceptado, suyos) ?? 0, totalFacturadoDe(facturas)),
      cobrado: Number(job.totalCobrado ?? 0),
      facturado: totalFacturadoDe(facturas.filter(cuentaEnFacturas)),
      moneda: suyos[0]?.currency || 'EUR',
    };
  }));
}
