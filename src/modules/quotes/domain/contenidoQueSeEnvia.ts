// src/modules/quotes/domain/contenidoQueSeEnvia.ts — SCRUM-2202
//
// Con qué se compara lo que se va a enviar con lo último que se envió (`unEnvioCadaVez`): lo que el
// presupuesto ENSEÑA, dato a dato. Nunca una fila entera de negocio, cliente o presupuesto: las filas llevan
// también llaves, contadores y fechas de cambio, que se mueven solas y no son otro presupuesto.
//
// Los datos del papel salen del mismo constructor que el PDF. Las listas de aquí abajo dicen, de cada uno,
// qué se compara, y no compilan si el papel gana un dato y aquí falta.
import type { Customer, Merchant, PrismaClient, Quote } from '@prisma/client';
import { resolverDireccionObra } from '../../../core/documentos/direccionObra';
import { pideFotosEnElPdf } from './fotosEnElPdf';
import { paramsDePresupuestoParaPdf, type Completo, type ParamsCompletosDelPresupuesto as Papel } from './presupuestoParaPdf';
import type { REVISION_HEREDA } from './revision';

const NEGOCIO: { [K in keyof Completo<Papel['merchant']>]: true } = {
  name: true, legalName: true, taxId: true, address: true, whatsappPhone: true, logoUrl: true, logoTamano: true, logoConTope: true,
};
const CLIENTE: { [K in keyof Completo<Papel['customer']>]: true } = { name: true, phone: true, email: true, legalName: true, taxId: true };
const FIRMA: { [K in keyof Completo<NonNullable<Papel['evidencia']>>]: true } = { canal: true, firmadoAt: true, firmante: true, contentHash: true };

const soloEstos = (de: object, x: object | null | undefined) =>
  Object.keys(de).map((k) => (x as Record<string, unknown> | null | undefined)?.[k] ?? null);

const DEL_PAPEL: { [K in keyof Papel]: (p: Papel) => unknown } = {
  quoteId: (p) => p.quoteId,
  quoteNumber: (p) => p.quoteNumber,
  revision: (p) => p.revision,
  merchant: (p) => soloEstos(NEGOCIO, p.merchant),
  customer: (p) => soloEstos(CLIENTE, p.customer),
  docFields: (p) => p.docFields,
  discountGlobalAmount: (p) => p.discountGlobalAmount,
  docHeaderText: (p) => p.docHeaderText,
  docFooterText: (p) => p.docFooterText,
  // El papel recibe la ficha del cliente y de ella imprime UNA línea: se compara esa línea.
  direccionObra: (p) => resolverDireccionObra({
    modo: p.direccionObra?.modo, personalizada: p.direccionObra?.personalizada ?? null, cliente: p.direccionObra?.cliente ?? null,
  }),
  currency: (p) => p.currency,
  total: (p) => p.total,
  lines: (p) => p.lines,
  signatureData: (p) => p.signatureData,
  signedAt: (p) => p.signedAt,
  evidencia: (p) => soloEstos(FIRMA, p.evidencia),
  country: (p) => p.country,
  taxName: (p) => p.taxName,
  modoIva: (p) => p.modoIva,
  clausulas: (p) => p.clausulas,
  clausulasExcluidas: (p) => p.clausulasExcluidas,
  tiers: (p) => p.tiers,
  validez: (p) => p.validez,
  zona: (p) => p.zona,
  fotos: () => null, // aparte, en `fotosQueLleva`: aquí llegarían los bytes
};

/**
 * Dónde se ve cada campo del presupuesto que escribe una persona (los que hereda una revisión). Los del
 * papel ya están arriba, tal como se imprimen; los del enlace se comparan tal cual; los que el cliente no
 * ve en ningún sitio no hacen otro envío.
 */
const DONDE_SE_VE: Record<(typeof REVISION_HEREDA)[number], 'papel' | 'enlace' | 'no_se_ve'> = {
  validUntil: 'papel', docFields: 'papel', total: 'papel', currency: 'papel', lines: 'papel', tiers: 'papel',
  ivaModo: 'papel', clausulasExcluidas: 'papel', docHeaderText: 'papel', docFooterText: 'papel',
  discountGlobalAmount: 'papel', shippingAddress: 'papel', shippingAddressMode: 'papel',
  payMethods: 'enlace', paymentTerms: 'enlace', customBillingPlan: 'enlace', selectedTierId: 'enlace',
  jobId: 'no_se_ve', esAdicional: 'no_se_ve', origin: 'no_se_ve', customerId: 'no_se_ve', internalNotes: 'no_se_ve',
  teamMemberId: 'no_se_ve', tags: 'no_se_ve',
};
const DEL_ENLACE = (Object.keys(DONDE_SE_VE) as (keyof typeof DONDE_SE_VE)[]).filter((c) => DONDE_SE_VE[c] === 'enlace');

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
  const papel = paramsDePresupuestoParaPdf({ quote, merchant: quote.merchant, customer: quote.customer, fotos: [] });
  return [
    (Object.keys(DEL_PAPEL) as (keyof Papel)[]).map((dato) => DEL_PAPEL[dato](papel) ?? null),
    DEL_ENLACE.map((campo) => quote[campo] ?? null),
    await fotosQueLleva(db, quote),
  ];
}
