// src/modules/quoteRequests/app/routes/attachments.routes.ts — MEDIA-1 (FASE 3)
// Sirve los bytes de un adjunto guardado en Postgres. Montado bajo /admin
// (requireAuth ya inyecta req.merchantId) → tenancy estricta por merchant.
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { Router } from 'express';
import { prisma } from '../../../../core/db/prisma';
import { contentDispositionAdjunto } from '../../../system/customerAdmin'; // SCRUM-1775

const router = Router();

// SCRUM-1775 · lo único que se abre en pantalla: una FOTO de un tipo que el navegador pinta. Lo demás
// (los documentos de cliente, también los que son imagen) se descarga, como en su ruta propia.
const FOTOS_EN_PANTALLA = new Set(['image/jpeg', 'image/png', 'image/webp']);
function seVeEnPantalla(att: { kind: string; mime: string | null }): boolean {
  return att.kind === 'photo' && FOTOS_EN_PANTALLA.has(String(att.mime || '').split(';')[0].trim().toLowerCase());
}

// GET /admin/attachments/:id — devuelve el binario (foto) con su content-type.
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });

    const att = await prisma.attachment.findFirst({
      where: { id, merchantId: req.merchantId },
      select: { data: true, mime: true, kind: true, fileName: true },
    });
    if (!att || !att.data) return res.status(404).json({ error: 'not_found' });

    res.setHeader('Content-Type', att.mime || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!seVeEnPantalla(att)) {
      res.setHeader('Content-Disposition', contentDispositionAdjunto(att.fileName || String(id)));
    }
    res.setHeader('Cache-Control', 'private, max-age=86400');
    return res.send(Buffer.from(att.data)); // Uint8Array (bytea) → Buffer para Express
  } catch (err) {
    console.error('[GET /admin/attachments/:id]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
