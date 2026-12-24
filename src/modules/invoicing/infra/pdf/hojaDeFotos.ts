// src/modules/invoicing/infra/pdf/hojaDeFotos.ts — SCRUM-1999 · LA HOJA DE FOTOS DEL PRESUPUESTO.
//
// Fichero propio para que `pdf.service.ts`, donde también vive la factura, solo gane una llamada.
// La factura NO lleva fotos: su PDF es camino de emisión (regla 40) y no usa nada de aquí.
import { imagenLegible } from '../../../../core/imagenes/imagenLegible';

/** Una foto lista para pintar: sus bytes y su pie, si lo tiene. */
export type FotoDelPdf = { data: Uint8Array | null; texto?: string | null };

const COLUMNAS = 2;
const HUECO = 15;
const ALTO_FOTO = 180;
const ALTO_PIE = 22;

/** Pinta las fotos en hoja aparte, dos por fila. Sin fotos no hace NADA: ni hoja, ni título. */
export function pintarHojaDeFotos(doc: PDFKit.PDFDocument, fotos: readonly FotoDelPdf[] | null | undefined): void {
  const legibles = (fotos ?? []).filter((f) => imagenLegible(f.data));
  if (fotos && legibles.length < fotos.length) {
    // No debería pasar: la marca no se pone, ni entra una foto, si alguna no vale. El papel sale igual.
    console.error('[pdf] hoja de fotos:', fotos.length - legibles.length, 'sin pintar (formato o bytes no válidos)');
  }
  if (legibles.length === 0) return;

  doc.addPage();
  doc.fontSize(13).font('Helvetica-Bold').fillColor('#0f172a');
  doc.text('Fotos', doc.page.margins.left, doc.page.margins.top); // APROBADO por el orquestador por delegación del fundador · 24-dic-2026 · SCRUM-1999 comentario 24850
  const x0 = doc.page.margins.left;
  const ancho = (doc.page.width - x0 - doc.page.margins.right - HUECO * (COLUMNAS - 1)) / COLUMNAS;
  let y = doc.y + 8;
  legibles.forEach((foto, i) => {
    const columna = i % COLUMNAS;
    if (columna === 0) {
      if (i > 0) y += ALTO_FOTO + ALTO_PIE + HUECO;
      if (y + ALTO_FOTO + ALTO_PIE > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
        y = doc.page.margins.top;
      }
    }
    const x = x0 + columna * (ancho + HUECO);
    doc.image(Buffer.from(foto.data as Uint8Array), x, y, { fit: [ancho, ALTO_FOTO], align: 'center', valign: 'center' });
    const pie = String(foto.texto ?? '').replace(/\s+/g, ' ').trim();
    if (pie) {
      doc.fontSize(8).font('Helvetica').fillColor('#64748b')
        .text(pie, x, y + ALTO_FOTO + 3, { width: ancho, height: ALTO_PIE - 3, align: 'center', ellipsis: true });
    }
  });
}
