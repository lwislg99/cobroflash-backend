// src/modules/quotes/domain/contenidoQueSeEnvia.ts — SCRUM-2202
//
// Con qué se compara lo que se va a enviar con lo último que se envió (`unEnvioCadaVez`). Son dos listas que
// ya existen y que no compilan o caen en rojo si les falta algo: todo lo que imprime el PDF
// (`paramsDePresupuestoParaPdf`: empresa, logo, cliente, condiciones, firma, líneas) y los campos del
// presupuesto que hereda una revisión. Aquí no se escribe una tercera.
//
// No lleva el estado, ni las fechas de envío, ni la llave del enlace: cambian por enviarlo.
import type { Customer, Merchant, PrismaClient, Quote } from '@prisma/client';
import { pideFotosEnElPdf } from './fotosEnElPdf';
import { paramsDePresupuestoParaPdf } from './presupuestoParaPdf';
import { REVISION_HEREDA } from './revision';

/** De las fotos, cuáles y con qué texto: los bytes no cambian sin cambiar de foto. Si no se pueden leer, se envía igual. */
async function fotosQueLleva(db: Pick<PrismaClient, 'attachment'>, quote: Quote): Promise<unknown> {
  if (!pideFotosEnElPdf(quote.docFields)) return null;
  return db.attachment.findMany({
    where: { merchantId: quote.merchantId, entityType: 'quote', entityId: quote.id },
    select: { id: true, texto: true },
    orderBy: { id: 'asc' },
  }).catch(() => 'no_se_pueden_leer');
}

export async function contenidoQueSeEnvia(
  db: Pick<PrismaClient, 'attachment'>,
  quote: Quote & { merchant: Merchant; customer: Customer },
): Promise<unknown[]> {
  return [
    paramsDePresupuestoParaPdf({ quote, merchant: quote.merchant, customer: quote.customer, fotos: [] }),
    REVISION_HEREDA.map((campo) => quote[campo] ?? null),
    await fotosQueLleva(db, quote),
  ];
}
