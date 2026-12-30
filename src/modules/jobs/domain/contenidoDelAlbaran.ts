// src/modules/jobs/domain/contenidoDelAlbaran.ts — SCRUM-2202
//
// Con qué se compara el albarán firmado que se va a enviar con lo último que se envió (`unEnvioCadaVez`): lo que
// su papel ENSEÑA, dato a dato, igual que `contenidoQueSeEnvia` en el presupuesto. Nunca una fila entera.
//
// Aquí sólo se LEE: el papel lo sigue componiendo `ensureAlbaranPdf`. La lista no compila si el papel gana un
// dato y aquí falta, y la prueba pinta los dos y los compara columna a columna.
import type { Prisma } from '@prisma/client';
import { logoConTope, tamanoDelLogoEnDocumento } from '../../../core/documentos/tamanoDelLogo';
import { zonaAlPintar } from '../../../core/zonaAlPintar';
import { clienteDelDocumento } from '../../invoicing/domain/clienteCongelado';
import { numeroQueImprimeElPapel } from '../../quotes/domain/revision';
import type { generateAlbaranPdf } from '../infra/albaranPdf.service';
import type { FirmaEvidencia } from './albaran.service';
import { contenidoSegunVersion, type ContenidoCongelado } from './albaranContenidoFuentes';
import { diaDeEntregaEnCabecera } from './albaranFechaDeEntrega';
import { papelConIva } from './albaranIva';
import { papelConRevision } from './albaranPrecios';

type Papel = Required<Parameters<typeof generateAlbaranPdf>[0]>;

/** Lo que hay que leer de cada fila para saberlo. */
export const ALBARAN_DEL_PAPEL = {
  id: true, estado: true, jobId: true, merchantId: true, version: true, numero: true, fecha: true, fechaEntrega: true, createdAt: true,
  lugarEntrega: true, modoValoracion: true, lineas: true, notas: true, docHeaderText: true, ocultarPreciosEnDocumento: true,
  customerName: true, customerLegalName: true, customerTaxId: true,
  signatureUrl: true, firmadoAt: true, firmadoPorNombre: true, firmadoPorCalidad: true, evidenciaFirma: true,
} satisfies Prisma.AlbaranSelect;
export const TRABAJO_DEL_PAPEL = { id: true, customerId: true, titulo: true, direccion: true, quoteId: true } satisfies Prisma.JobSelect;
export const NEGOCIO_DEL_PAPEL = {
  name: true, legalName: true, taxId: true, address: true, logoUrl: true, logoTamano: true, logoTamanoHistorial: true, whatsappPhone: true,
  timezone: true, country: true,
} satisfies Prisma.MerchantSelect;
export const PRESUPUESTO_DEL_PAPEL = { id: true, quoteNumber: true, revision: true } satisfies Prisma.QuoteSelect;

export type FuentesDelAlbaran = {
  albaran: Prisma.AlbaranGetPayload<{ select: typeof ALBARAN_DEL_PAPEL }>;
  job: Prisma.JobGetPayload<{ select: typeof TRABAJO_DEL_PAPEL }>;
  negocio: Prisma.MerchantGetPayload<{ select: typeof NEGOCIO_DEL_PAPEL }> | null;
  cliente: { name: string; legalName: string | null; taxId: string | null } | null;
  presupuesto: Prisma.QuoteGetPayload<{ select: typeof PRESUPUESTO_DEL_PAPEL }> | null;
};

const sobre = (f: FuentesDelAlbaran) => f.albaran.evidenciaFirma as unknown as FirmaEvidencia | null;

/** Los cinco que el sobre puede traer congelados, resueltos por la misma función que usa el papel. */
function delSobre(f: FuentesDelAlbaran): ContenidoCongelado {
  const { albaran, job, negocio, cliente } = f;
  const suyo = sobre(f)?.v == null && (albaran.customerName != null || cliente) ? clienteDelDocumento(albaran, cliente as never) : cliente;
  return contenidoSegunVersion(sobre(f)?.v, {
    jobDireccion: job.direccion || null,
    lugarEntrega: albaran.lugarEntrega ?? null,
    referenciaTrabajo: job.titulo || null,
    cliente: suyo?.legalName || suyo?.name || null,
    emisor: negocio?.legalName || negocio?.name || null,
    emisorNif: negocio?.taxId || null,
    contenidoCongelado: sobre(f)?.contenidoCongelado,
  });
}

const DEL_PAPEL: { [K in keyof Papel]: (f: FuentesDelAlbaran) => unknown } = {
  merchantId: () => null, // sólo nombra el fichero, y la reserva ya es de este negocio
  nombreDeArchivo: () => null, // lleva un número al azar
  numero: (f) => f.albaran.numero,
  fecha: (f) => diaDeEntregaEnCabecera(f.albaran) ?? f.albaran.fecha,
  emisionAt: (f) => f.albaran.createdAt,
  version: (f) => f.albaran.version,
  modoValoracion: (f) => f.albaran.modoValoracion,
  ocultarPreciosEnDocumento: (f) => f.albaran.ocultarPreciosEnDocumento,
  presupuestoRef: ({ presupuesto: p, albaran }) => p && (papelConRevision(albaran) ? numeroQueImprimeElPapel(p) : p.quoteNumber ?? p.id),
  merchant: ({ negocio: n, albaran }) => n && [
    n.address, n.logoUrl, tamanoDelLogoEnDocumento(n, albaran.firmadoAt), logoConTope(albaran.firmadoAt), n.whatsappPhone, zonaAlPintar(n),
  ],
  customer: (f) => f.cliente?.taxId,
  obra: (f) => delSobre(f).obra,
  referenciaTrabajo: (f) => delSobre(f).referenciaTrabajo,
  cliente: (f) => delSobre(f).cliente,
  emisor: (f) => delSobre(f).emisor,
  emisorNif: (f) => delSobre(f).emisorNif,
  fechaEntrega: (f) => f.albaran.fechaEntrega,
  lineas: (f) => f.albaran.lineas,
  totales: () => null, // salen de las líneas
  ivaPorTipo: (f) => papelConIva(f.albaran), // el resto sale de las líneas
  notas: (f) => f.albaran.notas,
  docHeaderText: (f) => f.albaran.docHeaderText,
  signatureData: (f) => f.albaran.signatureUrl,
  firmadoAt: (f) => f.albaran.firmadoAt,
  firmadoPorNombre: (f) => f.albaran.firmadoPorNombre,
  firmadoPorCalidad: (f) => f.albaran.firmadoPorCalidad,
  evidencia: (f) => [sobre(f)?.canal, sobre(f)?.firmadoAt, sobre(f)?.firmante, sobre(f)?.contentHash],
};

export const contenidoDelAlbaranFirmado = (f: FuentesDelAlbaran): unknown[] =>
  (Object.keys(DEL_PAPEL) as (keyof Papel)[]).map((dato) => DEL_PAPEL[dato](f) ?? null);
