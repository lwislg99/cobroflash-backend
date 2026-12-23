// src/modules/quoteRequests/app/routes/attachments.routes.ts — MEDIA-1 (FASE 3)
// Sirve los bytes de un adjunto guardado en Postgres. Montado bajo /admin
// (requireAuth ya inyecta req.merchantId) → tenancy estricta por merchant.
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { Router, type Request } from 'express';
import { prisma } from '../../../../core/db/prisma';
import { contentDispositionAdjunto } from '../../../system/customerAdmin'; // SCRUM-1775
import { seesOnlyOwnJobs } from '../../../../core/http/roleCapabilities'; // SCRUM-1582
import { quienPideDe } from '../../../../core/documentos/accesoALaFactura';
import { puedeVerElPresupuesto } from '../../../../core/documentos/accesoAlPresupuesto';
import { esSuyoElTrabajo, SELECT_DUENOS } from '../../../jobs/domain/accesoAlTrabajo';

const router = Router();

// SCRUM-1775 · lo único que se abre en pantalla: una FOTO de un tipo que el navegador pinta. Lo demás
// (los documentos de cliente, también los que son imagen) se descarga, como en su ruta propia.
const FOTOS_EN_PANTALLA = new Set(['image/jpeg', 'image/png', 'image/webp']);
function seVeEnPantalla(att: { kind: string; mime: string | null }): boolean {
  return att.kind === 'photo' && FOTOS_EN_PANTALLA.has(String(att.mime || '').split(';')[0].trim().toLowerCase());
}

// SCRUM-1582 · ¿puede abrirlo quien pregunta? El Técnico, sólo lo que cuelga de un trabajo o de un
// presupuesto SUYO, por las puertas de siempre. El documento de CLIENTE se queda como está (su ruta propia
// ya se lo deja ver) y la foto de una solicitud no tiene dueño: las dos, decididas en c.24017. Un tipo que
// no esté aquí se le NIEGA: quien cuelgue adjuntos de algo nuevo tiene que decir de quién son.
async function puedeVerElAdjunto(req: Request, att: { entityType: string; entityId: number }): Promise<boolean> {
  if (!seesOnlyOwnJobs(req.userRole)) return true;
  const deLaEntidad = { id: att.entityId, merchantId: req.merchantId }; // regla 2
  let jobId: number | null | undefined;
  switch (att.entityType) {
    case 'customer':
    case 'quote_request':
      return true;
    case 'quote':
      return puedeVerElPresupuesto(quienPideDe(req), att.entityId);
    case 'job':
      jobId = att.entityId;
      break;
    case 'albaran':
      jobId = (await prisma.albaran.findFirst({ where: deLaEntidad, select: { jobId: true } }))?.jobId;
      break;
    case 'parte':
      jobId = (await prisma.parteTrabajo.findFirst({ where: deLaEntidad, select: { jobId: true } }))?.jobId;
      break;
  }
  if (jobId == null) return false; // sin trabajo (un parte suelto) no es de ningún técnico: SCRUM-992
  const job = await prisma.job.findFirst({ where: { id: jobId, merchantId: req.merchantId }, select: SELECT_DUENOS });
  return esSuyoElTrabajo(job, req.teamMemberId);
}

// GET /admin/attachments/:id — devuelve el binario (foto) con su content-type.
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ error: 'invalid_id' });

    const att = await prisma.attachment.findFirst({
      where: { id, merchantId: req.merchantId },
      select: { data: true, mime: true, kind: true, fileName: true, entityType: true, entityId: true },
    });
    if (!att || !att.data) return res.status(404).json({ error: 'not_found' });
    if (!(await puedeVerElAdjunto(req, att))) return res.status(404).json({ error: 'not_found' });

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
