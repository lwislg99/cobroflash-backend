// src/modules/jobs/domain/sustitutasSinEnviar.ts — SCRUM-2195
//
// LAS FACTURAS QUE NO SE RECUERDAN SOLAS: las que sustituyen a una que el cliente YA PAGÓ. «deja volver a
// facturar la que ya estaba pagada sin mandar avisos solos» (fundador, 24-dic-2026, SCRUM-1656 c.24903). Sin
// esto, a los 7 días el recordatorio automático le pediría otra vez un dinero que ya entregó.
//
// SUSTITUYE, y siempre es POSTERIOR a la rectificativa, quien vuelve a facturar lo que llevaba la vieja: su
// tramo del presupuesto, o los partes, gastos y albaranes que soltó (lo que `soltarLoFacturado` dejó escrito
// en la auditoría). El otro tramo del mismo presupuesto no sustituye a nada y se recuerda como siempre.
//
// SIN ENVIAR es sin cobro enlazado (`chargeId`): a una factura ya emitida solo se lo enlaza el envío del
// enlace de pago. En cuanto alguien lo pulsa, sale de aquí y se recuerda como todas. Enviarla por CORREO no
// enlaza cobro: esa sigue sin recordarse sola.
//
// ANTE LA DUDA, CALLA: la que no viene de un presupuesto solo se sigue por su fila de auditoría. Si faltara, no se
// recuerda sola ninguna posterior de ese cliente sin enviar.
//
// Solo RESTA: lo que devuelve se quita del lote. ⛔ SOLO LECTURA.
import { prisma } from '../../../core/db/prisma';
import { esPorElImporteEntero } from '../../billing/domain/rectificadaEntera';

const ids = (v: unknown): number[] => (Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : []);
const centimos = (v: unknown): number => Math.round(Number(v) * 100);

type Emitida = { id: number; quoteId: number | null; type: string | null; status: string | null; rectifiesId: number | null; total: unknown; stageLabel: string | null };

/** La que volvió a facturar el tramo de `vieja`: del mismo importe y etiqueta o, si ninguna casa, la primera que se emitió después. */
function sustitutaDeSuTramo(vieja: Emitida, r1Id: number, delPresupuesto: Emitida[], asignadas: Set<number>): Emitida | null {
  const rectificadas = new Set(delPresupuesto.flatMap((f) => (f.type === 'R1' && f.rectifiesId != null ? [f.rectifiesId] : [])));
  const despues = delPresupuesto
    .filter((f) => f.type !== 'R1' && f.id > r1Id && !asignadas.has(f.id) && f.status !== 'annulled'
      && !(rectificadas.has(f.id) && f.status !== 'paid'))
    .sort((a, b) => a.id - b.id);
  const igual = despues.find((f) => Math.abs(centimos(f.total) - centimos(vieja.total)) <= 2 && (f.stageLabel ?? null) === (vieja.stageLabel ?? null));
  return igual ?? despues[0] ?? null;
}

export async function sustitutasSinEnviar(merchantIds: number[]): Promise<number[]> {
  const deEstos = { merchantId: { in: merchantIds } }; // regla 2
  const r1s = await prisma.invoice.findMany({
    where: { ...deEstos, type: 'R1', status: 'paid', rectifies: { is: { status: 'paid' } } },
    select: { id: true, merchantId: true, rectifiesId: true, total: true, rectifies: { select: { merchantId: true, total: true, lines: true, quoteId: true, customerId: true } } },
  });
  const parejas = r1s.filter((r) => r.rectifies && r.rectifies.merchantId === r.merchantId && esPorElImporteEntero(r.rectifies, r))
    .sort((a, b) => a.id - b.id);
  if (parejas.length === 0) return [];
  const viejaIds = parejas.map((r) => r.rectifiesId!);
  const salida = new Set<number>();

  // ── ① Por su presupuesto: el mismo tramo, facturado otra vez.
  const deSuPresupuesto = await prisma.invoice.findMany({
    where: { ...deEstos, quote: { is: { Invoice: { some: { id: { in: viejaIds } } } } } },
    select: { id: true, quoteId: true, type: true, status: true, rectifiesId: true, total: true, stageLabel: true },
  });
  for (const r of parejas) {
    const vieja = deSuPresupuesto.find((f) => f.id === r.rectifiesId);
    if (!vieja) continue; // sin presupuesto: la cubre ②
    const nueva = sustitutaDeSuTramo(vieja, r.id, deSuPresupuesto.filter((f) => f.quoteId === vieja.quoteId), salida);
    if (nueva) salida.add(nueva.id);
  }

  // ── ② Por lo que soltó: qué factura posterior lo lleva HOY.
  const filas = await prisma.auditLog.findMany({
    where: { ...deEstos, action: 'factura_rectificada', entityType: 'invoice', entityId: { in: viejaIds } },
    select: { entityId: true, meta: true },
  });
  for (const f of filas) {
    const soltado = (f.meta as { soltado?: Record<string, unknown> } | null)?.soltado;
    const r1Id = parejas.find((r) => r.rectifiesId === f.entityId)?.id;
    if (!soltado || r1Id == null) continue;
    const invoiceId = { gt: r1Id };
    const del = (que: string) => ({ ...deEstos, id: { in: ids(soltado[que]) }, invoiceId });
    const enElLibro = Array.isArray(soltado.lineasLibro) ? soltado.lineasLibro.flatMap((l) => ids([l?.albaranId])) : [];
    const marcas = (await Promise.all([
      prisma.parteTrabajo.findMany({ where: del('partes'), select: { invoiceId: true } }),
      prisma.expense.findMany({ where: del('gastos'), select: { invoiceId: true } }),
      prisma.albaran.findMany({ where: del('albaranes'), select: { invoiceId: true } }),
      prisma.albaranLineaFacturada.findMany({ where: { ...deEstos, albaranId: { in: [...enElLibro, ...ids(soltado.albaranes)] }, invoiceId }, select: { invoiceId: true } }),
    ])).flat();
    for (const m of marcas) if (m.invoiceId != null) salida.add(m.invoiceId);
  }
  // ── ③ Sin presupuesto y sin su fila no se sabe cuál la sustituye: valen todas las posteriores de ese cliente.
  const conFila = new Set(filas.map((f) => f.entityId));
  const aCiegas = parejas.filter((r) => r.rectifies!.quoteId == null && !conFila.has(r.rectifiesId))
    .map((r) => ({ merchantId: r.merchantId, customerId: r.rectifies!.customerId, id: { gt: r.id } })); // regla 2
  if (salida.size === 0 && aCiegas.length === 0) return [];

  const sinEnviar = await prisma.invoice.findMany({
    where: { ...deEstos, OR: [{ id: { in: [...salida] } }, ...aCiegas], status: 'pending', chargeId: null }, select: { id: true },
  });
  return sinEnviar.map((n) => n.id);
}
